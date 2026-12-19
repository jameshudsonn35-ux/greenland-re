import { getCurrentUser } from "@/lib/auth";
import { getCountries } from "@/lib/geo-data";
import { SettingsClient } from "@/components/dashboard/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [user, countryOptions] = await Promise.all([getCurrentUser(), getCountries()]);
  const countries = countryOptions.map(({ name, flagEmoji }) => ({ name, flagEmoji }));
  return <SettingsClient user={user!} countries={countries} />;
}
