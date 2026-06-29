/**
 * @fileoverview Mid-roll 프로토타입 스캐폴드: 스토리라인과 위젯의 통합 프레임워크
 */
import React, { useState, useEffect } from 'react';
import ScorecardWidgetV2 from './ScorecardWidgetV2';
import { getDiagnosisResult, mockDiagnosisData } from '../mock/apiService';

const MidRollScaffold: React.FC = () => {
    // 상태 관리 정의 (Timeline Progression)
    const [widgetState, setWidgetState] = useState<'INITIAL' | 'CHARGING' | 'RED_ALERT' | 'ORDERED'>('INITIAL');
    const [diagnosisResult, setDiagnosisResult] = useState<{ rawScore: number, suggestedLossHours: number } | null>(null);

    // 🎬 스토리라인 기반의 시간 흐름 시뮬레이션 (useEffect 사용)
    useEffect(() => {
        let timer: NodeJS.Timeout;

        const runTimeline = async () => {
            // 1. [3:00 - 3:15] 전환점 / Shocking Stat -> 위젯 호출 준비
            await new Promise(resolve => setTimeout(resolve, 2000)); // 대본 지연 시간 시뮬레이션

            setWidgetState('CHARGING');
            console.log("🚀 Timeline State Change: CHARGING");

            // 2. [3:15 - 3:45] 진단 과정 및 데이터 로딩 (API 호출)
            const result = await getDiagnosisResult(mockDiagnosisData);
            setDiagnosisResult(result);

            await new Promise(resolve => setTimeout(resolve, 2000)); // 분석 시간 시뮬레이션

            // 3. [3:45 - 4:15] 결함 발견 및 Red Alert (최대 공포 유발)
            setWidgetState('RED_ALERT');
            console.log("🚨 Timeline State Change: RED_ALERT");

            await new Promise(resolve => setTimeout(resolve, 3000)); // 절박감 유지 시간 시뮬레이션

            // 4. [4:15 - 5:00] 해결책 제시 및 CTA (Order/Conversion)
            setWidgetState('ORDERED');
            console.log("✅ Timeline State Change: ORDERED");
        };

        runTimeline();

        return () => clearTimeout(timer);
    }, []);

    const renderContent = () => {
        if (widgetState === 'INITIAL') {
            return <div className="scene-text">... 3:00 ~ 3:15. 경고 메시지 등장 준비 중 ...</div>;
        }

        // 위젯 컴포넌트가 모든 로직을 처리합니다.
        if (!diagnosisResult) return null;

        return (
            <ScorecardWidgetV2
                state={widgetState}
                rawScore={diagnosisResult.rawScore}
                lossHours={diagnosisResult.suggestedLossHours}
            />
        );
    };


    return (
        <div className="mid-roll-scaffold-container">
            <h1>🎬 Mid-roll 프로토타입 스캐폴드: 구조적 결함 시간</h1>
            <p className="instruction">이 영역은 3:00~5:00 구간의 영상 흐름을 시뮬레이션하며, 위젯의 상태 변화에 따라 애니메이션과 메시지가 동적으로 변경됩니다.</p>

            <div className="video-viewport">
                {/* 배경 비주얼 (가정) */}
                <div className={`visual-background ${widgetState === 'RED_ALERT' ? 'alert-bg' : ''}`}></div>
                
                {renderContent()}
            </div>
        </div>
    );
};

export default MidRollScaffold;