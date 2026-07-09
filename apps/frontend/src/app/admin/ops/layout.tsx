"use client";

import React from "react";
import {
  Activity,
  Database,
  ShieldAlert,
  Settings,
  Terminal,
  Home,
  ClipboardCheck,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { canAccessPage } from "@/lib/auth";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useI18n } from "@/i18n/I18nProvider";

export default function OpsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { session, isReady } = useAuthSession();
  const { t } = useI18n();

  const navItems = [
    { name: "System Monitor", path: "/admin/ops", icon: Activity },
    { name: "Transaction Logs", path: "/admin/ops/logs", icon: Terminal },
    { name: "Node Status", path: "/admin/ops/nodes", icon: Database },
    { name: "Security Alerts", path: "/admin/ops/alerts", icon: ShieldAlert },
    { name: "Publication Review", path: "/admin/publication-requests", icon: ClipboardCheck },
    { name: "Settings", path: "/admin/ops/settings", icon: Settings },
  ];

  if (!isReady) {
    return (
      <main className="min-h-screen bg-[#050A0F] px-4 py-24 text-green-400">
        <div className="mx-auto max-w-xl rounded-sm border border-green-500/20 bg-black/40 p-8 font-mono">
          <p className="text-xs uppercase tracking-[0.18em] text-green-500/60">
            SUPER_ADMIN access check
          </p>
          <div className="mt-4 h-20 animate-pulse rounded-sm bg-green-500/10" />
        </div>
      </main>
    );
  }

  if (!canAccessPage(session, "adminOps")) {
    return (
      <main className="min-h-screen bg-background px-4 py-24 text-white">
        <div className="mx-auto max-w-xl rounded-lg border border-white/10 bg-white/[0.04] p-8 text-center">
          <ShieldAlert className="mx-auto mb-4 h-12 w-12 text-red-300" />
          <h1 className="text-2xl font-black">{t("unauthorized.ops.title")}</h1>
          <p className="mt-3 text-sm text-white/55">
            {t("unauthorized.ops.body")}
          </p>
          <p className="mx-auto mt-2 max-w-md text-xs text-white/40">
            {t("unauthorized.ops.detail")}
          </p>
          <Link
            href={session ? "/dashboard" : "/wallet"}
            className="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 text-sm font-bold text-white"
          >
            {session ? t("unauthorized.goDashboard") : t("unauthorized.goWallet")}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#050A0F] text-green-500 font-mono flex">
      <aside className="w-64 border-r border-green-500/20 bg-black/50 backdrop-blur-md hidden md:flex flex-col">
        <div className="p-6 border-b border-green-500/20">
          <div className="flex items-center gap-3 text-green-400">
            <Terminal className="w-6 h-6" />
            <h1 className="font-bold tracking-widest text-lg">KTOON_SYS</h1>
          </div>
          <p className="text-[10px] mt-2 text-green-500/50">
            v1.0.0-rc.1 / SECURE MODE
          </p>
        </div>

        <nav className="flex-1 py-6 px-4 space-y-2">
          {navItems.map((item) => {
            const isActive = pathname === item.path;
            return (
              <Link
                key={item.name}
                href={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm transition-colors ${
                  isActive
                    ? "bg-green-500/10 text-green-400 border border-green-500/30 shadow-[0_0_10px_rgba(34,197,94,0.1)]"
                    : "text-green-500/60 hover:text-green-400 hover:bg-green-500/5"
                }`}
              >
                <item.icon className="w-4 h-4" />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-green-500/20 space-y-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-xs text-green-500/50 hover:text-green-400 transition-colors"
          >
            <Activity className="w-4 h-4" /> Role Dashboard
          </Link>
          <Link
            href="/"
            className="flex items-center gap-2 text-xs text-green-500/50 hover:text-green-400 transition-colors"
          >
            <Home className="w-4 h-4" /> Exit to Main Platform
          </Link>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto relative">
        <div className="pointer-events-none fixed inset-0 z-50 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_4px,3px_100%] opacity-20" />
        {children}
      </main>
    </div>
  );
}
