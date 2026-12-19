import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { giftCardBrands } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const brands = await db
    .select({
      slug: giftCardBrands.slug,
      name: giftCardBrands.name,
      category: giftCardBrands.category,
      imageUrl: giftCardBrands.imageUrl,
      color: giftCardBrands.color,
    })
    .from(giftCardBrands)
    .where(eq(giftCardBrands.isActive, true))
    .orderBy(asc(giftCardBrands.sortOrder), asc(giftCardBrands.name));

  return NextResponse.json({ brands });
}
