import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { WebtoonService } from './webtoon.service.js';
import type { SeriesStatus, UpdateDay } from '@prisma/client';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { AuthTokenService } from '../../common/auth/auth-token.service.js';

const rankingTypes = ['popular', 'favorite', 'rating', 'new', 'paid'] as const;
type RankingType = (typeof rankingTypes)[number];
const searchStatuses = ['ONGOING', 'COMPLETED', 'HIATUS'] as const;
const updateDays = [
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
  'IRREGULAR',
] as const;
const searchSorts = ['latest', 'popular', 'rating', 'new', 'favorite'] as const;
type SearchSort = (typeof searchSorts)[number];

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

function parseBoolean(value: string | undefined, name: string): boolean | undefined {
  if (value === undefined || value === '') return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new BadRequestException(`${name} must be true or false.`);
}

function parseSearchPage(value: string | undefined): number {
  if (!value) return 1;

  const page = Number(value);
  if (!Number.isInteger(page) || page < 1) {
    throw new BadRequestException('page must be an integer greater than or equal to 1.');
  }

  return page;
}

function parseSearchLimit(value: string | undefined): number {
  if (!value) return 24;

  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new BadRequestException('limit must be an integer between 1 and 50.');
  }

  return limit;
}

function parseSearchStatus(value: string | undefined): SeriesStatus | undefined {
  if (!value) return undefined;
  if (searchStatuses.includes(value as (typeof searchStatuses)[number])) {
    return value as SeriesStatus;
  }

  throw new BadRequestException(`Unsupported status: ${value}`);
}

function parseUpdateDay(value: string | undefined): UpdateDay | undefined {
  if (!value) return undefined;
  if (updateDays.includes(value as (typeof updateDays)[number])) {
    return value as UpdateDay;
  }

  throw new BadRequestException(`Unsupported updateDay: ${value}`);
}

function parseSearchSort(
  sortBy: string | undefined,
  sort: string | undefined,
): SearchSort {
  const value = sortBy ?? sort ?? 'latest';
  if (searchSorts.includes(value as SearchSort)) return value as SearchSort;

  throw new BadRequestException(`Unsupported sort: ${value}`);
}

@Controller('webtoons')
export class WebtoonController {
  constructor(
    private readonly webtoonService: WebtoonService,
    private readonly authTokenService: AuthTokenService,
  ) {}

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
    @Query('keyword') keyword?: string,
    @Query('genre') genre?: string,
    @Query('status') status?: string,
    @Query('updateDay') updateDay?: string,
    @Query('isFeatured') isFeatured?: string,
    @Query('isWaitFree') isWaitFree?: string,
    @Query('hasFreeEpisode') hasFreeEpisode?: string,
    @Query('excludeDraft') excludeDraft?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sort') sort?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.webtoonService.searchWebtoons({
      search: keyword ?? search,
      genre,
      status: parseSearchStatus(status),
      updateDay: parseUpdateDay(updateDay),
      isFeatured: parseBoolean(isFeatured, 'isFeatured'),
      isWaitFree: parseBoolean(isWaitFree, 'isWaitFree'),
      hasFreeEpisode: parseBoolean(hasFreeEpisode, 'hasFreeEpisode'),
      excludeDraft: parseBoolean(excludeDraft, 'excludeDraft') ?? true,
      sortBy: parseSearchSort(sortBy, sort),
      page: parseSearchPage(page),
      limit: parseSearchLimit(limit),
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
    @Req() request?: Request,
  ) {
    return this.webtoonService.getEpisodeImages(
      seriesId,
      episodeId,
      this.getOptionalUser(request)?.id,
    );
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

  private getOptionalUser(request: Request | undefined) {
    const authHeader = request?.header('authorization');
    if (!authHeader?.startsWith('Bearer ')) return null;

    try {
      return this.authTokenService.verify(authHeader.slice(7).trim());
    } catch {
      return null;
    }
  }
}
