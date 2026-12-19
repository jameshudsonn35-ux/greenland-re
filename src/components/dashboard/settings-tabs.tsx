"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck, Sun, UserCheck, UserCircle } from "lucide-react";
import clsx from "clsx";

const TABS = [
  { href: "/dashboard/settings", label: "Profile", icon: UserCircle },
  { href: "/dashboard/settings/security", label: "Security", icon: ShieldCheck },
  { href: "/dashboard/settings/identity", label: "Identity", icon: UserCheck },
  { href: "/dashboard/settings/appearance", label: "Appearance", icon: Sun },
];

export function SettingsTabs({
  heading,
  subheading,
}: {
  heading: string;
  subheading: string;
}) {
  const pathname = usePathname();
  return (
    <div>
      <nav
        aria-label="Settings sections"
        className="grid w-full grid-cols-2 gap-1 rounded-xl border border-line bg-surface-2/70 p-1 sm:inline-grid sm:w-fit sm:grid-cols-4"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = pathname === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold transition sm:gap-2 sm:px-3",
                active
                  ? "bg-surface text-primary shadow-soft ring-1 ring-line"
                  : "text-muted hover:bg-surface/70 hover:text-txt"
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span>{t.label}</span>
            </Link>
          );
        })}
      </nav>

      <header className="mt-6 border-b border-line pb-5 sm:mt-8 sm:pb-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">{heading}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{subheading}</p>
      </header>
    </div>
  );
}
