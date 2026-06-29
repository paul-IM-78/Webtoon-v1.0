import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ArtistDashboardController } from './artist-dashboard.controller.js';
import { ArtistDashboardService } from './artist-dashboard.service.js';
import { ArtistSeriesController } from './artist-series.controller.js';
import { ArtistSeriesService } from './artist-series.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ArtistDashboardController, ArtistSeriesController],
  providers: [ArtistDashboardService, ArtistSeriesService],
})
export class ArtistModule {}
