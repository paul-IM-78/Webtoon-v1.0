import { useEffect, useState } from "react";
import { MonitorCog, ShieldCheck, Wallet } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { fetchSuperAdminDashboardData } from "@/lib/dashboardApi";
import { DashboardShell } from "./DashboardShell";
import { dashboardSourceBadge } from "./sourceBadge";
import type { RoleDashboardProps } from "./types";

export function SuperAdminDashboard(props: RoleDashboardProps) {
  const { t } = useI18n();
  const [data, setData] = useState<Awaited<
    ReturnType<typeof fetchSuperAdminDashboardData>
  > | null>(null);
  const getStat = (
    stats: Record<string, number> | undefined,
    ...keys: string[]
  ) => keys.map((key) => stats?.[key]).find((value) => value !== undefined) ?? 0;

  useEffect(() => {
    let cancelled = false;

    fetchSuperAdminDashboardData(props.session)
      .then((nextData) => {
        if (!cancelled) setData(nextData);
      });

    return () => {
      cancelled = true;
    };
  }, [props.session]);

  return (
    <DashboardShell
      {...props}
      eyebrow={t("dashboard.admin.eyebrow")}
      title={t("dashboard.admin.title")}
      description={t("dashboard.admin.description")}
      icon={ShieldCheck}
      metrics={[
        {
          label: t("dashboard.metric.platformHealth"),
          value: data?.watchdogStatus.enabled
            ? t("dashboard.value.live")
            : "--",
          tone: "text-green-400",
        },
        {
          label: t("dashboard.metric.settlementRisk"),
          value: data
            ? String(
                data.settlementStats.pendingSettlements +
                  data.settlementStats.failedSettlements,
              )
            : "--",
          tone: "text-yellow-400",
        },
        {
          label: t("dashboard.metric.opsMonitor"),
          value: data ? String(data.transactionStats.total ?? 0) : "--",
          tone: "text-primary",
        },
      ]}
      actions={[
        {
          label: t("dashboard.admin.ops.label"),
          description: t("dashboard.admin.ops.description"),
          href: "/admin/ops",
          icon: MonitorCog,
        },
        {
          label: t("dashboard.admin.settlement.label"),
          description: t("dashboard.admin.settlement.description"),
          href: "/settlement",
          icon: Wallet,
        },
      ]}
      sourceBadge={dashboardSourceBadge(data?.source, t)}
      notice={
        data?.source === "error"
          ? t("dashboard.notice.error")
          : undefined
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/35">
            {t("dashboard.admin.transactionHealth")}
          </p>
          <div className="mt-4 space-y-3">
            {[
              { label: t("dashboard.admin.total"), value: data?.transactionStats.total ?? 0 },
              {
                label: t("dashboard.admin.failed"),
                value: getStat(data?.transactionStats, "FAILED", "failed"),
              },
              {
                label: t("dashboard.admin.processing"),
                value: getStat(
                  data?.transactionStats,
                  "PROCESSING",
                  "processing",
                ),
              },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between border-b border-white/5 pb-3 last:border-0 last:pb-0">
                <span className="text-sm text-white/55">{item.label}</span>
                <span className="text-sm font-black text-white">{item.value}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/35">
            {t("dashboard.admin.paymentHealth")}
          </p>
          <div className="mt-4 space-y-3">
            {[
              { label: t("dashboard.admin.total"), value: data?.paymentStats.total ?? 0 },
              {
                label: t("dashboard.admin.completed"),
                value: getStat(data?.paymentStats, "COMPLETED", "completed"),
              },
              {
                label: t("dashboard.admin.failed"),
                value: getStat(data?.paymentStats, "FAILED", "failed"),
              },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between border-b border-white/5 pb-3 last:border-0 last:pb-0">
                <span className="text-sm text-white/55">{item.label}</span>
                <span className="text-sm font-black text-white">{item.value}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/35">
            {t("dashboard.admin.watchdog")}
          </p>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-white/55">{t("dashboard.admin.status")}</span>
              <span className={data?.watchdogStatus.enabled ? "text-sm font-black text-green-400" : "text-sm font-black text-yellow-400"}>
                {data?.watchdogStatus.enabled
                  ? t("dashboard.admin.enabled")
                  : t("dashboard.admin.unavailable")}
              </span>
            </div>
            <div>
              <p className="text-sm text-white/55">{t("dashboard.admin.cronJobs")}</p>
              <p className="mt-1 text-sm font-black text-white">
                {data?.watchdogStatus.cronJobs.length ?? 0}
              </p>
            </div>
            <p className="text-xs text-white/40">
              {t("dashboard.admin.lastChecked")}:{" "}
              {data ? new Date(data.watchdogStatus.timestamp).toLocaleString() : "--"}
            </p>
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
