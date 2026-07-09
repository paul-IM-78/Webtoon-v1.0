# K-TOON Staging Release Evidence

Last updated: 2026-07-09

This document records the current staging rehearsal evidence for the K-TOON
global webtoon platform.

## Candidate

- Commit: `a7c82bb`
- Branch: `main`
- Remote: `origin/main`
- Latest pushed commit message: `docs: record staging release evidence status`

## Completed Locally

- Staging automation changes were committed and pushed to GitHub.
- GitHub REST dispatch helper was added as `npm run staging:dispatch`.
- `npm run staging:preflight` passed against the local API using local-safe
  placeholder credentials.
- `npm run staging:fixtures` refused to run without
  `STAGING_FIXTURE_CONFIRM=create-staging-fixtures`.
- `npm run staging:rehearsal` passed locally with storage and Stripe checks
  skipped, using `EXCHANGE_RATE_REHEARSAL_MODE=record-local`.
- Release gate checks passed:
  - `npm run test:permissions`
  - `npm run build -w apps/backend`
  - `npm run build -w apps/frontend`
  - `npm run lint -w apps/frontend`
  - `npm run test:e2e:ci` on alternate ports `3100/4100`
- `npm run db:migrate:status` completed locally.
- `npm run staging:dispatch` was attempted and stopped safely with
  `Missing GITHUB_TOKEN`.

## Staging Execution Status

Actual staging deployment rehearsal has not been executed from this workstation.

Blocking items:

- `gh` CLI is not installed.
- `GITHUB_TOKEN` is not set, so the GitHub REST API dispatch script cannot
  trigger the manual workflow from this workstation yet.
- `STAGING_FRONTEND_URL` and `STAGING_API_BASE_URL` are not set locally.
- `STAGING_DATABASE_URL` / staging `DATABASE_URL` is not set locally, so staging
  migration deploy cannot be executed from this workstation.
- `AWS_ACCESS_KEY_ID` and `AWS_PROFILE` are not set locally, so Terraform/AWS
  staging infrastructure cannot be applied or inspected from this workstation.
- `.env.staging.example` still contains placeholder values by design.
- Deployment platform secrets cannot be inspected or configured from this
  repository checkout.

## Staging Deployment Target

Repository infrastructure currently points toward AWS:

- API/runtime: ECS Fargate behind ALB
- Database: Aurora PostgreSQL
- Queue/cache: ElastiCache Redis
- Object storage/CDN: S3 with CloudFront OAC
- Region default: `ap-northeast-2`

The Terraform file still needs an encoding/comment cleanup pass before it
should be treated as an operator-facing source of truth.

## Manual GitHub Actions Dispatch

Use the GitHub Actions UI after the staging environment is deployed:

1. Open the `K-TOON E2E` workflow.
2. Select `Run workflow`.
3. Use branch `main`.
4. Set `frontend_url` to the real staging frontend URL.
5. Set `api_base_url` to the real staging API URL ending in `/api/v1`.
6. Set `create_fixtures=true` only when disposable staging QA data should be
   created or refreshed.

The manual job runs:

```powershell
npm run staging:preflight
npm run staging:fixtures # only when create_fixtures=true
npm run staging:rehearsal
```

Alternatively, after a GitHub token and real staging URLs are available, dispatch
from the command line:

```powershell
$env:GITHUB_TOKEN="<github-token-with-actions-write>"
$env:STAGING_FRONTEND_URL="https://staging.example.com"
$env:STAGING_API_BASE_URL="https://staging-api.example.com/api/v1"
$env:STAGING_CREATE_FIXTURES="true"
npm run staging:dispatch
```

## Evidence To Capture After Real Staging Run

- GitHub Actions run URL
- Staging frontend URL
- Staging API URL
- `staging:preflight` output
- `staging:fixtures` output and fixture IDs, if created
- `staging:rehearsal` output
- Manual role QA notes for USER, ARTIST, AGENCY_ADMIN, and SUPER_ADMIN
- Storage upload evidence
- Stripe webhook rehearsal evidence
- Fixture cleanup status

## Current Decision

No-Go for production until real staging URLs, deployment platform secrets, and
manual GitHub Actions staging rehearsal evidence are available.
