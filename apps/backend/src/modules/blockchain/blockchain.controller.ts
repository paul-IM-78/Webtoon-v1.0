import {
  Controller,
  Get,
  Post,
  Param,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { BlockchainVerificationService } from './blockchain-verification.service.js';
import { ConfirmationSchedulerService } from './confirmation-scheduler.service.js';
import { SkipSignature } from '../../common/decorators/skip-signature.decorator.js';
import type { VerificationResult } from './interfaces/blockchain.interfaces.js';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { OpsAuditService } from '../ops/ops-audit.service.js';

/**
 * BlockchainController — 온체인 검증 REST API
 *
 * 엔드포인트:
 *   GET  /blockchain/verify/:id          — 단건 온체인 검증
 *   POST /blockchain/verify/batch        — 배치 검증 수동 트리거
 *   GET  /blockchain/verification/stats  — 검증 통계
 */
@Controller('blockchain')
export class BlockchainController {
  private readonly logger = new Logger(BlockchainController.name);

  constructor(
    private readonly verificationService: BlockchainVerificationService,
    private readonly confirmationScheduler: ConfirmationSchedulerService,
    private readonly opsAudit: OpsAuditService,
  ) {}

  /**
   * GET /blockchain/verify/:id
   *
   * 특정 트랜잭션의 온체인 상태를 조회하고 검증합니다.
   * txHash가 있는 경우 Solana RPC를 통해 실시간 확인합니다.
   */
  @Get('verify/:id')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async verifyTransaction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<{
    success: boolean;
    data: VerificationResult;
  }> {
    this.logger.log(`GET /blockchain/verify/${id}`);

    const result = await this.verificationService.verifyTransaction(id);
    await this.opsAudit.record({
      actor: user,
      action: 'ops.transaction.manual_verify',
      targetType: 'Transaction',
      targetId: id,
      after: result,
    });

    return {
      success: true,
      data: result,
    };
  }

  /**
   * POST /blockchain/verify/batch
   *
   * 미검증 SUCCESS 트랜잭션을 배치로 온체인 검증합니다.
   * ConfirmationScheduler의 크론 잡을 수동으로 즉시 실행합니다.
   */
  @Post('verify/batch')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  async triggerBatchVerification(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{
    success: boolean;
    data: {
      scanned: number;
      verified: number;
      failed: number;
      pending: number;
    };
  }> {
    this.logger.log('POST /blockchain/verify/batch — 수동 배치 검증');

    const result = await this.confirmationScheduler.triggerManualVerification();
    await this.opsAudit.record({
      actor: user,
      action: 'ops.blockchain.batch_verify',
      targetType: 'BlockchainVerification',
      targetId: 'batch',
      after: result,
    });

    return {
      success: true,
      data: result,
    };
  }

  /**
   * GET /blockchain/verification/stats
   *
   * 온체인 검증 통계를 반환합니다.
   *   - totalSuccess: SUCCESS 상태 총 트랜잭션 수
   *   - verified: 온체인 검증 완료 수
   *   - unverified: 미검증 수
   *   - verificationRate: 검증 비율 (%)
   */
  @Get('verification/stats')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async getVerificationStats(): Promise<{
    success: boolean;
    data: {
      totalSuccess: number;
      verified: number;
      unverified: number;
      verificationRate: string;
    };
  }> {
    const stats = await this.verificationService.getVerificationStats();

    return {
      success: true,
      data: stats,
    };
  }
}
