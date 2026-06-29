import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ExchangeRateService } from './exchange-rate.service.js';

@Injectable()
export class ExchangeRateSyncService {
  private readonly logger = new Logger(ExchangeRateSyncService.name);
  private isRunning = false;

  constructor(private readonly exchangeRateService: ExchangeRateService) {}

  @Cron('*/5 * * * *', {
    name: 'exchange-rate-sync',
  })
  async syncEveryFiveMinutes(): Promise<void> {
    if (!this.exchangeRateService.isCronEnabled()) {
      return;
    }

    if (this.isRunning) {
      this.logger.warn('Previous exchange rate sync is still running; skipping.');
      return;
    }

    this.isRunning = true;

    try {
      const result = await this.exchangeRateService.syncLatestRate();
      this.logger.log(
        `Exchange rate sync completed: source=${result.source} fallback=${result.isFallback}`,
      );
    } catch (error) {
      this.logger.error('Exchange rate sync failed without fallback.', error);
    } finally {
      this.isRunning = false;
    }
  }
}
