# K-TOON 운영 DB 마이그레이션 전략

최종 업데이트: 2026-05-14

## 1. 결정 사항

운영 DB에는 `prisma db push`를 사용하지 않는다.

- 개발 환경: `npm run db:migrate:dev`
- 스테이징/운영 환경: `npm run db:migrate:deploy`
- 배포 전 상태 확인: `npm run db:migrate:status`
- Prisma Client 생성: `npm run db:generate`
- 개발용 seed: `npm run db:seed`

현재 `prisma/schema.prisma` 전체 상태는 `prisma/migrations/20260514020000_initial_schema/migration.sql` 초기 migration으로 고정했다.

Prisma가 migration diff와 `migrate dev`를 안정적으로 수행하려면 개발/CI 환경에 `SHADOW_DATABASE_URL`을 별도로 둔다. shadow database는 Prisma가 임시 검증용으로 사용하는 DB이므로 운영 DB와 절대 같은 URL을 사용하지 않는다.

## 2. 환경별 절차

### 로컬 개발

스키마를 변경한 개발자는 아래 순서로 새 migration을 만든다.

```powershell
docker compose up -d
docker exec ktoon-postgres createdb -U ktoon_admin ktoon_shadow
npm run db:migrate:dev -- --name change_name
npm run db:generate
npm run build -w apps/backend
npm test -w apps/backend
```

`ktoon_shadow`가 이미 있으면 `createdb`는 실패할 수 있다. 이 경우 DB가 존재하는지만 확인하고 다음 단계로 진행한다.

`change_name`은 `add_wallet_auth_nonce`, `add_settlement_payouts`처럼 변경 의도가 드러나는 snake_case를 사용한다.

### 스테이징

```powershell
npm run db:migrate:status
npm run db:migrate:deploy
npm run db:generate
npm run build -w apps/backend
```

스테이징에서는 seed를 자동 실행하지 않는다. 필요한 데이터는 별도 운영자 절차로 투입한다.

### 운영

운영 배포 순서:

```powershell
npm run db:migrate:status
npm run db:migrate:deploy
npm run db:generate
npm run build
```

운영에서는 `db push`, `migrate dev`, `migrate reset`을 실행하지 않는다.

## 3. PR/배포 체크리스트

- `prisma/schema.prisma`가 변경되었다면 `prisma/migrations/*/migration.sql`도 함께 포함한다.
- migration 검증 환경에는 `SHADOW_DATABASE_URL`이 운영 DB와 별도 DB로 설정되어 있어야 한다.
- migration 이름이 변경 의도를 설명하는지 확인한다.
- destructive SQL이 있는 경우 rollback/backup 계획을 문서화한다.
- `npm run db:migrate:status` 결과가 운영 DB와 충돌하지 않는지 확인한다.
- `npm run build -w apps/backend`와 `npm test -w apps/backend`를 통과해야 한다.
- seed 변경은 운영 migration과 분리한다.

## 4. 기존 DB를 운영 migration 체계에 편입하는 방법

운영 또는 스테이징 DB가 이미 `db push`로 현재 schema와 동일하게 만들어져 있다면, 초기 migration을 다시 실행하면 충돌할 수 있다. 이 경우 한 번만 baseline 처리한다.

```powershell
npx prisma migrate resolve --applied 20260514020000_initial_schema
npm run db:migrate:status
```

새 빈 DB라면 baseline 처리 없이 아래 명령으로 전체 schema를 생성한다.

```powershell
npm run db:migrate:deploy
```

## 5. 금지 명령

운영에서 금지:

- `npx prisma db push`
- `npx prisma migrate dev`
- `npx prisma migrate reset`
- `npx prisma db seed`

예외가 필요하면 배포 담당자가 백업, 영향 범위, 복구 계획을 먼저 승인해야 한다.

## 6. 장애 대응

마이그레이션 실패 시:

1. 애플리케이션 배포를 중단한다.
2. `npm run db:migrate:status`로 실패 migration을 확인한다.
3. DB 백업/스냅샷을 확인한다.
4. 부분 적용된 SQL이 있는지 DB에서 확인한다.
5. Prisma의 `migrate resolve`는 실제 DB 상태와 SQL 적용 여부를 확인한 뒤에만 사용한다.

운영 hotfix가 DB에 직접 적용된 경우:

```powershell
npx prisma migrate diff --from-migrations prisma/migrations --to-config-datasource --script
```

diff 결과를 새 migration으로 정리한 뒤 다음 배포에 포함한다.
