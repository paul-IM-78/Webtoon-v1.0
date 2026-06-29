import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TRANSACTION_DEFAULTS } from '../../common/constants/state-machine.constants.js';
import { TransactionProducerService } from './transaction-producer.service.js';
import { TransactionProcessorService } from './transaction-processor.service.js';
import { TransactionModule } from '../transaction/transaction.module.js';
import { BlockchainModule } from '../blockchain/blockchain.module.js';
import { OpsModule } from '../ops/ops.module.js';

/**
 * QueueModule
 *
 * BullMQ 기반 Producer-Consumer 패턴을 구성하는 모듈.
 *
 * 구성요소:
 *   1. BullModule.forRootAsync  — Redis 연결 설정 (전역)
 *   2. BullModule.registerQueue — minting-queue 등록
 *   3. TransactionProducerService — Job 생성 (Producer)
 *   4. TransactionProcessorService — Job 처리 (Consumer/Worker)
 *
 * 순환 참조 처리:
 *   QueueModule ↔ TransactionModule 간 forwardRef 사용
 */
@Module({
  imports: [
    // Redis 연결 설정
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST', 'localhost'),
          port: config.get<number>('REDIS_PORT', 6379),
          maxRetriesPerRequest: null,
        },
      }),
    }),

    // minting-queue 등록 + 기본 Job 옵션
    BullModule.registerQueue({
      name: TRANSACTION_DEFAULTS.MINTING_QUEUE_NAME,
      defaultJobOptions: {
        attempts: TRANSACTION_DEFAULTS.BULLMQ_JOB_ATTEMPTS,
        backoff: {
          type: 'exponential',
          delay: TRANSACTION_DEFAULTS.BACKOFF_INITIAL_DELAY_MS,
        },
        removeOnComplete: { count: 1000, age: 60 * 60 * 24 },
        removeOnFail: { count: 5000, age: 60 * 60 * 24 * 7 },
      },
    }),

    // TransactionManagerService 접근 (순환 참조 처리)
    forwardRef(() => TransactionModule),

    // SolanaService 접근 (블록체인 실행)
    BlockchainModule,
    OpsModule,
  ],
  providers: [TransactionProducerService, TransactionProcessorService],
  exports: [TransactionProducerService],
})
export class QueueModule {}
