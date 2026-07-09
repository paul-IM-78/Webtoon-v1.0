"use client";

import { useCallback, useEffect, useState } from "react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import ArtistEpisodeForm from "@/components/artist/ArtistEpisodeForm";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  fetchArtistEpisodeDetail,
  replaceArtistEpisodeImages,
  updateArtistEpisode,
  uploadArtistEpisodeImage,
  type ArtistEpisodePayload,
  type ArtistManagedEpisode,
} from "@/lib/artistSeriesApi";
import { UnauthorizedArtistPage } from "../../../page";

interface EditEpisodeProps {
  params: Promise<{ seriesId: string; episodeId: string }>;
}

export default function EditEpisodePage({ params }: EditEpisodeProps) {
  const { session, isReady } = useAuthSession();
  const [ids, setIds] = useState({ seriesId: "", episodeId: "" });
  const [episode, setEpisode] = useState<ArtistManagedEpisode | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    void params.then(setIds);
  }, [params]);

  const load = useCallback(async () => {
    if (!session || session.user.role !== "ARTIST" || !ids.seriesId || !ids.episodeId) return;
    setIsLoading(true);
    setError("");
    try {
      setEpisode(await fetchArtistEpisodeDetail(session, ids.seriesId, ids.episodeId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load episode.");
    } finally {
      setIsLoading(false);
    }
  }, [ids.episodeId, ids.seriesId, session]);

  useEffect(() => {
    if (isReady) void load();
  }, [isReady, load]);

  if (isReady && (!session || session.user.role !== "ARTIST")) {
    return <UnauthorizedArtistPage />;
  }

  const submit = async (
    payload: ArtistEpisodePayload,
    images: ArtistEpisodePayload["images"],
  ) => {
    if (!session) return;
    const updated = await updateArtistEpisode(session, ids.seriesId, ids.episodeId, payload);
    if (images) {
      setEpisode(await replaceArtistEpisodeImages(session, ids.seriesId, updated.id, images));
    } else {
      setEpisode(updated);
    }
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
          <h1 className="mt-2 text-3xl font-black text-white">Edit episode</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
            Update episode metadata and replace the viewer image URL list.
          </p>
        </div>
        {error && (
          <div className="mb-6 rounded-lg border border-red-400/25 bg-red-500/10 p-4 text-sm text-red-200">
            {error}
          </div>
        )}
        {isLoading && !episode ? (
          <div className="h-96 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]" />
        ) : episode ? (
          <ArtistEpisodeForm
            seriesId={ids.seriesId}
            initialEpisode={episode}
            onSubmit={submit}
            onUploadImage={async (file, onProgress) => {
              if (!session) throw new Error("Artist session is required.");
              const updated = await uploadArtistEpisodeImage(
                session,
                ids.seriesId,
                ids.episodeId,
                file,
                onProgress,
              );
              setEpisode(updated);
              return updated;
            }}
          />
        ) : null}
      </section>
    </main>
  );
}
