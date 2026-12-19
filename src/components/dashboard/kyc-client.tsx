"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { useToast } from "@/components/ui/toast";

export function KycClient({
  scope,
  currentStatus,
  defaultName,
  defaultCountry,
  defaultBusiness,
}: {
  scope: "personal" | "business";
  currentStatus: string;
  defaultName: string;
  defaultCountry: string;
  defaultBusiness?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [status, setStatus] = useState(currentStatus);
  const [fullName, setFullName] = useState(defaultName);
  const [country, setCountry] = useState(defaultCountry);
  const [documentType, setDocumentType] = useState(scope === "business" ? "business_reg" : "passport");
  const [documentNumber, setDocumentNumber] = useState("");
  const [businessName, setBusinessName] = useState(defaultBusiness ?? "");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, fullName, country, documentType, documentNumber, businessName }),
      });
      const data = await res.json();
      if (!res.ok) { toast(data.error || "Submission failed", "error"); return; }
      setStatus("approved");
      toast("Verification approved (sandbox)!", "success");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow={scope === "business" ? "Business KYC" : "Personal KYC"}
        icon="shield-check"
        title={scope === "business" ? "Verify your business account" : "Verify your identity"}
        description="Identity verification unlocks higher withdrawal limits, verified seller badges, and access to P2P & gift-card selling."
        backHref={scope === "business" ? "/dashboard/seller" : "/dashboard/settings"}
        backLabel={scope === "business" ? "Business workspace" : "Account settings"}
      />

      {status === "approved" && (
        <div className="flex items-center gap-3 rounded-2xl border border-success/30 bg-success-soft p-4 text-sm font-bold text-success-ink">
          <CheckCircle2 className="size-5 shrink-0" />
          Your {scope} verification is approved and active.
        </div>
      )}

      <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-soft">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-txt">
          <ShieldCheck className="size-5 text-primary" /> Submit verification details
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <label className="text-xs font-bold text-txt">Legal full name</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
          </div>
          <div className="grid gap-1">
            <label className="text-xs font-bold text-txt">Country</label>
            <input required value={country} onChange={(e) => setCountry(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
          </div>
          <div className="grid gap-1">
            <label className="text-xs font-bold text-txt">Document type</label>
            <select value={documentType} onChange={(e) => setDocumentType(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt">
              <option value="passport">Passport</option>
              <option value="national_id">National ID</option>
              <option value="drivers_license">Driver&apos;s license</option>
              <option value="business_reg">Business registration</option>
            </select>
          </div>
          <div className="grid gap-1">
            <label className="text-xs font-bold text-txt">Document / Reg number</label>
            <input required value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} placeholder="e.g. A12345678" className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
          </div>
        </div>
        {scope === "business" && (
          <div className="grid gap-1">
            <label className="text-xs font-bold text-txt">Registered business name</label>
            <input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
          </div>
        )}
        <button type="submit" disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer">
          {busy ? <Loader2 className="size-4 animate-spin" /> : "Submit for verification"}
        </button>
      </form>
    </div>
  );
}
