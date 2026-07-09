# K-TOON 관측/운영 안정성 런북

최종 업데이트: 2026-05-14

## 1. 요청 추적

모든 API 응답에는 `x-request-id` 헤더가 포함된다.

- 클라이언트가 `x-request-id`를 보내면 해당 값을 그대로 사용한다.
- 없으면 백엔드가 UUID를 생성한다.
- 예외 응답 JSON에도 `requestId`가 포함된다.
- HTTP 완료 로그는 JSON 문자열로 기록되며 `requestId`, method, path, statusCode, durationMs를 포함한다.

예시:

```json
{
  "event": "http_request_completed",
  "requestId": "4f8c2d4a-2eb5-4d65-9959-fc9d7b9d3632",
  "method": "POST",
  "path": "/api/v1/payments",
  "statusCode": 201,
  "durationMs": 42
}
```

## 2. Health Check

기본 확인:

```powershell
Invoke-RestMethod http://localhost:4000/api/v1/health
```

응답은 전체 상태와 의존성별 상태를 함께 반환한다.

- `database`: Prisma/PostgreSQL `SELECT 1`
- `redis`: Redis `PING`
- `solana`: simulation 모드 또는 live RPC `getHealth`
- `exchangeRate`: 최신 환율 stale 여부

상태 기준:

- `ok`: 정상
- `degraded`: 동작은 가능하지만 운영자가 확인해야 하는 상태
- `down`: 의존성 연결 실패 또는 필수 점검 실패

## 3. Metrics

Prometheus 텍스트 형식 메트릭:

```powershell
Invoke-RestMethod http://localhost:4000/api/v1/metrics
```

현재 제공하는 핵심 메트릭:

- `ktoon_http_requests_total`: method, route, status class별 API 요청 수
- `ktoon_http_request_duration_ms`: method, route, status class별 요청 지연 요약
- `ktoon_stripe_webhooks_total`: Stripe webhook 처리 결과
- `ktoon_payment_status_updates_total`: 외부 결제 provider 상태 업데이트
- `ktoon_settlements_total`: 정산 실행 성공/실패
- `ktoon_settlement_payouts_total`: 정산 payout 성공/실패
- `ktoon_solana_spl_transfers_total`: Solana SPL 전송 성공/실패

`/metrics`는 public scrape endpoint로 두되, 운영 배포에서는 네트워크 레벨 allowlist나 ingress auth로 Prometheus/운영망에서만 접근하게 제한한다.

## 4. 장애 확인 순서

1. 사용자 또는 프론트엔드에서 받은 `requestId`를 로그에서 검색한다.
2. `/api/v1/health`의 전체 `status`와 `dependencies`를 확인한다.
3. `/api/v1/metrics`에서 최근 5xx, Stripe webhook reject, payout failed, Solana transfer failed 카운터를 확인한다.
4. `statusCode >= 500` 로그가 같은 `requestId`로 기록되었는지 확인한다.
5. 결제/정산/Solana/환율 실패는 외부 provider dashboard와 내부 DB 상태를 함께 확인한다.

## 5. 알림 기준 제안

- API 5xx 비율이 5분 동안 2% 초과
- `/api/v1/health`가 `down` 반환
- Redis 또는 DB dependency가 `down`
- 환율 dependency가 15분 이상 `degraded`
- 정산 payout 중 `FAILED` 발생
- Solana live mode에서 전송 실패 또는 RPC health 실패
- Stripe webhook signature 오류 반복
- `ktoon_settlements_total{result="failed"}` 증가
- `ktoon_solana_spl_transfers_total{result="failed"}` 증가
- `ktoon_stripe_webhooks_total{result="rejected_signature"}` 반복 증가

## 6. 다음 보강 항목

- API base URL, dev user fallback 제거와 함께 운영 인증 사용자 ID를 로그 context에 포함한다.
- DB migration 상태와 pending migration 확인을 health에 추가한다.
- OpenTelemetry trace exporter를 붙여 requestId와 traceId를 함께 전파한다.

## 7. Exchange-Rate Stale Response

When `/api/v1/health` is degraded only because
`dependencies.exchangeRate.details.stale=true`:

1. Check `GET /api/v1/exchange-rate/sync/status`.
2. For local/dev, run `npm run exchange-rate:rehearsal` to record a fresh local
   sample rate and verify health recovery.
3. For staging/production, run:

   ```powershell
   $env:EXCHANGE_RATE_REHEARSAL_MODE="sync"
   npm run exchange-rate:rehearsal
   ```

4. If provider sync fails, check `KTN_COINGECKO_ID`, `COINGECKO_API_KEY`,
   provider rate limits, and `EXCHANGE_RATE_FETCH_TIMEOUT_MS`.
5. In production, do not use `EXCHANGE_RATE_HEALTH_ALLOW_STALE=true`; stale
   exchange-rate health should remain visible to alerting.
