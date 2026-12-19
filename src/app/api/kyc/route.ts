import { NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { kycSubmissions, notifications, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  scope: z.enum(["personal", "business"]).default("personal"),
  fullName: z.string().trim().min(2).max(120),
  documentType: z.enum(["passport", "national_id", "drivers_license", "business_reg"]),
  documentNumber: z.string().trim().min(4).max(60),
  country: z.string().trim().min(2).max(80),
  businessName: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(400).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await db
    .select()
    .from(kycSubmissions)
    .where(eq(kycSubmissions.userId, user.id))
    .orderBy(desc(kycSubmissions.createdAt));
  return NextResponse.json({ submissions: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid KYC data" }, { status: 400 });

  const d = parsed.data;
  const [created] = await db
    .insert(kycSubmissions)
    .values({
      userId: user.id,
      scope: d.scope,
      fullName: d.fullName,
      documentType: d.documentType,
      documentNumber: d.documentNumber,
      country: d.country,
      businessName: d.businessName ?? "",
      notes: d.notes ?? "",
      status: "approved", // instant sandbox verification
    })
    .returning();

  if (d.scope === "business") {
    await db.update(users).set({ businessKycStatus: "approved", isVerified: true }).where(eq(users.id, user.id));
  } else {
    await db.update(users).set({ kycStatus: "approved", kycLevel: 2, isVerified: true }).where(eq(users.id, user.id));
  }

  await db.insert(notifications).values({
    userId: user.id,
    category: "security",
    title: `${d.scope === "business" ? "Business" : "Personal"} KYC approved`,
    body: "Your identity submission has been verified in sandbox mode.",
    url: d.scope === "business" ? "/dashboard/seller/verification" : "/dashboard/settings/identity",
  });

  return NextResponse.json({ submission: created }, { status: 201 });
}
