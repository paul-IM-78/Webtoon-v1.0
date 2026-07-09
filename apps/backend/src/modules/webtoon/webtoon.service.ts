import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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
  sortBy?: 'latest' | 'popular' | 'rating' | 'new' | 'favorite';
  page?: number;
  limit?: number;
}

type RankingType = 'popular' | 'favorite' | 'rating' | 'new' | 'paid';
type RankingPeriod = 'all';

interface RankingParams {
  type?: string;
  period?: string;
  limit?: number;
}

const rankingTypes: RankingType[] = [
  'popular',
  'favorite',
  'rating',
  'new',
  'paid',
];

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

function toRankingItem(
  series: SeriesWithRelations,
  rank: number,
  score: string,
  scoreLabel: string,
) {
  return {
    ...formatSeriesCard(series),
    rank,
    score,
    scoreLabel,
  };
}

@Injectable()
export class WebtoonService {
  constructor(private readonly prisma: PrismaService) {}

  async getRanking(params: RankingParams = {}) {
    const type = params.type ?? 'popular';
    const period = params.period ?? 'all';
    const limit = params.limit ?? 10;

    if (!rankingTypes.includes(type as RankingType)) {
      throw new BadRequestException(`Unsupported ranking type: ${type}`);
    }

    if (period !== 'all') {
      throw new BadRequestException('Only period=all is currently supported.');
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestException('limit must be an integer between 1 and 50.');
    }

    const rankingType = type as RankingType;
    const rankingPeriod = period as RankingPeriod;

    if (rankingType === 'paid') {
      return this.getPaidRanking(rankingPeriod, limit);
    }

    const series = await this.getRankedSeries(rankingType, limit);

    return {
      type: rankingType,
      period: rankingPeriod,
      limit,
      items: series.map((item, index) =>
        toRankingItem(
          item,
          index + 1,
          this.scoreForRanking(item, rankingType),
          this.scoreLabelForRanking(rankingType),
        ),
      ),
      metadata: {
        source: 'series_metrics',
      },
    };
  }

  private async getRankedSeries(type: Exclude<RankingType, 'paid'>, limit: number) {
    const where: Prisma.SeriesWhereInput = {
      status: { not: 'DRAFT' },
    };
    const include = {
      artistGroup: true,
      genres: true,
    };

    if (type === 'rating') {
      const candidates = await this.prisma.series.findMany({
        where,
        include,
      });

      return candidates
        .sort((a, b) => {
          if (a.ratingCount === 0 && b.ratingCount > 0) return 1;
          if (a.ratingCount > 0 && b.ratingCount === 0) return -1;

          const ratingDiff =
            Number(b.ratingAverage ?? 0) - Number(a.ratingAverage ?? 0);
          if (ratingDiff !== 0) return ratingDiff;

          const ratingCountDiff = b.ratingCount - a.ratingCount;
          if (ratingCountDiff !== 0) return ratingCountDiff;

          const viewCountDiff = Number(b.viewCount) - Number(a.viewCount);
          if (viewCountDiff !== 0) return viewCountDiff;

          return b.createdAt.getTime() - a.createdAt.getTime();
        })
        .slice(0, limit);
    }

    const orderBy: Prisma.SeriesOrderByWithRelationInput[] =
      type === 'popular'
        ? [
            { viewCount: 'desc' },
            { favoriteCount: 'desc' },
            { createdAt: 'desc' },
          ]
        : type === 'favorite'
          ? [
              { favoriteCount: 'desc' },
              { viewCount: 'desc' },
              { createdAt: 'desc' },
            ]
          : [{ createdAt: 'desc' }];

    return this.prisma.series.findMany({
      where,
      include,
      orderBy,
      take: limit,
    });
  }

  private async getPaidRanking(period: RankingPeriod, limit: number) {
    const paymentGroups = await this.prisma.payment.groupBy({
      by: ['episodeId'],
      where: { status: 'COMPLETED' },
      _count: { id: true },
    });

    if (paymentGroups.length === 0) {
      const fallback = await this.getRankedSeries('popular', limit);
      return {
        type: 'paid' as const,
        period,
        limit,
        items: fallback.map((series, index) =>
          toRankingItem(series, index + 1, series.viewCount.toString(), 'views'),
        ),
        metadata: {
          source: 'series_metrics_fallback',
          reason: 'No completed purchases were available for paid ranking.',
        },
      };
    }

    const episodeIds = paymentGroups.map((group) => group.episodeId);
    const episodes = await this.prisma.episode.findMany({
      where: { id: { in: episodeIds } },
      select: { id: true, seriesId: true },
    });
    const seriesIdByEpisodeId = new Map(
      episodes.map((episode) => [episode.id, episode.seriesId]),
    );
    const purchaseCountBySeriesId = new Map<string, number>();

    for (const group of paymentGroups) {
      const seriesId = seriesIdByEpisodeId.get(group.episodeId);
      if (!seriesId) continue;
      purchaseCountBySeriesId.set(
        seriesId,
        (purchaseCountBySeriesId.get(seriesId) ?? 0) + group._count.id,
      );
    }

    const seriesIds = [...purchaseCountBySeriesId.keys()];
    if (seriesIds.length === 0) {
      const fallback = await this.getRankedSeries('popular', limit);
      return {
        type: 'paid' as const,
        period,
        limit,
        items: fallback.map((series, index) =>
          toRankingItem(series, index + 1, series.viewCount.toString(), 'views'),
        ),
        metadata: {
          source: 'series_metrics_fallback',
          reason: 'Completed purchases could not be mapped to series.',
        },
      };
    }

    const series = await this.prisma.series.findMany({
      where: {
        id: { in: seriesIds },
        status: { not: 'DRAFT' },
      },
      include: {
        artistGroup: true,
        genres: true,
      },
    });

    const sorted = series
      .sort((a, b) => {
        const purchaseDiff =
          (purchaseCountBySeriesId.get(b.id) ?? 0) -
          (purchaseCountBySeriesId.get(a.id) ?? 0);
        if (purchaseDiff !== 0) return purchaseDiff;

        const viewCountDiff = Number(b.viewCount) - Number(a.viewCount);
        if (viewCountDiff !== 0) return viewCountDiff;

        return b.createdAt.getTime() - a.createdAt.getTime();
      })
      .slice(0, limit);

    return {
      type: 'paid' as const,
      period,
      limit,
      items: sorted.map((item, index) =>
        toRankingItem(
          item,
          index + 1,
          String(purchaseCountBySeriesId.get(item.id) ?? 0),
          'purchases',
        ),
      ),
      metadata: {
        source: 'completed_payments',
      },
    };
  }

  private scoreForRanking(series: SeriesWithRelations, type: RankingType) {
    if (type === 'favorite') return String(series.favoriteCount);
    if (type === 'rating') return Number(series.ratingAverage ?? 0).toFixed(2);
    if (type === 'new') return series.createdAt.toISOString();
    return series.viewCount.toString();
  }

  private scoreLabelForRanking(type: RankingType) {
    if (type === 'favorite') return 'favorites';
    if (type === 'rating') return 'rating';
    if (type === 'new') return 'new';
    if (type === 'paid') return 'purchases';
    return 'views';
  }

  async searchWebtoons(params: SearchParams = {}) {
    const {
      search,
      genre,
      status,
      updateDay,
      isFeatured,
      isWaitFree,
      hasFreeEpisode,
      excludeDraft = true,
      sortBy = 'latest',
      page = 1,
      limit = 24,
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
    } else if (excludeDraft !== false) {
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
          : sortBy === 'favorite'
            ? { favoriteCount: 'desc' }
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

    const formatted = results.map(formatSeriesCard);
    const pagination = {
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit),
      hasMore: skip + results.length < totalCount,
      hasNextPage: skip + results.length < totalCount,
    };

    return {
      results: formatted,
      items: formatted,
      pagination: {
        ...pagination,
      },
      filters: {
        keyword: search,
        status,
        updateDay,
        genre,
        sort: sortBy,
        isWaitFree,
        hasFreeEpisode,
        excludeDraft,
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

  async getEpisodeImages(seriesId: string, episodeId: string, userId?: string) {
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

    if (episode.accessType === 'PAID') {
      if (!userId) {
        throw new ForbiddenException('Purchase is required to view this episode.');
      }

      const completedPayment = await this.prisma.payment.findFirst({
        where: {
          episodeId: episode.id,
          userId,
          status: 'COMPLETED',
        },
        select: { id: true },
      });

      if (!completedPayment) {
        throw new ForbiddenException('Purchase is required to view this episode.');
      }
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
