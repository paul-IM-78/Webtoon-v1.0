"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Heart,
  Loader2,
  PlayCircle,
  SkipBack,
  SkipForward,
} from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import WebtoonMetaHero from "@/components/webtoon/WebtoonMetaHero";
import WalletDashboardBar from "@/components/webtoon/WalletDashboardBar";
import EpisodeList from "@/components/webtoon/EpisodeList";
import EpisodePurchaseSheet from "@/components/webtoon/EpisodePurchaseSheet";
import SeriesReviews from "@/components/webtoon/SeriesReviews";
import {
  DEV_FALLBACK_EPISODES,
  DEV_FALLBACK_WEBTOON_DETAIL,
} from "@/lib/webtoonFallbackData";
import type { EpisodeItem, WebtoonDetail } from "@/lib/webtoonFallbackData";
import { apiUrl } from "@/lib/api";
import { useI18n } from "@/i18n/I18nProvider";
import {
  authHeaders,
  getAuthChangeEventName,
  getAuthSession,
  type AuthSession,
} from "@/lib/auth";

const RECENT_EPISODES_STORAGE_KEY = "ktoon.recentEpisodes";

interface RecentEpisodeRecord {
  seriesId: string;
  episodeId: string;
  scrollPosition?: number;
  scrollY?: number;
  progressRatio?: number;
  lastReadAt?: string;
  completed?: boolean;
  updatedAt: string;
}

type RecentEpisodeStore = Record<string, RecentEpisodeRecord>;

interface LibraryHistoryItem {
  scrollPosition?: number;
  progressRatio?: number;
  episode?: {
    id?: string;
    episodeNumber?: number;
  };
  series?: {
    id?: string;
  };
}

interface FavoriteItem {
  series?: {
    id?: string;
  };
}

interface PurchasedEpisodeItem {
  episode?: {
    id?: string;
  };
  series?: {
    id?: string;
  };
}

function compactCount(value: number) {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

function parseEpisodeDate(episode: EpisodeItem) {
  const parsed = Date.parse(episode.date);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getFirstEpisode(episodes: EpisodeItem[]) {
  return (
    [...episodes].sort((a, b) => {
      if (a.number !== b.number) return a.number - b.number;
      return parseEpisodeDate(a) - parseEpisodeDate(b);
    })[0] ?? null
  );
}

function getLatestEpisode(episodes: EpisodeItem[]) {
  return (
    [...episodes].sort((a, b) => {
      if (a.number !== b.number) return b.number - a.number;
      return parseEpisodeDate(b) - parseEpisodeDate(a);
    })[0] ?? null
  );
}

function buildViewerUrl(
  episode: EpisodeItem,
  seriesId: string,
  resumePosition?: number,
) {
  const params = new URLSearchParams({ seriesId });
  if (resumePosition && resumePosition > 0) {
    params.set("resume", String(resumePosition));
  }
  return `/viewer/${encodeURIComponent(episode.id)}?${params.toString()}`;
}

function readRecentEpisode(seriesId: string) {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(RECENT_EPISODES_STORAGE_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw) as RecentEpisodeStore;
    return store[seriesId] ?? null;
  } catch {
    window.localStorage.removeItem(RECENT_EPISODES_STORAGE_KEY);
    return null;
  }
}

export default function WebtoonDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useI18n();
  const seriesId = (params?.id as string) || "1";

  const [ktnBalance, setKtnBalance] = useState(0);
  const [webtoon, setWebtoon] = useState<WebtoonDetail>(
    DEV_FALLBACK_WEBTOON_DETAIL,
  );
  const [episodes, setEpisodes] = useState<EpisodeItem[]>(DEV_FALLBACK_EPISODES);
  const [isFallback, setIsFallback] = useState(true);
  const [isDetailLoading, setIsDetailLoading] = useState(true);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [serverHistory, setServerHistory] = useState<LibraryHistoryItem[]>([]);
  const [localRecentEpisode, setLocalRecentEpisode] =
    useState<RecentEpisodeRecord | null>(null);
  const [purchasedEpisodeIds, setPurchasedEpisodeIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [isFavorite, setIsFavorite] = useState(
    Boolean(DEV_FALLBACK_WEBTOON_DETAIL.isFavorite),
  );
  const [favoriteCount, setFavoriteCount] = useState(
    DEV_FALLBACK_WEBTOON_DETAIL.favoriteCount,
  );
  const [isFavoriteLoading, setIsFavoriteLoading] = useState(false);
  const [ctaNotice, setCtaNotice] = useState("");
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [selectedEpisode, setSelectedEpisode] = useState<EpisodeItem | null>(
    null,
  );

  const firstEpisode = useMemo(() => getFirstEpisode(episodes), [episodes]);
  const latestEpisode = useMemo(() => getLatestEpisode(episodes), [episodes]);
  const hasEpisodes = episodes.length > 0;
  const lastReadEpisodeId = useMemo(() => {
    const episodeIds = new Set(episodes.map((episode) => episode.id));

    if (authSession) {
      const matchedHistory = serverHistory.find(
        (item) => item.series?.id === seriesId,
      );
      const episodeId = matchedHistory?.episode?.id;
      return episodeId && episodeIds.has(episodeId) ? episodeId : null;
    }

    return localRecentEpisode?.episodeId &&
      episodeIds.has(localRecentEpisode.episodeId)
      ? localRecentEpisode.episodeId
      : null;
  }, [authSession, episodes, localRecentEpisode, seriesId, serverHistory]);

  useEffect(() => {
    const syncSession = () => {
      const session = getAuthSession();
      setAuthSession(session);
      setKtnBalance(Number(session?.user.ktnBalance ?? 0));
    };

    syncSession();
    window.addEventListener(getAuthChangeEventName(), syncSession);
    return () => {
      window.removeEventListener(getAuthChangeEventName(), syncSession);
    };
  }, []);

  useEffect(() => {
    const syncRecentEpisode = () => {
      setLocalRecentEpisode(readRecentEpisode(seriesId));
    };

    syncRecentEpisode();
    window.addEventListener("storage", syncRecentEpisode);
    return () => {
      window.removeEventListener("storage", syncRecentEpisode);
    };
  }, [seriesId]);

  useEffect(() => {
    let isMounted = true;

    async function fetchDetail() {
      setIsDetailLoading(true);
      try {
        const res = await fetch(apiUrl(`/webtoons/${seriesId}`), {
          headers: authHeaders(authSession),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        if (!isMounted) return;
        const nextWebtoon = data.webtoon ?? DEV_FALLBACK_WEBTOON_DETAIL;
        setWebtoon(nextWebtoon);
        setFavoriteCount(Number(nextWebtoon.favoriteCount ?? 0));
        if (typeof nextWebtoon.isFavorite === "boolean") {
          setIsFavorite(nextWebtoon.isFavorite);
        }
        setEpisodes(Array.isArray(data.episodes) ? data.episodes : []);
        setIsFallback(!data.webtoon);
      } catch (error) {
        console.error("Failed to fetch webtoon detail", error);
        if (!isMounted) return;
        setWebtoon(DEV_FALLBACK_WEBTOON_DETAIL);
        setEpisodes(DEV_FALLBACK_EPISODES);
        setFavoriteCount(DEV_FALLBACK_WEBTOON_DETAIL.favoriteCount);
        setIsFavorite(Boolean(DEV_FALLBACK_WEBTOON_DETAIL.isFavorite));
        setIsFallback(true);
      } finally {
        if (isMounted) setIsDetailLoading(false);
      }
    }

    fetchDetail();
    return () => {
      isMounted = false;
    };
  }, [authSession, seriesId]);

  useEffect(() => {
    let isMounted = true;

    async function fetchLibraryState() {
      if (!authSession) {
        setServerHistory([]);
        setPurchasedEpisodeIds(new Set());
        setIsFavorite(false);
        return;
      }

      setIsFavoriteLoading(true);
      try {
        const [favoriteRes, historyRes, purchaseRes] = await Promise.all([
          fetch(apiUrl("/library/favorites/me"), {
            headers: authHeaders(authSession),
          }),
          fetch(apiUrl("/library/history/me"), {
            headers: authHeaders(authSession),
          }),
          fetch(apiUrl("/library/purchases/me"), {
            headers: authHeaders(authSession),
          }),
        ]);

        if (!isMounted) return;

        if (favoriteRes.ok) {
          const favoriteJson = await favoriteRes.json();
          const favorites = (favoriteJson.data ?? []) as FavoriteItem[];
          setIsFavorite(
            favorites.some((item) => item.series?.id === seriesId),
          );
        }

        if (historyRes.ok) {
          const historyJson = await historyRes.json();
          setServerHistory((historyJson.data ?? []) as LibraryHistoryItem[]);
        }

        if (purchaseRes.ok) {
          const purchaseJson = await purchaseRes.json();
          const purchases = (purchaseJson.data ?? []) as PurchasedEpisodeItem[];
          setPurchasedEpisodeIds(
            new Set(
              purchases
                .filter((item) => item.series?.id === seriesId)
                .map((item) => item.episode?.id)
                .filter((id): id is string => Boolean(id)),
            ),
          );
        }
      } catch (error) {
        console.error("Failed to fetch library state", error);
      } finally {
        if (isMounted) setIsFavoriteLoading(false);
      }
    }

    fetchLibraryState();
    return () => {
      isMounted = false;
    };
  }, [authSession, seriesId]);

  const updateFavoriteCount = (nextCount: number) => {
    const normalized = Math.max(0, nextCount);
    setFavoriteCount(normalized);
    setWebtoon((prev) => ({
      ...prev,
      favoriteCount: normalized,
      subscribers: compactCount(normalized),
    }));
  };

  const updateReviewSummary = (summary: {
    ratingAverage: number;
    ratingCount: number;
  }) => {
    setWebtoon((prev) => ({
      ...prev,
      rating: summary.ratingAverage,
      ratingAverage: summary.ratingAverage,
      ratingCount: summary.ratingCount,
    }));
  };

  const handlePurchaseClick = (episode: EpisodeItem) => {
    if (
      Boolean(episode.purchased || episode.isPurchased) ||
      purchasedEpisodeIds.has(episode.id)
    ) {
      openEpisode(episode, "webtoon.cta.openEpisode", {
        allowPaidNavigation: true,
      });
      return;
    }

    setSelectedEpisode(episode);
    setIsPaymentOpen(true);
  };

  const openEpisode = (
    episode: EpisodeItem | null,
    noticeKey: string,
    options: { allowPaidNavigation?: boolean; resumePosition?: number } = {},
  ) => {
    if (!episode) {
      setCtaNotice(t("webtoon.cta.noEpisodes"));
      return;
    }

    const isPurchased =
      Boolean(episode.purchased || episode.isPurchased) ||
      purchasedEpisodeIds.has(episode.id);

    if (!options.allowPaidNavigation && !episode.isFree && !isPurchased) {
      setCtaNotice(t("webtoon.cta.purchaseRequired"));
      handlePurchaseClick(episode);
      return;
    }

    setCtaNotice(t(noticeKey));
    router.push(buildViewerUrl(episode, seriesId, options.resumePosition));
  };

  const handleContinueReading = () => {
    const matchedHistory = authSession
      ? serverHistory.find((item) => item.series?.id === seriesId)
      : null;
    const recentEpisode = authSession ? null : localRecentEpisode;
    const lastReadEpisode = episodes.find(
      (episode) =>
        episode.id ===
        (authSession ? matchedHistory?.episode?.id : recentEpisode?.episodeId),
    );

    if (lastReadEpisode) {
      openEpisode(lastReadEpisode, "webtoon.cta.continueRecent", {
        allowPaidNavigation: true,
        resumePosition: authSession
          ? matchedHistory?.scrollPosition
          : recentEpisode?.scrollPosition,
      });
      return;
    }

    openEpisode(firstEpisode, "webtoon.cta.continueFirst");
  };

  const handleToggleFavorite = async () => {
    if (!authSession) {
      setCtaNotice(t("webtoon.cta.loginRequired"));
      return;
    }

    const previousFavorite = isFavorite;
    const previousCount = favoriteCount;
    const nextFavorite = !previousFavorite;
    const nextCount = previousCount + (nextFavorite ? 1 : -1);

    setIsFavorite(nextFavorite);
    updateFavoriteCount(nextCount);
    setIsFavoriteLoading(true);
    setCtaNotice("");

    try {
      const res = await fetch(apiUrl(`/library/favorites/me/${seriesId}`), {
        method: nextFavorite ? "POST" : "DELETE",
        headers: authHeaders(authSession),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setCtaNotice(
        t(
          nextFavorite
            ? "webtoon.cta.favoriteAdded"
            : "webtoon.cta.favoriteRemoved",
        ),
      );
    } catch (error) {
      console.error("Failed to update favorite", error);
      setIsFavorite(previousFavorite);
      updateFavoriteCount(previousCount);
      setCtaNotice(t("webtoon.cta.favoriteFailed"));
    } finally {
      setIsFavoriteLoading(false);
    }
  };

  const handleEpisodePurchased = (episodeId: string) => {
    setPurchasedEpisodeIds((current) => new Set([...current, episodeId]));
    setEpisodes((current) =>
      current.map((episode) =>
        episode.id === episodeId
          ? { ...episode, purchased: true, isPurchased: true }
          : episode,
      ),
    );
    setIsPaymentOpen(false);
    const purchasedEpisode =
      episodes.find((episode) => episode.id === episodeId) ?? selectedEpisode;
    setSelectedEpisode(null);
    if (purchasedEpisode) {
      router.push(buildViewerUrl(purchasedEpisode, seriesId));
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <GlobalNavigationBar
        isLoggedIn={Boolean(authSession)}
        ktnBalance={ktnBalance}
      />

      <div className="pt-16">
        <WebtoonMetaHero webtoon={webtoon} />
      </div>

      {isFallback && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
          <div className="rounded-xl border border-warning/20 bg-warning/10 px-4 py-3 text-xs text-warning">
            {t("webtoon.fallbackNotice")}
          </div>
        </div>
      )}

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
        <div className="rounded-xl border border-white/10 bg-surface/80 p-4 shadow-sm">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={handleContinueReading}
              disabled={isDetailLoading || !hasEpisodes}
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-3 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isDetailLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlayCircle className="h-4 w-4" />
              )}
              <span className="truncate">{t("webtoon.cta.continue")}</span>
            </button>

            <button
              type="button"
              onClick={() => openEpisode(firstEpisode, "webtoon.cta.openFirst")}
              disabled={isDetailLoading || !hasEpisodes}
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/10 bg-background px-3 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
            >
              <SkipBack className="h-4 w-4" />
              <span className="truncate">{t("webtoon.cta.firstEpisode")}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openEpisode(latestEpisode, "webtoon.cta.openLatest")
              }
              disabled={isDetailLoading || !hasEpisodes}
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/10 bg-background px-3 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
            >
              <SkipForward className="h-4 w-4" />
              <span className="truncate">{t("webtoon.cta.latestEpisode")}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFavorite}
              disabled={isFavoriteLoading}
              aria-pressed={isFavorite}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-semibold transition-colors disabled:cursor-wait disabled:opacity-70 ${
                isFavorite
                  ? "border-danger/30 bg-danger/10 text-danger hover:bg-danger/15"
                  : "border-white/10 bg-background text-foreground hover:bg-surface"
              }`}
            >
              {isFavoriteLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Heart
                  className={`h-4 w-4 ${isFavorite ? "fill-current" : ""}`}
                />
              )}
              <span className="truncate">
                {t(
                  isFavorite
                    ? "webtoon.cta.unfavorite"
                    : "webtoon.cta.favorite",
                )}
              </span>
            </button>
          </div>

          <div className="mt-3 flex flex-col gap-2 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
            <span>
              {favoriteCount.toLocaleString()}{" "}
              {t("webtoon.cta.favoriteCount")}
            </span>
            <span className={ctaNotice ? "text-foreground" : "text-muted/70"}>
              {ctaNotice ||
                (!hasEpisodes
                  ? t("webtoon.cta.noEpisodes")
                  : t("webtoon.cta.ready"))}
            </span>
          </div>
        </div>
      </section>

      <WalletDashboardBar balance={ktnBalance} />

      <EpisodeList
        episodes={episodes}
        latestEpisodeId={latestEpisode?.id ?? null}
        lastReadEpisodeId={lastReadEpisodeId}
        purchasedEpisodeIds={purchasedEpisodeIds}
        onOpen={(episode) =>
          openEpisode(episode, "webtoon.cta.openEpisode", {
            allowPaidNavigation: true,
          })
        }
        onPurchase={handlePurchaseClick}
      />

      <SeriesReviews
        seriesId={seriesId}
        initialSummary={{
          ratingAverage: Number(webtoon.ratingAverage ?? webtoon.rating ?? 0),
          ratingCount: Number(webtoon.ratingCount ?? 0),
        }}
        onSummaryChange={updateReviewSummary}
      />

      <EpisodePurchaseSheet
        episode={
          selectedEpisode ? { ...selectedEpisode, seriesId } : null
        }
        open={isPaymentOpen}
        onClose={() => {
          setIsPaymentOpen(false);
          setSelectedEpisode(null);
        }}
        onPurchased={handleEpisodePurchased}
        onPending={(paymentId) => {
          setCtaNotice(
            `${t("payment.pendingTitle")} ${paymentId ? `(${paymentId})` : ""}`,
          );
        }}
      />
    </main>
  );
}
