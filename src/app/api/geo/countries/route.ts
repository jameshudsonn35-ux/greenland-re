import { NextResponse } from "next/server";
import { getCountries } from "@/lib/geo-data";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const countries = await getCountries();
    return NextResponse.json({ countries });
  } catch (error) {
    console.error("geo countries GET error:", error);
    return NextResponse.json({ error: "Could not load countries." }, { status: 500 });
  }
}
