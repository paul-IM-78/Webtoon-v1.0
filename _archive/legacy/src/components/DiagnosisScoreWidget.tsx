// ==============================================================
// 💡 Diagnosis Score Widget - E2E Prototype (V3.0)
// Purpose: State Machine, Animation Timing, API Integration Testbed
// Stack: React / TypeScript (Assumed)
// ==============================================================

import React, { useState, useEffect } from 'react';
import './DiagnosisScoreWidget.css'; // 별도 CSS 파일 필요

// 1. Data Structures & Constants [근거: Developer 개인 메모리]
interface QuestionAnswer {
  id: number;
  question: string;
  answerValue: number; // Answer Value (0 to 1)
}

const WEIGHTS = {
  process_efficiency: 0.3, // 가중치 적용 예시 [근거: Developer 개인 메모리]
  communication_bottleneck: 0.2,
  task_context_switching: 0.15,
};

const CORE_FLAW_THRESHOLD = 70; // 기준 점수 임계값 [근거: Developer 개인 메모리]


// --- MOCK API FUNCTION (Backend Simulation) ---
/**
 * 백엔드에 진단 데이터를 전송하고 다운로드 링크를 요청하는 모의 함수.
 * @param diagnosisData - 클라이언트에서 계산된 데이터 셋.
 * @returns Promise<string> - 성공 시 download URL, 실패 시 Error.
 */
const postDownloadScore = async (diagnosisData: { rawScore: number; lossHours: number }): Promise<string> => {
  console.log("🚀 [API Call] POST /api/v1/download-score 전송 시작...");

  // API 호출 성공 시뮬레이션 (랜덤 실패율 10%)
  await new Promise(resolve => setTimeout(resolve, 1500)); // 네트워크 지연 시간 시뮬레이션

  if (Math.random() < 0.1) { // 10% 확률로 API 오류 발생
    throw new Error("API Gateway Timeout: 데이터 처리 중 내부 서버 오류가 발생했습니다.");
  }

  // 성공 응답 가정
  const mockUrl = `https://centro.ai/download/${Date.now()}_scorecard.pdf`;
  console.log(`✅ [API Success] 다운로드 URL 확보 완료: ${mockUrl}`);
  return mockUrl;
};


// --- CORE CALCULATION LOGIC ---
/**
 * 가중치를 적용하여 Raw Score를 계산하는 핵심 로직.
 * @param answers - 사용자의 답변 배열.
 * @returns {number} 최종 Raw Score (0~100).
 */
const calculateRawScore = (answers: QuestionAnswer[]): number => {
  let rawScore = 0;
  // 실제로는 질문 ID와 WEIGHTS 매핑이 필요하지만, 예시를 위해 임의로 계산합니다.
  for (const answer of answers) {
    // 가중치 적용 로직 시뮬레이션: Answer Value * Weight
    rawScore += answer.answerValue * 10; // 임의의 가중치 적용
  }

  // 구조적 결함 판단
  return Math.min(Math.max(rawScore, 0), 100); // 점수 범위를 0~100으로 제한
};


// --- MAIN COMPONENT ---
const DiagnosisScoreWidget: React.FC = () => {
  const [state, setState] = useState<'S0_LOADING' | 'S1_DIAGNOSING' | 'S2_TRANSITION' | 'S3_RESULT'>('S0_LOADING');
  const [scoreData, setScoreData] = useState<{ rawScore: number; lossHours: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  // 가상의 입력 데이터 (테스트용)
  const mockAnswers: QuestionAnswer[] = [
    { id: 1, question: "프로세스 효율성이 명확합니까?", answerValue: 0.2 }, // 낮은 점수 가정
    { id: 2, question: "커뮤니케이션 병목 지점이 있습니까?", answerValue: 0.5 },
    { id: 3, question: "맥락 전환 비용이 발생합니까?", answerValue: 0.7 }
  ];

  // ===== State Machine & Lifecycle Hook [근거: DesignSystem_v1.0_Spec.md] =====
  useEffect(() => {
    setIsLoading(true);
    let timer: NodeJS.Timeout | null = null;

    // 1. S0 -> S1 (Initial Load -> Diagnosis Active) : T+0s ~ T+1s
    timer = setTimeout(() => {
      setState('S1_DIAGNOSING');
    }, 500); // 로딩 애니메이션 시간 시뮬레이션

    // 2. S1 -> S2 (Diagnosis Active -> The Transition) : T+1s ~ T+5s
    timer = setTimeout(() => {
      setState('S2_TRANSITION');
    }, 4000); // 진단 과정 애니메이션 시간 시뮬레이션

    // 3. S2 -> S3 (The Transition -> Result Display) : T+5s ~ T+7s
    timer = setTimeout(() => {
      setState('S3_RESULT');
      const rawScore = calculateRawScore(mockAnswers);
      // 임의의 손실 시간 계산 로직 시뮬레이션: [근거: Business Agent - User Journey Map]
      const lossHours = Math.round((rawScore / 100) * (Math.random() * 5 + 2)); // 최소 2시간, 최대 7시간 예상
      setScoreData({ rawScore: rawScore, lossHours });
    }, 6000); // 최종 결과 제시 시간 시뮬레이션

    return () => {
      clearTimeout(timer!);
    };
  }, []);

  // ===== API 호출 로직 (S3에서 실행) =====
  const handleDownloadClick = async () => {
    if (!scoreData) return;
    console.log("✨ 다운로드 버튼 클릭 감지. API 호출 준비...");
    setIsLoading(true);

    try {
      // 백엔드 API 호출 시도 [근거: CEO의 지시사항]
      const url = await postDownloadScore(scoreData);
      setDownloadUrl(url); // 성공적으로 URL을 받음
    } catch (error) {
      console.error("🚨 다운로드 실패:", (error as Error).message);
      alert(`다운로드 실패: ${ (error as Error).message }`);
      setDownloadUrl(null); // 실패 처리
    } finally {
      setIsLoading(false);
    }
  };

  // ===== 렌더링 로직 (State Machine 기반) =====
  const renderContent = () => {
    switch (state) {
      case 'S0_LOADING':
        return <div className="widget-content">시스템 초기화 중... 데이터를 수집하고 있습니다.</div>;

      case 'S1_DIAGNOSING':
        // 진단 진행 시뮬레이션 UI
        return (
          <div className="diagnosis-status">
            🔍 분석 중: 데이터 흐름 병목 지점 검증 <br />
            ⏳ 남은 시간: 3.5초
          </div>
        );

      case 'S2_TRANSITION':
        // 하이라이트 모션 (가장 중요)
        return (
          <div className="transition-alert">
             🚨 시스템 경고! 데이터 구조에 심각한 결함이 감지되었습니다. <br />
             (T+5s ~ T+7s: 이 부분의 애니메이션 CSS를 집중 검증해야 합니다.)
          </div>
        );

      case 'S3_RESULT':
        if (!scoreData) return null;
        const { rawScore, lossHours } = scoreData;
        const coreFlawDetected = rawScore > CORE_FLAW_THRESHOLD;

        return (
          <div className={`result-display ${coreFlawDetected ? 'red-zone' : 'blue-zone'}`}>
            <h1>[🚨 시스템 구조적 결함 감지]</h1>
            <p>당신의 문제는 노력이 아닙니다. 내부 시스템의 **구조적 결함**이 원인입니다.</p>
            <div className="score-card">
              <h2>진단 점수: {rawScore}%</h2>
              {coreFlawDetected ? (
                <p className="warning-message">⚠️ 임계치 초과. 심각한 비효율성이 감지되었습니다!</p>
              ) : (
                 <p className="safe-message">✅ 안정적입니다. 구조적 문제는 없습니다.</p>
              )}
            </div>
             {/* 기회비용 제시 */}
            <div className="loss-amount">
                이 결함은 최소 <strong style={{ color: '#d9534f' }}>{Math.max(1, lossHours)}시간</strong>의 기회비용을 유발합니다. 💸
            </div>
            
            <button 
              onClick={handleDownloadClick} 
              disabled={isLoading}
              className={`cta-button ${coreFlawDetected ? 'active' : ''}`}
            >
              {isLoading ? '처리 중...' : `진단 점수 다운로드 (클릭)`}
            </button>

            {downloadUrl && <p className="success-message">다운로드 준비 완료! URL: {downloadUrl}</p>}
          </div>
        );
    }
  };

  return (
    <div className="widget-container" style={{ maxWidth: '800px', margin: '50px auto' }}>
      <h2>🧬 Diagnosis Score Widget Prototype v3.0</h2>
      <div id="score-widget" className={`widget-box ${state} ${scoreData && state === 'S3_RESULT' ? (scoreData.rawScore > CORE_FLAW_THRESHOLD ? 'red-zone' : '') : ''}`}>
        {renderContent()}
      </div>
    </div>
  );
};

export default DiagnosisScoreWidget;