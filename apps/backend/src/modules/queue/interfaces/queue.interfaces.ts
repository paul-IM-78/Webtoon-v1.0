/**
 * BullMQ Job 데이터 인터페이스
 *
 * Redis Queue를 통해 Producer→Consumer로 전달되는 데이터 구조.
 * 직렬화/역직렬화 가능한 평문 데이터만 포함해야 합니다.
 */
export interface MintingJobData {
  /** 트랜잭션 DB 레코드의 UUID */
  transactionId: string;

  /** 트랜잭션 타입 (NFT_MINT, TOKEN_TRANSFER, GENERIC) */
  type: string;

  /** Solana 지갑 주소 (base58) */
  walletAddress: string;

  /** NFT 메타데이터 등 부가 정보 */
  payload: Record<string, unknown>;

  /** Job이 큐에 등록된 시각 (ISO 8601) */
  enqueuedAt: string;
}

/**
 * Job 처리 결과 인터페이스
 *
 * Consumer가 Job을 처리한 후 반환하는 데이터.
 * BullMQ의 completed 이벤트에서 접근 가능합니다.
 */
export interface MintingJobResult {
  /** 트랜잭션 DB 레코드의 UUID */
  transactionId: string;

  /** 처리 성공 여부 */
  success: boolean;

  /** 온체인 트랜잭션 해시 (성공 시) */
  txHash?: string;

  /** 에러 메시지 (실패 시) */
  error?: string;

  /** 처리 완료 시각 (ISO 8601) */
  completedAt: string;
}
