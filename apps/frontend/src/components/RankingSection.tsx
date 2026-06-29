"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Star,
  TrendingUp,
  Trophy,
} from "lucide-react";
import type { Webtoon } from "@/lib/fallbackData";
import { useI18n } from "@/i18n/I18nProvider";

export default function RankingSection({
  webtoons = [],
}: {
  webtoons?: Webtoon[];
}) {
  const { t } = useI18n();
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(webtoons.length / 5));
  const currentItems = webtoons.slice(page * 5, page * 5 + 5);

  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-light">
              <Trophy className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
                {t("home.section.popularTop10")}
                <TrendingUp className="h-5 w-5 text-secondary" />
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {t("home.section.popularSubtitle")}
              </p>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <span className="mr-1 text-xs text-muted">
                {page * 5 + 1}-{Math.min((page + 1) * 5, webtoons.length)}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                disabled={page === 0}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-muted transition-colors hover:border-primary/50 hover:text-primary disabled:cursor-not-allowed disabled:border-white/5 disabled:text-muted/30"
                aria-label={t("home.hero.previous")}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setPage((current) => Math.min(totalPages - 1, current + 1))
                }
                disabled={page >= totalPages - 1}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-muted transition-colors hover:border-primary/50 hover:text-primary disabled:cursor-not-allowed disabled:border-white/5 disabled:text-muted/30"
                aria-label={t("home.hero.next")}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {currentItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-surface/40 px-4 py-10 text-center text-sm text-muted">
            {t("home.empty")}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {currentItems.map((webtoon, idx) => {
              const rank = page * 5 + idx + 1;
              const isTop3 = rank <= 3;
              const thumbnail = webtoon.coverImageUrl || webtoon.thumbnail;

              return (
                <Link
                  href={`/webtoon/${encodeURIComponent(webtoon.id)}`}
                  key={webtoon.id}
                  className={`group relative overflow-hidden rounded-lg transition-all duration-300 hover:-translate-y-0.5 ${
                    isTop3
                      ? "border border-primary/20 bg-gradient-to-br from-primary/10 to-surface hover:border-primary/40"
                      : "border border-white/5 bg-surface hover:border-white/10"
                  }`}
                >
                  <div className="flex items-center gap-2.5 p-2">
                    <div className="w-7 flex-shrink-0 text-center">
                      <span
                        className={`text-lg font-black ${
                          rank === 1
                            ? "text-primary"
                            : rank === 2
                              ? "text-primary-light"
                              : rank === 3
                                ? "text-secondary"
                                : "text-muted/40"
                        }`}
                      >
                        {rank}
                      </span>
                      {isTop3 && (
                        <Flame className="mx-auto mt-0.5 h-3 w-3 text-warning" />
                      )}
                    </div>

                    <div className="relative h-[52px] w-10 flex-shrink-0 overflow-hidden rounded-md bg-surface-light">
                      <Image
                        src={thumbnail}
                        alt={webtoon.title}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-110"
                        sizes="40px"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-xs font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
                        {webtoon.title}
                      </h3>
                      <p className="truncate text-[11px] text-muted">
                        {webtoon.author}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-0.5">
                          <Star className="h-3 w-3 fill-warning text-warning" />
                          <span className="text-[11px] font-medium text-foreground">
                            {(webtoon.ratingAverage ?? webtoon.rating).toFixed(1)}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <Eye className="h-3 w-3 text-muted" />
                          <span className="text-[11px] text-muted">
                            {webtoon.views}
                          </span>
                        </div>
                        <span className="rounded bg-surface-light px-1.5 py-px text-[10px] text-muted/80">
                          {webtoon.genre}
                        </span>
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
