# KTOON 기능별 상세 구현 프롬프트 (전체 11개)

이 문서는 `ROADMAP_REMAINING.md`에 나열된 **모든** 미구현 기능을 1:1 대응하여 실제 구현 시 사용할 상세 지침서입니다.
각 Step의 프롬프트를 그대로 복사하여 AI에게 요청하면 즉시 구현이 시작됩니다.

---

## Phase 1 보완: 콘텐츠 & 사용자 경험

---

### [Step 1] 고급 검색 및 필터링 시스템

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 작품 검색 및 필터링 기능을 구현해줘.
>
> **백엔드 요구사항:**
> - `WebtoonService.getWebtoons()` 메서드를 확장하여 `search` (제목/작가명), `genre` (장르 필터), `status` (연재 상태), `sortBy` (정렬 기준: 최신순/인기순) 쿼리 파라미터를 지원
> - Prisma `where` 절에 `title: { contains: search, mode: 'insensitive' }` 및 `genres: { some: { name: genre } }` 조건 적용
> - `WebtoonController`에 `GET /api/v1/webtoons?search=&genre=&status=&sortBy=` 엔드포인트 확장
>
> **프론트엔드 요구사항:**
> - 메인 페이지 상단에 글래스모피즘 스타일의 검색바 컴포넌트(`SearchBar.tsx`) 추가
> - 장르별 필터 칩(Filter Chips) UI — `Genre` 테이블의 데이터를 동적으로 로드
> - 검색 결과를 실시간으로 반영하는 그리드 레이아웃 (debounce 300ms 적용)
> - 검색 결과가 없을 때 "결과 없음" 빈 상태(Empty State) UI 표시
>
> **검증:** `"판타지"` 장르 필터 + `"전사"` 키워드 검색 시 해당 조건에 맞는 작품만 반환되는지 확인

---

### [Step 2] 실제 이미지 호스팅 (S3 + CloudFront)

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 현재 Mock URL로 처리되는 에피소드 이미지를 실제 S3 호스팅으로 전환해줘.
>
> **백엔드 요구사항:**
> - `@aws-sdk/client-s3` 및 `@aws-sdk/s3-presigned-post` 패키지 설치
> - `StorageModule` 신규 생성: `StorageService`에 S3 업로드(Presigned URL 발급), 삭제, 목록 조회 기능 구현
> - `StorageController`: `POST /api/v1/storage/presigned-url` (업로드용 Presigned URL 발급), `GET /api/v1/storage/images/:prefix` (이미지 목록 조회)
> - `.env`에 `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`, `CLOUDFRONT_DOMAIN` 환경 변수 추가
> - `WebtoonService.getEpisodeImages()`에서 Mock 이미지 대신 S3/CloudFront 실제 경로를 반환하도록 수정
>
> **프론트엔드 요구사항:**
> - 에피소드 뷰어(`/viewer/[seriesId]/[episodeId]`)에서 CloudFront URL로 이미지를 로딩하도록 변경
> - `next/image` 컴포넌트의 `domains` 설정에 CloudFront 도메인 추가 (`next.config.js`)
> - 이미지 로딩 중 스켈레톤 UI(Skeleton Loading) 표시
>
> **검증:** 에피소드 페이지에서 실제 S3에 저장된 이미지가 CloudFront를 통해 정상 렌더링되는지 확인

---

### [Step 3] 사용자 프로필 및 서재 기능 (마이페이지)

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 사용자 마이페이지(프로필 + 서재)를 구현해줘.
>
> **Prisma 스키마 확장:**
> - `Favorite` 모델 신규 추가: `userId`, `seriesId` 관계 (@@unique([userId, seriesId]))
> - `User` 모델에 `favorites Favorite[]` 관계 필드 추가
>
> **백엔드 요구사항:**
> - `UserModule` 확장 또는 `LibraryModule` 신규 생성
> - `LibraryService`: `addFavorite(userId, seriesId)`, `removeFavorite(userId, seriesId)`, `getFavorites(userId)`, `getPurchasedEpisodes(userId)` (기존 Payment 기반 조회)
> - `LibraryController`: `POST/DELETE /api/v1/library/favorites/:seriesId`, `GET /api/v1/library/favorites`, `GET /api/v1/library/purchased`
>
> **프론트엔드 요구사항:**
> - `/mypage` 라우트 신규 생성
> - 탭 구성: **프로필 정보** | **내 서재(좋아요 작품)** | **구매한 에피소드** | **열람 기록**
> - 프로필 탭: 닉네임, 이메일, KTN 잔액, 지갑 주소 표시
> - 서재 탭: 좋아요한 작품을 카드 그리드로 표시, 하트 토글 버튼으로 추가/삭제
> - 구매 탭: `Payment(COMPLETED)` 기반으로 소장 중인 에피소드 목록 표시
> - 열람 기록 탭: `ReadHistory` 기반으로 최근 본 에피소드 + 이어보기(스크롤 위치 복원)
> - 글래스모피즘 + 다크 테마 적용
>
> **검증:** 좋아요 토글 → 새로고침 후 서재에 반영 확인, 구매한 에피소드 목록이 실제 결제 기록과 일치하는지 확인

---

## Phase 2 고도화: 결제 & 정산 시스템

---

### [Step 4] 외부 결제 게이트웨이(PG) 연동 (Stripe + PIX)

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 현재 시뮬레이션 모드인 외부 결제를 Stripe(카드) 및 PIX(브라질)와 실제 연동해줘.
>
> **백엔드 요구사항:**
> - `stripe` 패키지 설치 및 `PaymentGatewayModule` 신규 생성
> - `StripeService`: `createPaymentIntent(amount, currency, metadata)`, `handleWebhook(payload, signature)`
> - `PaymentService.purchaseEpisode()`에서 `method === 'CARD'`일 때 `StripeService.createPaymentIntent()` 호출로 교체
> - Stripe Webhook 엔드포인트: `POST /api/v1/webhooks/stripe` — `payment_intent.succeeded` 이벤트 수신 시 `Payment.status → COMPLETED`, `payment_intent.payment_failed` 시 `FAILED` 처리
> - PIX(브라질): PIX 결제 생성 API 연동 (QR코드 생성 → 결제 확인), `Payment.pixKey` 및 `pixEndToEndId` 필드 활용
> - `.env`에 `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` 추가
>
> **프론트엔드 요구사항:**
> - `PaymentModal.tsx`에서 `method === 'CARD'` 선택 시 Stripe Elements(`@stripe/react-stripe-js`) 카드 입력 폼 표시
> - `method === 'CASH'` (PIX) 선택 시 QR코드 이미지 표시 및 결제 대기 폴링 로직
> - 결제 성공/실패 시 토스트 알림 표시
>
> **검증:** Stripe 테스트 카드(`4242 4242 4242 4242`)로 결제 → Payment 레코드가 COMPLETED로 업데이트되는지 확인

---

### [Step 5] 실시간 환율 API 연동

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 KTN 토큰의 환율을 외부 API를 통해 실시간으로 업데이트하는 기능을 구현해줘.
>
> **백엔드 요구사항:**
> - `ExchangeRateService`에 `fetchExternalRate()` 메서드 추가: CoinGecko API(`/api/v3/simple/price?ids=ktn-token&vs_currencies=usd,brl,jpy,krw`) 또는 Jupiter Price API 호출
> - NestJS `@nestjs/schedule`의 `@Cron('*/5 * * * *')` 데코레이터로 5분마다 자동 실행
> - 외부 API 호출 실패 시 기존 DB의 최신 환율을 Fallback으로 사용 (에러 로깅 후 skip)
> - `ExchangeRateController`에 `POST /api/v1/exchange-rate/sync` 수동 동기화 엔드포인트 추가
> - 환율 변동률이 ±10% 이상일 경우 로그 경고(Logger.warn) 출력
>
> **프론트엔드 요구사항:**
> - 기존 환율 표시 영역에 "실시간" 뱃지 및 마지막 업데이트 시각 표시
> - 환율이 Fallback 모드일 때 "⚠️ 최근 데이터" 경고 표시
>
> **검증:** 서버 로그에 5분마다 `환율 업데이트: 1 KTN = $X.XX` 로그가 출력되는지 확인, 외부 API 차단 시 Fallback이 정상 작동하는지 확인

---

### [Step 6] 환불(Refund) 시스템

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 에피소드 구매에 대한 환불 기능을 구현해줘.
>
> **백엔드 요구사항:**
> - `PaymentService`에 `refundPayment(paymentId, reason)` 메서드 추가
> - 환불 로직 (Prisma `$transaction` 사용):
>   1. `Payment` 상태를 `COMPLETED` → `REFUNDED`로 변경
>   2. KTN 결제였을 경우: `User.ktnBalance`에 결제 금액 복구
>   3. `KtnTransaction` 감사 기록 생성 (type: `DEPOSIT`, memo: `환불: ${reason}`)
>   4. 카드 결제였을 경우: Stripe Refund API 호출 (또는 시뮬레이션)
> - 환불 가능 조건: 구매 후 7일 이내, 아직 환불되지 않은 결제만 가능
> - `PaymentController`에 `POST /api/v1/payments/:id/refund` 엔드포인트 추가
>
> **프론트엔드 요구사항:**
> - 마이페이지 구매 내역 탭에서 각 결제 항목에 "환불 요청" 버튼 추가 (7일 이내만 활성화)
> - 환불 사유 입력 모달 및 확인 다이얼로그 ("환불 시 에피소드 열람 권한이 사라집니다")
> - 환불 완료 후 잔액 실시간 업데이트
>
> **검증:** KTN 결제 환불 시 `balanceBefore/balanceAfter`가 올바른지, 환불 후 해당 에피소드 재구매가 가능한지 확인

---

### [Step 7] 관리자 정산 승인 워크플로우 UI

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 관리자가 정산 내역을 검토하고 승인하는 어드민 패널을 구현해줘.
>
> **백엔드 요구사항:**
> - `SettlementController`의 `executeSettlement` 엔드포인트에 `SUPER_ADMIN` 역할 검증 가드(Guard) 추가
> - `SettlementService`에 `rejectSettlement(settlementId, reason)` 메서드 추가 (정산 거부 + 사유 기록)
> - Settlement 모델에 `status` 필드 추가 고려 (PENDING_REVIEW → APPROVED → EXECUTED / REJECTED)
>
> **프론트엔드 요구사항:**
> - `/admin/settlement` 라우트 신규 생성 (SUPER_ADMIN 전용)
> - 전체 소속사의 미확정 정산 내역을 테이블로 표시 (소속사명, 기간, 총매출, 플랫폼수수료, 소속사몫, 작가몫)
> - 각 행에 "승인 및 전송" / "거부" 버튼
> - "승인 및 전송" 클릭 시 확인 모달 → `executeSettlement` API 호출 → 결과(트랜잭션 시그니처) 표시
> - 이미 확정된 정산은 "확정 완료" 뱃지 + Solana Explorer 링크 표시
> - 프리미엄 다크 테마 + 데이터 테이블 디자인
>
> **검증:** 관리자 계정으로만 `/admin/settlement` 접근 가능한지 확인, 승인 후 Settlement.settledAt이 기록되는지 확인

---

## Phase 3: Web3 & 글로벌 확장

---

### [Step 8] 실제 온체인(On-chain) Solana 전송 구현

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 정산 및 출금 시 시뮬레이션이 아닌 실제 Solana 네트워크를 통해 KTN 토큰을 전송하도록 구현해줘.
>
> **백엔드 요구사항:**
> - `@solana/web3.js` 및 `@solana/spl-token` 패키지 활용
> - `SolanaTokenService` 신규 생성 (기존 `SolanaService`와 분리):
>   - `transferKtn(fromKeypair, toPublicKey, amount)`: SPL 토큰 전송 실행
>   - `getTokenBalance(walletAddress)`: 온체인 KTN 잔액 조회
>   - `confirmTransaction(signature)`: 트랜잭션 확인 대기
> - `.env`에 `PLATFORM_WALLET_PRIVATE_KEY` (Base58), `KTN_MINT_ADDRESS` (SPL 토큰 Mint 주소) 추가
> - `SettlementService.executeSettlement()`에서 시뮬레이션 코드를 실제 `SolanaTokenService.transferKtn()` 호출로 교체
> - 전송 결과의 `signature`를 `Settlement.solanaTxSig`에 저장
> - 전송 실패 시 롤백 처리 및 에러 로깅
> - `SOLANA_SIMULATION` 환경 변수로 시뮬레이션/실제 모드 토글 유지
>
> **검증:** Devnet에서 정산 실행 → Solana Explorer에서 실제 SPL 토큰 이동 확인, 수신 지갑의 KTN 잔액 변동 확인

---

### [Step 9] 다국어 지원 (i18n) 시스템 구축

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 KO, EN, PT, JA 4개 국어 대응을 위한 다국어(i18n) 시스템을 구현해줘.
>
> **프론트엔드 요구사항:**
> - `next-intl` 패키지 설치 및 설정
> - `messages/` 디렉토리에 `ko.json`, `en.json`, `pt.json`, `ja.json` 번역 파일 생성
> - App Router의 `[locale]` 동적 세그먼트를 활용한 라우팅 설정 (`middleware.ts`에서 locale 감지)
> - 기존 한국어 하드코딩 텍스트를 `useTranslations()` 훅으로 전환 (메인 페이지, 결제 모달, 정산 대시보드 등)
> - 헤더에 언어 선택 드롭다운 UI 추가 (국기 아이콘 + 언어명)
> - 사용자의 `preferredLang` 설정을 API로 저장 및 로드
>
> **백엔드 요구사항:**
> - API 에러 메시지를 `Accept-Language` 헤더 기반으로 현지화하는 인터셉터(Interceptor) 추가
> - `UserService`에 `updatePreferredLang(userId, lang)` 메서드 추가
>
> **번역 범위 (최소):**
> - 네비게이션, 버튼 라벨, 폼 플레이스홀더, 에러 메시지, 결제 모달 텍스트, 정산 대시보드 라벨
>
> **검증:** `/en/settlement` 접속 시 영어 UI 표시, `/ja/settlement` 접속 시 일본어 UI 표시 확인

---

### [Step 10] 개별 아티스트 직접 정산

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 소속사(Agency) 정산 이후 개별 아티스트에게 수익을 자동 분배하는 기능을 구현해줘.
>
> **백엔드 요구사항:**
> - `SettlementService.executeSettlement()` 확장:
>   1. 기존 소속사 정산 실행 후, 해당 Agency의 `ArtistGroup` 목록 조회
>   2. 각 ArtistGroup의 `GroupShareRule` 조회 → `shareBps` 비율에 따라 `artistPayout`을 개별 작가에게 분배
>   3. 각 작가의 `User.ktnBalance`에 분배 금액 추가 (오프체인 원장)
>   4. 각 분배에 대한 `KtnTransaction` 감사 기록 생성 (type: `SETTLEMENT`, memo: `그룹 정산 분배: ${groupName}`)
> - 온체인 모드일 경우: 각 작가의 `walletAddress`로 `SolanaTokenService.transferKtn()` 호출
> - `ArtistSettlementDetail` 모델 추가 고려: 정산 ID, 작가 ID, 분배 금액, 트랜잭션 시그니처 기록
>
> **프론트엔드 요구사항:**
> - 정산 대시보드에 "작가별 분배 내역" 확장 섹션 추가
> - 소속사 정산 행을 클릭하면 하위 작가별 분배 금액 테이블 펼침(Expandable Row)
>
> **검증:** 소속사 정산 실행 후 소속 작가 2명의 `ktnBalance`가 `shareBps` 비율에 따라 정확히 증가하는지 확인

---

### [Step 11] 지갑 연결(Connect Wallet) 고도화

> **프롬프트:**
>
> KTOON_v1.0 프로젝트에서 Phantom, Solflare 등 실제 브라우저 지갑 연동 및 서명 인증 기능을 구현해줘.
>
> **프론트엔드 요구사항:**
> - `@solana/wallet-adapter-react`, `@solana/wallet-adapter-wallets`, `@solana/wallet-adapter-react-ui` 패키지 설치
> - `WalletProvider` 컨텍스트를 `layout.tsx`에 추가 (Phantom, Solflare, Backpack 어댑터 등록)
> - 기존 하드코딩 지갑 주소 대신 `useWallet()` 훅의 `publicKey`를 사용하도록 전환
> - 지갑 연결 버튼 클릭 → Phantom 팝업 → 연결 성공 시 `User.walletAddress` 자동 업데이트
> - KTN 결제 시: 지갑에서 직접 SPL 토큰 전송 트랜잭션에 서명하는 플로우 구현 (`signTransaction`)
>
> **백엔드 요구사항:**
> - `AuthModule` 또는 `UserModule` 확장: 지갑 주소 기반 인증
> - `POST /api/v1/auth/wallet-verify`: 클라이언트가 nonce 메시지에 서명한 결과를 검증하여 지갑 소유권 확인 (Ed25519 검증)
> - 검증 성공 시 `User.walletAddress` 업데이트 및 JWT 토큰 발급
>
> **검증:** Phantom 지갑 연결 → 서명 요청 → 백엔드 검증 성공 → User 레코드에 walletAddress 저장 확인

---

## 실행 가이드

각 Step의 프롬프트를 그대로 복사하여 아래와 같이 요청하세요:

```
"feature_prompts.md의 'Step 6: 환불 시스템' 작업을 시작해줘."
```

**권장 실행 순서:**
1. Step 1 (검색/필터) → Step 3 (마이페이지) → Step 2 (S3 이미지)
2. Step 5 (환율 API) → Step 4 (Stripe/PIX) → Step 6 (환불)
3. Step 7 (관리자 어드민) → Step 8 (온체인 전송) → Step 10 (작가 정산)
4. Step 9 (i18n) → Step 11 (지갑 연동)
