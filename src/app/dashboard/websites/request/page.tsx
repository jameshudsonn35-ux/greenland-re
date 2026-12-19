"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  CodeXml,
  FileText,
  Loader2,
  ListChecks,
  LockKeyhole,
  Send,
  Sparkles,
} from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { useToast } from "@/components/ui/toast";

interface WebsiteProjectField {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "select" | "checkbox";
  required: boolean;
  options?: string[];
  placeholder?: string;
  hint?: string;
}

interface WebsiteProjectType {
  id: number;
  slug: string;
  name: string;
  description: string;
  fields: WebsiteProjectField[];
}

const fieldClass = "w-full rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-base text-txt outline-none transition placeholder:font-normal placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm";
const labelClass = "block space-y-1.5 text-xs font-bold text-txt";

export default function RequestWebsitePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [types, setTypes] = useState<WebsiteProjectType[]>([]);
  const [currencyCode, setCurrencyCode] = useState("USD");
  const [websiteTypeSlug, setWebsiteTypeSlug] = useState("");
  const [projectName, setProjectName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [domain, setDomain] = useState("");
  const [expectedPages, setExpectedPages] = useState("");
  const [description, setDescription] = useState("");
  const [referenceUrls, setReferenceUrls] = useState("");
  const [preferredColors, setPreferredColors] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [preferredDeliveryDate, setPreferredDeliveryDate] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [answers, setAnswers] = useState<Record<string, string | number | boolean>>({});
  const idempotencyKey = useRef<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    void fetch("/api/website-project-requests", { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Could not load website project types.");
        const activeTypes = data.types as WebsiteProjectType[];
        setTypes(activeTypes);
        setWebsiteTypeSlug((current) => current || activeTypes[0]?.slug || "");
        setCurrencyCode(data.currencyCode || "USD");
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "Could not load website project types.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  const selectedType = useMemo(
    () => types.find((type) => type.slug === websiteTypeSlug) ?? null,
    [types, websiteTypeSlug],
  );
  const dateMinimum = new Date().toISOString().slice(0, 10);
  const moneyMultiplier = currencyCode === "NGN" ? 1 : 100;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");

    try {
      const requestKey = idempotencyKey.current ?? window.crypto.randomUUID();
      idempotencyKey.current = requestKey;
      const response = await fetch("/api/website-project-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: requestKey,
          websiteTypeSlug,
          name: projectName,
          businessName,
          domain,
          description,
          expectedPages: expectedPages ? Number(expectedPages) : null,
          referenceUrls: referenceUrls.split(/\r?\n/).map((url) => url.trim()).filter(Boolean),
          preferredColors,
          budgetMinCents: budgetMin ? Math.round(Number(budgetMin) * moneyMultiplier) : null,
          budgetMaxCents: budgetMax ? Math.round(Number(budgetMax) * moneyMultiplier) : null,
          preferredDeliveryDate: preferredDeliveryDate || null,
          customerNotes,
          answers,
        }),
      });
      const data = await response.json();
      if (response.status === 401) {
        router.push("/login?next=/dashboard/websites/request");
        return;
      }
      if (!response.ok) throw new Error(data.error ?? "Could not submit your project brief.");
      if (typeof data.request?.reference !== "string") {
        throw new Error("Your request was submitted, but its project page could not be opened.");
      }

      toast("Project brief submitted. No payment has been taken.", "success");
      router.push(`/dashboard/websites/projects/${data.request.reference}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const updateAnswer = (key: string, value: string | number | boolean) => {
    setAnswers((current) => ({ ...current, [key]: value }));
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Greenland website studio"
        icon="code-xml"
        title="Tell us what you want to build"
        description="Share your idea and our team will review it, define the scope, and send a clear price. You decide whether to proceed."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/websites/projects"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-extrabold text-white transition hover:bg-white/20"
            >
              <ListChecks className="size-4" /> My projects
            </Link>
            <div className="flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white">
              <LockKeyhole className="size-4" /> No payment at submission
            </div>
          </div>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <form onSubmit={submit} className="min-w-0 space-y-6 rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-7 lg:p-8">
          <div className="flex items-start gap-3 border-b border-line pb-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
              <FileText className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-txt">Project brief</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">A few details help the studio prepare an accurate, tailored quotation.</p>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-xs font-semibold text-danger-ink">
              {error}
            </p>
          )}

          {loading ? (
            <div className="h-64 animate-pulse rounded-2xl bg-surface-2" />
          ) : types.length === 0 ? (
            <p role="alert" className="rounded-xl border border-warning/25 bg-warning-soft p-3 text-sm font-semibold text-warning-ink">
              Website requests are temporarily unavailable. Please try again later.
            </p>
          ) : (
            <>
              <section className="space-y-4" aria-labelledby="website-project-basics">
                <h3 id="website-project-basics" className="text-xs font-extrabold uppercase tracking-wider text-muted">Project basics</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className={labelClass}>
                    <span>Project name <span className="text-danger">*</span></span>
                    <input required minLength={2} maxLength={160} value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="e.g. Northstar Consulting website" className={fieldClass} />
                  </label>
                  <label className={labelClass}>
                    <span>Business or brand name</span>
                    <input maxLength={120} value={businessName} onChange={(event) => setBusinessName(event.target.value)} placeholder="Your business name" className={fieldClass} />
                  </label>
                  <label className={labelClass}>
                    <span>Website type <span className="text-danger">*</span></span>
                    <select required value={websiteTypeSlug} onChange={(event) => { setWebsiteTypeSlug(event.target.value); setAnswers({}); }} className={fieldClass}>
                      {types.map((type) => <option key={type.slug} value={type.slug}>{type.name}</option>)}
                    </select>
                    {selectedType && <span className="font-medium leading-relaxed text-muted">{selectedType.description}</span>}
                  </label>
                  <label className={labelClass}>
                    <span>Approximate number of pages</span>
                    <input type="number" min={1} max={100} value={expectedPages} onChange={(event) => setExpectedPages(event.target.value)} placeholder="e.g. 5" className={fieldClass} />
                  </label>
                  <label className={labelClass}>
                    <span>Preferred domain (optional)</span>
                    <input maxLength={253} value={domain} onChange={(event) => setDomain(event.target.value)} placeholder="yourbrand.com" className={fieldClass} />
                  </label>
                </div>
              </section>

              {selectedType && selectedType.fields.length > 0 && (
                <section className="space-y-4 border-t border-line pt-5" aria-labelledby="website-type-requirements">
                  <div>
                    <h3 id="website-type-requirements" className="text-xs font-extrabold uppercase tracking-wider text-muted">A few {selectedType.name.toLowerCase()} details</h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted">These answers help us understand the features and scope you have in mind.</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {selectedType.fields.map((field) => (
                      <label key={field.key} className={`${labelClass} ${field.type === "textarea" ? "sm:col-span-2" : ""}`}>
                        {field.type === "checkbox" ? (
                          <span className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3">
                            <input
                              type="checkbox"
                              checked={answers[field.key] === true}
                              onChange={(event) => updateAnswer(field.key, event.target.checked)}
                              className="size-4 accent-primary"
                            />
                            <span>{field.label}{field.required && <span className="text-danger"> *</span>}</span>
                          </span>
                        ) : field.type === "textarea" ? (
                          <>
                            <span>{field.label}{field.required && <span className="text-danger"> *</span>}</span>
                            <textarea required={field.required} rows={3} maxLength={2000} value={String(answers[field.key] ?? "")} onChange={(event) => updateAnswer(field.key, event.target.value)} placeholder={field.placeholder} className={`${fieldClass} resize-y`} />
                          </>
                        ) : field.type === "select" ? (
                          <>
                            <span>{field.label}{field.required && <span className="text-danger"> *</span>}</span>
                            <select required={field.required} value={String(answers[field.key] ?? "")} onChange={(event) => updateAnswer(field.key, event.target.value)} className={fieldClass}>
                              <option value="">Choose an option</option>
                              {(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                            </select>
                          </>
                        ) : (
                          <>
                            <span>{field.label}{field.required && <span className="text-danger"> *</span>}</span>
                            <input
                              required={field.required}
                              type={field.type === "number" ? "number" : "text"}
                              min={field.type === "number" ? 0 : undefined}
                              max={field.type === "number" ? 100000 : undefined}
                              maxLength={field.type === "text" ? 2000 : undefined}
                              value={String(answers[field.key] ?? "")}
                              onChange={(event) => updateAnswer(field.key, field.type === "number" && event.target.value ? Number(event.target.value) : event.target.value)}
                              placeholder={field.placeholder}
                              className={fieldClass}
                            />
                          </>
                        )}
                        {field.hint && <span className="font-medium leading-relaxed text-muted">{field.hint}</span>}
                      </label>
                    ))}
                  </div>
                </section>
              )}

              <label className={labelClass}>
                <span>What should the website do? <span className="text-danger">*</span></span>
                <span className="font-medium leading-relaxed text-muted">Describe your audience, goals, key features, and what success looks like. Do not include passwords or private credentials.</span>
                <textarea required minLength={30} maxLength={10000} rows={5} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="For example: a mobile-friendly site where customers can view our services and request an appointment." className={`${fieldClass} resize-y`} />
              </label>

              <section className="space-y-4 border-t border-line pt-5" aria-labelledby="website-project-style">
                <h3 id="website-project-style" className="text-xs font-extrabold uppercase tracking-wider text-muted">References and timing</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className={labelClass}>
                    <span>Reference website URLs</span>
                    <textarea rows={3} maxLength={2000} value={referenceUrls} onChange={(event) => setReferenceUrls(event.target.value)} placeholder={"https://example.com\nhttps://another-example.com"} className={`${fieldClass} resize-y`} />
                    <span className="font-medium leading-relaxed text-muted">One URL per line. Inspiration only — never share passwords or private access links.</span>
                  </label>
                  <div className="space-y-4">
                    <label className={labelClass}>
                      <span>Preferred colors or brand style</span>
                      <input maxLength={120} value={preferredColors} onChange={(event) => setPreferredColors(event.target.value)} placeholder="e.g. forest green, warm neutrals" className={fieldClass} />
                    </label>
                    <label className={labelClass}>
                      <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5 text-muted" /> Preferred delivery date</span>
                      <input type="date" min={dateMinimum} value={preferredDeliveryDate} onChange={(event) => setPreferredDeliveryDate(event.target.value)} className={fieldClass} />
                    </label>
                  </div>
                </div>
              </section>

              <section className="space-y-4 rounded-2xl border border-line bg-surface-2/50 p-4 sm:p-5">
                <div>
                  <h3 className="text-xs font-extrabold text-txt">Estimated budget <span className="font-medium text-muted">(optional)</span></h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">This is guidance only. The final price and scope will be sent for your approval before any payment.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className={labelClass}>
                    <span>Minimum ({currencyCode})</span>
                    <input type="number" min={0} step="0.01" value={budgetMin} onChange={(event) => setBudgetMin(event.target.value)} placeholder="0" className={fieldClass} />
                  </label>
                  <label className={labelClass}>
                    <span>Maximum ({currencyCode})</span>
                    <input type="number" min={0} step="0.01" value={budgetMax} onChange={(event) => setBudgetMax(event.target.value)} placeholder="0" className={fieldClass} />
                  </label>
                </div>
              </section>

              <label className={labelClass}>
                <span>Anything else our team should know?</span>
                <textarea rows={3} maxLength={5000} value={customerNotes} onChange={(event) => setCustomerNotes(event.target.value)} placeholder="Share any other details that could help us understand your project." className={`${fieldClass} resize-y`} />
              </label>

              <div className="flex flex-col-reverse gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
                  <LockKeyhole className="mt-0.5 size-4 shrink-0 text-success" />
                  Your wallet is not charged until you approve the quotation.
                </p>
                <button type="submit" disabled={busy || loading} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-extrabold text-primary-foreground shadow-sm transition hover:bg-primary-hover disabled:cursor-wait disabled:opacity-60">
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  Submit request
                </button>
              </div>
            </>
          )}
        </form>

        <aside className="space-y-4 xl:sticky xl:top-24">
          <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
            <div className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary"><Sparkles className="size-5" /></div>
            <h2 className="mt-3 text-sm font-extrabold text-txt">Your request, step by step</h2>
            <ol className="mt-4 space-y-3">
              {[
                "Tell us what you want",
                "Review your custom quotation",
                "Pay securely and follow progress",
              ].map((step, index) => (
                <li key={step} className="flex items-center gap-3 text-xs font-semibold text-txt">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-extrabold text-primary">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </section>
          <section className="rounded-3xl border border-success/20 bg-success-soft/50 p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-xs font-extrabold text-success-ink"><CheckCircle2 className="size-4" /> Clear quote. Your approval.</h2>
            <p className="mt-2 text-xs leading-relaxed text-success-ink/80">Our team reviews your brief and sends a written scope, delivery estimate, and price. You decide whether to proceed.</p>
            <div className="mt-4 space-y-2 border-t border-success/15 pt-4 text-xs text-success-ink/90">
              <p className="flex items-center gap-2"><LockKeyhole className="size-3.5" /> Pay from your wallet only after accepting the quote.</p>
              <p className="flex items-center gap-2"><FileText className="size-3.5" /> Follow project updates in your dashboard.</p>
              <p className="flex items-center gap-2"><CodeXml className="size-3.5" /> Your brief stays private to you and the studio.</p>
            </div>
          </section>
          <section className="rounded-3xl border border-primary/15 bg-primary-soft/60 p-5 sm:p-6">
            <h2 className="text-xs font-extrabold text-primary-ink">Need inspiration first?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-primary-ink/80">Browse ready-made websites to explore layouts and features before you submit a brief.</p>
            <Link href="/dashboard/websites" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-3.5 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover">
              <CodeXml className="size-4" /> Explore websites
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
