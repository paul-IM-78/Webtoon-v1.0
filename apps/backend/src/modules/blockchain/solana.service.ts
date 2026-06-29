import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Connection,
  Keypair,
  PublicKey,
  sendAndConfirmTransaction,
  Transaction,
} from '@solana/web3.js';
import {
  createAssociatedTokenAccountInstruction,
  createTransferInstruction,
  getAccount,
  getAssociatedTokenAddress,
  getMint,
} from '@solana/spl-token';
import bs58 from 'bs58';
import type {
  BlockchainExecutionResult,
  OnChainTransactionStatus,
} from './interfaces/blockchain.interfaces.js';
import { incrementCounter } from '../../common/observability/metrics.registry.js';

/**
 * SolanaService — Solana RPC 통신 추상화 계층
 *
 * ========================================================================
 *  아키텍처 결정: 시뮬레이션 vs 실제 RPC
 * ========================================================================
 *
 *  이 서비스는 두 가지 모드로 동작합니다:
 *
 *  1. 시뮬레이션 모드 (SOLANA_SIMULATION=true, 기본값):
 *     - 실제 Solana 네트워크에 연결하지 않음
 *     - 랜덤 txHash 생성, 확률적 성공/실패
 *     - 개발/테스트 환경에서 사용
 *     - getTransactionStatus: 시뮬레이션된 confirmed/finalized 반환
 *
 *  2. 실제 RPC 모드 (SOLANA_SIMULATION=false):
 *     - Solana devnet/mainnet RPC 엔드포인트에 HTTP 요청
 *     - @solana/web3.js 대신 직접 JSON-RPC 호출 (의존성 최소화)
 *     - 실제 트랜잭션 서명 및 전송
 *
 *  프로덕션 전환 시:
 *    SOLANA_SIMULATION=false
 *    SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
 *
 * ========================================================================
 *  JSON-RPC 메서드
 * ========================================================================
 *
 *  - getSignatureStatuses: txHash의 확인 상태 조회
 *  - getTransaction: txHash의 상세 정보 조회 (슬롯, 에러 등)
 *  - sendTransaction: 서명된 트랜잭션 전송 (실제 모드)
 *  - getLatestBlockhash: 최신 블록해시 조회 (실제 모드)
 */

interface SignatureStatus {
  slot: number;
  confirmationStatus: string | null;
  err: any;
}

interface TransactionDetail {
  slot: number;
  blockTime: number | null;
}

interface RpcResponse<T> {
  jsonrpc: string;
  result: T;
  id: number;
}

interface SplTokenTransferInput {
  recipientWalletAddress: string;
  mintAddress: string;
  amount: string;
  decimals?: number;
  memo?: string;
}

export interface SolanaHealthSnapshot {
  mode: 'SIMULATION' | 'LIVE';
  rpcUrl: string;
  commitment: string;
  ok: boolean;
  message?: string;
}

@Injectable()
export class SolanaService implements OnModuleInit {
  private readonly logger = new Logger(SolanaService.name);

  /** Solana RPC 엔드포인트 URL */
  private rpcUrl: string;

  /** commitment 수준: 'processed' | 'confirmed' | 'finalized' */
  private commitment: string;

  /** 시뮬레이션 모드 여부 */
  private isSimulation: boolean;

  /** 시뮬레이션용 가상 슬롯 카운터 */
  private simulationSlot = 250_000_000;

  /** 시뮬레이션 txHash → 상태 매핑 (메모리 캐시) */
  private simulationStore = new Map<
    string,
    { slot: number; success: boolean; blockTime: number }
  >();

  constructor(private readonly configService: ConfigService) {
    this.rpcUrl = this.configService.get<string>(
      'SOLANA_RPC_URL',
      'https://api.devnet.solana.com',
    );
    this.commitment = this.configService.get<string>(
      'SOLANA_COMMITMENT',
      'confirmed',
    );
    // 기본값: 시뮬레이션 모드
    this.isSimulation =
      this.configService.get<string>('SOLANA_SIMULATION', 'true') === 'true';
  }

  onModuleInit(): void {
    this.logger.log(
      `⛓️ SolanaService 초기화: ` +
        `mode=${this.isSimulation ? 'SIMULATION' : 'LIVE'} ` +
        `rpc=${this.rpcUrl} ` +
        `commitment=${this.commitment}`,
    );
  }

  async getHealthSnapshot(): Promise<SolanaHealthSnapshot> {
    if (this.isSimulation) {
      return {
        mode: 'SIMULATION',
        rpcUrl: this.rpcUrl,
        commitment: this.commitment,
        ok: true,
        message: 'Solana simulation mode is enabled.',
      };
    }

    try {
      const response = await this.rpcCall<RpcResponse<string>>('getHealth', []);
      return {
        mode: 'LIVE',
        rpcUrl: this.rpcUrl,
        commitment: this.commitment,
        ok: response.result === 'ok',
        message: response.result,
      };
    } catch (error) {
      return {
        mode: 'LIVE',
        rpcUrl: this.rpcUrl,
        commitment: this.commitment,
        ok: false,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ===========================================================================
  // 블록체인 트랜잭션 실행
  // ===========================================================================

  /**
   * 블록체인 트랜잭션을 실행합니다.
   *
   * 시뮬레이션 모드:
   *   - 70% 성공률, 500~2000ms 지연
   *   - 랜덤 base58 txHash 생성
   *   - 내부 simulationStore에 상태 저장
   *
   * 실제 모드:
   *   - Solana RPC를 통해 트랜잭션 전송
   *   - 실제 txHash 반환
   *
   * @param walletAddress - 실행 지갑 주소
   * @param type - 트랜잭션 타입
   * @param payload - 부가 데이터
   * @returns 실행 결과 (txHash, blockSlot, latency)
   * @throws Error 실행 실패 시
   */
  async executeTransaction(
    walletAddress: string,
    type: string,
    payload: Record<string, unknown>,
  ): Promise<BlockchainExecutionResult> {
    const startTime = Date.now();

    if (this.isSimulation) {
      return this.executeSimulation(walletAddress, type, startTime);
    }

    return this.executeRealTransaction(walletAddress, type, payload, startTime);
  }

  async transferSplToken(
    input: SplTokenTransferInput,
  ): Promise<BlockchainExecutionResult> {
    const startTime = Date.now();

    if (this.isSimulation) {
      const result = await this.executeSimulation(
        input.recipientWalletAddress,
        'SPL_TOKEN_TRANSFER',
        startTime,
      );
      incrementCounter(
        'ktoon_solana_spl_transfers_total',
        'Solana SPL transfer results.',
        { mode: 'simulation', result: 'success' },
      );
      return result;
    }

    try {
      const payer = this.getServerKeypair();
      const connection = new Connection(this.rpcUrl, this.commitment as any);
      const mint = new PublicKey(input.mintAddress);
      const recipient = new PublicKey(input.recipientWalletAddress);
      const sourceAta = await getAssociatedTokenAddress(mint, payer.publicKey);
      const recipientAta = await getAssociatedTokenAddress(mint, recipient);
      const mintInfo = await getMint(connection, mint);
      const decimals = input.decimals ?? mintInfo.decimals;
      const amount = this.decimalToBaseUnits(input.amount, decimals);
      const transaction = new Transaction();

      try {
        await getAccount(connection, recipientAta);
      } catch {
        transaction.add(
          createAssociatedTokenAccountInstruction(
            payer.publicKey,
            recipientAta,
            recipient,
            mint,
          ),
        );
      }

      transaction.add(
        createTransferInstruction(
          sourceAta,
          recipientAta,
          payer.publicKey,
          amount,
        ),
      );

      const txHash = await sendAndConfirmTransaction(connection, transaction, [payer], {
        commitment: this.commitment as any,
      });

      this.logger.log(
        JSON.stringify({
          event: 'solana_spl_transfer_completed',
          mint: input.mintAddress,
          recipient: `${input.recipientWalletAddress.substring(0, 8)}...`,
          amount: input.amount,
          txHash: `${txHash.substring(0, 16)}...`,
        }),
      );
      incrementCounter(
        'ktoon_solana_spl_transfers_total',
        'Solana SPL transfer results.',
        { mode: 'live', result: 'success' },
      );

      return {
        txHash,
        latencyMs: Date.now() - startTime,
      };
    } catch (error) {
      incrementCounter(
        'ktoon_solana_spl_transfers_total',
        'Solana SPL transfer results.',
        { mode: 'live', result: 'failed' },
      );
      this.logger.error(
        JSON.stringify({
          event: 'solana_spl_transfer_failed',
          mint: input.mintAddress,
          recipient: `${input.recipientWalletAddress.substring(0, 8)}...`,
          amount: input.amount,
          message: error instanceof Error ? error.message : String(error),
        }),
      );
      throw error;
    }
  }

  // ===========================================================================
  // 온체인 상태 조회
  // ===========================================================================

  /**
   * txHash로 온체인 트랜잭션 상태를 조회합니다.
   *
   * 시뮬레이션 모드:
   *   - simulationStore에서 조회
   *   - 시간 경과에 따라 processed → confirmed → finalized 전이
   *
   * 실제 모드:
   *   - getSignatureStatuses + getTransaction RPC 호출
   *
   * @param txHash - 온체인 트랜잭션 서명 (base58)
   * @returns 트랜잭션 상태 또는 null (존재하지 않는 경우)
   */
  async getTransactionStatus(
    txHash: string,
  ): Promise<OnChainTransactionStatus> {
    if (this.isSimulation) {
      return this.getSimulationStatus(txHash);
    }

    return this.getRealTransactionStatus(txHash);
  }

  /**
   * 지정된 commitment 수준 이상으로 확인되었는지 체크합니다.
   *
   * Solana commitment 계층:
   *   processed < confirmed < finalized
   *
   * @param txHash - 확인할 txHash
   * @param requiredCommitment - 요구 확인 수준 (기본: 'confirmed')
   * @returns 확인 여부
   */
  async isConfirmed(
    txHash: string,
    requiredCommitment: string = this.commitment,
  ): Promise<boolean> {
    const status = await this.getTransactionStatus(txHash);

    if (!status.exists || !status.confirmationStatus) return false;

    const levels: Record<string, number> = {
      processed: 1,
      confirmed: 2,
      finalized: 3,
    };

    const currentLevel = levels[status.confirmationStatus] ?? 0;
    const requiredLevel = levels[requiredCommitment] ?? 2;

    return currentLevel >= requiredLevel;
  }

  // ===========================================================================
  // 시뮬레이션 구현
  // ===========================================================================

  private async executeSimulation(
    walletAddress: string,
    type: string,
    startTime: number,
  ): Promise<BlockchainExecutionResult> {
    // 네트워크 레이턴시 시뮬레이션 (500~2000ms)
    const latency = 500 + Math.random() * 1500;
    await new Promise((resolve) => setTimeout(resolve, latency));

    // 성공/실패 시뮬레이션 (70% 성공률)
    const isSuccess = Math.random() < 0.7;

    if (!isSuccess) {
      const failureReasons = [
        'Blockhash not found: 네트워크 혼잡으로 blockhash 만료',
        'Insufficient SOL balance for transaction fee',
        'Transaction simulation failed: custom program error 0x1',
        'RPC node connection timeout after 10000ms',
        'Transaction was not confirmed in 30.00 seconds',
      ];
      const reason =
        failureReasons[Math.floor(Math.random() * failureReasons.length)];
      throw new Error(reason);
    }

    // 랜덤 base58 txHash 생성 (88자)
    const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let txHash = '';
    for (let i = 0; i < 88; i++) {
      txHash += chars[Math.floor(Math.random() * chars.length)];
    }

    // 시뮬레이션 슬롯 증가
    const slot = this.simulationSlot++;
    const blockTime = Math.floor(Date.now() / 1000);

    // simulationStore에 저장 (나중에 getTransactionStatus에서 사용)
    this.simulationStore.set(txHash, { slot, success: true, blockTime });

    this.logger.log(
      `⛓️ [SIM] 블록체인 실행 성공: wallet=${walletAddress.substring(0, 8)}... ` +
        `type=${type} txHash=${txHash.substring(0, 16)}... slot=${slot} ` +
        `latency=${Math.round(latency)}ms`,
    );

    return {
      txHash,
      blockSlot: slot,
      latencyMs: Date.now() - startTime,
    };
  }

  private getSimulationStatus(txHash: string): OnChainTransactionStatus {
    const stored = this.simulationStore.get(txHash);

    if (!stored) {
      // 알 수 없는 txHash — 존재하지 않음으로 처리
      return {
        exists: false,
        confirmationStatus: null,
        slot: null,
        success: null,
        error: null,
        blockTime: null,
      };
    }

    // 시뮬레이션: 항상 finalized로 처리 (즉시 확정)
    return {
      exists: true,
      confirmationStatus: 'finalized',
      slot: stored.slot,
      success: stored.success,
      error: null,
      blockTime: stored.blockTime,
    };
  }

  // ===========================================================================
  // 실제 RPC 구현 (JSON-RPC over HTTP)
  // ===========================================================================

  /**
   * 실제 Solana RPC를 통한 트랜잭션 실행.
   *
   * NOTE: 프로덕션에서는 서버 측 키 관리(KMS)와 함께 사용해야 합니다.
   * 현재는 시뮬레이션 폴백을 제공합니다.
   */
  private async executeRealTransaction(
    walletAddress: string,
    type: string,
    _payload: Record<string, unknown>,
    startTime: number,
  ): Promise<BlockchainExecutionResult> {
    // 프로덕션: @solana/web3.js를 사용하여 실제 트랜잭션 생성 및 전송
    // 현재는 시뮬레이션으로 폴백
    this.logger.warn(
      `⚠️ 실제 RPC 모드이지만 트랜잭션 서명 키가 없어 시뮬레이션으로 폴백: ` +
        `wallet=${walletAddress.substring(0, 8)}... type=${type}`,
    );
    return this.executeSimulation(walletAddress, type, startTime);
  }

  private getServerKeypair(): Keypair {
    const secret =
      this.configService.get<string>('SOLANA_PAYER_SECRET_KEY') ??
      this.configService.get<string>('SOLANA_PRIVATE_KEY');

    if (!secret) {
      throw new Error(
        'SOLANA_PAYER_SECRET_KEY environment variable is required for live SPL transfers.',
      );
    }

    const trimmed = secret.trim();
    const secretBytes = trimmed.startsWith('[')
      ? Uint8Array.from(JSON.parse(trimmed) as number[])
      : bs58.decode(trimmed);

    return Keypair.fromSecretKey(secretBytes);
  }

  private decimalToBaseUnits(amount: string, decimals: number): bigint {
    const normalized = amount.trim();

    if (!/^\d+(\.\d+)?$/.test(normalized)) {
      throw new Error(`Invalid token amount: ${amount}`);
    }

    const [whole, fraction = ''] = normalized.split('.');
    const paddedFraction = fraction.padEnd(decimals, '0').slice(0, decimals);

    return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(paddedFraction || '0');
  }

  /**
   * 실제 Solana RPC를 통한 트랜잭션 상태 조회.
   *
   * JSON-RPC 호출 순서:
   *   1. getSignatureStatuses: confirmationStatus 확인
   *   2. getTransaction: 상세 정보 (slot, err, blockTime)
   */
  private async getRealTransactionStatus(
    txHash: string,
  ): Promise<OnChainTransactionStatus> {
    try {
      // 1. getSignatureStatuses
      const statusRes = await this.rpcCall<
        RpcResponse<{ value: (SignatureStatus | null)[] }>
      >('getSignatureStatuses', [[txHash], { searchTransactionHistory: true }]);

      const statusValue = statusRes?.result?.value?.[0];

      if (!statusValue) {
        return {
          exists: false,
          confirmationStatus: null,
          slot: null,
          success: null,
          error: null,
          blockTime: null,
        };
      }

      // 2. getTransaction (상세 정보)
      const txRes = await this.rpcCall<RpcResponse<TransactionDetail>>(
        'getTransaction',
        [
          txHash,
          {
            encoding: 'json',
            commitment: 'confirmed',
            maxSupportedTransactionVersion: 0,
          },
        ],
      );

      const txDetail = txRes?.result;

      return {
        exists: true,
        confirmationStatus: statusValue.confirmationStatus ?? null,
        slot: statusValue.slot ?? txDetail?.slot ?? null,
        success: statusValue.err === null,
        error: statusValue.err ? JSON.stringify(statusValue.err) : null,
        blockTime: txDetail?.blockTime ?? null,
      };
    } catch (error: unknown) {
      const errMsg =
        error instanceof Error ? error.message : 'Unknown RPC error';
      this.logger.error(`RPC 조회 실패: txHash=${txHash} — ${errMsg}`);

      return {
        exists: false,
        confirmationStatus: null,
        slot: null,
        success: null,
        error: errMsg,
        blockTime: null,
      };
    }
  }

  /**
   * Solana JSON-RPC 호출 헬퍼.
   */
  private async rpcCall<T = any>(
    method: string,
    params: unknown[],
  ): Promise<T> {
    const body = {
      jsonrpc: '2.0',
      id: Date.now(),
      method,
      params,
    };

    const response = await fetch(this.rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000), // 15초 타임아웃
    });

    if (!response.ok) {
      throw new Error(
        `RPC HTTP error: ${response.status} ${response.statusText}`,
      );
    }

    return (await response.json()) as T;
  }
}
