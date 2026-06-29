import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { TransactionManagerService } from './transaction-manager.service.js';
import { TransactionProducerService } from '../queue/transaction-producer.service.js';
import { CreateTransactionDto, TransactionResponseDto } from './dto/index.js';
import { TransactionStatus } from './enums/index.js';
import { SignatureVerificationGuard } from '../../common/guards/signature-verification.guard.js';
import { SkipSignature } from '../../common/decorators/skip-signature.decorator.js';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { OpsAuditService } from '../ops/ops-audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * TransactionController
 *
 * REST API 엔드포인트 — 트랜잭션 관리.
 *
 * Step 3 업데이트:
 *   - POST /transactions에서 트랜잭션 생성 후 BullMQ 큐에 자동 등록
 *   - GET /transactions/queue/stats — 큐 상태 모니터링 엔드포인트 추가
 *
 * 보호 엔드포인트 (Ed25519 서명 필요):
 *   POST /transactions         — 트랜잭션 생성 + 큐 등록
 *
 * 공개 엔드포인트 (서명 불필요):
 *   GET  /transactions/stats        — DB 집계 통계
 *   GET  /transactions/queue/stats  — BullMQ 큐 상태
 *   GET  /transactions/:id          — ID로 조회
 *   GET  /transactions/wallet/:addr — 지갑 주소로 조회
 */
@Controller('transactions')
@UseGuards(SignatureVerificationGuard)
export class TransactionController {
  private readonly logger = new Logger(TransactionController.name);

  constructor(
    private readonly transactionManager: TransactionManagerService,
    private readonly transactionProducer: TransactionProducerService,
    private readonly opsAudit: OpsAuditService,
    private readonly prisma: PrismaService,
  ) {}

  // ===========================================================================
  // CREATE (보호 — 서명 필요)
  // ===========================================================================

  /**
   * POST /transactions
   *
   * 트랜잭션을 생성하고 BullMQ minting-queue에 자동 등록합니다.
   *
   * 플로우:
   *   1. SignatureVerificationGuard가 서명 검증
   *   2. TransactionManagerService가 DB에 PENDING 상태로 생성
   *   3. TransactionProducerService가 minting-queue에 Job 등록
   *   4. Worker(Consumer)가 비동기로 Job을 처리
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createTransaction(@Body() dto: CreateTransactionDto): Promise<{
    success: boolean;
    data: TransactionResponseDto;
    queued: boolean;
  }> {
    this.logger.log(
      `POST /transactions — wallet=${dto.walletAddress.substring(0, 8)}... type=${dto.type}`,
    );

    // Step 1: DB에 트랜잭션 생성 (PENDING 상태)
    const transaction = await this.transactionManager.createTransaction({
      type: dto.type,
      walletAddress: dto.walletAddress,
      payload: dto.payload,
      maxRetries: dto.maxRetries,
      idempotencyKey: dto.idempotencyKey,
    });

    // Step 2: BullMQ 큐에 Job 등록
    // Idempotency hit인 경우 (기존 트랜잭션 반환) → 이미 큐에 있으므로 중복 등록 방지
    let queued = false;
    if (transaction.status === 'PENDING' && transaction.retryCount === 0) {
      try {
        await this.transactionProducer.enqueue(transaction);
        queued = true;
      } catch (error: unknown) {
        // 큐 등록 실패해도 트랜잭션은 이미 DB에 저장됨
        // Watchdog(Step 4)가 나중에 재등록할 수 있음
        const errMsg =
          error instanceof Error ? error.message : 'Unknown queue error';
        this.logger.error(
          `큐 등록 실패 (트랜잭션은 DB에 저장됨): [${transaction.id}] — ${errMsg}`,
        );
      }
    }

    return {
      success: true,
      data: TransactionResponseDto.fromEntity(transaction),
      queued,
    };
  }

  // ===========================================================================
  // READ (공개 — 서명 불필요)
  // ===========================================================================

  /**
   * GET /transactions/stats
   *
   * DB 기준 상태별 트랜잭션 집계 통계.
   */
  @Get('stats')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async getStats(): Promise<{
    success: boolean;
    data: Record<string, number>;
  }> {
    const stats = await this.transactionManager.getStats();
    return { success: true, data: stats };
  }

  /**
   * GET /transactions/queue/stats
   *
   * BullMQ 큐의 실시간 상태.
   * waiting, active, completed, failed, delayed 카운트를 반환합니다.
   */
  @Get('queue/stats')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async getQueueStats(): Promise<{
    success: boolean;
    data: Record<string, number>;
  }> {
    const queueStats = await this.transactionProducer.getQueueStats();
    return { success: true, data: queueStats };
  }

  @Get('ops/failures')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async getFailedTransactions(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<{
    success: boolean;
    data: TransactionResponseDto[];
  }> {
    const transactions = await this.transactionManager.findByStatuses(
      [TransactionStatus.FAILED, TransactionStatus.RETRYING],
      {
        limit: limit ? parseInt(limit, 10) : 25,
        offset: offset ? parseInt(offset, 10) : 0,
      },
    );

    return {
      success: true,
      data: TransactionResponseDto.fromEntities(transactions),
    };
  }

  @Post(':id/retry')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  async retryTransaction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<{
    success: boolean;
    data: TransactionResponseDto;
    queued: boolean;
  }> {
    const reset = await this.transactionManager.resetToPending(id);

    if (!reset.success) {
      throw new BadRequestException(reset.error ?? 'Transaction cannot be retried.');
    }

    const transaction = await this.transactionManager.findById(id);
    await this.transactionProducer.reenqueue(transaction);
    await this.opsAudit.record({
      actor: user,
      action: 'ops.transaction.retry',
      targetType: 'Transaction',
      targetId: id,
      before: reset,
      after: transaction,
      metadata: { queued: true },
    });

    return {
      success: true,
      data: TransactionResponseDto.fromEntity(transaction),
      queued: true,
    };
  }

  @Get('ops/:id/detail')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async getTransactionOpsDetail(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    const transaction = await this.transactionManager.findById(id);
    const alerts = await this.prisma.opsAlert.findMany({
      where: { source: 'SOLANA_TX', refId: id },
      orderBy: { updatedAt: 'desc' },
    });
    const alertIds = alerts.map((alert) => alert.id);
    const auditLogs = await this.prisma.opsAuditLog.findMany({
      where: {
        OR: [
          { targetType: 'Transaction', targetId: id },
          ...(alertIds.length > 0
            ? [{ targetType: 'OpsAlert', targetId: { in: alertIds } }]
            : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return {
      success: true,
      data: {
        transaction: TransactionResponseDto.fromEntity(transaction),
        alerts,
        auditLogs,
        diagnostics: {
          canRetry: ['FAILED', 'RETRYING', 'PROCESSING'].includes(
            transaction.status,
          ),
          hasTxHash: Boolean(transaction.txHash),
          retriesRemaining: Math.max(
            transaction.maxRetries - transaction.retryCount,
            0,
          ),
          payloadKeys:
            transaction.payload && typeof transaction.payload === 'object'
              ? Object.keys(transaction.payload as Record<string, unknown>)
              : [],
        },
      },
    };
  }

  /**
   * GET /transactions/:id
   */
  @Get(':id')
  @SkipSignature()
  async getTransaction(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<{
    success: boolean;
    data: TransactionResponseDto;
  }> {
    const transaction = await this.transactionManager.findById(id);
    return {
      success: true,
      data: TransactionResponseDto.fromEntity(transaction),
    };
  }

  /**
   * GET /transactions/wallet/:address
   */
  @Get('wallet/:address')
  @SkipSignature()
  async getByWallet(
    @Param('address') address: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<{
    success: boolean;
    data: TransactionResponseDto[];
  }> {
    const transactions = await this.transactionManager.findByWallet(address, {
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
    });

    return {
      success: true,
      data: TransactionResponseDto.fromEntities(transactions),
    };
  }
}
