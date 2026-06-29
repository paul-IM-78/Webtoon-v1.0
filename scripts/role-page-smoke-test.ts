import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

type AuthRole = 'USER' | 'ARTIST' | 'AGENCY_ADMIN' | 'SUPER_ADMIN';

interface AuthSession {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: string;
  user: {
    id: string;
    email: string;
    nickname: string;
    role: AuthRole;
    walletAddress: string | null;
    ktnBalance?: string;
  };
}

interface CdpMessage {
  id?: number;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { message: string };
}

const FRONTEND_URL = process.env.FRONTEND_URL ?? 'http://localhost:3000';
const API_BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';
const CHROME_PORT = Number(process.env.CHROME_DEBUG_PORT ?? 9224);
const AUTH_SESSION_KEY = 'ktoon.auth.session';
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean) as string[];

const DASHBOARD_EXPECTATIONS: Record<AuthRole, string> = {
  USER: 'Reader dashboard',
  ARTIST: 'Artist performance dashboard',
  AGENCY_ADMIN: 'Agency management dashboard',
  SUPER_ADMIN: 'Platform admin dashboard',
};

const PROTECTED_PAGE_EXPECTATIONS: Record<
  string,
  Partial<Record<AuthRole | 'ANON', string>>
> = {
  '/settlement': {
    ANON: 'agency_admin',
    USER: 'agency_admin',
    ARTIST: 'agency_admin',
    AGENCY_ADMIN: 'Settlement',
    SUPER_ADMIN: 'Settlement',
  },
  '/admin/ops': {
    ANON: 'SUPER_ADMIN',
    USER: 'SUPER_ADMIN',
    ARTIST: 'SUPER_ADMIN',
    AGENCY_ADMIN: 'SUPER_ADMIN',
    SUPER_ADMIN: 'Network Operations',
  },
  '/artist/workbench': {
    ANON: 'ARTIST',
    USER: 'ARTIST',
    ARTIST: 'Artist Workbench',
    AGENCY_ADMIN: 'ARTIST',
    SUPER_ADMIN: 'ARTIST',
  },
  '/agency/workbench': {
    ANON: 'AGENCY_ADMIN',
    USER: 'AGENCY_ADMIN',
    ARTIST: 'AGENCY_ADMIN',
    AGENCY_ADMIN: 'Agency Workbench',
    SUPER_ADMIN: 'AGENCY_ADMIN',
  },
};

class CdpClient {
  private nextId = 1;
  private pending = new Map<
    number,
    {
      resolve: (value: unknown) => void;
      reject: (error: Error) => void;
    }
  >();
  private eventWaiters = new Map<string, Array<() => void>>();

  constructor(private readonly socket: WebSocket) {
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data)) as CdpMessage;
      if (message.method) {
        const waiters = this.eventWaiters.get(message.method);
        if (waiters?.length) {
          const waiter = waiters.shift();
          waiter?.();
        }
      }
      if (!message.id) return;

      const request = this.pending.get(message.id);
      if (!request) return;

      this.pending.delete(message.id);
      if (message.error) {
        request.reject(new Error(message.error.message));
      } else {
        request.resolve(message.result);
      }
    });
  }

  send<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T> {
    const id = this.nextId;
    this.nextId += 1;

    const message = JSON.stringify({ id, method, params });
    const promise = new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
      });
    });
    this.socket.send(message);
    return promise;
  }

  waitForEvent(method: string, timeoutMs = 10_000) {
    return new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Timed out waiting for CDP event ${method}`));
      }, timeoutMs);

      const wrappedResolve = () => {
        clearTimeout(timeout);
        resolve();
      };
      const waiters = this.eventWaiters.get(method) ?? [];
      waiters.push(wrappedResolve);
      this.eventWaiters.set(method, waiters);
    });
  }
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`${response.status} ${url}: ${body}`);
  }
  return JSON.parse(body) as T;
}

async function createDevSession(role: AuthRole): Promise<AuthSession> {
  const payload = await fetchJson<{
    data: {
      user: AuthSession['user'];
      auth: Omit<AuthSession, 'user'>;
    };
  }>(`${API_BASE_URL}/wallet-auth/dev-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role }),
  });

  return {
    ...payload.data.auth,
    user: payload.data.user,
  };
}

async function checkHttpHealth() {
  const frontend = await fetch(`${FRONTEND_URL}/wallet`);
  assert(frontend.ok, `Frontend /wallet returned ${frontend.status}`);

  const backend = await fetch(`${API_BASE_URL}/health`);
  assert(backend.ok, `Backend /health returned ${backend.status}`);
}

function findChromePath() {
  return CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
}

function launchChrome() {
  const chromePath = findChromePath();
  assert(chromePath, 'Chrome or Edge executable was not found.');

  const userDataDir = mkdtempSync(join(tmpdir(), 'ktoon-smoke-chrome-'));
  return spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${CHROME_PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ]);
}

async function waitForChrome() {
  const versionUrl = `http://127.0.0.1:${CHROME_PORT}/json/version`;
  const startedAt = Date.now();

  while (Date.now() - startedAt < 10_000) {
    try {
      const response = await fetch(versionUrl);
      if (response.ok) return;
    } catch {
      // Keep polling until Chrome opens the debugging endpoint.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  throw new Error('Chrome debugging endpoint did not open.');
}

async function newCdpTab() {
  const response = await fetch(
    `http://127.0.0.1:${CHROME_PORT}/json/new?${encodeURIComponent('about:blank')}`,
    { method: 'PUT' },
  );
  assert(response.ok, `Failed to open Chrome tab: ${response.status}`);
  const tab = (await response.json()) as { webSocketDebuggerUrl: string };
  const socket = new WebSocket(tab.webSocketDebuggerUrl);

  await new Promise<void>((resolve, reject) => {
    socket.addEventListener('open', () => resolve(), { once: true });
    socket.addEventListener('error', () => reject(new Error('CDP socket failed')), {
      once: true,
    });
  });

  const client = new CdpClient(socket);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  return { client, socket };
}

async function navigate(client: CdpClient, path: string) {
  const loaded = client.waitForEvent('Page.loadEventFired');
  await client.send('Page.navigate', { url: `${FRONTEND_URL}${path}` });
  await loaded;
}

async function waitForText(client: CdpClient, expected: string) {
  const startedAt = Date.now();
  let lastText = '';

  while (Date.now() - startedAt < 10_000) {
    const result = await client.send<{ result: { value: string } }>(
      'Runtime.evaluate',
      {
        expression: 'document.body?.innerText ?? ""',
        returnByValue: true,
      },
    );
    const text = result.result.value;
    lastText = text;
    if (text.toLocaleLowerCase().includes(expected.toLocaleLowerCase())) {
      return text;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(
    `Expected page text was not found: ${expected}\nPage text excerpt: ${lastText.slice(
      0,
      800,
    )}`,
  );
}

async function setSession(client: CdpClient, session: AuthSession | null) {
  await navigate(client, '/wallet');
  const expression = session
    ? `localStorage.setItem(${JSON.stringify(AUTH_SESSION_KEY)}, ${JSON.stringify(
        JSON.stringify(session),
      )}); localStorage.setItem("ktoon-locale", "en");`
    : `localStorage.removeItem(${JSON.stringify(
        AUTH_SESSION_KEY,
      )}); localStorage.setItem("ktoon-locale", "en");`;
  await client.send('Runtime.evaluate', { expression });
}

async function assertRoute(
  client: CdpClient,
  label: string,
  path: string,
  expected: string,
) {
  await navigate(client, path);
  await waitForText(client, expected);
  console.log(`PASS ${label}: ${path} contains "${expected}"`);
}

async function assertApiPermissions(sessions: Record<AuthRole, AuthSession>) {
  const authHeader = (role: AuthRole) => ({
    Authorization: `${sessions[role].tokenType} ${sessions[role].accessToken}`,
  });

  const settlementEndpoint = `${API_BASE_URL}/settlements/stats`;
  const anonymousSettlement = await fetch(settlementEndpoint);
  assert(
    anonymousSettlement.status === 401,
    `Expected anonymous settlement stats 401, got ${anonymousSettlement.status}`,
  );

  for (const role of ['USER', 'ARTIST'] as AuthRole[]) {
    const response = await fetch(settlementEndpoint, {
      headers: authHeader(role),
    });
    assert(
      response.status === 403,
      `Expected ${role} settlement stats 403, got ${response.status}`,
    );
  }

  for (const role of ['AGENCY_ADMIN', 'SUPER_ADMIN'] as AuthRole[]) {
    const response = await fetch(settlementEndpoint, {
      headers: authHeader(role),
    });
    assert(
      response.ok,
      `Expected ${role} settlement stats 200, got ${response.status}`,
    );
  }

  const foreignAgencySettlementEndpoint = `${API_BASE_URL}/settlements?agencyId=smoke-foreign-agency`;
  const foreignAgencyAdmin = await fetch(foreignAgencySettlementEndpoint, {
    headers: authHeader('AGENCY_ADMIN'),
  });
  assert(
    foreignAgencyAdmin.status === 403,
    `Expected AGENCY_ADMIN foreign agency settlement query 403, got ${foreignAgencyAdmin.status}`,
  );

  const foreignAgencySuperAdmin = await fetch(foreignAgencySettlementEndpoint, {
    headers: authHeader('SUPER_ADMIN'),
  });
  assert(
    foreignAgencySuperAdmin.ok,
    `Expected SUPER_ADMIN foreign agency settlement query 200, got ${foreignAgencySuperAdmin.status}`,
  );

  const superAdminOnlyEndpoints = [
    { method: 'GET', path: '/transactions/stats', expectSuperAdminOk: true },
    { method: 'GET', path: '/transactions/queue/stats', expectSuperAdminOk: true },
    { method: 'GET', path: '/payments/stats', expectSuperAdminOk: true },
    {
      method: 'GET',
      path: '/scheduler/watchdog/status',
      expectSuperAdminOk: true,
    },
    { method: 'GET', path: '/ops/alerts', expectSuperAdminOk: true },
    { method: 'GET', path: '/ops/audit-logs', expectSuperAdminOk: true },
    { method: 'GET', path: '/ops/settings', expectSuperAdminOk: true },
    {
      method: 'POST',
      path: '/scheduler/watchdog/trigger',
      expectSuperAdminOk: false,
    },
    {
      method: 'POST',
      path: '/scheduler/watchdog/scan',
      expectSuperAdminOk: false,
    },
  ] as const;

  for (const { method, path, expectSuperAdminOk } of superAdminOnlyEndpoints) {
    const url = `${API_BASE_URL}${path}`;
    const anonymous = await fetch(url, { method });
    assert(
      anonymous.status === 401,
      `Expected anonymous ${method} ${path} 401, got ${anonymous.status}`,
    );

    for (const role of ['USER', 'ARTIST', 'AGENCY_ADMIN'] as AuthRole[]) {
      const response = await fetch(url, {
        method,
        headers: authHeader(role),
      });
      assert(
        response.status === 403,
        `Expected ${role} ${method} ${path} 403, got ${response.status}`,
      );
    }

    if (expectSuperAdminOk) {
      const superAdmin = await fetch(url, {
        method,
        headers: {
          ...authHeader('SUPER_ADMIN'),
        },
      });
      assert(
        superAdmin.ok,
        `Expected SUPER_ADMIN ${method} ${path} 200, got ${superAdmin.status}`,
      );
    }
  }

  const artistEndpoints = [
    '/artist/me/series',
    '/artist/me/analytics',
    '/artist/me/settlements',
    '/artist/me/workbench',
  ];

  for (const path of artistEndpoints) {
    const url = `${API_BASE_URL}${path}`;
    const anonymous = await fetch(url);
    assert(
      anonymous.status === 401,
      `Expected anonymous GET ${path} 401, got ${anonymous.status}`,
    );

    for (const role of ['USER', 'AGENCY_ADMIN', 'SUPER_ADMIN'] as AuthRole[]) {
      const response = await fetch(url, {
        headers: authHeader(role),
      });
      assert(
        response.status === 403,
        `Expected ${role} GET ${path} 403, got ${response.status}`,
      );
    }

    const artist = await fetch(url, {
      headers: authHeader('ARTIST'),
    });
    assert(
      artist.ok,
      `Expected ARTIST GET ${path} 200, got ${artist.status}`,
    );
  }

  const agencyEndpoints = ['/agency/me/workbench'];

  for (const path of agencyEndpoints) {
    const url = `${API_BASE_URL}${path}`;
    const anonymous = await fetch(url);
    assert(
      anonymous.status === 401,
      `Expected anonymous GET ${path} 401, got ${anonymous.status}`,
    );

    for (const role of ['USER', 'ARTIST', 'SUPER_ADMIN'] as AuthRole[]) {
      const response = await fetch(url, {
        headers: authHeader(role),
      });
      assert(
        response.status === 403,
        `Expected ${role} GET ${path} 403, got ${response.status}`,
      );
    }

    const agencyAdmin = await fetch(url, {
      headers: authHeader('AGENCY_ADMIN'),
    });
    assert(
      agencyAdmin.ok,
      `Expected AGENCY_ADMIN GET ${path} 200, got ${agencyAdmin.status}`,
    );
  }

  console.log('PASS backend permission API matrix');
}

async function main() {
  await checkHttpHealth();

  const sessions = Object.fromEntries(
    await Promise.all(
      (['USER', 'ARTIST', 'AGENCY_ADMIN', 'SUPER_ADMIN'] as AuthRole[]).map(
        async (role) => [role, await createDevSession(role)],
      ),
    ),
  ) as Record<AuthRole, AuthSession>;

  await assertApiPermissions(sessions);

  let chrome: ChildProcessWithoutNullStreams | null = null;
  const remoteVersion = await fetch(
    `http://127.0.0.1:${CHROME_PORT}/json/version`,
  ).catch(() => null);

  if (!remoteVersion?.ok) {
    chrome = launchChrome();
    await waitForChrome();
  }

  const { client, socket } = await newCdpTab();

  try {
    await setSession(client, null);
    await assertRoute(
      client,
      'anonymous dashboard',
      '/dashboard',
      'Wallet authentication is required',
    );
    await assertRoute(client, 'wallet regression', '/wallet', 'Web3 Wallet');

    for (const role of ['USER', 'ARTIST', 'AGENCY_ADMIN', 'SUPER_ADMIN'] as AuthRole[]) {
      await setSession(client, sessions[role]);
      await assertRoute(
        client,
        `${role} dashboard`,
        '/dashboard',
        DASHBOARD_EXPECTATIONS[role],
      );
      await assertRoute(client, `${role} mypage regression`, '/mypage', 'My Library');
    }

    for (const [path, expectations] of Object.entries(PROTECTED_PAGE_EXPECTATIONS)) {
      await setSession(client, null);
      await assertRoute(client, `anonymous ${path}`, path, expectations.ANON ?? '');

      for (const role of ['USER', 'ARTIST', 'AGENCY_ADMIN', 'SUPER_ADMIN'] as AuthRole[]) {
        await setSession(client, sessions[role]);
        await assertRoute(
          client,
          `${role} ${path}`,
          path,
          expectations[role] ?? expectations.SUPER_ADMIN ?? '',
        );
      }
    }
  } finally {
    socket.close();
    if (chrome) chrome.kill();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
