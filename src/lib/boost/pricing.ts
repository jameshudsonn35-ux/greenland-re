function decimalParts(value: string): { digits: bigint; scale: bigint } {
  if (!/^\d{1,10}(\.\d{1,8})?$/.test(value)) {
    throw new Error("Invalid decimal amount.");
  }
  const [whole, fraction = ""] = value.split(".");
  return {
    digits: BigInt(`${whole}${fraction}`),
    scale: BigInt(10) ** BigInt(fraction.length),
  };
}

export function calculateBoostPriceCents(ratePerThousand: string, quantity: number, marginPercent: string): number {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10_000_000) {
    throw new Error("Quantity must be a positive whole number.");
  }
  const rate = decimalParts(ratePerThousand);
  const margin = decimalParts(marginPercent);
  const marginLimit = BigInt(300) * margin.scale;
  if (margin.digits > marginLimit) throw new Error("Price margin exceeds the supported limit.");

  const numerator = rate.digits * BigInt(quantity) * (BigInt(100) * margin.scale + margin.digits);
  const denominator = rate.scale * margin.scale * BigInt(1000);
  const amount = (numerator + denominator - BigInt(1)) / denominator;
  if (amount > BigInt(5_000_000)) throw new Error("Order amount exceeds the supported limit.");
  return Number(amount > BigInt(0) ? amount : BigInt(1));
}

export function isAllowedBoostTarget(value: string, allowedHosts: string[]): boolean {
  if (value.length > 2048 || /[\u0000-\u001f\u007f]/.test(value)) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return false;
    const hostname = url.hostname.toLowerCase();
    return allowedHosts.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}
