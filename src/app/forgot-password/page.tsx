"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthHeader } from "@/components/auth/auth-header";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setDone(true);
      setPreviewUrl(data.previewUrl ?? null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <div className="space-y-7">
        <AuthHeader
          eyebrow="Password help"
          title="Forgot"
          accent="your password?"
          description="Enter your email to receive a password reset link."
        />

        {done ? (
          <div className="space-y-4 rounded-2xl border border-success/30 bg-success-soft p-5">
            <div className="flex items-start gap-2.5 text-sm font-bold text-success-ink">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
              <span>If an account matches that email, a reset link has been created.</span>
            </div>
            {previewUrl && (
              <Link
                href={previewUrl}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary text-xs font-extrabold text-primary-foreground hover:bg-primary-hover"
              >
                Open sandbox reset link <ArrowRight className="size-3.5" />
              </Link>
            )}
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-1.5">
              <label className="text-xs font-bold text-txt">Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="h-12 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-txt focus:border-primary focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:bg-primary-hover cursor-pointer"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : "Email password reset link"}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-muted">
          Or, return to{" "}
          <Link href="/login" className="font-bold text-primary hover:underline">
            log in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
