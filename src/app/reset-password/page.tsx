"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthHeader } from "@/components/auth/auth-header";
import { useToast } from "@/components/ui/toast";

function ResetForm() {
  const sp = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState(sp.get("email") ?? "");
  const [token] = useState(sp.get("token") ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not reset password.");
        return;
      }
      toast("Password updated! Please sign in.", "success");
      router.push("/login");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-7">
      <AuthHeader
        eyebrow="Password reset"
        title="Reset"
        accent="your password."
        description="Please enter your new password below."
      />
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-semibold text-danger-ink">
            {error}
          </div>
        )}
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 rounded-xl border border-line bg-surface px-3.5 text-sm text-txt focus:border-primary focus:outline-none"
          />
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">New password</label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 rounded-xl border border-line bg-surface px-3.5 text-sm text-txt focus:border-primary focus:outline-none"
          />
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Confirm password</label>
          <input
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="h-12 rounded-xl border border-line bg-surface px-3.5 text-sm text-txt focus:border-primary focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:bg-primary-hover cursor-pointer"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : "Reset password"}
        </button>
      </form>
      <p className="text-center text-sm text-muted">
        <Link href="/login" className="font-bold text-primary hover:underline">Back to sign in</Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-2" />}>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
