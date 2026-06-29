# Stripe Webhook 운영 검증

최종 업데이트: 2026-05-14

## 목적

운영 또는 스테이징 배포 전 Stripe Checkout 완료 이벤트가 K-TOON 결제 상태를 안전하게 갱신하는지 확인한다.

검증 범위:

- Nest raw body 수신
- `Stripe-Signature` HMAC 검증
- `checkout.session.completed` → `Payment.status=COMPLETED`
- 잘못된 signature 거부
- 운영 환경에서 `STRIPE_WEBHOOK_SECRET` 필수화

## Webhook Endpoint

Stripe Dashboard 또는 Stripe CLI에는 아래 경로를 등록한다.

```text
POST /api/v1/payments/webhooks/stripe
```

## 필수 환경변수

```dotenv
STRIPE_SECRET_KEY=<sk_test_or_sk_live>
STRIPE_WEBHOOK_SECRET=<whsec_...>
PAYMENT_SUCCESS_URL=https://app.example.com/mypage?payment=success
PAYMENT_CANCEL_URL=https://app.example.com/mypage?payment=cancel
PAYMENT_CURRENCY=usd
```

## 로컬/스테이징 리허설 명령

```powershell
npm run stripe:webhook:rehearsal
```

API까지 실제로 POST하려면 아래 값을 추가한다.

```dotenv
API_BASE_URL=http://localhost:4000/api/v1
STRIPE_REHEARSAL_PAYMENT_ID=<existing pending CARD payment id>
STRIPE_REHEARSAL_EXTERNAL_TX_ID=<optional checkout session id>
```

`STRIPE_REHEARSAL_PAYMENT_ID`는 DB에 존재하는 `PENDING` CARD 결제 ID여야 한다.

## 2026-05-14 현재 실행 결과

현재 로컬 `.env`에는 Stripe 운영 검증 필수값이 아직 없다.

- `STRIPE_SECRET_KEY`: missing
- `STRIPE_WEBHOOK_SECRET`: missing
- `API_BASE_URL`: missing
- `STRIPE_REHEARSAL_PAYMENT_ID`: skip

따라서 실제 API POST 리허설은 환경값과 테스트용 pending payment 생성 후 재실행 필요 상태다.

## 자동 테스트

백엔드 단위 테스트로 아래 항목을 고정한다.

```powershell
npm test -w apps/backend
```

테스트 항목:

- 유효한 Stripe signature를 가진 `checkout.session.completed` 이벤트가 결제를 완료 처리
- 잘못된 signature가 `UnauthorizedException`으로 거부
- `NODE_ENV=production`에서 `STRIPE_WEBHOOK_SECRET` 누락 시 webhook 거부

