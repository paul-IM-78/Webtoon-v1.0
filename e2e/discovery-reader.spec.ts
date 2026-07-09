import { expect, test } from '@playwright/test';
import { installAuthSession, loadSeriesFixture } from './helpers';

test('public reader can discover a title and open the first free episode', async ({
  page,
  request,
}) => {
  const series = await loadSeriesFixture(request);

  await page.goto(`/webtoons?keyword=${encodeURIComponent(series.title)}`);
  await expect(page.getByText(series.title).first()).toBeVisible();

  await page.locator(`a[href="/webtoon/${series.id}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`/webtoon/${series.id}`));
  await expect(
    page.getByRole('button', { name: /이어보기|Continue reading/i }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /첫화부터 보기|Start from episode 1/i }),
  ).toBeVisible();

  await page
    .getByRole('button', { name: /첫화부터 보기|Start from episode 1/i })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/viewer/${series.firstFreeEpisode.id}`),
  );
  await expect(
    page.getByRole('button', { name: /작품 상세로 이동|Go to title detail/i }),
  ).toBeVisible();

  await page
    .getByRole('button', { name: /작품 상세로 이동|Go to title detail/i })
    .click();
  await expect(page).toHaveURL(new RegExp(`/webtoon/${series.id}`));
});

test('signed-in user sees the purchase sheet for an unpaid latest episode', async ({
  page,
  request,
}) => {
  const series = await loadSeriesFixture(request);
  await installAuthSession(page, request, 'USER');

  await page.goto(`/webtoon/${series.id}`);
  await page
    .getByRole('button', { name: /최신화 보기|Read latest episode/i })
    .click();

  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /에피소드 구매|Purchase Episode/i }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /KTN으로 결제|Pay with KTN/i }),
  ).toBeVisible();
});
