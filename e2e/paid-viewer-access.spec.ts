import { expect, test } from '@playwright/test';
import { API_BASE_URL, installAuthSession, loadSeriesFixture } from './helpers';

test('paid episode unlocks the viewer after KTN purchase and appears in library', async ({
  page,
  request,
}) => {
  const series = await loadSeriesFixture(request);
  const session = await installAuthSession(page, request, 'USER');
  const episode = series.firstPaidEpisode;
  const authHeaders = {
    Authorization: `Bearer ${session.accessToken}`,
  };
  let createdPaymentId = '';

  async function refundExistingKtnPurchase() {
    const historyResponse = await request.get(`${API_BASE_URL}/payments/history/me`, {
      headers: authHeaders,
    });
    const historyBody = await historyResponse.text();
    expect(historyResponse.ok(), historyBody).toBeTruthy();
    const history = JSON.parse(historyBody) as {
      data?: Array<{
        id: string;
        method?: string;
        status?: string;
        episode?: { id?: string };
      }>;
    };

    const existing = (history.data ?? []).find(
      (payment) =>
        payment.episode?.id === episode.id &&
        payment.method === 'KTN' &&
        payment.status === 'COMPLETED',
    );
    if (!existing) return;

    const refundResponse = await request.post(
      `${API_BASE_URL}/payments/${encodeURIComponent(existing.id)}/refund`,
      {
        data: { reason: 'E2E paid viewer access reset' },
      },
    );
    const refundBody = await refundResponse.text();
    expect(refundResponse.ok(), refundBody).toBeTruthy();
  }

  async function refundCreatedPayment() {
    if (!createdPaymentId) return;

    const refundResponse = await request.post(
      `${API_BASE_URL}/payments/${encodeURIComponent(createdPaymentId)}/refund`,
      {
        data: { reason: 'E2E paid viewer access cleanup' },
      },
    );
    const refundBody = await refundResponse.text();
    expect(refundResponse.ok(), refundBody).toBeTruthy();
  }

  await refundExistingKtnPurchase();

  try {
    const unpaidResponse = await request.get(
      `${API_BASE_URL}/webtoons/${encodeURIComponent(series.id)}/episodes/${encodeURIComponent(
        episode.id,
      )}`,
      { headers: authHeaders },
    );
    expect(unpaidResponse.status()).toBe(403);

    const purchaseResponse = await request.post(`${API_BASE_URL}/payments/purchase/me`, {
      headers: authHeaders,
      data: {
        episodeId: episode.id,
        method: 'KTN',
      },
    });
    const purchaseBody = await purchaseResponse.text();
    expect(purchaseResponse.ok(), purchaseBody).toBeTruthy();
    const purchase = JSON.parse(purchaseBody) as {
      data?: { payment?: { id: string; status: string } };
    };
    createdPaymentId = purchase.data?.payment?.id ?? '';
    expect(purchase.data?.payment?.status).toBe('COMPLETED');

    const purchasesResponse = await request.get(`${API_BASE_URL}/library/purchases/me`, {
      headers: authHeaders,
    });
    const purchasesBody = await purchasesResponse.text();
    expect(purchasesResponse.ok(), purchasesBody).toBeTruthy();
    const purchases = JSON.parse(purchasesBody) as {
      data?: Array<{ episode?: { id?: string } }>;
    };
    expect(
      (purchases.data ?? []).some((item) => item.episode?.id === episode.id),
    ).toBeTruthy();

    const unlockedResponse = await request.get(
      `${API_BASE_URL}/webtoons/${encodeURIComponent(series.id)}/episodes/${encodeURIComponent(
        episode.id,
      )}`,
      { headers: authHeaders },
    );
    const unlockedBody = await unlockedResponse.text();
    expect(unlockedResponse.ok(), unlockedBody).toBeTruthy();

    await page.goto(`/viewer/${episode.id}?seriesId=${series.id}`);
    await expect(page).toHaveURL(new RegExp(`/viewer/${episode.id}`));
    await expect(page.locator('main')).toBeVisible();
  } finally {
    await refundCreatedPayment();
  }
});
