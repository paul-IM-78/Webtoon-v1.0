"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Heart,
  Library,
  Loader2,
  Trash2,
  UserCircle,
  Wallet,
} from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import { useI18n } from "@/i18n/I18nProvider";
import { DEV_FALLBACK_RANKING_WEBTOONS } from "@/lib/fallbackData";
import { apiUrl } from "@/lib/api";
import { authHeaders, type AuthSession } from "@/lib/auth";
import { useAuthSession } from "@/hooks/useAuthSession";

type TabKey = "FAVORITES" | "PURCHASES" | "HISTORY";

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

interface LibrarySeries {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  shortDescription: string | null;
  coverImageUrl: string | null;
  bannerImageUrl: string | null;
  ageRating: string | null;
  updateDay: string | null;
  viewCount: string;
  likeCount: number;
  favoriteCount: number;
  ratingAverage: number;
  ratingCount: number;
  isFeatured: boolean;
  isWaitFree: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  views?: string;
  status: string;
  author: string;
  genres: string[];
  episodeCount: number;
  latestEpisode: {
    id: string;
    episodeNumber: number;
    title: string;
    accessType: string;
    publishedAt: string | null;
  } | null;
  updatedAt: string;
}

interface LibrarySummary {
  profile: {
    id: string;
    email: string;
    nickname: string;
    avatarUrl: string | null;
    walletAddress: string | null;
    ktnBalance: string;
    preferredLang: string;
    createdAt: string;
  };
  stats: {
    favorites: number;
    purchases: number;
    readHistory: number;
  };
}

interface FavoriteItem {
  id: string;
  createdAt: string;
  series: LibrarySeries;
}

interface PurchaseItem {
  id: string;
  method: string;
  amount: string;
  purchasedAt: string;
  episode: {
    id: string;
    title: string;
    episodeNumber: number;
    accessType: string;
  };
  series: LibrarySeries;
}

interface HistoryItem {
  id: string;
  readAt: string;
  scrollPosition: number;
  episode: {
    id: string;
    title: string;
    episodeNumber: number;
    accessType: string;
  };
  series: LibrarySeries;
}

interface ToastMessage {
  id: string;
  type: "SUCCESS" | "ERROR";
  message: string;
}

async function fetchLibrary<T>(path: string, session: AuthSession): Promise<T> {
  const response = await fetch(apiUrl(path), {
    cache: "no-store",
    headers: authHeaders(session),
  });

  if (!response.ok) {
    throw new Error(`Library API failed: ${response.status}`);
  }

  const payload = (await response.json()) as ApiEnvelope<T>;
  return payload.data;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function formatBalance(value: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "0";
  return parsed.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
}

export default function MyPage() {
  const { connected, publicKey } = useWallet();
  const { t } = useI18n();
  const { session: authSession, isReady } = useAuthSession();
  const [activeTab, setActiveTab] = useState<TabKey>("FAVORITES");
  const [summary, setSummary] = useState<LibrarySummary | null>(null);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [purchases, setPurchases] = useState<PurchaseItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFallback, setIsFallback] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const walletLabel = useMemo(() => {
    if (connected && publicKey) {
      const address = publicKey.toBase58();
      return `${address.slice(0, 4)}...${address.slice(-4)}`;
    }

    return summary?.profile.walletAddress
      ? `${summary.profile.walletAddress.slice(0, 4)}...${summary.profile.walletAddress.slice(-4)}`
      : t("mypage.disconnectedWallet");
  }, [connected, publicKey, summary, t]);

  useEffect(() => {
    let cancelled = false;

    async function loadLibrary() {
      if (!authSession) {
        setSummary(null);
        setFavorites([]);
        setPurchases([]);
        setHistory([]);
        setIsFallback(false);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setIsFallback(false);

      try {
        const [summaryData, favoriteData, purchaseData, historyData] =
          await Promise.all([
            fetchLibrary<LibrarySummary>("/library/summary/me", authSession),
            fetchLibrary<FavoriteItem[]>("/library/favorites/me", authSession),
            fetchLibrary<PurchaseItem[]>("/library/purchases/me", authSession),
            fetchLibrary<HistoryItem[]>("/library/history/me", authSession),
          ]);

        if (cancelled) return;

        setSummary(summaryData);
        setFavorites(favoriteData);
        setPurchases(purchaseData);
        setHistory(historyData);
      } catch (error) {
        console.error(error);
        if (cancelled) return;

        setIsFallback(true);
        setSummary(null);
        setFavorites(
          DEV_FALLBACK_RANKING_WEBTOONS.slice(0, 4).map((webtoon) => ({
            id: `fallback-${webtoon.id}`,
            createdAt: new Date().toISOString(),
            series: {
              id: webtoon.id,
              slug: webtoon.slug,
              title: webtoon.title,
              description: null,
              shortDescription: webtoon.shortDescription,
              coverImageUrl: webtoon.thumbnail,
              bannerImageUrl: webtoon.bannerImageUrl,
              ageRating: webtoon.ageRating,
              updateDay: webtoon.updateDay,
              viewCount: webtoon.viewCount,
              likeCount: webtoon.likeCount,
              favoriteCount: webtoon.favoriteCount,
              ratingAverage: webtoon.ratingAverage,
              ratingCount: webtoon.ratingCount,
              isFeatured: webtoon.isFeatured,
              isWaitFree: webtoon.isWaitFree,
              seoTitle: webtoon.seoTitle,
              seoDescription: webtoon.seoDescription,
              views: webtoon.views,
              status: "FALLBACK",
              author: webtoon.author,
              genres: [webtoon.genre],
              episodeCount: 0,
              latestEpisode: null,
              updatedAt: new Date().toISOString(),
            },
          })),
        );
        setPurchases([]);
        setHistory([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    loadLibrary();

    return () => {
      cancelled = true;
    };
  }, [authSession]);

  const addToast = (type: "SUCCESS" | "ERROR", message: string) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 2600);
  };

  const removeFavorite = async (seriesId: string) => {
    if (isFallback) {
      addToast("ERROR", t("mypage.fallbackCannotEdit"));
      return;
    }

    const previous = favorites;
    setFavorites((prev) => prev.filter((item) => item.series.id !== seriesId));

    try {
      if (!authSession) {
        throw new Error(t("payment.authRequired"));
      }

      await fetch(apiUrl(`/library/favorites/me/${seriesId}`), {
        method: "DELETE",
        headers: authHeaders(authSession),
      });
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                favorites: Math.max(0, prev.stats.favorites - 1),
              },
            }
          : prev,
      );
      addToast("SUCCESS", t("mypage.removeSuccess"));
    } catch (error) {
      console.error(error);
      setFavorites(previous);
      addToast("ERROR", t("mypage.removeFailed"));
    }
  };

  const stats = summary?.stats ?? {
    favorites: favorites.length,
    purchases: purchases.length,
    readHistory: history.length,
  };

  return (
    <main className="min-h-screen bg-background pb-20">
      <GlobalNavigationBar
        isLoggedIn={Boolean(authSession)}
        ktnBalance={Number(summary?.profile.ktnBalance ?? 0)}
      />

      <div className="mx-auto max-w-6xl px-4 pt-24 sm:px-6 lg:px-8">
        {!isReady ? (
          <div className="h-72 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]" />
        ) : !authSession ? (
          <section className="mb-8 rounded-lg border border-white/10 bg-white/[0.04] p-8 text-center">
            <UserCircle className="mx-auto mb-4 h-14 w-14 text-white/35" />
            <h1 className="text-2xl font-black text-white">
              {t("mypage.authTitle")}
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm text-white/55">
              {t("mypage.authBody")}
            </p>
            <Link
              href="/wallet"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary/90"
            >
              <Wallet className="h-4 w-4" />
              {t("mypage.authCta")}
            </Link>
          </section>
        ) : (
          <section className="mb-8 border-b border-white/10 pb-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="flex items-center gap-5">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5">
                {summary?.profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={summary.profile.avatarUrl}
                    alt={summary.profile.nickname}
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  <UserCircle className="h-12 w-12 text-white/45" />
                )}
              </div>

              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-primary">
                  {t("mypage.library")}
                </p>
                <h1 className="text-3xl font-black text-white">
                  {summary?.profile.nickname ?? authSession.user.nickname}
                </h1>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-white/60">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1">
                    <Wallet className="h-3.5 w-3.5 text-primary" />
                    {walletLabel}
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">
                    {formatBalance(summary?.profile.ktnBalance ?? "0")} KTN
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 md:w-[360px]">
              <StatBox label={t("mypage.favorites")} value={stats.favorites} />
              <StatBox label={t("mypage.purchases")} value={stats.purchases} />
              <StatBox label={t("mypage.history")} value={stats.readHistory} />
            </div>
          </div>
          </section>
        )}

        {authSession && isFallback && (
          <div className="mb-6 rounded-lg border border-warning/25 bg-warning/10 px-4 py-3 text-sm text-warning">
            {t("mypage.fallbackNotice")}
          </div>
        )}

        {authSession && (
          <div className="mb-7 flex gap-2 overflow-x-auto border-b border-white/10">
            <TabButton
              active={activeTab === "FAVORITES"}
              icon={<Heart className="h-4 w-4" />}
            label={t("mypage.favoriteTab")}
              onClick={() => setActiveTab("FAVORITES")}
            />
            <TabButton
              active={activeTab === "PURCHASES"}
              icon={<Library className="h-4 w-4" />}
            label={t("mypage.purchaseTab")}
              onClick={() => setActiveTab("PURCHASES")}
            />
            <TabButton
              active={activeTab === "HISTORY"}
              icon={<Clock className="h-4 w-4" />}
            label={t("mypage.historyTab")}
              onClick={() => setActiveTab("HISTORY")}
            />
          </div>
        )}

        {authSession && isLoading ? (
          <div className="flex h-64 items-center justify-center text-white/60">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            {t("mypage.loading")}
          </div>
        ) : authSession ? (
          <AnimatePresence mode="wait">
            {activeTab === "FAVORITES" && (
              <motion.div
                key="favorites"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
              >
                {favorites.length > 0 ? (
                  favorites.map((item) => (
                    <SeriesCard
                      key={item.id}
                      series={item.series}
                      meta={`${formatDate(item.createdAt)} ${t("mypage.addedMeta")}`}
                      onRemove={() => removeFavorite(item.series.id)}
                      episodeSuffix={t("mypage.episodeCountSuffix")}
                      readySoon={t("common.readySoon")}
                      removeLabel={t("mypage.removeFavorite")}
                    />
                  ))
                ) : (
                  <EmptyState text={t("mypage.emptyFavorites")} />
                )}
              </motion.div>
            )}

            {activeTab === "PURCHASES" && (
              <motion.div
                key="purchases"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="space-y-3"
              >
                {purchases.length > 0 ? (
                  purchases.map((item) => (
                    <EpisodeRow
                      key={item.id}
                      href={`/viewer/${item.episode.id}?seriesId=${item.series.id}`}
                      image={item.series.coverImageUrl}
                      title={item.series.title}
                      subtitle={`${item.episode.episodeNumber}${t("mypage.episodeCountSuffix")} · ${item.episode.title}`}
                      meta={`${item.method} · ${item.amount} · ${formatDate(item.purchasedAt)}`}
                    />
                  ))
                ) : (
                  <EmptyState text={t("mypage.emptyPurchases")} />
                )}
              </motion.div>
            )}

            {activeTab === "HISTORY" && (
              <motion.div
                key="history"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="space-y-3"
              >
                {history.length > 0 ? (
                  history.map((item) => (
                    <EpisodeRow
                      key={item.id}
                      href={`/viewer/${item.episode.id}?seriesId=${item.series.id}`}
                      image={item.series.coverImageUrl}
                      title={item.series.title}
                      subtitle={`${item.episode.episodeNumber}${t("mypage.episodeCountSuffix")} · ${item.episode.title}`}
                      meta={`${Math.round(item.scrollPosition)}% ${t("mypage.progressPoint")} · ${formatDate(item.readAt)}`}
                    />
                  ))
                ) : (
                  <EmptyState text={t("mypage.emptyHistory")} />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        ) : null}
      </div>

      <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col gap-3">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 40, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`pointer-events-auto flex items-center gap-3 rounded-lg border p-4 shadow-lg backdrop-blur-md ${
                toast.type === "SUCCESS"
                  ? "border-green-500/20 bg-green-500/10 text-green-300"
                  : "border-red-500/20 bg-red-500/10 text-red-300"
              }`}
            >
              {toast.type === "SUCCESS" ? (
                <CheckCircle2 className="h-5 w-5 shrink-0" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0" />
              )}
              <p className="text-sm font-medium">{toast.message}</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </main>
  );
}

function StatBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4 text-center">
      <div className="text-2xl font-black text-white">{value}</div>
      <div className="mt-1 text-xs text-white/50">{label}</div>
    </div>
  );
}

function TabButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex shrink-0 items-center gap-2 px-4 py-3 text-sm font-bold transition ${
        active ? "text-white" : "text-white/45 hover:text-white/80"
      }`}
    >
      {icon}
      {label}
      {active && (
        <motion.span
          layoutId="library-tab-indicator"
          className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
        />
      )}
    </button>
  );
}

function SeriesCard({
  series,
  meta,
  onRemove,
  episodeSuffix,
  readySoon,
  removeLabel,
}: {
  series: LibrarySeries;
  meta: string;
  onRemove?: () => void;
  episodeSuffix: string;
  readySoon: string;
  removeLabel: string;
}) {
  const imageSrc =
    series.coverImageUrl ?? `https://picsum.photos/seed/${series.id}/300/400`;

  return (
    <article className="group">
      <Link href={`/webtoon/${series.id}`} className="block">
        <div className="relative mb-3 aspect-[3/4] overflow-hidden rounded-lg border border-white/10 bg-white/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageSrc}
            alt={series.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <div className="absolute left-2 top-2 rounded-md bg-black/55 px-2 py-1 text-[11px] font-bold text-white">
            {series.episodeCount > 0
              ? `${series.episodeCount}${episodeSuffix}`
              : readySoon}
          </div>
          {onRemove && (
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onRemove();
              }}
              className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-black/45 text-white/70 transition hover:border-red-400/40 hover:text-red-300"
              aria-label={removeLabel}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
        <h2 className="truncate text-sm font-bold text-white">
          {series.title}
        </h2>
        <p className="truncate text-xs text-white/55">{series.author}</p>
        <p className="mt-1 truncate text-xs text-white/35">{meta}</p>
      </Link>
    </article>
  );
}

function EpisodeRow({
  href,
  image,
  title,
  subtitle,
  meta,
}: {
  href: string;
  image: string | null;
  title: string;
  subtitle: string;
  meta: string;
}) {
  const imageSrc =
    image ?? `https://picsum.photos/seed/${encodeURIComponent(title)}/300/400`;

  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-lg border border-white/10 bg-white/[0.04] p-3 transition hover:border-primary/40 hover:bg-white/[0.07]"
    >
      <div className="h-20 w-14 shrink-0 overflow-hidden rounded-md bg-white/5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageSrc}
          alt={title}
          className="h-full w-full object-cover"
        />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-sm font-bold text-white">{title}</h2>
        <p className="mt-1 truncate text-sm text-white/65">{subtitle}</p>
        <p className="mt-2 truncate text-xs text-white/40">{meta}</p>
      </div>
      <BookOpen className="h-5 w-5 shrink-0 text-primary" />
    </Link>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="col-span-full flex h-56 items-center justify-center rounded-lg border border-dashed border-white/10 text-sm text-white/45">
      {text}
    </div>
  );
}
