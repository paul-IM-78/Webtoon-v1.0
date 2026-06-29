/**
 * @fileoverview Scorecard Widget V2.0 컴포넌트: Designer 사양서 기반의 애니메이션 로직 구현
 */
import React, { useState, useEffect } from 'react';
import './ScorecardWidget.css'; // CSS 파일 필요

interface ScorecardProps {
    state: 'INITIAL' | 'CHARGING' | 'RED_ALERT' | 'ORDERED';
    rawScore: number;
    lossHours: number;
}

const ScorecardWidgetV2: React.FC<ScorecardProps> = ({ state, rawScore, lossHours }) => {
    const [glitchIntensity, setGlitchIntensity] = useState(0);

    useEffect(() => {
        if (state === 'RED_ALERT' || state === 'CHARGING') {
            // 1. 노이즈 패턴 및 깜빡임 효과 시뮬레이션 (Designer Spec 준수)
            const interval = setInterval(() => {
                setGlitchIntensity(Math.random() * 0.3); // 무작위 진동/깜빡임 강도 부여
            }, 150);
            return () => clearInterval(interval);
        }
    }, [state]);

    // Red Alert 메시지 로직 (Developer 개인 메모리 준수)
    const getRedMessage = (score: number): string => {
        if (score > 80) return "🚨 경고: 당신의 문제는 노력이 아닙니다. 내부 시스템의 구조적 결함이 원인입니다.";
        return "⚠️ 분석 중... 데이터 누락 또는 불일치 지점 감지됨.";
    };

    let alertMessage = "";
    if (state === 'RED_ALERT') {
        alertMessage = getRedMessage(rawScore);
    } else if (state === 'CHARGING') {
        alertMessage = "시스템 구조 분석 중... 데이터 연동 로직 검증 필요...";
    }


    return (
        <div className={`widget-container ${state === 'RED_ALERT' ? 'red-mode' : ''}`} style={{ opacity: state !== 'INITIAL' ? 1 : 0, filter: `hue-rotate(${(glitchIntensity * 360) % 360}deg)` }}>
            {/* 1. Global Alert Overlay (Noise Grain 시뮬레이션) */}
            <div className="overlay" style={{ opacity: state === 'RED_ALERT' ? 0.2 : 0, backgroundColor: 'rgba(255, 107, 107, 0.1)' }}></div>

            {/* 2. 위젯 본체 */}
            <div className="widget-core">
                <h2>🧬 진단 스코어카드 V2.0</h2>
                
                {/* Raw Score 표시 (깜빡임 효과 적용) */}
                <div className={`score-display ${state === 'RED_ALERT' ? 'glitch' : ''}`}>
                    <h1>{rawScore}</h1>
                    <p>Raw Diagnosis Score / 100</p>
                </div>

                {/* 경고 메시지 표시 */}
                <div className="alert-message">
                    <span role="img" aria-label="경고">🔥</span> {alertMessage}
                </div>

                {/* 손실 시간 강조 (핵심 판매 동기) */}
                <div className={`loss-display ${state === 'RED_ALERT' ? 'glitch' : ''}`}>
                    <h3>최소 구조적 결함 예상 시간</h3>
                    <p className="hours">{lossHours}시간</p>
                    <small>(Suggested Loss Hours)</small>
                </div>

                {/* CTA 버튼 (이 컴포넌트의 최종 목적지) */}
                 <button className={`cta-btn ${state === 'ORDERED' ? 'active' : ''}`} disabled={state !== 'RED_ALERT'}>
                    🔥 이 손실을 막고 싶다면, 지금 바로 시스템 점검 시작하기
                </button>
            </div>
        </div>
    );
};

export default ScorecardWidgetV2;