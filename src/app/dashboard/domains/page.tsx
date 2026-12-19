"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Globe, Loader2, Search, ShieldCheck, XCircle } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface DomainResult {
  domain: string;
  tld: string;
  available: boolean;
  priceCents: number;
  renewCents: number;
}

interface DomainOrder {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  status: string;
  details: Record<string, unknown>;
}

export default function AppDomainsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<DomainResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [buying, setBuying] = useState<string | null>(null);
  const [years, setYears] = useState(1);
  const [domains, setDomains] = useState<DomainOrder[]>([]);

  useEffect(() => {
    fetch("/api/service-orders?type=domain")
      .then((r) => r.json())
      .then((d) => setDomains(d.orders ?? []))
      .catch(() => {});
  }, []);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setSearching(true);
    try {
      const res = await fetch("/api/domains/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      if (res.ok) {
        setResults(data.results);
        setSearched(true);
      }
    } finally {
      setSearching(false);
    }
  };

  const register = async (r: DomainResult) => {
    setBuying(r.domain);
    try {
      const res = await fetch("/api/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: "domain",
          title: r.domain,
          subtitle: `${years} ${years === 1 ? "year" : "years"} · WHOIS privacy enabled`,
          amountCents: r.priceCents * years,
          status: "active",
          details: { domain: r.domain, years, nameservers: ["ns1.greenland-dns.com", "ns2.greenland-dns.com"], autoRenew: true },
          deliveryPayload: "Active · Managed via Greenland DNS",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Registration failed", "error");
        return;
      }
      setDomains((prev) => [data.order, ...prev]);
      toast(`${r.domain} registered!`, "success");
      router.refresh();
    } finally {
      setBuying(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Domains & DNS"
        icon="globe"
        title="Domains & hosting"
        description="Search availability across popular extensions, register instantly from your wallet, and manage WHOIS privacy and nameservers."
      />

      <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
        <form onSubmit={search} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a domain name (e.g. mybrand)" className="h-11 w-full rounded-xl border border-line bg-surface-2 pl-10 pr-3 text-sm font-semibold text-txt focus:border-primary focus:outline-none" />
          </div>
          <select value={years} onChange={(e) => setYears(Number(e.target.value))} className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-xs font-bold text-txt">
            {[1, 2, 3, 5].map((y) => <option key={y} value={y}>{y} {y === 1 ? "year" : "years"}</option>)}
          </select>
          <button type="submit" disabled={searching} className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-6 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer">
            {searching ? <Loader2 className="size-4 animate-spin" /> : "Search"}
          </button>
        </form>

        {results.length > 0 && (
          <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {results.map((r) => (
              <li key={r.domain} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2 p-3.5">
                <div>
                  <p className="mono flex items-center gap-1.5 text-sm font-extrabold text-txt">
                    {r.available ? <CheckCircle2 className="size-4 text-success" /> : <XCircle className="size-4 text-danger" />}
                    {r.domain}
                  </p>
                  <p className="text-[11px] text-muted">{r.available ? `Renews ${formatMoney(r.renewCents)}/yr · Free WHOIS` : "Taken"}</p>
                </div>
                {r.available && (
                  <button
                    type="button"
                    disabled={buying !== null}
                    onClick={() => register(r)}
                    className="rounded-xl bg-primary px-3.5 py-2 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
                  >
                    {buying === r.domain ? <Loader2 className="size-3.5 animate-spin" /> : `Register ${formatMoney(r.priceCents * years)}`}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {searched && results.length === 0 && (
          <EmptyState
            variant="inline"
            icon={Search}
            title="No domain suggestions found"
            description="Try a shorter name or a different spelling and search again."
            className="mt-5"
          />
        )}
      </section>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="border-b border-line px-5 py-4"><h2 className="text-sm font-extrabold text-txt">My domains ({domains.length})</h2></div>
        {domains.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Globe}
            title="No domains in your workspace"
            description="Search for a domain above and register one to manage it here."
          />
        ) : (
          <ul className="divide-y divide-line">
            {domains.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary-ink"><Globe className="size-4" /></span>
                  <div>
                    <p className="mono text-sm font-extrabold text-txt">{d.title}</p>
                    <p className="text-xs text-muted">{d.subtitle} · ns1.greenland-dns.com</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[10px] font-extrabold text-success-ink">
                  <ShieldCheck className="size-3" /> {d.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
