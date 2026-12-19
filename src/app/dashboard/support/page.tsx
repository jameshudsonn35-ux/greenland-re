import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { supportTickets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { PageHero } from "@/components/dashboard/page-hero";
import { HelpClient } from "@/components/help/help-client";
import { formatDateTime } from "@/lib/format";
import { EmptyState } from "@/components/dashboard/empty-state";

export const dynamic = "force-dynamic";

export default async function AppSupportPage() {
  const user = (await getCurrentUser())!;
  const tickets = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, user.id))
    .orderBy(desc(supportTickets.createdAt))
    .limit(20);

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="Support desk"
        icon="life-buoy"
        title="How can we help?"
        description="Search FAQs, review your open tickets, or reach our human support team directly from your workspace."
      />

      {tickets.length === 0 ? (
        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-sm font-extrabold text-txt">Your support tickets</h2>
          </div>
          <EmptyState
            variant="inline"
            title="No support tickets yet"
            description="When you contact support, your ticket status and history will be available here."
          />
        </section>
      ) : (
        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          <div className="border-b border-line px-5 py-4"><h2 className="text-sm font-extrabold text-txt">Your tickets ({tickets.length})</h2></div>
          <ul className="divide-y divide-line">
            {tickets.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div>
                  <p className="text-sm font-extrabold text-txt">{t.subject}</p>
                  <p className="text-xs text-muted">{t.category} · {formatDateTime(t.createdAt)}</p>
                </div>
                <span className="rounded-full bg-info-soft px-2.5 py-0.5 text-[10px] font-extrabold capitalize text-info-ink">{t.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <HelpClient defaultName={user.name} defaultEmail={user.email} />
    </div>
  );
}
