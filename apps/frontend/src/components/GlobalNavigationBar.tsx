"use client";

import { useState } from "react";
import Link from "next/link";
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
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const effectiveIsLoggedIn = isLoggedIn || isAuthenticated;
  const effectiveBalance = Number(session?.user.ktnBalance ?? ktnBalance);
  const selectedLang =
    localeOptions.find((option) => option.code === locale) ?? localeOptions[0];
  const navItems = [
    { label: t("nav.popular"), href: "#" },
    { label: t("nav.new"), href: "#" },
    { label: t("nav.genre"), href: "#" },
    { label: t("nav.pricing"), href: "#" },
  ];
  const roleNavItems = [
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
          { label: "Publication Review", href: "/admin/publication-requests" },
        ]
      : []),
  ];
  const allNavItems = [...navItems, ...roleNavItems];

  const scrollToSearchPanel = () => {
    const panel = document.getElementById("search-panel");
    const input = document.getElementById("search-input");
    if (panel) {
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => input?.focus(), 400);
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-b border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden p-2 text-muted hover:text-foreground"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Menu"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>

            <Link href="/" className="flex items-center gap-2 group">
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
                <a
                  key={`${item.href}-${item.label}`}
                  href={item.href}
                  className="text-sm font-medium text-muted hover:text-foreground transition-colors relative group"
                >
                  {item.label}
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary group-hover:w-full transition-all duration-300" />
                </a>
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
              className="lg:hidden p-2 text-muted hover:text-foreground"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              aria-label="Search"
            >
              <Search className="w-5 h-5" />
            </button>

            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setIsLangOpen(!isLangOpen)}
                className="flex items-center gap-1.5 px-3 py-2 text-sm text-muted hover:text-foreground bg-surface rounded-full border border-white/5 hover:border-white/10 transition-colors"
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
                  Wallet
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
                <button className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-muted hover:text-foreground border border-white/10 hover:border-white/20 rounded-full transition-colors">
                  {t("nav.login")}
                </button>
                <a
                  href="/wallet"
                  className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-primary to-primary-light hover:from-primary-dark hover:to-primary rounded-full transition-all shadow-lg shadow-primary/20 hover:shadow-primary/30"
                >
                  <Wallet className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    {t("nav.connectWallet")}
                  </span>
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="lg:hidden bg-surface/95 backdrop-blur-xl border-t border-white/5">
          <nav className="flex flex-col px-4 py-3 gap-1">
            {allNavItems.map((item) => (
              <a
                key={`${item.href}-${item.label}`}
                href={item.href}
                className="px-4 py-3 text-sm font-medium text-muted hover:text-foreground hover:bg-white/5 rounded-lg transition-colors"
              >
                {item.label}
              </a>
            ))}
            {effectiveIsLoggedIn && (
              <a
                href="/wallet"
                className="px-4 py-3 text-sm font-medium text-muted hover:text-foreground hover:bg-white/5 rounded-lg transition-colors"
              >
                Wallet
              </a>
            )}
            <div className="flex items-center gap-2 px-4 py-3 mt-1 border-t border-white/5">
              {localeOptions.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLocale(lang.code)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
                    locale === lang.code
                      ? "bg-primary text-white"
                      : "bg-surface-light text-muted"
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
