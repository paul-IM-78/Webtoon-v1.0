# K-TOON Local Integration Verification

Last updated: 2026-05-18

This runbook stabilizes the local verification path for role dashboards,
permission guards, and backend API health.

## Goal

Local integration is considered ready when all of these pass:

```powershell
npm run verify:local:preflight
npm run dev
npm run verify:local
```

`verify:local` runs the same preflight checks and then executes
`npm run test:role-pages`.

## Required Local Services

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000/api/v1`
- PostgreSQL: `localhost:5433`
- Redis: `localhost:6380`
- Local uploads: `http://localhost:4000/uploads`

The bundled `docker-compose.yml` now starts both PostgreSQL and Redis.
Redis maps to host port `6380` by default so it can coexist with other local
projects that already use `6379`.

Artist episode image uploads are stored under `UPLOADS_DIR` and served from
`/uploads`. For local development, use:

```powershell
OBJECT_STORAGE_PROVIDER=local
UPLOADS_DIR=uploads
PUBLIC_BACKEND_URL=http://localhost:4000
```

For S3-compatible storage such as AWS S3, Cloudflare R2, or MinIO, set:

```powershell
OBJECT_STORAGE_PROVIDER=s3
S3_ENDPOINT=https://s3.example.com
S3_BUCKET=ktoon-episodes
S3_REGION=auto
S3_ACCESS_KEY_ID=replace-me
S3_SECRET_ACCESS_KEY=replace-me
S3_PUBLIC_BASE_URL=https://cdn.example.com
```

Run the storage switch rehearsal before enabling object storage for a shared
environment:

```powershell
npm run storage:rehearsal
```

See [STORAGE_REHEARSAL.md](./STORAGE_REHEARSAL.md) for dry-run, write, public
URL, and registration modes.

If local exchange-rate seed data is intentionally stale during development,
`EXCHANGE_RATE_HEALTH_ALLOW_STALE=true` keeps `/health` focused on service
connectivity. Do not enable this flag in production.

To actively clear local stale exchange-rate health, run:

```powershell
npm run exchange-rate:rehearsal
```

On localhost the rehearsal records a fresh local KTN rate by default. For a
shared staging environment, use the provider sync path instead:

```powershell
$env:EXCHANGE_RATE_REHEARSAL_MODE="sync"
npm run exchange-rate:rehearsal
```

## First-Time Setup

```powershell
npm install
docker compose up -d
npm run db:prepare:local
npm run verify:local:preflight
```

`npm run db:prepare:local` does the following:

- Ensures the main database from `DATABASE_URL` exists.
- Ensures the shadow database from `SHADOW_DATABASE_URL` exists.
- Runs `npm run db:migrate:deploy`.
- Runs `npm run db:generate`.
- Runs `npm run db:seed`.

## Daily Local Verification

Terminal 1:

```powershell
docker compose up -d
npm run start:dev -w apps/backend
```

Terminal 2:

```powershell
npm run dev -w apps/frontend
```

Terminal 3:

```powershell
npm run verify:local
```

## Preflight Checks

`npm run verify:local:preflight` checks:

- Docker daemon availability.
- PostgreSQL connectivity through `DATABASE_URL`.
- Redis TCP connectivity through `REDIS_HOST` and `REDIS_PORT`.
- Backend health at `API_BASE_URL/health`.
- Exchange-rate rehearsal with `npm run exchange-rate:rehearsal` when health is
  degraded only because the seeded rate is stale.
- Frontend wallet route at `FRONTEND_URL/wallet`.

If any required service fails, the script exits with status `1` and prints the
next command to try.

## Role Smoke Coverage

`npm run test:role-pages` verifies:

- `/dashboard` renders the expected dashboard for each dev role.
- `/settlement` blocks anonymous, USER, and ARTIST access.
- `/settlement` allows AGENCY_ADMIN and SUPER_ADMIN access.
- `/admin/ops` allows only SUPER_ADMIN access.
- Settlement API permissions match the role policy.
- Operational stats API permissions match the role policy.

## Latest Local Verification

As of 2026-07-09, Docker, PostgreSQL, Redis, MinIO, backend, and frontend were
available locally. The following checks passed:

```powershell
$env:FRONTEND_URL="http://localhost:3000"
$env:API_BASE_URL="http://localhost:4000/api/v1"
npm run test:e2e
```

Result: 5 Playwright tests passed, covering discovery, reader access, purchase
sheet display, artist workbench access control, and artist image upload to
viewer rendering.

The automatic CI wrapper also passed on isolated ports:

```powershell
$env:FRONTEND_PORT="3107"
$env:BACKEND_PORT="4107"
$env:FRONTEND_URL="http://localhost:3107"
$env:API_BASE_URL="http://localhost:4107/api/v1"
npm run test:e2e:ci
```

The wrapper ran database prepare, migrations, Prisma generate, seed, backend
build, frontend build, server startup, and the Playwright suite.

If this later fails again, recover with:

```powershell
docker compose up -d
npm run db:prepare:local
npm run verify:local:preflight
```
