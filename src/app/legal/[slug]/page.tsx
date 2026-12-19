import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { LEGAL_POLICIES } from "@/lib/greenland-config";

export default async function LegalDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const policy = LEGAL_POLICIES.find((p) => p.slug === slug);
  if (!policy) notFound();

  return (
    <PublicShell>
      <article className="mx-auto max-w-3xl rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-10">
        <Link href="/legal" className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-primary">
          <ArrowLeft className="size-3.5" /> All policies
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-txt sm:text-4xl">{policy.title}</h1>
        <p className="mt-2 text-xs font-semibold text-muted">Last updated: {policy.updated}</p>
        <p className="mt-5 text-sm leading-relaxed text-muted">{policy.summary}</p>

        <div className="mt-8 space-y-6 border-t border-line pt-6">
          {policy.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="text-base font-extrabold text-txt">{s.heading}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
            </section>
          ))}
        </div>
      </article>
    </PublicShell>
  );
}
