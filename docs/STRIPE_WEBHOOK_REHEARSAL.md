# K-TOON Stripe Webhook Rehearsal

Last updated: 2026-07-09

This runbook verifies that Stripe Checkout completion events safely update
K-TOON payment state before staging or production release.

## Scope

The rehearsal covers:

- Nest raw body handling.
- `Stripe-Signature` HMAC verification.
- `checkout.session.completed` handling.
- `Payment.status` transition to `COMPLETED`.
- Duplicate delivery idempotency through backend tests.
- Operator visibility for failed or rejected webhook events.

## Endpoint

Register this endpoint in Stripe Dashboard or Stripe CLI:

```text
POST /api/v1/payments/webhooks/stripe
```

## Required Environment

Use placeholder values only in documentation and commit history.

```dotenv
API_BASE_URL=http://localhost:4000/api/v1
STRIPE_SECRET_KEY=<sk_test_or_live>
STRIPE_WEBHOOK_SECRET=<whsec_value>
STRIPE_REHEARSAL_PAYMENT_ID=<existing_pending_card_payment_id>
STRIPE_REHEARSAL_EXTERNAL_TX_ID=cs_rehearsal_local
PAYMENT_SUCCESS_URL=https://app.example.invalid/mypage?payment=success
PAYMENT_CANCEL_URL=https://app.example.invalid/mypage?payment=cancel
PAYMENT_CURRENCY=usd
```

`STRIPE_REHEARSAL_PAYMENT_ID` must be an existing `PENDING` `CARD` payment in
the target database when you want the script to POST a signed completion event.

## Local Or Staging Command

```powershell
npm run stripe:webhook:rehearsal
```

For staging:

```powershell
$env:API_BASE_URL="https://staging-api.example.invalid/api/v1"
$env:STRIPE_SECRET_KEY="<staging-secret-key>"
$env:STRIPE_WEBHOOK_SECRET="<staging-webhook-secret>"
$env:STRIPE_REHEARSAL_PAYMENT_ID="<pending-card-payment-id>"
$env:STRIPE_REHEARSAL_EXTERNAL_TX_ID="cs_rehearsal_staging"
npm run stripe:webhook:rehearsal
```

## Pass Criteria

- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `API_BASE_URL` are set for
  the target environment.
- Signed webhook POST returns 2xx.
- Target payment status becomes `COMPLETED`.
- Re-running the same webhook does not create a duplicate completed purchase.
- Invalid signature handling is covered by backend tests or a controlled
  negative rehearsal.
- Failed/rejected webhook events are visible to SUPER_ADMIN in ops alert or
  webhook failure queues.

## Backend Test Coverage

Run:

```powershell
npm test -w apps/backend
```

Relevant coverage includes:

- valid Stripe signature completes a `checkout.session.completed` payment
- invalid signature is rejected
- missing production `STRIPE_WEBHOOK_SECRET` rejects webhook handling
- duplicate completed Stripe webhook delivery is idempotent

## 2026-07-09 Local Result

Command:

```powershell
npm run stripe:webhook:rehearsal
```

Result:

- `STRIPE_SECRET_KEY`: PASS.
- `STRIPE_WEBHOOK_SECRET`: PASS.
- `API_BASE_URL`: `http://localhost:4000/api/v1`.
- `STRIPE_REHEARSAL_PAYMENT_ID`: `rehearsal_payment_card_pending_001`.
- Signed `checkout.session.completed` POST: PASS, status `200`.
- Payment status: `COMPLETED`.
- Local cleanup: `rehearsal_payment_card_pending_001` was reset to `PENDING`
  after evidence was captured so the rehearsal can be repeated.

See [STAGING_RELEASE_REHEARSAL.md](./STAGING_RELEASE_REHEARSAL.md) for the full
release sequence.
