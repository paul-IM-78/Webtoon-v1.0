import { apiUrl } from "@/lib/api";
import { authHeaders, type AuthSession } from "@/lib/auth";

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

export type ArtistSeriesLanguage = "KO" | "EN" | "PT" | "JA";
export type ArtistSeriesUpdateDay =
  | "MON"
  | "TUE"
  | "WED"
  | "THU"
  | "FRI"
  | "SAT"
  | "SUN"
  | "IRREGULAR";

export interface ArtistSeriesOwner {
  id: string;
  penName: string;
  bio: string | null;
  groups: Array<{ id: string; name: string }>;
}

export interface ArtistManagedSeries {
  id: string;
  slug: string;
  title: string;
  shortDescription: string | null;
  description: string | null;
  coverImageUrl: string | null;
  bannerImageUrl: string | null;
  ageRating: string | null;
  updateDay: ArtistSeriesUpdateDay | null;
  originalLang: ArtistSeriesLanguage;
  status: string;
  isWaitFree: boolean;
  isFeatured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  viewCount: string;
  likeCount: number;
  favoriteCount: number;
  ratingAverage: number;
  ratingCount: number;
  artistGroup: { id: string; name: string };
  genres: string[];
  episodeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ArtistSeriesListResponse {
  artist: ArtistSeriesOwner;
  series: ArtistManagedSeries[];
}

export interface ArtistSeriesPayload {
  title: string;
  slug?: string | null;
  artistGroupId?: string;
  shortDescription?: string | null;
  description?: string | null;
  coverImageUrl?: string | null;
  bannerImageUrl?: string | null;
  originalLang?: ArtistSeriesLanguage;
  updateDay?: ArtistSeriesUpdateDay | null;
  ageRating?: string | null;
  isWaitFree?: boolean;
  genres?: string[];
  seoTitle?: string | null;
  seoDescription?: string | null;
}

export async function fetchArtistSeries(session: AuthSession) {
  return fetchArtistApi<ArtistSeriesListResponse>("/artist/series", session);
}

export async function fetchArtistSeriesDetail(
  session: AuthSession,
  seriesId: string,
) {
  return fetchArtistApi<ArtistManagedSeries>(
    `/artist/series/${encodeURIComponent(seriesId)}`,
    session,
  );
}

export async function createArtistSeries(
  session: AuthSession,
  payload: ArtistSeriesPayload,
) {
  return fetchArtistApi<ArtistManagedSeries>("/artist/series", session, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateArtistSeries(
  session: AuthSession,
  seriesId: string,
  payload: ArtistSeriesPayload,
) {
  return fetchArtistApi<ArtistManagedSeries>(
    `/artist/series/${encodeURIComponent(seriesId)}`,
    session,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

async function fetchArtistApi<T>(
  path: string,
  session: AuthSession,
  init?: RequestInit,
) {
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(session),
      ...init?.headers,
    },
  });
  const payload = (await response.json().catch(() => ({}))) as ApiEnvelope<T>;

  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || `Artist API request failed: ${response.status}`);
  }

  if (payload.data === undefined) {
    throw new Error("Artist API response did not include data.");
  }

  return payload.data;
}
