import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { DashboardShellLayout } from "@/components/dashboard/dashboard-shell-layout";
import { DynamicIcon } from "@/components/ui/icon";
import { ListingCard } from "@/components/marketplace/listing-card";
import { DomainSearch } from "@/components/services/domain-search";
import { HOME_SERVICES } from "@/lib/greenland-config";
import { getCurrentUser } from "@/lib/auth";
import { queryListings } from "@/lib/queries";

export const dynamic = "force-dynamic";

const MARKETPLACE_CATEGORY_BY_SERVICE: Record<string, string> = {
  social: "social-marketing-services",
  numbers: "virtual-numbers",
  esim: "esim-data-plans",
  "gift-cards": "digital-gift-cards",
  proxies: "proxy-services",
  domains: "domain-names",
  websites: "custom-websites",
  freelance: "freelance-services",
  "top-ups": "mobile-top-ups",
};

export default async function ServiceCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const service = HOME_SERVICES.find((s) => s.slug === category);
  if (!service) notFound();

  const user = await getCurrentUser();
  const marketplaceCategory = MARKETPLACE_CATEGORY_BY_SERVICE[service.slug] ?? service.slug;
  const items = await queryListings({ category: marketplaceCategory }, user?.id);

  const content = (
    <div className="mx-auto max-w-[1280px] space-y-8">
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-2 text-xs font-semibold text-muted">
            <li><Link href="/" className="hover:text-primary">Home</Link></li>
            <li>/</li>
            <li><Link href="/services" className="hover:text-primary">Services</Link></li>
            <li>/</li>
            <li className="text-txt">{service.name}</li>
          </ol>
        </nav>

        <section
          className="relative isolate overflow-hidden rounded-[2rem] px-6 py-10 text-white sm:px-10 sm:py-14 lg:px-14"
          style={{
            backgroundImage: `linear-gradient(135deg, ${service.tone}, color-mix(in srgb, ${service.tone}, black 45%))`,
          }}
        >
          <img
            src={service.image}
            alt=""
            className="absolute inset-0 -z-10 size-full object-cover opacity-45"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/75 via-black/45 to-black/20" />
          <div className="relative grid items-center gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur">
                <DynamicIcon name={service.icon} className="size-3.5" />
                {service.price}
              </span>
              <h1 className="mt-4 text-balance text-3xl font-extrabold tracking-tight sm:text-5xl">
                {service.name}
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
                {service.longDescription}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href={`/marketplace?category=${marketplaceCategory}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-white/90"
                >
                  Browse all offers <ArrowRight className="size-4" />
                </Link>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-xs font-bold">
                  <Clock className="size-3.5" /> {service.speed}
                </span>
              </div>
            </div>

            <div className="rounded-3xl border border-white/20 bg-white/10 p-5 backdrop-blur-md sm:p-6">
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/75">
                How it works
              </p>
              <ol className="mt-4 space-y-3">
                {service.flow.map((step, i) => (
                  <li key={step.label} className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/15 text-xs font-extrabold">
                      {i + 1}
                    </span>
                    <span className="text-sm font-bold">{step.label}</span>
                  </li>
                ))}
              </ol>
              <ul className="mt-5 space-y-2 border-t border-white/15 pt-4 text-xs text-white/85">
                {service.highlights.map((h) => (
                  <li key={h} className="flex items-center gap-2">
                    <CheckCircle2 className="size-3.5 shrink-0 text-emerald-300" />
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {service.slug === "domains" && <DomainSearch />}

        <section>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-txt">
                Available {service.name.toLowerCase()} listings
              </h2>
              <p className="mt-1 text-sm text-muted">
                Protected by Greenland escrow and order-linked chat.
              </p>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="mt-5 rounded-3xl border border-dashed border-line bg-surface p-12 text-center text-sm text-muted">
              No listings published in this category yet.
            </div>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((item) => (
                <ListingCard
                  key={item.id}
                  listing={item}
                  currency={user?.preferredCurrency ?? "USD"}
                />
              ))}
            </div>
          )}
        </section>
    </div>
  );

  return user
    ? <DashboardShellLayout user={user}>{content}</DashboardShellLayout>
    : <PublicShell>{content}</PublicShell>;
}
