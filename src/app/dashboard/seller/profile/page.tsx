"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2, Save } from "lucide-react";
import { useToast } from "@/components/ui/toast";

export default function SellerProfilePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [storeName, setStoreName] = useState("");
  const [storeSlug, setStoreSlug] = useState("");
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => {
      if (d.user) {
        setStoreName(d.user.storeName ?? "");
        setStoreSlug(d.user.storeSlug ?? "");
        setBio(d.user.bio ?? "");
        setCountry(d.user.country ?? "");
      }
    });
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeName, bio, country }),
      });
      if (res.ok) { toast("Store profile saved!", "success"); router.refresh(); }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-txt sm:text-3xl">Store profile</h1>
          <p className="mt-1 text-sm text-muted">Manage your public Greenland storefront identity.</p>
        </div>
        {storeSlug && (
          <Link href={`/store/${storeSlug}`} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-xs font-extrabold text-txt hover:border-primary">
            Preview store <ExternalLink className="size-3.5" />
          </Link>
        )}
      </div>
      <form onSubmit={save} className="space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-soft">
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Store name</label>
          <input required value={storeName} onChange={(e) => setStoreName(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt" />
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Public URL</label>
          <input disabled value={`/store/${storeSlug}`} className="mono h-11 rounded-xl border border-line bg-surface-2/60 px-3.5 text-xs text-muted" />
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Country</label>
          <input value={country} onChange={(e) => setCountry(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt" />
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Store introduction</label>
          <textarea rows={4} value={bio} onChange={(e) => setBio(e.target.value)} className="rounded-xl border border-line bg-surface-2 p-3.5 text-sm text-txt" />
        </div>
        <button type="submit" disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground cursor-pointer">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <><Save className="size-3.5" /> Save store profile</>}
        </button>
      </form>
    </div>
  );
}
