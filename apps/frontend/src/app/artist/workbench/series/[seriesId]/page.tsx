"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import ArtistSeriesForm from "@/components/artist/ArtistSeriesForm";
import { useI18n } from "@/i18n/I18nProvider";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  fetchArtistSeriesDetail,
  updateArtistSeries,
  type ArtistManagedSeries,
  type ArtistSeriesPayload,
} from "@/lib/artistSeriesApi";
import { UnauthorizedArtistPage } from "../page";

export default function EditArtistSeriesPage() {
  const { t } = useI18n();
  const params = useParams<{ seriesId: string }>();
  const { session, isReady } = useAuthSession();
  const [series, setSeries] = useState<ArtistManagedSeries | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session || session.user.role !== "ARTIST") return;
    setIsLoading(true);
    setError(null);
    try {
      setSeries(await fetchArtistSeriesDetail(session, params.seriesId));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("artist.series.loadFailed"));
    } finally {
      setIsLoading(false);
    }
  }, [params.seriesId, session, t]);

  useEffect(() => {
    if (isReady) void load();
  }, [isReady, load]);

  if (isReady && (!session || session.user.role !== "ARTIST")) {
    return <UnauthorizedArtistPage />;
  }

  const submit = async (payload: ArtistSeriesPayload) => {
    if (!session) return;
    setSeries(await updateArtistSeries(session, params.seriesId, payload));
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <GlobalNavigationBar
        isLoggedIn={Boolean(session)}
        ktnBalance={Number(session?.user.ktnBalance ?? 0)}
      />
      <section className="mx-auto max-w-5xl px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">
              {t("artist.series.workbench")}
            </p>
            <h1 className="mt-2 text-3xl font-black text-white">
              {t("artist.series.editSeries")}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
              {t("artist.series.editDescription")}
            </p>
          </div>
          <Link
            href={`/artist/workbench/series/${params.seriesId}/episodes`}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-bold text-white transition hover:bg-primary/90"
          >
            Manage episodes
          </Link>
        </div>

        {error && (
          <div className="rounded-lg border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-100">
            {error}
          </div>
        )}

        {isLoading && !series ? (
          <div className="h-96 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]" />
        ) : series ? (
          <ArtistSeriesForm
            mode="edit"
            initialSeries={series}
            onSubmit={submit}
          />
        ) : null}
      </section>
    </main>
  );
}
