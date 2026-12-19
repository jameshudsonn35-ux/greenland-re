import "dotenv/config";
import { sql } from "drizzle-orm";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { db, pool } from "./index";
import { countries } from "./schema";

type GeoCountry = {
  source_id: number | null;
  iso2: string;
  iso3: string | null;
  numeric_code: string | null;
  name: string;
  native_name: string | null;
  official_name: string | null;
  nationality: string | null;
  capital: string | null;
  phone_code: string | null;
  currency_code: string | null;
  currency_name: string | null;
  currency_symbol: string | null;
  tld: string | null;
  region: string | null;
  subregion: string | null;
  languages: Record<string, string> | string[] | null;
  timezones: string[] | null;
  translations: Record<string, string> | null;
  borders: string[] | null;
  latitude: number | null;
  longitude: number | null;
  independent: boolean | null;
  un_member: boolean | null;
  population: number | null;
  area_km2: number | null;
  emoji: string | null;
};

const sourceColumns = {
  sourceId: sql`excluded.source_id`,
  iso3: sql`excluded.iso3`,
  numericCode: sql`excluded.numeric_code`,
  name: sql`excluded.name`,
  nativeName: sql`excluded.native_name`,
  officialName: sql`excluded.official_name`,
  nationality: sql`excluded.nationality`,
  capital: sql`excluded.capital`,
  phoneCode: sql`excluded.phone_code`,
  currencyCode: sql`excluded.currency_code`,
  currencyName: sql`excluded.currency_name`,
  currencySymbol: sql`excluded.currency_symbol`,
  tld: sql`excluded.tld`,
  region: sql`excluded.region`,
  subregion: sql`excluded.subregion`,
  languages: sql`excluded.languages`,
  timezones: sql`excluded.timezones`,
  translations: sql`excluded.translations`,
  borders: sql`excluded.borders`,
  latitude: sql`excluded.latitude`,
  longitude: sql`excluded.longitude`,
  independent: sql`excluded.independent`,
  unMember: sql`excluded.un_member`,
  population: sql`excluded.population`,
  areaKm2: sql`excluded.area_km2`,
  flagImage: sql`excluded.flag_image`,
  flagEmoji: sql`excluded.flag_emoji`,
  updatedAt: new Date(),
};

async function seedCountries(): Promise<void> {
  const filePath = path.resolve("src/db/data/geo/countries.json");
  const raw = await readFile(filePath, "utf8");
  const records: unknown = JSON.parse(raw);
  if (
    !Array.isArray(records) ||
    records.length === 0 ||
    !records.every(
      (record: unknown) =>
        typeof record === "object" &&
        record !== null &&
        "iso2" in record &&
        typeof record.iso2 === "string" &&
        "name" in record &&
        typeof record.name === "string",
    )
  ) {
    throw new Error(`The country dataset is missing or invalid: ${filePath}`);
  }

  const rows = (records as GeoCountry[]).map((country) => {
    const iso2 = country.iso2.toUpperCase();
    const relativeFlagPath = `/images/flags/${iso2.toLowerCase()}.svg`;
    const localFlagPath = path.join(process.cwd(), "public", "images", "flags", `${iso2.toLowerCase()}.svg`);
    return {
      sourceId: country.source_id,
      iso2,
      iso3: country.iso3,
      numericCode: country.numeric_code,
      name: country.name,
      nativeName: country.native_name,
      officialName: country.official_name,
      nationality: country.nationality,
      capital: country.capital,
      phoneCode: country.phone_code,
      currencyCode: country.currency_code,
      currencyName: country.currency_name,
      currencySymbol: country.currency_symbol,
      tld: country.tld,
      region: country.region,
      subregion: country.subregion,
      languages: country.languages,
      timezones: country.timezones,
      translations: country.translations,
      borders: country.borders,
      latitude: country.latitude,
      longitude: country.longitude,
      independent: country.independent,
      unMember: country.un_member,
      population: country.population,
      areaKm2: country.area_km2,
      flagImage: existsSync(localFlagPath) ? relativeFlagPath : null,
      flagEmoji: country.emoji,
    };
  });

  await db
    .insert(countries)
    .values(rows)
    .onConflictDoUpdate({
      target: countries.iso2,
      set: sourceColumns,
    });

  console.info(`Seeded ${rows.length} countries. Admin controls were preserved for existing countries.`);
}

seedCountries()
  .catch((error: unknown) => {
    console.error("Country seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
