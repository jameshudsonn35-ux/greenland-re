import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  notifications,
  websiteProjectMessages,
  websiteProjectQuotes,
  websiteProjectRequests,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference } from "@/lib/format";

export const dynamic = "force-dynamic";

const quoteSchema = z.object({
  amountCents: z.number().int().min(1).max(999999999),
  scope: z.string().trim().min(20).max(10000),
  deliverables: z.array(z.string().trim().min(1).max(300)).min(1).max(30),
  deliveryDays: z.number().int().min(1).max(365),
  revisionLimit: z.number().int().min(0).max(20).default(2),
  customerNote: z.string().trim().max(2000).default(""),
  expiresInDays: z.number().int().min(1).max(90).default(7),
});

class QuoteError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { reference } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid quotation." }, { status: 400 });
  }

  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid quotation." }, { status: 400 });
  }
  const data = parsed.data;

  try {
    const quote = await db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(websiteProjectRequests)
        .where(eq(websiteProjectRequests.reference, reference))
        .for("update")
        .limit(1);
      if (!request) throw new QuoteError("Project request not found.", 404);
      if (!["submitted", "in_review", "needs_info", "quote_declined", "quote_sent"].includes(request.status)) {
        throw new QuoteError("This project is not ready for a quotation.", 409);
      }

      const [latest] = await tx
        .select({ version: websiteProjectQuotes.version })
        .from(websiteProjectQuotes)
        .where(eq(websiteProjectQuotes.requestId, request.id))
        .orderBy(desc(websiteProjectQuotes.version))
        .limit(1);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + data.expiresInDays * 24 * 60 * 60 * 1000);

      await tx
        .update(websiteProjectQuotes)
        .set({ status: "superseded" })
        .where(and(
          eq(websiteProjectQuotes.requestId, request.id),
          eq(websiteProjectQuotes.status, "sent"),
        ));

      const [created] = await tx
        .insert(websiteProjectQuotes)
        .values({
          reference: generateReference("WQ"),
          requestId: request.id,
          createdByAdminId: user.id,
          version: (latest?.version ?? 0) + 1,
          scope: data.scope,
          deliverables: data.deliverables,
          amountCents: data.amountCents,
          currencyCode: request.currencyCode,
          deliveryDays: data.deliveryDays,
          revisionLimit: data.revisionLimit,
          customerNote: data.customerNote,
          expiresAt,
          sentAt: now,
        })
        .returning();

      await tx
        .update(websiteProjectRequests)
        .set({ status: "quote_sent", assignedAdminId: request.assignedAdminId ?? user.id, updatedAt: now })
        .where(eq(websiteProjectRequests.id, request.id));

      await tx.insert(websiteProjectMessages).values({
        requestId: request.id,
        senderId: user.id,
        senderRole: "admin",
        body: `Quotation version ${created.version} has been sent for your review.`,
      });
      await tx.insert(notifications).values({
        userId: request.userId,
        category: "order",
        title: `Your website quote is ready · ${request.reference}`,
        body: `Review quotation version ${created.version} and accept it when you are ready to pay.`,
        url: `/dashboard/websites/projects/${request.reference}`,
      });

      return created;
    });

    return NextResponse.json({ quote }, { status: 201 });
  } catch (error) {
    if (error instanceof QuoteError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("website project quotation creation failed:", error);
    return NextResponse.json({ error: "Could not send the quotation." }, { status: 500 });
  }
}
