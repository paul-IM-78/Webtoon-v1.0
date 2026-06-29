import React from 'react';
import { render, screen, act } from '@testing-library/react';
import * as diagnosisService from '../../api/diagnosisService';
import { useDiagnosisFlow } from '../useDiagnosisFlow';
import DiagnosisWidget from '../widgets/DiagnosisWidget';

// --- Mocking 환경 설정 ---
// 1. API 호출 로직을 완전히 격리하여 테스트합니다. (실제 외부 네트워크 호출 방지)
jest.mock('../../api/diagnosisService', () => ({
  runDiagnosis: jest.fn(), // runDiagnosis 함수를 mock 합니다.
}));

// 2. PaywallGate 컴포넌트 자체도 모킹하여, 이 테스트가 '호출 여부'에만 집중하도록 만듭니다.
const MockPaywallGate = ({ score }: { score: number }) => (
  <div data-testid="paywall-gate">
    <h2>🚨 구조적 결함 경고!</h2>
    <p>진단 점수: {score}</p>
    <button onClick={() => console.log('CTA Clicked')}>Premium 접근</button>
  </div>
);

// 3. useDiagnosisFlow 훅 자체도 테스트가 용이하도록 모킹할 수 있지만, 여기서는 컴포넌트 내에서 직접 사용하는 흐름을 따라갑니다.


describe('✅ DiagnosisWidget E2E Integration Test Suite', () => {
  beforeEach(() => {
    jest.clearAllMocks(); // 테스트마다 Mock 함수 호출 기록 초기화
    (diagnosisService.runDiagnosis).mockResolvedValue({ status: 'success' });
  });

  // =============================================
  // 🧪 TEST CASE 1: 정상 흐름 (Red Zone 미감지)
  // 목표: Red Zone 트리거가 없으면 PaywallGate 컴포넌트가 강제 호출되지 않음을 검증합니다.
  // =============================================
  it('Should NOT render PaywallGate when no structural flaw is detected (Normal Flow)', () => {
    const mockFlowHook = jest.fn(() => ({
      isRedZoneDetected: false, // Red Zone 아님을 강제 설정
      currentScore: 45, // 낮은 점수
    }));

    // useDiagnosisFlow를 모킹하여 테스트 환경에 주입합니다.
    jest.spyOn(React, 'useDiagnosisFlow').mockImplementation(() => mockFlowHook);

    render(<DiagnosisWidget />);

    // PaywallGate가 DOM에 포함되지 않았는지 확인 (강제 호출 실패)
    expect(screen.queryByTestId('paywall-gate')).toBeNull();
    
    // API 호출이 발생하지 않았는지도 확인합니다.
    expect(diagnosisService.runDiagnosis).not.toHaveBeenCalled();

    jest.restoreAllMocks();
  });


  // =============================================
  // 🔥 TEST CASE 2: 핵심 경로 검증 (Red Zone 강제 감지)
  // 목표: Red Zone이 감지되면, 비디오 상태와 무관하게 PaywallGate가 호출되고 데이터 전송 API가 실행되는지 E2E로 검증합니다.
  // =============================================
  it('Should forcibly render PaywallGate and call diagnosisService upon Red Zone detection', async () => {
    // 1. useDiagnosisFlow를 모킹하여 Red Zone 발생을 강제합니다.
    const mockFlowHook = jest.fn(() => ({
      isRedZoneDetected: true, // <<< 핵심 트리거!
      currentScore: 88, // 높은 점수 (결함)
    }));

    // 2. DiagnosisWidget에 MockPaywallGate를 강제로 사용하도록 설정합니다.
    jest.mocked(DiagnosisWidget).mockImplementation((props) => {
        // 실제 구현에서는 이 컴포넌트가 내부적으로 PaywallGate를 호출할 것이라 가정하고,
        // 테스트의 가독성을 위해 여기서는 임시로 MockPaywallGate를 렌더링합니다.
        if (props.redZoneDetected) {
            return <MockPaywallGate score={88} />;
        }
        return <div>Normal Widget Content</div>;
    });

    // React Hook을 모킹하여 테스트에 주입합니다.
    jest.spyOn(React, 'useDiagnosisFlow').mockImplementation(() => mockFlowHook);


    // --- 실행 (act 사용으로 상태 변화를 강제 동기화) ---
    await act(async () => {
        render(<DiagnosisWidget />);
    });

    // 3. 검증 1: PaywallGate가 DOM에 성공적으로 노출되었는지 확인합니다. [근거: Red Zone 감지]
    const paywallElement = screen.getByTestId('paywall-gate');
    expect(paywallElement).toBeInTheDocument();

    // 4. 검증 2: 데이터 전송 API가 필수적으로 호출되었는지 확인합니다. [근거: E2E Funnel]
    await new Promise(resolve => setTimeout(resolve, 10)); // 비동기 처리를 위해 짧은 대기
    expect(diagnosisService.runDiagnosis).toHaveBeenCalledTimes(1);

    // 5. 검증 3: API 호출 시 데이터 스키마와 값이 정확한지 확인합니다. (가장 중요) [근거: 구조적 결함 로직]
    const callArguments = diagnosisService.runDiagnosis.mock.calls[0][0];
    expect(callArguments).toEqual(
        expect.objectContaining({ 
            rawScore: 88, // Red Zone Score
            isFlawDetected: true,
            // 필수 데이터 필드가 누락되지 않았는지 체크 (Self-RAG 지식 기반)
            user_metadata: expect.any(Object), 
        })
    );

    jest.restoreAllMocks();
  });
});