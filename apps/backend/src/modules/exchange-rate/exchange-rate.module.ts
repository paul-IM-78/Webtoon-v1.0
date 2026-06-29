import { Module } from '@nestjs/common';
import { ExchangeRateController } from './exchange-rate.controller.js';
import { ExchangeRateService } from './exchange-rate.service.js';
import { ExchangeRateSyncService } from './exchange-rate-sync.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [ExchangeRateController],
  providers: [ExchangeRateService, ExchangeRateSyncService],
  exports: [ExchangeRateService],
})
export class ExchangeRateModule {}
