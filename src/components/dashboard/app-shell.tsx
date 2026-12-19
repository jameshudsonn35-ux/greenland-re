"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  ChevronDown,
  ChevronRight,
  Gift,
  HelpCircle,
  LogOut,
  Menu,
  MessageCircle,
  PackageCheck,
  Plus,
  Search,
  ShieldCheck,
  Store,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import clsx from "clsx";
import { AppLogo } from "@/components/ui/app-logo";
import { Avatar } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/ui/theme-provider";
import { DynamicIcon } from "@/components/ui/icon";
import { formatMoney, formatRelativeTime } from "@/lib/format";
import { APP_NAV_GROUPS, type AppNavGroup } from "@/lib/app-catalogs";
import type { SessionUser } from "@/lib/auth";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";

export interface ShellNotification {
  id: string;
  category: string;
  title: string;
  body: string;
  url: string;
  isRead: boolean;
  createdAt: string;
}

export function DashboardShell({
  user,
  initialNotifications,
  unreadNotificationsCount,
  unreadMessagesCount,
  children,
}: {
  user: SessionUser;
  initialNotifications: ShellNotification[];
  unreadNotificationsCount: number;
  unreadMessagesCount: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();

  const isSeller = user.role === "seller" || user.role === "admin" || user.sellerPlan !== "none";
  const inBusinessRoute = pathname.startsWith("/dashboard/seller");
  const [workspace, setWorkspace] = useState<"personal" | "business">(
    inBusinessRoute && isSeller ? "business" : "personal"
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [notifs, setNotifs] = useState(initialNotifications);
  const [unreadCount, setUnreadCount] = useState(unreadNotificationsCount);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inBusinessRoute && isSeller) setWorkspace("business");
    else if (!inBusinessRoute && pathname.startsWith("/dashboard")) setWorkspace("personal");
  }, [inBusinessRoute, isSeller, pathname]);

  const groups = useMemo<AppNavGroup[]>(() => {
    const configured = APP_NAV_GROUPS[workspace];
    if (user.role !== "admin") return configured;
    return [
      ...configured,
      {
        title: "Admin",
        icon: "shield-check",
        description: "Catalogue and service controls",
        items: [
          { label: "Boost catalogue", description: "Review and publish provider-backed boost services.", icon: "rocket", href: "/dashboard/admin/boost" },
          { label: "Number earnings", description: "Track number sales, provider costs and gross margin.", icon: "chart-no-axes-combined", href: "/dashboard/admin/numbers" },
        ],
      },
    ];
  }, [user.role, workspace]);

  const isItemActive = (href: string) => {
    if (href === "/dashboard" || href === "/dashboard/seller") return pathname === href;
    if (href === "/dashboard/websites" && pathname.startsWith("/dashboard/websites/request")) return false;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Keep the sidebar focused on the group containing the current route.
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  useEffect(() => {
    setOpenGroups(() => {
      const activeGroup = groups.find((g) => g.items.some((i) => isItemActive(i.href)));
      const next: Record<string, boolean> = {};
      groups.forEach((g) => {
        next[`${workspace}:${g.title}`] = g === activeGroup;
      });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace, pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setDrawerOpen(false);
        setFabOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (searchOpen) window.setTimeout(() => searchInputRef.current?.focus(), 30);
    else setSearchQuery("");
  }, [searchOpen]);

  const allSearchItems = useMemo(() => {
    const list = [
      ...APP_NAV_GROUPS.personal.flatMap((g) => g.items.map((i) => ({ ...i, group: `Personal · ${g.title}` }))),
      ...(isSeller
        ? APP_NAV_GROUPS.business.flatMap((g) => g.items.map((i) => ({ ...i, group: `Business · ${g.title}` })))
        : []),
      ...(user.role === "admin"
        ? [
          { label: "Boost catalogue", description: "Review and publish provider-backed boost services.", icon: "rocket", href: "/dashboard/admin/boost", group: "Admin · Services" },
          { label: "Number earnings", description: "Track number sales, provider costs and gross margin.", icon: "chart-no-axes-combined", href: "/dashboard/admin/numbers", group: "Admin · Services" },
        ]
        : []),
    ];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q)
    );
  }, [isSeller, searchQuery, user.role]);

  const markAllRead = async () => {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (!response.ok) throw new Error("Could not mark notifications as read");
      setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      toast("Could not mark notifications as read", "error");
    }
  };

  const markNotificationRead = async (id: string) => {
    const notification = notifs.find((item) => item.id === id);
    if (!notification || notification.isRead) return;

    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) throw new Error("Could not mark notification as read");
      setNotifs((prev) => prev.map((item) => item.id === id ? { ...item, isRead: true } : item));
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch {
      toast("Could not mark notification as read", "error");
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    toast("Signed out", "info");
    router.push("/");
    router.refresh();
  };

  const switchWorkspace = (next: "personal" | "business") => {
    if (next === "business" && !isSeller) {
      router.push("/dashboard/seller/onboarding");
      setDrawerOpen(false);
      return;
    }
    setWorkspace(next);
    router.push(next === "business" ? "/dashboard/seller" : "/dashboard");
    setDrawerOpen(false);
  };

  const mobileQuickActions =
    workspace === "business"
      ? [
          { label: "Products", href: "/dashboard/seller/products", icon: "boxes" },
          { label: "Customer orders", href: "/dashboard/seller/orders", icon: "package-check" },
          { label: "Messages", href: "/dashboard/seller/conversations", icon: "messages-square" },
          { label: "Business wallet", href: "/dashboard/seller/wallet", icon: "wallet" },
        ]
      : [
          { label: "My orders", href: "/dashboard/orders", icon: "package-check" },
          { label: "Messages", href: "/dashboard/messages", icon: "messages-square" },
          { label: "Wallet", href: "/dashboard/wallet", icon: "wallet" },
          { label: "Support", href: "/dashboard/support", icon: "circle-help" },
        ];

  const renderSidebar = () => (
    <div className="flex h-full flex-col bg-surface">
      {/* Brand header */}
      <div className="flex h-topbar shrink-0 items-center justify-between border-b border-line px-4">
        <AppLogo href="/dashboard" size="md" className="min-w-0 text-txt" />
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="grid size-9 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-txt lg:hidden cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="size-5" />
        </button>
      </div>

      {/* Workspace switcher */}
      <div className="shrink-0 border-b border-line p-3">
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-2 p-1" role="group" aria-label="Choose workspace">
          <button
            type="button"
            onClick={() => switchWorkspace("personal")}
            aria-pressed={workspace === "personal"}
            className={clsx(
              "flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition cursor-pointer",
              workspace === "personal" ? "bg-surface text-primary shadow-soft" : "text-muted hover:text-txt"
            )}
          >
            <UserRound className="size-3.5" />
            Personal
          </button>
          <button
            type="button"
            onClick={() => switchWorkspace("business")}
            aria-pressed={workspace === "business"}
            className={clsx(
              "flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition cursor-pointer",
              workspace === "business" ? "bg-surface text-primary shadow-soft" : "text-muted hover:text-txt"
            )}
          >
            <BriefcaseBusiness className="size-3.5" />
            Business
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
        {/* Exact dark slate-950 sidebar wallet summary card */}
        <section className="rounded-2xl border border-white/10 bg-slate-950 p-3.5 text-white shadow-soft" aria-label="Wallet summary">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-emerald-200/75">
                {workspace === "business" ? "Available earnings" : "Wallet balance"}
              </p>
              <p className="mt-2 text-[1.35rem] font-extrabold leading-none tracking-tight tabular-nums">
                {formatMoney(user.wallet.balanceCents, user.preferredCurrency)}
              </p>
            </div>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-emerald-300">
              <Wallet className="size-[17px]" />
            </span>
          </div>

          {user.wallet.pendingCents > 0 && (
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-white/65">
              <span>{workspace === "business" ? "Pending earnings" : "Pending funds"}</span>
              <span className="font-bold tabular-nums text-white/90">
                {formatMoney(user.wallet.pendingCents, user.preferredCurrency)}
              </span>
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {workspace === "business" ? (
              <>
                <Link
                  href="/dashboard/seller/payouts"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex min-h-8 items-center justify-center rounded-lg bg-primary px-2 text-[10px] font-extrabold text-white transition hover:bg-primary-hover"
                >
                  Request payout
                </Link>
                <Link
                  href="/dashboard/seller/wallet"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex min-h-8 items-center justify-center rounded-lg bg-white/10 px-2 text-[10px] font-extrabold text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  View earnings
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/dashboard/wallet/deposits"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex min-h-8 items-center justify-center rounded-lg bg-primary px-2 text-[10px] font-extrabold text-white transition hover:bg-primary-hover"
                >
                  + Deposit
                </Link>
                <Link
                  href="/dashboard/wallet/withdrawals"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex min-h-8 items-center justify-center rounded-lg bg-white/10 px-2 text-[10px] font-extrabold text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  Withdraw
                </Link>
              </>
            )}
          </div>
        </section>

        {/* Collapsible accordion navigation groups */}
        <nav className="mt-4 space-y-2" aria-label="Workspace navigation">
          {groups.map((group) => {
            const key = `${workspace}:${group.title}`;
            const groupActive = group.items.some((i) => isItemActive(i.href));
            const open = Boolean(openGroups[key]);
            return (
              <section
                key={key}
                className="overflow-hidden rounded-2xl border border-line/70 bg-surface transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setOpenGroups((p) => ({ ...p, [key]: !open }))}
                  aria-expanded={open}
                  className={clsx(
                    "group flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition hover:bg-surface-2 cursor-pointer",
                    groupActive && "bg-surface-2/70"
                  )}
                >
                  <span
                    className={clsx(
                      "grid size-8 shrink-0 place-items-center rounded-xl transition-colors",
                      groupActive
                        ? "bg-primary/10 text-primary"
                        : "bg-surface-2 text-muted group-hover:text-primary"
                    )}
                  >
                    <DynamicIcon name={group.icon} className="size-[16px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-extrabold text-txt">{group.title}</span>
                    <span className="mt-0.5 block truncate text-[10px] leading-snug text-muted">
                      {group.description}
                    </span>
                  </span>
                  {groupActive && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}
                  <ChevronDown
                    className={clsx("size-4 shrink-0 text-muted transition-transform duration-200", open && "rotate-180")}
                  />
                </button>

                {open && (
                  <div className="px-2 pb-2">
                    <div className="ml-3 border-l border-line pl-2">
                      <ul className="space-y-0.5">
                        {group.items.map((item) => {
                          const active = isItemActive(item.href);
                          return (
                            <li key={item.href}>
                              <Link
                                href={item.href}
                                onClick={() => setDrawerOpen(false)}
                                aria-current={active ? "page" : undefined}
                                title={item.description}
                                className={clsx(
                                  "flex min-h-9 items-center gap-2.5 rounded-xl px-2.5 py-1.5 transition",
                                  active
                                    ? "bg-primary/10 text-primary ring-1 ring-primary/15"
                                    : "text-muted hover:bg-surface-2 hover:text-txt"
                                )}
                              >
                                <DynamicIcon name={item.icon} className="size-[15px] shrink-0" />
                                <span className="min-w-0 flex-1 truncate text-xs font-bold">{item.label}</span>
                                {item.badge && (
                                  <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-extrabold text-primary">
                                    {item.badge}
                                  </span>
                                )}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </nav>

        {/* Bottom promo/support card matching Blade sidebar */}
        {!isSeller ? (
          <section className="mt-5 rounded-2xl border border-primary/20 bg-primary/5 p-3.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <Store className="size-4" />
            </span>
            <h2 className="mt-2 text-sm font-extrabold text-txt">Grow with Greenland</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Open a seller workspace to list services, manage orders and receive earnings.
            </p>
            <Link
              href="/dashboard/seller/onboarding"
              onClick={() => setDrawerOpen(false)}
              className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-extrabold text-white transition hover:bg-primary-hover"
            >
              Explore selling <ArrowUpRight className="size-3.5" />
            </Link>
          </section>
        ) : (
          <section className="mt-5 rounded-2xl border border-primary/20 bg-primary/5 p-3.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <MessageCircle className="size-4" />
            </span>
            <h2 className="mt-2 text-sm font-extrabold text-txt">Business support</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Get help with your shop, orders, or payouts from our support team.
            </p>
            <Link
              href="/dashboard/support"
              onClick={() => setDrawerOpen(false)}
              className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-extrabold text-white transition hover:bg-primary-hover"
            >
              Contact support <ArrowUpRight className="size-3.5" />
            </Link>
          </section>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-background text-txt lg:grid lg:grid-cols-[18.5rem_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="hidden border-r border-line lg:sticky lg:top-0 lg:block lg:h-dvh">
        {renderSidebar()}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[min(88vw,19rem)] shadow-lift">
            {renderSidebar()}
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 border-b border-line bg-background/85 px-3 py-2.5 backdrop-blur-xl sm:px-5 lg:px-7">
          <div className="flex min-h-11 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
              className="grid size-10 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-txt lg:hidden cursor-pointer"
            >
              <Menu className="size-5" />
            </button>

            <div className="shrink-0 lg:hidden">
              <AppLogo href="/dashboard" size="sm" className="text-txt" />
            </div>

            {/* Workspace search trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden h-11 min-w-0 max-w-[34rem] flex-1 items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 text-left text-xs font-semibold text-muted shadow-[0_1px_1px_rgba(15,23,42,0.03)] transition hover:border-primary/40 hover:text-txt lg:flex cursor-pointer"
            >
              <Search className="size-[17px] shrink-0" />
              <span>Search your workspace</span>
              <kbd className="ml-auto rounded-lg border border-line bg-surface-2 px-2 py-1 text-[9px] font-extrabold text-muted">
                Ctrl K
              </kbd>
            </button>

            <div className="ml-auto flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search workspace"
                className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-txt lg:hidden cursor-pointer"
              >
                <Search className="size-4" />
              </button>

              {/* Messages indicator */}
              <Link
                href={workspace === "business" ? "/dashboard/seller/conversations" : "/dashboard/messages"}
                aria-label="Messages"
                className="relative grid size-9 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-txt"
              >
                <MessageCircle className="size-4" />
                {unreadMessagesCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary ring-2 ring-background" />
                )}
              </Link>

              {/* Notifications popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  aria-label="Notifications"
                  aria-haspopup="dialog"
                  aria-expanded={notifOpen}
                  className="relative grid size-10 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-txt cursor-pointer"
                >
                  <Bell className="size-[18px]" />
                  {unreadCount > 0 && (
                    <span
                      aria-label={`${unreadCount} unread notifications`}
                      className="absolute right-1 top-1 grid min-h-[17px] min-w-[17px] place-items-center rounded-full border-2 border-surface bg-danger px-1 text-[8px] font-extrabold leading-none text-white"
                    >
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    role="dialog"
                    aria-label="Notifications"
                    className="fixed left-1/2 right-auto top-[calc(var(--topbar-height)+0.75rem)] z-[70] flex max-h-[min(76vh,38rem)] w-[min(92vw,24rem)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-lift sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+0.75rem)] sm:translate-x-0"
                  >
                    <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-3.5">
                      <div>
                        <h2 className="text-sm font-extrabold text-txt">Notifications</h2>
                        <p className="mt-0.5 text-[11px] font-medium text-muted">Updates about your account and activity.</p>
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-extrabold text-primary transition hover:bg-primary/10 cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto p-2">
                      {notifs.length === 0 ? (
                        <EmptyState
                          variant="compact"
                          icon={Bell}
                          title="You're all caught up"
                          description="New updates will appear here."
                        />
                      ) : (
                        notifs.slice(0, 6).map((n) => {
                          const category = n.category.toLowerCase();
                          const NotificationIcon = category === "security"
                            ? ShieldCheck
                            : category === "order"
                              ? PackageCheck
                              : category === "wallet" || category === "payment"
                                ? Wallet
                                : category === "promo"
                                  ? Gift
                                  : category === "message"
                                  ? MessageCircle
                                  : Bell;
                          return (
                            <div
                              key={n.id}
                              className={clsx(
                                "group flex gap-2 rounded-xl p-2.5 transition",
                                !n.isRead ? "bg-primary/5" : "hover:bg-surface-2"
                              )}
                            >
                              <span className={clsx(
                                "grid size-9 shrink-0 place-items-center rounded-xl",
                                !n.isRead ? "bg-primary/10 text-primary" : "bg-surface-2 text-muted"
                              )}>
                                <NotificationIcon className="size-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <Link
                                  href={n.url}
                                  onClick={() => {
                                    setNotifOpen(false);
                                    if (!n.isRead) void markNotificationRead(n.id);
                                  }}
                                  className="block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                                >
                                  <span className="flex items-start justify-between gap-2">
                                    <span className="text-xs font-extrabold text-txt">{n.title}</span>
                                    {!n.isRead && <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                                  </span>
                                  {n.body && <span className="mt-1 block text-[11px] leading-relaxed text-muted">{n.body}</span>}
                                  <span className="mt-1.5 block text-[9px] font-semibold text-muted">
                                    {formatRelativeTime(n.createdAt, new Date())}
                                  </span>
                                </Link>
                                {!n.isRead && (
                                  <button
                                    type="button"
                                    onClick={() => markNotificationRead(n.id)}
                                    className="mt-1 rounded-md py-1 text-[9px] font-extrabold text-primary transition hover:text-primary-hover cursor-pointer"
                                  >
                                    Mark as read
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                    <Link
                      href="/dashboard/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="block border-t border-line bg-surface-2/60 py-2.5 text-center text-xs font-extrabold text-primary hover:underline"
                    >
                      View all notifications
                    </Link>
                  </div>
                )}
              </div>

              <ThemeToggle />

              {/* Profile menu */}
              <div className="relative ml-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  aria-label="Open account menu"
                  className="rounded-full ring-2 ring-transparent transition hover:ring-primary/30 cursor-pointer"
                >
                  <Avatar name={user.name} avatarPicture={user.avatarPicture} avatarColor={user.avatarColor} size="sm" />
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    aria-label="Account menu"
                    className="absolute right-0 top-[calc(100%+0.75rem)] z-[70] max-h-[min(90dvh,42rem)] w-[min(90vw,18rem)] overflow-x-hidden overflow-y-auto rounded-2xl border border-line bg-surface shadow-lift"
                  >
                    <div role="presentation" className="flex items-center gap-3 border-b border-line p-3.5">
                      <Avatar name={user.name} avatarPicture={user.avatarPicture} avatarColor={user.avatarColor} size="md" className="rounded-xl" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-txt">{user.name}</p>
                        <p className="truncate text-[11px] text-muted">{user.email}</p>
                      </div>
                    </div>
                    <div role="presentation" className="border-b border-line p-2.5">
                      <p className="mb-2 px-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-muted">
                        Workspace
                      </p>
                      <div
                        className={clsx(
                          "grid gap-1 rounded-xl bg-surface-2 p-1",
                          isSeller ? "grid-cols-2" : "grid-cols-1"
                        )}
                        role="group"
                        aria-label="Choose workspace"
                      >
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={workspace === "personal"}
                          onClick={() => {
                            switchWorkspace("personal");
                            setProfileOpen(false);
                          }}
                          className={clsx(
                            "flex min-h-9 items-center justify-center gap-2 rounded-lg px-2 text-[10px] font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                            workspace === "personal" ? "bg-surface text-primary shadow-soft" : "text-muted hover:text-txt"
                          )}
                        >
                          <UserRound className="size-3.5" />
                          Personal
                        </button>
                        {isSeller && (
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={workspace === "business"}
                            onClick={() => {
                              switchWorkspace("business");
                              setProfileOpen(false);
                            }}
                            className={clsx(
                              "flex min-h-9 items-center justify-center gap-2 rounded-lg px-2 text-[10px] font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                              workspace === "business" ? "bg-surface text-primary shadow-soft" : "text-muted hover:text-txt"
                            )}
                          >
                            <BriefcaseBusiness className="size-3.5" />
                            Business
                          </button>
                        )}
                      </div>
                    </div>
                    <div role="presentation" className="p-1.5 text-xs font-bold">
                      <Link href="/dashboard/settings" role="menuitem" onClick={() => setProfileOpen(false)} className="flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-muted transition hover:bg-surface-2 hover:text-txt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                        <UserRound className="size-4 text-muted" /> Profile settings
                      </Link>
                      <Link href="/dashboard/wallet" role="menuitem" onClick={() => setProfileOpen(false)} className="flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-muted transition hover:bg-surface-2 hover:text-txt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                        <Wallet className="size-4 text-muted" /> Wallet
                      </Link>
                      <Link href="/dashboard/support" role="menuitem" onClick={() => setProfileOpen(false)} className="flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-muted transition hover:bg-surface-2 hover:text-txt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                        <HelpCircle className="size-4 text-muted" /> Support
                      </Link>
                      <Link href="/" role="menuitem" onClick={() => setProfileOpen(false)} className="flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-muted transition hover:bg-surface-2 hover:text-txt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                        <Store className="size-4 text-muted" /> Public storefront
                      </Link>
                      <div role="separator" className="my-1 h-px bg-line" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={logout}
                        className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-danger transition hover:bg-danger-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/40 cursor-pointer"
                      >
                        <LogOut className="size-4" /> Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Mobile bottom nav with elevated floating + button (exact Greenland design) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 shadow-soft backdrop-blur lg:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center gap-1">
          <Link
            href={workspace === "business" ? "/dashboard/seller" : "/dashboard"}
            className={clsx(
              "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[9px] font-extrabold",
              pathname === "/dashboard" || pathname === "/dashboard/seller" ? "bg-primary/10 text-primary" : "text-muted"
            )}
          >
            <DynamicIcon name="layout-dashboard" className="size-[18px]" />
            Home
          </Link>
          <Link
            href={workspace === "business" ? "/dashboard/seller/products" : "/marketplace"}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[9px] font-extrabold text-muted"
          >
            <DynamicIcon name={workspace === "business" ? "boxes" : "store"} className="size-[18px]" />
            {workspace === "business" ? "Products" : "Market"}
          </Link>

          <div className="relative flex justify-center">
            <button
              type="button"
              onClick={() => setFabOpen((v) => !v)}
              aria-label="Quick actions"
              className="-mt-6 grid size-12 place-items-center rounded-2xl text-white shadow-lg shadow-primary/30 transition active:scale-95 cursor-pointer"
              style={{ background: "linear-gradient(135deg, var(--primary), var(--primary-hover))" }}
            >
              <Plus className={clsx("size-6 transition-transform", fabOpen && "rotate-45")} />
            </button>
            {fabOpen && (
              <>
                <div className="fixed inset-0 z-30 bg-black/30" onClick={() => setFabOpen(false)} />
                <div className="absolute bottom-full left-1/2 z-50 mb-3 w-56 -translate-x-1/2 rounded-2xl border border-line bg-surface p-1.5 shadow-lift">
                  {mobileQuickActions.map((a, idx) => (
                    <Link
                      key={a.href}
                      href={a.href}
                      onClick={() => setFabOpen(false)}
                      className={clsx(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold",
                        idx === 0 ? "bg-primary/10 text-primary" : "text-muted hover:bg-surface-2 hover:text-txt"
                      )}
                    >
                      <DynamicIcon name={a.icon} className="size-4 text-primary" />
                      <span className="flex-1">{a.label}</span>
                      {idx === 0 && <ChevronRight className="size-3.5" />}
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>

          <Link
            href={workspace === "business" ? "/dashboard/seller/orders" : "/dashboard/orders"}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[9px] font-extrabold text-muted"
          >
            <DynamicIcon name="package-check" className="size-[18px]" />
            Orders
          </Link>
          <Link
            href={workspace === "business" ? "/dashboard/seller/wallet" : "/dashboard/wallet"}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[9px] font-extrabold text-muted"
          >
            <DynamicIcon name="wallet" className="size-[18px]" />
            Wallet
          </Link>
        </div>
      </nav>

      {/* Workspace Search Palette */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[10vh] backdrop-blur-xs"
          onClick={() => setSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search workspace"
            className="w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-surface shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Search className="size-4 text-muted" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to any service, hub, or setting..."
                className="w-full bg-transparent text-sm font-medium text-txt outline-none"
              />
              <button type="button" onClick={() => setSearchOpen(false)} className="rounded-lg border border-line px-2 py-0.5 text-[10px] font-bold text-muted">
                ESC
              </button>
            </div>
            <ul className="max-h-[60vh] overflow-y-auto p-2">
              {allSearchItems.map((item) => (
                <li key={`${item.group}-${item.href}`}>
                  <Link
                    href={item.href}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-surface-2"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <DynamicIcon name={item.icon} className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold text-txt">{item.label}</span>
                      <span className="block truncate text-[11px] text-muted">{item.description}</span>
                    </span>
                    <span className="hidden rounded-full bg-surface-2 px-2 py-0.5 text-[9px] font-bold text-muted sm:inline">
                      {item.group}
                    </span>
                  </Link>
                </li>
              ))}
              {allSearchItems.length === 0 && (
                <li>
                  <EmptyState
                    variant="compact"
                    icon={Search}
                    title="No destinations found"
                    description="Try a different search term."
                  />
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
