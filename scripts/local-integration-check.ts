import { spawnSync } from 'node:child_process';
import net from 'node:net';
import { Client } from 'pg';

type CheckStatus = 'PASS' | 'WARN' | 'FAIL' | 'SKIP';

interface CheckResult {
  name: string;
  status: CheckStatus;
  detail: string;
  next?: string;
}

const FRONTEND_URL = process.env.FRONTEND_URL ?? 'http://localhost:3000';
const API_BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';
const DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://ktoon_admin:ktoon_secret@localhost:5433/ktoon_dev?schema=public';
const REDIS_HOST = process.env.REDIS_HOST ?? 'localhost';
const REDIS_PORT = Number(process.env.REDIS_PORT ?? 6379);
const RUN_SMOKE = process.argv.includes('--smoke');

function formatStatus(status: CheckStatus) {
  return status.padEnd(4, ' ');
}

function printResult(result: CheckResult) {
  console.log(`${formatStatus(result.status)} ${result.name}`);
  console.log(`     ${result.detail}`);
  if (result.next) console.log(`     Next: ${result.next}`);
}

function isFailing(result: CheckResult) {
  return result.status === 'FAIL';
}

function errorMessage(error: unknown) {
  if (error instanceof AggregateError) {
    return error.errors
      .map((item) => (item instanceof Error ? item.message : String(item)))
      .filter(Boolean)
      .join('; ');
  }

  if (error instanceof Error) return error.message || error.name;
  return String(error);
}

function quoteShellArg(value: string) {
  if (!/[\s"]/u.test(value)) return value;
  return `"${value.replace(/"/g, '\\"')}"`;
}

async function checkHttp(name: string, url: string): Promise<CheckResult> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (response.ok) {
      return {
        name,
        status: 'PASS',
        detail: `${url} returned ${response.status}.`,
      };
    }

    return {
      name,
      status: 'FAIL',
      detail: `${url} returned ${response.status}.`,
      next: 'Check the service logs and confirm it is listening on the expected port.',
    };
  } catch (error) {
    return {
      name,
      status: 'FAIL',
      detail: `${url} is not reachable: ${errorMessage(error)}`,
      next:
        name === 'Backend health'
          ? 'Start PostgreSQL first, then run `npm run start:dev -w apps/backend`.'
          : 'Run `npm run dev -w apps/frontend`.',
    };
  }
}

async function checkTcp(name: string, host: string, port: number): Promise<CheckResult> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const timeout = setTimeout(() => {
      socket.destroy();
      resolve({
        name,
        status: 'FAIL',
        detail: `${host}:${port} did not accept a TCP connection within 3000ms.`,
      });
    }, 3000);

    socket.once('connect', () => {
      clearTimeout(timeout);
      socket.end();
      resolve({
        name,
        status: 'PASS',
        detail: `${host}:${port} is accepting TCP connections.`,
      });
    });

    socket.once('error', (error) => {
      clearTimeout(timeout);
      const code =
        typeof (error as NodeJS.ErrnoException).code === 'string'
          ? (error as NodeJS.ErrnoException).code
          : undefined;
      resolve({
        name,
        status: 'FAIL',
        detail: `${host}:${port} is not reachable: ${error.message || code || 'connection failed'}`,
      });
    });
  });
}

async function checkPostgres(): Promise<CheckResult> {
  const client = new Client({ connectionString: DATABASE_URL });

  try {
    await client.connect();
    await client.query('select 1');
    return {
      name: 'PostgreSQL connection',
      status: 'PASS',
      detail: 'Prisma DATABASE_URL is reachable.',
    };
  } catch (error) {
    return {
      name: 'PostgreSQL connection',
      status: 'FAIL',
      detail: errorMessage(error),
      next: 'Start Docker Desktop, run `docker compose up -d postgres`, then run migrations and seed.',
    };
  } finally {
    await client.end().catch(() => undefined);
  }
}

function checkDocker(): CheckResult {
  const result = spawnSync('docker', ['info'], {
    encoding: 'utf8',
    shell: false,
  });

  if (result.status === 0) {
    return {
      name: 'Docker daemon',
      status: 'PASS',
      detail: 'Docker is available.',
    };
  }

  const detail = (result.stderr || result.stdout || result.error?.message || '').trim();
  return {
    name: 'Docker daemon',
    status: 'WARN',
    detail: detail || 'Docker is not available from this shell.',
    next: 'Start Docker Desktop if you want to use the bundled PostgreSQL container.',
  };
}

function runCommand(name: string, command: string, args: string[]): CheckResult {
  const result = spawnSync([command, ...args].map(quoteShellArg).join(' '), {
    encoding: 'utf8',
    shell: true,
    stdio: 'pipe',
  });

  if (result.status === 0) {
    return {
      name,
      status: 'PASS',
      detail: `${command} ${args.join(' ')} completed successfully.`,
    };
  }

  return {
    name,
    status: 'FAIL',
    detail: (result.stderr || result.stdout || result.error?.message || '').trim(),
  };
}

function checkPrismaMigrations(): CheckResult {
  const result = spawnSync(
    [
      'npx',
      'prisma',
      'migrate',
      'status',
      '--schema',
      'prisma/schema.prisma',
    ]
      .map(quoteShellArg)
      .join(' '),
    {
      encoding: 'utf8',
      shell: true,
      stdio: 'pipe',
    },
  );

  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
  if (result.status === 0) {
    return {
      name: 'Prisma migrations',
      status: 'PASS',
      detail: 'All local migrations are applied.',
    };
  }

  return {
    name: 'Prisma migrations',
    status: 'FAIL',
    detail: output || 'Prisma migrate status failed.',
    next: 'Run `npm run db:prepare:local` or `npm run db:migrate:deploy && npm run db:seed`.',
  };
}

async function checkDevSeedData(): Promise<CheckResult> {
  const client = new Client({ connectionString: DATABASE_URL });
  const expectedRoles = ['USER', 'ARTIST', 'AGENCY_ADMIN', 'SUPER_ADMIN'];

  try {
    await client.connect();
    const users = await client.query<{ role: string }>(
      'select role from "User" where email in ($1, $2, $3, $4)',
      [
        'dev-user-1@ktoon.com',
        'dev-artist-1@ktoon.com',
        'dev-agency-admin-1@ktoon.com',
        'dev-super-admin-1@ktoon.com',
      ],
    );
    const roles = new Set(users.rows.map((row) => row.role));
    const missingRoles = expectedRoles.filter((role) => !roles.has(role));

    const agencyAssignments = await client.query<{ count: string }>(
      `select count(*)::text as count
       from "AgencyAdmin" aa
       join "User" u on u.id = aa."userId"
       where u.email = $1`,
      ['dev-agency-admin-1@ktoon.com'],
    );
    const assignmentCount = Number(agencyAssignments.rows[0]?.count ?? 0);

    if (missingRoles.length === 0 && assignmentCount > 0) {
      return {
        name: 'Development role seed data',
        status: 'PASS',
        detail: 'USER, ARTIST, AGENCY_ADMIN, and SUPER_ADMIN dev sessions are seeded.',
      };
    }

    const missing = [
      missingRoles.length ? `missing roles: ${missingRoles.join(', ')}` : '',
      assignmentCount === 0 ? 'AGENCY_ADMIN has no agency assignment' : '',
    ]
      .filter(Boolean)
      .join('; ');

    return {
      name: 'Development role seed data',
      status: 'FAIL',
      detail: missing,
      next: 'Run `npm run db:prepare:local` or `npm run db:seed`.',
    };
  } catch (error) {
    return {
      name: 'Development role seed data',
      status: 'FAIL',
      detail: errorMessage(error),
      next: 'Run `npm run db:prepare:local` after PostgreSQL is reachable.',
    };
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function main() {
  const results: CheckResult[] = [];

  results.push(checkDocker());
  results.push(await checkPostgres());
  results.push(checkPrismaMigrations());
  results.push(await checkDevSeedData());
  const redis = await checkTcp('Redis TCP connection', REDIS_HOST, REDIS_PORT);
  results.push(
    redis.status === 'PASS'
      ? redis
      : {
          ...redis,
          next: 'Start Redis on localhost:6379 or enable the Redis service in docker-compose.yml.',
        },
  );
  results.push(await checkHttp('Backend health', `${API_BASE_URL}/health`));
  results.push(await checkHttp('Frontend wallet route', `${FRONTEND_URL}/wallet`));

  const blocking = results.filter(isFailing);

  console.log('\nK-TOON local integration preflight\n');
  for (const result of results) printResult(result);

  if (blocking.length > 0) {
    console.log('\nPreflight blocked. Resolve FAIL items before running role-page smoke tests.');
    process.exitCode = 1;
    return;
  }

  if (!RUN_SMOKE) {
    console.log('\nPreflight passed. Run `npm run verify:local` to execute role-page smoke tests.');
    return;
  }

  console.log('\nRunning role-page smoke tests...\n');
  const smoke = runCommand('Role page smoke test', 'npm', ['run', 'test:role-pages']);
  printResult(smoke);
  if (smoke.status !== 'PASS') process.exitCode = 1;
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
