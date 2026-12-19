import { calculateNumberRetailPriceCents } from "./pricing";
import {
  buildPvaServiceLogoMap,
  resolvePvaLegacyCountryId,
  type PvaLegacyCountry,
  type PvaLegacyServiceLogo,
} from "./service-logos";

export type NumberProviderErrorKind = "not_configured" | "transport" | "malformed" | "rejected";

export class NumberProviderError extends Error {
  constructor(
    readonly kind: NumberProviderErrorKind,
    message: string,
    readonly statusCode?: number,
    readonly uncertain = false,
  ) {
    super(message);
    this.name = "NumberProviderError";
  }
}

export interface PvaCountry {
  code: string;
  name: string;
}

export interface PvaService {
  code: string;
  name: string;
}

export interface PvaRoute {
  serviceCode: string;
  operatorId: number;
  providerPrice: string;
  count: number | null;
}

export interface PvaOperator extends PvaRoute {
  label: string;
}

export interface PvaOrder {
  id: string;
  phoneNumber: string | null;
  status: "pending" | "active" | "completed" | "cancelled" | "expired";
  otpCode: string | null;
  price: string | number;
  expiresAt: string | null;
  createdAt: string | null;
  expiresInSeconds: number | null;
}

interface ProviderSettings {
  apiKey: string;
  enabled: boolean;
  provider: string;
  markupPercent: string;
  minimumMarkupCents: number;
}

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const API_BASE = "https://api.pvapins.com/api/v1";
const LEGACY_API_BASE = "https://api.pvapins.com/user/api";
const CACHE_MS = 5 * 60_000;
let countriesCache: CacheEntry<PvaCountry[]> | null = null;
let servicesCache: CacheEntry<PvaService[]> | null = null;
let legacyCountriesCache: CacheEntry<PvaLegacyCountry[]> | null = null;
const legacyAppsCache = new Map<number, CacheEntry<PvaLegacyServiceLogo[]>>();

function getSettings(): ProviderSettings {
  const minimumMarkupValue = (process.env.NUMBERS_MINIMUM_MARKUP_CENTS ?? "5").trim();
  return {
    apiKey: (process.env.PVAPINS_API_KEY ?? "").trim(),
    enabled: process.env.NUMBERS_ENABLED === "true",
    provider: (process.env.NUMBERS_PROVIDER ?? "default").trim().toLowerCase(),
    markupPercent: (process.env.NUMBERS_PRICE_MARKUP_PERCENT ?? "25").trim(),
    minimumMarkupCents: /^\d+$/.test(minimumMarkupValue) ? Number(minimumMarkupValue) : -1,
  };
}

export function getNumberProviderReadiness() {
  const settings = getSettings();
  let error: string | null = settings.provider !== "default" && settings.provider !== "pvapins"
    ? "NUMBERS_PROVIDER must be set to default or pvapins until additional provider adapters are installed."
    : !settings.apiKey
      ? "Set PVAPINS_API_KEY to the API key from your PVAPins dashboard."
      : null;

  if (!error) {
    try {
      calculateNumberRetailPriceCents("1", settings.markupPercent, settings.minimumMarkupCents);
    } catch (pricingError) {
      error = pricingError instanceof Error ? pricingError.message : "Number pricing configuration is invalid.";
    }
  }

  const checkoutError = error
    ?? (!settings.enabled ? "Number checkout is disabled. Set NUMBERS_ENABLED=true to enable orders." : null);

  return {
    catalogReady: error === null,
    ordersReady: checkoutError === null,
    provider: settings.provider === "default" ? "default provider" : settings.provider,
    error,
    checkoutError,
  };
}

export function getNumberRetailPriceCents(providerPrice: string | number): number {
  const settings = getSettings();
  return calculateNumberRetailPriceCents(
    providerPrice,
    settings.markupPercent,
    settings.minimumMarkupCents,
  );
}

function configuredApiKey(): string {
  const readiness = getNumberProviderReadiness();
  if (!readiness.catalogReady) {
    throw new NumberProviderError("not_configured", readiness.error ?? "Number provider is not configured.");
  }
  return getSettings().apiKey;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeText(value: unknown, limit: number): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

function parsePrice(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const price = String(value).trim();
  return /^\d{1,10}(?:\.\d{1,8})?$/.test(price) && Number(price) > 0 ? price : null;
}

function parseRoute(value: unknown, fallbackServiceCode?: string): PvaRoute | null {
  if (!isRecord(value)) return null;
  const responseServiceCode = safeText(value.service, 100);
  if (responseServiceCode && fallbackServiceCode && responseServiceCode !== fallbackServiceCode) return null;
  const serviceCode = responseServiceCode || fallbackServiceCode || "";
  const operatorId = Number(value.operator);
  const providerPrice = parsePrice(value.price);
  const count = value.count === null || value.count === undefined ? null : Number(value.count);
  if (
    !serviceCode
    || !/^[a-zA-Z0-9._-]+$/.test(serviceCode)
    || !Number.isSafeInteger(operatorId)
    || operatorId < 1
    || !providerPrice
    || (count !== null && (!Number.isSafeInteger(count) || count < 0))
  ) {
    return null;
  }
  return { serviceCode, operatorId, providerPrice, count };
}

async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
  const apiKey = configuredApiKey();
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        "X-API-Key": apiKey,
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new NumberProviderError(
      "transport",
      "PVAPins could not be reached. Retry the request shortly.",
      undefined,
      init?.method === "POST",
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new NumberProviderError(
      "malformed",
      "PVAPins returned an invalid response.",
      response.status,
      init?.method === "POST",
    );
  }
  if (!response.ok) {
    const rawMessage = isRecord(data) && isRecord(data.error) ? data.error.message : isRecord(data) ? data.message : null;
    const errorCode = isRecord(data) && isRecord(data.error) ? safeText(data.error.code, 80) : "";
    const message = safeText(rawMessage, 240) || `PVAPins rejected the request (${response.status}).`;
    throw new NumberProviderError(
      response.status >= 500 ? "transport" : "rejected",
      message,
      response.status,
      response.status >= 500 || errorCode === "IN_FLIGHT",
    );
  }
  return data;
}

async function requestLegacyCatalogJson(endpoint: "load_countries.php" | "load_apps.php", countryId?: number): Promise<unknown> {
  const url = new URL(`${LEGACY_API_BASE}/${endpoint}`);
  if (countryId !== undefined) url.searchParams.set("country_id", String(countryId));

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new NumberProviderError("transport", "PVAPins service images could not be reached.");
  }
  if (!response.ok) {
    throw new NumberProviderError("transport", `PVAPins service image catalogue returned HTTP ${response.status}.`, response.status);
  }
  try {
    return await response.json();
  } catch {
    throw new NumberProviderError("malformed", "PVAPins returned an invalid service image catalogue.", response.status);
  }
}

function cached<T>(entry: CacheEntry<T> | null): T | null {
  return entry && entry.expiresAt > Date.now() ? entry.value : null;
}

async function fetchPvaLegacyCountries(): Promise<PvaLegacyCountry[]> {
  const fromCache = cached(legacyCountriesCache);
  if (fromCache) return fromCache;
  const data = await requestLegacyCatalogJson("load_countries.php");
  if (!Array.isArray(data)) {
    throw new NumberProviderError("malformed", "PVAPins returned an invalid legacy country catalogue.");
  }
  const countries = data.flatMap((item): PvaLegacyCountry[] => {
    if (!isRecord(item)) return [];
    const id = Number(item.id);
    const name = safeText(item.full_name, 120);
    return Number.isSafeInteger(id) && id > 0 && name ? [{ id, name }] : [];
  });
  legacyCountriesCache = { expiresAt: Date.now() + CACHE_MS, value: countries };
  return countries;
}

async function fetchPvaLegacyApps(countryId: number): Promise<PvaLegacyServiceLogo[]> {
  const fromCache = cached(legacyAppsCache.get(countryId) ?? null);
  if (fromCache) return fromCache;
  const data = await requestLegacyCatalogJson("load_apps.php", countryId);
  if (!Array.isArray(data)) {
    throw new NumberProviderError("malformed", "PVAPins returned an invalid legacy service image catalogue.");
  }
  const apps = data.flatMap((item): PvaLegacyServiceLogo[] => {
    if (!isRecord(item)) return [];
    const name = safeText(item.full_name, 160);
    const picture = safeText(item.picture, 2048);
    return name ? [{ name, picture }] : [];
  });
  legacyAppsCache.set(countryId, { expiresAt: Date.now() + CACHE_MS, value: apps });
  return apps;
}

export async function fetchPvaServiceLogos(countryCode: string, countryNames: string[]): Promise<Map<string, string>> {
  const normalizedCode = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalizedCode)) {
    throw new NumberProviderError("rejected", "Choose a valid country for service images.");
  }
  const legacyCountries = await fetchPvaLegacyCountries();
  const legacyCountryId = resolvePvaLegacyCountryId(normalizedCode, countryNames, legacyCountries);
  if (legacyCountryId === null) return new Map();
  return buildPvaServiceLogoMap(await fetchPvaLegacyApps(legacyCountryId));
}

export async function fetchPvaCountries(): Promise<PvaCountry[]> {
  const fromCache = cached(countriesCache);
  if (fromCache) return fromCache;
  const data = await requestJson("/countries");
  if (!isRecord(data) || !Array.isArray(data.countries)) {
    throw new NumberProviderError("malformed", "PVAPins returned an invalid country catalogue.");
  }
  const countries = data.countries.flatMap((item): PvaCountry[] => {
    if (!isRecord(item)) return [];
    const code = safeText(item.code, 2).toUpperCase();
    const name = safeText(item.name, 100);
    return /^[A-Z]{2}$/.test(code) && name ? [{ code, name }] : [];
  });
  countriesCache = { expiresAt: Date.now() + CACHE_MS, value: countries };
  return countries;
}

export async function fetchPvaServices(): Promise<PvaService[]> {
  const fromCache = cached(servicesCache);
  if (fromCache) return fromCache;
  const data = await requestJson("/services");
  if (!isRecord(data) || !Array.isArray(data.services)) {
    throw new NumberProviderError("malformed", "PVAPins returned an invalid service catalogue.");
  }
  const services = data.services.flatMap((item): PvaService[] => {
    if (!isRecord(item)) return [];
    const code = safeText(item.code, 100);
    const name = safeText(item.name, 120);
    return code && name ? [{ code, name }] : [];
  });
  servicesCache = { expiresAt: Date.now() + CACHE_MS, value: services };
  return services;
}

export async function fetchPvaOperators(countryCode: string, serviceCode: string): Promise<PvaOperator[]> {
  const normalizedCountry = countryCode.trim().toUpperCase();
  const normalizedService = serviceCode.trim();
  if (!/^[A-Z]{2}$/.test(normalizedCountry) || !/^[a-zA-Z0-9._-]{1,100}$/.test(normalizedService)) {
    throw new NumberProviderError("rejected", "Choose a valid country and service.");
  }
  const query = new URLSearchParams({ country: normalizedCountry, service: normalizedService });
  const data = await requestJson(`/operators?${query}`);
  if (!isRecord(data) || !Array.isArray(data.operators)) {
    throw new NumberProviderError("malformed", "PVAPins returned an invalid operator list.");
  }
  return data.operators.flatMap((item): PvaOperator[] => {
    const route = parseRoute(item, normalizedService);
    if (!route || !isRecord(item)) return [];
    return [{
      ...route,
      label: safeText(item.label, 80) || `Operator ${route.operatorId}`,
    }];
  });
}

function parseOrder(data: unknown): PvaOrder {
  if (!isRecord(data)) throw new NumberProviderError("malformed", "PVAPins returned an invalid order response.");
  const id = safeText(data.id, 100);
  const status = safeText(data.status, 20);
  const price = parsePrice(data.price);
  const phoneNumber = data.phoneNumber === null ? null : safeText(data.phoneNumber, 40);
  const otpCode = data.otpCode === null || data.otpCode === undefined ? null : safeText(data.otpCode, 100);
  const expiresAt = data.expiresAt === null || data.expiresAt === undefined ? null : safeText(data.expiresAt, 64);
  const createdAt = data.createdAt === null || data.createdAt === undefined ? null : safeText(data.createdAt, 64);
  const expiresInSeconds = Number(data.expires_in);
  if (
    !id
    || !["pending", "active", "completed", "cancelled", "expired"].includes(status)
    || !price
    || (phoneNumber !== null && !/^\+?[0-9 ()-]{6,40}$/.test(phoneNumber))
  ) {
    throw new NumberProviderError("malformed", "PVAPins returned an incomplete order response.");
  }
  return {
    id,
    phoneNumber,
    status: status as PvaOrder["status"],
    otpCode,
    price,
    expiresAt,
    createdAt,
    expiresInSeconds: Number.isSafeInteger(expiresInSeconds) && expiresInSeconds > 0 ? expiresInSeconds : null,
  };
}

export async function createPvaOrder(input: {
  countryCode: string;
  serviceCode: string;
  operatorId: number;
  idempotencyKey: string;
}): Promise<PvaOrder> {
  const data = await requestJson("/orders", {
    method: "POST",
    headers: { "Idempotency-Key": input.idempotencyKey },
    body: JSON.stringify({
      country: input.countryCode,
      service: input.serviceCode,
      operator: input.operatorId,
    }),
  });
  return parseOrder(data);
}

export async function fetchPvaOrder(providerOrderId: string): Promise<PvaOrder> {
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(providerOrderId)) {
    throw new NumberProviderError("malformed", "Stored provider order ID is invalid.");
  }
  return parseOrder(await requestJson(`/orders/${encodeURIComponent(providerOrderId)}`));
}
