"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import ArtistEpisodeForm from "@/components/artist/ArtistEpisodeForm";
import { useAuthSession } from "@/hooks/useAuthSession";
import { createArtistEpisode, type ArtistEpisodePayload } from "@/lib/artistSeriesApi";
import { UnauthorizedArtistPage } from "../../../page";

interface NewEpisodeProps {
  params: Promise<{ seriesId: string }>;
}

export default function NewEpisodePage({ params }: NewEpisodeProps) {
  const router = useRouter();
  const { session, isReady } = useAuthSession();
  const [seriesId, setSeriesId] = useState("");

  useEffect(() => {
    void params.then((resolved) => setSeriesId(resolved.seriesId));
  }, [params]);

  if (isReady && (!session || session.user.role !== "ARTIST")) {
    return <UnauthorizedArtistPage />;
  }

  const submit = async (payload: ArtistEpisodePayload) => {
    if (!session || !seriesId) return;
    const episode = await createArtistEpisode(session, seriesId, payload);
    router.push(`/artist/workbench/series/${seriesId}/episodes/${episode.id}`);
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
            Artist Center
          </p>
          <h1 className="mt-2 text-3xl font-black text-white">New episode</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
            Add metadata, pricing, publication date, and image URLs.
          </p>
        </div>
        {seriesId && <ArtistEpisodeForm seriesId={seriesId} onSubmit={submit} />}
      </section>
    </main>
  );
}
