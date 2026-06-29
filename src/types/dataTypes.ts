/**
 * @fileoverview 프로젝트에서 사용되는 데이터 타입 정의
 */
export interface DiagnosisData {
    rawScore: number; // 0 ~ 100 사이의 점수
    diagnosisDate: string;
}

export type WidgetState = 'INITIAL' | 'CHARGING' | 'RED_ALERT' | 'ORDERED';