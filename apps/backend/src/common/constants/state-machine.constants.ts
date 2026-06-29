import { TransactionStatus } from '../../modules/transaction/enums/index.js';

/**
 * STATE MACHINE — Allowed Transitions Map
 *
 * This is the single source of truth for all valid state transitions.
 * Any transition not explicitly listed here will be REJECTED.
 *
 * Diagram:
 *   PENDING    --> PROCESSING, FAILED
 *   PROCESSING --> SUCCESS, FAILED, RETRYING
 *   RETRYING   --> PROCESSING, FAILED
 *   SUCCESS    --> (terminal, no transitions)
 *   FAILED     --> PENDING (only via Watchdog re-injection)
 */
export const VALID_STATE_TRANSITIONS: Record<
  TransactionStatus,
  TransactionStatus[]
> = {
  [TransactionStatus.PENDING]: [
    TransactionStatus.PROCESSING,
    TransactionStatus.FAILED,
  ],
  [TransactionStatus.PROCESSING]: [
    TransactionStatus.SUCCESS,
    TransactionStatus.FAILED,
    TransactionStatus.RETRYING,
  ],
  [TransactionStatus.RETRYING]: [
    TransactionStatus.PROCESSING,
    TransactionStatus.FAILED,
  ],
  // Terminal states: no outgoing transitions
  [TransactionStatus.SUCCESS]: [],
  [TransactionStatus.FAILED]: [
    // Watchdog can re-inject failed transactions for retry
    TransactionStatus.PENDING,
  ],
};

/**
 * Default configuration for transaction processing
 */
export const TRANSACTION_DEFAULTS = {
  /** Maximum number of retry attempts before marking FAILED */
  MAX_RETRIES: 5,

  /** Stale threshold in minutes — if PROCESSING longer than this, Watchdog intervenes */
  STALE_THRESHOLD_MINUTES: 10,

  /** BullMQ exponential backoff initial delay in ms */
  BACKOFF_INITIAL_DELAY_MS: 3000,

  /** BullMQ job attempts (includes the first attempt) */
  BULLMQ_JOB_ATTEMPTS: 6,

  /** Queue name for minting jobs */
  MINTING_QUEUE_NAME: 'minting-queue',
} as const;
