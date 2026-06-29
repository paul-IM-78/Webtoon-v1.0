import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import ScoreWidget from '../components/ScoreWidget/ScoreWidget';
// Mock the API Service layer to control responses for testing purposes
import * as apiService from '../components/ScoreWidget/apiService';

// --- 1. MOCKING SETUP ---
// 모든 테스트에서 apiService가 실제 백엔드를 호출하지 않도록 목킹합니다.
jest.mock('../components/ScoreWidget/apiService', () => ({
    calculateAndSubmit: jest.fn(), // 사용자가 점수를 계산하고 제출하는 함수를 모킹
}));

describe('E2E ScoreWidget Integration Test Suite (Tech Spec v3.1)', () => {
    // 테스트 시작 전 초기화
    beforeEach(() => {
        jest.clearAllMocks();
        // 기본적으로 성공적인(Flaw Detected) API 응답을 설정하여 재사용성을 높입니다.
        apiService.calculateAndSubmit.mockResolvedValue({
            isCoreFlawDetected: true,
            rawScore: 85,
            contextSwitchCostHours: "10-15", // Mock된 손실 시간
            messageRed: "당신의 문제는 노력이 아닙니다. 시스템 구조적 결함이 원인입니다.",
            messageBlue: `이 시스템 구조적 결함은 약 ${'10-15'}시간의 기회비용을 유발합니다.`,
        });
    });

    // ===============================================
    // 🟢 TEST CASE 1: 성공 경로 (Critical Flaw Detected - 강제 전환)
    // T+5s~T+7s 시퀀스에서 Core Flaw가 감지되어 다운로드 게이트로 유도되는지 검증.
    test('1. Success Path: Score > CORE_FLAW_THRESHOLD -> Red Zone & Download Gate Activation', async () => {
        render(<ScoreWidget />);

        // 1. 위젯이 정상적으로 로드되고 점수 계산을 시도하는지 확인 (T+5s 트리거 가정)
        expect(screen.getByRole('button', /진단 시작/i)).toBeInTheDocument();
        await screen.findByText(/시스템 구조적 결함/); // Core Flaw 메시지 등장 대기

        // 2. API 호출이 시뮬레이션된 성공 흐름을 따르는지 확인 (Mocked Success Path)
        expect(apiService.calculateAndSubmit).toHaveBeenCalledTimes(1);

        // 3. 최종 결과가 Red Zone의 핵심 메시지와 함께 표시되는지 확인
        const flawMessage = screen.getByText(/시스템 구조적 결함이 원인입니다/i);
        expect(flawMessage).toBeVisible();

        // 4. 다운로드 CTA (최종 게이트)가 강제적으로 활성화되어 있는지, 그리고 클릭 가능한지 확인
        const downloadButton = screen.queryByRole('button', /점수카드 다운로드/i);
        expect(downloadButton).toBeInTheDocument();
    });

    // ===============================================
    // 🟡 TEST CASE 2: 경고 경로 (Neutral Flaw - 학습 유도)
    // Score가 임계값 이하일 때, 구조적 결함을 인지시키되 다운로드까지 강제하지 않고 다음 단계 학습을 유도하는지 검증.
    test('2. Neutral Path: Score < CORE_FLAW_THRESHOLD -> Blue Zone & Next Step Guidance', async () => {
        // ⭐️ Mocking Overwrite: 실패 케이스를 위해 API 응답을 재정의합니다. (예: 점수 40점)
        apiService.calculateAndSubmit.mockResolvedValue({
            isCoreFlawDetected: false, // 핵심 결함 없음
            rawScore: 40,
            contextSwitchCostHours: "1-3",
            messageRed: "", // Red 메시지 비활성화
            messageBlue: `당신의 문제는 ${'1-3'}시간의 기회비용을 유발합니다. 하지만 개선 가능성이 높습니다.`,
        });

        render(<ScoreWidget />);

        // 1. 위젯 로드 및 점수 계산 시도 (동일 과정)
        await screen.findByText(/시스템 구조적 결함/); // T+5s~T+7s 경과 후 결과 표시 확인

        // 2. 최종 메시지가 Red 대신 Blue Tone으로 바뀌어 표시되는지 확인
        const blueMessage = screen.getByText(/개선 가능성이 높습니다/i);
        expect(blueMessage).toBeVisible();

        // 3. 다운로드 버튼은 비활성화되거나, '다음 단계 학습' CTA로 대체되어야 함
        const downloadButton = screen.queryByRole('button', /점수카드 다운로드/i);
        // 이 경우, 다운로드 게이트가 아닌 다른 행동(예: 무료 체크리스트 받기)으로 유도하는 버튼이 나와야 합니다.
        expect(downloadButton).not.toBeInTheDocument(); 
    });

    // ===============================================
    // 🔴 TEST CASE 3: 오류 경로 (API Validation Failure - 필수 검증)
    // 백엔드 API가 데이터를 받지 못하거나 유효성 검증에 실패했을 때, 프론트엔드가 크래시 없이 에러를 처리하는지 검증.
    test('3. Error Path: Backend 400 Bad Request -> Graceful Failure Handling', async () => {
        // ⭐️ Mocking Overwrite: API가 필수 필드 누락으로 실패하는 상황을 시뮬레이션합니다. (근거: TC-API-002)
        const mockErrorResponse = new Error('Invalid Data Input');
        mockErrorResponse.status = 400;
        mockErrorResponse.message = 'Validation Failed: Email field is missing.';

        apiService.calculateAndSubmit.mockRejectedValue(mockErrorResponse); // Reject로 처리하여 에러 발생 시뮬레이션

        render(<ScoreWidget />);

        // 1. API 호출이 실패하는 것을 확인
        expect(apiService.calculateAndSubmit).toHaveBeenCalledTimes(1);
        
        // 2. 크래시 없이, 사용자 친화적인 오류 메시지가 표시되어야 함 (가장 중요!)
        await waitFor(() => {
            const errorMessage = screen.getByText(/데이터 입력에 문제가 발생했습니다/i); // 예외 처리 컴포넌트에서 정의된 메시지
            expect(errorMessage).toBeVisible();
        });

        // 3. 사용자에게 어떤 필드가 문제인지 구체적으로 안내하는 로직이 작동해야 함 (개발자 메모리 기반)
        const detailedError = screen.getByText(/Email field is missing/i);
        expect(detailedError).toBeVisible();
    });
});