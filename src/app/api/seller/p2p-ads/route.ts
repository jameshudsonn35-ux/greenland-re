import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { p2pOffers } from "@/db/schema";
import { getCurrentUser, getInitials } from "@/lib/auth";
import { isUuid } from "@/lib/format";
import { getActiveP2pAssets, isP2pNetworkValid } from "@/lib/p2p-assets";
import { isPaidSellerPlan } from "@/lib/p2p-config";
import { expirePendingP2pOrders } from "@/lib/p2p-trades";

const schema = z.object({
  side: z.enum(["buy", "sell"]),
  asset: z.string().trim().min(2).max(10).transform((asset) => asset.toUpperCase()),
  fiatCurrency: z.enum(["USD", "NGN", "EUR", "GBP"]),
  network: z.string().trim().min(2).max(24),
  pricePerUnit: z.number().positive().max(1_000_000_000),
  minAmount: z.number().int().min(1).max(10_000_000),
  maxAmount: z.number().int().min(1).max(10_000_000),
  availableAmount: z.number().positive().max(100_000_000),
  paymentMethod: z.string().trim().min(2).max(60),
  terms: z.string().trim().min(5).max(400),
  paymentInstructions: z.string().trim().max(500).optional(),
  receiveAddress: z.string().trim().max(128).optional(),
}).superRefine((data, ctx) => {
  if (data.minAmount > data.maxAmount) {
    ctx.addIssue({ code: "custom", path: ["maxAmount"], message: "Maximum amount must be at least the minimum." });
  }
  if (data.maxAmount > data.availableAmount * data.pricePerUnit) {
    ctx.addIssue({ code: "custom", path: ["maxAmount"], message: "Maximum fiat amount exceeds available crypto." });
  }
  if (data.side === "sell" && (data.paymentInstructions?.trim().length ?? 0) < 5) {
    ctx.addIssue({ code: "custom", path: ["paymentInstructions"], message: "Payment instructions are required for sell offers." });
  }
  if (
    data.side === "buy" &&
    (!data.receiveAddress || !/^[A-Za-z0-9:_-]{10,128}$/.test(data.receiveAddress))
  ) {
    ctx.addIssue({ code: "custom", path: ["receiveAddress"], message: "A valid receiving address is required for buy offers." });
  }
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await expirePendingP2pOrders();
  const [rows, assets] = await Promise.all([
    db.select().from(p2pOffers).where(eq(p2pOffers.sellerId, user.id)).orderBy(desc(p2pOffers.createdAt)),
    getActiveP2pAssets(),
  ]);
  return NextResponse.json({ offers: rows, assets, canPost: isPaidSellerPlan(user.sellerPlan) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isPaidSellerPlan(user.sellerPlan)) {
    return NextResponse.json({ error: "An active paid seller plan is required to post P2P offers." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid ad" }, { status: 400 });
  if (!(await isP2pNetworkValid(parsed.data.asset, parsed.data.network))) {
    return NextResponse.json({ error: "Choose a network supported for this crypto asset." }, { status: 400 });
  }

  const name = user.p2pDisplayName || user.storeName || user.name;
  const [created] = await db
    .insert(p2pOffers)
    .values({
      sellerId: user.id,
      merchantName: name,
      merchantInitials: getInitials(name),
      merchantColor: user.avatarColor,
      isVerified: user.isVerified,
      completionRate: 99,
      tradesCount: user.sellerSalesCount,
      ...parsed.data,
      receiveAddress: parsed.data.side === "buy" ? parsed.data.receiveAddress?.trim() : null,
      paymentInstructions: parsed.data.side === "sell" ? parsed.data.paymentInstructions?.trim() ?? "" : "",
    })
    .returning();
  return NextResponse.json({ offer: created }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || !("id" in body)) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (typeof body.id !== "string" || !isUuid(body.id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  if (!("status" in body)) {
    if (!isPaidSellerPlan(user.sellerPlan)) {
      return NextResponse.json({ error: "An active paid seller plan is required to update P2P offers." }, { status: 403 });
    }

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid ad" }, { status: 400 });
    }
    if (!(await isP2pNetworkValid(parsed.data.asset, parsed.data.network))) {
      return NextResponse.json({ error: "Choose a network supported for this crypto asset." }, { status: 400 });
    }

    const [updated] = await db
      .update(p2pOffers)
      .set({
        ...parsed.data,
        receiveAddress: parsed.data.side === "buy" ? parsed.data.receiveAddress?.trim() ?? null : null,
        paymentInstructions: parsed.data.side === "sell" ? parsed.data.paymentInstructions?.trim() ?? "" : "",
      })
      .where(and(eq(p2pOffers.id, body.id), eq(p2pOffers.sellerId, user.id)))
      .returning();
    if (!updated) return NextResponse.json({ error: "Offer not found." }, { status: 404 });
    return NextResponse.json({ offer: updated });
  }
  if (body.status !== "paused" && body.status !== "active") {
    return NextResponse.json({ error: "Invalid offer status" }, { status: 400 });
  }
  const status = body.status;
  if (status === "active" && !isPaidSellerPlan(user.sellerPlan)) {
    return NextResponse.json({ error: "An active paid seller plan is required to activate P2P offers." }, { status: 403 });
  }
  if (status === "active") {
    const [offer] = await db
      .select({ asset: p2pOffers.asset, network: p2pOffers.network })
      .from(p2pOffers)
      .where(and(eq(p2pOffers.id, body.id), eq(p2pOffers.sellerId, user.id)))
      .limit(1);
    if (!offer) return NextResponse.json({ error: "Offer not found." }, { status: 404 });
    if (!(await isP2pNetworkValid(offer.asset, offer.network))) {
      return NextResponse.json({ error: "Choose an active network supported for this crypto asset." }, { status: 409 });
    }
  }
  const [updated] = await db
    .update(p2pOffers)
    .set({ status })
    .where(and(eq(p2pOffers.id, body.id), eq(p2pOffers.sellerId, user.id)))
    .returning();
  if (!updated) return NextResponse.json({ error: "Offer not found." }, { status: 404 });
  return NextResponse.json({ offer: updated });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !isUuid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await db.delete(p2pOffers).where(and(eq(p2pOffers.id, id), eq(p2pOffers.sellerId, user.id)));
  return NextResponse.json({ ok: true });
}
