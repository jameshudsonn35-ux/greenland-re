import { getCurrentUser } from "@/lib/auth";
import { KycClient } from "@/components/dashboard/kyc-client";

export const dynamic = "force-dynamic";

export default async function IdentitySettingsPage() {
  const user = (await getCurrentUser())!;
  return <KycClient scope="personal" currentStatus={user.kycStatus} defaultName={user.name} defaultCountry={user.country} />;
}
