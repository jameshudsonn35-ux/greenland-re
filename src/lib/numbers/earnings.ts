export interface NumberEarningsOrder {
  status: string;
  amountCents: number;
  providerPriceCents: number;
  refundedCents: number;
}

export function calculateNumberGrossMarginCents(order: NumberEarningsOrder): number | null {
  if (order.status !== "completed") return null;
  return order.amountCents - order.refundedCents - order.providerPriceCents;
}
