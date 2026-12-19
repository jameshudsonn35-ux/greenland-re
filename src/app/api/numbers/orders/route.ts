import { and, eq, gt, gte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  countries,
  numberOrders,
  serviceOrders,
  walletTransactions,
  wallets,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference } from "@/lib/format";
import { canUseNumberCountry } from "@/lib/numbers/country-policy";
import {
  fetchPvaCountries,
  fetchPvaOperators,
  fetchPvaServices,
  getNumberProviderReadiness,
  getNumberRetailPriceCents,
  NumberProviderError,
} from "@/lib/numbers/provider";
import {
  getNumberOrder,
  listNumberOrders,
  NumberOrderError,
  presentNumberOrder,
  provisionNumberOrder,
} from "@/lib/numbers/orders";
import { getConfiguredNumberProvider, NumberServiceError } from "@/lib/numbers/service";

export const dynamic = "force-dynamic";

const orderSchema = z.object({
  countryCode: z.string().regex(/^[A-Za-z]{2}$/),
  serviceCode: z.string().trim().min(1).max(100).regex(/^[a-zA-Z0-9._-]+$/),
  operatorId: z.number().int().positive(),
  idempotencyKey: z.string().uuid(),
});

class NumberCheckoutError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "NumberCheckoutError";
  }
}

function isPostgresCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

function providerErrorResponse(error: unknown) {
  if (error instanceof NumberCheckoutError || error instanceof NumberOrderError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof NumberServiceError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof NumberProviderError) {
    const status = error.kind === "not_configured" ? 503
      : error.kind === "rejected" ? error.statusCode ?? 409
        : 502;
    if (error.kind !== "not_configured") console.error("Number provider request failed:", error.message);
    return NextResponse.json({ error: error.message }, { status });
  }
  console.error("Number order request failed:", error);
  return NextResponse.json({ error: "Could not complete the number order." }, { status: 500 });
}

async function findOrderByKey(userId: string, idempotencyKey: string) {
  const [row] = await db
    .select({ order: serviceOrders, activation: numberOrders })
    .from(serviceOrders)
    .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
    .where(and(
      eq(serviceOrders.userId, userId),
      eq(serviceOrders.serviceType, "number"),
      eq(numberOrders.idempotencyKey, idempotencyKey),
    ))
    .limit(1);
  return row ? { id: row.order.id, order: presentNumberOrder(row.order, row.activation) } : null;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ orders: await listNumberOrders(user.id) });
  } catch (error) {
    return providerErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const readiness = getNumberProviderReadiness();
  if (!readiness.ordersReady) {
    return NextResponse.json({ error: readiness.checkoutError ?? "Number checkout is unavailable." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid number order request." }, { status: 400 });
  }
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid number order request." }, { status: 400 });
  }

  const existing = await findOrderByKey(user.id, parsed.data.idempotencyKey);
  if (existing) {
    try {
      const result = await provisionNumberOrder(existing.id);
      return NextResponse.json({ order: result.order }, { status: result.uncertain ? 202 : 200 });
    } catch (error) {
      const response = providerErrorResponse(error);
      if (response.status >= 500) {
        return NextResponse.json({ order: await getNumberOrder(existing.id, user.id), error: "Provider status is temporarily unavailable." }, { status: 502 });
      }
      return response;
    }
  }

  try {
    const provider = await getConfiguredNumberProvider();
    const countryCode = parsed.data.countryCode.toUpperCase();
    const [country] = await db
      .select()
      .from(countries)
      .where(eq(countries.iso2, countryCode))
      .limit(1);
    if (!canUseNumberCountry(country)) {
      return NextResponse.json({ error: "Number service is not available in this country." }, { status: 404 });
    }

    const [providerCountries, availableServices, operators] = await Promise.all([
      fetchPvaCountries(),
      fetchPvaServices(),
      fetchPvaOperators(countryCode, parsed.data.serviceCode),
    ]);
    if (!providerCountries.some((item) => item.code === countryCode)) {
      return NextResponse.json({ error: "PVAPins does not currently support this country." }, { status: 404 });
    }
    const service = availableServices.find((item) => item.code === parsed.data.serviceCode);
    if (!service) {
      return NextResponse.json({ error: "This service is not available in the selected country." }, { status: 404 });
    }
    const selectedOperator = operators.find((item) => item.operatorId === parsed.data.operatorId);
    if (!selectedOperator || selectedOperator.count === 0) {
      return NextResponse.json({ error: "That number route is no longer available. Refresh and choose another." }, { status: 409 });
    }

    const priceCents = getNumberRetailPriceCents(selectedOperator.providerPrice);
    if (user.wallet.currency.toUpperCase() !== "USD") {
      return NextResponse.json({ error: "Number checkout currently requires a USD wallet." }, { status: 409 });
    }

    const recentOrders = await db
      .select({ id: serviceOrders.id })
      .from(serviceOrders)
      .where(and(
        eq(serviceOrders.userId, user.id),
        eq(serviceOrders.serviceType, "number"),
        gt(serviceOrders.createdAt, new Date(Date.now() - 60_000)),
      ));
    if (recentOrders.length >= 5) {
      return NextResponse.json({ error: "You have reached the number order limit. Please wait a minute." }, { status: 429 });
    }

    const expiresAt = new Date(Date.now() + 20 * 60_000);
    const orderId = await db.transaction(async (tx) => {
      const [charged] = await tx
        .update(wallets)
        .set({
          balanceCents: sql`${wallets.balanceCents} - ${priceCents}`,
          updatedAt: new Date(),
        })
        .where(and(eq(wallets.userId, user.id), gte(wallets.balanceCents, priceCents)))
        .returning({ id: wallets.id });
      if (!charged) throw new NumberCheckoutError("Insufficient wallet balance. Add funds before ordering.", 400);

      const reference = generateReference("NUM");
      const [created] = await tx
        .insert(serviceOrders)
        .values({
          reference,
          idempotencyKey: parsed.data.idempotencyKey,
          userId: user.id,
          serviceType: "number",
          title: `${service.name} · ${country.name}`,
          subtitle: "",
          amountCents: priceCents,
          status: "processing",
          details: {
            countryCode,
            serviceCode: service.code,
            serviceName: service.name,
            provider: provider.slug,
          },
          expiresAt,
        })
        .returning({ id: serviceOrders.id });
      if (!created) throw new Error("Could not create the number order.");

      await tx.insert(numberOrders).values({
        serviceOrderId: created.id,
        providerId: provider.id,
        idempotencyKey: parsed.data.idempotencyKey,
        countryCode,
        serviceCode: service.code,
        serviceName: service.name,
        operatorId: selectedOperator.operatorId,
        providerPriceCents: Math.ceil(Number(selectedOperator.providerPrice) * 100),
        providerStatus: "provisioning",
        status: "provisioning",
        expiresAt,
      });
      await tx.insert(walletTransactions).values({
        userId: user.id,
        type: "purchase",
        amountCents: -priceCents,
        status: "completed",
        reference,
        description: `Number activation · ${service.name} · ${country.name}`,
      });
      return created.id;
    });

    try {
      const result = await provisionNumberOrder(orderId);
      return NextResponse.json({
        order: result.order,
        ...(result.uncertain ? { warning: "Your number request is still being confirmed. Check your activations shortly before trying again." } : {}),
      }, { status: result.uncertain ? 202 : 201 });
    } catch (error) {
      return providerErrorResponse(error);
    }
  } catch (error) {
    if (isPostgresCode(error, "23505")) {
      const duplicate = await findOrderByKey(user.id, parsed.data.idempotencyKey);
      if (duplicate) return NextResponse.json({ order: duplicate.order }, { status: 200 });
    }
    return providerErrorResponse(error);
  }
}
