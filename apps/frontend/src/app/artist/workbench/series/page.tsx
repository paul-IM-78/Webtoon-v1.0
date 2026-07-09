"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, BookOpen, Edit3, Plus, RefreshCw } from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import { useI18n } from "@/i18n/I18nProvider";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  fetchArtistSeries,
  type ArtistSeriesListResponse,
} from "@/lib/artistSeriesApi";

export default function ArtistSeriesListPage() {
  const { t } = useI18n();
  const { session, isReady } = useAuthSession();
  const [data, setData] = useState<ArtistSeriesListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session || session.user.role !== "ARTIST") return;
    setIsLoading(true);
    setError(null);
    try {
      setData(await fetchArtistSeries(session));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("artist.series.loadFailed"));
    } finally {
      setIsLoading(false);
    }
  }, [session, t]);

  useEffect(() => {
    if (isReady) void load();
  }, [isReady, load]);

  if (isReady && (!session || session.user.role !== "ARTIST")) {
    return <UnauthorizedArtistPage />;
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
              {t("artist.series.workbench")}
            </p>
            <h1 className="mt-2 text-3xl font-black text-white">
              {t("artist.series.mySeries")}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
              {t("artist.series.listDescription")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void load()}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-bold text-white transition hover:border-primary/40 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              {t("common.refresh")}
            </button>
            <Link
              href="/artist/workbench/series/new"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-white transition hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              {t("artist.series.newSeries")}
            </Link>
          </div>
        </div>

        {error && (
          <div className="mt-6 rounded-lg border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-100">
            {error}
          </div>
        )}

        {isLoading && !data ? (
          <LoadingGrid />
        ) : data?.series.length ? (
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {data.series.map((series) => (
              <article
                key={series.id}
                className="rounded-lg border border-white/10 bg-white/[0.04] p-5"
              >
                <div className="flex items-start gap-4">
                  <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-md border border-white/10 bg-white/[0.04]">
                    {series.coverImageUrl ? (
                      <div
                        aria-hidden="true"
                        className="h-full w-full bg-cover bg-center"
                        style={{
                          backgroundImage: `url("${series.coverImageUrl.replace(
                            /"/g,
                            "%22",
                          )}")`,
                        }}
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-lg font-black text-white">
                        {series.title}
                      </h2>
                      <Badge>{series.status}</Badge>
                      {series.isWaitFree && <Badge>{t("artist.series.isWaitFree")}</Badge>}
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-white/45">
                      {series.shortDescription ||
                        series.description ||
                        t("artist.series.descriptionMissing")}
                    </p>
                    <p className="mt-2 text-xs text-white/35">
                      {series.artistGroup.name} · {series.originalLang} ·{" "}
                      {series.updateDay
                        ? t(`artist.series.day.${series.updateDay}`)
                        : t("artist.series.updateDayNone")}
                    </p>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <MiniStat label={t("artist.series.episodes")} value={series.episodeCount} />
                      <MiniStat label={t("artist.series.views")} value={series.viewCount} />
                      <MiniStat label={t("artist.series.rating")} value={series.ratingAverage} />
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={`/artist/workbench/series/${series.id}`}
                    className="inline-flex items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white"
                  >
                    <Edit3 className="h-4 w-4" />
                    {t("artist.series.editSeries")}
                  </Link>
                  <Link
                    href={`/artist/workbench/series/${series.id}/episodes`}
                    className="inline-flex items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white"
                  >
                    <BookOpen className="h-4 w-4" />
                    Episodes
                  </Link>
                  <Link
                    href={`/webtoon/${series.id}`}
                    className="inline-flex items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white"
                  >
                    {t("artist.series.preview")}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-lg border border-dashed border-white/10 bg-white/[0.04] p-10 text-center">
            <p className="text-lg font-black text-white">
              {t("artist.series.empty")}
            </p>
            <p className="mt-2 text-sm text-white/45">
              {t("artist.series.emptyBody")}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

export function UnauthorizedArtistPage() {
  const { t } = useI18n();
  const { session } = useAuthSession();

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
            {t("artist.series.unauthorizedTitle")}
          </h1>
          <p className="mt-2 text-sm text-white/50">
            {t("artist.series.unauthorizedBody")}
          </p>
          <Link
            href={session ? "/dashboard" : "/wallet"}
            className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-bold text-white"
          >
            {session ? t("unauthorized.goDashboard") : t("unauthorized.goWallet")}
          </Link>
        </div>
      </section>
    </main>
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

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-1 text-xs font-bold text-white/65">
      {children}
    </span>
  );
}

function LoadingGrid() {
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="h-48 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]"
        />
      ))}
    </div>
  );
}
