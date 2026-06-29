import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { jest } from '@jest/globals';
import { ReviewsService } from './reviews.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';

function user(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: 'user-a',
    email: 'user-a@example.com',
    nickname: 'Reader A',
    role: Role.USER,
    walletAddress: null,
    ...overrides,
  };
}

function series(overrides: Record<string, unknown> = {}) {
  return {
    id: 'series-a',
    ratingAverage: 4.5,
    ratingCount: 2,
    ...overrides,
  };
}

function review(overrides: Record<string, unknown> = {}) {
  return {
    id: 'review-a',
    seriesId: 'series-a',
    userId: 'user-a',
    rating: 5,
    content: 'Strong opening arc.',
    likeCount: 1,
    isHidden: false,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    user: {
      id: 'user-a',
      nickname: 'Reader A',
      walletAddress: null,
    },
    likes: [],
    ...overrides,
  };
}

function createService() {
  const prisma = {
    series: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    seriesReview: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      aggregate: jest.fn(),
    },
    seriesReviewLike: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn((operation: unknown) => {
      if (typeof operation === 'function') {
        return operation(prisma);
      }
      return Promise.all(operation as Array<Promise<unknown>>);
    }),
  };

  return {
    prisma,
    service: new ReviewsService(prisma as never),
  };
}

describe('ReviewsService', () => {
  it('lists visible reviews with summary and viewer state', async () => {
    const { prisma, service } = createService();
    prisma.series.findUnique.mockResolvedValue(series() as never);
    prisma.seriesReview.count.mockResolvedValue(1 as never);
    prisma.seriesReview.findMany.mockResolvedValue([
      review({ likes: [{ id: 'like-a' }] }),
    ] as never);

    const result = await service.listSeriesReviews({
      seriesId: 'series-a',
      viewer: user(),
    });

    expect(prisma.seriesReview.count).toHaveBeenCalledWith({
      where: { seriesId: 'series-a', isHidden: false },
    });
    expect(result.items[0]).toEqual(
      expect.objectContaining({
        id: 'review-a',
        rating: 5,
        isLikedByMe: true,
        isMine: true,
      }),
    );
    expect(result.summary).toEqual({ ratingAverage: 4.5, ratingCount: 2 });
  });

  it('rejects invalid rating values', async () => {
    const { prisma, service } = createService();
    prisma.series.findUnique.mockResolvedValue(series() as never);

    await expect(
      service.createSeriesReview('series-a', user(), 6, 'Too high'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects duplicate reviews for the same series', async () => {
    const { prisma, service } = createService();
    prisma.series.findUnique.mockResolvedValue(series() as never);
    prisma.seriesReview.findUnique.mockResolvedValue({ id: 'review-a' } as never);

    await expect(
      service.createSeriesReview('series-a', user(), 5, 'Again'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('creates a review and recalculates series rating summary', async () => {
    const { prisma, service } = createService();
    prisma.series.findUnique.mockResolvedValue(series() as never);
    prisma.seriesReview.findUnique.mockResolvedValue(null as never);
    prisma.seriesReview.create.mockResolvedValue(review() as never);
    prisma.seriesReview.aggregate.mockResolvedValue({
      _avg: { rating: 4.666 },
      _count: { rating: 3 },
    } as never);
    prisma.series.update.mockResolvedValue(series() as never);

    const result = await service.createSeriesReview(
      'series-a',
      user(),
      5,
      'Strong opening arc.',
    );

    expect(prisma.series.update).toHaveBeenCalledWith({
      where: { id: 'series-a' },
      data: { ratingAverage: 4.67, ratingCount: 3 },
    });
    expect(result.summary).toEqual({ ratingAverage: 4.67, ratingCount: 3 });
  });

  it('updates only the author review and refreshes aggregate', async () => {
    const { prisma, service } = createService();
    prisma.seriesReview.findUnique.mockResolvedValue({
      id: 'review-a',
      userId: 'user-a',
      seriesId: 'series-a',
      isHidden: false,
    } as never);
    prisma.seriesReview.update.mockResolvedValue(review({ rating: 4 }) as never);
    prisma.seriesReview.aggregate.mockResolvedValue({
      _avg: { rating: 4 },
      _count: { rating: 1 },
    } as never);
    prisma.series.update.mockResolvedValue(series() as never);

    const result = await service.updateReview('review-a', user(), 4, 'Updated');

    expect(result.summary).toEqual({ ratingAverage: 4, ratingCount: 1 });
    expect(prisma.seriesReview.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { rating: 4, content: 'Updated' },
      }),
    );
  });

  it('rejects non-author review edits', async () => {
    const { prisma, service } = createService();
    prisma.seriesReview.findUnique.mockResolvedValue({
      id: 'review-a',
      userId: 'user-b',
      seriesId: 'series-a',
      isHidden: false,
    } as never);

    await expect(
      service.updateReview('review-a', user(), 4, 'Nope'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('deletes a review and resets aggregate when no visible reviews remain', async () => {
    const { prisma, service } = createService();
    prisma.seriesReview.findUnique.mockResolvedValue({
      id: 'review-a',
      userId: 'user-a',
      seriesId: 'series-a',
      isHidden: false,
    } as never);
    prisma.seriesReview.delete.mockResolvedValue(review() as never);
    prisma.seriesReview.aggregate.mockResolvedValue({
      _avg: { rating: null },
      _count: { rating: 0 },
    } as never);
    prisma.series.update.mockResolvedValue(series() as never);

    const result = await service.deleteReview('review-a', user());

    expect(result).toEqual({
      deleted: true,
      summary: { ratingAverage: 0, ratingCount: 0 },
    });
  });

  it('rejects liking your own review and keeps duplicate likes idempotent', async () => {
    const { prisma, service } = createService();
    prisma.seriesReview.findUnique.mockResolvedValueOnce({
      id: 'review-a',
      userId: 'user-a',
      seriesId: 'series-a',
      isHidden: false,
    } as never);

    await expect(service.likeReview('review-a', user())).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    prisma.seriesReview.findUnique.mockResolvedValueOnce({
      id: 'review-a',
      userId: 'user-b',
      seriesId: 'series-a',
      isHidden: false,
    } as never);
    prisma.seriesReviewLike.findUnique.mockResolvedValue({
      id: 'like-a',
    } as never);
    prisma.seriesReview.findFirst.mockResolvedValue(
      review({
        userId: 'user-b',
        likes: [{ id: 'like-a' }],
      }) as never,
    );

    const result = await service.likeReview('review-a', user());

    expect(result.isLikedByMe).toBe(true);
  });

  it('hides and unhides reviews only for SUPER_ADMIN while updating aggregate', async () => {
    const { prisma, service } = createService();

    await expect(
      service.setReviewHidden('review-a', user(), true),
    ).rejects.toBeInstanceOf(ForbiddenException);

    prisma.seriesReview.findUnique.mockResolvedValue({
      id: 'review-a',
      userId: 'user-a',
      seriesId: 'series-a',
      isHidden: false,
    } as never);
    prisma.seriesReview.update.mockResolvedValue(
      review({ isHidden: true }) as never,
    );
    prisma.seriesReview.aggregate.mockResolvedValue({
      _avg: { rating: null },
      _count: { rating: 0 },
    } as never);
    prisma.series.update.mockResolvedValue(series() as never);

    const result = await service.setReviewHidden(
      'review-a',
      user({ role: Role.SUPER_ADMIN }),
      true,
    );

    expect(result.summary).toEqual({ ratingAverage: 0, ratingCount: 0 });
  });
});
