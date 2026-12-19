export interface PvaLegacyCountry {
  id: number;
  name: string;
}

export interface PvaLegacyServiceLogo {
  name: string;
  picture: string;
}

const COUNTRY_ALIASES: Record<string, string[]> = {
  GB: ["uk", "great britain"],
  US: ["usa", "united states of america"],
};

export function normalizePvaCatalogName(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

export function resolvePvaLegacyCountryId(
  countryCode: string,
  countryNames: string[],
  legacyCountries: PvaLegacyCountry[],
): number | null {
  const preferredNames = new Set(countryNames.map(normalizePvaCatalogName).filter(Boolean));
  const exactMatches = legacyCountries.filter((country) => preferredNames.has(normalizePvaCatalogName(country.name)));
  if (exactMatches.length === 1) return exactMatches[0].id;
  if (exactMatches.length > 1) return null;

  const aliases = new Set((COUNTRY_ALIASES[countryCode.toUpperCase()] ?? []).map(normalizePvaCatalogName));
  const aliasMatches = legacyCountries.filter((country) => aliases.has(normalizePvaCatalogName(country.name)));
  return aliasMatches.length === 1 ? aliasMatches[0].id : null;
}

function safePvaLogoUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const trustedHost = url.hostname === "pvapins.com" || url.hostname.endsWith(".pvapins.com");
    if (
      url.protocol !== "https:"
      || !trustedHost
      || url.port
      || url.username
      || url.password
      || !url.pathname.startsWith("/uploads/images/")
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function buildPvaServiceLogoMap(apps: PvaLegacyServiceLogo[]): Map<string, string> {
  const candidates = new Map<string, { count: number; picture: string | null }>();
  for (const app of apps) {
    const name = normalizePvaCatalogName(app.name);
    if (!name) continue;
    const existing = candidates.get(name);
    if (existing) {
      existing.count += 1;
    } else {
      candidates.set(name, { count: 1, picture: safePvaLogoUrl(app.picture) });
    }
  }

  const logos: [string, string][] = [];
  for (const [name, candidate] of candidates) {
    if (candidate.count === 1 && candidate.picture) logos.push([name, candidate.picture]);
  }
  return new Map(logos);
}
