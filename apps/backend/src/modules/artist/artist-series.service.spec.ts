import { NotFoundException } from '@nestjs/common';
import { Language, Role } from '@prisma/client';
import { jest } from '@jest/globals';
import { ArtistSeriesService } from './artist-series.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import type { UpdateArtistSeriesDto } from './dto/artist-series.dto.js';

function user(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: 'artist-user-a',
    email: 'artist@example.com',
    nickname: 'Artist A',
    role: Role.ARTIST,
    walletAddress: null,
    ...overrides,
  };
}

function artistProfile(groups = [{ id: 'group-a', name: 'Studio A' }]) {
  return {
    id: 'artist-profile-a',
    userId: 'artist-user-a',
    penName: 'Pen A',
    bio: null,
    groups,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function seriesRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'series-a',
    slug: 'my-series',
    title: 'My Series',
    shortDescription: null,
    description: null,
    coverImageUrl: null,
    bannerImageUrl: null,
    ageRating: null,
    updateDay: null,
    originalLang: Language.KO,
    status: 'DRAFT',
    isWaitFree: false,
    isFeatured: false,
    seoTitle: null,
    seoDescription: null,
    viewCount: BigInt(0),
    likeCount: 0,
    favoriteCount: 0,
    ratingAverage: 0,
    ratingCount: 0,
    artistGroupId: 'group-a',
    artistGroup: { id: 'group-a', name: 'Studio A' },
    genres: [],
    _count: { episodes: 0 },
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createService() {
  const prisma = {
    artistProfile: {
      findUnique: jest.fn(),
    },
    series: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  return {
    prisma,
    service: new ArtistSeriesService(prisma as never),
  };
}

describe('ArtistSeriesService', () => {
  it('creates a draft series in the artist group', async () => {
    const { prisma, service } = createService();
    prisma.artistProfile.findUnique.mockResolvedValue(artistProfile() as never);
    prisma.series.findUnique.mockResolvedValue(null as never);
    prisma.series.create.mockResolvedValue(seriesRecord() as never);

    const result = await service.create(user(), {
      title: ' My Series ',
      originalLang: Language.KO,
      genres: ['romance', 'romance', ' fantasy '],
      coverImageUrl: 'https://cdn.example.com/cover.jpg',
    });

    expect(prisma.series.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          slug: 'my-series',
          title: 'My Series',
          status: 'DRAFT',
          isFeatured: false,
          artistGroupId: 'group-a',
          genres: {
            connectOrCreate: [
              { where: { name: 'romance' }, create: { name: 'romance' } },
              { where: { name: 'fantasy' }, create: { name: 'fantasy' } },
            ],
          },
        }),
      }),
    );
    expect(result.status).toBe('DRAFT');
  });

  it('adds a numeric suffix when the generated slug already exists', async () => {
    const { prisma, service } = createService();
    prisma.artistProfile.findUnique.mockResolvedValue(artistProfile() as never);
    prisma.series.findUnique
      .mockResolvedValueOnce({ id: 'existing-series' } as never)
      .mockResolvedValueOnce(null as never);
    prisma.series.create.mockResolvedValue(
      seriesRecord({ slug: 'my-series-2' }) as never,
    );

    await service.create(user(), {
      title: 'My Series',
      originalLang: Language.KO,
    });

    expect(prisma.series.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ slug: 'my-series-2' }),
      }),
    );
  });

  it('does not allow editing a series outside the artist groups', async () => {
    const { prisma, service } = createService();
    prisma.artistProfile.findUnique.mockResolvedValue(artistProfile() as never);
    prisma.series.findFirst.mockResolvedValue(null as never);

    await expect(
      service.update(user(), 'series-outside-scope', { title: 'Updated' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('ignores admin-only and metric fields during update', async () => {
    const { prisma, service } = createService();
    prisma.artistProfile.findUnique.mockResolvedValue(artistProfile() as never);
    prisma.series.findFirst.mockResolvedValue(seriesRecord() as never);
    prisma.series.update.mockResolvedValue(
      seriesRecord({ title: 'Updated Series' }) as never,
    );

    await service.update(user(), 'series-a', {
      title: 'Updated Series',
      isFeatured: true,
      viewCount: '999',
      ratingAverage: 5,
    } as unknown as UpdateArtistSeriesDto);

    expect(prisma.series.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          title: 'Updated Series',
        },
      }),
    );
  });
});
