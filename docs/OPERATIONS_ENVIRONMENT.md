# K-TOON 운영 환경 문서

최종 업데이트: 2026-05-14

이 문서는 K-TOON 모노레포를 개발, 스테이징, 운영 환경에 올릴 때 필요한 환경변수, 실행 순서, 배포 전 점검 항목을 정리한다.

## 1. 서비스 구성

- Frontend: `apps/frontend`, Next.js, 기본 개발 포트 `3000`
- Backend: `apps/backend`, NestJS, 기본 API prefix `/api/v1`, 권장 포트 `4000`
- Database: PostgreSQL, Prisma schema 위치 `prisma/schema.prisma`
- Queue: Redis + BullMQ
- Blockchain: Solana RPC, 기본은 simulation 모드
- Payment: Stripe Checkout/Refund, PIX fallback 정보
- Exchange Rate: CoinGecko simple price API 기반 KTN 환율 동기화

## 2. 로컬 실행 순서

```powershell
npm install
docker compose up -d
docker exec ktoon-postgres createdb -U ktoon_admin ktoon_shadow
Copy-Item .env.example .env
npm run db:migrate:deploy
npm run db:generate
npm run db:seed
npm run dev
```

로컬 API 확인:

```powershell
Invoke-RestMethod http://localhost:4000/api/v1/health
```

프론트엔드 단독 실행:

```powershell
npm run dev -w apps/frontend
```

백엔드 단독 실행:

```powershell
npm run start:dev -w apps/backend
```

## 3. 빌드 및 검증

운영 배포 전 최소 검증:

```powershell
npm run build -w apps/frontend
npm run build -w apps/backend
npm run test -w apps/backend
```

Prisma 변경 후 로컬 개발에서는 아래 순서를 먼저 실행한다.

```powershell
npm run db:migrate:dev -- --name change_name
npm run db:generate
```

운영 DB에는 `db push`를 사용하지 않는다. 스테이징/운영 배포는 `npm run db:migrate:status`로 상태를 확인한 뒤 `npm run db:migrate:deploy`를 실행한다. 상세 기준은 `docs/DB_MIGRATION_STRATEGY.md`를 따른다.

## 4. 환경변수

루트의 `.env.example`을 기준으로 환경별 `.env` 또는 배포 플랫폼의 secret store에 등록한다. 실제 secret은 저장소에 커밋하지 않는다.

### 공통 런타임

| 변수 | 필수 | 기본/예시 | 설명 |
| --- | --- | --- | --- |
| `NODE_ENV` | 권장 | `development`, `production` | 실행 환경. 에러 응답 상세 노출에 영향이 있다. |
| `PORT` | 권장 | `4000` | NestJS API 서버 포트. 코드 기본값은 `3000`이지만 프론트 연동은 `4000` 기준으로 구현되어 있다. |
| `CORS_ORIGIN` | 운영 필수 | `https://app.example.com` | 프론트엔드 origin. 운영에서 `*` 사용 금지. |

### 데이터 저장소

| 변수 | 필수 | 기본/예시 | 설명 |
| --- | --- | --- | --- |
| `DATABASE_URL` | 필수 | `postgresql://.../ktoon_dev?schema=public` | Prisma/PostgreSQL 연결 문자열. |
| `SHADOW_DATABASE_URL` | 개발/CI 필수 | `postgresql://.../ktoon_shadow?schema=public` | Prisma migration diff/dev 검증용 DB. 운영 DB와 분리해야 한다. |
| `POSTGRES_PORT` | 로컬 선택 | `5432` | Docker Compose 로컬 Postgres host port. 다른 컨테이너와 충돌하면 `5433` 등으로 변경한다. |
| `REDIS_HOST` | 필수 | `localhost` | BullMQ Redis host. |
| `REDIS_PORT` | 필수 | `6379` | BullMQ Redis port. |

### Solana / KTN

| 변수 | 필수 | 기본/예시 | 설명 |
| --- | --- | --- | --- |
| `SOLANA_SIMULATION` | 권장 | `true` | `true`면 실제 온체인 전송 대신 시뮬레이션으로 처리한다. 운영 전송은 `false`. |
| `SOLANA_RPC_URL` | 운영 필수 | `https://api.mainnet-beta.solana.com` | Solana RPC endpoint. 개발은 devnet 권장. |
| `SOLANA_COMMITMENT` | 권장 | `confirmed` | RPC commitment. |
| `SOLANA_PAYER_SECRET_KEY` | 운영 필수 | secret | 실제 SPL 전송 payer key. base58 또는 JSON array 형식 지원. |
| `SOLANA_PRIVATE_KEY` | 대체 | secret | `SOLANA_PAYER_SECRET_KEY` 미설정 시 대체로 사용된다. |
| `KTN_MINT_ADDRESS` | 운영 필수 | mint address | 정산 SPL 토큰 전송에 사용할 KTN mint 주소. |
| `NEXT_PUBLIC_KTN_MINT_ADDRESS` | 프론트 권장 | mint address | 지갑/결제 UI에서 조회할 KTN mint 주소. 브라우저에 노출된다. |

### 결제

| 변수 | 필수 | 기본/예시 | 설명 |
| --- | --- | --- | --- |
| `STRIPE_SECRET_KEY` | 카드 결제 필수 | `sk_live_...` | Stripe Checkout/Refund API 호출에 사용. |
| `STRIPE_WEBHOOK_SECRET` | 운영 필수 | `whsec_...` | Stripe webhook signature 검증. 운영 환경에서는 누락 시 webhook을 거부한다. |
| `PAYMENT_SUCCESS_URL` | 운영 필수 | `https://app.example.com/mypage?payment=success` | Checkout 성공 redirect URL. |
| `PAYMENT_CANCEL_URL` | 운영 필수 | `https://app.example.com/mypage?payment=cancel` | Checkout 취소 redirect URL. |
| `PAYMENT_CURRENCY` | 권장 | `usd` | Stripe 결제 통화. |
| `PIX_KEY` | PIX 사용 시 필수 | key | PIX 결제 안내 키. |
| `PIX_RECEIVER_NAME` | PIX 권장 | receiver | PIX 수취인 표시명. |

### 환율 동기화

| 변수 | 필수 | 기본/예시 | 설명 |
| --- | --- | --- | --- |
| `EXCHANGE_RATE_SYNC_ENABLED` | 권장 | `true` | `false`면 scheduled sync 비활성화. |
| `KTN_COINGECKO_ID` | 필수 | `ktoon` | CoinGecko coin id. |
| `COINGECKO_SIMPLE_PRICE_URL` | 권장 | `https://api.coingecko.com/api/v3/simple/price` | 환율 조회 endpoint. |
| `COINGECKO_API_KEY` | 운영 권장 | secret | CoinGecko demo/pro API key. |
| `EXCHANGE_RATE_FETCH_TIMEOUT_MS` | 권장 | `5000` | 환율 API timeout. |
| `EXCHANGE_RATE_STALE_AFTER_SECONDS` | 권장 | `900` | 최신 환율 stale 판정 기준. |

### 프론트엔드 / CDN

| 변수 | 필수 | 기본/예시 | 설명 |
| --- | --- | --- | --- |
| `AUTH_TOKEN_SECRET` | 운영 필수 | secret | 지갑 서명 인증 후 발급하는 K-TOON Bearer 토큰 HMAC 서명 키. 운영에서는 긴 난수 secret을 사용한다. |
| `API_BASE_URL` | SSR 권장 | `http://localhost:4000/api/v1` | Next.js 서버 컴포넌트/서버 렌더링에서 사용할 백엔드 API base URL. |
| `NEXT_PUBLIC_API_BASE_URL` | 프론트 필수 | `http://localhost:4000/api/v1` | 브라우저에서 사용할 백엔드 API base URL. 운영에서는 공개 API 도메인으로 설정한다. |
| `CLOUDFRONT_DOMAIN` | 이미지 CDN 사용 시 | `cdn.example.com` | Next Image remote pattern에 추가할 CloudFront host. 프로토콜/경로 없이 host만 입력한다. |

## 5. 운영 배포 체크리스트

- `.env.example` 기준으로 스테이징/운영 secret을 모두 등록한다.
- 운영 `CORS_ORIGIN`은 실제 프론트 도메인으로 제한한다.
- `DATABASE_URL`은 운영 DB 전용 계정과 TLS 정책을 사용한다.
- Redis는 영속성/백업보다 queue 안정성, 재시작 정책, memory policy를 먼저 확정한다.
- Stripe webhook endpoint를 `/api/v1/payments/webhooks/stripe`에 연결하고 `STRIPE_WEBHOOK_SECRET`을 등록한다.
- `SOLANA_SIMULATION=false` 전환 전 devnet에서 payer key, KTN mint, ATA 생성, 소액 전송을 검증한다.
- `KTN_MINT_ADDRESS`와 `NEXT_PUBLIC_KTN_MINT_ADDRESS`가 같은 mint를 가리키는지 확인한다.
- `EXCHANGE_RATE_SYNC_ENABLED=true` 상태에서 CoinGecko rate limit과 stale fallback 동작을 확인한다.
- CloudFront를 사용할 경우 `CLOUDFRONT_DOMAIN` 등록 후 프론트 빌드를 다시 수행한다.

## 6. 운영 명령

운영 DB migration:

```powershell
npm run db:migrate:status
npm run db:migrate:deploy
npm run db:generate
```

백엔드 운영 실행:

```powershell
npm run build -w apps/backend
npm run start:prod -w apps/backend
```

프론트엔드 운영 실행:

```powershell
npm run build -w apps/frontend
npm run start -w apps/frontend
```

Docker 로컬 의존성 정리:

```powershell
docker compose down
docker compose down -v
```

## 7. 장애 점검 포인트

- API health: `GET /api/v1/health`
- Metrics scrape: `GET /api/v1/metrics`
- 요청 추적: 응답 헤더와 에러 응답의 `x-request-id`/`requestId`를 로그 검색 키로 사용
- DB 연결 실패: `DATABASE_URL`, Postgres container 상태, Prisma generate 여부 확인
- Queue 처리 지연: `REDIS_HOST`, `REDIS_PORT`, BullMQ worker 로그 확인
- 카드 결제 실패: `STRIPE_SECRET_KEY`, redirect URL, Stripe dashboard error 확인
- Webhook 실패: raw body 처리와 `STRIPE_WEBHOOK_SECRET` 확인
- 정산 실행 실패: settlement 상태가 `APPROVED`인지, `KTN_MINT_ADDRESS`와 payer secret이 설정되었는지 확인
- 환율 갱신 실패: CoinGecko 응답 코드, API key, stale 기준 확인
- 이미지 로딩 실패: `EpisodeImage.url`, CloudFront host, `CLOUDFRONT_DOMAIN`과 Next image remote pattern 확인

자세한 관측/장애 대응 기준은 `docs/OBSERVABILITY_RUNBOOK.md`를 따른다.

## 8. 아직 운영 전 확정이 필요한 항목

- 운영 DB 마이그레이션 전략: `docs/DB_MIGRATION_STRATEGY.md` 기준으로 확정 완료. 이후 schema 변경 시 migration SQL 동반 필요
- 프론트엔드 API base URL 환경변수화: `API_BASE_URL`/`NEXT_PUBLIC_API_BASE_URL` 기준으로 관리한다.
- 운영 인증 사용자 ID 연결: 지갑 서명 인증 후 발급되는 Bearer 토큰과 `/me` API 기준으로 전환 완료. 운영에서는 `AUTH_TOKEN_SECRET`을 반드시 교체한다.
- Solana payer key 보관 방식: 배포 플랫폼 secret store 또는 KMS 연동 필요
- 로그/메트릭/알림: 결제, 정산, 환율, Solana 전송 실패에 대한 관측 체계 필요

## 9. Exchange-Rate Health Policy

`/api/v1/health` reports `dependencies.exchangeRate.status=degraded` when the
latest KTN exchange-rate row is older than `EXCHANGE_RATE_STALE_AFTER_SECONDS`.

Environment policy:

- Local/dev: `EXCHANGE_RATE_HEALTH_ALLOW_STALE=true` is allowed when stale seed
  data should not block service connectivity checks.
- Staging/production: keep `EXCHANGE_RATE_HEALTH_ALLOW_STALE=false`.
- Staging/production: `EXCHANGE_RATE_SYNC_ENABLED=true` must be paired with a
  working CoinGecko configuration or another approved sync provider.

Rehearsal:

```powershell
npm run exchange-rate:rehearsal
```

Localhost defaults to `EXCHANGE_RATE_REHEARSAL_MODE=record-local`, which records
a fresh local sample rate and verifies `/health` returns an OK exchange-rate
dependency. For staging/provider verification:

```powershell
$env:EXCHANGE_RATE_REHEARSAL_MODE="sync"
npm run exchange-rate:rehearsal
```

## 10. Solana Token-Issuance Deferral

Until KTN mint/token issuance is completed, the Solana devnet release gate is
explicitly deferred:

- `KTN_MINT_ADDRESS` may remain empty.
- `NEXT_PUBLIC_KTN_MINT_ADDRESS` may remain empty.
- `npm run solana:devnet:prepare` and `npm run solana:devnet:rehearsal` are not
  release blockers before token issuance.

After issuance, provide the mint address, fund the devnet payer, and re-enable
both Solana rehearsal commands as release gates.
