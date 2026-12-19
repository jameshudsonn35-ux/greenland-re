import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { WebsiteRequestsAdminClient } from "./requests-admin-client";

export const dynamic = "force-dynamic";

export default async function WebsiteRequestsPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/dashboard");

  return <WebsiteRequestsAdminClient />;
}
