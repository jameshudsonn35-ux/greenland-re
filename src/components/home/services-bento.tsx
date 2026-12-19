"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Clock, Play } from "lucide-react";
import clsx from "clsx";
import { DynamicIcon } from "@/components/ui/icon";
import { HOME_SERVICES } from "@/lib/greenland-config";

export function ServicesBento({ compactTop = false }: { compactTop?: boolean }) {
  const [runKey, setRunKey] = useState(0);
  const [runningAll, setRunningAll] = useState(false);

  const playAll = () => {
    setRunningAll(false);
    window.setTimeout(() => {
      setRunKey((k) => k + 1);
      setRunningAll(true);
      window.setTimeout(() => setRunningAll(false), 5500);
    }, 30);
  };

  return (
    <section
      id="gl-services"
      aria-labelledby="gl-services-title"
      className={clsx(
        "rounded-3xl bg-surface-2 px-4 py-10 sm:px-8 sm:py-14 lg:px-12",
        !compactTop && "mt-10"
      )}
    >
      <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl">
          <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.16em] text-primary">
            Service catalog
          </p>
          <h2
            id="gl-services-title"
            className="text-3xl font-extrabold leading-[1.08] tracking-tight text-txt sm:text-4xl lg:text-5xl"
          >
            Nine services. One simple path.
          </h2>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted sm:text-base">
            Choose, pay, receive. Hover or tap a service to watch how it works.
          </p>
        </div>

        <button
          type="button"
          onClick={playAll}
          aria-label="Play all service flows"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-txt shadow-soft transition hover:border-primary hover:bg-surface-2 cursor-pointer"
        >
          <Play className="size-3.5" aria-hidden="true" />
          Play all
        </button>
      </div>

      <div className="home-services-bento" key={runKey}>
        {HOME_SERVICES.map((service) => (
          <div
            key={service.slug}
            className={clsx(service.wide && "home-services-span-2")}
          >
            <article
              className={clsx(
                "home-services-tile group",
                service.filled && "is-filled",
                runningAll && "is-running"
              )}
              style={{ ["--tone" as string]: service.tone }}
            >
              {/* Subtle corner glow on filled tiles */}
              {service.filled && (
                <div
                  className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-white/10 blur-2xl"
                  aria-hidden="true"
                />
              )}

              <div className="relative flex flex-wrap items-center gap-3">
                <span
                  className="grid size-[46px] shrink-0 place-items-center rounded-[14px]"
                  style={{ background: "var(--ico-bg)", color: "var(--ico-fg)" }}
                >
                  <DynamicIcon name={service.icon} className="size-[22px]" />
                </span>
                <h3
                  className={clsx(
                    "min-w-0 flex-1 font-extrabold leading-tight tracking-tight",
                    service.wide ? "text-[1.3rem]" : "text-[1.12rem]"
                  )}
                >
                  {service.name}
                </h3>
                <span className="ml-auto whitespace-nowrap text-[0.72rem] font-bold opacity-85">
                  {service.price}
                </span>
              </div>

              <p className="home-services-description relative text-sm leading-relaxed text-muted">
                {service.description}
              </p>

              {/* Animated 3-step flow */}
              <div
                className="relative flex pt-1"
                role="group"
                aria-label={`How it works: ${service.flow.map((f) => f.label).join(", then ")}`}
              >
                <span className="home-services-track" aria-hidden="true">
                  <span className="home-services-dot" />
                </span>
                <ol className="relative flex w-full justify-between p-0">
                  {service.flow.map((step, k) => (
                    <li
                      key={step.label}
                      className="relative z-[1] flex w-[4.8rem] list-none flex-col items-center gap-1.5 text-center text-[0.7rem] font-bold leading-tight"
                      style={{ ["--k" as string]: k }}
                    >
                      <span className="home-services-step-icon">
                        <DynamicIcon name={step.icon} className="size-[18px]" />
                      </span>
                      <span>{step.label}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {service.note && (
                <p className="home-services-note relative text-[0.7rem] font-semibold text-muted">
                  {service.note}
                </p>
              )}

              <div className="relative mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="home-services-chip inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[0.7rem] font-bold text-muted">
                  <Clock className="size-3" aria-hidden="true" />
                  {service.speed}
                </span>
                <Link
                  href={service.url}
                  aria-label={`See options for ${service.name}`}
                  className="inline-flex items-center gap-1 text-[0.8rem] font-bold text-inherit after:absolute after:inset-0"
                >
                  See options
                  <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </article>
          </div>
        ))}
      </div>

      <p className="mt-6 text-xs leading-relaxed text-muted">
        Demo copy with sample prices. Availability depends on providers and your country.
      </p>
    </section>
  );
}
