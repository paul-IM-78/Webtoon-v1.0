# K-TOON Staging Release Rehearsal

Last updated: 2026-07-09

This runbook turns the remaining pre-launch checks into a repeatable staging
sequence. Run it after local CI gates pass and before production cutover.

Related documents:

- [STAGING_ENVIRONMENT.md](./STAGING_ENVIRONMENT.md)
- [STAGING_QA_FIXTURES.md](./STAGING_QA_FIXTURES.md)
- [STAGING_RELEASE_EVIDENCE.md](./STAGING_RELEASE_EVIDENCE.md)
- [CI_RELEASE_GATES.md](./CI_RELEASE_GATES.md)

## 1. Staging Manual QA

Use [MANUAL_QA_CHECKLIST.md](./MANUAL_QA_CHECKLIST.md) as the source checklist.
Before browser QA, run:

```powershell
npm run staging:preflight
$env:STAGING_FIXTURE_CONFIRM="create-staging-fixtures"
npm run staging:fixtures
```

Required staging evidence:

- USER can browse `/webtoons`, open `/mypage`, purchase a disposable paid
  episode, read it in the viewer, and see the purchase in the library.
- ARTIST can open `/artist/workbench`, confirm series readiness, and submit a
  disposable publication request.
- AGENCY_ADMIN can open `/agency/workbench`, filter agency-scoped groups, and
  see pending settlement work without cross-agency leakage.
- SUPER_ADMIN can open `/admin/ops`, `/admin/ops/alerts`, and
  `/admin/publication-requests`, then acknowledge/update/resolve a disposable
  alert and reject or approve the test publication request.

Do not use production author, reader, payment, or settlement records for this
rehearsal. Use disposable staging fixtures and record IDs in the release notes.
Fixture requirements are defined in
[STAGING_QA_FIXTURES.md](./STAGING_QA_FIXTURES.md).
Record the GitHub Actions run URL, fixture IDs, rehearsal output, and cleanup
status in [STAGING_RELEASE_EVIDENCE.md](./STAGING_RELEASE_EVIDENCE.md).

## 2. Storage Switch Rehearsal

Run the combined rehearsal wrapper:

```powershell
npm run staging:rehearsal
```

Or run the storage-only CLI check against the staging API with the real object
storage provider:

```powershell
$env:API_BASE_URL="https://staging-api.example.invalid/api/v1"
$env:OBJECT_STORAGE_PROVIDER="s3"
$env:STORAGE_REHEARSAL_WRITE="true"
$env:STORAGE_REHEARSAL_CHECK_PUBLIC_URL="true"
npm run storage:rehearsal
```

Then run the browser upload path:

```powershell
$env:FRONTEND_URL="https://staging.example.invalid"
$env:API_BASE_URL="https://staging-api.example.invalid/api/v1"
npm run test:e2e -- e2e/artist-storage-upload.spec.ts
```

Pass criteria:

- Upload intent returns `provider=s3` or the expected provider alias.
- Presigned `PUT` succeeds.
- Public/CDN `HEAD` returns 2xx or 3xx.
- Artist Workbench upload registers the image.
- Viewer renders the uploaded image.
- Test image records are restored or documented for cleanup.

## 3. Stripe Webhook Staging Rehearsal

Prepare a disposable pending CARD payment in staging, then run:

```powershell
$env:API_BASE_URL="https://staging-api.example.invalid/api/v1"
$env:STRIPE_SECRET_KEY="<staging-secret-key>"
$env:STRIPE_WEBHOOK_SECRET="<staging-webhook-secret>"
$env:STRIPE_REHEARSAL_PAYMENT_ID="<pending-card-payment-id>"
$env:STRIPE_REHEARSAL_EXTERNAL_TX_ID="cs_rehearsal_staging"
npm run stripe:webhook:rehearsal
```

Pass criteria:

- Signed `checkout.session.completed` webhook returns 2xx.
- Payment status becomes `COMPLETED`.
- Duplicate webhook delivery is idempotent.
- Invalid signature is rejected by backend tests or a controlled negative
  rehearsal.
- Failed/rejected webhook events appear in `/admin/ops/alerts` or the webhook
  failure queue when intentionally generated.

## 4. Ops Audit And Retention Readiness

Before production cutover, confirm the operational policy in
[OPS_AUDIT_RETENTION_POLICY.md](./OPS_AUDIT_RETENTION_POLICY.md):

- SUPER_ADMIN-only audit log access.
- Audit log retention and export owner.
- Alert status lifecycle and SLA.
- Webhook failure handling lifecycle.
- Evidence preservation for payment, settlement, publication, and ops actions.

## 5. Solana / KTN Deferred Gate

KTN mint issuance is not complete yet, so Solana transfer rehearsal remains a
deferred launch gate.

Do not run these as release blockers until mint and treasury configuration are
finalized:

```powershell
npm run solana:devnet:prepare
npm run solana:devnet:rehearsal
```

When token issuance is ready, the pass criteria are:

- Devnet payer is funded.
- `KTN_MINT_ADDRESS` is set.
- Treasury and fee payer secrets are loaded from the secret store.
- SPL transfer rehearsal succeeds.
- Failed transaction drill-down remains visible in SUPER_ADMIN ops.

## Local Evidence From 2026-07-09

Local manual/API QA:

- SUPER_ADMIN ops alert acknowledgement, update, resolution, and audit log:
  PASS.
- USER KTN paid episode purchase, library reflection, reader access, and refund:
  PASS.
- Payment webhook failure operator handling with temporary CARD failure: PASS.
- ARTIST publication readiness, request, queue visibility, and rejection: PASS.
- Browser smoke for USER, ARTIST, AGENCY_ADMIN, and SUPER_ADMIN routes: PASS.

Local rehearsal commands:

- `npm run exchange-rate:rehearsal`: PASS.
- `npm run storage:rehearsal`: PASS in local dry-run mode.
- MinIO S3-compatible rehearsal on temporary backend `:4106`: PASS for
  presigned `PUT` and public `HEAD`.
- `npm run stripe:webhook:rehearsal`: PASS with signed webhook POST.
- Local cleanup: `rehearsal_payment_card_pending_001` was reset to `PENDING`
  after evidence was captured so the rehearsal remains repeatable.

The temporary S3-mode backend process was stopped after the rehearsal.
