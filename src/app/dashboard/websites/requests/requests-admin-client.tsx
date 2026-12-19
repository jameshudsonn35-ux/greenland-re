"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileText,
  FileArchive,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  Wallet,
  Upload,
} from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface RequestRow {
  id: string;
  reference: string;
  name: string;
  status: string;
  kind: string;
  order?: {
    id: string;
    orderNumber: string;
    status: string;
    totalCents: number;
    deliveryPayload: string;
  } | null;
  currencyCode: string;
  typeName: string;
  typeSlug: string;
  customerName: string;
  customerEmail: string;
  createdAt: string;
}

interface Quote {
  id: string;
  version: number;
  reference: string;
  status: string;
  scope: string;
  deliverables: string[];
  amountCents: number;
  currencyCode: string;
  deliveryDays: number;
  revisionLimit: number;
  expiresAt: string | null;
}

interface Project {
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
  createdAt: string;
  customerName: string;
  customerEmail: string;
  type: { name: string };
}

interface Message {
  id: string;
  senderId: string;
  senderRole: string;
  senderName: string;
  body: string;
  createdAt: string;
}

interface ProjectDetail {
  project: Project;
  quotes: Quote[];
  messages: Message[];
  deliveryFiles: Array<{ id: string; originalName: string; sizeBytes: number; createdAt: string }>;
}

const fieldClass = "w-full rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function WebsiteRequestsAdminClient() {
  const { toast } = useToast();
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [selectedReference, setSelectedReference] = useState("");
  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [scope, setScope] = useState("");
  const [deliverables, setDeliverables] = useState("");
  const [amount, setAmount] = useState("");
  const [deliveryDays, setDeliveryDays] = useState("7");
  const [revisionLimit, setRevisionLimit] = useState("2");
  const [expiresInDays, setExpiresInDays] = useState("7");
  const [customerNote, setCustomerNote] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [selectedDeliveryFiles, setSelectedDeliveryFiles] = useState<File[]>([]);
  const [deliveryPayload, setDeliveryPayload] = useState("");
  const [fileBusy, setFileBusy] = useState(false);

  const loadRequests = useCallback(async () => {
    const response = await fetch("/api/website-project-requests");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Could not load website requests.");
    setRequests(data.requests ?? []);
    return data.requests as RequestRow[];
  }, []);

  const loadDetail = useCallback(async (reference: string) => {
    setDetailLoading(true);
    try {
      const response = await fetch(`/api/website-project-requests/${encodeURIComponent(reference)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load this request.");
      setDetail(data as ProjectDetail);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void loadRequests()
        .then((rows) => {
          if (active && rows.length > 0) setSelectedReference(rows[0].reference);
        })
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : "Could not load website requests.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadRequests]);

  useEffect(() => {
    if (!selectedReference) {
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setError("");
      void loadDetail(selectedReference).catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load this request.");
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [selectedReference, loadDetail]);

  const multiplier = detail?.project.currencyCode === "NGN" ? 1 : 100;

  const refresh = async (reference = selectedReference) => {
    await loadRequests();
    if (reference) await loadDetail(reference);
  };

  const sendQuote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!detail || busy) return;
    const deliverableItems = deliverables.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/website-project-requests/${encodeURIComponent(detail.project.reference)}/quotes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountCents: Math.round(Number(amount) * multiplier),
          scope,
          deliverables: deliverableItems,
          deliveryDays: Number(deliveryDays),
          revisionLimit: Number(revisionLimit),
          expiresInDays: Number(expiresInDays),
          customerNote,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not send this quotation.");
      toast(`Quotation version ${data.quote.version} sent.`, "success");
      setScope("");
      setDeliverables("");
      setAmount("");
      setCustomerNote("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (status: string) => {
    if (!detail || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/website-project-requests/${encodeURIComponent(detail.project.reference)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_status", status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update project status.");
      toast(`Project moved to ${status.replaceAll("_", " ")}.`, "success");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!detail || busy || !messageBody.trim()) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/website-project-requests/${encodeURIComponent(detail.project.reference)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_message", body: messageBody.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not send your message.");
      setMessageBody("");
      await loadDetail(detail.project.reference);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const uploadFiles = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!detail?.project.order || fileBusy || selectedDeliveryFiles.length === 0) return;
    setFileBusy(true);
    setError("");
    try {
      const body = new FormData();
      selectedDeliveryFiles.forEach((file) => body.append("files", file));
      const response = await fetch(`/api/orders/${detail.project.order.id}/files`, { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not upload delivery files.");
      setSelectedDeliveryFiles([]);
      toast("Template files uploaded.", "success");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Network error. Please try again.");
    } finally {
      setFileBusy(false);
    }
  };

  const deliverTemplate = async () => {
    if (!detail || busy || !deliveryPayload.trim()) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/website-project-requests/${encodeURIComponent(detail.project.reference)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deliver_template", deliveryPayload: deliveryPayload.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not deliver this template.");
      setDeliveryPayload("");
      toast("Website template delivered for buyer review.", "success");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const statusActions = detail && detail.project.kind !== "ready_made" ? {
    submitted: ["in_review", "needs_info", "rejected"],
    in_review: ["needs_info", "rejected"],
    needs_info: ["in_review", "rejected"],
    quote_declined: ["in_review", "needs_info", "rejected"],
    quote_sent: ["in_review", "needs_info", "rejected"],
    paid: ["in_progress"],
    in_progress: ["delivered"],
  }[detail.project.status] ?? [] : [];

  if (loading) return <div className="h-72 animate-pulse rounded-3xl bg-surface-2" />;

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Greenland Studio"
        icon="clipboard-list"
        title="Website project queue"
        description="Manage custom-build requests and deliver paid ready-made templates from their project workspaces."
        backHref="/dashboard/websites"
        backLabel="Websites"
      />

      {error && <p role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-xs font-semibold text-danger-ink">{error}</p>}

      {requests.length === 0 ? (
        <EmptyState variant="inline" icon={FileText} title="No custom requests yet" description="New customer briefs will appear here for review." />
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(17rem,0.75fr)_minmax(0,1.8fr)]">
          <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
            <div className="border-b border-line px-4 py-4">
              <h2 className="text-sm font-extrabold text-txt">Project queue</h2>
              <p className="mt-1 text-[11px] text-muted">{requests.length} project{requests.length === 1 ? "" : "s"}</p>
            </div>
            <ul className="divide-y divide-line">
              {requests.map((request) => (
                <li key={request.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedReference(request.reference)}
                    className={clsx("w-full px-4 py-4 text-left transition hover:bg-surface-2/70", selectedReference === request.reference && "bg-primary-soft/50")}
                  >
                    <span className="font-mono text-[10px] font-bold text-primary">{request.reference}</span>
                    <span className="mt-1 block truncate text-sm font-extrabold text-txt">{request.name}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted">{request.customerName} · {request.typeName}</span>
                    <span className="mt-2 inline-flex rounded-full bg-surface-2 px-2 py-1 text-[10px] font-bold capitalize text-muted">{request.status.replaceAll("_", " ")}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <div className="space-y-5">
            {detailLoading || !detail ? (
              <div className="h-72 animate-pulse rounded-3xl bg-surface-2" />
            ) : (
              <>
                <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] font-bold text-primary">{detail.project.reference}</p>
                      <h2 className="mt-1 text-lg font-extrabold text-txt">{detail.project.name}</h2>
                      <p className="mt-1 text-xs text-muted">{detail.project.type.name} · {detail.project.customerName} · {detail.project.customerEmail}</p>
                    </div>
                    <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[10px] font-extrabold capitalize text-primary-ink">{detail.project.status.replaceAll("_", " ")}</span>
                  </div>
                  <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-txt">{detail.project.description}</p>
                  {detail.project.kind === "ready_made" && detail.project.order && (
                    <dl className="mt-4 grid gap-3 rounded-2xl bg-surface-2 p-4 text-xs sm:grid-cols-3">
                      <div><dt className="text-muted">Order</dt><dd className="mt-0.5 font-mono font-bold text-txt">#{detail.project.order.orderNumber}</dd></div>
                      <div><dt className="text-muted">Paid</dt><dd className="mt-0.5 font-semibold text-txt">{formatMoney(detail.project.order.totalCents, detail.project.currencyCode)}</dd></div>
                      <div><dt className="text-muted">Order status</dt><dd className="mt-0.5 font-semibold capitalize text-txt">{detail.project.order.status}</dd></div>
                    </dl>
                  )}
                  <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-xs sm:grid-cols-2">
                    {detail.project.businessName && <div><dt className="text-muted">Business</dt><dd className="font-semibold text-txt">{detail.project.businessName}</dd></div>}
                    {detail.project.domain && <div><dt className="text-muted">Preferred domain</dt><dd className="font-semibold text-txt">{detail.project.domain}</dd></div>}
                    {detail.project.expectedPages && <div><dt className="text-muted">Approx. pages</dt><dd className="font-semibold text-txt">{detail.project.expectedPages}</dd></div>}
                    {detail.project.preferredColors && <div><dt className="text-muted">Style</dt><dd className="font-semibold text-txt">{detail.project.preferredColors}</dd></div>}
                    {detail.project.preferredDeliveryDate && <div><dt className="text-muted">Preferred delivery</dt><dd className="font-semibold text-txt">{detail.project.preferredDeliveryDate}</dd></div>}
                    {(detail.project.budgetMinCents !== null || detail.project.budgetMaxCents !== null) && (
                      <div><dt className="text-muted">Indicative budget</dt><dd className="font-semibold text-txt">{detail.project.budgetMinCents !== null ? formatMoney(detail.project.budgetMinCents, detail.project.currencyCode) : "—"} – {detail.project.budgetMaxCents !== null ? formatMoney(detail.project.budgetMaxCents, detail.project.currencyCode) : "—"}</dd></div>
                    )}
                  </dl>
                  {Object.keys(detail.project.answers).length > 0 && (
                    <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-xs sm:grid-cols-2">
                      {Object.entries(detail.project.answers).map(([key, value]) => (
                        <div key={key}>
                          <dt className="capitalize text-muted">{key.replaceAll(/([A-Z])/g, " $1").replaceAll("_", " ")}</dt>
                          <dd className="font-semibold text-txt">{typeof value === "boolean" ? value ? "Yes" : "No" : String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {detail.project.referenceUrls.length > 0 && (
                    <div className="mt-4 border-t border-line pt-4">
                      <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Reference links</h3>
                      <ul className="mt-2 space-y-1">
                        {detail.project.referenceUrls.map((url) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="break-all text-xs font-semibold text-primary hover:underline">{url}</a></li>)}
                      </ul>
                    </div>
                  )}
                  {detail.project.customerNotes && <p className="mt-4 rounded-xl bg-surface-2 p-3 text-xs text-muted"><strong className="text-txt">Customer notes:</strong> {detail.project.customerNotes}</p>}
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                    {statusActions.map((status) => (
                      <button key={status} type="button" disabled={busy} onClick={() => void updateStatus(status)} className={clsx("inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-extrabold capitalize disabled:opacity-50", status === "rejected" ? "border-danger/25 text-danger-ink hover:bg-danger-soft" : "border-line text-txt hover:border-primary hover:text-primary")}>
                        {status === "in_progress" ? <ShieldCheck className="size-3.5" /> : <ArrowRight className="size-3.5" />}
                        {status.replaceAll("_", " ")}
                      </button>
                    ))}
                  </div>
                </section>

                {detail.project.kind === "ready_made" && detail.project.order && (
                  <section className="space-y-4 rounded-3xl border border-primary/20 bg-surface p-5 shadow-soft sm:p-6">
                    <div className="flex items-start gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><FileArchive className="size-4" /></span>
                      <div>
                        <h2 className="text-sm font-extrabold text-txt">Template delivery files</h2>
                        <p className="mt-1 text-xs text-muted">Upload a source ZIP and optional PDF guides. Delivery will appear in the buyer’s project page.</p>
                      </div>
                    </div>
                    {detail.deliveryFiles.length > 0 && (
                      <ul className="space-y-2">
                        {detail.deliveryFiles.map((file) => (
                          <li key={file.id} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
                            <span className="truncate text-xs font-bold text-txt">{file.originalName}</span>
                            <a href={`/api/orders/${detail.project.order!.id}/files/${file.id}`} className="text-[11px] font-extrabold text-primary hover:underline">Download</a>
                          </li>
                        ))}
                      </ul>
                    )}
                    {detail.project.order.status === "paid" && (
                      <>
                        <form onSubmit={uploadFiles} className="space-y-2">
                          <input
                            type="file"
                            multiple
                            accept=".zip,.pdf,application/zip,application/pdf"
                            onChange={(event) => setSelectedDeliveryFiles(Array.from(event.target.files ?? []))}
                            className="block w-full text-[11px] text-muted file:mr-2 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-[11px] file:font-bold file:text-txt"
                          />
                          <button type="submit" disabled={fileBusy || selectedDeliveryFiles.length === 0} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-line px-4 text-xs font-extrabold text-txt disabled:opacity-50">
                            {fileBusy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Upload selected files
                          </button>
                        </form>
                        <label className="block space-y-1.5 text-xs font-bold text-txt">
                          <span>Delivery note</span>
                          <textarea minLength={10} maxLength={1000} rows={3} value={deliveryPayload} onChange={(event) => setDeliveryPayload(event.target.value)} className={`${fieldClass} resize-y`} placeholder="Tell the buyer what is included and any setup instructions." />
                        </label>
                        <button
                          type="button"
                          disabled={busy || deliveryPayload.trim().length < 10 || !detail.deliveryFiles.some((file) => file.originalName.toLowerCase().endsWith(".zip"))}
                          onClick={() => void deliverTemplate()}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground disabled:opacity-50"
                        >
                          {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />} Deliver template for review
                        </button>
                      </>
                    )}
                  </section>
                )}

                {detail.project.kind !== "ready_made" && ["submitted", "in_review", "needs_info", "quote_declined", "quote_sent"].includes(detail.project.status) && (
                  <form onSubmit={sendQuote} className="space-y-4 rounded-3xl border border-primary/20 bg-surface p-5 shadow-soft sm:p-6">
                    <div className="flex items-start gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Wallet className="size-4" /></span>
                      <div>
                        <h2 className="text-sm font-extrabold text-txt">Prepare quotation</h2>
                        <p className="mt-1 text-xs text-muted">Quote is in {detail.project.currencyCode}; customer pays only after acceptance.</p>
                      </div>
                    </div>
                    <label className="block space-y-1.5 text-xs font-bold text-txt">
                      <span>Price ({detail.project.currencyCode})</span>
                      <input required type="number" min={detail.project.currencyCode === "NGN" ? "1" : "0.01"} step={detail.project.currencyCode === "NGN" ? "1" : "0.01"} value={amount} onChange={(event) => setAmount(event.target.value)} className={fieldClass} placeholder={detail.project.currencyCode === "NGN" ? "e.g. 850" : "e.g. 850.00"} />
                    </label>
                    <label className="block space-y-1.5 text-xs font-bold text-txt">
                      <span>Included scope</span>
                      <textarea required minLength={20} maxLength={10000} rows={4} value={scope} onChange={(event) => setScope(event.target.value)} className={`${fieldClass} resize-y`} placeholder="Describe the work included in this quotation." />
                    </label>
                    <label className="block space-y-1.5 text-xs font-bold text-txt">
                      <span>Deliverables <span className="font-medium text-muted">(one per line)</span></span>
                      <textarea required rows={3} value={deliverables} onChange={(event) => setDeliverables(event.target.value)} className={`${fieldClass} resize-y`} placeholder={"Responsive website\nSource code and setup notes"} />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block space-y-1.5 text-xs font-bold text-txt"><span>Delivery days</span><input required type="number" min={1} max={365} value={deliveryDays} onChange={(event) => setDeliveryDays(event.target.value)} className={fieldClass} /></label>
                      <label className="block space-y-1.5 text-xs font-bold text-txt"><span>Included revisions</span><input required type="number" min={0} max={20} value={revisionLimit} onChange={(event) => setRevisionLimit(event.target.value)} className={fieldClass} /></label>
                      <label className="block space-y-1.5 text-xs font-bold text-txt"><span>Quote valid (days)</span><input required type="number" min={1} max={90} value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value)} className={fieldClass} /></label>
                    </div>
                    <label className="block space-y-1.5 text-xs font-bold text-txt">
                      <span>Note to customer <span className="font-medium text-muted">(optional)</span></span>
                      <textarea maxLength={2000} rows={2} value={customerNote} onChange={(event) => setCustomerNote(event.target.value)} className={`${fieldClass} resize-y`} placeholder="Clarifications, exclusions, or payment notes." />
                    </label>
                    <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground disabled:opacity-60">
                      {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send quotation
                    </button>
                  </form>
                )}

                {detail.quotes.length > 0 && (
                  <section className="space-y-3 rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
                    <h2 className="text-sm font-extrabold text-txt">Quotation history</h2>
                    {detail.quotes.map((quote) => (
                      <article key={quote.id} className="rounded-2xl border border-line bg-surface-2/60 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-extrabold text-txt">Version {quote.version} · {quote.status}</p>
                            <p className="mt-1 text-[11px] text-muted">{quote.deliveryDays} days · {quote.revisionLimit} revisions</p>
                          </div>
                          <p className="text-lg font-extrabold tabular-nums text-txt">{formatMoney(quote.amountCents, quote.currencyCode)}</p>
                        </div>
                        <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-muted">{quote.scope}</p>
                        <ul className="mt-2 space-y-1 text-xs text-txt">
                          {quote.deliverables.map((item) => <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />{item}</li>)}
                        </ul>
                      </article>
                    ))}
                  </section>
                )}

                <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
                  <div className="flex items-center gap-2"><MessageCircle className="size-4 text-primary" /><h2 className="text-sm font-extrabold text-txt">Customer conversation</h2></div>
                  <div className="mt-4 space-y-3">
                    {detail.messages.map((message) => (
                      <article key={message.id} className={clsx("max-w-[90%] rounded-2xl p-3 text-xs", message.senderRole === "admin" ? "ml-auto bg-primary-soft text-primary-ink" : "bg-surface-2 text-txt")}>
                        <div className="flex flex-wrap justify-between gap-2"><span className="font-extrabold">{message.senderRole === "admin" ? "Greenland Studio" : message.senderName}</span><time className="text-[10px] opacity-70">{new Date(message.createdAt).toLocaleString()}</time></div>
                        <p className="mt-1 whitespace-pre-line leading-relaxed">{message.body}</p>
                      </article>
                    ))}
                  </div>
                  <form onSubmit={sendMessage} className="mt-4 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
                    <label className="sr-only" htmlFor="admin-project-message">Send a project message</label>
                    <textarea id="admin-project-message" required maxLength={4000} rows={2} value={messageBody} onChange={(event) => setMessageBody(event.target.value)} placeholder="Ask a question or share an update..." className={`${fieldClass} min-h-11 flex-1 resize-y`} />
                    <button type="submit" disabled={busy || !messageBody.trim()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-4 text-xs font-extrabold text-txt disabled:opacity-50"><Send className="size-4" /> Send message</button>
                  </form>
                </section>
              </>
            )}
          </div>
        </div>
      )}
      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
        <Clock3 className="mt-0.5 size-3.5 shrink-0" /> Quotation payment is charged only when the customer accepts it from their own project page.
      </p>
    </div>
  );
}
