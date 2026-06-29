import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';

// 글로벌 모듈
import { PrismaModule } from './modules/prisma/prisma.module.js';
import { SignatureModule } from './modules/signature/signature.module.js';

// 기능 모듈
import { TransactionModule } from './modules/transaction/transaction.module.js';
import { QueueModule } from './modules/queue/queue.module.js';
import { SchedulerModule } from './modules/scheduler/scheduler.module.js';
import { BlockchainModule } from './modules/blockchain/blockchain.module.js';
import { HealthModule } from './modules/health/health.module.js';

// Phase 2: 결제/정산/환율
import { PaymentModule } from './modules/payment/payment.module.js';
import { SettlementModule } from './modules/settlement/settlement.module.js';
import { ExchangeRateModule } from './modules/exchange-rate/exchange-rate.module.js';

// 필터
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { WebtoonModule } from './modules/webtoon/webtoon.module.js';
import { LibraryModule } from './modules/library/library.module.js';
import { WalletAuthModule } from './modules/wallet-auth/wallet-auth.module.js';
import { ArtistModule } from './modules/artist/artist.module.js';
import { AgencyModule } from './modules/agency/agency.module.js';
import { OpsModule } from './modules/ops/ops.module.js';
import { AuthModule } from './common/auth/auth.module.js';
import { MetricsModule } from './common/observability/metrics.module.js';
import { CommentsModule } from './modules/comments/comments.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';

/**
 * AppModule — 루트 애플리케이션 모듈
 *
 * 전체 모듈 오케스트레이션:
 *   - ConfigModule:       환경 변수 관리
 *   - PrismaModule:       PostgreSQL 데이터베이스 (글로벌)
 *   - SignatureModule:    Ed25519 서명 검증 (글로벌)
 *   - TransactionModule:  트랜잭션 라이프사이클 관리
 *   - QueueModule:        BullMQ Producer-Consumer (Step 3)
 *   - SchedulerModule:    Watchdog 크론 잡 (Step 4)
 *   - BlockchainModule:   Solana RPC + 온체인 검증 (Step 5)
 *   - HealthModule:       헬스 체크
 *   - WebtoonModule:      웹툰 콘텐츠 API (Phase 1)
 */
@Module({
  imports: [
    // 환경 변수 설정 (.env 로드)
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),

    // 글로벌 모듈
    AuthModule,
    MetricsModule,
    PrismaModule,
    SignatureModule,

    // 기능 모듈
    TransactionModule,
    QueueModule,
    SchedulerModule,
    BlockchainModule,
    HealthModule,
    WebtoonModule,
    LibraryModule,
    WalletAuthModule,
    ArtistModule,
    AgencyModule,
    OpsModule,
    CommentsModule,
    ReviewsModule,

    // Phase 2: 결제/정산/환율
    PaymentModule,
    SettlementModule,
    ExchangeRateModule,
  ],
  providers: [
    // 글로벌 예외 필터
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
