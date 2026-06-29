/**
 * @fileOverview 진단 점수 계산을 담당하는 Pure TypeScript Module
 * 이 모듈은 UI 상태에 의존하지 않으며, 오직 입력 데이터와 가중치 규칙만으로 점수를 산출합니다.
 */

// Core Flaw Detection 기준 (Developer 개인 메모리 기반)
export const CORE_FLAW_THRESHOLD = 70;

/**
 * 주어진 응답 데이터 배열을 받아 최종 진단 점수(Raw Score)를 계산합니다.
 * @param answers - 사용자 응답 객체 배열 [{questionId: string, value: number}]
 * @param weights - 질문 ID에 매핑되는 가중치 맵 {string: number}
 * @returns 계산된 Raw Score와 진단 결과 여부 (boolean)
 */
export const calculateRawScore = (answers: Array<{ questionId: string; value: number }>, weights: Record<string, number>): { score: number; isFlawDetected: boolean } => {
    let totalScore = 0;

    for (const answer of answers) {
        // 해당 질문 ID의 가중치를 찾아 적용합니다.
        const weight = weights[answer.questionId];
        if (typeof weight === 'number' && !isNaN(weight)) {
            totalScore += answer.value * weight;
        } else {
            console.warn(`Warning: No weight found for question ID ${answer.questionId}. Score not updated.`);
        }
    }

    const isFlawDetected = totalScore >= CORE_FLAW_THRESHOLD;

    return { score: Math.round(totalScore), isFlawDetected };
};


/**
 * 구조적 결함 감지 여부에 따른 메시지를 생성합니다. (Business Agent - User Journey Map 기반)
 * @param isFlawDetected - 진단 점수 기준 임계치 초과 여부
 * @returns {redMessage: string, blueMessage: Function}
 */
export const getDiagnosisMessages = (isFlawDetected: boolean): { redMessage: string; blueMessage: (lossHours: number) => string } => {
    return {
        redMessage: "당신의 문제는 노력이 아닙니다. 시스템 구조적 결함이 원인입니다.", // [근거: Developer 개인 메모리]
        blueMessage: (lossHours: number) => `이 시스템 구조적 결함은 약 ${Math.max(5, Math.round(lossHours))}시간의 기회비용을 유발합니다.` // [근거: Business Agent - User Journey Map]
    };
};

export type DiagnosisResult = {
    rawScore: number;
    isFlawDetected: boolean;
    redMessage: string;
    blueMessageGenerator: (lossHours: number) => string;
};