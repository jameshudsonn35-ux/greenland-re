"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  Loader2,
  LockKeyhole,
  MessageCircle,
  Send,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import clsx from "clsx";
import { useToast } from "@/components/ui/toast";
import { formatMoney } from "@/lib/format";
import { PageHero } from "@/components/dashboard/page-hero";

interface ProjectQuote {
  id: string;
  reference: string;
  version: number;
  status: string;
  scope: string;
  deliverables: string[];
  amountCents: number;
  currencyCode: string;
  deliveryDays: number;
  revisionLimit: number;
  customerNote: string;
  expiresAt: string | null;
  sentAt: string;
}

interface ProjectMessage {
  id: string;
  senderId: string;
  senderRole: string;
  senderName: string;
  body: string;
  createdAt: string;
}

interface ProjectRequest {
  id: string;
  reference: string;
  name: string;
  businessName: string;
  domain: string;
  description: string;
  expectedPages: number | null;
  referenceUrls: string[];
  preferredColors: string;
  budgetMinCents: number | null;
  budgetMaxCents: number | null;
  currencyCode: string;
  preferredDeliveryDate: string | null;
  customerNotes: string;
  answers: Record<string, string | number | boolean>;
  status: string;
  kind: string;
  order?: {
    id: string;
    orderNumber: string;
    status: string;
    totalCents: number;
    deliveryPayload: string;
  } | null;
  paidAt: string | null;
  expectedDeliveryAt: string | null;
  createdAt: string;
  customerName?: string;
  customerEmail?: string;
  type: { name: string };
}

interface LegacyProject {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  status: string;
  deliveryPayload: string;
  details: Record<string, unknown>;
}

interface DeliveryFile {
  id: string;
  originalName: string;
  sizeBytes: number;
  createdAt: string;
}

const STATUS_LABELS: Record<string, string> = {
  submitted: "Submitted",
  in_review: "In review",
  needs_info: "More information needed",
  quote_sent: "Quote ready",
  quote_declined: "Quote declined",
  paid: "Paid · awaiting work",
  in_progress: "In progress",
  delivered: "Delivered",
  completed: "Completed",
  rejected: "Not accepted",
  disputed: "Disputed",
  refunded: "Refunded",
};

function formatStatus(status: string) {
  return STATUS_LABELS[status] ?? status.replaceAll("_", " ");
}

function isQuoteAvailable(quote: ProjectQuote) {
  return quote.status === "sent" && (!quote.expiresAt || Date.parse(quote.expiresAt) > Date.now());
}

export default function WebsiteProjectShowPage() {
  const { reference } = useParams<{ reference: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const [project, setProject] = useState<ProjectRequest | null>(null);
  const [quotes, setQuotes] = useState<ProjectQuote[]>([]);
  const [messages, setMessages] = useState<ProjectMessage[]>([]);
  const [deliveryFiles, setDeliveryFiles] = useState<DeliveryFile[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [legacyProject, setLegacyProject] = useState<LegacyProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [messageBody, setMessageBody] = useState("");

  const loadProject = useCallback(async () => {
    const response = await fetch(`/api/website-project-requests/${encodeURIComponent(reference)}`);
    const data = await response.json();
    if (response.status === 404) {
      const legacyResponse = await fetch("/api/service-orders?type=website_project");
      const legacyData = await legacyResponse.json();
      if (!legacyResponse.ok) throw new Error(legacyData.error ?? "Could not load this project.");
      const legacy = (legacyData.orders as LegacyProject[]).find((item) => item.reference === reference) ?? null;
      if (!legacy) throw new Error("Project not found.");
      setLegacyProject(legacy);
      setProject(null);
      return;
    }
    if (!response.ok) throw new Error(data.error ?? "Could not load this project.");
    setLegacyProject(null);
    setProject(data.project);
    setQuotes(data.quotes ?? []);
    setMessages(data.messages ?? []);
    setDeliveryFiles(data.deliveryFiles ?? []);
    setIsAdmin(data.isAdmin === true);
  }, [reference]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void loadProject()
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : "Could not load this project.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadProject]);

  const updateProject = async (action: string, extra: Record<string, string> = {}) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/website-project-requests/${encodeURIComponent(reference)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update this project.");
      confirmDialog.current?.close();
      setMessageBody("");
      await loadProject();
      toast(action === "accept_quote" ? "Quote accepted and paid from your wallet." : "Project updated.", "success");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!messageBody.trim()) return;
    await updateProject("send_message", { body: messageBody.trim() });
  };

  if (loading) return <div className="h-64 animate-pulse rounded-3xl bg-surface-2" />;

  if (legacyProject) {
    const milestones = (legacyProject.details.milestones as string[]) ?? ["Brief", "Design", "Build", "Launch"];
    const current = Number(legacyProject.details.milestone ?? 1);
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <Link href="/dashboard/websites/projects" className="inline-flex min-h-10 items-center gap-1.5 text-xs font-bold text-muted hover:text-primary">
          <ArrowLeft className="size-3.5" /> My projects
        </Link>
        <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
          <span className="font-mono text-xs font-extrabold text-primary">{legacyProject.reference}</span>
          <h1 className="mt-1 text-2xl font-extrabold text-txt">{legacyProject.title}</h1>
          <p className="text-xs text-muted">{legacyProject.subtitle}</p>
          <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {milestones.map((milestone, index) => {
              const done = index + 1 < current || legacyProject.status === "completed";
              const active = index + 1 === current && legacyProject.status !== "completed";
              return (
                <li key={milestone} className={clsx("rounded-2xl border p-3.5 text-center", active ? "border-primary bg-primary-soft" : done ? "border-success/30 bg-success-soft/50" : "border-line bg-surface-2/50")}>
                  <span className={clsx("mx-auto grid size-7 place-items-center rounded-full text-xs font-extrabold", done ? "bg-success text-white" : active ? "bg-primary text-white" : "bg-surface text-muted")}>
                    {done ? <Check className="size-3.5" /> : index + 1}
                  </span>
                  <p className="mt-2 text-xs font-extrabold text-txt">{milestone}</p>
                </li>
              );
            })}
          </ol>
          <div className="mt-6 rounded-2xl bg-surface-2 p-4 text-xs text-muted">
            <p className="font-extrabold text-txt">Latest update</p>
            <p className="mt-1">{legacyProject.deliveryPayload}</p>
          </div>
          <p className="mt-4 rounded-xl border border-info/20 bg-info-soft p-3 text-xs leading-relaxed text-info-ink">
            This project was created before the custom quotation workflow. New custom requests now include a written quote and wallet payment approval.
          </p>
        </section>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 rounded-3xl border border-danger/20 bg-danger-soft p-6 text-sm font-semibold text-danger-ink">
        <p role="alert">{error || "Project not found."}</p>
        <Link href="/dashboard/websites/projects" className="inline-flex min-h-10 items-center gap-1.5 text-xs font-bold underline">
          <ArrowLeft className="size-3.5" /> My projects
        </Link>
      </div>
    );
  }

  const currentQuote = quotes.find(isQuoteAvailable) ?? null;
  const statusTone = project.kind === "ready_made"
    ? "border-line bg-surface-2 text-txt"
    : project.status === "completed" || project.status === "delivered"
    ? "border-success/25 bg-success-soft text-success-ink"
    : project.status === "rejected" || project.status === "quote_declined"
      ? "border-danger/25 bg-danger-soft text-danger-ink"
      : project.status === "needs_info" || project.status === "quote_sent"
        ? "border-warning/25 bg-warning-soft text-warning-ink"
        : "border-primary/20 bg-primary-soft text-primary-ink";

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href="/dashboard/websites/projects" className="inline-flex min-h-10 items-center gap-1.5 text-xs font-bold text-muted transition hover:text-primary">
        <ArrowLeft className="size-3.5" /> My projects
      </Link>

      <PageHero
        eyebrow={`${project.type.name} · ${project.reference}`}
        icon="panels-top-left"
        title={project.name}
        description={`${isAdmin && project.customerName ? `${project.customerName} · ` : ""}Submitted ${new Date(project.createdAt).toLocaleDateString()}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white">
              {formatStatus(project.status)}
            </span>
            {project.expectedDeliveryAt && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white">
                <Clock3 className="size-3.5" />
                Est. {new Date(project.expectedDeliveryAt).toLocaleDateString()}
              </span>
            )}
          </div>
        }
      />

      {project.kind !== "ready_made" && (
      <div className={clsx("rounded-2xl border p-4", statusTone)} role="status">
        <h2 className="flex items-center gap-2 text-sm font-extrabold">
          {project.status === "paid" || project.status === "in_progress" ? <ShieldCheck className="size-5" /> : <Clock3 className="size-5" />}
          {project.status === "quote_sent"
            ? "Your quotation is ready"
            : project.status === "submitted" || project.status === "in_review"
              ? "Your request is being reviewed"
              : project.status === "needs_info"
                ? "The studio needs more information"
                : project.status === "paid"
                  ? "Payment confirmed"
                  : project.status === "in_progress"
                    ? "The studio is working on your project"
                    : project.status === "delivered"
                      ? "Your project has been delivered"
                      : formatStatus(project.status)}
        </h2>
        <p className="mt-1 text-xs leading-relaxed opacity-85">
          {project.status === "quote_sent"
            ? "Review the scope, delivery estimate, and price below. Your wallet will only be charged after you accept."
            : project.status === "paid" || project.status === "in_progress"
              ? "Your project team will post updates here as work progresses."
              : "You can message the Greenland Studio team from this project page."}
        </p>
      </div>
      )}

      <section className={clsx(
        project.kind === "ready_made"
          ? "rounded-2xl border border-line bg-surface p-5 sm:p-6"
          : "rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6",
      )}>
        <div className="flex items-start gap-3">
          {project.kind === "ready_made"
            ? <FileText className="mt-0.5 size-4 shrink-0 text-muted" />
            : <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><FileText className="size-5" /></span>}
          <div>
            <h2 className="text-sm font-extrabold text-txt">{project.kind === "ready_made" ? "Purchase details" : "Your project brief"}</h2>
            <p className="mt-1 text-xs text-muted">
              {project.kind === "ready_made"
                ? "Your order is protected by escrow until you confirm delivery."
                : "Private to you and the Greenland team handling the request."}
            </p>
          </div>
        </div>
        {project.kind === "ready_made" && project.order && (
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 border-y border-line py-3 text-xs">
            <div><dt className="text-muted">Order</dt><dd className="mt-0.5 font-mono font-semibold text-txt">#{project.order.orderNumber}</dd></div>
            <div><dt className="text-muted">Paid</dt><dd className="mt-0.5 font-semibold text-txt">{formatMoney(project.order.totalCents, project.currencyCode)}</dd></div>
            <div><dt className="text-muted">Payment</dt><dd className="mt-0.5 font-semibold capitalize text-txt">{project.order.status}</dd></div>
          </dl>
        )}
        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-txt">{project.description}</p>
        {project.kind === "ready_made" && project.order?.deliveryPayload && (
          <p className="mt-4 border-l-2 border-primary/40 pl-3 text-xs leading-relaxed text-muted">
            <strong className="text-txt">Delivery note:</strong> {project.order.deliveryPayload}
          </p>
        )}
        {project.kind === "ready_made" && deliveryFiles.length > 0 && project.order && (
          <div className="mt-4 border-t border-line pt-4">
            <h3 className="text-xs font-bold text-txt">Included files</h3>
            <ul className="mt-1 divide-y divide-line">
              {deliveryFiles.map((file) => (
                <li key={file.id} className="flex min-w-0 items-center justify-between gap-3 py-2.5">
                  <span className="truncate text-xs font-bold text-txt">{file.originalName}</span>
                  <a href={`/api/orders/${project.order!.id}/files/${file.id}`} className="inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 text-[11px] font-bold text-primary hover:bg-primary-soft">
                    Download
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        {project.kind !== "ready_made" && <dl className="mt-5 grid gap-3 border-t border-line pt-4 text-xs sm:grid-cols-2">
          {project.businessName && <div><dt className="text-muted">Business or brand</dt><dd className="mt-0.5 font-semibold text-txt">{project.businessName}</dd></div>}
          {project.domain && <div><dt className="text-muted">Preferred domain</dt><dd className="mt-0.5 font-semibold text-txt">{project.domain}</dd></div>}
          {project.expectedPages && <div><dt className="text-muted">Approximate pages</dt><dd className="mt-0.5 font-semibold text-txt">{project.expectedPages}</dd></div>}
          {project.preferredColors && <div><dt className="text-muted">Preferred style</dt><dd className="mt-0.5 font-semibold text-txt">{project.preferredColors}</dd></div>}
          {project.preferredDeliveryDate && <div><dt className="text-muted">Preferred delivery</dt><dd className="mt-0.5 font-semibold text-txt">{new Date(`${project.preferredDeliveryDate}T00:00:00`).toLocaleDateString()}</dd></div>}
          {(project.budgetMinCents !== null || project.budgetMaxCents !== null) && (
            <div><dt className="text-muted">Indicative budget</dt><dd className="mt-0.5 font-semibold text-txt">{project.budgetMinCents !== null ? formatMoney(project.budgetMinCents, project.currencyCode) : "—"} – {project.budgetMaxCents !== null ? formatMoney(project.budgetMaxCents, project.currencyCode) : "—"}</dd></div>
          )}
        </dl>}
        {Object.keys(project.answers).length > 0 && (
          <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-xs sm:grid-cols-2">
            {Object.entries(project.answers).map(([key, value]) => (
              <div key={key}>
                <dt className="capitalize text-muted">{key.replaceAll(/([A-Z])/g, " $1").replaceAll("_", " ")}</dt>
                <dd className="mt-0.5 font-semibold text-txt">{typeof value === "boolean" ? value ? "Yes" : "No" : String(value)}</dd>
              </div>
            ))}
          </dl>
        )}
        {project.referenceUrls.length > 0 && (
          <div className="mt-4 border-t border-line pt-4">
            <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Reference websites</h3>
            <ul className="mt-2 space-y-1">
              {project.referenceUrls.map((url) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="break-all text-xs font-semibold text-primary hover:underline">{url}</a></li>)}
            </ul>
          </div>
        )}
        {project.customerNotes && <p className="mt-4 rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-muted"><strong className="text-txt">Additional notes:</strong> {project.customerNotes}</p>}
      </section>

      {quotes.map((quote) => (
        <section key={quote.id} className="space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-primary">Quotation {quote.version}</p>
              <p className="mt-1 font-mono text-[11px] text-muted">{quote.reference}</p>
            </div>
            <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-extrabold capitalize text-muted">{quote.status}</span>
          </div>
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="space-y-4">
              <div>
                <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Included scope</h3>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-txt">{quote.scope}</p>
              </div>
              <div>
                <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Deliverables</h3>
                <ul className="mt-2 space-y-1.5 text-xs text-txt">
                  {quote.deliverables.map((item) => <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />{item}</li>)}
                </ul>
              </div>
              {quote.customerNote && <p className="rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-muted">{quote.customerNote}</p>}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
                <span>Estimated delivery: {quote.deliveryDays} days</span>
                <span>Revisions: {quote.revisionLimit}</span>
                {quote.expiresAt && <span>Valid until {new Date(quote.expiresAt).toLocaleDateString()}</span>}
              </div>
            </div>
            <div className="flex flex-col items-start gap-3 border-t border-line pt-4 md:min-w-48 md:items-end md:border-l md:border-t-0 md:pl-5 md:pt-0">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Total quote</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-txt">{formatMoney(quote.amountCents, quote.currencyCode)}</p>
              </div>
              {!isAdmin && isQuoteAvailable(quote) && project.status === "quote_sent" && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" onClick={() => confirmDialog.current?.showModal()} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover sm:w-auto">
                    <Wallet className="size-4" /> Accept and pay
                  </button>
                  <button type="button" onClick={() => void updateProject("decline_quote")} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line px-3 text-xs font-bold text-muted hover:bg-surface-2 sm:w-auto">
                    <X className="size-3.5" /> Decline
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      ))}

      {project.status === "delivered" && !isAdmin && (
        <section className={clsx(
          "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between",
          project.kind === "ready_made"
            ? "border-y border-line"
            : "rounded-2xl border border-success/25 bg-success-soft/50",
        )}>
          <div>
            <h2 className="text-sm font-extrabold text-txt">Review your delivery</h2>
            <p className="mt-1 text-xs text-muted">Confirm completion once you have reviewed the work.</p>
          </div>
          <button type="button" disabled={busy} onClick={() => void updateProject("complete_project")} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground disabled:opacity-60">
            <Check className="size-4" /> Mark complete
          </button>
        </section>
      )}

      <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
        <div className="flex items-center gap-2">
          <MessageCircle className="size-4 text-muted" />
          <h2 className="text-sm font-extrabold text-txt">Project conversation</h2>
        </div>
        <div className="mt-4 space-y-3">
          {messages.map((message) => (
            <article key={message.id} className={clsx("max-w-[90%] rounded-2xl border border-line p-3 text-xs text-txt", message.senderRole === "customer" ? "ml-auto bg-surface-2" : "bg-surface")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold">{message.senderRole === "admin" ? "Greenland Studio" : message.senderName}</span>
                <time className="text-[10px] opacity-70">{new Date(message.createdAt).toLocaleString()}</time>
              </div>
              <p className="mt-1 whitespace-pre-line leading-relaxed">{message.body}</p>
            </article>
          ))}
        </div>
        <form onSubmit={sendMessage} className="mt-4 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
          <label className="sr-only" htmlFor="website-project-message">Message the project team</label>
          <textarea id="website-project-message" required maxLength={4000} rows={2} value={messageBody} onChange={(event) => setMessageBody(event.target.value)} placeholder="Ask a question or share an update..." className="min-h-10 flex-1 resize-y rounded-xl border border-line bg-surface-2 px-3 py-2 text-base text-txt outline-none focus:border-primary sm:text-sm" />
          <button type="submit" disabled={busy || !messageBody.trim()} className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-[11px] font-bold text-primary-foreground disabled:opacity-50 sm:min-h-10">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send
          </button>
        </form>
      </section>

      {error && <p role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-xs font-semibold text-danger-ink">{error}</p>}

      <dialog
        ref={confirmDialog}
        aria-labelledby="website-quote-confirm-title"
        onClick={(event) => { if (event.target === confirmDialog.current) confirmDialog.current?.close(); }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[min(32rem,calc(100vw_-_2rem))] max-w-none overflow-y-auto rounded-3xl border border-line bg-surface p-0 text-txt shadow-lift backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        {currentQuote && (
          <div className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-primary">Review quotation {currentQuote.version}</p>
                <h2 id="website-quote-confirm-title" className="mt-1 text-lg font-extrabold">Accept and pay for this project?</h2>
              </div>
              <button type="button" onClick={() => confirmDialog.current?.close()} aria-label="Close confirmation" className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2"><X className="size-4" /></button>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-surface-2 px-4 py-3">
              <span className="text-xs font-bold text-muted">Wallet charge</span>
              <span className="text-lg font-extrabold tabular-nums">{formatMoney(currentQuote.amountCents, currentQuote.currencyCode)}</span>
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary-soft/50 p-4">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
              <p className="text-xs leading-relaxed text-txt">The quote amount will be deducted from your wallet now. Your request was free to submit; accepting this quote authorizes the project work to begin.</p>
            </div>
            {error && <p role="alert" className="mt-4 rounded-xl border border-danger/25 bg-danger-soft p-3 text-xs font-semibold text-danger-ink">{error}</p>}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => confirmDialog.current?.close()} className="h-11 rounded-xl border border-line px-4 text-xs font-extrabold hover:bg-surface-2">Review later</button>
              <button type="button" disabled={busy} onClick={() => void updateProject("accept_quote")} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground disabled:opacity-60">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <LockKeyhole className="size-4" />} Confirm and pay
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
