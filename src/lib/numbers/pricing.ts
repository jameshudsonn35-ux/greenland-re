export function calculateNumberRetailPriceCents(
  providerPrice: string | number,
  markupPercent: string,
  minimumMarkupCents: number,
): number {
  const amount = typeof providerPrice === "number"
    ? String(providerPrice)
    : providerPrice.trim();
  if (!/^\d{1,10}(?:\.\d{1,8})?$/.test(amount) || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    throw new Error("The provider returned an invalid number price.");
  }
  if (!/^\d{1,3}(?:\.\d{1,8})?$/.test(markupPercent) || Number(markupPercent) > 300) {
    throw new Error("NUMBERS_PRICE_MARKUP_PERCENT must be between 0 and 300.");
  }
  if (!Number.isInteger(minimumMarkupCents) || minimumMarkupCents < 0 || minimumMarkupCents > 100_000) {
    throw new Error("NUMBERS_MINIMUM_MARKUP_CENTS must be between 0 and 100000.");
  }

  const providerCents = Math.ceil(Number(amount) * 100);
  const markedUpCents = Math.ceil(providerCents * (1 + Number(markupPercent) / 100));
  const retailCents = Math.max(markedUpCents, providerCents + minimumMarkupCents);
  if (!Number.isSafeInteger(providerCents) || !Number.isSafeInteger(retailCents) || retailCents > 5_000_000) {
    throw new Error("The number price exceeds the supported checkout limit.");
  }
  return retailCents;
}
