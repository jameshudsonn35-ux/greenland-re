"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileArchive,
  Loader2,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import clsx from "clsx";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";
import { isSandboxInstantDelivery } from "@/lib/order-safety";
import { canManageOrderDelivery, isWebsiteTemplateOrder } from "@/lib/order-delivery";

interface OrderData {
  id: string;
  orderNumber: string;
  listingTitle: string;
  listingCategory: string;
  quantity: number;
  totalCents: number;
  feeCents: number;
  status: string;
  buyerNote: string;
  listingSnapshot: Partial<{
    sellerName: string;
    category: string;
    summary: string;
    description: string;
    imageUrl: string;
    platform: string | null;
    fulfillmentMode: string;
    deliveryEstimate: string;
    unitLabel: string;
    terms: string | null;
    attributes: Array<{ label: string; value: string | null }>;
  }>;
  deliveryPayload: string;
  createdAt: string;
  buyerId: string | null;
  sellerId: string | null;
  projectReference?: string | null;
}

interface MessageData {
  id: string;
  senderId: string;
  senderRole: string;
  senderName: string;
  body: string;
  createdAt: string;
}

interface DeliveryFileData {
  id: string;
  originalName: string;
  sizeBytes: number;
  createdAt: string;
}

const STEPS = ["Paid", "Delivered", "You confirm", "Seller paid"];

function formatFileSize(sizeBytes: number): string {
  if (sizeBytes < 1024 * 1024) return `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function stepIndex(status: string): number {
  if (status === "paid") return 1;
  if (status === "delivered") return 2;
  if (status === "completed") return 4;
  return 1;
}

export function OrderRoom({
  initialOrder,
  initialMessages,
  initialDeliveryFiles,
  currentUserId,
  currentUserRole,
  currency,
  hasReviewed,
  counterpartyName,
}: {
  initialOrder: OrderData;
  initialMessages: MessageData[];
  initialDeliveryFiles: DeliveryFileData[];
  currentUserId: string;
  currentUserRole: string;
  currency: string;
  hasReviewed: boolean;
  counterpartyName: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [order, setOrder] = useState(initialOrder);
  const [messages, setMessages] = useState(initialMessages);
  const [deliveryFiles, setDeliveryFiles] = useState(initialDeliveryFiles);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [chatText, setChatText] = useState("");
  const [deliveryText, setDeliveryText] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewed, setReviewed] = useState(hasReviewed);
  const [syncError, setSyncError] = useState("");

  const isBuyer = order.buyerId === currentUserId;
  const isSeller = order.sellerId === currentUserId;
  const canManageDelivery = canManageOrderDelivery(order, { id: currentUserId, role: currentUserRole });
  const isWebsiteTemplate = isWebsiteTemplateOrder(order.listingCategory, order.listingSnapshot?.category);
  const canSeeDeliveryFiles = ["delivered", "completed", "disputed"].includes(order.status);
  const isLegacySandboxDelivery = isSandboxInstantDelivery(order.deliveryPayload);
  const canChat = ["paid", "delivered", "disputed"].includes(order.status);
  const activeStep = stepIndex(isLegacySandboxDelivery ? "paid" : order.status);
  const listingSnapshot = order.listingSnapshot ?? {};
  const statusLabel =
    order.status === "paid" || isLegacySandboxDelivery
      ? (isBuyer ? "Awaiting seller" : "Needs delivery")
      : order.status;

  useEffect(() => {
    if (!canChat) return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/orders/${order.id}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not refresh order.");
        if (!active) return;
        setOrder(data.order);
        setMessages(data.messages);
        setDeliveryFiles(data.deliveryFiles ?? []);
        setSyncError("");
      } catch {
        if (active) setSyncError("Live updates are unavailable. Reload the page to retry.");
      }
    }, 20_000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [canChat, order.id]);

  const runAction = async (action: "deliver" | "complete" | "dispute" | "refund", payload?: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Action failed", "error");
        return;
      }
      setOrder({ ...data.order, createdAt: order.createdAt });
      // Refresh messages
      const detail = await fetch(`/api/orders/${order.id}`).then((r) => r.json());
      if (detail.messages) setMessages(detail.messages);
      if (detail.deliveryFiles) setDeliveryFiles(detail.deliveryFiles);
      toast(`Order updated: ${data.order.status}`, "success");
      router.refresh();
    } catch {
      toast("Network error", "error");
    } finally {
      setBusy(false);
    }
  };

  const uploadDeliveryFiles = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (selectedFiles.length === 0) return;

    const form = e.currentTarget;
    const body = new FormData();
    selectedFiles.forEach((file) => body.append("files", file));
    setFileBusy(true);
    try {
      const response = await fetch(`/api/orders/${order.id}/files`, { method: "POST", body });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || "Could not upload delivery files.", "error");
        return;
      }
      setDeliveryFiles((current) => [...current, ...data.files]);
      setSelectedFiles([]);
      form.reset();
      toast("Delivery files uploaded.", "success");
    } catch {
      toast("Network error while uploading delivery files.", "error");
    } finally {
      setFileBusy(false);
    }
  };

  const removeDeliveryFile = async (fileId: string) => {
    setFileBusy(true);
    try {
      const response = await fetch(`/api/orders/${order.id}/files/${fileId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || "Could not remove the delivery file.", "error");
        return;
      }
      setDeliveryFiles((current) => current.filter((file) => file.id !== fileId));
      toast("Delivery file removed.", "success");
    } catch {
      toast("Network error while removing the delivery file.", "error");
    } finally {
      setFileBusy(false);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const text = chatText.trim();
    setChatText("");
    try {
      const res = await fetch(`/api/orders/${order.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessages((prev) => [...prev, data.message]);
      } else {
        toast(data.error || "Could not send message", "error");
      }
    } catch {
      toast("Network error", "error");
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not save review", "error");
        return;
      }
      setReviewed(true);
      toast("Thank you for your review!", "success");
    } finally {
      setBusy(false);
    }
  };

  const copyPayload = () => {
    navigator.clipboard?.writeText(order.deliveryPayload);
    toast("Copied to clipboard", "success");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        {/* Progress tracker */}
        <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="mono text-xs font-extrabold text-primary">Order #{order.orderNumber}</p>
              <h1 className="mt-1 text-xl font-extrabold text-txt sm:text-2xl">{order.listingTitle}</h1>
              <p className="mt-0.5 text-xs text-muted">
                With <b className="text-txt">{counterpartyName}</b> · {formatDateTime(order.createdAt)}
              </p>
            </div>
            <span
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-extrabold capitalize",
                order.status === "completed" && "bg-success-soft text-success-ink",
                order.status === "delivered" && !isLegacySandboxDelivery && "bg-warning-soft text-warning-ink",
                (order.status === "paid" || isLegacySandboxDelivery) && "bg-info-soft text-info-ink",
                order.status === "disputed" && "bg-danger-soft text-danger-ink",
                order.status === "refunded" && "bg-surface-2 text-muted"
              )}
            >
              {statusLabel}
            </span>
          </div>

          {order.status !== "refunded" && order.status !== "disputed" && (
            <ol className="mt-6 grid grid-cols-4 gap-2 text-center">
              {STEPS.map((label, i) => {
                const done = i < activeStep;
                const current = i === activeStep;
                return (
                  <li key={label} className="space-y-2">
                    <span
                      className={clsx(
                        "mx-auto grid size-8 place-items-center rounded-full text-xs font-extrabold transition",
                        done
                          ? "bg-primary text-primary-foreground"
                          : current
                            ? "bg-primary-soft text-primary-ink ring-2 ring-primary"
                            : "bg-surface-2 text-muted"
                      )}
                    >
                      {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                    </span>
                    <p className={clsx("text-[11px] font-bold", done || current ? "text-txt" : "text-muted")}>
                      {label}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}

          {order.buyerNote && (
            <div className="mt-5 rounded-2xl border border-line bg-surface-2 p-4">
              <h2 className="text-xs font-extrabold text-txt">Buyer request</h2>
              <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-muted">{order.buyerNote}</p>
            </div>
          )}

          {(listingSnapshot.summary || listingSnapshot.description || (listingSnapshot.attributes?.length ?? 0) > 0) && (
            <details className="mt-5 rounded-2xl border border-line bg-surface-2 p-4">
              <summary className="cursor-pointer text-xs font-extrabold text-txt">Listing details at order time</summary>
              {listingSnapshot.summary && (
                <p className="mt-3 text-xs font-semibold leading-relaxed text-txt">{listingSnapshot.summary}</p>
              )}
              {listingSnapshot.description && (
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-muted">{listingSnapshot.description}</p>
              )}
              <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                {listingSnapshot.platform && (
                  <div><dt className="text-muted">Platform</dt><dd className="font-bold text-txt">{listingSnapshot.platform}</dd></div>
                )}
                {listingSnapshot.deliveryEstimate && (
                  <div><dt className="text-muted">Delivery estimate</dt><dd className="font-bold text-txt">{listingSnapshot.deliveryEstimate}</dd></div>
                )}
                {listingSnapshot.attributes?.map((attribute) => (
                  <div key={attribute.label}>
                    <dt className="text-muted">{attribute.label}</dt>
                    <dd className="font-bold text-txt">{attribute.value || "—"}</dd>
                  </div>
                ))}
              </dl>
              {listingSnapshot.terms && (
                <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
                  <span className="font-bold text-txt">Seller terms: </span>{listingSnapshot.terms}
                </p>
              )}
            </details>
          )}

          {isWebsiteTemplate && canSeeDeliveryFiles && deliveryFiles.length > 0 && (
            <section className="mt-6 rounded-2xl border border-success/25 bg-success-soft/40 p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-success-soft text-success-ink">
                  <FileArchive className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-extrabold text-txt">Website template files</h2>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                    Download the source package and any included documents. Keep a copy with your order records.
                  </p>
                </div>
              </div>
              <ul className="mt-3 space-y-2">
                {deliveryFiles.map((file) => (
                  <li key={file.id} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
                    <span className="flex min-w-0 items-center gap-2">
                      <FileArchive className="size-4 shrink-0 text-primary" />
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-bold text-txt">{file.originalName}</span>
                        <span className="text-[10px] text-muted">{formatFileSize(file.sizeBytes)}</span>
                      </span>
                    </span>
                    <a
                      href={`/api/orders/${order.id}/files/${file.id}`}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-[11px] font-extrabold text-primary-foreground hover:bg-primary-hover"
                    >
                      <Download className="size-3.5" /> Download
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {order.deliveryPayload && !isLegacySandboxDelivery && (
            <div className="mt-6 rounded-2xl border border-primary/25 bg-primary-soft p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary-ink">
                  <CheckCircle2 className="size-4" /> Seller delivery
                </span>
                <button
                  type="button"
                  onClick={copyPayload}
                  className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1 text-[11px] font-bold text-txt hover:text-primary cursor-pointer"
                >
                  <Copy className="size-3" /> Copy
                </button>
              </div>
              <p className="mono mt-2 break-all text-xs font-semibold text-txt">{order.deliveryPayload}</p>
            </div>
          )}
        </section>

        {isWebsiteTemplate ? (
          <section className="rounded-3xl border border-primary/20 bg-surface p-5 shadow-soft sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <MessageCircle className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-primary">Website project</p>
                <h2 className="mt-1 text-sm font-extrabold text-txt">Continue in your project workspace</h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                  Keep your conversation, delivery updates, and project files together in one place. This order remains your payment and escrow record.
                </p>
                <Link
                  href={order.projectReference ? `/dashboard/websites/projects/${order.projectReference}` : "/dashboard/websites/projects"}
                  className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover"
                >
                  <MessageCircle className="size-4" /> Open project workspace
                </Link>
              </div>
            </div>
          </section>
        ) : (
          <section className="flex flex-col rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-sm font-extrabold text-txt">Order-linked chat</h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
                <Lock className="size-3" /> Saved for dispute protection
              </span>
            </div>
            {syncError && <p role="status" className="mt-3 rounded-xl bg-warning-soft px-3 py-2 text-[11px] text-warning-ink">{syncError}</p>}

            <div className="my-4 flex max-h-96 flex-col gap-2.5 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <EmptyState
                  variant="compact"
                  icon={MessageCircle}
                  title="No messages yet"
                  description="Send a message to start the order conversation."
                />
              ) : (
                messages.map((m) => {
                  const mine = m.senderId === currentUserId && m.senderRole !== "system";
                  return (
                    <div
                      key={m.id}
                      className={clsx(
                        "max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed",
                        m.senderRole === "system" && "mx-auto max-w-full bg-surface-2 text-center font-semibold text-muted",
                        m.senderRole !== "system" && !mine && "self-start rounded-bl-sm bg-surface-2 text-txt",
                        mine && "self-end rounded-br-sm bg-primary text-primary-foreground"
                      )}
                    >
                      {m.senderRole !== "system" && (
                        <p className={clsx("mb-0.5 text-[10px] font-extrabold", mine ? "text-white/80" : "text-muted")}>
                          {m.senderName}
                        </p>
                      )}
                      <p>
                        {m.body.startsWith("Instant delivery completed! Your code/credentials are attached")
                          ? "The earlier sample delivery is not a real service deliverable. The seller must submit the completed service for review."
                          : m.body}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {canChat ? (
              <form onSubmit={sendMessage} className="space-y-2 border-t border-line pt-3">
                <p className="text-[11px] text-muted">Keep order messages about the service. Don’t share passwords, recovery codes, or verification codes.</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    maxLength={1500}
                    placeholder="Write a message..."
                    className="h-10 flex-1 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt focus:border-primary focus:bg-surface focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
                  >
                    <Send className="size-3.5" /> Send
                  </button>
                </div>
              </form>
            ) : (
              <p className="border-t border-line pt-3 text-center text-[11px] text-muted">This order is closed. Messages remain available as a record.</p>
            )}
          </section>
        )}

        {/* Review form */}
        {isBuyer && order.status === "completed" && !reviewed && (
          <form onSubmit={submitReview} className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
            <h2 className="text-base font-extrabold text-txt">Leave a verified review</h2>
            <div className="mt-3 flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-1 cursor-pointer"
                  aria-label={`${n} stars`}
                >
                  <Star className={clsx("size-6", n <= rating ? "fill-amber-400 text-amber-400" : "text-line")} />
                </button>
              ))}
            </div>
            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share how delivery went..."
              className="mt-3 w-full rounded-xl border border-line bg-surface-2 p-3 text-sm text-txt focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="mt-3 inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground cursor-pointer"
            >
              Publish review
            </button>
          </form>
        )}
      </div>

      {/* Sidebar summary & actions */}
      <aside className="h-fit space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-soft lg:sticky lg:top-24">
        <h2 className="text-sm font-extrabold text-txt">Order summary</h2>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between text-muted">
            <span>Category</span>
            <span className="font-bold text-txt">{order.listingCategory}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>Quantity</span>
            <span className="font-bold text-txt">{order.quantity}</span>
          </div>
          {isSeller && (
            <div className="flex justify-between text-muted">
              <span>Platform fee</span>
              <span className="font-bold text-txt tabular-nums">−{formatMoney(order.feeCents, currency)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-line pt-2 text-sm font-extrabold text-txt">
            <span>{isSeller ? "Your net payout" : "Total paid"}</span>
            <span className="tabular-nums">
              {formatMoney(isSeller ? order.totalCents - order.feeCents : order.totalCents, currency)}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2 border-t border-line pt-4">
          {canManageDelivery && !isWebsiteTemplate && order.status === "paid" && (
            <div className="space-y-3 border-b border-line pb-4">
              <div>
                <h3 className="text-xs font-extrabold text-txt">Attach website files</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Upload the source ZIP (required) and any PDF setup documents. Up to 5 files and 100 MB total.
                </p>
              </div>
              <form onSubmit={uploadDeliveryFiles} className="space-y-2">
                <input
                  type="file"
                  multiple
                  accept=".zip,.pdf,application/zip,application/pdf"
                  onChange={(event) => setSelectedFiles(Array.from(event.target.files ?? []))}
                  className="block w-full text-[11px] text-muted file:mr-2 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-[11px] file:font-bold file:text-txt"
                />
                {selectedFiles.length > 0 && (
                  <p className="text-[10px] text-muted">{selectedFiles.length} file{selectedFiles.length === 1 ? "" : "s"} selected</p>
                )}
                <button
                  type="submit"
                  disabled={fileBusy || selectedFiles.length === 0}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-2 text-[11px] font-extrabold text-txt hover:border-primary disabled:opacity-50 cursor-pointer"
                >
                  {fileBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                  Upload files
                </button>
              </form>
              {deliveryFiles.length > 0 && (
                <ul className="space-y-1.5">
                  {deliveryFiles.map((file) => (
                    <li key={file.id} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-surface-2 px-2.5 py-2">
                      <span className="min-w-0 truncate text-[11px] font-semibold text-txt">
                        {file.originalName} <span className="font-normal text-muted">· {formatFileSize(file.sizeBytes)}</span>
                      </span>
                      <button
                        type="button"
                        disabled={fileBusy}
                        onClick={() => void removeDeliveryFile(file.id)}
                        aria-label={`Remove ${file.originalName}`}
                        className="grid size-7 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger-ink disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {canManageDelivery && !isWebsiteTemplate && (order.status === "paid" || isLegacySandboxDelivery) && (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={deliveryText}
                onChange={(e) => setDeliveryText(e.target.value)}
                maxLength={1000}
                placeholder="Summarize the completed service, proof, or non-sensitive deliverable..."
                className="w-full rounded-xl border border-line bg-surface-2 p-2.5 text-xs text-txt focus:border-primary focus:outline-none"
              />
              <p className="text-[11px] leading-relaxed text-muted">
                Don’t include passwords, recovery or verification codes, API keys, or login details.
              </p>
              <button
                type="button"
                disabled={
                  busy ||
                  fileBusy ||
                  deliveryText.trim().length < 10 ||
                  (isWebsiteTemplate && !deliveryFiles.some((file) => file.originalName.toLowerCase().endsWith(".zip")))
                }
                onClick={() => runAction("deliver", deliveryText)}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary text-xs font-extrabold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 cursor-pointer"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : "Mark as delivered"}
              </button>
            </div>
          )}

          {isBuyer && !isWebsiteTemplate && order.status === "delivered" && !isLegacySandboxDelivery && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Confirm the service was delivered as described? This releases the held payment to the seller.")) {
                    void runAction("complete");
                  }
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <><CheckCircle2 className="size-4" /> Confirm delivery</>}
              </button>
            </>
          )}

          {isBuyer && (order.status === "paid" || order.status === "delivered") && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("dispute", "Issue with delivery")}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger-soft text-xs font-extrabold text-danger-ink hover:brightness-95 cursor-pointer"
              >
                <AlertTriangle className="size-3.5" /> Open dispute
              </button>
            </>
          )}

          {(isSeller && ["paid", "delivered", "disputed"].includes(order.status)) ||
          (isBuyer && (order.status === "paid" || order.status === "disputed" || isLegacySandboxDelivery)) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (window.confirm("Refund this order in full and return the reserved quantity to stock?")) {
                  void runAction("refund");
                }
              }}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-line bg-surface-2 text-xs font-extrabold text-txt hover:border-danger hover:text-danger cursor-pointer"
            >
              {order.status === "paid" ? "Cancel order and refund" : "Issue full refund"}
            </button>
          ) : null}
        </div>

        <p className="flex items-start gap-2 rounded-2xl bg-surface-2 p-3 text-[11px] leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          Protected by Greenland escrow. Never confirm before verifying your delivered item.
        </p>
      </aside>
    </div>
  );
}
