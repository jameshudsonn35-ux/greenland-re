"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Loader2,
  Megaphone,
  MessageCircle,
  ShieldAlert,
  ShoppingBag,
  Store,
  Trash2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import clsx from "clsx";
import { ConfirmationModal } from "@/components/ui/confirmation-modal";
import { EmptyState } from "@/components/dashboard/empty-state";
import { formatDateTime } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface Notif {
  id: string;
  category: string;
  title: string;
  body: string;
  url: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationCategory {
  id: string;
  label: string;
}

const categories: NotificationCategory[] = [
  { id: "order", label: "Orders" },
  { id: "wallet", label: "Wallet" },
  { id: "messages", label: "Messages" },
  { id: "merchant", label: "Seller" },
  { id: "security", label: "Security" },
  { id: "promo", label: "Promotions" },
];

const categoryPresentation: Record<string, { label: string; Icon: LucideIcon; tone: string }> = {
  order: { label: "Orders", Icon: ShoppingBag, tone: "bg-info-soft text-info-ink" },
  orders: { label: "Orders", Icon: ShoppingBag, tone: "bg-info-soft text-info-ink" },
  wallet: { label: "Wallet", Icon: Wallet, tone: "bg-success-soft text-success-ink" },
  message: { label: "Messages", Icon: MessageCircle, tone: "bg-primary-soft text-primary-ink" },
  messages: { label: "Messages", Icon: MessageCircle, tone: "bg-primary-soft text-primary-ink" },
  merchant: { label: "Seller", Icon: Store, tone: "bg-chart-3/15 text-chart-3" },
  security: { label: "Security", Icon: ShieldAlert, tone: "bg-danger-soft text-danger-ink" },
  promo: { label: "Promotions", Icon: Megaphone, tone: "bg-warning-soft text-warning-ink" },
  promotions: { label: "Promotions", Icon: Megaphone, tone: "bg-warning-soft text-warning-ink" },
  general: { label: "General", Icon: Bell, tone: "bg-surface-2 text-muted" },
};

type PendingAction = { type: "delete"; id: string } | { type: "clear" };

function getCategory(category: string) {
  return categoryPresentation[category.toLowerCase()] ?? {
    label: category.charAt(0).toUpperCase() + category.slice(1),
    Icon: Bell,
    tone: "bg-surface-2 text-muted",
  };
}

function normalizeCategory(category: string) {
  const normalized = category.toLowerCase();
  return ({ orders: "order", message: "messages", promotions: "promo" } as Record<string, string>)[normalized] ?? normalized;
}

async function requestNotifications(): Promise<Notif[]> {
  const response = await fetch("/api/notifications");
  if (!response.ok) throw new Error("Could not load notifications.");
  const data: { notifications?: Notif[] } = await response.json();
  if (!Array.isArray(data.notifications)) throw new Error("The notifications response was invalid.");
  return data.notifications;
}

export default function NotificationsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Notif[]>([]);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [markingAll, setMarkingAll] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      setItems(await requestNotifications());
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    requestNotifications()
      .then((notifications) => {
        if (active) {
          setItems(notifications);
          setLoadError("");
        }
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : "Could not load notifications.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const unreadCount = useMemo(() => items.filter((item) => !item.isRead).length, [items]);
  const filtered = useMemo(
    () => items.filter((item) => (filter !== "unread" || !item.isRead) && (!category || normalizeCategory(item.category) === category)),
    [items, filter, category],
  );

  const retryLoad = () => {
    setLoading(true);
    void loadNotifications();
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (!response.ok) throw new Error("Could not mark notifications as read.");
      setItems((previous) => previous.map((item) => ({ ...item, isRead: true })));
      toast("All notifications marked as read", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not mark notifications as read.", "error");
    } finally {
      setMarkingAll(false);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) throw new Error("Could not mark this notification as read.");
      setItems((previous) => previous.map((item) => item.id === id ? { ...item, isRead: true } : item));
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not mark this notification as read.", "error");
    }
  };

  const confirmAction = async () => {
    if (!pendingAction) return;
    setActionBusy(true);
    try {
      const url = pendingAction.type === "delete"
        ? `/api/notifications?id=${encodeURIComponent(pendingAction.id)}`
        : "/api/notifications";
      const response = await fetch(url, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete notifications.");

      if (pendingAction.type === "delete") {
        setItems((previous) => previous.filter((item) => item.id !== pendingAction.id));
        toast("Notification deleted", "success");
      } else {
        setItems([]);
        toast("All notifications cleared", "success");
      }
      setPendingAction(null);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not delete notifications.", "error");
    } finally {
      setActionBusy(false);
    }
  };

  const selectedNotification = pendingAction?.type === "delete"
    ? items.find((item) => item.id === pendingAction.id)
    : null;
  const clearAll = pendingAction?.type === "clear";

  return (
    <div className="mx-auto max-w-4xl space-y-6 lg:space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-ink ring-8 ring-primary/5">
            <Bell className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-txt sm:text-2xl">Notifications</h1>
            <p className="mt-1 text-sm text-muted">
              {unreadCount > 0 && <><span className="font-bold text-primary">{unreadCount} unread</span><span className="mx-1.5 opacity-40" aria-hidden="true">·</span></>}
              Everything about your account, in one place.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAll()}
              disabled={markingAll || loading}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {markingAll ? <Loader2 className="size-4 animate-spin" /> : <CheckCheck className="size-4" />}
              {markingAll ? "Marking read…" : "Mark all read"}
            </button>
          )}
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => setPendingAction({ type: "clear" })}
              disabled={loading || actionBusy}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-danger/25 bg-danger-soft/50 px-4 text-xs font-extrabold text-danger transition hover:bg-danger-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 className="size-4" />
              Clear all
            </button>
          )}
        </div>
      </header>

      <div className="space-y-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface-2 p-1" role="group" aria-label="Notification status">
          {(["all", "unread"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={clsx(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold capitalize transition",
                filter === value ? "bg-surface text-txt shadow-sm" : "text-muted hover:text-txt",
              )}
            >
              {value}
              {value === "unread" && unreadCount > 0 && (
                <span className="grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="no-scrollbar -mx-1 overflow-x-auto px-1">
          <div className="flex w-max items-center gap-2" role="group" aria-label="Notification category">
            {[{ id: "", label: "All types" }, ...categories].map((option) => (
              <button
                key={option.id || "all"}
                type="button"
                aria-pressed={category === option.id}
                onClick={() => setCategory(option.id)}
                className={clsx(
                  "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                  category === option.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-line bg-surface text-muted hover:border-primary hover:text-txt",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section aria-label="Notifications" aria-busy={loading} className="transition-opacity duration-200">
        {loading ? (
          <div className="flex min-h-56 flex-col items-center justify-center rounded-2xl border border-line bg-surface text-center">
            <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-muted">Loading notifications…</p>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-danger/25 bg-danger-soft/30 px-5 py-10 text-center">
            <p role="alert" className="text-sm font-bold text-danger-ink">{loadError}</p>
            <button
              type="button"
              onClick={retryLoad}
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-xs font-extrabold text-txt transition hover:bg-surface-2"
            >
              Try again
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface">
            <EmptyState
              variant="inline"
              icon={BellOff}
              title={filter === "unread"
                ? category ? `No unread ${getCategory(category).label.toLowerCase()} notifications` : "You’re all caught up"
                : category ? `No ${getCategory(category).label.toLowerCase()} notifications` : "No notifications yet"}
              description={filter === "unread"
                ? category ? "There are no unread notifications in this category." : "There are no unread notifications."
                : category
                  ? "Try another category or show everything."
                  : "We’ll let you know when something happens on your account."}
              action={(filter === "unread" || category) ? {
                label: "Show all notifications",
                onClick: () => {
                  setFilter("all");
                  setCategory("");
                },
              } : undefined}
            />
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {filtered.map((item) => {
              const { label, Icon, tone } = getCategory(item.category);
              const content = (
                <>
                  <div className="flex items-center gap-2">
                    <h2 className={clsx("truncate text-sm font-semibold", item.url && "group-hover:text-primary-ink", item.isRead ? "text-txt" : "font-extrabold text-txt")}>
                      {item.title}
                    </h2>
                    {!item.isRead && <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                  </div>
                  {item.body && <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-muted">{item.body}</p>}
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-medium text-muted">
                    <span>{label}</span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                  </p>
                </>
              );

              return (
                <li
                  key={item.id}
                  className={clsx(
                    "group relative flex items-start gap-3.5 px-4 py-4 transition-colors hover:bg-surface-2/60 sm:px-5",
                    !item.isRead && "bg-primary-soft/40",
                  )}
                >
                  <span className={clsx("grid size-10 shrink-0 place-items-center rounded-xl", tone)} aria-hidden="true">
                    <Icon className="size-5" />
                  </span>
                  {item.url ? (
                    <Link
                      href={item.url}
                      onClick={() => {
                        if (!item.isRead) void markAsRead(item.id);
                      }}
                      className="min-w-0 flex-1"
                    >
                      {content}
                    </Link>
                  ) : (
                    <div className="min-w-0 flex-1">{content}</div>
                  )}
                  <div className="flex shrink-0 items-center gap-1 sm:opacity-0 sm:transition-opacity sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => void markAsRead(item.id)}
                        title="Mark as read"
                        aria-label={`Mark ${item.title} as read`}
                        className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-primary-soft hover:text-primary-ink"
                      >
                        <Check className="size-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPendingAction({ type: "delete", id: item.id })}
                      title="Delete notification"
                      aria-label={`Delete ${item.title}`}
                      className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-danger-soft hover:text-danger-ink"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmationModal
        open={pendingAction !== null}
        title={clearAll ? "Clear all notifications?" : "Delete notification?"}
        description={(
          <div className="space-y-3">
            <p>
              {clearAll
                ? "This will permanently remove all notifications from your account. This cannot be undone."
                : "This notification will be permanently removed from your account. This cannot be undone."}
            </p>
            {selectedNotification && (
              <p className="rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-xs font-bold text-txt">
                {selectedNotification.title}
              </p>
            )}
          </div>
        )}
        confirmLabel={clearAll ? "Clear all" : "Delete"}
        cancelLabel="Cancel"
        busyLabel={clearAll ? "Clearing…" : "Deleting…"}
        variant="danger"
        busy={actionBusy}
        icon={Trash2}
        onConfirm={confirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
