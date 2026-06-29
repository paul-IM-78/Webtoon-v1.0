import React, { useState, useCallback } from 'react';
import ScoreWidget from '../components/ScoreWidget/ScoreWidget'; // 🎨 Designer가 정의한 위젯 컴포넌트
import { calculateScore } from '../components/ScoreWidget/calculateScore';
import * as apiService from '../components/ScoreWidget/apiService';

// 🚀 사용자 플로우 상태 정의: (1) Input -> (2) Result -> (3) Download Gate
type FlowState = 'INPUT' | 'RESULT' | 'DOWNLOAD_GATE';

const LandingPageWrapper: React.FC = () => {
    const [flowState, setFlowState] = useState<FlowState>('INPUT');
    const [diagnosisData, setDiagnosisData] = useState<{ score: number; contextSwitchCost: number } | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    // 1. 진단 실행 핸들러 (Input -> Result)
    const handleDiagnosis = useCallback(async (formData: Record<string, any>) => {
        setIsLoading(true);
        try {
            // Mock API 호출을 통해 데이터 처리 과정 시뮬레이션 [근거: Developer 개인 메모리 - 2026-05-11]
            const result = await apiService.processDiagnosisRequest({ formData, userEmail: "test@example.com" });

            if (result && result.score !== undefined) {
                // 구조적 결함 감지 및 점수 설정 [근거: Developer 개인 메모리 - 2026-05-11]
                const score = result.score;
                setDiagnosisData({ 
                    score, 
                    contextSwitchCost: parseFloat(result.context_switching_cost || 0) 
                });

                // 상태를 Result로 변경하며 위젯에 데이터 주입
                setFlowState('RESULT');
            } else {
                throw new Error("진단 점수 계산 실패.");
            }
        } catch (error) {
            console.error("Diagnosis Flow Failed:", error);
            alert(`⚠️ 에러 발생: ${error instanceof Error ? error.message : '알 수 없는 오류'}. 필수 필드를 확인해주세요.`);
        } finally {
            setIsLoading(false);
        }
    }, []);

    // 2. 데이터 다운로드 요청 핸들러 (Result -> Download Gate)
    const handleDownloadRequest = useCallback(() => {
        if (!diagnosisData) return;

        console.log("Attempting to unlock data...");
        // 여기에 실제 결제/정보 수집 로직이 들어갑니다. 지금은 게이트(Gate)만 보여줍니다.
        setFlowState('DOWNLOAD_GATE'); 
    }, [diagnosisData]);


    const renderContent = () => {
        switch (flowState) {
            case 'INPUT':
                return (
                    <section className="p-8 bg-gray-50">
                        <h2 className="text-xl mb-6">📊 1단계: 현재 상황 진단 데이터 입력</h2>
                        {/* 실제 폼 컴포넌트가 들어갈 자리 */}
                        <div className="border p-4 rounded">
                            [여기에 복잡한 질문/필드 입력 폼이 위치합니다.]
                            <button 
                                onClick={() => handleDiagnosis({ /* Mock Data */ })} 
                                disabled={isLoading}
                                className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                            >
                                {isLoading ? '진단 중...' : '🔥 시스템 진단 시작'}
                            </button>
                        </div>
                    </section>
                );

            case 'RESULT':
                return (
                    <div className="p-8 bg-white text-center">
                        <h2 className="text-2xl mb-6">✅ 2단계: 진단 결과 확인</h2>
                        {/* 위젯 컴포넌트에 데이터 주입 */}
                        <ScoreWidget diagnosisData={diagnosisData} /> 

                        {/* 다음 단계로의 CTA 버튼 (핵심 유도) */}
                        <button 
                            onClick={handleDownloadRequest} 
                            className="mt-8 px-10 py-3 bg-red-600 text-white text-lg rounded shadow-lg hover:bg-red-700 transition"
                        >
                            ✨ 구조적 결함 상세 분석 보고서 다운로드 (Premium)
                        </button>
                    </div>
                );

            case 'DOWNLOAD_GATE':
                return (
                    <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
                        {/* 데이터 요청 팝업 (Paywall Gate) */}
                        <div className="bg-white p-10 rounded-lg shadow-2xl max-w-md text-center border-t-4 border-red-600">
                            <h3 className="text-3xl font-bold mb-4 text-red-700">🚨 데이터 접근 제한</h3>
                            <p className="mb-6 text-gray-700">이 수준의 상세 분석 보고서는 유료 서비스로 제공됩니다. 시스템 구조적 결함을 명확히 파악하고, ${diagnosisData?.contextSwitchCost} 시간 이상의 기회비용을 막으려면 구독이 필요합니다.</p>
                            <button 
                                className="w-full py-3 bg-green-600 text-white font-semibold rounded hover:bg-green-700 transition"
                            >
                                Premium 서비스 구독하고 다운로드 받기
                            </button>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };

    return (
        <div className="min-h-screen bg-gray-100">
            {renderContent()}
        </div>
    );
};

export default LandingPageWrapper;