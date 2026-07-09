import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type CheckStatus = 'PASS' | 'WARN' | 'FAIL' | 'SKIP';

interface CheckResult {
  name: string;
  status: CheckStatus;
  detail: string;
}

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type AuthSession = {
  auth: {
    accessToken: string;
    tokenType: string;
  };
  user: {
    id: string;
    email: string;
    role: string;
  };
};

type ArtistSeriesList = {
  series: Array<{
    id: string;
    title: string;
  }>;
};

type ArtistEpisodeList = {
  episodes: Array<{
    id: string;
    episodeNumber: number;
    title: string;
  }>;
};

type UploadIntent = {
  provider: 'local' | 's3' | 'r2' | string;
  storageKey: string;
  url: string;
  uploadUrl: string | null;
  method: 'PUT' | 'POST';
  headers: Record<string, string>;
  expiresAt: string | null;
  uploadEndpoint?: string;
};

const SAMPLE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lN8hVwAAAABJRU5ErkJggg==',
  'base64',
);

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

function result(name: string, status: CheckStatus, detail: string): CheckResult {
  return { name, status, detail };
}

function mask(value: string) {
  if (!value) return 'missing';
  if (value.length <= 12) return `${value.slice(0, 2)}...`;
  return `${value.slice(0, 6)}...${value.slice(-6)}`;
}

function enabled(key: string) {
  return ['1', 'true', 'yes', 'on'].includes((process.env[key] ?? '').toLowerCase());
}

function apiBaseUrl() {
  return (
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    'http://localhost:4000/api/v1'
  ).replace(/\/+$/, '');
}

async function readJson<T>(response: Response): Promise<ApiEnvelope<T>> {
  return (await response.json().catch(() => ({}))) as ApiEnvelope<T>;
}

async function api<T>(
  path: string,
  init: RequestInit = {},
  accessToken?: string,
): Promise<T> {
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init.headers,
    },
  });
  const payload = await readJson<T>(response);

  if (!response.ok || payload.success === false || payload.data === undefined) {
    throw new Error(payload.message || `API request failed: ${response.status} ${path}`);
  }

  return payload.data;
}

async function createArtistSession() {
  return api<AuthSession>('/wallet-auth/dev-session', {
    method: 'POST',
    body: JSON.stringify({ role: 'ARTIST' }),
  });
}

async function resolveTarget(accessToken: string, checks: CheckResult[]) {
  const requestedSeriesId = process.env.STORAGE_REHEARSAL_SERIES_ID;
  const requestedEpisodeId = process.env.STORAGE_REHEARSAL_EPISODE_ID;

  if (requestedSeriesId && requestedEpisodeId) {
    checks.push(
      result(
        'target episode',
        'PASS',
        `using explicit series=${requestedSeriesId} episode=${requestedEpisodeId}`,
      ),
    );
    return { seriesId: requestedSeriesId, episodeId: requestedEpisodeId };
  }

  const seriesList = await api<ArtistSeriesList>('/artist/series', {}, accessToken);
  const seriesCandidates = requestedSeriesId
    ? seriesList.series.filter((item) => item.id === requestedSeriesId)
    : seriesList.series;

  for (const series of seriesCandidates) {
    const episodeList = await api<ArtistEpisodeList>(
      `/artist/series/${encodeURIComponent(series.id)}/episodes`,
      {},
      accessToken,
    );
    const episode = requestedEpisodeId
      ? episodeList.episodes.find((item) => item.id === requestedEpisodeId)
      : episodeList.episodes[0];

    if (episode) {
      checks.push(
        result(
          'target episode',
          'PASS',
          `${series.title} #${episode.episodeNumber} ${episode.title}`,
        ),
      );
      return { seriesId: series.id, episodeId: episode.id };
    }
  }

  throw new Error(
    'No artist episode found for rehearsal. Seed data first or set STORAGE_REHEARSAL_SERIES_ID and STORAGE_REHEARSAL_EPISODE_ID.',
  );
}

async function createUploadIntent(
  accessToken: string,
  seriesId: string,
  episodeId: string,
) {
  return api<UploadIntent>(
    `/artist/series/${encodeURIComponent(seriesId)}/episodes/${encodeURIComponent(
      episodeId,
    )}/images/upload-intents`,
    {
      method: 'POST',
      body: JSON.stringify({
        filename: `storage-rehearsal-${Date.now()}.png`,
        contentType: 'image/png',
        size: SAMPLE_PNG.length,
      }),
    },
    accessToken,
  );
}

async function putObject(intent: UploadIntent) {
  if (!intent.uploadUrl || intent.method !== 'PUT') {
    throw new Error('Upload intent does not include a PUT uploadUrl.');
  }

  const response = await fetch(intent.uploadUrl, {
    method: 'PUT',
    headers: intent.headers,
    body: SAMPLE_PNG,
  });
  const body = await response.text().catch(() => '');

  if (!response.ok) {
    throw new Error(`object PUT failed: status=${response.status} body=${body.slice(0, 300)}`);
  }

  return response.status;
}

async function registerUploadedImage(
  accessToken: string,
  seriesId: string,
  episodeId: string,
  intent: UploadIntent,
) {
  return api<unknown>(
    `/artist/series/${encodeURIComponent(seriesId)}/episodes/${encodeURIComponent(
      episodeId,
    )}/images/register`,
    {
      method: 'POST',
      body: JSON.stringify({
        url: intent.url,
        storageKey: intent.storageKey,
      }),
    },
    accessToken,
  );
}

async function localUpload(accessToken: string, intent: UploadIntent) {
  if (!intent.uploadEndpoint) {
    throw new Error('Local upload intent did not include uploadEndpoint.');
  }

  const formData = new FormData();
  formData.append('file', new Blob([SAMPLE_PNG], { type: 'image/png' }), 'storage-rehearsal.png');

  const response = await fetch(`${apiBaseUrl()}${intent.uploadEndpoint}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: formData,
  });
  const body = await response.text().catch(() => '');

  if (!response.ok) {
    throw new Error(`local upload failed: status=${response.status} body=${body.slice(0, 300)}`);
  }

  return response.status;
}

async function maybeCheckPublicUrl(url: string) {
  const response = await fetch(url, { method: 'HEAD' });
  return response.status;
}

async function main() {
  loadDotEnv();

  const checks: CheckResult[] = [];
  const writeEnabled = enabled('STORAGE_REHEARSAL_WRITE');
  const registerEnabled = enabled('STORAGE_REHEARSAL_REGISTER');
  const publicCheckEnabled = enabled('STORAGE_REHEARSAL_CHECK_PUBLIC_URL');

  checks.push(result('API_BASE_URL', 'PASS', apiBaseUrl()));
  checks.push(
    result(
      'OBJECT_STORAGE_PROVIDER',
      process.env.OBJECT_STORAGE_PROVIDER || process.env.STORAGE_PROVIDER ? 'PASS' : 'WARN',
      process.env.OBJECT_STORAGE_PROVIDER || process.env.STORAGE_PROVIDER || 'default local',
    ),
  );
  checks.push(
    result(
      'write mode',
      writeEnabled ? 'PASS' : 'SKIP',
      writeEnabled
        ? 'STORAGE_REHEARSAL_WRITE=true'
        : 'dry-run only; set STORAGE_REHEARSAL_WRITE=true to upload a test object',
    ),
  );

  if ((process.env.OBJECT_STORAGE_PROVIDER || process.env.STORAGE_PROVIDER) === 's3') {
    for (const key of [
      'S3_ENDPOINT',
      'S3_BUCKET',
      'S3_REGION',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
      'S3_PUBLIC_BASE_URL',
    ]) {
      const value = process.env[key];
      checks.push(
        result(
          `env ${key}`,
          value ? 'PASS' : key === 'S3_PUBLIC_BASE_URL' ? 'WARN' : 'FAIL',
          key.includes('SECRET') || key.includes('ACCESS_KEY') ? (value ? 'set' : 'missing') : value || 'missing',
        ),
      );
    }
  }

  try {
    const session = await createArtistSession();
    checks.push(
      result(
        'artist dev session',
        'PASS',
        `${session.user.email} token=${mask(session.auth.accessToken)}`,
      ),
    );

    const target = await resolveTarget(session.auth.accessToken, checks);
    const intent = await createUploadIntent(
      session.auth.accessToken,
      target.seriesId,
      target.episodeId,
    );

    checks.push(result('upload intent provider', 'PASS', intent.provider));
    checks.push(result('upload intent storageKey', 'PASS', intent.storageKey));
    checks.push(result('upload intent public url', 'PASS', intent.url));
    checks.push(
      result(
        'upload intent method',
        intent.provider === 'local'
          ? intent.method === 'POST'
            ? 'PASS'
            : 'FAIL'
          : intent.method === 'PUT' && intent.uploadUrl
            ? 'PASS'
            : 'FAIL',
        `method=${intent.method} uploadUrl=${intent.uploadUrl ? 'present' : 'missing'}`,
      ),
    );

    if (!writeEnabled) return print(checks);

    if (intent.provider === 's3' || intent.provider === 'r2') {
      const status = await putObject(intent);
      checks.push(result('object storage PUT', 'PASS', `status=${status}`));

      if (publicCheckEnabled) {
        const publicStatus = await maybeCheckPublicUrl(intent.url);
        checks.push(
          result(
            'public object HEAD',
            publicStatus >= 200 && publicStatus < 400 ? 'PASS' : 'WARN',
            `status=${publicStatus}`,
          ),
        );
      } else {
        checks.push(
          result(
            'public object HEAD',
            'SKIP',
            'set STORAGE_REHEARSAL_CHECK_PUBLIC_URL=true to verify CDN/public access',
          ),
        );
      }

      if (registerEnabled) {
        await registerUploadedImage(
          session.auth.accessToken,
          target.seriesId,
          target.episodeId,
          intent,
        );
        checks.push(result('register uploaded image', 'PASS', 'episode image row created'));
      } else {
        checks.push(
          result(
            'register uploaded image',
            'SKIP',
            'set STORAGE_REHEARSAL_REGISTER=true to mutate episode image data',
          ),
        );
      }
    } else if (intent.provider === 'local') {
      if (!registerEnabled) {
        checks.push(
          result(
            'local upload',
            'SKIP',
            'local upload endpoint also registers an episode image; set STORAGE_REHEARSAL_REGISTER=true to run it',
          ),
        );
      } else {
        const status = await localUpload(session.auth.accessToken, intent);
        checks.push(result('local upload + register', 'PASS', `status=${status}`));
      }
    } else {
      checks.push(result('object upload', 'FAIL', `unsupported provider=${intent.provider}`));
    }
  } catch (error) {
    checks.push(result('rehearsal execution', 'FAIL', error instanceof Error ? error.message : String(error)));
  }

  print(checks);
}

function print(checks: CheckResult[]) {
  for (const check of checks) {
    console.log(`[${check.status}] ${check.name}: ${check.detail}`);
  }

  process.exitCode = checks.some((check) => check.status === 'FAIL') ? 1 : 0;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
