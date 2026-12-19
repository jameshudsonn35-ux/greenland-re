"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/ui/toast";

function ConfirmInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/confirm-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Password is incorrect.");
        return;
      }
      toast("Identity confirmed", "success");
      router.push(sp.get("next") || "/dashboard/settings/security");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl items-center px-4 py-10">
      <section className="w-full overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <header className="relative isolate overflow-hidden bg-gradient-to-br from-emerald-800 via-green-700 to-emerald-500 px-6 py-8 text-white sm:px-8">
          <div className="pointer-events-none absolute -right-12 -top-20 size-56 rounded-full border-[24px] border-white/10" />
          <div className="pointer-events-none absolute -right-3 -top-12 size-40 rounded-full border border-white/20" />
          <div className="relative flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              <ShieldCheck className="size-6" />
            </span>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/75">Security check</p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Confirm your password</h1>
              <p className="mt-2 text-sm text-white/80">
                This is a secure area of the application. Please confirm your password before continuing.
              </p>
            </div>
          </div>
        </header>
        <form onSubmit={submit} className="space-y-5 p-6 sm:p-8">
          {error && (
            <div className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-semibold text-danger-ink">
              {error}
            </div>
          )}
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-txt">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter current password"
              className="h-12 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:bg-primary-hover cursor-pointer"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : "Confirm"}
          </button>
        </form>
      </section>
    </div>
  );
}

export default function ConfirmPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <ConfirmInner />
    </Suspense>
  );
}
