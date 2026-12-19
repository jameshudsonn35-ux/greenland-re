import { NextResponse } from "next/server";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  notifications,
  orderDeliveryFiles,
  orderMessages,
  orders,
  users,
  wallets,
  walletTransactions,
  websiteProjectMessages,
  websiteProjectQuotes,
  websiteProjectRequests,
  websiteProjectTypes,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference } from "@/lib/format";

export const dynamic = "force-dynamic";

const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("accept_quote") }),
  z.object({ action: z.literal("decline_quote") }),
  z.object({ action: z.literal("complete_project") }),
  z.object({
    action: z.literal("deliver_template"),
    deliveryPayload: z.string().trim().min(10).max(1000),
  }),
  z.object({
    action: z.literal("set_status"),
    status: z.enum(["in_review", "needs_info", "rejected", "in_progress", "delivered"]),
    message: z.string().trim().max(2000).default(""),
  }),
  z.object({
    action: z.literal("send_message"),
    body: z.string().trim().min(1).max(4000),
  }),
]);

class ProjectActionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reference } = await params;
  const [record] = await db
    .select({
      request: websiteProjectRequests,
      type: websiteProjectTypes,
      order: orders,
      customerName: users.name,
      customerEmail: users.email,
    })
    .from(websiteProjectRequests)
    .leftJoin(websiteProjectTypes, eq(websiteProjectRequests.websiteTypeId, websiteProjectTypes.id))
    .leftJoin(orders, eq(websiteProjectRequests.orderId, orders.id))
    .innerJoin(users, eq(websiteProjectRequests.userId, users.id))
    .where(eq(websiteProjectRequests.reference, reference))
    .limit(1);
  if (!record) return NextResponse.json({ error: "Project request not found." }, { status: 404 });
  if (record.request.userId !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [quotes, messages] = await Promise.all([
    db
      .select()
      .from(websiteProjectQuotes)
      .where(eq(websiteProjectQuotes.requestId, record.request.id))
      .orderBy(desc(websiteProjectQuotes.version)),
    db
      .select({
        id: websiteProjectMessages.id,
        senderId: websiteProjectMessages.senderId,
        senderRole: websiteProjectMessages.senderRole,
        senderName: users.name,
        body: websiteProjectMessages.body,
        createdAt: websiteProjectMessages.createdAt,
      })
      .from(websiteProjectMessages)
      .innerJoin(users, eq(websiteProjectMessages.senderId, users.id))
      .where(eq(websiteProjectMessages.requestId, record.request.id))
      .orderBy(asc(websiteProjectMessages.createdAt))
      .limit(200),
  ]);
  const deliveryFiles =
    record.order &&
    (user.role === "admin" || ["delivered", "completed", "disputed"].includes(record.order.status))
      ? await db
          .select({
            id: orderDeliveryFiles.id,
            originalName: orderDeliveryFiles.originalName,
            sizeBytes: orderDeliveryFiles.sizeBytes,
            createdAt: orderDeliveryFiles.createdAt,
          })
          .from(orderDeliveryFiles)
          .where(eq(orderDeliveryFiles.orderId, record.order.id))
          .orderBy(asc(orderDeliveryFiles.createdAt))
      : [];

  return NextResponse.json({
    project: {
      ...record.request,
      type: record.type
        ? {
            id: record.type.id,
            slug: record.type.slug,
            name: record.type.name,
            fields: record.type.fields,
          }
        : { id: null, slug: "ready-made", name: "Ready-made template", fields: [] },
      ...(record.order
        ? {
            order: {
              id: record.order.id,
              orderNumber: record.order.orderNumber,
              status: record.order.status,
              totalCents: record.order.totalCents,
              deliveryPayload: record.order.deliveryPayload,
            },
          }
        : {}),
      ...(user.role === "admin" ? { customerName: record.customerName, customerEmail: record.customerEmail } : {}),
    },
    deliveryFiles: deliveryFiles.map((file) => ({ ...file, createdAt: file.createdAt.toISOString() })),
    quotes,
    messages,
    isAdmin: user.role === "admin",
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reference } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid project update." }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid project update." }, { status: 400 });
  }

  const isAdmin = user.role === "admin";
  const action = parsed.data.action;
  if (
    (action === "set_status" && !isAdmin) ||
    (action === "accept_quote" && isAdmin) ||
    (action === "decline_quote" && isAdmin) ||
    (action === "complete_project" && isAdmin)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(websiteProjectRequests)
        .where(eq(websiteProjectRequests.reference, reference))
        .for("update")
        .limit(1);
      if (!request) throw new ProjectActionError("Project request not found.", 404);
      if (request.userId !== user.id && !isAdmin) throw new ProjectActionError("Forbidden", 403);

      if (action === "accept_quote") {
        if (request.status === "paid") return { request, alreadyPaid: true };
        if (request.status !== "quote_sent") {
          throw new ProjectActionError("There is no quotation ready for payment.", 409);
        }

        const [quote] = await tx
          .select()
          .from(websiteProjectQuotes)
          .where(and(
            eq(websiteProjectQuotes.requestId, request.id),
            eq(websiteProjectQuotes.status, "sent"),
          ))
          .orderBy(desc(websiteProjectQuotes.version))
          .for("update")
          .limit(1);
        if (!quote || (quote.expiresAt && quote.expiresAt <= new Date())) {
          throw new ProjectActionError("This quotation has expired. Ask the team for an updated quote.", 409);
        }

        const now = new Date();
        const [debited] = await tx
          .update(wallets)
          .set({
            balanceCents: sql`${wallets.balanceCents} - ${quote.amountCents}`,
            updatedAt: now,
          })
          .where(and(eq(wallets.userId, user.id), gte(wallets.balanceCents, quote.amountCents)))
          .returning({ id: wallets.id });
        if (!debited) throw new ProjectActionError("Insufficient wallet balance. Add funds before accepting this quotation.", 400);

        await tx
          .update(websiteProjectQuotes)
          .set({ status: "accepted", acceptedAt: now })
          .where(eq(websiteProjectQuotes.id, quote.id));
        await tx
          .update(websiteProjectQuotes)
          .set({ status: "superseded" })
          .where(and(
            eq(websiteProjectQuotes.requestId, request.id),
            eq(websiteProjectQuotes.status, "sent"),
          ));

        const expectedDeliveryAt = new Date(now.getTime() + quote.deliveryDays * 24 * 60 * 60 * 1000);
        const [updatedRequest] = await tx
          .update(websiteProjectRequests)
          .set({
            status: "paid",
            paidAt: now,
            expectedDeliveryAt,
            updatedAt: now,
          })
          .where(eq(websiteProjectRequests.id, request.id))
          .returning();

        await tx.insert(walletTransactions).values({
          userId: user.id,
          type: "purchase",
          amountCents: -quote.amountCents,
          status: "completed",
          reference: request.reference,
          relatedReference: request.reference,
          description: `Website project quote · ${request.reference} (v${quote.version})`,
        });
        await tx.insert(websiteProjectMessages).values({
          requestId: request.id,
          senderId: user.id,
          senderRole: "customer",
          body: `Quotation version ${quote.version} accepted and paid from the wallet.`,
        });

        const admins = await tx.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
        await tx.insert(notifications).values([
          {
            userId: user.id,
            category: "wallet",
            title: `Website quote paid · ${request.reference}`,
            body: `Your wallet was charged for quotation version ${quote.version}. The team will begin work shortly.`,
            url: `/dashboard/websites/projects/${request.reference}`,
          },
          ...admins.map((admin) => ({
            userId: admin.id,
            category: "order",
            title: `Website project paid · ${request.reference}`,
            body: `${request.name} is ready for work to begin.`,
            url: "/dashboard/websites/requests",
          })),
        ]);

        return { request: updatedRequest, quote, alreadyPaid: false };
      }

      if (action === "decline_quote") {
        if (request.status === "quote_declined") return { request };
        if (request.status !== "quote_sent") {
          throw new ProjectActionError("There is no quotation to decline.", 409);
        }
        const [quote] = await tx
          .select()
          .from(websiteProjectQuotes)
          .where(and(
            eq(websiteProjectQuotes.requestId, request.id),
            eq(websiteProjectQuotes.status, "sent"),
          ))
          .orderBy(desc(websiteProjectQuotes.version))
          .for("update")
          .limit(1);
        if (!quote) throw new ProjectActionError("The quotation is no longer available.", 409);

        await tx.update(websiteProjectQuotes).set({ status: "declined" }).where(eq(websiteProjectQuotes.id, quote.id));
        const [updatedRequest] = await tx
          .update(websiteProjectRequests)
          .set({ status: "quote_declined", updatedAt: new Date() })
          .where(eq(websiteProjectRequests.id, request.id))
          .returning();
        await tx.insert(websiteProjectMessages).values({
          requestId: request.id,
          senderId: user.id,
          senderRole: "customer",
          body: `Quotation version ${quote.version} declined.`,
        });
        const admins = await tx.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
        await tx.insert(notifications).values(admins.map((admin) => ({
          userId: admin.id,
          category: "order",
          title: `Website quote declined · ${request.reference}`,
          body: `${request.name} declined quotation version ${quote.version}.`,
          url: "/dashboard/websites/requests",
        })));
        return { request: updatedRequest };
      }

      if (action === "complete_project") {
        if (request.status !== "delivered") {
          throw new ProjectActionError("A project can only be confirmed after delivery.", 409);
        }
        if (request.kind === "ready_made" && !request.orderId) {
          throw new ProjectActionError("The linked template order is unavailable; contact support.", 409);
        }
        const now = new Date();
        if (request.kind === "ready_made" && request.orderId) {
          const [order] = await tx
            .select()
            .from(orders)
            .where(eq(orders.id, request.orderId))
            .for("update")
            .limit(1);
          if (!order || order.status !== "delivered") {
            throw new ProjectActionError("The linked order is not awaiting delivery confirmation.", 409);
          }
          if (!order.sellerId || !order.buyerId) {
            throw new ProjectActionError("The linked order is archived because an account was deleted.", 409);
          }
          const netPayout = order.totalCents - order.feeCents;
          const [completedOrder] = await tx
            .update(orders)
            .set({ status: "completed", updatedAt: now })
            .where(and(eq(orders.id, order.id), eq(orders.status, "delivered")))
            .returning();
          if (!completedOrder) throw new ProjectActionError("The linked order has already been finalized.", 409);

          const [releasedWallet] = await tx
            .update(wallets)
            .set({
              pendingCents: sql`${wallets.pendingCents} - ${netPayout}`,
              balanceCents: sql`${wallets.balanceCents} + ${netPayout}`,
              updatedAt: now,
            })
            .where(and(eq(wallets.userId, order.sellerId), gte(wallets.pendingCents, netPayout)))
            .returning({ id: wallets.id });
          if (!releasedWallet) throw new ProjectActionError("Escrow funds are unavailable; contact support.", 409);

          await tx
            .update(users)
            .set({ sellerSalesCount: sql`${users.sellerSalesCount} + 1` })
            .where(eq(users.id, order.sellerId));
          await tx.insert(walletTransactions).values({
            userId: order.sellerId,
            type: "sale_release",
            amountCents: netPayout,
            status: "completed",
            reference: generateReference("REL"),
            description: `Escrow released · Order #${order.orderNumber}`,
          });
          await tx.insert(orderMessages).values({
            orderId: order.id,
            senderId: user.id,
            senderRole: "system",
            body: "Buyer confirmed the website template delivery from the project page. Escrow funds have been released to the seller.",
          });
        }
        const [updatedRequest] = await tx
          .update(websiteProjectRequests)
          .set({ status: "completed", completedAt: now, updatedAt: now })
          .where(eq(websiteProjectRequests.id, request.id))
          .returning();
        await tx.insert(websiteProjectMessages).values({
          requestId: request.id,
          senderId: user.id,
          senderRole: "customer",
          body: "Project delivery confirmed as complete.",
        });
        const admins = await tx.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
        const recipients = request.assignedAdminId
          ? [{ id: request.assignedAdminId }]
          : admins;
        if (recipients.length > 0) await tx.insert(notifications).values(recipients.map((recipient) => ({
          userId: recipient.id,
          category: "order",
          title: `Website project completed · ${request.reference}`,
          body: `${request.name} has been marked complete.`,
          url: `/dashboard/websites/projects/${request.reference}`,
        })));
        return { request: updatedRequest };
      }

      if (action === "deliver_template") {
        if (!isAdmin) throw new ProjectActionError("Only an admin can deliver a template.", 403);
        if (request.kind !== "ready_made" || !request.orderId) {
          throw new ProjectActionError("This project is not a ready-made template purchase.", 400);
        }
        if (!["paid", "in_progress"].includes(request.status)) {
          throw new ProjectActionError("This project is not awaiting delivery.", 409);
        }
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, request.orderId))
          .for("update")
          .limit(1);
        if (!order || order.status !== "paid") {
          throw new ProjectActionError("The linked order is not awaiting delivery.", 409);
        }
        const files = await tx
          .select({ originalName: orderDeliveryFiles.originalName })
          .from(orderDeliveryFiles)
          .where(eq(orderDeliveryFiles.orderId, order.id));
        if (!files.some((file) => file.originalName.toLowerCase().endsWith(".zip"))) {
          throw new ProjectActionError("Upload the website source ZIP before marking this template as delivered.", 400);
        }
        const now = new Date();
        const [deliveredOrder] = await tx
          .update(orders)
          .set({ status: "delivered", deliveryPayload: parsed.data.deliveryPayload, updatedAt: now })
          .where(and(eq(orders.id, order.id), eq(orders.status, "paid")))
          .returning();
        if (!deliveredOrder) throw new ProjectActionError("The linked order is no longer awaiting delivery.", 409);
        const [updatedRequest] = await tx
          .update(websiteProjectRequests)
          .set({ status: "delivered", updatedAt: now })
          .where(eq(websiteProjectRequests.id, request.id))
          .returning();
        await tx.insert(orderMessages).values({
          orderId: order.id,
          senderId: user.id,
          senderRole: "seller",
          body: "Website template delivered from the project workspace.",
        });
        await tx.insert(websiteProjectMessages).values({
          requestId: request.id,
          senderId: user.id,
          senderRole: "admin",
          body: `Template delivery submitted for your review: ${parsed.data.deliveryPayload}`,
        });
        await tx.insert(notifications).values({
          userId: request.userId,
          category: "order",
          title: `Website template delivered · ${request.reference}`,
          body: "Review your protected files and confirm delivery when ready.",
          url: `/dashboard/websites/projects/${request.reference}`,
        });
        return { request: updatedRequest, order: deliveredOrder };
      }

      if (action === "send_message") {
        const message = parsed.data.body;
        const [createdMessage] = await tx
          .insert(websiteProjectMessages)
          .values({
            requestId: request.id,
            senderId: user.id,
            senderRole: isAdmin ? "admin" : "customer",
            body: message,
          })
          .returning();

        const recipients = isAdmin
          ? [{ id: request.userId }]
          : await tx.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
        await tx.insert(notifications).values(recipients.map((recipient) => ({
          userId: recipient.id,
          category: "order",
          title: `New message · ${request.reference}`,
          body: `${isAdmin ? "The Greenland team" : user.name} sent a project message.`,
          url: `/dashboard/websites/projects/${request.reference}`,
        })));
        return { message: createdMessage };
      }

      const nextStatus = parsed.data.status;
      const allowedTransitions: Record<string, string[]> = {
        submitted: ["in_review", "needs_info", "rejected"],
        in_review: ["needs_info", "rejected"],
        needs_info: ["in_review", "rejected"],
        quote_declined: ["in_review", "needs_info", "rejected"],
        quote_sent: ["in_review", "needs_info", "rejected"],
        paid: ["in_progress"],
        in_progress: ["delivered"],
      };
      if (!allowedTransitions[request.status]?.includes(nextStatus)) {
        throw new ProjectActionError(`Cannot change a project from ${request.status.replaceAll("_", " ")} to ${nextStatus.replaceAll("_", " ")}.`, 409);
      }

      const now = new Date();
      const [updatedRequest] = await tx
        .update(websiteProjectRequests)
        .set({
          status: nextStatus,
          ...(nextStatus === "in_progress" ? { startedAt: now } : {}),
          updatedAt: now,
        })
        .where(eq(websiteProjectRequests.id, request.id))
        .returning();

      if (request.status === "quote_sent") {
        await tx
          .update(websiteProjectQuotes)
          .set({ status: "superseded" })
          .where(and(
            eq(websiteProjectQuotes.requestId, request.id),
            eq(websiteProjectQuotes.status, "sent"),
          ));
      }

      const statusMessage = parsed.data.message || `Project status updated to ${nextStatus.replaceAll("_", " ")}.`;
      await tx.insert(websiteProjectMessages).values({
        requestId: request.id,
        senderId: user.id,
        senderRole: "admin",
        body: statusMessage,
      });
      await tx.insert(notifications).values({
        userId: request.userId,
        category: "order",
        title: `Website project update · ${request.reference}`,
        body: statusMessage,
        url: `/dashboard/websites/projects/${request.reference}`,
      });
      return { request: updatedRequest };
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ProjectActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("website project update failed:", error);
    return NextResponse.json({ error: "Could not update the website project." }, { status: 500 });
  }
}
