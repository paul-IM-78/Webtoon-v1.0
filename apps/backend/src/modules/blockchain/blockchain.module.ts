import { Module } from '@nestjs/common';
import { SolanaService } from './solana.service.js';
import { BlockchainVerificationService } from './blockchain-verification.service.js';
import { ConfirmationSchedulerService } from './confirmation-scheduler.service.js';
import { BlockchainController } from './blockchain.controller.js';
import { OpsModule } from '../ops/ops.module.js';

/**
 * BlockchainModule — Step 5: 온체인 최종 확인
 *
 * Solana 블록체인과의 통신 및 트랜잭션 검증을 담당합니다.
 *
 * 구성요소:
 *   - SolanaService: Solana RPC 통신 추상화 (시뮬레이션/실제 모드)
 *   - BlockchainVerificationService: txHash 기반 온체인 검증 로직
 *   - ConfirmationSchedulerService: 주기적 온체인 확인 크론 잡
 *   - BlockchainController: 검증 REST API
 *
 * 의존성:
 *   - PrismaModule (글로벌) — DB 접근
 *   - ConfigModule (글로벌) — 환경 변수 (SOLANA_RPC_URL 등)
 *   - ScheduleModule (글로벌) — @Cron 데코레이터 지원
 */
@Module({
  imports: [OpsModule],
  controllers: [BlockchainController],
  providers: [
    SolanaService,
    BlockchainVerificationService,
    ConfirmationSchedulerService,
  ],
  exports: [SolanaService, BlockchainVerificationService],
})
export class BlockchainModule {}
