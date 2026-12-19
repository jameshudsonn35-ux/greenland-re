"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Megaphone, X } from "lucide-react";

type AnnouncementCardProps = {
  announcement: {
    id: number;
    title: string;
    body: string;
    type: string;
    ctaLabel: string | null;
    ctaUrl: string | null;
    isDismissible: boolean;
    updatedAt: number;
  } | null;
};

const TONES: Record<string, { box: string; icon: string; label: string }> = {
  warning: {
    box: "border-warning/30 bg-warning-soft",
    icon: "bg-warning/15 text-warning-ink",
    label: "Important update",
  },
  maintenance: {
    box: "border-warning/30 bg-warning-soft",
    icon: "bg-warning/15 text-warning-ink",
    label: "Important update",
  },
  success: {
    box: "border-success/30 bg-success-soft",
    icon: "bg-success/15 text-success-ink",
    label: "Good news",
  },
  promo: {
    box: "border-primary/25 bg-primary-soft",
    icon: "bg-primary/15 text-primary-ink",
    label: "For you",
  },
};

const dismissedInMemory = new Set<string>();
const dismissalSubscribers = new Map<string, Set<() => void>>();

function isAnnouncementDismissed(key: string) {
  if (dismissedInMemory.has(key)) return true;
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function subscribeToDismissal(key: string, callback: () => void) {
  if (!key) return () => {};
  const listeners = dismissalSubscribers.get(key) ?? new Set<() => void>();
  listeners.add(callback);
  dismissalSubscribers.set(key, listeners);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) callback();
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener("storage", handleStorage);
    listeners.delete(callback);
    if (listeners.size === 0) dismissalSubscribers.delete(key);
  };
}

export function AnnouncementCard({ announcement }: AnnouncementCardProps) {
  const dismissKey = announcement
    ? `gl.announcement.${announcement.id}.${announcement.updatedAt}`
    : "";
  const dismissed = useSyncExternalStore(
    (callback) => subscribeToDismissal(dismissKey, callback),
    () => isAnnouncementDismissed(dismissKey),
    () => false
  );
  const tone = announcement ? TONES[announcement.type] ?? {
    box: "border-info/30 bg-info-soft",
    icon: "bg-info/15 text-info-ink",
    label: "Platform update",
  } : null;

  if (!announcement || !tone || (announcement.isDismissible && dismissed)) return null;

  const dismiss = () => {
    dismissedInMemory.add(dismissKey);
    try {
      localStorage.setItem(dismissKey, "1");
    } catch {
      // The in-memory dismissal still applies for this page session.
    }
    dismissalSubscribers.get(dismissKey)?.forEach((listener) => listener());
  };
  const internalLink = announcement.ctaUrl?.startsWith("/") && !announcement.ctaUrl.startsWith("//");

  return (
    <section
      className={`relative flex items-start gap-3.5 overflow-hidden rounded-2xl border p-4 sm:gap-4 sm:p-5 ${tone.box}`}
      aria-label="Platform announcement"
    >
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone.icon}`}>
        <Megaphone className="size-5" aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">{tone.label}</p>
        <h2 className="mt-1 text-sm font-extrabold leading-snug text-txt sm:text-base">{announcement.title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted sm:text-sm">{announcement.body}</p>

        {announcement.ctaUrl && announcement.ctaLabel && (
          internalLink ? (
            <Link
              href={announcement.ctaUrl}
              className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-extrabold text-txt underline-offset-2 transition hover:bg-surface/70 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {announcement.ctaLabel}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : (
            <a
              href={announcement.ctaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-extrabold text-txt underline-offset-2 transition hover:bg-surface/70 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {announcement.ctaLabel}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </a>
          )
        )}
      </div>

      {announcement.isDismissible && (
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss announcement"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-surface/70 hover:text-txt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
