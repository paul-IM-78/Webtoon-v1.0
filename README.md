# K-TOON

글로벌 웹툰 플랫폼 + KTN 결제 + 작가/소속사 정산.

K-TOON is a monorepo for a multilingual webtoon service with role-based dashboards, content/library flows, payment handling, settlement operations, and Web3 transaction support. This README is the entry point for Codex, developers, partners, and operators who need to understand the current repository layout and how to run the project locally.

## Project Status

This repository contains working frontend and backend applications, Prisma database schema/migrations, local verification scripts, and operational runbooks. Some production workflows are implemented but still require release rehearsal, external credential setup, or operational hardening before launch.

### Implemented

- Next.js frontend application with webtoon browsing, viewer routes, library/mypage flows, wallet/payment screens, role dashboards, artist/agency workbench views, and admin operations pages.
- NestJS backend API with authentication/authorization guards, webtoon/library endpoints, payment and settlement modules, transaction tracking, scheduler/watchdog endpoints, blockchain integration points, health checks, and metrics exposure.
- Prisma schema, migrations, and seed script for local development data.
- Role-based dashboard smoke testing and backend controller permission tests.
- Stripe Checkout/webhook/refund integration paths and a local webhook rehearsal script.
- Solana devnet preparation/rehearsal scripts and backend transaction integration points.
- Admin operations pages for operational dashboard, logs, alerts, nodes, and settings.
- Local integration verification scripts for database readiness, route smoke checks, and service health.
- Operational documentation for environment setup, migration policy, observability, release readiness, Stripe webhook rehearsal, Solana devnet rehearsal, and legacy archive history.

### Planned Or Pending

- Complete production-grade Solana rehearsal and mainnet readiness review, including funded devnet/mainnet accounts, token account checks, and operational rollback procedures.
- Harden webhook retry/ignore policy and payment failure operations for production incident handling.
- Finalize production alert routing, alert ownership workflow, and external observability exporter integration.
- Regenerate a current K-TOON API specification from the backend API surface. The old mismatched OpenAPI file was archived as legacy material.
- Continue removing or clearly separating development-only fallback/mock data from production UI states.
- Complete full localization cleanup for old mojibake strings and mixed hardcoded copy.
- Validate production content asset storage/CDN workflow before public release.

## Tech Stack

### Frontend

- Next.js application in [apps/frontend](apps/frontend)
- React, TypeScript, Tailwind CSS
- Role-specific dashboard and operations UI

### Backend

- NestJS application in [apps/backend](apps/backend)
- TypeScript, Prisma client, REST API modules
- Controller-level authorization guards and operational endpoints

### Database

- PostgreSQL
- Prisma schema and migrations in [prisma](prisma)
- Local database orchestration through [docker-compose.yml](docker-compose.yml)

### Queue/Worker

- Redis and BullMQ-based queue/worker support for asynchronous jobs and transaction processing paths.
- Local Redis service is defined in [docker-compose.yml](docker-compose.yml).

### Payment

- Stripe Checkout, webhook, and refund handling paths.
- PIX fallback and exchange-rate related integration points are documented in [docs/OPERATIONS_ENVIRONMENT.md](docs/OPERATIONS_ENVIRONMENT.md).
- Stripe webhook rehearsal is documented in [docs/STRIPE_WEBHOOK_REHEARSAL.md](docs/STRIPE_WEBHOOK_REHEARSAL.md).

### Web3

- Solana transaction integration points and rehearsal scripts.
- Devnet preparation and rehearsal are documented in [docs/SOLANA_DEVNET_REHEARSAL.md](docs/SOLANA_DEVNET_REHEARSAL.md).

### Observability

- Health endpoints and metrics support in the backend.
- Operational checks, metrics, and alert guidance are documented in [docs/OBSERVABILITY_RUNBOOK.md](docs/OBSERVABILITY_RUNBOOK.md).

### Infrastructure

- Local services through Docker Compose.
- Infrastructure notes and deployment-related configuration live in [infra](infra).
- Release and operations runbooks live in [docs](docs).

## Monorepo Structure

```text
.
|-- apps/
|   |-- backend/       NestJS API, workers, tests, backend package scripts
|   `-- frontend/      Next.js app, UI routes, frontend package scripts
|-- docs/              Operational runbooks, migration strategy, release notes
|-- infra/             Infrastructure and deployment-related assets
|-- prisma/            Prisma schema, migrations, and seed script
|-- scripts/           Local verification, smoke tests, rehearsal scripts
|-- _archive/legacy/   Archived legacy files moved out of the active root
|-- .env.example          Environment variable template
|-- .env.staging.example  Staging environment variable template
|-- docker-compose.yml    Local PostgreSQL/Redis services
|-- package.json          Root workspace scripts
`-- package-lock.json     npm lockfile
```

## Local Development

### Prerequisites

- Node.js and npm compatible with the committed lockfile.
- Docker Desktop or another Docker-compatible runtime for PostgreSQL and Redis.
- Access to non-production credentials when testing Stripe, Solana, or external provider flows.

### Install Dependencies

```powershell
npm install
```

The repository uses npm workspaces. The root install is enough for the frontend, backend, Prisma, and scripts workspaces.

### Environment Variables

Start from the committed template:

```powershell
Copy-Item .env.example .env
```

Do not commit real secrets, private keys, webhook secrets, or provider credentials. For the complete environment matrix, use [docs/OPERATIONS_ENVIRONMENT.md](docs/OPERATIONS_ENVIRONMENT.md). Local-only secrets may also be required by the backend workspace depending on the flow being tested.

For staging planning, use [.env.staging.example](.env.staging.example) together
with [docs/STAGING_ENVIRONMENT.md](docs/STAGING_ENVIRONMENT.md).

### Start Local Services

```powershell
docker compose up -d
```

This starts the local PostgreSQL and Redis services defined in [docker-compose.yml](docker-compose.yml).

### Database Migration

For local setup, use the helper script when possible:

```powershell
npm run db:prepare:local
```

Manual commands are also available:

```powershell
npm run db:migrate:status
npm run db:migrate:deploy
npm run db:generate
```

When creating a new migration during development:

```powershell
npm run db:migrate:dev -- --name change_name
```

Do not use `prisma db push` for production-like environments. See [docs/DB_MIGRATION_STRATEGY.md](docs/DB_MIGRATION_STRATEGY.md).

### Seed Data

If local seed data is needed:

```powershell
npm run db:seed
```

The seed entry point is [prisma/seed.ts](prisma/seed.ts). Seed data is for local/development use unless a deployment runbook explicitly says otherwise.

## Running The Apps

### Frontend Only

```powershell
npm run dev -w apps/frontend
```

### Backend Only

```powershell
npm run start:dev -w apps/backend
```

### Frontend And Backend Together

```powershell
npm run dev
```

By default, local development expects the frontend and backend to run on the ports documented in [docs/OPERATIONS_ENVIRONMENT.md](docs/OPERATIONS_ENVIRONMENT.md).

## Build

Build all workspaces:

```powershell
npm run build
```

Build one workspace:

```powershell
npm run build -w apps/backend
npm run build -w apps/frontend
```

## Tests And Verification

Backend tests:

```powershell
npm test -w apps/backend
```

Permission guard tests:

```powershell
npm run test:permissions
```

Role dashboard route smoke tests:

```powershell
npm run test:role-pages
npm run test:role-pages:ci
```

Local integration checks:

```powershell
npm run verify:local:preflight
npm run verify:local
```

## Payment And Web3 Rehearsals

Stripe webhook rehearsal:

```powershell
npm run stripe:webhook:rehearsal
```

Read [docs/STRIPE_WEBHOOK_REHEARSAL.md](docs/STRIPE_WEBHOOK_REHEARSAL.md) before running it. Use only test-mode Stripe credentials and placeholder secrets in local documentation or examples.

Solana devnet preparation and rehearsal:

```powershell
npm run solana:devnet:prepare
npm run solana:devnet:rehearsal
```

Read [docs/SOLANA_DEVNET_REHEARSAL.md](docs/SOLANA_DEVNET_REHEARSAL.md) first. The rehearsal requires devnet-safe configuration, funded accounts, and non-production key material.

## Operations And Release Docs

Review these before production deployment or external partner testing:

- [docs/OPERATIONS_ENVIRONMENT.md](docs/OPERATIONS_ENVIRONMENT.md)
- [docs/STAGING_ENVIRONMENT.md](docs/STAGING_ENVIRONMENT.md)
- [docs/STAGING_RELEASE_REHEARSAL.md](docs/STAGING_RELEASE_REHEARSAL.md)
- [docs/STAGING_QA_FIXTURES.md](docs/STAGING_QA_FIXTURES.md)
- [docs/CI_RELEASE_GATES.md](docs/CI_RELEASE_GATES.md)
- [docs/OPS_AUDIT_RETENTION_POLICY.md](docs/OPS_AUDIT_RETENTION_POLICY.md)
- [docs/DB_MIGRATION_STRATEGY.md](docs/DB_MIGRATION_STRATEGY.md)
- [docs/OBSERVABILITY_RUNBOOK.md](docs/OBSERVABILITY_RUNBOOK.md)
- [docs/LOCAL_INTEGRATION_VERIFICATION.md](docs/LOCAL_INTEGRATION_VERIFICATION.md)
- [docs/RELEASE_READINESS_CHECKLIST_2026-05-19.md](docs/RELEASE_READINESS_CHECKLIST_2026-05-19.md)
- [docs/PRODUCTION_DEPLOYMENT_REHEARSAL_2026-05-14.md](docs/PRODUCTION_DEPLOYMENT_REHEARSAL_2026-05-14.md)
- [docs/STRIPE_WEBHOOK_REHEARSAL.md](docs/STRIPE_WEBHOOK_REHEARSAL.md)
- [docs/SOLANA_DEVNET_REHEARSAL.md](docs/SOLANA_DEVNET_REHEARSAL.md)

## Legacy Archive

Files and folders that were not part of the active K-TOON platform root were moved to [_archive/legacy](_archive/legacy) instead of being deleted. The move history and reasons are recorded in [docs/LEGACY_ARCHIVE.md](docs/LEGACY_ARCHIVE.md).

The archived files are kept for reference only. Active build scripts, runtime imports, and current operational docs should not depend on files inside `_archive/legacy`.
