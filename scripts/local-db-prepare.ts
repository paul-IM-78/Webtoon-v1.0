import { spawnSync } from 'node:child_process';
import { Client } from 'pg';

const DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://ktoon_admin:ktoon_secret@localhost:5433/ktoon_dev?schema=public';
const SHADOW_DATABASE_URL =
  process.env.SHADOW_DATABASE_URL ??
  'postgresql://ktoon_admin:ktoon_secret@localhost:5433/ktoon_shadow?schema=public';

function databaseName(connectionString: string) {
  const url = new URL(connectionString);
  return url.pathname.replace(/^\//, '');
}

function maintenanceConnectionString(connectionString: string) {
  const url = new URL(connectionString);
  url.pathname = '/postgres';
  url.search = '';
  return url.toString();
}

function quoteIdentifier(identifier: string) {
  return `"${identifier.replace(/"/g, '""')}"`;
}

function quoteShellArg(value: string) {
  if (!/[\s"]/u.test(value)) return value;
  return `"${value.replace(/"/g, '\\"')}"`;
}

async function ensureDatabase(connectionString: string) {
  const dbName = databaseName(connectionString);
  const client = new Client({
    connectionString: maintenanceConnectionString(connectionString),
  });

  await client.connect();
  try {
    const existing = await client.query<{ datname: string }>(
      'select datname from pg_database where datname = $1',
      [dbName],
    );

    if (existing.rowCount === 0) {
      await client.query(`create database ${quoteIdentifier(dbName)}`);
      console.log(`Created database ${dbName}.`);
    } else {
      console.log(`Database ${dbName} already exists.`);
    }
  } finally {
    await client.end();
  }
}

function run(command: string, args: string[]) {
  console.log(`\n> ${command} ${args.join(' ')}`);
  const result = spawnSync([command, ...args].map(quoteShellArg).join(' '), {
    shell: true,
    stdio: 'inherit',
  });

  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed.`);
  }
}

async function main() {
  console.log('Preparing K-TOON local database...');
  await ensureDatabase(DATABASE_URL);
  await ensureDatabase(SHADOW_DATABASE_URL);

  run('npm', ['run', 'db:migrate:deploy']);
  run('npm', ['run', 'db:generate']);
  run('npm', ['run', 'db:seed']);

  console.log('\nLocal database is ready.');
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
