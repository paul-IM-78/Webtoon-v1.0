# Legacy Archive

작성일: 2026-06-29

이번 정리는 K-TOON 글로벌 웹툰 플랫폼 모노레포의 루트를 `apps/`, `prisma/`, `scripts/`, `docs/`, `infra/` 중심으로 단순화하기 위해 진행했다. 파일은 삭제하지 않고 `_archive/legacy/` 아래로 이동했다.

## 이동한 파일/폴더

| 원래 위치 | 이동 위치 | 이동 사유 |
| --- | --- | --- |
| `Centro/` | `_archive/legacy/Centro/` | Centro Diagnosis/Scorecard 위젯 사양 문서로, K-TOON 웹툰 플랫폼 기능과 직접 연결되지 않음 |
| `design/` | `_archive/legacy/design/` | Centro 모션/진단 위젯 설계 문서로, 현재 K-TOON 앱/백엔드/운영 문서와 분리 필요 |
| `sessions/` | `_archive/legacy/sessions/` | Centro 영상/랜딩/애니메이션 기획 문서로, K-TOON 플랫폼 개발 루트에서 제외 |
| `frontend/` | `_archive/legacy/frontend/` | `apps/frontend`와 별개의 단일 DiagnosisWidget 프로토타입 흔적 |
| `src/` | `_archive/legacy/src/` | Scorecard/Diagnosis/Funnel 프로토타입 코드로, 현재 K-TOON workspaces 빌드 대상이 아님 |
| `__tests__/` | `_archive/legacy/__tests__/` | 루트 ScoreWidget 프로토타입 테스트로, 현재 K-TOON Jest/workspace 테스트와 분리 |
| `tests/` | `_archive/legacy/tests/` | Python Diagnosis API 시뮬레이션 테스트로, 현재 K-TOON API 테스트와 불일치 |
| `test_specs/` | `_archive/legacy/test_specs/` | Diagnosis e2e 테스트 초안으로, 현재 K-TOON API와 불일치 |
| `scripts/main_content_script_v1.md` | `_archive/legacy/scripts/main_content_script_v1.md` | Centro 콘텐츠 스크립트 초안으로, 현재 K-TOON 운영/검증 스크립트가 아님 |
| `loss_simulator_mvp.html` | `_archive/legacy/loss_simulator_mvp.html` | 독립 손실 시뮬레이터 MVP로, K-TOON 웹툰 플랫폼 루트와 직접 관련 없음 |
| `openapi_spec.yaml` | `_archive/legacy/openapi_spec.old.yaml` | Scorecard Diagnosis API 문서이며 현재 K-TOON API 스펙과 불일치 |
| `web3-tx-manager-step5-complete.tar.gz` | `_archive/legacy/web3-tx-manager-step5-complete.tar.gz` | 현재 소스 트리와 별도의 과거 압축 스냅샷으로, 루트 개발 파일에서 제외 |
| `*.log` 루트 로그 파일 | `_archive/legacy/logs/` | 실행 로그 산출물로, 현재 개발 루트에 필요하지 않음 |

## 유지한 주요 루트 항목

- `apps/`: K-TOON frontend/backend workspace
- `prisma/`: K-TOON DB schema, migrations, seed
- `scripts/`: K-TOON 로컬 DB, smoke, Solana, Stripe 리허설 스크립트
- `docs/`: K-TOON 운영/마이그레이션/리허설/릴리스 문서
- `infra/`: K-TOON AWS 인프라 초안
- `FEATURE_PROMPTS.md`, `ROADMAP_REMAINING.md`, `PROJECT_STATUS_PRIORITIES_2026-05-13.md`: K-TOON 기능/상태 문서
- `openapi_spec.yaml`은 유지하지 않고 legacy로 이동했다. 현재 K-TOON API 스펙이 필요하면 백엔드 controller 기준으로 새 문서를 생성해야 한다.

## 참조 경로 확인

- 루트 `package.json` scripts는 이동된 legacy 파일을 참조하지 않는다.
- `apps/*`, `prisma`, K-TOON 운영 문서에서 `Centro/`, `loss_simulator_mvp.html`, `openapi_spec.yaml`, 루트 `src/` 프로토타입을 런타임 import로 참조하지 않는다.
- `docs/RELEASE_READINESS_CHECKLIST_2026-05-19.md`의 루트 `src/` 관련 설명은 `_archive/legacy/src/` 격리 완료 상태로 수정했다.

