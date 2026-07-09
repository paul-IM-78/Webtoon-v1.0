import { expect, type APIRequestContext, type Page } from '@playwright/test';

export type AuthRole = 'USER' | 'ARTIST' | 'AGENCY_ADMIN' | 'SUPER_ADMIN';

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

interface WebtoonSearchItem {
  id: string;
  title: string;
}

export interface EpisodeFixture {
  id: string;
  title: string;
  number?: number;
  episodeNumber?: number;
  accessType?: 'FREE' | 'PAID';
  isFree?: boolean;
  priceKtn?: number;
  priceFiat?: number | null;
}

export interface SeriesFixture {
  id: string;
  title: string;
  episodes: EpisodeFixture[];
  firstFreeEpisode: EpisodeFixture;
  latestEpisode: EpisodeFixture;
  firstPaidEpisode: EpisodeFixture;
}

const AUTH_SESSION_KEY = 'ktoon.auth.session';
export const API_BASE_URL =
  process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';

function episodeNumber(episode: EpisodeFixture) {
  return Number(episode.episodeNumber ?? episode.number ?? 0);
}

async function parseJson<T>(response: Awaited<ReturnType<APIRequestContext['get']>>) {
  const body = await response.text();
  expect(response.ok(), body).toBeTruthy();
  return JSON.parse(body) as T;
}

export async function createDevSession(
  request: APIRequestContext,
  role: AuthRole,
) {
  const response = await request.post(`${API_BASE_URL}/wallet-auth/dev-session`, {
    data: { role },
  });
  const payload = await parseJson<{
    data: {
      user: AuthSession['user'];
      auth: Omit<AuthSession, 'user'>;
    };
  }>(response);

  return {
    ...payload.data.auth,
    user: payload.data.user,
  } satisfies AuthSession;
}

export async function installAuthSession(
  page: Page,
  request: APIRequestContext,
  role: AuthRole,
) {
  const session = await createDevSession(request, role);
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, JSON.stringify(value));
    },
    { key: AUTH_SESSION_KEY, value: session },
  );
  return session;
}

export async function loadSeriesFixture(
  request: APIRequestContext,
  title = 'Solo Knight Returns',
) {
  const search = new URLSearchParams({
    keyword: title,
    excludeDraft: 'true',
    limit: '5',
  });
  const searchResponse = await request.get(
    `${API_BASE_URL}/webtoons/search?${search}`,
  );
  const searchPayload = await parseJson<{
    items?: WebtoonSearchItem[];
    results?: WebtoonSearchItem[];
  }>(searchResponse);
  const candidates = searchPayload.items ?? searchPayload.results ?? [];
  const series = candidates.find((item) => item.title === title) ?? candidates[0];

  expect(series, `Expected a seed series for ${title}`).toBeTruthy();

  const detailResponse = await request.get(
    `${API_BASE_URL}/webtoons/${encodeURIComponent(series.id)}`,
  );
  const detailPayload = await parseJson<{
    webtoon?: { id?: string; title?: string };
    episodes?: EpisodeFixture[];
  }>(detailResponse);
  const episodes = detailPayload.episodes ?? [];
  const sorted = [...episodes].sort((a, b) => episodeNumber(a) - episodeNumber(b));
  const firstFreeEpisode =
    sorted.find((episode) => episode.isFree || episode.accessType === 'FREE') ??
    sorted[0];
  const latestEpisode = [...episodes].sort(
    (a, b) => episodeNumber(b) - episodeNumber(a),
  )[0];
  const firstPaidEpisode =
    sorted.find(
      (episode) =>
        episode.accessType === 'PAID' ||
        episode.isFree === false ||
        Boolean(episode.priceKtn && episode.priceKtn > 0),
    );

  expect(firstFreeEpisode, `${title} should have at least one episode`).toBeTruthy();
  expect(latestEpisode, `${title} should have a latest episode`).toBeTruthy();
  expect(firstPaidEpisode, `${title} should have at least one paid episode`).toBeTruthy();

  return {
    id: String(detailPayload.webtoon?.id ?? series.id),
    title: String(detailPayload.webtoon?.title ?? series.title),
    episodes,
    firstFreeEpisode,
    latestEpisode,
    firstPaidEpisode,
  } satisfies SeriesFixture;
}
