import { and, desc, eq, gt, gte, ne, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  countries,
  notifications,
  serviceOrders,
  topupOrders,
  walletTransactions,
  wallets,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { normalizeTopupPhone, maskTopupPhone } from "@/lib/topups/checkout";
import {
  fetchReloadlyCountries,
  getReloadlyCatalog,
  getTopupProviderReadiness,
  reloadlyCountryCode,
  submitReloadlyTopup,
  TopupProviderError,
  type TopupProduct,
} from "@/lib/topups/provider";
import { generateReference } from "@/lib/format";

export const dynamic = "force-dynamic";

const orderSchema = z.object({
  countryCode: z.string().regex(/^[A-Za-z]{2}$/),
  productId: z.string().min(1).max(200),
  phone: z.string().trim().min(4).max(32),
  idempotencyKey: z.string().uuid(),
});

class TopupOrderError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "TopupOrderError";
  }
}

function isPostgresCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

function presentOrder(order: typeof serviceOrders.$inferSelect, topup: typeof topupOrders.$inferSelect) {
  return {
    id: order.id,
    reference: order.reference,
    title: order.title,
    subtitle: order.subtitle,
    amountCents: order.amountCents,
    status: order.status,
    details: order.details,
    createdAt: order.createdAt.toISOString(),
    topup: {
      status: topup.status,
      providerStatus: topup.providerStatus,
      providerConfirmed: Boolean(topup.providerTransactionId),
      recipientMasked: topup.recipientMasked,
      lastCheckedAt: topup.lastCheckedAt?.toISOString() ?? null,
    },
  };
}

async function findOrderByKey(userId: string, idempotencyKey: string) {
  const [row] = await db
    .select({ order: serviceOrders, topup: topupOrders })
    .from(serviceOrders)
    .innerJoin(topupOrders, eq(topupOrders.serviceOrderId, serviceOrders.id))
    .where(and(
      eq(serviceOrders.userId, userId),
      eq(serviceOrders.serviceType, "topup"),
      eq(serviceOrders.idempotencyKey, idempotencyKey),
    ))
    .limit(1);
  return row ? presentOrder(row.order, row.topup) : null;
}

async function refundRejectedSubmission(
  serviceOrderId: string,
  buyerId: string,
  providerStatus: string | null = null,
  providerTransactionId: string | null = null,
  operatorTransactionId: string | null = null,
) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ order: serviceOrders, topup: topupOrders })
      .from(serviceOrders)
      .innerJoin(topupOrders, eq(topupOrders.serviceOrderId, serviceOrders.id))
      .where(eq(serviceOrders.id, serviceOrderId))
      .for("update");
    if (!row || row.topup.status !== "submitting") return;

    const [wallet] = await tx
      .update(wallets)
      .set({ balanceCents: sql`${wallets.balanceCents} + ${row.order.amountCents}`, updatedAt: new Date() })
      .where(eq(wallets.userId, buyerId))
      .returning({ id: wallets.id });
    if (!wallet) throw new Error("Wallet was not found for the confirmed top-up refund.");

    await tx.insert(walletTransactions).values({
      userId: buyerId,
      type: "refund",
      amountCents: row.order.amountCents,
      status: "completed",
      reference: row.order.reference,
      relatedReference: row.order.reference,
      description: `Rejected top-up refunded · ${row.order.reference}`,
    });
    await tx.update(topupOrders).set({
      status: "failed",
      providerStatus,
      providerTransactionId,
      operatorTransactionId,
      refundedCents: row.order.amountCents,
      updatedAt: new Date(),
    }).where(eq(topupOrders.serviceOrderId, serviceOrderId));
    await tx.update(serviceOrders).set({ status: "refunded", updatedAt: new Date() })
      .where(eq(serviceOrders.id, serviceOrderId));
  });
}

async function setNeedsReview(serviceOrderId: string, providerStatus: string) {
  await db.transaction(async (tx) => {
    await tx.update(topupOrders).set({
      status: "needs_review",
      providerStatus,
      updatedAt: new Date(),
    }).where(eq(topupOrders.serviceOrderId, serviceOrderId));
    await tx.update(serviceOrders).set({ status: "needs_review", updatedAt: new Date() })
      .where(eq(serviceOrders.id, serviceOrderId));
  });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select({ order: serviceOrders, topup: topupOrders })
    .from(serviceOrders)
    .innerJoin(topupOrders, eq(topupOrders.serviceOrderId, serviceOrders.id))
    .where(and(eq(serviceOrders.userId, user.id), eq(serviceOrders.serviceType, "topup")))
    .orderBy(desc(serviceOrders.createdAt))
    .limit(60);

  return NextResponse.json({ orders: rows.map(({ order, topup }) => presentOrder(order, topup)) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const readiness = getTopupProviderReadiness();
  if (!readiness.ordersReady) {
    return NextResponse.json({ error: readiness.checkoutError ?? "Top-up checkout is unavailable." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid top-up request." }, { status: 400 });
  }
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid top-up request." }, { status: 400 });
  }

  const existing = await findOrderByKey(user.id, parsed.data.idempotencyKey);
  if (existing) return NextResponse.json({ order: existing }, { status: 200 });

  const countryCode = parsed.data.countryCode.toUpperCase();
  const [country] = await db
    .select()
    .from(countries)
    .where(and(
      eq(countries.iso2, countryCode),
      eq(countries.isActive, true),
      eq(countries.allowCheckout, true),
      ne(countries.riskLevel, "blocked"),
    ))
    .limit(1);
  if (!country) return NextResponse.json({ error: "Top-up service is not available in this country." }, { status: 404 });

  let product: TopupProduct | undefined;
  let recipientPhone: string;
  try {
    recipientPhone = normalizeTopupPhone(parsed.data.phone, country.phoneCode ?? "");
    const providerCountries = await fetchReloadlyCountries();
    const isProviderCountry = providerCountries.some((item) => reloadlyCountryCode(item) === countryCode);
    if (!isProviderCountry) {
      return NextResponse.json({ error: "Reloadly does not currently support this country." }, { status: 404 });
    }

    const operators = await getReloadlyCatalog(countryCode, true);
    product = operators.flatMap((operator) => operator.products)
      .find((offer) => offer.id === parsed.data.productId);
  } catch (error) {
    if (error instanceof Error && !(error instanceof TopupProviderError)) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof TopupProviderError) {
      const status = error.kind === "not_configured" ? 503 : error.kind === "transport" ? 502 : 502;
      if (error.kind !== "not_configured") console.error("Reloadly top-up validation failed:", error.message);
      return NextResponse.json({ error: error.message }, { status });
    }
    console.error("Top-up validation failed:", error);
    return NextResponse.json({ error: "Could not validate this top-up." }, { status: 500 });
  }
  if (!product) {
    return NextResponse.json({ error: "That offer has changed or is no longer available. Refresh the catalogue." }, { status: 409 });
  }
  if (user.wallet.currency.toUpperCase() !== "USD") {
    return NextResponse.json({ error: "Top-up checkout currently requires a USD wallet." }, { status: 409 });
  }

  const recentOrders = await db
    .select({ id: serviceOrders.id })
    .from(serviceOrders)
    .where(and(
      eq(serviceOrders.userId, user.id),
      eq(serviceOrders.serviceType, "topup"),
      gt(serviceOrders.createdAt, new Date(Date.now() - 60_000)),
    ));
  if (recentOrders.length >= 5) {
    return NextResponse.json({ error: "You have reached the top-up order limit. Please wait a minute." }, { status: 429 });
  }

  const amountCents = product.priceCents;
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return NextResponse.json({ error: "This offer has an invalid price." }, { status: 409 });
  }

  const reference = generateReference("TOP");
  let created: { id: string; reference: string };
  try {
    created = await db.transaction(async (tx) => {
      const [debited] = await tx
        .update(wallets)
        .set({ balanceCents: sql`${wallets.balanceCents} - ${amountCents}`, updatedAt: new Date() })
        .where(and(
          eq(wallets.userId, user.id),
          eq(wallets.currency, "USD"),
          gte(wallets.balanceCents, amountCents),
        ))
        .returning({ id: wallets.id });
      if (!debited) throw new TopupOrderError("Insufficient USD wallet balance. Add funds before purchasing.", 400);

      const [order] = await tx
        .insert(serviceOrders)
        .values({
          reference,
          idempotencyKey: parsed.data.idempotencyKey,
          userId: user.id,
          serviceType: "topup",
          title: `${product.operatorName} ${product.type === "data" ? "data" : "airtime"}`,
          subtitle: `${country.name} · ${product.label}`,
          amountCents,
          status: "submitting",
          details: {
            countryCode,
            countryName: country.name,
            productType: product.type,
            productLabel: product.label,
            destinationAmount: product.destinationAmount,
            destinationCurrencyCode: product.destinationCurrencyCode,
          },
        })
        .returning({ id: serviceOrders.id, reference: serviceOrders.reference });

      await tx.insert(topupOrders).values({
        serviceOrderId: order.id,
        provider: "reloadly",
        customIdentifier: reference,
        operatorId: product.operatorId,
        operatorName: product.operatorName,
        countryCode,
        productType: product.type,
        recipientMasked: maskTopupPhone(recipientPhone),
        providerAmount: product.providerAmount,
        providerCurrencyCode: product.providerCurrencyCode,
        destinationAmount: product.destinationAmount,
        destinationCurrencyCode: product.destinationCurrencyCode,
        status: "submitting",
      });
      await tx.insert(walletTransactions).values({
        userId: user.id,
        type: "purchase",
        amountCents: -amountCents,
        status: "completed",
        reference,
        description: `${product.operatorName} ${product.type} top-up`,
      });
      await tx.insert(notifications).values({
        userId: user.id,
        category: "order",
        title: `Top-up ${reference} submitted`,
        body: "Your mobile top-up is being sent to the provider. Check order history for updates.",
        url: "/dashboard/top-ups",
      });
      return order;
    });
  } catch (error) {
    if (error instanceof TopupOrderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (isPostgresCode(error, "23505")) {
      const retryOrder = await findOrderByKey(user.id, parsed.data.idempotencyKey);
      if (retryOrder) return NextResponse.json({ order: retryOrder }, { status: 200 });
    }
    console.error("Top-up wallet reservation failed:", error);
    return NextResponse.json({ error: "Could not reserve funds for this top-up." }, { status: 500 });
  }

  const submitted = await submitReloadlyTopup({
    operatorId: product.operatorId,
    amount: product.requestAmount,
    useLocalAmount: product.useLocalAmount,
    countryCode,
    phone: recipientPhone,
    customIdentifier: reference,
  });

  if (submitted.kind === "rejected") {
    try {
      await refundRejectedSubmission(created.id, user.id, "Rejected by Reloadly");
    } catch (error) {
      console.error("Reloadly rejection refund requires reconciliation:", { reference, error });
      return NextResponse.json({
        error: "Reloadly rejected the request, but the wallet refund needs support review.",
        order: await findOrderByKey(user.id, parsed.data.idempotencyKey),
      }, { status: 202 });
    }
    return NextResponse.json({
      error: submitted.message,
      order: await findOrderByKey(user.id, parsed.data.idempotencyKey),
    }, { status: 502 });
  }

  if (submitted.kind === "ambiguous") {
    try {
      await setNeedsReview(created.id, "Submission unconfirmed");
    } catch (error) {
      console.error("Top-up submission needs reconciliation:", { reference, error });
    }
    return NextResponse.json({
      message: submitted.message,
      order: await findOrderByKey(user.id, parsed.data.idempotencyKey),
    }, { status: 202 });
  }

  if (submitted.status === "failed") {
    try {
      await refundRejectedSubmission(
        created.id,
        user.id,
        submitted.providerStatus,
        submitted.transactionId,
        submitted.operatorTransactionId,
      );
    } catch (error) {
      console.error("Confirmed Reloadly failure refund requires reconciliation:", { reference, error });
      return NextResponse.json({
        error: "Reloadly confirmed failure, but the wallet refund needs support review.",
        order: await findOrderByKey(user.id, parsed.data.idempotencyKey),
      }, { status: 202 });
    }
    return NextResponse.json({
      error: "Reloadly could not deliver this top-up. The wallet charge has been refunded.",
      order: await findOrderByKey(user.id, parsed.data.idempotencyKey),
    }, { status: 502 });
  }

  const status = submitted.status === "unknown" ? "needs_review" : submitted.status;
  try {
    await db.transaction(async (tx) => {
      await tx.update(topupOrders).set({
        providerTransactionId: submitted.transactionId,
        operatorTransactionId: submitted.operatorTransactionId,
        status,
        providerStatus: submitted.providerStatus ?? (status === "completed" ? "Successful response" : "Unconfirmed status"),
        updatedAt: new Date(),
      }).where(eq(topupOrders.serviceOrderId, created.id));
      await tx.update(serviceOrders).set({
        status: status === "completed" ? "completed" : status === "processing" ? "processing" : "needs_review",
        updatedAt: new Date(),
      }).where(eq(serviceOrders.id, created.id));
    });
  } catch (error) {
    console.error("Top-up provider result persistence failed:", { reference, error });
    return NextResponse.json({
      message: "Reloadly accepted the top-up, but the result needs reconciliation. Do not retry this purchase.",
      order: await findOrderByKey(user.id, parsed.data.idempotencyKey),
    }, { status: 202 });
  }

  const order = await findOrderByKey(user.id, parsed.data.idempotencyKey);
  return NextResponse.json({ order }, { status: status === "completed" ? 201 : 202 });
}
