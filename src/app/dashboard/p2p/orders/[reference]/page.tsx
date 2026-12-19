"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Copy,
  Loader2,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/format";

interface P2pTrade {
  id: string;
  reference: string;
  userId: string;
  merchantId: string | null;
  title: string;
  subtitle: string;
  status: string;
  details: Record<string, unknown>;
  expiresAt: string | null;
  createdAt: string;
  viewerRole: "buyer" | "seller";
  isLegacy: boolean;
}

interface TradeMessage {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
}

const statusText: Record<string, string> = {
  pending: "Awaiting buyer payment",
  processing: "Payment marked as sent",
  delivered: "Crypto marked as sent",
  completed: "Trade completed",
  cancelled: "Trade cancelled",
  disputed: "Trade under dispute",
};

const EMPTY_DETAILS: Record<string, unknown> = {};

function isTerminal(status: string) {
  return ["completed", "cancelled", "refunded"].includes(status);
}

export default function P2pOrderShowPage() {
  const { reference } = useParams<{ reference: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const [order, setOrder] = useState<P2pTrade | null>(null);
  const [messages, setMessages] = useState<TradeMessage[]>([]);
  const [viewerId, setViewerId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [transactionHash, setTransactionHash] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [showDispute, setShowDispute] = useState(false);
  const [now, setNow] = useState(0);

  const loadTrade = useCallback(async () => {
    const [orderResponse, messageResponse] = await Promise.all([
      fetch(`/api/p2p/orders/${encodeURIComponent(reference)}`, { cache: "no-store" }),
      fetch(`/api/p2p/orders/${encodeURIComponent(reference)}/messages`, { cache: "no-store" }),
    ]);
    const orderData = await orderResponse.json();
    const messageData = await messageResponse.json();

    if (!orderResponse.ok) throw new Error(orderData.error || "Could not load this trade.");
    setOrder({
      ...orderData.order,
      viewerRole: orderData.viewerRole,
      isLegacy: Boolean(orderData.isLegacy),
    });
    if (orderData.order.status === "pending") setNow(Date.now());
    if (messageResponse.ok) {
      setMessages(messageData.messages ?? []);
      setViewerId(messageData.viewerId ?? "");
    }
  }, [reference]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        await loadTrade();
      } catch (error) {
        if (active) toast(error instanceof Error ? error.message : "Could not load this trade.", "error");
      } finally {
        if (active) setLoading(false);
      }
    };

    void refresh();
    const timer = window.setInterval(() => {
      if (active) void refresh();
    }, 6000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [loadTrade, toast]);

  const isPending = order?.status === "pending";
  useEffect(() => {
    if (!isPending) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isPending]);

  const details = order?.details ?? EMPTY_DETAILS;
  const isBuyer = order?.viewerRole === "buyer";
  const expiresAt = order?.expiresAt ? new Date(order.expiresAt).getTime() : 0;
  const remainingSeconds = now && expiresAt ? Math.max(0, Math.floor((expiresAt - now) / 1000)) : 0;
  const timeRemaining = `${String(Math.floor(remainingSeconds / 60)).padStart(2, "0")}:${String(remainingSeconds % 60).padStart(2, "0")}`;
  const paymentInstructions = String(details.paymentInstructions ?? "");
  const receiveAddress = String(details.receiveAddress ?? "");
  const txHash = String(details.transactionHash ?? "");
  const canDispute = !order?.isLegacy && ["processing", "delivered"].includes(order?.status ?? "");

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast(`${label} copied.`, "success");
    } catch {
      toast(`Could not copy the ${label.toLowerCase()}.`, "error");
    }
  };

  const act = async (
    action: "mark_paid" | "confirm_payment" | "mark_crypto_sent" | "confirm_received" | "cancel" | "dispute",
    extras: Record<string, string> = {}
  ) => {
    if (!order) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/p2p/orders/${encodeURIComponent(reference)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extras }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.order) setOrder((current) => (current ? { ...current, ...data.order } : current));
        toast(data.error || "Trade action was not accepted.", "error");
        return;
      }
      setOrder((current) => (current ? { ...current, ...data.order } : current));
      setTransactionHash("");
      setDisputeReason("");
      setShowDispute(false);
      toast(`Trade updated: ${statusText[data.order.status] ?? data.order.status}.`, "success");
      router.refresh();
      await loadTrade();
    } catch {
      toast("Could not reach the P2P service. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = messageBody.trim();
    if (!body) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/p2p/orders/${encodeURIComponent(reference)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || "Message was not sent.", "error");
        return;
      }
      setMessages((current) => [...current, data.message]);
      setMessageBody("");
    } catch {
      toast("Could not reach the messaging service.", "error");
    } finally {
      setBusy(false);
    }
  };

  const asset = String(details.asset ?? "");
  const fiatCurrency = String(details.fiatCurrency ?? "");
  const amountSummary = {
    crypto: `${String(details.cryptoAmount ?? "—")} ${asset}`,
    fiat: `${String(details.fiatAmount ?? "—")} ${fiatCurrency}`,
    rate: `${String(details.rate ?? "—")} ${fiatCurrency} / ${asset}`,
  };

  if (loading) return <div className="h-64 animate-pulse rounded-3xl bg-surface-2" />;
  if (!order) return <p className="rounded-3xl border border-line bg-surface p-10 text-center text-sm text-muted">Trade not found.</p>;

  const roleLabel = isBuyer ? "You are the buyer" : "You are the seller";
  const canMessage = !isTerminal(order.status);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/dashboard/p2p" className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-primary">
        <ArrowLeft className="size-3.5" /> Back to P2P
      </Link>

      <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="mono text-xs font-extrabold text-primary">{order.reference}</span>
            <h1 className="mt-1 text-2xl font-extrabold text-txt">{order.title}</h1>
            <p className="mt-1 text-xs text-muted">{roleLabel} · {order.subtitle}</p>
            <p className="mt-1 text-[11px] text-muted">Opened {formatDateTime(order.createdAt)}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-info-soft px-3 py-1.5 text-xs font-extrabold text-info-ink">
            <Clock3 className="size-3.5" /> {statusText[order.status] ?? order.status}
          </span>
        </div>

        <div className="mt-6 grid gap-3 rounded-2xl bg-surface-2 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div><p className="text-[10px] font-bold uppercase text-muted">Fiat amount</p><p className="mt-1 text-sm font-extrabold text-txt">{amountSummary?.fiat}</p></div>
          <div><p className="text-[10px] font-bold uppercase text-muted">Crypto amount</p><p className="mt-1 text-sm font-extrabold text-txt">{amountSummary?.crypto}</p></div>
          <div><p className="text-[10px] font-bold uppercase text-muted">Locked rate</p><p className="mt-1 text-sm font-extrabold text-txt">{amountSummary?.rate}</p></div>
          <div><p className="text-[10px] font-bold uppercase text-muted">Payment method</p><p className="mt-1 text-sm font-extrabold text-txt">{String(details.paymentMethod ?? "—")}</p></div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {paymentInstructions && (
            <div className="rounded-2xl border border-line p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-muted">Seller payment instructions</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-txt">{paymentInstructions}</p>
            </div>
          )}
          {receiveAddress && (
            <div className="rounded-2xl border border-line p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-muted">
                  Buyer receiving address · {String(details.network ?? "network")}
                </p>
                <button
                  type="button"
                  onClick={() => void copyText(receiveAddress, "Wallet address")}
                  aria-label="Copy wallet address"
                  className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-muted hover:text-primary"
                >
                  <Copy className="size-3.5" />
                </button>
              </div>
              <code className="mt-2 block break-all text-xs text-txt">{receiveAddress}</code>
            </div>
          )}
        </div>

        {typeof details.terms === "string" && details.terms.length > 0 && (
          <p className="mt-4 rounded-xl border border-line bg-surface-2 p-3 text-xs leading-relaxed text-muted">
            <strong className="text-txt">Offer terms: </strong>{String(details.terms)}
          </p>
        )}

        {order.status === "pending" && expiresAt > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/30 bg-warning-soft p-3 text-xs text-warning-ink">
            <span>Payment window ends {formatDateTime(order.expiresAt!)}</span>
            <strong className="font-mono tabular-nums">{!now ? "—" : remainingSeconds > 0 ? timeRemaining : "Expired"}</strong>
          </div>
        )}

        {txHash && (
          <div className="mt-4 rounded-xl border border-line bg-surface-2 p-3 text-xs">
            <p className="font-bold text-muted">Seller submitted transaction hash</p>
            <code className="mt-1 block break-all text-txt">{txHash}</code>
            <p className="mt-1 text-[10px] text-muted">This reference is not independently verified by Greenland.</p>
          </div>
        )}

        {order.isLegacy && (
          <div className="mt-5 rounded-xl border border-warning/30 bg-warning-soft p-4 text-xs leading-relaxed text-warning-ink">
            This trade was created by the older P2P preview. It is read-only and has no verified payment or crypto transfer record.
          </div>
        )}

        {!order.isLegacy && (
          <div className="mt-6 flex flex-wrap gap-2">
            {order.status === "pending" && (
              <>
                {isBuyer ? (
                  <button
                    type="button"
                    disabled={busy || remainingSeconds <= 0}
                    onClick={() => void act("mark_paid")}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                    I sent the fiat payment
                  </button>
                ) : (
                  <p className="flex items-center gap-2 rounded-xl bg-surface-2 px-4 py-3 text-xs text-muted">
                    <Clock3 className="size-4" /> Waiting for the buyer to send fiat.
                  </p>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void act("cancel")}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line px-4 text-xs font-bold text-muted hover:text-danger disabled:opacity-60"
                >
                  <XCircle className="size-4" /> Cancel trade
                </button>
              </>
            )}

            {order.status === "processing" && (
              isBuyer ? (
                <p className="flex items-center gap-2 rounded-xl bg-surface-2 px-4 py-3 text-xs text-muted">
                  <Clock3 className="size-4" /> Waiting for the seller to verify fiat and send crypto.
                </p>
              ) : !details.sellerFiatReceivedAt ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void act("confirm_payment")}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  Confirm fiat received
                </button>
              ) : (
                <form
                  className="flex w-full flex-wrap gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void act("mark_crypto_sent", { transactionHash });
                  }}
                >
                  <input
                    required
                    minLength={8}
                    maxLength={128}
                    value={transactionHash}
                    onChange={(event) => setTransactionHash(event.target.value)}
                    placeholder="On-chain transaction hash"
                    className="h-11 min-w-56 flex-1 rounded-xl border border-line bg-surface-2 px-3 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                    I sent the crypto
                  </button>
                </form>
              )
            )}

            {order.status === "delivered" && (
              isBuyer ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void act("confirm_received")}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-success px-5 text-xs font-extrabold text-white disabled:opacity-60"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  I verified and received crypto
                </button>
              ) : (
                <p className="flex items-center gap-2 rounded-xl bg-surface-2 px-4 py-3 text-xs text-muted">
                  <Clock3 className="size-4" /> Waiting for the buyer to verify receipt.
                </p>
              )
            )}

            {canDispute && (
              <button
                type="button"
                onClick={() => setShowDispute((open) => !open)}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-danger/30 px-4 text-xs font-bold text-danger hover:bg-danger-soft"
              >
                <ShieldAlert className="size-4" /> Open a dispute
              </button>
            )}
          </div>
        )}

        {showDispute && (
          <form
            className="mt-4 space-y-2 rounded-2xl border border-danger/25 bg-danger-soft p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void act("dispute", { reason: disputeReason });
            }}
          >
            <label htmlFor="p2p-dispute-reason" className="text-xs font-extrabold text-danger-ink">What went wrong?</label>
            <textarea
              id="p2p-dispute-reason"
              required
              minLength={5}
              maxLength={1000}
              rows={3}
              value={disputeReason}
              onChange={(event) => setDisputeReason(event.target.value)}
              className="w-full rounded-xl border border-danger/25 bg-surface p-3 text-xs text-txt"
            />
            <p className="text-[11px] leading-relaxed text-danger-ink">
              A dispute pauses order actions. Greenland does not custody crypto or automatically reverse external bank or blockchain transfers.
            </p>
            <button type="submit" disabled={busy} className="h-9 rounded-lg bg-danger px-4 text-xs font-bold text-white disabled:opacity-60">
              Submit dispute
            </button>
          </form>
        )}

        {order.status === "disputed" && (
          <div className="mt-5 rounded-2xl border border-warning/30 bg-warning-soft p-4 text-xs leading-relaxed text-warning-ink">
            <p className="font-extrabold">Trade actions are paused.</p>
            <p className="mt-1">{String(details.disputeReason ?? "A participant opened a dispute.")}</p>
            <p className="mt-2">Use the trade messages to coordinate and contact support for manual review. External transfers cannot be reversed by Greenland.</p>
          </div>
        )}

        <p className="mt-5 flex items-start gap-2 border-t border-line pt-4 text-xs leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          Do not mark payment or crypto as received based on screenshots. Greenland records the order but does not independently verify external transfers.
        </p>
      </section>

      {!order.isLegacy && (
        <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-7">
          <div className="flex items-center gap-2">
            <MessageSquare className="size-4 text-primary" />
            <h2 className="text-base font-extrabold text-txt">Trade messages</h2>
          </div>
          <div className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-2xl bg-surface-2 p-4">
            {messages.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">No messages yet. Keep trade communication here.</p>
            ) : messages.map((message) => (
              <div key={message.id} className={`max-w-[85%] rounded-2xl p-3 text-xs ${message.senderId === viewerId ? "ml-auto bg-primary text-primary-foreground" : "bg-surface text-txt"}`}>
                <p className="mb-1 text-[10px] font-extrabold opacity-75">
                  {message.senderId === viewerId ? "You" : message.senderName} · {formatDateTime(message.createdAt)}
                </p>
                <p className="whitespace-pre-wrap break-words">{message.body}</p>
              </div>
            ))}
          </div>
          {canMessage ? (
            <form onSubmit={sendMessage} className="mt-3 flex gap-2">
              <input
                value={messageBody}
                onChange={(event) => setMessageBody(event.target.value)}
                maxLength={2000}
                placeholder="Message the other trader"
                className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface-2 px-3.5 text-xs text-txt"
              />
              <button
                type="submit"
                disabled={busy || !messageBody.trim()}
                className="h-11 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
              >
                Send
              </button>
            </form>
          ) : (
            <p className="mt-3 text-xs text-muted">Messaging is closed for this trade.</p>
          )}
        </section>
      )}
    </div>
  );
}
