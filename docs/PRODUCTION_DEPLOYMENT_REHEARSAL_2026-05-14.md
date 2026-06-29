# Production Deployment Rehearsal - 2026-05-14

운영 배포 체크리스트를 실제 배포 전 dry-run 기준으로 점검했다.

## Result Summary

| Area | Command / Check | Result | Notes |
| --- | --- | --- | --- |
| Backend build | `npm run build -w apps/backend` | PASS | Nest build completed. |
| Backend tests | `npm test -w apps/backend` | PASS | 3 suites, 6 tests passed. |
| Frontend build | `npm run build -w apps/frontend` | PASS | Next production build completed after elevated rerun. |
| Docker Desktop | Docker daemon readiness | PASS | Docker Desktop started successfully. |
| Docker compose config | `docker compose config` | PASS | YAML resolved after Docker Desktop startup. |
| Prisma client | `npm run db:generate` | PASS | Prisma Client generated. |
| DB migration status | `npm run db:migrate:status` | PASS | `ktoon_dev` is up to date after deploy. |
| DB migration deploy | `npm run db:migrate:deploy` | PASS | Applied `20260514020000_initial_schema` to local KTOON PostgreSQL. |
| Stripe webhook rehearsal | `npm run stripe:webhook:rehearsal` | PASS | Signed `checkout.session.completed` POST returned 200 and marked rehearsal payment as `COMPLETED`. |
| Solana devnet preparation | `npm run solana:devnet:prepare` | PARTIAL | Devnet payer keypair was generated and stored in `.env`. RPC faucet returned 429, so SOL funding and mint creation are pending manual faucet funding. |
| Solana devnet rehearsal | `npm run solana:devnet:rehearsal` | PARTIAL | Devnet RPC responded. Payer env is now present; KTN mint and SPL transfer rehearsal are pending faucet funding and mint creation. |
| Runtime env audit | `.env` required key scan | BLOCKED | Only `DATABASE_URL` was set among deployment-critical keys checked. |

## Deployment-Critical Environment Gaps

The local `.env` file needs these values before a full staging or production rehearsal:

- `NODE_ENV`
- `PORT`
- `CORS_ORIGIN`
- `REDIS_HOST`
- `REDIS_PORT`
- `AUTH_TOKEN_SECRET`
- `API_BASE_URL`
- `NEXT_PUBLIC_API_BASE_URL`
- `PAYMENT_SUCCESS_URL`
- `PAYMENT_CANCEL_URL`
- `KTN_MINT_ADDRESS`
- `NEXT_PUBLIC_KTN_MINT_ADDRESS`
- `EXCHANGE_RATE_SYNC_ENABLED`
- `KTN_COINGECKO_ID`

`CLOUDFRONT_DOMAIN` is required only if the production deployment uses CloudFront image delivery.

## Follow-Up Runbook

1. Fund devnet payer `oWH1LQzGezuJyiU8rdrRbyFvk1yKzxVv27Ctvy6J13e` with test SOL from `https://faucet.solana.com`.
2. Re-run `npm run solana:devnet:prepare` to create KTN mint and payer ATA.
3. Re-run `npm run solana:devnet:rehearsal`.
4. Re-run backend build/test and frontend build after environment registration.
5. Confirm runtime endpoints after app start:
   - `GET /api/v1/health`
   - `GET /api/v1/metrics`

## DB Rehearsal Notes

- Another local container was already publishing host port `5432`.
- KTOON PostgreSQL was changed to use configurable compose port `${POSTGRES_PORT:-5432}`.
- Local `.env` now uses `POSTGRES_PORT=5433`, `DATABASE_URL=postgresql://ktoon_admin:ktoon_secret@localhost:5433/ktoon_dev?schema=public`, and `SHADOW_DATABASE_URL=postgresql://ktoon_admin:ktoon_secret@localhost:5433/ktoon_shadow?schema=public`.
- `ktoon-postgres` is published as `0.0.0.0:5433->5432/tcp`.
- Migration verification result: `Database schema is up to date!`

## Release Gate Decision

Current decision: **do not proceed to production release yet**.

Code-level build, test, local DB migration, and Stripe signed webhook gates passed, but the release is still blocked by incomplete Solana provider rehearsal.
