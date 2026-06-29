"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  X,
  SlidersHorizontal,
  Star,
  Eye,
  Flame,
  BookOpen,
  CheckCircle2,
  SearchX,
  ChevronDown,
} from "lucide-react";
import { apiUrl } from "@/lib/api";

// ─── Types ───

interface SearchResult {
  id: string;
  slug: string;
  title: string;
  author: string;
  thumbnail: string | null;
  coverImageUrl: string | null;
  shortDescription: string | null;
  bannerImageUrl: string | null;
  ageRating: string | null;
  updateDay: string | null;
  viewCount: string;
  likeCount: number;
  favoriteCount: number;
  ratingAverage: number;
  ratingCount: number;
  isFeatured: boolean;
  isWaitFree: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  genre: string;
  genres: string[];
  status: string;
  views: string;
  rating: number;
}

interface SearchResponse {
  results: SearchResult[];
  pagination: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
    hasMore: boolean;
  };
}

interface Genre {
  id: string;
  name: string;
}

type SortOption = "latest" | "popular" | "rating";
type StatusFilter = "" | "ONGOING" | "COMPLETED" | "HIATUS";

const SORT_OPTIONS: { value: SortOption; label: string; icon: React.ReactNode }[] = [
  { value: "latest", label: "최신순", icon: <BookOpen className="w-3.5 h-3.5" /> },
  { value: "popular", label: "인기순", icon: <Flame className="w-3.5 h-3.5" /> },
  { value: "rating", label: "평점순", icon: <Star className="w-3.5 h-3.5" /> },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "", label: "전체" },
  { value: "ONGOING", label: "연재중" },
  { value: "COMPLETED", label: "완결" },
  { value: "HIATUS", label: "휴재" },
];

// ─── Component ───

export default function SearchFilterPanel() {
  // --- State ---
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>("");
  const [sortBy, setSortBy] = useState<SortOption>("latest");
  const [genres, setGenres] = useState<Genre[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [pagination, setPagination] = useState<SearchResponse["pagination"] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showSortDropdown, setShowSortDropdown] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // --- Fetch Genres on mount ---
  useEffect(() => {
    async function loadGenres() {
      try {
        const res = await fetch(apiUrl("/webtoons/genres"));
        if (res.ok) {
          const data = await res.json();
          setGenres(data);
        }
      } catch {
        // silent — genres will just be empty
      }
    }
    loadGenres();
  }, []);

  // --- Debounce search query ---
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // --- Execute search when any filter changes ---
  const executeSearch = useCallback(async () => {
    const hasAnyFilter = debouncedQuery || selectedGenre || selectedStatus;
    if (!hasAnyFilter) {
      setResults([]);
      setPagination(null);
      setHasSearched(false);
      return;
    }

    setIsLoading(true);
    setHasSearched(true);

    try {
      const params = new URLSearchParams();
      if (debouncedQuery) params.set("search", debouncedQuery);
      if (selectedGenre) params.set("genre", selectedGenre);
      if (selectedStatus) params.set("status", selectedStatus);
      params.set("sortBy", sortBy);
      params.set("limit", "20");

      const res = await fetch(apiUrl(`/webtoons/search?${params.toString()}`));
      if (res.ok) {
        const data: SearchResponse = await res.json();
        setResults(data.results);
        setPagination(data.pagination);
      }
    } catch {
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedQuery, selectedGenre, selectedStatus, sortBy]);

  useEffect(() => {
    executeSearch();
  }, [executeSearch]);

  // --- Handlers ---
  const clearSearch = () => {
    setSearchQuery("");
    setDebouncedQuery("");
    setSelectedGenre("");
    setSelectedStatus("");
    setResults([]);
    setPagination(null);
    setHasSearched(false);
    searchInputRef.current?.focus();
  };

  const toggleGenre = (genreName: string) => {
    setSelectedGenre((prev) => (prev === genreName ? "" : genreName));
    if (!isExpanded) setIsExpanded(true);
  };

  const handleInputFocus = () => {
    setIsExpanded(true);
  };

  return (
    <section ref={panelRef} id="search-panel" className="py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* ── Glass Panel ── */}
        <motion.div
          layout
          className="relative rounded-2xl overflow-hidden"
          transition={{ layout: { duration: 0.3, ease: "easeInOut" } }}
        >
          {/* Background glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-surface/40 to-secondary/5 backdrop-blur-xl border border-white/10 rounded-2xl" />

          <div className="relative p-5 sm:p-6">
            {/* ── Search Header ── */}
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shrink-0">
                <Search className="w-4.5 h-4.5 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">작품 검색</h2>
                <p className="text-xs text-muted">제목, 작가명으로 검색하고 장르별로 필터링하세요</p>
              </div>
            </div>

            {/* ── Search Input ── */}
            <div className="relative mb-4">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted/60" />
              <input
                ref={searchInputRef}
                id="search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={handleInputFocus}
                placeholder="작품명이나 작가를 검색하세요..."
                className="w-full pl-12 pr-20 py-3.5 bg-surface/80 border border-white/10 rounded-xl text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 transition-all"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                {searchQuery && (
                  <button
                    onClick={clearSearch}
                    className="p-1.5 text-muted hover:text-foreground hover:bg-white/10 rounded-lg transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  className={`p-1.5 rounded-lg transition-colors ${
                    isExpanded
                      ? "text-primary bg-primary/10"
                      : "text-muted hover:text-foreground hover:bg-white/10"
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* ── Filter Section (expandable) ── */}
            <AnimatePresence>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                  className="overflow-hidden"
                >
                  {/* Genre Chips */}
                  <div className="mb-4">
                    <p className="text-xs font-medium text-muted mb-2.5 uppercase tracking-wider">장르</p>
                    <div className="flex flex-wrap gap-2">
                      {genres.map((genre) => (
                        <button
                          key={genre.id}
                          id={`genre-chip-${genre.name}`}
                          onClick={() => toggleGenre(genre.name)}
                          className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-all duration-200 ${
                            selectedGenre === genre.name
                              ? "bg-primary text-white border-primary shadow-lg shadow-primary/20 scale-105"
                              : "bg-surface/60 text-muted border-white/10 hover:border-white/20 hover:text-foreground hover:bg-white/5"
                          }`}
                        >
                          {genre.name}
                        </button>
                      ))}
                      {genres.length === 0 && (
                        <span className="text-xs text-muted/50 italic">장르 데이터를 불러오는 중...</span>
                      )}
                    </div>
                  </div>

                  {/* Status + Sort Row */}
                  <div className="flex flex-wrap items-center gap-3">
                    {/* Status filter */}
                    <div className="flex items-center gap-1.5 bg-surface/60 border border-white/10 rounded-lg p-1">
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          id={`status-filter-${opt.value || "all"}`}
                          onClick={() => setSelectedStatus(opt.value)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                            selectedStatus === opt.value
                              ? "bg-primary/20 text-primary"
                              : "text-muted hover:text-foreground"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {/* Sort dropdown */}
                    <div className="relative ml-auto">
                      <button
                        onClick={() => setShowSortDropdown(!showSortDropdown)}
                        className="flex items-center gap-2 px-3.5 py-2 bg-surface/60 border border-white/10 rounded-lg text-xs font-medium text-muted hover:text-foreground hover:border-white/20 transition-colors"
                      >
                        {SORT_OPTIONS.find((o) => o.value === sortBy)?.icon}
                        {SORT_OPTIONS.find((o) => o.value === sortBy)?.label}
                        <ChevronDown
                          className={`w-3 h-3 transition-transform ${showSortDropdown ? "rotate-180" : ""}`}
                        />
                      </button>
                      <AnimatePresence>
                        {showSortDropdown && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            className="absolute right-0 top-full mt-1 bg-surface border border-white/10 rounded-xl shadow-2xl overflow-hidden z-20"
                          >
                            {SORT_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                onClick={() => {
                                  setSortBy(opt.value);
                                  setShowSortDropdown(false);
                                }}
                                className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-xs hover:bg-white/5 transition-colors ${
                                  sortBy === opt.value ? "text-primary bg-primary/5" : "text-muted"
                                }`}
                              >
                                {opt.icon}
                                {opt.label}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── Active filters summary ── */}
            {hasSearched && (
              <div className="mt-4 pt-4 border-t border-white/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 flex-wrap">
                    {debouncedQuery && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary/10 text-primary text-xs font-medium rounded-full border border-primary/20">
                        &ldquo;{debouncedQuery}&rdquo;
                        <button onClick={() => setSearchQuery("")} className="hover:text-white transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    {selectedGenre && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-secondary/10 text-secondary text-xs font-medium rounded-full border border-secondary/20">
                        {selectedGenre}
                        <button onClick={() => setSelectedGenre("")} className="hover:text-white transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    {selectedStatus && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-warning/10 text-warning text-xs font-medium rounded-full border border-warning/20">
                        {STATUS_OPTIONS.find((o) => o.value === selectedStatus)?.label}
                        <button onClick={() => setSelectedStatus("")} className="hover:text-white transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                  </div>

                  {pagination && (
                    <span className="text-xs text-muted shrink-0">
                      총 <span className="text-foreground font-semibold">{pagination.totalCount}</span>개 작품
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </motion.div>

        {/* ── Search Results ── */}
        <AnimatePresence mode="wait">
          {isLoading && (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-6"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="aspect-[3/4] rounded-xl bg-surface-light/50" />
                    <div className="mt-2.5 space-y-1.5">
                      <div className="h-3.5 bg-surface-light/50 rounded w-3/4" />
                      <div className="h-3 bg-surface-light/30 rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {!isLoading && hasSearched && results.length === 0 && (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mt-8 flex flex-col items-center justify-center py-16"
            >
              <div className="w-20 h-20 rounded-2xl bg-surface/60 border border-white/10 flex items-center justify-center mb-5">
                <SearchX className="w-10 h-10 text-muted/40" />
              </div>
              <h3 className="text-lg font-bold text-foreground mb-2">검색 결과가 없습니다</h3>
              <p className="text-sm text-muted text-center max-w-md">
                다른 키워드나 필터 조합을 시도해 보세요.
                <br />
                장르 필터를 해제하거나 검색어를 줄여보면 더 많은 결과를 찾을 수 있습니다.
              </p>
              <button
                onClick={clearSearch}
                className="mt-6 px-5 py-2.5 bg-primary/10 text-primary text-sm font-medium rounded-xl border border-primary/20 hover:bg-primary/20 transition-colors"
              >
                필터 초기화
              </button>
            </motion.div>
          )}

          {!isLoading && results.length > 0 && (
            <motion.div
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-6"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                {results.map((webtoon, idx) => (
                  <motion.div
                    key={webtoon.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04, duration: 0.3 }}
                    className="group cursor-pointer"
                  >
                    {/* Thumbnail */}
                    <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-surface border border-white/5 group-hover:border-primary/30 transition-all duration-300">
                      {webtoon.thumbnail ? (
                        <Image
                          src={webtoon.thumbnail}
                          alt={webtoon.title}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-110"
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-surface-light">
                          <BookOpen className="w-8 h-8 text-muted/30" />
                        </div>
                      )}

                      {/* Gradient overlay on hover */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                      {/* Status badge */}
                      <div className="absolute top-2 left-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-full backdrop-blur-sm ${
                            webtoon.status === "ONGOING"
                              ? "bg-secondary/20 text-secondary border border-secondary/20"
                              : webtoon.status === "COMPLETED"
                              ? "bg-primary/20 text-primary-light border border-primary/20"
                              : "bg-warning/20 text-warning border border-warning/20"
                          }`}
                        >
                          {webtoon.status === "ONGOING" && <CheckCircle2 className="w-2.5 h-2.5" />}
                          {webtoon.status === "ONGOING"
                            ? "연재중"
                            : webtoon.status === "COMPLETED"
                            ? "완결"
                            : "휴재"}
                        </span>
                      </div>

                      {/* Genre tag */}
                      {webtoon.genre && (
                        <div className="absolute top-2 right-2">
                          <span className="px-2 py-0.5 text-[10px] font-medium text-white/80 bg-black/40 backdrop-blur-sm rounded-full border border-white/10">
                            {webtoon.genre}
                          </span>
                        </div>
                      )}

                      {/* Hover CTA */}
                      <div className="absolute bottom-3 left-3 right-3 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0">
                        <button className="w-full py-2 bg-primary hover:bg-primary-dark text-white text-xs font-semibold rounded-lg transition-colors">
                          바로 보기
                        </button>
                      </div>
                    </div>

                    {/* Info */}
                    <div className="mt-2.5 px-0.5">
                      <h3 className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                        {webtoon.title}
                      </h3>
                      <p className="text-xs text-muted mt-0.5 truncate">{webtoon.author}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="flex items-center gap-0.5">
                          <Star className="w-3 h-3 text-warning fill-warning" />
                          <span className="text-[11px] font-medium text-foreground">
                            {webtoon.rating.toFixed(1)}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <Eye className="w-3 h-3 text-muted" />
                          <span className="text-[11px] text-muted">{webtoon.views}</span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Pagination info */}
              {pagination && pagination.totalPages > 1 && (
                <div className="mt-6 flex justify-center">
                  <span className="text-xs text-muted bg-surface/60 border border-white/10 px-4 py-2 rounded-full">
                    {pagination.page} / {pagination.totalPages} 페이지
                  </span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
