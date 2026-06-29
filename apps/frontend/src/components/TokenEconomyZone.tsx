"use client";

import { useRef } from "react";
import {
  Coins,
  Gift,
  Zap,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Percent,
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
    direction: "left" | "right"
  ) => {
    if (!ref.current) return;
    ref.current.scrollBy({
      left: direction === "left" ? -400 : 400,
      behavior: "smooth",
    });
  };

  return (
    <section className="relative py-12 sm:py-16 overflow-hidden">
      {/* ── Neon Background Effect ── */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-[#0B1120] to-background" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-secondary/50 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-secondary/50 to-transparent" />

      {/* Ambient glow circles */}
      <div className="absolute top-20 -left-40 w-80 h-80 bg-secondary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-20 -right-40 w-80 h-80 bg-primary/5 rounded-full blur-3xl" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* ── Zone Header ── */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-secondary/10 border border-secondary/20 rounded-full mb-4">
            <Coins className="w-4 h-4 text-secondary animate-pulse-glow" />
            <span className="text-sm font-semibold text-secondary">
              KTN Token Economy
            </span>
          </div>
          {isFallback && (
            <p className="text-xs text-warning mb-3">
              {t("token.fallbackNotice")}
            </p>
          )}
          <h2 className="text-2xl sm:text-3xl font-black text-foreground mb-2">
            읽으면{" "}
            <span className="text-secondary">KTN</span>이 쌓인다
          </h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            웹툰을 읽고 KTN 토큰을 보상받으세요. 모은 KTN으로 유료 에피소드를
            할인 구매할 수 있습니다.
          </p>
        </div>

        {/* ── Stats Row ── */}
        <div className="grid grid-cols-3 gap-3 sm:gap-6 max-w-2xl mx-auto mb-10">
          {[
            {
              icon: <Gift className="w-5 h-5" />,
              label: "오늘의 총 보상",
              value: "12,450 KTN",
            },
            {
              icon: <Zap className="w-5 h-5" />,
              label: "참여 독자",
              value: "38.2K",
            },
            {
              icon: <Percent className="w-5 h-5" />,
              label: "최대 할인율",
              value: "50% OFF",
            },
          ].map((stat, idx) => (
            <div
              key={idx}
              className="text-center p-4 rounded-xl bg-surface/50 border border-secondary/10 hover:border-secondary/25 transition-colors glow-secondary"
            >
              <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center mx-auto mb-2 text-secondary">
                {stat.icon}
              </div>
              <p className="text-lg sm:text-xl font-bold text-foreground">
                {stat.value}
              </p>
              <p className="text-[11px] text-muted mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* ── Reward Webtoons: 읽고 KTN 받기 ── */}
        <div className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-5 bg-secondary rounded-full" />
              <h3 className="text-base sm:text-lg font-bold text-foreground">
                🎁 읽고 KTN 받기
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => scroll(rewardScrollRef, "left")}
                className="w-7 h-7 flex items-center justify-center rounded-full border border-secondary/20 text-secondary/60 hover:text-secondary hover:border-secondary/40 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => scroll(rewardScrollRef, "right")}
                className="w-7 h-7 flex items-center justify-center rounded-full border border-secondary/20 text-secondary/60 hover:text-secondary hover:border-secondary/40 transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            ref={rewardScrollRef}
            className="flex gap-4 overflow-x-auto scrollbar-hide pb-4 -mx-4 px-4 lg:mx-0 lg:px-0"
          >
            {rewardWebtoons.map((w) => (
              <WebtoonCard key={w.id} webtoon={w} variant="ktn-reward" />
            ))}
          </div>
        </div>

        {/* ── Discount Webtoons: 이번 주 KTN 할인작 ── */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-5 bg-primary rounded-full" />
              <h3 className="text-base sm:text-lg font-bold text-foreground">
                ⚡ 이번 주 KTN 할인작
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => scroll(discountScrollRef, "left")}
                className="w-7 h-7 flex items-center justify-center rounded-full border border-primary/20 text-primary/60 hover:text-primary hover:border-primary/40 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => scroll(discountScrollRef, "right")}
                className="w-7 h-7 flex items-center justify-center rounded-full border border-primary/20 text-primary/60 hover:text-primary hover:border-primary/40 transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            ref={discountScrollRef}
            className="flex gap-4 overflow-x-auto scrollbar-hide pb-4 -mx-4 px-4 lg:mx-0 lg:px-0"
          >
            {discountWebtoons.map((w) => (
              <WebtoonCard key={w.id} webtoon={w} variant="ktn-discount" />
            ))}
          </div>
        </div>

        {/* ── CTA ── */}
        <div className="text-center mt-10">
          <button className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-secondary/90 to-secondary text-background font-bold rounded-xl hover:from-secondary hover:to-secondary-dark transition-all shadow-lg shadow-secondary/20 hover:shadow-secondary/40 hover:scale-[1.02] active:scale-[0.98]">
            KTN 리워드 더 알아보기
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
