"use client";

import { useRef } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Coins,
  Gift,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import WebtoonCard from "./WebtoonCard";
import type { Webtoon } from "@/lib/fallbackData";
import { useI18n } from "@/i18n/I18nProvider";

interface TokenEconomyZoneProps {
  rewardWebtoons: Webtoon[];
  discountWebtoons: Webtoon[];
  isFallback?: boolean;
}

export default function TokenEconomyZone({
  rewardWebtoons,
  discountWebtoons,
  isFallback = false,
}: TokenEconomyZoneProps) {
  const { t } = useI18n();
  const rewardScrollRef = useRef<HTMLDivElement>(null);
  const discountScrollRef = useRef<HTMLDivElement>(null);

  const scroll = (
    ref: React.RefObject<HTMLDivElement | null>,
    direction: "left" | "right",
  ) => {
    if (!ref.current) return;
    ref.current.scrollBy({
      left: direction === "left" ? -420 : 420,
      behavior: "smooth",
    });
  };

  const navButton = (
    ref: React.RefObject<HTMLDivElement | null>,
    direction: "left" | "right",
  ) => (
    <button
      type="button"
      onClick={() => scroll(ref, direction)}
      className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 text-muted transition-colors hover:border-white/20 hover:text-foreground"
      aria-label={direction === "left" ? t("home.hero.previous") : t("home.hero.next")}
    >
      {direction === "left" ? (
        <ChevronLeft className="h-3.5 w-3.5" />
      ) : (
        <ChevronRight className="h-3.5 w-3.5" />
      )}
    </button>
  );

  return (
    <section className="relative overflow-hidden py-12 sm:py-16">
      <div className="absolute inset-0 bg-gradient-to-b from-background via-surface/60 to-background" />
      <div className="absolute left-0 right-0 top-0 h-px bg-gradient-to-r from-transparent via-secondary/40 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-secondary/20 bg-secondary/10 px-4 py-1.5">
            <Coins className="h-4 w-4 text-secondary" />
            <span className="text-sm font-semibold text-secondary">
              KTN
            </span>
          </div>
          {isFallback && (
            <p className="mb-3 text-xs text-warning">
              {t("token.fallbackNotice")}
            </p>
          )}
          <h2 className="mb-2 text-2xl font-black text-foreground sm:text-3xl">
            {t("home.token.title")}
          </h2>
          <p className="mx-auto max-w-xl text-sm leading-6 text-muted">
            {t("home.token.subtitle")}
          </p>
        </div>

        <div className="mx-auto mb-10 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              icon: <Gift className="h-5 w-5" />,
              label: t("home.token.support"),
              value: t("home.token.supportValue"),
            },
            {
              icon: <ShieldCheck className="h-5 w-5" />,
              label: t("home.token.transparency"),
              value: t("home.token.transparencyValue"),
            },
            {
              icon: <WalletCards className="h-5 w-5" />,
              label: t("home.token.settlement"),
              value: t("home.token.settlementValue"),
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-white/10 bg-surface/50 p-4 text-center transition-colors hover:border-secondary/25"
            >
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-secondary/10 text-secondary">
                {stat.icon}
              </div>
              <p className="text-base font-bold text-foreground sm:text-lg">
                {stat.value}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="mb-10">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-5 w-1 rounded-full bg-secondary" />
              <h3 className="text-base font-bold text-foreground sm:text-lg">
                {t("home.token.supportCreators")}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {navButton(rewardScrollRef, "left")}
              {navButton(rewardScrollRef, "right")}
            </div>
          </div>

          <div
            ref={rewardScrollRef}
            className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 scrollbar-hide lg:mx-0 lg:px-0"
          >
            {rewardWebtoons.map((webtoon) => (
              <WebtoonCard
                key={webtoon.id}
                webtoon={webtoon}
                variant="ktn-reward"
              />
            ))}
          </div>
        </div>

        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-5 w-1 rounded-full bg-primary" />
              <h3 className="text-base font-bold text-foreground sm:text-lg">
                {t("home.token.readerBenefits")}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {navButton(discountScrollRef, "left")}
              {navButton(discountScrollRef, "right")}
            </div>
          </div>

          <div
            ref={discountScrollRef}
            className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 scrollbar-hide lg:mx-0 lg:px-0"
          >
            {discountWebtoons.map((webtoon) => (
              <WebtoonCard
                key={webtoon.id}
                webtoon={webtoon}
                variant="ktn-discount"
              />
            ))}
          </div>
        </div>

        <div className="mt-10 text-center">
          <a
            href="#search-panel"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-secondary/90 to-secondary px-6 py-3 font-bold text-background shadow-lg shadow-secondary/20 transition-all hover:scale-[1.02] hover:shadow-secondary/40 active:scale-[0.98]"
          >
            {t("home.token.cta")}
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
