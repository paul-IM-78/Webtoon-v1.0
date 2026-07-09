"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  fetchArtistEpisodes,
  requestArtistPublication,
  type ArtistEpisodeListResponse,
} from "@/lib/artistSeriesApi";
import { UnauthorizedArtistPage } from "../../page";

interface EpisodeListProps {
  params: Promise<{ seriesId: string }>;
}

export default function ArtistEpisodeListPage({ params }: EpisodeListProps) {
  const { session, isReady } = useAuthSession();
  const [seriesId, setSeriesId] = useState("");
  const [data, setData] = useState<ArtistEpisodeListResponse | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    void params.then((resolved) => setSeriesId(resolved.seriesId));
  }, [params]);

  const load = useCallback(async () => {
    if (!session || session.user.role !== "ARTIST" || !seriesId) return;
    setIsLoading(true);
    setError("");
    try {
      setData(await fetchArtistEpisodes(session, seriesId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load episodes.");
    } finally {
      setIsLoading(false);
    }
  }, [seriesId, session]);

  useEffect(() => {
    if (isReady) void load();
  }, [isReady, load]);

  if (isReady && (!session || session.user.role !== "ARTIST")) {
    return <UnauthorizedArtistPage />;
  }

  const submitPublicationRequest = async () => {
    if (!session || !seriesId) return;
    setIsRequesting(true);
    setError("");
    setNotice("");
    try {
      await requestArtistPublication(session, seriesId);
      setNotice("Publication request submitted.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publication request failed.");
    } finally {
      setIsRequesting(false);
    }
  };

  const latestRequest = data?.publicationRequest;
  const isPendingReview = latestRequest?.status === "PENDING";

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
              Artist Center
            </p>
            <h1 className="mt-2 text-3xl font-black text-white">
              {data?.series.title ?? "Episodes"}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
              Manage episode metadata, pricing, publication dates, and viewer image URLs.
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
              Refresh
            </button>
            <Link
              href={`/artist/workbench/series/${seriesId}/episodes/new`}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-white transition hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              New episode
            </Link>
          </div>
        </div>

        {error && <Notice tone="error">{error}</Notice>}
        {notice && <Notice tone="success">{notice}</Notice>}

        {data && (
          <section className="mt-6 rounded-lg border border-white/10 bg-white/[0.04] p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h2 className="text-lg font-black text-white">Publication readiness</h2>
                <p className="mt-1 text-sm text-white/45">
                  {data.readiness.isReady
                    ? "This series is ready to request publication."
                    : "Complete the checklist before requesting publication."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void submitPublicationRequest()}
                disabled={!data.readiness.isReady || isRequesting || isPendingReview}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-secondary px-4 py-2 text-sm font-bold text-background transition hover:bg-secondary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {isPendingReview
                  ? "Review pending"
                  : isRequesting
                    ? "Requesting"
                    : "Request publication"}
              </button>
            </div>

            {latestRequest && (
              <div className="mt-4 rounded-md border border-white/10 bg-background/50 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>Latest review</Badge>
                  <Badge>{latestRequest.status}</Badge>
                  <span className="text-xs text-white/40">
                    {new Date(latestRequest.updatedAt).toLocaleString()}
                  </span>
                </div>
                {latestRequest.reason && (
                  <p className="mt-2 text-sm leading-6 text-white/60">
                    {latestRequest.reason}
                  </p>
                )}
              </div>
            )}

            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {data.readiness.items.map((item) => (
                <div
                  key={item.key}
                  className="flex items-start gap-2 rounded-md border border-white/5 bg-white/[0.03] p-3"
                >
                  {item.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 text-green-300" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 text-red-300" />
                  )}
                  <div>
                    <p className="text-sm font-bold text-white">{readinessLabel(item.key)}</p>
                    {item.detail && <p className="mt-1 text-xs text-white/40">{item.detail}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {isLoading && !data ? (
          <div className="mt-6 h-52 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]" />
        ) : data?.episodes.length ? (
          <div className="mt-6 space-y-3">
            {data.episodes.map((episode) => {
              const storageKeyCount = episode.images.filter((image) => image.storageKey).length;
              const isMissingPrice =
                episode.accessType === "PAID" && !episode.priceKtn && !episode.priceFiat;

              return (
                <article
                  key={episode.id}
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-5"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-black text-white">
                          #{episode.episodeNumber} {episode.title}
                        </h2>
                        <Badge>{episode.accessType}</Badge>
                        <Badge>{episode.publishedAt ? "Published" : "Unpublished"}</Badge>
                        {episode.imageCount === 0 && <WarningBadge>No images</WarningBadge>}
                        {isMissingPrice && <WarningBadge>Missing price</WarningBadge>}
                      </div>
                      <p className="mt-2 text-sm text-white/45">
                        {episode.imageCount} images ·{" "}
                        {episode.accessType === "PAID"
                          ? `${episode.priceKtn ?? "-"} KTN / $${episode.priceFiat ?? "-"}`
                          : "Free"}
                        {episode.publishedAt &&
                          ` · ${new Date(episode.publishedAt).toLocaleString()}`}
                      </p>
                      {storageKeyCount > 0 && (
                        <p className="mt-1 text-xs text-white/35">
                          Storage keys registered for {storageKeyCount} image(s).
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/viewer/${episode.id}?seriesId=${seriesId}`}
                        className="inline-flex items-center justify-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white"
                      >
                        <Eye className="h-4 w-4" />
                        Preview
                      </Link>
                      <Link
                        href={`/artist/workbench/series/${seriesId}/episodes/${episode.id}`}
                        className="inline-flex items-center justify-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white"
                      >
                        <Edit3 className="h-4 w-4" />
                        Edit episode
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 rounded-lg border border-dashed border-white/10 bg-white/[0.04] p-10 text-center">
            <p className="text-lg font-black text-white">No episodes yet</p>
            <p className="mt-2 text-sm text-white/45">
              Create the first episode before requesting publication.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

function readinessLabel(key: string) {
  const labels: Record<string, string> = {
    title: "Title",
    description: "Description",
    coverImage: "Cover image",
    genre: "Genre",
    updateDay: "Update day",
    episode: "At least one episode",
    episodeImages: "Episode images",
    paidPricing: "Paid pricing",
  };
  return labels[key] ?? key;
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-1 text-xs font-bold text-white/65">
      {children}
    </span>
  );
}

function WarningBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-yellow-300/20 bg-yellow-400/10 px-2 py-1 text-xs font-bold text-yellow-100">
      <AlertTriangle className="h-3 w-3" />
      {children}
    </span>
  );
}

function Notice({ tone, children }: { tone: "error" | "success"; children: React.ReactNode }) {
  return (
    <div
      className={`mt-6 rounded-lg border p-4 text-sm ${
        tone === "error"
          ? "border-red-400/25 bg-red-500/10 text-red-200"
          : "border-green-400/25 bg-green-500/10 text-green-200"
      }`}
    >
      {children}
    </div>
  );
}
