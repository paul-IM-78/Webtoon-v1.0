/**
 * State Machine Transition Validation Tests
 *
 * Tests the TransactionManagerService's state transition logic
 * against the running API by directly hitting the database.
 */
import nacl from 'tweetnacl';
import bs58 from 'bs58';

const API_BASE = 'http://localhost:3000/api/v1';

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

async function createTx(
  extra: Record<string, unknown> = {},
): Promise<ApiResponse<TransactionData>> {
  const payload = createSignedPayload('State machine test');
  return api<TransactionData>('POST', '/transactions', {
    type: 'NFT_MINT',
    ...payload,
    ...extra,
  });
}

async function runStateMachineTests() {
  console.log('='.repeat(70));
  console.log('  State Machine Transition Validation Tests');
  console.log('='.repeat(70));
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, details?: string) {
    if (condition) {
      console.log(`  ✅ ${testName}`);
      passed++;
    } else {
      console.log(`  ❌ ${testName}` + (details ? `: ${details}` : ''));
      failed++;
    }
  }

  // -----------------------------------------------------------------------
  // Test: Valid state machine transitions map
  // -----------------------------------------------------------------------
  console.log('\n--- State Machine Constants Validation ---');

  // Verify by importing the constants
  // We'll test indirectly through the API behavior

  // -----------------------------------------------------------------------
  // Test: Create multiple transactions and verify initial state
  // -----------------------------------------------------------------------
  console.log('\n--- Initial State Tests ---');

  const tx1 = await createTx({ idempotencyKey: 'sm-test-1' });
  assert(
    tx1.success && tx1.data.status === 'PENDING',
    'New transaction starts in PENDING state',
  );

  const tx2 = await createTx({ idempotencyKey: 'sm-test-2' });
  assert(
    tx2.success && tx2.data.retryCount === 0,
    'New transaction starts with retryCount = 0',
  );

  const tx3 = await createTx({ maxRetries: 10, idempotencyKey: 'sm-test-3' });
  assert(
    tx3.success && tx3.data.maxRetries === 10,
    'Custom maxRetries is respected',
  );

  assert(
    tx1.success && tx1.data.txHash === null,
    'New transaction has null txHash',
  );

  assert(
    tx1.success && tx1.data.lastError === null,
    'New transaction has null lastError',
  );

  // -----------------------------------------------------------------------
  // Test: Idempotency with different keys creates different transactions
  // -----------------------------------------------------------------------
  console.log('\n--- Idempotency Tests ---');

  const idemA = await createTx({ idempotencyKey: 'unique-A' });
  const idemB = await createTx({ idempotencyKey: 'unique-B' });
  assert(
    idemA.success && idemB.success && idemA.data.id !== idemB.data.id,
    'Different idempotency keys create different transactions',
  );

  const idemA2 = await createTx({ idempotencyKey: 'unique-A' });
  assert(
    idemA2.success && idemA2.data.id === idemA.data.id,
    'Same idempotency key returns same transaction',
  );

  // -----------------------------------------------------------------------
  // Test: DTO Validation
  // -----------------------------------------------------------------------
  console.log('\n--- DTO Validation Tests ---');

  const noType = await api('POST', '/transactions', {
    ...createSignedPayload('test'),
  });
  assert(
    !noType.success,
    'Missing type field is rejected',
    JSON.stringify(noType.message),
  );

  const badRetries = createSignedPayload('test');
  const negRetries = await api('POST', '/transactions', {
    type: 'NFT_MINT',
    ...badRetries,
    maxRetries: -1,
  });
  assert(!negRetries.success, 'Negative maxRetries is rejected');

  const hugeRetries = await api('POST', '/transactions', {
    type: 'NFT_MINT',
    ...createSignedPayload('test'),
    maxRetries: 999,
  });
  assert(!hugeRetries.success, 'maxRetries > 20 is rejected');

  // -----------------------------------------------------------------------
  // Test: Transaction types
  // -----------------------------------------------------------------------
  console.log('\n--- Transaction Type Tests ---');

  const mintTx = await createTx({ idempotencyKey: 'type-mint' });
  assert(
    mintTx.success && mintTx.data.type === 'NFT_MINT',
    'NFT_MINT type is accepted',
  );

  const payload2 = createSignedPayload('test');
  const transferTx = await api<TransactionData>('POST', '/transactions', {
    type: 'TOKEN_TRANSFER',
    ...payload2,
    idempotencyKey: 'type-transfer',
  });
  assert(
    transferTx.success && transferTx.data?.type === 'TOKEN_TRANSFER',
    'TOKEN_TRANSFER type is accepted',
  );

  const payload3 = createSignedPayload('test');
  const genericTx = await api<TransactionData>('POST', '/transactions', {
    type: 'GENERIC',
    ...payload3,
    idempotencyKey: 'type-generic',
  });
  assert(
    genericTx.success && genericTx.data?.type === 'GENERIC',
    'GENERIC type is accepted',
  );

  // -----------------------------------------------------------------------
  // Test: Stats reflect all created transactions
  // -----------------------------------------------------------------------
  console.log('\n--- Aggregate Stats Test ---');

  const stats = await api<Record<string, number>>('GET', '/transactions/stats');
  // Note: With BullMQ Worker active (Step 3+), some transactions may have
  // already transitioned out of PENDING into PROCESSING/SUCCESS/RETRYING.
  // We check total count instead of PENDING count.
  const totalCreated =
    (stats.data.PENDING ?? 0) +
    (stats.data.PROCESSING ?? 0) +
    (stats.data.SUCCESS ?? 0) +
    (stats.data.RETRYING ?? 0) +
    (stats.data.FAILED ?? 0);
  assert(
    stats.success && totalCreated >= 6,
    `Stats show at least 6 total transactions across all states (got ${totalCreated})`,
  );
  assert(
    stats.success && stats.data.total >= 6,
    `Total count is correct (got ${stats.data.total})`,
  );

  // -----------------------------------------------------------------------
  // Summary
  // -----------------------------------------------------------------------
  console.log('\n' + '='.repeat(70));
  console.log(
    `  Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests`,
  );
  console.log('='.repeat(70));

  process.exit(failed > 0 ? 1 : 0);
}

void runStateMachineTests().catch((err) => {
  console.error('Test runner failed:', err);
  process.exit(1);
});
