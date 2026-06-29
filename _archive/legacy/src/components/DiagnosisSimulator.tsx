import React, { useState, useMemo } from 'react';

// --- [Self-RAG 정의된 타입] -----------------------------------------
interface DiagnosisData {
  rawScore: number; // 백엔드에서 계산된 가중치 적용 최종 점수 (0~100)
  contextSwitchCost: number; // 시스템 구조적 결함으로 인한 시간 손실 예상량 (시간 단위)
  processEfficiency: number; // 프로세스 비효율성 지표 (임의의 스코어)
}

interface DiagnosisSimulatorProps {
  data: DiagnosisData | null;
}

// [근거: Developer 개인 메모리] Core Flaw Threshold 정의
const CORE_FLAW_THRESHOLD = 70; // 임계값
const WARNING_RED = '#E74C3C';
const ACCENT_TEAL = '#2ECC71';
const CENTRO_BLUE = '#3498DB';

/**
 * 핵심 비즈니스 로직: 구조적 결함 감지 및 메시지 생성
 * @param data - 진단 데이터 객체
 * @returns {Object} 분석된 상태와 메시지
 */
const analyzeDiagnosisData = (data: DiagnosisData | null) => {
  if (!data || data.rawScore === 0) {
    return { isFlawDetected: false, messageRed: '', messageBlue: '데이터가 부족합니다.', score: 0 };
  }

  // 1. 구조적 결함 감지 (Core Flaw Detection)
  const isFlawDetected = data.rawScore > CORE_FLAW_THRESHOLD;
  let messageRed = '';
  let messageBlue = '';
  let finalScore = Math.round(data.rawScore);

  if (isFlawDetected) {
    // 2. Red Zone 메시지 생성 (개인 역량이 아닌 시스템 구조적 결함 강조)
    messageRed = "⚠️ 당신의 문제는 노력이 아닙니다. 근본적인 시스템 구조적 결함이 원인입니다."; // [근거: Developer 개인 메모리]

    // 3. Blue Zone 손실액 계산 및 메시지 생성 (Monetization Logic)
    const lossHours = Math.max(1, data.contextSwitchCost * (data.rawScore / CORE_FLAW_THRESHOLD));
    messageBlue = `🚨 이 시스템 구조적 결함은 최소 ${lossHours.toFixed(1)}시간의 기회비용을 유발합니다.`; // [근거: Business Agent - User Journey Map]

  } else {
    messageRed = "✅ 진단 결과, 현재까지 파악된 비효율성은 경미하거나 시스템 구조적 결함이 아닙니다.";
    messageBlue = `📈 전반적인 점수 흐름을 개선하면 약 ${Math.max(0.1, data.contextSwitchCost * 0.5).toFixed(1)}시간의 기회비용 절감이 가능합니다.`;
  }

  return { isFlawDetected, messageRed, messageBlue, score: finalScore };
};


/**
 * 진단 점수 위젯 프로토타입 컴포넌트 (DiagnosisSimulator)
 * -----------------------------------------------------------
 * 이 컴포넌트는 Red -> Teal(진단 과정) -> Blue 로의 상태 변화를 시뮬레이션합니다.
 */
const DiagnosisSimulator: React.FC<DiagnosisSimulatorProps> = ({ data }) => {
  // 비즈니스 로직 실행 및 결과 계산
  const analysisResult = useMemo(() => analyzeDiagnosisData(data), [data]);

  // 현재 상태에 따라 동적으로 클래스와 색상을 결정합니다.
  const getScoreDisplayClass = (isDetected: boolean) => {
    return isDetected ? 'text-red-500 animate-pulse' : 'text-green-400';
  };

  return (
    <div className="p-8 bg-[#1A1D23] rounded-xl shadow-2xl w-full max-w-md border border-gray-700">
      <h2 className="text-xl font-bold mb-6 text-white flex items-center">
        🔬 진단 점수 위젯 (v3.0 Prototype)
      </h2>

      {/* 1. 최종 스코어 영역 */}
      <div className={`p-4 rounded-lg ${analysisResult.isFlawDetected ? 'bg-red-900/50 border-2 border-red-600' : 'bg-green-900/50 border-2 border-teal-600'} mb-6 transition-all duration-500`}>
        <p className="text-sm font-light text-gray-300">당신의 현재 진단 점수 (Raw Score)</p>
        <h3 className={`text-6xl font-extrabold mt-1 ${getScoreDisplayClass(analysisResult.isFlawDetected)}`}>
          {analysisResult.score} / 100
        </h3>
      </div>

      {/* 2. Red Zone: 문제 인식 (Chaos) */}
      <div className="mb-6 p-4 border-l-4 border-[#E74C3C] bg-red-900/10 transition-all duration-500">
        <p className="text-lg font-semibold text-[#E74C3C]">🔴 Problem (Chaos Zone)</p>
        <p className="text-gray-200 mt-1">{analysisResult.messageRed}</p>
      </div>

      {/* 3. Yellow/Teal Zone: 원인 분석 및 전환 과정 */}
      <div className="mb-6 p-4 border-l-4 border-[#2ECC71] bg-teal-900/10 transition-all duration-500">
        <p className="text-lg font-semibold text-[#2ECC71]">🟡 Diagnosis (Focus Zone)</p>
        <p className="text-gray-200 mt-1">
          진단 시스템이 비효율적 패턴을 포착했습니다. 자세한 원인을 분석해야 합니다. ⚙️
        </p>
      </div>

      {/* 4. Blue Zone: 해결책 제시 (Order) 및 CTA */}
      <div className={`mb-6 p-4 border-l-4 ${analysisResult.isFlawDetected ? 'border-[#3498DB]' : 'border-gray-500'} bg-blue-900/10 transition-all duration-500`}>
        <p className="text-lg font-semibold text-[#3498DB]">🔵 Solution (Order Zone)</p>
        <p className="text-gray-200 mt-1">{analysisResult.messageBlue}</p>
      </div>

      {/* 5. CTA: Paywall Gate */}
      <button 
        className={`w-full py-3 text-lg font-bold rounded-md transition-all duration-300 ${analysisResult.isFlawDetected ? 'bg-yellow-600 hover:bg-yellow-700 text-black shadow-xl' : 'bg-gray-500 cursor-not-allowed'}`}
        disabled={!analysisResult.isFlawDetected}
      >
        {analysisResult.isFlawDetected ? "✨ 시스템 구조적 결함 리포트 다운로드 (선행 필수)" : "정보 부족: 진단 점수가 낮아 추가 분석이 필요합니다."}
      </button>
    </div>
  );
};

export default DiagnosisSimulator;