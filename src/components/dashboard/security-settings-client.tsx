"use client";

import { useState } from "react";
import { CheckCircle2, KeyRound, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { SettingsTabs } from "@/components/dashboard/settings-tabs";
import { useToast } from "@/components/ui/toast";

export function SecuritySettingsClient({ twoFactorEnabled }: { twoFactorEnabled: boolean }) {
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [twoFaBusy, setTwoFaBusy] = useState(false);
  const [twoFa, setTwoFa] = useState(twoFactorEnabled);
  const [codes, setCodes] = useState<string[]>([]);

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast("The new passwords do not match.", "error");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not update your password.", "error");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast("Password updated.", "success");
    } catch {
      toast("Could not update your password. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const toggle2fa = async (enable: boolean) => {
    setTwoFaBusy(true);
    try {
      const res = await fetch("/api/auth/two-factor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enable }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not update two-factor authentication.", "error");
        return;
      }
      setTwoFa(data.enabled);
      setCodes(data.recoveryCodes ?? []);
      toast(data.enabled ? "Two-factor authentication enabled." : "Two-factor authentication disabled.", "success");
    } catch {
      toast("Could not update two-factor authentication. Please try again.", "error");
    } finally {
      setTwoFaBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <SettingsTabs heading="Security & sign-in" subheading="Protect your account and manage the ways you sign in." />

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft" aria-labelledby="password-title">
        <header className="flex items-start gap-4 border-b border-line px-5 py-5 sm:px-6">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
            <LockKeyhole className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 id="password-title" className="text-base font-extrabold tracking-tight text-txt">Password</h2>
            <p className="mt-1 text-sm leading-5 text-muted">Choose a strong password that you do not use elsewhere.</p>
          </div>
        </header>
        <form onSubmit={updatePassword}>
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <div className="sm:col-span-2">
              <label htmlFor="current-password" className="mb-2 block text-sm font-bold text-txt">Current password</label>
              <input
                id="current-password"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-sm text-txt outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div>
              <label htmlFor="new-password" className="mb-2 block text-sm font-bold text-txt">New password</label>
              <input
                id="new-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-sm text-txt outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <p className="mt-1.5 text-xs text-muted">Use at least 8 characters.</p>
            </div>
            <div>
              <label htmlFor="confirm-password" className="mb-2 block text-sm font-bold text-txt">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-sm text-txt outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
          <footer className="flex justify-end border-t border-line bg-surface-2/40 px-5 py-4 sm:px-6">
            <button type="submit" disabled={busy} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-extrabold text-primary-foreground shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-wait disabled:opacity-60 sm:w-auto">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
              {busy ? "Updating..." : "Update password"}
            </button>
          </footer>
        </form>
      </section>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft" aria-labelledby="two-factor-title">
        <header className="flex flex-col gap-4 border-b border-line bg-primary-soft/30 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex min-w-0 items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-surface text-primary shadow-soft">
              <ShieldCheck className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 id="two-factor-title" className="text-base font-extrabold tracking-tight text-txt">Two-factor authentication</h2>
              <p className="mt-1 max-w-xl text-sm leading-5 text-muted">Add an extra layer of protection with a verification code when you sign in.</p>
            </div>
          </div>
          <span className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${twoFa ? "bg-success/10 text-success-ink" : "bg-surface text-muted ring-1 ring-line"}`}>
            <span className={`size-2 rounded-full ${twoFa ? "bg-success" : "bg-muted"}`} />
            {twoFa ? "Enabled" : "Not enabled"}
          </span>
        </header>
        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-2xl text-sm leading-6 text-muted">
              {twoFa
                ? "Two-factor authentication is on for your account."
                : "When enabled, an extra verification step helps protect your account if your password is compromised."}
            </p>
            <button
              type="button"
              onClick={() => void toggle2fa(!twoFa)}
              disabled={twoFaBusy}
              className={`inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-xs font-extrabold transition disabled:cursor-wait disabled:opacity-60 sm:w-auto ${
                twoFa
                  ? "border border-danger/30 bg-danger/5 text-danger hover:bg-danger/10"
                  : "bg-primary text-primary-foreground hover:bg-primary-hover"
              }`}
            >
              {twoFaBusy && <Loader2 className="size-4 animate-spin" />}
              {twoFa ? "Disable 2FA" : "Enable 2FA"}
            </button>
          </div>
          {codes.length > 0 && (
            <div className="rounded-2xl border border-line bg-surface-2/60 p-4 sm:p-5" role="status">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success-ink" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-txt">Save your recovery codes</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">Store these codes somewhere safe. Each code can be used once to recover your account.</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {codes.map((code) => (
                  <span key={code} className="rounded-lg border border-line bg-surface px-2.5 py-2 text-center font-mono text-xs font-bold text-primary">
                    {code}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft" aria-labelledby="passkeys-title">
        <header className="flex items-start gap-4 border-b border-line px-5 py-5 sm:px-6">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
            <KeyRound className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 id="passkeys-title" className="text-base font-extrabold tracking-tight text-txt">Passkeys</h2>
            <p className="mt-1 text-sm leading-5 text-muted">Passwordless sign-in with a device or security key.</p>
          </div>
        </header>
        <div className="p-5 sm:p-6">
          <p className="text-sm leading-6 text-muted">Passkey enrollment is not available yet. This section will let you manage Face ID, Touch ID, and hardware security key sign-ins when it is supported.</p>
        </div>
      </section>
    </div>
  );
}
