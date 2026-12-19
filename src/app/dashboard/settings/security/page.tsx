import { getCurrentUser } from "@/lib/auth";
import { SecuritySettingsClient } from "@/components/dashboard/security-settings-client";

export const dynamic = "force-dynamic";

export default async function SecuritySettingsPage() {
  const user = (await getCurrentUser())!;
  return <SecuritySettingsClient twoFactorEnabled={user.twoFactorEnabled} />;
}
