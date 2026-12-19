import Link from "next/link";
import { ArrowRight, Inbox, type LucideIcon } from "lucide-react";
import clsx from "clsx";

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: LucideIcon;
  action?:
    | { href: string; label: string; onClick?: never }
    | { href?: never; label: string; onClick: () => void };
  variant?: "card" | "inline" | "compact";
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  variant = "card",
  className,
}: EmptyStateProps) {
  const isInline = variant === "inline";
  const isCompact = variant === "compact";

  return (
    <div
      className={clsx(
        "relative isolate overflow-hidden text-center",
        isCompact
          ? "px-3 py-4"
          : isInline
          ? "px-5 py-9 sm:px-8 sm:py-11"
          : "rounded-3xl border border-dashed border-line bg-surface px-6 py-10 shadow-soft sm:px-10 sm:py-14",
        className
      )}
    >
      {!isInline && !isCompact && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-primary-soft/70 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-14 -z-10 size-40 rounded-full border border-primary/10"
          />
        </>
      )}

      <div className="mx-auto max-w-md">
        <span
          className={clsx(
            "mx-auto grid place-items-center rounded-2xl bg-primary-soft text-primary-ink ring-8 ring-primary/5",
            isCompact ? "size-10 rounded-xl ring-4" : "size-14"
          )}
        >
          <Icon aria-hidden="true" className={isCompact ? "size-4.5" : "size-6"} strokeWidth={1.8} />
        </span>
        {!isCompact && (
          <p className="mt-5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary">
            Nothing here yet
          </p>
        )}
        <h2 className={clsx("font-extrabold tracking-tight text-txt", isCompact ? "mt-2 text-xs" : "mt-1.5 text-base sm:text-lg")}>
          {title}
        </h2>
        <p className={clsx("mx-auto max-w-sm leading-relaxed text-muted", isCompact ? "mt-1 text-[10px]" : "mt-1.5 text-xs sm:text-sm")}>
          {description}
        </p>
        {action &&
          (action.href ? (
            <Link
              href={action.href}
              className={clsx(
                "mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-extrabold text-primary-foreground shadow-sm transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                isCompact && "mt-3 min-h-8 px-3 py-1.5 text-[10px]"
              )}
            >
              {action.label}
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={action.onClick}
              className={clsx(
                "mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-extrabold text-primary-foreground shadow-sm transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                isCompact && "mt-3 min-h-8 px-3 py-1.5 text-[10px]"
              )}
            >
              {action.label}
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </button>
          ))}
      </div>
    </div>
  );
}
