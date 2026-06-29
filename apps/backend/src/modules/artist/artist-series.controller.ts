import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import { ArtistSeriesService } from './artist-series.service.js';
import {
  CreateArtistSeriesDto,
  UpdateArtistSeriesDto,
} from './dto/artist-series.dto.js';

@Controller('artist/series')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ARTIST')
export class ArtistSeriesController {
  constructor(private readonly artistSeriesService: ArtistSeriesService) {}

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.artistSeriesService.list(user);
    return { success: true, data };
  }

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateArtistSeriesDto,
  ) {
    const data = await this.artistSeriesService.create(user, body);
    return { success: true, data };
  }

  @Get(':seriesId')
  async getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
  ) {
    const data = await this.artistSeriesService.getOne(user, seriesId);
    return { success: true, data };
  }

  @Patch(':seriesId')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
    @Body() body: UpdateArtistSeriesDto,
  ) {
    const data = await this.artistSeriesService.update(user, seriesId, body);
    return { success: true, data };
  }
}
