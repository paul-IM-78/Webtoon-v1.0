"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import WebtoonMetaHero from "@/components/webtoon/WebtoonMetaHero";
import WalletDashboardBar from "@/components/webtoon/WalletDashboardBar";
import EpisodeList from "@/components/webtoon/EpisodeList";
import PaymentBottomSheet from "@/components/webtoon/PaymentBottomSheet";
import {
  DEV_FALLBACK_EPISODES,
  DEV_FALLBACK_WEBTOON_DETAIL,
} from "@/lib/webtoonFallbackData";
import type { EpisodeItem, WebtoonDetail } from "@/lib/webtoonFallbackData";
import { apiUrl } from "@/lib/api";
import { useI18n } from "@/i18n/I18nProvider";

export default function WebtoonDetailPage() {
  const params = useParams();
  const { t } = useI18n();
  const seriesId = (params?.id as string) || "1";

  // ── Wallet State ──
  const [ktnBalance, setKtnBalance] = useState(15.0);
  const [webtoon, setWebtoon] = useState<WebtoonDetail>(DEV_FALLBACK_WEBTOON_DETAIL);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>(DEV_FALLBACK_EPISODES);
  const [isFallback, setIsFallback] = useState(true);

  // ── Payment Bottom Sheet State ──
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [selectedEpisode, setSelectedEpisode] = useState<EpisodeItem | null>(
    null
  );

  useEffect(() => {
    let isMounted = true;

    async function fetchDetail() {
      try {
        const res = await fetch(apiUrl(`/webtoons/${seriesId}`));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        if (!isMounted) return;
        setWebtoon(data.webtoon ?? DEV_FALLBACK_WEBTOON_DETAIL);
        setEpisodes(data.episodes?.length ? data.episodes : DEV_FALLBACK_EPISODES);
        setIsFallback(!data.webtoon || !data.episodes?.length);
      } catch (error) {
        console.error("Failed to fetch webtoon detail", error);
        if (!isMounted) return;
        setWebtoon(DEV_FALLBACK_WEBTOON_DETAIL);
        setEpisodes(DEV_FALLBACK_EPISODES);
        setIsFallback(true);
      }
    }

    fetchDetail();
    return () => {
      isMounted = false;
    };
  }, [seriesId]);

  // 유료 에피소드 클릭 → Bottom Sheet 열기
  const handlePurchaseClick = (episode: EpisodeItem) => {
    setSelectedEpisode(episode);
    setIsPaymentOpen(true);
  };

  // KTN 결제 확인
  const handleConfirmKtn = (episode: EpisodeItem) => {
    setKtnBalance((prev) => prev - episode.priceKtn);
    setIsPaymentOpen(false);
    setSelectedEpisode(null);
    // 실제 구현에서는 API 호출 + 솔라나 트랜잭션 처리
  };

  return (
    <main className="min-h-screen bg-background">
      {/* ── GNB ── */}
      <GlobalNavigationBar isLoggedIn={true} ktnBalance={ktnBalance} />

      {/* ── 1. 작품 메타 히어로 ── */}
      <div className="pt-16">
        <WebtoonMetaHero webtoon={webtoon} />
      </div>

      {isFallback && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
          <div className="rounded-xl border border-warning/20 bg-warning/10 px-4 py-3 text-xs text-warning">
            {t("webtoon.fallbackNotice")}
          </div>
        </div>
      )}

      {/* ── 2. 지갑 & 리워드 상태바 ── */}
      <WalletDashboardBar balance={ktnBalance} />

      {/* ── 3. 에피소드 리스트 ── */}
      <EpisodeList episodes={episodes} onPurchase={handlePurchaseClick} />

      {/* ── 4. 결제 바텀 시트 ── */}
      <PaymentBottomSheet
        episode={selectedEpisode}
        balance={ktnBalance}
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        onConfirmKtn={handleConfirmKtn}
      />
    </main>
  );
}
