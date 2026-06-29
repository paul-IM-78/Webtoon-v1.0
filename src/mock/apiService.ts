/**
 * @fileoverview 가짜(Mock) API 서비스 레이어: 진단 스코어를 시뮬레이션합니다.
 * 실제 백엔드 호출이 여기에 연결될 것입니다.
 */
import { DiagnosisData } from '../types/dataTypes';

// 전역 상수 정의 (Developer 개인 메모리 및 CEO 지시사항 기반)
export const CORE_FLAW_THRESHOLD = 70; // 구조적 결함 임계값
const CONTEXT_SWITCHING_COST = 3.5; // 기본 컨텍스트 스위칭 비용 (시간)

/**
 * 시뮬레이션 데이터: 사용자가 제출했다고 가정하는 가짜 진단 결과입니다.
 */
export const mockDiagnosisData: DiagnosisData = {
    rawScore: 82, // 임계값 초과로 결함 감지 유도
    diagnosisDate: new Date().toISOString(),
    // 실제로는 이 필드들이 API 응답으로 올 것입니다.
};

/**
 * Mock API 호출 함수: 진단 스코어와 손실 시간을 계산하여 반환합니다.
 * @param data - 가상의 입력 데이터 (여기서는 mockDiagnosisData를 사용)
 * @returns {Promise<{ rawScore: number, suggestedLossHours: number }>} 처리된 결과 객체
 */
export const getDiagnosisResult = async (data: DiagnosisData): Promise<{ rawScore: number, suggestedLossHours: number }> => {
    console.log("🛠️ [API] 진단 데이터 전송 및 스코어 계산 시뮬레이션...");

    // 1. Raw Score 로직은 mockDiagnosisData를 사용합니다.
    const finalRawScore = data.rawScore;

    let suggestedLossHours = CONTEXT_SWITCHING_COST; // 기본 비용 설정

    // 2. 구조적 결함 감지 및 손실 시간 산출 (Business Logic Integration)
    if (finalRawScore >= CORE_FLAW_THRESHOLD) {
        // 스코어가 높을수록 손실 시간이 급증하는 비즈니스 로직 시뮬레이션
        suggestedLossHours = Math.min(30, CONTEXT_SWITCHING_COST + (finalRawScore - 70) / 5); // 최대 30시간 제한

        console.log(`✅ [API] 구조적 결함 감지! Raw Score: ${finalRawScore}. Suggested Loss Hours: ${suggestedLossHours.toFixed(1)}`);
    } else {
        // 임계값 미만일 경우, 경고 메시지와 함께 낮은 손실 시간을 반환합니다.
        console.log(`🟢 [API] 구조적 결함 없음. Raw Score: ${finalRawScore}. Suggested Loss Hours: ${suggestedLossHours.toFixed(1)}`);
    }

    // API 호출 지연 시간 시뮬레이션 (UX 향상)
    await new Promise(resolve => setTimeout(resolve, 800));

    return { rawScore: finalRawScore, suggestedLossHours: parseFloat(suggestedLossHours.toFixed(1)) };
};