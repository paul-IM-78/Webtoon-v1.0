import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { ReviewsService } from './reviews.service.js';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { AuthTokenService } from '../../common/auth/auth-token.service.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';

function parseNumber(value: string | undefined) {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : undefined;
}

function parseReviewSort(value: string | undefined) {
  if (
    value === 'popular' ||
    value === 'ratingHigh' ||
    value === 'ratingLow'
  ) {
    return value;
  }

  return 'latest';
}

@Controller()
export class ReviewsController {
  constructor(
    private readonly reviewsService: ReviewsService,
    private readonly authTokenService: AuthTokenService,
  ) {}

  @Get('series/:seriesId/reviews')
  async listReviews(
    @Param('seriesId') seriesId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sort') sort?: string,
    @Req() request?: Request,
  ) {
    return this.reviewsService.listSeriesReviews({
      seriesId,
      page: parseNumber(page),
      limit: parseNumber(limit),
      sort: parseReviewSort(sort),
      viewer: this.getOptionalUser(request),
    });
  }

  @Get('series/:seriesId/reviews/me')
  @UseGuards(AuthGuard)
  async getMyReview(
    @Param('seriesId') seriesId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.getMySeriesReview(seriesId, user);
  }

  @Post('series/:seriesId/reviews')
  @UseGuards(AuthGuard)
  async createReview(
    @Param('seriesId') seriesId: string,
    @Body('rating') rating: unknown,
    @Body('content') content: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.createSeriesReview(
      seriesId,
      user,
      rating,
      content,
    );
  }

  @Patch('reviews/:reviewId')
  @UseGuards(AuthGuard)
  async updateReview(
    @Param('reviewId') reviewId: string,
    @Body('rating') rating: unknown,
    @Body('content') content: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.updateReview(reviewId, user, rating, content);
  }

  @Delete('reviews/:reviewId')
  @UseGuards(AuthGuard)
  async deleteReview(
    @Param('reviewId') reviewId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.deleteReview(reviewId, user);
  }

  @Post('reviews/:reviewId/like')
  @UseGuards(AuthGuard)
  async likeReview(
    @Param('reviewId') reviewId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.likeReview(reviewId, user);
  }

  @Delete('reviews/:reviewId/like')
  @UseGuards(AuthGuard)
  async unlikeReview(
    @Param('reviewId') reviewId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.unlikeReview(reviewId, user);
  }

  @Patch('reviews/:reviewId/hide')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async hideReview(
    @Param('reviewId') reviewId: string,
    @Body('isHidden') isHidden: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.setReviewHidden(reviewId, user, isHidden);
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
