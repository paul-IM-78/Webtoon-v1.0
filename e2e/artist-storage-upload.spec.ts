import { expect, test } from '@playwright/test';
import { rmSync, writeFileSync } from 'node:fs';
import { API_BASE_URL, installAuthSession } from './helpers';

type ArtistSeries = {
  id: string;
  title: string;
};

type ArtistEpisode = {
  id: string;
  title: string;
};

type ArtistEpisodeImage = {
  url: string;
  storageKey: string | null;
  sortOrder: number;
  width: number | null;
  height: number | null;
};

const ONE_PIXEL_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/ak2h5kAAAAASUVORK5CYII=';

test('artist can upload an episode image and see it in the viewer', async ({
  page,
  request,
}, testInfo) => {
  const session = await installAuthSession(page, request, 'ARTIST');
  const authHeaders = {
    Authorization: `Bearer ${session.accessToken}`,
  };
  const filePath = testInfo.outputPath(`episode-upload-${Date.now()}.png`);
  writeFileSync(filePath, Buffer.from(ONE_PIXEL_PNG_BASE64, 'base64'));

  let target:
    | {
        series: ArtistSeries;
        episode: ArtistEpisode;
      }
    | null = null;
  let originalImages: ArtistEpisodeImage[] | null = null;

  async function getData<T>(path: string) {
    const response = await request.get(`${API_BASE_URL}${path}`, {
      headers: authHeaders,
    });
    const body = await response.text();
    expect(response.ok(), body).toBeTruthy();
    return JSON.parse(body).data as T;
  }

  async function restoreImages() {
    if (!target || !originalImages) return;

    const response = await request.patch(
      `${API_BASE_URL}/artist/series/${encodeURIComponent(
        target.series.id,
      )}/episodes/${encodeURIComponent(target.episode.id)}/images`,
      {
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        data: { images: originalImages },
      },
    );
    const body = await response.text();
    expect(response.ok(), body).toBeTruthy();
  }

  try {
    const seriesPayload = await getData<{ series: ArtistSeries[] }>(
      '/artist/series',
    );

    for (const series of seriesPayload.series) {
      const episodePayload = await getData<{ episodes: ArtistEpisode[] }>(
        `/artist/series/${encodeURIComponent(series.id)}/episodes`,
      );
      const episode = episodePayload.episodes[0];
      if (episode) {
        target = { series, episode };
        break;
      }
    }

    expect(target, 'Expected an artist-owned episode fixture').toBeTruthy();

    const detail = await getData<{ images: ArtistEpisodeImage[] }>(
      `/artist/series/${encodeURIComponent(
        target!.series.id,
      )}/episodes/${encodeURIComponent(target!.episode.id)}`,
    );
    originalImages = detail.images.map((image, index) => ({
      url: image.url,
      storageKey: image.storageKey ?? null,
      sortOrder: image.sortOrder ?? index + 1,
      width: image.width ?? null,
      height: image.height ?? null,
    }));
    const originalUrls = new Set(originalImages.map((image) => image.url));

    await page.goto(
      `/artist/workbench/series/${target!.series.id}/episodes/${target!.episode.id}`,
    );
    await page.locator('input[type="file"]').setInputFiles(filePath);
    await page.getByRole('button', { name: /Upload image/i }).click();
    await expect(page.getByText('Image uploaded and registered.')).toBeVisible({
      timeout: 90_000,
    });

    const uploadedDetail = await getData<{ images: ArtistEpisodeImage[] }>(
      `/artist/series/${encodeURIComponent(
        target!.series.id,
      )}/episodes/${encodeURIComponent(target!.episode.id)}`,
    );
    const uploadedImage = uploadedDetail.images.find(
      (image) => !originalUrls.has(image.url),
    );
    expect(uploadedImage, 'Expected a newly registered episode image').toBeTruthy();

    await page.goto(
      `/viewer/${target!.episode.id}?seriesId=${target!.series.id}`,
    );
    await expect
      .poll(
        async () =>
          page
            .locator('img')
            .evaluateAll((images, expectedUrl) =>
              images.some((image) => image.src.includes(String(expectedUrl))),
            uploadedImage!.url),
        { timeout: 30_000 },
      )
      .toBeTruthy();
  } finally {
    await restoreImages();
    rmSync(filePath, { force: true });
  }
});
