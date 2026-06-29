import { apiUrl } from "@/lib/api";
import {
  DEV_FALLBACK_CURATION_FANTASY,
  DEV_FALLBACK_RANKING_WEBTOONS,
  type Webtoon,
} from "@/lib/fallbackData";

export const dailyDays = [
  { slug: "mon", updateDay: "MON", labelKey: "daily.day.mon", shortKey: "daily.dayShort.mon" },
  { slug: "tue", updateDay: "TUE", labelKey: "daily.day.tue", shortKey: "daily.dayShort.tue" },
  { slug: "wed", updateDay: "WED", labelKey: "daily.day.wed", shortKey: "daily.dayShort.wed" },
  { slug: "thu", updateDay: "THU", labelKey: "daily.day.thu", shortKey: "daily.dayShort.thu" },
  { slug: "fri", updateDay: "FRI", labelKey: "daily.day.fri", shortKey: "daily.dayShort.fri" },
  { slug: "sat", updateDay: "SAT", labelKey: "daily.day.sat", shortKey: "daily.dayShort.sat" },
  { slug: "sun", updateDay: "SUN", labelKey: "daily.day.sun", shortKey: "daily.dayShort.sun" },
] as const;

export type DailyDay = (typeof dailyDays)[number];
export type DailyDaySlug = DailyDay["slug"];
export type DailyUpdateDay = DailyDay["updateDay"];

interface SearchResponse {
  results?: unknown[];
  pagination?: {
    totalCount?: number;
  };
}

export interface DailyWebtoonResult {
  items: Webtoon[];
  totalCount: number;
  isFallback: boolean;
}

export type DailyCountMap = Partial<Record<DailyUpdateDay, number>>;

const fallbackPool = [
  ...DEV_FALLBACK_CURATION_FANTASY,
  ...DEV_FALLBACK_RANKING_WEBTOONS,
];

function compactCount(value: unknown) {
  const count = Number(value ?? 0);
  if (!Number.isFinite(count)) return "0";
  if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1)}B`;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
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

  return {
    id: String(source.id ?? `daily-${index}`),
    slug: String(source.slug ?? source.id ?? `daily-${index}`),
    title: String(source.title ?? "Untitled"),
    author: String(source.author ?? "K-TOON"),
    genre: String(source.genre ?? source.genres?.[0] ?? "General"),
    genres: source.genres ?? [String(source.genre ?? "General")],
    thumbnail:
      source.thumbnail ||
      source.coverImageUrl ||
      source.bannerImageUrl ||
      `https://picsum.photos/seed/daily-${index}/300/400`,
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

function fallbackForDay(updateDay: DailyUpdateDay) {
  const matches = fallbackPool.filter((item) => item.updateDay === updateDay);
  return matches.length > 0 ? matches : fallbackPool.slice(0, 6);
}

export function getDailyDayBySlug(slug: string | undefined) {
  return dailyDays.find((day) => day.slug === slug);
}

export function getDailyDayByUpdateDay(updateDay: string | undefined) {
  return dailyDays.find((day) => day.updateDay === updateDay);
}

export function getSeoulDailyDay() {
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "Asia/Seoul",
  }).format(new Date());

  const map: Record<string, DailyDaySlug> = {
    Mon: "mon",
    Tue: "tue",
    Wed: "wed",
    Thu: "thu",
    Fri: "fri",
    Sat: "sat",
    Sun: "sun",
  };

  return getDailyDayBySlug(map[weekday] ?? "mon") ?? dailyDays[0];
}

export async function fetchDailyWebtoons(
  updateDay: DailyUpdateDay,
): Promise<DailyWebtoonResult> {
  const params = new URLSearchParams({
    updateDay,
    status: "ONGOING",
    excludeDraft: "true",
    sort: "popular",
    limit: "24",
  });

  try {
    const res = await fetch(apiUrl(`/webtoons/search?${params}`), {
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = (await res.json()) as SearchResponse;
    const results = Array.isArray(data.results) ? data.results : [];

    return {
      items: results.map(normalizeWebtoon),
      totalCount: Number(data.pagination?.totalCount ?? results.length),
      isFallback: false,
    };
  } catch (error) {
    console.error("Failed to fetch daily webtoons", updateDay, error);
    const fallback = fallbackForDay(updateDay);
    return {
      items: fallback,
      totalCount: fallback.length,
      isFallback: true,
    };
  }
}

export async function fetchDailyCounts(): Promise<DailyCountMap> {
  const entries = await Promise.all(
    dailyDays.map(async (day) => {
      const params = new URLSearchParams({
        updateDay: day.updateDay,
        status: "ONGOING",
        excludeDraft: "true",
        sort: "popular",
        limit: "1",
      });

      try {
        const res = await fetch(apiUrl(`/webtoons/search?${params}`), {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as SearchResponse;
        return [day.updateDay, Number(data.pagination?.totalCount ?? 0)] as const;
      } catch {
        return [day.updateDay, undefined] as const;
      }
    }),
  );

  return Object.fromEntries(
    entries.filter((entry): entry is readonly [DailyUpdateDay, number] =>
      typeof entry[1] === "number",
    ),
  );
}
