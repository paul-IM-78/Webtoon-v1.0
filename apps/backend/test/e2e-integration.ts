/**
 * End-to-end integration test script.
 *
 * Generates a real Ed25519 keypair, signs a message, and tests
 * the full transaction creation flow against the running API.
 */
import nacl from 'tweetnacl';
import bs58 from 'bs58';

const API_BASE = 'http://localhost:3000/api/v1';

interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  error?: string;
  message?: string;
  status?: string; // For health check
}

interface TransactionData {
  id: string;
  status: string;
  txHash: string | null;
  lastError: string | null;
  retryCount: number;
  maxRetries: number;
  type: string;
  walletAddress: string;
}

/**
 * Helper: Make an HTTP request and parse JSON response
 */
async function apiRequest<T = any>(
  method: string,
  path: string,
  body?: unknown,
): Promise<ApiResponse<T>> {
  const url = `${API_BASE}${path}`;
  const options: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(url, options);
  const json = (await res.json()) as ApiResponse<T>;
  return json;
}

/**
 * Generate a wallet keypair and sign a message
 */
function createSignedPayload(message: string): {
  signature: string;
  message: string;
  walletAddress: string;
  keypair: nacl.SignKeyPair;
} {
  const keypair = nacl.sign.keyPair();
  const walletAddress = bs58.encode(keypair.publicKey);
  const messageBytes = new TextEncoder().encode(message);
  const signatureBytes = nacl.sign.detached(messageBytes, keypair.secretKey);
  const signature = bs58.encode(signatureBytes);

  return { signature, message, walletAddress, keypair };
}

async function runTests() {
  console.log('='.repeat(70));
  console.log('  Web3 Transaction Management System — E2E Integration Tests');
  console.log('='.repeat(70));
  let passed = 0;
  let failed = 0;

  // -----------------------------------------------------------------------
  // Test 1: Health Check
  // -----------------------------------------------------------------------
  console.log('\n--- Test 1: Health Check ---');
  const health = await apiRequest<{ status: string }>('GET', '/health');
  if (health.status === 'ok' || health.data?.status === 'ok') {
    console.log('  ✅ PASS: Health endpoint returns ok');
    passed++;
  } else {
    console.log('  ❌ FAIL:', JSON.stringify(health));
    failed++;
  }

  // -----------------------------------------------------------------------
  // Test 2: Reject missing signature
  // -----------------------------------------------------------------------
  console.log('\n--- Test 2: Reject Missing Signature ---');
  const noSig = await apiRequest('POST', '/transactions', {
    type: 'NFT_MINT',
    walletAddress: 'SomeWallet',
  });
  if (!noSig.success && noSig.error === 'SIGNATURE_VERIFICATION_FAILED') {
    console.log('  ✅ PASS: Missing signature correctly rejected (401)');
    passed++;
  } else {
    console.log('  ❌ FAIL:', JSON.stringify(noSig));
    failed++;
  }

  // -----------------------------------------------------------------------
  // Test 3: Reject invalid signature (wrong key)
  // -----------------------------------------------------------------------
  console.log('\n--- Test 3: Reject Invalid Signature ---');
  const { signature, message } = createSignedPayload('Test message');
  const { walletAddress: differentWallet } = createSignedPayload('Other');
  const badSig = await apiRequest('POST', '/transactions', {
    type: 'NFT_MINT',
    signature,
    message,
    walletAddress: differentWallet, // Wrong wallet for this signature
  });
  if (!badSig.success && badSig.error === 'SIGNATURE_VERIFICATION_FAILED') {
    console.log('  ✅ PASS: Invalid signature correctly rejected (401)');
    passed++;
  } else {
    console.log('  ❌ FAIL:', JSON.stringify(badSig));
    failed++;
  }

  // -----------------------------------------------------------------------
  // Test 4: Successfully create a transaction with valid signature
  // -----------------------------------------------------------------------
  console.log('\n--- Test 4: Create Transaction with Valid Signature ---');
  const payload = createSignedPayload('Authorize NFT Mint');
  const createRes = await apiRequest<TransactionData>('POST', '/transactions', {
    type: 'NFT_MINT',
    signature: payload.signature,
    message: payload.message,
    walletAddress: payload.walletAddress,
    payload: { nftName: 'Cool NFT #1', metadataUri: 'ipfs://QmXyz...' },
    maxRetries: 3,
    idempotencyKey: 'test-idem-001',
  });

  let txId: string | undefined;
  if (createRes.success && createRes.data?.id) {
    txId = createRes.data.id;
    const txData = createRes.data;
    console.log('  ✅ PASS: Transaction created');
    console.log(`     ID:     ${txData.id}`);
    console.log(`     Status: ${txData.status}`);
    console.log(`     Type:   ${txData.type}`);
    console.log(`     Wallet: ${txData.walletAddress.substring(0, 12)}...`);
    console.log(`     Retries: ${txData.retryCount}/${txData.maxRetries}`);
    passed++;
  } else {
    console.log('  ❌ FAIL:', JSON.stringify(createRes));
    failed++;
  }

  // -----------------------------------------------------------------------
  // Test 5: Idempotency — same key returns same transaction
  // -----------------------------------------------------------------------
  console.log('\n--- Test 5: Idempotency Check ---');
  const payload2 = createSignedPayload('Authorize NFT Mint');
  const idemRes = await apiRequest<TransactionData>('POST', '/transactions', {
    type: 'NFT_MINT',
    signature: payload2.signature,
    message: payload2.message,
    walletAddress: payload2.walletAddress,
    idempotencyKey: 'test-idem-001', // Same key
  });
  if (idemRes.success && idemRes.data?.id === txId) {
    console.log('  ✅ PASS: Idempotency key returned existing transaction');
    passed++;
  } else {
    console.log('  ❌ FAIL:', JSON.stringify(idemRes));
    failed++;
  }

  // -----------------------------------------------------------------------
  // Test 6: Get transaction by ID
  // -----------------------------------------------------------------------
  console.log('\n--- Test 6: Get Transaction by ID ---');
  if (txId) {
    const getRes = await apiRequest<TransactionData>(
      'GET',
      `/transactions/${txId}`,
    );
    if (getRes.success && getRes.data?.id === txId) {
      console.log('  ✅ PASS: Transaction retrieved by ID');
      passed++;
    } else {
      console.log('  ❌ FAIL:', JSON.stringify(getRes));
      failed++;
    }
  } else {
    console.log('  ⏭ SKIP: No transaction ID from previous test');
  }

  // -----------------------------------------------------------------------
  // Test 7: Get transactions by wallet
  // -----------------------------------------------------------------------
  console.log('\n--- Test 7: Get Transactions by Wallet ---');
  const walletRes = await apiRequest(
    'GET',
    `/transactions/wallet/${payload.walletAddress}`,
  );
  if (
    walletRes.success &&
    Array.isArray(walletRes.data) &&
    walletRes.data.length > 0
  ) {
    console.log(
      `  ✅ PASS: Found ${walletRes.data.length} transaction(s) for wallet`,
    );
    passed++;
  } else {
    console.log('  ❌ FAIL:', JSON.stringify(walletRes));
    failed++;
  }

  // -----------------------------------------------------------------------
  // Test 8: Get stats (should show at least 1 transaction in any state)
  // Note: With BullMQ Worker active (Step 3+), the transaction may have
  //       already transitioned from PENDING to PROCESSING/SUCCESS by now.
  // -----------------------------------------------------------------------
  console.log('\n--- Test 8: Transaction Stats ---');
  const statsRes = await apiRequest<Record<string, number>>(
    'GET',
    '/transactions/stats',
  );
  if (
    statsRes.success &&
    statsRes.data !== undefined &&
    statsRes.data.total >= 1
  ) {
    console.log('  ✅ PASS: Stats show at least 1 transaction');
    console.log('     Stats:', JSON.stringify(statsRes.data));
    passed++;
  } else {
    console.log('  ❌ FAIL:', JSON.stringify(statsRes));
    failed++;
  }

  // -----------------------------------------------------------------------
  // Test 9: Get non-existent transaction (404)
  // -----------------------------------------------------------------------
  console.log('\n--- Test 9: Get Non-Existent Transaction ---');
  const notFoundRes = await apiRequest(
    'GET',
    '/transactions/00000000-0000-4000-8000-000000000000',
  );
  if (!notFoundRes.success) {
    console.log('  ✅ PASS: Non-existent transaction returns error');
    passed++;
  } else {
    console.log('  ❌ FAIL:', JSON.stringify(notFoundRes));
    failed++;
  }

  // -----------------------------------------------------------------------
  // Test 10: DTO validation — invalid type
  // -----------------------------------------------------------------------
  console.log('\n--- Test 10: DTO Validation — Invalid Type ---');
  const badPayload = createSignedPayload('Bad type test');
  const badTypeRes = await apiRequest('POST', '/transactions', {
    type: 'INVALID_TYPE',
    signature: badPayload.signature,
    message: badPayload.message,
    walletAddress: badPayload.walletAddress,
  });
  if (!badTypeRes.success) {
    console.log('  ✅ PASS: Invalid transaction type correctly rejected');
    passed++;
  } else {
    console.log('  ❌ FAIL:', JSON.stringify(badTypeRes));
    failed++;
  }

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

runTests().catch((err) => {
  console.error('Test runner failed:', err);
  process.exit(1);
});
