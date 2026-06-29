"use client";

import { useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  CalendarDays,
  CheckCircle2,
  Eye,
  Lock,
  PlayCircle,
  Tag,
  Unlock,
} from "lucide-react";
import type { EpisodeItem } from "@/lib/webtoonFallbackData";
import { useI18n } from "@/i18n/I18nProvider";

interface Props {
  episodes: EpisodeItem[];
  latestEpisodeId?: string | null;
  lastReadEpisodeId?: string | null;
  purchasedEpisodeIds?: Set<string>;
  onOpen: (episode: EpisodeItem) => void;
  onPurchase: (episode: EpisodeItem) => void;
}

type SortOrder = "newest" | "oldest";

function getEpisodeNumber(episode: EpisodeItem) {
  return episode.episodeNumber ?? episode.number;
}

function parseEpisodeDate(episode: EpisodeItem) {
  const raw = episode.publishedAt ?? episode.createdAt ?? episode.date;
  const normalized = raw.replace(/\./g, "-");
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDate(episode: EpisodeItem, locale: string) {
  const timestamp = parseEpisodeDate(episode);
  if (!timestamp) return episode.date;

  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(timestamp));
}

function getLatestEpisodeId(episodes: EpisodeItem[]) {
  return (
    [...episodes].sort((a, b) => {
      const numberDiff = getEpisodeNumber(b) - getEpisodeNumber(a);
      if (numberDiff !== 0) return numberDiff;
      return parseEpisodeDate(b) - parseEpisodeDate(a);
    })[0]?.id ?? null
  );
}

function formatPrice(episode: EpisodeItem, ktnLabel: string) {
  if (episode.priceKtn && episode.priceKtn > 0) {
    return `${episode.priceKtn.toFixed(1)} ${ktnLabel}`;
  }

  if (episode.priceFiat && episode.priceFiat > 0) {
    return `$${episode.priceFiat.toFixed(2)}`;
  }

  return "";
}

function StatusBadge({
  children,
  tone = "default",
}: {
  children: ReactNode;
  tone?: "default" | "success" | "warning" | "accent" | "muted";
}) {
  const toneClass = {
    default: "border-white/10 bg-surface text-muted",
    success: "border-success/25 bg-success/10 text-success",
    warning: "border-secondary/25 bg-secondary/10 text-secondary",
    accent: "border-primary/25 bg-primary/10 text-primary",
    muted: "border-white/10 bg-background text-muted",
  }[tone];

  return (
    <span
      className={`inline-flex h-6 items-center rounded-full border px-2 text-[11px] font-semibold leading-none ${toneClass}`}
    >
      {children}
    </span>
  );
}

export default function EpisodeList({
  episodes,
  latestEpisodeId,
  lastReadEpisodeId,
  purchasedEpisodeIds = new Set(),
  onOpen,
  onPurchase,
}: Props) {
  const { locale, t } = useI18n();
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [showAll, setShowAll] = useState(false);

  const resolvedLatestEpisodeId = latestEpisodeId ?? getLatestEpisodeId(episodes);

  const sortedEpisodes = useMemo(() => {
    return [...episodes].sort((a, b) => {
      const numberDiff =
        sortOrder === "newest"
          ? getEpisodeNumber(b) - getEpisodeNumber(a)
          : getEpisodeNumber(a) - getEpisodeNumber(b);

      if (numberDiff !== 0) return numberDiff;

      const dateDiff =
        sortOrder === "newest"
          ? parseEpisodeDate(b) - parseEpisodeDate(a)
          : parseEpisodeDate(a) - parseEpisodeDate(b);

      return dateDiff;
    });
  }, [episodes, sortOrder]);

  const visibleEpisodes = showAll
    ? sortedEpisodes
    : sortedEpisodes.slice(0, 10);

  return (
    <section id="episodes" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="mb-4 flex flex-col gap-3 border-b border-white/5 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            {t("webtoon.episodeList.title")}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {episodes.length.toLocaleString()}{" "}
            {t("webtoon.episodeList.countSuffix")}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setSortOrder((current) =>
              current === "newest" ? "oldest" : "newest",
            )
          }
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/10 bg-surface px-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-light"
        >
          {sortOrder === "newest" ? (
            <ArrowDownWideNarrow className="h-4 w-4" />
          ) : (
            <ArrowUpWideNarrow className="h-4 w-4" />
          )}
          {t(
            sortOrder === "newest"
              ? "webtoon.episodeList.newestFirst"
              : "webtoon.episodeList.oldestFirst",
          )}
        </button>
      </div>

      {episodes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-surface/40 px-4 py-12 text-center">
          <PlayCircle className="mx-auto mb-3 h-9 w-9 text-muted/50" />
          <p className="text-sm font-medium text-foreground">
            {t("webtoon.episodeList.empty")}
          </p>
          <p className="mt-1 text-xs text-muted">
            {t("webtoon.episodeList.emptyBody")}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {visibleEpisodes.map((episode) => {
              const isFree =
                episode.isFree || episode.accessType === "FREE";
              const isPurchased =
                Boolean(episode.purchased || episode.isPurchased) ||
                purchasedEpisodeIds.has(episode.id);
              const isLocked = !isFree && !isPurchased;
              const isLatest = episode.id === resolvedLatestEpisodeId;
              const isLastRead = episode.id === lastReadEpisodeId;
              const price = formatPrice(episode, t("webtoon.episodeList.ktn"));

              return (
                <article
                  key={episode.id}
                  className={`group rounded-xl border p-3 transition-colors sm:p-4 ${
                    isLastRead
                      ? "border-primary/30 bg-primary/5"
                      : "border-white/10 bg-surface/60 hover:border-white/20 hover:bg-surface"
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() =>
                        isLocked ? onPurchase(episode) : onOpen(episode)
                      }
                      className="relative h-[96px] w-full overflow-hidden rounded-lg bg-surface-light text-left sm:h-[76px] sm:w-[118px] sm:flex-shrink-0"
                    >
                      {episode.thumbnail ? (
                        <Image
                          src={episode.thumbnail}
                          alt={episode.title}
                          fill
                          className="object-cover transition-transform group-hover:scale-105"
                          sizes="(max-width: 640px) 100vw, 118px"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-muted">
                          K-TOON
                        </div>
                      )}
                      {isLocked && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                          <Lock className="h-5 w-5 text-white/80" />
                        </div>
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        <StatusBadge tone="muted">
                          {t("webtoon.episodeList.episodeNumber").replace(
                            "{number}",
                            String(getEpisodeNumber(episode)),
                          )}
                        </StatusBadge>
                        {isFree ? (
                          <StatusBadge tone="success">
                            {t("webtoon.episodeList.free")}
                          </StatusBadge>
                        ) : isPurchased ? (
                          <StatusBadge tone="success">
                            {t("webtoon.episodeList.purchased")}
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="warning">
                            {t("webtoon.episodeList.paid")}
                          </StatusBadge>
                        )}
                        {isLatest && (
                          <StatusBadge tone="accent">
                            {t("webtoon.episodeList.latest")}
                          </StatusBadge>
                        )}
                        {isLastRead && (
                          <StatusBadge tone="accent">
                            {t("webtoon.episodeList.lastRead")}
                          </StatusBadge>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          isLocked ? onPurchase(episode) : onOpen(episode)
                        }
                        className="block max-w-full text-left"
                      >
                        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary sm:text-base">
                          {episode.title}
                        </h3>
                      </button>

                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {formatDate(episode, locale)}
                        </span>
                        {price && (
                          <span className="inline-flex items-center gap-1">
                            <Tag className="h-3.5 w-3.5" />
                            {price}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-row items-center gap-2 sm:flex-col sm:items-end">
                      {isLocked ? (
                        <button
                          type="button"
                          onClick={() => onPurchase(episode)}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-secondary/25 bg-secondary/10 px-3 text-sm font-semibold text-secondary transition-colors hover:bg-secondary/20"
                        >
                          <Lock className="h-4 w-4" />
                          <span>{price || t("webtoon.episodeList.paymentRequired")}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpen(episode)}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/10 bg-background px-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-light"
                        >
                          {isPurchased ? (
                            <CheckCircle2 className="h-4 w-4 text-success" />
                          ) : isFree ? (
                            <Unlock className="h-4 w-4 text-success" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                          <span>
                            {isPurchased
                              ? t("webtoon.episodeList.readPurchased")
                              : t("webtoon.episodeList.read")}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {!showAll && episodes.length > 10 && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="mt-4 flex w-full items-center justify-center rounded-xl border border-white/10 bg-surface/50 px-4 py-3 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-foreground"
            >
              {t("webtoon.episodeList.showAll").replace(
                "{count}",
                String(episodes.length),
              )}
            </button>
          )}
        </>
      )}
    </section>
  );
}
