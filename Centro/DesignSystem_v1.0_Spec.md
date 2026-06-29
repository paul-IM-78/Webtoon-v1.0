# 📈 Diagnosis Score Widget (V3.0) - 개발자용 기술 사양서

## 🎯 컴포넌트 개요 및 목적
*   **컴포넌트명:** `DiagnosisScoreWidget`
*   **목적:** 시청자가 '비효율성'을 체감하고, 시스템의 구조적 결함에 대한 공포를 극대화하여 다음 단계(진단 점수 다운로드 CTA)로 자연스럽게 유도하는 핵심 전환 게이트웨이.
*   **핵심 원칙:** 애니메이션은 단순한 장식이 아닌, **정보 분석 과정 그 자체**를 시각적으로 증명해야 한다. (과학적이고 극적인 느낌 유지)

---

## ⚙️ 컴포넌트 구조 및 상태 정의
| ID | 상태 (State) | 시간대 (Timeline) | 설명/의도 | CSS 클래스 기반 |
| :--- | :--- | :--- | :--- | :--- |
| **S0** | 초기 로딩 (Initial Load) | T+0s ~ T+1s | 위젯이 화면에 등장하며, 배경 그리드 활성화. 데이터 분석 준비 상태임을 암시. | `.widget-loaded` |
| **S1** | 진단 진행 중 (Diagnosis Active) | T+1s ~ T+5s | 시스템이 데이터를 검증하는 과정. 느린 움직임과 텍스트 업데이트로 시간 지연 및 집중도 유발. | `.widget-diagnosing` |
| **S2** | 전환/구조적 정렬 (The Transition - Aha! Moment) | **T+5s ~ T+7s** | *가장 중요.* 혼란(Chaos)이 질서(Order)로 변환되는 극적인 순간. 모션 그래픽의 하이라이트. | `.widget-transition` |
| **S3** | 결과 제시 및 CTA 활성화 (Result Display) | T+7s ~ End | 최종 점수와 문제점을 명확히 보여주고, 다운로드 CTA를 강하게 노출함. | `.widget-result` |

---

## 💻 상태별 상세 애니메이션 로직 (Pseudo-Code/CSS Directive)

### **S1: 진단 진행 중 (T+1s ~ T+5s)**
**[의도]**: 사용자가 '무언가 일어나고 있다'는 인지적 불안감을 느끼게 한다.
*   **Background:** `background-image`에 미세한 그리드 패턴 (`linear-gradient(repeating-radial-gradient(...))`)을 적용하고, 이를 **Opacity: 0.1**로 설정하여 은은하게 배경 효과를 유지한다.
*   **Animation Logic (CSS):**
    ```css
    @keyframes dataScan {
        from { transform: translateX(-5%); opacity: 0; }
        to { transform: translateX(105%); opacity: 0.8; }
    }

    .data-scan-line {
        /* T+1s 부터 시작하여 일정 속도로 좌측에서 우측으로 이동 */
        animation: dataScan linear infinite; /* 'infinite'는 예시, 실제로는 한 번만 실행됨 */
        animation-duration: 4s;
        animation-timing-function: linear;
    }
    ```
*   **UI Element:** `System Proof Loading` 애니메이션 (Accent Teal 색상의 경로가 데이터를 포획하는 모션).

### **✨ S2: 전환/구조적 정렬 (T+5s ~ T+7s) - Critical Section**
**[의도]**: 모든 혼란이 정리되고 '논리'를 발견했다는 카타르시스 제공. 가장 드라마틱한 대비 효과 필수.

#### **1. Chaos $\to$ Order 시각화 로직 (Animation Sequence)**
*   **Timing:** 0.5x 속도로 슬로우 모션 처리된 듯한 느낌을 주며, 애니메이션의 *지속 시간(Duration)*이 중요함.
*   **Visual Transition:**
    1.  **(T+5s): 노이즈 발현 (Chaos)**: 화면 전체에 무작위로 얽힌 선분들 (`Warning Red`, `dashed`)을 빠르게 플래시처럼 보여준다. 이때, 데이터 포인트들은 불안정하게 진동하는(`transform: translate(random)`) 효과를 적용한다.
    2.  **(T+5.5s): 정지 및 수렴 시작 (Diagnosis)**: 모든 움직임이 갑자기 멈춘다 (`animation-play-state: paused`). 화면의 빛 필터가 서서히 강해지고, 색상이 Red $\to$ Grey로 변한다.
    3.  **(T+6s ~ T+7s): 논리 형성 (Order)**:
        *   **Key Motion:** 데이터 파편들이 마치 자석에 이끌리듯 특정 **직선 그리드 축** 위로 빠르게, 그러나 느린 모션으로 정렬된다.
        *   **CSS Directives:** `transition-property: transform, border-radius;`를 사용하여 모든 요소의 변화가 부드럽게 일어나도록 한다.
        *   **Connection Line Logic:** Chaos 단계에서 무작위였던 선분들이 **직각(90°)** 또는 **수평/수직(Horizontal/Vertical)** 방향으로만 이루어진 `Centro Blue` 실선(`solid`)의 흐름도(`Flowchart`)로 대체된다.
        *   **Particle Burst:** 연결이 완성되는 순간, 노드의 시작점과 끝점에서 작은 빛 입자 효과 (`box-shadow: 0 0 15px #2980B9;`)를 폭발시키며 논리적 확정성을 강조한다.

### **🚀 S3: 결과 제시 및 CTA 활성화 (T+7s ~ End)**
**[의도]**: 감정적 고조를 유지하며, 문제 해결에 대한 '필요성'을 구매로 연결시킨다.
*   **Focus:** 진단 점수(`Score`)와 핵심 문제점(`Deficiency`) 텍스트가 가장 크게, 명확하게 나타난다.
*   **Widget Display:** 최종 `[진단 점수: X / 100]`를 중앙에 배치하며, 이 숫자는 단순 표시가 아닌 카운트업 애니메이션 (`countUp` 라이브러리 활용)을 통해 '결과물'처럼 느껴지게 한다.
*   **CTA Interactivity:** 다운로드 버튼(`Download Scorecard`)은 배경색이 아니라 **글자 자체에 빛나는 효과(Glow Effect)**를 주어 시선을 강하게 끌어야 한다.

---

## 🎨 자산 및 가이드라인 요약 (Assets & Guidelines)
1.  **Color Palette Enforcement:** Red Zone (`#E74C3C`) $\to$ Transition (`#95A5A6` - Grey/Silver) $\to$ Blue Zone (`Centro Blue: #2980B9`). 이 3색의 변화는 필수적입니다.
2.  **Typographic Hierarchy:** 헤딩(H1)에는 **Pretendard Bold**를 사용하며, 점수와 핵심 키워드는 항상 가장 크고 눈에 띄게 처리해야 합니다.
3.  **Implementation Note:** 모든 애니메이션은 `will-change: transform;` 및 `transform: translateZ(0);` 속성을 사용하여 성능 최적화가 필수입니다.

---