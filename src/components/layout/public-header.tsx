"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  LayoutDashboard,
  Menu,
  Search,
  X,
} from "lucide-react";
import clsx from "clsx";
import { AppLogo } from "@/components/ui/app-logo";
import { Avatar } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/ui/theme-provider";
import { DynamicIcon } from "@/components/ui/icon";
import { ANNOUNCEMENT, PUBLIC_MENUS, SITE, type NavMenuItem } from "@/lib/greenland-config";

export interface HeaderUser {
  name: string;
  avatarColor: string;
  avatarPicture: string | null;
  role: string;
  balanceLabel: string;
}

type MenuKey = "services" | "business" | "resources" | null;

function MenuItemLink({ item, onSelect }: { item: NavMenuItem; onSelect?: () => void }) {
  const inner = (
    <>
      <span
        className="grid size-10 shrink-0 place-items-center rounded-xl transition-transform duration-200 group-hover:scale-105"
        style={{
          backgroundColor: `color-mix(in srgb, ${item.tone} 14%, var(--surface-2))`,
          color: item.tone,
        }}
      >
        <DynamicIcon name={item.icon} className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm font-bold text-txt">
          <span className="truncate">{item.label}</span>
          {item.soon && (
            <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[10px] font-extrabold text-muted">
              Soon
            </span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted">{item.description}</span>
      </span>
    </>
  );

  if (!item.url || item.soon) {
    return (
      <div className="flex items-center gap-3 rounded-2xl p-2.5 opacity-60">
        {inner}
      </div>
    );
  }

  return (
    <Link
      href={item.url}
      onClick={onSelect}
      className="group flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-surface-2"
    >
      {inner}
    </Link>
  );
}

export function PublicHeader({ user }: { user: HeaderUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem(`gl.announcement.${ANNOUNCEMENT.id}`) === "1";
      setAnnouncementVisible(!dismissed);
    } catch {
      setAnnouncementVisible(true);
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpenMenu(null);
        setSearchOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 30);
    } else {
      setSearchQuery("");
    }
  }, [searchOpen]);

  useEffect(() => {
    setOpenMenu(null);
    setDrawerOpen(false);
  }, [pathname]);

  const dismissAnnouncement = () => {
    setAnnouncementVisible(false);
    try {
      localStorage.setItem(`gl.announcement.${ANNOUNCEMENT.id}`, "1");
    } catch {
      // ignore
    }
  };

  const searchItems = useMemo(() => {
    const all: { group: string; label: string; description: string; url: string; icon: string; tone: string }[] = [
      ...PUBLIC_MENUS.services.items
        .filter((i): i is NavMenuItem & { url: string } => Boolean(i.url))
        .map((i) => ({ group: "Services", ...i })),
      ...PUBLIC_MENUS.business.items
        .filter((i): i is NavMenuItem & { url: string } => Boolean(i.url))
        .map((i) => ({ group: "For business", ...i })),
      ...PUBLIC_MENUS.resources.items
        .filter((i): i is NavMenuItem & { url: string } => Boolean(i.url))
        .map((i) => ({ group: "Resources", ...i })),
      { group: "Pages", label: "Marketplace", description: "Browse all live listings from verified sellers", url: "/marketplace", icon: "shopping-bag", tone: "var(--primary)" },
      { group: "Pages", label: "Crypto P2P", description: "Preview of verified person-to-person trading", url: "/crypto-p2p", icon: "arrow-left-right", tone: "var(--success)" },
      { group: "Pages", label: "Dashboard", description: "Your wallet, orders and saved items", url: "/dashboard", icon: "layout-dashboard", tone: "var(--info)" },
    ];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const isActive = (prefix: string) =>
    pathname === prefix || pathname.startsWith(`${prefix}/`);

  const navBtnClass = (active: boolean) =>
    clsx(
      "inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-sm font-bold transition cursor-pointer",
      active ? "bg-primary-soft text-primary-ink" : "text-muted hover:bg-surface-2 hover:text-txt"
    );

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-primary-foreground"
      >
        Skip to content
      </a>

      {announcementVisible && (
        <div className="relative bg-primary-deep px-12 py-2 text-center text-xs font-semibold text-white/90 sm:text-sm">
          <p>
            {ANNOUNCEMENT.message}
            <Link
              href={ANNOUNCEMENT.linkUrl}
              className="ml-1.5 font-extrabold text-white underline underline-offset-4 hover:text-white/85"
            >
              {ANNOUNCEMENT.linkLabel}
            </Link>
          </p>
          {ANNOUNCEMENT.dismissible && (
            <button
              type="button"
              onClick={dismissAnnouncement}
              aria-label="Dismiss announcement"
              className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-white/80 transition hover:bg-white/15 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}

      <div
        ref={headerRef}
        onMouseLeave={() => setOpenMenu(null)}
        className="sticky top-0 z-40 px-3 pt-3 sm:px-5 lg:px-7"
      >
        <header className="relative mx-auto max-w-content">
          <div
            className={clsx(
              "flex h-14 items-center gap-2 rounded-2xl border border-line bg-surface/85 pl-4 pr-2 backdrop-blur-xl transition-shadow lg:h-topbar lg:pr-3",
              scrolled && "shadow-lift"
            )}
          >
            <AppLogo href="/" name={SITE.name} className="mr-2 text-txt" />

            {/* Desktop navigation */}
            <nav aria-label="Main" className="hidden min-w-0 flex-1 lg:block">
              <ul className="flex items-center gap-0.5">
                <li onMouseEnter={() => setOpenMenu("services")}>
                  <button
                    type="button"
                    aria-expanded={openMenu === "services"}
                    onClick={() => setOpenMenu(openMenu === "services" ? null : "services")}
                    className={navBtnClass(isActive("/services") || openMenu === "services")}
                  >
                    Services
                    <ChevronDown
                      className={clsx("size-4 transition-transform", openMenu === "services" && "rotate-180")}
                    />
                  </button>
                </li>
                <li onMouseEnter={() => setOpenMenu(null)}>
                  <Link href="/marketplace" className={navBtnClass(isActive("/marketplace"))}>
                    Marketplace
                  </Link>
                </li>
                <li onMouseEnter={() => setOpenMenu(null)}>
                  <Link href="/crypto-p2p" className={navBtnClass(isActive("/crypto-p2p"))}>
                    Crypto P2P
                    <span className="rounded-full bg-primary px-1.5 py-0.5 text-[0.6rem] font-extrabold text-primary-foreground">
                      Preview
                    </span>
                  </Link>
                </li>
                <li className="relative" onMouseEnter={() => setOpenMenu("business")}>
                  <button
                    type="button"
                    aria-expanded={openMenu === "business"}
                    onClick={() => setOpenMenu(openMenu === "business" ? null : "business")}
                    className={navBtnClass(isActive("/business") || isActive("/pricing") || openMenu === "business")}
                  >
                    For business
                    <ChevronDown
                      className={clsx("size-4 transition-transform", openMenu === "business" && "rotate-180")}
                    />
                  </button>

                  {openMenu === "business" && (
                    <div className="absolute left-0 top-full z-20 w-[24rem] pt-2">
                      <div className="rounded-3xl border border-line bg-surface p-2 shadow-lift">
                        <ul className="grid gap-0.5">
                          {PUBLIC_MENUS.business.items.map((item) => (
                            <li key={item.label}>
                              <MenuItemLink item={item} onSelect={() => setOpenMenu(null)} />
                            </li>
                          ))}
                        </ul>
                        <div className="mt-2 flex items-center justify-between rounded-2xl bg-surface-2 px-3.5 py-2.5 text-xs">
                          <span className="font-semibold text-muted">{PUBLIC_MENUS.business.cta.text}</span>
                          <Link
                            href={PUBLIC_MENUS.business.cta.url}
                            onClick={() => setOpenMenu(null)}
                            className="inline-flex items-center gap-1 font-extrabold text-primary hover:underline"
                          >
                            {PUBLIC_MENUS.business.cta.label}
                            <ArrowRight className="size-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </li>
                <li className="relative" onMouseEnter={() => setOpenMenu("resources")}>
                  <button
                    type="button"
                    aria-expanded={openMenu === "resources"}
                    onClick={() => setOpenMenu(openMenu === "resources" ? null : "resources")}
                    className={navBtnClass(
                      isActive("/help") || isActive("/safety") || isActive("/status") || isActive("/legal") || openMenu === "resources"
                    )}
                  >
                    Resources
                    <ChevronDown
                      className={clsx("size-4 transition-transform", openMenu === "resources" && "rotate-180")}
                    />
                  </button>

                  {openMenu === "resources" && (
                    <div className="absolute left-0 top-full z-20 w-[23rem] pt-2">
                      <div className="rounded-3xl border border-line bg-surface p-2 shadow-lift">
                        <ul className="grid gap-0.5">
                          {PUBLIC_MENUS.resources.items.map((item) => (
                            <li key={item.label}>
                              <MenuItemLink item={item} onSelect={() => setOpenMenu(null)} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </li>
              </ul>
            </nav>

            {/* Right controls */}
            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search Greenland"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface-2/80 px-2.5 text-xs font-semibold text-muted transition hover:border-primary/40 hover:text-txt sm:px-3 cursor-pointer"
              >
                <Search className="size-3.5" />
                <span className="hidden xl:inline">Search</span>
                <kbd className="hidden rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px] font-bold text-muted xl:inline">
                  ⌘K
                </kbd>
              </button>

              <ThemeToggle />

              {user ? (
                <Link
                  href="/dashboard"
                  className="hidden items-center gap-2 rounded-xl border border-line bg-surface-2/70 py-1 pl-1.5 pr-3 text-xs font-bold text-txt transition hover:border-primary/40 hover:bg-primary-soft sm:inline-flex"
                >
                  <Avatar name={user.name} avatarPicture={user.avatarPicture} avatarColor={user.avatarColor} size="xs" className="rounded-lg" />
                  <span className="hidden md:inline">{user.balanceLabel}</span>
                  <LayoutDashboard className="size-3.5 text-muted" />
                </Link>
              ) : (
                <div className="hidden items-center gap-1.5 sm:flex">
                  <Link
                    href="/login"
                    className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-xl px-3.5 text-sm font-bold text-txt transition hover:bg-surface-2"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary-hover"
                  >
                    Get started
                  </Link>
                </div>
              )}

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className="grid size-9 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-txt lg:hidden cursor-pointer"
              >
                <Menu className="size-5" />
              </button>
            </div>
          </div>

          {/* Mega menu: Services */}
          {openMenu === "services" && (
            <div className="absolute inset-x-0 top-full z-20 hidden pt-2 lg:block">
              <div className="grid gap-4 rounded-3xl border border-line bg-surface p-4 shadow-lift lg:grid-cols-[minmax(0,1fr)_18rem]">
                <ul className="grid content-start gap-0.5 sm:grid-cols-2 xl:grid-cols-3">
                  {PUBLIC_MENUS.services.items.map((item) => (
                    <li key={item.label}>
                      <MenuItemLink item={item} onSelect={() => setOpenMenu(null)} />
                    </li>
                  ))}
                </ul>

                <aside className="relative flex flex-col gap-3 overflow-hidden rounded-3xl bg-primary-deep p-5 text-white">
                  <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-white/10 blur-2xl" />
                  <span className="self-start rounded-full bg-white/15 px-2.5 py-1 text-[0.65rem] font-extrabold">
                    {PUBLIC_MENUS.services.feature.chip}
                  </span>
                  <span className="grid size-11 place-items-center rounded-xl bg-white/10">
                    <DynamicIcon name={PUBLIC_MENUS.services.feature.icon} className="size-5" />
                  </span>
                  <p className="text-lg font-extrabold leading-tight tracking-tight">
                    {PUBLIC_MENUS.services.feature.title}
                  </p>
                  <p className="text-sm leading-relaxed text-white/75">
                    {PUBLIC_MENUS.services.feature.body}
                  </p>
                  <Link
                    href={PUBLIC_MENUS.services.feature.url}
                    onClick={() => setOpenMenu(null)}
                    className="mt-auto inline-flex h-10 items-center justify-center rounded-xl bg-white px-4 text-sm font-bold text-primary-deep transition hover:bg-white/90"
                  >
                    {PUBLIC_MENUS.services.feature.ctaLabel}
                  </Link>
                </aside>

                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line px-2.5 pt-3 text-xs font-semibold text-muted lg:col-span-full">
                  <span>{PUBLIC_MENUS.services.footerIntro}</span>
                  <div className="flex flex-wrap items-center gap-4">
                    {PUBLIC_MENUS.services.footer.map((link) => (
                      <Link
                        key={link.url}
                        href={link.url}
                        onClick={() => setOpenMenu(null)}
                        className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
                      >
                        {link.label}
                        <ArrowRight className="size-3" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </header>
      </div>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col overflow-y-auto bg-surface p-5 shadow-lift">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <AppLogo href="/" name={SITE.name} className="text-txt" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-txt"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-5">
              <div className="grid gap-1">
                <Link
                  href="/marketplace"
                  className="rounded-xl px-3 py-2.5 text-sm font-bold text-txt hover:bg-surface-2"
                >
                  Marketplace
                </Link>
                <Link
                  href="/crypto-p2p"
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-bold text-txt hover:bg-surface-2"
                >
                  Crypto P2P
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold text-primary-foreground">
                    Preview
                  </span>
                </Link>
                <Link
                  href="/business"
                  className="rounded-xl px-3 py-2.5 text-sm font-bold text-txt hover:bg-surface-2"
                >
                  For business
                </Link>
                <Link
                  href="/pricing"
                  className="rounded-xl px-3 py-2.5 text-sm font-bold text-txt hover:bg-surface-2"
                >
                  Pricing
                </Link>
              </div>

              <div>
                <p className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-muted">
                  Services
                </p>
                <ul className="mt-2 grid gap-0.5">
                  {PUBLIC_MENUS.services.items.map((item) => (
                    <li key={item.label}>
                      <MenuItemLink item={item} onSelect={() => setDrawerOpen(false)} />
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-muted">
                  Resources
                </p>
                <ul className="mt-2 grid gap-0.5">
                  {PUBLIC_MENUS.resources.items.map((item) => (
                    <li key={item.label}>
                      <MenuItemLink item={item} onSelect={() => setDrawerOpen(false)} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-auto border-t border-line pt-4">
              {user ? (
                <Link
                  href="/dashboard"
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground"
                >
                  <LayoutDashboard className="size-4" />
                  Open Dashboard ({user.balanceLabel})
                </Link>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-line text-sm font-bold text-txt"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground"
                  >
                    Get started
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Command Search Palette (Cmd/Ctrl + K) */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[12vh] backdrop-blur-xs"
          onClick={() => setSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search Greenland"
            className="w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-surface shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Search className="size-4.5 shrink-0 text-muted" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchQuery.trim()) {
                    setSearchOpen(false);
                    router.push(`/marketplace?q=${encodeURIComponent(searchQuery.trim())}`);
                  }
                }}
                placeholder="Search services, listings, pages..."
                className="w-full bg-transparent text-sm font-medium text-txt outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-lg border border-line px-2 py-0.5 text-[10px] font-bold text-muted hover:text-txt"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2">
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    const q = searchQuery.trim();
                    setSearchOpen(false);
                    router.push(`/marketplace?q=${encodeURIComponent(q)}`);
                  }}
                  className="mb-1 flex w-full items-center justify-between rounded-2xl bg-primary-soft px-3.5 py-2.5 text-left text-sm font-bold text-primary-ink transition hover:brightness-95 cursor-pointer"
                >
                  <span>Search marketplace for &ldquo;{searchQuery.trim()}&rdquo;</span>
                  <ArrowRight className="size-4" />
                </button>
              )}

              {searchItems.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted">No matching pages or services.</p>
              ) : (
                <ul className="grid gap-0.5">
                  {searchItems.map((item) => (
                    <li key={`${item.group}-${item.label}`}>
                      <Link
                        href={item.url}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-surface-2"
                      >
                        <span
                          className="grid size-9 shrink-0 place-items-center rounded-xl"
                          style={{
                            backgroundColor: `color-mix(in srgb, ${item.tone} 14%, var(--surface-2))`,
                            color: item.tone,
                          }}
                        >
                          <DynamicIcon name={item.icon} className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-txt">{item.label}</span>
                          <span className="block truncate text-xs text-muted">{item.description}</span>
                        </span>
                        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-muted">
                          {item.group}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
