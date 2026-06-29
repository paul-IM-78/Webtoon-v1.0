"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import WebtoonCard from "./WebtoonCard";
import type { Webtoon } from "@/lib/fallbackData";

interface CurationRowProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  webtoons: Webtoon[];
}

export default function CurationRow({
  title,
  subtitle,
  icon,
  webtoons,
}: CurationRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = 400;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -amount : amount,
      behavior: "smooth",
    });
  };

  return (
    <section className="py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            {icon || (
              <Sparkles className="w-5 h-5 text-primary" />
            )}
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-foreground">
                {title}
              </h2>
              {subtitle && (
                <p className="text-xs text-muted mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => scroll("left")}
              className="w-8 h-8 flex items-center justify-center rounded-full border border-white/10 hover:border-white/20 text-muted hover:text-foreground transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => scroll("right")}
              className="w-8 h-8 flex items-center justify-center rounded-full border border-white/10 hover:border-white/20 text-muted hover:text-foreground transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <a
              href="#"
              className="hidden sm:inline-block text-xs text-muted hover:text-primary transition-colors ml-2"
            >
              전체보기 →
            </a>
          </div>
        </div>

        {/* Scrollable Cards */}
        <div
          ref={scrollRef}
          className="flex gap-4 overflow-x-auto scrollbar-hide pb-4 -mx-4 px-4 lg:mx-0 lg:px-0"
        >
          {webtoons.map((webtoon) => (
            <WebtoonCard key={webtoon.id} webtoon={webtoon} />
          ))}
        </div>
      </div>
    </section>
  );
}
