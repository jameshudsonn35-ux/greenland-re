"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Pause, Play, Sparkles } from "lucide-react";
import clsx from "clsx";
import { HERO_SLIDES, SITE } from "@/lib/greenland-config";

const INTERVAL_MS = 7000;

export function HeroCarousel() {
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [paused, setPaused] = useState(false);
  const total = HERO_SLIDES.length;

  const isRunning = !hovered && !paused;

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % total);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isRunning, total, active]);

  return (
    <section
      id="gl-hero"
      aria-roledescription="carousel"
      aria-label="Greenland services"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative isolate overflow-hidden rounded-3xl bg-green-950 text-white shadow-lift"
    >
      {/* Cross-fading slide backgrounds */}
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        {HERO_SLIDES.map((slide, i) => (
          <div
            key={slide.key}
            className={clsx(
              "absolute inset-0 transition-opacity duration-700",
              active === i ? "opacity-100" : "opacity-0"
            )}
            style={{ backgroundImage: `linear-gradient(135deg, ${slide.from}, ${slide.to})` }}
          >
            <img
              src={slide.image}
              alt=""
              className="absolute inset-0 size-full object-cover opacity-65"
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
            />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_30%,rgb(255_255_255/0.14),transparent_60%)]" />
            <svg
              className="absolute inset-0 size-full text-white"
              viewBox="0 0 1200 700"
              preserveAspectRatio="xMaxYMid slice"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.1"
            >
              <circle cx="900" cy="220" r="120" />
              <circle cx="900" cy="220" r="220" />
              <circle cx="900" cy="220" r="320" />
              <circle cx="900" cy="220" r="420" />
              <circle cx="900" cy="220" r="520" />
            </svg>
          </div>
        ))}
      </div>

      {/* Readability scrim */}
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-b from-neutral-950/75 via-neutral-950/55 to-neutral-950/80 lg:bg-gradient-to-r lg:from-neutral-950/85 lg:via-neutral-950/55 lg:to-neutral-950/25"
        aria-hidden="true"
      />

      <div className="grid items-center gap-10 px-5 pb-8 pt-10 sm:px-10 sm:pt-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:px-14 lg:pb-10 lg:pt-16">
        {/* Left: slide copy */}
        <div className="min-w-0">
          <div className="grid">
            {HERO_SLIDES.map((slide, i) => {
              const Heading = i === 0 ? "h1" : "h2";
              const isCurrent = active === i;
              return (
                <div
                  key={slide.key}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${total}`}
                  aria-hidden={!isCurrent}
                  className={clsx(
                    "col-start-1 row-start-1 transition-all duration-500",
                    isCurrent
                      ? "visible translate-y-0 opacity-100"
                      : "pointer-events-none invisible translate-y-2 opacity-0"
                  )}
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-bold backdrop-blur-sm">
                    <span className="size-1.5 rounded-full bg-emerald-300" />
                    {slide.badge}
                  </span>

                  <Heading className="mt-4 max-w-xl text-balance text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-4xl lg:text-5xl">
                    {slide.title}
                  </Heading>

                  <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/80 sm:text-base">
                    {slide.description}
                  </p>

                  <div className="mt-7 flex flex-wrap gap-3">
                    <Link
                      href={slide.cta.url}
                      tabIndex={isCurrent ? 0 : -1}
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-black/20 transition hover:bg-primary-hover"
                    >
                      {slide.cta.label}
                      <ArrowRight className="size-4" />
                    </Link>
                    <Link
                      href={slide.cta2.url}
                      tabIndex={isCurrent ? 0 : -1}
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/30 bg-white/12 px-5 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
                    >
                      {slide.cta2.label}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: exact Greenland phone mockup preview */}
        <div className="flex flex-col items-center justify-self-center">
          <div className="relative">
            {/* Subtle ambient halo behind phone */}
            <div
              className="pointer-events-none absolute -inset-6 rounded-full opacity-50 blur-3xl transition-colors duration-700"
              style={{ backgroundColor: HERO_SLIDES[active].from }}
              aria-hidden="true"
            />
            <div
              role="img"
              aria-label="Phone preview of the Greenland app showing the selected service"
              className="relative h-[520px] w-[268px] rounded-[2.6rem] bg-[#0b1220] p-[9px] shadow-[inset_0_0_0_2px_#243049,0_30px_60px_-20px_rgb(0_0_0/0.65)] sm:h-[548px] sm:w-[276px]"
            >
              {/* Dynamic island */}
              <span className="absolute left-1/2 top-2 z-10 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-[#0b1220]" />

              <div className="grid size-full overflow-hidden rounded-[2.1rem] bg-surface text-txt">
                {HERO_SLIDES.map((slide, i) => {
                  const screen = slide.screen;
                  const isCurrent = active === i;
                  return (
                    <div
                      key={slide.key}
                      aria-hidden="true"
                      className={clsx(
                        "col-start-1 row-start-1 flex h-full flex-col transition-all duration-300",
                        isCurrent ? "visible opacity-100" : "invisible opacity-0"
                      )}
                    >
                      <div className="flex items-center justify-between px-5 pt-3 text-[10px] font-bold">
                        <span>9:41</span>
                        <span className="text-muted">Demo</span>
                      </div>

                      <div className="mt-5 flex items-center gap-2 px-4">
                        <span className="grid size-7 place-items-center rounded-lg bg-brand text-white">
                          <Sparkles className="size-3.5" />
                        </span>
                        <div>
                          <div className="text-[10px] text-muted">{SITE.name}</div>
                          <div className="text-xs font-extrabold leading-none">{screen.app}</div>
                        </div>
                      </div>

                      <div className="mt-4 px-4 text-sm font-extrabold">{screen.head}</div>

                      <div className="mt-2 flex flex-wrap gap-1.5 px-4">
                        {screen.chips.map((chip, ci) => (
                          <span
                            key={chip}
                            className={clsx(
                              "rounded-full px-2.5 py-1 text-[10.5px] font-semibold",
                              ci === 0 ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted"
                            )}
                          >
                            {chip}
                          </span>
                        ))}
                      </div>

                      <div className="mt-3 flex flex-1 flex-col gap-2 px-4">
                        {screen.rows.map((row) => (
                          <div
                            key={row.title}
                            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-2 p-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-[11px] font-bold">{row.title}</div>
                              <div className="truncate text-[9.5px] text-muted">{row.meta}</div>
                            </div>
                            <div className="shrink-0 text-[11px] font-extrabold">{row.price}</div>
                          </div>
                        ))}
                      </div>

                      <div className="px-4 pb-3 pt-3">
                        <Link
                          href={slide.cta.url}
                          tabIndex={-1}
                          className="block rounded-xl bg-primary py-2.5 text-center text-xs font-bold text-primary-foreground transition hover:bg-primary-hover"
                        >
                          {screen.cta}
                        </Link>
                        <div className="mt-3 flex justify-center gap-3">
                          {HERO_SLIDES.map((_, di) => (
                            <span
                              key={di}
                              className={clsx(
                                "size-1.5 rounded-full transition-colors",
                                di === i ? "bg-primary" : "bg-line"
                              )}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Elevated interactive slide switcher bar with live progress fill */}
      <div className="border-t border-white/10 bg-black/25 px-5 py-3.5 backdrop-blur-md sm:px-10 lg:px-14">
        <div className="flex items-center gap-3">
          <div className="no-scrollbar flex flex-1 items-center gap-2 overflow-x-auto" role="tablist" aria-label="Choose featured service">
            {HERO_SLIDES.map((slide, i) => {
              const isCurrent = active === i;
              return (
                <button
                  key={slide.key}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  onClick={() => setActive(i)}
                  className={clsx(
                    "relative shrink-0 overflow-hidden rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer",
                    isCurrent
                      ? "bg-white/18 text-white ring-1 ring-white/30"
                      : "text-white/65 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <span className="relative z-10">{slide.key}</span>
                  {isCurrent && (
                    <span
                      key={`prog-${active}`}
                      className={clsx(
                        "hero-progress-fill absolute inset-x-0 bottom-0 h-0.5 bg-emerald-300",
                        !isRunning && "is-paused"
                      )}
                      style={{ ["--hero-interval" as string]: `${INTERVAL_MS}ms` }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play slide rotation" : "Pause slide rotation"}
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-white/20 bg-white/10 text-white/85 transition hover:bg-white/20 cursor-pointer"
          >
            {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          </button>
        </div>
      </div>
    </section>
  );
}
