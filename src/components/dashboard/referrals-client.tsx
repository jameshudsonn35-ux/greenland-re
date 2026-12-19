"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  CheckCircle2,
  CircleHelp,
  Clock3,
  Copy,
  Gift,
  Link2,
  Share2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Modal } from "@/components/ui/modal";
import { formatDate, formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface RefRow {
  id: string;
  referredName: string;
  event: string;
  rewardCents: number;
  status: string;
  qualifiedAt: string | null;
  payoutAt: string | null;
  reversedAt: string | null;
  createdAt: string;
}

type ReferralFilter = "all" | "waiting" | "holding" | "paid";

const FILTERS: { id: ReferralFilter; label: string }[] = [
  { id: "all", label: "All activity" },
  { id: "waiting", label: "Needs first order" },
  { id: "holding", label: "In review" },
  { id: "paid", label: "Paid / reversed" },
];

function subscribeToOrigin() {
  return () => {};
}

function getBrowserOrigin() {
  return window.location.origin;
}

function getServerOrigin() {
  return "";
}

export function ReferralsClient({
  code,
  currency,
  enabled,
  rewardCents,
  holdDays,
  rows,
}: {
  code: string;
  currency: string;
  enabled: boolean;
  rewardCents: number;
  holdDays: number;
  rows: RefRow[];
}) {
  const { toast } = useToast();
  const [filter, setFilter] = useState<ReferralFilter>("all");
  const [howOpen, setHowOpen] = useState(false);
  const origin = useSyncExternalStore(subscribeToOrigin, getBrowserOrigin, getServerOrigin);
  const link = origin ? `${origin}/register?ref=${encodeURIComponent(code)}` : "";
  const earned = rows
    .filter((row) => row.status === "paid" && !row.reversedAt)
    .reduce((sum, row) => sum + row.rewardCents, 0);
  const holding = rows
    .filter((row) => row.status === "pending" && row.qualifiedAt)
    .reduce((sum, row) => sum + row.rewardCents, 0);
  const waitingCount = rows.filter(
    (row) => row.status === "pending" && !row.qualifiedAt
  ).length;
  const filteredRows = useMemo(
    () =>
      rows.filter((row) => {
        if (filter === "waiting") return row.status === "pending" && !row.qualifiedAt;
        if (filter === "holding") return row.status === "pending" && Boolean(row.qualifiedAt);
        if (filter === "paid") return row.status === "paid" || Boolean(row.reversedAt);
        return true;
      }),
    [filter, rows]
  );

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast("Copied to clipboard.", "success");
    } catch {
      toast("Could not copy to clipboard. Please copy the link manually.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="Refer & earn"
        icon="users"
        title={`Earn ${formatMoney(rewardCents, currency)} for a completed first order.`}
        description={`Your friend must join with your link and complete their first paid order. After a ${holdDays}-day review period, the reward is credited to your wallet.`}
        actions={
          <button
            type="button"
            onClick={() => setHowOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <CircleHelp className="size-4" /> How it works
          </button>
        }
      />

      {!enabled && (
        <div className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4 text-sm leading-relaxed text-warning-ink">
          <Clock3 className="mt-0.5 size-4 shrink-0" />
          The referral program is temporarily paused. Existing activity remains visible, but new signups will not be attributed until it is re-enabled.
        </div>
      )}

      <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-primary-soft p-6 shadow-soft sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-14 size-48 rounded-full border-[28px] border-primary/5" />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-surface/80 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-primary-ink">
              <Gift className="size-3.5" />
              One reward per referred friend
            </div>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">
              Give a friend a better way to get started.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Share your personal link. We only count a real, completed paid order—not registration, sandbox credit, or a refunded purchase.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm lg:min-w-64">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Your reward</p>
            <p className="mt-1 text-3xl font-black tracking-tight text-txt tabular-nums">
              {formatMoney(rewardCents, currency)}
            </p>
            <p className="mt-1 text-xs font-semibold text-muted">After first order + {holdDays}-day review</p>
          </div>
        </div>

        <div className="relative mt-6 rounded-2xl border border-line bg-surface p-3 sm:flex sm:items-center sm:gap-3 sm:p-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-3 px-1 py-1.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink">
              <Link2 className="size-4" />
            </span>
            <span className="truncate font-mono text-xs font-bold text-txt sm:text-sm">
              {link || "Preparing invite link..."}
            </span>
          </div>
          <button
            type="button"
            disabled={!enabled || !link}
            onClick={() => void copy(link)}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <Copy className="size-3.5" />
            Copy invite link
          </button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          {
            label: "Friends invited",
            value: String(rows.length),
            icon: Users,
            detail: "Attributed signups",
          },
          {
            label: "Rewards paid",
            value: formatMoney(earned, currency),
            icon: CheckCircle2,
            detail: "Credited to your wallet",
          },
          {
            label: "In review",
            value: formatMoney(holding, currency),
            icon: Clock3,
            detail: `${waitingCount} waiting for a first order`,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-2xl border border-line bg-surface p-5 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-muted">{item.label}</p>
                  <p className="mt-1 text-2xl font-extrabold text-txt tabular-nums">{item.value}</p>
                </div>
                <span className="grid size-9 place-items-center rounded-xl bg-surface-2 text-primary-ink">
                  <Icon className="size-4" />
                </span>
              </div>
              <p className="mt-2 text-[11px] font-semibold text-muted">{item.detail}</p>
            </div>
          );
        })}
      </section>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-txt">Referral activity</h2>
            <p className="mt-0.5 text-xs text-muted">Invitee names are partially hidden for privacy.</p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition ${
                  filter === item.id ? "bg-surface text-txt shadow-sm" : "text-muted hover:text-txt"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        {filteredRows.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Share2}
            title={rows.length === 0 ? "No referrals yet" : "Nothing in this filter"}
            description={
              rows.length === 0
                ? "Share your invite link above. Attributed signups and eligible rewards will appear here."
                : "Choose another activity filter to see your referrals."
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {filteredRows.map((row) => {
              const status = getStatus(row);
              const rewardVisible = row.qualifiedAt || row.status === "paid";
              return (
                <li key={row.id} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-extrabold text-primary-ink">
                      {row.referredName.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-txt">{row.referredName}</p>
                      <p className="mt-0.5 text-xs capitalize text-muted">
                        {getActivityLabel(row.event)} · {formatDate(row.reversedAt ?? row.payoutAt ?? row.qualifiedAt ?? row.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-extrabold text-txt tabular-nums">
                      {rewardVisible ? formatMoney(row.rewardCents, currency) : "—"}
                    </p>
                    <span className={`text-[10px] font-extrabold ${status.className}`}>{status.label}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {rows.length > 0 && (
          <div className="flex items-center gap-2 border-t border-line bg-surface-2/50 px-5 py-3 text-[11px] leading-relaxed text-muted">
            <ShieldCheck className="size-3.5 shrink-0 text-primary-ink" />
            Rewards may be reversed if the qualifying order is refunded. Test credits and sandbox activity do not qualify.
          </div>
        )}
      </section>

      <Modal
        open={howOpen}
        onClose={() => setHowOpen(false)}
        eyebrow="Referrals"
        title="How referrals work"
        description="Share your personal link and earn a reward when a friend completes their first eligible order."
        closeLabel="Close how it works"
        footer={
          <>
            <p>Only completed, paid first orders qualify. Rewards may be reversed if the qualifying order is refunded.</p>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setHowOpen(false)}
                className="min-h-10 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover"
              >
                Got it
              </button>
            </div>
          </>
        }
      >
        <ol className="space-y-4">
          {[
            {
              title: "Share your link",
              body: "Send friends your personal referral link. They must use it when registering for the referral to be attributed to you.",
            },
            {
              title: "They complete an order",
              body: "A signup alone does not qualify. Your friend must complete their first paid order and keep it eligible.",
            },
            {
              title: "Reward clears review",
              body: `After ${holdDays} days, the reward is credited to your wallet if the qualifying order remains completed and is not refunded.`,
            },
          ].map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-extrabold text-primary">
                {index + 1}
              </span>
              <div>
                <h3 className="text-xs font-extrabold text-txt">{step.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Modal>
    </div>
  );
}

function getActivityLabel(event: string) {
  if (event === "first_completed_order") return "First order completed";
  if (event === "test_activity") return "Test activity";
  return "Joined";
}

function getStatus(row: RefRow) {
  if (row.event === "test_activity") {
    return { label: "Not eligible", className: "text-muted" };
  }
  if (row.reversedAt) {
    return { label: "Reversed", className: "text-danger-ink" };
  }
  if (row.status === "paid") {
    return { label: "Paid", className: "text-success-ink" };
  }
  if (row.status === "expired") {
    return { label: "Not eligible", className: "text-muted" };
  }
  if (row.qualifiedAt) {
    return { label: "In review", className: "text-warning-ink" };
  }
  return { label: "Needs first order", className: "text-muted" };
}
