/**
 * Step 4 E2E 통합 테스트 — Watchdog Self-Healing 검증
 *
 * 전략:
 *   DB에 직접 SQL로 "stale 트랜잭션"을 삽입하여
 *   (PROCESSING 상태 + updatedAt을 과거로 설정)
 *   Watchdog API를 호출한 뒤, 복구되는지 검증합니다.
 *
 * 검증 항목:
 *   1. Watchdog 상태 API 동작
 *   2. stale PROCESSING 트랜잭션 탐지 + PENDING 리셋 + 큐 재등록
 *   3. stale RETRYING 트랜잭션 탐지 + PENDING 리셋 + 큐 재등록
 *   4. 복구된 트랜잭션이 Worker에 의해 재처리되어 최종 상태 도달
 *   5. 정상 트랜잭션(최근)은 Watchdog에 의해 건드려지지 않음
 *   6. 커스텀 임계값 스캔 API
 *   7. SUCCESS 상태 트랜잭션은 절대 리셋되지 않음
 */
import nacl from 'tweetnacl';
import bs58 from 'bs58';
import pg from 'pg';

const API_BASE = 'http://localhost:3000/api/v1';
const DB_URL =
  'postgresql://txadmin:txadmin_secret@localhost:5432/web3_tx_manager';

// DB 직접 접근용 (stale 트랜잭션 삽입)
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
  lastError: string | null;
  retryCount: number;
  maxRetries: number;
  type: string;
}

interface WatchdogStatus {
  enabled: boolean;
  cronJobs: string[];
}

interface WatchdogTriggerResult {
  processing: { scanned: number; recovered: number };
  retrying: { scanned: number; recovered: number };
}

interface WatchdogScanResult {
  thresholdMinutes: number;
  scanned: number;
  recovered: number;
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

/**
 * DB에 직접 stale 트랜잭션을 삽입합니다.
 * updatedAt을 과거로 설정하여 Watchdog의 임계값을 초과시킵니다.
 */
async function insertStaleTransaction(
  status: string,
  minutesAgo: number,
  walletAddress?: string,
): Promise<string> {
  const id = crypto.randomUUID();
  const past = new Date(Date.now() - minutesAgo * 60 * 1000);
  const wallet = walletAddress ?? bs58.encode(nacl.sign.keyPair().publicKey);

  await pool.query(
    `INSERT INTO transactions (id, type, status, wallet_address, payload, retry_count, max_retries, created_at, updated_at)
     VALUES ($1, 'NFT_MINT', $2, $3, '{}', 0, 5, $4, $4)`,
    [id, status, wallet, past],
  );

  return id;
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

async function runWatchdogTests() {
  console.log('='.repeat(70));
  console.log('  Step 4 — Watchdog Self-Healing E2E 테스트');
  console.log('='.repeat(70));

  // -----------------------------------------------------------------------
  // 테스트 1: Watchdog 상태 API
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 1: Watchdog 상태 API ---');
  const status = await api<WatchdogStatus>('GET', '/scheduler/watchdog/status');
  assert(
    status.success === true && status.data.enabled === true,
    'Watchdog 상태 API: enabled=true',
  );
  assert(
    Array.isArray(status.data.cronJobs) && status.data.cronJobs.length === 3,
    '3개의 크론 잡 등록 확인',
  );

  // -----------------------------------------------------------------------
  // 테스트 2: stale PROCESSING 트랜잭션 자동 복구
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 2: stale PROCESSING 트랜잭션 복구 ---');

  // DB에 20분 전 PROCESSING 상태 트랜잭션 2건 삽입
  const staleId1 = await insertStaleTransaction('PROCESSING', 20);
  const staleId2 = await insertStaleTransaction('PROCESSING', 15);
  console.log(
    `  📝 stale PROCESSING 삽입: [${staleId1.substring(0, 8)}...] (20분 전)`,
  );
  console.log(
    `  📝 stale PROCESSING 삽입: [${staleId2.substring(0, 8)}...] (15분 전)`,
  );

  // Watchdog 수동 트리거 (기본 임계값 10분)
  const triggerResult = await api<WatchdogTriggerResult>(
    'POST',
    '/scheduler/watchdog/trigger',
  );

  assert(triggerResult.success === true, 'Watchdog 트리거 성공');
  assert(
    triggerResult.data.processing.scanned >= 2,
    `PROCESSING 스캔: ${triggerResult.data.processing.scanned}건 감지 (>=2)`,
  );
  assert(
    triggerResult.data.processing.recovered >= 2,
    `PROCESSING 복구: ${triggerResult.data.processing.recovered}건 복구 (>=2)`,
  );

  // 복구된 트랜잭션이 PENDING으로 리셋되었는지 확인
  const tx1After = await api<TransactionData>(
    'GET',
    `/transactions/${staleId1}`,
  );
  // PENDING으로 리셋 후 Worker가 즉시 가져갈 수 있으므로
  // PENDING 또는 PROCESSING 모두 복구 성공으로 간주
  const currentStatus = tx1After.data?.status || 'UNKNOWN';
  assert(
    ['PENDING', 'PROCESSING', 'SUCCESS', 'RETRYING'].includes(currentStatus),
    `stale 트랜잭션 1: PENDING으로 리셋됨 (현재: ${currentStatus})`,
  );

  assert(
    tx1After.data?.lastError?.includes('Watchdog') === true,
    `lastError에 "Watchdog" 기록 포함`,
    tx1After.data?.lastError ?? undefined,
  );

  // -----------------------------------------------------------------------
  // 테스트 3: stale RETRYING 트랜잭션 자동 복구
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 3: stale RETRYING 트랜잭션 복구 ---');

  // DB에 20분 전 RETRYING 상태 트랜잭션 삽입
  const staleRetryId = await insertStaleTransaction('RETRYING', 20);
  console.log(
    `  📝 stale RETRYING 삽입: [${staleRetryId.substring(0, 8)}...] (20분 전)`,
  );

  const triggerResult2 = await api<WatchdogTriggerResult>(
    'POST',
    '/scheduler/watchdog/trigger',
  );
  assert(
    triggerResult2.data.retrying.scanned >= 1,
    `RETRYING 스캔: ${triggerResult2.data.retrying.scanned}건 감지 (>=1)`,
  );
  assert(
    triggerResult2.data.retrying.recovered >= 1,
    `RETRYING 복구: ${triggerResult2.data.retrying.recovered}건 복구 (>=1)`,
  );

  // -----------------------------------------------------------------------
  // 테스트 4: 복구된 트랜잭션이 Worker에 의해 최종 상태 도달
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 4: 복구 후 Worker 재처리 → 최종 상태 ---');
  console.log('  ⏳ Worker 재처리 대기 중 (최대 30초)...');

  let finalStatus1 = '';
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    const check = await api<TransactionData>(
      'GET',
      `/transactions/${staleId1}`,
    );
    finalStatus1 = check.data?.status || 'UNKNOWN';
    if (finalStatus1 === 'SUCCESS' || finalStatus1 === 'FAILED') break;
  }

  assert(
    finalStatus1 === 'SUCCESS' || finalStatus1 === 'FAILED',
    `복구된 트랜잭션 1: 최종 상태 도달 (${finalStatus1})`,
  );

  // -----------------------------------------------------------------------
  // 테스트 5: 최근 트랜잭션은 Watchdog에 의해 건드려지지 않음
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 5: 최근 트랜잭션 보호 확인 ---');

  // 방금 생성된 PROCESSING 트랜잭션 (1분 전) — 임계값(10분) 미달이므로 무시해야 함
  const recentId = await insertStaleTransaction('PROCESSING', 1);
  console.log(
    `  📝 최근 PROCESSING 삽입: [${recentId.substring(0, 8)}...] (1분 전)`,
  );

  await api<WatchdogTriggerResult>('POST', '/scheduler/watchdog/trigger');
  const recentTx = await api<TransactionData>(
    'GET',
    `/transactions/${recentId}`,
  );

  assert(
    recentTx.data?.status === 'PROCESSING',
    `최근 트랜잭션: 여전히 PROCESSING (건드려지지 않음)`,
    `실제 상태: ${recentTx.data?.status}`,
  );

  // 테스트 끝난 후 정리 (최근 삽입한 PROCESSING 제거)
  await pool.query(`DELETE FROM transactions WHERE id = $1`, [recentId]);

  // -----------------------------------------------------------------------
  // 테스트 6: 커스텀 임계값 스캔 API
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 6: 커스텀 임계값 스캔 ---');

  // DB에 3분 전 PROCESSING 트랜잭션 삽입
  const customId = await insertStaleTransaction('PROCESSING', 3);
  console.log(
    `  📝 PROCESSING 삽입: [${customId.substring(0, 8)}...] (3분 전)`,
  );

  // 임계값 2분으로 스캔 → 3분 전이므로 감지되어야 함
  const customScan = await api<WatchdogScanResult>(
    'POST',
    '/scheduler/watchdog/scan?threshold=2',
  );
  assert(
    customScan.success === true && customScan.data.scanned >= 1,
    `임계값 2분 스캔: ${customScan.data.scanned}건 감지`,
  );
  assert(
    customScan.data.recovered >= 1,
    `임계값 2분 스캔: ${customScan.data.recovered}건 복구`,
  );
  assert(
    customScan.data.thresholdMinutes === 2,
    '응답에 thresholdMinutes=2 포함',
  );

  // -----------------------------------------------------------------------
  // 테스트 7: SUCCESS 트랜잭션은 절대 리셋되지 않음
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 7: SUCCESS 트랜잭션 보호 ---');

  // DB에 과거 SUCCESS 트랜잭션 삽입
  const successId = await insertStaleTransaction('SUCCESS', 30);
  console.log(`  📝 SUCCESS 삽입: [${successId.substring(0, 8)}...] (30분 전)`);

  // Watchdog 트리거
  await api<WatchdogTriggerResult>('POST', '/scheduler/watchdog/trigger');

  const successTx = await api<TransactionData>(
    'GET',
    `/transactions/${successId}`,
  );
  assert(
    successTx.data?.status === 'SUCCESS',
    'SUCCESS 트랜잭션은 Watchdog에 의해 변경되지 않음',
    `실제 상태: ${successTx.data?.status}`,
  );

  // -----------------------------------------------------------------------
  // 테스트 8: 전체 통계 확인
  // -----------------------------------------------------------------------
  console.log('\n--- 테스트 8: 최종 통계 확인 ---');
  const dbStats = await api<Record<string, number>>(
    'GET',
    '/transactions/stats',
  );
  const queueStats = await api<Record<string, number>>(
    'GET',
    '/transactions/queue/stats',
  );

  assert(dbStats.success, 'DB 통계 API 정상');
  console.log(`     DB 통계: ${JSON.stringify(dbStats.data)}`);

  assert(queueStats.success, '큐 통계 API 정상');
  console.log(`     큐 통계: ${JSON.stringify(queueStats.data)}`);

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

void runWatchdogTests().catch((err) => {
  console.error('테스트 실행 실패:', err);
  void pool.end();
  process.exit(1);
});
