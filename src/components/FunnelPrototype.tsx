// FunnelPrototype.tsx: 통합 프로토타입 메인 컴포넌트.
import React, { useState } from 'react';
import { submitDiagnosis } from '../services/apiService'; 
import ScorecardWidget from './ScorecardWidget'; // 가상의 위젯 컴포넌트

const FunnelPrototype = () => {
    // [State Management] 전체 퍼널의 상태를 관리합니다.
    const [step, setStep] = useState(1); // 1: Problem -> 2: Gateway -> 3: Analysis (결과)
    const [diagnosisData, setDiagnosisData] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    // --- 1. 사용자 입력 및 API 호출 핸들러 ---
    const handleSubmission = async (scenario) => { // scenario를 외부에서 주입받아 테스트 목적을 명시합니다.
        setIsLoading(true);
        setError(null);
        setResult(null);
        
        try {
            // Mocking API 호출 실행
            const response = await submitDiagnosis(diagnosisData, scenario); 

            if (response.status === 200) {
                // 성공 케이스 처리: 점수 및 구조적 결함 감지
                setResult({ score: response.score, isFlawDetected: response.isFlawDetected, data: response.data });
                setStep(3); // 분석 단계로 전환
            } else if (response.status === 400) {
                // 유효성 검사 실패 케이스 처리: 사용자에게 구체적인 필드 누락 안내
                setError({ type: 'validation', message: response.message, details: response.details });
                setStep(2); // 게이트웨이 단계에 머물며 에러 메시지 노출
            } else {
                 // 기타 서버 오류 (500 등) 처리
                setError({ type: 'server', message: `API Error ${response.status}: ${response.message}` });
                setStep(2);
            }

        } catch (e) {
            // 네트워크 오류 케이스 처리 (Promise Reject 발생 시)
            console.error("Network/Timeout Error:", e);
            setError({ type: 'network', message: `네트워크 연결이 불안정합니다. ${e.message}` });
            setStep(2);
        } finally {
            setIsLoading(false);
        }
    };

    // --- 2. 단계별 렌더링 로직 (Mandatory Viewing Journey) ---
    const renderContent = () => {
        switch (step) {
            case 1: // Problem Recognition Stage
                return <div className="p-8 bg-red-50 border-l-4 border-red-600">
                    <h2 className="text-3xl font-bold text-red-700">🚩 문제 인식 단계</h2>
                    <p>당신이 겪는 문제는 당신의 노력이 부족해서가 아닙니다. 시스템 구조적 결함 때문입니다.</p>
                </div>;
            case 2: // Diagnosis Gateway Stage (핵심 게이트)
                 return <div className="p-8 bg-yellow-50 border-l-4 border-yellow-600">
                    <h2 className="text-3xl font-bold text-yellow-700">⚠️ 진단 점수 게이트웨이</h2>
                    <p>정확한 시스템적 결함을 파악하려면 몇 가지 질문에 답해야 합니다. (실제 입력 로직 구현 필요)</p>
                </div>;
            case 3: // Analysis Stage (결과 및 CTA)
                 return <div className="p-8 bg-green-50 border-l-4 border-green-600">
                    <h2 className="text-3xl font-bold text-green-700">✅ 원인 분석 / 해결책 제시</h2>
                    {/* 최종 CTA: 다운로드 페이지로 유도 */}
                </div>;
            default:
                return null;
        }
    };

    // E2E 테스트용 버튼 (실제 서비스에서는 사용자 흐름에 따라 자동 트리거)
    const handleTestClick = (scenario) => {
         handleSubmission(scenario);
    }


    return (
        <div className="max-w-3xl mx-auto p-6 shadow-2xl bg-white">
            <h1 className="text-4xl font-extrabold mb-8 text-gray-900">🚀 통합 프로토타입: Funnel E2E 테스트베드</h1>
            
            {/* 1. 단계별 콘텐츠 (Problem -> Gateway) */}
            {renderContent()}

            {/* 2. 위젯 및 결과 영역 */}
            <div className="mt-12 p-6 border pt-8">
                <h3 className="text-2xl font-bold mb-4">진단 점수 Scorecard Widget</h3>
                {error && (
                    <div role="alert" className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-4">
                        <p className="font-bold">{error.type === 'network' ? '🚨 네트워크 오류 발생' : '⚠️ 데이터 유효성 실패'}</p>
                        <p>{error.message} ({error.details || ''})</p>
                    </div>
                )}

                {result && (
                     <div className="bg-green-50 p-6 rounded shadow-lg">
                         <h4 className="text-xl font-bold text-green-800 mb-2">✨ 진단 결과: 구조적 결함 감지</h4>
                         <p className="text-3xl font-extrabold">{result.score}점</p>
                         <div className="mt-4 p-4 bg-blue-100 border-l-4 border-blue-500">
                             <p className="font-bold text-blue-800">{result.data.message_red}</p>
                             <p>{result.data.message_blue}</p>
                         </div>
                     </div>
                )}

                {/* 위젯 컴포넌트 */}
                <ScorecardWidget data={diagnosisData} /> 
            </div>


            {/* E2E 테스트 컨트롤 패널 (개발/테스트용) */}
             <div className="mt-16 p-4 bg-gray-100 border rounded-lg">
                 <h3 className="text-xl font-bold mb-3 text-gray-700">🛠️ E2E 테스트 컨트롤 패널 (개발자 전용)</h3>
                 <p className="mb-3 text-sm text-gray-500">실제 사용자 흐름(클릭)이 아닌, 개발자가 시나리오를 주입하여 API 호출과 상태 변화를 강제합니다.</p>

                {/* 테스트 버튼 그룹 */}
                <div className="flex space-x-4">
                    <button 
                        onClick={() => handleTestClick('success')} 
                        disabled={isLoading}
                        className={`px-6 py-2 rounded font-bold ${isLoading ? 'bg-gray-400' : 'bg-blue-600 hover:bg-blue-700 text-white'} transition`}>
                        ✅ 성공 시나리오 (Success Path)
                    </button>
                    <button 
                        onClick={() => handleTestClick('validation_fail')} 
                        disabled={isLoading}
                        className={`px-6 py-2 rounded font-bold ${isLoading ? 'bg-gray-400' : 'bg-yellow-600 hover:bg-yellow-700 text-white'} transition`}>
                        ❌ 유효성 누락 (Input Missing)
                    </button>
                     <button 
                        onClick={() => handleTestClick('network_error')} 
                        disabled={isLoading}
                        className={`px-6 py-2 rounded font-bold ${isLoading ? 'bg-gray-400' : 'bg-red-600 hover:bg-red-700 text-white'} transition`}>
                        🌐 네트워크 오류 (Network Error)
                    </button>
                </div>
            </div>

        </div>
    );
}

export default FunnelPrototype;