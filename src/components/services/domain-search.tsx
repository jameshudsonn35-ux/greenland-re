"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Globe, Loader2, Search, XCircle } from "lucide-react";
import { formatMoney } from "@/lib/format";

interface DomainResult {
  domain: string;
  tld: string;
  available: boolean;
  priceCents: number;
  renewCents: number;
  listingSlug: string;
}

export function DomainSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DomainResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/domains/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Search failed");
        return;
      }
      setResults(data.results);
    } catch {
      setError("Could not check domain right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
        <Globe className="size-4" />
        Live domain availability
      </div>
      <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-txt">
        Search your next domain name
      </h2>
      <form onSubmit={search} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Try yourbrand, nordicpay, studioflow..."
            className="h-12 w-full rounded-xl border border-line bg-surface-2 pl-11 pr-4 text-sm font-semibold text-txt focus:border-primary focus:bg-surface focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground transition hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : "Check availability"}
        </button>
      </form>
      {error && <p className="mt-3 text-xs font-semibold text-danger-ink">{error}</p>}

      {results.length > 0 && (
        <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {results.map((r) => (
            <li
              key={r.domain}
              className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2 p-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {r.available ? (
                    <CheckCircle2 className="size-4 shrink-0 text-success" />
                  ) : (
                    <XCircle className="size-4 shrink-0 text-danger" />
                  )}
                  <span className="mono truncate text-sm font-extrabold text-txt">{r.domain}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  {r.available
                    ? `Renews at ${formatMoney(r.renewCents)}/yr · WHOIS privacy free`
                    : "Already registered"}
                </p>
              </div>
              {r.available ? (
                <Link
                  href={`/marketplace/${r.listingSlug}`}
                  className="shrink-0 rounded-xl bg-primary px-3.5 py-2 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover"
                >
                  {formatMoney(r.priceCents)}/yr
                </Link>
              ) : (
                <span className="shrink-0 rounded-xl bg-surface px-3 py-1.5 text-xs font-bold text-muted">
                  Taken
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
