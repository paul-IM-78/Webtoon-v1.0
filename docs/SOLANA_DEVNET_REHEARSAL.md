# Solana Devnet 운영 리허설

최종 업데이트: 2026-05-14

## 목적

정산 실행 전환 전에 devnet에서 다음 항목을 확인한다.

- Solana devnet RPC 연결
- `SOLANA_SIMULATION=false` 실제 전송 모드
- 서버 payer keypair 로딩과 SOL 수수료 잔액
- KTN mint 조회
- payer source ATA 존재 및 잔액
- 수령자 ATA 생성
- 선택적 소액 SPL 전송

## 실행 명령

```powershell
npm run solana:devnet:rehearsal
```

스크립트 위치:

```text
scripts/solana-devnet-rehearsal.ts
```

## 필수 환경변수

```dotenv
SOLANA_SIMULATION=false
SOLANA_RPC_URL=https://api.devnet.solana.com
SOLANA_COMMITMENT=confirmed
SOLANA_PAYER_SECRET_KEY=<devnet payer secret, base58 or JSON array>
KTN_MINT_ADDRESS=<devnet KTN mint address>
NEXT_PUBLIC_KTN_MINT_ADDRESS=<same devnet KTN mint address>
```

## 선택적 소액 전송

아래 값을 추가하면 수령자 ATA를 확인/생성한 뒤 소액 SPL 전송까지 실행한다.

```dotenv
SOLANA_REHEARSAL_RECIPIENT=<recipient wallet public key>
SOLANA_REHEARSAL_TRANSFER_AMOUNT=0.01
```

`SOLANA_REHEARSAL_TRANSFER_AMOUNT`는 반드시 작은 devnet 테스트 수량으로 시작한다.

## 2026-05-14 현재 실행 결과

현재 로컬 `.env`에는 Solana devnet 리허설 필수값이 아직 없다.

- `SOLANA_SIMULATION`: missing
- `SOLANA_RPC_URL`: missing
- `SOLANA_PAYER_SECRET_KEY`: missing
- `KTN_MINT_ADDRESS`: missing
- devnet RPC health: pass, `getVersion` 응답 확인
- payer keypair: blocked, secret missing

따라서 실제 ATA 생성 및 SPL 전송 리허설은 **환경값 등록 후 재실행 필요** 상태다.

## 통과 기준

- 모든 필수 env check가 `PASS`
- devnet RPC check가 `PASS`
- payer SOL balance가 최소 수수료 이상
- KTN mint 조회가 `PASS`
- payer source ATA가 존재하고 테스트 전송 수량 이상 보유
- 선택적 전송 사용 시 `small SPL transfer`가 `PASS`이고 explorer에서 signature 조회 가능

## 운영 전 주의

- devnet payer secret은 운영 mainnet secret과 분리한다.
- 이 리허설은 devnet 전용으로 먼저 수행한다.
- mainnet 전환 전에는 `SOLANA_RPC_URL`, `SOLANA_PAYER_SECRET_KEY`, `KTN_MINT_ADDRESS`를 별도 승인 절차로 교체한다.

