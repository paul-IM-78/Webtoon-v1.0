import React, { useState } from 'react';
import { generateDummyData, calculateDiagnosisResult, DiagnosisData } from '../utils/diagnosisUtils';
// 가정: dashboard-kit의 기본 스타일링과 컴포넌트를 사용합니다.

/** 🚨 규정 위반 상세 정보 툴팁 (Designer가 정의한 컴포넌트 재활용) */
const ViolationDetailTooltip: React.FC<{ violationKey: string; detail: string }> = ({ violationKey, detail }) => {
    // [근거: Designer의 스펙]을 충실히 구현하여 마우스 오버 시 애니메이션 효과를 줍니다.
    return (
        <div className="tooltip-container" style={{ position: 'relative', display: 'inline-block' }}>
            {/* 위반 항목 */}
            <span className="violation-item">{violationKey}</span>
            
            {/* Tooltip 자체는 마우스 오버 시에만 보이도록 CSS로 제어해야 하지만, 여기서는 간단히 구조화합니다. */}
            <div 
                className="tooltip-box" 
                style={{
                    position: 'absolute', top: '100%', left: '0', zIndex: 10,
                    background: '#FFEEEE', border: '2px solid #FF6B6B', padding: '15px',
                    borderRadius: '8px', marginTop: '10px', width: '300px'
                }}
            >
                <h4 style={{ color: '#D9534F' }}>⚠️ 위험 경고!</h4>
                <p style={{ fontSize: '12px', margin: '5px 0 8px' }}>
                    **[규정 위반 상세 정보]**: {detail}
                </p>
                <p style={{ fontSize: '14px', fontWeight: 'bold' }}>
                    예상 손실: 기회비용 $X$ (진단 스코어 기반)
                </p>
            </div>
        </div>
    );
};


/** 메인 진단 점수카드 프로토타입 */
const DiagnosisScorecard: React.FC = () => {
    // 1. 더미 데이터 로딩 및 플로우 실행 (E2E 테스트 목적)
    const dummyData = generateDummyData();
    const diagnosisResult = calculateDiagnosisResult(dummyData);

    const { isCoreFlaw, rawScore, messageRed, messageBlue } = diagnosisResult;

    // 2. CTA 버튼의 활성화 여부와 메시지 결정 (수익화 로직)
    const isConversionRequired = !isCoreFlaw || rawScore < 50; // 결함이 적으면 별도 액션 필요하다고 가정
    const primaryCtaText = isCoreFlaw ? "맞춤형 솔루션 진단받기" : "전략 컨설팅 살펴보기";

    return (
        <div className="scorecard-container p-6 bg-white shadow-xl rounded-lg">
            {/* 1. 최종 점수 표시 영역 */}
            <div className={`text-center p-8 rounded-xl ${isCoreFlaw ? 'bg-red-50' : 'bg-blue-50'} border-4 ${isCoreFlaw ? 'border-red-600' : 'border-gray-200'}`}>
                <h3 className="text-lg text-gray-600 mb-2">당신의 시스템 구조적 결함 진단 점수</h3>
                <p className={`text-7xl font-extrabold ${isCoreFlaw ? 'text-red-600 animate-pulse' : 'text-blue-600'}`}>
                    {rawScore} / 100점
                </p>
                <div className="mt-4 text-sm text-gray-500">
                    (Threshold: {70}점)
                </div>
            </div>

            {/* 2. Red Zone 경고 메시지 표시 */}
            {!isCoreFlaw ? (
                 <p className="text-center mt-6 text-lg text-green-700">✅ 현재 진단 점수는 양호합니다. 하지만, 잠재적 리스크를 체크해보세요!</p>
            ) : (
                <div className="bg-red-100 p-4 rounded-lg border-l-8 border-red-600 shadow-md mt-6">
                    <h4 className="text-xl font-bold text-red-700 mb-2">🚨 경고: 치명적 구조적 결함 감지</h4>
                    <p className="text-lg text-red-800">{messageRed}</p>
                </div>
            )}

            {/* 3. 상세 위반 항목 (Designer Tooltip 통합) */}
            <div className="mt-10 border-t pt-6">
                <h4 className="text-2xl font-semibold mb-4 text-gray-800">주요 발견된 시스템 결함</h4>
                <p className='mb-4'>다음 항목들을 점검하고, 구체적인 위험 근거를 확인해보세요.</p>

                {/* 더미 위반 항목 1 */}
                <ViolationDetailTooltip violationKey="프로세스 병목 지점" detail="주간 보고서의 수동 데이터 취합 과정이 반복적이며, 이로 인한 시간 소모가 예상됩니다." />
                
                {/* 더미 위반 항목 2 */}
                <div className='mt-6'>
                    <ViolationDetailTooltip violationKey="커뮤니케이션 누락" detail="팀 간의 책임 소재(R&R) 정의가 모호하여, 중요한 의사결정 과정에서 병목 현상이 발생했습니다." />
                </div>

            </div>


            {/* 4. 다음 행동 유도 (CTA Funnel Gate) */}
            <div className={`mt-12 p-6 rounded-xl shadow-lg ${isCoreFlaw ? 'bg-red-50 border border-red-300' : 'bg-blue-50 border border-blue-300'}`}>
                <h4 className="text-2xl font-bold mb-4 text-gray-800">다음 단계: 시스템 안정화 가이드</h4>
                <p className={`text-lg mb-6 ${isCoreFlaw ? 'text-red-700' : 'text-blue-700'}`}>
                    {messageBlue}
                </p>
                <button 
                    className="w-full py-3 text-xl font-bold rounded-md transition duration-300 bg-red-600 hover:bg-red-700 text-white shadow-lg"
                    onClick={() => alert('CTA Clicked! -> Blueprint 구매 플로우로 이동합니다.')}
                >
                    {primaryCtaText} (진단 점수 기반 추천)
                </button>
            </div>

        </div>
    );
};

export default DiagnosisScorecard;