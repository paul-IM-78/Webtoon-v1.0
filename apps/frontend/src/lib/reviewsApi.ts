import { apiUrl } from "@/lib/api";
import { authHeaders, getAuthSession } from "@/lib/auth";

export interface SeriesReview {
  id: string;
  seriesId: string;
  userId: string;
  authorName: string;
  rating: number;
  content: string | null;
  likeCount: number;
  isHidden: boolean;
  isLikedByMe: boolean;
  isMine: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SeriesReviewSummary {
  ratingAverage: number;
  ratingCount: number;
}

export interface ReviewPagination {
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface SeriesReviewsResponse {
  items: SeriesReview[];
  summary: SeriesReviewSummary;
  pagination: ReviewPagination;
}

export interface ReviewMutationResponse {
  review: SeriesReview;
  summary: SeriesReviewSummary;
}

export type ReviewSort = "latest" | "popular" | "ratingHigh" | "ratingLow";

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(payload.message || `HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function fetchSeriesReviews(
  seriesId: string,
  params: { page?: number; limit?: number; sort?: ReviewSort } = {},
) {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.sort) searchParams.set("sort", params.sort);

  const session = getAuthSession();
  const query = searchParams.toString();
  const response = await fetch(
    apiUrl(`/series/${seriesId}/reviews${query ? `?${query}` : ""}`),
    { headers: authHeaders(session) },
  );

  return parseJson<SeriesReviewsResponse>(response);
}

export async function fetchMySeriesReview(seriesId: string) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/series/${seriesId}/reviews/me`), {
    headers: authHeaders(session),
  });

  return parseJson<{ review: SeriesReview | null }>(response);
}

export async function createSeriesReview(
  seriesId: string,
  rating: number,
  content: string,
) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/series/${seriesId}/reviews`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(session),
    },
    body: JSON.stringify({ rating, content }),
  });

  return parseJson<ReviewMutationResponse>(response);
}

export async function updateSeriesReview(
  reviewId: string,
  rating: number,
  content: string,
) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/reviews/${reviewId}`), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(session),
    },
    body: JSON.stringify({ rating, content }),
  });

  return parseJson<ReviewMutationResponse>(response);
}

export async function deleteSeriesReview(reviewId: string) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/reviews/${reviewId}`), {
    method: "DELETE",
    headers: authHeaders(session),
  });

  return parseJson<{ deleted: boolean; summary: SeriesReviewSummary }>(response);
}

export async function likeReview(reviewId: string) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/reviews/${reviewId}/like`), {
    method: "POST",
    headers: authHeaders(session),
  });

  return parseJson<SeriesReview>(response);
}

export async function unlikeReview(reviewId: string) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/reviews/${reviewId}/like`), {
    method: "DELETE",
    headers: authHeaders(session),
  });

  return parseJson<SeriesReview>(response);
}

export async function hideReview(reviewId: string, isHidden: boolean) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/reviews/${reviewId}/hide`), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(session),
    },
    body: JSON.stringify({ isHidden }),
  });

  return parseJson<ReviewMutationResponse>(response);
}
