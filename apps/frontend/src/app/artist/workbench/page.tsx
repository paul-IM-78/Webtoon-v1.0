"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Edit3,
  FileWarning,
  Layers,
  ListChecks,
  Plus,
  RefreshCw,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import { useAuthSession } from "@/hooks/useAuthSession";
import { fetchArtistWorkbenchData, type ArtistWorkbenchResponse } from "@/lib/dashboardApi";

type TabKey = "content" | "tasks" | "analytics" | "settlements";

const tabs: Array<{ key: TabKey; label: string; icon: LucideIcon }> = [
  { key: "content", label: "Works & Episodes", icon: Layers },
  { key: "tasks", label: "Content Tasks", icon: ListChecks },
  { key: "analytics", label: "Episode Analytics", icon: BarChart3 },
  { key: "settlements", label: "Payouts", icon: WalletCards },
];

export default function ArtistWorkbenchPage() {
  return (
    <Suspense fallback={<LoadingShell />}>
      <ArtistWorkbenchContent />
    </Suspense>
  );
}

function ArtistWorkbenchContent() {
  const { session, isReady } = useAuthSession();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<TabKey>(
    isTabKey(requestedTab) ? requestedTab : "content",
  );
  const [data, setData] = useState<ArtistWorkbenchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!session || session.user.role !== "ARTIST") return;

    setIsLoading(true);
    setError(null);
    try {
      setData(await fetchArtistWorkbenchData(session));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load artist workbench.");
    } finally {
      setIsLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (isReady) void refresh();
  }, [isReady, refresh]);

  useEffect(() => {
    if (isTabKey(requestedTab)) setActiveTab(requestedTab);
  }, [requestedTab]);

  const taskCount = useMemo(() => {
    if (!data) return 0;
    return (
      data.tasks.draftSeries.length +
      data.tasks.missingMetadata.length +
      data.tasks.unpublishedEpisodes.length
    );
  }, [data]);

  if (!isReady) {
    return <LoadingShell />;
  }

  if (!session || session.user.role !== "ARTIST") {
    return (
      <main className="min-h-screen bg-background text-foreground">
        <GlobalNavigationBar
          isLoggedIn={Boolean(session)}
          ktnBalance={Number(session?.user.ktnBalance ?? 0)}
        />
        <section className="mx-auto max-w-3xl px-4 pb-16 pt-28 text-center">
          <div className="rounded-lg border border-white/10 bg-white/[0.04] p-8">
            <AlertCircle className="mx-auto h-10 w-10 text-yellow-300" />
            <h1 className="mt-4 text-2xl font-black text-white">
              Artist workbench requires an ARTIST account
            </h1>
            <p className="mt-2 text-sm text-white/50">
              Sign in with the ARTIST development session to manage works,
              episodes, analytics, and payouts.
            </p>
            <Link
              href={session ? "/dashboard" : "/wallet"}
              className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-bold text-white"
            >
              {session ? "Back to dashboard" : "Authenticate wallet"}
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <GlobalNavigationBar
        isLoggedIn={Boolean(session)}
        ktnBalance={Number(session?.user.ktnBalance ?? 0)}
      />

      <section className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">
              Creator Studio
            </p>
            <h1 className="mt-2 text-3xl font-black text-white">
              Artist Workbench
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
              Manage series and episodes, review content tasks, inspect episode
              revenue, and drill into settlement payouts.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/artist/workbench/series/new"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-white transition hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              New series
            </Link>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-bold text-white transition hover:border-primary/40 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric label="Series" value={data?.series.length ?? "--"} tone="text-primary" />
          <Metric
            label="Episodes"
            value={data?.episodePerformance.length ?? "--"}
            tone="text-secondary"
          />
          <Metric label="Open Tasks" value={data ? taskCount : "--"} tone="text-yellow-300" />
          <Metric
            label="Pending Payout"
            value={
              data
                ? `$${Number(data.settlements.summary.pendingUsd).toLocaleString()}`
                : "--"
            }
            tone="text-green-400"
          />
        </div>

        {error && (
          <div className="mt-6 rounded-lg border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-100">
            {error}
          </div>
        )}

        <div className="mt-6 flex gap-2 overflow-x-auto border-b border-white/10 pb-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-bold transition ${
                  selected
                    ? "bg-primary text-white"
                    : "bg-white/[0.04] text-white/55 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          {isLoading && !data ? (
            <LoadingGrid />
          ) : activeTab === "content" ? (
            <ContentTab data={data} />
          ) : activeTab === "tasks" ? (
            <TasksTab data={data} />
          ) : activeTab === "analytics" ? (
            <AnalyticsTab data={data} />
          ) : (
            <SettlementsTab data={data} />
          )}
        </div>
      </section>
    </main>
  );
}

function LoadingShell() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <GlobalNavigationBar />
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        <LoadingGrid />
      </section>
    </main>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone: string;
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
      <p className="text-xs text-white/40">{label}</p>
      <p className={`mt-2 text-2xl font-black ${tone}`}>{value}</p>
    </div>
  );
}

function ContentTab({ data }: { data: ArtistWorkbenchResponse | null }) {
  if (!data?.series.length) return <EmptyState text="No series assigned yet." />;

  return (
    <div className="space-y-4">
      {data.series.map((series) => (
        <section key={series.id} className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-black text-white">{series.title}</h2>
                <Badge>{series.status}</Badge>
                <Badge>{series.artistGroup.name}</Badge>
              </div>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-white/45">
                {series.description || "Description is missing."}
              </p>
              <p className="mt-2 text-xs text-white/35">
                {series.genres.length ? series.genres.join(", ") : "No genres"} -{" "}
                {series.episodeCount} episodes - {series.favorites} favorites
              </p>
            </div>
            <div className="flex flex-col gap-3 lg:items-end">
              <div className="grid grid-cols-3 gap-2 text-right">
                <MiniStat label="Reads" value={series.reads} />
                <MiniStat label="Sales" value={series.purchases} />
                <MiniStat
                  label="Revenue"
                  value={`$${Number(series.revenueUsd).toLocaleString()}`}
                />
              </div>
              <div className="flex flex-wrap justify-start gap-2 lg:justify-end">
                <Link
                  href={`/artist/workbench/series/${series.id}/episodes`}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-bold text-white transition hover:bg-primary/90"
                >
                  <BookOpen className="h-4 w-4" />
                  Manage episodes
                </Link>
                <Link
                  href={`/artist/workbench/series/${series.id}`}
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit metadata
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase text-white/35">
                <tr>
                  <th className="py-2">Episode</th>
                  <th className="py-2">Access</th>
                  <th className="py-2">Publish</th>
                  <th className="py-2 text-right">Images</th>
                  <th className="py-2 text-right">Reads</th>
                  <th className="py-2 text-right">Sales</th>
                  <th className="py-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {series.episodes.map((episode) => (
                  <tr key={episode.id} className="border-b border-white/5 last:border-0">
                    <td className="py-3 text-white">
                      <Link
                        href={`/artist/workbench/series/${series.id}/episodes/${episode.id}`}
                        className="font-bold text-white transition hover:text-primary"
                      >
                        #{episode.episodeNumber} {episode.title}
                      </Link>
                    </td>
                    <td className="py-3 text-white/55">{episode.accessType}</td>
                    <td className="py-3 text-white/55">
                      {episode.publishedAt ? formatDate(episode.publishedAt) : "Unpublished"}
                    </td>
                    <td className="py-3 text-right text-white/55">{episode.imageCount}</td>
                    <td className="py-3 text-right text-white/55">{episode.reads.toLocaleString()}</td>
                    <td className="py-3 text-right text-white/55">{episode.purchases}</td>
                    <td className="py-3 text-right font-bold text-green-300">
                      ${Number(episode.revenueUsd).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

function TasksTab({ data }: { data: ArtistWorkbenchResponse | null }) {
  if (!data) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <TaskPanel
        title="Draft series"
        icon={FileWarning}
        items={data.tasks.draftSeries.map((item) => ({
          id: item.id,
          title: item.title,
          body: `${item.episodeCount} episodes - updated ${formatDate(item.updatedAt)}`,
        }))}
      />
      <TaskPanel
        title="Missing metadata"
        icon={AlertCircle}
        items={data.tasks.missingMetadata.map((item) => ({
          id: item.id,
          title: item.title,
          body: [
            !item.coverImageUrl ? "cover image" : "",
            !item.description ? "description" : "",
          ]
            .filter(Boolean)
            .join(", "),
        }))}
      />
      <TaskPanel
        title="Unpublished episodes"
        icon={BookOpen}
        items={data.tasks.unpublishedEpisodes.map((item) => ({
          id: item.id,
          title: `${item.seriesTitle} #${item.episodeNumber}`,
          body: `${item.title} - ${item.imageCount} images`,
        }))}
      />
    </div>
  );
}

function AnalyticsTab({ data }: { data: ArtistWorkbenchResponse | null }) {
  if (!data?.episodePerformance.length) {
    return <EmptyState text="No episode analytics yet." />;
  }

  return (
    <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-white/10 text-xs uppercase text-white/35">
            <tr>
              <th className="py-2">Episode</th>
              <th className="py-2">Status</th>
              <th className="py-2 text-right">Reads</th>
              <th className="py-2 text-right">Purchases</th>
              <th className="py-2 text-right">Revenue</th>
              <th className="py-2 text-right">Conversion</th>
            </tr>
          </thead>
          <tbody>
            {data.episodePerformance.map((item) => (
              <tr key={item.id} className="border-b border-white/5 last:border-0">
                <td className="py-3">
                  <p className="font-bold text-white">{item.seriesTitle}</p>
                  <p className="text-xs text-white/40">
                    #{item.episodeNumber} {item.title}
                  </p>
                </td>
                <td className="py-3 text-white/55">
                  {item.publishedAt ? "Published" : "Unpublished"} - {item.accessType}
                </td>
                <td className="py-3 text-right text-white/55">{item.reads.toLocaleString()}</td>
                <td className="py-3 text-right text-white/55">{item.purchases}</td>
                <td className="py-3 text-right font-bold text-green-300">
                  ${Number(item.revenueUsd).toLocaleString()}
                </td>
                <td className="py-3 text-right text-primary">
                  {item.reads ? `${((item.purchases / item.reads) * 100).toFixed(1)}%` : "0%"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SettlementsTab({ data }: { data: ArtistWorkbenchResponse | null }) {
  if (!data?.settlements.payouts.length) {
    return <EmptyState text="No settlement payouts yet." />;
  }

  return (
    <div className="space-y-4">
      {data.settlements.payouts.map((payout) => (
        <section key={payout.id} className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black text-white">
                  Settlement {(payout.settlementId ?? payout.id).slice(0, 8)}
                </h2>
                <Badge>{payout.status}</Badge>
                <Badge>{payout.shareBps ?? 0} bps</Badge>
              </div>
              <p className="mt-2 text-sm text-white/45">
                {payout.settlement
                  ? `${formatDate(payout.settlement.periodStart)} - ${formatDate(payout.settlement.periodEnd)}`
                  : "Settlement period unavailable"}
              </p>
              {payout.failureReason && (
                <p className="mt-2 text-sm text-red-200">{payout.failureReason}</p>
              )}
              {payout.solanaTxSig && (
                <p className="mt-2 break-all text-xs text-white/35">
                  tx: {payout.solanaTxSig}
                </p>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 text-right">
              <MiniStat label="USD" value={`$${Number(payout.amountUsd).toLocaleString()}`} />
              <MiniStat label="KTN" value={payout.amountKtn ?? "-"} />
              <MiniStat
                label="Paid"
                value={payout.paidAt ? formatDate(payout.paidAt) : "-"}
              />
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

function TaskPanel({
  title,
  icon: Icon,
  items,
}: {
  title: string;
  icon: LucideIcon;
  items: Array<{ id: string; title: string; body: string }>;
}) {
  return (
    <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
      <div className="flex items-center gap-2">
        <Icon className="h-5 w-5 text-primary" />
        <h2 className="text-sm font-black uppercase tracking-[0.12em] text-white">
          {title}
        </h2>
      </div>
      <div className="mt-4 space-y-3">
        {items.length ? (
          items.map((item) => (
            <div key={item.id} className="rounded-md border border-white/5 bg-white/[0.03] p-3">
              <p className="text-sm font-bold text-white">{item.title}</p>
              <p className="mt-1 text-xs text-white/40">{item.body || "Needs review"}</p>
            </div>
          ))
        ) : (
          <div className="rounded-md border border-green-400/20 bg-green-400/10 p-3">
            <p className="inline-flex items-center gap-2 text-sm font-bold text-green-200">
              <CheckCircle2 className="h-4 w-4" />
              Clear
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-white/5 bg-white/[0.03] px-3 py-2">
      <p className="text-xs text-white/35">{label}</p>
      <p className="mt-1 text-sm font-black text-white">{value}</p>
    </div>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-1 text-xs font-bold text-white/65">
      {children}
    </span>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-8 text-center text-sm text-white/45">
      {text}
    </div>
  );
}

function LoadingGrid() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="h-40 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]"
        />
      ))}
    </div>
  );
}

function formatDate(value: string | Date) {
  return new Date(value).toLocaleDateString();
}

function isTabKey(value: string | null): value is TabKey {
  return value === "content" || value === "tasks" || value === "analytics" || value === "settlements";
}
