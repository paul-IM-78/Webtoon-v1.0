# K-TOON 출시 전 점검 체크리스트

Last updated: 2026-07-09

이 문서는 K-TOON 글로벌 웹툰 플랫폼을 출시 후보 상태로 올리기 전
반드시 확인해야 하는 release gate를 정리한다. 현재 저장소는 웹툰 탐색,
작품 상세, 뷰어, 댓글/리뷰, 작가센터 작품/회차 관리, 결제 기본 플로우,
정산/운영 대시보드의 핵심 기능을 포함한다. 출시 판단은 아래 항목이
통과되었는지를 기준으로 한다.

## 1. API 명세와 계약

- [x] 루트 `openapi_spec.yaml`이 현재 NestJS controller route 기준으로 존재한다.
- [x] 댓글, 리뷰, 랭킹, 작가센터 작품/회차 관리, 이미지 upload intent/register API가 명세에 반영되어 있다.
- [ ] OpenAPI schema를 프론트 API client 또는 외부 협력사 문서와 동기화한다.
- [ ] staging API에서 OpenAPI path와 실제 route를 자동 비교하는 contract smoke를 추가한다.
- [ ] 구현되지 않은 예정 기능을 API 명세에서 완료 기능처럼 표현하지 않는다.

## 2. 로컬/CI 회귀 테스트

- [x] `npm run test:e2e`가 로컬 서버 기준으로 통과한다.
- [x] `npm run test:e2e:ci`가 DB prepare, build, 서버 자동 기동, Playwright 실행까지 통과한다.
- [x] Playwright가 독자 탐색, 작품 상세, 유료 회차 purchase sheet, 작가센터 접근 제어, 이미지 업로드 후 viewer 반영을 검증한다.
- [ ] CI에서 `npm run test:permissions`를 release gate로 고정한다.
- [ ] CI에서 `npm run lint --workspaces`, `npm run build --workspaces`, `npx prisma validate`, `npm run db:migrate:status`를 고정한다.
- [ ] 실패 시 HTML report, trace, backend 로그를 artifact로 보관한다.

## 3. 스토리지 전환

- [x] 로컬 MinIO가 `docker-compose.yml`에 포함되어 있다.
- [x] `npm run storage:rehearsal`로 upload intent, S3-compatible PUT, public HEAD를 검증할 수 있다.
- [x] 브라우저 기반 Artist Workbench 업로드 E2E가 viewer 렌더링까지 검증한다.
- [ ] 운영 bucket CORS를 실제 프론트 도메인으로 제한한다.
- [ ] 운영 public URL/CDN 경로와 `S3_PUBLIC_BASE_URL` 또는 CloudFront 경로를 확정한다.
- [ ] 운영 CDN host가 Next image 정책과 충돌하지 않는지 확인한다.
- [ ] 스토리지 장애 시 `OBJECT_STORAGE_PROVIDER=local`로 되돌리는 rollback 절차를 staging에서 리허설한다.

## 4. 결제와 구매 권한

- [x] 유료 미구매 회차에서 통합 purchase sheet가 노출된다.
- [x] `/payments/purchase/me`가 인증 사용자 구매 플로우로 명세화되어 있다.
- [x] Stripe webhook 실패 로그와 운영 처리 API가 존재한다.
- [ ] KTN, CARD, CASH/PIX 각각에 대해 staging 결제 성공/실패/취소 시나리오를 재실행한다.
- [ ] 중복 구매, 중복 webhook, 지연 webhook, 이미 완료된 payment 재수신 idempotency를 테스트한다.
- [ ] 구매 완료 후 viewer 접근 권한과 `/library/purchases/me` 반영을 E2E로 고정한다.
- [ ] refund 후 접근 권한과 payment 상태를 운영 정책에 맞춰 확정한다.

## 5. 권한과 관리자 기능

- [x] role page smoke와 Playwright E2E가 기본 권한 화면을 검증한다.
- [x] `/transactions/stats`, `/payments/stats`, `/scheduler/watchdog/status`, `/settlements/stats` 권한 테스트 스크립트가 준비되어 있다.
- [x] SUPER_ADMIN 운영 대시보드, alerts, logs, nodes, settings 화면이 구현되어 있다.
- [ ] 운영 액션 audit log 보존 기간과 조회 권한을 확정한다.
- [ ] alert acknowledgement, 담당자, 상태, 심각도 관리가 운영 runbook과 일치하는지 점검한다.
- [ ] publication request 승인/반려 플로우를 SUPER_ADMIN E2E로 고정한다.

## 6. DB와 시드

- [x] `npm run db:prepare:local`이 로컬 DB 생성, migration deploy, Prisma generate, seed를 수행한다.
- [x] Series 메타데이터, 댓글/리뷰, 작가센터 관리 플로우가 현재 Prisma schema에 포함되어 있다.
- [ ] 운영 배포 전 `npm run db:migrate:status` 결과를 기록한다.
- [ ] 운영 seed/bootstrap 데이터와 개발 seed 데이터를 분리한다.
- [ ] rollback 가능한 migration 순서와 백업/복원 절차를 배포 문서에 연결한다.

## 7. Web3/Solana

- [ ] `npm run solana:devnet:prepare`로 devnet payer, KTN mint, ATA 준비를 완료한다.
- [ ] `npm run solana:devnet:rehearsal`로 실제 SPL 전송 rehearsal을 완료한다.
- [ ] `SOLANA_SIMULATION=false` 전환 전 payer secret, mint address, treasury address를 secret store에 등록한다.
- [ ] Solana 실패 transaction drill-down과 retry/manual verification 플로우를 운영자가 재현한다.

## 8. Observability와 운영 환경

- [x] `/health`와 `/metrics`가 존재한다.
- [x] watchdog status/runs API와 운영 settings API가 존재한다.
- [ ] production `/metrics` 접근을 ingress allowlist 또는 별도 auth로 제한한다.
- [ ] payment failed, webhook rejected, Solana failed, settlement failed, exchange-rate stale, DB/Redis down alert rule을 연결한다.
- [ ] requestId, audit log, payment id, transaction id가 장애 대응 문서에서 서로 추적 가능해야 한다.
- [ ] `/health`의 exchange-rate stale 정책을 운영과 개발에서 분리한다.

## 9. 프론트 UX와 i18n

- [x] 홈, 탐색, 랭킹, 요일별, 상세 CTA, 회차 목록, viewer navigation이 구현되어 있다.
- [x] 기본 viewer 콘텐츠 보호 UX와 watermark가 구현되어 있다.
- [x] 모바일 GNB가 정리되어 있다.
- [ ] `messages.ts`, `dashboardMessages.ts`, 오래된 주석의 mojibake를 마저 정리한다.
- [ ] 모든 empty/error/loading/source badge 문구를 KO/EN/PT/JA i18n key로 통일한다.
- [ ] 모바일에서 결제 sheet, 댓글/리뷰, 작가센터 폼, 관리자 ops table을 최종 QA한다.

## 10. 최종 Go/No-Go 순서

1. `docker compose up -d`
2. `npm run db:prepare:local`
3. `node -e "const fs=require('fs'); const yaml=require('js-yaml'); yaml.load(fs.readFileSync('openapi_spec.yaml','utf8')); console.log('openapi ok')"`
4. `npm run test:permissions`
5. `npm run test:e2e:ci`
6. `npm run storage:rehearsal`
7. `npm run stripe:webhook:rehearsal`
8. `npm run solana:devnet:prepare`
9. `npm run solana:devnet:rehearsal`
10. staging에서 USER, ARTIST, AGENCY_ADMIN, SUPER_ADMIN 실제 브라우저 플로우를 수동 확인한다.

## 현재 출시 판단

현재 상태는 "기능 통합 검증은 진전, 운영 release gate는 추가 고정 필요"다.
특히 결제 idempotency, Solana devnet 실제 전송, 운영 스토리지 CORS/CDN,
권한 테스트의 CI 고정, i18n/mojibake 정리가 남아 있다.

## 2026-07-09 follow-up progress

- Added an E2E flow that verifies a paid episode is blocked before purchase,
  unlocks after KTN purchase, appears in `/library/purchases/me`, and renders in
  the viewer.
- Added PaymentService unit coverage for duplicate completed purchases,
  duplicate completed Stripe webhook delivery, and already completed external
  payment confirmation.
- Added SUPER_ADMIN publication review E2E coverage for artist request creation,
  pending admin queue visibility, rejection, and audit log persistence.
- Expanded the storage rehearsal guide with a production CORS/CDN checklist and
  rollback notes.
- Cleaned the highest-impact Korean/Japanese i18n overrides in `messages.ts`
  and confirmed `dashboardMessages.ts` parses with normalized key areas.

Remaining release risk:

- The new E2E and unit tests must pass in CI before these checklist items should
  be marked as fully closed.
- Older comments and less frequently visited i18n keys still need a final
  mojibake sweep.

## 2026-07-09 Solana-deferred QA update

Completed release gates outside token issuance:

- `npm run test:e2e:ci` passed with DB prepare, backend/frontend build, managed
  server startup, and Playwright E2E.
- `npm run storage:rehearsal` passed in local dry-run mode.
- `npm run stripe:webhook:rehearsal` passed against the local API.
- `npm run exchange-rate:rehearsal` is now the required recovery check when
  `/health` is degraded only because `exchangeRate.stale=true`.

Deferred until KTN token issuance:

- `npm run solana:devnet:prepare`
- `npm run solana:devnet:rehearsal`

Reason: KTN mint has not been issued yet, so `KTN_MINT_ADDRESS` is intentionally
empty. Devnet payer funding also depends on faucet availability and should be
retried after the mint/token plan is finalized.

Updated non-Solana Go/No-Go order:

1. `docker compose up -d`
2. `npm run db:prepare:local`
3. `node -e "const fs=require('fs'); const yaml=require('js-yaml'); yaml.load(fs.readFileSync('openapi_spec.yaml','utf8')); console.log('openapi ok')"`
4. `npm run test:permissions`
5. `npm run test:e2e:ci`
6. `npm run exchange-rate:rehearsal`
7. `npm run storage:rehearsal`
8. `npm run stripe:webhook:rehearsal`
9. Manual browser QA for USER, ARTIST, AGENCY_ADMIN, and SUPER_ADMIN.

## 2026-07-09 manual release QA

Manual QA has been captured in
[MANUAL_QA_CHECKLIST.md](./MANUAL_QA_CHECKLIST.md).
The staging release sequence is captured in
[STAGING_RELEASE_REHEARSAL.md](./STAGING_RELEASE_REHEARSAL.md).
Ops audit and retention policy is captured in
[OPS_AUDIT_RETENTION_POLICY.md](./OPS_AUDIT_RETENTION_POLICY.md).

Local API/operator checks completed:

- SUPER_ADMIN alert list, acknowledgement, status/severity/assignee update,
  resolution, and audit log persistence passed.
- USER paid episode access was blocked before purchase, unlocked after KTN
  purchase, recorded in `/library/purchases/me`, and refunded after QA.
- Payment webhook failure operator handling passed with a temporary failed CARD
  payment; temporary payment and alert rows were cleaned up after verification.
- ARTIST publication readiness, request creation, SUPER_ADMIN pending queue
  visibility, and rejection passed.

Local browser smoke checks completed:

- USER: `/webtoons`, `/mypage`
- ARTIST: `/artist/workbench`
- AGENCY_ADMIN: `/agency/workbench`
- SUPER_ADMIN: `/admin/ops`, `/admin/ops/alerts`,
  `/admin/publication-requests`

Remaining manual release work:

- Repeat the checklist in staging with production-like object storage.
- Repeat Stripe webhook rehearsal against the staging webhook forwarding setup.
- Complete Solana devnet rehearsal after KTN mint issuance.

## 2026-07-09 staging rehearsal preparation

Completed locally:

- `npm run storage:rehearsal` passed in local dry-run mode.
- MinIO S3-compatible storage rehearsal passed on a temporary backend
  `http://localhost:4106/api/v1` with presigned `PUT` and public object `HEAD`.
- `npm run stripe:webhook:rehearsal` passed with a signed Stripe completion
  event against `http://localhost:4000/api/v1`.
- `npm run exchange-rate:rehearsal` refreshed stale local exchange-rate health
  and finished with `/health` reporting `ok`.

Still requires staging environment:

- Manual browser QA against staging URLs.
- Storage write and browser upload E2E against staging object storage.
- Stripe webhook rehearsal against staging webhook forwarding and staging
  payment fixtures.

Still deferred:

- Solana devnet prepare/rehearsal until KTN mint issuance is complete.
