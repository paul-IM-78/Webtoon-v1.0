import {
  CalendarDays,
  CheckCircle2,
  Gift,
  Sparkles,
  Unlock,
} from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import HeroCarousel from "@/components/HeroCarousel";
import SearchFilterPanel from "@/components/SearchFilterPanel";
import RankingSection from "@/components/RankingSection";
import CurationRow from "@/components/CurationRow";
import TokenEconomyZone from "@/components/TokenEconomyZone";
import GenreRecommendationSection from "@/components/GenreRecommendationSection";
import {
  DEV_FALLBACK_CURATION_FANTASY,
  DEV_FALLBACK_FEATURED_WEBTOONS,
  DEV_FALLBACK_KTN_DISCOUNT_WEBTOONS,
  DEV_FALLBACK_KTN_REWARD_WEBTOONS,
  DEV_FALLBACK_RANKING_WEBTOONS,
  type Webtoon,
} from "@/lib/fallbackData";
import { apiUrl } from "@/lib/api";

export const dynamic = "force-dynamic";

interface Genre {
  id: string;
  name: string;
}

interface SearchResponse {
  results?: unknown[];
}

interface SectionResult {
  items: Webtoon[];
  isFallback: boolean;
}

const fallbackGenres: Genre[] = [
  { id: "fantasy", name: "Fantasy" },
  { id: "action", name: "Action" },
  { id: "romance", name: "Romance" },
  { id: "drama", name: "Drama" },
  { id: "comedy", name: "Comedy" },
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
    id: String(source.id ?? `home-${index}`),
    slug: String(source.slug ?? source.id ?? `home-${index}`),
    title: String(source.title ?? "Untitled"),
    author: String(source.author ?? "K-TOON"),
    genre: String(source.genre ?? source.genres?.[0] ?? "General"),
    genres: source.genres ?? [String(source.genre ?? "General")],
    thumbnail:
      source.thumbnail ||
      source.coverImageUrl ||
      source.bannerImageUrl ||
      `https://picsum.photos/seed/home-${index}/300/400`,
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

async function fetchWebtoonSection(
  params: Record<string, string | number | boolean | undefined>,
  fallback: Webtoon[],
  options: { fallbackOnEmpty?: boolean; markFree?: boolean } = {},
): Promise<SectionResult> {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) searchParams.set(key, String(value));
  });

  try {
    const res = await fetch(apiUrl(`/webtoons/search?${searchParams}`), {
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = (await res.json()) as SearchResponse;
    const results = Array.isArray(data.results) ? data.results : [];

    if (results.length === 0 && options.fallbackOnEmpty) {
      return { items: fallback, isFallback: true };
    }

    return {
      items: results
        .map(normalizeWebtoon)
        .map((item) => (options.markFree ? { ...item, isFree: true } : item)),
      isFallback: false,
    };
  } catch (error) {
    console.error("Failed to fetch home section", params, error);
    return { items: fallback, isFallback: true };
  }
}

async function fetchGenres(): Promise<Genre[]> {
  try {
    const res = await fetch(apiUrl("/webtoons/genres"), { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Genre[];
    return Array.isArray(data) && data.length > 0 ? data : fallbackGenres;
  } catch (error) {
    console.error("Failed to fetch genres", error);
    return fallbackGenres;
  }
}

function getSeoulUpdateDay() {
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "Asia/Seoul",
  }).format(new Date());

  const map: Record<string, string> = {
    Mon: "MON",
    Tue: "TUE",
    Wed: "WED",
    Thu: "THU",
    Fri: "FRI",
    Sat: "SAT",
    Sun: "SUN",
  };

  return map[weekday] ?? "IRREGULAR";
}

function separator() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
    </div>
  );
}

export default async function HomePage() {
  const todayUpdateDay = getSeoulUpdateDay();

  const [
    popular,
    featured,
    todayUpdates,
    newSeries,
    freeSeries,
    waitFreeSeries,
    completedSeries,
    genres,
  ] = await Promise.all([
    fetchWebtoonSection(
      { sortBy: "popular", excludeDraft: true, limit: 10 },
      DEV_FALLBACK_RANKING_WEBTOONS,
    ),
    fetchWebtoonSection(
      { isFeatured: true, excludeDraft: true, sortBy: "popular", limit: 5 },
      DEV_FALLBACK_FEATURED_WEBTOONS,
    ),
    fetchWebtoonSection(
      {
        status: "ONGOING",
        updateDay: todayUpdateDay,
        sortBy: "popular",
        limit: 12,
      },
      [],
    ),
    fetchWebtoonSection(
      { sortBy: "new", excludeDraft: true, limit: 12 },
      DEV_FALLBACK_CURATION_FANTASY,
    ),
    fetchWebtoonSection(
      { hasFreeEpisode: true, excludeDraft: true, sortBy: "popular", limit: 12 },
      DEV_FALLBACK_CURATION_FANTASY.map((item) => ({ ...item, isFree: true })),
      { markFree: true },
    ),
    fetchWebtoonSection(
      { isWaitFree: true, excludeDraft: true, sortBy: "popular", limit: 12 },
      DEV_FALLBACK_CURATION_FANTASY.filter((item) => item.isWaitFree),
      { fallbackOnEmpty: true },
    ),
    fetchWebtoonSection(
      { status: "COMPLETED", sortBy: "rating", limit: 12 },
      DEV_FALLBACK_RANKING_WEBTOONS.filter((item) => item.status === "COMPLETED"),
    ),
    fetchGenres(),
  ]);

  const heroItems =
    featured.items.length > 0
      ? featured.items
      : popular.items.length > 0
        ? popular.items.slice(0, 5)
        : DEV_FALLBACK_FEATURED_WEBTOONS;
  const heroIsFallback =
    featured.items.length > 0 ? featured.isFallback : popular.isFallback;
  const genreSample =
    popular.items.length > 0 ? popular.items : DEV_FALLBACK_CURATION_FANTASY;
  const tokenRewards =
    freeSeries.items.length > 0
      ? freeSeries.items.slice(0, 8)
      : DEV_FALLBACK_KTN_REWARD_WEBTOONS;
  const tokenDiscounts =
    waitFreeSeries.items.length > 0
      ? waitFreeSeries.items.slice(0, 8)
      : DEV_FALLBACK_KTN_DISCOUNT_WEBTOONS;

  return (
    <main className="min-h-screen bg-background">
      <GlobalNavigationBar isLoggedIn={false} ktnBalance={150} />

      <div className="pt-16">
        <HeroCarousel webtoons={heroItems} isFallback={heroIsFallback} />
      </div>

      <SearchFilterPanel />

      {separator()}

      <CurationRow
        titleKey="home.section.todayUpdates"
        subtitleKey="home.section.todaySubtitle"
        icon={<CalendarDays className="h-5 w-5 text-primary" />}
        webtoons={todayUpdates.items}
        isFallback={todayUpdates.isFallback}
        viewAllHref="/webtoons/daily"
      />

      {separator()}

      <RankingSection webtoons={popular.items.slice(0, 10)} />

      {separator()}

      <CurationRow
        titleKey="home.section.newSeries"
        subtitleKey="home.section.newSubtitle"
        icon={<Sparkles className="h-5 w-5 text-secondary" />}
        webtoons={newSeries.items}
        isFallback={newSeries.isFallback}
        viewAllHref="/webtoons?sort=new"
      />

      <CurationRow
        titleKey="home.section.freeSeries"
        subtitleKey="home.section.freeSubtitle"
        icon={<Unlock className="h-5 w-5 text-success" />}
        webtoons={freeSeries.items}
        isFallback={freeSeries.isFallback}
        viewAllHref="/webtoons?hasFreeEpisode=true"
      />

      <CurationRow
        titleKey="home.section.waitFree"
        subtitleKey="home.section.waitFreeSubtitle"
        icon={<Gift className="h-5 w-5 text-primary" />}
        webtoons={waitFreeSeries.items}
        isFallback={waitFreeSeries.isFallback}
        viewAllHref="/webtoons?isWaitFree=true"
      />

      <CurationRow
        titleKey="home.section.completed"
        subtitleKey="home.section.completedSubtitle"
        icon={<CheckCircle2 className="h-5 w-5 text-secondary" />}
        webtoons={completedSeries.items}
        isFallback={completedSeries.isFallback}
        viewAllHref="/webtoons?status=COMPLETED"
      />

      {separator()}

      <GenreRecommendationSection genres={genres} webtoons={genreSample} />

      {separator()}

      <TokenEconomyZone
        rewardWebtoons={tokenRewards}
        discountWebtoons={tokenDiscounts}
        isFallback={freeSeries.isFallback || waitFreeSeries.isFallback}
      />

      <footer className="border-t border-white/5 bg-surface/30">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary">
                  <span className="text-xs font-black text-white">K</span>
                </div>
                <span className="text-sm font-extrabold">
                  <span className="text-primary">K-</span>
                  <span className="text-foreground">TOON</span>
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted">
                Global webtoon platform with KTN payments and creator settlement.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-muted/70">
              <a href="#search-panel" className="hover:text-primary">
                Discover
              </a>
              <a href="/wallet" className="hover:text-primary">
                Wallet
              </a>
              <a href="/settlement" className="hover:text-primary">
                Settlement
              </a>
            </div>
          </div>
          <div className="mt-8 border-t border-white/5 pt-6 text-[11px] text-muted/60">
            © 2026 K-TOON. All rights reserved.
          </div>
        </div>
      </footer>
    </main>
  );
}
