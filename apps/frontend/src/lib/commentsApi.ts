import { apiUrl } from "@/lib/api";
import { authHeaders, getAuthSession } from "@/lib/auth";

export interface EpisodeComment {
  id: string;
  episodeId: string;
  userId: string;
  authorName: string;
  content: string;
  likeCount: number;
  isHidden: boolean;
  isLikedByMe: boolean;
  isMine: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommentPagination {
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface EpisodeCommentsResponse {
  items: EpisodeComment[];
  pagination: CommentPagination;
}

type CommentSort = "latest" | "popular";

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(payload.message || `HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function fetchEpisodeComments(
  episodeId: string,
  params: { page?: number; limit?: number; sort?: CommentSort } = {},
) {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.sort) searchParams.set("sort", params.sort);

  const session = getAuthSession();
  const response = await fetch(
    apiUrl(`/episodes/${episodeId}/comments?${searchParams.toString()}`),
    {
      headers: authHeaders(session),
    },
  );

  return parseJson<EpisodeCommentsResponse>(response);
}

export async function createEpisodeComment(episodeId: string, content: string) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/episodes/${episodeId}/comments`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(session),
    },
    body: JSON.stringify({ content }),
  });

  return parseJson<EpisodeComment>(response);
}

export async function updateEpisodeComment(commentId: string, content: string) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/comments/${commentId}`), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(session),
    },
    body: JSON.stringify({ content }),
  });

  return parseJson<EpisodeComment>(response);
}

export async function deleteEpisodeComment(commentId: string) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/comments/${commentId}`), {
    method: "DELETE",
    headers: authHeaders(session),
  });

  return parseJson<{ deleted: boolean; comment: EpisodeComment }>(response);
}

export async function likeComment(commentId: string) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/comments/${commentId}/like`), {
    method: "POST",
    headers: authHeaders(session),
  });

  return parseJson<EpisodeComment>(response);
}

export async function unlikeComment(commentId: string) {
  const session = getAuthSession();
  const response = await fetch(apiUrl(`/comments/${commentId}/like`), {
    method: "DELETE",
    headers: authHeaders(session),
  });

  return parseJson<EpisodeComment>(response);
}
