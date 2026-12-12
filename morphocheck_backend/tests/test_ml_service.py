from services.ml_service import get_ml_predictions


def test_predictions_are_deterministic_for_screen_and_report_consistency(monkeypatch):
    monkeypatch.setenv("ENABLE_EXPERIMENTAL_PREDICTIONS", "true")
    payload = {
        "age": 12,
        "gender": "erkak",
        "height": 150,
        "bmi": 24,
        "z_score": 2.4,
        "somatotype": "endomorf",
    }
    assert get_ml_predictions(payload) == get_ml_predictions(payload)


def test_synthetic_models_are_disabled_by_default(monkeypatch):
    monkeypatch.delenv("ENABLE_EXPERIMENTAL_PREDICTIONS", raising=False)
    assert get_ml_predictions({"age": 12}) == {}
