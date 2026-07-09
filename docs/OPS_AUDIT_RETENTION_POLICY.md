# K-TOON Ops Audit And Retention Policy

Last updated: 2026-07-09

This policy defines the minimum operating rules for SUPER_ADMIN actions,
incident handling, and audit evidence before production launch.

## Scope

The policy covers:

- `OpsAuditLog`
- `OpsAlert`
- payment webhook failure operator handling
- failed Solana transaction operator handling
- publication request approval/rejection
- ops settings changes
- settlement approval/rejection/execute actions

## Access Policy

- Audit log pages and APIs are restricted to `SUPER_ADMIN`.
- Audit exports, if added later, must also require `SUPER_ADMIN`.
- Operators must not edit or delete audit log rows from the application UI.
- Direct database correction requires a separate incident record and database
  owner approval.

## Retention

Minimum retention targets:

| Record type | Minimum retention | Notes |
| --- | ---: | --- |
| Ops audit logs | 400 days | Covers financial, payment, and operator evidence. |
| Payment webhook failure alerts | 400 days | Keep linked payment IDs and external transaction IDs. |
| Settlement action audit | 7 years | Align with financial record retention expectations. |
| Publication review audit | 400 days | Keep reviewer, status, and reason. |
| Health/watchdog run history | 90 days | Keep longer in log storage if inexpensive. |
| Raw application logs | 30 days hot, 180 days archived | Longer retention belongs in centralized logging. |

Deletion or archival jobs must run outside request handling and must write a
summary record before removing data.

## Alert Lifecycle

Allowed statuses:

- `OPEN`: newly detected and unowned.
- `ACKNOWLEDGED`: operator has seen the alert.
- `IN_PROGRESS`: operator or owner is actively working it.
- `RESOLVED`: root cause handled and evidence recorded.
- `DISMISSED`: duplicate, false positive, or non-actionable.

Minimum operator fields for action:

- `assignee` for `IN_PROGRESS`.
- `notes` for `RESOLVED` or `DISMISSED`.
- linked payment, transaction, settlement, publication request, or webhook ID
  when available.

## Severity Targets

| Severity | Examples | Initial response target |
| --- | --- | ---: |
| `CRITICAL` | payment corruption, settlement execution failure, chain transfer risk | 15 minutes |
| `HIGH` | repeated webhook failures, failed transaction backlog, watchdog stale | 1 hour |
| `MEDIUM` | isolated retryable failure, delayed external provider response | 1 business day |
| `LOW` | informational stale data, duplicate or cosmetic operational signal | 3 business days |

## Payment Webhook Failures

Required handling:

1. Acknowledge the failure alert.
2. Check payment ID, method, status, external transaction ID, and webhook event.
3. Mark `IN_PROGRESS` with an assignee while investigating.
4. Retry or manually reconcile only when the payment provider state is known.
5. Mark `RESOLVED` with notes that include the final provider/payment status.
6. Do not delete failed payment rows as a normal handling path.

## Solana Transaction Failures

Required handling:

1. Check transaction ID, signature, retry count, and wallet addresses.
2. Confirm whether the transaction exists on the configured cluster.
3. Retry only when idempotency and balance checks are clear.
4. Use manual verification when the chain state and local state disagree.
5. Record the signature or explorer reference in notes when available.

Solana transfer rehearsal remains deferred until KTN token issuance is complete.

## Ops Settings Changes

All changes to watchdog thresholds, retry policy, alert rules, and webhook
policy must create an audit log entry with:

- actor ID and email
- action name
- setting key
- before value
- after value
- timestamp

Production changes should be made by one operator and reviewed by another when
the setting affects payment, settlement, or blockchain behavior.

## Release Evidence

Every release candidate should preserve:

- automated command output for release gates
- manual QA checklist result
- staging storage rehearsal result
- Stripe webhook rehearsal result
- known deferred gates and owner
- production rollback owner and contact path

Attach evidence to the release notes or the deployment ticket before Go/No-Go.
