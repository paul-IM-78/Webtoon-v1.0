import { TransactionStatus, TransactionType } from '../enums/index.js';
import type { Transaction } from '@prisma/client';

/**
 * TransactionResponseDto
 *
 * Standardized response format for transaction data.
 * Strips internal fields and provides a clean public API.
 */
export class TransactionResponseDto {
  id!: string;
  type!: TransactionType;
  status!: TransactionStatus;
  walletAddress!: string;
  payload!: Record<string, unknown> | null;
  txHash!: string | null;
  onchainVerified!: boolean;
  blockSlot!: string | null; // BigInt → string for JSON serialization
  confirmedAt!: Date | null;
  retryCount!: number;
  maxRetries!: number;
  lastError!: string | null;
  createdAt!: Date;
  updatedAt!: Date;

  /**
   * Maps a Prisma Transaction entity to the public response DTO.
   */
  static fromEntity(entity: Transaction): TransactionResponseDto {
    const dto = new TransactionResponseDto();
    dto.id = entity.id;
    dto.type = entity.type as unknown as TransactionType;
    dto.status = entity.status as unknown as TransactionStatus;
    dto.walletAddress = entity.walletAddress;
    dto.payload = entity.payload as Record<string, unknown> | null;
    dto.txHash = entity.txHash;
    dto.onchainVerified = entity.onchainVerified;
    dto.blockSlot = entity.blockSlot ? entity.blockSlot.toString() : null;
    dto.confirmedAt = entity.confirmedAt;
    dto.retryCount = entity.retryCount;
    dto.maxRetries = entity.maxRetries;
    dto.lastError = entity.lastError;
    dto.createdAt = entity.createdAt;
    dto.updatedAt = entity.updatedAt;
    return dto;
  }

  /**
   * Maps an array of entities to DTOs.
   */
  static fromEntities(entities: Transaction[]): TransactionResponseDto[] {
    return entities.map((e) => TransactionResponseDto.fromEntity(e));
  }
}
