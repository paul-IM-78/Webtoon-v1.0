import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Worker, Job } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import { TransactionManagerService } from '../transaction/transaction-manager.service.js';
import { SolanaService } from '../blockchain/solana.service.js';
import { TransactionStatus } from '../transaction/enums/index.js';
import { TRANSACTION_DEFAULTS } from '../../common/constants/state-machine.constants.js';
import type {
  MintingJobData,
  MintingJobResult,
} from './interfaces/queue.interfaces.js';

/**
 * TransactionProcessorService (Consumer/Worker 역할)
 *
 * BullMQ Worker로 minting-queue의 Job을 소비하고 처리합니다.
 *
 * ========================================================================
 *  Job 처리 전체 플로우 (하나의 Job 관점)
 * ========================================================================
 *
 *   1. Job 수신 → PENDING → PROCESSING 상태 전이
 *   2. 블록체인 트랜잭션 실행 (시뮬레이션 / 실제 Solana RPC)
 *   3-a. 성공 → PROCESSING → SUCCESS + txHash 저장
 *   3-b. 실패 + 재시도 남음 → PROCESSING → RETRYING → 에러 던져서 BullMQ가 재시도
 *   3-c. 실패 + 재시도 소진 → PROCESSING → FAILED (최종 실패)
 *
 * ========================================================================
 *  Exponential Backoff 재시도 전략
 * ========================================================================
 *
 *   BullMQ의 backoff: { type: 'exponential', delay: 3000 }에 의해:
 *     시도 1: 즉시
 *     시도 2: 3초 후
 *     시도 3: 6초 후
 *     시도 4: 12초 후
 *     시도 5: 24초 후
 *     시도 6: 48초 후 (maxRetries 도달 → FAILED)
 *
 * ========================================================================
 *  에지 케이스 처리
 * ========================================================================
 *
 *   - 서버 크래시: Job이 Redis에 남아있으므로 재시작 후 자동 재처리
 *   - 네트워크 타임아웃: catch에서 재시도 로직 타도록 에러 re-throw
 *   - 중복 처리: DB 상태 체크 후 이미 SUCCESS면 스킵
 *   - 동시성 충돌: Optimistic lock 실패 시 재시도에 맡김
 */
@Injectable()
export class TransactionProcessorService implements OnModuleInit {
  private readonly logger = new Logger(TransactionProcessorService.name);
  private worker!: Worker<MintingJobData, MintingJobResult>;

  constructor(
    private readonly transactionManager: TransactionManagerService,
    private readonly solanaService: SolanaService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * 모듈 초기화 시 BullMQ Worker를 생성합니다.
   *
   * @nestjs/bullmq의 @Processor 데코레이터 대신 수동으로 Worker를 생성하는 이유:
   *   - 세밀한 에러 핸들링과 이벤트 바인딩이 가능
   *   - Worker 라이프사이클을 직접 제어 가능
   *   - completed/failed 이벤트에서 후처리 로직 실행 가능
   */
  onModuleInit(): void {
    const redisHost = this.configService.get<string>('REDIS_HOST', 'localhost');
    const redisPort = this.configService.get<number>('REDIS_PORT', 6379);

    this.worker = new Worker<MintingJobData, MintingJobResult>(
      TRANSACTION_DEFAULTS.MINTING_QUEUE_NAME,
      async (job: Job<MintingJobData>) => this.processJob(job),
      {
        connection: {
          host: redisHost,
          port: redisPort,
          maxRetriesPerRequest: null,
        },
        // 동시 처리 수: 프로덕션에서는 서버 사양에 맞게 조절
        concurrency: 5,
        // 락 지속시간 (ms): 이 시간 안에 완료되지 않으면 다른 워커가 가져감
        lockDuration: 60_000,
        // 활성 상태 유지 확인 간격
        lockRenewTime: 30_000,
      },
    );

    // -----------------------------------------------------------------------
    // Worker 이벤트 핸들러
    // -----------------------------------------------------------------------

    this.worker.on(
      'completed',
      (job: Job<MintingJobData, MintingJobResult>) => {
        this.logger.log(
          `✅ Job 완료: [${job.data.transactionId}] ` +
            `txHash=${job.returnvalue?.txHash?.substring(0, 16) ?? 'N/A'}... ` +
            `시도=${job.attemptsMade}/${TRANSACTION_DEFAULTS.BULLMQ_JOB_ATTEMPTS}`,
        );
      },
    );

    this.worker.on(
      'failed',
      (job: Job<MintingJobData, MintingJobResult> | undefined, err: Error) => {
        if (!job) return;
        this.logger.error(
          `❌ Job 실패: [${job.data.transactionId}] ` +
            `시도=${job.attemptsMade}/${TRANSACTION_DEFAULTS.BULLMQ_JOB_ATTEMPTS} ` +
            `에러="${err.message}"`,
        );
      },
    );

    this.worker.on('error', (err: Error) => {
      this.logger.error(`🔥 Worker 에러: ${err.message}`, err.stack);
    });

    this.logger.log(
      `🏭 Worker 시작: queue=${TRANSACTION_DEFAULTS.MINTING_QUEUE_NAME} ` +
        `concurrency=5 redis=${redisHost}:${redisPort}`,
    );
  }

  // ===========================================================================
  // 핵심 Job 처리 로직
  // ===========================================================================

  /**
   * 개별 Job을 처리하는 메인 메서드.
   *
   * BullMQ의 재시도 메커니즘과 연동됩니다:
   *   - 이 메서드가 정상 반환 → Job completed (재시도 안 함)
   *   - 이 메서드가 에러 throw → Job failed → BullMQ가 재시도 스케줄링
   *
   * @param job - BullMQ Job 객체
   * @returns MintingJobResult (성공 시)
   * @throws Error (실패 시 — BullMQ가 재시도를 스케줄링함)
   */
  private async processJob(
    job: Job<MintingJobData>,
  ): Promise<MintingJobResult> {
    const { transactionId, type, walletAddress } = job.data;

    this.logger.log(
      `📥 Job 수신: [${transactionId}] ` +
        `type=${type} attempt=${job.attemptsMade + 1}/${TRANSACTION_DEFAULTS.BULLMQ_JOB_ATTEMPTS}`,
    );

    // Step 1: DB에서 현재 트랜잭션 상태 확인
    const transaction = await this.transactionManager.findById(transactionId);

    // 에지 케이스: 이미 SUCCESS/FAILED면 중복 처리 방지
    if (transaction.status === 'SUCCESS') {
      this.logger.warn(
        `⚠️ 이미 SUCCESS 상태인 트랜잭션 스킵: [${transactionId}]`,
      );
      return {
        transactionId,
        success: true,
        txHash: transaction.txHash ?? undefined,
        completedAt: new Date().toISOString(),
      };
    }

    // Step 2: 상태 전이 → PROCESSING
    // PENDING → PROCESSING 또는 RETRYING → PROCESSING
    const currentStatus = transaction.status as TransactionStatus;
    if (
      currentStatus === TransactionStatus.PENDING ||
      currentStatus === TransactionStatus.RETRYING
    ) {
      const transition = await this.transactionManager.transitionState(
        transactionId,
        TransactionStatus.PROCESSING,
      );
      if (!transition.success) {
        this.logger.warn(
          `상태 전이 실패 (동시성 충돌 가능): [${transactionId}] → PROCESSING`,
        );
        throw new Error(`상태 전이 실패: ${transition.error ?? 'Unknown'}`);
      }
    }

    // Step 3: 블록체인 트랜잭션 실행 (SolanaService 사용 — Step 5)
    try {
      const result = await this.solanaService.executeTransaction(
        walletAddress,
        type,
        job.data.payload,
      );

      // Step 4-a: 성공 → PROCESSING → SUCCESS + txHash 저장
      await this.transactionManager.transitionState(
        transactionId,
        TransactionStatus.SUCCESS,
        { txHash: result.txHash },
      );

      return {
        transactionId,
        success: true,
        txHash: result.txHash,
        completedAt: new Date().toISOString(),
      };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown blockchain error';

      // Step 4-b: 실패 — 재시도 가능 여부 판단
      const updatedTx = await this.transactionManager.findById(transactionId);
      const isLastAttempt =
        job.attemptsMade + 1 >=
        (job.opts.attempts ?? TRANSACTION_DEFAULTS.BULLMQ_JOB_ATTEMPTS);

      if (
        isLastAttempt ||
        this.transactionManager.isRetriesExhausted(updatedTx)
      ) {
        // Step 4-c: 재시도 소진 → PROCESSING → FAILED (최종 실패)
        this.logger.error(
          `💀 최종 실패: [${transactionId}] 재시도 소진 — ${errorMessage}`,
        );

        await this.transactionManager.transitionState(
          transactionId,
          TransactionStatus.FAILED,
          {
            lastError: `[최종 실패] ${errorMessage}`,
            incrementRetry: true,
          },
        );

        // 에러를 던지지 않고 결과 반환 → BullMQ에서 completed로 처리
        // (더 이상 재시도하지 않으므로)
        return {
          transactionId,
          success: false,
          error: errorMessage,
          completedAt: new Date().toISOString(),
        };
      }

      // Step 4-b: 재시도 남음 → PROCESSING → RETRYING + retryCount 증가
      this.logger.warn(
        `🔄 재시도 예정: [${transactionId}] ` +
          `attempt=${job.attemptsMade + 1} — ${errorMessage}`,
      );

      await this.transactionManager.transitionState(
        transactionId,
        TransactionStatus.RETRYING,
        {
          lastError: `[시도 ${job.attemptsMade + 1}] ${errorMessage}`,
          incrementRetry: true,
        },
      );

      // 에러를 다시 throw → BullMQ가 exponential backoff로 재스케줄링
      throw error;
    }
  }

  // ===========================================================================
  // NOTE: 블록체인 실행은 SolanaService로 위임 (Step 5)
  // executeBlockchainTransaction() 제거 → solanaService.executeTransaction() 사용
  // ===========================================================================
}
