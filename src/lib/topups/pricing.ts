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

export function calculateTopupPriceCents(providerAmount: string, marginPercent: string): number {
  const amount = decimalParts(providerAmount);
  const margin = decimalParts(marginPercent);
  if (amount.digits <= BigInt(0)) throw new Error("Provider amount must be greater than zero.");
  if (margin.digits > BigInt(300) * margin.scale) throw new Error("Price margin must be between 0 and 300.");

  const numerator = amount.digits * (BigInt(100) * margin.scale + margin.digits) * BigInt(100);
  const denominator = amount.scale * margin.scale * BigInt(100);
  const cents = (numerator + denominator - BigInt(1)) / denominator;
  if (cents > BigInt(5_000_000)) throw new Error("Top-up price exceeds the supported limit.");
  return Number(cents > BigInt(0) ? cents : BigInt(1));
}
