export type BoostProviderErrorKind = "not_configured" | "transport" | "malformed" | "rejected";

export class BoostProviderError extends Error {
  constructor(
    readonly kind: BoostProviderErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "BoostProviderError";
  }
}

export interface ProviderService {
  id: string;
  name: string;
  category: string;
  ratePerThousand: string;
  minQuantity: number;
  maxQuantity: number;
  refillSupported: boolean;
  cancelSupported: boolean;
}

export interface ProviderOrderStatus {
  status: "pending" | "processing" | "completed" | "partial" | "cancelled" | "failed" | "unknown";
  rawStatus: string;
  remaining: number | null;
}

export interface BoostProviderSettings {
  apiUrl: string;
  apiKey: string;
  currency: string;
  marginPercent: string;
  resaleAuthorized: boolean;
}

const ALLOWED_PROVIDER_DOMAINS = ["justanotherpanel.com", "justanotherpanel.live"] as const;

function getSettings(): BoostProviderSettings {
  return {
    apiUrl: (process.env.BOOST_JAP_API_URL ?? "").trim(),
    apiKey: (process.env.BOOST_JAP_API_KEY ?? "").trim(),
    currency: (process.env.BOOST_JAP_CURRENCY ?? "USD").trim().toUpperCase(),
    marginPercent: (process.env.BOOST_PRICE_MARGIN_PERCENT ?? "25").trim(),
    resaleAuthorized: process.env.BOOST_JAP_RESALE_AUTHORIZED === "true",
  };
}

export function getBoostProviderReadiness() {
  const settings = getSettings();
  const apiUrlValid = isAllowedProviderUrl(settings.apiUrl);
  const marginValid = /^\d{1,3}(\.\d{1,4})?$/.test(settings.marginPercent)
    && Number(settings.marginPercent) <= 300;
  const catalogReady = apiUrlValid && settings.apiKey.length > 0 && marginValid;

  return {
    catalogReady: catalogReady && settings.currency === "USD",
    ordersReady: catalogReady && settings.currency === "USD" && settings.resaleAuthorized,
    currency: settings.currency,
    resaleAuthorized: settings.resaleAuthorized,
  };
}

function isAllowedProviderUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:"
      && (url.port === "" || url.port === "443")
      && url.username === ""
      && url.password === ""
      && ALLOWED_PROVIDER_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

function configuredSettings(): BoostProviderSettings {
  const settings = getSettings();
  if (!settings.apiKey || !isAllowedProviderUrl(settings.apiUrl)) {
    throw new BoostProviderError(
      "not_configured",
      "Set BOOST_JAP_API_KEY and use an HTTPS URL on an approved JustAnotherPanel domain.",
    );
  }
  if (!/^[A-Z]{3}$/.test(settings.currency)) {
    throw new BoostProviderError("not_configured", "BOOST_JAP_CURRENCY must be a three-letter currency code.");
  }
  if (settings.currency !== "USD") {
    throw new BoostProviderError("not_configured", "Boost checkout currently supports USD provider accounts only.");
  }
  if (!/^\d{1,3}(\.\d{1,4})?$/.test(settings.marginPercent) || Number(settings.marginPercent) > 300) {
    throw new BoostProviderError("not_configured", "BOOST_PRICE_MARGIN_PERCENT must be between 0 and 300.");
  }
  return settings;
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

function decimal(value: unknown, allowZero = false): string | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0 || value > 1_000_000_000) return null;
    value = value.toFixed(8).replace(/0+$/, "").replace(/\.$/, "");
  }
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  const parsed = Number(normalized);
  return /^\d{1,10}(\.\d{1,8})?$/.test(normalized)
    && (allowZero ? parsed >= 0 : parsed > 0)
    ? normalized
    : null;
}

async function call(
  action: string,
  params: Record<string, string | number> = {},
  retryRead = false,
): Promise<unknown> {
  const settings = configuredSettings();
  const attempts = retryRead ? 3 : 1;
  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const body = new URLSearchParams({
        key: settings.apiKey,
        action,
        ...Object.fromEntries(Object.entries(params).map(([key, value]) => [key, String(value)])),
      });
      const response = await fetch(settings.apiUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "Greenland/1.0",
        },
        body,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
      });
      if (response.status !== 200) {
        throw new BoostProviderError("transport", `Provider responded with HTTP ${response.status}.`);
      }

      const text = await response.text();
      if (text.length > 2_000_000) {
        throw new BoostProviderError("malformed", "Provider response exceeded the accepted size.");
      }
      let payload: unknown;
      try {
        payload = JSON.parse(text);
      } catch {
        throw new BoostProviderError("malformed", "Provider returned an unreadable response.");
      }
      if (!isRecord(payload) && !Array.isArray(payload)) {
        throw new BoostProviderError("malformed", "Provider response has an unexpected format.");
      }
      if (isRecord(payload) && typeof payload.error === "string") {
        const message = safeText(payload.error.replace(settings.apiKey, "[redacted]"), 180);
        throw new BoostProviderError("rejected", message || "Provider rejected the request.");
      }
      return payload;
    } catch (error) {
      lastError = error;
      if (error instanceof BoostProviderError && error.kind !== "transport") throw error;
      if (!retryRead || attempt === attempts - 1) break;
      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
    }
  }

  if (lastError instanceof BoostProviderError) throw lastError;
  throw new BoostProviderError("transport", "Provider could not be reached or timed out.");
}

export async function fetchProviderCatalog(): Promise<{
  services: ProviderService[];
  currency: string;
}> {
  const settings = configuredSettings();
  const [serviceRows, balancePayload] = await Promise.all([
    call("services", {}, true),
    call("balance", {}, true),
  ]);
  if (!Array.isArray(serviceRows) || !isRecord(balancePayload)) {
    throw new BoostProviderError("malformed", "Provider catalogue or balance response is invalid.");
  }

  const providerCurrency = safeText(balancePayload.currency, 10).toUpperCase();
  if (!/^[A-Z]{3}$/.test(providerCurrency) || providerCurrency !== settings.currency) {
    throw new BoostProviderError(
      "malformed",
      `Provider balance currency (${providerCurrency || "unknown"}) does not match BOOST_JAP_CURRENCY (${settings.currency}).`,
    );
  }
  if (decimal(balancePayload.balance, true) === null) {
    throw new BoostProviderError("malformed", "Provider balance response is missing a valid balance.");
  }

  const services = serviceRows.flatMap((item): ProviderService[] => {
    if (!isRecord(item)) return [];
    const id = safeText(item.service, 40);
    const name = safeText(item.name, 255);
    const serviceType = safeText(item.type, 60).toLowerCase();
    const ratePerThousand = decimal(item.rate);
    const minQuantity = Number(item.min);
    const maxQuantity = Number(item.max);
    if (
      !/^[A-Za-z0-9_-]{1,40}$/.test(id)
      || !name
      || (serviceType && serviceType !== "default")
      || ratePerThousand === null
      || !Number.isSafeInteger(minQuantity)
      || !Number.isSafeInteger(maxQuantity)
      || minQuantity < 1
      || maxQuantity < minQuantity
      || maxQuantity > 10_000_000
    ) {
      return [];
    }

    return [{
      id,
      name,
      category: safeText(item.category, 255),
      ratePerThousand,
      minQuantity,
      maxQuantity,
      refillSupported: item.refill === true || item.refill === 1 || item.refill === "1" || item.refill === "true",
      cancelSupported: item.cancel === true || item.cancel === 1 || item.cancel === "1" || item.cancel === "true",
    }];
  });

  if (services.length === 0) {
    throw new BoostProviderError("malformed", "Provider returned no usable standard services.");
  }
  return { services, currency: providerCurrency };
}

export async function placeProviderOrder(input: {
  serviceId: string;
  link: string;
  quantity: number;
}): Promise<{ kind: "accepted"; providerOrderId: string } | { kind: "rejected"; message: string } | { kind: "ambiguous"; message: string }> {
  let payload: unknown;
  try {
    payload = await call("add", {
      service: input.serviceId,
      link: input.link,
      quantity: input.quantity,
    });
  } catch (error) {
    if (error instanceof BoostProviderError && (error.kind === "rejected" || error.kind === "not_configured")) {
      return { kind: "rejected", message: error.message };
    }
    return {
      kind: "ambiguous",
      message: "Provider response was inconclusive; the request will not be retried automatically.",
    };
  }

  if (!isRecord(payload)) {
    return { kind: "ambiguous", message: "Provider response did not confirm an order ID." };
  }
  const id = payload.order;
  if ((typeof id === "string" && /^\d{1,20}$/.test(id)) || (typeof id === "number" && Number.isSafeInteger(id) && id > 0)) {
    return { kind: "accepted", providerOrderId: String(id) };
  }
  return { kind: "ambiguous", message: "Provider response did not confirm an order ID." };
}

export async function fetchProviderOrderStatus(providerOrderId: string): Promise<ProviderOrderStatus> {
  if (!/^\d{1,20}$/.test(providerOrderId)) {
    throw new BoostProviderError("malformed", "Provider order reference is invalid.");
  }
  const payload = await call("status", { order: providerOrderId }, true);
  if (!isRecord(payload)) throw new BoostProviderError("malformed", "Provider status response is invalid.");

  const rawStatus = safeText(payload.status, 60);
  const normalized = rawStatus.toLowerCase();
  const remainingValue = payload.remains;
  const remaining = typeof remainingValue === "number"
    ? remainingValue
    : typeof remainingValue === "string" && /^\d+$/.test(remainingValue)
      ? Number(remainingValue)
      : Number.NaN;
  const hasRemaining = Number.isSafeInteger(remaining) && remaining >= 0;
  const status: ProviderOrderStatus["status"] =
    normalized.includes("complete") ? "completed"
      : normalized.includes("partial") ? "partial"
        : normalized.includes("cancel") ? "cancelled"
          : normalized.includes("fail") || normalized.includes("error") ? "failed"
            : normalized.includes("progress") || normalized.includes("process") ? "processing"
              : normalized.includes("pending") || normalized.includes("queue") ? "pending"
                : "unknown";
  return {
    status,
    rawStatus,
    remaining: hasRemaining ? remaining : null,
  };
}

export function getBoostPriceMarginPercent(): string {
  return configuredSettings().marginPercent;
}

export function assertBoostOrdersEnabled(): void {
  const settings = configuredSettings();
  if (!settings.resaleAuthorized) {
    throw new BoostProviderError(
      "not_configured",
      "Live boosting is disabled until written resale permission is confirmed and BOOST_JAP_RESALE_AUTHORIZED=true.",
    );
  }
}
