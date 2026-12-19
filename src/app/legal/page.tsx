import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { LEGAL_POLICIES } from "@/lib/greenland-config";

export const metadata: Metadata = {
  title: "Legal & Policies",
};

export default function LegalIndexPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-3xl border border-line bg-surface p-8 shadow-soft">
          <p className="text-xs font-extrabold uppercase tracking-wider text-primary">Legal center</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-txt sm:text-4xl">
            Policies and terms
          </h1>
          <p className="mt-2 text-sm text-muted">
            Clear, plain-language documents explaining how Greenland operates and protects your data.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {LEGAL_POLICIES.map((p) => (
            <Link
              key={p.slug}
              href={`/legal/${p.slug}`}
              className="group flex flex-col rounded-3xl border border-line bg-surface p-6 shadow-soft transition hover:-translate-y-0.5 hover:border-primary/50"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary-ink">
                <FileText className="size-4.5" />
              </span>
              <h2 className="mt-4 text-base font-extrabold text-txt group-hover:text-primary">{p.title}</h2>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-muted">{p.summary}</p>
              <div className="mt-4 flex items-center justify-between text-xs font-bold text-muted">
                <span>Updated {p.updated}</span>
                <ArrowRight className="size-3.5 text-primary transition group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
