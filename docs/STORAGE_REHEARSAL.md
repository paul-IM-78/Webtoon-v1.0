# K-TOON Storage Rehearsal

Last updated: 2026-07-09

This runbook verifies the artist episode image upload path before switching
from local uploads to S3-compatible object storage.

## Scope

The rehearsal covers:

- ARTIST dev-session authentication.
- Artist series and episode discovery.
- Episode image upload intent creation.
- `local` provider fallback shape.
- `s3` / `r2` provider presigned `PUT` upload.
- Optional public/CDN `HEAD` check.
- Optional episode image registration.

It does not create new series or episodes. Seed data must already contain at
least one ARTIST-owned series with at least one episode.

## Required Services

Start the backend against the target environment:

```powershell
npm run start:dev -w apps/backend
```

Set `API_BASE_URL` when the backend is not on the default local URL:

```powershell
$env:API_BASE_URL="http://localhost:4000/api/v1"
```

## Dry-Run

Dry-run is the default and does not upload files or mutate episode image data.
It verifies the API, auth, target episode, and upload intent shape:

```powershell
npm run storage:rehearsal
```

## S3-Compatible Rehearsal

Use AWS S3, Cloudflare R2, MinIO, or another S3-compatible target:

```powershell
$env:OBJECT_STORAGE_PROVIDER="s3"
$env:S3_ENDPOINT="https://s3.example.com"
$env:S3_BUCKET="ktoon-episodes"
$env:S3_REGION="auto"
$env:S3_ACCESS_KEY_ID="replace-me"
$env:S3_SECRET_ACCESS_KEY="replace-me"
$env:S3_PUBLIC_BASE_URL="https://cdn.example.com"
npm run storage:rehearsal
```

## Local MinIO Rehearsal

The bundled `docker-compose.yml` includes MinIO for local S3-compatible
rehearsals.

Start MinIO and create the rehearsal bucket:

```powershell
docker compose up -d minio minio-init
```

The init container creates the `ktoon-episodes` bucket and enables anonymous
download for local public URL checks. Depending on the MinIO image version,
the CORS setup command may print a warning; the Node-based rehearsal still
verifies presigned `PUT` and public `HEAD`, but browser-based direct upload
should be checked separately before relying on MinIO as a full frontend
stand-in.

Start a backend process with S3-compatible storage enabled:

```powershell
$env:PORT="4106"
$env:OBJECT_STORAGE_PROVIDER="s3"
$env:S3_ENDPOINT="http://localhost:9000"
$env:S3_BUCKET="ktoon-episodes"
$env:S3_REGION="us-east-1"
$env:S3_ACCESS_KEY_ID="ktoon_minio"
$env:S3_SECRET_ACCESS_KEY="ktoon_minio_secret"
$env:S3_PUBLIC_BASE_URL="http://localhost:9000/ktoon-episodes"
npm run start -w apps/backend
```

Run the dry-run against that backend:

```powershell
$env:API_BASE_URL="http://localhost:4106/api/v1"
npm run storage:rehearsal
```

Run an actual object write:

```powershell
$env:STORAGE_REHEARSAL_WRITE="true"
$env:STORAGE_REHEARSAL_CHECK_PUBLIC_URL="true"
npm run storage:rehearsal
```

Add `STORAGE_REHEARSAL_REGISTER=true` only when you intentionally want to add
the uploaded test image to the rehearsal episode.

To upload a 1x1 PNG test object through the presigned URL:

```powershell
$env:STORAGE_REHEARSAL_WRITE="true"
npm run storage:rehearsal
```

To also verify public/CDN access:

```powershell
$env:STORAGE_REHEARSAL_CHECK_PUBLIC_URL="true"
npm run storage:rehearsal
```

To register the uploaded object on the selected episode:

```powershell
$env:STORAGE_REHEARSAL_REGISTER="true"
npm run storage:rehearsal
```

`STORAGE_REHEARSAL_REGISTER=true` creates an `EpisodeImage` row. Use it only
against staging/dev data or a deliberately selected rehearsal episode.

## Explicit Target Episode

By default, the script selects the first seeded ARTIST series with an episode.
To target a known rehearsal episode:

```powershell
$env:STORAGE_REHEARSAL_SERIES_ID="series-id"
$env:STORAGE_REHEARSAL_EPISODE_ID="episode-id"
npm run storage:rehearsal
```

## Local Provider

For local development:

```powershell
$env:OBJECT_STORAGE_PROVIDER="local"
$env:UPLOADS_DIR="uploads"
$env:PUBLIC_BACKEND_URL="http://localhost:4000"
npm run storage:rehearsal
```

The local upload endpoint writes the file and registers an episode image in one
request. Therefore the script only executes the local upload when
`STORAGE_REHEARSAL_REGISTER=true` is set.

## Pass Criteria

A storage rehearsal is ready for rollout when:

- Upload intent returns the expected provider.
- S3/R2 upload intent includes a `PUT` URL and `Content-Type` header.
- `STORAGE_REHEARSAL_WRITE=true` uploads the test object with a 2xx response.
- Public/CDN URL responds with 2xx/3xx when public access is expected.
- Optional registration returns successfully on a staging rehearsal episode.
- Browser upload from Artist Workbench succeeds end to end:
  - `POST /artist/series/:seriesId/episodes/:episodeId/images/upload-intents`
    returns a presigned `PUT` intent.
  - The browser can `PUT` the image object to the storage endpoint.
  - `POST /artist/series/:seriesId/episodes/:episodeId/images/register`
    creates an `EpisodeImage` row.
  - `/viewer/:episodeId?seriesId=:seriesId` renders the uploaded image.

## Browser E2E Gate

The browser path is covered by:

```powershell
$env:FRONTEND_URL="http://localhost:3000"
$env:API_BASE_URL="http://localhost:4000/api/v1"
npm run test:e2e -- e2e/artist-storage-upload.spec.ts
```

The test logs in as a seeded ARTIST, uploads a 1x1 PNG through the workbench,
asserts that the uploaded image appears in the viewer, and restores the
episode's original image list in `finally`.

Latest local MinIO browser rehearsal:

- Date: 2026-07-09
- Backend: `OBJECT_STORAGE_PROVIDER=s3`
- Endpoint: `http://localhost:9000`
- Bucket: `ktoon-episodes`
- Result: PASS for upload intent, browser `PUT`, registration, viewer render,
  and test data restore.

Localhost public URLs must pass backend URL validation. The artist episode URL
DTO allows `require_tld=false` so local MinIO URLs such as
`http://localhost:9000/ktoon-episodes/...` are valid in rehearsal.

Latest local MinIO CLI write rehearsal:

- Date: 2026-07-09
- Temporary backend: `http://localhost:4106/api/v1`
- Backend storage mode: `OBJECT_STORAGE_PROVIDER=s3`
- Endpoint: `http://localhost:9000`
- Bucket: `ktoon-episodes`
- Command: `STORAGE_REHEARSAL_WRITE=true`
  `STORAGE_REHEARSAL_CHECK_PUBLIC_URL=true npm run storage:rehearsal`
- Result: PASS for upload intent, presigned `PUT`, and public object `HEAD`.
- Cleanup: the temporary S3-mode backend process was stopped after the run.

## Production CORS/CDN Checklist

Before switching staging or production to an S3-compatible provider, confirm
the following items against the real frontend domain and bucket/CDN host.

- Bucket CORS must use exact frontend origins. Do not use `*` in production.
- Allowed methods must include `PUT`, `GET`, and `HEAD`.
- Allowed request headers must include `Content-Type`. Add `x-amz-*` only when
  the provider requires signed extension headers.
- Exposed response headers should include `ETag` so browser uploads can be
  diagnosed from the client side.
- `S3_PUBLIC_BASE_URL` must point at the public CDN/object URL that readers can
  fetch without credentials.
- If the frontend switches any storage-backed artwork to `next/image`, add the
  CDN host to the Next.js image remote configuration before rollout.
- CDN cache rules must not cache failed upload responses or private presigned
  URLs.
- Run both the CLI rehearsal and browser E2E against staging credentials before
  changing production traffic.

Minimum staging commands:

```powershell
$env:OBJECT_STORAGE_PROVIDER="s3"
$env:STORAGE_REHEARSAL_WRITE="true"
$env:STORAGE_REHEARSAL_CHECK_PUBLIC_URL="true"
npm run storage:rehearsal

$env:FRONTEND_URL="https://staging.example.invalid"
$env:API_BASE_URL="https://staging-api.example.invalid/api/v1"
npm run test:e2e -- e2e/artist-storage-upload.spec.ts
```

Rollback path:

1. Set `OBJECT_STORAGE_PROVIDER=local` or the previous working provider.
2. Restart backend workers/API.
3. Re-run `npm run storage:rehearsal`.
4. Keep newly uploaded objects in the bucket until viewer references have been
   checked and cleaned up.

## Rollback

If the rehearsal fails:

1. Set `OBJECT_STORAGE_PROVIDER=local`.
2. Restart the backend.
3. Confirm local upload intent with `npm run storage:rehearsal`.
4. Check bucket CORS, credentials, endpoint style, and CDN/public base URL
   before attempting another S3-compatible write.
