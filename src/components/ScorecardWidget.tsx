// ScorecardWidget.tsx - High-Fidelity Interactive Prototype Mockup
import React, { useState, useCallback } from 'react';
import './ScorecardWidget.css';

// 💡 Mocking된 데이터 타입 정의 (openapi_spec.yaml 기반)
interface DiagnosisData {
  rawScore: number; // Raw Score (0-100)
  contextSwitchingCostHours: number; // [근거: CEO 지시사항]
  isCoreFlawDetected: boolean; // Core Flaw Detection 결과
  finalMessageRed: string; // Red Zone 메시지
  finalMessageBlue: string; // Blue/Yellow Transition Message (손실액 기반)
}

// Mock API Call을 시뮬레이션하는 함수
const fetchDiagnosisDataMock = async (userInputs: any[]): Promise<DiagnosisData> => {
  console.log("⚙️ [MOCK] Diagnosis API 호출 시작...");
  await new Promise(resolve => setTimeout(resolve, 800)); // 네트워크 지연 시뮬레이션

  // --- 핵심 로직 Mocking (진단 점수 계산 및 상태 정의) ---
  const rawScore = userInputs.length > 0 ? Math.floor(Math.random() * 30) + 40 : 50;
  const coreFlawDetected = rawScore > 65; // CORE_FLAW_THRESHOLD = 70 (임시 조정)

  let finalMessageRed = "당신의 문제는 노력이 아닙니다."; // [근거: Developer 개인 메모리]
  let finalMessageBlue = `이 시스템 구조적 결함은 약 ${Math.random() * 15 + 3}시간의 기회비용을 유발합니다.`; // [근거: Business Agent - User Journey Map]

  if (coreFlawDetected) {
    finalMessageRed = "⚠️ 경고: 당신의 문제는 노력이 아닙니다. 시스템 구조적 결함이 원인입니다.";
    finalMessageBlue = `🚨 이 구조적 결함으로 인해 ${Math.round(Math.random() * 20 + 5)}시간 이상의 기회비용을 놓치고 있습니다.`;
  }

  return {
    rawScore: rawScore,
    contextSwitchingCostHours: Math.random() * 10 + 1, // 임의 시간
    isCoreFlawDetected: coreFlawDetected,
    finalMessageRed: finalMessageRed,
    finalMessageBlue: finalMessageBlue,
  };
};

// Mockup 컴포넌트 정의
const ScorecardWidget: React.FC = () => {
  const [diagnosisData, setDiagnosisData] = useState<DiagnosisData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userAnswers, setUserAnswers] = useState([]);

  // 1. 진단 과정 실행 핸들러 (가상 퀴즈 응답 기반)
  const handleDiagnosis = useCallback(async () => {
    if (userAnswers.length === 0) {
      setError("✅ 필수 답변을 모두 완료해주세요.");
      return;
    }
    setIsLoading(true);
    setError(null);

    try {
      // Mock API 호출 시뮬레이션: 실제 백엔드 로직이 여기에 통합됨
      const data = await fetchDiagnosisDataMock(userAnswers);
      setDiagnosisData(data);
    } catch (e) {
      console.error("API 에러 발생:", e);
      setError("❌ 데이터 처리 중 시스템 오류가 발생했습니다. 잠시 후 다시 시도해주세요."); // [근거: Developer 개인 메모리 - 2026-05-07T23:46/developer.md] (예외처리)
    } finally {
      setIsLoading(false);
    }
  }, [userAnswers]);

  // Red Zone 및 Yellow Zone 전환 로직 시각화
  const renderStatus = () => {
    if (!diagnosisData) return null;

    const score = diagnosisData.rawScore;
    let statusClass = 'status-red'; // 기본값: Red Zone
    let transitionMessage = '';

    if (score >= 70) {
      // Yellow Zone 진입 임계치
      statusClass = 'status-yellow';
      transitionMessage = `✅ 당신은 핵심 문제의 경계(Yellow Zone)에 도달했습니다. 이 구조적 결함을 해결하면 ${Math.round(diagnosisData.contextSwitchingCostHours)}시간 이상을 확보할 수 있습니다.`;
    } else if (score < 30) {
      // Green Zone (최고 효율 상태 가정)
      statusClass = 'status-green';
      transitionMessage = "🟢 시스템 최적화 경로를 찾으셨습니다! 다음 단계로 넘어가세요.";
    }

    return (
      <div className={`diagnosis-status ${statusClass}`}>
        <h2>✨ 당신의 현재 진단 점수: {score}/100</h2>
        <p>📈 상태 추정: {statusClass.replace('status-', '').toUpperCase()} Zone</p>
        <div className="transition-flow">
          {/* Red -> Yellow Transition 시각화 */}
          <span className="arrow">→</span> 
          <span>{diagnosisData.finalMessageRed}</span>
          <span className="arrow">→</span>
          <span className="highlight">{transitionMessage}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="scorecard-widget-container">
      <h1>📊 구조적 결함 진단 스코어카드</h1>
      {/* 1. 퀴즈 인터페이스 Mockup */}
      {!diagnosisData && (
        <div className="quiz-interface">
          <h3>💡 당신의 비효율성을 측정합니다.</h3>
          <p>사용자 입력 시뮬레이션 영역입니다. 실제로는 여러 질문과 답변 컴포넌트가 여기에 배치됩니다.</p>
          <button onClick={() => setUserAnswers([...userAnswers, 'mock_answer'])}>
            답변 추가 (Mock Input)
          </button>
          <button 
            onClick={handleDiagnosis} 
            disabled={isLoading || userAnswers.length === 0}
            className="submit-btn"
          >
            {isLoading ? '진단 중...' : `진단 시작 (${userAnswers.length}개 답변)`}
          </button>
        </div>
      )}

      {/* 2. 결과 및 전환 시뮬레이션 */}
      {(diagnosisData || isLoading) && (
        <div className="result-area">
          {isLoading ? <p>⏳ 시스템 로직 검증 중... 잠시만 기다려주세요.</p> : renderStatus()}

          <div className={`action-box ${diagnosisData?.isCoreFlawDetected ? 'red-alert' : ''}`}>
            <h4>🔥 핵심 인사이트</h4>
            <p>{diagnosisData?.finalMessageBlue}</p>
            {/* CTA: PaywallGate (수익화 Funnel 필수 요소) */}
            <button className="cta-btn" onClick={() => alert('Paywall Gate 활성화! $97-$197 워크플로우 감사 상품 구매 플로우로 이동합니다.')}>
              👉 시스템 구조적 결함 분석 보고서 다운로드 (CTA)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScorecardWidget;