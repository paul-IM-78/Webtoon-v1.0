import { Wand2 } from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import HeroCarousel from "@/components/HeroCarousel";
import SearchFilterPanel from "@/components/SearchFilterPanel";
import RankingSection from "@/components/RankingSection";
import CurationRow from "@/components/CurationRow";
import TokenEconomyZone from "@/components/TokenEconomyZone";
import {
  DEV_FALLBACK_CURATION_FANTASY,
  DEV_FALLBACK_FEATURED_WEBTOONS,
  DEV_FALLBACK_KTN_DISCOUNT_WEBTOONS,
  DEV_FALLBACK_KTN_REWARD_WEBTOONS,
  DEV_FALLBACK_RANKING_WEBTOONS,
} from "@/lib/fallbackData";
import { apiUrl } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let ranking = DEV_FALLBACK_RANKING_WEBTOONS;
  let curation = DEV_FALLBACK_CURATION_FANTASY;
  let isFallback = true;

  try {
    const res = await fetch(apiUrl("/webtoons"), { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      ranking = data.ranking?.length ? data.ranking : DEV_FALLBACK_RANKING_WEBTOONS;
      curation = data.curation?.length ? data.curation : DEV_FALLBACK_CURATION_FANTASY;
      isFallback = !data.ranking?.length || !data.curation?.length;
    }
  } catch (error) {
    console.error("Failed to fetch webtoons", error);
  }

  const featured = ranking.length >= 3 ? ranking.slice(0, 3) : DEV_FALLBACK_FEATURED_WEBTOONS;

  return (
    <main className="min-h-screen bg-background">
      {/* ── Global Navigation Bar ── */}
      <GlobalNavigationBar isLoggedIn={true} ktnBalance={150} />

      {/* ── Hero Carousel (GNB 높이만큼 패딩) ── */}
      <div className="pt-16">
        <HeroCarousel webtoons={featured} isFallback={isFallback} />
      </div>

      {/* ── 작품 검색 & 필터링 ── */}
      <SearchFilterPanel />

      {/* ── 구분선 ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      {/* ── 실시간 랭킹 TOP 10 ── */}
      <RankingSection webtoons={ranking} />

      {/* ── 구분선 ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      {/* ── 큐레이션: 판타지 추천 ── */}
      <CurationRow
        title="회원님이 좋아할 만한 판타지"
        subtitle="AI 추천 기반 맞춤 큐레이션"
        icon={<Wand2 className="w-5 h-5 text-primary" />}
        webtoons={curation}
      />

      {/* ── 구분선 ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      {/* ── Web3 / KTN 리워드 존 ── */}
      <TokenEconomyZone
        rewardWebtoons={DEV_FALLBACK_KTN_REWARD_WEBTOONS}
        discountWebtoons={DEV_FALLBACK_KTN_DISCOUNT_WEBTOONS}
        isFallback
      />

      {/* ── Footer ── */}
      <footer className="border-t border-white/5 bg-surface/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
            {/* Brand */}
            <div className="col-span-2 sm:col-span-1">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                  <span className="text-white font-black text-xs">K</span>
                </div>
                <span className="text-sm font-extrabold">
                  <span className="text-primary">K-</span>
                  <span className="text-foreground">TOON</span>
                </span>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                Web3 토큰 경제와 결합된 글로벌
                <br />
                웹툰·엔터테인먼트 플랫폼
              </p>
            </div>

            {/* Links */}
            {[
              {
                title: "서비스",
                links: ["인기 웹툰", "신작", "완결", "장르별"],
              },
              {
                title: "지원",
                links: ["고객센터", "작가 지원", "이용약관", "개인정보처리"],
              },
              {
                title: "Web3",
                links: ["KTN 토큰", "지갑 연결", "정산 안내", "백서"],
              },
            ].map((group) => (
              <div key={group.title}>
                <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider mb-3">
                  {group.title}
                </h4>
                <ul className="space-y-2">
                  {group.links.map((link) => (
                    <li key={link}>
                      <a
                        href="#"
                        className="text-xs text-muted hover:text-primary transition-colors"
                      >
                        {link}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-8 pt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-[11px] text-muted/60">
              © 2026 K-TOON. All rights reserved. Powered by Solana.
            </p>
            <div className="flex items-center gap-4">
              {["Twitter", "Discord", "GitHub"].map((social) => (
                <a
                  key={social}
                  href="#"
                  className="text-[11px] text-muted/60 hover:text-secondary transition-colors"
                >
                  {social}
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
