"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Info, Play, Star } from "lucide-react";
import type { Webtoon } from "@/lib/fallbackData";
import { useI18n } from "@/i18n/I18nProvider";

interface HeroCarouselProps {
  webtoons: Webtoon[];
  isFallback?: boolean;
}

export default function HeroCarousel({
  webtoons,
  isFallback = false,
}: HeroCarouselProps) {
  const { t } = useI18n();
  const [current, setCurrent] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const total = webtoons.length;

  const goTo = useCallback(
    (index: number) => {
      if (isTransitioning || total === 0) return;
      setIsTransitioning(true);
      setCurrent((index + total) % total);
      window.setTimeout(() => setIsTransitioning(false), 600);
    },
    [isTransitioning, total],
  );

  useEffect(() => {
    if (total <= 1) return;
    const timer = window.setInterval(() => goTo(current + 1), 5000);
    return () => window.clearInterval(timer);
  }, [current, goTo, total]);

  const slide = webtoons[current];
  if (!slide) return null;

  const background =
    slide.bannerImageUrl || slide.coverImageUrl || slide.thumbnail;

  return (
    <section className="relative h-[440px] w-full overflow-hidden sm:h-[500px] lg:h-[580px]">
      {webtoons.map((item, idx) => {
        const image = item.bannerImageUrl || item.coverImageUrl || item.thumbnail;
        return (
          <div
            key={item.id}
            className={`absolute inset-0 transition-all duration-700 ease-out ${
              idx === current ? "scale-100 opacity-100" : "scale-105 opacity-0"
            }`}
          >
            <Image
              src={idx === current ? background : image}
              alt={item.title}
              fill
              className="object-cover"
              priority={idx === 0}
              sizes="100vw"
            />
          </div>
        );
      })}

      <div className="absolute inset-0 z-10 bg-gradient-to-r from-background via-background/75 to-background/10" />
      <div className="absolute inset-0 z-10 bg-gradient-to-t from-background via-transparent to-background/20" />

      <div className="relative z-20 mx-auto flex h-full max-w-7xl items-center px-4 sm:px-6 lg:px-8">
        <div
          className={`max-w-xl transition-all duration-500 ${
            isTransitioning
              ? "translate-y-4 opacity-0"
              : "translate-y-0 opacity-100"
          }`}
        >
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {isFallback && (
              <span className="rounded-full border border-warning/30 bg-warning/15 px-2 py-1 text-[10px] font-bold text-warning backdrop-blur-sm">
                DEV FALLBACK
              </span>
            )}
            {slide.isFeatured && (
              <span className="rounded-full border border-primary/30 bg-primary/20 px-3 py-1 text-xs font-semibold text-primary backdrop-blur-sm">
                {t("home.hero.featured")}
              </span>
            )}
            {slide.isWaitFree && (
              <span className="rounded-full border border-secondary/30 bg-secondary/15 px-3 py-1 text-xs font-semibold text-secondary backdrop-blur-sm">
                {t("home.card.waitFree")}
              </span>
            )}
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-foreground backdrop-blur-sm">
              {slide.genre}
            </span>
            <div className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-1 backdrop-blur-sm">
              <Star className="h-3.5 w-3.5 fill-warning text-warning" />
              <span className="text-xs font-semibold text-foreground">
                {(slide.ratingAverage ?? slide.rating).toFixed(1)}
              </span>
            </div>
          </div>

          <h1 className="mb-3 text-3xl font-black leading-tight text-foreground sm:text-4xl lg:text-5xl">
            {slide.title}
          </h1>

          <p className="mb-2 text-sm text-muted sm:text-base">{slide.author}</p>
          <p className="mb-6 max-w-lg text-sm leading-6 text-muted/80">
            {slide.shortDescription || `${slide.genre} · ${slide.views}`}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={`/webtoon/${encodeURIComponent(slide.id)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 font-bold text-white shadow-lg shadow-primary/25 transition-all hover:scale-[1.02] hover:bg-primary-dark active:scale-[0.98]"
            >
              <Play className="h-5 w-5 fill-white" />
              {t("home.hero.startReading")}
            </Link>
            <Link
              href={`/webtoon/${encodeURIComponent(slide.id)}`}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-6 py-3 font-medium text-foreground transition-all hover:border-white/30 hover:bg-white/5"
            >
              <Info className="h-5 w-5" />
              {t("home.hero.details")}
            </Link>
          </div>
        </div>
      </div>

      {total > 1 && (
        <>
          <button
            type="button"
            onClick={() => goTo(current - 1)}
            className="absolute left-4 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white opacity-70 backdrop-blur-sm transition-all hover:bg-black/50 hover:opacity-100"
            aria-label={t("home.hero.previous")}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => goTo(current + 1)}
            className="absolute right-4 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white opacity-70 backdrop-blur-sm transition-all hover:bg-black/50 hover:opacity-100"
            aria-label={t("home.hero.next")}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}

      <div className="absolute bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2">
        {webtoons.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => goTo(idx)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              idx === current
                ? "w-8 bg-primary"
                : "w-1.5 bg-white/30 hover:bg-white/50"
            }`}
            aria-label={`${t("home.hero.goToSlide")} ${idx + 1}`}
          />
        ))}
      </div>
    </section>
  );
}
