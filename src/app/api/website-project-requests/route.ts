import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  notifications,
  users,
  wallets,
  websiteProjectMessages,
  websiteProjectRequests,
  websiteProjectTypes,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference } from "@/lib/format";

export const dynamic = "force-dynamic";

const requestSchema = z.object({
  idempotencyKey: z.string().uuid(),
  websiteTypeSlug: z.string().trim().min(1).max(80),
  name: z.string().trim().min(2).max(160),
  businessName: z.string().trim().max(120).default(""),
  domain: z.string().trim().max(253).default(""),
  description: z.string().trim().min(30).max(10000),
  expectedPages: z.number().int().min(1).max(100).nullable().default(null),
  referenceUrls: z.array(z.string().trim().min(1).max(500)).max(10).default([]),
  preferredColors: z.string().trim().max(120).default(""),
  budgetMinCents: z.number().int().min(0).max(999999999).nullable().default(null),
  budgetMaxCents: z.number().int().min(0).max(999999999).nullable().default(null),
  preferredDeliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  customerNotes: z.string().trim().max(5000).default(""),
  answers: z.record(z.string(), z.union([z.string().trim().max(2000), z.number().int().min(0).max(100000), z.boolean()])).default({}),
});

function isPostgresUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

function validateAnswers(
  fields: Array<{ key: string; label: string; type: string; required: boolean; options?: string[] }>,
  answers: Record<string, string | number | boolean>,
): string | null {
  const allowedKeys = new Set(fields.map((field) => field.key));
  if (Object.keys(answers).some((key) => !allowedKeys.has(key))) {
    return "This project type contains an unsupported requirement.";
  }

  for (const field of fields) {
    const value = answers[field.key];
    if (value === undefined || value === "" || value === false) {
      if (field.required && value !== false) return `${field.label} is required.`;
      continue;
    }

    if (field.type === "checkbox" && typeof value !== "boolean") {
      return `Choose a valid answer for ${field.label.toLowerCase()}.`;
    }
    if (field.type === "number" && (typeof value !== "number" || !Number.isInteger(value) || value < 0)) {
      return `Enter a valid number for ${field.label.toLowerCase()}.`;
    }
    if (field.type !== "checkbox" && field.type !== "number" && typeof value !== "string") {
      return `Enter a valid answer for ${field.label.toLowerCase()}.`;
    }
    if (field.type === "select" && (!field.options || !field.options.includes(String(value)))) {
      return `Choose a valid option for ${field.label.toLowerCase()}.`;
    }
  }

  return null;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isValidDomain(value: string): boolean {
  if (!value) return true;
  try {
    const url = new URL(`https://${value}`);
    return url.hostname.toLowerCase() === value.toLowerCase() && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const isAdmin = user.role === "admin";
  const conditions = isAdmin ? undefined : eq(websiteProjectRequests.userId, user.id);
  const [types, requests] = await Promise.all([
    db.select().from(websiteProjectTypes)
      .where(eq(websiteProjectTypes.isActive, true))
      .orderBy(websiteProjectTypes.sortOrder),
    db
      .select({
        request: websiteProjectRequests,
        typeName: websiteProjectTypes.name,
        typeSlug: websiteProjectTypes.slug,
        customerName: users.name,
        customerEmail: users.email,
      })
      .from(websiteProjectRequests)
      .leftJoin(websiteProjectTypes, eq(websiteProjectRequests.websiteTypeId, websiteProjectTypes.id))
      .innerJoin(users, eq(websiteProjectRequests.userId, users.id))
      .where(conditions)
      .orderBy(desc(websiteProjectRequests.createdAt))
      .limit(isAdmin ? 100 : 60),
  ]);
  const [wallet] = await db.select({ currency: wallets.currency }).from(wallets).where(eq(wallets.userId, user.id)).limit(1);

  return NextResponse.json({
    types,
    isAdmin,
    currencyCode: wallet?.currency ?? user.wallet.currency,
    requests: requests.map(({ request, typeName, typeSlug, customerName, customerEmail }) => ({
      ...request,
      typeName: typeName ?? (request.kind === "ready_made" ? "Ready-made template" : "Website request"),
      typeSlug: typeSlug ?? "ready-made",
      ...(isAdmin ? { customerName, customerEmail } : {}),
    })),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid project request." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid project request." }, { status: 400 });
  }
  const data = parsed.data;
  if (!isValidDomain(data.domain)) {
    return NextResponse.json({ error: "Enter a domain such as example.com, without a URL path." }, { status: 400 });
  }
  if (data.referenceUrls.some((url) => !isValidHttpUrl(url))) {
    return NextResponse.json({ error: "Reference links must be valid HTTP or HTTPS URLs without credentials." }, { status: 400 });
  }
  if (data.budgetMinCents !== null && data.budgetMaxCents !== null && data.budgetMaxCents < data.budgetMinCents) {
    return NextResponse.json({ error: "Maximum budget must be greater than or equal to minimum budget." }, { status: 400 });
  }
  if (data.preferredDeliveryDate) {
    const date = new Date(`${data.preferredDeliveryDate}T00:00:00.000Z`);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    if (Number.isNaN(date.getTime()) || date < today) {
      return NextResponse.json({ error: "Preferred delivery date must be today or later." }, { status: 400 });
    }
  }

  const [existing] = await db
    .select()
    .from(websiteProjectRequests)
    .where(and(
      eq(websiteProjectRequests.userId, user.id),
      eq(websiteProjectRequests.idempotencyKey, data.idempotencyKey),
    ))
    .limit(1);
  if (existing) return NextResponse.json({ request: existing }, { status: 200 });

  const [type] = await db
    .select()
    .from(websiteProjectTypes)
    .where(and(eq(websiteProjectTypes.slug, data.websiteTypeSlug), eq(websiteProjectTypes.isActive, true)))
    .limit(1);
  if (!type) return NextResponse.json({ error: "Choose an available website type." }, { status: 400 });

  const answerError = validateAnswers(type.fields, data.answers);
  if (answerError) return NextResponse.json({ error: answerError }, { status: 400 });

  if (data.preferredDeliveryDate) {
    const date = new Date(`${data.preferredDeliveryDate}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== data.preferredDeliveryDate) {
      return NextResponse.json({ error: "Enter a valid preferred delivery date." }, { status: 400 });
    }
  }

  try {
    const created = await db.transaction(async (tx) => {
      const [request] = await tx
        .insert(websiteProjectRequests)
        .values({
          reference: generateReference("WEB"),
          idempotencyKey: data.idempotencyKey,
          userId: user.id,
          websiteTypeId: type.id,
          name: data.name,
          businessName: data.businessName,
          domain: data.domain,
          description: data.description,
          expectedPages: data.expectedPages,
          referenceUrls: data.referenceUrls,
          preferredColors: data.preferredColors,
          budgetMinCents: data.budgetMinCents,
          budgetMaxCents: data.budgetMaxCents,
          currencyCode: user.wallet.currency,
          preferredDeliveryDate: data.preferredDeliveryDate,
          customerNotes: data.customerNotes,
          answers: data.answers,
        })
        .returning();

      await tx.insert(websiteProjectMessages).values({
        requestId: request.id,
        senderId: user.id,
        senderRole: "customer",
        body: "Custom website request submitted for review.",
      });

      const admins = await tx.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
      await tx.insert(notifications).values([
        {
          userId: user.id,
          category: "order",
          title: `Website request submitted · ${request.reference}`,
          body: "Your project brief is ready for review. No payment has been taken.",
          url: `/dashboard/websites/projects/${request.reference}`,
        },
        ...admins.map((admin) => ({
          userId: admin.id,
          category: "order",
          title: `New custom website request · ${request.reference}`,
          body: `${user.name} submitted a ${type.name.toLowerCase()} brief.`,
          url: "/dashboard/websites/requests",
        })),
      ]);

      return request;
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    if (isPostgresUniqueViolation(error)) {
      const [retry] = await db
        .select()
        .from(websiteProjectRequests)
        .where(and(
          eq(websiteProjectRequests.userId, user.id),
          eq(websiteProjectRequests.idempotencyKey, data.idempotencyKey),
        ))
        .limit(1);
      if (retry) return NextResponse.json({ request: retry }, { status: 200 });
    }
    console.error("website project request creation failed:", error);
    return NextResponse.json({ error: "Could not submit the website request." }, { status: 500 });
  }
}
