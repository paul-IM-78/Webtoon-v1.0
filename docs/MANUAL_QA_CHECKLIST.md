# K-TOON Manual Release QA Checklist

Last updated: 2026-07-09

This checklist captures the browser and operator flows that should be verified
after automated release gates pass. It is intentionally scoped to local/staging
release confidence and does not replace backend unit, controller, or Playwright
E2E coverage.

## Preconditions

- Docker services are running.
- The local database has been prepared:

```powershell
npm run db:prepare:local
```

- Frontend is available at `http://localhost:3000`.
- Backend is available at `http://localhost:4000/api/v1`.
- Health is `ok`, or any degraded dependency has a documented release decision.
- KTN token issuance and Solana devnet transfer rehearsal are deferred until the
  KTN mint is finalized.

## Automated Gates To Run First

```powershell
node -e "const fs=require('fs'); const yaml=require('js-yaml'); yaml.load(fs.readFileSync('openapi_spec.yaml','utf8')); console.log('openapi ok')"
npm run test:permissions
npm run test:e2e:ci
npm run exchange-rate:rehearsal
npm run storage:rehearsal
npm run stripe:webhook:rehearsal
```

For a staging release rehearsal, run the sequence in
[STAGING_RELEASE_REHEARSAL.md](./STAGING_RELEASE_REHEARSAL.md) after these local
gates pass.

When token issuance is ready, add:

```powershell
npm run solana:devnet:prepare
npm run solana:devnet:rehearsal
```

## Browser Smoke Checklist

Use `POST /api/v1/wallet-auth/dev-session` to create role sessions for local QA.
Store the returned session in `localStorage` as `ktoon.auth.session` using the
frontend shape:

```json
{
  "accessToken": "<dev-session auth.accessToken>",
  "tokenType": "Bearer",
  "expiresAt": "<dev-session auth.expiresAt>",
  "user": "<dev-session user>"
}
```

Verify these pages render without access errors:

| Role | Route | Expected evidence |
| --- | --- | --- |
| USER | `/webtoons` | Webtoon discovery grid and filters render. |
| USER | `/mypage` | Library summary, purchases, and recent history render. |
| ARTIST | `/artist/workbench` | Artist Workbench metrics, series, tasks, and payout drill-down render. |
| AGENCY_ADMIN | `/agency/workbench` | Agency Workbench groups, artists, performance, and pending approvals render. |
| SUPER_ADMIN | `/admin/ops` | Network Operations dashboard renders health, watchdog, and failure widgets. |
| SUPER_ADMIN | `/admin/ops/alerts` | Security Alerts queue, Solana failures, and webhook failures render. |
| SUPER_ADMIN | `/admin/publication-requests` | Publication request review queue renders. |

## SUPER_ADMIN Ops Flow

1. Open `/admin/ops`.
2. Confirm health, transaction, payment, watchdog, node, and audit widgets load.
3. Open `/admin/ops/alerts`.
4. Confirm open alerts can be acknowledged.
5. Confirm alert status, severity, assignee, and notes can be updated.
6. Confirm resolved alerts leave an audit log entry.
7. Confirm payment webhook failure rows expose operator status controls.
8. Confirm temporary QA incidents are resolved or removed after the test.

## USER Paid Episode Flow

1. Sign in as USER using a dev session.
2. Open a paid episode before purchase and confirm access is blocked.
3. Purchase the episode with `KTN` through the unified purchase flow.
4. Confirm the episode appears in `/library/purchases/me` and in the UI.
5. Open the viewer and confirm the paid episode renders after purchase.
6. Refund the QA payment or use a dedicated disposable test user.
7. Confirm refunded payments no longer grant reader access.

## ARTIST Publication Flow

1. Sign in as ARTIST using a dev session.
2. Open `/artist/workbench`.
3. Confirm at least one owned series is publication-ready:
   - title
   - description or short description
   - cover image
   - genre
   - update day
   - at least one episode
   - episode images or image prefix
   - paid episodes have pricing
4. Submit a publication request.
5. Sign in as SUPER_ADMIN.
6. Open `/admin/publication-requests`.
7. Confirm the request appears in the pending queue.
8. Approve or reject the request in a controlled QA scenario.
9. Confirm the request status and audit trail are persisted.

## AGENCY_ADMIN Workbench Flow

1. Sign in as AGENCY_ADMIN using a dev session.
2. Open `/agency/workbench`.
3. Confirm agency-scoped groups and artists render.
4. Confirm search/filter controls remain scoped to the agency.
5. Confirm pending settlement approvals are visible.
6. In staging, approve and reject a disposable settlement request.

## Evidence From 2026-07-09 Local QA

Environment:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000/api/v1`
- `/health`: `ok` after `npm run exchange-rate:rehearsal`
- Solana devnet transfer rehearsal: deferred until KTN token issuance

API/operator checks:

- SUPER_ADMIN alert list, acknowledgement, status/severity/assignee update,
  resolution, and audit log persistence: PASS.
- USER paid episode access before purchase: PASS, blocked with `403`.
- USER KTN purchase: PASS, payment completed and appeared in library purchases.
- USER paid episode access after purchase: PASS, episode endpoint returned `200`.
- USER QA payment refund: PASS.
- Payment webhook failure operator status update: PASS with temporary failed CARD
  payment, then temporary payment and alert were cleaned up.
- ARTIST publication readiness, request creation, SUPER_ADMIN pending queue
  visibility, and rejection: PASS.

Browser route checks:

- USER `/webtoons`: PASS.
- USER `/mypage`: PASS.
- ARTIST `/artist/workbench`: PASS.
- AGENCY_ADMIN `/agency/workbench`: PASS.
- SUPER_ADMIN `/admin/ops`: PASS.
- SUPER_ADMIN `/admin/ops/alerts`: PASS.
- SUPER_ADMIN `/admin/publication-requests`: PASS.

## Known Follow-Up Items

- Run the same checklist in staging with production-like object storage.
- Re-run Stripe webhook rehearsal against the staging webhook forwarding setup.
- Complete Solana devnet rehearsal after KTN mint issuance.
- Follow [OPS_AUDIT_RETENTION_POLICY.md](./OPS_AUDIT_RETENTION_POLICY.md) for
  audit log retention, alert lifecycle, and evidence handling.
- Sweep remaining mojibake in old comments and rarely visited i18n keys.
