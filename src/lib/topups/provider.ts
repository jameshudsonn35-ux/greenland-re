import { calculateTopupPriceCents } from "./pricing";

export type TopupProviderErrorKind = "not_configured" | "transport" | "malformed" | "rejected";

export class TopupProviderError extends Error {
  constructor(
    readonly kind: TopupProviderErrorKind,
    message: string,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = "TopupProviderError";
  }
}

interface ReloadlyCountry {
  isoName?: unknown;
  isoCode?: unknown;
  code?: unknown;
  name?: unknown;
  currencyCode?: unknown;
}

interface ReloadlyOperator {
  id?: unknown;
  name?: unknown;
  bundle?: unknown;
  data?: unknown;
  pin?: unknown;
  supportsLocalAmounts?: unknown;
  senderCurrencyCode?: unknown;
  destinationCurrencyCode?: unknown;
  denominationType?: unknown;
  fixedAmounts?: unknown;
  localFixedAmounts?: unknown;
  suggestedAmounts?: unknown;
  suggestedAmountsMap?: unknown;
  fixedAmountsDescriptions?: unknown;
  localFixedAmountsDescriptions?: unknown;
  minAmount?: unknown;
  maxAmount?: unknown;
}

export interface TopupProduct {
  id: string;
  operatorId: string;
  operatorName: string;
  type: "airtime" | "data";
  label: string;
  providerAmount: string;
  providerCurrencyCode: string;
  requestAmount: string;
  useLocalAmount: boolean;
  destinationAmount: string | null;
  destinationCurrencyCode: string;
  priceCents: number;
}

export interface TopupOperator {
  id: string;
  name: string;
  type: "airtime" | "data";
  products: TopupProduct[];
}

export type ReloadlyTopupStatus = "completed" | "processing" | "failed" | "unknown";

export interface TopupProviderSettings {
  environment: "sandbox" | "live";
  environmentValue: string;
  clientId: string;
  clientSecret: string;
  marginPercent: string;
  enabled: boolean;
  provider: string;
}

interface TokenResponse {
  token: string;
  expiresAt: number;
  key: string;
}

interface OperatorCacheEntry {
  expiresAt: number;
  operators: ReloadlyOperator[];
}

const TOKEN_URL = "https://auth.reloadly.com/oauth/token";
const CACHE_DURATION_MS = 5 * 60_000;
let tokenCache: TokenResponse | null = null;
let tokenRequest: Promise<string> | null = null;
let countriesCache: { expiresAt: number; countries: ReloadlyCountry[] } | null = null;
const operatorCache = new Map<string, OperatorCacheEntry>();

function getSettings(): TopupProviderSettings {
  const environmentValue = (process.env.RELOADLY_ENVIRONMENT ?? "sandbox").trim().toLowerCase();
  return {
    environment: environmentValue === "live" ? "live" : "sandbox",
    environmentValue,
    clientId: (process.env.RELOADLY_CLIENT_ID ?? "").trim(),
    clientSecret: (process.env.RELOADLY_CLIENT_SECRET ?? "").trim(),
    marginPercent: (process.env.TOPUPS_PRICE_MARGIN_PERCENT ?? "10").trim(),
    enabled: process.env.TOPUPS_ENABLED === "true",
    provider: (process.env.TOPUPS_PROVIDER ?? "reloadly").trim().toLowerCase(),
  };
}

export function getTopupProviderReadiness() {
  const settings = getSettings();
  const marginValid = /^\d{1,3}(\.\d{1,8})?$/.test(settings.marginPercent)
    && Number(settings.marginPercent) <= 300;
  const error = settings.provider !== "reloadly"
    ? "TOPUPS_PROVIDER must be set to reloadly."
    : !["sandbox", "live"].includes(settings.environmentValue)
      ? "RELOADLY_ENVIRONMENT must be sandbox or live."
      : !settings.clientId || !settings.clientSecret
        ? "Set RELOADLY_CLIENT_ID and RELOADLY_CLIENT_SECRET."
        : !marginValid
          ? "TOPUPS_PRICE_MARGIN_PERCENT must be between 0 and 300."
          : null;
  const checkoutError = error
    ?? (!settings.enabled ? "Top-up checkout is disabled. Set TOPUPS_ENABLED=true to enable orders."
      : settings.environment === "sandbox" && process.env.NODE_ENV === "production"
        ? "Sandbox checkout is disabled in production. Switch to live credentials before enabling orders."
        : null);
  const configured = error === null;
  return {
    catalogReady: configured,
    ordersReady: checkoutError === null,
    environment: settings.environment,
    provider: settings.provider,
    error,
    checkoutError,
  };
}

function configuredSettings(requireEnabled = false): TopupProviderSettings {
  const settings = getSettings();
  if (requireEnabled && !settings.enabled) {
    throw new TopupProviderError("not_configured", "Top-up checkout is disabled.");
  }
  if (settings.provider !== "reloadly") {
    throw new TopupProviderError("not_configured", "TOPUPS_PROVIDER must be set to reloadly.");
  }
  if (!["sandbox", "live"].includes(settings.environmentValue)) {
    throw new TopupProviderError("not_configured", "RELOADLY_ENVIRONMENT must be sandbox or live.");
  }
  if (requireEnabled && settings.environment === "sandbox" && process.env.NODE_ENV === "production") {
    throw new TopupProviderError("not_configured", "Sandbox checkout is disabled in production.");
  }
  if (!settings.clientId || !settings.clientSecret) {
    throw new TopupProviderError("not_configured", "Reloadly client credentials are not configured.");
  }
  if (!/^\d{1,3}(\.\d{1,8})?$/.test(settings.marginPercent) || Number(settings.marginPercent) > 300) {
    throw new TopupProviderError("not_configured", "TOPUPS_PRICE_MARGIN_PERCENT must be between 0 and 300.");
  }
  return settings;
}

function apiBase(environment: TopupProviderSettings["environment"]): string {
  return environment === "live"
    ? "https://topups.reloadly.com"
    : "https://topups-sandbox.reloadly.com";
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

function decimal(value: unknown): string | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0 || value > 1_000_000_000) return null;
    value = value.toFixed(8).replace(/0+$/, "").replace(/\.$/, "");
  }
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return /^\d{1,10}(\.\d{1,8})?$/.test(normalized) && Number(normalized) > 0
    ? normalized
    : null;
}

function decimalFromMap(map: unknown, senderAmount: string): string | null {
  if (!isRecord(map)) return null;
  const match = Object.entries(map).find(([key]) => Number(key) === Number(senderAmount))?.[1];
  if (isRecord(match)) {
    return decimal(match.localAmount ?? match.destinationAmount ?? match.amount);
  }
  return decimal(match);
}

function amountDescription(descriptions: unknown, amount: string): string | null {
  if (!isRecord(descriptions)) return null;
  const match = Object.entries(descriptions).find(([key]) => Number(key) === Number(amount))?.[1];
  return safeText(match, 120) || null;
}

function amounts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const parsed = decimal(item);
    return parsed ? [parsed] : [];
  });
}

export function mapReloadlyOperators(
  input: unknown[],
  marginPercent: string,
): TopupOperator[] {
  const operators = new Map<string, TopupOperator>();
  const offerLimit = 5_000;
  let offerCount = 0;

  for (const value of input) {
    if (!isRecord(value)) continue;
    const operator = value as ReloadlyOperator;
    const id = safeText(operator.id, 30);
    const name = safeText(operator.name, 120);
    const senderCurrencyCode = safeText(operator.senderCurrencyCode, 3).toUpperCase();
    const destinationCurrencyCode = safeText(operator.destinationCurrencyCode, 3).toUpperCase();
    const numericProviderId = Number(id);
    const providerId = /^\d{1,20}$/.test(id) && Number.isSafeInteger(numericProviderId) && numericProviderId > 0
      ? id
      : "";
    if (!providerId || !name || senderCurrencyCode !== "USD" || !/^[A-Z]{3}$/.test(destinationCurrencyCode)) continue;
    if (operator.pin === true) continue;

    const type = operator.data === true || operator.bundle === true ? "data" : "airtime";
    const supportsLocalAmounts = operator.supportsLocalAmounts === true;
    const fixedAmounts = amounts(operator.fixedAmounts);
    const localFixedAmounts = amounts(operator.localFixedAmounts);
    const fixed = fixedAmounts.length > 0;
    const senderAmounts = fixed
      ? fixedAmounts
      : amounts(operator.suggestedAmounts);
    const currentOffers: TopupProduct[] = [];

    for (let index = 0; index < senderAmounts.length; index++) {
      if (offerCount + currentOffers.length >= offerLimit) break;
      const providerAmount = senderAmounts[index];
      const localAmount = fixed
        ? localFixedAmounts[index] ?? null
        : decimalFromMap(operator.suggestedAmountsMap, providerAmount);
      const useLocalAmount = supportsLocalAmounts && localAmount !== null;
      const requestAmount = useLocalAmount ? localAmount : providerAmount;
      const descriptions = useLocalAmount
        ? operator.localFixedAmountsDescriptions
        : operator.fixedAmountsDescriptions;
      const description = amountDescription(descriptions, useLocalAmount ? localAmount : providerAmount);
      const label = description ?? (type === "data" ? "Data bundle" : "Airtime top-up");
      let priceCents: number;
      try {
        priceCents = calculateTopupPriceCents(providerAmount, marginPercent);
      } catch (error) {
        if (error instanceof Error && error.message === "Top-up price exceeds the supported limit.") continue;
        throw error;
      }
      currentOffers.push({
        id: `reloadly:${providerId}:${type}:${fixed ? "fixed" : "suggested"}:${providerAmount}:${localAmount ?? "sender"}`,
        operatorId: providerId,
        operatorName: name,
        type,
        label,
        providerAmount,
        providerCurrencyCode: senderCurrencyCode,
        requestAmount,
        useLocalAmount,
        destinationAmount: useLocalAmount ? localAmount : null,
        destinationCurrencyCode,
        priceCents,
      });
    }

    if (currentOffers.length === 0) continue;
    offerCount += currentOffers.length;
    const key = `${providerId}:${type}`;
    const existing = operators.get(key);
    if (existing) {
      existing.products.push(...currentOffers);
    } else {
      operators.set(key, { id: key, name, type, products: currentOffers });
    }
  }

  return [...operators.values()]
    .map((operator) => ({
      ...operator,
      products: operator.products.sort((a, b) => Number(a.providerAmount) - Number(b.providerAmount)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length > 2_000_000) {
    throw new TopupProviderError("malformed", "Reloadly response exceeded the accepted size.");
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new TopupProviderError("malformed", "Reloadly returned an unreadable response.");
  }
}

async function getAccessToken(): Promise<string> {
  const settings = configuredSettings();
  const base = apiBase(settings.environment);
  const key = `${settings.clientId}:${settings.environment}`;
  if (tokenCache?.key === key && tokenCache.expiresAt > Date.now() + 60_000) {
    return tokenCache.token;
  }
  if (tokenRequest) return tokenRequest;

  tokenRequest = (async () => {
    let response: Response;
    try {
      response = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: settings.clientId,
          client_secret: settings.clientSecret,
          grant_type: "client_credentials",
          audience: base,
        }),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new TopupProviderError("transport", "Could not reach Reloadly authentication.");
    }
    const payload = await readJson(response);
    if (!response.ok) {
      throw new TopupProviderError(
        response.status >= 500 ? "transport" : "not_configured",
        "Reloadly authentication failed. Check the credentials and selected environment.",
      );
    }
    if (!isRecord(payload) || typeof payload.access_token !== "string" || !payload.access_token) {
      throw new TopupProviderError("malformed", "Reloadly authentication response is invalid.");
    }
    const expiresIn = Number(payload.expires_in);
    const expiresAt = Date.now() + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600) * 1000;
    tokenCache = { token: payload.access_token, expiresAt, key };
    return payload.access_token;
  })();

  try {
    return await tokenRequest;
  } finally {
    tokenRequest = null;
  }
}

async function requestReloadly(path: string, init: RequestInit = {}, accessToken?: string): Promise<unknown> {
  const settings = configuredSettings();
  const token = accessToken ?? await getAccessToken();
  let response: Response;
  try {
    response = await fetch(`${apiBase(settings.environment)}${path}`, {
      ...init,
      headers: {
        Accept: "application/com.reloadly.topups-v1+json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...init.headers,
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new TopupProviderError("transport", "Could not reach Reloadly or the request timed out.");
  }

  const payload = await readJson(response);
  if (!response.ok) {
    const kind = response.status === 409 || response.status === 429 || response.status >= 500
      ? "transport"
      : "rejected";
    throw new TopupProviderError(kind, `Reloadly returned HTTP ${response.status}.`, response.status);
  }
  return payload;
}

export async function fetchReloadlyCountries(): Promise<ReloadlyCountry[]> {
  configuredSettings();
  if (countriesCache && countriesCache.expiresAt > Date.now()) return countriesCache.countries;
  const payload = await requestReloadly("/countries");
  if (!Array.isArray(payload)) {
    throw new TopupProviderError("malformed", "Reloadly country catalogue has an unexpected format.");
  }
  countriesCache = {
    countries: payload as ReloadlyCountry[],
    expiresAt: Date.now() + 30 * 60_000,
  };
  return countriesCache.countries;
}

export function reloadlyCountryCode(country: ReloadlyCountry): string {
  return safeText(country.isoName ?? country.isoCode ?? country.code, 2).toUpperCase();
}

export async function fetchReloadlyOperators(countryCode: string, refresh = false): Promise<ReloadlyOperator[]> {
  const iso2 = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(iso2)) {
    throw new TopupProviderError("malformed", "Country code must be a two-letter ISO code.");
  }
  const settings = configuredSettings();
  const cached = operatorCache.get(iso2);
  if (!refresh && cached && cached.expiresAt > Date.now()) return cached.operators;

  const query = new URLSearchParams({
    includeData: "true",
    includeBundles: "true",
    includePin: "false",
    includeFixed: "true",
    includeRange: "true",
    suggestedAmounts: "true",
    suggestedAmountsMap: "true",
  });
  const payload = await requestReloadly(`/operators/countries/${iso2}?${query.toString()}`);
  if (!Array.isArray(payload)) {
    throw new TopupProviderError("malformed", "Reloadly operator catalogue has an unexpected format.");
  }
  const operators = payload as ReloadlyOperator[];
  operatorCache.set(iso2, { operators, expiresAt: Date.now() + CACHE_DURATION_MS });
  return operators;
}

export async function getReloadlyCatalog(countryCode: string, refresh = false): Promise<TopupOperator[]> {
  const settings = configuredSettings();
  const operators = await fetchReloadlyOperators(countryCode, refresh);
  return mapReloadlyOperators(operators, settings.marginPercent);
}

export type TopupSubmission =
  | {
      kind: "accepted";
      transactionId: string;
      operatorTransactionId: string | null;
      providerStatus: string | null;
      status: ReloadlyTopupStatus;
    }
  | { kind: "rejected"; message: string }
  | { kind: "ambiguous"; message: string };

export async function submitReloadlyTopup(input: {
  operatorId: string;
  amount: string;
  useLocalAmount: boolean;
  countryCode: string;
  phone: string;
  customIdentifier: string;
}): Promise<TopupSubmission> {
  const numericOperatorId = Number(input.operatorId);
  if (!/^\d{1,20}$/.test(input.operatorId) || !Number.isSafeInteger(numericOperatorId) || numericOperatorId <= 0) {
    return { kind: "rejected", message: "Selected operator is invalid." };
  }
  let token: string;
  try {
    configuredSettings(true);
    token = await getAccessToken();
  } catch {
    return { kind: "rejected", message: "Reloadly authentication failed; the top-up request was not sent." };
  }

  let payload: unknown;
  try {
    payload = await requestReloadly("/topups", {
      method: "POST",
      body: JSON.stringify({
        operatorId: numericOperatorId,
        amount: Number(input.amount),
        useLocalAmount: input.useLocalAmount,
        recipientPhone: { number: input.phone, countryCode: input.countryCode },
        customIdentifier: input.customIdentifier,
      }),
    }, token);
  } catch (error) {
    if (error instanceof TopupProviderError && error.kind === "rejected") {
      return { kind: "rejected", message: "Reloadly rejected this top-up request." };
    }
    return {
      kind: "ambiguous",
      message: "Reloadly did not confirm the request. It will not be retried automatically.",
    };
  }

  if (!isRecord(payload)) {
    return { kind: "ambiguous", message: "Reloadly returned an unconfirmed top-up response." };
  }
  const transactionId = safeText(payload.transactionId, 30);
  if (!/^\d{1,20}$/.test(transactionId)) {
    return { kind: "ambiguous", message: "Reloadly did not confirm a transaction ID." };
  }
  const providerStatus = safeText(payload.status, 60) || null;
  const normalized = providerStatus?.toLowerCase() ?? "";
  const status: ReloadlyTopupStatus =
    normalized.includes("success") || normalized.includes("complete") ? "completed"
      : normalized.includes("fail") || normalized.includes("error") ? "failed"
        : normalized.includes("process") || normalized.includes("pending") ? "processing"
          : providerStatus ? "unknown" : "processing";
  return {
    kind: "accepted",
    transactionId,
    operatorTransactionId: safeText(payload.operatorTransactionId, 120) || null,
    providerStatus,
    status,
  };
}

export interface ReloadlyTransactionStatus {
  status: ReloadlyTopupStatus;
  rawStatus: string;
  transactionId: string | null;
  operatorTransactionId: string | null;
}

export async function fetchReloadlyTransactionByCustomIdentifier(
  customIdentifier: string,
): Promise<ReloadlyTransactionStatus | null> {
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(customIdentifier)) {
    throw new TopupProviderError("malformed", "Top-up reference is invalid.");
  }
  let payload: unknown;
  try {
    payload = await requestReloadly(`/topups/reports/transactions/${encodeURIComponent(customIdentifier)}`);
  } catch (error) {
    if (error instanceof TopupProviderError && error.statusCode === 404) return null;
    throw error;
  }
  if (!isRecord(payload)) {
    throw new TopupProviderError("malformed", "Reloadly transaction report has an unexpected format.");
  }
  const rawStatus = safeText(payload.status, 60);
  const normalized = rawStatus.toLowerCase();
  const status: ReloadlyTopupStatus =
    normalized.includes("success") || normalized.includes("complete") ? "completed"
      : normalized.includes("fail") || normalized.includes("error") || normalized.includes("cancel") ? "failed"
        : normalized.includes("process") || normalized.includes("pending") ? "processing"
          : "unknown";
  const transactionId = safeText(payload.transactionId, 30);
  return {
    status,
    rawStatus,
    transactionId: /^\d{1,20}$/.test(transactionId) ? transactionId : null,
    operatorTransactionId: safeText(payload.operatorTransactionId, 120) || null,
  };
}
