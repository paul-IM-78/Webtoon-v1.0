import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { WebtoonService } from './webtoon.service.js';
import type { SeriesStatus, UpdateDay } from '@prisma/client';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';

const rankingTypes = ['popular', 'favorite', 'rating', 'new', 'paid'] as const;
type RankingType = (typeof rankingTypes)[number];

function parseRankingType(value: string | undefined): RankingType {
  if (!value) return 'popular';
  if (rankingTypes.includes(value as RankingType)) return value as RankingType;
  throw new BadRequestException(`Unsupported ranking type: ${value}`);
}

function parseRankingLimit(value: string | undefined): number {
  if (!value) return 10;

  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new BadRequestException('limit must be an integer between 1 and 50.');
  }

  return limit;
}

@Controller('webtoons')
export class WebtoonController {
  constructor(private readonly webtoonService: WebtoonService) {}

  // ===========================================================================
  // 검색 및 필터링 엔드포인트
  // ===========================================================================

  /**
   * 작품 검색 및 필터링
   *
   * @example GET /api/v1/webtoons/search?search=전사&genre=판타지&status=ONGOING&sortBy=latest&page=1&limit=20
   */
  @Get('search')
  async searchWebtoons(
    @Query('search') search?: string,
    @Query('genre') genre?: string,
    @Query('status') status?: SeriesStatus,
    @Query('updateDay') updateDay?: UpdateDay,
    @Query('isFeatured') isFeatured?: string,
    @Query('isWaitFree') isWaitFree?: string,
    @Query('hasFreeEpisode') hasFreeEpisode?: string,
    @Query('excludeDraft') excludeDraft?: string,
    @Query('sortBy') sortBy?: 'latest' | 'popular' | 'rating' | 'new',
    @Query('sort') sort?: 'latest' | 'popular' | 'rating' | 'new',
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.webtoonService.searchWebtoons({
      search,
      genre,
      status,
      updateDay,
      isFeatured: isFeatured === undefined ? undefined : isFeatured === 'true',
      isWaitFree: isWaitFree === undefined ? undefined : isWaitFree === 'true',
      hasFreeEpisode: hasFreeEpisode === 'true',
      excludeDraft: excludeDraft === 'true',
      sortBy: sortBy ?? sort,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  /**
   * 전체 장르 목록 조회
   *
   * @example GET /api/v1/webtoons/genres
   */
  @Get('genres')
  async getGenres() {
    return this.webtoonService.getGenres();
  }

  @Get('ranking')
  async getRanking(
    @Query('type') type?: string,
    @Query('period') period?: string,
    @Query('limit') limit?: string,
  ) {
    if (period !== undefined && period !== 'all') {
      throw new BadRequestException('Only period=all is currently supported.');
    }

    return this.webtoonService.getRanking({
      type: parseRankingType(type),
      period: 'all',
      limit: parseRankingLimit(limit),
    });
  }

  // ===========================================================================
  // 기존 엔드포인트 (하위 호환)
  // ===========================================================================

  @Get()
  async getWebtoons() {
    return this.webtoonService.getWebtoons();
  }

  @Get(':seriesId')
  async getWebtoonDetail(@Param('seriesId') seriesId: string) {
    return this.webtoonService.getWebtoonDetail(seriesId);
  }

  @Get(':seriesId/episodes/:episodeId')
  async getEpisode(
    @Param('seriesId') seriesId: string,
    @Param('episodeId') episodeId: string,
  ) {
    return this.webtoonService.getEpisodeImages(seriesId, episodeId);
  }

  @Post('history')
  async saveHistory(
    @Body('userId') userId: string,
    @Body('episodeId') episodeId: string,
    @Body('scrollPosition') scrollPosition: number,
  ) {
    return this.webtoonService.saveReadHistory(
      userId,
      episodeId,
      scrollPosition,
    );
  }

  @Post('history/me')
  @UseGuards(AuthGuard)
  async saveMyHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Body('episodeId') episodeId: string,
    @Body('scrollPosition') scrollPosition: number,
  ) {
    return this.webtoonService.saveReadHistory(
      user.id,
      episodeId,
      scrollPosition,
    );
  }
}
