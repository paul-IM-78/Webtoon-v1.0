import { Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';
import { PrismaService } from '../prisma/prisma.service.js';
import { SolanaService } from '../blockchain/solana.service.js';
import { ExchangeRateService } from '../exchange-rate/exchange-rate.service.js';

type DependencyStatus = 'ok' | 'degraded' | 'down';

interface DependencyHealth {
  status: DependencyStatus;
  latencyMs: number;
  details?: unknown;
}

export interface HealthReport {
  status: DependencyStatus;
  timestamp: string;
  uptime: number;
  dependencies: {
    database: DependencyHealth;
    redis: DependencyHealth;
    solana: DependencyHealth;
    exchangeRate: DependencyHealth;
  };
}

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly solanaService: SolanaService,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  async getHealthReport(): Promise<HealthReport> {
    const [database, redis, solana, exchangeRate] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkSolana(),
      this.checkExchangeRate(),
    ]);
    const dependencies = { database, redis, solana, exchangeRate };
    const statuses = Object.values(dependencies).map((item) => item.status);
    const status: DependencyStatus = statuses.includes('down')
      ? 'down'
      : statuses.includes('degraded')
        ? 'degraded'
        : 'ok';

    return {
      status,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      dependencies,
    };
  }

  private async checkDatabase(): Promise<DependencyHealth> {
    return this.measure(async () => {
      await this.prisma.$queryRawUnsafe('SELECT 1');
      return { status: 'ok' as const };
    });
  }

  private async checkRedis(): Promise<DependencyHealth> {
    return this.measure(async () => {
      const redis = new Redis({
        host: process.env.REDIS_HOST ?? 'localhost',
        port: Number(process.env.REDIS_PORT ?? 6379),
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 1500,
        commandTimeout: 1500,
      });

      try {
        await redis.connect();
        const pong = await redis.ping();
        return {
          status: pong === 'PONG' ? ('ok' as const) : ('degraded' as const),
          details: { response: pong },
        };
      } finally {
        redis.disconnect();
      }
    });
  }

  private async checkSolana(): Promise<DependencyHealth> {
    return this.measure(async () => {
      const snapshot = await this.solanaService.getHealthSnapshot();
      return {
        status: snapshot.ok ? ('ok' as const) : ('degraded' as const),
        details: snapshot,
      };
    });
  }

  private async checkExchangeRate(): Promise<DependencyHealth> {
    return this.measure(async () => {
      const status = await this.exchangeRateService.getSyncStatus();
      const allowStale =
        process.env.EXCHANGE_RATE_HEALTH_ALLOW_STALE === 'true' &&
        process.env.NODE_ENV !== 'production';
      return {
        status: status.stale && !allowStale ? ('degraded' as const) : ('ok' as const),
        details: { ...status, staleAllowed: allowStale },
      };
    });
  }

  private async measure(
    operation: () => Promise<Omit<DependencyHealth, 'latencyMs'>>,
  ): Promise<DependencyHealth> {
    const startedAt = Date.now();

    try {
      const result = await operation();
      return {
        ...result,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      return {
        status: 'down',
        latencyMs: Date.now() - startedAt,
        details: {
          message: error instanceof Error ? error.message : String(error),
        },
      };
    }
  }
}
