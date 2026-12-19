import { and, eq, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { countries } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  fetchReloadlyCountries,
  getReloadlyCatalog,
  getTopupProviderReadiness,
  reloadlyCountryCode,
  TopupProviderError,
} from "@/lib/topups/provider";

export const dynamic = "force-dynamic";

function providerErrorResponse(error: unknown) {
  if (error instanceof TopupProviderError) {
    const status = error.kind === "not_configured" ? 503
      : error.kind === "transport" ? 502
        : 502;
    if (error.kind !== "not_configured") {
      console.error("Reloadly top-up catalogue request failed:", error.message);
    }
    return NextResponse.json({ error: error.message, catalogReady: false }, { status });
  }
  console.error("Top-up catalogue request failed:", error);
  return NextResponse.json({ error: "Could not load the top-up catalogue.", catalogReady: false }, { status: 500 });
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const readiness = getTopupProviderReadiness();
  if (!readiness.catalogReady) {
    return NextResponse.json({
      catalogReady: false,
      countries: [],
      error: readiness.error,
    }, { status: 503 });
  }

  const countryCode = new URL(request.url).searchParams.get("country")?.trim().toUpperCase();
  if (countryCode && !/^[A-Z]{2}$/.test(countryCode)) {
    return NextResponse.json({ error: "Choose a valid country." }, { status: 400 });
  }

  try {
    const providerCountries = await fetchReloadlyCountries();
    const providerCodes = new Set(providerCountries.map(reloadlyCountryCode).filter((code) => /^[A-Z]{2}$/.test(code)));
    const localCountries = await db
      .select({
        iso2: countries.iso2,
        name: countries.name,
        phoneCode: countries.phoneCode,
        currencyCode: countries.currencyCode,
        flagImage: countries.flagImage,
        flagEmoji: countries.flagEmoji,
      })
      .from(countries)
      .where(and(
        eq(countries.isActive, true),
        eq(countries.allowCheckout, true),
        ne(countries.riskLevel, "blocked"),
      ));

    const availableCountries = localCountries
      .filter((country) => providerCodes.has(country.iso2.trim().toUpperCase()))
      .map((country) => ({
        ...country,
        iso2: country.iso2.trim().toUpperCase(),
        phoneCode: country.phoneCode?.trim() ?? "",
        currencyCode: country.currencyCode?.trim().toUpperCase() ?? "",
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    if (!countryCode) {
      return NextResponse.json({
        catalogReady: true,
        countries: availableCountries,
        ordersEnabled: readiness.ordersReady,
      });
    }

    const country = availableCountries.find((item) => item.iso2 === countryCode);
    if (!country) {
      return NextResponse.json({ error: "Top-up service is not available in this country." }, { status: 404 });
    }

    const operators = await getReloadlyCatalog(countryCode);
    return NextResponse.json({ catalogReady: true, ordersEnabled: readiness.ordersReady, country, operators });
  } catch (error) {
    return providerErrorResponse(error);
  }
}
