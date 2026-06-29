import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ArtistGroup,
  Genre,
  Prisma,
  Series,
  SeriesStatus,
  UpdateDay,
} from '@prisma/client';

type SeriesWithRelations = Series & {
  artistGroup: ArtistGroup | null;
  genres: Genre[];
};

interface SearchParams {
  search?: string;
  genre?: string;
  status?: SeriesStatus;
  updateDay?: UpdateDay;
  isFeatured?: boolean;
  isWaitFree?: boolean;
  hasFreeEpisode?: boolean;
  excludeDraft?: boolean;
  sortBy?: 'latest' | 'popular' | 'rating' | 'new';
  page?: number;
  limit?: number;
}

function compactCount(value: bigint | number | null | undefined): string {
  const count = Number(value ?? 0);

  if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1)}B`;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;

  return String(count);
}

function updateSchedule(updateDay: SeriesWithRelations['updateDay']) {
  const labels: Record<NonNullable<SeriesWithRelations['updateDay']>, string> = {
    MON: 'Every Monday',
    TUE: 'Every Tuesday',
    WED: 'Every Wednesday',
    THU: 'Every Thursday',
    FRI: 'Every Friday',
    SAT: 'Every Saturday',
    SUN: 'Every Sunday',
    IRREGULAR: 'Irregular updates',
  };

  return updateDay ? labels[updateDay] : 'Update schedule TBD';
}

function statusLabel(status: SeriesStatus) {
  switch (status) {
    case 'COMPLETED':
      return 'Completed';
    case 'HIATUS':
      return 'Hiatus';
    case 'DRAFT':
      return 'Draft';
    case 'ONGOING':
    default:
      return 'Ongoing';
  }
}

function formatSeriesCard(s: SeriesWithRelations) {
  const ratingAverage = Number(s.ratingAverage ?? 0);

  return {
    id: s.id,
    slug: s.slug,
    title: s.title,
    description: s.description,
    shortDescription: s.shortDescription,
    author: s.artistGroup?.name || 'Unknown',
    thumbnail: s.coverImageUrl,
    coverImageUrl: s.coverImageUrl,
    bannerImageUrl: s.bannerImageUrl,
    ageRating: s.ageRating,
    updateDay: s.updateDay,
    genre: s.genres[0]?.name || 'General',
    genres: s.genres.map((g) => g.name),
    status: s.status,
    viewCount: s.viewCount.toString(),
    likeCount: s.likeCount,
    favoriteCount: s.favoriteCount,
    ratingAverage,
    ratingCount: s.ratingCount,
    isFeatured: s.isFeatured,
    isWaitFree: s.isWaitFree,
    seoTitle: s.seoTitle,
    seoDescription: s.seoDescription,
    views: compactCount(s.viewCount),
    rating: ratingAverage,
  };
}

@Injectable()
export class WebtoonService {
  constructor(private readonly prisma: PrismaService) {}

  async searchWebtoons(params: SearchParams = {}) {
    const {
      search,
      genre,
      status,
      updateDay,
      isFeatured,
      isWaitFree,
      hasFreeEpisode,
      excludeDraft,
      sortBy = 'latest',
      page = 1,
      limit = 20,
    } = params;

    const where: Prisma.SeriesWhereInput = {};

    if (search && search.trim()) {
      const keyword = search.trim();
      where.OR = [
        { title: { contains: keyword, mode: 'insensitive' } },
        { artistGroup: { name: { contains: keyword, mode: 'insensitive' } } },
        { description: { contains: keyword, mode: 'insensitive' } },
        { shortDescription: { contains: keyword, mode: 'insensitive' } },
        { seoTitle: { contains: keyword, mode: 'insensitive' } },
        { seoDescription: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    if (genre) {
      where.genres = { some: { name: genre } };
    }

    if (status) {
      where.status = status;
    } else if (excludeDraft) {
      where.status = { not: 'DRAFT' };
    }

    if (updateDay) {
      where.updateDay = updateDay;
    }

    if (typeof isFeatured === 'boolean') {
      where.isFeatured = isFeatured;
    }

    if (typeof isWaitFree === 'boolean') {
      where.isWaitFree = isWaitFree;
    }

    if (hasFreeEpisode) {
      where.episodes = { some: { accessType: 'FREE' } };
    }

    const orderBy: Prisma.SeriesOrderByWithRelationInput =
      sortBy === 'popular'
        ? { viewCount: 'desc' }
        : sortBy === 'rating'
          ? { ratingAverage: 'desc' }
          : sortBy === 'new'
            ? { createdAt: 'desc' }
          : { updatedAt: 'desc' };

    const totalCount = await this.prisma.series.count({ where });
    const skip = (page - 1) * limit;
    const results = await this.prisma.series.findMany({
      where,
      include: {
        artistGroup: true,
        genres: true,
      },
      orderBy,
      take: limit,
      skip,
    });

    return {
      results: results.map(formatSeriesCard),
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasMore: skip + results.length < totalCount,
      },
    };
  }

  async getGenres(): Promise<Genre[]> {
    return this.prisma.genre.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async getWebtoons() {
    const ranking = await this.prisma.series.findMany({
      take: 10,
      include: {
        artistGroup: true,
        genres: true,
      },
      orderBy: [{ viewCount: 'desc' }, { ratingAverage: 'desc' }],
    });

    const curation = await this.prisma.series.findMany({
      take: 5,
      include: {
        artistGroup: true,
        genres: true,
      },
      orderBy: [{ isFeatured: 'desc' }, { ratingAverage: 'desc' }],
    });

    return {
      ranking: ranking.map(formatSeriesCard),
      curation: curation.map(formatSeriesCard),
    };
  }

  async getWebtoonDetail(seriesId: string) {
    const series = await this.prisma.series.findUnique({
      where: { id: seriesId },
      include: {
        artistGroup: true,
        genres: true,
        episodes: {
          orderBy: { episodeNumber: 'desc' },
        },
      },
    });

    if (!series) {
      throw new NotFoundException('Series not found');
    }

    const ratingAverage = Number(series.ratingAverage ?? 0);

    return {
      webtoon: {
        id: series.id,
        slug: series.slug,
        title: series.title,
        author: series.artistGroup?.name || 'Unknown',
        studio: series.artistGroup?.name || 'K-TOON',
        genre: series.genres.map((item) => item.name),
        rating: ratingAverage,
        ratingAverage,
        ratingCount: series.ratingCount,
        totalViews: compactCount(series.viewCount),
        viewCount: series.viewCount.toString(),
        totalLikes: compactCount(series.likeCount),
        likeCount: series.likeCount,
        subscribers: compactCount(series.favoriteCount),
        favoriteCount: series.favoriteCount,
        synopsis: series.description || '',
        shortDescription: series.shortDescription,
        poster: series.coverImageUrl || '',
        coverImageUrl: series.coverImageUrl,
        banner: series.bannerImageUrl || series.coverImageUrl || '',
        bannerImageUrl: series.bannerImageUrl,
        ageRating: series.ageRating,
        updateDay: series.updateDay,
        isFeatured: series.isFeatured,
        isWaitFree: series.isWaitFree,
        seoTitle: series.seoTitle,
        seoDescription: series.seoDescription,
        status: statusLabel(series.status),
        statusCode: series.status,
        schedule: updateSchedule(series.updateDay),
      },
      episodes: series.episodes.map((episode) => ({
        id: episode.id,
        number: episode.episodeNumber,
        episodeNumber: episode.episodeNumber,
        title: episode.title,
        thumbnail: series.coverImageUrl || '',
        date: episode.publishedAt
          ? episode.publishedAt.toISOString().slice(0, 10)
          : episode.createdAt.toISOString().slice(0, 10),
        publishedAt: episode.publishedAt?.toISOString() ?? null,
        createdAt: episode.createdAt.toISOString(),
        accessType: episode.accessType,
        isFree: episode.accessType === 'FREE',
        priceKtn: Number(episode.priceKtn ?? 0),
        priceFiat: episode.priceFiat === null ? null : Number(episode.priceFiat),
        likes: 0,
      })),
    };
  }

  async getEpisodeImages(seriesId: string, episodeId: string) {
    const episode = await this.prisma.episode.findFirst({
      where: {
        seriesId,
        ...(isNaN(Number(episodeId))
          ? { id: episodeId }
          : { episodeNumber: Number(episodeId) }),
      },
      include: {
        images: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    if (!episode) {
      throw new NotFoundException('Episode not found');
    }

    const imageUrls = episode.images.map((image) => image.url);
    const hasStoredImages = imageUrls.length > 0;
    const fallbackImages =
      !hasStoredImages && episode.imagePrefix
        ? Array.from({ length: 8 }).map(
            (_, i) => `${episode.imagePrefix}-${i + 1}/800/1200`,
          )
        : [];

    return {
      id: episode.id,
      seriesId: episode.seriesId,
      title: episode.title,
      images: hasStoredImages ? imageUrls : fallbackImages,
      imageSource: hasStoredImages ? 'stored-url-list' : 'dev-prefix-fallback',
      isFallback: !hasStoredImages,
    };
  }

  async saveReadHistory(
    userId: string,
    episodeId: string,
    scrollPosition: number,
  ) {
    let user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      user = await this.prisma.user.findFirst();
      if (!user) throw new NotFoundException('User not found');
      userId = user.id;
    }

    const episode = await this.prisma.episode.findFirst({
      where: {
        ...(isNaN(Number(episodeId))
          ? { id: episodeId }
          : { episodeNumber: Number(episodeId) }),
      },
    });

    if (!episode) throw new NotFoundException('Episode not found');

    return this.prisma.readHistory.upsert({
      where: {
        userId_episodeId: {
          userId,
          episodeId: episode.id,
        },
      },
      update: {
        scrollPosition,
        readAt: new Date(),
      },
      create: {
        userId,
        episodeId: episode.id,
        scrollPosition,
      },
    });
  }
}
