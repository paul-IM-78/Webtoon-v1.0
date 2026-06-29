"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import WebtoonCard from "./WebtoonCard";
import type { Webtoon } from "@/lib/fallbackData";
import { useI18n } from "@/i18n/I18nProvider";

interface CurationRowProps {
  title?: string;
  titleKey?: string;
  subtitle?: string;
  subtitleKey?: string;
  icon?: ReactNode;
  webtoons: Webtoon[];
  isFallback?: boolean;
  viewAllHref?: string;
}

export default function CurationRow({
  title,
  titleKey,
  subtitle,
  subtitleKey,
  icon,
  webtoons,
  isFallback = false,
  viewAllHref = "#search-panel",
}: CurationRowProps) {
  const { t } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -420 : 420,
      behavior: "smooth",
    });
  };

  const resolvedTitle = titleKey ? t(titleKey) : title;
  const resolvedSubtitle = subtitleKey ? t(subtitleKey) : subtitle;

  return (
    <section className="py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon || <Sparkles className="h-5 w-5 flex-shrink-0 text-primary" />}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-foreground sm:text-xl">
                  {resolvedTitle}
                </h2>
                {isFallback && (
                  <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[10px] font-bold text-warning">
                    DEV FALLBACK
                  </span>
                )}
              </div>
              {resolvedSubtitle && (
                <p className="mt-0.5 text-xs text-muted">{resolvedSubtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scroll("left")}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-muted transition-colors hover:border-white/20 hover:text-foreground"
              aria-label={t("home.hero.previous")}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scroll("right")}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-muted transition-colors hover:border-white/20 hover:text-foreground"
              aria-label={t("home.hero.next")}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <Link
              href={viewAllHref}
              className="ml-2 hidden text-xs text-muted transition-colors hover:text-primary sm:inline-block"
            >
              {t("home.viewAll")}
            </Link>
          </div>
        </div>

        {webtoons.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-surface/40 px-4 py-10 text-center text-sm text-muted">
            {t("home.empty")}
          </div>
        ) : (
          <div
            ref={scrollRef}
            className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 scrollbar-hide lg:mx-0 lg:px-0"
          >
            {webtoons.map((webtoon) => (
              <WebtoonCard key={webtoon.id} webtoon={webtoon} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
