# KTOON 프로젝트 진행 현황 및 우선순위 작업 목록

작성일: 2026-05-13  
최종 업데이트: 2026-05-14

## 1. 현재 진행 현황 요약

KTOON_v1.0은 Next.js 프론트엔드와 NestJS 백엔드, Prisma/PostgreSQL 기반의 모노레포 구조로 구성되어 있다. 진행률은 실제 파일 구조, 로드맵 문서, 빌드/검증 결과를 기준으로 점검했다.

### 구현되어 있는 주요 범위

- 프론트엔드: 메인 페이지, 검색/필터 패널, 웹툰 상세, 뷰어, 마이페이지, 지갑, 정산 화면의 기본 UI가 존재한다.
- 백엔드: Webtoon, Library, Payment, Settlement, ExchangeRate, Transaction, Queue, Scheduler, Blockchain, Signature, WalletAuth, Health 모듈이 존재한다.
- Prisma: 사용자, 작품, 에피소드, 에피소드 이미지, 결제, KTN 거래, 정산, 정산 지급, 환율, Web3 트랜잭션, 지갑 인증 nonce 모델이 정의되어 있다.
- Web3: Solana 지갑 연결, 메시지 서명 인증, SPL 토큰 전송 서비스, 정산 지급 흐름이 구현되어 있다.
- 운영 준비: `.env.example`, 운영 환경 문서, Docker Compose 로컬 의존성 문서가 추가되었다.

### 최근 검증 결과

- `npm run build -w apps/frontend`: 통과
- `npm run build -w apps/backend`: 통과
- `npm test -w apps/backend`: 통과 이력 있음
- `npm run test:e2e -w apps/backend`: 통과 이력 있음
- `npx prisma validate`: 통과 이력 있음
- `docker compose config`: YAML 파싱 통과, 단 Docker client config 접근 권한 경고는 별도 확인 필요

### 주요 리스크

- DB 스키마 변경 사항은 운영 DB에 반영하려면 Prisma migration 생성 후 `npm run db:migrate:deploy`로 적용해야 한다.
- 일부 프론트엔드 화면은 아직 `http://localhost:4000/api/v1`을 직접 참조하므로 운영 API base URL 환경변수화가 필요하다.
- 개발용 사용자 ID fallback은 지갑 서명 인증 기반 사용자 세션으로 교체되었다.
- Solana 실제 전송은 secret 관리, devnet 소액 검증, mainnet 전환 절차가 필요하다.
- Stripe/PIX, 환율, 정산, 온체인 전송 실패에 대한 운영 관측/알림 체계가 아직 부족하다.

## 2. 우선순위 작업 목록

### P0. 빌드/실행 안정화

1. 프론트엔드 빌드 실패 해결 - 완료
   - `next/font/google` 의존성을 제거하고 CSS/system font fallback으로 전환했다.
   - Turbopack root를 모노레포 루트로 명시해 workspace root 경고를 제거했다.
   - 홈 페이지의 빌드 중 API fetch 관련 문제를 정리했다.
   - `npm run build -w apps/frontend` 통과 확인.

2. 테스트 실행 경로 정리 - 완료
   - `apps/backend/jest.config.cjs`를 추가해 `src/**/*.spec.ts`, `test/**/*.spec.ts` 경로를 명확히 했다.
   - ESM 기반 Nest/TypeScript 설정에 맞춰 Jest 실행 경로를 정리했다.
   - 기본 단위 테스트와 e2e smoke test를 분리했다.
   - `npm test -w apps/backend`, `npm run test:e2e -w apps/backend`, `npm run build -w apps/backend` 통과 확인.

3. 패키지/워크스페이스 정리 - 완료
   - 중복 lockfile을 정리하고 루트 `package-lock.json` 중심으로 통일했다.
   - Prisma 7 기준 `prisma.config.ts`, seed, datasource 설정을 정리했다.
   - 프론트엔드 Solana wallet 의존성을 실제 사용하는 Phantom adapter 중심으로 축소했다.
   - `npm install`, `npx prisma generate`, `npx prisma validate`, `npm run build --workspaces`, 백엔드 테스트 통과 확인.

### P1. 사용자에게 바로 보이는 품질 문제 해결

4. 깨진 한글 UI/문서/주석 복구 - 완료
   - 사용자 화면에 노출되는 주요 프론트엔드 텍스트를 정상 UTF-8 한국어로 정리했다.
   - 주요 백엔드 결제/정산/Web3 주석과 로그의 깨진 문자열을 점검했다.
   - 현재 상태 문서도 정상 UTF-8 Markdown으로 재작성했다.

5. Mock 데이터 제거 또는 명확한 fallback 처리 - 완료
   - fallback 데이터 파일명과 상수명을 `DEV_FALLBACK_*` 형태로 정리했다.
   - API 데이터가 없거나 실패할 때만 개발용 fallback이 표시되도록 구분했다.
   - 토큰존, 마이페이지, 지갑, 정산, 웹툰 상세 화면에 fallback 안내 문구를 추가했다.
   - 백엔드 작품 상세 API와 에피소드 이미지 fallback 응답에 `isFallback` 구분을 추가했다.

6. 실제 이미지 로딩 경로 정리 - 완료
   - Prisma에 `EpisodeImage` 모델과 `Episode.images` 관계를 추가했다.
   - 에피소드별 실제 이미지 URL 목록을 우선 반환하고, 없을 때만 `imagePrefix` fallback을 사용하도록 정리했다.
   - 뷰어에 이미지 로딩 skeleton, 빈 상태, fallback 안내를 추가했다.
   - `CLOUDFRONT_DOMAIN` 환경변수가 있으면 Next Image remote pattern에 추가되도록 했다.
   - DB 반영은 생성된 Prisma migration을 `npm run db:migrate:deploy`로 적용한다.

### P2. 핵심 서비스 기능 완성

7. 마이페이지/라이브러리 기능 완성 - 완료
   - Prisma에 `Favorite` 모델을 추가했다.
   - 즐겨찾기 추가/삭제, 구매 에피소드, 열람 기록, 라이브러리 요약 API를 구현했다.
   - `/mypage`를 실제 프로필/찜/구매/최근 본 작품 화면으로 전환했다.
   - DB 반영은 생성된 Prisma migration을 `npm run db:migrate:deploy`로 적용한다.

8. 결제 시스템 실제화 - 완료
   - CARD 결제는 Stripe Checkout 세션을 생성하고 `PENDING` 상태로 외부 승인을 기다리도록 변경했다.
   - Stripe webhook과 수동/PIX 확정 API를 추가했다.
   - CASH/PIX 결제는 `PIX_KEY` 기반 pending 결제/reference를 발급하고 외부 입금 확인 후 완료 처리하도록 변경했다.
   - KTN 결제는 DB 트랜잭션으로 잔액 차감, 감사 기록, 결제 완료 처리를 유지한다.
   - 운영 환경에는 `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `PAYMENT_SUCCESS_URL`, `PAYMENT_CANCEL_URL`, `PIX_KEY` 설정이 필요하다.

9. 환불 시스템 구현 - 완료
   - `POST /api/v1/payments/:id/refund` 환불 API를 추가했다.
   - Prisma `Payment`에 환불 외부 ID, 사유, 환불 시각 필드를 추가했다.
   - KTN 환불은 사용자 KTN 잔액을 복구하고 `KtnTransaction`에 `REFUND` 감사 기록을 남긴다.
   - CARD 환불은 Stripe Refund API를 호출하고 외부 환불 ID를 저장한다.
   - CASH/PIX 환불은 운영자 또는 외부 provider의 `externalRefundId`를 필수로 받아 환불 완료 처리한다.
   - DB 반영은 생성된 Prisma migration을 `npm run db:migrate:deploy`로 적용한다.

10. 실시간 환율 동기화 - 완료
    - CoinGecko simple price API 기반 KTN 환율 동기화를 추가했다.
    - 5분 주기 cron으로 USD/BRL/JPY/KRW 환율을 DB에 기록한다.
    - 외부 API 실패 시 최신 DB 환율을 fallback으로 반환한다.
    - 수동 동기화 API와 상태 API를 추가했다.
    - 운영 환경에는 `KTN_COINGECKO_ID`, 선택적으로 `COINGECKO_API_KEY`, `EXCHANGE_RATE_SYNC_ENABLED`, `EXCHANGE_RATE_STALE_AFTER_SECONDS` 설정이 필요하다.

### P3. 정산/Web3 운영 단계 고도화

11. 정산 승인 워크플로우 구현 - 완료
    - `SettlementStatus`를 추가하고 `PENDING → APPROVED/REJECTED → EXECUTING → SETTLED/FAILED` 상태 흐름을 정의했다.
    - 요청자, 승인자, 승인/반려 시각, 반려 사유, 실패 사유 필드를 추가했다.
    - 승인/반려 API를 추가하고 정산 실행은 `APPROVED` 상태에서만 가능하도록 제한했다.
    - 정산 대시보드에 상태 표시와 승인/반려/실행 액션을 연결했다.
    - DB 반영은 생성된 Prisma migration을 `npm run db:migrate:deploy`로 적용한다.

12. 실제 Solana SPL 토큰 전송 구현 - 완료
    - 백엔드에 `@solana/web3.js`, `@solana/spl-token` 의존성을 추가했다.
    - `SolanaService.transferSplToken()`을 추가해 서버 지급 지갑에서 수령자 ATA 생성 후 SPL 토큰을 전송하도록 구현했다.
    - 정산 실행 시 승인된 정산 지급액을 최신 KTN/USD 환율로 KTN 수량 환산 후 전송한다.
    - 전송 성공 시 실제 Solana transaction signature를 저장한다.
    - 운영 환경에는 `SOLANA_SIMULATION=false`, `SOLANA_RPC_URL`, `SOLANA_PAYER_SECRET_KEY`, `KTN_MINT_ADDRESS` 설정이 필요하다.

13. 개별 아티스트 정산 분배 - 완료
    - Prisma `SettlementPayout` 모델을 추가해 소속사/아티스트별 지급 예정액, 지갑, txSig, 지급 상태를 추적한다.
    - 정산 생성 시 `agencyPayout`은 소속사 지급 레코드로 만들고, `artistPayout`은 ArtistGroup 비율과 `GroupShareRule.shareBps` 기준으로 개별 아티스트에게 분배한다.
    - 그룹 share rule이 없으면 그룹 멤버 균등 배분으로 fallback한다.
    - 정산 실행 시 각 `SettlementPayout`을 순차 SPL 전송하고 개별 `PAID/FAILED`, `amountKtn`, `solanaTxSig`를 기록한다.
    - DB 반영은 생성된 Prisma migration을 `npm run db:migrate:deploy`로 적용한다.

14. 지갑 연동 고도화 - 완료
    - Prisma `WalletAuthNonce` 모델을 추가해 nonce 기반 지갑 인증 challenge를 저장한다.
    - `POST /api/v1/wallet-auth/nonce`, `POST /api/v1/wallet-auth/verify` API를 추가했다.
    - Phantom 등 Solana wallet의 `signMessage` 서명을 백엔드 `SignatureService`로 검증한다.
    - nonce는 5분 만료와 1회 사용 처리를 적용했다.
    - `/wallet` 페이지에 메시지 서명 기반 `Verify Wallet` 인증 UI를 추가했다.
    - DB 반영은 생성된 Prisma migration을 `npm run db:migrate:deploy`로 적용한다.

### P4. 글로벌/운영 준비

15. i18n 시스템 구축 - 완료
    - 프론트엔드 전역 `I18nProvider`를 추가하고 루트 레이아웃에 연결했다.
    - KO/EN/PT/JA 메시지 테이블과 언어 옵션을 `apps/frontend/src/i18n/messages.ts`로 분리했다.
    - 글로벌 네비게이션의 메뉴, 검색 placeholder, 로그인/지갑/마이페이지 문구를 번역 키 기반으로 전환했다.
    - 지갑 페이지의 주요 UI 문구와 지갑 서명 인증 메시지를 번역 키 기반으로 전환하고 깨진 문자열을 복구했다.
    - `npm run build -w apps/frontend` 통과 확인.

16. 운영 환경 문서화 - 완료
    - `docs/OPERATIONS_ENVIRONMENT.md`에 로컬 실행, 빌드/검증, 환경변수, 배포 체크리스트, 장애 점검 포인트를 정리했다.
    - 루트 `.env.example`에 백엔드/프론트엔드/Prisma/Solana/Stripe/환율/CDN 관련 환경변수 예시를 추가했다.
    - `docker-compose.yml`의 깨진 주석을 정리하고 `docker compose config`로 YAML 파싱을 확인했다.

17. 관측/운영 안정성 강화 - 완료
    - 결제/정산/온체인 전송에 구조화 로그와 추적 ID를 붙인다.
    - 실패/재시도/보상 트랜잭션 정책을 문서화한다.
    - Health check를 DB/Redis/Solana/환율 provider 상태까지 확장한다.
    - 운영 알림 기준을 결제 실패, 정산 실패, 환율 stale, Solana 전송 실패 중심으로 정의한다.
    - 모든 API 응답에 `x-request-id`를 전파하고 HTTP 완료 로그와 예외 응답에 `requestId`를 포함하도록 했다.
    - `/api/v1/health`가 DB, Redis, Solana, 환율 stale 상태를 함께 반환하도록 확장했다.
    - `docs/OBSERVABILITY_RUNBOOK.md`에 요청 추적, health check, 장애 확인 순서, 알림 기준을 문서화했다.
    - `npm run build -w apps/backend`, `npm test -w apps/backend` 통과 확인.

18. 운영 DB 마이그레이션 전략 확정 - 완료
    - 현재 Prisma schema 전체 상태를 `20260514020000_initial_schema` 초기 migration으로 고정했다.
    - 운영 DB에는 `db push`를 사용하지 않고 `npm run db:migrate:deploy`를 사용하도록 결정했다.
    - 루트 npm 스크립트에 `db:migrate:dev`, `db:migrate:deploy`, `db:migrate:status`를 추가하고 `db:push` 스크립트를 제거했다.
    - `SHADOW_DATABASE_URL`을 Prisma config와 `.env.example`에 추가했다.
    - `docs/DB_MIGRATION_STRATEGY.md`에 개발/스테이징/운영 절차, baseline 처리, 금지 명령, 장애 대응 기준을 문서화했다.
    - `npx prisma validate`, `npm run build -w apps/backend` 통과 확인.

19. 프론트엔드 API base URL 환경변수화 - 완료
    - `apps/frontend/src/lib/api.ts`에 `apiUrl()` 공통 유틸을 추가했다.
    - `NEXT_PUBLIC_API_BASE_URL`과 서버 렌더링용 `API_BASE_URL`을 지원하고, 미설정 시 로컬 `http://localhost:4000/api/v1`로 fallback한다.
    - 홈, 검색, 대시보드, 마이페이지, 정산, 지갑, 결제 모달, 웹툰 상세, 뷰어의 API 호출을 공통 유틸 기반으로 전환했다.
    - `.env.example`과 운영 환경 문서에 API base URL 환경변수를 추가했다.

20. 개발용 사용자 fallback 제거 및 실제 인증 사용자 연동 - 완료
    - 지갑 서명 인증 성공 시 백엔드가 HMAC 기반 Bearer 토큰을 발급하도록 했다.
    - `/library/*/me`, `/payments/*/me`, `/webtoons/history/me` 인증 사용자 API를 추가했다.
    - 마이페이지, 결제 모달, 뷰어 읽기 기록 저장에서 `NEXT_PUBLIC_DEV_USER_ID` 의존성을 제거하고 인증 세션을 사용하도록 전환했다.
    - `.env.example`과 운영 환경 문서에서 개발용 사용자 ID fallback을 제거하고 `AUTH_TOKEN_SECRET` 설정을 추가했다.

21. Stripe webhook 운영 검증 - 완료
    - Stripe webhook endpoint를 `/api/v1/payments/webhooks/stripe`로 확정하고 운영 문서의 오기 경로를 수정했다.
    - 운영 환경에서 `STRIPE_WEBHOOK_SECRET`이 없으면 webhook을 거부하도록 강화했다.
    - 유효 signature 수락, 잘못된 signature 거부, 운영 secret 누락 거부 단위 테스트를 추가했다.
    - `npm run stripe:webhook:rehearsal` 리허설 스크립트를 추가했다.
    - 로컬 `.env`의 `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `API_BASE_URL` 등록을 확인했다.
    - `npm run stripe:webhook:rehearsal` 환경값 검증은 통과했다.
    - 로컬 DB에 리허설용 `PENDING` CARD 결제를 생성하고 `STRIPE_REHEARSAL_PAYMENT_ID`에 등록했다.
    - `checkout.session.completed` signed webhook POST가 200 응답을 반환하고 리허설 결제를 `COMPLETED`로 전환하는 것을 확인했다.

22. 운영 관측 2차 보강 - 완료
    - `/api/v1/metrics` Prometheus 텍스트 메트릭 endpoint를 추가했다.
    - HTTP 요청 수/지연 시간 메트릭을 request middleware에서 수집하도록 했다.
    - Stripe webhook, 외부 결제 상태 업데이트, 정산 실행, 정산 payout, Solana SPL 전송 결과 카운터를 추가했다.
    - 정산/Solana/Stripe 주요 실패와 완료 지점에 JSON domain event 로그를 추가했다.
    - 관측 런북에 metrics 확인 방법과 알림 기준을 보강했다.

23. 프론트엔드 i18n 적용 범위 확대 - 완료
    - i18n 메시지 키를 확장해 KO/EN/PT/JA 문구를 결제, 마이페이지, 뷰어, 정산 대시보드까지 추가했다.
    - `PaymentModal`의 결제/오류/처리/성공/재시도 문구를 번역 키 기반으로 전환했다.
    - `/mypage`의 인증 안내, 탭, 빈 상태, toast, fallback 안내, 카드 meta 문구를 번역 키 기반으로 전환했다.
    - `/viewer/[episodeId]`의 에피소드 제목 fallback, 이미지 fallback, 빈 상태, 다음 화 CTA를 번역 키 기반으로 전환했다.
    - `/settlement`의 헤더, 통계 카드, 탭, 분배 구조, 정산 테이블, 액션 버튼, 빈 상태를 번역 키 기반으로 전환했다.
    - `npm run build -w apps/frontend` 통과 확인.

24. 운영 배포 체크리스트 실전 리허설 - 부분 완료, 외부 provider 환경값 대기
    - `docs/PRODUCTION_DEPLOYMENT_REHEARSAL_2026-05-14.md`에 리허설 결과와 차단 항목을 기록했다.
    - `npm run build -w apps/backend`, `npm test -w apps/backend`, `npm run build -w apps/frontend` 통과를 확인했다.
    - Docker Desktop을 실행하고 `ktoon-postgres`를 기동했다.
    - 다른 로컬 컨테이너가 host `5432`를 사용 중이어서 KTOON compose 포트를 `${POSTGRES_PORT:-5432}`로 환경변수화하고 로컬 `.env`는 `POSTGRES_PORT=5433`으로 조정했다.
    - `npm run db:migrate:deploy`로 `20260514020000_initial_schema`를 로컬 KTOON DB에 적용했다.
    - `npm run db:migrate:status` 결과 `Database schema is up to date!`를 확인했다.
    - `npm run db:generate` 통과를 재확인했다.
    - Stripe webhook 리허설은 환경값 검증과 실제 signed completion POST까지 통과했다.
    - Solana devnet payer keypair를 생성하고 `.env`에 등록했다.
    - Solana devnet faucet은 429 rate limit/faucet dry 응답으로 자동 SOL airdrop이 차단됐다.
    - KTN mint 생성과 SPL 전송 리허설은 payer 공개 주소에 devnet SOL을 수동 faucet으로 충전한 뒤 재실행 필요하다.

## 3. 추천 진행 순서

1. Solana devnet payer 수동 faucet 충전 후 mint 생성 및 소액 SPL 전송 리허설 완료
2. OpenTelemetry trace exporter 추가

현재까지 P0부터 P4의 핵심 구현/문서화 항목, 운영 DB migration 전략, 프론트엔드 API 환경변수화, 실제 인증 사용자 연동, 운영 관측 2차 보강, 주요 프론트엔드 화면 i18n 확대는 대부분 완료되었다. 운영 배포 리허설에서 백엔드/프론트엔드 빌드, 백엔드 테스트, 로컬 DB migration deploy/status, Stripe signed webhook POST는 통과했다. 남은 주요 release gate는 Solana 실제 provider 리허설이며, devnet payer SOL 충전 후 mint 생성과 소액 SPL 전송을 완료해야 한다.
