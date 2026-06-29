"use client";

import { useRouter } from "next/navigation";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import ArtistSeriesForm from "@/components/artist/ArtistSeriesForm";
import { useI18n } from "@/i18n/I18nProvider";
import { useAuthSession } from "@/hooks/useAuthSession";
import { createArtistSeries, type ArtistSeriesPayload } from "@/lib/artistSeriesApi";
import { UnauthorizedArtistPage } from "../page";

export default function NewArtistSeriesPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { session, isReady } = useAuthSession();

  if (isReady && (!session || session.user.role !== "ARTIST")) {
    return <UnauthorizedArtistPage />;
  }

  const submit = async (payload: ArtistSeriesPayload) => {
    if (!session) return;
    const series = await createArtistSeries(session, payload);
    router.push(`/artist/workbench/series/${series.id}`);
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <GlobalNavigationBar
        isLoggedIn={Boolean(session)}
        ktnBalance={Number(session?.user.ktnBalance ?? 0)}
      />
      <section className="mx-auto max-w-5xl px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        <div className="mb-6 border-b border-white/10 pb-6">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">
            {t("artist.series.workbench")}
          </p>
          <h1 className="mt-2 text-3xl font-black text-white">
            {t("artist.series.createSeries")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
            {t("artist.series.createDescription")}
          </p>
        </div>
        {session && <ArtistSeriesForm mode="create" onSubmit={submit} />}
      </section>
    </main>
  );
}
