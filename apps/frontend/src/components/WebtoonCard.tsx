"use client";

import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Eye, Star } from "lucide-react";
import type { Webtoon } from "@/lib/fallbackData";
import { useI18n } from "@/i18n/I18nProvider";

interface WebtoonCardProps {
  webtoon: Webtoon;
  rank?: number;
  variant?: "default" | "ranking" | "ktn-reward" | "ktn-discount";
}

const updateDayLabels: Record<string, string> = {
  MON: "Mon",
  TUE: "Tue",
  WED: "Wed",
  THU: "Thu",
  FRI: "Fri",
  SAT: "Sat",
  SUN: "Sun",
  IRREGULAR: "Irregular",
};

function statusKey(status?: string) {
  if (status === "COMPLETED") return "home.card.completed";
  if (status === "HIATUS") return "home.card.hiatus";
  return "home.card.ongoing";
}

export default function WebtoonCard({
  webtoon,
  rank,
  variant = "default",
}: WebtoonCardProps) {
  const { t } = useI18n();
  const href = `/webtoon/${encodeURIComponent(webtoon.id)}`;
  const thumbnail = webtoon.coverImageUrl || webtoon.thumbnail;

  return (
    <Link
      href={href}
      className="group relative block w-[160px] flex-shrink-0 sm:w-[180px]"
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-surface">
        <Image
          src={thumbnail}
          alt={webtoon.title}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-110"
          sizes="180px"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-100" />

        {rank !== undefined && (
          <div className="absolute left-0 top-0 z-10">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-br-xl font-black text-lg ${
                rank <= 3
                  ? "bg-primary text-white"
                  : "bg-surface-light/90 text-white"
              }`}
            >
              {rank}
            </div>
          </div>
        )}

        <div className="absolute left-2 top-2 z-10 flex flex-wrap gap-1.5">
          {webtoon.isNew && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-background">
              NEW
            </span>
          )}
          {webtoon.isWaitFree && (
            <span className="rounded-full border border-primary/30 bg-primary/85 px-2 py-0.5 text-[10px] font-bold text-white">
              {t("home.card.waitFree")}
            </span>
          )}
          {webtoon.isFree && (
            <span className="rounded-full border border-success/30 bg-success/85 px-2 py-0.5 text-[10px] font-bold text-white">
              {t("home.card.freeStart")}
            </span>
          )}
        </div>

        {variant === "ktn-reward" && webtoon.ktnReward && (
          <div className="absolute right-2 top-2 z-10">
            <span className="rounded-lg bg-secondary/90 px-2 py-1 text-[11px] font-bold text-background backdrop-blur-sm">
              +{webtoon.ktnReward} KTN
            </span>
          </div>
        )}

        {variant === "ktn-discount" && webtoon.ktnDiscount && (
          <div className="absolute right-2 top-2 z-10">
            <span className="rounded-lg bg-primary/90 px-2 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
              -{webtoon.ktnDiscount}% KTN
            </span>
          </div>
        )}

        <div className="absolute bottom-3 left-3 right-3 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <span className="block rounded-lg bg-primary py-2 text-center text-xs font-semibold text-white transition-colors group-hover:bg-primary-dark">
            {t("home.card.open")}
          </span>
        </div>
      </div>

      <div className="mt-2.5 px-0.5">
        <h3 className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
          {webtoon.title}
        </h3>
        <p className="mt-0.5 truncate text-xs text-muted">{webtoon.author}</p>
        {webtoon.shortDescription && (
          <p className="mt-1 line-clamp-2 min-h-[32px] text-[11px] leading-4 text-muted/75">
            {webtoon.shortDescription}
          </p>
        )}

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="flex items-center gap-0.5">
            <Star className="h-3 w-3 fill-warning text-warning" />
            <span className="text-[11px] font-medium text-foreground">
              {(webtoon.ratingAverage ?? webtoon.rating).toFixed(1)}
            </span>
          </span>
          <span className="flex items-center gap-0.5">
            <Eye className="h-3 w-3 text-muted" />
            <span className="text-[11px] text-muted">{webtoon.views}</span>
          </span>
          {webtoon.updateDay && (
            <span className="flex items-center gap-0.5 text-[11px] text-muted">
              <CalendarDays className="h-3 w-3" />
              {updateDayLabels[webtoon.updateDay] ?? webtoon.updateDay}
            </span>
          )}
        </div>

        <div className="mt-1.5 flex flex-wrap gap-1">
          <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-muted">
            {t(statusKey(webtoon.status))}
          </span>
          <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-muted">
            {webtoon.genre}
          </span>
        </div>
      </div>
    </Link>
  );
}
