"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Wifi } from "lucide-react";
import clsx from "clsx";
import { HOME_ACTIONS } from "@/lib/greenland-config";

const BAR_HEIGHTS = ["28%", "40%", "34%", "52%", "48%", "66%", "78%", "94%"];
const OTP_DIGITS = ["4", "8", "2", "9", "1", "3"];

export function ActionsStage() {
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const total = HOME_ACTIONS.actions.length;
  const current = HOME_ACTIONS.actions[active];

  useEffect(() => {
    if (hovered) return;
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % total);
    }, HOME_ACTIONS.interval);
    return () => window.clearInterval(timer);
  }, [hovered, total, active]);

  return (
    <section
      id="gl-actions"
      aria-labelledby="gl-actions-title"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={clsx(
        "mt-10 rounded-3xl border border-line bg-surface px-5 py-10 shadow-soft sm:px-10 sm:py-14 lg:px-14",
        !hovered ? "is-playing" : "is-held"
      )}
      style={{ ["--home-actions-duration" as string]: `${HOME_ACTIONS.interval / 1000}s` }}
    >
      <div>
        <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.16em] text-primary">
          Interactive preview
        </p>
        <h2
          id="gl-actions-title"
          className="text-3xl font-extrabold leading-[1.08] tracking-tight text-txt sm:text-4xl lg:text-5xl"
        >
          {HOME_ACTIONS.title}
        </h2>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          {HOME_ACTIONS.description}
        </p>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:gap-14">
        {/* Right (sticky) animated stage */}
        <div className="order-first lg:sticky lg:top-24 lg:order-last">
          <div
            role="img"
            aria-label={`Animated preview: ${current.label}`}
            className="home-actions-stage"
            style={{ ["--tone" as string]: current.tone }}
          >
            {/* Subtle radial grid on stage */}
            <div
              className="bg-dot-grid pointer-events-none absolute inset-0 text-white/10 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
              aria-hidden="true"
            />
            <span className="absolute left-4 top-4 z-[2] rounded-full border border-white/25 bg-white/14 px-3 py-1 text-[0.7rem] font-bold text-white backdrop-blur-sm">
              {current.label}
            </span>

            {HOME_ACTIONS.actions.map((action, index) => {
              const isCurrent = active === index;
              return (
                <div
                  key={action.scene}
                  className={clsx("home-actions-scene", isCurrent && "is-active")}
                  aria-hidden={!isCurrent}
                >
                  {action.scene === "social" && (
                    <>
                      <div className="home-actions-scard">
                        <div className="flex items-center gap-2.5">
                          <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-[#16a34a] text-[0.8rem] font-extrabold text-white">
                            YB
                          </span>
                          <div>
                            <div className="text-[0.85rem] font-extrabold">@yourbrand</div>
                            <div className="text-[0.7rem] font-semibold text-slate-500">
                              Instagram · Followers
                            </div>
                          </div>
                        </div>
                        <div className="home-actions-bars" aria-hidden="true">
                          {BAR_HEIGHTS.map((h, bi) => (
                            <i
                              key={bi}
                              style={{ ["--i" as string]: bi, ["--h" as string]: h }}
                            />
                          ))}
                        </div>
                      </div>
                      <span
                        className="home-actions-bubble home-actions-pop"
                        style={{ right: "7%", top: "17%", ["--pd" as string]: "0.9s" }}
                      >
                        Starts in 0–30 min
                      </span>
                      <span
                        className="home-actions-bubble home-actions-pop"
                        style={{ left: "7%", bottom: "13%", ["--pd" as string]: "1.2s" }}
                      >
                        30-day refill
                      </span>
                    </>
                  )}

                  {action.scene === "numbers" && (
                    <>
                      <div className="home-actions-scard">
                        <div className="text-[0.7rem] font-semibold text-slate-500">
                          Temporary number · United Kingdom
                        </div>
                        <div className="mono mt-1 text-[1.35rem] font-extrabold">
                          +44 78•• ••• 310
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <span className="home-actions-dot" />
                          <span className="text-[0.7rem] font-semibold text-slate-500">
                            Waiting for SMS
                          </span>
                        </div>
                      </div>
                      <div className="home-actions-sms">
                        Your Telegram code is{" "}
                        <b className="mono ml-1 text-[1.05rem] tracking-[0.18em]">
                          {OTP_DIGITS.map((d, di) => (
                            <span
                              key={di}
                              className="home-actions-digit"
                              style={{ ["--i" as string]: di }}
                            >
                              {d}
                            </span>
                          ))}
                        </b>
                      </div>
                    </>
                  )}

                  {action.scene === "esim" && (
                    <>
                      <span className="home-actions-ring" style={{ ["--i" as string]: 0 }} />
                      <span className="home-actions-ring" style={{ ["--i" as string]: 1 }} />
                      <span className="home-actions-ring" style={{ ["--i" as string]: 2 }} />
                      <span className="home-actions-hub">
                        <Wifi className="size-7" strokeWidth={2} />
                      </span>
                      <span
                        className="home-actions-bubble home-actions-pop"
                        style={{ left: "8%", top: "18%", ["--pd" as string]: "0.5s" }}
                      >
                        Europe · 5 GB
                      </span>
                      <span
                        className="home-actions-bubble home-actions-pop"
                        style={{ right: "7%", top: "36%", ["--pd" as string]: "0.8s" }}
                      >
                        Nigeria · 3 GB
                      </span>
                      <span
                        className="home-actions-bubble home-actions-pop"
                        style={{ left: "20%", bottom: "15%", ["--pd" as string]: "1.1s" }}
                      >
                        Global · 10 GB
                      </span>
                    </>
                  )}

                  {action.scene === "gift" && (
                    <>
                      <div className="home-actions-gcard">
                        <div className="flex justify-between">
                          <span className="text-[0.85rem] font-extrabold text-[#3b2406]">
                            Gift card
                          </span>
                          <span className="text-[0.7rem] font-bold text-[#7c4a0a]">Digital</span>
                        </div>
                        <div className="text-[2.1rem] font-extrabold leading-none">$50</div>
                      </div>
                      <div className="home-actions-ok">
                        <Check className="size-4 text-[#16a34a]" strokeWidth={3} />
                        Code delivered in your order chat
                      </div>
                    </>
                  )}

                  {action.scene === "websites" && (
                    <div className="home-actions-scard">
                      <div className="text-[0.7rem] font-semibold text-slate-500">
                        Find your domain
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border-2 border-[#16a34a] px-3 py-2.5">
                        <span className="home-actions-typed mono">yourbrand.com</span>
                        <span className="home-actions-chip-ok rounded-full bg-emerald-100 px-2 py-0.5 text-[0.68rem] font-extrabold text-emerald-800">
                          Available
                        </span>
                      </div>
                      <div
                        className="home-actions-pkg mt-2.5 flex justify-between rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold"
                        style={{ ["--pd" as string]: "2.0s" }}
                      >
                        <span>Starter site</span>
                        <span className="font-semibold text-slate-500">Ready in 7 days</span>
                      </div>
                      <div
                        className="home-actions-pkg mt-1.5 flex justify-between rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold"
                        style={{ ["--pd" as string]: "2.2s" }}
                      >
                        <span>Online store</span>
                        <span className="font-semibold text-slate-500">Ready in 14 days</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted">Demo preview with sample data.</p>
        </div>

        {/* Left accordion tabs */}
        <div role="tablist" aria-label="What you can do" className="border-t border-line">
          {HOME_ACTIONS.actions.map((action, index) => {
            const isCurrent = active === index;
            return (
              <div
                key={action.scene}
                className={clsx("home-actions-row", isCurrent && "is-active")}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  onClick={() => setActive(index)}
                  className="flex w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-4.5 pl-5 text-left text-muted transition cursor-pointer"
                >
                  <span
                    className={clsx(
                      "text-[clamp(1.2rem,2.4vw,1.65rem)] font-extrabold leading-tight tracking-tight transition-all duration-300",
                      isCurrent ? "translate-x-1 text-txt" : "hover:text-txt"
                    )}
                  >
                    {action.title}
                  </span>
                  <span className="whitespace-nowrap text-xs font-semibold">{action.meta}</span>
                </button>
                <div className={clsx("home-actions-row-detail", isCurrent && "is-active")}>
                  <div className="home-actions-row-clip">
                    <div className="max-w-xl pb-5">
                      <p className="text-sm leading-relaxed text-muted sm:text-[15px]">
                        {action.text}
                      </p>
                      <Link
                        href={action.cta.url}
                        className="mt-3.5 inline-flex rounded-xl bg-primary px-4 py-2 text-[0.8125rem] font-bold text-primary-foreground transition hover:bg-primary-hover"
                      >
                        {action.cta.label}
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
