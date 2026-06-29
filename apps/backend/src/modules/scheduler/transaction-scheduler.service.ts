import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { TransactionManagerService } from '../transaction/transaction-manager.service.js';
import { TransactionProducerService } from '../queue/transaction-producer.service.js';
import { TransactionStatus } from '../transaction/enums/index.js';
import { TRANSACTION_DEFAULTS } from '../../common/constants/state-machine.constants.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OpsService } from '../ops/ops.service.js';

/**
 * TransactionSchedulerService — Self-Healing Watchdog
 *
 * 주기적으로 DB를 스캔하여 "고착된(stale)" 트랜잭션을 탐지하고
 * 자동으로 복구시키는 크론 잡 서비스.
 *
 * ========================================================================
 *  왜 Watchdog가 필요한가?
 * ========================================================================
 *
 *  다음 시나리오에서 트랜잭션이 PROCESSING 상태에서 영원히 멈출 수 있습니다:
 *
 *  1. 서버 크래시: Worker가 Job을 가져간 후 PROCESSING으로 전이했지만,
 *     서버가 죽어서 완료/실패 처리를 못 함
 *  2. Redis 장애: BullMQ의 Job은 소실되었지만 DB는 여전히 PROCESSING
 *  3. 네트워크 파티션: Worker가 DB 업데이트를 못 한 채 타임아웃
 *  4. 메모리 누수: Worker 프로세스가 OOM으로 킬됨
 *
 *  Watchdog는 이런 "고아(orphan)" 트랜잭션을 감지하여:
 *    PROCESSING → PENDING 으로 리셋 → minting-queue에 재등록
 *
 * ========================================================================
 *  크론 스케줄
 * ========================================================================
 *
 *  - handleStalledProcessing:  매 5분 — PROCESSING 상태 10분 초과 감지
 *  - handleStuckRetrying:      매 5분 — RETRYING 상태 15분 초과 감지
 *  - logHealthReport:          매 10분 — 전체 시스템 상태 리포트 로깅
 */
@Injectable()
export class TransactionSchedulerService {
  private readonly logger = new Logger(TransactionSchedulerService.name);
  private readonly recentRuns: Array<{
    id: string;
    type: 'manual' | 'custom-threshold';
    startedAt: string;
    finishedAt: string;
    durationMs: number;
    status: 'SUCCESS' | 'FAILED';
    summary: Record<string, number | string>;
    error?: string;
  }> = [];

  /** Watchdog 활성화 여부 (테스트 시 비활성화 가능) */
  private enabled = true;

  /** stale 판정 임계값 (분) — 환경 변수로 오버라이드 가능 */
  private readonly staleThresholdMinutes: number;

  constructor(
    private readonly transactionManager: TransactionManagerService,
    private readonly transactionProducer: TransactionProducerService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly opsService: OpsService,
  ) {
    // ConfigService.get()은 .env에서 문자열로 반환하므로 반드시 Number()로 변환
    this.staleThresholdMinutes = Number(
      this.configService.get<number>(
        'STALE_THRESHOLD_MINUTES',
        TRANSACTION_DEFAULTS.STALE_THRESHOLD_MINUTES,
      ),
    );

    this.logger.log(
      `🐕 Watchdog 초기화 완료 — stale 임계값: ${this.staleThresholdMinutes}분`,
    );
  }

  // ===========================================================================
  // 크론 잡 1: PROCESSING 상태 고착 트랜잭션 복구
  // ===========================================================================

  /**
   * 매 5분마다 실행.
   *
   * PROCESSING 상태에서 staleThresholdMinutes(기본 10분) 이상 머물러 있는
   * 트랜잭션을 탐지하여 PENDING으로 리셋하고 minting-queue에 재등록합니다.
   *
   * 처리 절차:
   *   1. DB에서 stale 트랜잭션 조회 (status=PROCESSING, updatedAt < cutoff)
   *   2. 각 트랜잭션을 PENDING으로 리셋
   *   3. minting-queue에 재등록 (reenqueue)
   *   4. 결과 로깅
   */
  @Cron(CronExpression.EVERY_5_MINUTES, {
    name: 'watchdog-stalled-processing',
  })
  async handleStalledProcessing(): Promise<void> {
    if (!this.enabled) return;

    const startTime = Date.now();
    this.logger.log('🔍 [Watchdog] PROCESSING 상태 고착 트랜잭션 스캔 시작...');

    try {
      // Step 1: stale 트랜잭션 조회
      const staleTransactions =
        await this.transactionManager.findStaleTransactions({
          status: TransactionStatus.PROCESSING,
          olderThanMinutes: await this.getWatchdogThresholdMinutes(),
          limit: (await this.opsService.getWatchdogSettings()).scanLimit,
        });

      if (staleTransactions.length === 0) {
        this.logger.log(
          `🟢 [Watchdog] 고착된 PROCESSING 트랜잭션 없음 (${Date.now() - startTime}ms)`,
        );
        return;
      }

      this.logger.warn(
        `🟡 [Watchdog] ${staleTransactions.length}건의 고착된 PROCESSING 트랜잭션 발견!`,
      );

      // Step 2 & 3: 각 트랜잭션 리셋 + 큐 재등록
      let recoveredCount = 0;
      let failedCount = 0;

      for (const tx of staleTransactions) {
        try {
          // PROCESSING → PENDING 리셋
          const resetResult = await this.transactionManager.resetToPending(
            tx.id,
          );

          if (resetResult.success) {
            // 최신 상태의 트랜잭션을 다시 조회하여 큐에 등록
            const freshTx = await this.transactionManager.findById(tx.id);
            await this.transactionProducer.reenqueue(freshTx);
            recoveredCount++;

            this.logger.warn(
              `🔄 [Watchdog] 복구 완료: [${tx.id}] ` +
                `wallet=${tx.walletAddress.substring(0, 8)}... ` +
                `체류시간=${this.getAgeMinutes(tx.updatedAt)}분`,
            );
          } else {
            failedCount++;
            this.logger.error(
              `❌ [Watchdog] 리셋 실패: [${tx.id}] — ${resetResult.error}`,
            );
          }
        } catch (error: unknown) {
          failedCount++;
          const errMsg =
            error instanceof Error ? error.message : 'Unknown error';
          this.logger.error(
            `❌ [Watchdog] 복구 중 예외 발생: [${tx.id}] — ${errMsg}`,
          );
        }
      }

      // Step 4: 결과 요약 로깅
      this.logger.warn(
        `📊 [Watchdog] PROCESSING 복구 완료 — ` +
          `복구: ${recoveredCount}건, 실패: ${failedCount}건, ` +
          `소요시간: ${Date.now() - startTime}ms`,
      );
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `🔥 [Watchdog] PROCESSING 스캔 중 치명적 오류: ${errMsg}`,
      );
    }
  }

  // ===========================================================================
  // 크론 잡 2: RETRYING 상태 고착 트랜잭션 복구
  // ===========================================================================

  /**
   * 매 5분마다 실행.
   *
   * RETRYING 상태에서 15분 이상 머물러 있는 트랜잭션을 탐지합니다.
   * BullMQ의 backoff가 정상 동작한다면 RETRYING 상태는 길어야 1~2분이므로,
   * 15분 이상 RETRYING이면 BullMQ Job이 유실된 것으로 판단합니다.
   *
   * RETRYING → PENDING 리셋 → minting-queue 재등록
   */
  @Cron(CronExpression.EVERY_5_MINUTES, {
    name: 'watchdog-stuck-retrying',
  })
  async handleStuckRetrying(): Promise<void> {
    if (!this.enabled) return;

    const startTime = Date.now();
    this.logger.log('🔍 [Watchdog] RETRYING 상태 고착 트랜잭션 스캔 시작...');

    try {
      // RETRYING은 backoff 포함해도 최대 몇 분이므로, 15분 임계값 적용
      const settings = await this.opsService.getWatchdogSettings();
      const retryingThreshold =
        settings.staleThresholdMinutes + settings.retryingExtraMinutes;

      const stuckTransactions =
        await this.transactionManager.findStaleTransactions({
          status: TransactionStatus.RETRYING,
          olderThanMinutes: retryingThreshold,
          limit: settings.scanLimit,
        });

      if (stuckTransactions.length === 0) {
        this.logger.log(
          `🟢 [Watchdog] 고착된 RETRYING 트랜잭션 없음 (${Date.now() - startTime}ms)`,
        );
        return;
      }

      this.logger.warn(
        `🟡 [Watchdog] ${stuckTransactions.length}건의 고착된 RETRYING 트랜잭션 발견!`,
      );

      let recoveredCount = 0;

      for (const tx of stuckTransactions) {
        try {
          // RETRYING은 상태 머신상 PROCESSING과 동일하게 PENDING 리셋 불가
          // TransactionManagerService.resetToPending은 PROCESSING/FAILED만 허용
          // 따라서 직접 DB를 업데이트하여 PENDING으로 리셋
          await this.transactionManager.resetToPending(tx.id);
          const freshTx = await this.transactionManager.findById(tx.id);

          // PENDING으로 리셋 실패 시 (resetToPending이 RETRYING을 지원하지 않으므로)
          // 직접 리셋이 필요한 경우가 있을 수 있음
          if (freshTx.status === 'PENDING') {
            await this.transactionProducer.reenqueue(freshTx);
            recoveredCount++;
            this.logger.warn(
              `🔄 [Watchdog] RETRYING 복구: [${tx.id}] ` +
                `체류시간=${this.getAgeMinutes(tx.updatedAt)}분`,
            );
          }
        } catch (error: unknown) {
          const errMsg =
            error instanceof Error ? error.message : 'Unknown error';
          this.logger.error(
            `❌ [Watchdog] RETRYING 복구 실패: [${tx.id}] — ${errMsg}`,
          );
        }
      }

      this.logger.warn(
        `📊 [Watchdog] RETRYING 복구 완료 — 복구: ${recoveredCount}건, ` +
          `소요시간: ${Date.now() - startTime}ms`,
      );
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `🔥 [Watchdog] RETRYING 스캔 중 치명적 오류: ${errMsg}`,
      );
    }
  }

  // ===========================================================================
  // 크론 잡 3: 시스템 상태 헬스 리포트
  // ===========================================================================

  /**
   * 매 10분마다 실행.
   *
   * DB 트랜잭션 통계 + BullMQ 큐 통계를 하나의 리포트로 합쳐 로깅합니다.
   * 운영 모니터링 및 알림 시스템의 기초 데이터로 활용됩니다.
   */
  @Cron(CronExpression.EVERY_10_MINUTES, {
    name: 'watchdog-health-report',
  })
  async logHealthReport(): Promise<void> {
    if (!this.enabled) return;

    try {
      const [dbStats, queueStats] = await Promise.all([
        this.transactionManager.getStats(),
        this.transactionProducer.getQueueStats(),
      ]);

      this.logger.log(
        `📊 [Health Report]\n` +
          `  DB 통계: ${JSON.stringify(dbStats)}\n` +
          `  큐 통계: ${JSON.stringify(queueStats)}`,
      );

      // 경고 조건 체크
      if ((dbStats['PROCESSING'] ?? 0) > 10) {
        this.logger.warn(
          `⚠️ [Health Report] PROCESSING 트랜잭션이 ${dbStats['PROCESSING']}건으로 비정상적으로 높음!`,
        );
      }

      if (queueStats.failed > 0) {
        this.logger.warn(
          `⚠️ [Health Report] 큐에 실패한 Job ${queueStats.failed}건 존재!`,
        );
      }
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`🔥 [Health Report] 리포트 생성 실패: ${errMsg}`);
    }
  }

  // ===========================================================================
  // 수동 트리거 메서드 (Controller / 테스트에서 호출)
  // ===========================================================================

  /**
   * Watchdog를 수동으로 즉시 실행합니다.
   * 테스트나 관리자 API에서 사용됩니다.
   *
   * @returns 복구 결과 요약
   */
  async triggerManualScan(): Promise<{
    processing: { scanned: number; recovered: number };
    retrying: { scanned: number; recovered: number };
  }> {
    const startedAt = new Date();
    this.logger.log('🔧 [Watchdog] 수동 스캔 트리거됨');

    // PROCESSING 스캔
    const processingStale = await this.transactionManager.findStaleTransactions(
      {
        status: TransactionStatus.PROCESSING,
        olderThanMinutes: await this.getWatchdogThresholdMinutes(),
      },
    );

    let processingRecovered = 0;
    for (const tx of processingStale) {
      try {
        const result = await this.transactionManager.resetToPending(tx.id);
        if (result.success) {
          const freshTx = await this.transactionManager.findById(tx.id);
          await this.transactionProducer.reenqueue(freshTx);
          processingRecovered++;
        }
      } catch {
        // 에러 무시, 카운트에 포함하지 않음
      }
    }

    // RETRYING 스캔
    const retryingStale = await this.transactionManager.findStaleTransactions({
      status: TransactionStatus.RETRYING,
      olderThanMinutes: await this.getRetryingThresholdMinutes(),
    });

    let retryingRecovered = 0;
    for (const tx of retryingStale) {
      try {
        const result = await this.transactionManager.resetToPending(tx.id);
        if (result.success) {
          const freshTx = await this.transactionManager.findById(tx.id);
          await this.transactionProducer.reenqueue(freshTx);
          retryingRecovered++;
        }
      } catch {
        // 에러 무시
      }
    }

    const result = {
      processing: {
        scanned: processingStale.length,
        recovered: processingRecovered,
      },
      retrying: {
        scanned: retryingStale.length,
        recovered: retryingRecovered,
      },
    };

    await this.recordRun({
      type: 'manual',
      startedAt,
      status: 'SUCCESS',
      summary: {
        processingScanned: result.processing.scanned,
        processingRecovered: result.processing.recovered,
        retryingScanned: result.retrying.scanned,
        retryingRecovered: result.retrying.recovered,
      },
    });

    return result;
  }

  /**
   * 커스텀 임계값으로 stale 트랜잭션을 스캔합니다 (테스트 전용).
   *
   * @param thresholdMinutes 임계값 (분) — 이 시간보다 오래된 PROCESSING 감지
   */
  async scanWithCustomThreshold(thresholdMinutes: number): Promise<{
    scanned: number;
    recovered: number;
    transactions: Array<{ id: string; previousStatus: string }>;
  }> {
    const startedAt = new Date();
    const stale = await this.transactionManager.findStaleTransactions({
      status: TransactionStatus.PROCESSING,
      olderThanMinutes: thresholdMinutes,
    });

    const recovered: Array<{ id: string; previousStatus: string }> = [];

    for (const tx of stale) {
      try {
        const result = await this.transactionManager.resetToPending(tx.id);
        if (result.success) {
          const freshTx = await this.transactionManager.findById(tx.id);
          await this.transactionProducer.reenqueue(freshTx);
          recovered.push({
            id: tx.id,
            previousStatus: result.previousStatus,
          });
        }
      } catch {
        // 에러 무시
      }
    }

    const result = {
      scanned: stale.length,
      recovered: recovered.length,
      transactions: recovered,
    };

    await this.recordRun({
      type: 'custom-threshold',
      startedAt,
      status: 'SUCCESS',
      summary: {
        thresholdMinutes,
        scanned: result.scanned,
        recovered: result.recovered,
      },
    });

    return result;
  }

  // ===========================================================================
  // 유틸리티
  // ===========================================================================

  /** Watchdog 활성화/비활성화 (테스트에서 사용) */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.logger.log(`🐕 Watchdog ${enabled ? '활성화' : '비활성화'}됨`);
  }

  /** updatedAt으로부터 경과 시간(분)을 계산합니다 */
  async getRecentRuns() {
    const persisted = await this.prisma.watchdogRun.findMany({
      orderBy: { finishedAt: 'desc' },
      take: 20,
    });

    return persisted.map((run) => ({
      id: run.id,
      type: run.type,
      startedAt: run.startedAt.toISOString(),
      finishedAt: run.finishedAt.toISOString(),
      durationMs: run.durationMs,
      status: run.status as 'SUCCESS' | 'FAILED',
      summary: run.summary as Record<string, number | string>,
      error: run.error ?? undefined,
      triggeredBy: run.triggeredBy ?? undefined,
    }));
  }

  private async recordRun(input: {
    type: 'manual' | 'custom-threshold';
    startedAt: Date;
    status: 'SUCCESS' | 'FAILED';
    summary: Record<string, number | string>;
    error?: string;
    triggeredBy?: string;
  }) {
    const finishedAt = new Date();
    const run = {
      id: `${input.type}-${finishedAt.getTime()}`,
      type: input.type,
      startedAt: input.startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      durationMs: finishedAt.getTime() - input.startedAt.getTime(),
      status: input.status,
      summary: input.summary,
      error: input.error,
      triggeredBy: input.triggeredBy,
    };

    await this.prisma.watchdogRun.create({
      data: {
        type: input.type,
        status: input.status,
        startedAt: input.startedAt,
        finishedAt,
        durationMs: run.durationMs,
        summary: input.summary,
        error: input.error,
        triggeredBy: input.triggeredBy,
      },
    });

    this.recentRuns.unshift(run);

    this.recentRuns.splice(20);
  }

  private getAgeMinutes(updatedAt: Date): number {
    return Math.round(
      (Date.now() - new Date(updatedAt).getTime()) / (1000 * 60),
    );
  }

  private async getWatchdogThresholdMinutes() {
    return (await this.opsService.getWatchdogSettings()).staleThresholdMinutes;
  }

  private async getRetryingThresholdMinutes() {
    const settings = await this.opsService.getWatchdogSettings();
    return settings.staleThresholdMinutes + settings.retryingExtraMinutes;
  }
}
