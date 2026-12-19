"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Save, Trash2, TriangleAlert } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { SettingsTabs } from "@/components/dashboard/settings-tabs";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { FX_RATES } from "@/lib/format";
import type { SessionUser } from "@/lib/auth";

export function SettingsClient({
  user,
  countries,
}: {
  user: SessionUser;
  countries: { name: string; flagEmoji: string | null }[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState(user.name);
  const [country, setCountry] = useState(user.country);
  const [preferredCurrency, setPreferredCurrency] = useState(user.preferredCurrency);
  const [bio, setBio] = useState(user.bio);
  const [busy, setBusy] = useState(false);
  const [avatarPicture, setAvatarPicture] = useState(user.avatarPicture);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePass, setDeletePass] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, country, preferredCurrency, bio }),
      });
      const data = await res.json();
      if (!res.ok) { toast(data.error || "Could not save", "error"); return; }
      toast("Profile updated!", "success");
      router.refresh();
    } catch {
      toast("Could not save your profile. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePass }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not delete", "error");
        return;
      }
      toast("Account deleted", "info");
      router.push("/");
      router.refresh();
    } catch {
      toast("Could not delete your account. Please try again.", "error");
    } finally {
      setDeleteBusy(false);
    }
  };

  const uploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      toast("Choose a PNG, JPEG, or WebP image no larger than 2 MB.", "error");
      input.value = "";
      return;
    }

    setAvatarBusy(true);
    try {
      const formData = new FormData();
      formData.set("avatar", file);
      const res = await fetch("/api/profile/avatar", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not upload avatar", "error");
        return;
      }
      setAvatarPicture(data.avatarPicture);
      toast("Avatar updated!", "success");
      router.refresh();
    } catch {
      toast("Could not upload avatar. Please try again.", "error");
    } finally {
      setAvatarBusy(false);
      input.value = "";
    }
  };

  const removeAvatar = async () => {
    setAvatarBusy(true);
    try {
      const res = await fetch("/api/profile/avatar", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not remove avatar", "error");
        return;
      }
      setAvatarPicture(null);
      toast("Avatar removed.", "success");
      router.refresh();
    } catch {
      toast("Could not remove avatar. Please try again.", "error");
    } finally {
      setAvatarBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <SettingsTabs heading="Profile & account" subheading="Update your personal details and account information." />

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft" aria-labelledby="profile-identity-title">
        <div className="relative h-24 overflow-hidden bg-gradient-to-r from-emerald-700 via-green-600 to-lime-500 sm:h-28">
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "18px 18px" }} aria-hidden="true" />
          <div className="absolute -right-10 -top-20 size-56 rounded-full border-[24px] border-white/10" aria-hidden="true" />
          <div className="absolute -right-1 -top-12 size-40 rounded-full border border-white/20" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:px-6 sm:pb-6">
          <Avatar
            name={name || user.name}
            avatarPicture={avatarPicture}
            avatarColor={user.avatarColor}
            size="xl"
            className="-mt-10 border-4 border-surface shadow-lift sm:-mt-12"
          />
          <div className="min-w-0 flex-1 sm:pb-1">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-primary">Greenland member</p>
            <h2 id="profile-identity-title" className="mt-1 truncate text-xl font-extrabold tracking-tight text-txt sm:text-2xl">{name || user.name}</h2>
            <p className="mt-1 truncate text-sm text-muted">{user.email}</p>
          </div>
          <div className={`grid ${avatarPicture ? "grid-cols-2" : "grid-cols-1"} gap-2 sm:flex sm:pb-1`}>
            <label className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-bold text-txt transition hover:border-primary/40 hover:bg-primary/5 focus-within:ring-2 focus-within:ring-primary/40">
              {avatarBusy ? <Loader2 className="size-4 animate-spin text-primary" /> : <Camera className="size-4 text-primary" />}
              {avatarBusy ? "Uploading..." : "Change photo"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={uploadAvatar}
                disabled={avatarBusy}
                aria-describedby="profile-avatar-help"
                className="sr-only"
              />
            </label>
            {avatarPicture ? (
              <button
                type="button"
                onClick={removeAvatar}
                disabled={avatarBusy}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold text-danger transition hover:bg-danger/5 disabled:opacity-50"
              >
                <Trash2 className="size-3.5" /> Remove
              </button>
            ) : null}
          </div>
        </div>
        <div className="border-t border-line bg-surface-2/50 px-5 py-3 sm:px-6">
          <p id="profile-avatar-help" className="text-xs leading-relaxed text-muted">Choose a square PNG, JPEG, or WebP image up to 2 MB.</p>
        </div>
      </section>

      <form onSubmit={saveProfile} className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <header className="border-b border-line px-5 py-5 sm:px-6">
          <h2 className="text-base font-extrabold tracking-tight text-txt">Personal details</h2>
          <p className="mt-1 text-sm leading-5 text-muted">These details help personalize your Greenland experience.</p>
        </header>
        <div className="grid gap-x-5 gap-y-4 p-5 sm:grid-cols-2 sm:p-6">
          <div>
            <label htmlFor="profile-name" className="mb-2 block text-sm font-bold text-txt">Full name</label>
            <input id="profile-name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-sm text-txt outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20" />
          </div>
          <div>
            <label htmlFor="profile-email" className="mb-2 block text-sm font-bold text-txt">Email address</label>
            <input id="profile-email" disabled value={user.email} className="w-full rounded-xl border border-line bg-surface-2/60 px-3.5 py-3 text-sm text-muted" />
          </div>
          <div>
            <label htmlFor="profile-country" className="mb-2 block text-sm font-bold text-txt">Country or region</label>
            <select id="profile-country" autoComplete="country-name" value={country} onChange={(e) => setCountry(e.target.value)} className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-sm text-txt outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20">
              <option value="" disabled>Select a country or region</option>
              {country && !countries.some((option) => option.name === country) && (
                <option value={country}>Current selection — {country}</option>
              )}
              {countries.map((option) => (
                <option key={option.name} value={option.name}>
                  {option.flagEmoji ? `${option.flagEmoji} ` : ""}{option.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="profile-currency" className="mb-2 block text-sm font-bold text-txt">Display currency</label>
            <select id="profile-currency" value={preferredCurrency} onChange={(e) => setPreferredCurrency(e.target.value)} className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-sm text-txt outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20">
              {Object.entries(FX_RATES).map(([code, info]) => (
                <option key={code} value={code}>{code} — {info.label}</option>
              ))}
            </select>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">Display preference only. This does not convert your balance or transactions.</p>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="profile-bio" className="mb-2 block text-sm font-bold text-txt">Bio</label>
            <textarea id="profile-bio" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-sm text-txt outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20" />
          </div>
        </div>
        <footer className="flex flex-col-reverse gap-3 border-t border-line bg-surface-2/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-xs leading-relaxed text-muted">Your details are only shared where needed to provide Greenland services.</p>
          <button type="submit" disabled={busy} className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-extrabold text-primary-foreground shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-wait disabled:opacity-60 sm:w-auto">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <><Save className="size-4" /> Save changes</>}
          </button>
        </footer>
      </form>

      <section className="overflow-hidden rounded-3xl border border-danger/20 bg-surface shadow-soft" aria-labelledby="delete-account-title">
        <header className="flex items-start gap-4 border-b border-danger/10 bg-danger/5 px-5 py-5 sm:px-6">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-danger/10 text-danger">
            <TriangleAlert className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-danger">Danger zone</p>
            <h2 id="delete-account-title" className="mt-1 text-base font-extrabold tracking-tight text-txt">Delete account</h2>
            <p className="mt-1 text-sm leading-6 text-muted">Your profile, listings, and service orders will be removed. Shared marketplace orders and wallet history remain with identifying details anonymized.</p>
          </div>
        </header>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="max-w-2xl text-sm leading-6 text-muted">Withdraw or spend your available balance and complete or cancel pending wallet activity before deleting your account. You will also confirm your password.</p>
          <button type="button" onClick={() => setDeleteOpen(true)} className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-danger px-4 text-xs font-extrabold text-white transition hover:bg-danger/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/40 sm:w-auto">
            <Trash2 className="size-4" /> Delete account
          </button>
        </div>
      </section>

      <Modal
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);
          setDeletePass("");
        }}
        eyebrow="Danger zone"
        title="Confirm account deletion"
        description="Your profile, listings, and service orders will be removed. Shared marketplace orders and wallet history will be retained without identifying account details."
        closeLabel="Cancel account deletion"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setDeleteOpen(false);
                setDeletePass("");
              }}
              disabled={deleteBusy}
              className="min-h-10 rounded-xl border border-line px-4 text-xs font-bold text-txt transition hover:bg-surface-2 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="delete-account-form"
              disabled={deleteBusy || !deletePass}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-danger px-4 text-xs font-extrabold text-white transition hover:bg-danger/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleteBusy ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              {deleteBusy ? "Deleting..." : "Permanently delete"}
            </button>
          </div>
        }
      >
        <form id="delete-account-form" onSubmit={deleteAccount}>
          <label htmlFor="delete-account-password" className="mb-2 block text-sm font-bold text-txt">Current password</label>
          <input
            id="delete-account-password"
            type="password"
            required
            autoComplete="current-password"
            value={deletePass}
            onChange={(e) => setDeletePass(e.target.value)}
            disabled={deleteBusy}
            className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-sm text-txt outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </form>
      </Modal>
    </div>
  );
}
