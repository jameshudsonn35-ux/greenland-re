import { NextResponse } from "next/server";
import { getCitiesByCountry, getStatesByCountry } from "@/lib/geo-data";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ countryCode: string }> },
) {
  const { countryCode: rawCountryCode } = await params;
  const countryCode = rawCountryCode.toUpperCase();
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    return NextResponse.json({ error: "Choose a valid country." }, { status: 400 });
  }

  try {
    const states = await getStatesByCountry(countryCode);
    const stateIdValue = new URL(request.url).searchParams.get("stateId");
    if (stateIdValue === null) return NextResponse.json({ states });

    if (!/^\d+$/.test(stateIdValue)) {
      return NextResponse.json({ error: "Choose a valid state." }, { status: 400 });
    }

    const stateId = Number(stateIdValue);
    if (!states.some((state) => state.source_id === stateId)) {
      return NextResponse.json({ error: "Choose a valid state." }, { status: 400 });
    }

    const cities = await getCitiesByCountry(countryCode);
    const cityNames = [...new Set(
      cities
        .filter((city) => city.state_id === stateId)
        .map((city) => city.name),
    )].sort((a, b) => a.localeCompare(b));

    return NextResponse.json({ cities: cityNames });
  } catch (error) {
    console.error(`geo country ${countryCode} GET error:`, error);
    return NextResponse.json({ error: "Could not load location details." }, { status: 500 });
  }
}
