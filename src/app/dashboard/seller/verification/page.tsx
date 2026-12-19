import { getCurrentUser } from "@/lib/auth";
import { KycClient } from "@/components/dashboard/kyc-client";

export const dynamic = "force-dynamic";

export default async function SellerVerificationPage() {
  const user = (await getCurrentUser())!;
  return (
    <KycClient
      scope="business"
      currentStatus={user.businessKycStatus}
      defaultName={user.name}
      defaultCountry={user.country}
      defaultBusiness={user.storeName ?? ""}
    />
  );
}
