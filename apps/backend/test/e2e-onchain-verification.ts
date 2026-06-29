/**
 * Step 5 E2E 통합 테스트 — 온체인 최종 확인 (On-Chain Verification)
 *
 * 전략:
 *   1. 트랜잭션을 생성하여 Worker가 SUCCESS + txHash까지 처리하도록 대기
 *   2. 단건 검증 API로 온체인 상태 확인
 *   3. 배치 검증 트리거로 미검증 트랜잭션 일괄 검증
 *   4. 검증 완료 후 onchainVerified=true, blockSlot 존재 확인
 *   5. 검증 통계 API 확인
 *   6. 이미 검증된 트랜잭션 재검증 (중복 실행 안전성)
 *   7. txHash 없는 트랜잭션 검증 시도 (에러 처리)
 *   8. DB 필드(onchainVerified, blockSlot, confirmedAt) 직접 확인
 *
 * 검증 항목:
 *   ✓ SolanaService 시뮬레이션 모드에서 txHash 생성 및 검증
 *   ✓ BlockchainVerificationService 단건/배치 검증
 *   ✓ ConfirmationScheduler 수동 트리거
 *   ✓ BlockchainController REST API
 *   ✓ Prisma 스키마 확장 필드 (onchainVerified, blockSlot, confirmedAt)
 *   ✓ 응답 DTO에 새 필드 포함
 */
import nacl from 'tweetnacl';
import bs58 from 'bs58';
import pg from 'pg';

const API_BASE = 'http://localhost:3000/api/v1';
const DB_URL =
  'postgresql://txadmin:txadmin_secret@localhost:5432/web3_tx_manager';

const pool = new pg.Pool({ connectionString: DB_URL });

interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
}

interface TransactionData {
  id: string;
  status: string;
  txHash: string | null;
  onchainVerified: boolean;
  blockSlot: number | null;
  confirmedAt: string | null;
  retryCount: number;
  maxRetries: number;
  type: string;
}

function createSignedPayload(message: string): {
  signature: string;
  message: string;
  walletAddress: string;
} {
  const keypair = nacl.sign.keyPair();
  const walletAddress = bs58.encode(keypair.publicKey);
  const messageBytes = new TextEncoder().encode(message);
  const signatureBytes = nacl.sign.detached(messageBytes, keypair.secretKey);
  const signature = bs58.encode(signatureBytes);
  return { signature, message, walletAddress };
}

async function api<T = any>(
  method: string,
  path: string,
  body?: unknown,
): Promise<ApiResponse<T>> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return (await res.json()) as ApiResponse<T>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, details?: string) {
  if (condition) {
    console.log(`  ✅ ${testName}`);
    passed++;
  } else {
    console.log(
      `  ❌ ${testName}` + (details ? `\n     상세: ${details}` : ''),
    );
    failed++;
  }
}

async function runOnchainVerificationTests() {
  console.log('='.repeat(70));
  console.log('  Step 5 — On-Chain Verification E2E 테스트');
  console.log('='.repeat(70));

  // -----------------------------------------------------------------------
  // 사전 준비: 기존 데이터 정리 + 새 트랜잭션 생성
  // -----------------------------------------------------------------------
  console.log('\n--- 사전 준비: 트랜잭션 생성 + SUCCESS 대기 ---');

  // 기존 데이터 삭제
  await pool.query('DELETE FROM transactions');
  console.log('  🗑️ 기존 데이터 삭제 완료');

  // 트랜잭션 3개 생성
  const txIds: string[] = [];
  for (let i = 0; i < 3; i++) {
    const p = createSignedPayload(`온체인 검증 테스트 ${i}`);
    const res = await api<TransactionData>('POST', '/transactions', {
      type: 'NFT_MINT',
      ...p,
      payload: { testIndex: i },
      idempotencyKey: `onchain-verify-${Date.now()}-${i}`,
    });
    if (res.success && res.data?.id) {
      txIds.push(res.data.id);
    }
  }
  assert(txIds.length === 3, `3개 트랜잭션 생성 성공 (${txIds.length}/3)`);

  // SUCCESS 상태까지 대기 (최대 60초)
  console.log('  ⏳ Worker 처리 대기 중 (SUCCESS 목표, 최대 60초)...');
  let successIds: string[] = [];
  const waitStart = Date.now();

  while (Date.now() - waitStart < 60_000) {
    await sleep(2000);
    const checks = await Promise.all(
      txIds.map((id) => api<TransactionData>('GET', `/transactions/${id}`)),
    );
    successIds = checks
      .filter((r) => r.data?.status === 'SUCCESS')
      .map((r) => r.data.id);

    const counts: Record<string, number> = {};
    for (const c of checks) {
      const s = c.data?.status || 'UNKNOWN';
      counts[s] = (counts[s] || 0) + 1;
    }
    console.log(
      `     ${Math.round((Date.now() - waitStart) / 1000)}초 경과 — ` +
        Object.entries(counts)
          .map(([k, v]) => `${k}:${v}`)
          .join(' | '),
    );

    if (successIds.length >= 1) break;
  }

  assert(
    successIds.length >= 1,
    `최소 1개 이상 SUCCESS (${successIds.length}개)`,
  );

  const targetTxId = successIds[0];
  if (!targetTxId) {
    console.log('  ⚠️ SUCCESS 트랜잭션이 없어 나머지 테스트 스킵');
    await pool.end();
    process.exit(1);
  }

  // SUCCESS인 트랜잭션의 txHash 확인
  const targetTx = await api<TransactionData>(
    'GET',
    `/transactions/${targetTxId}`,
  );
  assert(
    targetTx.data !== undefined &&
      targetTx.data.txHash !== null &&
      targetTx.data.txHash.length > 0,
    `SUCCESS 트랜잭션에 txHash 존재: ${targetTx.data?.txHash?.substring(0, 20)}...`,
  );

  // -----------------------------------------------------------------------
  // 테스트 1: 검증 통계 API — 미검증 상태
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 1: 검증 통계 (미검증 상태) ---');
  const statsBefore = await api<{
    totalSuccess: number;
    unverified: number;
    verified: number;
    verificationRate: string;
  }>('GET', '/blockchain/verification/stats');
  assert(statsBefore.success === true, '검증 통계 API 정상');
  assert(
    statsBefore.data.totalSuccess >= 1,
    `총 SUCCESS: ${statsBefore.data.totalSuccess} (>=1)`,
  );
  assert(
    statsBefore.data.unverified >= 1,
    `미검증: ${statsBefore.data.unverified} (>=1)`,
  );
  assert(
    statsBefore.data.verified === 0,
    `검증 완료: ${statsBefore.data.verified} (아직 0)`,
  );
  console.log(`     검증률: ${statsBefore.data.verificationRate}`);

  // -----------------------------------------------------------------------
  // 테스트 2: 단건 검증 API (onchainVerified=false → verified=true)
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 2: 단건 온체인 검증 ---');
  const verifyResult = await api<{
    verified: boolean;
    confirmationStatus: string;
    blockSlot: number;
    txHash: string;
  }>('GET', `/blockchain/verify/${targetTxId}`);
  assert(verifyResult.success === true, '단건 검증 API 호출 성공');
  assert(
    verifyResult.data?.verified === true,
    `검증 결과: verified=${verifyResult.data?.verified}`,
  );
  assert(
    verifyResult.data?.confirmationStatus === 'finalized',
    `확인 상태: ${verifyResult.data?.confirmationStatus}`,
  );
  assert(
    verifyResult.data?.blockSlot !== null && verifyResult.data?.blockSlot > 0,
    `블록 슬롯: ${verifyResult.data?.blockSlot}`,
  );
  assert(verifyResult.data?.txHash === targetTx.data?.txHash, 'txHash 일치');

  // -----------------------------------------------------------------------
  // 테스트 3: 검증 후 DB 필드 확인 (GET /transactions/:id)
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 3: 검증 후 DB 필드 확인 ---');
  const verifiedTx = await api<TransactionData>(
    'GET',
    `/transactions/${targetTxId}`,
  );
  assert(
    verifiedTx.data?.onchainVerified === true,
    'DTO: onchainVerified=true',
  );
  assert(
    verifiedTx.data?.blockSlot !== null,
    `DTO: blockSlot=${verifiedTx.data?.blockSlot}`,
  );
  assert(
    verifiedTx.data?.confirmedAt !== null,
    `DTO: confirmedAt=${verifiedTx.data?.confirmedAt}`,
  );

  // DB 직접 확인
  const dbRow = await pool.query<{
    onchain_verified: boolean;
    block_slot: number | null;
    confirmed_at: Date | null;
  }>(
    `SELECT onchain_verified, block_slot, confirmed_at FROM transactions WHERE id = $1`,
    [targetTxId],
  );
  assert(dbRow.rows[0]?.onchain_verified === true, 'DB: onchain_verified=true');
  assert(
    dbRow.rows[0]?.block_slot !== null,
    `DB: block_slot=${dbRow.rows[0]?.block_slot}`,
  );
  assert(dbRow.rows[0]?.confirmed_at !== null, 'DB: confirmed_at NOT NULL');

  // -----------------------------------------------------------------------
  // 테스트 4: 이미 검증된 트랜잭션 재검증 (중복 안전성)
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 4: 이미 검증된 트랜잭션 재검증 ---');
  const reVerify = await api<{ verified: boolean }>(
    'GET',
    `/blockchain/verify/${targetTxId}`,
  );
  assert(
    reVerify.success === true && reVerify.data?.verified === true,
    '재검증도 verified=true (멱등성)',
  );

  // -----------------------------------------------------------------------
  // 테스트 5: 배치 검증 트리거
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 5: 배치 검증 트리거 ---');
  const batchResult = await api<{
    scanned: number;
    verified: number;
    failed: number;
    pending: number;
  }>('POST', '/blockchain/verify/batch');
  assert(batchResult.success === true, '배치 검증 API 호출 성공');
  console.log(
    `     배치 결과: scanned=${batchResult.data.scanned} ` +
      `verified=${batchResult.data.verified} ` +
      `failed=${batchResult.data.failed} ` +
      `pending=${batchResult.data.pending}`,
  );

  // 배치 검증 후 추가 SUCCESS 트랜잭션도 검증되었는지 확인
  for (const id of successIds) {
    const tx = await api<TransactionData>('GET', `/transactions/${id}`);
    assert(
      tx.data?.onchainVerified === true,
      `트랜잭션 [${id.substring(0, 8)}] 검증 완료 확인`,
    );
  }

  // -----------------------------------------------------------------------
  // 테스트 6: 검증 통계 — 검증 후
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 6: 검증 통계 (검증 후) ---');
  const statsAfter = await api<{
    totalSuccess: number;
    verified: number;
    unverified: number;
    verificationRate: string;
  }>('GET', '/blockchain/verification/stats');
  assert(statsAfter.success === true, '검증 통계 API 정상');
  assert(
    statsAfter.data.verified >= 1,
    `검증 완료: ${statsAfter.data.verified} (>=1)`,
  );
  console.log(
    `     총 SUCCESS: ${statsAfter.data.totalSuccess} | ` +
      `검증: ${statsAfter.data.verified} | ` +
      `미검증: ${statsAfter.data.unverified} | ` +
      `검증률: ${statsAfter.data.verificationRate}`,
  );

  // -----------------------------------------------------------------------
  // 테스트 7: txHash 없는 트랜잭션 검증 시도
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 7: txHash 없는 트랜잭션 검증 ---');

  // PENDING 상태의 새 트랜잭션 직접 삽입 (txHash 없음)
  const noHashId = crypto.randomUUID();
  await pool.query(
    `INSERT INTO transactions (id, type, status, wallet_address, payload, retry_count, max_retries, onchain_verified, created_at, updated_at)
     VALUES ($1, 'NFT_MINT', 'PENDING', 'TestWalletNoHash123456789abcdef', '{}', 0, 5, false, NOW(), NOW())`,
    [noHashId],
  );

  const noHashVerify = await api<{ verified: boolean; error: string }>(
    'GET',
    `/blockchain/verify/${noHashId}`,
  );
  assert(
    noHashVerify.success === true && noHashVerify.data?.verified === false,
    'txHash 없는 트랜잭션: verified=false',
  );
  assert(
    noHashVerify.data?.error?.includes('no txHash'),
    `에러 메시지 포함: "${noHashVerify.data?.error?.substring(0, 50)}"`,
    noHashVerify.data?.error,
  );

  // 정리
  await pool.query(`DELETE FROM transactions WHERE id = $1`, [noHashId]);

  // -----------------------------------------------------------------------
  // 테스트 8: 존재하지 않는 트랜잭션 검증 시도
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 8: 존재하지 않는 트랜잭션 검증 ---');
  const fakeId = '00000000-0000-4000-8000-000000000000';
  const fakeVerify = await api<{ verified: boolean; error: string }>(
    'GET',
    `/blockchain/verify/${fakeId}`,
  );
  assert(
    fakeVerify.success === true && fakeVerify.data?.verified === false,
    '존재하지 않는 트랜잭션: verified=false',
  );
  assert(
    fakeVerify.data?.error?.includes('not found'),
    '에러에 "not found" 포함',
  );

  // -----------------------------------------------------------------------
  // 결과 요약
  // -----------------------------------------------------------------------
  await pool.end();

  console.log('\n' + '='.repeat(70));
  console.log(
    `  결과: ${passed}개 통과, ${failed}개 실패 (총 ${passed + failed}개 테스트)`,
  );
  console.log('='.repeat(70));

  process.exit(failed > 0 ? 1 : 0);
}

void runOnchainVerificationTests().catch((err) => {
  console.error('테스트 실행 실패:', err);
  void pool.end();
  process.exit(1);
});
