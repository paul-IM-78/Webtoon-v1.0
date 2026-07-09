"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search,
  Globe,
  Wallet,
  User,
  Menu,
  X,
  ChevronDown,
  Coins,
} from "lucide-react";
import { localeOptions } from "@/i18n/messages";
import { useI18n } from "@/i18n/I18nProvider";
import { canAccessPage } from "@/lib/auth";
import { useAuthSession } from "@/hooks/useAuthSession";

interface GNBProps {
  isLoggedIn?: boolean;
  ktnBalance?: number;
}

export default function GlobalNavigationBar({
  isLoggedIn = false,
  ktnBalance = 150,
}: GNBProps) {
  const { locale, setLocale, t } = useI18n();
  const { session, isAuthenticated } = useAuthSession();
  const pathname = usePathname();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const effectiveIsLoggedIn = isLoggedIn || isAuthenticated;
  const effectiveBalance = Number(session?.user.ktnBalance ?? ktnBalance);
  const selectedLang =
    localeOptions.find((option) => option.code === locale) ?? localeOptions[0];
  const navItems = useMemo(
    () => [
      { label: t("nav.popular"), href: "/webtoons?sort=popular" },
      { label: t("nav.new"), href: "/webtoons?sort=new" },
      { label: t("nav.genre"), href: "/webtoons" },
      { label: t("nav.pricing"), href: "/wallet" },
    ],
    [t],
  );
  const roleNavItems = useMemo(
    () => [
      ...(effectiveIsLoggedIn
        ? [{ label: t("nav.dashboard"), href: "/dashboard" }]
        : []),
      ...(canAccessPage(session, "artistWorkbench")
        ? [{ label: "Artist Studio", href: "/artist/workbench" }]
        : []),
      ...(canAccessPage(session, "agencyWorkbench")
        ? [{ label: "Agency Studio", href: "/agency/workbench" }]
        : []),
      ...(canAccessPage(session, "settlement")
        ? [{ label: t("nav.settlement"), href: "/settlement" }]
        : []),
      ...(canAccessPage(session, "adminOps")
        ? [
            { label: t("nav.ops"), href: "/admin/ops" },
            {
              label: "Publication Review",
              href: "/admin/publication-requests",
            },
          ]
        : []),
    ],
    [effectiveIsLoggedIn, session, t],
  );
  const allNavItems = useMemo(
    () => [...navItems, ...roleNavItems],
    [navItems, roleNavItems],
  );

  const scrollToSearchPanel = () => {
    const panel = document.getElementById("search-panel");
    const input = document.getElementById("search-input");
    if (panel) {
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => input?.focus(), 400);
    }
  };

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen((current) => !current);
    setIsLangOpen(false);
    setIsSearchOpen(false);
  };

  const toggleSearch = () => {
    setIsSearchOpen((current) => !current);
    setIsMobileMenuOpen(false);
    setIsLangOpen(false);
  };

  const toggleLanguageMenu = () => {
    setIsLangOpen((current) => !current);
    setIsMobileMenuOpen(false);
  };

  const closeOverlays = () => {
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
    setIsLangOpen(false);
  };

  const scheduleCloseOverlays = () => {
    window.setTimeout(closeOverlays, 0);
  };

  const isActiveHref = (href: string) => {
    const [path] = href.split("?");
    if (path === "/") return pathname === "/";
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-b border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-muted transition hover:border-white/20 hover:text-foreground"
              onClick={toggleMobileMenu}
              aria-label="Menu"
              aria-controls="mobile-gnb"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>

            <Link
              href="/"
              className="flex items-center gap-2 group"
              onClick={scheduleCloseOverlays}
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                <span className="text-white font-black text-sm">K</span>
              </div>
              <span className="text-lg font-extrabold tracking-tight">
                <span className="text-primary">K-</span>
                <span className="text-foreground">TOON</span>
              </span>
            </Link>

            <nav className="hidden lg:flex items-center ml-8 gap-6">
              {allNavItems.map((item) => (
                <Link
                  key={`${item.href}-${item.label}`}
                  href={item.href}
                  aria-current={isActiveHref(item.href) ? "page" : undefined}
                  className={`relative text-sm font-medium transition-colors group ${
                    isActiveHref(item.href)
                      ? "text-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute -bottom-1 left-0 h-0.5 bg-primary transition-all duration-300 ${
                      isActiveHref(item.href) ? "w-full" : "w-0 group-hover:w-full"
                    }`}
                  />
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`${
                isSearchOpen
                  ? "w-48 sm:w-64 opacity-100"
                  : "w-0 opacity-0 lg:w-56 lg:opacity-100"
              } transition-all duration-300 overflow-hidden`}
            >
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                <input
                  type="text"
                  placeholder={t("nav.searchPlaceholder")}
                  onFocus={scrollToSearchPanel}
                  readOnly
                  className="w-full pl-9 pr-4 py-2 bg-surface border border-white/5 rounded-full text-sm text-foreground placeholder:text-muted/60 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all cursor-pointer"
                />
              </div>
            </div>

            <button
              type="button"
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-muted transition hover:border-white/20 hover:text-foreground"
              onClick={toggleSearch}
              aria-label="Search"
              aria-expanded={isSearchOpen}
            >
              <Search className="w-5 h-5" />
            </button>

            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={toggleLanguageMenu}
                className="flex items-center gap-1.5 px-3 py-2 text-sm text-muted hover:text-foreground bg-surface rounded-full border border-white/5 hover:border-white/10 transition-colors"
                aria-expanded={isLangOpen}
              >
                <Globe className="w-4 h-4" />
                <span className="text-xs font-medium">
                  {selectedLang.flag} {selectedLang.shortLabel}
                </span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform ${
                    isLangOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isLangOpen && (
                <div className="absolute right-0 mt-2 w-44 bg-surface border border-white/10 rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 z-50">
                  {localeOptions.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        setLocale(lang.code);
                        setIsLangOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-white/5 transition-colors ${
                        locale === lang.code
                          ? "text-primary bg-primary/5"
                          : "text-muted"
                      }`}
                    >
                      <span className="text-xs font-bold">{lang.flag}</span>
                      <span>{lang.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {effectiveIsLoggedIn ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-secondary/10 border border-secondary/20 rounded-full">
                  <Coins className="w-4 h-4 text-secondary" />
                  <span className="text-sm font-semibold text-secondary">
                    {effectiveBalance.toLocaleString()} KTN
                  </span>
                </div>

                <a
                  href="/dashboard"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-white/70 transition hover:border-primary/40 hover:text-white"
                >
                  {t("nav.dashboard")}
                </a>

                <a
                  href="/wallet"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-white/70 transition hover:border-primary/40 hover:text-white"
                >
                  {t("nav.connectWallet")}
                </a>

                <a
                  href="/mypage"
                  className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary-light flex items-center justify-center ring-2 ring-primary/20 hover:ring-primary/40 transition-all"
                  aria-label={t("nav.myPage")}
                >
                  <User className="w-4 h-4 text-white" />
                </a>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/wallet"
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-muted hover:text-foreground border border-white/10 hover:border-white/20 rounded-full transition-colors"
                >
                  {t("nav.login")}
                </Link>
                <Link
                  href="/wallet"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-primary to-primary-light text-white shadow-lg shadow-primary/20 transition-all hover:from-primary-dark hover:to-primary hover:shadow-primary/30 sm:h-auto sm:w-auto sm:px-4 sm:py-2"
                  aria-label={t("nav.connectWallet")}
                >
                  <Wallet className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    {t("nav.connectWallet")}
                  </span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div
          id="mobile-gnb"
          className="lg:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto bg-surface/95 backdrop-blur-xl border-t border-white/5 shadow-2xl"
        >
          <nav className="flex flex-col px-4 py-4 gap-2">
            <Link
              href="/webtoons"
              onClick={scheduleCloseOverlays}
              className="mb-2 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-foreground transition hover:border-primary/40"
            >
              <Search className="h-4 w-4 text-primary" />
              <span>{t("nav.searchPlaceholder")}</span>
            </Link>

            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const isActive = isActiveHref(item.href);
                return (
                  <Link
                    key={`${item.href}-${item.label}`}
                    href={item.href}
                    onClick={scheduleCloseOverlays}
                    aria-current={isActive ? "page" : undefined}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      isActive
                        ? "border-primary/50 bg-primary/10 text-primary"
                        : "border-white/10 bg-white/[0.03] text-muted hover:border-white/20 hover:text-foreground"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            {roleNavItems.length > 0 && (
              <div className="mt-3 space-y-2 border-t border-white/5 pt-3">
                {roleNavItems.map((item) => {
                  const isActive = isActiveHref(item.href);
                  return (
                    <Link
                      key={`${item.href}-${item.label}`}
                      href={item.href}
                      onClick={scheduleCloseOverlays}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                        isActive
                          ? "border-primary/50 bg-primary/10 text-primary"
                          : "border-white/10 bg-white/[0.03] text-muted hover:border-white/20 hover:text-foreground"
                      }`}
                    >
                      {item.label}
                      <ChevronDown className="-rotate-90 h-4 w-4 opacity-60" />
                    </Link>
                  );
                })}
              </div>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/5 pt-3">
              {effectiveIsLoggedIn ? (
                <>
                  <Link
                    href="/mypage"
                    onClick={scheduleCloseOverlays}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm font-semibold text-muted transition hover:border-white/20 hover:text-foreground"
                  >
                    <User className="h-4 w-4" />
                    {t("nav.myPage")}
                  </Link>
                  <Link
                    href="/wallet"
                    onClick={scheduleCloseOverlays}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary-light px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-primary/20"
                  >
                    <Wallet className="h-4 w-4" />
                    {t("nav.connectWallet")}
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/wallet"
                    onClick={scheduleCloseOverlays}
                    className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm font-semibold text-muted transition hover:border-white/20 hover:text-foreground"
                  >
                    {t("nav.login")}
                  </Link>
                  <Link
                    href="/wallet"
                    onClick={scheduleCloseOverlays}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary-light px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-primary/20"
                  >
                    <Wallet className="h-4 w-4" />
                    {t("nav.connectWallet")}
                  </Link>
                </>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
              <Globe className="h-4 w-4 text-muted" aria-hidden="true" />
              {localeOptions.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLocale(lang.code)}
                  className={`min-w-14 rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
                    locale === lang.code
                      ? "bg-primary text-white"
                      : "bg-white/5 text-muted hover:bg-white/10 hover:text-foreground"
                  }`}
                >
                  {lang.flag} {lang.shortLabel}
                </button>
              ))}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
