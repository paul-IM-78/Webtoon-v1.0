import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';

type ReviewSort = 'latest' | 'popular' | 'ratingHigh' | 'ratingLow';

interface ListReviewParams {
  seriesId: string;
  page?: number;
  limit?: number;
  sort?: ReviewSort;
  viewer?: AuthenticatedUser | null;
}

const MAX_REVIEW_LENGTH = 1000;

function clampPage(value: number | undefined) {
  return Number.isInteger(value) && value && value > 0 ? value : 1;
}

function clampLimit(value: number | undefined) {
  if (!Number.isInteger(value) || !value || value < 1) return 10;
  return Math.min(value, 50);
}

function normalizeRating(value: unknown) {
  const rating = Number(value);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new BadRequestException('rating must be an integer between 1 and 5.');
  }

  return rating;
}

function normalizeContent(value: unknown) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new BadRequestException('content must be a string.');
  }

  const normalized = value.trim();
  if (!normalized) return null;
  if (normalized.length > MAX_REVIEW_LENGTH) {
    throw new BadRequestException(
      `content must be ${MAX_REVIEW_LENGTH} characters or fewer.`,
    );
  }

  return normalized;
}

function shortWallet(value: string) {
  if (value.length <= 12) return value;
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

function shortUserId(value: string) {
  const compact = value.replace(/[^a-zA-Z0-9]/g, '');
  if (compact.length <= 10) return `user_${compact}`;
  return `user_${compact.slice(0, 6)}${compact.slice(-4)}`;
}

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async listSeriesReviews(params: ListReviewParams) {
    const series = await this.ensureSeries(params.seriesId);
    const page = clampPage(params.page);
    const limit = clampLimit(params.limit);
    const skip = (page - 1) * limit;
    const sort = params.sort ?? 'latest';
    const where: Prisma.SeriesReviewWhereInput = {
      seriesId: params.seriesId,
      isHidden: false,
    };
    const orderBy = this.orderByForSort(sort);

    const [totalCount, reviews] = await Promise.all([
      this.prisma.seriesReview.count({ where }),
      this.prisma.seriesReview.findMany({
        where,
        include: this.reviewInclude(params.viewer?.id),
        orderBy,
        skip,
        take: limit,
      }),
    ]);

    return {
      items: reviews.map((review) =>
        this.formatReview(review, params.viewer ?? null),
      ),
      summary: this.formatSummary(series),
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasNextPage: skip + reviews.length < totalCount,
      },
    };
  }

  async getMySeriesReview(seriesId: string, user: AuthenticatedUser) {
    await this.ensureSeries(seriesId);

    const review = await this.prisma.seriesReview.findUnique({
      where: { userId_seriesId: { userId: user.id, seriesId } },
      include: this.reviewInclude(user.id),
    });

    return {
      review:
        review && !review.isHidden ? this.formatReview(review, user) : null,
    };
  }

  async createSeriesReview(
    seriesId: string,
    user: AuthenticatedUser,
    rating: unknown,
    content: unknown,
  ) {
    await this.ensureSeries(seriesId);
    const normalizedRating = normalizeRating(rating);
    const normalizedContent = normalizeContent(content);

    const existing = await this.prisma.seriesReview.findUnique({
      where: { userId_seriesId: { userId: user.id, seriesId } },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('You already reviewed this series.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const review = await tx.seriesReview.create({
        data: {
          seriesId,
          userId: user.id,
          rating: normalizedRating,
          content: normalizedContent,
        },
        include: this.reviewInclude(user.id),
      });
      const summary = await this.recalculateSeriesRating(tx, seriesId);

      return { review, summary };
    });

    return {
      review: this.formatReview(result.review, user),
      summary: result.summary,
    };
  }

  async updateReview(
    reviewId: string,
    user: AuthenticatedUser,
    rating: unknown,
    content: unknown,
  ) {
    const normalizedRating = normalizeRating(rating);
    const normalizedContent = normalizeContent(content);
    const review = await this.getReviewForMutation(reviewId);

    if (review.isHidden) {
      throw new ForbiddenException('Hidden reviews cannot be edited.');
    }

    if (review.userId !== user.id) {
      throw new ForbiddenException('Only the review author can edit this review.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.seriesReview.update({
        where: { id: reviewId },
        data: {
          rating: normalizedRating,
          content: normalizedContent,
        },
        include: this.reviewInclude(user.id),
      });
      const summary = await this.recalculateSeriesRating(tx, review.seriesId);

      return { review: updated, summary };
    });

    return {
      review: this.formatReview(result.review, user),
      summary: result.summary,
    };
  }

  async deleteReview(reviewId: string, user: AuthenticatedUser) {
    const review = await this.getReviewForMutation(reviewId);
    const isAdmin = user.role === Role.SUPER_ADMIN;

    if (review.userId !== user.id && !isAdmin) {
      throw new ForbiddenException('Only the review author can delete this review.');
    }

    const summary = await this.prisma.$transaction(async (tx) => {
      await tx.seriesReview.delete({ where: { id: reviewId } });
      return this.recalculateSeriesRating(tx, review.seriesId);
    });

    return { deleted: true, summary };
  }

  async likeReview(reviewId: string, user: AuthenticatedUser) {
    const review = await this.getReviewForMutation(reviewId);

    if (review.isHidden) {
      throw new NotFoundException('Review not found.');
    }

    if (review.userId === user.id) {
      throw new ForbiddenException('You cannot like your own review.');
    }

    const existing = await this.prisma.seriesReviewLike.findUnique({
      where: { userId_reviewId: { userId: user.id, reviewId } },
    });

    if (!existing) {
      await this.prisma.$transaction([
        this.prisma.seriesReviewLike.create({
          data: { userId: user.id, reviewId },
        }),
        this.prisma.seriesReview.update({
          where: { id: reviewId },
          data: { likeCount: { increment: 1 } },
        }),
      ]);
    }

    return this.findVisibleReview(reviewId, user);
  }

  async unlikeReview(reviewId: string, user: AuthenticatedUser) {
    const existing = await this.prisma.seriesReviewLike.findUnique({
      where: { userId_reviewId: { userId: user.id, reviewId } },
    });

    if (existing) {
      await this.prisma.$transaction([
        this.prisma.seriesReviewLike.delete({ where: { id: existing.id } }),
        this.prisma.seriesReview.update({
          where: { id: reviewId },
          data: { likeCount: { decrement: 1 } },
        }),
      ]);
    }

    return this.findVisibleReview(reviewId, user);
  }

  async setReviewHidden(
    reviewId: string,
    user: AuthenticatedUser,
    isHidden: unknown,
  ) {
    if (user.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('Only SUPER_ADMIN can hide reviews.');
    }

    if (typeof isHidden !== 'boolean') {
      throw new BadRequestException('isHidden must be a boolean.');
    }

    const review = await this.getReviewForMutation(reviewId);
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.seriesReview.update({
        where: { id: review.id },
        data: { isHidden },
        include: this.reviewInclude(user.id),
      });
      const summary = await this.recalculateSeriesRating(tx, review.seriesId);

      return { review: updated, summary };
    });

    return {
      review: this.formatReview(result.review, user),
      summary: result.summary,
    };
  }

  private orderByForSort(sort: ReviewSort) {
    if (sort === 'popular') {
      return [{ likeCount: 'desc' }, { createdAt: 'desc' }] satisfies
        Prisma.SeriesReviewOrderByWithRelationInput[];
    }

    if (sort === 'ratingHigh') {
      return [{ rating: 'desc' }, { createdAt: 'desc' }] satisfies
        Prisma.SeriesReviewOrderByWithRelationInput[];
    }

    if (sort === 'ratingLow') {
      return [{ rating: 'asc' }, { createdAt: 'desc' }] satisfies
        Prisma.SeriesReviewOrderByWithRelationInput[];
    }

    return [{ createdAt: 'desc' }] satisfies
      Prisma.SeriesReviewOrderByWithRelationInput[];
  }

  private async ensureSeries(seriesId: string) {
    const series = await this.prisma.series.findUnique({
      where: { id: seriesId },
      select: {
        id: true,
        ratingAverage: true,
        ratingCount: true,
      },
    });

    if (!series) {
      throw new NotFoundException('Series not found.');
    }

    return series;
  }

  private async getReviewForMutation(reviewId: string) {
    const review = await this.prisma.seriesReview.findUnique({
      where: { id: reviewId },
      select: {
        id: true,
        userId: true,
        seriesId: true,
        isHidden: true,
      },
    });

    if (!review) {
      throw new NotFoundException('Review not found.');
    }

    return review;
  }

  private async findVisibleReview(reviewId: string, viewer: AuthenticatedUser) {
    const review = await this.prisma.seriesReview.findFirst({
      where: { id: reviewId, isHidden: false },
      include: this.reviewInclude(viewer.id),
    });

    if (!review) {
      throw new NotFoundException('Review not found.');
    }

    return this.formatReview(review, viewer);
  }

  private async recalculateSeriesRating(
    prisma: Prisma.TransactionClient,
    seriesId: string,
  ) {
    const aggregate = await prisma.seriesReview.aggregate({
      where: { seriesId, isHidden: false },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const ratingCount = aggregate._count.rating;
    const ratingAverage =
      ratingCount > 0
        ? Math.round(Number(aggregate._avg.rating ?? 0) * 100) / 100
        : 0;

    await prisma.series.update({
      where: { id: seriesId },
      data: { ratingAverage, ratingCount },
    });

    return { ratingAverage, ratingCount };
  }

  private formatSummary(series: { ratingAverage: Prisma.Decimal | number; ratingCount: number }) {
    return {
      ratingAverage: Number(series.ratingAverage ?? 0),
      ratingCount: series.ratingCount,
    };
  }

  private reviewInclude(viewerUserId?: string) {
    return {
      user: {
        select: {
          id: true,
          nickname: true,
          walletAddress: true,
        },
      },
      likes: viewerUserId
        ? {
            where: { userId: viewerUserId },
            select: { id: true },
          }
        : false,
    } satisfies Prisma.SeriesReviewInclude;
  }

  private formatReview(
    review: Prisma.SeriesReviewGetPayload<{
      include: ReturnType<ReviewsService['reviewInclude']>;
    }>,
    viewer: AuthenticatedUser | null,
  ) {
    const walletAddress = review.user.walletAddress;
    const authorName =
      review.user.nickname ||
      (walletAddress ? shortWallet(walletAddress) : shortUserId(review.user.id));

    return {
      id: review.id,
      seriesId: review.seriesId,
      userId: review.userId,
      authorName,
      rating: review.rating,
      content: review.content,
      likeCount: review.likeCount,
      isHidden: review.isHidden,
      isLikedByMe: Boolean(review.likes?.length),
      isMine: viewer?.id === review.userId,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    };
  }
}
