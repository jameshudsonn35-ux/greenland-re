import Link from "next/link";
import { ArrowRight } from "lucide-react";

type SectionHeadProps = {
  title: string;
  subtitle?: string;
  href?: string;
  link?: string;
  id?: string;
};

export function SectionHead({ title, subtitle, href, link, id }: SectionHeadProps) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="text-base font-extrabold tracking-tight text-txt sm:text-lg">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      </div>

      {href && href !== "#" && link && (
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-primary-ink transition hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          {link}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
