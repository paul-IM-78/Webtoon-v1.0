# K-TOON Role Dashboard Purposes

Version: 1.0
Date: 2026-05-14

Policy status: confirmed on 2026-05-18 for the next implementation slice.

## Goal

`/dashboard` is the authenticated home for each role. It should answer the first question each role has after signing in:

- USER: "What should I read or continue next?"
- ARTIST: "How are my works performing?"
- AGENCY_ADMIN: "What needs management or settlement attention?"
- SUPER_ADMIN: "Is the platform healthy and financially under control?"

The existing network operations dashboard should move to `/admin/ops` and become a `SUPER_ADMIN`-only operations view.

## Shared Dashboard Rules

- Unauthenticated visitors are directed to `/wallet` for wallet authentication.
- The dashboard chooses the experience from `authSession.user.role`.
- Each dashboard should show role-relevant next actions above passive metrics.
- Every role should have an empty state, API failure state, and fallback/mock data label while APIs are incomplete.
- Sensitive admin and settlement actions must be protected by backend role guards, not only frontend checks.
- Frontend navigation can hide unavailable actions, but backend API guards are the source of truth.
- Fallback/mock data must be labeled clearly and must not grant access to restricted workflows.

## Confirmed Role Access Policy

Status as of 2026-05-18:

| Surface | USER | ARTIST | AGENCY_ADMIN | SUPER_ADMIN |
| --- | --- | --- | --- | --- |
| `/dashboard` | Allow | Allow | Allow | Allow |
| `/mypage` | Allow | Allow | Allow | Allow |
| `/wallet` | Allow | Allow | Allow | Allow |
| `/settlement` | Deny | Deny | Allow | Allow |
| `/admin/ops` | Deny | Deny | Deny | Allow |
| Settlement APIs | Deny | Deny | Allow | Allow |
| Operational stats APIs | Deny | Deny | Deny | Allow |

Confirmed decisions:

- `ARTIST` does not access `/settlement` in the current slice. Artist settlement visibility is provided through artist-scoped APIs such as `/artist/me/settlements`.
- `AGENCY_ADMIN` manages settlement workflows in `/settlement`, including review, approval, rejection, and execution where backend state rules allow it. Data access is limited to agencies assigned through `AgencyAdmin`.
- `SUPER_ADMIN` can access both business settlement data and platform operations data.
- Operational statistics and watchdog endpoints are `SUPER_ADMIN`-only, including `/transactions/stats`, `/transactions/queue/stats`, `/payments/stats`, `/scheduler/watchdog/status`, `/scheduler/watchdog/trigger`, and `/scheduler/watchdog/scan`.
- Direct URL access must show a clear unauthorized state or return the correct backend status (`401` for unauthenticated, `403` for authenticated but unauthorized).

## USER Dashboard

Purpose: make reading, purchasing, and library return visits easy.

Primary questions:

- What did I recently read?
- What have I purchased?
- What should I continue or discover?
- How much KTN do I have?

Core modules:

- Continue Reading: recent read history with progress and direct viewer links.
- My Library Snapshot: favorites, purchases, read history count.
- Wallet Summary: KTN balance, wallet address, quick link to `/wallet`.
- Recommended Webtoons: fallback ranking or personalized recommendations.
- Recent Purchases: latest paid episodes with viewer links.

Primary actions:

- Continue reading latest episode.
- Open favorite webtoon.
- Go to wallet.
- Discover recommended titles.

Initial data sources:

- `/library/summary/me`
- `/library/favorites/me`
- `/library/purchases/me`
- `/library/history/me`
- Existing frontend fallback webtoon data

Success signals:

- Return-to-reading clicks
- Webtoon detail clicks
- Wallet authentication completion
- Purchase flow starts

## ARTIST Dashboard

Purpose: let creators understand content performance and expected earnings.

Primary questions:

- Which of my works are growing?
- Which episodes generate purchases?
- What revenue is expected?
- Are there content or payout issues?

Core modules:

- Works Overview: series count, episode count, status distribution.
- Performance Snapshot: views, purchases, favorites, rating or engagement.
- Revenue Preview: estimated KTN earnings, pending payout, settled payout.
- Episode Performance: top episodes by purchase or read activity.
- Content Tasks: drafts, missing metadata, upcoming uploads.

Primary actions:

- Open work analytics.
- Review top episode.
- Check settlement status inside the artist dashboard through artist-scoped payout APIs.
- Upload or edit episode, when content tooling exists.

Current data sources:

- `GET /artist/me/series`
- `GET /artist/me/analytics`
- `GET /artist/me/settlements`
- Frontend keeps a fallback dataset only for API outage or local backend downtime.

Success signals:

- Analytics detail clicks
- Episode management actions
- Settlement status views
- Content update actions

## AGENCY_ADMIN Dashboard

Purpose: manage agency-level performance, artist groups, and settlement readiness.

Primary questions:

- How are our artists and series performing?
- Which settlements need approval or review?
- Are payout shares and revenue distribution healthy?
- Which artists or works need attention?

Core modules:

- Agency Revenue Overview: total revenue, platform fee, agency share, artist share.
- Settlement Queue: pending, approved, rejected, executing, settled.
- Artist Group Performance: top groups and underperforming groups.
- Approval Tasks: settlement approval/rejection, payout review.
- Risk Notices: failed settlements, missing wallet addresses, unusual revenue drops.

Primary actions:

- Review settlement.
- Approve or reject settlement.
- Open artist group detail.
- Export settlement report, later phase.

Initial data sources:

- `/settlements`
- `/settlements/stats`
- Backend restricts `AGENCY_ADMIN` results/actions to assigned agencies through `AgencyAdmin`; `SUPER_ADMIN` remains global.
- Mock artist group performance until backend agency APIs exist.
- Future: `/agency/me/artists`
- Future: `/agency/me/analytics`

Success signals:

- Settlement approvals completed
- Failed/pending settlement resolution
- Artist group detail review
- Report/export usage

## SUPER_ADMIN Dashboard

Purpose: provide platform-level control across business, settlement, and infrastructure health.

Primary questions:

- Is the platform operating normally?
- Are payments, settlements, and blockchain jobs healthy?
- What requires immediate admin intervention?
- What are platform-wide business metrics?

Core modules:

- Platform KPI Overview: users, revenue, purchases, active series.
- Transaction Health: success rate, failed, pending, processing.
- Settlement Health: pending approvals, failed executions, settled totals.
- Watchdog and Queue Status: operational health summary.
- Admin Alerts: failed webhooks, failed Solana transactions, stale jobs.

Primary actions:

- Open `/admin/ops`.
- Review failed transactions.
- Review pending settlements.
- Trigger operational review flows, later phase.

Initial data sources:

- `/transactions/stats`
- `/scheduler/watchdog/status`
- `/settlements/stats`
- `/payments/stats`
- Future: `/admin/platform/stats`

Success signals:

- Failed transaction review
- Settlement bottleneck resolution
- Operational issue detection
- Admin action completion

## Route Plan

- `/dashboard`: role-aware dashboard router.
- `/dashboard/user`: optional explicit user dashboard route.
- `/dashboard/artist`: optional explicit artist dashboard route.
- `/dashboard/agency`: optional explicit agency dashboard route.
- `/dashboard/admin`: optional explicit super admin dashboard route.
- `/admin/ops`: existing Network Operations dashboard, moved from current `/dashboard`.
- `/settlement`: settlement workbench, restricted to `AGENCY_ADMIN` and `SUPER_ADMIN`.
- `/mypage`: user library/profile page, available to all authenticated users but user-centered.

## Current Navigation Rules

Status as of 2026-05-14:

- Unauthenticated navigation:
  - Popular
  - New
  - Genres
  - Pricing
  - Connect wallet

- Authenticated `USER`:
  - Popular
  - New
  - Genres
  - Pricing
  - Dashboard
  - KTN balance
  - My Page icon

- Authenticated `ARTIST`:
  - Same as `USER` for now
  - Dashboard resolves to the artist dashboard
  - Settlement link is not exposed in navigation
  - Artist dashboard must not deep-link to `/settlement`

- Authenticated `AGENCY_ADMIN`:
  - Dashboard
  - Settlement
  - KTN balance
  - My Page icon

- Authenticated `SUPER_ADMIN`:
  - Dashboard
  - Settlement
  - Ops
  - KTN balance
  - My Page icon

## Current Permission Protection

Status as of 2026-05-14:

- Frontend route guards:
  - `/settlement`: allows `AGENCY_ADMIN` and `SUPER_ADMIN`.
  - `/admin/ops`: allows `SUPER_ADMIN`.
  - `/dashboard`: allows authenticated `USER`, `ARTIST`, `AGENCY_ADMIN`, and `SUPER_ADMIN`, then renders the role-specific dashboard.
  - Unauthorized screens were cleaned up on 2026-05-18 with explicit role requirements and return CTAs.

- Backend API guards:
  - `GET /settlements`
  - `GET /settlements/stats`
  - `POST /settlements/:id/approve`
  - `POST /settlements/:id/reject`
  - `POST /settlements/:id/execute`
  - These settlement routes require a valid auth token and either `AGENCY_ADMIN` or `SUPER_ADMIN`.
  - `AGENCY_ADMIN` settlement list, stats, calculate, create, approve, reject, and execute operations are scoped to agencies assigned in `AgencyAdmin`.
  - `SUPER_ADMIN` settlement operations remain global and may query any `agencyId`.
  - `GET /transactions/stats`
  - `GET /transactions/queue/stats`
  - `GET /payments/stats`
  - `GET /scheduler/watchdog/status`
  - `POST /scheduler/watchdog/trigger`
  - `POST /scheduler/watchdog/scan`
  - These operational routes require a valid auth token and `SUPER_ADMIN`.

- Verified behavior:
  - Unauthenticated settlement stats request returns `401`.
  - Authenticated `USER` settlement stats request returns `403`.
  - Authenticated `AGENCY_ADMIN` and `SUPER_ADMIN` settlement stats requests return `200`.
  - Authenticated `AGENCY_ADMIN` foreign-agency settlement requests return `403`.

- Test coverage added on 2026-05-18:
  - `apps/backend/test/role-guards.e2e-spec.ts`
    - Verifies unauthenticated requests return `401` before role checks.
    - Verifies settlement-style guards allow only `AGENCY_ADMIN` and `SUPER_ADMIN`.
    - Verifies operations-style guards allow only `SUPER_ADMIN`.
    - Verifies artist dashboard guards allow only `ARTIST`.
  - `apps/backend/test/settlement-scope.spec.ts`
    - Verifies `AGENCY_ADMIN` settlement queries are filtered to assigned agencies.
    - Verifies foreign-agency settlement queries/actions are blocked for `AGENCY_ADMIN`.
    - Verifies `SUPER_ADMIN` settlement queries remain global.
  - `scripts/role-page-smoke-test.ts`
    - Verifies `/dashboard` renders the expected role dashboard for each dev role.
    - Verifies `/settlement` and `/admin/ops` protected-page behavior for anonymous and authenticated roles.
    - Verifies real backend settlement stats permissions.
    - Verifies foreign-agency settlement query behavior for `AGENCY_ADMIN` and `SUPER_ADMIN`.
    - Verifies real backend artist dashboard API permission matrix.
    - Verifies real backend operational stats/watchdog permission matrix for anonymous, `USER`, `ARTIST`, `AGENCY_ADMIN`, and `SUPER_ADMIN`.

- Lint/build status as of 2026-05-18:
  - `npm run lint -w apps/frontend` passes with no warnings.
  - `npm run build -w apps/frontend` passes.
  - `npm run build -w apps/backend` passes.

- Local integration verification status as of 2026-05-18:
  - Backend server startup is blocked because PostgreSQL at `localhost:5433` is not running; Prisma fails during startup with `ECONNREFUSED`.
  - `docker compose up -d postgres` could not start PostgreSQL because Docker Desktop/daemon is not running.
  - Frontend dev server can start on `http://localhost:3000` when run with worker process permissions; `/` returned `200`.
  - Full `npm run test:role-pages` could not complete because the backend service at `http://localhost:4000/api/v1` was unavailable.
  - Required before rerun: start Docker Desktop or another PostgreSQL service on port `5433`, run migrations/seed if needed, then start backend on `4000` and frontend on `3000`.
  - Stabilization added:
    - `npm run verify:local:preflight` checks Docker, PostgreSQL, Redis, backend health, and frontend health.
    - `npm run verify:local` runs preflight and then role-page smoke tests.
    - `npm run db:prepare:local` prepares main/shadow databases, migrations, Prisma Client, and seed data.
    - `docs/LOCAL_INTEGRATION_VERIFICATION.md` documents the local verification workflow.

- Confirmed backend protection applied on 2026-05-18:
  - `/transactions/stats`
  - `/transactions/queue/stats`
  - `/payments/stats`
  - `/scheduler/watchdog/status`
  - `/scheduler/watchdog/trigger`
  - `/scheduler/watchdog/scan`
  - These are `SUPER_ADMIN`-only operational endpoints and require a valid auth token plus `SUPER_ADMIN` role.

## Current Development Accounts

Status as of 2026-05-14:

- Seed command:
  - `npm run db:seed`

- Seeded role accounts:
  - `USER`: `dev-user-1@ktoon.com` / `CryptoReader_99`
  - `ARTIST`: `dev-artist-1@ktoon.com` / `StudioArtist_01`
  - `AGENCY_ADMIN`: `dev-agency-admin-1@ktoon.com` / `AgencyManager_01`
  - `SUPER_ADMIN`: `dev-super-admin-1@ktoon.com` / `PlatformAdmin_01`

- Local testing flow:
  - Open `/wallet`.
  - Use the development account buttons to create a local session for each role.
  - Open `/dashboard`, `/settlement`, or `/admin/ops` to verify role-specific routing and permission behavior.

- Backend development helper:
  - `POST /wallet-auth/dev-session`
  - Request body: `{ "role": "USER" | "ARTIST" | "AGENCY_ADMIN" | "SUPER_ADMIN" }`
  - Disabled in production.

## First Implementation Slice

1. Move current `/dashboard` implementation to `/admin/ops`.
2. Replace `/dashboard` with a role router using `getAuthSession()`.
3. Implement `USER` dashboard using existing library APIs.
4. Add mock-backed `ARTIST`, `AGENCY_ADMIN`, and `SUPER_ADMIN` dashboard components.
5. Add frontend unauthorized states.
6. Add backend role guard before enabling privileged actions.

## Current Data API Mapping

Status as of 2026-05-14:

- `USER`
  - Connected:
    - `GET /library/summary/me`
    - `GET /library/favorites/me`
    - `GET /library/purchases/me`
    - `GET /library/history/me`
  - Dashboard fields:
    - favorites count
    - purchases count
    - read history count
  - Frontend status as of 2026-05-18:
    - Shows Continue Reading, Recent Purchases, and Recommended modules.
    - Uses library API counts plus fallback ranking data until personalized recommendation APIs exist.

- `ARTIST`
  - Connected:
    - `GET /artist/me/series`
    - `GET /artist/me/analytics`
    - `GET /artist/me/settlements`
  - Current behavior: artist-scoped dashboard metrics with fallback data for API outage
  - Frontend status as of 2026-05-18:
    - Artist dashboard no longer links to `/settlement`.
    - Settlement visibility uses artist-scoped settlement payout data.
    - Shows Episode Performance and Content Tasks modules from real artist analytics.
  - Guard policy:
    - Anonymous requests return `401`.
    - Authenticated non-`ARTIST` roles return `403`.

- `AGENCY_ADMIN`
  - Connected:
    - `GET /settlements/stats`
    - `GET /settlements?limit=5`
  - Scope:
    - `AGENCY_ADMIN` only sees settlements for assigned agencies.
    - `SUPER_ADMIN` keeps global settlement visibility.
  - Dashboard fields:
    - pending settlements
    - total revenue
    - settlement queue summary
  - Mock/fallback-backed until future agency analytics APIs exist:
    - artist group performance
  - Frontend status as of 2026-05-18:
    - Shows Settlement Queue and Artist Group Performance modules.
    - Approval actions remain in `/settlement`, not on the dashboard.
  - API failure behavior:
    - fallback settlement stats are used
    - mock artist group count remains available

- `SUPER_ADMIN`
  - Connected:
    - `GET /transactions/stats` with bearer auth
    - `GET /payments/stats` with bearer auth
    - `GET /settlements/stats` with bearer auth
    - `GET /scheduler/watchdog/status` with bearer auth
  - Dashboard fields:
    - platform health
    - settlement risk count
    - total tracked transactions
  - API failure behavior:
    - fallback transaction/payment/settlement/watchdog stats are used
  - Frontend status as of 2026-05-18:
    - Role dashboard calls privileged operational APIs with `authHeaders(session)`.
    - `/admin/ops` calls privileged operational APIs with `authHeaders(session)` and reads the `{ success, data }` response envelope.
    - Shows Transaction Health, Payment Health, and Watchdog modules.

## Open Decisions

- How dev wallets map to each role for local testing.

Resolved on 2026-05-18:

- `ARTIST` and `AGENCY_ADMIN` keep access to `/mypage` as an authenticated personal/library page.
- Agency admins perform approval actions in `/settlement`, not directly from dashboard cards in this slice.
- `SUPER_ADMIN` keeps a separate role dashboard at `/dashboard`; `/admin/ops` remains the operational console.
