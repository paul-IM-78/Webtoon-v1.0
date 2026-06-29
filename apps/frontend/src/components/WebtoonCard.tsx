"use client";

import Image from "next/image";
import { Star, Eye } from "lucide-react";
import type { Webtoon } from "@/lib/fallbackData";

interface WebtoonCardProps {
  webtoon: Webtoon;
  rank?: number;
  variant?: "default" | "ranking" | "ktn-reward" | "ktn-discount";
}

export default function WebtoonCard({
  webtoon,
  rank,
  variant = "default",
}: WebtoonCardProps) {
  return (
    <div className="group relative flex-shrink-0 w-[160px] sm:w-[180px] cursor-pointer">
      {/* Thumbnail */}
      <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-surface">
        <Image
          src={webtoon.thumbnail}
          alt={webtoon.title}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-110"
          sizes="180px"
        />

        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Rank Badge */}
        {rank !== undefined && (
          <div className="absolute -top-1 -left-1 z-10">
            <div
              className={`w-10 h-10 flex items-center justify-center rounded-br-xl rounded-tl-xl font-black text-lg ${
                rank <= 3
                  ? "bg-primary text-white"
                  : "bg-surface-light/90 text-white"
              }`}
            >
              {rank}
            </div>
          </div>
        )}

        {/* NEW Badge */}
        {webtoon.isNew && (
          <div className="absolute top-2 right-2 z-10">
            <span className="px-2 py-0.5 bg-secondary text-background text-[10px] font-bold rounded-full uppercase tracking-wider">
              NEW
            </span>
          </div>
        )}

        {/* KTN Reward Badge */}
        {variant === "ktn-reward" && webtoon.ktnReward && (
          <div className="absolute top-2 right-2 z-10">
            <span className="px-2 py-1 bg-secondary/90 text-background text-[11px] font-bold rounded-lg backdrop-blur-sm">
              +{webtoon.ktnReward} KTN
            </span>
          </div>
        )}

        {/* KTN Discount Badge */}
        {variant === "ktn-discount" && webtoon.ktnDiscount && (
          <div className="absolute top-2 right-2 z-10">
            <span className="px-2 py-1 bg-primary/90 text-white text-[11px] font-bold rounded-lg backdrop-blur-sm">
              -{webtoon.ktnDiscount}% KTN
            </span>
          </div>
        )}

        {/* Hover CTA */}
        <div className="absolute bottom-3 left-3 right-3 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0">
          <button className="w-full py-2 bg-primary hover:bg-primary-dark text-white text-xs font-semibold rounded-lg transition-colors">
            바로 보기
          </button>
        </div>
      </div>

      {/* Info */}
      <div className="mt-2.5 px-0.5">
        <h3 className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
          {webtoon.title}
        </h3>
        <p className="text-xs text-muted mt-0.5 truncate">{webtoon.author}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <div className="flex items-center gap-0.5">
            <Star className="w-3 h-3 text-warning fill-warning" />
            <span className="text-[11px] font-medium text-foreground">
              {webtoon.rating}
            </span>
          </div>
          <div className="flex items-center gap-0.5">
            <Eye className="w-3 h-3 text-muted" />
            <span className="text-[11px] text-muted">{webtoon.views}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
