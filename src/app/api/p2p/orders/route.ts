import { and, eq, gte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { notifications, p2pOffers, serviceOrders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference } from "@/lib/format";
import { isP2pNetworkValid } from "@/lib/p2p-assets";
import { P2P_PAYMENT_WINDOW_MINUTES } from "@/lib/p2p-config";
import { expirePendingP2pOrders } from "@/lib/p2p-trades";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  offerId: z.string().uuid(),
  tradeSide: z.enum(["buy", "sell"]),
  fiatAmount: z.string().trim().regex(/^\d+(?:\.\d{1,2})?$/),
  receiveAddress: z.string().trim().min(10).max(128).regex(/^[A-Za-z0-9:_-]+$/).optional(),
  paymentInstructions: z.string().trim().min(5).max(500).optional(),
  idempotencyKey: z.string().uuid(),
});

class P2pRequestError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

class DuplicateP2pRequest extends Error {}

function sameRequest(order: typeof serviceOrders.$inferSelect, initiatorId: string, requestHash: string): boolean {
  const details = (order.details ?? {}) as Record<string, unknown>;
  return details.initiatorId === initiatorId && details.requestHash === requestHash;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid trade" }, { status: 400 });
  }

  const input = parsed.data;
  const fiatAmount = Number(input.fiatAmount);
  if (!Number.isFinite(fiatAmount) || fiatAmount <= 0 || fiatAmount > 10_000_000) {
    return NextResponse.json({ error: "Enter a valid fiat amount within the supported limit." }, { status: 400 });
  }

  const requestHash = JSON.stringify({
    offerId: input.offerId,
    tradeSide: input.tradeSide,
    fiatAmount: fiatAmount.toFixed(2),
    receiveAddress: input.receiveAddress ?? "",
    paymentInstructions: input.paymentInstructions?.trim() ?? "",
  });

  try {
    await expirePendingP2pOrders();

    const [existing] = await db
      .select()
      .from(serviceOrders)
      .where(eq(serviceOrders.idempotencyKey, input.idempotencyKey))
      .limit(1);

    if (existing) {
      if (existing.serviceType !== "p2p" || !sameRequest(existing, user.id, requestHash)) {
        return NextResponse.json({ error: "This request key has already been used." }, { status: 409 });
      }

      return NextResponse.json({ order: existing }, { status: 200 });
    }

    const expiresAt = new Date(Date.now() + P2P_PAYMENT_WINDOW_MINUTES * 60 * 1000);
    const reference = generateReference("P2P");
    const order = await db.transaction(async (tx) => {
      const [offer] = await tx
        .select()
        .from(p2pOffers)
        .where(and(eq(p2pOffers.id, input.offerId), eq(p2pOffers.status, "active")))
        .limit(1);

      if (!offer || !offer.sellerId) {
        throw new P2pRequestError("This offer is no longer available.", 404);
      }
      if (offer.sellerId === user.id) {
        throw new P2pRequestError("You cannot trade with your own offer.", 400);
      }
      if (offer.side !== (input.tradeSide === "buy" ? "sell" : "buy")) {
        throw new P2pRequestError("This offer does not match the selected trade side.", 400);
      }
      if (!(await isP2pNetworkValid(offer.asset, offer.network, tx))) {
        throw new P2pRequestError("The seller must update this offer with a supported network.", 409);
      }

      const price = Number(offer.pricePerUnit);
      const available = Number(offer.availableAmount);
      if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(available) || available <= 0) {
        throw new P2pRequestError("This offer has invalid pricing or availability.", 409);
      }
      if (fiatAmount < offer.minAmount || fiatAmount > offer.maxAmount) {
        throw new P2pRequestError(
          `Amount must be between ${offer.minAmount} and ${offer.maxAmount} ${offer.fiatCurrency}.`,
          400
        );
      }

      const cryptoAmount = Math.floor((fiatAmount / price) * 100_000_000) / 100_000_000;
      if (cryptoAmount <= 0 || cryptoAmount > available) {
        throw new P2pRequestError("The requested amount exceeds the offer's available crypto.", 409);
      }

      const buyerId = input.tradeSide === "buy" ? user.id : offer.sellerId;
      const sellerId = input.tradeSide === "buy" ? offer.sellerId : user.id;
      const receiveAddress = input.tradeSide === "buy" ? input.receiveAddress?.trim() : offer.receiveAddress?.trim();
      const paymentInstructions =
        input.tradeSide === "buy" ? offer.paymentInstructions.trim() : input.paymentInstructions?.trim();

      if (!receiveAddress || !/^[A-Za-z0-9:_-]{10,128}$/.test(receiveAddress)) {
        throw new P2pRequestError("A valid crypto receiving address is required before this trade can start.", 400);
      }
      if (!paymentInstructions || paymentInstructions.length < 5) {
        throw new P2pRequestError("Payment instructions are missing for this offer.", 409);
      }

      const [reserved] = await tx
        .update(p2pOffers)
        .set({
          availableAmount: sql`ROUND(${p2pOffers.availableAmount}::numeric - ${cryptoAmount}, 8)::real`,
        })
        .where(
          and(
            eq(p2pOffers.id, offer.id),
            eq(p2pOffers.status, "active"),
            eq(p2pOffers.pricePerUnit, offer.pricePerUnit),
            gte(p2pOffers.availableAmount, cryptoAmount)
          )
        )
        .returning({ id: p2pOffers.id });

      if (!reserved) {
        throw new P2pRequestError("This offer no longer has enough available crypto.", 409);
      }

      const details: Record<string, unknown> = {
        p2pVersion: 1,
        offerId: offer.id,
        initiatorId: user.id,
        requestHash,
        tradeSide: input.tradeSide,
        asset: offer.asset,
        network: offer.network,
        cryptoAmount,
        fiatAmount: Number(fiatAmount.toFixed(2)),
        fiatCurrency: offer.fiatCurrency,
        rate: price,
        paymentMethod: offer.paymentMethod,
        paymentInstructions,
        receiveAddress,
        terms: offer.terms,
        merchantName: offer.merchantName,
      };

      const [created] = await tx
        .insert(serviceOrders)
        .values({
          reference,
          idempotencyKey: input.idempotencyKey,
          userId: buyerId,
          merchantId: sellerId,
          serviceType: "p2p",
          title: `${input.tradeSide === "buy" ? "Buy" : "Sell"} ${cryptoAmount} ${offer.asset}`,
          subtitle: `${offer.merchantName} · ${offer.paymentMethod}`,
          amountCents: Math.round(fiatAmount * 100),
          status: "pending",
          details,
          expiresAt,
        })
        .onConflictDoNothing()
        .returning();

      if (!created) throw new DuplicateP2pRequest();

      const counterpartyId = input.tradeSide === "buy" ? sellerId : buyerId;
      await tx.insert(notifications).values({
        userId: counterpartyId,
        category: "order",
        title: `New P2P order (${reference})`,
        body: `A new ${input.tradeSide} P2P trade needs your attention.`,
        url: `/dashboard/p2p/orders/${reference}`,
      });

      return created;
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    if (error instanceof P2pRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    if (error instanceof DuplicateP2pRequest) {
      const [existing] = await db
        .select()
        .from(serviceOrders)
        .where(eq(serviceOrders.idempotencyKey, input.idempotencyKey))
        .limit(1);

      if (existing && existing.serviceType === "p2p" && sameRequest(existing, user.id, requestHash)) {
        return NextResponse.json({ order: existing }, { status: 200 });
      }

      return NextResponse.json({ error: "This request key has already been used." }, { status: 409 });
    }

    console.error("P2P order creation failed:", error);
    return NextResponse.json({ error: "Could not create P2P order." }, { status: 500 });
  }
}
