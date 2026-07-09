# K-TOON Operations Environment

Last updated: 2026-07-09

This document describes the runtime environment for local development, staging,
and production-like rehearsals. Use `.env.example` for local development and
`.env.staging.example` for staging planning. Real secrets must live in the
deployment platform secret store, not in Git.

## Services

- Frontend: `apps/frontend`, Next.js, local port `3000`
- Backend: `apps/backend`, NestJS, API prefix `/api/v1`, local port `4000`
- Database: PostgreSQL, Prisma schema in `prisma/schema.prisma`
- Queue: Redis + BullMQ
- Payment: KTN, Stripe CARD, and CASH/PIX flows
- Web3: Solana integration, currently safe to keep in simulation until KTN mint
  issuance is complete
- Storage: local uploads for development, S3-compatible object storage for
  staging/production
- Observability: `/api/v1/health`, `/api/v1/metrics`, watchdog status/runs, ops
  alerts, and ops audit logs

## Local Setup

```powershell
npm install
docker compose up -d
Copy-Item .env.example .env
npm run db:prepare:local
npm run dev
```

Check local health:

```powershell
Invoke-RestMethod http://localhost:4000/api/v1/health
```

Run frontend only:

```powershell
npm run dev -w apps/frontend
```

Run backend only:

```powershell
npm run start:dev -w apps/backend
```

## Build And Verification

Minimum local release gate:

```powershell
node -e "const fs=require('fs'); const yaml=require('js-yaml'); yaml.load(fs.readFileSync('openapi_spec.yaml','utf8')); console.log('openapi ok')"
npm run test:permissions
npm run build -w apps/backend
npm run build -w apps/frontend
npm run test:e2e:ci
```

Rehearsals:

```powershell
npm run exchange-rate:rehearsal
npm run storage:rehearsal
npm run stripe:webhook:rehearsal
```

See [CI_RELEASE_GATES.md](./CI_RELEASE_GATES.md) for the CI/staging gate split.

## Environment Variables

### Runtime

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | recommended | Use `development`, `test`, or `production`. |
| `PORT` | recommended | Backend port. Local convention is `4000`. |
| `CORS_ORIGIN` | required outside local | Exact frontend origin. Do not use `*` in production. |
| `AUTH_TOKEN_SECRET` | required | Long random secret for K-TOON bearer tokens. |

### Database And Queue

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | required | PostgreSQL connection string used by Prisma. |
| `SHADOW_DATABASE_URL` | dev/CI | Used by Prisma migration diff/dev flows. |
| `POSTGRES_PORT` | local | Docker Compose host port. |
| `REDIS_HOST` | required | BullMQ Redis host. |
| `REDIS_PORT` | required | BullMQ Redis port. |

### Frontend And API

| Variable | Required | Notes |
| --- | --- | --- |
| `API_BASE_URL` | recommended | Server-side/API script base URL. |
| `NEXT_PUBLIC_API_BASE_URL` | required for frontend | Browser-visible API base URL. |
| `FRONTEND_URL` | rehearsal/E2E | Used by Playwright and staging rehearsals. |
| `CLOUDFRONT_DOMAIN` | when using image CDN | Host only, without protocol. |

### Payment

| Variable | Required | Notes |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | CARD payments | Stripe secret key for Checkout/refunds. |
| `STRIPE_WEBHOOK_SECRET` | staging/production | Required for webhook signature verification. |
| `PAYMENT_SUCCESS_URL` | CARD payments | Checkout success redirect URL. |
| `PAYMENT_CANCEL_URL` | CARD payments | Checkout cancel redirect URL. |
| `PAYMENT_CURRENCY` | recommended | Default `usd`. |
| `PIX_KEY` | PIX enabled only | PIX receiver key. |
| `PIX_RECEIVER_NAME` | PIX enabled only | PIX receiver display name. |

### Object Storage

| Variable | Required | Notes |
| --- | --- | --- |
| `OBJECT_STORAGE_PROVIDER` | required | `local`, `s3`, or compatible alias. |
| `UPLOADS_DIR` | local | Local upload directory. |
| `PUBLIC_BACKEND_URL` | local | Public backend URL for local uploads. |
| `S3_ENDPOINT` | S3-compatible storage | Endpoint URL. |
| `S3_BUCKET` | S3-compatible storage | Bucket name. |
| `S3_REGION` | S3-compatible storage | Use `auto` when provider supports it. |
| `S3_ACCESS_KEY_ID` | S3-compatible storage | Secret-store value. |
| `S3_SECRET_ACCESS_KEY` | S3-compatible storage | Secret-store value. |
| `S3_PUBLIC_BASE_URL` | S3-compatible storage | Public CDN/object URL. |
| `S3_UPLOAD_EXPIRES_SECONDS` | recommended | Presigned upload expiry. |

### Exchange-Rate Sync

| Variable | Required | Notes |
| --- | --- | --- |
| `EXCHANGE_RATE_SYNC_ENABLED` | recommended | Keep `true` in staging/production. |
| `KTN_COINGECKO_ID` | required for sync | CoinGecko coin id. |
| `COINGECKO_SIMPLE_PRICE_URL` | recommended | Simple price endpoint. |
| `COINGECKO_API_KEY` | provider dependent | Demo/pro key when required. |
| `EXCHANGE_RATE_FETCH_TIMEOUT_MS` | recommended | Provider request timeout. |
| `EXCHANGE_RATE_STALE_AFTER_SECONDS` | recommended | Health stale threshold. |
| `EXCHANGE_RATE_HEALTH_ALLOW_STALE` | local only | Keep `false` outside local/dev. |
| `EXCHANGE_RATE_REHEARSAL_MODE` | rehearsal | Use `record-local` locally, `sync` in staging. |

### Solana / KTN

| Variable | Required | Notes |
| --- | --- | --- |
| `SOLANA_SIMULATION` | recommended | Keep `true` until token issuance is complete. |
| `SOLANA_RPC_URL` | Web3 enabled | Devnet for rehearsals, mainnet only after approval. |
| `SOLANA_COMMITMENT` | recommended | Default `confirmed`. |
| `SOLANA_PAYER_SECRET_KEY` | real transfers only | Store in secret store/KMS. |
| `SOLANA_PRIVATE_KEY` | fallback only | Legacy fallback for payer key. |
| `KTN_MINT_ADDRESS` | after issuance | SPL mint address. |
| `NEXT_PUBLIC_KTN_MINT_ADDRESS` | after issuance | Browser-visible mint address. |

## Database Migration Policy

Local development:

```powershell
npm run db:migrate:dev -- --name change_name
npm run db:generate
```

Staging/production:

```powershell
npm run db:migrate:status
npm run db:migrate:deploy
npm run db:generate
```

Do not use `prisma db push` against staging or production. See
[DB_MIGRATION_STRATEGY.md](./DB_MIGRATION_STRATEGY.md).

## Staging

Use:

- [STAGING_ENVIRONMENT.md](./STAGING_ENVIRONMENT.md)
- [STAGING_RELEASE_REHEARSAL.md](./STAGING_RELEASE_REHEARSAL.md)
- [STAGING_QA_FIXTURES.md](./STAGING_QA_FIXTURES.md)

Staging must use disposable fixtures and production-like integrations where
safe: managed PostgreSQL, Redis, S3-compatible storage, Stripe test credentials,
and exchange-rate sync.

## Health And Observability

Primary checks:

- `GET /api/v1/health`
- `GET /api/v1/metrics`
- SUPER_ADMIN `/admin/ops`
- SUPER_ADMIN `/admin/ops/alerts`
- SUPER_ADMIN `/admin/ops/logs`

Operational policy:

- request IDs must be preserved in logs
- ops actions must create audit logs
- webhook failures must be visible to SUPER_ADMIN
- alert lifecycle and retention follow
  [OPS_AUDIT_RETENTION_POLICY.md](./OPS_AUDIT_RETENTION_POLICY.md)

## Exchange-Rate Health Policy

`/api/v1/health` reports `dependencies.exchangeRate.status=degraded` when the
latest KTN exchange-rate row is older than `EXCHANGE_RATE_STALE_AFTER_SECONDS`.

Environment policy:

- Local/dev: `EXCHANGE_RATE_HEALTH_ALLOW_STALE=true` is allowed when stale seed
  data should not block connectivity checks.
- Staging/production: keep `EXCHANGE_RATE_HEALTH_ALLOW_STALE=false`.
- Staging/production: `EXCHANGE_RATE_SYNC_ENABLED=true` must be paired with a
  working CoinGecko configuration or another approved sync provider.

Rehearsal:

```powershell
npm run exchange-rate:rehearsal
```

## Solana Token-Issuance Deferral

Until KTN mint/token issuance is completed, the Solana devnet release gate is
explicitly deferred:

- `KTN_MINT_ADDRESS` may remain empty.
- `NEXT_PUBLIC_KTN_MINT_ADDRESS` may remain empty.
- `npm run solana:devnet:prepare` and `npm run solana:devnet:rehearsal` are not
  release blockers before token issuance.

After issuance, provide the mint address, fund the devnet payer, and re-enable
both Solana rehearsal commands as release gates.

## Rollback Notes

If a staging or production-like deployment fails:

1. Stop promotion.
2. Preserve logs, request IDs, payment IDs, transaction IDs, and fixture IDs.
3. Revert the application deployment to the previous known-good build.
4. Do not roll back database migrations without a reviewed restore plan.
5. Re-run health, storage rehearsal, Stripe rehearsal, and manual role QA.
