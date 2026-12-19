"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Save, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/ui/toast";

export default function SellerSettingsPage() {
  const { toast } = useToast();
  const [vacationMode, setVacationMode] = useState(false);
  const [autoReply, setAutoReply] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => {
      if (d.user) {
        setVacationMode(Boolean(d.user.vacationMode));
        setAutoReply(d.user.autoReply ?? "");
      }
    });
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vacationMode, autoReply }),
      });
      toast("Business settings saved!", "success");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-txt sm:text-3xl">Business settings</h1>
        <p className="mt-1 text-sm text-muted">Manage store availability, auto-replies and verification.</p>
      </div>
      <form onSubmit={save} className="space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-soft">
        <label className="flex items-center justify-between gap-4 rounded-2xl bg-surface-2 p-4 cursor-pointer">
          <div>
            <p className="text-sm font-extrabold text-txt">Vacation mode</p>
            <p className="text-xs text-muted">Temporarily let buyers know fulfillment may be delayed.</p>
          </div>
          <input type="checkbox" checked={vacationMode} onChange={(e) => setVacationMode(e.target.checked)} className="size-5 accent-primary" />
        </label>
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Order chat auto-reply</label>
          <textarea rows={3} value={autoReply} onChange={(e) => setAutoReply(e.target.value)} placeholder="Thanks for your order! I'll deliver shortly..." className="rounded-xl border border-line bg-surface-2 p-3 text-sm text-txt" />
        </div>
        <button type="submit" disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground cursor-pointer">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <><Save className="size-3.5" /> Save settings</>}
        </button>
      </form>
      <Link href="/dashboard/seller/verification" className="flex items-center justify-between rounded-2xl border border-line bg-surface p-5 shadow-soft hover:border-primary/40">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary"><ShieldCheck className="size-5" /></span>
          <div>
            <p className="text-sm font-extrabold text-txt">Business verification (KYC)</p>
            <p className="text-xs text-muted">Review or update your merchant identity documents.</p>
          </div>
        </div>
        <span className="text-xs font-extrabold text-primary">Open →</span>
      </Link>
    </div>
  );
}
