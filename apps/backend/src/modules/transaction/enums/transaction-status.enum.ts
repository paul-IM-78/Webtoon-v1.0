/**
 * Transaction Status Enum
 *
 * Represents all possible states in the transaction lifecycle.
 * Follows a strict state machine pattern:
 *
 *   PENDING --> PROCESSING --> SUCCESS
 *                  |
 *                  +--> RETRYING --> PROCESSING (loop)
 *                  |
 *                  +--> FAILED
 *
 *   PENDING --> FAILED (direct fail on validation errors)
 */
export enum TransactionStatus {
  /** Initial state: transaction created, queued for processing */
  PENDING = 'PENDING',

  /** Active state: transaction is being executed on-chain */
  PROCESSING = 'PROCESSING',

  /** Terminal state: transaction confirmed on-chain */
  SUCCESS = 'SUCCESS',

  /** Terminal state: all retries exhausted or unrecoverable error */
  FAILED = 'FAILED',

  /** Transient state: awaiting next retry attempt via BullMQ backoff */
  RETRYING = 'RETRYING',
}

export enum TransactionType {
  /** Solana NFT minting transaction */
  NFT_MINT = 'NFT_MINT',

  /** Token transfer transaction */
  TOKEN_TRANSFER = 'TOKEN_TRANSFER',

  /** Generic on-chain transaction */
  GENERIC = 'GENERIC',
}
