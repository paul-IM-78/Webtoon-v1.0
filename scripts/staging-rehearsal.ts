import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Status = 'PASS' | 'FAIL' | 'SKIP';

interface StepResult {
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

function enabled(key: string) {
  return ['1', 'true', 'yes', 'on'].includes((process.env[key] ?? '').toLowerCase());
}

function quoteShellArg(value: string) {
  if (!/[\s"]/u.test(value)) return value;
  return `"${value.replace(/"/g, '\\"')}"`;
}

function run(name: string, command: string, args: string[], extraEnv: NodeJS.ProcessEnv = {}) {
  console.log(`\n== ${name} ==`);
  const executable = process.platform === 'win32' ? 'cmd.exe' : command;
  const executableArgs =
    process.platform === 'win32'
      ? ['/d', '/s', '/c', [command, ...args].map(quoteShellArg).join(' ')]
      : args;
  const result = spawnSync(executable, executableArgs, {
    cwd: process.cwd(),
    env: { ...process.env, ...extraEnv },
    shell: false,
    stdio: 'inherit',
  });

  if (result.error) {
    return {
      name,
      status: 'FAIL' as const,
      detail: result.error.message,
    };
  }

  return {
    name,
    status: result.status === 0 ? ('PASS' as const) : ('FAIL' as const),
    detail: `exit=${result.status}`,
  };
}

async function healthCheck() {
  const baseUrl = (
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    'http://localhost:4000/api/v1'
  ).replace(/\/+$/, '');

  try {
    const response = await fetch(`${baseUrl}/health`, {
      signal: AbortSignal.timeout(5000),
    });
    const body = await response.text();
    let status = 'unknown';
    try {
      status = (JSON.parse(body) as { status?: string }).status ?? 'unknown';
    } catch {
      status = 'unparseable';
    }
    return {
      name: 'staging health',
      status: response.ok && status === 'ok' ? ('PASS' as const) : ('FAIL' as const),
      detail: `http=${response.status} app=${status} body=${body.slice(0, 240)}`,
    };
  } catch (error) {
    return {
      name: 'staging health',
      status: 'FAIL' as const,
      detail: error instanceof Error ? error.message : String(error),
    };
  }
}

async function main() {
  loadDotEnv();
  const results: StepResult[] = [];

  if (!enabled('STAGING_REHEARSAL_SKIP_PREFLIGHT')) {
    results.push(run('staging preflight', 'npm', ['run', 'staging:preflight']));
  } else {
    results.push({
      name: 'staging preflight',
      status: 'SKIP',
      detail: 'STAGING_REHEARSAL_SKIP_PREFLIGHT=true',
    });
  }

  if (!enabled('STAGING_REHEARSAL_SKIP_EXCHANGE_RATE')) {
    results.push(
      run('exchange-rate rehearsal', 'npm', ['run', 'exchange-rate:rehearsal'], {
        EXCHANGE_RATE_REHEARSAL_MODE:
          process.env.EXCHANGE_RATE_REHEARSAL_MODE || 'sync',
      }),
    );
  } else {
    results.push({
      name: 'exchange-rate rehearsal',
      status: 'SKIP',
      detail: 'STAGING_REHEARSAL_SKIP_EXCHANGE_RATE=true',
    });
  }

  if (!enabled('STAGING_REHEARSAL_SKIP_HEALTH')) {
    results.push(await healthCheck());
  } else {
    results.push({
      name: 'staging health',
      status: 'SKIP',
      detail: 'STAGING_REHEARSAL_SKIP_HEALTH=true',
    });
  }

  if (!enabled('STAGING_REHEARSAL_SKIP_STORAGE')) {
    results.push(
      run('storage rehearsal', 'npm', ['run', 'storage:rehearsal'], {
        STORAGE_REHEARSAL_WRITE: process.env.STORAGE_REHEARSAL_WRITE || 'true',
        STORAGE_REHEARSAL_CHECK_PUBLIC_URL:
          process.env.STORAGE_REHEARSAL_CHECK_PUBLIC_URL || 'true',
      }),
    );
  } else {
    results.push({
      name: 'storage rehearsal',
      status: 'SKIP',
      detail: 'STAGING_REHEARSAL_SKIP_STORAGE=true',
    });
  }

  if (!enabled('STAGING_REHEARSAL_SKIP_STRIPE')) {
    results.push(run('stripe webhook rehearsal', 'npm', ['run', 'stripe:webhook:rehearsal']));
  } else {
    results.push({
      name: 'stripe webhook rehearsal',
      status: 'SKIP',
      detail: 'STAGING_REHEARSAL_SKIP_STRIPE=true',
    });
  }

  console.log('\nStaging rehearsal summary');
  for (const item of results) {
    console.log(`[${item.status}] ${item.name}: ${item.detail}`);
  }

  process.exitCode = results.some((item) => item.status === 'FAIL') ? 1 : 0;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
