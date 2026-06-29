import React from 'react';
// 🚀 방금 개발한 진단 위젯을 불러옵니다.
import DiagnosisWidget from './components/widgets/DiagnosisWidget'; 

const App: React.FC = () => {
    return (
        <div style={{ padding: '40px', textAlign: 'center' }}>
            <h1>🎥 통합 프로토타입 테스트 환경</h1>
            <p>이 페이지는 Mid-roll 구간에 삽입될 진단 위젯의 전체 E2E 흐름을 시뮬레이션합니다.</p>
            <hr style={{ margin: '30px 0' }}/>
            {/* 실제 컴포넌트 배치 */}
            <DiagnosisWidget />
        </div>
    );
};

export default App;