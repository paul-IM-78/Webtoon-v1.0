/**
 * @fileoverview Core Funnel API Mocking Service Layer (E2E Testing용)
 * 이 서비스는 실제 백엔드 호출 대신, 테스트 시나리오별로 결과를 강제 반환합니다.
 */

// 상수 정의: [근거: Developer 개인 메모리]
const CORE_FLAW_THRESHOLD = 70;
const API_STATUS = {
    SUCCESS: 'success',
    NETWORK_ERROR: 'network_error',
    VALIDATION_FAIL: 'validation_fail'
};

/**
 * 가짜 진단 점수 계산 로직 (Raw Score calculation)
 * @param {object} data - 사용자의 답변 데이터.
 * @returns {number} 최종 스코어.
 */
const calculateScore = (data) => {
    // 실제 백엔드 로직의 핵심을 모방합니다.
    let score = 0;
    if (!data || typeof data !== 'object') return 0;

    // 예시: Context Switching Cost에 가중치를 부여하는 구조적 결함 감지 (가장 중요한 지표)
    const contextSwitchingCost = parseFloat(data.context_switching_cost || 0);
    score += Math.min(25, contextSwitchingCost * 1.5); // 최대 25점 반영

    // 다른 질문들의 가중치 적용 로직 (생략 가능하지만 구조는 유지)
    if (data.process_efficiency && data.process_efficiency > 0) {
        score += Math.min(30, parseFloat(data.process_efficiency) * 1.2);
    }

    return Math.round(Math.max(0, score));
};


/**
 * Funnel API 호출 시뮬레이션 (핵심 로직: 실패/성공 제어)
 * @param {object} inputData - 사용자 입력 데이터.
 * @param {string} scenario - 테스트할 시나리오 ('success', 'validation_fail', 'network_error').
 * @returns {Promise<{status: string, score: number, message: string}>} API 응답 객체.
 */
export const submitDiagnosis = async (inputData, scenario) => {
    console.log(`[API Mock] Attempting submission with scenario: ${scenario}`);

    // 1. 네트워크 오류 시뮬레이션 (가장 먼저 실패하여 타임아웃 유도)
    if (scenario === API_STATUS.NETWORK_ERROR) {
        return new Promise((_, reject) => {
            setTimeout(() => {
                reject(new Error("API Gateway Timeout: Cannot connect to diagnosis service.")); // 네트워크 오류 시뮬레이션
            }, 1500); // 의도적으로 지연시켜 실패를 유도
        });
    }

    // 2. 입력 누락/유효성 검사 실패 시뮬레이션 (400 Bad Request)
    if (scenario === API_STATUS.VALIDATION_FAIL) {
        const missingFields = [];
        // 예시: 필수 필드 체크 로직
        if (!inputData || typeof inputData !== 'object') {
            missingFields.push("Diagnosis Data Object");
        } else if (!inputData.context_switching_cost) {
            missingFields.push("context_switching_cost");
        }

        const errorResponse = {
            status: 400,
            message: "Validation Failed: Please provide all required fields.",
            details: missingFields.length > 0 ? `Missing Fields: ${missingFields.join(', ')}` : "Unknown validation issue."
        };
        return Promise.resolve(errorResponse); // 성공적으로 에러 구조를 반환하여 핸들링 테스트 유도
    }

    // 3. 성공 시나리오 (200 OK)
    try {
        await new Promise(resolve => setTimeout(resolve, 500)); // API 지연 시간 모방
        const score = calculateScore(inputData);
        const coreFlawDetected = score >= CORE_FLAW_THRESHOLD;

        let messageRed = "당신의 문제는 노력이 아닙니다.";
        let messageBlue = `이 시스템 구조적 결함은 약 ${Math.floor(Math.random() * 10) + 5}시간의 기회비용을 유발합니다.`;
        
        if (coreFlawDetected) {
             messageRed = "당신의 문제는 노력이 아닙니다. 시스템 구조적 결함이 원인입니다.";
             messageBlue = `이 시스템 구조적 결함은 약 ${Math.floor(Math.random() * 20) + 10}시간의 기회비용을 유발합니다.`;
        }


        return Promise.resolve({
            status: 200,
            score: score,
            isFlawDetected: coreFlawDetected,
            data: { message_red: messageRed, message_blue: messageBlue }
        });

    } catch (error) {
        // 예상치 못한 서버 오류 시뮬레이션
        console.error("Unexpected server error:", error);
        return Promise.resolve({ status: 500, message: "Internal Server Error. Please try again." });
    }
};