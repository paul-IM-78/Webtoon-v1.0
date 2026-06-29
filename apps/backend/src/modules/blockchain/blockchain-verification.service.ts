import { Injectable, Logger } from '@nestjs/common';
import { SolanaService } from './solana.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  VerificationResult,
  UnverifiedTransactionQuery,
} from './interfaces/blockchain.interfaces.js';
import { TransactionStatus } from '@prisma/client';

/**
 * BlockchainVerificationService — 온체인 최종 확인 서비스
 *
 * ========================================================================
 *  왜 온체인 확인이 필요한가?
 * ========================================================================
 *
 *  Worker(Step 3)가 SUCCESS + txHash를 저장했더라도,
 *  그것은 "Solana 네트워크에 전송되고 confirmed 응답을 받았다"는 의미일 뿐
 *  다음 시나리오에서 실제로는 실패일 수 있습니다:
 *
 *  1. 포크(Fork): confirmed 후 블록이 롤백됨
 *  2. RPC 오답: RPC 노드가 잘못된 성공 응답을 반환
 *  3. 부분 장애: 트랜잭션이 전송되었지만 체인에 포함 안 됨
 *  4. 이중 실행: 동일 txHash로 두 번 기록됨
 *
 *  따라서 독립적으로 온체인에서 txHash의 최종 상태를 재검증합니다.
 *
 * ========================================================================
 *  검증 플로우
 * ========================================================================
 *
 *  1. DB에서 onchainVerified=false AND status=SUCCESS 인 트랜잭션 조회
 *  2. 각 txHash에 대해 Solana RPC로 상태 확인
 *  3. confirmed/finalized → DB에 검증 완료 기록:
 *     - onchainVerified = true
 *     - blockSlot = 슬롯 번호
 *     - confirmedAt = 현재 시각
 *  4. 존재하지 않거나 실패한 경우:
 *     - lastError에 검증 실패 사유 기록
 *     - 상태를 FAILED로 전이 (온체인에서 실제로 실패한 것이므로)
 */
@Injectable()
export class BlockchainVerificationService {
  private readonly logger = new Logger(BlockchainVerificationService.name);

  constructor(
    private readonly solanaService: SolanaService,
    private readonly prisma: PrismaService,
  ) {}

  // ===========================================================================
  // 단건 검증
  // ===========================================================================

  /**
   * 단일 트랜잭션의 온체인 상태를 검증합니다.
   *
   * @param transactionId - DB 트랜잭션 UUID
   * @returns 검증 결과
   */
  async verifyTransaction(transactionId: string): Promise<VerificationResult> {
    const transaction = await this.prisma.transaction.findUnique({
      where: { id: transactionId },
    });

    if (!transaction) {
      return {
        transactionId,
        txHash: '',
        verified: false,
        confirmationStatus: null,
        blockSlot: null,
        blockTime: null,
        error: 'Transaction not found in database',
        verifiedAt: new Date().toISOString(),
      };
    }

    if (!transaction.txHash) {
      return {
        transactionId,
        txHash: '',
        verified: false,
        confirmationStatus: null,
        blockSlot: null,
        blockTime: null,
        error: 'Transaction has no txHash (not yet broadcast)',
        verifiedAt: new Date().toISOString(),
      };
    }

    if (transaction.onchainVerified) {
      return {
        transactionId,
        txHash: transaction.txHash,
        verified: true,
        confirmationStatus: 'finalized',
        blockSlot: transaction.blockSlot ? Number(transaction.blockSlot) : null,
        blockTime: null,
        verifiedAt:
          transaction.confirmedAt?.toISOString() ?? new Date().toISOString(),
      };
    }

    // Solana RPC에서 상태 조회
    const onChainStatus = await this.solanaService.getTransactionStatus(
      transaction.txHash,
    );

    const now = new Date();

    if (
      onChainStatus.exists &&
      onChainStatus.success &&
      onChainStatus.confirmationStatus
    ) {
      // 온체인에서 확인됨 → DB 업데이트
      const isConfirmed = await this.solanaService.isConfirmed(
        transaction.txHash,
      );

      if (isConfirmed) {
        await this.prisma.transaction.update({
          where: { id: transactionId },
          data: {
            onchainVerified: true,
            blockSlot: onChainStatus.slot
              ? BigInt(onChainStatus.slot)
              : undefined,
            confirmedAt: now,
          },
        });

        this.logger.log(
          `✅ 온체인 검증 완료: [${transactionId}] ` +
            `txHash=${transaction.txHash.substring(0, 16)}... ` +
            `status=${onChainStatus.confirmationStatus} ` +
            `slot=${onChainStatus.slot}`,
        );

        return {
          transactionId,
          txHash: transaction.txHash,
          verified: true,
          confirmationStatus: onChainStatus.confirmationStatus,
          blockSlot: onChainStatus.slot,
          blockTime: onChainStatus.blockTime,
          verifiedAt: now.toISOString(),
        };
      }
    }

    // 온체인에서 확인되지 않음 또는 실패
    if (onChainStatus.exists && !onChainStatus.success) {
      // 온체인에서 실제로 실패한 트랜잭션
      const errorMsg = `On-chain verification failed: tx exists but failed — ${onChainStatus.error ?? 'unknown error'}`;

      await this.prisma.transaction.update({
        where: { id: transactionId },
        data: {
          status: TransactionStatus.FAILED,
          lastError: errorMsg,
        },
      });

      this.logger.error(
        `❌ 온체인 검증 실패(실제 실패): [${transactionId}] — ${errorMsg}`,
      );

      return {
        transactionId,
        txHash: transaction.txHash,
        verified: false,
        confirmationStatus: onChainStatus.confirmationStatus,
        blockSlot: onChainStatus.slot,
        blockTime: onChainStatus.blockTime,
        error: errorMsg,
        verifiedAt: now.toISOString(),
      };
    }

    // 아직 온체인에서 찾을 수 없음 (전파 중이거나 드롭됨)
    return {
      transactionId,
      txHash: transaction.txHash,
      verified: false,
      confirmationStatus: onChainStatus.confirmationStatus,
      blockSlot: null,
      blockTime: null,
      error:
        'Transaction not yet found on-chain (may be propagating or dropped)',
      verifiedAt: now.toISOString(),
    };
  }

  // ===========================================================================
  // 배치 검증 (ConfirmationScheduler에서 호출)
  // ===========================================================================

  /**
   * 미검증 SUCCESS 트랜잭션을 배치로 검증합니다.
   *
   * @param query - 조회 조건
   * @returns 검증 결과 요약
   */
  async verifyUnconfirmedBatch(
    query: UnverifiedTransactionQuery = {},
  ): Promise<{
    scanned: number;
    verified: number;
    failed: number;
    pending: number;
    results: VerificationResult[];
  }> {
    const { limit = 50, minAgeMinutes = 1 } = query;

    // SUCCESS 상태이지만 onchainVerified=false인 트랜잭션 조회
    const cutoffDate = new Date();
    cutoffDate.setMinutes(cutoffDate.getMinutes() - minAgeMinutes);

    const unverified = await this.prisma.transaction.findMany({
      where: {
        status: TransactionStatus.SUCCESS,
        onchainVerified: false,
        txHash: { not: null },
        updatedAt: { lt: cutoffDate },
      },
      orderBy: { updatedAt: 'asc' },
      take: limit,
    });

    if (unverified.length === 0) {
      return { scanned: 0, verified: 0, failed: 0, pending: 0, results: [] };
    }

    this.logger.log(
      `🔍 배치 검증 시작: ${unverified.length}건의 미검증 SUCCESS 트랜잭션`,
    );

    const results: VerificationResult[] = [];
    let verified = 0;
    let failed = 0;
    let pending = 0;

    for (const tx of unverified) {
      try {
        const result = await this.verifyTransaction(tx.id);
        results.push(result);

        if (result.verified) {
          verified++;
        } else if (result.error?.includes('failed')) {
          failed++;
        } else {
          pending++;
        }
      } catch (error: unknown) {
        const errMsg = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`배치 검증 중 에러: [${tx.id}] — ${errMsg}`);
        results.push({
          transactionId: tx.id,
          txHash: tx.txHash ?? '',
          verified: false,
          confirmationStatus: null,
          blockSlot: null,
          blockTime: null,
          error: errMsg,
          verifiedAt: new Date().toISOString(),
        });
        failed++;
      }
    }

    this.logger.log(
      `📊 배치 검증 완료: scanned=${unverified.length} ` +
        `verified=${verified} failed=${failed} pending=${pending}`,
    );

    return {
      scanned: unverified.length,
      verified,
      failed,
      pending,
      results,
    };
  }

  // ===========================================================================
  // 통계
  // ===========================================================================

  /**
   * 온체인 검증 통계를 반환합니다.
   */
  async getVerificationStats(): Promise<{
    totalSuccess: number;
    verified: number;
    unverified: number;
    verificationRate: string;
  }> {
    const [totalSuccess, verifiedCount] = await Promise.all([
      this.prisma.transaction.count({
        where: { status: TransactionStatus.SUCCESS },
      }),
      this.prisma.transaction.count({
        where: {
          status: TransactionStatus.SUCCESS,
          onchainVerified: true,
        },
      }),
    ]);

    const unverified = totalSuccess - verifiedCount;
    const rate =
      totalSuccess > 0
        ? ((verifiedCount / totalSuccess) * 100).toFixed(1)
        : '0.0';

    return {
      totalSuccess,
      verified: verifiedCount,
      unverified,
      verificationRate: `${rate}%`,
    };
  }
}
