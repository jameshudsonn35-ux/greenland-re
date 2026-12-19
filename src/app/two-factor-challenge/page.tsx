"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthHeader } from "@/components/auth/auth-header";
import { useToast } from "@/components/ui/toast";

export default function TwoFactorChallengePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 6) {
      toast("Enter a valid 6-digit code or recovery code.", "error");
      return;
    }
    toast("Two-factor check passed (sandbox).", "success");
    router.push("/dashboard");
  };

  return (
    <AuthShell>
      <div className="space-y-6">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary-ink">
          {useRecovery ? <KeyRound className="size-6" /> : <ShieldCheck className="size-6" />}
        </span>
        <AuthHeader
          eyebrow="Two-factor authentication"
          title={useRecovery ? "Recovery" : "Authentication"}
          accent="code."
          description={
            useRecovery
              ? "Confirm access to your account by entering one of your emergency recovery codes."
              : "Enter the 6-digit code from your authenticator app."
          }
        />
        <form onSubmit={submit} className="space-y-4">
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={useRecovery ? "XXXX-XXXX" : "000000"}
            className="mono h-12 w-full rounded-xl border border-line bg-surface px-4 text-center text-lg font-extrabold tracking-[0.25em] text-txt focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:bg-primary-hover cursor-pointer"
          >
            Continue
          </button>
        </form>
        <button
          type="button"
          onClick={() => { setUseRecovery((v) => !v); setCode(""); }}
          className="w-full text-center text-xs font-bold text-primary hover:underline cursor-pointer"
        >
          {useRecovery ? "Use an authentication code instead" : "Use a recovery code instead"}
        </button>
      </div>
    </AuthShell>
  );
}
