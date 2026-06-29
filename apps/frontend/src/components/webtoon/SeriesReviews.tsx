"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Heart,
  Loader2,
  Pencil,
  Star,
  Trash2,
  MessageSquareText,
} from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import {
  createSeriesReview,
  deleteSeriesReview,
  fetchMySeriesReview,
  fetchSeriesReviews,
  likeReview,
  ReviewSort,
  SeriesReview,
  SeriesReviewSummary,
  unlikeReview,
  updateSeriesReview,
} from "@/lib/reviewsApi";
import {
  getAuthChangeEventName,
  getAuthSession,
} from "@/lib/auth";
import type { AuthSession } from "@/lib/auth";

const REVIEW_LIMIT = 10;
const REVIEW_MAX_LENGTH = 1000;

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function RatingInput({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();

  return (
    <div className="flex items-center gap-1" aria-label={t("reviews.rating")}>
      {[1, 2, 3, 4, 5].map((rating) => (
        <button
          key={rating}
          type="button"
          disabled={disabled}
          onClick={() => onChange(rating)}
          className="rounded-md p-1 text-warning transition hover:bg-warning/10 disabled:cursor-not-allowed disabled:opacity-50"
          aria-label={`${rating} ${t("reviews.rating")}`}
        >
          <Star
            className={`h-6 w-6 ${
              rating <= value ? "fill-warning" : "fill-transparent opacity-45"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

function RatingStars({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-0.5 text-warning">
      {[1, 2, 3, 4, 5].map((rating) => (
        <Star
          key={rating}
          className={`h-4 w-4 ${rating <= value ? "fill-warning" : "opacity-25"}`}
        />
      ))}
    </div>
  );
}

export default function SeriesReviews({
  seriesId,
  initialSummary,
  onSummaryChange,
}: {
  seriesId: string;
  initialSummary: SeriesReviewSummary;
  onSummaryChange?: (summary: SeriesReviewSummary) => void;
}) {
  const { t } = useI18n();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [reviews, setReviews] = useState<SeriesReview[]>([]);
  const [myReview, setMyReview] = useState<SeriesReview | null>(null);
  const [summary, setSummary] = useState(initialSummary);
  const [sort, setSort] = useState<ReviewSort>("latest");
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [rating, setRating] = useState(0);
  const [content, setContent] = useState("");
  const [isEditingMine, setIsEditingMine] = useState(false);

  const isAuthenticated = Boolean(session);
  const remainingCharacters = REVIEW_MAX_LENGTH - content.length;
  const title = useMemo(() => t("reviews.seriesReviews"), [t]);

  const applySummary = useCallback(
    (nextSummary: SeriesReviewSummary) => {
      setSummary(nextSummary);
      onSummaryChange?.(nextSummary);
    },
    [onSummaryChange],
  );

  const loadReviews = useCallback(
    async (nextPage = 1, append = false) => {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const response = await fetchSeriesReviews(seriesId, {
          page: nextPage,
          limit: REVIEW_LIMIT,
          sort,
        });

        setReviews((current) =>
          append ? [...current, ...response.items] : response.items,
        );
        applySummary(response.summary);
        setPage(response.pagination.page);
        setHasNextPage(response.pagination.hasNextPage);
      } catch {
        setErrorMessage(t("reviews.loadFailed"));
        if (!append) {
          setReviews([]);
          setHasNextPage(false);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [applySummary, seriesId, sort, t],
  );

  const loadMyReview = useCallback(async () => {
    if (!getAuthSession()) {
      setMyReview(null);
      setIsEditingMine(false);
      return;
    }

    try {
      const response = await fetchMySeriesReview(seriesId);
      setMyReview(response.review);
      if (response.review) {
        setRating(response.review.rating);
        setContent(response.review.content ?? "");
      } else {
        setRating(0);
        setContent("");
      }
    } catch {
      setMyReview(null);
    }
  }, [seriesId]);

  useEffect(() => {
    setSummary(initialSummary);
  }, [initialSummary]);

  useEffect(() => {
    const refreshSession = () => setSession(getAuthSession());
    refreshSession();

    window.addEventListener(getAuthChangeEventName(), refreshSession);
    return () => {
      window.removeEventListener(getAuthChangeEventName(), refreshSession);
    };
  }, []);

  useEffect(() => {
    loadReviews(1, false);
  }, [loadReviews]);

  useEffect(() => {
    loadMyReview();
  }, [loadMyReview, session]);

  const showLoginNotice = () => {
    setNoticeMessage(t("reviews.loginRequired"));
    window.setTimeout(() => setNoticeMessage(""), 2600);
  };

  const resetForm = () => {
    if (myReview) {
      setRating(myReview.rating);
      setContent(myReview.content ?? "");
    } else {
      setRating(0);
      setContent("");
    }
    setIsEditingMine(false);
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      showLoginNotice();
      return;
    }

    if (rating < 1 || rating > 5) {
      setErrorMessage(t("reviews.selectRating"));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const response =
        myReview && isEditingMine
          ? await updateSeriesReview(myReview.id, rating, content)
          : await createSeriesReview(seriesId, rating, content);

      setMyReview(response.review);
      setIsEditingMine(false);
      applySummary(response.summary);
      await loadReviews(1, false);
    } catch (error) {
      const message =
        error instanceof Error && error.message.includes("409")
          ? t("reviews.duplicate")
          : myReview && isEditingMine
            ? t("reviews.updateFailed")
            : t("reviews.createFailed");
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteMine = async () => {
    if (!myReview) return;
    if (!window.confirm(t("reviews.confirmDelete"))) return;

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const response = await deleteSeriesReview(myReview.id);
      setMyReview(null);
      setRating(0);
      setContent("");
      setIsEditingMine(false);
      applySummary(response.summary);
      await loadReviews(1, false);
    } catch {
      setErrorMessage(t("reviews.deleteFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const replaceReview = (updated: SeriesReview) => {
    setReviews((current) =>
      current.map((review) => (review.id === updated.id ? updated : review)),
    );
    setMyReview((current) =>
      current?.id === updated.id ? updated : current,
    );
  };

  const handleLike = async (review: SeriesReview) => {
    if (!isAuthenticated) {
      showLoginNotice();
      return;
    }

    try {
      const updated = review.isLikedByMe
        ? await unlikeReview(review.id)
        : await likeReview(review.id);
      replaceReview(updated);
    } catch {
      setErrorMessage(t("reviews.likeFailed"));
    }
  };

  const canWrite = isAuthenticated && (!myReview || isEditingMine);

  return (
    <section className="mx-auto mt-8 max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-white/10 bg-surface/80 p-4 shadow-sm sm:p-6">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-primary">
              <MessageSquareText className="h-5 w-5" />
              <h2 className="text-xl font-black text-foreground">{title}</h2>
            </div>
            <p className="text-sm text-muted">{t("reviews.subtitle")}</p>
          </div>

          <div className="rounded-xl border border-white/10 bg-background px-4 py-3">
            <p className="text-xs font-semibold text-muted">
              {t("reviews.averageRating")}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <Star className="h-5 w-5 fill-warning text-warning" />
              <span className="text-2xl font-black text-foreground">
                {summary.ratingAverage.toFixed(2)}
              </span>
              <span className="text-sm text-muted">
                ({summary.ratingCount}
                {t("reviews.countSuffix")})
              </span>
            </div>
          </div>
        </div>

        {noticeMessage && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-primary/25 bg-primary/10 px-4 py-3 text-sm text-primary"
          >
            {noticeMessage}
          </div>
        )}

        <div className="mb-6 rounded-2xl border border-white/10 bg-background p-4">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-foreground">
                {myReview && !isEditingMine
                  ? t("reviews.myReview")
                  : isEditingMine
                    ? t("reviews.editReview")
                    : t("reviews.writeReview")}
              </p>
              {!isAuthenticated && (
                <p className="mt-1 text-xs text-muted">
                  {t("reviews.loginRequired")}
                </p>
              )}
              {myReview && !isEditingMine && (
                <p className="mt-1 text-xs text-muted">
                  {t("reviews.alreadyReviewed")}
                </p>
              )}
            </div>

            <RatingInput
              value={rating}
              onChange={setRating}
              disabled={!canWrite || isSubmitting}
            />
          </div>

          <textarea
            value={content}
            disabled={!canWrite || isSubmitting}
            maxLength={REVIEW_MAX_LENGTH}
            onChange={(event) => setContent(event.target.value)}
            placeholder={
              isAuthenticated
                ? t("reviews.placeholder")
                : t("reviews.loginRequired")
            }
            className="min-h-28 w-full resize-none rounded-xl border border-white/10 bg-surface p-3 text-sm text-foreground outline-none transition placeholder:text-muted/60 focus:border-primary/60 disabled:cursor-not-allowed disabled:opacity-55"
          />

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-muted">
              {remainingCharacters}
              {t("reviews.charactersRemaining")}
            </span>

            <div className="flex flex-wrap justify-end gap-2">
              {myReview && !isEditingMine ? (
                <>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setIsEditingMine(true);
                      setRating(myReview.rating);
                      setContent(myReview.content ?? "");
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-semibold text-foreground transition hover:bg-white/5"
                  >
                    <Pencil className="h-4 w-4" />
                    {t("reviews.edit")}
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleDeleteMine}
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-red-400/30 px-4 text-sm font-semibold text-red-300 transition hover:bg-red-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    {t("reviews.delete")}
                  </button>
                </>
              ) : (
                <>
                  {isEditingMine && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={resetForm}
                      className="h-10 rounded-xl border border-white/10 px-4 text-sm font-semibold text-muted transition hover:text-foreground"
                    >
                      {t("reviews.cancel")}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!canWrite || rating < 1 || isSubmitting}
                    onClick={handleSubmit}
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : isEditingMine ? (
                      t("reviews.save")
                    ) : (
                      t("reviews.submit")
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            {errorMessage}
          </div>
        )}

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-bold text-foreground">
            {t("reviews.reviewList")}
          </p>
          <div className="flex flex-wrap rounded-xl border border-white/10 bg-background p-1 text-xs font-semibold">
            {(
              [
                ["latest", "reviews.sortLatest"],
                ["popular", "reviews.sortPopular"],
                ["ratingHigh", "reviews.sortRatingHigh"],
                ["ratingLow", "reviews.sortRatingLow"],
              ] as const
            ).map(([option, labelKey]) => (
              <button
                key={option}
                type="button"
                onClick={() => setSort(option)}
                className={`rounded-lg px-3 py-2 transition ${
                  sort === option
                    ? "bg-primary text-white"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {t(labelKey)}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {isLoading && reviews.length === 0 ? (
            Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-28 animate-pulse rounded-2xl border border-white/10 bg-background"
              />
            ))
          ) : reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-background px-4 py-12 text-center">
              <p className="font-semibold text-foreground">
                {t("reviews.empty")}
              </p>
              <p className="mt-2 text-sm text-muted">
                {t("reviews.emptyBody")}
              </p>
            </div>
          ) : (
            reviews.map((review) => (
              <article
                key={review.id}
                className="rounded-2xl border border-white/10 bg-background p-4"
              >
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-foreground">
                        {review.authorName}
                      </p>
                      {review.isMine && (
                        <span className="rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                          {t("reviews.mine")}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <RatingStars value={review.rating} />
                      <span className="text-xs text-muted">
                        {formatDate(review.createdAt)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={review.isMine}
                    onClick={() => handleLike(review)}
                    className="inline-flex w-fit items-center gap-1 rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-45"
                    aria-label={
                      review.isLikedByMe
                        ? t("reviews.unlike")
                        : t("reviews.like")
                    }
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        review.isLikedByMe ? "fill-primary text-primary" : ""
                      }`}
                    />
                    {review.likeCount}
                  </button>
                </div>

                {review.content ? (
                  <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted">
                    {review.content}
                  </p>
                ) : (
                  <p className="text-sm text-muted/60">
                    {t("reviews.ratingOnly")}
                  </p>
                )}
              </article>
            ))
          )}
        </div>

        {hasNextPage && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => loadReviews(page + 1, true)}
            className="mt-5 flex h-11 w-full items-center justify-center rounded-xl border border-white/10 bg-background text-sm font-bold text-foreground transition hover:bg-white/5 disabled:cursor-wait disabled:opacity-60"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              t("reviews.loadMore")
            )}
          </button>
        )}
      </div>
    </section>
  );
}
