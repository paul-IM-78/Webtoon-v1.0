import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ArtistDashboardController } from './artist-dashboard.controller.js';
import { ArtistDashboardService } from './artist-dashboard.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ArtistDashboardController],
  providers: [ArtistDashboardService],
})
export class ArtistModule {}
