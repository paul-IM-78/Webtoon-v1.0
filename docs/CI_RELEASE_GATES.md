# K-TOON CI Release Gates

Last updated: 2026-07-09

This document defines the release gates that should pass before a commit is
promoted from local development to staging or production.

## Pull Request / Main CI

GitHub Actions should run:

```powershell
node -e "const fs=require('fs'); const yaml=require('js-yaml'); yaml.load(fs.readFileSync('openapi_spec.yaml','utf8')); console.log('openapi ok')"
npm run test:permissions
npm run build -w apps/backend
npm run build -w apps/frontend
npm run test:e2e:ci
```

Rationale:

- OpenAPI parse catches invalid API documentation syntax.
- Permission tests catch controller-level role guard regressions.
- Backend/frontend builds catch TypeScript and Next/Nest production compile
  regressions.
- Playwright E2E catches release-critical browser flows.

## Local Developer Gate

Before opening a release PR:

```powershell
docker compose up -d
npm run db:prepare:local
npm run test:permissions
npm run build -w apps/backend
npm run build -w apps/frontend
npm run test:e2e:ci
npm run exchange-rate:rehearsal
npm run storage:rehearsal
npm run stripe:webhook:rehearsal
```

Storage and Stripe rehearsals may need disposable local fixture reset after the
run. Record cleanup in the release notes.

## Manual Staging Gate

Manual/staging jobs should run after the application is deployed to staging:

```powershell
npm run staging:preflight
npm run staging:rehearsal
```

The GitHub Actions `E2E Tests` workflow also exposes a `workflow_dispatch`
staging rehearsal job. Provide the staging frontend/API URLs and enable
`create_fixtures` only when disposable QA data should be created or refreshed.

If fixtures are needed outside GitHub Actions, run them explicitly with the
confirmation guard:

```powershell
$env:STAGING_FIXTURE_CONFIRM="create-staging-fixtures"
npm run staging:fixtures
```

Then complete:

- [STAGING_RELEASE_REHEARSAL.md](./STAGING_RELEASE_REHEARSAL.md)
- [MANUAL_QA_CHECKLIST.md](./MANUAL_QA_CHECKLIST.md)
- [STAGING_QA_FIXTURES.md](./STAGING_QA_FIXTURES.md)

## Deferred Solana Gate

Until KTN mint issuance is complete, these are tracked as deferred gates:

```powershell
npm run solana:devnet:prepare
npm run solana:devnet:rehearsal
```

After token issuance, add both commands back into the staging Go/No-Go sequence
and preserve their output with the release evidence.

## Failure Handling

When any gate fails:

1. Stop promotion.
2. Preserve command output, Playwright report, traces, and backend logs.
3. Link the failing commit SHA and fixture IDs.
4. Fix forward on a new commit.
5. Re-run the full gate set, not only the failed command.
