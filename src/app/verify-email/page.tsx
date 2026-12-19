"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthHeader } from "@/components/auth/auth-header";
import { useToast } from "@/components/ui/toast";

export default function VerifyEmailPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const verifyNow = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/verify-email", { method: "POST" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      toast("Email verified!", "success");
      router.push("/dashboard");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <div className="space-y-6">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary-ink">
          <MailCheck className="size-6" />
        </span>
        <AuthHeader
          eyebrow="Email verification"
          title="Verify"
          accent="your email."
          description="Please verify your email address by clicking the link we sent you. In this sandbox you can also verify immediately below."
        />
        {sent && (
          <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-soft px-3.5 py-2.5 text-xs font-bold text-success-ink">
            <CheckCircle2 className="size-4" /> A new verification link has been queued.
          </div>
        )}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={verifyNow}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:bg-primary-hover cursor-pointer"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : "Verify email now (sandbox)"}
          </button>
          <button
            type="button"
            onClick={() => setSent(true)}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-line bg-surface text-sm font-bold text-txt hover:bg-surface-2 cursor-pointer"
          >
            Resend verification email
          </button>
        </div>
        <p className="text-center text-xs text-muted">
          <Link href="/dashboard" className="font-bold text-primary hover:underline">Continue to dashboard</Link>
        </p>
      </div>
    </AuthShell>
  );
}
