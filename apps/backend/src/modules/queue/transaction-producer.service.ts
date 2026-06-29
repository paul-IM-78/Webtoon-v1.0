import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { TRANSACTION_DEFAULTS } from '../../common/constants/state-machine.constants.js';
import type { MintingJobData } from './interfaces/queue.interfaces.js';
import type { Transaction } from '@prisma/client';
import { OpsService } from '../ops/ops.service.js';

/**
 * TransactionProducerService (Producer 역할)
 *
 * 트랜잭션이 생성되면 BullMQ의 minting-queue에 Job을 등록합니다.
 *
 * 책임:
 *   1. Transaction 엔티티를 직렬화 가능한 JobData로 변환
 *   2. minting-queue에 Job 추가 (enqueue)
 *   3. Job ID를 트랜잭션 ID와 동일하게 설정 (추적 용이)
 *   4. 중복 Job 등록 방지 (동일 ID로 재등록 시 BullMQ가 거부)
 *
 * 플로우:
 *   Controller → TransactionManagerService.create()
 *             → TransactionProducerService.enqueue() ← 이 서비스
 *             → Redis Queue
 *             → TransactionProcessorService.process() (Consumer)
 */
@Injectable()
export class TransactionProducerService {
  private readonly logger = new Logger(TransactionProducerService.name);

  constructor(
    @InjectQueue(TRANSACTION_DEFAULTS.MINTING_QUEUE_NAME)
    private readonly mintingQueue: Queue<MintingJobData>,
    private readonly opsService: OpsService,
  ) {}

  /**
   * 트랜잭션을 minting-queue에 등록합니다.
   *
   * @param transaction - Prisma에서 생성된 Transaction 레코드
   * @returns BullMQ Job 객체
   */
  async enqueue(transaction: Transaction): Promise<void> {
    const jobData: MintingJobData = {
      transactionId: transaction.id,
      type: transaction.type,
      walletAddress: transaction.walletAddress,
      payload: (transaction.payload as Record<string, unknown>) ?? {},
      enqueuedAt: new Date().toISOString(),
    };

    const retryPolicy = await this.opsService.getRetryPolicySettings();
    const job = await this.mintingQueue.add(
      // Job 이름: 구분하기 쉽도록 type으로 설정
      `process-${transaction.type.toLowerCase()}`,
      jobData,
      {
        // Job ID = Transaction ID → 중복 방지 + 추적 용이
        jobId: transaction.id,

        // 개별 Job 우선순위 (낮을수록 높은 우선순위)
        priority: 1,
        attempts: retryPolicy.bullmqAttempts,
        backoff: {
          type: 'exponential',
          delay: retryPolicy.backoffInitialDelayMs,
        },
      },
    );

    this.logger.log(
      `📤 Job 등록 완료: [${transaction.id}] ` +
        `type=${transaction.type} ` +
        `jobId=${job.id} ` +
        `queue=${TRANSACTION_DEFAULTS.MINTING_QUEUE_NAME}`,
    );
  }

  /**
   * Watchdog가 stale 트랜잭션을 재등록할 때 사용합니다.
   * 기존 Job을 제거하고 새로 등록합니다.
   *
   * @param transaction - 재처리할 Transaction 레코드
   */
  async reenqueue(transaction: Transaction): Promise<void> {
    // 기존 Job이 남아있을 수 있으므로 먼저 제거
    const existingJob = await this.mintingQueue.getJob(transaction.id);
    if (existingJob) {
      try {
        await existingJob.remove();
        this.logger.log(
          `🗑️ 기존 Job 제거: [${transaction.id}] state=${await existingJob.getState()}`,
        );
      } catch {
        // Job이 active 상태면 제거 불가 — 무시
        this.logger.warn(
          `기존 Job 제거 실패 (active 상태일 수 있음): [${transaction.id}]`,
        );
      }
    }

    await this.enqueue(transaction);
    this.logger.warn(`🔄 Watchdog 재등록: [${transaction.id}] → minting-queue`);
  }

  /**
   * 큐의 현재 상태를 조회합니다 (모니터링용).
   */
  async getQueueStats(): Promise<Record<string, number>> {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.mintingQueue.getWaitingCount(),
      this.mintingQueue.getActiveCount(),
      this.mintingQueue.getCompletedCount(),
      this.mintingQueue.getFailedCount(),
      this.mintingQueue.getDelayedCount(),
    ]);

    return { waiting, active, completed, failed, delayed };
  }
}
