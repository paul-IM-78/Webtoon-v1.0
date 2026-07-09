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
UPLOADS_DIR=uploads
PUBLIC_BACKEND_URL=http://localhost:4000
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

## Current Known Blocker

As of 2026-05-18, the last local run was blocked because Docker Desktop was not
running. PostgreSQL at `localhost:5433` was unavailable, so the backend exited
during Prisma startup with `ECONNREFUSED`.

To recover:

```powershell
docker compose up -d
npm run db:prepare:local
npm run verify:local:preflight
```

Then start the backend and frontend servers and run:

```powershell
npm run verify:local
```
