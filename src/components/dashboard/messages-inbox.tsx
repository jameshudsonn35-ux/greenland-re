"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  LockKeyhole,
  Loader2,
  MessageCircle,
  PackageCheck,
  Search,
  Send,
} from "lucide-react";
import clsx from "clsx";
import { Avatar } from "@/components/ui/avatar";
import { formatDateTime } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

export interface ConversationThread {
  orderId: string;
  orderNumber: string;
  title: string;
  counterparty: string;
  counterpartyAvatarPicture: string | null;
  counterpartyAvatarColor?: string;
  status: string;
  messages: { id: string; senderId: string; senderRole: string; senderName: string; body: string; createdAt: string }[];
}

function formatThreadDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(value));
}

export function MessagesInbox({
  threads: initialThreads,
  currentUserId,
  heading = "Messages",
}: {
  threads: ConversationThread[];
  currentUserId: string;
  heading?: string;
}) {
  const { toast } = useToast();
  const [threads, setThreads] = useState(initialThreads);
  const [activeId, setActiveId] = useState<string | null>(initialThreads[0]?.orderId ?? null);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const messageListRef = useRef<HTMLDivElement>(null);

  const active = threads.find((thread) => thread.orderId === activeId) ?? null;
  const visibleThreads = threads.filter((thread) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    const lastMessage = thread.messages[thread.messages.length - 1]?.body ?? "";
    return [thread.counterparty, thread.orderNumber, thread.title, lastMessage]
      .some((value) => value.toLowerCase().includes(query));
  });

  useEffect(() => {
    const list = messageListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [activeId, active?.messages.length]);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!active || !text.trim() || sending) return;

    const body = text.trim();
    setSending(true);
    try {
      const response = await fetch(`/api/orders/${active.orderId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || "Failed to send message.", "error");
        return;
      }

      setThreads((current) =>
        current.map((thread) =>
          thread.orderId === active.orderId
            ? { ...thread, messages: [...thread.messages, data.message] }
            : thread,
        ),
      );
      setText("");
    } catch {
      toast("Could not send the message. Please try again.", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">{heading}</h1>
          <p className="mt-1 text-sm text-muted">Order-linked conversations between buyers and sellers.</p>
        </div>
      </header>

      {threads.length === 0 ? (
        <section className="grid min-h-[min(65dvh,30rem)] place-items-center rounded-3xl border border-line bg-surface px-6 py-10 text-center shadow-soft">
          <div className="max-w-sm">
            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-primary-soft text-primary">
              <MessageCircle className="size-7" />
            </span>
            <h2 className="mt-4 text-base font-extrabold text-txt">No conversations yet</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Messages from your order conversations will appear here.
            </p>
            <Link
              href="/dashboard/orders"
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover"
            >
              <PackageCheck className="size-4" /> View my orders
            </Link>
          </div>
        </section>
      ) : (
        <section className="grid h-[calc(100dvh-16rem)] min-h-[20rem] overflow-hidden rounded-3xl border border-line bg-surface shadow-soft sm:h-[calc(100dvh-14rem)] sm:min-h-[30rem] lg:grid-cols-[20rem_minmax(0,1fr)]">
          <aside
            aria-label="Conversations"
            className={clsx(
              "min-h-0 flex-col border-line lg:flex",
              active ? "hidden" : "flex",
              "lg:border-r",
            )}
          >
            <div className="shrink-0 space-y-3 border-b border-line p-3.5">
              <label className="relative block">
                <span className="sr-only">Search conversations</span>
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search conversations..."
                  className="min-h-10 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-xs text-txt outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wide text-muted">Order conversations</span>
                <span className="text-[10px] font-bold tabular-nums text-muted">{visibleThreads.length}</span>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {visibleThreads.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
                    <Search className="size-5" />
                  </span>
                  <p className="mt-3 text-sm font-extrabold text-txt">No conversations found</p>
                  <p className="mx-auto mt-1 max-w-[230px] text-[11px] leading-relaxed text-muted">
                    Try another name, order number, or message.
                  </p>
                </div>
              ) : (
                <ul>
                  {visibleThreads.map((thread) => {
                    const last = thread.messages[thread.messages.length - 1];
                    return (
                      <li key={thread.orderId}>
                        <button
                          type="button"
                          aria-pressed={activeId === thread.orderId}
                          onClick={() => setActiveId(thread.orderId)}
                          className={clsx(
                            "flex w-full items-center gap-2.5 border-b border-line/70 px-3 py-2 text-left transition hover:bg-surface-2 sm:gap-3 sm:px-3.5 sm:py-3.5",
                            activeId === thread.orderId && "bg-primary/5",
                          )}
                        >
                          <Avatar
                            name={thread.counterparty}
                            avatarPicture={thread.counterpartyAvatarPicture}
                            avatarColor={thread.counterpartyAvatarColor}
                            size="sm"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-extrabold text-txt">{thread.counterparty}</span>
                              {last && <time className="shrink-0 text-[10px] text-muted">{formatThreadDate(last.createdAt)}</time>}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] font-semibold text-txt/80">{thread.title}</span>
                            <span className="mt-0.5 block line-clamp-2 break-words text-[11px] leading-snug text-muted sm:line-clamp-1">
                              {last?.body ?? "No messages yet"}
                            </span>
                            <span className="mt-1 hidden truncate text-[10px] font-medium text-muted/80 sm:block">
                              Order #{thread.orderNumber} · {thread.status}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          <section
            aria-label={active ? `Conversation with ${active.counterparty}` : "Conversation"}
            className={clsx(
              "min-h-0 min-w-0 flex-col",
              active ? "flex" : "hidden",
              "lg:flex",
            )}
          >
            {active ? (
              <>
                <header className="flex shrink-0 items-center gap-2.5 border-b border-line px-3 py-3 sm:px-4">
                  <button
                    type="button"
                    onClick={() => setActiveId(null)}
                    className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-surface-2 lg:hidden"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="size-5" />
                  </button>
                  <Avatar
                    name={active.counterparty}
                    avatarPicture={active.counterpartyAvatarPicture}
                    avatarColor={active.counterpartyAvatarColor}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-txt">{active.counterparty}</p>
                    <p className="truncate text-[11px] text-muted">Order #{active.orderNumber} · {active.title}</p>
                  </div>
                  <span className="hidden shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-bold capitalize text-muted sm:inline-flex">
                    {active.status}
                  </span>
                  <Link
                    href={`/dashboard/orders/${active.orderId}`}
                    aria-label={`View order #${active.orderNumber}`}
                    title="View order"
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-2.5 text-xs font-bold text-txt transition hover:border-primary/40 hover:bg-surface sm:px-3"
                  >
                    <ExternalLink className="size-3.5" />
                    <span className="hidden sm:inline">Order</span>
                  </Link>
                </header>

                <div className="flex shrink-0 items-start gap-2 border-b border-line bg-primary-soft/40 px-3 py-2 text-[11px] leading-relaxed text-muted sm:px-4">
                  <LockKeyhole className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span>Keep order communication here. Never send passwords or payment details in chat.</span>
                </div>

                <div
                  ref={messageListRef}
                  className="min-h-0 flex-1 overflow-y-auto bg-background px-3 py-4 sm:px-5"
                  aria-live="polite"
                >
                  {active.messages.length === 0 ? (
                    <div className="grid h-full place-items-center text-center">
                      <div className="max-w-xs px-6">
                        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
                          <MessageCircle className="size-6" />
                        </span>
                        <p className="mt-4 text-sm font-extrabold text-txt">No messages yet</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-muted">Send a friendly reply to start this conversation.</p>
                      </div>
                    </div>
                  ) : (
                    active.messages.map((message) => {
                      const mine = message.senderId === currentUserId && message.senderRole !== "system";
                      if (message.senderRole === "system") {
                        return (
                          <div key={message.id} className="my-3 flex justify-center">
                            <div className="max-w-[85%] rounded-xl border border-line bg-surface px-3 py-2 text-center text-[11px] leading-relaxed text-muted shadow-sm">
                              <p className="whitespace-pre-wrap break-words">{message.body}</p>
                              <time className="mt-1 block text-[9px]">{formatDateTime(message.createdAt)}</time>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={message.id} className={clsx("my-2 flex", mine ? "justify-end" : "justify-start")}>
                          <article
                            className={clsx(
                              "max-w-[min(85%,36rem)] rounded-2xl px-3.5 py-2.5 shadow-sm sm:px-4",
                              mine
                                ? "rounded-br-md bg-primary text-primary-foreground"
                                : "rounded-bl-md border border-line bg-surface text-txt",
                            )}
                          >
                            {!mine && <p className="mb-1 text-[10px] font-extrabold text-primary">{message.senderName}</p>}
                            <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">{message.body}</p>
                            <time className={clsx("mt-1 block text-right text-[9px]", mine ? "text-primary-foreground/70" : "text-muted")}>
                              {formatDateTime(message.createdAt)}
                            </time>
                          </article>
                        </div>
                      );
                    })
                  )}
                </div>

                <form onSubmit={send} className="shrink-0 border-t border-line bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-3.5">
                  <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface-2 p-1.5 transition focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
                    <label className="sr-only" htmlFor="message-reply">Write a reply</label>
                    <input
                      id="message-reply"
                      value={text}
                      onChange={(event) => setText(event.target.value)}
                      placeholder="Write a reply..."
                      disabled={sending}
                      className="h-10 min-w-0 flex-1 bg-transparent px-2 text-sm text-txt outline-none placeholder:text-muted disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={!text.trim() || sending}
                      aria-label={sending ? "Sending message" : "Send message"}
                      className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="grid flex-1 place-items-center px-5 py-8 text-center">
                <div className="max-w-sm">
                  <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
                    <MessageCircle className="size-6" />
                  </span>
                  <h2 className="mt-4 text-sm font-extrabold text-txt">Your messages</h2>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                    Select a conversation to read and reply to your order messages.
                  </p>
                </div>
              </div>
            )}
          </section>
        </section>
      )}
    </div>
  );
}
