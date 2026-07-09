import { expect, test } from '@playwright/test';
import { installAuthSession } from './helpers';

test('artist account can open workbench tabs without mutating data', async ({
  page,
  request,
}) => {
  await installAuthSession(page, request, 'ARTIST');

  await page.goto('/artist/workbench');
  await expect(
    page.getByRole('heading', { name: /Artist Workbench/i }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /New series/i })).toBeVisible();

  await page.getByRole('button', { name: /Content Tasks/i }).click();
  await expect(page.getByText(/Draft series/i)).toBeVisible();

  await page.getByRole('button', { name: /Episode Analytics/i }).click();
  await expect(page.getByText(/Episode/i).first()).toBeVisible();

  await page.getByRole('button', { name: /Payouts/i }).click();
  await expect(
    page
      .getByRole('heading', { name: /^Settlement/i })
      .or(page.getByText(/No settlement payouts/i))
      .first(),
  ).toBeVisible();
});

test('non-artist session is blocked from the artist workbench', async ({
  page,
  request,
}) => {
  await installAuthSession(page, request, 'USER');

  await page.goto('/artist/workbench');
  await expect(
    page.getByRole('heading', {
      name: /Artist workbench requires an ARTIST account/i,
    }),
  ).toBeVisible();
});
