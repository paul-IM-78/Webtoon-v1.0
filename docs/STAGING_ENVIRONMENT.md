# K-TOON Staging Environment

Last updated: 2026-07-09

This document defines the staging environment contract for K-TOON. Use
[`.env.staging.example`](../.env.staging.example) as the template and store real
values in the deployment platform secret store.

## Staging Goals

Staging should be close enough to production to verify:

- database migrations with `prisma migrate deploy`
- API and frontend deployment wiring
- S3-compatible episode image upload and public delivery
- Stripe webhook handling with staging/test credentials
- exchange-rate sync health
- role-based dashboards and SUPER_ADMIN ops flows

Staging is not production. Use disposable readers, artists, series, payments,
publication requests, settlements, and alerts.

## Required URLs

| Value | Example | Notes |
| --- | --- | --- |
| Frontend URL | `https://staging.example.invalid` | Used by browser QA and redirects. |
| API URL | `https://staging-api.example.invalid/api/v1` | Used by frontend and rehearsal scripts. |
| Public storage URL | `https://cdn-staging.example.invalid` | Must serve uploaded episode images without credentials. |
| Stripe webhook URL | `https://staging-api.example.invalid/api/v1/payments/webhooks/stripe` | Register in Stripe test dashboard or Stripe CLI forwarding. |

## Required Secret Groups

Runtime:

- `NODE_ENV=production`
- `PORT`
- `CORS_ORIGIN`
- `AUTH_TOKEN_SECRET`

Database and queue:

- `DATABASE_URL`
- `REDIS_HOST`
- `REDIS_PORT`

Payment:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `PAYMENT_SUCCESS_URL`
- `PAYMENT_CANCEL_URL`
- `PAYMENT_CURRENCY`
- `PIX_KEY` and `PIX_RECEIVER_NAME` when PIX is enabled

Storage:

- `OBJECT_STORAGE_PROVIDER=s3`
- `S3_ENDPOINT`
- `S3_BUCKET`
- `S3_REGION`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`
- `S3_PUBLIC_BASE_URL`
- `S3_UPLOAD_EXPIRES_SECONDS`

Exchange-rate sync:

- `EXCHANGE_RATE_SYNC_ENABLED=true`
- `KTN_COINGECKO_ID`
- `COINGECKO_SIMPLE_PRICE_URL`
- `COINGECKO_API_KEY` when the provider requires it
- `EXCHANGE_RATE_HEALTH_ALLOW_STALE=false`
- `EXCHANGE_RATE_REHEARSAL_MODE=sync`

Solana / KTN:

- Keep `SOLANA_SIMULATION=true` until KTN mint issuance is complete.
- Leave `KTN_MINT_ADDRESS` and `NEXT_PUBLIC_KTN_MINT_ADDRESS` empty until the
  mint exists.
- Do not add payer private keys until the devnet/mainnet operating plan is
  approved.

## Deployment Order

1. Build frontend and backend artifacts from the same commit.
2. Run environment preflight:

```powershell
npm run staging:preflight
```

3. Apply database migrations:

```powershell
npm run db:migrate:status
npm run db:migrate:deploy
npm run db:generate
```

4. Deploy backend with staging secrets.
5. Check `GET /api/v1/health`.
6. Deploy frontend with `NEXT_PUBLIC_API_BASE_URL` pointing to the staging API.
7. Create or refresh disposable fixtures when needed:

```powershell
$env:STAGING_FIXTURE_CONFIRM="create-staging-fixtures"
npm run staging:fixtures
```

8. Run the staging release sequence:

```powershell
npm run staging:rehearsal
```

9. Run manual role QA from
   [MANUAL_QA_CHECKLIST.md](./MANUAL_QA_CHECKLIST.md).

## Storage Requirements

Before enabling staging uploads:

- bucket CORS must allow the exact staging frontend origin
- methods must include `PUT`, `GET`, and `HEAD`
- `Content-Type` must be allowed
- `ETag` should be exposed
- `S3_PUBLIC_BASE_URL` must point to a public CDN/object URL

Run:

```powershell
$env:API_BASE_URL="https://staging-api.example.invalid/api/v1"
$env:STORAGE_REHEARSAL_WRITE="true"
$env:STORAGE_REHEARSAL_CHECK_PUBLIC_URL="true"
npm run storage:rehearsal
```

## Stripe Requirements

Before running the webhook rehearsal:

- create a disposable `PENDING` `CARD` payment fixture
- set `STRIPE_REHEARSAL_PAYMENT_ID`
- register or forward the staging webhook endpoint
- use only Stripe test credentials in staging

Run:

```powershell
$env:API_BASE_URL="https://staging-api.example.invalid/api/v1"
$env:STRIPE_REHEARSAL_PAYMENT_ID="<pending-card-payment-id>"
npm run stripe:webhook:rehearsal
```

## Go / No-Go Evidence

Attach the following to the release notes:

- commit SHA
- migration status output
- `/health` response summary
- storage rehearsal output
- Stripe webhook rehearsal output
- manual role QA result
- deferred Solana/KTN note, if token issuance is still pending

## Rollback

If staging fails:

1. Stop promotion to production.
2. Keep the database and object storage data for investigation.
3. Revert application deployment to the previous known-good build.
4. Re-run `/health`, storage rehearsal, and Stripe rehearsal.
5. Record the failure in the release notes before retrying.
