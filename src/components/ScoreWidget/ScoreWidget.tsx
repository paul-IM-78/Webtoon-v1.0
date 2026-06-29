/**
 * @fileOverview Score Widget MVP Component (React/TSX)
 * 진단 점수 계산 및 다운로드 API 연동을 테스트하는 최소 기능 제품입니다.
 */
import React, { useState } from 'react';
import { calculateRawScore, getDiagnosisMessages, DiagnosisResult } from './calculateScore';
import { downloadScorecard, saveUserMetadata } from './apiService';

interface ScoreWidgetProps {
    // 가중치 맵은 백엔드에서 받아와야 하지만, MVP를 위해 하드코딩합니다.
    questionWeights: Record<string, number>;
    userAnswers: Array<{ questionId: string; value: number }>; // Mocked Input Data
}

const ScoreWidget: React.FC<ScoreWidgetProps> = ({ questionWeights, userAnswers }) => {
    const [loading, setLoading] = useState(false);
    const [diagnosisResult, setDiagnosisResult] = useState<DiagnosisResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    // -------------------- 핵심 로직 실행 함수 --------------------
    const runDiagnosis = async () => {
        setError(null);
        setLoading(true);

        try {
            // 1. 점수 계산 (Score Calculation Logic - [근거: Developer 개인 메모리])
            const calculationResult = calculateRawScore(userAnswers, questionWeights);
            const isFlawDetected = calculationResult.isFlawDetected;

            // 2. 메시지 및 결과 정의 (Message Generation - [근거: Business Agent - User Journey Map])
            const { redMessage, blueMessage } = getDiagnosisMessages(isFlawDetected);
            setDiagnosisResult({
                rawScore: calculationResult.score,
                isFlawDetected: isFlawDetected,
                redMessage: redMessage,
                blueMessageGenerator: blueMessage,
            });

        } catch (e) {
            setError("진단 점수 계산 중 치명적인 오류가 발생했습니다.");
            console.error(e);
        } finally {
            setLoading(false);
        }
    };


    // -------------------- API 연동 및 최종 게이트웨이 로직 --------------------
    const handleDownload = async () => {
        if (!diagnosisResult || !diagnosisResult.isFlawDetected) return;

        setLoading(true);
        setError(null);

        try {
            // 1. API 호출을 위한 데이터 패키징 (Email과 Score 사용)
            const dataPayload = {
                email: "test@user.com", // Mocked Email
                rawScore: diagnosisResult.rawScore,
            };

            // 2. 다운로드 API 테스트 실행 ([근거: Developer 검증된 지식])
            const downloadResponse = await downloadScorecard(dataPayload);
            if (!downloadResponse.success) {
                throw new Error("다운로드 실패: 점수가 기준치에 미달하거나 다른 이유로 실패했습니다.");
            }

            // 3. 메타데이터 저장 (CRM 연동 테스트)
            await saveUserMetadata({ email: "test@user.com", source: "Widget_MVP" });


            alert(`✅ 다운로드 성공! 다음 URL에서 점수카드를 받으세요: ${downloadResponse.url}`);

        } catch (err: any) {
            console.error(err);
            setError(err.message || "다운로드 과정 중 네트워크 또는 시스템 오류가 발생했습니다.");
        } finally {
            setLoading(false);
        }
    };


    // -------------------- UI 렌더링 로직 (Simplified for MVP) --------------------

    return (
        <div className="score-widget p-6 border rounded shadow-lg">
            <h2 className="text-xl font-bold mb-4">진단 점수 테스트 위젯 (MVP)</h2>

            {/* [A] 실행 버튼 */}
            {!diagnosisResult && (
                <button onClick={runDiagnosis} disabled={loading} className="bg-indigo-600 text-white p-3 rounded mr-2 disabled:opacity-50">
                    진단 시작하기
                </button>
            )}

            {/* [B] 결과 표시 */}
            {diagnosisResult && (
                <div className={`p-4 border ${diagnosisResult.isFlawDetected ? 'border-red-500 bg-red-50' : 'border-green-500 bg-green-50'} rounded`}>
                    <h3 className="text-lg font-semibold mb-2">진단 결과: {diagnosisResult.rawScore}점</h3>

                    {/* 레드 존 메시지 */}
                    <p className={`mb-4 p-2 ${diagnosisResult.isFlawDetected ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700'}`}>
                        [문제 인식] {diagnosisResult.redMessage}
                    </p>

                    {/* 블루 존 메시지 (API 연동 테스트) */}
                    <div className="mb-6">
                        <p className={`text-sm italic ${diagnosisResult.isFlawDetected ? 'text-blue-700' : 'text-gray-500'}`}>
                            [원인 제시] {diagnosisResult.blueMessageGenerator(12)}
                        </p>
                    </div>

                    {/* 다운로드 버튼 (Gatekeeper) */}
                    <button 
                        onClick={handleDownload} 
                        disabled={loading || !diagnosisResult.isFlawDetected} 
                        className="bg-yellow-600 text-white p-3 rounded disabled:opacity-50 mr-2"
                    >
                        {loading ? '처리 중...' : `💎 진단 점수 다운로드 (핵심 게이트웨이)`}
                    </button>
                </div>
            )}

            {/* 에러 표시 */}
            {error && <p className="text-red-600 mt-4">❌ 오류: {error}</p>}
        </div>
    );
};

export default ScoreWidget;