import { ConflictException } from '@nestjs/common';
import { TransactionStatus } from '../../modules/transaction/enums/index.js';

/**
 * Thrown when a state transition violates the state machine rules.
 * Returns HTTP 409 Conflict.
 */
export class InvalidStateTransitionException extends ConflictException {
  constructor(
    transactionId: string,
    currentStatus: TransactionStatus,
    targetStatus: TransactionStatus,
  ) {
    super({
      error: 'INVALID_STATE_TRANSITION',
      message: `Cannot transition transaction [${transactionId}] from ${currentStatus} to ${targetStatus}`,
      currentStatus,
      targetStatus,
      transactionId,
    });
  }
}
