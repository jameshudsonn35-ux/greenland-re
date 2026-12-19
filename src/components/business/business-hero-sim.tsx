"use client";

import { useState } from "react";
import { Check, Gift, Globe, Zap } from "lucide-react";
import clsx from "clsx";
import { formatMoney } from "@/lib/format";

const STATES = [
  { label: "Waiting for payment", color: "#f59e0b", event: "order.created" },
  { label: "Payment held", color: "#0ea5e9", event: "order.paid" },
  { label: "Delivered", color: "#a855f7", event: "order.delivered" },
  { label: "Released to you", color: "#16a34a", event: "order.released" },
];

const DEMO_ORDERS = [
  { item: "Telegram Premium", amountCents: 2100, icon: Zap, color: "#229ed9" },
  { item: "Amazon gift card", amountCents: 10000, icon: Gift, color: "#f59e0b" },
  { item: "Europe eSIM · 5 GB", amountCents: 1200, icon: Globe, color: "#a855f7" },
];

export function BusinessHeroSim() {
  const [orderIdx, setOrderIdx] = useState(0);
  const [step, setStep] = useState(1);
  const order = DEMO_ORDERS[orderIdx];
  const baseBalance = 124800;
  const net = Math.round(order.amountCents * 0.9);
  const balance = step === 3 ? baseBalance + net : baseBalance;
  const onHold = step === 1 || step === 2 ? net : 0;

  return (
    <div className="rounded-3xl border border-line bg-surface p-5 shadow-lift sm:p-6">
      <div className="flex items-center justify-between gap-2 border-b border-line pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Business balance</p>
          <p className="mt-0.5 text-3xl font-extrabold text-txt tabular-nums">{formatMoney(balance)}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-bold text-muted">On hold</p>
          <p className="mt-0.5 text-sm font-extrabold text-info tabular-nums">{formatMoney(onHold)}</p>
        </div>
      </div>

      <div className="mt-4 flex gap-1.5">
        {DEMO_ORDERS.map((o, i) => (
          <button
            key={o.item}
            type="button"
            onClick={() => {
              setOrderIdx(i);
              setStep(1);
            }}
            className={clsx(
              "flex-1 truncate rounded-xl border px-2.5 py-2 text-[11px] font-bold transition cursor-pointer",
              orderIdx === i ? "border-primary bg-primary-soft text-primary-ink" : "border-line bg-surface-2 text-muted"
            )}
          >
            {o.item}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-surface-2 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className="grid size-9 place-items-center rounded-xl text-white"
              style={{ backgroundColor: order.color }}
            >
              <order.icon className="size-4" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-txt">{order.item}</p>
              <p className="mono text-[10px] text-muted">{STATES[step].event}</p>
            </div>
          </div>
          <span className="text-sm font-extrabold text-txt tabular-nums">{formatMoney(order.amountCents)}</span>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-1.5">
          {STATES.map((s, i) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setStep(i)}
              className="group flex flex-col items-center gap-1.5 text-center cursor-pointer"
            >
              <span
                className={clsx(
                  "grid size-7 place-items-center rounded-full text-[10px] font-extrabold transition",
                  i <= step ? "bg-primary text-primary-foreground" : "bg-surface text-muted"
                )}
              >
                {i < step ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className="text-[9.5px] font-bold leading-tight text-muted group-hover:text-txt">
                {s.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setStep((s) => (s + 1) % STATES.length)}
        className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover cursor-pointer"
      >
        {step === 3 ? "Reset demo order" : `Simulate: ${STATES[step + 1].label} →`}
      </button>
    </div>
  );
}
