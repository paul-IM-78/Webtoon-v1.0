import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Status = 'PASS' | 'FAIL' | 'WARN' | 'SKIP';

interface Check {
  name: string;
  status: Status;
  detail: string;
}

interface SyncStatusResponse {
  success?: boolean;
  data?: {
    latest: {
      id: string;
      rateUsd: string;
      rateBrl: string | null;
      rateJpy: string | null;
      rateKrw: string | null;
      source: string;
      capturedAt: string;
    } | null;
    ageSeconds: number | null;
    stale: boolean;
    staleAfterSeconds: number;
    cronEnabled: boolean;
  };
}

interface HealthResponse {
  status?: string;
  dependencies?: {
    exchangeRate?: {
      status?: string;
      details?: unknown;
    };
  };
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

async function readJson<T>(url: string, init?: RequestInit): Promise<{
  response: Response;
  body: string;
  json: T | null;
}> {
  const response = await fetch(url, init);
  const body = await response.text();
  let json: T | null = null;

  try {
    json = JSON.parse(body) as T;
  } catch {
    json = null;
  }

  return { response, body, json };
}

function isLocalApi(apiBaseUrl: string) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\//.test(
    `${apiBaseUrl}/`,
  );
}

async function main() {
  loadDotEnv();

  const checks: Check[] = [];
  const apiBaseUrl = (
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    ''
  ).replace(/\/+$/, '');
  const mode =
    process.env.EXCHANGE_RATE_REHEARSAL_MODE ??
    (isLocalApi(apiBaseUrl) ? 'record-local' : 'sync');

  checks.push(
    check('env API_BASE_URL', apiBaseUrl ? 'PASS' : 'FAIL', apiBaseUrl || 'missing'),
  );
  checks.push(check('rehearsal mode', 'PASS', mode));

  if (!apiBaseUrl) return print(checks);

  const before = await readJson<SyncStatusResponse>(
    `${apiBaseUrl}/exchange-rate/sync/status`,
  );
  checks.push(
    check(
      'sync status before',
      before.response.ok && before.json?.data ? 'PASS' : 'FAIL',
      `status=${before.response.status} stale=${before.json?.data?.stale ?? 'unknown'} age=${before.json?.data?.ageSeconds ?? 'unknown'}`,
    ),
  );

  if (!before.response.ok || !before.json?.data) return print(checks);

  if (before.json.data.stale) {
    if (mode === 'record-local') {
      const payload = {
        rateUsd: Number(process.env.EXCHANGE_RATE_REHEARSAL_USD ?? 0.12),
        rateBrl: Number(process.env.EXCHANGE_RATE_REHEARSAL_BRL ?? 0.62),
        rateJpy: Number(process.env.EXCHANGE_RATE_REHEARSAL_JPY ?? 18.5),
        rateKrw: Number(process.env.EXCHANGE_RATE_REHEARSAL_KRW ?? 165),
        source: process.env.EXCHANGE_RATE_REHEARSAL_SOURCE ?? 'local-health-refresh',
      };
      const recorded = await readJson(`${apiBaseUrl}/exchange-rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      checks.push(
        check(
          'record local exchange rate',
          recorded.response.ok ? 'PASS' : 'FAIL',
          `status=${recorded.response.status} body=${recorded.body.slice(0, 200)}`,
        ),
      );
    } else if (mode === 'sync') {
      const synced = await readJson(`${apiBaseUrl}/exchange-rate/sync`, {
        method: 'POST',
      });
      checks.push(
        check(
          'provider exchange-rate sync',
          synced.response.ok ? 'PASS' : 'FAIL',
          `status=${synced.response.status} body=${synced.body.slice(0, 200)}`,
        ),
      );
    } else {
      checks.push(
        check(
          'exchange-rate refresh',
          'SKIP',
          `unsupported mode=${mode}; use record-local or sync`,
        ),
      );
    }
  } else {
    checks.push(check('exchange-rate refresh', 'SKIP', 'latest rate is not stale'));
  }

  const after = await readJson<SyncStatusResponse>(
    `${apiBaseUrl}/exchange-rate/sync/status`,
  );
  checks.push(
    check(
      'sync status after',
      after.response.ok && after.json?.data && !after.json.data.stale
        ? 'PASS'
        : 'FAIL',
      `status=${after.response.status} stale=${after.json?.data?.stale ?? 'unknown'} age=${after.json?.data?.ageSeconds ?? 'unknown'}`,
    ),
  );

  const health = await readJson<HealthResponse>(`${apiBaseUrl}/health`);
  checks.push(
    check(
      'health exchange-rate dependency',
      health.response.ok &&
        health.json?.dependencies?.exchangeRate?.status === 'ok'
        ? 'PASS'
        : 'FAIL',
      `status=${health.response.status} app=${health.json?.status ?? 'unknown'} exchangeRate=${health.json?.dependencies?.exchangeRate?.status ?? 'unknown'}`,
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
