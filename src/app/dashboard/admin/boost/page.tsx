"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { useToast } from "@/components/ui/toast";

interface PlatformOption {
  code: string;
  name: string;
}

interface BoostTestAttempt {
  id: string;
  providerOrderId: string | null;
  quantity: number;
  deliveredQuantity: number;
  remainingQuantity: number | null;
  status: string;
  providerStatus: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
}

interface BoostMapping {
  id: string;
  providerProductCode: string;
  providerServiceName: string;
  displayName: string;
  providerCategory: string;
  platformCode: string;
  serviceType: string;
  providerRate: string;
  currencyCode: string;
  minQuantity: number;
  maxQuantity: number;
  refillSupported: boolean;
  cancelSupported: boolean;
  policyStatus: "pending_review" | "approved" | "rejected";
  testStatus: "untested" | "passed" | "failed";
  testAttempt: BoostTestAttempt | null;
  isActive: boolean;
  lastSyncedAt: string | null;
}

const TYPES = ["followers", "likes", "views", "comments", "subscribers", "shares", "other"];

function MappingReview({
  mapping,
  platforms,
  onSaved,
}: {
  mapping: BoostMapping;
  platforms: PlatformOption[];
  onSaved: (updated: BoostMapping) => void;
}) {
  const { toast } = useToast();
  const [platformCode, setPlatformCode] = useState(mapping.platformCode === "unclassified" ? "" : mapping.platformCode);
  const [serviceType, setServiceType] = useState(mapping.serviceType);
  const [displayName, setDisplayName] = useState(mapping.displayName);
  const [policyStatus, setPolicyStatus] = useState(mapping.policyStatus);
  const [testAttempt, setTestAttempt] = useState(mapping.testAttempt);
  const [isActive, setIsActive] = useState(mapping.isActive);
  const [saving, setSaving] = useState(false);
  const [testTargetUrl, setTestTargetUrl] = useState("");
  const [testConsent, setTestConsent] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const testStatus = mapping.testStatus;

  const mayActivate = platformCode !== "" && policyStatus === "approved" && testStatus === "passed";

  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/boost/catalog/${mapping.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platformCode, serviceType, displayName, policyStatus, isActive: isActive && mayActivate }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this review.");
      onSaved(data.mapping);
      toast("Catalogue review saved.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not save this review.", "error");
    } finally {
      setSaving(false);
    }
  };

  const saveLatestTest = async (test: BoostTestAttempt) => {
    setTestAttempt(test);
    const response = await fetch("/api/admin/boost/catalog", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not refresh the catalogue review.");
    const updated = (data.mappings as BoostMapping[]).find((item) => item.id === mapping.id);
    if (updated) {
      onSaved(updated);
      setTestAttempt(updated.testAttempt);
    }
  };

  const placeTest = async () => {
    setTestBusy(true);
    try {
      const response = await fetch(`/api/admin/boost/catalog/${mapping.id}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUrl: testTargetUrl.trim(), idempotencyKey: crypto.randomUUID() }),
      });
      const data = await response.json();
      if (data.test) await saveLatestTest(data.test);
      if (response.status === 202) {
        toast(data.message || "Test submission needs support review. Do not retry.", "info");
      } else if (!response.ok) {
        throw new Error(data.error || "Could not place the provider test order.");
      } else {
        setTestTargetUrl("");
        setTestConsent(false);
        toast("Minimum-quantity provider test placed. Refresh its status after delivery.", "success");
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not place the provider test order.", "error");
    } finally {
      setTestBusy(false);
    }
  };

  const refreshTest = async () => {
    if (!testAttempt) return;
    setTestBusy(true);
    try {
      const response = await fetch(`/api/admin/boost/catalog/${mapping.id}/test/${testAttempt.id}`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not refresh the provider test.");
      if (data.test) await saveLatestTest(data.test);
      toast(data.message || "Provider test status refreshed.", "info");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not refresh the provider test.", "error");
    } finally {
      setTestBusy(false);
    }
  };

  return (
    <article className="space-y-4 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-sm font-extrabold text-txt">{mapping.providerServiceName}</h3>
          <p className="mt-1 break-all text-[11px] text-muted">Provider ID: {mapping.providerProductCode} · {mapping.providerCategory || "Uncategorized"}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${mapping.isActive ? "bg-success-soft text-success-ink" : "bg-surface-2 text-muted"}`}>
          {mapping.isActive ? "Published" : "Draft"}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-xl bg-surface-2/70 p-3 text-xs sm:grid-cols-4">
        <div><dt className="text-muted">Provider rate / 1K</dt><dd className="mt-1 font-bold text-txt">{mapping.currencyCode} {mapping.providerRate}</dd></div>
        <div><dt className="text-muted">Quantity limits</dt><dd className="mt-1 font-bold text-txt">{mapping.minQuantity.toLocaleString()}–{mapping.maxQuantity.toLocaleString()}</dd></div>
        <div><dt className="text-muted">Refill</dt><dd className="mt-1 font-bold text-txt">{mapping.refillSupported ? "Supported" : "Not supported"}</dd></div>
        <div><dt className="text-muted">Cancel</dt><dd className="mt-1 font-bold text-txt">{mapping.cancelSupported ? "Supported" : "Not supported"}</dd></div>
      </dl>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid gap-1.5 text-xs font-bold text-txt">
          Target platform
          <select value={platformCode} onChange={(event) => setPlatformCode(event.target.value)} className="h-10 rounded-xl border border-line bg-surface px-3 text-xs">
            <option value="">Select platform</option>
            {platforms.map((platform) => <option key={platform.code} value={platform.code}>{platform.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-bold text-txt">
          Service type
          <select value={serviceType} onChange={(event) => setServiceType(event.target.value)} className="h-10 rounded-xl border border-line bg-surface px-3 text-xs">
            {TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-bold text-txt sm:col-span-2 lg:col-span-1">
          Customer-facing name (optional)
          <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={160} className="h-10 rounded-xl border border-line bg-surface px-3 text-xs" placeholder={mapping.providerServiceName} />
        </label>
        <label className="grid gap-1.5 text-xs font-bold text-txt">
          Policy review
          <select value={policyStatus} onChange={(event) => setPolicyStatus(event.target.value as BoostMapping["policyStatus"])} className="h-10 rounded-xl border border-line bg-surface px-3 text-xs">
            <option value="pending_review">Pending review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
        <label className="flex min-h-10 items-center gap-2 self-end rounded-xl border border-line px-3 text-xs font-bold text-txt">
          <input type="checkbox" checked={isActive} disabled={!mayActivate && !isActive} onChange={(event) => setIsActive(event.target.checked)} className="size-4 accent-[var(--primary)]" />
          Publish for checkout
        </label>
      </div>

      <div className="space-y-3 rounded-2xl border border-line bg-surface-2/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-txt">Live provider test · {mapping.minQuantity.toLocaleString()} units</p>
            <p className="mt-1 text-[11px] text-muted">An accepted test uses the provider’s prepaid balance and may deliver to the target URL.</p>
          </div>
          <span className="rounded-full bg-surface px-2.5 py-1 text-[10px] font-bold capitalize text-muted">
            Test review: {testStatus}
          </span>
        </div>
        {testAttempt && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3 text-[11px]">
            <span className="font-semibold capitalize text-txt">
              Latest test: {testAttempt.status} · {testAttempt.deliveredQuantity.toLocaleString()} / {testAttempt.quantity.toLocaleString()}
              {testAttempt.providerOrderId ? ` · Provider #${testAttempt.providerOrderId}` : ""}
              {testAttempt.providerStatus ? ` · ${testAttempt.providerStatus}` : ""}
            </span>
            {testAttempt.providerOrderId && !["completed", "partial", "failed", "cancelled"].includes(testAttempt.status) && (
              <button type="button" onClick={() => void refreshTest()} disabled={testBusy} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-line px-3 font-bold text-txt disabled:opacity-50">
                {testBusy ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                Refresh test
              </button>
            )}
          </div>
        )}
        {policyStatus === "approved" && platformCode && !["pending", "processing", "submitting", "needs_review"].includes(testAttempt?.status ?? "") && (
          <>
            <label className="grid gap-1.5 text-xs font-bold text-txt">
              Your public test target
              <input type="url" value={testTargetUrl} onChange={(event) => setTestTargetUrl(event.target.value)} placeholder="https://" className="h-10 rounded-xl border border-line bg-surface px-3 text-xs font-normal" />
            </label>
            <label className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
              <input type="checkbox" checked={testConsent} onChange={(event) => setTestConsent(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" />
              <span>I own or am authorized to use this target and understand this live provider test may consume provider credit.</span>
            </label>
            <button type="button" onClick={() => void placeTest()} disabled={testBusy || !testConsent || !testTargetUrl.trim()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-primary/30 bg-primary-soft px-4 text-xs font-extrabold text-primary disabled:opacity-50">
              {testBusy ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
              Place minimum-quantity test
            </button>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <p className="max-w-2xl text-[11px] leading-relaxed text-muted">
          Only approve services after confirming written resale permission and the target platform’s rules. A service can pass testing only when the provider confirms full delivery.
        </p>
        <button type="button" onClick={() => void save()} disabled={saving} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground disabled:opacity-50">
          {saving && <Loader2 className="size-3.5 animate-spin" />}
          Save review
        </button>
      </div>
    </article>
  );
}

export default function AdminBoostPage() {
  const { toast } = useToast();
  const [mappings, setMappings] = useState<BoostMapping[]>([]);
  const [platforms, setPlatforms] = useState<PlatformOption[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");

  const fetchCatalog = useCallback(async () => {
    const response = await fetch("/api/admin/boost/catalog", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load boost catalogue.");
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await fetchCatalog();
        if (!active) return;
        setMappings(data.mappings ?? []);
        setPlatforms(data.platforms ?? []);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load catalogue.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [fetchCatalog]);

  const visibleMappings = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return mappings.filter((mapping) => !needle
      || mapping.providerServiceName.toLowerCase().includes(needle)
      || mapping.providerProductCode.toLowerCase().includes(needle)
      || mapping.providerCategory.toLowerCase().includes(needle));
  }, [mappings, search]);

  const syncCatalog = async () => {
    setSyncing(true);
    setError("");
    try {
      const response = await fetch("/api/admin/boost/catalog", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Catalogue sync failed.");
      const catalog = await fetchCatalog();
      setMappings(catalog.mappings ?? []);
      setPlatforms(catalog.platforms ?? []);
      toast(`Imported ${data.result.imported} new services.`, "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Catalogue sync failed.";
      setError(message);
      toast(message, "error");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Admin · service governance"
        icon="shield-check"
        title="Boost catalogue review"
        description="Import provider listings as drafts, map them to a platform, verify policy and test status, then publish only approved services."
        actions={
          <button type="button" onClick={() => void syncCatalog()} disabled={syncing} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-xs font-extrabold text-primary-deep disabled:opacity-60">
            {syncing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            Sync provider catalogue
          </button>
        }
      />

      <div className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4 text-xs leading-relaxed text-warning-ink">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        <p>Provider access alone does not establish resale rights. Confirm written permission, review platform rules and test fulfillment before publishing. Unreviewed services stay hidden from customers and cannot be ordered.</p>
      </div>
      {error && <div role="alert" className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger-ink">{error}</div>}

      <section className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-soft sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-txt">Imported provider services</h2>
            <p className="mt-1 text-xs text-muted">{mappings.length.toLocaleString()} mappings · new services are draft-only</p>
          </div>
          <label className="relative block w-full sm:max-w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, category or ID" className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-xs outline-none focus:border-primary" />
          </label>
        </div>
        {loading ? (
          <div className="flex min-h-40 items-center justify-center"><Loader2 className="size-5 animate-spin text-primary" /></div>
        ) : visibleMappings.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
            {mappings.length === 0 ? "No provider services imported yet. Configure credentials, then sync the catalogue." : "No imported services match this search."}
          </p>
        ) : (
          <div className="space-y-3">
            {visibleMappings.map((mapping) => (
              <MappingReview
                key={mapping.id}
                mapping={mapping}
                platforms={platforms}
                onSaved={(updated) => setMappings((current) => current.map((item) => item.id === updated.id ? { ...item, ...updated } : item))}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
