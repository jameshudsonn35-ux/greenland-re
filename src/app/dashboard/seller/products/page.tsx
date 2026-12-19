import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { Pencil, Plus } from "lucide-react";
import { db } from "@/db";
import { categories, listings } from "@/db/schema";
import { getCurrentUser, isSellerUser } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { SellerProductActions } from "@/components/dashboard/seller-product-actions";
import { EmptyState } from "@/components/dashboard/empty-state";

export const dynamic = "force-dynamic";

export default async function SellerProductsPage() {
  const user = (await getCurrentUser())!;
  if (!isSellerUser(user)) redirect("/dashboard/seller/onboarding");

  const items = await db
    .select({ listing: listings, categoryName: categories.name })
    .from(listings)
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .where(eq(listings.sellerId, user.id))
    .orderBy(desc(listings.createdAt));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">Products & services</h1>
          <p className="mt-1 text-sm text-muted">Create, edit, pause or remove your marketplace listings.</p>
        </div>
        <Link href="/dashboard/seller/products/create" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover">
          <Plus className="size-4" /> Create product
        </Link>
      </div>

      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        {items.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Pencil}
            title="Your store is ready for its first product"
            description="Create a listing to start offering products and services to customers."
            action={{ href: "/dashboard/seller/products/create", label: "Create product" }}
          />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li key={item.listing.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  <img src={item.listing.imageUrl} alt="" className="size-12 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0">
                    <Link href={`/marketplace/${item.listing.slug}`} className="block truncate text-sm font-extrabold text-txt hover:text-primary">{item.listing.title}</Link>
                    <p className="text-xs text-muted">{item.categoryName} · {item.listing.deliveryEstimate} · {item.listing.salesCount} sold</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-extrabold text-txt tabular-nums">{formatMoney(item.listing.priceCents, user.preferredCurrency)}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold capitalize ${item.listing.status === "active" ? "bg-success-soft text-success-ink" : "bg-surface-2 text-muted"}`}>{item.listing.status}</span>
                  <Link href={`/dashboard/seller/products/${item.listing.id}/edit`} className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:text-primary" title="Edit">
                    <Pencil className="size-3.5" />
                  </Link>
                  <SellerProductActions id={item.listing.id} status={item.listing.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
