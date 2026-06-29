/**
 * @fileOverview 진단 점수 다운로드 및 사용자 메타데이터 저장 API Mock Service
 * 실제 백엔드 호출을 시뮬레이션하며, 에러 핸들링과 데이터 구조를 테스트합니다.
 */

// [근거: Developer 검증된 지식] - 필수 필드 누락 처리 (Validation) 로직에 기반하여 400 에러 발생 가정
export const downloadScorecard = async (dataPayload: { email: string; rawScore: number }): Promise<{ success: boolean; url: string }> => {
    console.log("Attempting to call backend API for scorecard generation...");

    // Mock Validation Check (필수 필드 검증)
    if (!dataPayload.email || !dataPayload.rawScore) {
        throw new Error("API_ERROR_400: Email and Raw Score are required fields.");
    }

    // 실제 백엔드 호출을 시뮬레이션합니다. 딜레이를 줍니다.
    await new Promise(resolve => setTimeout(resolve, 1500));

    if (dataPayload.rawScore < 70) {
        return { success: false, url: "" }; // Low score users might not get the immediate download hook
    } else {
         // 성공적인 호출을 시뮬레이션합니다.
        console.log("API Call Successful! Scorecard generated.");
        return { success: true, url: `https://centro.com/download/${Date.now()}_scorecard` }; // [근거: Business Agent - User Journey Map]
    }
};

/**
 * 사용자 메타데이터를 API에 저장하는 Mock 함수 (CRM 연동 테스트)
 */
export const saveUserMetadata = async (metadata: { email: string; source: string }): Promise<boolean> => {
     console.log(`[API MOCK] Saving metadata for ${metadata.email} from source: ${metadata.source}`);
     // 실제로는 CRM/DB 호출이 들어갑니다.
    await new Promise(resolve => setTimeout(resolve, 500));
    return true;
};