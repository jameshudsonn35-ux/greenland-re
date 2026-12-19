import { readFile } from "node:fs/promises";
import path from "node:path";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { countries } from "@/db/schema";

export type GeoState = {
  source_id: number;
  country_code: string;
  name: string;
  state_code: string | null;
  type: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type GeoCity = {
  source_id: number;
  state_id: number | null;
  country_code: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
};

export type CountryOption = {
  iso2: string;
  iso3: string | null;
  name: string;
  nativeName: string | null;
  phoneCode: string | null;
  currencyCode: string | null;
  currencyName: string | null;
  flagImage: string | null;
  flagEmoji: string | null;
};

const geoDirectory = path.resolve("src/db/data/geo");

export async function getCountries(): Promise<CountryOption[]> {
  return db
    .select({
      iso2: countries.iso2,
      iso3: countries.iso3,
      name: countries.name,
      nativeName: countries.nativeName,
      phoneCode: countries.phoneCode,
      currencyCode: countries.currencyCode,
      currencyName: countries.currencyName,
      flagImage: countries.flagImage,
      flagEmoji: countries.flagEmoji,
    })
    .from(countries)
    .where(eq(countries.isActive, true))
    .orderBy(asc(countries.sortOrder), asc(countries.name));
}

export async function getStatesByCountry(countryCode: string): Promise<GeoState[]> {
  const iso2 = normalizeCountryCode(countryCode);
  const content = await readFile(path.join(geoDirectory, "states.json"), "utf8");
  const states = JSON.parse(content) as GeoState[];
  return states.filter((state) => state.country_code === iso2);
}

export async function getCitiesByCountry(countryCode: string): Promise<GeoCity[]> {
  const iso2 = normalizeCountryCode(countryCode);
  let content: string;
  try {
    content = await readFile(path.join(geoDirectory, "cities", `${iso2}.ndjson`), "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return [];
    throw error;
  }

  return content
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line) as GeoCity);
}

export async function isValidGeoLocation(
  countryCode: string,
  stateName: string,
  cityName: string,
): Promise<boolean> {
  const iso2 = normalizeCountryCode(countryCode);
  const [activeCountries, states] = await Promise.all([
    getCountries(),
    getStatesByCountry(iso2),
  ]);
  if (!activeCountries.some((country) => country.iso2 === iso2)) return false;

  if (states.length === 0) return Boolean(stateName.trim() && cityName.trim());

  const matchingStateIds = new Set(
    states.filter((state) => state.name === stateName).map((state) => state.source_id),
  );
  if (!matchingStateIds.size) return false;

  const cities = await getCitiesByCountry(countryCode);
  const matchingStateCities = cities.filter((city) => matchingStateIds.has(city.state_id ?? -1));
  if (matchingStateCities.length === 0) return Boolean(cityName.trim());
  return matchingStateCities.some((city) => city.name === cityName);
}

function normalizeCountryCode(countryCode: string): string {
  const iso2 = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(iso2)) {
    throw new Error(`Invalid ISO-2 country code: ${countryCode}`);
  }
  return iso2;
}
