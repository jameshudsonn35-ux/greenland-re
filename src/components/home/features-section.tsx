import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DynamicIcon } from "@/components/ui/icon";
import { HOME_FEATURES } from "@/lib/greenland-config";

export function FeaturesSection() {
  return (
    <section
      id="gl-features"
      aria-labelledby="gl-features-title"
      className="mt-10 rounded-3xl border border-line bg-surface py-10 shadow-soft sm:mt-12 sm:py-14"
    >
      <div className="flex flex-col gap-5 px-5 sm:px-10 lg:flex-row lg:flex-nowrap lg:items-end lg:justify-between lg:px-14">
        <div className="min-w-0 max-w-2xl lg:max-w-xl">
          <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.16em] text-primary">
            {HOME_FEATURES.eyebrow}
          </p>
          <h2
            id="gl-features-title"
            className="text-2xl font-extrabold leading-tight tracking-tight text-txt sm:text-3xl lg:text-4xl"
          >
            {HOME_FEATURES.title}
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            {HOME_FEATURES.description}
          </p>
        </div>

        <Link
          href={HOME_FEATURES.cta.url}
          className="inline-flex min-h-11 w-fit shrink-0 items-center gap-2 rounded-xl border border-primary bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition hover:bg-primary-hover"
        >
          {HOME_FEATURES.cta.label}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <div
        id="gl-feature-cards"
        className="mt-9 grid gap-3 px-5 sm:grid-cols-2 sm:px-10 lg:grid-cols-4 lg:px-14"
      >
        {HOME_FEATURES.features.map((feature) => (
          <article
            key={feature.title}
            className="group h-full rounded-2xl border border-line bg-surface p-5 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:border-primary/35"
          >
            <div
              className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border border-line transition-transform duration-300 group-hover:scale-105"
              style={{
                backgroundColor: `color-mix(in srgb, ${feature.tone} 15%, var(--surface))`,
                color: feature.tone,
              }}
            >
              <DynamicIcon name={feature.icon} className="size-5" />
            </div>

            <h3 className="mt-4 text-[15px] font-extrabold leading-snug text-txt">
              {feature.title}
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{feature.text}</p>
          </article>
        ))}
      </div>

      {/* Infinite service chip marquee */}
      <div className="mt-9 border-t border-line pt-6">
        <h3 className="px-5 text-xs font-extrabold uppercase tracking-[0.14em] text-muted sm:px-10 lg:px-14">
          Services on Greenland
        </h3>

        <div
          id="gl-service-chips"
          role="region"
          aria-label="Browse services"
          className="home-service-chip-marquee no-scrollbar max-w-full overflow-hidden px-5 pt-4 sm:px-10 lg:px-14"
        >
          <div
            className="home-service-chip-track"
            style={{ ["--service-chip-duration" as string]: `${HOME_FEATURES.servicesDuration}s` }}
          >
            {[false, true].map((isCopy) => (
              <ul
                key={isCopy ? "copy" : "orig"}
                aria-hidden={isCopy}
                className="flex w-max shrink-0 gap-2.5 pb-2 pr-2.5"
              >
                {HOME_FEATURES.services.map((service) => (
                  <li key={`${isCopy}-${service.label}`}>
                    <Link
                      href={service.url}
                      tabIndex={isCopy ? -1 : 0}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-2.5 pr-4 text-sm font-semibold text-txt transition hover:border-primary/40 hover:bg-surface-2"
                    >
                      <span
                        className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full"
                        style={{
                          backgroundColor: `color-mix(in srgb, ${service.tone} 15%, var(--surface))`,
                          color: service.tone,
                        }}
                      >
                        <DynamicIcon name={service.icon} className="size-3.5" />
                      </span>
                      {service.label}
                    </Link>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-5 px-5 text-xs leading-relaxed text-muted sm:px-10 lg:px-14">
        {HOME_FEATURES.disclaimer}
      </p>
    </section>
  );
}
