import { Globe, ShieldCheck, Store, Zap } from "lucide-react";

interface PulseStripProps {
  listingCount: number;
  sellerCount: number;
  totalSales: number;
}

export function PulseStrip({ listingCount, sellerCount, totalSales }: PulseStripProps) {
  const stats = [
    {
      icon: Store,
      value: `${listingCount}+`,
      label: "Active listings",
      tone: "text-primary bg-primary-soft",
    },
    {
      icon: ShieldCheck,
      value: `${sellerCount}`,
      label: "Verified merchant stores",
      tone: "text-info bg-info-soft",
    },
    {
      icon: Zap,
      value: totalSales.toLocaleString("en-US"),
      label: "Protected deliveries",
      tone: "text-warning bg-warning-soft",
    },
    {
      icon: Globe,
      value: "6",
      label: "Display currencies",
      tone: "text-success bg-success-soft",
    },
  ];

  return (
    <section
      aria-label="Platform snapshot"
      className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.label}
            className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface px-4 py-3.5 shadow-soft transition hover:border-primary/30"
          >
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${stat.tone}`}>
              <Icon className="size-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-extrabold leading-none tracking-tight text-txt tabular-nums">
                {stat.value}
              </p>
              <p className="mt-1 truncate text-xs font-medium text-muted">{stat.label}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
