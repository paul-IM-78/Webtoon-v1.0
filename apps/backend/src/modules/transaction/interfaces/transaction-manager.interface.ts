import { TransactionStatus } from '../enums/index.js';

/**
 * Result of a state transition attempt.
 * Includes the updated transaction or error details.
 */
export interface StateTransitionResult {
  success: boolean;
  transactionId: string;
  previousStatus: TransactionStatus;
  newStatus: TransactionStatus;
  error?: string;
}

/**
 * Options for creating a new transaction.
 */
export interface CreateTransactionOptions {
  type: string;
  walletAddress: string;
  payload?: Record<string, unknown>;
  maxRetries?: number;
  idempotencyKey?: string;
}

/**
 * Options for querying stale transactions (used by Watchdog).
 */
export interface StaleTransactionQuery {
  status: TransactionStatus;
  olderThanMinutes: number;
  limit?: number;
}
