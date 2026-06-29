import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { KtnExchangeRate } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

interface RecordRateInput {
  rateUsd: number;
  rateBrl?: number;
  rateJpy?: number;
  rateKrw?: number;
  source: string;
}

export interface SyncResult {
  rate: KtnExchangeRate;
  isFallback: boolean;
  source: string;
  error?: string;
}

export interface SyncStatus {
  latest: KtnExchangeRate | null;
  ageSeconds: number | null;
  stale: boolean;
  staleAfterSeconds: number;
  cronEnabled: boolean;
}

interface CoinGeckoResponse {
  [coinId: string]: {
    usd?: number;
    brl?: number;
    jpy?: number;
    krw?: number;
  };
}

@Injectable()
export class ExchangeRateService {
  private readonly logger = new Logger(ExchangeRateService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getLatestRate(): Promise<KtnExchangeRate> {
    const rate = await this.prisma.ktnExchangeRate.findFirst({
      orderBy: { capturedAt: 'desc' },
    });

    if (!rate) {
      throw new NotFoundException(
        'Exchange rate data is empty. Run sync or record an initial rate.',
      );
    }

    return rate;
  }

  async recordRate(data: RecordRateInput): Promise<KtnExchangeRate> {
    const rate = await this.prisma.ktnExchangeRate.create({
      data: {
        rateUsd: data.rateUsd,
        rateBrl: data.rateBrl ?? null,
        rateJpy: data.rateJpy ?? null,
        rateKrw: data.rateKrw ?? null,
        source: data.source,
      },
    });

    this.logger.log(
      `Exchange rate recorded: 1 KTN = ${data.rateUsd} USD (${data.source})`,
    );

    return rate;
  }

  async syncLatestRate(): Promise<SyncResult> {
    try {
      const input = await this.fetchCoinGeckoRate();
      const rate = await this.recordRate(input);

      return {
        rate,
        isFallback: false,
        source: input.source,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Exchange rate sync failed: ${message}`);

      const fallback = await this.prisma.ktnExchangeRate.findFirst({
        orderBy: { capturedAt: 'desc' },
      });

      if (!fallback) {
        throw new BadRequestException(
          `Exchange rate sync failed and no fallback rate exists: ${message}`,
        );
      }

      return {
        rate: fallback,
        isFallback: true,
        source: fallback.source,
        error: message,
      };
    }
  }

  async getSyncStatus(): Promise<SyncStatus> {
    const latest = await this.prisma.ktnExchangeRate.findFirst({
      orderBy: { capturedAt: 'desc' },
    });
    const staleAfterSeconds = this.getStaleAfterSeconds();
    const ageSeconds = latest
      ? Math.floor((Date.now() - latest.capturedAt.getTime()) / 1000)
      : null;

    return {
      latest,
      ageSeconds,
      stale: ageSeconds === null || ageSeconds > staleAfterSeconds,
      staleAfterSeconds,
      cronEnabled: this.isCronEnabled(),
    };
  }

  async getRateHistory(limit: number = 30): Promise<KtnExchangeRate[]> {
    return this.prisma.ktnExchangeRate.findMany({
      orderBy: { capturedAt: 'desc' },
      take: limit,
    });
  }

  async getRateAt(timestamp: Date): Promise<KtnExchangeRate | null> {
    return this.prisma.ktnExchangeRate.findFirst({
      where: { capturedAt: { lte: timestamp } },
      orderBy: { capturedAt: 'desc' },
    });
  }

  isCronEnabled(): boolean {
    return process.env.EXCHANGE_RATE_SYNC_ENABLED !== 'false';
  }

  private async fetchCoinGeckoRate(): Promise<RecordRateInput> {
    const coinId = process.env.KTN_COINGECKO_ID ?? 'ktoon';
    const baseUrl =
      process.env.COINGECKO_SIMPLE_PRICE_URL ??
      'https://api.coingecko.com/api/v3/simple/price';
    const url = new URL(baseUrl);
    url.searchParams.set('ids', coinId);
    url.searchParams.set('vs_currencies', 'usd,brl,jpy,krw');

    const response = await this.fetchWithTimeout(url.toString(), {
      headers: {
        accept: 'application/json',
        ...(process.env.COINGECKO_API_KEY
          ? { 'x-cg-demo-api-key': process.env.COINGECKO_API_KEY }
          : {}),
      },
    });

    if (!response.ok) {
      throw new Error(`CoinGecko responded with ${response.status}`);
    }

    const payload = (await response.json()) as CoinGeckoResponse;
    const rates = payload[coinId];

    if (!rates?.usd || rates.usd <= 0) {
      throw new Error(`CoinGecko response does not contain USD rate for ${coinId}`);
    }

    return {
      rateUsd: rates.usd,
      rateBrl: rates.brl,
      rateJpy: rates.jpy,
      rateKrw: rates.krw,
      source: `coingecko:${coinId}`,
    };
  }

  private async fetchWithTimeout(
    url: string,
    init: RequestInit,
  ): Promise<Response> {
    const timeoutMs = Number(process.env.EXCHANGE_RATE_FETCH_TIMEOUT_MS ?? 5000);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      return await fetch(url, {
        ...init,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  private getStaleAfterSeconds(): number {
    return Number(process.env.EXCHANGE_RATE_STALE_AFTER_SECONDS ?? 900);
  }
}
