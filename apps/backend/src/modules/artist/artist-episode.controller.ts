import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { mkdirSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import { ArtistEpisodeService } from './artist-episode.service.js';
import {
  CreateArtistEpisodeDto,
  CreateEpisodeUploadIntentDto,
  ReplaceArtistEpisodeImagesDto,
  RegisterEpisodeUploadedImageDto,
  RequestPublicationDto,
  UpdateArtistEpisodeDto,
} from './dto/artist-episode.dto.js';

const episodeUploadsDir = resolve(process.cwd(), process.env.UPLOADS_DIR ?? 'uploads', 'episodes');
mkdirSync(episodeUploadsDir, { recursive: true });

type UploadedEpisodeFile = {
  filename: string;
  originalname: string;
  mimetype: string;
  size: number;
  path: string;
};

@Controller('artist/series/:seriesId')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ARTIST')
export class ArtistEpisodeController {
  constructor(private readonly artistEpisodeService: ArtistEpisodeService) {}

  @Get('episodes')
  async listEpisodes(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
  ) {
    const data = await this.artistEpisodeService.listEpisodes(user, seriesId);
    return { success: true, data };
  }

  @Post('episodes')
  async createEpisode(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
    @Body() body: CreateArtistEpisodeDto,
  ) {
    const data = await this.artistEpisodeService.createEpisode(user, seriesId, body);
    return { success: true, data };
  }

  @Get('episodes/:episodeId')
  async getEpisode(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
    @Param('episodeId') episodeId: string,
  ) {
    const data = await this.artistEpisodeService.getEpisode(user, seriesId, episodeId);
    return { success: true, data };
  }

  @Patch('episodes/:episodeId')
  async updateEpisode(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
    @Param('episodeId') episodeId: string,
    @Body() body: UpdateArtistEpisodeDto,
  ) {
    const data = await this.artistEpisodeService.updateEpisode(user, seriesId, episodeId, body);
    return { success: true, data };
  }

  @Patch('episodes/:episodeId/images')
  async replaceImages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
    @Param('episodeId') episodeId: string,
    @Body() body: ReplaceArtistEpisodeImagesDto,
  ) {
    const data = await this.artistEpisodeService.replaceEpisodeImages(
      user,
      seriesId,
      episodeId,
      body.images,
    );
    return { success: true, data };
  }

  @Post('episodes/:episodeId/images/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      dest: episodeUploadsDir,
      limits: { fileSize: 12 * 1024 * 1024 },
    }),
  )
  async uploadImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
    @Param('episodeId') episodeId: string,
    @UploadedFile() file?: UploadedEpisodeFile,
  ) {
    if (!file) {
      throw new BadRequestException('Image file is required.');
    }

    if (!file.mimetype.startsWith('image/')) {
      try {
        unlinkSync(file.path);
      } catch {
        // Best-effort cleanup only.
      }
      throw new BadRequestException('Only image uploads are allowed.');
    }

    const data = await this.artistEpisodeService.appendUploadedEpisodeImage(
      user,
      seriesId,
      episodeId,
      {
        filename: file.filename,
        originalName: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
      },
    );
    return { success: true, data };
  }

  @Post('episodes/:episodeId/images/upload-intents')
  async createUploadIntent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
    @Param('episodeId') episodeId: string,
    @Body() body: CreateEpisodeUploadIntentDto,
  ) {
    const data = await this.artistEpisodeService.createEpisodeUploadIntent(
      user,
      seriesId,
      episodeId,
      body,
    );
    return { success: true, data };
  }

  @Post('episodes/:episodeId/images/register')
  async registerUploadedImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
    @Param('episodeId') episodeId: string,
    @Body() body: RegisterEpisodeUploadedImageDto,
  ) {
    const data = await this.artistEpisodeService.registerUploadedEpisodeImage(
      user,
      seriesId,
      episodeId,
      body,
    );
    return { success: true, data };
  }

  @Get('readiness')
  async getReadiness(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
  ) {
    const data = await this.artistEpisodeService.getPublicationReadiness(user, seriesId);
    return { success: true, data };
  }

  @Post('publication-requests')
  async requestPublication(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seriesId') seriesId: string,
    @Body() body: RequestPublicationDto,
  ) {
    const data = await this.artistEpisodeService.requestPublication(user, seriesId, body);
    return { success: true, data };
  }
}
