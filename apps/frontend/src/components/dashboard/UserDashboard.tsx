import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Compass,
  Heart,
  Info,
  Lock,
  type LucideIcon,
  PlayCircle,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { fetchUserDashboardData } from "@/lib/dashboardApi";
import { DashboardShell } from "./DashboardShell";
import { dashboardSourceBadge } from "./sourceBadge";
import type { RoleDashboardProps } from "./types";

export function UserDashboard(props: RoleDashboardProps) {
  const { t } = useI18n();
  const [data, setData] = useState<Awaited<
    ReturnType<typeof fetchUserDashboardData>
  > | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchUserDashboardData(props.session).then((nextData) => {
      if (!cancelled) setData(nextData);
    });

    return () => {
      cancelled = true;
    };
  }, [props.session]);

  const latestHistory = data?.history[0] ?? null;
  const recentPurchases = data?.purchases.slice(0, 3) ?? [];
  const recommendations = data?.recommendations.slice(0, 3) ?? [];
  const hasLibraryData = Boolean(data?.hasLibraryData);

  return (
    <DashboardShell
      {...props}
      eyebrow={t("dashboard.user.eyebrow")}
      title={t("dashboard.user.title")}
      description={t("dashboard.user.description")}
      icon={BookOpen}
      metrics={[
        {
          label: t("dashboard.metric.favorites"),
          value: data ? String(data.summary.stats.favorites) : "--",
          tone: "text-primary",
        },
        {
          label: t("dashboard.metric.purchases"),
          value: data ? String(data.summary.stats.purchases) : "--",
          tone: "text-secondary",
        },
        {
          label: t("dashboard.metric.recommendations"),
          value: data ? String(data.recommendations.length) : "--",
          tone: "text-green-400",
        },
      ]}
      actions={[
        {
          label: t("dashboard.user.library.label"),
          description: t("dashboard.user.library.description"),
          href: "/mypage",
          icon: Heart,
        },
        {
          label: t("dashboard.user.discover.label"),
          description: t("dashboard.user.discover.description"),
          href: "/",
          icon: Compass,
        },
        {
          label: t("dashboard.user.wallet.label"),
          description: t("dashboard.user.wallet.description"),
          href: "/wallet",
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
            {t("dashboard.user.continue.title")}
          </p>
          {latestHistory ? (
            <>
              <h2 className="mt-3 text-lg font-black text-white">
                {latestHistory.series.title}
              </h2>
              <p className="mt-1 text-sm text-white/50">
                {t("viewer.episodePrefix")} {latestHistory.episode.episodeNumber}
                {t("viewer.episodeSuffix")} ·{" "}
                {latestHistory.episode.title}
              </p>
              <StatusHint
                icon={Info}
                text={t("dashboard.user.continue.resumeHint")}
              />
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: latestHistory.scrollPosition > 0 ? "100%" : "8%",
                  }}
                />
              </div>
              <Link
                href={viewerHref(
                  latestHistory.episode.id,
                  latestHistory.series.id,
                  latestHistory.scrollPosition,
                )}
                className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary hover:text-primary/80"
              >
                <PlayCircle className="h-4 w-4" />
                {t("dashboard.user.continue.cta")}
              </Link>
            </>
          ) : (
            <EmptyState
              title={t("dashboard.user.empty.history.title")}
              body={t("dashboard.user.empty.history.body")}
            />
          )}
        </section>

        <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/35">
            {t("dashboard.user.purchases.title")}
          </p>
          <div className="mt-4 space-y-3">
            {recentPurchases.length > 0 ? (
              recentPurchases.map((item) => (
                <Link
                  key={item.id}
                  href={viewerHref(item.episode.id, item.series.id)}
                  className="flex items-center justify-between gap-3 rounded-md border border-white/5 bg-white/[0.03] px-3 py-2 transition hover:border-secondary/30"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">
                      {item.series.title}
                    </p>
                    <p className="truncate text-xs text-white/40">
                      {t("viewer.episodePrefix")} {item.episode.episodeNumber}
                      {t("viewer.episodeSuffix")} · {item.episode.title}
                    </p>
                    <StatusHint
                      icon={Lock}
                      text={t("dashboard.user.purchases.accessHint")}
                    />
                  </div>
                  <span className="shrink-0 text-xs font-bold text-secondary">
                    {item.method}
                  </span>
                </Link>
              ))
            ) : (
              <EmptyState
                title={t("dashboard.user.empty.purchases.title")}
                body={t("dashboard.user.empty.purchases.body")}
              />
            )}
          </div>
        </section>

        <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/35">
            {t("dashboard.user.recommended.title")}
          </p>
          <div className="mt-4 space-y-3">
            {data && !hasLibraryData && recommendations.length > 0 && (
              <StatusHint
                icon={Sparkles}
                text={t("dashboard.user.recommended.starterHint")}
              />
            )}
            {recommendations.length > 0 ? (
              recommendations.map((webtoon) => (
                <Link
                  key={webtoon.id}
                  href={`/webtoon/${webtoon.id}`}
                  className="block rounded-md border border-white/5 bg-white/[0.03] px-3 py-2 transition hover:border-primary/30"
                >
                  <p className="text-sm font-bold text-white">{webtoon.title}</p>
                  <p className="text-xs text-white/40">
                    {webtoon.reason ?? webtoon.genre}
                  </p>
                  {webtoon.latestEpisode && (
                    <p className="mt-1 text-xs text-primary/80">
                      {t("dashboard.user.recommended.latest")}{" "}
                      {webtoon.latestEpisode.episodeNumber}
                    </p>
                  )}
                </Link>
              ))
            ) : (
              <EmptyState
                title={t("dashboard.user.empty.recommendations.title")}
                body={t("dashboard.user.empty.recommendations.body")}
              />
            )}
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}

function viewerHref(episodeId: string, seriesId: string, resume?: number) {
  const params = new URLSearchParams({ seriesId });
  if (resume && resume > 0) params.set("resume", String(resume));
  return `/viewer/${episodeId}?${params.toString()}`;
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-4 rounded-md border border-white/5 bg-white/[0.03] p-3">
      <p className="text-sm font-bold text-white/80">{title}</p>
      <p className="mt-1 text-xs leading-5 text-white/40">{body}</p>
    </div>
  );
}

function StatusHint({
  icon: Icon,
  text,
}: {
  icon: LucideIcon;
  text: string;
}) {
  return (
    <p className="mt-2 inline-flex items-center gap-1 text-xs text-white/35">
      <Icon className="h-3.5 w-3.5" />
      {text}
    </p>
  );
}
