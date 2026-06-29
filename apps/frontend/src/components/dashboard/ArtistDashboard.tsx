import { useEffect, useState } from "react";
import { BarChart3, FileWarning, LineChart, WalletCards } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { fetchArtistDashboardData } from "@/lib/dashboardApi";
import { DashboardShell } from "./DashboardShell";
import { dashboardSourceBadge } from "./sourceBadge";
import type { RoleDashboardProps } from "./types";

export function ArtistDashboard(props: RoleDashboardProps) {
  const { t } = useI18n();
  const [data, setData] = useState<Awaited<
    ReturnType<typeof fetchArtistDashboardData>
  > | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchArtistDashboardData(props.session).then((nextData) => {
      if (!cancelled) setData(nextData);
    });

    return () => {
      cancelled = true;
    };
  }, [props.session]);

  const overview = data?.analytics.overview;
  const settlementSummary = data?.settlements.summary;
  const topEpisodes = data?.analytics.topEpisodes ?? [];
  const contentTasks = data?.analytics.contentTasks;

  return (
    <DashboardShell
      {...props}
      eyebrow={t("dashboard.artist.eyebrow")}
      title={t("dashboard.artist.title")}
      description={t("dashboard.artist.description")}
      icon={LineChart}
      metrics={[
        {
          label: t("dashboard.metric.series"),
          value: overview ? String(overview.seriesCount) : "--",
          tone: "text-primary",
        },
        {
          label: t("dashboard.metric.episodeSales"),
          value: overview ? String(overview.purchases) : "--",
          tone: "text-secondary",
        },
        {
          label: t("dashboard.metric.payoutPreview"),
          value: settlementSummary
            ? `$${Number(settlementSummary.pendingUsd).toLocaleString()}`
            : "--",
          tone: "text-green-400",
        },
      ]}
      actions={[
        {
          label: t("dashboard.artist.performance.label"),
          description: t("dashboard.artist.performance.description"),
          href: "/artist/workbench?tab=analytics",
          icon: BarChart3,
        },
        {
          label: "Open content tasks",
          description: "Review drafts, unpublished episodes, and missing metadata.",
          href: "/artist/workbench?tab=tasks",
          icon: FileWarning,
        },
        {
          label: "Review payouts",
          description: "Inspect settlement payouts and transfer state.",
          href: "/artist/workbench?tab=settlements",
          icon: WalletCards,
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
            {t("dashboard.artist.episodePerformance")}
          </p>
          <div className="mt-4 space-y-3">
            {topEpisodes.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="rounded-md border border-white/5 bg-white/[0.03] p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-white">
                      {item.seriesTitle}
                    </p>
                    <p className="text-xs text-white/40">
                      {t("viewer.episodePrefix")} {item.episodeNumber}
                      {t("viewer.episodeSuffix")}: {item.title}
                    </p>
                  </div>
                  <p className="text-sm font-black text-secondary">
                    {item.purchases}
                  </p>
                </div>
                <p className="mt-2 text-xs text-white/45">
                  {item.reads.toLocaleString()}{" "}
                  {t("dashboard.artist.metric.reads")} / $
                  {Number(item.revenueUsd).toLocaleString()}
                </p>
              </div>
            ))}
            {data && topEpisodes.length === 0 && (
              <EmptyState
                title={t("dashboard.empty.performance.title")}
                body={t("dashboard.empty.performance.body")}
              />
            )}
          </div>
        </section>

        <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/35">
            {t("dashboard.artist.contentTasks")}
          </p>
          <div className="mt-4 space-y-3">
            {[
              {
                label: t("dashboard.artist.task.draftSeries"),
                value: String(contentTasks?.draftSeries ?? "--"),
                tone: "text-primary",
              },
              {
                label: t("dashboard.artist.task.missingMetadata"),
                value: String(
                  contentTasks
                    ? contentTasks.missingCoverImages +
                        contentTasks.missingDescriptions
                    : "--",
                ),
                tone: "text-yellow-400",
              },
              {
                label: t("dashboard.artist.task.estimatedPayout"),
                value: settlementSummary
                  ? `$${Number(settlementSummary.pendingUsd).toLocaleString()}`
                  : "--",
                tone: "text-green-400",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between border-b border-white/5 pb-3 last:border-0 last:pb-0"
              >
                <span className="text-sm text-white/55">{item.label}</span>
                <span className={`text-sm font-black ${item.tone}`}>
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-md border border-white/5 bg-white/[0.03] p-3">
      <p className="text-sm font-bold text-white/80">{title}</p>
      <p className="mt-1 text-xs leading-5 text-white/40">{body}</p>
    </div>
  );
}
