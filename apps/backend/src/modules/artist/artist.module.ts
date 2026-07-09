import { Module } from '@nestjs/common';
import { OpsModule } from '../ops/ops.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ArtistDashboardController } from './artist-dashboard.controller.js';
import { ArtistDashboardService } from './artist-dashboard.service.js';
import { AdminPublicationController } from './admin-publication.controller.js';
import { AdminPublicationService } from './admin-publication.service.js';
import { ArtistEpisodeController } from './artist-episode.controller.js';
import { ArtistEpisodeService } from './artist-episode.service.js';
import { ArtistSeriesController } from './artist-series.controller.js';
import { ArtistSeriesService } from './artist-series.service.js';

@Module({
  imports: [PrismaModule, OpsModule],
  controllers: [
    ArtistDashboardController,
    ArtistSeriesController,
    ArtistEpisodeController,
    AdminPublicationController,
  ],
  providers: [
    ArtistDashboardService,
    ArtistSeriesService,
    ArtistEpisodeService,
    AdminPublicationService,
  ],
})
export class ArtistModule {}
