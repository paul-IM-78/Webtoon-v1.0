import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import type { KtnExchangeRate } from '@prisma/client';
import { ExchangeRateService } from './exchange-rate.service.js';

@Controller('exchange-rate')
export class ExchangeRateController {
  constructor(private readonly exchangeRateService: ExchangeRateService) {}

  @Get('latest')
  async getLatestRate(): Promise<{
    success: boolean;
    data: KtnExchangeRate;
  }> {
    const rate = await this.exchangeRateService.getLatestRate();
    return { success: true, data: rate };
  }

  @Get('history')
  async getRateHistory(@Query('limit') limit?: string): Promise<{
    success: boolean;
    data: KtnExchangeRate[];
  }> {
    const parsedLimit = limit ? parseInt(limit, 10) : 30;
    const history = await this.exchangeRateService.getRateHistory(parsedLimit);
    return { success: true, data: history };
  }

  @Get('sync/status')
  async getSyncStatus() {
    const status = await this.exchangeRateService.getSyncStatus();
    return { success: true, data: status };
  }

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  async syncLatestRate() {
    const result = await this.exchangeRateService.syncLatestRate();
    return { success: true, data: result };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async recordRate(
    @Body()
    body: {
      rateUsd: number;
      rateBrl?: number;
      rateJpy?: number;
      rateKrw?: number;
      source: string;
    },
  ): Promise<{
    success: boolean;
    data: KtnExchangeRate;
  }> {
    const rate = await this.exchangeRateService.recordRate(body);
    return { success: true, data: rate };
  }
}
