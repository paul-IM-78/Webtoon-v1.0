import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { TransactionStatus, TransactionType } from './enums/index.js';
import {
  VALID_STATE_TRANSITIONS,
  TRANSACTION_DEFAULTS,
} from '../../common/constants/state-machine.constants.js';
import { InvalidStateTransitionException } from '../../common/exceptions/index.js';
import type {
  StateTransitionResult,
  CreateTransactionOptions,
  StaleTransactionQuery,
} from './interfaces/transaction-manager.interface.js';
import type { Transaction, Prisma } from '@prisma/client';
import { OpsService } from '../ops/ops.service.js';

/**
 * TransactionManagerService
 *
 * The central orchestrator for transaction lifecycle management.
 * Enforces strict state machine transitions and ensures all
 * database operations are atomic.
 *
 * Responsibilities:
 *   1. Create transactions with idempotency support
 *   2. Validate and execute state transitions
 *   3. Track retry counts and error messages
 *   4. Provide queries for the Watchdog scheduler
 *   5. Ensure data consistency under concurrent access
 */
@Injectable()
export class TransactionManagerService {
  private readonly logger = new Logger(TransactionManagerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly opsService: OpsService,
  ) {}

  // ===========================================================================
  // CREATE
  // ===========================================================================

  /**
   * Creates a new transaction in PENDING state.
   *
   * Supports idempotency: if an idempotencyKey is provided and a transaction
   * with that key already exists, returns the existing record instead of
   * creating a duplicate.
   *
   * @throws ConflictException if idempotencyKey is a duplicate with different params
   */
  async createTransaction(
    options: CreateTransactionOptions,
  ): Promise<Transaction> {
    const {
      type,
      walletAddress,
      payload,
      maxRetries,
      idempotencyKey,
    } = options;

    // Idempotency check: return existing transaction if key matches
    if (idempotencyKey) {
      const existing = await this.prisma.transaction.findUnique({
        where: { idempotencyKey },
      });

      if (existing) {
        this.logger.log(
          `Idempotency hit: returning existing transaction [${existing.id}] for key [${idempotencyKey}]`,
        );
        return existing;
      }
    }

    // Validate transaction type
    if (!Object.values(TransactionType).includes(type as TransactionType)) {
      throw new ConflictException(
        `Invalid transaction type: ${type}. Allowed: ${Object.values(TransactionType).join(', ')}`,
      );
    }

    const retryPolicy = await this.opsService.getRetryPolicySettings();

    const transaction = await this.prisma.transaction.create({
      data: {
        type: type as TransactionType,
        walletAddress,
        payload: (payload ?? {}) as Prisma.InputJsonValue,
        maxRetries: maxRetries ?? retryPolicy.maxRetries,
        idempotencyKey,
        status: TransactionStatus.PENDING,
        retryCount: 0,
      },
    });

    this.logger.log(
      `Transaction CREATED: [${transaction.id}] type=${type} wallet=${walletAddress.substring(0, 8)}...`,
    );

    return transaction;
  }

  // ===========================================================================
  // STATE TRANSITIONS
  // ===========================================================================

  /**
   * Transitions a transaction from its current state to a new state.
   *
   * This method is the SINGLE ENTRY POINT for all state changes.
   * It enforces the state machine by checking VALID_STATE_TRANSITIONS.
   *
   * Uses an atomic Prisma update with a WHERE clause on the current status
   * to prevent race conditions (optimistic concurrency control).
   *
   * @param transactionId - UUID of the transaction
   * @param targetStatus  - Desired new status
   * @param metadata      - Optional fields to update alongside the status
   */
  async transitionState(
    transactionId: string,
    targetStatus: TransactionStatus,
    metadata?: {
      txHash?: string;
      lastError?: string;
      incrementRetry?: boolean;
    },
  ): Promise<StateTransitionResult> {
    // Step 1: Fetch current transaction
    const current = await this.prisma.transaction.findUnique({
      where: { id: transactionId },
    });

    if (!current) {
      throw new NotFoundException(`Transaction [${transactionId}] not found`);
    }

    const currentStatus = current.status as TransactionStatus;

    // Step 2: Validate transition against state machine
    const allowedTransitions = VALID_STATE_TRANSITIONS[currentStatus];
    if (!allowedTransitions || !allowedTransitions.includes(targetStatus)) {
      this.logger.warn(
        `REJECTED state transition: [${transactionId}] ${currentStatus} -> ${targetStatus}`,
      );
      throw new InvalidStateTransitionException(
        transactionId,
        currentStatus,
        targetStatus,
      );
    }

    // Step 3: Build update payload
    const updateData: Record<string, unknown> = {
      status: targetStatus,
    };

    if (metadata?.txHash !== undefined) {
      updateData.txHash = metadata.txHash;
    }

    if (metadata?.lastError !== undefined) {
      updateData.lastError = metadata.lastError;
    }

    if (metadata?.incrementRetry) {
      updateData.retryCount = { increment: 1 };
    }

    // Step 4: Atomic update with optimistic concurrency control
    // The WHERE clause ensures the status hasn't changed since we read it
    try {
      await this.prisma.transaction.update({
        where: {
          id: transactionId,
          // Optimistic lock: only update if status is still what we expect
          status: currentStatus,
        },
        data: updateData,
      });

      this.logger.log(
        `State transition: [${transactionId}] ${currentStatus} -> ${targetStatus}` +
          (metadata?.txHash
            ? ` txHash=${metadata.txHash.substring(0, 16)}...`
            : '') +
          (metadata?.lastError
            ? ` error="${metadata.lastError.substring(0, 80)}"`
            : ''),
      );

      return {
        success: true,
        transactionId,
        previousStatus: currentStatus,
        newStatus: targetStatus,
      };
    } catch (error: unknown) {
      // Prisma P2025: Record not found (concurrent modification)
      const prismaError = error as { code?: string };
      if (prismaError.code === 'P2025') {
        this.logger.warn(
          `Concurrent modification detected for [${transactionId}]. ` +
            `Status was ${currentStatus}, attempted -> ${targetStatus}`,
        );
        return {
          success: false,
          transactionId,
          previousStatus: currentStatus,
          newStatus: targetStatus,
          error:
            'Concurrent modification: transaction status changed between read and update',
        };
      }
      throw error;
    }
  }

  // ===========================================================================
  // QUERIES
  // ===========================================================================

  /**
   * Finds a transaction by ID.
   * @throws NotFoundException if not found
   */
  async findById(transactionId: string): Promise<Transaction> {
    const transaction = await this.prisma.transaction.findUnique({
      where: { id: transactionId },
    });

    if (!transaction) {
      throw new NotFoundException(`Transaction [${transactionId}] not found`);
    }

    return transaction;
  }

  /**
   * Finds all transactions for a specific wallet address.
   */
  async findByWallet(
    walletAddress: string,
    options?: { limit?: number; offset?: number },
  ): Promise<Transaction[]> {
    return this.prisma.transaction.findMany({
      where: { walletAddress },
      orderBy: { createdAt: 'desc' },
      take: options?.limit ?? 50,
      skip: options?.offset ?? 0,
    });
  }

  async findByStatuses(
    statuses: TransactionStatus[],
    options?: { limit?: number; offset?: number },
  ): Promise<Transaction[]> {
    return this.prisma.transaction.findMany({
      where: { status: { in: statuses } },
      orderBy: { updatedAt: 'desc' },
      take: options?.limit ?? 50,
      skip: options?.offset ?? 0,
    });
  }

  /**
   * Finds stale transactions — used by the Watchdog scheduler.
   *
   * A transaction is "stale" if it has been in a specific state
   * for longer than the threshold (typically PROCESSING for > 10 min).
   */
  async findStaleTransactions(
    query: StaleTransactionQuery,
  ): Promise<Transaction[]> {
    const { status, olderThanMinutes, limit = 100 } = query;

    const cutoffDate = new Date();
    cutoffDate.setMinutes(cutoffDate.getMinutes() - olderThanMinutes);

    return this.prisma.transaction.findMany({
      where: {
        status: status,
        updatedAt: { lt: cutoffDate },
      },
      orderBy: { updatedAt: 'asc' },
      take: limit,
    });
  }

  /**
   * Resets a stale transaction back to PENDING for re-processing.
   * Used by the Watchdog to recover stuck transactions.
   *
   * Only allowed from PROCESSING or FAILED states.
   */
  async resetToPending(transactionId: string): Promise<StateTransitionResult> {
    const current = await this.findById(transactionId);
    const currentStatus = current.status as TransactionStatus;

    // Watchdog는 PROCESSING, RETRYING, FAILED 상태에서만 리셋 가능
    if (
      currentStatus !== TransactionStatus.PROCESSING &&
      currentStatus !== TransactionStatus.RETRYING &&
      currentStatus !== TransactionStatus.FAILED
    ) {
      this.logger.warn(
        `Cannot reset [${transactionId}] from ${currentStatus} to PENDING`,
      );
      return {
        success: false,
        transactionId,
        previousStatus: currentStatus,
        newStatus: TransactionStatus.PENDING,
        error: `Cannot reset from ${currentStatus} state`,
      };
    }

    // For PROCESSING -> PENDING, we bypass the normal state machine
    // because this is a recovery operation. We directly update.
    await this.prisma.transaction.update({
      where: { id: transactionId },
      data: {
        status: TransactionStatus.PENDING,
        lastError: `Watchdog reset: was stuck in ${currentStatus} state`,
      },
    });

    this.logger.warn(
      `WATCHDOG RESET: [${transactionId}] ${currentStatus} -> PENDING`,
    );

    return {
      success: true,
      transactionId,
      previousStatus: currentStatus,
      newStatus: TransactionStatus.PENDING,
    };
  }

  /**
   * Checks if a transaction has exhausted all retry attempts.
   */
  isRetriesExhausted(transaction: Transaction): boolean {
    return transaction.retryCount >= transaction.maxRetries;
  }

  /**
   * Gets aggregate statistics for monitoring dashboards.
   */
  async getStats(): Promise<Record<string, number>> {
    const results = await this.prisma.transaction.groupBy({
      by: ['status'],
      _count: { id: true },
    });

    const stats: Record<string, number> = {
      total: 0,
    };

    for (const r of results) {
      stats[r.status] = r._count.id;
      stats.total += r._count.id;
    }

    return stats;
  }
}
