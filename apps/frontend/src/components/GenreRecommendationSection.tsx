"use client";

import Link from "next/link";
import { Tags } from "lucide-react";
import WebtoonCard from "./WebtoonCard";
import type { Webtoon } from "@/lib/fallbackData";
import { useI18n } from "@/i18n/I18nProvider";

interface Genre {
  id: string;
  name: string;
}

interface GenreRecommendationSectionProps {
  genres: Genre[];
  webtoons: Webtoon[];
}

export default function GenreRecommendationSection({
  genres,
  webtoons,
}: GenreRecommendationSectionProps) {
  const { t } = useI18n();
  const visibleGenres = genres.slice(0, 10);
  const visibleWebtoons = webtoons.slice(0, 8);

  return (
    <section className="py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Tags className="mt-1 h-5 w-5 text-primary" />
            <div>
              <h2 className="text-lg font-bold text-foreground sm:text-xl">
                {t("home.section.genreRecommendations")}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {t("home.section.genreSubtitle")}
              </p>
            </div>
          </div>
          <Link
            href="/webtoons"
            className="text-xs font-medium text-muted transition-colors hover:text-primary"
          >
            {t("home.viewAll")}
          </Link>
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          {visibleGenres.length > 0 ? (
            visibleGenres.map((genre) => (
              <Link
                key={genre.id}
                href={`/webtoons?genre=${encodeURIComponent(genre.name)}`}
                className="rounded-full border border-white/10 bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-primary"
              >
                {genre.name}
              </Link>
            ))
          ) : (
            <span className="text-sm text-muted">{t("home.empty")}</span>
          )}
        </div>

        {visibleWebtoons.length > 0 && (
          <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 scrollbar-hide lg:mx-0 lg:px-0">
            {visibleWebtoons.map((webtoon) => (
              <WebtoonCard key={webtoon.id} webtoon={webtoon} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
