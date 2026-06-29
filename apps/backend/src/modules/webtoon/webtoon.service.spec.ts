import { BadRequestException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { WebtoonService } from './webtoon.service.js';

function series(overrides: Record<string, unknown> = {}) {
  return {
    id: 'series-a',
    slug: 'series-a',
    title: 'Series A',
    description: 'Description',
    shortDescription: 'Short',
    coverImageUrl: 'https://example.com/cover.jpg',
    bannerImageUrl: 'https://example.com/banner.jpg',
    ageRating: '12+',
    updateDay: 'MON',
    viewCount: BigInt(100),
    likeCount: 10,
    favoriteCount: 5,
    ratingAverage: 4.5,
    ratingCount: 10,
    isFeatured: false,
    isWaitFree: false,
    seoTitle: null,
    seoDescription: null,
    status: 'ONGOING',
    artistGroupId: 'group-a',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    artistGroup: { id: 'group-a', name: 'Studio A' },
    genres: [{ id: 'genre-a', name: 'Fantasy' }],
    ...overrides,
  };
}

describe('WebtoonService ranking', () => {
  function createService() {
    const prisma = {
      series: {
        findMany: jest.fn(),
      },
      payment: {
        groupBy: jest.fn(),
      },
      episode: {
        findMany: jest.fn(),
      },
    };

    return {
      prisma,
      service: new WebtoonService(prisma as never),
    };
  }

  it('uses viewCount desc ordering for popular rankings and excludes drafts', async () => {
    const { prisma, service } = createService();
    prisma.series.findMany.mockResolvedValue([
      series({ id: 'series-b', viewCount: BigInt(200), favoriteCount: 20 }),
      series({ id: 'series-a', viewCount: BigInt(100), favoriteCount: 10 }),
    ] as never);

    const result = await service.getRanking({ type: 'popular', period: 'all', limit: 2 });

    expect(prisma.series.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: { not: 'DRAFT' } },
        orderBy: [
          { viewCount: 'desc' },
          { favoriteCount: 'desc' },
          { createdAt: 'desc' },
        ],
        take: 2,
      }),
    );
    expect(result.items.map((item) => item.rank)).toEqual([1, 2]);
    expect(result.items[0].scoreLabel).toBe('views');
  });

  it('sorts rating rankings by ratingAverage, ratingCount, and viewCount with zero rating counts last', async () => {
    const { prisma, service } = createService();
    prisma.series.findMany.mockResolvedValue([
      series({
        id: 'zero-count',
        ratingAverage: 5,
        ratingCount: 0,
        viewCount: BigInt(999),
      }),
      series({
        id: 'high-rating',
        ratingAverage: 4.8,
        ratingCount: 20,
        viewCount: BigInt(100),
      }),
      series({
        id: 'same-rating-more-count',
        ratingAverage: 4.8,
        ratingCount: 40,
        viewCount: BigInt(50),
      }),
    ] as never);

    const result = await service.getRanking({ type: 'rating', period: 'all', limit: 3 });

    expect(prisma.series.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: { not: 'DRAFT' } },
      }),
    );
    expect(result.items.map((item) => item.id)).toEqual([
      'same-rating-more-count',
      'high-rating',
      'zero-count',
    ]);
    expect(result.items[0].scoreLabel).toBe('rating');
  });

  it('rejects unsupported ranking period and type', async () => {
    const { service } = createService();

    await expect(
      service.getRanking({ type: 'popular', period: 'weekly', limit: 10 }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.getRanking({ type: 'unknown', period: 'all', limit: 10 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
