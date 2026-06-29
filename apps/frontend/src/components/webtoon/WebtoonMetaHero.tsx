"use client";

import Image from "next/image";
import {
  Play,
  Heart,
  Share2,
  Star,
  Eye,
  Users,
  Clock,
  BadgeCheck,
} from "lucide-react";
import type { WebtoonDetail } from "@/lib/webtoonFallbackData";

interface Props {
  webtoon: WebtoonDetail;
}

export default function WebtoonMetaHero({ webtoon }: Props) {
  return (
    <section className="relative w-full min-h-[420px] sm:min-h-[460px] lg:min-h-[500px] overflow-hidden">
      {/* ── Blurred Background Banner ── */}
      <div className="absolute inset-0">
        <Image
          src={webtoon.banner}
          alt=""
          fill
          className="object-cover scale-110 blur-xl brightness-[0.3]"
          priority
          sizes="100vw"
        />
      </div>

      {/* Gradient overlays */}
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/20 z-10" />
      <div className="absolute inset-0 bg-gradient-to-r from-background/80 via-transparent to-background/40 z-10" />

      {/* ── Content ── */}
      <div className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-10 flex flex-col sm:flex-row gap-6 sm:gap-8 items-start">
        {/* Poster */}
        <div className="flex-shrink-0 w-[140px] sm:w-[160px] lg:w-[180px] self-center sm:self-start">
          <div className="relative aspect-[3/4] rounded-xl overflow-hidden shadow-2xl shadow-black/50 ring-1 ring-white/10">
            <Image
              src={webtoon.poster}
              alt={webtoon.title}
              fill
              className="object-cover"
              priority
              sizes="180px"
            />
            {/* Status badge */}
            <div className="absolute top-2 left-2">
              <span className="px-2 py-0.5 bg-secondary/90 text-background text-[10px] font-bold rounded-full">
                {webtoon.status}
              </span>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          {/* Genre badges */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            {webtoon.genre.map((g) => (
              <span
                key={g}
                className="px-2.5 py-0.5 bg-primary/15 border border-primary/25 text-primary text-[11px] font-medium rounded-full"
              >
                {g}
              </span>
            ))}
          </div>

          {/* Title */}
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-foreground leading-tight mb-1.5">
            {webtoon.title}
          </h1>

          {/* Author & Studio */}
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <span className="text-sm text-muted">{webtoon.author}</span>
            <span className="text-muted/30">·</span>
            <div className="flex items-center gap-1">
              <BadgeCheck className="w-3.5 h-3.5 text-primary" />
              <span className="text-sm text-primary-light font-medium">
                {webtoon.studio}
              </span>
            </div>
          </div>

          {/* Stats Row */}
          <div className="flex flex-wrap items-center gap-4 mb-4">
            <div className="flex items-center gap-1">
              <Star className="w-4 h-4 text-warning fill-warning" />
              <span className="text-sm font-bold text-foreground">{webtoon.rating}</span>
            </div>
            <div className="flex items-center gap-1 text-muted">
              <Eye className="w-3.5 h-3.5" />
              <span className="text-xs">{webtoon.totalViews}</span>
            </div>
            <div className="flex items-center gap-1 text-muted">
              <Heart className="w-3.5 h-3.5" />
              <span className="text-xs">{webtoon.totalLikes}</span>
            </div>
            <div className="flex items-center gap-1 text-muted">
              <Users className="w-3.5 h-3.5" />
              <span className="text-xs">{webtoon.subscribers}</span>
            </div>
            <div className="flex items-center gap-1 text-muted">
              <Clock className="w-3.5 h-3.5" />
              <span className="text-xs">{webtoon.schedule}</span>
            </div>
          </div>

          {/* Synopsis */}
          <p className="text-sm text-muted leading-relaxed mb-6 max-w-xl line-clamp-3">
            {webtoon.synopsis}
          </p>

          {/* CTA Buttons */}
          <div className="flex items-center gap-3 flex-wrap">
            <button className="flex items-center gap-2 px-7 py-3 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl transition-all shadow-lg shadow-primary/30 hover:shadow-primary/50 hover:scale-[1.02] active:scale-[0.98]">
              <Play className="w-5 h-5 fill-white" />
              첫 화 보기
            </button>
            <button className="w-11 h-11 flex items-center justify-center rounded-xl border border-white/10 hover:border-primary/40 text-muted hover:text-primary bg-surface/50 backdrop-blur-sm transition-all hover:scale-105">
              <Heart className="w-5 h-5" />
            </button>
            <button className="w-11 h-11 flex items-center justify-center rounded-xl border border-white/10 hover:border-white/20 text-muted hover:text-foreground bg-surface/50 backdrop-blur-sm transition-all hover:scale-105">
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
