"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, Heart, MoreVertical, Share2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import PaymentModal from "@/components/PaymentModal";
import { useI18n } from "@/i18n/I18nProvider";
import { apiUrl } from "@/lib/api";
import { authHeaders, getAuthSession } from "@/lib/auth";

const RECENT_EPISODES_STORAGE_KEY = "ktoon.recentEpisodes";
const VIEWER_PROGRESS_STORAGE_KEY = "ktoon.viewerProgress";
const MAX_LOCAL_PROGRESS_ITEMS = 100;
const LOCAL_SAVE_DELAY_MS = 700;
const SERVER_SAVE_DELAY_MS = 2200;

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

  const lastScrollYRef = useRef(0);
  const localSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serverSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoreAttemptedRef = useRef(false);
  const userScrollIntentRef = useRef(false);

  const eagerImageCount = useMemo(() => Math.min(images.length, 2), [images]);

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

  useEffect(() => {
    restoreAttemptedRef.current = false;
    userScrollIntentRef.current = false;
    setLoadedEagerImages(0);
    setViewerNotice("");
    clearSaveTimers();
  }, [clearSaveTimers, episodeId, seriesId]);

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

  const handlePaymentSuccess = () => {
    setTimeout(() => {
      router.push(`/viewer/${Number(episodeId) + 1}?seriesId=${seriesId}`);
    }, 500);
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

      <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col bg-neutral-900">
        {isImageFallback && (
          <div className="mt-16 border-b border-warning/20 bg-warning/10 px-4 py-3 text-center text-xs text-warning">
            {t("viewer.imageFallback")}
          </div>
        )}

        {!isImageFallback && imageSource && (
          <div className="sr-only">Image source: {imageSource}</div>
        )}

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
      </div>

      <PaymentModal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        onSuccess={handlePaymentSuccess}
        episodeId={episodeId}
        episodeTitle={`${t("viewer.episodePrefix")} ${Number(episodeId) + 1}${t("viewer.episodeSuffix")} (${t("viewer.preview")})`}
        priceKtn={3}
      />
    </main>
  );
}
