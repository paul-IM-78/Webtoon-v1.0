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
        count: jest.fn(),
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

describe('WebtoonService search', () => {
  function createService() {
    const prisma = {
      series: {
        count: jest.fn(),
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

  it('excludes drafts by default and returns pagination metadata', async () => {
    const { prisma, service } = createService();
    prisma.series.count.mockResolvedValue(0 as never);
    prisma.series.findMany.mockResolvedValue([] as never);

    const result = await service.searchWebtoons({});

    expect(prisma.series.count).toHaveBeenCalledWith({
      where: { status: { not: 'DRAFT' } },
    });
    expect(prisma.series.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: { not: 'DRAFT' } },
        take: 24,
        skip: 0,
      }),
    );
    expect(result.items).toEqual([]);
    expect(result.pagination).toEqual(
      expect.objectContaining({
        page: 1,
        limit: 24,
        totalCount: 0,
        totalPages: 0,
        hasNextPage: false,
      }),
    );
  });

  it('applies updateDay, wait-free, free episode filters, and favorite sorting', async () => {
    const { prisma, service } = createService();
    prisma.series.count.mockResolvedValue(25 as never);
    prisma.series.findMany.mockResolvedValue([
      series({
        id: 'favorite-series',
        updateDay: 'MON',
        isWaitFree: true,
        favoriteCount: 200,
      }),
    ] as never);

    const result = await service.searchWebtoons({
      updateDay: 'MON',
      isWaitFree: true,
      hasFreeEpisode: true,
      sortBy: 'favorite',
      page: 2,
      limit: 12,
    });

    expect(prisma.series.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { not: 'DRAFT' },
          updateDay: 'MON',
          isWaitFree: true,
          episodes: { some: { accessType: 'FREE' } },
        }),
        orderBy: { favoriteCount: 'desc' },
        take: 12,
        skip: 12,
      }),
    );
    expect(result.items).toHaveLength(1);
    expect(result.pagination.hasNextPage).toBe(true);
    expect(result.filters).toEqual(
      expect.objectContaining({
        updateDay: 'MON',
        sort: 'favorite',
        isWaitFree: true,
        hasFreeEpisode: true,
        excludeDraft: true,
      }),
    );
  });

  it.each([
    ['popular', { viewCount: 'desc' }],
    ['rating', { ratingAverage: 'desc' }],
    ['new', { createdAt: 'desc' }],
    ['favorite', { favoriteCount: 'desc' }],
    ['latest', { updatedAt: 'desc' }],
  ] as const)('uses %s ordering for search', async (sortBy, orderBy) => {
    const { prisma, service } = createService();
    prisma.series.count.mockResolvedValue(0 as never);
    prisma.series.findMany.mockResolvedValue([] as never);

    await service.searchWebtoons({ sortBy });

    expect(prisma.series.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy,
      }),
    );
  });
});
