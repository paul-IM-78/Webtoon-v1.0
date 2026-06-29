/**
 * Step 3 E2E 통합 테스트 — BullMQ Producer-Consumer 전체 플로우 검증
 *
 * 검증 항목:
 *   1. 트랜잭션 생성 시 큐에 자동 등록되는지
 *   2. Worker가 Job을 소비하여 상태가 PENDING → PROCESSING → (SUCCESS|RETRYING) 로 전이되는지
 *   3. 큐 통계 API가 정상 동작하는지
 *   4. 다수의 트랜잭션 동시 생성/처리 시나리오
 *   5. Idempotency key 중복 시 큐에 재등록되지 않는지
 */
import nacl from 'tweetnacl';
import bs58 from 'bs58';

const API_BASE = 'http://localhost:3000/api/v1';

interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
  queued?: boolean;
}

interface TransactionData {
  id: string;
  status: string;
  txHash: string | null;
  lastError: string | null;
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

async function runQueueFlowTests() {
  console.log('='.repeat(70));
  console.log('  Step 3 — BullMQ Producer-Consumer 전체 플로우 E2E 테스트');
  console.log('='.repeat(70));

  // -----------------------------------------------------------------------
  // 사전 정리: 이전 테스트 데이터 영향 방지를 위해 DB 초기화 (통계만 확인)
  // -----------------------------------------------------------------------

  // -----------------------------------------------------------------------
  // 테스트 1: 큐 통계 API 동작 확인
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 1: 큐 통계 API ---');
  const queueStats = await api<Record<string, number>>(
    'GET',
    '/transactions/queue/stats',
  );
  assert(
    queueStats.success === true &&
      typeof queueStats.data.waiting === 'number' &&
      typeof queueStats.data.active === 'number',
    '큐 통계 API가 waiting, active, completed, failed, delayed 반환',
    JSON.stringify(queueStats.data),
  );

  // -----------------------------------------------------------------------
  // 테스트 2: 트랜잭션 생성 시 큐에 등록되는지 확인
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 2: 트랜잭션 생성 → 큐 등록 ---');
  const payload = createSignedPayload('큐 등록 테스트');
  const createRes = await api<TransactionData>('POST', '/transactions', {
    type: 'NFT_MINT',
    ...payload,
    payload: { nftName: 'Queue Test NFT' },
    idempotencyKey: `queue-test-${Date.now()}-1`,
  });

  assert(
    createRes.success === true && createRes.queued === true,
    '트랜잭션 생성 응답에 queued=true 포함',
    JSON.stringify({ success: createRes.success, queued: createRes.queued }),
  );

  assert(
    createRes.data?.status === 'PENDING',
    '생성 직후 상태는 PENDING',
    `실제 상태: ${createRes.data?.status}`,
  );

  const txId = createRes.data?.id;

  // -----------------------------------------------------------------------
  // 테스트 3: Worker가 Job을 처리하여 상태 전이가 발생하는지 확인
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 3: Worker 처리 → 상태 전이 확인 ---');
  console.log('  ⏳ Worker 처리 대기 중 (최대 15초)...');

  let finalStatus = 'PENDING';
  for (let i = 0; i < 30; i++) {
    await sleep(500);
    const tx = await api<TransactionData>('GET', `/transactions/${txId}`);
    finalStatus = tx.data?.status || 'UNKNOWN';
    if (
      finalStatus === 'SUCCESS' ||
      finalStatus === 'FAILED' ||
      finalStatus === 'RETRYING'
    ) {
      break;
    }
  }

  assert(
    finalStatus !== 'PENDING',
    `트랜잭션이 PENDING에서 벗어남 → 현재 상태: ${finalStatus}`,
  );

  assert(
    ['SUCCESS', 'FAILED', 'RETRYING', 'PROCESSING'].includes(finalStatus),
    `유효한 상태 전이 발생: ${finalStatus}`,
  );

  // -----------------------------------------------------------------------
  // 테스트 4: SUCCESS인 경우 txHash가 존재하는지 확인
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 4: 성공 시 txHash 확인 ---');
  if (finalStatus === 'SUCCESS') {
    const tx = await api<TransactionData>('GET', `/transactions/${txId}`);
    assert(
      tx.data !== undefined &&
        tx.data.txHash !== null &&
        tx.data.txHash.length > 0,
      `SUCCESS 트랜잭션에 txHash 존재: ${tx.data?.txHash?.substring(0, 20)}...`,
    );
  } else {
    console.log(
      `  ⏭ 스킵: 현재 상태가 ${finalStatus}이므로 txHash 확인 불가 (시뮬레이션 30% 실패율)`,
    );
  }

  // -----------------------------------------------------------------------
  // 테스트 5: 다수 트랜잭션 동시 생성 + 전체 처리 대기
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 5: 다수 트랜잭션 동시 생성 (5개) ---');
  const txIds: string[] = [];

  const createPromises = Array.from({ length: 5 }, (_, i) => {
    const p = createSignedPayload(`동시 처리 테스트 ${i}`);
    return api<TransactionData>('POST', '/transactions', {
      type: i % 2 === 0 ? 'NFT_MINT' : 'TOKEN_TRANSFER',
      ...p,
      payload: { index: i },
      idempotencyKey: `batch-test-${Date.now()}-${i}`,
    });
  });

  const results = await Promise.all(createPromises);
  for (const r of results) {
    if (r.success && r.data?.id) {
      txIds.push(r.data.id);
    }
  }

  assert(txIds.length === 5, `5개 트랜잭션 모두 생성 성공 (${txIds.length}/5)`);

  const allQueued = results.every((r) => r.queued === true);
  assert(allQueued, '5개 트랜잭션 모두 큐에 등록됨 (queued=true)');

  // 처리 완료 대기 (최대 60초 — 재시도 포함)
  console.log('  ⏳ 5개 트랜잭션 처리 대기 중 (최대 60초)...');
  const startTime = Date.now();
  let allSettled = false;

  while (Date.now() - startTime < 60_000) {
    await sleep(2000);
    const statusChecks = await Promise.all(
      txIds.map((id) => api<TransactionData>('GET', `/transactions/${id}`)),
    );
    const statuses = statusChecks.map((r) => r.data?.status || 'UNKNOWN');

    const terminalStates = ['SUCCESS', 'FAILED'];
    allSettled = statuses.every((s) => terminalStates.includes(s));

    const counts: Record<string, number> = {};
    for (const s of statuses) {
      counts[s] = (counts[s] || 0) + 1;
    }
    console.log(
      `     ${Math.round((Date.now() - startTime) / 1000)}초 경과 — ` +
        Object.entries(counts)
          .map(([k, v]) => `${k}:${v}`)
          .join(' | '),
    );

    if (allSettled) break;
  }

  assert(allSettled, '모든 트랜잭션이 최종 상태(SUCCESS/FAILED)에 도달');

  // 최종 상태 집계
  if (allSettled) {
    const finalChecks = await Promise.all(
      txIds.map((id) => api<TransactionData>('GET', `/transactions/${id}`)),
    );
    const successCount = finalChecks.filter(
      (r) => r.data?.status === 'SUCCESS',
    ).length;
    const failedCount = finalChecks.filter(
      (r) => r.data?.status === 'FAILED',
    ).length;

    console.log(
      `     최종 결과: SUCCESS=${successCount} FAILED=${failedCount} (시뮬레이션 70% 성공률)`,
    );

    // 70% 성공률이니 적어도 1개는 성공해야 함 (5개 중)
    assert(successCount >= 1, `최소 1개 이상 SUCCESS (${successCount}/5)`);
  }

  // -----------------------------------------------------------------------
  // 테스트 6: Idempotency 중복 시 큐 재등록 방지
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 6: Idempotency 중복 시 큐 재등록 방지 ---');
  const idemPayload = createSignedPayload('Idempotency 중복 테스트');
  const idemKey = `idem-dup-test-${Date.now()}`;

  // 첫 번째 요청
  const first = await api<TransactionData>('POST', '/transactions', {
    type: 'GENERIC',
    ...idemPayload,
    idempotencyKey: idemKey,
  });
  assert(first.success && first.queued === true, '첫 요청: queued=true');

  // 약간 대기 후 동일 키로 재요청
  await sleep(1000);
  const idemPayload2 = createSignedPayload('Idempotency 중복 테스트 2');
  const second = await api<TransactionData>('POST', '/transactions', {
    type: 'GENERIC',
    ...idemPayload2,
    idempotencyKey: idemKey,
  });
  assert(
    second.success && second.data?.id === first.data?.id,
    '중복 요청: 동일 트랜잭션 반환',
  );
  // Idempotency hit인 경우 이미 처리됐으므로 queued=false여야 함
  assert(second.queued === false, '중복 요청: queued=false (이미 큐에 등록됨)');

  // -----------------------------------------------------------------------
  // 테스트 7: DB 통계와 큐 통계 확인
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 7: 최종 통계 확인 ---');
  const dbStats = await api<Record<string, number>>(
    'GET',
    '/transactions/stats',
  );
  const finalQueueStats = await api<Record<string, number>>(
    'GET',
    '/transactions/queue/stats',
  );

  assert(dbStats.success, 'DB 통계 API 정상 동작');
  console.log(`     DB 통계: ${JSON.stringify(dbStats.data)}`);

  assert(finalQueueStats.success, '큐 통계 API 정상 동작');
  console.log(`     큐 통계: ${JSON.stringify(finalQueueStats.data)}`);

  // -----------------------------------------------------------------------
  // 테스트 8: RETRYING 상태에서 재시도 후 최종 상태 도달 확인
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 8: retryCount 증가 확인 ---');
  // FAILED 상태인 트랜잭션의 retryCount가 0보다 커야 함
  const failedTxIds = [];
  for (const id of txIds) {
    const tx = await api<TransactionData>('GET', `/transactions/${id}`);
    if (tx.data?.status === 'FAILED') {
      failedTxIds.push(id);
      assert(
        tx.data.retryCount > 0,
        `FAILED 트랜잭션 [${id.substring(0, 8)}...] retryCount=${tx.data.retryCount} (>0)`,
      );
      assert(
        tx.data.lastError !== null && tx.data.lastError.length > 0,
        `FAILED 트랜잭션 [${id.substring(0, 8)}...] lastError 존재`,
      );
    }
  }
  if (failedTxIds.length === 0) {
    console.log('  ⏭ 스킵: FAILED 트랜잭션 없음 (전부 SUCCESS)');
  }

  // -----------------------------------------------------------------------
  // 결과 요약
  // -----------------------------------------------------------------------
  console.log('\n' + '='.repeat(70));
  console.log(
    `  결과: ${passed}개 통과, ${failed}개 실패 (총 ${passed + failed}개 테스트)`,
  );
  console.log('='.repeat(70));

  process.exit(failed > 0 ? 1 : 0);
}

runQueueFlowTests().catch((err) => {
  console.error('테스트 실행 실패:', err);
  process.exit(1);
});
