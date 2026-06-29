# 🎨 Centro Scorecard Widget Component Library Spec v1.0

## 🎯 목적
본 라이브러리는 '시스템 구조적 결함 진단 점수(Scorecard)' 위젯의 모든 플랫폼별 (웹, 유튜브 End Screen, 인스타그램 Bio Link) 일관된 시각적/인터랙티브 표준을 정의합니다. 이 위젯은 사용자의 감정적 여정(문제 인식 $\to$ 원인 공포 $\to$ 해결책 희망)을 강제하는 핵심 게이트웨이 역할을 합니다.

## 🎨 디자인 시스템 가이드라인 (Design System Foundation)
**1. 컬러 팔레트 및 의미 부여:**
*   **Primary Blue (Centro Blue):** `#0A2E6C` (신뢰, 논리적 해결책). - *사용자가 목표하는 상태.*
*   **Accent Teal (Diagnosis Path):** `#4CAF50` (진단 과정, 증명). - *현재 시스템이 작동하고 있음을 보여주는 경로.*
*   **Warning Red (Chaos State):** `#D32F2F` (위험, 결함, 문제 인식). - *사용자가 처한 현재의 비효율적 상태.*
*   **Neutral Gray:** `#CCCCCC` (기본 배경/비활성 요소).

**2. 타이포그래피 (Typography):**
*   **폰트:** Pretendard [근거: sessions/2026-05-08T01-33/designer.md]
*   **H1/임팩트 텍스트:** Pretendard Bold, 최대 임팩트를 위해 대비(Contrast)를 극대화하여 사용.

## 💻 위젯 컴포넌트 정의 (The Widget Component: ScorecardGauge)
위젯은 하나의 '게이지(Gauge)' 형태의 컴포넌트로 통일하며, 세 가지 상태에 따라 시각적 변형을 가집니다.

### I. State Definition & Visual Specs

| 상태 | 값 범위 | 색상 코드 | 의미/UX 메시지 | 핵심 애니메이션 (Lottie/SVG) |
| :--- | :--- | :--- | :--- | :--- |
| **Red Zone** | 0 - 49점 | `#D32F2F` | **문제 인식 (Chaos):** 시스템 결함이 심각함을 경고. <br/>*메시지 예: "경고! 현재의 비효율성은 시스템적 문제입니다."* | **진동 및 노이즈:** 게이지가 불안정하게 진동(Jitter)하며, 배경에 붉은색 데이터 노이즈 필터가 적용됩니다. |
| **Yellow Zone** | 50 - 79점 | `#FFC107` | **원인 분석 (Diagnosis):** 문제를 인지하고 원인을 탐색하는 단계. <br/>*메시지 예: "진단 중... 근본적인 구조적 결함이 발견되었습니다."* | **스캔 및 포커싱:** `Accent Teal`의 스캐닝 라인이 게이지를 따라 느리게 이동하며, 데이터가 분석되는 듯한 그리드 패턴과 함께 '시스템 증명 로딩' 애니메이션을 보여줍니다. [근거: Self-RAG - 2026-05-08] |
| **Blue Zone** | 80 - 100점 | `#0A2E6C` | **해결책 제시 (Order):** 명확한 해결 로드맵을 제공. <br/>*메시지 예: "시스템 최적화가 가능합니다. 구조적 전환이 필요합니다."* | **안정화 및 수렴:** 게이지 바늘이 부드럽게 중앙(Blue Zone)으로 수렴하며, 주변 배경에 '논리'를 상징하는 직선적인 패턴이 나타나고, 해결책을 암시하는 상승형 아르페지오 사운드가 발생합니다. [근거: Self-RAG - 2026-05-08] |

### II. Platform별 구현 세부 지침 (Cross-Platform Implementation)

| 플랫폼 | 컨텍스트/위치 | 컴포넌트 활용 방식 | 추가 요구사항 및 유의점 |
| :--- | :--- | :--- | :--- |
| **1. 랜딩 페이지 (Web)** | Hero Section 또는 CTA 위젯 | SVG + React Component (`<ScorecardGauge value={score} />`) | - **상호작용:** 스크롤 위치(Scroll-triggered animation)에 따라 게이지 값이 동적으로 변화하는 효과를 구현합니다. <br/>- **폼 연동:** 폼 입력 직후, Validation Success/Failure 시 위젯의 색상을 즉각 반영하여 사용자 경험을 일관되게 유지해야 합니다. [근거: Self-RAG - 2026-05-08] |
| **2. 유튜브 End Screen (Video)** | 영상 마지막 7초 구간 (T+5s ~ T+7s) | Lottie Animation Asset + Overlaid Text CTA | - **애니메이션:** 반드시 Red $\to$ Yellow $\to$ Blue의 3단계 전환 시퀀스(Slow-Motion & Dramatic Transition)를 포함해야 합니다. <br/>- **CTA 구조:** 게이지 하단에 "자세히 진단하고 해결책 받기"라는 표준화된 버튼을 배치하며, 클릭은 다운로드 페이지로 강제 연결되어야 합니다. [근거: 지난 의사결정 로그 - 2026-05-13T14:31] |
| **3. 인스타그램 Bio Link (Mobile Web)** | 단일 랜딩 페이지/위젯 형태 | Mobile Optimized SVG Component | - **최적화:** 작은 모바일 화면에서도 게이지의 시각적 임팩트가 크게 손실되지 않도록, 색상 대비(Contrast)와 간결한 애니메이션에 집중합니다. <br/>- **후크 강화:** 위젯 상단에 "당신의 시스템은 몇 점인가요?" 같은 직접적인 질문을 배치하여 즉각적인 자기 진단을 유도해야 합니다. |

## 🚀 개발자 구현 가이드라인 (Developer Blueprint)
1.  **Atomic Design Principles 적용:** 위젯의 모든 요소(게이지 바, 바늘, 레벨별 배경 필터, 점수 텍스트)는 독립적인 컴포넌트로 분리되어야 합니다.
2.  **Props 기반 상태 관리:** `ScorecardGauge` 컴포넌트는 `value={number}`와 `platform="web"| "youtube" | "mobile"` 등의 Props를 받아서 내부 스타일과 애니메이션 로직을 결정해야 합니다.
3.  **Lottie/SVG 포맷 표준화:** 모든 움직이는 요소는 Lottie 또는 SVG 기반의 State-driven 벡터 컴포넌트로 제작되어야 하며, 원본 애셋은 `d:\Ai\KTOON_v1.0\Centro\` 폴더에 저장합니다.

---