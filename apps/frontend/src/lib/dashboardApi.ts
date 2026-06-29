import { apiUrl } from "@/lib/api";
import { authHeaders, type AuthSession } from "@/lib/auth";

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export interface LibrarySummary {
  profile: {
    ktnBalance: string;
  };
  stats: {
    favorites: number;
    purchases: number;
    readHistory: number;
  };
}

export interface LibrarySeries {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  shortDescription: string | null;
  coverImageUrl: string | null;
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
  views?: string;
  status: string;
  author: string;
  genres: string[];
  episodeCount: number;
  latestEpisode: {
    id: string;
    episodeNumber: number;
    title: string;
    accessType: string;
    publishedAt: string | null;
  } | null;
  updatedAt: string;
}

export interface LibraryEpisode {
  id: string;
  title: string;
  episodeNumber: number;
  accessType: string;
}

export interface FavoriteItem {
  id: string;
  createdAt: string;
  series: LibrarySeries;
}

export interface PurchaseItem {
  id: string;
  method: string;
  amount: string;
  purchasedAt: string;
  episode: LibraryEpisode;
  series: LibrarySeries;
}

export interface HistoryItem {
  id: string;
  readAt: string;
  scrollPosition: number;
  episode: LibraryEpisode;
  series: LibrarySeries;
}

export interface RankingWebtoon {
  id: string;
  slug?: string;
  title: string;
  author: string;
  thumbnail: string | null;
  shortDescription?: string | null;
  bannerImageUrl?: string | null;
  ageRating?: string | null;
  updateDay?: string | null;
  viewCount?: string;
  likeCount?: number;
  favoriteCount?: number;
  ratingAverage?: number;
  ratingCount?: number;
  isFeatured?: boolean;
  isWaitFree?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  genre: string;
  genres?: string[];
  status?: string;
  views: string;
  rating: number;
  reason?: string;
  latestEpisode?: LibraryEpisode | null;
}

export interface SettlementStats {
  totalSettlements: number;
  completedSettlements: number;
  pendingSettlements: number;
  approvedSettlements: number;
  rejectedSettlements: number;
  failedSettlements: number;
  totalRevenue: string;
  totalPlatformFee: string;
}

export interface WatchdogStatus {
  enabled: boolean;
  cronJobs: string[];
  timestamp: string;
}

export type CountStats = Record<string, number>;

export interface ArtistAnalytics {
  artist: {
    id: string;
    penName: string;
    bio: string | null;
    groups: Array<{ id: string; name: string }>;
  };
  overview: {
    seriesCount: number;
    episodeCount: number;
    paidEpisodeCount: number;
    purchases: number;
    reads: number;
    favorites: number;
    revenueUsd: string;
    statusDistribution: Record<string, number>;
  };
  topEpisodes: Array<{
    id: string;
    seriesId: string;
    seriesTitle: string;
    episodeNumber: number;
    title: string;
    purchases: number;
    reads: number;
    revenueUsd: string;
  }>;
  contentTasks: {
    draftSeries: number;
    missingCoverImages: number;
    missingDescriptions: number;
    unpublishedEpisodes: number;
  };
}

export interface ArtistSeriesResponse {
  artist: ArtistAnalytics["artist"];
  series: Array<{
    id: string;
    title: string;
    status: string;
    episodeCount: number;
    paidEpisodeCount: number;
    purchases: number;
    reads: number;
    favorites: number;
    revenueUsd: string;
  }>;
}

export interface ArtistSettlementsResponse {
  artist: ArtistAnalytics["artist"];
  summary: {
    pendingPayouts: number;
    paidPayouts: number;
    failedPayouts: number;
    pendingUsd: string;
    paidUsd: string;
    failedUsd: string;
  };
  payouts: Array<{
    id: string;
    settlementId?: string;
    status: string;
    shareBps?: number | null;
    amountUsd: string;
    amountKtn: string | null;
    paidAt: string | null;
    failureReason?: string | null;
    solanaTxSig?: string | null;
    settlement?: {
      id: string;
      periodStart: string;
      periodEnd: string;
      status: string;
      totalRevenue: string;
      settledAt: string | null;
      solanaTxSig?: string | null;
    };
  }>;
}

export interface ArtistWorkbenchEpisode {
  id: string;
  episodeNumber: number;
  title: string;
  accessType: string;
  publishedAt: string | null;
  imageCount: number;
  purchases: number;
  reads: number;
  revenueUsd: string;
}

export type ArtistWorkbenchSeries = ArtistSeriesResponse["series"][number] & {
  description: string | null;
  coverImageUrl: string | null;
  artistGroup: { id: string; name: string };
  genres: string[];
  updatedAt: string;
  episodes: ArtistWorkbenchEpisode[];
};

export interface ArtistWorkbenchResponse {
  artist: ArtistAnalytics["artist"];
  series: ArtistWorkbenchSeries[];
  tasks: {
    draftSeries: ArtistWorkbenchSeries[];
    missingMetadata: ArtistWorkbenchSeries[];
    unpublishedEpisodes: Array<
      ArtistWorkbenchEpisode & { seriesId: string; seriesTitle: string }
    >;
  };
  episodePerformance: Array<
    ArtistWorkbenchEpisode & { seriesId: string; seriesTitle: string }
  >;
  settlements: ArtistSettlementsResponse;
}

export interface AgencyWorkbenchSettlement {
  id: string;
  agencyId: string | null;
  agencyName: string;
  periodStart: string;
  periodEnd: string;
  status: string;
  totalRevenue: string;
  platformFee: string;
  agencyPayout: string;
  artistPayout: string;
  approvedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  failureReason: string | null;
  settledAt: string | null;
  solanaTxSig: string | null;
  payouts: Array<{
    id: string;
    recipientType: string;
    status: string;
    shareBps: number | null;
    amountUsd: string;
    amountKtn: string | null;
    walletAddress: string;
    paidAt: string | null;
    failureReason: string | null;
    solanaTxSig: string | null;
  }>;
}

export interface AgencyWorkbenchResponse {
  agencies: Array<{
    id: string;
    name: string;
    walletAddress: string | null;
    ktnBalance: string;
    agencyShareBps: number;
    artistGroupsCount: number;
  }>;
  filters: {
    agencyId: string | null;
    groupId: string | null;
    q: string | null;
    settlementStatus: string | null;
  };
  summary: {
    artistGroupsCount: number;
    artistCount: number;
    seriesCount: number;
    reads: number;
    purchases: number;
    revenueUsd: string;
    pendingSettlements: number;
    approvedSettlements: number;
    failedSettlements: number;
  };
  artistGroups: Array<{
    id: string;
    name: string;
    agency: { id: string; name: string; agencyShareBps: number } | null;
    memberCount: number;
    seriesCount: number;
    episodeCount: number;
    purchases: number;
    reads: number;
    favorites: number;
    revenueUsd: string;
    pendingSettlementCount: number;
    artists: Array<{
      id: string;
      penName: string;
      email: string;
      nickname: string;
      walletAddress: string | null;
      shareBps: number;
      seriesCount: number;
      reads: number;
      purchases: number;
      revenueUsd: string;
    }>;
    series: Array<{
      id: string;
      title: string;
      status: string;
      genres: string[];
      episodeCount: number;
      purchases: number;
      reads: number;
      favorites: number;
      revenueUsd: string;
      updatedAt: string;
    }>;
  }>;
  artists: Array<{
    id: string;
    penName: string;
    email: string;
    nickname: string;
    walletAddress: string | null;
    shareBps: number;
    seriesCount: number;
    reads: number;
    purchases: number;
    revenueUsd: string;
    groupId: string;
    groupName: string;
    agencyName: string;
  }>;
  settlements: {
    pendingQueue: AgencyWorkbenchSettlement[];
    recent: AgencyWorkbenchSettlement[];
  };
}

const emptySettlementStats: SettlementStats = {
  totalSettlements: 0,
  completedSettlements: 0,
  pendingSettlements: 0,
  approvedSettlements: 0,
  rejectedSettlements: 0,
  failedSettlements: 0,
  totalRevenue: "0",
  totalPlatformFee: "0",
};

const emptyWatchdogStatus: WatchdogStatus = {
  enabled: false,
  cronJobs: [],
  timestamp: new Date(0).toISOString(),
};

const allowDevFallbacks =
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_DASHBOARD_DEV_FALLBACKS === "true";

function apiErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Dashboard API failed";
}

async function fetchEnvelope<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(apiUrl(path), {
    cache: "no-store",
    ...options,
  });

  if (!response.ok) {
    throw new Error(`Dashboard API failed: ${path} ${response.status}`);
  }

  const payload = (await response.json()) as ApiEnvelope<T>;
  return payload.data;
}

export async function fetchUserDashboardData(session: AuthSession) {
  try {
    const headers = authHeaders(session);
    const [summary, favorites, purchases, history, recommendations] =
      await Promise.all([
        fetchEnvelope<LibrarySummary>("/library/summary/me", { headers }),
        fetchEnvelope<FavoriteItem[]>("/library/favorites/me", { headers }),
        fetchEnvelope<PurchaseItem[]>("/library/purchases/me", { headers }),
        fetchEnvelope<HistoryItem[]>("/library/history/me", { headers }),
        fetchEnvelope<RankingWebtoon[]>("/library/recommendations/me?limit=6", {
          headers,
        }),
      ]);

    return {
      source: "api" as const,
      summary,
      favorites,
      purchases,
      history,
      recommendations,
      favoritesCount: favorites.length,
      purchasesCount: purchases.length,
      historyCount: history.length,
      hasLibraryData:
        favorites.length > 0 || purchases.length > 0 || history.length > 0,
    };
  } catch (error) {
    console.error(error);
    return {
      source: "error" as const,
      errorMessage: apiErrorMessage(error),
      summary: {
        profile: { ktnBalance: session.user.ktnBalance ?? "0" },
        stats: {
          favorites: 0,
          purchases: 0,
          readHistory: 0,
        },
      },
      favorites: [],
      purchases: [],
      history: [],
      recommendations: [],
      favoritesCount: 0,
      purchasesCount: 0,
      historyCount: 0,
      hasLibraryData: false,
    };
  }
}

export async function fetchArtistDashboardData(session: AuthSession) {
  const fallbackAnalytics: ArtistAnalytics = {
    artist: {
      id: "mock-artist",
      penName: session.user.nickname,
      bio: null,
      groups: [{ id: "mock-group", name: "Mock Studio" }],
    },
    overview: {
      seriesCount: 3,
      episodeCount: 24,
      paidEpisodeCount: 15,
      purchases: 128,
      reads: 41000,
      favorites: 920,
      revenueUsd: "1840.00",
      statusDistribution: { ONGOING: 2, DRAFT: 1 },
    },
    topEpisodes: [
      {
        id: "mock-ep-1",
        seriesId: "mock-series-1",
        seriesTitle: "Neon Seoul Hunters",
        episodeNumber: 12,
        title: "Signal Bloom",
        purchases: 48,
        reads: 18400,
        revenueUsd: "420.00",
      },
      {
        id: "mock-ep-2",
        seriesId: "mock-series-2",
        seriesTitle: "Moonlit Contract",
        episodeNumber: 8,
        title: "The Second Seal",
        purchases: 36,
        reads: 12900,
        revenueUsd: "310.00",
      },
      {
        id: "mock-ep-3",
        seriesId: "mock-series-3",
        seriesTitle: "Archive Zero",
        episodeNumber: 4,
        title: "Cold Storage",
        purchases: 29,
        reads: 9700,
        revenueUsd: "260.00",
      },
    ],
    contentTasks: {
      draftSeries: 1,
      missingCoverImages: 1,
      missingDescriptions: 0,
      unpublishedEpisodes: 4,
    },
  };
  const fallbackSeries: ArtistSeriesResponse = {
    artist: fallbackAnalytics.artist,
    series: [],
  };
  const fallbackSettlements: ArtistSettlementsResponse = {
    artist: fallbackAnalytics.artist,
    summary: {
      pendingPayouts: 0,
      paidPayouts: 0,
      failedPayouts: 0,
      pendingUsd: "1840.00",
      paidUsd: "0.00",
      failedUsd: "0.00",
    },
    payouts: [],
  };

  try {
    const headers = authHeaders(session);
    const [series, analytics, settlements] = await Promise.all([
      fetchEnvelope<ArtistSeriesResponse>("/artist/me/series", { headers }),
      fetchEnvelope<ArtistAnalytics>("/artist/me/analytics", { headers }),
      fetchEnvelope<ArtistSettlementsResponse>("/artist/me/settlements", {
        headers,
      }),
    ]);

    return {
      source: "api" as const,
      series,
      analytics,
      settlements,
    };
  } catch (error) {
    console.error(error);
    if (allowDevFallbacks) {
      return {
        source: "dev-fallback" as const,
        errorMessage: apiErrorMessage(error),
        series: fallbackSeries,
        analytics: fallbackAnalytics,
        settlements: fallbackSettlements,
      };
    }

    return {
      source: "error" as const,
      errorMessage: apiErrorMessage(error),
      series: {
        artist: {
          id: session.user.id,
          penName: session.user.nickname,
          bio: null,
          groups: [],
        },
        series: [],
      },
      analytics: {
        artist: {
          id: session.user.id,
          penName: session.user.nickname,
          bio: null,
          groups: [],
        },
        overview: {
          seriesCount: 0,
          episodeCount: 0,
          paidEpisodeCount: 0,
          purchases: 0,
          reads: 0,
          favorites: 0,
          revenueUsd: "0.00",
          statusDistribution: {},
        },
        topEpisodes: [],
        contentTasks: {
          draftSeries: 0,
          missingCoverImages: 0,
          missingDescriptions: 0,
          unpublishedEpisodes: 0,
        },
      },
      settlements: {
        artist: {
          id: session.user.id,
          penName: session.user.nickname,
          bio: null,
          groups: [],
        },
        summary: {
          pendingPayouts: 0,
          paidPayouts: 0,
          failedPayouts: 0,
          pendingUsd: "0.00",
          paidUsd: "0.00",
          failedUsd: "0.00",
        },
        payouts: [],
      },
    };
  }
}

export async function fetchArtistWorkbenchData(session: AuthSession) {
  return fetchEnvelope<ArtistWorkbenchResponse>("/artist/me/workbench", {
    headers: authHeaders(session),
  });
}

export async function fetchAgencyWorkbenchData(
  session: AuthSession,
  params?: {
    q?: string;
    agencyId?: string;
    groupId?: string;
    settlementStatus?: string;
  },
) {
  const searchParams = new URLSearchParams();
  if (params?.q) searchParams.set("q", params.q);
  if (params?.agencyId) searchParams.set("agencyId", params.agencyId);
  if (params?.groupId) searchParams.set("groupId", params.groupId);
  if (params?.settlementStatus) {
    searchParams.set("settlementStatus", params.settlementStatus);
  }
  const query = searchParams.toString();

  return fetchEnvelope<AgencyWorkbenchResponse>(
    `/agency/me/workbench${query ? `?${query}` : ""}`,
    { headers: authHeaders(session) },
  );
}

export async function approveSettlement(session: AuthSession, settlementId: string) {
  return fetchEnvelope<AgencyWorkbenchSettlement>(
    `/settlements/${settlementId}/approve`,
    {
      method: "POST",
      headers: {
        ...authHeaders(session),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ actorId: session.user.id }),
    },
  );
}

export async function rejectSettlement(
  session: AuthSession,
  settlementId: string,
  reason: string,
) {
  return fetchEnvelope<AgencyWorkbenchSettlement>(
    `/settlements/${settlementId}/reject`,
    {
      method: "POST",
      headers: {
        ...authHeaders(session),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ actorId: session.user.id, reason }),
    },
  );
}

export async function fetchAgencyDashboardData(session: AuthSession) {
  try {
    const [settlementStats, settlements, workbench] = await Promise.all([
      fetchEnvelope<SettlementStats>("/settlements/stats", {
        headers: authHeaders(session),
      }),
      fetchEnvelope<unknown[]>("/settlements?limit=5", {
        headers: authHeaders(session),
      }),
      fetchAgencyWorkbenchData(session),
    ]);

    return {
      source: "api" as const,
      settlementStats,
      latestSettlementsCount: settlements.length,
      artistGroupsCount: workbench.summary.artistGroupsCount,
      workbench,
    };
  } catch (error) {
    console.error(error);
    if (allowDevFallbacks) {
      return {
        source: "dev-fallback" as const,
        errorMessage: apiErrorMessage(error),
        settlementStats: emptySettlementStats,
        latestSettlementsCount: 0,
        artistGroupsCount: 4,
      };
    }

    return {
      source: "error" as const,
      errorMessage: apiErrorMessage(error),
      settlementStats: emptySettlementStats,
      latestSettlementsCount: 0,
      artistGroupsCount: 0,
    };
  }
}

export async function fetchSuperAdminDashboardData(session: AuthSession) {
  const headers = authHeaders(session);

  try {
    const [transactionStats, paymentStats, settlementStats, watchdogStatus] =
      await Promise.all([
        fetchEnvelope<CountStats>("/transactions/stats", { headers }),
        fetchEnvelope<CountStats>("/payments/stats", { headers }),
        fetchEnvelope<SettlementStats>("/settlements/stats", {
          headers,
        }),
        fetchEnvelope<WatchdogStatus>("/scheduler/watchdog/status", {
          headers,
        }),
      ]);

    return {
      source: "api" as const,
      transactionStats,
      paymentStats,
      settlementStats,
      watchdogStatus,
    };
  } catch (error) {
    console.error(error);
    return {
      source: "error" as const,
      errorMessage: apiErrorMessage(error),
      transactionStats: { total: 0 },
      paymentStats: { total: 0 },
      settlementStats: emptySettlementStats,
      watchdogStatus: emptyWatchdogStatus,
    };
  }
}
