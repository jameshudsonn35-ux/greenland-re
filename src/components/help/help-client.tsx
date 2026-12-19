"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, Loader2, MessageCircle, Search, Send } from "lucide-react";
import { HELP_FAQS } from "@/lib/greenland-config";
import { useToast } from "@/components/ui/toast";

export function HelpClient({ defaultName = "", defaultEmail = "" }: { defaultName?: string; defaultEmail?: string }) {
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [category, setCategory] = useState("orders");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return HELP_FAQS;
    return HELP_FAQS.filter(
      (f) => f.question.toLowerCase().includes(s) || f.answer.toLowerCase().includes(s) || f.category.toLowerCase().includes(s)
    );
  }, [q]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, category, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not send ticket", "error");
        return;
      }
      setSubmittedId(data.ticketId);
      setSubject("");
      setMessage("");
      toast("Support ticket submitted!", "success");
    } catch {
      toast("Network error", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <section className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search help articles & FAQs..."
            className="h-12 w-full rounded-2xl border border-line bg-surface pl-11 pr-4 text-sm font-medium text-txt shadow-soft focus:border-primary focus:outline-none"
          />
        </div>

        <div className="space-y-3">
          {filtered.map((faq) => (
            <details key={faq.question} className="group rounded-2xl border border-line bg-surface px-5 shadow-soft">
              <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3.5 py-4 [&::-webkit-details-marker]:hidden">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink">
                  <MessageCircle className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">{faq.category}</p>
                  <p className="text-sm font-extrabold text-txt">{faq.question}</p>
                </div>
                <ChevronDown className="size-4 shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <p className="pb-5 pl-12 text-sm leading-relaxed text-muted">{faq.answer}</p>
            </details>
          ))}
          {filtered.length === 0 && (
            <p className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center text-sm text-muted">
              No FAQs matched &ldquo;{q}&rdquo;. Send us a message on the right!
            </p>
          )}
        </div>
      </section>

      <aside className="h-fit rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-7 lg:sticky lg:top-24">
        <h2 className="text-lg font-extrabold text-txt">Open a support ticket</h2>
        <p className="mt-1 text-xs text-muted">Saved directly to our support queue. We respond quickly.</p>

        {submittedId ? (
          <div className="mt-5 rounded-2xl border border-success/30 bg-success-soft p-5 text-center">
            <CheckCircle2 className="mx-auto size-8 text-success" />
            <p className="mt-2 text-sm font-extrabold text-txt">Ticket received!</p>
            <p className="mono mt-1 text-[11px] text-muted">Ref: {submittedId.slice(0, 8).toUpperCase()}</p>
            <button
              type="button"
              onClick={() => setSubmittedId(null)}
              className="mt-4 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground cursor-pointer"
            >
              Send another
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt focus:border-primary focus:bg-surface focus:outline-none"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt focus:border-primary focus:bg-surface focus:outline-none"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt focus:border-primary focus:outline-none"
            >
              <option value="orders">Order or dispute</option>
              <option value="wallet">Wallet or payout</option>
              <option value="seller">Seller account</option>
              <option value="security">Security & safety</option>
              <option value="general">General question</option>
            </select>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt focus:border-primary focus:bg-surface focus:outline-none"
            />
            <textarea
              required
              rows={4}
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe how we can help..."
              className="w-full rounded-xl border border-line bg-surface-2 p-3 text-sm text-txt focus:border-primary focus:bg-surface focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground transition hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <><Send className="size-4" /> Submit ticket</>}
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}
