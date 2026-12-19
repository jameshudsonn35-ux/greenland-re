import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { countries } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canUseNumberCountry } from "@/lib/numbers/country-policy";
import { normalizePvaCatalogName } from "@/lib/numbers/service-logos";
import {
  fetchPvaCountries,
  fetchPvaOperators,
  fetchPvaServiceLogos,
  fetchPvaServices,
  getNumberProviderReadiness,
  getNumberRetailPriceCents,
  NumberProviderError,
} from "@/lib/numbers/provider";
import { getConfiguredNumberProvider, NumberServiceError } from "@/lib/numbers/service";

export const dynamic = "force-dynamic";

function providerErrorResponse(error: unknown) {
  if (error instanceof NumberServiceError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof NumberProviderError) {
    const status = error.kind === "not_configured" ? 503
      : error.kind === "rejected" && error.statusCode === 404 ? 404
        : error.kind === "rejected" ? 400
          : 502;
    if (error.kind !== "not_configured") console.error("Number catalogue request failed:", error.message);
    return NextResponse.json({ error: error.message }, { status });
  }
  console.error("Number catalogue request failed:", error);
  return NextResponse.json({ error: "Could not load the number catalogue." }, { status: 500 });
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const readiness = getNumberProviderReadiness();
  if (!readiness.catalogReady) {
    return NextResponse.json({ catalogReady: false, countries: [], error: readiness.error }, { status: 503 });
  }

  try {
    await getConfiguredNumberProvider();
    const params = new URL(request.url).searchParams;
    const countryCode = params.get("country")?.trim().toUpperCase();
    const serviceCode = params.get("service")?.trim();
    if (countryCode && !/^[A-Z]{2}$/.test(countryCode)) {
      return NextResponse.json({ error: "Choose a valid country." }, { status: 400 });
    }

    if (!countryCode) {
      if (serviceCode) return NextResponse.json({ error: "Choose a country first." }, { status: 400 });
      const [providerCountries, localCountries] = await Promise.all([
        fetchPvaCountries(),
        db.select({
          iso2: countries.iso2,
          name: countries.name,
          phoneCode: countries.phoneCode,
          flagImage: countries.flagImage,
          flagEmoji: countries.flagEmoji,
          isActive: countries.isActive,
          riskLevel: countries.riskLevel,
        })
          .from(countries)
          .orderBy(asc(countries.sortOrder), asc(countries.name)),
      ]);
      const supportedCodes = new Set(providerCountries.map((country) => country.code));
      const availableCountries = localCountries
        .filter(canUseNumberCountry)
        .filter((country) => supportedCodes.has(country.iso2.trim().toUpperCase()))
        .map(({ iso2, name, phoneCode, flagImage, flagEmoji }) => ({
          iso2: iso2.trim().toUpperCase(),
          name,
          phoneCode: phoneCode?.trim() ?? "",
          flagImage,
          flagEmoji,
        }));
      return NextResponse.json({
        catalogReady: true,
        ordersEnabled: readiness.ordersReady,
        provider: readiness.provider,
        countries: availableCountries,
      });
    }

    const [country] = await db
      .select({
        iso2: countries.iso2,
        name: countries.name,
        phoneCode: countries.phoneCode,
        flagImage: countries.flagImage,
        flagEmoji: countries.flagEmoji,
        isActive: countries.isActive,
        riskLevel: countries.riskLevel,
      })
      .from(countries)
      .where(eq(countries.iso2, countryCode))
      .limit(1);
    if (!canUseNumberCountry(country)) {
      return NextResponse.json({ error: "Number service is not available in this country." }, { status: 404 });
    }
    const countryDetails = {
      iso2: country.iso2.trim().toUpperCase(),
      name: country.name,
      phoneCode: country.phoneCode?.trim() ?? "",
      flagImage: country.flagImage,
      flagEmoji: country.flagEmoji,
    };

    const providerCountries = await fetchPvaCountries();
    const providerCountry = providerCountries.find((item) => item.code === countryCode);
    if (!providerCountry) {
      return NextResponse.json({ error: "PVAPins does not currently support this country." }, { status: 404 });
    }

    if (!serviceCode) {
      const services = await fetchPvaServices();
      let serviceLogos = new Map<string, string>();
      try {
        serviceLogos = await fetchPvaServiceLogos(countryCode, [providerCountry.name, countryDetails.name]);
      } catch (error) {
        console.error("Optional PVAPins service image lookup failed:", error);
      }
      return NextResponse.json({
        catalogReady: true,
        country: countryDetails,
        services: services.map((service) => ({
          ...service,
          logoUrl: serviceLogos.get(normalizePvaCatalogName(service.name)) ?? null,
        })),
      });
    }

    const services = await fetchPvaServices();
    const service = services.find((item) => item.code === serviceCode);
    if (!service) {
      return NextResponse.json({ error: "This service is not available in the selected country." }, { status: 404 });
    }

    const operators = await fetchPvaOperators(countryCode, service.code);
    return NextResponse.json({
      catalogReady: true,
      country: countryDetails,
      service,
      operators: operators.map((operator) => ({
        operatorId: operator.operatorId,
        label: operator.label,
        count: operator.count,
        priceCents: getNumberRetailPriceCents(operator.providerPrice),
      })),
      ordersEnabled: readiness.ordersReady,
    });
  } catch (error) {
    return providerErrorResponse(error);
  }
}
