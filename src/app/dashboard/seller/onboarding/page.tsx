import { getCurrentUser, isSellerUser } from "@/lib/auth";
import { SellerClient } from "@/components/dashboard/seller-client";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SellerOnboardingPage() {
  const user = (await getCurrentUser())!;
  if (isSellerUser(user)) redirect("/dashboard/seller");
  return (
    <SellerClient
      isSeller={false}
      sellerPlan="none"
      storeName={user.storeName}
      storeSlug={user.storeSlug}
      balanceCents={user.wallet.balanceCents}
      pendingCents={user.wallet.pendingCents}
      salesCount={0}
      currency={user.preferredCurrency}
      initialListings={[]}
      openOrdersCount={0}
    />
  );
}
