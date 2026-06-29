// DiagnosisWidget.tsx - V2.0 애니메이션 컴포넌트 (Designer Spec 반영)
import React from 'react';
import { useDiagnosisFlow } from '../../hooks/useDiagnosisFlow';

interface WidgetProps {
    currentTimeSec: number; // 부모 컴포넌트로부터 시간 받기
}

const DiagnosisWidget: React.FC<WidgetProps> = ({ currentTimeSec }) => {
    // 훅을 사용하여 실시간 상태 가져오기
    const diagnosisState = useDiagnosisFlow(currentTimeSec);
    
    const { currentZone, message } = diagnosisState;

    // 애니메이션 클래스 동적 할당 (Red/Teal/Blue)
    const zoneClass = `widget-zone-${currentZone.toLowerCase()}`; 

    return (
        <div className={`diagnosis-widget ${zoneClass} opacity-100 animate-pulse`}>
            <h2 className="text-xl font-bold mb-2">⚙️ [진단 점수 경보]</h2>
            <p className="text-lg text-white">{message}</p>
            {currentZone === 'RED' && (
                <div className="mt-4 p-3 bg-red-900 border-l-4 border-red-500">
                    🚨 **[핵심 메시지]** 잠시 후, 당신의 문제에 대한 구조적 결함 진단을 확인하세요.
                </div>
            )}
        </div>
    );
};

export default DiagnosisWidget;