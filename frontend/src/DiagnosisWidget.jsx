import React, { useState, useCallback } from 'react';
import './DiagnosisWidget.css'; // 스타일은 별도 파일로 관리한다고 가정합니다.

// --- API 호출 시뮬레이션 함수 (실제로는 axios 등으로 백엔드 엔드포인트 호출) ---
const callFunnelAPI = async (data) => {
  console.log("Calling Funnel Processor API with:", data);
  // 실제 환경에서는 다음과 같이 백엔드 URL을 사용합니다:
  // const response = await axios.post('YOUR_BACKEND_URL/process-diagnosis', data);
  
  return new Promise(resolve => {
    setTimeout(() => {
      if (data.context_switching_cost < 3) { // 임의 조건 설정
        resolve({
          success: false,
          message: "당신의 문제는 노력이 아닙니다. 내부 시스템의 구조적 결함이 원인입니다.",
          loss_hours: Math.floor(Math.random() * 10 + 5), // 5~14시간 손실 시뮬레이션
        });
      } else {
         resolve({
            success: true,
            message: "진단 점수가 정상 범위에 있습니다.",
            loss_hours: 0,
          });
      }
    }, 1200); // API 지연 시간 시뮬레이션
  });
};

// --- 핵심 컴포넌트: 인터랙티브 위젯 ---
const DiagnosisWidget = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);
  const totalSteps = 5; // MVP 단계 수 정의

  // 질문 및 가중치 데이터 (가장 구조적 결함이 큰 영역 위주로 배치)
  const questions = [
    { id: 'q1', text: "프로세스 비효율성:", weight: 3, type: 'radio', options: ['매우 높음', '보통', '낮음'] },
    { id: 'q2', text: "핵심 정보 전달 채널의 병목 현상:", weight: 4, type: 'radio', options: ['항상 발생', '가끔 발생', '거의 없음'] },
    { id: 'q3', text: "팀 간 커뮤니케이션 문서화 수준:", weight: 2, type: 'select', options: ['매우 체계적', '개별 파일에 산재', '구두 전달 위주'] },
    { id: 'q4', text: "의사결정 과정에서의 지연 정도:", weight: 3, type: 'radio', options: ['수시로 발생 (일주일 이상)', '가끔 지연됨 (2~3일)', '거의 즉각적'] },
    { id: 'q5', text: "핵심 업무에 집중하는 시간 확보 난이도:", weight: 4, type: 'radio', options: ['매우 어려움 (산만함 최다)', '어느 정도 가능함', '높은 몰입도가 유지됨'] }
  ];

  const handleAnswer = useCallback((id, value) => {
    setAnswers(prev => ({ ...prev, [id]: value }));
  }, []);

  const handleSubmitAndAnalyze = async () => {
    if (Object.keys(answers).length < totalSteps) {
      alert("모든 질문에 응답해주세요.");
      return;
    }

    setIsLoading(true);
    setResult(null);

    // 1. 백엔드 API 호출 준비: 현재까지의 답변을 구조화하여 전송
    const diagnosisData = {
        user_metadata: { user_id: "temp_widget_user" },
        diagnosis_data: answers, // 모든 질문 응답값 포함
        context_switching_cost: parseFloat(answers.q2 === '항상 발생' ? 7 : 3) // 예시로 점수 매핑
    };

    // 2. API 호출 및 결과 처리
    const apiResult = await callFunnelAPI(diagnosisData);
    setIsLoading(false);

    if (!apiResult.success && apiResult.loss_hours > 0) {
      setResult({
        title: "⚠️ 경고: 구조적 결함 감지",
        message: `${apiResult.message} 당신은 최소 ${apiResult.loss_hours}시간 이상의 기회비용을 유발하고 있습니다.`,
        cta_button: "/download-diagnosis-score" // 다운로드 링크로 유도
      });
    } else {
       setResult({
        title: "✅ 진단 완료",
        message: `${apiResult.message} 현재 시스템 구조는 안정적입니다. 더 나은 성과를 위한 최적화 가이드를 확인해 보세요.`,
        cta_button: "/next-level-optimization" // 다음 상품 페이지로 유도
      });
    }
  };

  const QuestionCard = ({ question }) => {
    const currentAnswer = answers[question.id];

    // 타입별 렌더링 분기 처리
    if (question.type === 'radio') {
        return (
            <div className="option-group">
                {question.options.map(option => (
                    <label key={option} className={`radio-option ${currentAnswer === option ? 'selected' : ''}`}>
                        <input 
                            type="radio" 
                            name={question.id} 
                            value={option} 
                            checked={currentAnswer === option} 
                            onChange={() => handleAnswer(question.id, option)} 
                            disabled={isLoading}
                        />
                        {option}
                    </label>
                ))}
            </div>
        );
    } else if (question.type === 'select') {
         return (
            <div className="select-group">
                <select 
                    value={currentAnswer || ""} 
                    onChange={(e) => handleAnswer(question.id, e.target.value)} 
                    disabled={isLoading}
                >
                    <option value="" disabled>선택하세요</option>
                    {question.options.map(option => (
                        <option key={option} value={option}>{option}</option>
                    ))}
                </select>
            </div>
        );
    }
    return null;
  };

  return (
    <div className="diagnosis-widget">
      <h1>🧠 구조적 결함 진단 점수 위젯</h1>
      
      {/* 1. 질문 영역 */}
      {!result && !isLoading ? (
        <>
          <p className="step-indicator">STEP {currentStep + 1}/{totalSteps}: {questions[currentStep].text}</p>
          <div className="question-card">
            <h2>Q.{currentStep + 1}. {questions[currentStep].text}</h2>
            <QuestionCard question={questions[currentStep]} />
          </div>
          <button 
            onClick={() => setCurrentStep(prev => Math.min(prev + 1, totalSteps - 1))} 
            disabled={!answers[questions[currentStep]?.id] || isLoading}
            className="next-button"
          >
            {currentStep === totalSteps - 1 ? "결과 확인하기" : "다음 질문으로 ⚙️"}
          </button>
        </>
      ) : (
        /* 2. 로딩/결과 영역 */
        isLoading ? (
          <div className="loading-state">
            <p>📊 데이터를 분석 중입니다... 시스템 구조 결함을 찾고 있어요...</p>
            {/* 로딩 스피너 애니메이션 */}
          </div>
        ) : result && (
          <div className={`result-container ${result.title.includes('경고') ? 'red-alert' : 'blue-safe'}`}>
             <h1>{result.title}</h1>
              <p>{result.message}</p>
              <a href={result.cta_button} className="final-cta">
                지금, 구조적 문제 해결을 위한 점수 다운로드 받기 🚀
              </a>
          </div>
        )
      )}

    </div>
  );
};

export default DiagnosisWidget;