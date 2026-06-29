/**
 * @description 진단 스코어카드 프로토타입을 위한 더미 데이터 및 핵심 로직 정의
 */

// -------------------------------------------
// 1. 가상 API 응답 구조 (Dummy Data)
// -------------------------------------------

export interface DiagnosisData {
    rawScore: number;
    context_switching_cost: number; // 예시 필드
    process_efficiency: number;      // 예시 필드
}

export interface UserMetadata {
    email: string;
    companySize: 'S' | 'M' | 'L';
    yearsExperience: number;
}

/** 더미 데이터 생성 함수 */
export const generateDummyData = (): { diagnosis: DiagnosisData; user: UserMetadata } => ({
    diagnosis: {
        // 핵심 플로우 테스트를 위해, 임의로 높은 점수(70점 이상)를 부여합니다.
        rawScore: 85, // High Flaw Score (Red Zone 유도)
        context_switching_cost: 12, // 기회비용 시간 (예시)
        process_efficiency: 30,
    },
    user: {
        email: "test@example.com",
        companySize: 'M',
        yearsExperience: 5,
    }
});

// -------------------------------------------
// 2. 핵심 비즈니스 로직 (Scoring Logic)
// -------------------------------------------

/**
 * Raw Score를 기반으로 구조적 결함 여부를 판단합니다.
 * @param diagnosisData - 진단 데이터 객체
 * @returns boolean - 결함 감지 여부
 */
export const isCoreFlawDetected = (diagnosisData: DiagnosisData): boolean => {
    const CORE_FLAW_THRESHOLD = 70; // [근거: Developer 개인 메모리]
    return diagnosisData.rawScore >= CORE_FLAW_THRESHOLD;
};

/**
 * 구조적 결함에 따른 경고 메시지를 생성합니다.
 * @param lossHours - 손실 시간 (기회비용)
 * @returns string - 최종 Red Zone 메시지
 */
export const generateWarningMessage = (lossHours: number): { red: string; blue: string } => ({
    // [근거: Developer 개인 메모리] 및 [Business Agent - User Journey Map]
    red: "⚠️ 당신의 문제는 노력이 아닙니다. 내부 시스템의 구조적 결함이 원인입니다.",
    blue: `이 시스템 구조적 결함은 약 ${lossHours}시간의 기회비용을 유발합니다.`,
});

// -------------------------------------------
// 3. 최종 진단 결과 계산 함수 (Monetization Logic Simulation)
// -------------------------------------------

/**
 * 더미 데이터로 전체 플로우를 시뮬레이션하고, 필요한 모든 파라미터를 계산하여 반환합니다.
 */
export const calculateDiagnosisResult = (dummyData: { diagnosis: DiagnosisData; user: UserMetadata }) => {
    const { rawScore, context_switching_cost, process_efficiency } = dummyData.diagnosis;

    // 1. 결함 감지 여부 판단
    const coreFlawDetected = isCoreFlawDetected(dummyData.diagnosis);
    
    // 2. 메시지 생성 (기회비용은 더미 데이터 사용)
    const warningMessage = generateWarningMessage(context_switching_cost);

    return {
        isCoreFlaw: coreFlawDetected,
        rawScore: rawScore,
        messageRed: warningMessage.red,
        messageBlue: warningMessage.blue,
        // 추가로 계산된 파라미터들을 포함하여 다음 컴포넌트에 전달합니다.
    };
}