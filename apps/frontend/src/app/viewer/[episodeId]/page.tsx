"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Heart,
  List,
  Lock,
  MoreVertical,
  Share2,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import EpisodeComments from "@/components/webtoon/EpisodeComments";
import EpisodePurchaseSheet from "@/components/webtoon/EpisodePurchaseSheet";
import { useI18n } from "@/i18n/I18nProvider";
import { apiUrl } from "@/lib/api";
import { authHeaders, getAuthSession } from "@/lib/auth";

const RECENT_EPISODES_STORAGE_KEY = "ktoon.recentEpisodes";
const VIEWER_PROGRESS_STORAGE_KEY = "ktoon.viewerProgress";
const VIEWER_ANON_ID_STORAGE_KEY = "ktoon.viewerAnonId";
const MAX_LOCAL_PROGRESS_ITEMS = 100;
const LOCAL_SAVE_DELAY_MS = 700;
const SERVER_SAVE_DELAY_MS = 2200;
const WATERMARK_ENABLED =
  process.env.NEXT_PUBLIC_VIEWER_WATERMARK_ENABLED !== "false";

interface ViewerProgressRecord {
  seriesId: string;
  episodeId: string;
  scrollY: number;
  scrollPosition: number;
  progressRatio: number;
  updatedAt: string;
  lastReadAt: string;
  completed: boolean;
}

type ViewerProgressStore = Record<string, ViewerProgressRecord>;
type RecentEpisodeStore = Record<string, ViewerProgressRecord>;

interface LibraryHistoryItem {
  scrollPosition?: number;
  episode?: {
    id?: string;
  };
  series?: {
    id?: string;
  };
}

interface ViewerEpisodeItem {
  id: string;
  number: number;
  episodeNumber?: number;
  title: string;
  accessType?: "FREE" | "PAID";
  isFree?: boolean;
  priceKtn?: number;
  priceFiat?: number | null;
  purchased?: boolean;
  isPurchased?: boolean;
  publishedAt?: string | null;
  createdAt?: string | null;
  date?: string;
}

interface PurchasedEpisodeItem {
  episode?: {
    id?: string;
  };
  series?: {
    id?: string;
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getScrollableHeight() {
  if (typeof window === "undefined") return 0;
  return Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight,
  );
}

function getProgressRatio(scrollY: number) {
  const maxScroll = getScrollableHeight();
  if (maxScroll <= 0) return 0;
  return clamp(scrollY / maxScroll, 0, 1);
}

function normalizeScrollTarget(record?: Partial<ViewerProgressRecord> | null) {
  if (!record) return 0;

  const maxScroll = getScrollableHeight();
  const scrollY = Number(record.scrollY ?? record.scrollPosition ?? 0);
  const ratio = Number(record.progressRatio ?? 0);

  if (maxScroll <= 0) return Math.max(scrollY, 0);
  if (scrollY > 0 && scrollY <= maxScroll) return clamp(scrollY, 0, maxScroll);
  if (ratio > 0) return clamp(maxScroll * clamp(ratio, 0, 1), 0, maxScroll);

  return 0;
}

function readJsonStore<T extends Record<string, unknown>>(key: string): T {
  if (typeof window === "undefined") return {} as T;

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : ({} as T);
  } catch {
    window.localStorage.removeItem(key);
    return {} as T;
  }
}

function writeLimitedProgress(
  key: string,
  store: ViewerProgressStore,
  limit = MAX_LOCAL_PROGRESS_ITEMS,
) {
  if (typeof window === "undefined") return;

  const limited = Object.fromEntries(
    Object.entries(store)
      .sort(
        ([, a], [, b]) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .slice(0, limit),
  );

  window.localStorage.setItem(key, JSON.stringify(limited));
}

function readLocalProgress(episodeId: string, seriesId: string) {
  const progressStore =
    readJsonStore<ViewerProgressStore>(VIEWER_PROGRESS_STORAGE_KEY);
  const recentStore =
    readJsonStore<RecentEpisodeStore>(RECENT_EPISODES_STORAGE_KEY);

  return progressStore[episodeId] ?? recentStore[seriesId] ?? null;
}

function saveLocalProgress(record: ViewerProgressRecord) {
  if (typeof window === "undefined") return;

  try {
    const progressStore =
      readJsonStore<ViewerProgressStore>(VIEWER_PROGRESS_STORAGE_KEY);
    progressStore[record.episodeId] = record;
    writeLimitedProgress(VIEWER_PROGRESS_STORAGE_KEY, progressStore);

    const recentStore =
      readJsonStore<RecentEpisodeStore>(RECENT_EPISODES_STORAGE_KEY);
    recentStore[record.seriesId] = record;
    writeLimitedProgress(RECENT_EPISODES_STORAGE_KEY, recentStore);
  } catch (error) {
    console.error("Failed to save viewer progress locally", error);
  }
}

function buildProgressRecord(
  seriesId: string,
  episodeId: string,
  scrollY = typeof window === "undefined" ? 0 : window.scrollY,
): ViewerProgressRecord {
  const progressRatio = getProgressRatio(scrollY);
  const now = new Date().toISOString();

  return {
    seriesId,
    episodeId,
    scrollY,
    scrollPosition: scrollY,
    progressRatio,
    updatedAt: now,
    lastReadAt: now,
    completed: progressRatio >= 0.95,
  };
}

function getEpisodeNumber(episode: ViewerEpisodeItem) {
  return Number(episode.episodeNumber ?? episode.number ?? 0);
}

function getEpisodeTimestamp(episode: ViewerEpisodeItem) {
  const raw = episode.publishedAt ?? episode.createdAt ?? episode.date ?? "";
  const parsed = Date.parse(raw.replace(/\./g, "-"));
  return Number.isFinite(parsed) ? parsed : 0;
}

function sortEpisodesForNavigation(episodes: ViewerEpisodeItem[]) {
  return [...episodes].sort((a, b) => {
    const numberA = getEpisodeNumber(a);
    const numberB = getEpisodeNumber(b);
    if (numberA !== numberB) return numberA - numberB;

    const dateDiff = getEpisodeTimestamp(a) - getEpisodeTimestamp(b);
    if (dateDiff !== 0) return dateDiff;

    return a.id.localeCompare(b.id);
  });
}

function findCurrentEpisodeIndex(
  episodes: ViewerEpisodeItem[],
  currentEpisodeId: string,
) {
  const numericEpisodeId = Number(currentEpisodeId);

  return episodes.findIndex((episode) => {
    if (episode.id === currentEpisodeId) return true;
    return (
      Number.isFinite(numericEpisodeId) &&
      getEpisodeNumber(episode) === numericEpisodeId
    );
  });
}

function isEpisodePurchased(
  episode: ViewerEpisodeItem | null,
  purchasedEpisodeIds: Set<string>,
) {
  if (!episode) return false;
  return (
    Boolean(episode.purchased || episode.isPurchased) ||
    purchasedEpisodeIds.has(episode.id)
  );
}

function isEpisodeAccessible(
  episode: ViewerEpisodeItem | null,
  purchasedEpisodeIds: Set<string>,
) {
  if (!episode) return false;
  return (
    episode.isFree ||
    episode.accessType === "FREE" ||
    isEpisodePurchased(episode, purchasedEpisodeIds)
  );
}

function viewerHref(episode: ViewerEpisodeItem, seriesId: string) {
  const params = new URLSearchParams({ seriesId });
  return `/viewer/${encodeURIComponent(episode.id)}?${params.toString()}`;
}

function shortIdentifier(value: string, prefix = "user") {
  const compact = value.replace(/[^a-zA-Z0-9]/g, "");
  if (!compact) return prefix;
  if (compact.length <= 12) return `${prefix}_${compact}`;
  return `${prefix}_${compact.slice(0, 6)}${compact.slice(-4)}`;
}

function shortWalletAddress(value: string) {
  if (value.length <= 12) return `wallet_${value}`;
  return `wallet_${value.slice(0, 6)}${value.slice(-4)}`;
}

function getOrCreateAnonymousViewerId() {
  if (typeof window === "undefined") return "anon_pending";

  const existing = window.localStorage.getItem(VIEWER_ANON_ID_STORAGE_KEY);
  if (existing) return existing;

  const random =
    typeof window.crypto?.getRandomValues === "function"
      ? Array.from(window.crypto.getRandomValues(new Uint8Array(4)))
          .map((byte) => byte.toString(36).padStart(2, "0"))
          .join("")
          .slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  const anonId = `anon_${random}`;
  window.localStorage.setItem(VIEWER_ANON_ID_STORAGE_KEY, anonId);
  return anonId;
}

function getViewerWatermarkIdentifier() {
  const authSession = getAuthSession();
  if (!authSession) return getOrCreateAnonymousViewerId();

  if (authSession.user.walletAddress) {
    return shortWalletAddress(authSession.user.walletAddress);
  }

  if (authSession.user.id) {
    return shortIdentifier(authSession.user.id, "user");
  }

  if (authSession.user.nickname) {
    return shortIdentifier(authSession.user.nickname, "user");
  }

  return getOrCreateAnonymousViewerId();
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName.toLowerCase();
  return (
    tagName === "input" ||
    tagName === "textarea" ||
    tagName === "select" ||
    target.isContentEditable
  );
}

export default function WebtoonViewerPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const episodeId = (params?.episodeId as string) || "1";
  const seriesId = searchParams.get("seriesId") || "1";
  const resumePosition = Number(searchParams.get("resume") ?? 0);

  const [isNavVisible, setIsNavVisible] = useState(true);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [episodeTitle, setEpisodeTitle] = useState("");
  const [imageSource, setImageSource] = useState("");
  const [isImageFallback, setIsImageFallback] = useState(false);
  const [isLoadingImages, setIsLoadingImages] = useState(true);
  const [loadedEagerImages, setLoadedEagerImages] = useState(0);
  const [viewerNotice, setViewerNotice] = useState("");
  const [watermarkIdentifier, setWatermarkIdentifier] = useState("");
  const [seriesTitle, setSeriesTitle] = useState("");
  const [episodes, setEpisodes] = useState<ViewerEpisodeItem[]>([]);
  const [purchasedEpisodeIds, setPurchasedEpisodeIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [paymentEpisode, setPaymentEpisode] =
    useState<ViewerEpisodeItem | null>(null);

  const lastScrollYRef = useRef(0);
  const localSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serverSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoreAttemptedRef = useRef(false);
  const userScrollIntentRef = useRef(false);
  const protectionNoticeShownRef = useRef(false);

  const eagerImageCount = useMemo(() => Math.min(images.length, 2), [images]);
  const sortedEpisodes = useMemo(
    () => sortEpisodesForNavigation(episodes),
    [episodes],
  );
  const currentEpisodeIndex = useMemo(
    () => findCurrentEpisodeIndex(sortedEpisodes, episodeId),
    [episodeId, sortedEpisodes],
  );
  const currentEpisode =
    currentEpisodeIndex >= 0 ? sortedEpisodes[currentEpisodeIndex] : null;
  const previousEpisode =
    currentEpisodeIndex > 0 ? sortedEpisodes[currentEpisodeIndex - 1] : null;
  const nextEpisode =
    currentEpisodeIndex >= 0 && currentEpisodeIndex < sortedEpisodes.length - 1
      ? sortedEpisodes[currentEpisodeIndex + 1]
      : null;
  const watermarkEpisodeNumber = currentEpisode
    ? getEpisodeNumber(currentEpisode)
    : episodeId;
  const watermarkText = `K-TOON · ${watermarkIdentifier || "viewer"} · EP ${watermarkEpisodeNumber}`;

  const clearSaveTimers = useCallback(() => {
    if (localSaveTimerRef.current) {
      clearTimeout(localSaveTimerRef.current);
      localSaveTimerRef.current = null;
    }
    if (serverSaveTimerRef.current) {
      clearTimeout(serverSaveTimerRef.current);
      serverSaveTimerRef.current = null;
    }
  }, []);

  const saveServerProgress = useCallback(
    (record: ViewerProgressRecord, keepalive = false) => {
      const authSession = getAuthSession();
      if (!authSession) return;

      fetch(apiUrl("/webtoons/history/me"), {
        method: "POST",
        keepalive,
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(authSession),
        },
        body: JSON.stringify({
          episodeId: record.episodeId,
          seriesId: record.seriesId,
          scrollPosition: record.scrollPosition,
          progressRatio: record.progressRatio,
        }),
      }).catch((error) => {
        console.error("Failed to save read history", error);
        setViewerNotice(t("viewer.progressSaveFailed"));
      });
    },
    [t],
  );

  const saveCurrentProgress = useCallback(
    (options: { immediateServer?: boolean; keepalive?: boolean } = {}) => {
      if (typeof window === "undefined") return;

      const record = buildProgressRecord(seriesId, episodeId);
      saveLocalProgress(record);

      if (options.immediateServer) {
        saveServerProgress(record, options.keepalive);
      }
    },
    [episodeId, saveServerProgress, seriesId],
  );

  const scheduleProgressSave = useCallback(() => {
    if (localSaveTimerRef.current) clearTimeout(localSaveTimerRef.current);
    if (serverSaveTimerRef.current) clearTimeout(serverSaveTimerRef.current);

    localSaveTimerRef.current = setTimeout(() => {
      saveCurrentProgress();
    }, LOCAL_SAVE_DELAY_MS);

    serverSaveTimerRef.current = setTimeout(() => {
      saveCurrentProgress({ immediateServer: true });
    }, SERVER_SAVE_DELAY_MS);
  }, [saveCurrentProgress]);

  const showProtectionNotice = useCallback(() => {
    if (protectionNoticeShownRef.current) return;
    protectionNoticeShownRef.current = true;
    setViewerNotice(t("viewer.contentProtectionRestricted"));
    window.setTimeout(() => setViewerNotice(""), 2800);
  }, [t]);

  useEffect(() => {
    restoreAttemptedRef.current = false;
    userScrollIntentRef.current = false;
    setLoadedEagerImages(0);
    setViewerNotice("");
    clearSaveTimers();
  }, [clearSaveTimers, episodeId, seriesId]);

  useEffect(() => {
    setWatermarkIdentifier(getViewerWatermarkIdentifier());
  }, []);

  useEffect(() => {
    const handleProtectedShortcut = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;
      const key = event.key.toLowerCase();
      const isSaveOrPrint = key === "s" || key === "p";
      if (!isSaveOrPrint || !(event.ctrlKey || event.metaKey)) return;

      event.preventDefault();
      showProtectionNotice();
    };

    window.addEventListener("keydown", handleProtectedShortcut);
    return () => {
      window.removeEventListener("keydown", handleProtectedShortcut);
    };
  }, [showProtectionNotice]);

  useEffect(() => {
    const fetchEpisode = async () => {
      setIsLoadingImages(true);
      try {
        const authSession = getAuthSession();
        const res = await fetch(
          apiUrl(`/webtoons/${seriesId}/episodes/${episodeId}`),
          {
            headers: authHeaders(authSession),
          },
        );
        if (res.ok) {
          const data = await res.json();
          setImages(data.images || []);
          setEpisodeTitle(data.title);
          setImageSource(data.imageSource || "");
          setIsImageFallback(Boolean(data.isFallback));
        }
      } catch (error) {
        console.error("Failed to fetch episode", error);
      } finally {
        setIsLoadingImages(false);
      }
    };

    fetchEpisode();
  }, [episodeId, seriesId]);

  useEffect(() => {
    let isMounted = true;

    async function fetchSeriesEpisodes() {
      try {
        const authSession = getAuthSession();
        const res = await fetch(apiUrl(`/webtoons/${seriesId}`), {
          headers: authHeaders(authSession),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        if (!isMounted) return;

        setSeriesTitle(String(data.webtoon?.title ?? ""));
        setEpisodes(Array.isArray(data.episodes) ? data.episodes : []);
      } catch (error) {
        console.error("Failed to fetch viewer episode navigation", error);
        if (!isMounted) return;
        setSeriesTitle("");
        setEpisodes([]);
      }
    }

    fetchSeriesEpisodes();

    return () => {
      isMounted = false;
    };
  }, [seriesId]);

  useEffect(() => {
    let isMounted = true;

    async function fetchPurchases() {
      const authSession = getAuthSession();
      if (!authSession) {
        setPurchasedEpisodeIds(new Set());
        return;
      }

      try {
        const res = await fetch(apiUrl("/library/purchases/me"), {
          headers: authHeaders(authSession),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const json = await res.json();
        const purchases = (json.data ?? []) as PurchasedEpisodeItem[];
        if (!isMounted) return;

        setPurchasedEpisodeIds(
          new Set(
            purchases
              .filter((item) => item.series?.id === seriesId)
              .map((item) => item.episode?.id)
              .filter((id): id is string => Boolean(id)),
          ),
        );
      } catch (error) {
        console.error("Failed to fetch purchased episodes for viewer", error);
        if (isMounted) setPurchasedEpisodeIds(new Set());
      }
    }

    fetchPurchases();

    return () => {
      isMounted = false;
    };
  }, [seriesId]);

  useEffect(() => {
    const markUserIntent = () => {
      if (!restoreAttemptedRef.current) {
        userScrollIntentRef.current = true;
      }
    };

    window.addEventListener("wheel", markUserIntent, { passive: true });
    window.addEventListener("touchstart", markUserIntent, { passive: true });
    window.addEventListener("keydown", markUserIntent);
    return () => {
      window.removeEventListener("wheel", markUserIntent);
      window.removeEventListener("touchstart", markUserIntent);
      window.removeEventListener("keydown", markUserIntent);
    };
  }, []);

  useEffect(() => {
    if (isLoadingImages || restoreAttemptedRef.current) return;
    if (eagerImageCount > 0 && loadedEagerImages < eagerImageCount) return;
    if (userScrollIntentRef.current) return;

    let cancelled = false;

    async function restoreProgress() {
      restoreAttemptedRef.current = true;
      let record: Partial<ViewerProgressRecord> | null = null;

      if (resumePosition > 0) {
        record = {
          seriesId,
          episodeId,
          scrollY: resumePosition,
          scrollPosition: resumePosition,
        };
      } else {
        record = readLocalProgress(episodeId, seriesId);

        const authSession = getAuthSession();
        if (authSession) {
          try {
            const res = await fetch(apiUrl("/library/history/me"), {
              headers: authHeaders(authSession),
            });
            if (res.ok) {
              const json = await res.json();
              const history = (json.data ?? []) as LibraryHistoryItem[];
              const matched = history.find(
                (item) =>
                  item.episode?.id === episodeId || item.series?.id === seriesId,
              );
              if (matched?.scrollPosition && matched.scrollPosition > 0) {
                record = {
                  seriesId,
                  episodeId,
                  scrollY: matched.scrollPosition,
                  scrollPosition: matched.scrollPosition,
                };
              }
            }
          } catch (error) {
            console.error("Failed to fetch read history for restore", error);
          }
        }
      }

      if (cancelled || userScrollIntentRef.current) return;

      const target = normalizeScrollTarget(record);
      if (target <= 0) return;

      const restore = (behavior: ScrollBehavior) => {
        window.scrollTo({ top: normalizeScrollTarget(record), behavior });
      };

      requestAnimationFrame(() => {
        restore("auto");
        window.setTimeout(() => restore("auto"), 450);
        window.setTimeout(() => restore("smooth"), 1200);
      });
      setViewerNotice(t("viewer.progressRestored"));
      window.setTimeout(() => setViewerNotice(""), 2600);
    }

    restoreProgress();

    return () => {
      cancelled = true;
    };
  }, [
    eagerImageCount,
    episodeId,
    isLoadingImages,
    loadedEagerImages,
    resumePosition,
    seriesId,
    t,
  ]);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      if (currentScrollY < 50) {
        setIsNavVisible(true);
      } else if (currentScrollY > lastScrollYRef.current) {
        setIsNavVisible(false);
      } else {
        setIsNavVisible(true);
      }

      lastScrollYRef.current = currentScrollY;
      scheduleProgressSave();
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [scheduleProgressSave]);

  useEffect(() => {
    const flush = () => {
      clearSaveTimers();
      saveCurrentProgress({ immediateServer: true, keepalive: true });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush();
    };

    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      flush();
    };
  }, [clearSaveTimers, saveCurrentProgress]);

  const openEpisode = (episode: ViewerEpisodeItem | null) => {
    if (!episode) return;

    saveCurrentProgress({ immediateServer: true });

    if (!isEpisodeAccessible(episode, purchasedEpisodeIds)) {
      setPaymentEpisode(episode);
      setIsPaymentOpen(true);
      setViewerNotice(t("viewer.paidEpisodeNotice"));
      window.setTimeout(() => setViewerNotice(""), 2600);
      return;
    }

    router.push(viewerHref(episode, seriesId));
  };

  const handlePaymentSuccess = () => {
    const targetEpisode = paymentEpisode;
    setPurchasedEpisodeIds((current) => new Set([...current, targetEpisode?.id ?? episodeId]));
    setEpisodes((current) =>
      current.map((episode) =>
        episode.id === (targetEpisode?.id ?? episodeId)
          ? { ...episode, purchased: true, isPurchased: true }
          : episode,
      ),
    );
    setIsPaymentOpen(false);
    setPaymentEpisode(null);

    if (targetEpisode) {
      router.push(viewerHref(targetEpisode, seriesId));
    }
  };

  return (
    <main className="relative min-h-screen bg-black text-white">
      <AnimatePresence>
        {isNavVisible && (
          <motion.div
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-white/10 bg-black/80 px-4 backdrop-blur-md"
          >
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.back()}
                className="rounded-full p-2 transition-colors hover:bg-white/10"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <div>
                <p className="text-xs font-bold text-primary">
                  {t("viewer.original")}
                </p>
                <h1 className="max-w-[200px] truncate text-sm font-semibold">
                  {episodeTitle ||
                    `${t("viewer.episodePrefix")} ${episodeId}${t("viewer.episodeSuffix")}`}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button className="rounded-full p-2 transition-colors hover:bg-white/10">
                <Heart className="h-5 w-5" />
              </button>
              <button className="rounded-full p-2 transition-colors hover:bg-white/10">
                <Share2 className="h-5 w-5" />
              </button>
              <button className="rounded-full p-2 transition-colors hover:bg-white/10">
                <MoreVertical className="h-5 w-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {viewerNotice && (
        <div className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full border border-primary/30 bg-black/85 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur">
          {viewerNotice}
        </div>
      )}

      <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col bg-neutral-900 pb-[calc(5.75rem+env(safe-area-inset-bottom))]">
        {isImageFallback && (
          <div className="mt-16 border-b border-warning/20 bg-warning/10 px-4 py-3 text-center text-xs text-warning">
            {t("viewer.imageFallback")}
          </div>
        )}

        {!isImageFallback && imageSource && (
          <div className="sr-only">Image source: {imageSource}</div>
        )}

        <div
          className="relative select-none"
          style={{ WebkitUserSelect: "none" }}
          onContextMenu={(event) => {
            event.preventDefault();
            showProtectionNotice();
          }}
        >
          {isLoadingImages ? (
            <div className="space-y-4 px-4 pt-20">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[560px] w-full animate-pulse rounded bg-neutral-800"
                />
              ))}
            </div>
          ) : images.length > 0 ? (
            images.map((src, idx) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={src}
                src={src}
                alt={`${episodeTitle || `${t("viewer.episodePrefix")} ${episodeId}${t("viewer.episodeSuffix")}`} ${idx + 1}${t("viewer.pageSuffix")}`}
                className="h-auto w-full select-none object-cover"
                loading={idx < 2 ? "eager" : "lazy"}
                draggable={false}
                onDragStart={(event) => {
                  event.preventDefault();
                  showProtectionNotice();
                }}
                onLoad={() => {
                  if (idx < 2) {
                    setLoadedEagerImages((count) => Math.min(count + 1, 2));
                  }
                }}
              />
            ))
          ) : (
            <div className="flex min-h-[60vh] items-center justify-center px-4 pt-20 text-center text-sm text-white/50">
              {t("viewer.emptyImages")}
            </div>
          )}

          {WATERMARK_ENABLED && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 overflow-hidden opacity-[0.08] mix-blend-screen"
            >
              <div className="-ml-20 -mt-16 grid w-[140%] grid-cols-2 gap-x-12 gap-y-24 text-[11px] font-semibold uppercase tracking-[0.28em] text-white sm:grid-cols-3">
                {Array.from({ length: 96 }).map((_, index) => (
                  <span
                    key={index}
                    className="block rotate-[-18deg] whitespace-nowrap"
                  >
                    {watermarkText}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="relative z-10 mt-[-150px] flex flex-col items-center justify-center bg-gradient-to-t from-black via-black to-transparent px-4 py-32 pb-40">
          <div className="mb-12 h-px w-full max-w-md bg-white/10" />

          <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-surface/50 p-8 text-center backdrop-blur-md">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/20">
              <span className="text-sm font-black">KTN</span>
            </div>
            <h3 className="mb-2 text-xl font-bold text-white">
              {t("viewer.enjoyedTitle")}
            </h3>
            <p className="mb-8 text-sm text-white/60">
              {t("viewer.enjoyedBody")}
            </p>

            <button
              onClick={() => setIsPaymentOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-4 font-bold text-white shadow-[0_0_20px_rgba(var(--primary),0.3)] transition-all hover:scale-[1.02] hover:bg-primary/90 active:scale-95"
            >
              {t("viewer.nextEpisode")}
              <span className="ml-2 rounded-lg border border-white/10 bg-black/20 px-2 py-1 text-xs font-black">
                3 KTN
              </span>
            </button>
          </div>
        </div>

        <EpisodeComments episodeId={episodeId} />
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-black/90 px-3 pt-2 backdrop-blur-md"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto max-w-2xl">
          <div className="mb-2 flex items-center justify-between gap-3 px-1 text-[11px] text-white/55">
            <span className="truncate">
              {currentEpisode
                ? `${t("viewer.currentEpisode")} ${getEpisodeNumber(currentEpisode)}${t("viewer.episodeSuffix")}`
                : t("viewer.currentEpisode")}
            </span>
            {seriesTitle && <span className="truncate">{seriesTitle}</span>}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={!previousEpisode}
              onClick={() => openEpisode(previousEpisode)}
              className="flex h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2 text-xs font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
              aria-label={t("viewer.openPreviousEpisode")}
            >
              <ChevronLeft className="h-4 w-4 flex-shrink-0" />
              <span className="truncate">
                {previousEpisode
                  ? isEpisodeAccessible(previousEpisode, purchasedEpisodeIds)
                    ? t("viewer.previousEpisode")
                    : t("viewer.paidEpisode")
                  : t("viewer.firstEpisodeNotice")}
              </span>
              {previousEpisode &&
                !isEpisodeAccessible(previousEpisode, purchasedEpisodeIds) && (
                  <Lock className="h-3.5 w-3.5 flex-shrink-0 text-secondary" />
                )}
            </button>

            <button
              type="button"
              onClick={() => {
                saveCurrentProgress({ immediateServer: true });
                router.push(`/webtoon/${encodeURIComponent(seriesId)}#episodes`);
              }}
              className="flex h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-primary/35 bg-primary/15 px-2 text-xs font-semibold text-primary transition hover:bg-primary/25"
              aria-label={t("viewer.goToSeriesDetail")}
            >
              <List className="h-4 w-4 flex-shrink-0" />
              <span className="truncate">{t("viewer.episodeList")}</span>
            </button>

            <button
              type="button"
              disabled={!nextEpisode}
              onClick={() => openEpisode(nextEpisode)}
              className="flex h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2 text-xs font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
              aria-label={t("viewer.openNextEpisode")}
            >
              {nextEpisode &&
                !isEpisodeAccessible(nextEpisode, purchasedEpisodeIds) && (
                  <Lock className="h-3.5 w-3.5 flex-shrink-0 text-secondary" />
                )}
              <span className="truncate">
                {nextEpisode
                  ? isEpisodeAccessible(nextEpisode, purchasedEpisodeIds)
                    ? t("viewer.nextEpisodeShort")
                    : t("viewer.paidEpisode")
                  : t("viewer.lastEpisodeNotice")}
              </span>
              <ChevronRight className="h-4 w-4 flex-shrink-0" />
            </button>
          </div>

          {nextEpisode &&
            !isEpisodeAccessible(nextEpisode, purchasedEpisodeIds) && (
              <p className="mt-2 flex items-center justify-center gap-1 text-[11px] text-secondary">
                <BookOpen className="h-3.5 w-3.5" />
                {t("viewer.payThenReadNext")}
              </p>
            )}
        </div>
      </nav>

      <EpisodePurchaseSheet
        open={isPaymentOpen}
        onClose={() => {
          setIsPaymentOpen(false);
          setPaymentEpisode(null);
        }}
        onPurchased={handlePaymentSuccess}
        onPending={(paymentId) => {
          setViewerNotice(
            `${t("payment.pendingTitle")} ${paymentId ? `(${paymentId})` : ""}`,
          );
          window.setTimeout(() => setViewerNotice(""), 3200);
        }}
        episode={
          paymentEpisode
            ? {
                ...paymentEpisode,
                seriesId,
                episodeNumber: getEpisodeNumber(paymentEpisode),
              }
            : null
        }
      />
    </main>
  );
}
