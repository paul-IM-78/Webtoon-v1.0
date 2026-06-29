# Web3 Transaction Management System

> Solana 블록체인 트랜잭션의 전체 라이프사이클(생성 → 큐잉 → 실행 → 온체인 검증)을 관리하는 NestJS 기반 백엔드 시스템

## Project Overview

- **Name**: Web3 Transaction Management System
- **Goal**: NFT 민팅, 토큰 전송 등 Web3 트랜잭션을 안정적으로 관리하는 프로덕션 레디 백엔드
- **Tech Stack**: NestJS + TypeScript + PostgreSQL (Prisma) + Redis (BullMQ) + Solana RPC

## Architecture (5-Step Implementation)

| Step | Module | Description | Tests |
|------|--------|-------------|-------|
| **1** | TransactionModule + SignatureModule | Ed25519 서명 검증, 트랜잭션 CRUD, 헬스 체크 | 10/10 |
| **2** | State Machine + DTO Validation | 상태 머신 전이 규칙, DTO 검증, 멱등성 키 | 15/15 |
| **3** | QueueModule (BullMQ) | Producer-Consumer 패턴, exponential backoff 재시도 | 14/14 |
| **4** | SchedulerModule (Watchdog) | Stale 트랜잭션 자동 복구, 헬스 리포트 크론 잡 | 17/17 |
| **5** | BlockchainModule | Solana RPC 온체인 검증, 배치/단건 확인, 검증 스케줄러 | 26/26 |

**총 테스트: 82/82 통과**

## Completed Features

### Step 1 & 2: Core Transaction Management
- Ed25519 서명 검증 (tweetnacl)
- 트랜잭션 생성/조회/지갑별 조회
- 상태 머신 전이 (PENDING → PROCESSING → SUCCESS/FAILED/RETRYING)
- Idempotency Key 기반 중복 방지
- DTO 유효성 검증 (타입, maxRetries 범위)

### Step 3: BullMQ Job Queue
- Producer-Consumer 패턴으로 비동기 트랜잭션 처리
- Exponential backoff 재시도 전략 (3초 기본, 최대 6회)
- 큐 통계 API (waiting, active, completed, failed, delayed)

### Step 4: Watchdog Self-Healing
- 5분마다 stale PROCESSING/RETRYING 트랜잭션 탐지 및 자동 복구
- 10분마다 헬스 리포트 로깅
- 수동 트리거 및 커스텀 임계값 스캔 API
- ConfigService 문자열 버그 수정 (`Number()` 명시적 변환)

### Step 5: On-Chain Verification
- SolanaService: Solana RPC 통신 추상화 (시뮬레이션/실제 모드)
- BlockchainVerificationService: txHash 기반 단건/배치 온체인 검증
- ConfirmationSchedulerService: 주기적 온체인 확인 크론 잡 (1분/10분/15분)
- Prisma 스키마 확장: `onchainVerified`, `blockSlot`, `confirmedAt` 필드
- REST API: 단건 검증, 배치 검증, 검증 통계

## API Endpoints

### Transaction Endpoints (서명 필수)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/transactions` | 트랜잭션 생성 |

### Transaction Endpoints (공개)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/transactions/:id` | 트랜잭션 조회 |
| GET | `/api/v1/transactions/wallet/:address?limit=&offset=` | 지갑별 조회 |
| GET | `/api/v1/transactions/stats` | DB 통계 |
| GET | `/api/v1/transactions/queue/stats` | BullMQ 큐 통계 |

### Watchdog Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/scheduler/watchdog/trigger` | 수동 워치독 실행 |
| POST | `/api/v1/scheduler/watchdog/scan?threshold=N` | 커스텀 임계값 스캔 |
| GET | `/api/v1/scheduler/watchdog/status` | 워치독 상태 확인 |

### Blockchain Verification Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/blockchain/verify/:id` | 단건 온체인 검증 |
| POST | `/api/v1/blockchain/verify/batch` | 배치 온체인 검증 |
| GET | `/api/v1/blockchain/verification/stats` | 검증 통계 |

### Health
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/health` | 서버 헬스 체크 |

## Data Architecture

### Transaction Model (PostgreSQL via Prisma)
```
Transaction {
  id              UUID (PK)
  type            NFT_MINT | TOKEN_TRANSFER | GENERIC
  status          PENDING | PROCESSING | SUCCESS | FAILED | RETRYING
  walletAddress   String (base58)
  payload         JSON
  txHash          String (온체인 서명)
  onchainVerified Boolean (Step 5: 온체인 확인 여부)
  blockSlot       BigInt (Step 5: 블록 슬롯)
  confirmedAt     DateTime (Step 5: 확인 시각)
  retryCount      Int
  maxRetries      Int
  lastError       String
  idempotencyKey  String (unique)
  createdAt       DateTime
  updatedAt       DateTime
}
```

### State Machine Transitions
```
PENDING → PROCESSING → SUCCESS (최종)
                     → FAILED  (최종)
                     → RETRYING → PROCESSING (재시도 루프)
PENDING → FAILED (즉시 실패)
FAILED → PENDING (Watchdog 복구)
```

### Storage Services
- **PostgreSQL**: Prisma ORM — 트랜잭션 영속성 저장
- **Redis**: BullMQ — 큐/잡 관리, Worker 상태
- **Solana RPC**: 온체인 트랜잭션 상태 확인 (시뮬레이션/실제)

## Running the System

### Prerequisites
```bash
# PostgreSQL, Redis 실행 중이어야 합니다
pg_isready        # PostgreSQL 확인
redis-cli ping    # Redis 확인
```

### Setup & Start
```bash
npm install
npx prisma migrate deploy    # DB 마이그레이션 적용
npm run build                # NestJS 빌드
npm run start:prod           # 프로덕션 시작
```

### Run Tests
```bash
# 전체 테스트 (Steps 1-5)
npx tsx test/e2e-integration.ts         # Step 1&2: 10 tests
npx tsx test/state-machine.test.ts      # Step 2:   15 tests
npx tsx test/e2e-queue-flow.ts          # Step 3:   14 tests
npx tsx test/e2e-watchdog.ts            # Step 4:   17 tests
npx tsx test/e2e-onchain-verification.ts # Step 5:  26 tests
```

## Environment Variables (.env)
```env
NODE_ENV=development
PORT=3000
CORS_ORIGIN=*
DATABASE_URL=postgres://txadmin:txadmin_secret@localhost:5432/web3_tx_manager?schema=public
REDIS_HOST=localhost
REDIS_PORT=6379
SOLANA_RPC_URL=https://api.devnet.solana.com
SOLANA_COMMITMENT=confirmed
SOLANA_SIMULATION=true          # true: 시뮬레이션, false: 실제 RPC
MAX_RETRIES=5
STALE_THRESHOLD_MINUTES=10
```

## Project Structure
```
webapp/
├── src/
│   ├── app.module.ts                      # Root module
│   ├── main.ts                            # Bootstrap
│   ├── common/
│   │   ├── constants/state-machine.constants.ts
│   │   ├── decorators/skip-signature.decorator.ts
│   │   ├── exceptions/
│   │   └── filters/all-exceptions.filter.ts
│   ├── modules/
│   │   ├── blockchain/                    # Step 5
│   │   │   ├── blockchain.module.ts
│   │   │   ├── blockchain.controller.ts
│   │   │   ├── blockchain-verification.service.ts
│   │   │   ├── confirmation-scheduler.service.ts
│   │   │   ├── solana.service.ts
│   │   │   └── interfaces/blockchain.interfaces.ts
│   │   ├── health/                        # Health check
│   │   ├── prisma/                        # DB service
│   │   ├── queue/                         # Step 3 (BullMQ)
│   │   │   ├── queue.module.ts
│   │   │   ├── transaction-processor.service.ts
│   │   │   ├── transaction-producer.service.ts
│   │   │   └── interfaces/queue.interfaces.ts
│   │   ├── scheduler/                     # Step 4 (Watchdog)
│   │   │   ├── scheduler.module.ts
│   │   │   ├── scheduler.controller.ts
│   │   │   └── transaction-scheduler.service.ts
│   │   ├── signature/                     # Ed25519 verification
│   │   └── transaction/                   # Step 1&2
│   │       ├── transaction.module.ts
│   │       ├── transaction.controller.ts
│   │       ├── transaction-manager.service.ts
│   │       ├── dto/
│   │       └── enums/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── test/
│   ├── e2e-integration.ts                 # Step 1&2 tests
│   ├── state-machine.test.ts              # Step 2 tests
│   ├── e2e-queue-flow.ts                  # Step 3 tests
│   ├── e2e-watchdog.ts                    # Step 4 tests
│   └── e2e-onchain-verification.ts        # Step 5 tests
└── ecosystem.config.cjs                   # PM2 config
```

## Deployment Status
- **Platform**: NestJS on Node.js (PM2 managed)
- **Status**: Development (시뮬레이션 모드)
- **Last Updated**: 2026-04-19
- **All Tests Passing**: 82/82
