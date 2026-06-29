/**
 * Blockchain Service Interfaces — Step 5 On-Chain Verification
 *
 * Solana RPC 통신 및 온체인 검증에 사용되는 데이터 구조 정의.
 */

/**
 * 블록체인 트랜잭션 실행 결과
 */
export interface BlockchainExecutionResult {
  /** 온체인 트랜잭션 서명(해시) — base58 인코딩 */
  txHash: string;
  /** 트랜잭션이 포함된 블록 슬롯 (confirmed 시점) */
  blockSlot?: number;
  /** 실행 소요 시간 (ms) */
  latencyMs: number;
}

/**
 * 온체인 트랜잭션 상태 조회 결과
 */
export interface OnChainTransactionStatus {
  /** 트랜잭션 존재 여부 */
  exists: boolean;
  /** 확인 상태: 'processed' | 'confirmed' | 'finalized' | null */
  confirmationStatus: string | null;
  /** 트랜잭션이 포함된 슬롯 */
  slot: number | null;
  /** 트랜잭션 성공 여부 (에러 없으면 true) */
  success: boolean | null;
  /** 에러 메시지 (실패 시) */
  error: string | null;
  /** 블록 시간 (Unix timestamp, 초 단위) */
  blockTime: number | null;
}

/**
 * 온체인 검증 결과
 */
export interface VerificationResult {
  /** 검증 대상 트랜잭션 ID (DB UUID) */
  transactionId: string;
  /** 온체인 txHash */
  txHash: string;
  /** 검증 성공 여부 */
  verified: boolean;
  /** 확인 상태 */
  confirmationStatus: string | null;
  /** 블록 슬롯 */
  blockSlot: number | null;
  /** 블록 시간 */
  blockTime: number | null;
  /** 에러 메시지 (검증 실패 시) */
  error?: string;
  /** 검증 시각 */
  verifiedAt: string;
}

/**
 * 확인 스케줄러가 처리할 트랜잭션의 조건
 */
export interface UnverifiedTransactionQuery {
  /** 최대 조회 건수 */
  limit?: number;
  /** 최소 나이 (분) — 너무 최근 트랜잭션은 아직 온체인에 반영 안 됐을 수 있음 */
  minAgeMinutes?: number;
}
