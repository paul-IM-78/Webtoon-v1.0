# ✨ Centro: 핵심 애니메이션 시퀀스 통합 기술 사양서 (v2.0)

## 🎯 목표 및 범위
본 문서는 '시스템 구조적 결함'을 주제로 하는 모든 콘텐츠에 공통으로 적용될 **핵심 전환 구간(Transition State)**의 표준화된 애니메이션 로직과 에셋을 정의합니다. 이 시퀀스는 사용자의 문제 인식(Red Zone)에서 해결책 희망(Blue Zone)으로 진입하는 가장 중요한 게이트웨이입니다.

**[작업 환경]**
*   **사용 기술:** Lottie (JSON/SVG 기반), React/Vue 컴포넌트 구조, CSS-in-JS
*   **핵심 목표 지점:** T+5s $\sim$ T+7s 구간의 **'구조적 정렬(Structural Alignment)'** 시퀀스.

## ⚙️ 1. 애니메이션 플로우 및 타이밍 상세 정의 (Timeline & Flow)

| 시간대 (Timecode) | 단계 (State) | 핵심 액션 (Action) | 기술 로직/트리거 (Logic/Trigger) | 비주얼 목표 (Visual Goal) |
| :---: | :---: | :--- | :--- | :--- |
| **T+0s $\sim$ T+5s** | **[A] 진단 완료 직후** | 시스템 로딩 스피너가 사라짐. '진단 점수'가 최종적으로 화면에 배치됨. | `opacity: 1` (Smooth Fade In). 배경 그리드 패턴 활성화 시작. | 문제점(Chaos)의 파편들이 떠다니는 상태 유지. |
| **T+5s** | **[B] 구조적 정렬 시작 (Trigger)** | 모든 데이터 포인트가 강한 자기장처럼 끌리기 시작함. | `Animation Trigger: 'ALIGN_START'`. 전역 스케일(Scale) 및 회전(Rotate) 속도 급감 (`EaseOutQuad`). | 무작위성이 걷히고, 패턴을 찾기 위한 움직임 발생. (Slow Motion Start) |
| **T+5s $\sim$ T+7s** | **[C] 구조적 정렬/변환 (Critical)** | 파편들이 논리적인 노드와 화살표(Flowchart)로 재배열됨. **(가장 중요)** | `Animation Trigger: 'TRANSITION_COMPLETE'`. 각 노드는 목표 좌표(`Target Coordinates`)를 향해 이동하며, 연결선은 Bézier 곡선을 따라 직선화되어야 함. | 혼란스러운 요소 $\to$ 직관적인 논리적 흐름 (Aha! Moment). **(Accent Teal 필터 필수)** |
| **T+7s $\sim$ T+15s** | **[D] 해설 및 결론 제시** | 정렬된 구조도가 배경으로 남아있으며, 핵심 메시지가 팝업됨. | `Fade In / Zoom Out`: 강조할 키워드(예: 자동화)가 순차적으로 등장하며 시선 집중 유도. | 명확한 해결책(Order)과 다음 단계로의 안내 (CTA). |

## 💻 2. 기술적 구현 사양 (Technical Specification Sheet)

### A. Core Component: `StructuralAlignmentAnimator`
이 컴포넌트는 Lottie 애니메이션 파일을 직접 로드하는 방식보다, **React/Vue State 관리 기반으로 좌표와 속도를 JS로 제어**하여 구현해야 합니다.

1.  **데이터 구조:** 모든 데이터 파편은 `{ id: string, initialPos: [x, y], targetPos: [x, y], type: 'noise' | 'node' }` 형태로 정의되어야 합니다.
2.  **CSS 로직 (Transition State):**
    *   **전환 효과:** `transform: translate(...) scale(...) rotate(...)`를 조합하여 사용합니다.
    *   **시간 흐름 시각화:** 일반적인 CSS transition으로는 복잡한 흐름(Flow)을 구현할 수 없으므로, **SVG path나 Canvas API**를 사용하여 동적으로 연결선을 그리는 것이 필수입니다. (Lottie는 움직이는 오브젝트에 적합하나, '관계' 자체의 변화에는 한계가 있음).
    *   **속도 제어:** T+5s $\sim$ T+7s 구간에서는 `cubic-bezier(0.68, -0.55, 0.265, 1.55)`와 같은 **오버슈팅(Overshooting)** 효과를 주어 드라마틱한 '끌림'을 연출합니다.

### B. Asset Specification (에셋 목록 및 규격)
모든 에셋은 벡터 기반으로 제공되어야 합니다.

| 에셋명 | 용도 | 파일 포맷 | 상세 스펙 | 메모/비고 |
| :--- | :--- | :--- | :--- | :--- |
| **`Asset_DataFragment`** | 무질서 데이터 파편 | Lottie (JSON) / SVG | 12pt ~ 24pt 크기, 기본 도형(사각형/점). 색상: `#FFC9D5` (Warning Red) 계열. | 애니메이션 시 각도와 스케일이 랜덤해야 함. |
| **`Asset_ConnectionLine`** | 연결 흐름선 (Chaos $\to$ Order) | SVG Path / Lottie | *Chaos:* 점선, `stroke-dasharray` 활용. *Order:* 단색 실선 (`Centro Blue`), 두께 4px. | 연결의 시작점과 끝점에서 미세한 빛 입자(`Particle Burst`) 애니메이션 필수. |
| **`Asset_FlowNode`** | 구조적 노드 (해결책) | SVG / Lottie | `Centro Blue` 배경, 흰색 아이콘. 크기: 80x80px 표준화. | 이 노드가 '데이터가 포획되는 지점'으로 정의됨. |
| **`Asset_BackgroundGrid`** | 그리드 패턴 | SVG / Background Image | 미세한 점선 그리드 (Opacity 5%). 배경 전체에 걸쳐 지속적으로 활성화되어야 함. | `Accent Teal` 빛의 필터를 통해 강조될 때 가장 효과적임. |

## 🎨 3. 에셋 활용 및 개발자 가이드라인 요약
1.  **컴포넌트 재사용성:** 위 정의된 모든 컴포넌트(DataFragment, ConnectionLine, FlowNode)는 단일화된 스타일 시스템을 따릅니다. (예: `Centro-Blue`, `Warning-Red`, `Accent-Teal`).
2.  **상태 변화 로직:** 개발자는 애니메이션의 진행 정도를 **퍼센티지(%)**로 관리해야 합니다. 예를 들어, T+5s 시점은 'Progress 0%'에서 시작하여 T+7s에 'Progress 100%'가 되는 식입니다.
3.  **QA 체크리스트 (필수 확인 항목):**
    *   [ ] T+5s 전환 애니메이션의 슬로우 모션 구간이 충분히 드라마틱한지 (느림/강함).
    *   [ ] `Accent Teal` 색상의 빛 필터 효과가 전체적으로 일관성 있게 적용되는지.
    *   [ ] 에러 메시지와 정상 로딩 시퀀스 간의 톤앤매너(Tone & Manner)가 충돌하지 않는지 확인 (사용자 경험 최우선).

---