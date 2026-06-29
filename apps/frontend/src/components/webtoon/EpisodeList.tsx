"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Lock,
  Eye,
  Heart,
  ChevronDown,
  ArrowUpDown,
  Sparkles,
} from "lucide-react";
import type { EpisodeItem } from "@/lib/webtoonFallbackData";

interface Props {
  episodes: EpisodeItem[];
  onPurchase: (episode: EpisodeItem) => void;
}

type Tab = "episodes" | "info" | "fandom";
type SortOrder = "newest" | "oldest";

export default function EpisodeList({ episodes, onPurchase }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("episodes");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [showAll, setShowAll] = useState(false);

  const sorted =
    sortOrder === "newest"
      ? [...episodes]
      : [...episodes].slice().reverse();

  const visible = showAll ? sorted : sorted.slice(0, 10);

  const tabs: { key: Tab; label: string }[] = [
    { key: "episodes", label: "회차" },
    { key: "info", label: "작품정보" },
    { key: "fandom", label: "팬덤" },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* ── Tabs ── */}
      <div className="flex items-center gap-1 border-b border-white/5 mb-4">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`relative px-5 py-3 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? "text-primary"
                : "text-muted hover:text-foreground"
            }`}
          >
            {tab.label}
            {activeTab === tab.key && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
            )}
          </button>
        ))}

        {/* Sort — only for episodes tab */}
        {activeTab === "episodes" && (
          <button
            onClick={() =>
              setSortOrder((o) => (o === "newest" ? "oldest" : "newest"))
            }
            className="ml-auto flex items-center gap-1 px-3 py-1.5 text-xs text-muted hover:text-foreground bg-surface rounded-lg border border-white/5 hover:border-white/10 transition-colors"
          >
            <ArrowUpDown className="w-3 h-3" />
            {sortOrder === "newest" ? "최신순" : "첫화순"}
          </button>
        )}
      </div>

      {/* ── Tab Content ── */}
      {activeTab === "episodes" && (
        <>
          <div className="space-y-1.5">
            {visible.map((ep) => (
              <div
                key={ep.id}
                className={`group flex items-center gap-3 p-2.5 rounded-lg transition-colors cursor-pointer ${
                  ep.isRead
                    ? "bg-transparent hover:bg-surface/50"
                    : "hover:bg-surface/80"
                }`}
              >
                {/* Thumbnail */}
                <div className="relative w-[72px] h-[48px] sm:w-[88px] sm:h-[56px] rounded-md overflow-hidden flex-shrink-0 bg-surface-light">
                  <Image
                    src={ep.thumbnail}
                    alt={ep.title}
                    fill
                    className="object-cover"
                    sizes="88px"
                  />
                  {!ep.isFree && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <Lock className="w-4 h-4 text-white/70" />
                    </div>
                  )}
                  {ep.isNew && (
                    <div className="absolute top-1 left-1">
                      <span className="px-1 py-px bg-danger text-white text-[8px] font-bold rounded">
                        N
                      </span>
                    </div>
                  )}
                </div>

                {/* Episode Info */}
                <div className="flex-1 min-w-0">
                  <h4
                    className={`text-sm font-medium leading-snug ${
                      ep.isRead ? "text-muted/60" : "text-foreground"
                    } group-hover:text-primary transition-colors`}
                  >
                    {ep.title}
                  </h4>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-[11px] text-muted/50">{ep.date}</span>
                    <div className="flex items-center gap-0.5 text-muted/40">
                      <Heart className="w-3 h-3" />
                      <span className="text-[10px]">
                        {ep.likes.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Button */}
                <div className="flex-shrink-0">
                  {ep.isFree ? (
                    ep.isRead ? (
                      <button className="flex items-center gap-1 px-3 py-1.5 text-xs text-muted/50 bg-surface rounded-lg border border-white/5">
                        <Eye className="w-3 h-3" />
                        읽음
                      </button>
                    ) : (
                      <button className="flex items-center gap-1 px-4 py-1.5 text-xs font-medium text-foreground bg-surface hover:bg-surface-light rounded-lg border border-white/5 hover:border-white/10 transition-colors">
                        <Eye className="w-3 h-3" />
                        무료
                      </button>
                    )
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onPurchase(ep);
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-secondary bg-secondary/10 hover:bg-secondary/20 border border-secondary/20 hover:border-secondary/40 rounded-lg transition-all hover:scale-[1.03] active:scale-[0.97]"
                    >
                      <Lock className="w-3 h-3" />
                      {ep.priceKtn.toFixed(1)} KTN
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Show More */}
          {!showAll && episodes.length > 10 && (
            <button
              onClick={() => setShowAll(true)}
              className="w-full mt-4 py-3 flex items-center justify-center gap-1 text-sm text-muted hover:text-foreground bg-surface/50 hover:bg-surface border border-white/5 hover:border-white/10 rounded-xl transition-colors"
            >
              <ChevronDown className="w-4 h-4" />
              전체 {episodes.length}화 보기
            </button>
          )}
        </>
      )}

      {activeTab === "info" && (
        <div className="py-10 text-center">
          <Sparkles className="w-8 h-8 text-muted/30 mx-auto mb-3" />
          <p className="text-sm text-muted">작품 정보가 곧 업데이트됩니다.</p>
        </div>
      )}

      {activeTab === "fandom" && (
        <div className="py-10 text-center">
          <Heart className="w-8 h-8 text-muted/30 mx-auto mb-3" />
          <p className="text-sm text-muted">
            팬덤 커뮤니티가 곧 오픈됩니다.
          </p>
        </div>
      )}
    </div>
  );
}
