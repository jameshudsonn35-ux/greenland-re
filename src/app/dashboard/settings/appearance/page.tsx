"use client";

import { Check, Moon, Sparkles, Sun } from "lucide-react";
import clsx from "clsx";
import { SettingsTabs } from "@/components/dashboard/settings-tabs";
import { useTheme } from "@/components/ui/theme-provider";

export default function AppearanceSettingsPage() {
  const { theme, setTheme, mounted } = useTheme();
  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <SettingsTabs heading="Appearance" subheading="Customize how Greenland looks on this device." />
      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft" aria-labelledby="theme-title">
        <header className="border-b border-line px-5 py-5 sm:px-6">
          <h2 id="theme-title" className="text-base font-extrabold tracking-tight text-txt">Color theme</h2>
          <p className="mt-1 text-sm leading-5 text-muted">Choose the look that feels right. Your preference applies across Greenland on this device.</p>
        </header>
        <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          {(["light", "dark"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTheme(t)}
              aria-pressed={mounted && theme === t}
              className={clsx(
                "group flex min-w-0 flex-col gap-4 rounded-2xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:p-4",
                mounted && theme === t
                  ? "border-primary bg-primary-soft/40 ring-2 ring-primary/20"
                  : "border-line bg-surface hover:border-primary/40 hover:bg-surface-2/50"
              )}
            >
              <div
                className={clsx(
                  "w-full overflow-hidden rounded-xl border p-2",
                  t === "light" ? "border-slate-200 bg-slate-100" : "border-slate-700 bg-slate-900"
                )}
                aria-hidden="true"
              >
                <div className={clsx(
                  "flex h-24 overflow-hidden rounded-lg border",
                  t === "light" ? "border-slate-200 bg-white" : "border-slate-700 bg-slate-950"
                )}>
                  <div className={clsx(
                    "w-1/4 border-r p-2",
                    t === "light" ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-slate-900"
                  )}>
                    <div className={clsx("mb-3 h-2 w-8 rounded-full", t === "light" ? "bg-emerald-500" : "bg-emerald-400")} />
                    <div className="space-y-2">
                      <div className={clsx("h-1.5 w-full rounded-full", t === "light" ? "bg-slate-200" : "bg-slate-700")} />
                      <div className={clsx("h-1.5 w-3/4 rounded-full", t === "light" ? "bg-slate-200" : "bg-slate-700")} />
                      <div className={clsx("h-1.5 w-full rounded-full", t === "light" ? "bg-slate-200" : "bg-slate-700")} />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 p-2.5">
                    <div className={clsx("mb-3 h-2 w-1/3 rounded-full", t === "light" ? "bg-slate-300" : "bg-slate-600")} />
                    <div className="grid grid-cols-2 gap-2">
                      <div className={clsx("h-9 rounded-md border", t === "light" ? "border-slate-100 bg-slate-50" : "border-slate-800 bg-slate-900")} />
                      <div className={clsx("h-9 rounded-md border", t === "light" ? "border-slate-100 bg-slate-50" : "border-slate-800 bg-slate-900")} />
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex w-full items-start gap-3">
                <span className={clsx(
                  "grid size-10 shrink-0 place-items-center rounded-xl",
                  t === "light" ? "bg-amber-100 text-amber-700" : "bg-indigo-100 text-indigo-700"
                )}>
                  {t === "light" ? <Sun className="size-4" /> : <Moon className="size-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold capitalize text-txt">{t} mode</p>
                  <p className="mt-1 text-sm leading-5 text-muted">{t === "light" ? "Bright and clear, all day." : "Easy on the eyes in low light."}</p>
                </div>
                {mounted && theme === t && <Check className="mt-1 size-4 shrink-0 text-primary" aria-label="Selected" />}
              </div>
            </button>
          ))}
        </div>
      </section>
      <div className="flex items-start gap-3 rounded-2xl border border-primary/15 bg-primary-soft/40 p-4 sm:p-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-primary">
          <Sparkles className="size-4" />
        </span>
        <div>
          <p className="text-sm font-bold text-txt">Your Greenland, your way</p>
          <p className="mt-1 text-sm leading-5 text-muted">Theme changes take effect immediately and are saved on this device.</p>
        </div>
      </div>
    </div>
  );
}
