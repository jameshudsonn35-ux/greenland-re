import Link from "next/link";
import { PageHero } from "@/components/dashboard/page-hero";
import { ListingCard } from "@/components/marketplace/listing-card";
import { getCurrentUser } from "@/lib/auth";
import { queryListings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function FreelanceHubPage() {
  const user = (await getCurrentUser())!;
  const items = await queryListings({ category: "freelance" }, user.id);

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Vetted talent"
        icon="users-round"
        title="Freelance services"
        description="Hire verified designers, copywriters and engineers with milestone escrow protection."
        actions={
          <Link href="/dashboard/websites/request" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-xs font-extrabold text-primary-deep hover:bg-white/90">
            Post a custom brief
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <ListingCard key={item.id} listing={item} currency={user.preferredCurrency} />
        ))}
      </div>
    </div>
  );
}
