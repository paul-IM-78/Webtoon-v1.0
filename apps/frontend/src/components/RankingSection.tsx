"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Flame,
  Heart,
  Loader2,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import type { Webtoon } from "@/lib/fallbackData";
import { apiUrl } from "@/lib/api";
import { useI18n } from "@/i18n/I18nProvider";

type RankingType = "popular" | "favorite" | "rating" | "new" | "paid";

interface RankingItem extends Webtoon {
  rank: number;
  score: string;
  scoreLabel: string;
}

interface RankingResponse {
  type: RankingType;
  period: "all";
  limit: number;
  items: RankingItem[];
  metadata?: {
    source?: string;
    reason?: string;
  };
}

const rankingTabs: Array<{
  type: RankingType;
  labelKey: string;
  icon: typeof Flame;
}> = [
  { type: "popular", labelKey: "ranking.type.popular", icon: Flame },
  { type: "favorite", labelKey: "ranking.type.favorite", icon: Heart },
  { type: "rating", labelKey: "ranking.type.rating", icon: Star },
  { type: "new", labelKey: "ranking.type.new", icon: Sparkles },
  { type: "paid", labelKey: "ranking.type.paid", icon: ShoppingBag },
];

function compactCount(value: string | number | undefined) {
  const count = Number(value ?? 0);
  if (!Number.isFinite(count)) return String(value ?? "0");
  if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1)}B`;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}

function normalizeFallbackRanking(webtoons: Webtoon[]): RankingItem[] {
  return webtoons.map((webtoon, index) => ({
    ...webtoon,
    rank: index + 1,
    score: webtoon.score ?? webtoon.viewCount,
    scoreLabel: webtoon.scoreLabel ?? "views",
  }));
}

function scoreText(item: RankingItem, t: (key: string) => string) {
  if (item.scoreLabel === "favorites") {
    return `${compactCount(item.score)} ${t("ranking.score.favorites")}`;
  }
  if (item.scoreLabel === "rating") {
    return `${Number(item.score).toFixed(1)} ${t("ranking.score.rating")}`;
  }
  if (item.scoreLabel === "purchases") {
    return `${compactCount(item.score)} ${t("ranking.score.purchases")}`;
  }
  if (item.scoreLabel === "new") {
    return t("ranking.score.new");
  }
  return `${compactCount(item.score)} ${t("ranking.score.views")}`;
}

export default function RankingSection({
  webtoons = [],
}: {
  webtoons?: Webtoon[];
}) {
  const { t } = useI18n();
  const fallbackItems = useMemo(
    () => normalizeFallbackRanking(webtoons),
    [webtoons],
  );
  const [activeType, setActiveType] = useState<RankingType>("popular");
  const [items, setItems] = useState<RankingItem[]>(fallbackItems);
  const [isFallback, setIsFallback] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [metadataReason, setMetadataReason] = useState<string | null>(null);

  useEffect(() => {
    setItems(fallbackItems);
  }, [fallbackItems]);

  useEffect(() => {
    let isMounted = true;

    async function loadRanking() {
      setIsLoading(true);
      setMetadataReason(null);
      try {
        const params = new URLSearchParams({
          type: activeType,
          period: "all",
          limit: "10",
        });
        const res = await fetch(apiUrl(`/webtoons/ranking?${params}`));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = (await res.json()) as RankingResponse;
        if (!isMounted) return;
        setItems(Array.isArray(data.items) ? data.items : []);
        setIsFallback(false);
        setMetadataReason(data.metadata?.reason ?? null);
      } catch (error) {
        console.error("Failed to fetch ranking", error);
        if (!isMounted) return;
        setItems(fallbackItems);
        setIsFallback(true);
        setMetadataReason(null);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadRanking();
    return () => {
      isMounted = false;
    };
  }, [activeType, fallbackItems]);

  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-light">
              <Trophy className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
                  {t("ranking.title")}
                  {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                </h2>
                {isFallback && (
                  <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[10px] font-bold text-warning">
                    DEV FALLBACK
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted">
                {t("ranking.period.all")}
              </p>
              {metadataReason && (
                <p className="mt-1 text-xs text-warning">{metadataReason}</p>
              )}
            </div>
          </div>

          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-hide">
            {rankingTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeType === tab.type;
              return (
                <button
                  key={tab.type}
                  type="button"
                  onClick={() => setActiveType(tab.type)}
                  className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition-colors ${
                    isActive
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : "border-white/10 bg-surface text-muted hover:border-white/20 hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {t(tab.labelKey)}
                </button>
              );
            })}
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-surface/40 px-4 py-10 text-center text-sm text-muted">
            {t("ranking.empty")}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {items.map((webtoon) => {
              const isTop3 = webtoon.rank <= 3;
              const thumbnail = webtoon.coverImageUrl || webtoon.thumbnail;

              return (
                <Link
                  href={`/webtoon/${encodeURIComponent(webtoon.id)}`}
                  key={`${activeType}-${webtoon.id}`}
                  className={`group relative overflow-hidden rounded-lg transition-all duration-300 hover:-translate-y-0.5 ${
                    isTop3
                      ? "border border-primary/20 bg-gradient-to-br from-primary/10 to-surface hover:border-primary/40"
                      : "border border-white/5 bg-surface hover:border-white/10"
                  }`}
                >
                  <div className="flex items-center gap-3 p-2.5">
                    <div className="w-8 flex-shrink-0 text-center">
                      <span
                        className={`text-xl font-black ${
                          webtoon.rank === 1
                            ? "text-primary"
                            : webtoon.rank === 2
                              ? "text-primary-light"
                              : webtoon.rank === 3
                                ? "text-secondary"
                                : "text-muted/40"
                        }`}
                      >
                        {webtoon.rank}
                      </span>
                      {isTop3 && (
                        <Flame className="mx-auto mt-0.5 h-3 w-3 text-warning" />
                      )}
                    </div>

                    <div className="relative h-[58px] w-11 flex-shrink-0 overflow-hidden rounded-md bg-surface-light">
                      <Image
                        src={thumbnail}
                        alt={webtoon.title}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-110"
                        sizes="44px"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
                        {webtoon.title}
                      </h3>
                      <p className="truncate text-[11px] text-muted">
                        {webtoon.author}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="rounded bg-surface-light px-1.5 py-px text-[10px] font-medium text-foreground">
                          {scoreText(webtoon, t)}
                        </span>
                        <span className="rounded bg-surface-light px-1.5 py-px text-[10px] text-muted/80">
                          {webtoon.genre}
                        </span>
                        {webtoon.isWaitFree && (
                          <span className="rounded bg-primary/10 px-1.5 py-px text-[10px] text-primary">
                            {t("home.card.waitFree")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
