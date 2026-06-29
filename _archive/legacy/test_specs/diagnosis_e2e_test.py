import pytest
# Mocking the actual API client and database connection for isolated testing.
from unittest.mock import MagicMock, patch
from src.services.score_processor import process_diagnosis_data # 가상의 서비스 레이어

@pytest.fixture(scope="module")
def mock_api():
    """Mock API Client setup."""
    return MagicMock()

# --- 🧪 테스트 케이스 그룹: Core Flaw Detection Flow ---

def test_happy_path_core_flaw_detected(mock_api):
    """✅ 성공 경로 (Raw Score > Threshold, Blue Zone 진입)"""
    # 임계값 초과 데이터 구성: 가중치가 높은 '프로세스 효율성'에 집중적으로 오답 응답 가정.
    diagnosis_data = {
        "user_metadata": {"email": "test@example.com", "source": "youtube"},
        "diagnosis_data": {
            "context_switching_cost": 15,  # 높은 비용 시뮬레이션
            "process_efficiency": 20      # 낮은 효율성 시뮬레이션
        }
    }

    # API 호출 및 결과 확인
    result = process_diagnosis_data(diagnosis_data)
    assert result['rawScore'] > 70 # CORE_FLAW_THRESHOLD와 동일한 로직 검증
    assert "message_blue" in result['messages']
    print("✅ Test Passed: Blue Zone (Core Flaw Detected)")

def test_boundary_case_warning_red(mock_api):
    """⚠️ 경계 조건 (Raw Score 근접, Yellow/Warning Zone)"""
    # 임계값에 아슬아슬하게 걸치는 데이터 구성.
    diagnosis_data = {
        "user_metadata": {"email": "test@example.com", "source": "instagram"},
        "diagnosis_data": {
            "context_switching_cost": 5,
            "process_efficiency": 10
        }
    }

    result = process_diagnosis_data(diagnosis_data)
    # 점수가 임계값보다 낮지만, 경고 메시지(Yellow)가 나와야 함.
    assert result['rawScore'] < 70
    assert "message_yellow" in result['messages'] # Yellow Zone 로직 검증

def test_fail_validation_missing_field(mock_api):
    """🐛 실패 경로 (Validation Error - 필수 필드 누락) [TC-API-002]"""
    # user_metadata에서 'email' 필드를 제거하여 400 Bad Request 시뮬레이션.
    invalid_data = {
        "user_metadata": {"source": "youtube"}, # email 누락!
        "diagnosis_data": {}
    }

    mock_api.post.side_effect = Exception("HTTP 400: Missing required field 'email'")
    
    # 프론트엔드에서 이 예외를 잡아서 사용자 친화적 오류 메시지를 보여주는지 검증 필요.
    try:
        process_diagnosis_data(invalid_data)
        pytest.fail("Expected validation error was not raised.")
    except Exception as e:
        assert "400" in str(e) and "email" in str(e)
        print("✅ Test Passed: Validation Error (Client must handle 400)")

# --- 📈 테스트 케이스 그룹: Data Flow & Monetization ---

def test_data_collection_flow(mock_api):
    """💾 데이터 수집 흐름 검증: 필수 메타데이터와 점수 저장을 확인."""
    diagnosis_data = {
        "user_metadata": {"email": "final@example.com", "source": "paid"},
        "diagnosis_data": {"process_efficiency": 50, "context_switching_cost": 10}
    }

    # 이 함수가 성공적으로 호출되면, 백엔드 DB에 {rawScore, user_metadata}가 저장되어야 합니다.
    result = process_diagnosis_data(diagnosis_data)
    assert result['status'] == "SUCCESS"
    print("✅ Test Passed: Data Collection Flow (Data must be persisted in CRM/DB)")