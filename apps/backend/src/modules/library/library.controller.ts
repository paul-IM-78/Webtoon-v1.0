import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { LibraryService } from './library.service.js';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';

@Controller('library')
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  @Get('summary/me')
  @UseGuards(AuthGuard)
  async getMySummary(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.libraryService.getSummary(user.id);
    return { success: true, data };
  }

  @Get('summary/:userId')
  async getSummary(@Param('userId') userId: string) {
    const data = await this.libraryService.getSummary(userId);
    return { success: true, data };
  }

  @Get('favorites/me')
  @UseGuards(AuthGuard)
  async getMyFavorites(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.libraryService.getFavorites(user.id);
    return { success: true, data };
  }

  @Get('favorites/:userId')
  async getFavorites(@Param('userId') userId: string) {
    const data = await this.libraryService.getFavorites(userId);
    return { success: true, data };
  }

  @Post('favorites/me/:seriesId')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async addMyFavorite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
  ) {
    const data = await this.libraryService.addFavorite(user.id, seriesId);
    return { success: true, data };
  }

  @Post('favorites/:userId/:seriesId')
  @HttpCode(HttpStatus.CREATED)
  async addFavorite(
    @Param('userId') userId: string,
    @Param('seriesId') seriesId: string,
  ) {
    const data = await this.libraryService.addFavorite(userId, seriesId);
    return { success: true, data };
  }

  @Delete('favorites/me/:seriesId')
  @UseGuards(AuthGuard)
  async removeMyFavorite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
  ) {
    const data = await this.libraryService.removeFavorite(user.id, seriesId);
    return { success: true, data };
  }

  @Delete('favorites/:userId/:seriesId')
  async removeFavorite(
    @Param('userId') userId: string,
    @Param('seriesId') seriesId: string,
  ) {
    const data = await this.libraryService.removeFavorite(userId, seriesId);
    return { success: true, data };
  }

  @Get('purchases/me')
  @UseGuards(AuthGuard)
  async getMyPurchasedEpisodes(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.libraryService.getPurchasedEpisodes(user.id);
    return { success: true, data };
  }

  @Get('recommendations/me')
  @UseGuards(AuthGuard)
  async getMyRecommendations(
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit') limit?: string,
  ) {
    const data = await this.libraryService.getRecommendations(
      user.id,
      limit ? parseInt(limit, 10) : undefined,
    );
    return { success: true, data };
  }

  @Get('purchases/:userId')
  async getPurchasedEpisodes(@Param('userId') userId: string) {
    const data = await this.libraryService.getPurchasedEpisodes(userId);
    return { success: true, data };
  }

  @Get('history/me')
  @UseGuards(AuthGuard)
  async getMyReadHistory(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.libraryService.getReadHistory(user.id);
    return { success: true, data };
  }

  @Get('history/:userId')
  async getReadHistory(@Param('userId') userId: string) {
    const data = await this.libraryService.getReadHistory(userId);
    return { success: true, data };
  }
}
