"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import WebtoonCard from "@/components/WebtoonCard";
import { useI18n } from "@/i18n/I18nProvider";
import { apiUrl } from "@/lib/api";
import {
  DEV_FALLBACK_CURATION_FANTASY,
  type Webtoon,
} from "@/lib/fallbackData";

type StatusFilter = "" | "ONGOING" | "COMPLETED" | "HIATUS";
type UpdateDayFilter =
  | ""
  | "MON"
  | "TUE"
  | "WED"
  | "THU"
  | "FRI"
  | "SAT"
  | "SUN"
  | "IRREGULAR";
type SortFilter = "latest" | "popular" | "rating" | "new" | "favorite";

interface Genre {
  id: string;
  name: string;
}

interface SearchResponse {
  items?: unknown[];
  results?: unknown[];
  pagination?: {
    page?: number;
    limit?: number;
    totalCount?: number;
    totalPages?: number;
    hasMore?: boolean;
    hasNextPage?: boolean;
  };
}

interface QueryState {
  keyword: string;
  status: StatusFilter;
  updateDay: UpdateDayFilter;
  genre: string;
  sort: SortFilter;
  isWaitFree: boolean;
  hasFreeEpisode: boolean;
  page: number;
  limit: number;
}

const fallbackGenres: Genre[] = [
  { id: "fantasy", name: "Fantasy" },
  { id: "action", name: "Action" },
  { id: "romance", name: "Romance" },
  { id: "drama", name: "Drama" },
  { id: "comedy", name: "Comedy" },
];

const statuses: StatusFilter[] = ["", "ONGOING", "COMPLETED", "HIATUS"];
const updateDays: UpdateDayFilter[] = [
  "",
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "SUN",
  "IRREGULAR",
];
const sorts: SortFilter[] = ["popular", "rating", "new", "favorite", "latest"];

function compactCount(value: unknown) {
  const count = Number(value ?? 0);
  if (!Number.isFinite(count)) return "0";
  if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1)}B`;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}

function readNumber(value: string | null, fallback: number, max?: number) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return max ? Math.min(parsed, max) : parsed;
}

function normalizeWebtoon(item: unknown, index: number): Webtoon {
  const source = item as Partial<Webtoon> & {
    thumbnail?: string | null;
    views?: string | null;
    rating?: number | null;
    status?: string | null;
  };
  const ratingAverage = Number(source.ratingAverage ?? source.rating ?? 0);
  const viewCount = String(source.viewCount ?? "0");
  const genre = String(source.genre ?? source.genres?.[0] ?? "General");

  return {
    id: String(source.id ?? `discovery-${index}`),
    slug: String(source.slug ?? source.id ?? `discovery-${index}`),
    title: String(source.title ?? "Untitled"),
    author: String(source.author ?? "K-TOON"),
    genre,
    genres: source.genres ?? [genre],
    thumbnail:
      source.thumbnail ||
      source.coverImageUrl ||
      source.bannerImageUrl ||
      `https://picsum.photos/seed/discovery-${index}/300/400`,
    coverImageUrl: source.coverImageUrl ?? source.thumbnail ?? null,
    shortDescription: source.shortDescription ?? null,
    bannerImageUrl: source.bannerImageUrl ?? source.coverImageUrl ?? null,
    ageRating: source.ageRating ?? null,
    updateDay: source.updateDay ?? null,
    viewCount,
    likeCount: Number(source.likeCount ?? 0),
    favoriteCount: Number(source.favoriteCount ?? 0),
    ratingAverage,
    ratingCount: Number(source.ratingCount ?? 0),
    isFeatured: Boolean(source.isFeatured),
    isWaitFree: Boolean(source.isWaitFree),
    status: source.status ?? "ONGOING",
    seoTitle: source.seoTitle ?? null,
    seoDescription: source.seoDescription ?? null,
    rating: ratingAverage,
    views: source.views ?? compactCount(viewCount),
    isNew: Boolean(source.isNew),
    isFree: Boolean(source.isFree),
    ktnReward: source.ktnReward,
    ktnDiscount: source.ktnDiscount,
  };
}

function labelForStatus(status: StatusFilter, t: (key: string) => string) {
  if (!status) return t("discovery.all");
  return t(`discovery.status.${status}`);
}

function labelForDay(day: UpdateDayFilter, t: (key: string) => string) {
  if (!day) return t("discovery.all");
  return t(`discovery.day.${day}`);
}

function labelForSort(sort: SortFilter, t: (key: string) => string) {
  return t(`discovery.sort.${sort}`);
}

function queryFromParams(searchParams: URLSearchParams): QueryState {
  const status = searchParams.get("status");
  const updateDay = searchParams.get("updateDay");
  const sort = searchParams.get("sort");

  return {
    keyword: searchParams.get("keyword") ?? "",
    status: statuses.includes(status as StatusFilter)
      ? (status as StatusFilter)
      : "",
    updateDay: updateDays.includes(updateDay as UpdateDayFilter)
      ? (updateDay as UpdateDayFilter)
      : "",
    genre: searchParams.get("genre") ?? "",
    sort: sorts.includes(sort as SortFilter) ? (sort as SortFilter) : "popular",
    isWaitFree: searchParams.get("isWaitFree") === "true",
    hasFreeEpisode: searchParams.get("hasFreeEpisode") === "true",
    page: readNumber(searchParams.get("page"), 1),
    limit: readNumber(searchParams.get("limit"), 24, 50),
  };
}

export default function WebtoonDiscoveryPage() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const query = useMemo(
    () => queryFromParams(new URLSearchParams(queryString)),
    [queryString],
  );

  const [keywordInput, setKeywordInput] = useState(query.keyword);
  const [items, setItems] = useState<Webtoon[]>([]);
  const [genres, setGenres] = useState<Genre[]>(fallbackGenres);
  const [isLoading, setIsLoading] = useState(true);
  const [isFallback, setIsFallback] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [pagination, setPagination] = useState({
    page: query.page,
    limit: query.limit,
    totalCount: 0,
    totalPages: 1,
    hasNextPage: false,
  });

  useEffect(() => {
    setKeywordInput(query.keyword);
  }, [query.keyword]);

  useEffect(() => {
    let ignore = false;

    async function loadGenres() {
      try {
        const res = await fetch(apiUrl("/webtoons/genres"));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as Genre[];
        if (!ignore && Array.isArray(data) && data.length > 0) {
          setGenres(data);
        }
      } catch (error) {
        console.error("Failed to fetch webtoon genres", error);
        if (!ignore) setGenres(fallbackGenres);
      }
    }

    loadGenres();

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    async function loadWebtoons() {
      setIsLoading(true);
      setIsFallback(false);

      const params = new URLSearchParams();
      if (query.keyword) params.set("keyword", query.keyword);
      if (query.status) params.set("status", query.status);
      if (query.updateDay) params.set("updateDay", query.updateDay);
      if (query.genre) params.set("genre", query.genre);
      params.set("sort", query.sort);
      if (query.isWaitFree) params.set("isWaitFree", "true");
      if (query.hasFreeEpisode) params.set("hasFreeEpisode", "true");
      params.set("excludeDraft", "true");
      params.set("page", String(query.page));
      params.set("limit", String(query.limit));

      try {
        const res = await fetch(apiUrl(`/webtoons/search?${params}`));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as SearchResponse;
        const rawItems = Array.isArray(data.items)
          ? data.items
          : Array.isArray(data.results)
            ? data.results
            : [];

        if (ignore) return;

        setItems(rawItems.map(normalizeWebtoon));
        setPagination({
          page: data.pagination?.page ?? query.page,
          limit: data.pagination?.limit ?? query.limit,
          totalCount: data.pagination?.totalCount ?? rawItems.length,
          totalPages: Math.max(data.pagination?.totalPages ?? 1, 1),
          hasNextPage: Boolean(
            data.pagination?.hasNextPage ?? data.pagination?.hasMore,
          ),
        });
      } catch (error) {
        console.error("Failed to fetch webtoon discovery results", error);
        if (ignore) return;

        const fallbackItems = DEV_FALLBACK_CURATION_FANTASY.map((item, index) =>
          normalizeWebtoon(item, index),
        );
        setItems(fallbackItems);
        setIsFallback(true);
        setPagination({
          page: 1,
          limit: fallbackItems.length,
          totalCount: fallbackItems.length,
          totalPages: 1,
          hasNextPage: false,
        });
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }

    loadWebtoons();

    return () => {
      ignore = true;
    };
  }, [query]);

  const updateQuery = (
    updates: Partial<Record<keyof QueryState, string | number | boolean>>,
    options: { resetPage?: boolean } = { resetPage: true },
  ) => {
    const next = new URLSearchParams(queryString);

    Object.entries(updates).forEach(([key, value]) => {
      if (value === "" || value === false || value === undefined) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });

    if (options.resetPage) next.delete("page");
    if (query.limit !== 24) next.set("limit", String(query.limit));

    const nextString = next.toString();
    router.push(nextString ? `${pathname}?${nextString}` : pathname);
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateQuery({ keyword: keywordInput.trim() });
  };

  const resetFilters = () => {
    setKeywordInput("");
    router.push(pathname);
  };

  const activeChips = [
    query.keyword
      ? {
          key: "keyword",
          label: `${t("discovery.keyword")}: ${query.keyword}`,
          clear: () => updateQuery({ keyword: "" }),
        }
      : null,
    query.status
      ? {
          key: "status",
          label: labelForStatus(query.status, t),
          clear: () => updateQuery({ status: "" }),
        }
      : null,
    query.updateDay
      ? {
          key: "updateDay",
          label: labelForDay(query.updateDay, t),
          clear: () => updateQuery({ updateDay: "" }),
        }
      : null,
    query.genre
      ? {
          key: "genre",
          label: `${t("discovery.genre")}: ${query.genre}`,
          clear: () => updateQuery({ genre: "" }),
        }
      : null,
    query.hasFreeEpisode
      ? {
          key: "hasFreeEpisode",
          label: t("discovery.hasFreeEpisode"),
          clear: () => updateQuery({ hasFreeEpisode: false }),
        }
      : null,
    query.isWaitFree
      ? {
          key: "isWaitFree",
          label: t("discovery.isWaitFree"),
          clear: () => updateQuery({ isWaitFree: false }),
        }
      : null,
  ].filter(Boolean) as Array<{ key: string; label: string; clear: () => void }>;

  const filterPanel = (
    <div className="space-y-5 rounded-xl border border-white/10 bg-surface/70 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-foreground">
          {t("discovery.filters")}
        </h2>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-primary"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t("discovery.resetFilters")}
        </button>
      </div>

      <label className="block space-y-2">
        <span className="text-xs font-medium text-muted">
          {t("discovery.status")}
        </span>
        <select
          value={query.status}
          onChange={(event) => updateQuery({ status: event.target.value })}
          className="w-full rounded-lg border border-white/10 bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-primary"
        >
          {statuses.map((status) => (
            <option key={status || "all"} value={status}>
              {labelForStatus(status, t)}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-2">
        <span className="text-xs font-medium text-muted">
          {t("discovery.updateDay")}
        </span>
        <select
          value={query.updateDay}
          onChange={(event) => updateQuery({ updateDay: event.target.value })}
          className="w-full rounded-lg border border-white/10 bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-primary"
        >
          {updateDays.map((day) => (
            <option key={day || "all"} value={day}>
              {labelForDay(day, t)}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-2">
        <span className="text-xs font-medium text-muted">
          {t("discovery.genre")}
        </span>
        <select
          value={query.genre}
          onChange={(event) => updateQuery({ genre: event.target.value })}
          className="w-full rounded-lg border border-white/10 bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-primary"
        >
          <option value="">{t("discovery.all")}</option>
          {genres.map((genre) => (
            <option key={genre.id} value={genre.name}>
              {genre.name}
            </option>
          ))}
        </select>
      </label>

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted">
          {t("discovery.priceOptions")}
        </span>
        <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-background px-3 py-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={query.hasFreeEpisode}
            onChange={(event) =>
              updateQuery({ hasFreeEpisode: event.target.checked })
            }
            className="h-4 w-4 accent-primary"
          />
          {t("discovery.hasFreeEpisode")}
        </label>
        <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-background px-3 py-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={query.isWaitFree}
            onChange={(event) =>
              updateQuery({ isWaitFree: event.target.checked })
            }
            className="h-4 w-4 accent-primary"
          />
          {t("discovery.isWaitFree")}
        </label>
      </div>
    </div>
  );

  return (
    <main className="min-h-screen bg-background">
      <GlobalNavigationBar isLoggedIn={false} ktnBalance={150} />

      <section className="mx-auto max-w-7xl px-4 pb-14 pt-24 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            K-TOON
          </p>
          <h1 className="mt-2 text-3xl font-black text-foreground sm:text-4xl">
            {t("discovery.title")}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            {t("discovery.subtitle")}
          </p>
        </div>

        <div className="mb-5 rounded-xl border border-white/10 bg-surface/60 p-3">
          <form
            onSubmit={submitSearch}
            className="grid gap-3 md:grid-cols-[1fr_180px_auto]"
          >
            <label className="relative block">
              <span className="sr-only">{t("discovery.keyword")}</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={keywordInput}
                onChange={(event) => setKeywordInput(event.target.value)}
                placeholder={t("discovery.keywordPlaceholder")}
                className="h-11 w-full rounded-lg border border-white/10 bg-background pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted/60 focus:border-primary"
              />
            </label>

            <label>
              <span className="sr-only">{t("discovery.sort")}</span>
              <select
                value={query.sort}
                onChange={(event) => updateQuery({ sort: event.target.value })}
                className="h-11 w-full rounded-lg border border-white/10 bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-primary"
              >
                {sorts.map((sort) => (
                  <option key={sort} value={sort}>
                    {labelForSort(sort, t)}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-dark md:flex-none"
              >
                <Search className="h-4 w-4" />
                {t("discovery.search")}
              </button>
              <button
                type="button"
                onClick={() => setIsFilterOpen((value) => !value)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/10 px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 md:hidden"
              >
                <Filter className="h-4 w-4" />
                {t("discovery.filters")}
              </button>
            </div>
          </form>

          {activeChips.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
                >
                  {chip.label}
                  <X className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <aside className="hidden lg:block">{filterPanel}</aside>
          {isFilterOpen && <aside className="lg:hidden">{filterPanel}</aside>}

          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {t("discovery.results")}
                </p>
                <p className="text-xs text-muted">
                  {pagination.totalCount} {t("discovery.itemsSuffix")}
                </p>
              </div>
              {isFallback && (
                <span className="rounded-full border border-warning/30 bg-warning/10 px-3 py-1 text-xs font-bold text-warning">
                  DEV FALLBACK
                </span>
              )}
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {Array.from({ length: 10 }).map((_, index) => (
                  <div key={index} className="w-[160px] sm:w-[180px]">
                    <div className="aspect-[3/4] animate-pulse rounded-xl bg-surface" />
                    <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-surface" />
                    <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-surface" />
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 bg-surface/40 px-5 py-16 text-center">
                <p className="text-base font-semibold text-foreground">
                  {t("discovery.empty")}
                </p>
                <p className="mt-2 text-sm text-muted">
                  {t("discovery.emptyBody")}
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                  {items.map((webtoon) => (
                    <WebtoonCard key={webtoon.id} webtoon={webtoon} />
                  ))}
                </div>

                <div className="mt-10 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={pagination.page <= 1 || isFallback}
                    onClick={() =>
                      updateQuery(
                        { page: Math.max(pagination.page - 1, 1) },
                        { resetPage: false },
                      )
                    }
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/10 px-4 text-sm font-medium text-foreground transition-colors hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    {t("discovery.previousPage")}
                  </button>
                  <span className="text-sm text-muted">
                    {t("discovery.page")} {pagination.page} /{" "}
                    {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={!pagination.hasNextPage || isFallback}
                    onClick={() =>
                      updateQuery(
                        { page: pagination.page + 1 },
                        { resetPage: false },
                      )
                    }
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/10 px-4 text-sm font-medium text-foreground transition-colors hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t("discovery.nextPage")}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
