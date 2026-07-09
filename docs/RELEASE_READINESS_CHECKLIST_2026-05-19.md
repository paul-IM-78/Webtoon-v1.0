# K-TOON Release Readiness Checklist

Last updated: 2026-07-09

This checklist tracks the remaining launch gates for the K-TOON global webtoon
platform. It separates local CI, staging rehearsal, production readiness, and
deferred Solana/KTN token issuance work.

## Reference Documents

- [README.md](../README.md)
- [OPERATIONS_ENVIRONMENT.md](./OPERATIONS_ENVIRONMENT.md)
- [DB_MIGRATION_STRATEGY.md](./DB_MIGRATION_STRATEGY.md)
- [OBSERVABILITY_RUNBOOK.md](./OBSERVABILITY_RUNBOOK.md)
- [CI_RELEASE_GATES.md](./CI_RELEASE_GATES.md)
- [MANUAL_QA_CHECKLIST.md](./MANUAL_QA_CHECKLIST.md)
- [STAGING_ENVIRONMENT.md](./STAGING_ENVIRONMENT.md)
- [STAGING_RELEASE_REHEARSAL.md](./STAGING_RELEASE_REHEARSAL.md)
- [STAGING_RELEASE_EVIDENCE.md](./STAGING_RELEASE_EVIDENCE.md)
- [STAGING_QA_FIXTURES.md](./STAGING_QA_FIXTURES.md)
- [OPS_AUDIT_RETENTION_POLICY.md](./OPS_AUDIT_RETENTION_POLICY.md)
- [STORAGE_REHEARSAL.md](./STORAGE_REHEARSAL.md)
- [STRIPE_WEBHOOK_REHEARSAL.md](./STRIPE_WEBHOOK_REHEARSAL.md)
- [SOLANA_DEVNET_REHEARSAL.md](./SOLANA_DEVNET_REHEARSAL.md)

## 1. Local CI Gate

Required before release PR approval:

- [x] OpenAPI YAML parses successfully.
- [x] Controller permission tests cover role-sensitive admin/stats endpoints.
- [x] Backend production build succeeds.
- [x] Frontend production build succeeds.
- [x] Playwright release E2E runs through managed server startup.
- [x] Frontend lint passes.

Canonical commands:

```powershell
node -e "const fs=require('fs'); const yaml=require('js-yaml'); yaml.load(fs.readFileSync('openapi_spec.yaml','utf8')); console.log('openapi ok')"
npm run test:permissions
npm run build -w apps/backend
npm run build -w apps/frontend
npm run test:e2e:ci
npm run lint -w apps/frontend
```

## 2. Local Rehearsals

- [x] Exchange-rate rehearsal can recover stale local health.
- [x] Local storage dry-run passes.
- [x] MinIO S3-compatible storage write rehearsal passes with presigned `PUT`
  and public `HEAD`.
- [x] Stripe signed webhook rehearsal passes.
- [x] Stripe local rehearsal fixture is reset to `PENDING` after evidence is
  captured.
- [x] SUPER_ADMIN ops API/manual QA passes for alert acknowledgement, update,
  resolution, and audit logs.
- [x] USER paid episode purchase/refund access flow passes.
- [x] ARTIST publication request and SUPER_ADMIN rejection flow passes.
- [x] Browser route smoke passes for USER, ARTIST, AGENCY_ADMIN, and
  SUPER_ADMIN.

## 3. Staging Environment

- [x] `.env.staging.example` exists with placeholder values only.
- [x] Staging environment requirements are documented in
  [STAGING_ENVIRONMENT.md](./STAGING_ENVIRONMENT.md).
- [x] Staging fixture policy is documented in
  [STAGING_QA_FIXTURES.md](./STAGING_QA_FIXTURES.md).
- [x] `npm run staging:preflight` validates required staging configuration and
  API reachability before release rehearsal.
- [x] `npm run staging:fixtures` creates disposable role/series/payment/
  settlement/ops QA fixtures behind an explicit confirmation guard.
- [ ] Staging secrets are loaded into the deployment platform secret store.
- [ ] Staging database has run `npm run db:migrate:deploy`.
- [ ] Staging `/api/v1/health` returns `ok` or has a documented exception.
- [ ] Staging frontend points to the staging API through
  `NEXT_PUBLIC_API_BASE_URL`.

## 4. Staging Rehearsal

Use [STAGING_RELEASE_REHEARSAL.md](./STAGING_RELEASE_REHEARSAL.md).

- [x] `npm run staging:rehearsal` wraps preflight, exchange-rate, health,
  storage, and Stripe rehearsal checks for deployed staging.
- [x] GitHub Actions has a manual `workflow_dispatch` staging rehearsal job
  with optional fixture creation.
- [ ] Manual browser QA passes on staging URLs for USER, ARTIST, AGENCY_ADMIN,
  and SUPER_ADMIN.
- [ ] Storage write rehearsal passes against staging object storage.
- [ ] Artist Workbench browser upload E2E passes against staging object storage.
- [ ] Stripe webhook rehearsal passes against staging/test Stripe credentials.
- [ ] Payment webhook failure operator handling is verified in staging.
- [ ] Publication request approve/reject flow is verified in staging.
- [ ] AGENCY_ADMIN settlement queue visibility is verified with disposable
  staging fixtures.
- [ ] Release notes include fixture IDs and cleanup status.
- [ ] [STAGING_RELEASE_EVIDENCE.md](./STAGING_RELEASE_EVIDENCE.md) includes
  the GitHub Actions run URL and staging rehearsal output.

## 5. Database And Seed Policy

- [x] Prisma schema and migrations are present.
- [x] Local `npm run db:prepare:local` creates/migrates/seeds a development DB.
- [x] Local dev seed includes role accounts and rehearsal fixtures.
- [x] Staging QA fixture creation is automated and guarded against accidental
  production use.
- [ ] Staging QA fixtures are created in the deployed staging database and
  recorded in release notes.
- [ ] Production bootstrap data is separated from local/staging seed data.
- [ ] Rollback/restore owner and backup procedure are documented for production
  DB changes.

## 6. Payment And Webhook Readiness

- [x] Unified paid episode purchase UX is implemented.
- [x] KTN purchase flow can unlock paid episode access.
- [x] Stripe webhook rehearsal script posts a signed completion event.
- [x] Payment webhook failure queue is visible to SUPER_ADMIN.
- [ ] Staging Stripe webhook forwarding or dashboard endpoint is configured.
- [ ] Duplicate webhook delivery is verified in staging.
- [ ] Refund behavior is verified against staging payment fixtures.
- [ ] CASH/PIX operator path is verified if it is enabled for launch.

## 7. Storage Readiness

- [x] Local upload provider works for development.
- [x] MinIO S3-compatible rehearsal passes locally.
- [x] Storage rehearsal runbook includes CORS/CDN checklist.
- [ ] Staging bucket CORS is restricted to the exact staging frontend origin.
- [ ] Staging public/CDN URL serves uploaded episode images.
- [ ] Production bucket, CDN, and rollback owner are confirmed.

## 8. Ops And Observability

- [x] `/api/v1/health` and `/api/v1/metrics` exist.
- [x] SUPER_ADMIN ops pages exist: `/admin/ops`, `/admin/ops/alerts`,
  `/admin/ops/logs`, `/admin/ops/nodes`, `/admin/ops/settings`.
- [x] Ops audit and retention policy is documented in
  [OPS_AUDIT_RETENTION_POLICY.md](./OPS_AUDIT_RETENTION_POLICY.md).
- [x] Alert acknowledgement, status, severity, assignee, and notes are
  operator-controllable.
- [x] Watchdog run history is persisted in DB.
- [ ] Production metrics access is restricted by ingress allowlist or a separate
  auth layer.
- [ ] External alert rules are configured for payment, webhook, Solana,
  settlement, exchange-rate stale, DB down, and Redis down events.
- [ ] Audit log export process is defined if compliance requires it.

## 9. Frontend UX And i18n

- [x] Home discovery sections are platform-oriented.
- [x] Daily webtoon pages exist.
- [x] Ranking API and ranking section use DB metrics.
- [x] Discovery page, detail CTA, episode list UX, viewer navigation, comments,
  reviews, and paid purchase UX are implemented.
- [x] Basic viewer content protection and watermark UX are implemented.
- [x] Artist series management flow is implemented.
- [x] Mobile GNB UX has been cleaned up.
- [x] Highest-impact operations environment mojibake has been replaced.
- [ ] Remaining old comments and rarely visited i18n/document keys need a final
  sweep.
- [ ] Staging browser QA must confirm mobile payment sheet, comments/reviews,
  artist upload, and ops tables.

## 10. Solana / KTN Deferred Gate

Deferred until KTN mint/token issuance is complete:

- [ ] `KTN_MINT_ADDRESS`
- [ ] `NEXT_PUBLIC_KTN_MINT_ADDRESS`
- [ ] `SOLANA_PAYER_SECRET_KEY`
- [ ] `npm run solana:devnet:prepare`
- [ ] `npm run solana:devnet:rehearsal`

Current policy:

- Solana rehearsal is not a launch blocker before token issuance.
- Keep `SOLANA_SIMULATION=true` for staging unless explicitly testing devnet
  transfers.
- Re-enable Solana gates after mint, treasury, payer, and secret storage are
  approved.

## Go / No-Go Order

1. Confirm commit SHA and release notes.
2. Run local CI gate.
3. Deploy to staging.
4. Run staging migration deploy.
5. Confirm staging health.
6. Run `npm run staging:preflight` and `npm run staging:rehearsal` against
   staging.
7. Run manual role QA.
8. Confirm fixture cleanup.
9. Confirm deferred Solana status.
10. Decide Go/No-Go.

## Current Status

Current status: local release gates and rehearsal documentation are strong
enough to move into staging setup. The remaining launch risk is staging
environment readiness, production-like storage/Stripe verification, fixture
cleanup discipline, production observability access control, and deferred KTN
token issuance.
