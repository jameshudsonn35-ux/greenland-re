"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock3, CodeXml, FileText, PackageCheck } from "lucide-react";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { WebsiteActivity } from "./use-website-activities";

interface WebsiteActivityListProps {
  activities: WebsiteActivity[];
  loading: boolean;
  error: string | null;
}

function activityStatus(status: string) {
  switch (status) {
    case "submitted":
      return { label: "Submitted", className: "bg-info-soft text-info-ink" };
    case "in_review":
      return { label: "In review", className: "bg-info-soft text-info-ink" };
    case "needs_info":
      return { label: "Action needed", className: "bg-warning-soft text-warning-ink" };
    case "quote_sent":
      return { label: "Quote ready", className: "bg-warning-soft text-warning-ink" };
    case "quote_declined":
      return { label: "Quote declined", className: "bg-surface-2 text-muted" };
    case "paid":
      return { label: "Paid · awaiting work", className: "bg-primary-soft text-primary-ink" };
    case "in_progress":
      return { label: "In progress", className: "bg-primary-soft text-primary-ink" };
    case "delivered":
    case "completed":
      return { label: status === "delivered" ? "Delivered" : "Completed", className: "bg-success-soft text-success-ink" };
    case "rejected":
    case "cancelled":
    case "canceled":
      return { label: status === "rejected" ? "Not accepted" : "Cancelled", className: "bg-danger-soft text-danger-ink" };
    default:
      return { label: status.replaceAll("_", " "), className: "bg-surface-2 text-muted" };
  }
}

export function WebsiteActivityList({ activities, loading, error }: WebsiteActivityListProps) {
  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger-ink">
          {error}
        </p>
      )}

      {loading ? (
        <div className="grid gap-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-3xl bg-surface-2" />
          ))}
        </div>
      ) : activities.length === 0 && !error ? (
        <section className="rounded-3xl border border-dashed border-line bg-surface px-5 py-12 text-center shadow-soft sm:px-8">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
            <PackageCheck className="size-6" />
          </span>
          <h2 className="mt-4 text-base font-extrabold text-txt">No website projects yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
            Your custom requests and ready-made website purchases will appear here, so you can follow every update in one place.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/dashboard/websites" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover">
              <CodeXml className="size-4" /> Explore websites
            </Link>
            <Link href="/dashboard/websites/request" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-xs font-extrabold text-txt transition hover:border-primary hover:text-primary">
              <FileText className="size-4" /> Request a custom build
            </Link>
          </div>
        </section>
      ) : (
        <ul className="grid gap-3">
          {activities.map((activity) => {
            const status = activityStatus(activity.status);
            const isOrder = activity.href.startsWith("/dashboard/orders/");
            const isQuoteReady = activity.status === "quote_sent" && activity.amountCents === null;

            return (
              <li key={`${activity.href}-${activity.id}`}>
                <Link
                  href={activity.href}
                  className="group grid min-w-0 grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-3 rounded-3xl border border-line bg-surface p-3.5 shadow-soft transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lift sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-x-4 sm:p-5"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary transition group-hover:bg-primary group-hover:text-primary-foreground sm:size-12 sm:rounded-2xl">
                    {isOrder ? <PackageCheck className="size-5" /> : <FileText className="size-5" />}
                  </span>

                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-muted">{activity.reference}</span>
                      <span className={`rounded-full px-2 py-1 text-[10px] font-extrabold capitalize leading-none ${status.className}`}>
                        {status.label}
                      </span>
                    </span>
                    <span className="mt-1.5 block truncate text-sm font-extrabold text-txt sm:mt-2">{activity.title}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted">{activity.subtitle}</span>
                    <span className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted sm:mt-3">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 className="size-3.5" /> {isOrder ? "Order placed" : "Request started"} {formatDateTime(activity.createdAt)}
                      </span>
                      {isQuoteReady && (
                        <span className="inline-flex items-center gap-1.5 font-bold text-warning-ink">
                          <CheckCircle2 className="size-3.5" /> Review your quotation
                        </span>
                      )}
                    </span>
                  </span>

                  <span className="col-span-2 flex w-full min-w-0 items-center justify-between gap-3 border-t border-line pt-3 sm:col-span-1 sm:w-auto sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                    {activity.amountCents !== null ? (
                      <span className="flex min-w-0 items-center gap-2 sm:block sm:text-right">
                        <span className="text-[10px] font-bold uppercase tracking-wide text-muted">{isOrder ? "Order total" : "Project total"}</span>
                        <span className="text-sm font-extrabold tabular-nums text-txt">
                          {formatMoney(activity.amountCents, activity.currencyCode)}
                        </span>
                      </span>
                    ) : (
                      <span className="min-w-0 truncate text-xs font-semibold text-muted">No payment due yet</span>
                    )}
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-extrabold text-primary">
                      View details <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
