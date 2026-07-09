import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Status = 'PASS' | 'WARN' | 'FAIL' | 'SKIP';

interface Check {
  name: string;
  status: Status;
  detail: string;
}

function loadDotEnv() {
  const envPath = resolve(process.cwd(), process.env.STAGING_ENV_FILE ?? '.env');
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

function env(name: string) {
  return (process.env[name] ?? '').trim();
}

function isPlaceholder(value: string) {
  return (
    !value ||
    value.includes('<') ||
    value.includes('example.invalid') ||
    value.includes('replace-me') ||
    value.includes('your-')
  );
}

function required(name: string, options: { allowPlaceholder?: boolean } = {}) {
  const value = env(name);
  if (!value) return check(`env ${name}`, 'FAIL', 'missing');
  if (!options.allowPlaceholder && isPlaceholder(value)) {
    return check(`env ${name}`, 'FAIL', 'placeholder value');
  }
  return check(`env ${name}`, 'PASS', mask(value));
}

function optional(name: string) {
  const value = env(name);
  return check(`env ${name}`, value ? 'PASS' : 'SKIP', value ? mask(value) : 'not set');
}

function mask(value: string) {
  if (!value) return 'missing';
  if (/^https?:\/\//.test(value)) return value;
  if (value.length <= 12) return `${value.slice(0, 2)}...`;
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

function looksLikeStagingUrl(value: string) {
  return /staging|localhost|127\.0\.0\.1/i.test(value);
}

async function httpCheck(name: string, url: string) {
  if (!url || isPlaceholder(url)) {
    return check(name, 'SKIP', 'set a real URL to enable HTTP check');
  }

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return check(name, response.ok ? 'PASS' : 'FAIL', `status=${response.status}`);
  } catch (error) {
    return check(name, 'FAIL', error instanceof Error ? error.message : String(error));
  }
}

async function main() {
  loadDotEnv();

  const checks: Check[] = [];
  const strict = env('STAGING_PREFLIGHT_STRICT') !== 'false';
  const apiBaseUrl = env('API_BASE_URL') || env('NEXT_PUBLIC_API_BASE_URL');
  const frontendUrl = env('FRONTEND_URL') || env('CORS_ORIGIN');
  const solanaDeferred = env('STAGING_SOLANA_DEFERRED') !== 'false';

  checks.push(required('NODE_ENV', { allowPlaceholder: true }));
  checks.push(required('CORS_ORIGIN'));
  checks.push(required('AUTH_TOKEN_SECRET'));
  checks.push(required('DATABASE_URL'));
  checks.push(required('REDIS_HOST'));
  checks.push(required('REDIS_PORT'));
  checks.push(required('API_BASE_URL'));
  checks.push(required('NEXT_PUBLIC_API_BASE_URL'));
  checks.push(required('FRONTEND_URL'));
  checks.push(required('OBJECT_STORAGE_PROVIDER'));
  checks.push(required('S3_ENDPOINT'));
  checks.push(required('S3_BUCKET'));
  checks.push(required('S3_REGION', { allowPlaceholder: true }));
  checks.push(required('S3_ACCESS_KEY_ID'));
  checks.push(required('S3_SECRET_ACCESS_KEY'));
  checks.push(required('S3_PUBLIC_BASE_URL'));
  checks.push(required('STRIPE_SECRET_KEY'));
  checks.push(required('STRIPE_WEBHOOK_SECRET'));
  checks.push(required('PAYMENT_SUCCESS_URL'));
  checks.push(required('PAYMENT_CANCEL_URL'));
  checks.push(required('EXCHANGE_RATE_SYNC_ENABLED', { allowPlaceholder: true }));
  checks.push(required('EXCHANGE_RATE_HEALTH_ALLOW_STALE', { allowPlaceholder: true }));
  checks.push(required('EXCHANGE_RATE_REHEARSAL_MODE', { allowPlaceholder: true }));
  checks.push(optional('COINGECKO_API_KEY'));

  checks.push(
    check(
      'staging URL guard',
      looksLikeStagingUrl(`${apiBaseUrl} ${frontendUrl}`) ? 'PASS' : 'WARN',
      `API=${apiBaseUrl || 'missing'} FRONTEND=${frontendUrl || 'missing'}`,
    ),
  );

  checks.push(
    check(
      'exchange-rate stale policy',
      env('EXCHANGE_RATE_HEALTH_ALLOW_STALE') === 'false' ? 'PASS' : 'FAIL',
      `EXCHANGE_RATE_HEALTH_ALLOW_STALE=${env('EXCHANGE_RATE_HEALTH_ALLOW_STALE') || 'missing'}`,
    ),
  );

  if (solanaDeferred) {
    checks.push(check('Solana / KTN gate', 'SKIP', 'deferred until KTN mint issuance'));
  } else {
    checks.push(required('SOLANA_RPC_URL'));
    checks.push(required('SOLANA_PAYER_SECRET_KEY'));
    checks.push(required('KTN_MINT_ADDRESS'));
    checks.push(required('NEXT_PUBLIC_KTN_MINT_ADDRESS'));
  }

  checks.push(await httpCheck('API health', `${apiBaseUrl?.replace(/\/+$/, '')}/health`));

  for (const item of checks) {
    console.log(`[${item.status}] ${item.name}: ${item.detail}`);
  }

  const failStatuses: Status[] = strict ? ['FAIL', 'WARN'] : ['FAIL'];
  process.exitCode = checks.some((item) => failStatuses.includes(item.status)) ? 1 : 0;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
