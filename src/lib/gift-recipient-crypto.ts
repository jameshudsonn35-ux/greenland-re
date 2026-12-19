import { createCipheriv, createDecipheriv, randomBytes } from "crypto";
import { z } from "zod";

export const giftRecipientDetailsSchema = z.object({
  recipientName: z.string().trim().min(2).max(120),
  recipientEmail: z.email().max(254),
  recipientPhone: z.string().trim().min(3).max(40),
  countryCode: z.string().length(2),
  state: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(120),
  postalCode: z.string().trim().max(20),
  addressLine: z.string().trim().max(500),
  deliveryDate: z.string().date().nullable(),
  fromName: z.string().trim().min(2).max(120),
  cardMessage: z.string().trim().max(300),
  instructions: z.string().trim().max(500),
});

export type GiftRecipientDetails = z.infer<typeof giftRecipientDetailsSchema>;

export class GiftRecipientEncryptionConfigError extends Error {
  constructor() {
    super("GIFT_RECIPIENT_ENCRYPTION_KEY must be configured as 64 hexadecimal characters.");
    this.name = "GiftRecipientEncryptionConfigError";
  }
}

function getEncryptionKey(): Buffer {
  const value = process.env.GIFT_RECIPIENT_ENCRYPTION_KEY;
  if (!value || !/^[a-fA-F0-9]{64}$/.test(value)) {
    throw new GiftRecipientEncryptionConfigError();
  }
  return Buffer.from(value, "hex");
}

function encryptValue(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(":");
}

function decryptValue(ciphertext: string): string {
  const [version, encodedIv, encodedTag, encodedData, extra] = ciphertext.split(":");
  if (version !== "v1" || !encodedIv || !encodedTag || !encodedData || extra) {
    throw new Error("Stored gift recipient data has an unsupported format.");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(encodedIv, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(encodedTag, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encodedData, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function encryptGiftRecipient(recipient: GiftRecipientDetails): string {
  return encryptValue(JSON.stringify(recipient));
}

export function decryptGiftRecipient(ciphertext: string): GiftRecipientDetails {
  return giftRecipientDetailsSchema.parse(JSON.parse(decryptValue(ciphertext)));
}

export function encryptGiftSecret(secret: string): string {
  return encryptValue(secret);
}

export function decryptGiftSecret(ciphertext: string): string {
  return decryptValue(ciphertext);
}
