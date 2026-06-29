import { useEffect, useState } from "react";
import { Building2, ListChecks, LineChart, Wallet } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { fetchAgencyDashboardData } from "@/lib/dashboardApi";
import { DashboardShell } from "./DashboardShell";
import { dashboardSourceBadge } from "./sourceBadge";
import type { RoleDashboardProps } from "./types";

export function AgencyAdminDashboard(props: RoleDashboardProps) {
  const { t } = useI18n();
  const [data, setData] = useState<Awaited<
    ReturnType<typeof fetchAgencyDashboardData>
  > | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchAgencyDashboardData(props.session)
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
      eyebrow={t("dashboard.agency.eyebrow")}
      title={t("dashboard.agency.title")}
      description={t("dashboard.agency.description")}
      icon={Building2}
      metrics={[
        {
          label: t("dashboard.metric.artistGroups"),
          value: data ? String(data.artistGroupsCount) : "--",
          tone: "text-primary",
        },
        {
          label: t("dashboard.metric.pendingSettlements"),
          value: data
            ? String(data.settlementStats.pendingSettlements)
            : "--",
          tone: "text-yellow-400",
        },
        {
          label: t("dashboard.metric.revenueSplit"),
          value: data
            ? `$${Number(data.settlementStats.totalRevenue).toLocaleString()}`
            : "--",
          tone: "text-green-400",
        },
      ]}
      actions={[
        {
          label: t("dashboard.agency.settlement.label"),
          description: t("dashboard.agency.settlement.description"),
          href: "/agency/workbench?tab=settlements",
          icon: Wallet,
        },
        {
          label: t("dashboard.agency.performance.label"),
          description: t("dashboard.agency.performance.description"),
          href: "/agency/workbench?tab=groups",
          icon: LineChart,
        },
        {
          label: t("dashboard.agency.approvalQueue.label"),
          description: t("dashboard.agency.approvalQueue.description"),
          href: "/agency/workbench?tab=settlements",
          icon: ListChecks,
        },
      ]}
      sourceBadge={dashboardSourceBadge(data?.source, t)}
      notice={
        data?.source === "dev-fallback"
          ? t("dashboard.notice.devFallback")
          : data?.source === "error"
            ? t("dashboard.notice.error")
          : undefined
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/35">
            {t("dashboard.agency.queue.title")}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[
              {
                label: t("dashboard.agency.queue.pendingReview"),
                value: data ? data.settlementStats.pendingSettlements : "--",
                tone: "text-yellow-400",
              },
              {
                label: t("dashboard.agency.queue.approved"),
                value: data ? data.settlementStats.approvedSettlements : "--",
                tone: "text-primary",
              },
              {
                label: t("dashboard.agency.queue.failed"),
                value: data ? data.settlementStats.failedSettlements : "--",
                tone: "text-red-300",
              },
              {
                label: t("dashboard.agency.queue.recentRecords"),
                value: data ? data.latestSettlementsCount : "--",
                tone: "text-secondary",
              },
            ].map((item) => (
              <div key={item.label} className="rounded-md border border-white/5 bg-white/[0.03] p-3">
                <p className="text-xs text-white/40">{item.label}</p>
                <p className={`mt-2 text-xl font-black ${item.tone}`}>{item.value}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/35">
            {t("dashboard.agency.groupPerformance")}
          </p>
          <div className="mt-4 space-y-3">
            {(data?.workbench?.artistGroups.slice(0, 3) ?? []).map((group) => (
              <div key={group.name} className="flex items-center justify-between rounded-md border border-white/5 bg-white/[0.03] p-3">
                <div>
                  <p className="text-sm font-bold text-white">{group.name}</p>
                  <p className="text-xs text-white/40">
                    ${Number(group.revenueUsd).toLocaleString()} {t("dashboard.agency.thisPeriod")}
                  </p>
                </div>
                <span className="text-sm font-black text-green-400">
                  {group.reads.toLocaleString()} {t("dashboard.artist.metric.reads")}
                </span>
              </div>
            ))}
            {data?.workbench && data.workbench.artistGroups.length === 0 && (
              <p className="rounded-md border border-white/5 bg-white/[0.03] p-3 text-sm text-white/45">
                {t("dashboard.agency.empty.groups")}
              </p>
            )}
            {data && !data.workbench && (
              <p className="rounded-md border border-white/5 bg-white/[0.03] p-3 text-sm text-white/45">
                {t("dashboard.agency.empty.groups")}
              </p>
            )}
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
