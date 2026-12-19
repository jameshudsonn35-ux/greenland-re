"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import clsx from "clsx";

export interface StoryItem {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  tone: string;
  ctaLabel: string;
  ctaUrl: string;
  sellerName: string;
  sellerInitials: string;
}

export function StoryViewer({ stories }: { stories: StoryItem[] }) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [seen, setSeen] = useState<Set<string>>(new Set());

  if (stories.length === 0) return null;

  const open = (idx: number) => {
    setActiveIdx(idx);
    setSeen((prev) => new Set(prev).add(stories[idx].id));
  };

  const active = activeIdx !== null ? stories[activeIdx] : null;

  return (
    <section aria-label="Seller stories">
      <div className="mb-3 flex items-baseline justify-between">
        <div>
          <h2 className="text-base font-extrabold text-txt">Seller stories</h2>
          <p className="text-xs text-muted">Fresh restocks and promos from verified merchants.</p>
        </div>
      </div>

      <div className="no-scrollbar flex gap-4 overflow-x-auto pb-1">
        {stories.map((story, idx) => {
          const isSeen = seen.has(story.id);
          return (
            <button
              key={story.id}
              type="button"
              onClick={() => open(idx)}
              className="group flex w-20 shrink-0 flex-col items-center gap-2 text-center cursor-pointer"
            >
              <span
                className={clsx(
                  "grid size-16 place-items-center rounded-full p-[2.5px] transition-transform group-hover:scale-105",
                  isSeen ? "bg-line" : "bg-story-ring"
                )}
              >
                <span className="grid size-full place-items-center overflow-hidden rounded-full border-2 border-surface bg-surface-2">
                  <img src={story.imageUrl} alt="" className="size-full object-cover" />
                </span>
              </span>
              <span className="w-full truncate text-[11px] font-bold text-txt">
                {story.sellerName}
              </span>
            </button>
          );
        })}
      </div>

      {active && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setActiveIdx(null)}
        >
          <div
            className="relative flex aspect-[9/15] w-full max-w-sm flex-col justify-between overflow-hidden rounded-3xl p-5 text-white shadow-2xl"
            style={{ backgroundColor: active.tone }}
            onClick={(e) => e.stopPropagation()}
          >
            <img src={active.imageUrl} alt="" className="absolute inset-0 size-full object-cover opacity-50" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/85" />

            <div className="relative flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-full bg-white/20 text-xs font-extrabold backdrop-blur">
                  {active.sellerInitials}
                </span>
                <span className="text-xs font-extrabold">{active.sellerName}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveIdx(null)}
                aria-label="Close story"
                className="grid size-8 place-items-center rounded-full bg-black/40 text-white hover:bg-black/60 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="relative space-y-3">
              <h3 className="text-2xl font-extrabold leading-tight">{active.title}</h3>
              <p className="text-sm leading-relaxed text-white/85">{active.caption}</p>
              <Link
                href={active.ctaUrl}
                onClick={() => setActiveIdx(null)}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-extrabold text-slate-900 transition hover:bg-white/90"
              >
                {active.ctaLabel} <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
