"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Heart,
  Loader2,
  MessageCircle,
  Pencil,
  Trash2,
} from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import {
  createEpisodeComment,
  deleteEpisodeComment,
  fetchEpisodeComments,
  likeComment,
  unlikeComment,
  updateEpisodeComment,
} from "@/lib/commentsApi";
import type { EpisodeComment } from "@/lib/commentsApi";
import {
  getAuthChangeEventName,
  getAuthSession,
} from "@/lib/auth";
import type { AuthSession } from "@/lib/auth";

type CommentSort = "latest" | "popular";

const COMMENT_LIMIT = 20;
const COMMENT_MAX_LENGTH = 500;

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function EpisodeComments({ episodeId }: { episodeId: string }) {
  const { t } = useI18n();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [comments, setComments] = useState<EpisodeComment[]>([]);
  const [sort, setSort] = useState<CommentSort>("latest");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");

  const isAuthenticated = Boolean(session);
  const remainingCharacters = COMMENT_MAX_LENGTH - content.length;

  const title = useMemo(
    () => `${t("comments.title")} ${totalCount}${t("comments.countSuffix")}`,
    [t, totalCount],
  );

  const loadComments = useCallback(
    async (nextPage = 1, append = false) => {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const response = await fetchEpisodeComments(episodeId, {
          page: nextPage,
          limit: COMMENT_LIMIT,
          sort,
        });

        setComments((current) =>
          append ? [...current, ...response.items] : response.items,
        );
        setPage(response.pagination.page);
        setTotalCount(response.pagination.totalCount);
        setHasNextPage(response.pagination.hasNextPage);
      } catch {
        setErrorMessage(t("comments.loadFailed"));
        if (!append) {
          setComments([]);
          setTotalCount(0);
          setHasNextPage(false);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [episodeId, sort, t],
  );

  useEffect(() => {
    const refreshSession = () => setSession(getAuthSession());
    refreshSession();

    window.addEventListener(getAuthChangeEventName(), refreshSession);
    return () => {
      window.removeEventListener(getAuthChangeEventName(), refreshSession);
    };
  }, []);

  useEffect(() => {
    setComments([]);
    setPage(1);
    loadComments(1, false);
  }, [loadComments]);

  const showLoginNotice = () => {
    setNoticeMessage(t("comments.loginRequired"));
    window.setTimeout(() => setNoticeMessage(""), 2600);
  };

  const replaceComment = (updated: EpisodeComment) => {
    setComments((current) =>
      current.map((comment) => (comment.id === updated.id ? updated : comment)),
    );
  };

  const handleCreate = async () => {
    if (!isAuthenticated) {
      showLoginNotice();
      return;
    }

    const normalized = content.trim();
    if (!normalized) return;

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const created = await createEpisodeComment(episodeId, normalized);
      setContent("");
      setTotalCount((count) => count + 1);
      if (sort === "latest") {
        setComments((current) => [created, ...current].slice(0, COMMENT_LIMIT));
      } else {
        await loadComments(1, false);
      }
    } catch {
      setErrorMessage(t("comments.createFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLike = async (comment: EpisodeComment) => {
    if (!isAuthenticated) {
      showLoginNotice();
      return;
    }

    try {
      const updated = comment.isLikedByMe
        ? await unlikeComment(comment.id)
        : await likeComment(comment.id);
      replaceComment(updated);
    } catch {
      setErrorMessage(t("comments.likeFailed"));
    }
  };

  const startEditing = (comment: EpisodeComment) => {
    setEditingId(comment.id);
    setEditingContent(comment.content);
    setErrorMessage("");
  };

  const handleUpdate = async () => {
    if (!editingId) return;
    const normalized = editingContent.trim();
    if (!normalized) return;

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const updated = await updateEpisodeComment(editingId, normalized);
      replaceComment(updated);
      setEditingId(null);
      setEditingContent("");
    } catch {
      setErrorMessage(t("comments.updateFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!window.confirm(t("comments.confirmDelete"))) return;

    setErrorMessage("");

    try {
      await deleteEpisodeComment(commentId);
      setComments((current) =>
        current.filter((comment) => comment.id !== commentId),
      );
      setTotalCount((count) => Math.max(0, count - 1));
    } catch {
      setErrorMessage(t("comments.deleteFailed"));
    }
  };

  return (
    <section className="relative z-10 border-t border-white/10 bg-black px-4 py-8 text-white">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-primary">
            <MessageCircle className="h-4 w-4" />
            <h2 className="text-lg font-bold">{title}</h2>
          </div>
          <p className="text-xs text-white/55">{t("comments.subtitle")}</p>
        </div>

        <div className="flex rounded-xl border border-white/10 bg-white/5 p-1 text-xs font-semibold">
          {(["latest", "popular"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setSort(option)}
              className={`rounded-lg px-3 py-2 transition ${
                sort === option
                  ? "bg-primary text-white"
                  : "text-white/60 hover:text-white"
              }`}
            >
              {t(
                option === "latest"
                  ? "comments.sortLatest"
                  : "comments.sortPopular",
              )}
            </button>
          ))}
        </div>
      </div>

      {noticeMessage && (
        <div
          role="status"
          className="mb-4 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary"
        >
          {noticeMessage}
        </div>
      )}

      <div className="mb-6 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
        <textarea
          value={content}
          disabled={!isAuthenticated || isSubmitting}
          maxLength={COMMENT_MAX_LENGTH}
          onChange={(event) => setContent(event.target.value)}
          placeholder={
            isAuthenticated
              ? t("comments.placeholder")
              : t("comments.loginRequired")
          }
          className="min-h-24 w-full resize-none rounded-xl border border-white/10 bg-black/45 p-3 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-primary/60 disabled:cursor-not-allowed disabled:opacity-55"
        />
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-white/45">
            {remainingCharacters}
            {t("comments.charactersRemaining")}
          </span>
          <button
            type="button"
            disabled={!isAuthenticated || !content.trim() || isSubmitting}
            onClick={handleCreate}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              t("comments.submit")
            )}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          {errorMessage}
        </div>
      )}

      <div className="space-y-3">
        {isLoading && comments.length === 0 ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]"
            />
          ))
        ) : comments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-10 text-center">
            <p className="font-semibold text-white">{t("comments.empty")}</p>
            <p className="mt-2 text-sm text-white/50">
              {t("comments.emptyBody")}
            </p>
          </div>
        ) : (
          comments.map((comment) => (
            <article
              key={comment.id}
              className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold text-white">
                      {comment.authorName}
                    </p>
                    {comment.isMine && (
                      <span className="rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                        {t("comments.mine")}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-white/45">
                    {formatDate(comment.createdAt)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={comment.isMine}
                  onClick={() => handleLike(comment)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-xs font-semibold text-white/70 transition hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-45"
                  aria-label={
                    comment.isLikedByMe
                      ? t("comments.unlike")
                      : t("comments.like")
                  }
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      comment.isLikedByMe ? "fill-primary text-primary" : ""
                    }`}
                  />
                  {comment.likeCount}
                </button>
              </div>

              {editingId === comment.id ? (
                <div className="space-y-3">
                  <textarea
                    value={editingContent}
                    maxLength={COMMENT_MAX_LENGTH}
                    onChange={(event) => setEditingContent(event.target.value)}
                    className="min-h-20 w-full resize-none rounded-xl border border-white/10 bg-black/45 p-3 text-sm text-white outline-none transition focus:border-primary/60"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditingContent("");
                      }}
                      className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/70 transition hover:text-white"
                    >
                      {t("comments.cancel")}
                    </button>
                    <button
                      type="button"
                      disabled={!editingContent.trim() || isSubmitting}
                      onClick={handleUpdate}
                      className="rounded-lg bg-primary px-3 py-2 text-xs font-bold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {t("comments.save")}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-white/82">
                  {comment.content}
                </p>
              )}

              {comment.isMine && editingId !== comment.id && (
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => startEditing(comment)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/65 transition hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {t("comments.edit")}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(comment.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-400/25 px-3 py-2 text-xs font-semibold text-red-200 transition hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t("comments.delete")}
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </div>

      {hasNextPage && (
        <button
          type="button"
          disabled={isLoading}
          onClick={() => loadComments(page + 1, true)}
          className="mt-5 flex h-11 w-full items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sm font-bold text-white transition hover:bg-white/10 disabled:cursor-wait disabled:opacity-60"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            t("comments.loadMore")
          )}
        </button>
      )}
    </section>
  );
}
