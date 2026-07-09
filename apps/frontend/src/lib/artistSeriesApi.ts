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

export interface ArtistEpisodeImage {
  id?: string;
  url: string;
  storageKey: string | null;
  sortOrder: number;
  width: number | null;
  height: number | null;
}

export interface ArtistManagedEpisode {
  id: string;
  seriesId: string;
  episodeNumber: number;
  title: string;
  accessType: "FREE" | "PAID";
  priceFiat: number | null;
  priceKtn: number | null;
  imagePrefix: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  imageCount: number;
  images: ArtistEpisodeImage[];
}

export interface ArtistEpisodeUploadIntent {
  provider: "local" | "s3" | "r2" | string;
  storageKey: string;
  url: string;
  uploadUrl: string | null;
  method: "PUT" | "POST";
  headers: Record<string, string>;
  expiresAt: string | null;
  uploadEndpoint?: string;
}

export interface ArtistReadinessItem {
  key: string;
  ok: boolean;
  detail?: string;
}

export interface ArtistPublicationReadiness {
  seriesId: string;
  status: string;
  isReady: boolean;
  items: ArtistReadinessItem[];
}

export interface ArtistEpisodeListResponse {
  series: {
    id: string;
    title: string;
    status: string;
    artistGroup: { id: string; name: string };
  };
  readiness: ArtistPublicationReadiness;
  publicationRequest: PublicationRequest | null;
  episodes: ArtistManagedEpisode[];
}

export interface ArtistEpisodePayload {
  episodeNumber: number;
  title: string;
  accessType: "FREE" | "PAID";
  priceFiat?: number | null;
  priceKtn?: number | null;
  imagePrefix?: string | null;
  publishedAt?: string | null;
  clearPublishedAt?: boolean;
  images?: Array<Omit<ArtistEpisodeImage, "id">>;
}

export interface PublicationRequest {
  id: string;
  status: string;
  reason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  checklist: unknown;
  series: {
    id: string;
    title: string;
    status: string;
    artistGroup: { id: string; name: string };
  };
  requester: {
    id: string;
    nickname: string;
    email: string;
  };
  reviewer: {
    id: string;
    nickname: string;
    email: string;
  } | null;
  auditLogs?: Array<{
    id: string;
    actorId: string | null;
    actorEmail: string | null;
    action: string;
    before: unknown;
    after: unknown;
    metadata: unknown;
    createdAt: string;
  }>;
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

export async function fetchArtistEpisodes(session: AuthSession, seriesId: string) {
  return fetchArtistApi<ArtistEpisodeListResponse>(
    `/artist/series/${encodeURIComponent(seriesId)}/episodes`,
    session,
  );
}

export async function fetchArtistEpisodeDetail(
  session: AuthSession,
  seriesId: string,
  episodeId: string,
) {
  return fetchArtistApi<ArtistManagedEpisode>(
    `/artist/series/${encodeURIComponent(seriesId)}/episodes/${encodeURIComponent(episodeId)}`,
    session,
  );
}

export async function createArtistEpisode(
  session: AuthSession,
  seriesId: string,
  payload: ArtistEpisodePayload,
) {
  return fetchArtistApi<ArtistManagedEpisode>(
    `/artist/series/${encodeURIComponent(seriesId)}/episodes`,
    session,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function updateArtistEpisode(
  session: AuthSession,
  seriesId: string,
  episodeId: string,
  payload: Partial<ArtistEpisodePayload>,
) {
  return fetchArtistApi<ArtistManagedEpisode>(
    `/artist/series/${encodeURIComponent(seriesId)}/episodes/${encodeURIComponent(episodeId)}`,
    session,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export async function replaceArtistEpisodeImages(
  session: AuthSession,
  seriesId: string,
  episodeId: string,
  images: Array<Omit<ArtistEpisodeImage, "id">>,
) {
  return fetchArtistApi<ArtistManagedEpisode>(
    `/artist/series/${encodeURIComponent(seriesId)}/episodes/${encodeURIComponent(episodeId)}/images`,
    session,
    {
      method: "PATCH",
      body: JSON.stringify({ images }),
    },
  );
}

export async function uploadArtistEpisodeImage(
  session: AuthSession,
  seriesId: string,
  episodeId: string,
  file: File,
  onProgress?: (progress: number) => void,
) {
  const intent = await createArtistEpisodeUploadIntent(session, seriesId, episodeId, file);

  if (intent.uploadUrl && intent.method === "PUT") {
    await uploadFileWithProgress(intent.uploadUrl, file, intent.headers, onProgress);
    return registerArtistEpisodeUploadedImage(session, seriesId, episodeId, {
      url: intent.url,
      storageKey: intent.storageKey,
    });
  }

  const body = new FormData();
  body.append("file", file);

  const response = await fetch(
    apiUrl(
      `/artist/series/${encodeURIComponent(seriesId)}/episodes/${encodeURIComponent(episodeId)}/images/upload`,
    ),
    {
      method: "POST",
      headers: authHeaders(session),
      body,
    },
  );
  const payload = (await response.json().catch(() => ({}))) as ApiEnvelope<ArtistManagedEpisode>;

  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || `Artist image upload failed: ${response.status}`);
  }

  if (payload.data === undefined) {
    throw new Error("Artist image upload response did not include data.");
  }

  return payload.data;
}

export async function createArtistEpisodeUploadIntent(
  session: AuthSession,
  seriesId: string,
  episodeId: string,
  file: File,
) {
  return fetchArtistApi<ArtistEpisodeUploadIntent>(
    `/artist/series/${encodeURIComponent(seriesId)}/episodes/${encodeURIComponent(episodeId)}/images/upload-intents`,
    session,
    {
      method: "POST",
      body: JSON.stringify({
        filename: file.name,
        contentType: file.type || "image/jpeg",
        size: file.size,
      }),
    },
  );
}

export async function registerArtistEpisodeUploadedImage(
  session: AuthSession,
  seriesId: string,
  episodeId: string,
  payload: Pick<ArtistEpisodeImage, "url" | "storageKey"> &
    Partial<Pick<ArtistEpisodeImage, "sortOrder" | "width" | "height">>,
) {
  return fetchArtistApi<ArtistManagedEpisode>(
    `/artist/series/${encodeURIComponent(seriesId)}/episodes/${encodeURIComponent(episodeId)}/images/register`,
    session,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

function uploadFileWithProgress(
  url: string,
  file: File,
  headers: Record<string, string>,
  onProgress?: (progress: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    Object.entries(headers).forEach(([key, value]) => request.setRequestHeader(key, value));
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Object storage upload failed: ${request.status}`));
      }
    };
    request.onerror = () => reject(new Error("Object storage upload failed."));
    request.send(file);
  });
}

export async function requestArtistPublication(
  session: AuthSession,
  seriesId: string,
  note?: string,
) {
  return fetchArtistApi<PublicationRequest>(
    `/artist/series/${encodeURIComponent(seriesId)}/publication-requests`,
    session,
    {
      method: "POST",
      body: JSON.stringify({ note }),
    },
  );
}

export async function fetchPublicationRequests(
  session: AuthSession,
  status = "PENDING",
) {
  return fetchArtistApi<PublicationRequest[]>(
    `/admin/publication-requests?status=${encodeURIComponent(status)}`,
    session,
  );
}

export async function fetchPublicationRequest(session: AuthSession, requestId: string) {
  return fetchArtistApi<PublicationRequest>(
    `/admin/publication-requests/${encodeURIComponent(requestId)}`,
    session,
  );
}

export async function approvePublicationRequest(
  session: AuthSession,
  requestId: string,
  reason?: string,
) {
  return fetchArtistApi<PublicationRequest>(
    `/admin/publication-requests/${encodeURIComponent(requestId)}/approve`,
    session,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
    },
  );
}

export async function rejectPublicationRequest(
  session: AuthSession,
  requestId: string,
  reason: string,
) {
  return fetchArtistApi<PublicationRequest>(
    `/admin/publication-requests/${encodeURIComponent(requestId)}/reject`,
    session,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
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
