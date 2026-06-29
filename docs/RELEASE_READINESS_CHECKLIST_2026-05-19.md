# K-TOON 출시 전 재점검 체크리스트

작성일: 2026-05-19

## 현재 판단

현재 프로젝트는 기능 골격, 권한별 대시보드, 운영 대시보드, 결제/정산/Web3 기본 흐름이 상당 부분 구현되어 있다. 다만 출시 전에는 release gate가 아직 남아 있다. 특히 기존 배포 리허설 문서에도 production release 보류 판단이 남아 있으며, 가장 큰 차단점은 Solana 실전 리허설, 운영 환경값 검증, CI 품질 게이트, mock/fallback 격리다.

## 0단계: Release Gate 재확정

1. 최신 기준으로 build, test, smoke, migration, provider rehearsal 결과를 한 문서에 재정리한다.
2. `docs/PRODUCTION_DEPLOYMENT_REHEARSAL_2026-05-14.md`를 최신 상태로 갱신한다.
3. 출시 가능/불가 판단 기준을 명시한다.
4. 현재 핵심 blocker를 별도로 표시한다.
   - Solana devnet SPL 전송 리허설 미완료
   - 운영 필수 환경변수 미검증
   - CI 품질 게이트 일부 미완성

## 1단계: 운영 환경값/배포 설정 고정

1. `.env.example`과 실제 배포 환경 변수를 1:1로 검증한다.
2. 필수값 누락 시 서버 부팅 차단 또는 `/health`의 `down` 상태 처리를 적용한다.
3. 다음 필수값을 최종 점검한다.
   - `NODE_ENV`
   - `PORT`
   - `CORS_ORIGIN`
   - `AUTH_TOKEN_SECRET`
   - `API_BASE_URL`
   - `NEXT_PUBLIC_API_BASE_URL`
   - `REDIS_HOST`
   - `REDIS_PORT`
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
   - `SOLANA_RPC_URL`
   - `SOLANA_PAYER_SECRET_KEY`
   - `KTN_MINT_ADDRESS`
   - `NEXT_PUBLIC_KTN_MINT_ADDRESS`
4. production에서 `NEXT_PUBLIC_DASHBOARD_DEV_FALLBACKS`가 절대 켜지지 않도록 CI/env guard를 추가한다.

## 2단계: Solana/KTN 실제 전송 리허설 완료

1. devnet payer에 수동 faucet으로 SOL을 충전한다.
2. `npm run solana:devnet:prepare`로 KTN mint와 payer ATA 생성을 완료한다.
3. `npm run solana:devnet:rehearsal`로 소액 SPL 전송을 검증한다.
4. 정산 실행 플로우에서 실제 `SettlementPayout -> PAID/FAILED -> solanaTxSig` 기록을 확인한다.
5. mainnet 전환 전 secret/key rotation 절차를 문서화한다.

## 3단계: 결제/Webhook 운영성 마무리

1. Stripe signed webhook 통과 이력을 최신 리허설로 재확인한다.
2. webhook 실패 로그에 `retry`, `ignore`, `resolved` 운영 상태를 완성한다.
3. 카드 환불, PIX 수동 환불, KTN 환불의 실제 운영 시나리오를 리허설한다.
4. 중복 webhook, 지연 webhook, 이미 완료된 payment 재수신에 대한 idempotency 테스트를 추가한다.
5. webhook retry queue 또는 재처리 job의 운영 동선을 확정한다.

## 4단계: 품질 게이트 CI 강화

1. `npm run build --workspaces`를 release gate로 고정한다.
2. backend test, frontend build, role-page smoke를 하나의 release pipeline으로 묶는다.
3. Windows 로컬에서 발생하는 `spawn EPERM`은 Linux CI 또는 명시적 실행 환경으로 우회한다.
4. `npm run lint --workspaces`를 release gate로 복귀시킨다.
5. backend lint report에 남아 있는 `any`, unused, unsafe member access를 단계적으로 제거한다.
6. Prisma `migrate status`, `prisma validate`, seed smoke를 CI에 포함한다.

## 5단계: Mock/Fallback/프로토타입 격리

1. `apps/frontend` 대시보드 mock/fallback은 운영 분리되었다. 루트 `src/mock`, `src/api/diagnosisService.ts`, `src/components/*Diagnosis*` 계열 프로토타입 코드는 `_archive/legacy/src/`로 격리되었다.
2. 출시 앱에 포함되지 않는 코드는 `legacy/`, `prototype/`, `experiments/` 등으로 명확히 격리한다.
3. 운영 번들/배포 대상에 루트 `src/`가 섞이지 않는지 확인한다.
4. fallback 관련 문서를 운영 금지/개발 전용 기준으로 업데이트한다.

## 6단계: 인코딩/문서/주석 정리

1. `dashboardMessages.ts`, `messages.ts` 외의 문서와 백엔드 주석에 남은 mojibake를 정리한다.
2. `ROADMAP_REMAINING.md`, `OBSERVABILITY_RUNBOOK.md`, 일부 backend 주석을 UTF-8 정상 문서로 복구한다.
3. 운영 문서, 장애 런북, 결제/정산/Solana 핵심 서비스 주석을 우선 정리한다.
4. i18n 메시지 중 사용되지 않는 fallback/mock 문구를 삭제하거나 개발 전용으로 명시한다.

## 7단계: 보안/권한 최종 점검

1. `/metrics`는 운영 ingress allowlist 또는 auth로 보호한다.
2. CORS가 production에서 `*`로 열리지 않도록 강제한다.
3. `AUTH_TOKEN_SECRET`, Solana payer secret, Stripe secret이 로그나 클라이언트 번들에 노출되지 않는지 점검한다.
4. SUPER_ADMIN, AGENCY_ADMIN, ARTIST, USER 권한 matrix를 controller test와 route smoke 양쪽에서 유지한다.
5. 운영 액션 audit log 조회/보존 정책을 확정한다.

## 8단계: 프론트 UX 출시 품질

1. 대시보드 empty/error/source badge는 정리되었지만 전체 화면의 hardcoded English/Korean 혼합을 계속 줄인다.
2. `/artist/workbench`, `/agency/workbench`, `/admin/ops/*`, `/settlement`, `/viewer`의 모바일/긴 텍스트/빈 상태를 확인한다.
3. 결제 실패, 권한 없음, 세션 만료, API 다운 상태의 화면을 통일한다.
4. 실제 이미지 CDN/S3/CloudFront 경로와 Next Image remote pattern을 최종 검증한다.

## 9단계: 운영 관측/알림 실전 연결

1. `/health`, `/metrics` 구현 상태를 Prometheus/Grafana/Alertmanager 연결까지 검증한다.
2. 다음 알림 기준을 실제 alert rule로 연결한다.
   - payment failed
   - webhook rejected
   - Solana transfer failed
   - settlement payout failed
   - exchange rate stale
   - DB/Redis down
3. OpenTelemetry trace exporter를 추가한다.
4. requestId와 traceId를 연결해 출시 후 장애 추적성을 높인다.

## 10단계: 최종 출시 리허설

1. 깨끗한 DB에서 `migrate deploy -> seed/bootstrap -> build -> start`를 재현한다.
2. USER 구매/열람, ARTIST 성과/정산, AGENCY 승인/반려, SUPER_ADMIN ops 조치까지 end-to-end 시나리오를 실행한다.
3. Stripe signed webhook, KTN 결제, Solana payout, 환불까지 최소 1회씩 실전 리허설한다.
4. 리허설 결과를 기준으로 launch go/no-go를 결정한다.

## 추천 진행 순서

1. Solana devnet 리허설 완료
2. 운영 env/secret 고정
3. CI release gate 강화
4. mojibake/legacy mock 정리
5. webhook 재처리/관측 연결
