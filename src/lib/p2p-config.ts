export const P2P_PAYMENT_WINDOW_MINUTES = 30;

const PAID_SELLER_PLANS = new Set(["starter", "professional", "business"]);

export function isPaidSellerPlan(plan: string): boolean {
  return PAID_SELLER_PLANS.has(plan);
}
