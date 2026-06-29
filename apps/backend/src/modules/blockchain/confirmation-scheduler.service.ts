import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { BlockchainVerificationService } from './blockchain-verification.service.js';

/**
 * ConfirmationSchedulerService — 온체인 최종 확인 크론 잡
 *
 * ========================================================================
 *  크론 스케줄
 * ========================================================================
 *
 *  - verifyRecentTransactions:    매 2분 — 최근 SUCCESS 트랜잭션 온체인 검증
 *  - verifyOlderTransactions:     매 10분 — 오래된 미검증 트랜잭션 재검증
 *  - logVerificationReport:       매 15분 — 검증 통계 리포트
 *
 * ========================================================================
 *  타이밍 설계 이유
 * ========================================================================
 *
 *  매 2분: Solana의 confirmed → finalized 전이는 보통 ~6초이지만,
 *  네트워크 혼잡 시 더 걸릴 수 있음. 1분의 minAge를 두어 너무 빠른 조회 방지.
 *
 *  매 10분: 이전 검증에서 아직 온체인에 반영 안 된 트랜잭션을
 *  10분 뒤에 다시 시도. 이때는 minAge=5분으로 설정.
 */
@Injectable()
export class ConfirmationSchedulerService {
  private readonly logger = new Logger(ConfirmationSchedulerService.name);

  /** 활성화 여부 (테스트 시 비활성화 가능) */
  private enabled = true;

  constructor(
    private readonly verificationService: BlockchainVerificationService,
  ) {
    this.logger.log('📡 ConfirmationScheduler 초기화 완료');
  }

  // ===========================================================================
  // 크론 잡 1: 최근 SUCCESS 트랜잭션 검증 (매 2분)
  // ===========================================================================

  @Cron(CronExpression.EVERY_MINUTE, {
    name: 'confirmation-verify-recent',
  })
  async verifyRecentTransactions(): Promise<void> {
    if (!this.enabled) return;

    const startTime = Date.now();
    this.logger.log('🔍 [Confirmation] 최근 트랜잭션 온체인 검증 시작...');

    try {
      const result = await this.verificationService.verifyUnconfirmedBatch({
        limit: 30,
        minAgeMinutes: 1, // 최소 1분 전 트랜잭션만 (전파 시간 확보)
      });

      if (result.scanned === 0) {
        this.logger.log(
          `🟢 [Confirmation] 미검증 트랜잭션 없음 (${Date.now() - startTime}ms)`,
        );
        return;
      }

      this.logger.log(
        `📊 [Confirmation] 최근 검증 완료 — ` +
          `scanned=${result.scanned} verified=${result.verified} ` +
          `failed=${result.failed} pending=${result.pending} ` +
          `(${Date.now() - startTime}ms)`,
      );
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`🔥 [Confirmation] 최근 트랜잭션 검증 실패: ${errMsg}`);
    }
  }

  // ===========================================================================
  // 크론 잡 2: 오래된 미검증 트랜잭션 재검증 (매 10분)
  // ===========================================================================

  @Cron(CronExpression.EVERY_10_MINUTES, {
    name: 'confirmation-verify-older',
  })
  async verifyOlderTransactions(): Promise<void> {
    if (!this.enabled) return;

    const startTime = Date.now();
    this.logger.log('🔍 [Confirmation] 오래된 미검증 트랜잭션 재검증 시작...');

    try {
      const result = await this.verificationService.verifyUnconfirmedBatch({
        limit: 100,
        minAgeMinutes: 5, // 5분 이상 된 것만
      });

      if (result.scanned > 0) {
        this.logger.warn(
          `⚠️ [Confirmation] 오래된 미검증 재검증 — ` +
            `scanned=${result.scanned} verified=${result.verified} ` +
            `failed=${result.failed} pending=${result.pending} ` +
            `(${Date.now() - startTime}ms)`,
        );
      }
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `🔥 [Confirmation] 오래된 트랜잭션 재검증 실패: ${errMsg}`,
      );
    }
  }

  // ===========================================================================
  // 크론 잡 3: 검증 통계 리포트 (매 15분)
  // ===========================================================================

  @Cron('*/15 * * * *', {
    name: 'confirmation-stats-report',
  })
  async logVerificationReport(): Promise<void> {
    if (!this.enabled) return;

    try {
      const stats = await this.verificationService.getVerificationStats();

      this.logger.log(
        `📊 [Confirmation Report] ` +
          `총 SUCCESS: ${stats.totalSuccess} | ` +
          `검증 완료: ${stats.verified} | ` +
          `미검증: ${stats.unverified} | ` +
          `검증률: ${stats.verificationRate}`,
      );

      // 미검증 비율이 높으면 경고
      if (
        stats.totalSuccess > 0 &&
        stats.unverified / stats.totalSuccess > 0.3
      ) {
        this.logger.warn(
          `⚠️ [Confirmation Report] 미검증 비율이 30%를 초과합니다! ` +
            `(${stats.unverified}/${stats.totalSuccess})`,
        );
      }
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`🔥 [Confirmation Report] 실패: ${errMsg}`);
    }
  }

  // ===========================================================================
  // 수동 트리거 (Controller / 테스트)
  // ===========================================================================

  /**
   * 수동으로 온체인 검증을 즉시 실행합니다.
   */
  async triggerManualVerification(): Promise<{
    scanned: number;
    verified: number;
    failed: number;
    pending: number;
  }> {
    this.logger.log('🔧 [Confirmation] 수동 검증 트리거됨');

    const result = await this.verificationService.verifyUnconfirmedBatch({
      limit: 100,
      minAgeMinutes: 0, // 수동 모드: 모든 미검증 대상
    });

    return {
      scanned: result.scanned,
      verified: result.verified,
      failed: result.failed,
      pending: result.pending,
    };
  }

  /** 활성화/비활성화 (테스트용) */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.logger.log(
      `📡 ConfirmationScheduler ${enabled ? '활성화' : '비활성화'}됨`,
    );
  }
}
