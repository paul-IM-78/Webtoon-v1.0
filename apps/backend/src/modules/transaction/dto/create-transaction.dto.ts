import {
  IsString,
  IsEnum,
  IsOptional,
  IsObject,
  IsInt,
  Min,
  Max,
  Matches,
  MaxLength,
} from 'class-validator';
import { TransactionType } from '../enums/index.js';

/**
 * CreateTransactionDto
 *
 * Request body for creating a new transaction.
 * Includes both the transaction parameters AND the signature fields
 * required by the SignatureVerificationGuard.
 */
export class CreateTransactionDto {
  // -------------------------------------------------------------------------
  // Signature Fields (consumed by SignatureVerificationGuard)
  // -------------------------------------------------------------------------

  /** Base58-encoded Ed25519 signature */
  @IsString()
  @Matches(/^[1-9A-HJ-NP-Za-km-z]+$/, {
    message: 'signature must be a valid base58 string',
  })
  signature!: string;

  /** UTF-8 message that was signed by the wallet */
  @IsString()
  @MaxLength(1024)
  message!: string;

  /** Base58-encoded Solana public key (wallet address) */
  @IsString()
  @Matches(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, {
    message: 'walletAddress must be a valid Solana base58 public key',
  })
  walletAddress!: string;

  // -------------------------------------------------------------------------
  // Transaction Fields
  // -------------------------------------------------------------------------

  /** Type of transaction to create */
  @IsEnum(TransactionType, {
    message: `type must be one of: ${Object.values(TransactionType).join(', ')}`,
  })
  type!: TransactionType;

  /** Optional JSON payload (e.g., NFT metadata) */
  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;

  /** Maximum retry attempts (default: 5) */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  maxRetries?: number;

  /** Idempotency key to prevent duplicate transaction creation */
  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;
}
