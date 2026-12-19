import { z } from "zod";
import type { PremiumRecipientField } from "@/lib/premium-types";

const forbiddenFieldText = /\b(pass(?:word|code|phrase|key)?|credential|otp|2fa|token|secret|recovery|cookie|pin|login code|verification code)\b/i;

const recipientFieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,30}$/),
  label: z.string().trim().min(1).max(80),
  type: z.enum(["username", "phone", "email", "url"]),
  required: z.boolean(),
  primary: z.boolean().optional(),
  placeholder: z.string().max(160).optional(),
  help: z.string().max(500).optional(),
  max: z.number().int().min(1).max(255).optional(),
  hosts: z.array(z.string()).optional(),
}).strict();

export class PremiumCheckoutError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "PremiumCheckoutError";
  }
}

export function normalizePremiumRecipient(
  definitions: PremiumRecipientField[],
  input: Record<string, string>,
  supportedRegions: string[],
  inputRegion?: string,
): { values: Record<string, string>; regionCode: string | null; primaryType: string; maskedPrimary: string } {
  const parsedFields = z.array(recipientFieldSchema).min(1).max(5).safeParse(definitions);
  if (!parsedFields.success) {
    throw new PremiumCheckoutError("This subscription is temporarily unavailable.", 409);
  }

  const fields = parsedFields.data;
  const keys = new Set(fields.map((field) => field.key));
  if (Object.keys(input).some((key) => !keys.has(key))) {
    throw new PremiumCheckoutError("Remove unsupported account details and try again.", 400);
  }

  for (const field of fields) {
    if (forbiddenFieldText.test(`${field.key} ${field.label} ${field.placeholder ?? ""} ${field.help ?? ""}`)) {
      throw new PremiumCheckoutError("This subscription has an invalid account-details form.", 409);
    }
    if (field.type === "url" && (!field.hosts?.length || field.hosts.some((host) => !z.string().regex(/^(?:[a-z0-9-]+\.)*[a-z0-9-]+$/i).safeParse(host).success))) {
      throw new PremiumCheckoutError("This subscription has an invalid account-details form.", 409);
    }
  }

  const values: Record<string, string> = {};
  for (const field of fields) {
    let value = (input[field.key] ?? "").trim();
    if (field.type === "username") value = value.replace(/^@+/, "");
    if (field.type === "phone") value = value.replace(/[\s().-]/g, "").replace(/^00/, "+");
    if (field.type === "email") value = value.toLowerCase();

    if (!value) {
      if (field.required) {
        throw new PremiumCheckoutError(`${field.label} is required.`, 400);
      }
      continue;
    }
    if (forbiddenFieldText.test(value)) {
      throw new PremiumCheckoutError("Never enter a password, login code, or recovery code.", 400);
    }
    if (value.length > (field.max ?? 255)) {
      throw new PremiumCheckoutError(`${field.label} is too long.`, 400);
    }

    if (field.type === "username" && !/^[A-Za-z0-9_.-]{2,}$/.test(value)) {
      throw new PremiumCheckoutError(`Enter a valid ${field.label.toLowerCase()}.`, 400);
    }
    if (field.type === "phone" && !/^\+[1-9]\d{7,14}$/.test(value)) {
      throw new PremiumCheckoutError("Enter a phone number with its country calling code, for example +14155550123.", 400);
    }
    if (field.type === "email" && !z.email().safeParse(value).success) {
      throw new PremiumCheckoutError(`Enter a valid ${field.label.toLowerCase()}.`, 400);
    }
    if (field.type === "url") {
      let parsed: URL;
      try {
        parsed = new URL(value);
      } catch {
        throw new PremiumCheckoutError(`Enter a valid ${field.label.toLowerCase()}.`, 400);
      }
      const host = parsed.hostname.toLowerCase();
      const allowedHosts = (field.hosts ?? []).map((item) => item.toLowerCase());
      const allowed = allowedHosts.some((item) => host === item || host.endsWith(`.${item}`));
      if (parsed.protocol !== "https:" || !allowed || parsed.username || parsed.password || parsed.search || parsed.hash) {
        throw new PremiumCheckoutError(`Enter a public https link from ${allowedHosts.join(", ")}.`, 400);
      }
    }

    values[field.key] = value;
  }

  const regions = supportedRegions.map((region) => region.toUpperCase());
  const region = inputRegion?.trim().toUpperCase() ?? "";
  if (regions.length > 0 && (!region || !regions.includes(region))) {
    throw new PremiumCheckoutError("Choose a supported country or region for this plan.", 400);
  }
  if (regions.length === 0 && region) {
    throw new PremiumCheckoutError("This plan does not require a country or region.", 400);
  }

  const primary = fields.find((field) => field.primary) ?? fields[0];
  if (!primary || !values[primary.key]) {
    throw new PremiumCheckoutError("Enter the account details required for this plan.", 400);
  }

  return {
    values,
    regionCode: regions.length > 0 ? region : null,
    primaryType: primary.type,
    maskedPrimary: maskPremiumIdentifier(values[primary.key]),
  };
}

export function maskPremiumIdentifier(value: string): string {
  if (value.length <= 4) return "*".repeat(Math.max(value.length, 3));
  return `${value.slice(0, 2)}${"*".repeat(Math.min(value.length - 4, 8))}${value.slice(-2)}`;
}

export function parsePremiumRecipient(ciphertext: string): Record<string, string> {
  const value: unknown = JSON.parse(ciphertext);
  const parsed = z.record(z.string(), z.string()).safeParse(value);
  if (!parsed.success) throw new Error("Stored premium recipient data is invalid.");
  return parsed.data;
}
