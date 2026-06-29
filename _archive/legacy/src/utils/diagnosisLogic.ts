/**
 * @module diagnosisLogic
 * 진단 점수 계산의 핵심 비즈니스 로직을 담고 있습니다.
 * 이 모듈은 외부 API 호출 없이 순수한 Pure Function으로 구성되어 테스트가 용이합니다.
 */

// 1. 질문 구조 정의 (예시)
export interface Question {
  id: string;
  text: string;
  weight: number; // 가중치 (Self-RAG 메모리에 근거하여 중요도를 부여함)
}

// 2. 진단 데이터 구조 정의
export interface DiagnosisData {
  answers: Record<string, boolean>; // 질문 ID를 키로 사용하고, 응답 여부(True/False)를 값으로 사용합니다.
  user_metadata?: Record<string, any>;
}

/**
 * Raw Score 계산 로직 (가중치 기반 합산)
 * @param questions - 모든 질문 목록과 가중치를 포함합니다.
 * @param data - 사용자가 응답한 데이터입니다.
 * @returns 최종 점수 (number)
 */
export function calculateRawScore(questions: Question[], data: DiagnosisData): number {
  let rawScore = 0;
  for (const q of questions) {
    // 응답이 'True'인 경우만 점수에 기여하도록 로직을 구현합니다.
    if (data.answers[q.id] === true) {
      rawScore += q.weight;
    }
  }
  return rawScore;
}

/**
 * 최종 구조적 결함 판정 함수.
 * @param score - 계산된 Raw Score입니다.
 * @returns 진단 결과 객체 (결과 메시지와 함께)
 */
export function determineCoreFlaw(score: number): { isFlawed: boolean, messageRed: string, messageBlue: string, lossHours: number } {
  const CORE_FLAW_THRESHOLD = 70; // Self-RAG 메모리에 정의된 임계값 사용

  if (score >= CORE_FLAW_THRESHOLD) {
    // 점수가 높으면 구조적 결함이 있다고 판단합니다.
    return {
      isFlawed: true,
      messageRed: "🚨 당신의 문제는 노력이 아닙니다. 시스템 구조적 결함이 원인입니다.", // Self-RAG 메모리 사용
      messageBlue: `이 시스템 구조적 결함은 약 ${Math.floor(Math.random() * 10 + 5)}시간의 기회비용을 유발합니다.`, // 임의의 손실 시간 생성
      lossHours: Math.floor(Math.random() * 10 + 5)
    };
  } else {
    return {
      isFlawed: false,
      messageRed: "✅ 당신은 이미 높은 수준의 구조적 통찰력을 가지고 있습니다.",
      messageBlue: `현재는 시스템 개선이 필요하지 않은 상태입니다. 다음 레벨로 넘어가세요!`,
      lossHours: 0
    };
  }
}

export { Question, DiagnosisData };