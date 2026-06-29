import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

/**
 * PrismaService
 *
 * Wraps PrismaClient as a NestJS injectable service.
 * Uses Prisma v7 driver adapter pattern with @prisma/adapter-pg.
 *
 * Features:
 *   - Automatic connection management via pg.Pool
 *   - Graceful shutdown support (disconnect pool on destroy)
 *   - Configurable via DATABASE_URL environment variable
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: pg.Pool;

  constructor() {
    const connectionString =
      process.env.DATABASE_URL ??
      'postgresql://txadmin:txadmin_secret@localhost:5432/web3_tx_manager?schema=public';

    const pool = new pg.Pool({ connectionString });
    const adapter = new PrismaPg(pool);

    super({ adapter });
    this.pool = pool;
  }

  async onModuleInit(): Promise<void> {
    this.logger.log(
      'Connecting to PostgreSQL database via PrismaPg adapter...',
    );
    // PrismaClient with adapter connects lazily on first query.
    // We force a connection check here.
    try {
      await this.$queryRawUnsafe('SELECT 1');
      this.logger.log('Successfully connected to PostgreSQL database');
    } catch (error) {
      this.logger.error('Failed to connect to PostgreSQL database', error);
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.logger.log('Disconnecting from PostgreSQL database...');
    await this.$disconnect();
    await this.pool.end();
    this.logger.log('Disconnected from PostgreSQL database');
  }
}
