"use client";

import React, { useCallback, useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import { useI18n } from "@/i18n/I18nProvider";
import { apiUrl } from "@/lib/api";
import { authHeaders, canAccessPage } from "@/lib/auth";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  DollarSign,
  TrendingUp,
  Users,
  CheckCircle2,
  Clock,
  ArrowRight,
  RefreshCw,
  Building2,
  Wallet,
  BarChart3,
  Lock,
} from 'lucide-react';

interface SettlementRecord {
  id: string;
  agencyName: string;
  periodStart: string;
  periodEnd: string;
  totalRevenue: string;
  platformFee: string;
  agencyPayout: string;
  artistPayout: string;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXECUTING' | 'SETTLED' | 'FAILED';
  settledAt: string | null;
  solanaTxSig: string | null;
}

interface SettlementStats {
  totalSettlements: number;
  completedSettlements: number;
  pendingSettlements: number;
  totalRevenue: string;
  totalPlatformFee: string;
}

export default function SettlementDashboard() {
  const { t } = useI18n();
  const { session, isReady } = useAuthSession();
  const [settlements, setSettlements] = useState<SettlementRecord[]>([]);
  const [stats, setStats] = useState<SettlementStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<'overview' | 'history'>('overview');
  const [isFallback, setIsFallback] = useState(false);

  const fetchData = useCallback(async () => {
    if (!session) return;

    setLoading(true);
    setIsFallback(false);
    try {
      const headers = authHeaders(session);
      const [settlementsRes, statsRes] = await Promise.all([
        fetch(apiUrl('/settlements'), { headers }).catch(() => null),
        fetch(apiUrl('/settlements/stats'), { headers }).catch(() => null),
      ]);

      if (settlementsRes?.ok) {
        const data = await settlementsRes.json();
        setSettlements(
          (data.data || []).map((s: Record<string, unknown>) => ({
            id: s.id,
            agencyName: (s as Record<string, Record<string, string>>).agency?.name || 'N/A',
            periodStart: s.periodStart,
            periodEnd: s.periodEnd,
            totalRevenue: s.totalRevenue,
            platformFee: s.platformFee,
            agencyPayout: s.agencyPayout,
            artistPayout: s.artistPayout,
            status: s.status as SettlementRecord['status'],
            settledAt: s.settledAt,
            solanaTxSig: s.solanaTxSig,
          })),
        );
      } else {
        setSettlements([
          {
            id: 'stl-1',
            agencyName: 'K-TOON Entertainment',
            periodStart: '2026-03-01T00:00:00Z',
            periodEnd: '2026-03-31T23:59:59Z',
            totalRevenue: '15420.50',
            platformFee: '3084.10',
            agencyPayout: '3700.92',
            artistPayout: '8635.48',
            status: 'SETTLED',
            settledAt: '2026-04-05T09:00:00Z',
            solanaTxSig: '5R1kv...z9qm',
          },
          {
            id: 'stl-2',
            agencyName: 'K-TOON Entertainment',
            periodStart: '2026-04-01T00:00:00Z',
            periodEnd: '2026-04-30T23:59:59Z',
            totalRevenue: '22180.00',
            platformFee: '4436.00',
            agencyPayout: '5323.20',
            artistPayout: '12420.80',
            status: 'PENDING',
            settledAt: null,
            solanaTxSig: null,
          },
        ]);
        setIsFallback(true);
      }

      if (statsRes?.ok) {
        const data = await statsRes.json();
        setStats(data.data);
      } else {
        setStats({
          totalSettlements: 12,
          completedSettlements: 10,
          pendingSettlements: 2,
          totalRevenue: '182450.00',
          totalPlatformFee: '36490.00',
        });
        setIsFallback(true);
      }
    } catch (error) {
      console.error('Failed to fetch settlement data:', error);
      setIsFallback(true);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (isReady && canAccessPage(session, "settlement")) {
      fetchData();
    } else if (isReady) {
      setLoading(false);
    }
  }, [fetchData, isReady, session]);

  const formatCurrency = (value: string) => {
    const num = parseFloat(value);
    return isNaN(num)
      ? '$0.00'
      : `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getSettlementStatus = (settlement: SettlementRecord) => {
    return settlement.status || (settlement.settledAt ? 'SETTLED' : 'PENDING');
  };

  const handleSettlementAction = async (
    settlementId: string,
    action: 'approve' | 'reject' | 'execute',
  ) => {
    if (isFallback) return;

    const body =
      action === 'execute'
        ? undefined
        : JSON.stringify(
            action === 'approve'
              ? { actorId: 'admin-dev' }
              : { actorId: 'admin-dev', reason: t("common.reject") },
          );

    const response = await fetch(apiUrl(`/settlements/${settlementId}/${action}`), {
      method: 'POST',
      headers: {
        ...authHeaders(session),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || `Settlement ${action} failed`);
    }

    await fetchData();
  };

  const StatCard = ({
    title,
    value,
    icon: Icon,
    gradient,
    subtitle,
  }: {
    title: string;
    value: string;
    icon: React.ElementType;
    gradient: string;
    subtitle?: string;
  }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-surface/40 backdrop-blur-xl border border-white/10 rounded-2xl p-6 relative overflow-hidden group hover:border-white/20 transition-colors"
    >
      <div
        className={`absolute top-0 right-0 w-32 h-32 ${gradient} blur-3xl rounded-full translate-x-1/2 -translate-y-1/2 opacity-30 group-hover:opacity-50 transition-opacity`}
      />
      <div className="relative z-10">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
            <Icon className="w-5 h-5 text-white/70" />
          </div>
          <span className="text-white/50 text-sm font-medium">{title}</span>
        </div>
        <div className="text-2xl font-black text-white tracking-tight">{value}</div>
        {subtitle && <p className="text-white/40 text-xs mt-1">{subtitle}</p>}
      </div>
    </motion.div>
  );

  if (!isReady) {
    return (
      <main className="min-h-screen bg-background pb-20">
        <GlobalNavigationBar isLoggedIn={false} />
        <div className="mx-auto max-w-6xl px-4 pt-24 sm:px-6 lg:px-8">
          <div className="h-72 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]" />
        </div>
      </main>
    );
  }

  if (!canAccessPage(session, "settlement")) {
    return (
      <main className="min-h-screen bg-background pb-20">
        <GlobalNavigationBar
          isLoggedIn={Boolean(session)}
          ktnBalance={Number(session?.user.ktnBalance ?? 0)}
        />
        <div className="mx-auto max-w-xl px-4 pt-28 text-center">
          <div className="rounded-lg border border-white/10 bg-white/[0.04] p-8">
            <Lock className="mx-auto mb-4 h-12 w-12 text-white/35" />
            <h1 className="text-2xl font-black text-white">
              {t("unauthorized.settlement.title")}
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm text-white/55">
              {t("unauthorized.settlement.body")}
            </p>
            <p className="mx-auto mt-2 max-w-md text-xs text-white/40">
              {t("unauthorized.settlement.detail")}
            </p>
            <Link
              href={session ? "/dashboard" : "/wallet"}
              className="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 text-sm font-bold text-white"
            >
              {session ? t("unauthorized.goDashboard") : t("unauthorized.goWallet")}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background relative overflow-hidden">
      <GlobalNavigationBar
        isLoggedIn={Boolean(session)}
        ktnBalance={Number(session?.user.ktnBalance ?? 0)}
      />

      {/* Background */}
      <div className="absolute top-[-5%] right-[-5%] w-[35%] h-[35%] bg-secondary/15 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-5%] w-[30%] h-[30%] bg-primary/15 blur-[100px] rounded-full pointer-events-none" />

      <div className="pt-24 pb-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-gradient-to-br from-secondary/30 to-primary/30 rounded-xl flex items-center justify-center border border-white/10">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
                {t("settlement.title")}
              </h1>
            </div>
            <p className="text-white/50 text-sm ml-[52px]">
              {t("settlement.description")}
            </p>
            {isFallback && (
              <p className="text-warning text-xs ml-[52px] mt-2">
                {t("settlement.fallbackNotice")}
              </p>
            )}
          </div>
          <button
            onClick={fetchData}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white/70 hover:bg-white/10 hover:text-white transition-all text-sm font-medium"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {t("common.refresh")}
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            title={t("settlement.totalRevenue")}
            value={formatCurrency(stats?.totalRevenue || '0')}
            icon={DollarSign}
            gradient="bg-green-500"
            subtitle={t("settlement.totalPeriod")}
          />
          <StatCard
            title={t("settlement.platformFee")}
            value={formatCurrency(stats?.totalPlatformFee || '0')}
            icon={TrendingUp}
            gradient="bg-blue-500"
            subtitle={t("settlement.feeRate")}
          />
          <StatCard
            title={t("settlement.completed")}
            value={`${stats?.completedSettlements || 0}`}
            icon={CheckCircle2}
            gradient="bg-emerald-500"
            subtitle={t("settlement.ofTotal").replace("{total}", String(stats?.totalSettlements || 0))}
          />
          <StatCard
            title={t("settlement.pending")}
            value={`${stats?.pendingSettlements || 0}`}
            icon={Clock}
            gradient="bg-amber-500"
            subtitle={t("settlement.pendingSubtitle")}
          />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-surface/30 backdrop-blur-md border border-white/10 rounded-xl p-1 w-fit">
          {(['overview', 'history'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveView(tab)}
              className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                activeView === tab
                  ? 'bg-white/10 text-white shadow-sm'
                  : 'text-white/40 hover:text-white/70'
              }`}
            >
              {tab === 'overview' ? (
                <span className="flex items-center gap-2"><BarChart3 className="w-4 h-4" />{t("settlement.overview")}</span>
              ) : (
                <span className="flex items-center gap-2"><Wallet className="w-4 h-4" />{t("settlement.history")}</span>
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        <AnimatePresence mode="wait">
          {activeView === 'overview' ? (
            <motion.div
              key="overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              {/* Revenue Distribution Chart (Simplified) */}
              <div className="bg-surface/40 backdrop-blur-xl border border-white/10 rounded-2xl p-6 mb-6">
                <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-secondary" />
                  {t("settlement.distribution")}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { label: t("settlement.platformFee"), pct: 20, color: 'bg-blue-500', textColor: 'text-blue-400' },
                    { label: t("settlement.agencyShare"), pct: 24, color: 'bg-purple-500', textColor: 'text-purple-400' },
                    { label: t("settlement.artistShare"), pct: 56, color: 'bg-emerald-500', textColor: 'text-emerald-400' },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="bg-white/5 border border-white/5 rounded-xl p-4"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-white/60 text-sm">{item.label}</span>
                        <span className={`font-bold ${item.textColor}`}>{item.pct}%</span>
                      </div>
                      <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${item.pct}%` }}
                          transition={{ duration: 1, ease: 'easeOut' }}
                          className={`h-full ${item.color} rounded-full`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Latest Settlements Preview */}
              <div className="bg-surface/40 backdrop-blur-xl border border-white/10 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Clock className="w-5 h-5 text-primary" />
                    {t("settlement.latest")}
                  </h3>
                  <button
                    onClick={() => setActiveView('history')}
                    className="text-primary text-sm font-medium flex items-center gap-1 hover:underline"
                  >
                    {t("common.viewAll")} <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="space-y-3">
                  {settlements.slice(0, 3).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-xl hover:bg-white/8 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          getSettlementStatus(s) === 'SETTLED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {getSettlementStatus(s) === 'SETTLED' ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">{s.agencyName}</p>
                          <p className="text-xs text-white/40">
                            {formatDate(s.periodStart)} ~ {formatDate(s.periodEnd)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-white">{formatCurrency(s.totalRevenue)}</p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          getSettlementStatus(s) === 'SETTLED'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {s.settledAt ? t("settlement.settled") : t("settlement.unsettled")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-surface/40 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden"
            >
              {/* Table Header */}
              <div className="grid grid-cols-6 gap-4 p-4 border-b border-white/10 text-xs font-bold text-white/50 uppercase tracking-wider">
                <span>{t("common.period")}</span>
                <span>{t("settlement.totalRevenue")}</span>
                <span>{t("settlement.fee")}</span>
                <span>{t("settlement.agencyShare")}</span>
                <span>{t("settlement.artistShare")}</span>
                <span className="text-right">{t("common.status")}</span>
              </div>

              {/* Table Body */}
              {settlements.length > 0 ? (
                settlements.map((s, index) => (
                  <motion.div
                    key={s.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="grid grid-cols-6 gap-4 p-4 border-b border-white/5 hover:bg-white/5 transition-colors items-center text-sm"
                  >
                    <div>
                      <p className="text-white font-medium text-xs">
                        {formatDate(s.periodStart)}
                      </p>
                      <p className="text-white/40 text-[10px]">
                        ~ {formatDate(s.periodEnd)}
                      </p>
                    </div>
                    <span className="text-white font-semibold">{formatCurrency(s.totalRevenue)}</span>
                    <span className="text-blue-400">{formatCurrency(s.platformFee)}</span>
                    <span className="text-purple-400">{formatCurrency(s.agencyPayout)}</span>
                    <span className="text-emerald-400">{formatCurrency(s.artistPayout)}</span>
                    <div className="text-right">
                      <div className="mb-1 text-[10px] font-bold text-white/60">
                        {getSettlementStatus(s)}
                      </div>
                      {!isFallback && getSettlementStatus(s) === 'PENDING' && (
                        <div className="mb-1 flex justify-end gap-1">
                          <button
                            onClick={() => handleSettlementAction(s.id, 'approve')}
                            className="px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-300 text-[10px] font-bold border border-emerald-500/20"
                          >
                            {t("common.approve")}
                          </button>
                          <button
                            onClick={() => handleSettlementAction(s.id, 'reject')}
                            className="px-2 py-1 rounded-md bg-red-500/15 text-red-300 text-[10px] font-bold border border-red-500/20"
                          >
                            {t("common.reject")}
                          </button>
                        </div>
                      )}
                      {!isFallback && getSettlementStatus(s) === 'APPROVED' && (
                        <button
                          onClick={() => handleSettlementAction(s.id, 'execute')}
                          className="mb-1 px-2 py-1 rounded-md bg-primary/15 text-primary text-[10px] font-bold border border-primary/20"
                        >
                          {t("common.execute")}
                        </button>
                      )}
                      <span className={`text-[10px] px-2 py-1 rounded-full font-bold ${
                        s.settledAt
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/20'
                          : 'bg-amber-500/20 text-amber-400 border border-amber-500/20'
                      }`}>
                        {s.settledAt ? `✓ ${t("common.confirmed")}` : `⏳ ${t("common.pending")}`}
                      </span>
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-white/30">
                  <Users className="w-12 h-12 mb-4" />
                  <p className="text-sm">{t("settlement.empty")}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
