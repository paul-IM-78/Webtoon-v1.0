import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Series, ArtistGroup, Genre, Prisma, SeriesStatus } from '@prisma/client';

type SeriesWithRelations = Series & {
  artistGroup: ArtistGroup | null;
  genres: Genre[];
};

/** 검색/필터링 파라미터 */
interface SearchParams {
  search?: string;
  genre?: string;
  status?: SeriesStatus;
  sortBy?: 'latest' | 'popular' | 'rating';
  page?: number;
  limit?: number;
}

@Injectable()
export class WebtoonService {
  constructor(private readonly prisma: PrismaService) {}

  // ===========================================================================
  // 검색 및 필터링
  // ===========================================================================

  /**
   * 작품을 검색하고 필터링합니다.
   *
   * @param params.search  - 제목/작가명 검색어 (부분 일치, 대소문자 무시)
   * @param params.genre   - 장르명 필터
   * @param params.status  - 연재 상태 필터 (ONGOING, COMPLETED 등)
   * @param params.sortBy  - 정렬 기준 (latest, popular, rating)
   * @param params.page    - 페이지 번호 (1부터 시작, 기본 1)
   * @param params.limit   - 페이지당 항목 수 (기본 20)
   */
  async searchWebtoons(params: SearchParams = {}) {
    const {
      search,
      genre,
      status,
      sortBy = 'latest',
      page = 1,
      limit = 20,
    } = params;

    // 1. 동적 WHERE 절 구성
    const where: Prisma.SeriesWhereInput = {};

    if (search && search.trim()) {
      const keyword = search.trim();
      where.OR = [
        { title: { contains: keyword, mode: 'insensitive' } },
        { artistGroup: { name: { contains: keyword, mode: 'insensitive' } } },
        { description: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    if (genre) {
      where.genres = { some: { name: genre } };
    }

    if (status) {
      where.status = status;
    }

    // 2. 정렬 기준
    let orderBy: Prisma.SeriesOrderByWithRelationInput;
    switch (sortBy) {
      case 'popular':
        // views 데이터가 description에 포함되어 있으므로 createdAt 대체
        orderBy = { createdAt: 'asc' };
        break;
      case 'rating':
        orderBy = { createdAt: 'desc' };
        break;
      case 'latest':
      default:
        orderBy = { createdAt: 'desc' };
        break;
    }

    // 3. 전체 개수 조회 (페이지네이션용)
    const totalCount = await this.prisma.series.count({ where });

    // 4. 검색 결과 조회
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

    const formatSeries = (s: SeriesWithRelations) => ({
      id: s.id,
      title: s.title,
      author: s.artistGroup?.name || 'Unknown',
      thumbnail: s.coverImageUrl,
      genre: s.genres[0]?.name || '판타지',
      genres: s.genres.map((g) => g.name),
      status: s.status,
      views:
        (s.description || '').match(/조회수: ([\d.BKM]+)/)?.[1] || '0',
      rating:
        Number((s.description || '').match(/평점: ([\d.]+)/)?.[1]) || 0,
    });

    return {
      results: results.map(formatSeries),
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasMore: skip + results.length < totalCount,
      },
    };
  }

  /**
   * 전체 장르 목록을 반환합니다.
   */
  async getGenres(): Promise<Genre[]> {
    return this.prisma.genre.findMany({
      orderBy: { name: 'asc' },
    });
  }

  // ===========================================================================
  // 기존 메서드 (하위 호환)
  // ===========================================================================

  async getWebtoons() {
    // 1. Get Ranking (Order by ID/views in a real scenario)
    const ranking = await this.prisma.series.findMany({
      take: 10,
      include: {
        artistGroup: true,
        genres: true,
      },
      orderBy: {
        id: 'asc',
      },
    });

    // 2. Get Curation (Random or specific genre)
    const curation = await this.prisma.series.findMany({
      take: 5,
      skip: 2, // just to show different data
      include: {
        artistGroup: true,
        genres: true,
      },
    });

    const formatSeries = (s: SeriesWithRelations) => ({
      id: s.id,
      title: s.title,
      author: s.artistGroup?.name || 'Unknown',
      thumbnail: s.coverImageUrl,
      genre: s.genres[0]?.name || '판타지',
      views: (s.description || '').match(/조회수: ([\d.BKM]+)/)?.[1] || '1.2B',
      rating: Number((s.description || '').match(/평점: ([\d.]+)/)?.[1]) || 9.8,
    });

    return {
      ranking: ranking.map(formatSeries),
      curation: curation.map(formatSeries),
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

    const description = series.description || '';

    return {
      webtoon: {
        id: series.id,
        title: series.title,
        author: series.artistGroup?.name || 'Unknown',
        studio: series.artistGroup?.name || 'K-TOON',
        genre: series.genres.map((genre) => genre.name),
        rating: Number(description.match(/평점: ([\d.]+)/)?.[1]) || 0,
        totalViews: description.match(/조회수: ([\d.BKM]+)/)?.[1] || '0',
        totalLikes: '0',
        subscribers: '0',
        synopsis: description,
        poster: series.coverImageUrl || '',
        banner: series.coverImageUrl || '',
        status:
          series.status === 'COMPLETED'
            ? '완결'
            : series.status === 'HIATUS'
              ? '휴재'
              : '연재중',
        schedule: '업데이트 예정',
      },
      episodes: series.episodes.map((episode) => ({
        id: episode.id,
        number: episode.episodeNumber,
        title: episode.title,
        thumbnail: series.coverImageUrl || '',
        date: episode.publishedAt
          ? episode.publishedAt.toISOString().slice(0, 10)
          : episode.createdAt.toISOString().slice(0, 10),
        isFree: episode.accessType === 'FREE',
        priceKtn: Number(episode.priceKtn ?? 0),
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

    const history = await this.prisma.readHistory.upsert({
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

    return history;
  }
}
