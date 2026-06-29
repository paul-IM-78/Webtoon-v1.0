"use client";

import Link from "next/link";
import { CalendarDays, Flame, RotateCw } from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import WebtoonCard from "@/components/WebtoonCard";
import { useI18n } from "@/i18n/I18nProvider";
import type { Webtoon } from "@/lib/fallbackData";
import {
  dailyDays,
  type DailyCountMap,
  type DailyDay,
} from "@/lib/dailyWebtoons";

interface DailyWebtoonExplorerProps {
  selectedDay: DailyDay;
  webtoons: Webtoon[];
  totalCount: number;
  counts: DailyCountMap;
  isFallback?: boolean;
  isRootPage?: boolean;
}

export default function DailyWebtoonExplorer({
  selectedDay,
  webtoons,
  totalCount,
  counts,
  isFallback = false,
  isRootPage = false,
}: DailyWebtoonExplorerProps) {
  const { t } = useI18n();

  return (
    <main className="min-h-screen bg-background">
      <GlobalNavigationBar isLoggedIn={false} ktnBalance={150} />

      <section className="border-b border-white/5 bg-surface/30 pt-24">
        <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <CalendarDays className="h-3.5 w-3.5" />
                {t("daily.allDays")}
              </div>
              <h1 className="text-3xl font-black text-foreground sm:text-4xl">
                {t("daily.title")}
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
                {t("daily.subtitle")}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-background/70 px-4 py-3">
              <p className="text-xs text-muted">{t("daily.currentDay")}</p>
              <p className="mt-1 text-lg font-bold text-foreground">
                {t(selectedDay.labelKey)}
                {isRootPage && (
                  <span className="ml-2 rounded-full bg-secondary/10 px-2 py-0.5 text-[11px] font-semibold text-secondary">
                    {t("daily.today")}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="mt-6 overflow-x-auto pb-2 scrollbar-hide">
            <div className="flex min-w-max gap-2">
              {dailyDays.map((day) => {
                const isActive = day.updateDay === selectedDay.updateDay;
                const count = counts[day.updateDay];

                return (
                  <Link
                    key={day.slug}
                    href={`/webtoons/daily/${day.slug}`}
                    className={`flex min-w-[78px] flex-col items-center rounded-xl border px-3 py-3 text-center transition-colors ${
                      isActive
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-white/10 bg-surface text-muted hover:border-white/20 hover:text-foreground"
                    }`}
                  >
                    <span className="text-sm font-bold">{t(day.shortKey)}</span>
                    <span className="mt-1 text-[11px]">
                      {typeof count === "number"
                        ? t("daily.count").replace("{count}", String(count))
                        : t("daily.countUnknown")}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-foreground">
                {t(selectedDay.labelKey)} {t("daily.updatedWorks")}
              </h2>
              {isFallback && (
                <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[10px] font-bold text-warning">
                  DEV FALLBACK
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted">
              {t("daily.totalWorks").replace("{count}", String(totalCount))}
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-surface px-3 py-2 text-xs text-muted">
            <Flame className="h-3.5 w-3.5 text-secondary" />
            {t("daily.sortPopular")}
          </div>
        </div>

        {webtoons.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-surface/40 px-4 py-16 text-center">
            <RotateCw className="mx-auto mb-4 h-10 w-10 text-muted/40" />
            <h3 className="text-lg font-bold text-foreground">
              {t("daily.empty")}
            </h3>
            <p className="mt-2 text-sm text-muted">{t("daily.emptyBody")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {webtoons.map((webtoon) => (
              <WebtoonCard key={webtoon.id} webtoon={webtoon} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
