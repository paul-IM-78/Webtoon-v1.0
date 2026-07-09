import { expect, test } from '@playwright/test';
import { API_BASE_URL, createDevSession } from './helpers';

test('artist publication request can be reviewed and rejected by SUPER_ADMIN', async ({
  request,
}) => {
  const artistSession = await createDevSession(request, 'ARTIST');
  const adminSession = await createDevSession(request, 'SUPER_ADMIN');
  const artistHeaders = {
    Authorization: `Bearer ${artistSession.accessToken}`,
  };
  const adminHeaders = {
    Authorization: `Bearer ${adminSession.accessToken}`,
  };

  async function api<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST';
      headers?: Record<string, string>;
      data?: unknown;
    } = {},
  ) {
    const response =
      options.method === 'POST'
        ? await request.post(`${API_BASE_URL}${path}`, {
            headers: options.headers,
            data: options.data,
          })
        : await request.get(`${API_BASE_URL}${path}`, {
            headers: options.headers,
          });
    const body = await response.text();
    expect(response.ok(), body).toBeTruthy();
    return JSON.parse(body).data as T;
  }

  const seriesPayload = await api<{
    series: Array<{ id: string; title: string }>;
  }>('/artist/series', { headers: artistHeaders });

  let targetSeries: { id: string; title: string } | null = null;
  for (const series of seriesPayload.series) {
    const readiness = await api<{ isReady: boolean }>(
      `/artist/series/${encodeURIComponent(series.id)}/readiness`,
      { headers: artistHeaders },
    );
    if (readiness.isReady) {
      targetSeries = series;
      break;
    }
  }

  expect(targetSeries, 'Expected at least one publication-ready artist series').toBeTruthy();

  const pendingBefore = await api<Array<{ id: string; series: { id: string } }>>(
    '/admin/publication-requests?status=PENDING',
    { headers: adminHeaders },
  );
  const existingPending = pendingBefore.find(
    (item) => item.series.id === targetSeries!.id,
  );
  if (existingPending) {
    await api(`/admin/publication-requests/${existingPending.id}/reject`, {
      method: 'POST',
      headers: adminHeaders,
      data: { reason: 'E2E reset before publication review test' },
    });
  }

  const created = await api<{
    id: string;
    status: string;
    series: { id: string; title: string };
  }>(`/artist/series/${encodeURIComponent(targetSeries!.id)}/publication-requests`, {
    method: 'POST',
    headers: artistHeaders,
    data: { note: 'E2E publication review request' },
  });

  expect(created.status).toBe('PENDING');
  expect(created.series.id).toBe(targetSeries!.id);

  const pendingAfter = await api<Array<{ id: string }>>(
    '/admin/publication-requests?status=PENDING',
    { headers: adminHeaders },
  );
  expect(pendingAfter.some((item) => item.id === created.id)).toBeTruthy();

  const rejected = await api<{ id: string; status: string; reason: string | null }>(
    `/admin/publication-requests/${created.id}/reject`,
    {
      method: 'POST',
      headers: adminHeaders,
      data: { reason: 'E2E publication review rejection' },
    },
  );
  expect(rejected.status).toBe('REJECTED');
  expect(rejected.reason).toBe('E2E publication review rejection');

  const detail = await api<{
    id: string;
    status: string;
    auditLogs?: Array<{ action: string }>;
  }>(`/admin/publication-requests/${created.id}`, { headers: adminHeaders });

  expect(detail.status).toBe('REJECTED');
  expect(
    (detail.auditLogs ?? []).some(
      (log) => log.action === 'admin.publication_request.reject',
    ),
  ).toBeTruthy();
});
