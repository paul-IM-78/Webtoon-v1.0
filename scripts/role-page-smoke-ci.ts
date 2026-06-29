import {
  spawn,
  spawnSync,
  type ChildProcessWithoutNullStreams,
} from 'node:child_process';

const FRONTEND_PORT = process.env.FRONTEND_PORT ?? process.env.PORT_FRONTEND ?? '3000';
const BACKEND_PORT = process.env.BACKEND_PORT ?? process.env.PORT_BACKEND ?? '4000';
const FRONTEND_URL = process.env.FRONTEND_URL ?? `http://localhost:${FRONTEND_PORT}`;
const API_BASE_URL =
  process.env.API_BASE_URL ?? `http://localhost:${BACKEND_PORT}/api/v1`;
const SKIP_BUILD = process.env.SMOKE_SKIP_BUILD === '1';
const SKIP_DB_PREPARE = process.env.SMOKE_SKIP_DB_PREPARE === '1';
const READY_TIMEOUT_MS = Number(process.env.SMOKE_READY_TIMEOUT_MS ?? 180_000);

type ManagedProcess = {
  name: string;
  process: ChildProcessWithoutNullStreams;
  logs: string[];
  stopping: boolean;
};

function startProcess(
  name: string,
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv,
): ManagedProcess {
  const child = spawnCommand(command, args, {
    env: { ...process.env, ...env },
    stdio: 'pipe',
  }) as ChildProcessWithoutNullStreams;
  const managed: ManagedProcess = {
    name,
    process: child,
    logs: [],
    stopping: false,
  };

  child.stdout.on('data', (chunk: Buffer) => {
    const text = chunk.toString();
    managed.logs.push(text);
    process.stdout.write(`[${name}] ${text}`);
  });
  child.stderr.on('data', (chunk: Buffer) => {
    const text = chunk.toString();
    managed.logs.push(text);
    process.stderr.write(`[${name}] ${text}`);
  });
  child.on('exit', (code) => {
    if (!managed.stopping && code !== 0 && code !== null) {
      process.stderr.write(`[${name}] exited with ${code}\n`);
    }
  });

  return managed;
}

function quoteShellArg(value: string) {
  if (!/[\s"]/u.test(value)) return value;
  return `"${value.replace(/"/g, '\\"')}"`;
}

function spawnCommand(
  command: string,
  args: string[],
  options: {
    env: NodeJS.ProcessEnv;
    stdio: 'inherit' | 'pipe';
  },
) {
  if (process.platform === 'win32') {
    return spawn([command, ...args].map(quoteShellArg).join(' '), {
      env: options.env,
      shell: true,
      stdio: options.stdio,
    });
  }

  return spawn(command, args, {
    env: options.env,
    shell: false,
    stdio: options.stdio,
  });
}

async function waitForHttp(
  name: string,
  url: string,
  processes: ManagedProcess[],
  timeoutMs = READY_TIMEOUT_MS,
) {
  const startedAt = Date.now();
  let lastError = '';

  while (Date.now() - startedAt < timeoutMs) {
    const exited = processes.find((managed) => managed.process.exitCode !== null);
    if (exited) {
      throw new Error(
        [
          `${name} cannot become ready because ${exited.name} exited with ${exited.process.exitCode}.`,
          `Last ${exited.name} logs:`,
          tailLogs(exited),
        ].join('\n'),
      );
    }

    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (response.ok) {
        console.log(`PASS ${name} ready: ${url}`);
        return;
      }
      lastError = `${response.status} ${response.statusText}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  const logTail = processes
    .map((managed) => [`Last ${managed.name} logs:`, tailLogs(managed)].join('\n'))
    .join('\n\n');
  throw new Error(
    `${name} did not become ready at ${url} within ${timeoutMs}ms: ${lastError}\n${logTail}`,
  );
}

function runCommand(
  name: string,
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv,
) {
  return new Promise<void>((resolve, reject) => {
    const child = spawnCommand(command, args, {
      env: { ...process.env, ...env },
      stdio: 'inherit',
    });

    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${name} exited with ${code}`));
      }
    });
    child.on('error', reject);
  });
}

async function stop(processes: ManagedProcess[]) {
  await Promise.all(
    processes.map(
      (managed) =>
        new Promise<void>((resolve) => {
          if (managed.process.exitCode !== null) {
            resolve();
            return;
          }
          managed.stopping = true;
          managed.process.once('exit', () => resolve());
          killProcessTree(managed.process.pid);
          setTimeout(() => {
            if (managed.process.exitCode === null) {
              killProcessTree(managed.process.pid, true);
            }
            resolve();
          }, 3000).unref();
        }),
    ),
  );
}

function tailLogs(managed: ManagedProcess, maxLines = 40) {
  const lines = managed.logs.join('').split(/\r?\n/).filter(Boolean);
  return lines.slice(-maxLines).join('\n') || '(no logs captured)';
}

function killProcessTree(pid: number | undefined, force = false) {
  if (!pid) return;

  if (process.platform === 'win32') {
    const args = ['/pid', String(pid), '/t'];
    if (force) args.push('/f');
    spawnSync('taskkill', args, {
      shell: false,
      stdio: 'ignore',
    });
    return;
  }

  try {
    process.kill(pid, force ? 'SIGKILL' : 'SIGTERM');
  } catch {
    // Process may already be gone.
  }
}

async function main() {
  console.log('K-TOON role-page CI smoke starting...');
  console.log(`Frontend: ${FRONTEND_URL}`);
  console.log(`API:      ${API_BASE_URL}`);

  if (!SKIP_DB_PREPARE) {
    await runCommand('local database prepare', 'npm', ['run', 'db:prepare:local'], {
      NODE_ENV: 'test',
    });
  } else {
    console.log('SKIP local database prepare (SMOKE_SKIP_DB_PREPARE=1).');
  }

  if (!SKIP_BUILD) {
    await runCommand('backend build', 'npm', ['run', 'build', '-w', 'apps/backend'], {});
    await runCommand('frontend build', 'npm', ['run', 'build', '-w', 'apps/frontend'], {
      NEXT_PUBLIC_API_BASE_URL: API_BASE_URL,
    });
  } else {
    console.log('SKIP build (SMOKE_SKIP_BUILD=1).');
  }

  const backend = startProcess(
    'backend',
    'npm',
    ['run', 'start', '-w', 'apps/backend'],
    {
      NODE_ENV: 'test',
      PORT: BACKEND_PORT,
      CORS_ORIGIN: FRONTEND_URL,
    },
  );

  const frontend = startProcess(
    'frontend',
    'npm',
    ['run', 'start', '-w', 'apps/frontend'],
    {
      NODE_ENV: 'test',
      PORT: FRONTEND_PORT,
      NEXT_PUBLIC_API_BASE_URL: API_BASE_URL,
    },
  );

  const processes = [backend, frontend];

  try {
    await waitForHttp('backend', `${API_BASE_URL}/health`, processes);
    await waitForHttp('frontend', `${FRONTEND_URL}/wallet`, processes);
    await runCommand('role-page smoke', 'npm', ['run', 'test:role-pages'], {
      FRONTEND_URL,
      API_BASE_URL,
    });
  } finally {
    await stop(processes);
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
