"use client";

import { useState } from "react";
import Image from "next/image";
import { Trophy, TrendingUp, ChevronLeft, ChevronRight, Star, Eye, Flame } from "lucide-react";

interface RankingWebtoon {
  id: string;
  slug?: string;
  title: string;
  author: string;
  genre: string;
  genres?: string[];
  thumbnail: string;
  coverImageUrl?: string | null;
  shortDescription?: string | null;
  bannerImageUrl?: string | null;
  ageRating?: string | null;
  updateDay?: string | null;
  viewCount?: string;
  likeCount?: number;
  favoriteCount?: number;
  ratingAverage?: number;
  ratingCount?: number;
  isFeatured?: boolean;
  isWaitFree?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  rating: number;
  views: string;
  isNew?: boolean;
}

export default function RankingSection({
  webtoons = [],
}: {
  webtoons?: RankingWebtoon[];
}) {
  const [page, setPage] = useState(0);

  const currentItems = webtoons.slice(page * 5, page * 5 + 5);

  return (
    <section className="py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-light flex items-center justify-center">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
                실시간 랭킹
                <TrendingUp className="w-5 h-5 text-secondary" />
              </h2>
              <p className="text-xs text-muted mt-0.5">
                지금 가장 뜨거운 작품 TOP 10
              </p>
            </div>
          </div>

          {/* Page Navigation */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted mr-1">
              {page === 0 ? "1–5위" : "6–10위"}
            </span>
            <button
              onClick={() => setPage(0)}
              disabled={page === 0}
              className={`w-9 h-9 flex items-center justify-center rounded-full border transition-colors ${
                page === 0
                  ? "border-white/5 text-muted/30 cursor-not-allowed"
                  : "border-white/10 hover:border-primary/50 text-muted hover:text-primary"
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage(1)}
              disabled={page === 1}
              className={`w-9 h-9 flex items-center justify-center rounded-full border transition-colors ${
                page === 1
                  ? "border-white/5 text-muted/30 cursor-not-allowed"
                  : "border-white/10 hover:border-primary/50 text-muted hover:text-primary"
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Ranking List — 5 items per page */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {currentItems.map((webtoon, idx) => {
            const rank = page * 5 + idx + 1;
            const isTop3 = rank <= 3;

            return (
              <div
                key={webtoon.id}
                className={`group relative rounded-lg overflow-hidden cursor-pointer transition-all duration-300 hover:-translate-y-0.5 ${
                  isTop3
                    ? "bg-gradient-to-br from-primary/10 to-surface border border-primary/20 hover:border-primary/40"
                    : "bg-surface border border-white/5 hover:border-white/10"
                }`}
              >
                <div className="flex items-center p-2 gap-2.5">
                  {/* Rank Number */}
                  <div className="flex-shrink-0 w-7 text-center">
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
                      <Flame
                        className={`w-3 h-3 mx-auto mt-0.5 ${
                          rank === 1
                            ? "text-danger"
                            : "text-warning"
                        }`}
                      />
                    )}
                  </div>

                  {/* Thumbnail */}
                  <div className="relative w-10 h-[52px] rounded-md overflow-hidden flex-shrink-0 bg-surface-light">
                    <Image
                      src={webtoon.thumbnail}
                      alt={webtoon.title}
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-500"
                      sizes="40px"
                    />
                    {webtoon.isNew && (
                      <div className="absolute top-0.5 right-0.5">
                        <span className="px-1 py-px bg-secondary text-background text-[8px] font-bold rounded">
                          N
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-xs font-semibold text-foreground leading-snug group-hover:text-primary transition-colors">
                      {webtoon.title}
                    </h3>
                    <p className="text-[11px] text-muted">
                      {webtoon.author}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex items-center gap-0.5">
                        <Star className="w-3 h-3 text-warning fill-warning" />
                        <span className="text-[11px] font-medium text-foreground">
                          {webtoon.rating}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <Eye className="w-3 h-3 text-muted" />
                        <span className="text-[11px] text-muted">
                          {webtoon.views}
                        </span>
                      </div>
                      <span className="text-[10px] text-muted/60 bg-surface-light px-1.5 py-px rounded">
                        {webtoon.genre}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Page Dots */}
        <div className="flex justify-center gap-2 mt-4">
          {[0, 1].map((p) => (
            <button
              key={p}
              onClick={() => setPage(p)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                p === page ? "w-6 bg-primary" : "w-1.5 bg-white/20 hover:bg-white/40"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
