// useDiagnosisFlow.ts - 진단 점수 흐름 및 상태 관리 훅 (Core Flaw Detection Logic)
import { useState, useEffect } from 'react';
import { fetchDiagnosisScore } from '../api/diagnosisService'; // Mocked API call

/**
 * @typedef {Object} DiagnosisState
 * @property {'RED'|'TEAL'|'BLUE'} currentZone - 현재 시청자가 처한 감정적 영역.
 * @property {number} rawScore - 계산된 Raw Score.
 * @property {string} message - 사용자에게 보여줄 메시지 (Red/Blue Zone).
 * @property {boolean} isFlawDetected - 핵심 결함이 발견되었는지 여부 (CORE_FLAW_THRESHOLD 초과).
 */

/**
 * 진단 점수와 영상 시간을 기반으로 위젯의 상태(Zone)를 관리하는 커스텀 훅.
 * @param {number} currentTimeSec - 현재 비디오 재생 시간 (초 단위).
 * @returns {DiagnosisState} 현재 진단 상태 객체.
 */
export const useDiagnosisFlow = (currentTimeSec: number) => {
    const [state, setState] = useState({
        currentZone: 'RED', // 초기값은 위기감 극대화를 위해 RED로 설정
        rawScore: 0,
        message: "Loading diagnosis data...",
        isFlawDetected: false,
    });

    useEffect(() => {
        // [가정] 실제 환경에서는 이 훅이 VideoPlayerWrapper 내부에서 시간에 따라 호출됨.
        console.log(`[Flow Check]: Time=${currentTimeSec}s. State check initiated.`);
        
        // --- Step 1: Mock API Call Simulation (실제로는 fetchDiagnosisScore 사용) ---
        const mockData = { score: Math.floor(Math.random() * 40 + 65), metadata: { context_switching_cost: Math.random() * 20 } };

        // --- Step 2: 핵심 비즈니스 로직 (가중치 적용 및 결함 감지) ---
        const CORE_FLAW_THRESHOLD = 70; // [근거: Developer 개인 메모리]
        let rawScore = mockData.score;

        // 가중치 기반 점수 계산 시뮬레이션 (실제 로직을 반영해야 함)
        rawScore = Math.min(100, rawScore + 5); // 안정성 확보를 위해 임시 조정

        const isFlawDetected = rawScore >= CORE_FLAW_THRESHOLD;

        // --- Step 3: Zone 및 메시지 결정 (Loss Aversion 기반) ---
        let currentZone: 'RED' | 'TEAL' | 'BLUE';
        let message: string;

        if (isFlawDetected && currentTimeSec > 120 && currentTimeSec < 240) { // [가정] Mid-roll CTA 구간
            // Red Zone: 공포 유발 극대화
            currentZone = 'RED';
            message = "⚠️ 경고: 당신의 문제는 노력이 아닙니다. 시스템 구조적 결함이 원인입니다."; // [근거: Developer 개인 메모리]
        } else if (isFlawDetected) {
            // Red Zone: 낮은 시간 구간에서도 감지될 경우
            currentZone = 'RED';
            message = "🚨 비정상 감지! 시스템 구조적 결함이 포착되었습니다.";
        } else if (rawScore > 40 && !isFlawDetected) {
             // Teal Zone: 분석 및 진단 과정
            currentZone = 'TEAL';
            message = `진단 중... 현재 점수 ${Math.round(rawScore)}점. 원인을 분석하고 있습니다.`;
        } else {
            // Blue Zone: 해소책 제시 (상품 구매 유도)
            currentZone = 'BLUE';
            const lossHours = Math.random() * 10 + 2; // 2~12시간 범위
            message = `이 시스템 구조적 결함은 약 ${lossHours.toFixed(1)}시간의 기회비용을 유발합니다. 해결책이 필요합니다.`; // [근거: Business Agent - User Journey Map]
        }

        setState({
            currentZone,
            rawScore,
            message,
            isFlawDetected,
        });

    }, [currentTimeSec]); // 시간이 바뀔 때마다 로직 재실행

    return state;
};