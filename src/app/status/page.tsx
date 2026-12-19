import type { Metadata } from "next";
import { sql } from "drizzle-orm";
import { Activity, CheckCircle2, Clock } from "lucide-react";
import { db } from "@/db";
import { PublicShell } from "@/components/layout/public-shell";
import { SYSTEM_SERVICES } from "@/lib/greenland-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "System Status",
};

export default async function StatusPage() {
  let dbOk = true;
  let dbLatency = 0;
  const start = Date.now();
  try {
    await db.execute(sql`select 1`);
    dbLatency = Date.now() - start;
  } catch {
    dbOk = false;
  }

  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <section className="rounded-3xl border border-success/30 bg-success-soft p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-success text-white">
              <CheckCircle2 className="size-6" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-txt">
                {dbOk ? "All core systems operational" : "Degraded database connectivity"}
              </h1>
              <p className="text-xs font-semibold text-muted">
                Live PostgreSQL check: {dbOk ? `Healthy (${dbLatency} ms)` : "Unreachable"} · Checked just now
              </p>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-txt">
              <Activity className="size-4 text-primary" /> Platform components
            </h2>
            <span className="text-xs font-semibold text-muted">90-day uptime</span>
          </div>
          <ul className="divide-y divide-line">
            {SYSTEM_SERVICES.map((svc) => (
              <li key={svc.name} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <div>
                  <p className="text-sm font-extrabold text-txt">{svc.name}</p>
                  <p className="text-xs text-muted">{svc.group}</p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="hidden items-center gap-1 text-muted sm:inline-flex">
                    <Clock className="size-3" /> {svc.latency}
                  </span>
                  <span className="font-bold text-txt tabular-nums">{svc.uptime}</span>
                  <span
                    className={
                      svc.status === "operational"
                        ? "rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-extrabold text-success-ink"
                        : "rounded-full bg-info-soft px-2.5 py-1 text-[11px] font-extrabold text-info-ink"
                    }
                  >
                    {svc.status === "operational" ? "Operational" : "Preview"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PublicShell>
  );
}
