"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Loader2, Save, ShieldAlert } from "lucide-react";
import { useToast } from "@/components/ui/toast";

export default function SellerP2pProfilePage() {
  const { toast } = useToast();
  const [p2pDisplayName, setName] = useState("");
  const [p2pBio, setBio] = useState("");
  const [sellerPlan, setSellerPlan] = useState("none");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => {
      if (d.user) {
        setName(d.user.p2pDisplayName ?? d.user.storeName ?? d.user.name);
        setBio(d.user.p2pBio ?? "");
        setSellerPlan(d.user.sellerPlan ?? "none");
      }
    });
  }, []);

  const canPost = ["starter", "professional", "business"].includes(sellerPlan);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ p2pDisplayName, p2pBio }) });
      toast("P2P merchant profile saved!", "success");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-txt sm:text-3xl">P2P merchant profile</h1>
        <p className="mt-1 text-sm text-muted">Shown to counterparties on the P2P offer board and inside trade rooms.</p>
      </div>
      <div className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-xs font-bold ${canPost ? "border-success/30 bg-success-soft text-success-ink" : "border-warning/30 bg-warning-soft text-warning-ink"}`}>
        <div className="flex items-center gap-2">
          {canPost ? <BadgeCheck className="size-4" /> : <ShieldAlert className="size-4" />}
          {canPost ? `Paid ${sellerPlan} seller plan · eligible to post P2P offers` : "A paid seller plan is required to post P2P offers"}
        </div>
        {!canPost && <Link href="/dashboard/seller/plan" className="underline underline-offset-2">View plans</Link>}
      </div>
      <form onSubmit={save} className="space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-soft">
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Merchant display name</label>
          <input required value={p2pDisplayName} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt" />
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Default trading terms</label>
          <textarea rows={4} value={p2pBio} onChange={(e) => setBio(e.target.value)} placeholder="Same-name transfers only, fast release..." className="rounded-xl border border-line bg-surface-2 p-3.5 text-sm text-txt" />
        </div>
        <button type="submit" disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground cursor-pointer">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <><Save className="size-3.5" /> Save profile</>}
        </button>
      </form>
    </div>
  );
}
