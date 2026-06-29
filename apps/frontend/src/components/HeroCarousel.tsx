"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Play, Star } from "lucide-react";
import type { Webtoon } from "@/lib/fallbackData";

interface HeroCarouselProps {
  webtoons: Webtoon[];
  isFallback?: boolean;
}

export default function HeroCarousel({
  webtoons,
  isFallback = false,
}: HeroCarouselProps) {
  const [current, setCurrent] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const total = webtoons.length;

  const goTo = useCallback(
    (index: number) => {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setCurrent((index + total) % total);
      setTimeout(() => setIsTransitioning(false), 600);
    },
    [isTransitioning, total]
  );

  // Auto-slide every 5s
  useEffect(() => {
    const timer = setInterval(() => goTo(current + 1), 5000);
    return () => clearInterval(timer);
  }, [current, goTo]);

  const slide = webtoons[current];

  if (!slide) return null;

  return (
    <section className="relative w-full h-[420px] sm:h-[480px] lg:h-[560px] overflow-hidden">
      {/* Background Image */}
      {webtoons.map((item, idx) => (
        <div
          key={item.id}
          className={`absolute inset-0 transition-all duration-700 ease-out ${
            idx === current ? "opacity-100 scale-100" : "opacity-0 scale-105"
          }`}
        >
          <Image
            src={item.thumbnail}
            alt={item.title}
            fill
            className="object-cover"
            priority={idx === 0}
            sizes="100vw"
          />
        </div>
      ))}

      {/* Gradient Overlays */}
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/70 to-transparent z-10" />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-background/30 z-10" />

      {/* Content */}
      <div className="relative z-20 h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center">
        <div
          className={`max-w-lg transition-all duration-500 ${
            isTransitioning
              ? "opacity-0 translate-y-4"
              : "opacity-100 translate-y-0"
          }`}
        >
          {/* Genre Badge */}
          <div className="flex items-center gap-2 mb-4">
            {isFallback && (
              <span className="px-2 py-1 bg-warning/15 border border-warning/30 text-warning text-[10px] font-bold rounded-full backdrop-blur-sm">
                DEV FALLBACK
              </span>
            )}
            <span className="px-3 py-1 bg-primary/20 border border-primary/30 text-primary text-xs font-semibold rounded-full backdrop-blur-sm">
              {slide.genre}
            </span>
            <div className="flex items-center gap-1 px-2 py-1 bg-white/5 rounded-full backdrop-blur-sm">
              <Star className="w-3.5 h-3.5 text-warning fill-warning" />
              <span className="text-xs font-semibold text-foreground">
                {slide.rating}
              </span>
            </div>
          </div>

          {/* Title */}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-foreground leading-tight mb-3">
            {slide.title}
          </h1>

          {/* Author */}
          <p className="text-sm sm:text-base text-muted mb-2">
            {slide.author}
          </p>
          <p className="text-sm text-muted/60 mb-6">
            조회수 {slide.views} ·{" "}
            {slide.genre}
          </p>

          {/* CTA Buttons */}
          <div className="flex items-center gap-3">
            <button className="flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl transition-all shadow-lg shadow-primary/30 hover:shadow-primary/50 hover:scale-[1.02] active:scale-[0.98]">
              <Play className="w-5 h-5 fill-white" />
              첫 화 보기
            </button>
            <button className="px-6 py-3 border border-white/15 hover:border-white/30 text-foreground font-medium rounded-xl transition-all hover:bg-white/5">
              상세 정보
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Arrows */}
      <button
        onClick={() => goTo(current - 1)}
        className="absolute left-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 flex items-center justify-center bg-black/30 hover:bg-black/50 text-white rounded-full backdrop-blur-sm transition-all opacity-0 hover:opacity-100 focus:opacity-100 group-hover:opacity-100 sm:opacity-60"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button
        onClick={() => goTo(current + 1)}
        className="absolute right-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 flex items-center justify-center bg-black/30 hover:bg-black/50 text-white rounded-full backdrop-blur-sm transition-all opacity-0 hover:opacity-100 focus:opacity-100 sm:opacity-60"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Dots Indicator */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2">
        {webtoons.map((_, idx) => (
          <button
            key={idx}
            onClick={() => goTo(idx)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              idx === current
                ? "w-8 bg-primary"
                : "w-1.5 bg-white/30 hover:bg-white/50"
            }`}
          />
        ))}
      </div>

      {/* Progress Bar */}
      <div className="absolute bottom-0 left-0 right-0 z-30 h-0.5 bg-white/5">
        <div
          className="h-full bg-gradient-to-r from-primary to-secondary transition-all duration-[5000ms] ease-linear"
          style={{ width: `${((current + 1) / total) * 100}%` }}
        />
      </div>
    </section>
  );
}
