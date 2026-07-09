# K-TOON Staging QA Fixtures

Last updated: 2026-07-09

This document defines disposable data needed for staging release QA. Staging
fixtures must be easy to identify, safe to mutate, and separate from production
records.

Create or refresh the default fixture set with:

```powershell
$env:STAGING_FIXTURE_CONFIRM="create-staging-fixtures"
npm run staging:fixtures
```

The script refuses to run unless the confirmation variable is set and the target
environment looks like staging or local development.

## Fixture Naming

Use these prefixes:

- users: `qa+<role>@staging.example.invalid`
- wallet addresses: `StagingQa<Role>...`
- series slugs: `staging-qa-*`
- payments: `qa_payment_*` or Stripe test checkout IDs
- ops alerts: `QA_STAGING`
- notes/reasons: include `staging release QA`

Do not use real customer, artist, agency, payment, or settlement records.

## Required Accounts

| Role | Purpose | Required data |
| --- | --- | --- |
| USER | browsing, purchase, viewer, library | wallet address, KTN balance, preferred language |
| ARTIST | series/episode management, publication request | artist profile and artist group membership |
| AGENCY_ADMIN | agency-scoped workbench and settlement queue | agency admin relation |
| SUPER_ADMIN | ops, publication review, audit checks | SUPER_ADMIN role |

The local `dev-*@ktoon.com` accounts are acceptable for local development but
should not be reused as production-like staging identities unless clearly marked
as staging-only fixtures.

## Required Content

Create at least one publication-ready series owned by the staging ARTIST:

- title
- slug with `staging-qa-` prefix
- description or short description
- cover image
- genre
- update day
- at least one episode
- episode image URLs or image prefix
- paid episodes include `priceFiat` or `priceKtn`

Create at least one paid episode and one free episode. The paid episode is used
for purchase, refund, library, and viewer access checks.

## Payment Fixtures

Required:

- one disposable `PENDING` `CARD` payment for Stripe webhook rehearsal
- one paid episode suitable for KTN purchase flow
- enough KTN balance on the staging USER to buy the paid episode

After rehearsal:

- return reusable webhook payment fixtures to `PENDING`, or create a fresh
  pending fixture per release candidate
- refund or isolate KTN purchase flow data
- record payment IDs in release notes

## Publication Fixtures

Required:

- one publication-ready series for ARTIST request creation
- no unexpected existing `PENDING` request for that series before the test

After rehearsal:

- approve or reject the test request
- record reviewer, status, reason, and request ID
- do not leave ambiguous pending publication requests in staging

## Ops Fixtures

Required:

- one disposable `OpsAlert` with `source=QA_STAGING`
- one disposable failed payment or webhook failure fixture

Expected SUPER_ADMIN checks:

- alert list visibility
- acknowledgement
- status/severity/assignee/notes update
- resolution or dismissal
- audit log persistence

After rehearsal:

- resolve or dismiss alerts
- keep audit logs
- do not hard-delete staging audit evidence unless it was created by a failed
  setup script and has no release value

## Settlement Fixtures

When settlement approval QA is in scope, create a disposable settlement request
linked to the staging agency/artist group.

Expected checks:

- AGENCY_ADMIN can see agency-scoped pending settlement work
- AGENCY_ADMIN cannot see cross-agency records
- SUPER_ADMIN can verify settlement stats and audit evidence

Do not execute real payouts in staging unless the payment/Web3 endpoints are
configured for test-only rails.

## Cleanup Checklist

After each staging release rehearsal:

- [ ] reusable Stripe payment fixture reset to `PENDING` or replaced
- [ ] KTN purchase flow refund/cleanup recorded
- [ ] publication request approved/rejected, not left pending
- [ ] ops alert resolved/dismissed
- [ ] uploaded storage test object recorded or removed
- [ ] release notes include fixture IDs and cleanup status
