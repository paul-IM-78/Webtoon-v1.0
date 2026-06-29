import {
  TRANSACTION_DEFAULTS,
  VALID_STATE_TRANSITIONS,
} from './state-machine.constants.js';
import { TransactionStatus } from '../../modules/transaction/enums/index.js';

describe('state machine constants', () => {
  it('defines the expected transaction transitions', () => {
    expect(VALID_STATE_TRANSITIONS[TransactionStatus.PENDING]).toEqual([
      TransactionStatus.PROCESSING,
      TransactionStatus.FAILED,
    ]);
    expect(VALID_STATE_TRANSITIONS[TransactionStatus.PROCESSING]).toEqual([
      TransactionStatus.SUCCESS,
      TransactionStatus.FAILED,
      TransactionStatus.RETRYING,
    ]);
    expect(VALID_STATE_TRANSITIONS[TransactionStatus.RETRYING]).toEqual([
      TransactionStatus.PROCESSING,
      TransactionStatus.FAILED,
    ]);
    expect(VALID_STATE_TRANSITIONS[TransactionStatus.SUCCESS]).toEqual([]);
    expect(VALID_STATE_TRANSITIONS[TransactionStatus.FAILED]).toEqual([
      TransactionStatus.PENDING,
    ]);
  });

  it('keeps retry defaults aligned with queue attempts', () => {
    expect(TRANSACTION_DEFAULTS.MAX_RETRIES).toBe(5);
    expect(TRANSACTION_DEFAULTS.BULLMQ_JOB_ATTEMPTS).toBe(
      TRANSACTION_DEFAULTS.MAX_RETRIES + 1,
    );
    expect(TRANSACTION_DEFAULTS.MINTING_QUEUE_NAME).toBe('minting-queue');
  });
});
