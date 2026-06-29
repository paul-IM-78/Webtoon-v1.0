import { createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Status = 'PASS' | 'FAIL' | 'SKIP';

interface Check {
  name: string;
  status: Status;
  detail: string;
}

function loadDotEnv() {
  const envPath = resolve(process.cwd(), '.env');
  if (!existsSync(envPath)) return;

  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    process.env[key] ??= value.replace(/^["']|["']$/g, '');
  }
}

function check(name: string, status: Status, detail: string): Check {
  return { name, status, detail };
}

function sign(rawBody: Buffer, secret: string) {
  const timestamp = Math.floor(Date.now() / 1000);
  const digest = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody.toString('utf8')}`)
    .digest('hex');

  return `t=${timestamp},v1=${digest}`;
}

async function main() {
  loadDotEnv();

  const checks: Check[] = [];
  const apiBaseUrl = (process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || '').replace(/\/+$/, '');
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const paymentId = process.env.STRIPE_REHEARSAL_PAYMENT_ID;
  const externalTxId = process.env.STRIPE_REHEARSAL_EXTERNAL_TX_ID || 'cs_rehearsal_local';

  checks.push(check('env STRIPE_SECRET_KEY', secretKey ? 'PASS' : 'FAIL', secretKey ? 'set' : 'missing'));
  checks.push(check('env STRIPE_WEBHOOK_SECRET', webhookSecret ? 'PASS' : 'FAIL', webhookSecret ? 'set' : 'missing'));
  checks.push(check('env API_BASE_URL', apiBaseUrl ? 'PASS' : 'FAIL', apiBaseUrl || 'missing'));
  checks.push(
    check(
      'env STRIPE_REHEARSAL_PAYMENT_ID',
      paymentId ? 'PASS' : 'SKIP',
      paymentId || 'set this to POST a signed completion event to the local/staging API',
    ),
  );

  if (!apiBaseUrl || !webhookSecret || !paymentId) {
    return print(checks);
  }

  const payload = {
    id: `evt_rehearsal_${Date.now()}`,
    type: 'checkout.session.completed',
    data: {
      object: {
        id: externalTxId,
        metadata: {
          paymentId,
        },
      },
    },
  };
  const rawBody = Buffer.from(JSON.stringify(payload));
  const response = await fetch(`${apiBaseUrl}/payments/webhooks/stripe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Stripe-Signature': sign(rawBody, webhookSecret),
    },
    body: rawBody,
  });

  const body = await response.text();
  checks.push(
    check(
      'signed webhook POST',
      response.ok ? 'PASS' : 'FAIL',
      `status=${response.status} body=${body.slice(0, 300)}`,
    ),
  );

  print(checks);
}

function print(checks: Check[]) {
  for (const item of checks) {
    console.log(`[${item.status}] ${item.name}: ${item.detail}`);
  }

  process.exitCode = checks.some((item) => item.status === 'FAIL') ? 1 : 0;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

