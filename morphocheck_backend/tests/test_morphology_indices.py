import copy
import hashlib
import json
import math
from pathlib import Path
from types import SimpleNamespace

import pytest

from services.morphology_indices import (
    MODEL_VERSION,
    REFERENCE,
    REFERENCE_BYTES,
    REFERENCE_SHA256,
    REFERENCE_VERSION,
    calculate_morphology_indices,
    category_for_score,
    export_values,
    report_rows,
    validate_reference,
)


def profile(sex="M", band=48, zq=0, zffmi=0, zrl=0, zrm=0):
    row = next(
        r
        for r in REFERENCE["strata"]
        if r["sex"] == sex and r["band_from_month"] == band
    )
    values = {
        key: row["features"][key]["mean"] + z * row["features"][key]["sd"]
        for key, z in zip(("q", "ffmi", "rl", "rm"), (zq, zffmi, zrl, zrm), strict=True)
    }
    height = 110
    lu = values["q"] * height / (1 + values["rl"])
    ll = lu * values["rl"]
    return {
        "age_months": band + 1.25,
        "sex": sex,
        "height_cm": height,
        "upper_arm_length_cm": lu * 0.55,
        "forearm_length_cm": lu * 0.45,
        "thigh_length_cm": ll * 0.55,
        "calf_length_cm": ll * 0.45,
        "ffm_kg": values["ffmi"] * (height / 100) ** 2,
        "arm_right_lean_kg": 1,
        "arm_left_lean_kg": 1,
        "leg_right_lean_kg": values["rm"],
        "leg_left_lean_kg": values["rm"],
        "bia_source": "device_measured",
        "provenance": {
            "device_model": "Synthetic device",
            "measurement_method": "Synthetic protocol",
            "measurement_date": "2026-12-12",
        },
    }


def patient_and_bia(args):
    measurements = {
        "shoulder_length": args["upper_arm_length_cm"],
        "arm_elbow_length": args["forearm_length_cm"],
        "thigh_length": args["thigh_length_cm"],
        "calf_length": args["calf_length_cm"],
    }
    bia = {
        "ffm_measured_kg": args["ffm_kg"],
        "source": args["bia_source"],
        **args["provenance"],
        "segmental_lean_mass": {
            "right_arm": args["arm_right_lean_kg"],
            "left_arm": args["arm_left_lean_kg"],
            "right_leg": args["leg_right_lean_kg"],
            "left_leg": args["leg_left_lean_kg"],
        },
    }
    return measurements, bia


def test_reference_integrity_and_no_participant_data():
    validate_reference(REFERENCE)
    assert hashlib.sha256(REFERENCE_BYTES).hexdigest() == REFERENCE_SHA256
    assert (
        REFERENCE["source_sha256"]
        == "c62808b3bd878764abf40fa797cac3f7d4f0a0a870cc780dd1be5e00ac2205bc"
    )
    assert REFERENCE["reference_fit_uses_all_2038"] is True
    assert REFERENCE["bia_height_eligible_n"] == 1746
    assert all(
        v["matching_workbook_rounded_3dp"] == 2038
        for v in REFERENCE["indices"].values()
    )
    assert len(REFERENCE["strata"]) == 16


@pytest.mark.parametrize("sex", ["M", "F"])
@pytest.mark.parametrize("band", range(36, 79, 6))
@pytest.mark.parametrize("contrast", [-2, 0, 2])
def test_exact_signed_formulas_all_strata(sex, band, contrast):
    args = profile(sex, band, zq=contrast, zffmi=0.25, zrl=-contrast, zrm=0.5)
    original = copy.deepcopy(args)
    actual = calculate_morphology_indices(**args)
    assert actual["suyomi"]["value"] == pytest.approx(
        (contrast - 0.25) / REFERENCE["indices"]["suyomi"]["scale_sd"], abs=1e-12
    )
    assert actual["smmi"]["value"] == pytest.approx(
        (-contrast - 0.5) / REFERENCE["indices"]["smmi"]["scale_sd"], abs=1e-12
    )
    assert actual["reference_version"] == REFERENCE_VERSION
    assert args == original


def test_equal_z_is_zero_and_large_contrasts_are_not_clipped():
    result = calculate_morphology_indices(
        **profile(zq=0.5, zffmi=0.5, zrl=-0.5, zrm=-0.5)
    )
    assert result["suyomi"]["value"] == pytest.approx(0, abs=1e-12)
    assert result["smmi"]["value"] == pytest.approx(0, abs=1e-12)
    assert calculate_morphology_indices(**profile(zq=150))["suyomi"]["value"] > 100


@pytest.mark.parametrize("key", ["suyomi", "smmi"])
def test_raw_inclusive_percentiles(key):
    spec = REFERENCE["indices"][key]
    lo, hi = spec["candidate_p10"], spec["candidate_p90"]
    assert category_for_score(lo, lo, hi) == category_for_score(hi, lo, hi) == "within"
    assert category_for_score(math.nextafter(lo, -math.inf), lo, hi) == "below"
    assert category_for_score(math.nextafter(hi, math.inf), lo, hi) == "above"
    assert category_for_score(None, lo, hi) is None


@pytest.mark.parametrize(
    "age,band",
    [
        (35.999, None),
        (36, 36),
        (41.999, 36),
        (42, 42),
        (77.999, 72),
        (78, 78),
        (80.999, 78),
        (81, None),
        (None, None),
        (float("nan"), None),
    ],
)
def test_exact_age_boundaries(age, band):
    args = profile()
    args["age_months"] = age
    actual = calculate_morphology_indices(**args)
    assert actual["age_band"] == (
        {"from_month": band, "to_completed_month": band + 5} if band else None
    )
    assert (actual["suyomi"]["value"] is not None) == (band is not None)


@pytest.mark.parametrize(
    "field",
    [
        "ffm_kg",
        "arm_right_lean_kg",
        "arm_left_lean_kg",
        "leg_right_lean_kg",
        "leg_left_lean_kg",
    ],
)
@pytest.mark.parametrize("value", [None, 0, -1, float("nan"), float("inf"), True])
def test_missing_or_invalid_bia_has_independent_availability(field, value):
    args = profile()
    args[field] = value
    actual = calculate_morphology_indices(**args)
    unavailable = "suyomi" if field == "ffm_kg" else "smmi"
    available = "smmi" if unavailable == "suyomi" else "suyomi"
    assert actual[unavailable]["value"] is None
    assert actual[unavailable]["reason"]
    assert actual[available]["status"] == "available"
    json.dumps(actual, allow_nan=False)


@pytest.mark.parametrize(
    "field",
    [
        "upper_arm_length_cm",
        "forearm_length_cm",
        "thigh_length_cm",
        "calf_length_cm",
        "height_cm",
        "sex",
    ],
)
@pytest.mark.parametrize("value", [None, 0, -1, float("nan"), float("inf")])
def test_invalid_shared_inputs_are_unavailable(field, value):
    args = profile()
    args[field] = value
    actual = calculate_morphology_indices(**args)
    assert actual["suyomi"]["value"] is actual["smmi"]["value"] is None
    json.dumps(actual, allow_nan=False)


@pytest.mark.parametrize("height,available", [(94.99, False), (95, True)])
def test_bia_height_gate(height, available):
    args = profile()
    args["height_cm"] = height
    assert (
        calculate_morphology_indices(**args)["suyomi"]["value"] is not None
    ) == available


@pytest.mark.parametrize(
    "source", [None, "admin_input", "model_estimated", "anthropometry_estimate"]
)
def test_no_imputation_or_unverified_measurements(source):
    args = profile()
    args["bia_source"] = source
    result = calculate_morphology_indices(**args)
    assert result["suyomi"]["value"] is result["smmi"]["value"] is None


def test_provenance_and_per_input_source_are_enforced():
    args = profile()
    args["provenance"] = {}
    assert calculate_morphology_indices(**args)["suyomi"]["value"] is None
    args = profile()
    args["segmental_lean_source"] = "model_estimated"
    actual = calculate_morphology_indices(**args)
    assert actual["suyomi"]["value"] is not None
    assert actual["smmi"]["value"] is None


def test_invalid_reference_never_computes_or_emits_nonfinite_values():
    for mutate in (
        lambda r: r["strata"][0]["features"]["q"].update(sd=0),
        lambda r: r["indices"]["smmi"].update(scale_sd=0),
        lambda r: r["indices"]["smmi"].update(candidate_p10=float("nan")),
    ):
        ref = copy.deepcopy(REFERENCE)
        mutate(ref)
        actual = calculate_morphology_indices(**profile(), reference=ref)
        assert actual["suyomi"]["value"] is None
        assert actual["suyomi"]["reason"] == "invalid_reference"
        json.dumps(actual, allow_nan=False)


def test_cm_to_m_conversion_and_region_does_not_select_reference():
    args = profile()
    actual = calculate_morphology_indices(**args, region="Toshkent")
    assert actual["raw"]["ffmi"] == pytest.approx(args["ffm_kg"] / 1.1**2)
    other = calculate_morphology_indices(**args, region="Jizzax")
    assert actual["suyomi"] == other["suyomi"]
    assert actual["smmi"] == other["smmi"]


def test_release_gate_and_cache_partition(monkeypatch):
    from services.analyze_workflow_service import _analysis_cache_payload

    patient = SimpleNamespace(model_dump=lambda **kwargs: {})
    dev = _analysis_cache_payload(patient, "en")
    monkeypatch.setenv("APP_ENV", "production")
    actual = calculate_morphology_indices(**profile())
    assert actual["suyomi"]["reason"] == "reference_pending_author_release"
    prod = _analysis_cache_payload(patient, "en")
    assert dev != prod
    assert prod["reference_version"] == REFERENCE_VERSION


def test_patient_research_admin_and_report_contracts_agree():
    from models.schemas import BodyCompositionInput, PatientData
    from routers.admin_router import build_admin_xlsx_index_values
    from routers.research_router import build_research_index_export_values
    from services.analyze_service import calculate_bmi

    args = profile(zq=1.23456, zrm=-0.5)
    measurements, bia = patient_and_bia(args)
    patient = PatientData.model_construct(
        age=4,
        age_total_months=args["age_months"],
        gender="erkak",
        height=110,
        weight=22,
        chest=55,
        region="Jizzax",
        district=None,
        mahalla=None,
        address=None,
        body_composition=BodyCompositionInput(**bia),
        **measurements,
    )
    actual = calculate_bmi(patient, {}, "en")["indices"]
    snapshot = actual["morphology_indices"]
    expected = calculate_morphology_indices(**args)
    assert snapshot["suyomi"] == expected["suyomi"]
    assert snapshot["smmi"] == expected["smmi"]
    assert not {"hmai", "mii", "adi", "mcri"}.intersection(actual)
    admin = build_admin_xlsx_index_values(
        SimpleNamespace(morphology_indices=snapshot), {"ffm": 999}, {}
    )
    research = SimpleNamespace(
        morphology_indices=snapshot, chest_standing_height=0, weight=0
    )
    exported = build_research_index_export_values(research, "en")
    assert admin == export_values(snapshot)
    for key in ("suyomi", "smmi", "morphology_reference_version"):
        assert admin[key] == exported[key]
    for key, row in zip(("suyomi", "smmi"), report_rows(snapshot, "en"), strict=True):
        assert row[1] == f"{snapshot[key]['value']:.3f}"
        assert snapshot[key]["value"] != round(snapshot[key]["value"], 3)


def test_frontend_report_names_match_and_are_complete():
    root = Path(__file__).resolve().parents[2]
    server = json.loads(
        (root / "morphocheck_backend/data/morphology_labels.json").read_text(
            encoding="utf-8"
        )
    )
    client = json.loads(
        (root / "src/data/morphologyLabels.json").read_text(encoding="utf-8")
    )
    assert client == server
    assert {"uz", "uz-Cyrl", "ru", "en", "kz", "ky", "tg", "tm", "tr"} <= server.keys()
    assert all(
        len(labels[key]) > 30 and "?" not in labels[key]
        for labels in server.values()
        for key in ("suyomi", "smmi")
    )


def test_import_bia_json_keeps_measured_values_and_rejects_invalid_payloads():
    from routers.research_router import coerce_import_value, map_import_headers
    from services.bia_import import parse_bia_import

    _, bia = patient_and_bia(profile())
    raw = json.dumps(bia)
    assert parse_bia_import(raw) == bia
    assert coerce_import_value("body_composition_raw", raw) == bia
    assert (
        map_import_headers(["subject_code", "body_composition_raw"], True)[1]
        == "body_composition_raw"
    )
    for invalid in ('{"ffmMeasuredKg":NaN}', '{"unknown":1}', "[1,2]", "broken"):
        with pytest.raises(ValueError):
            parse_bia_import(invalid)


def test_permissions_hide_morphology_inputs_and_derived_values():
    from utils.admin_permissions import filter_payload_by_permissions

    snapshot = calculate_morphology_indices(**profile())
    payload = {
        "morphology_indices": snapshot,
        **export_values(snapshot),
        "analysis": {"indices": {"morphology_indices": snapshot}},
    }
    for permissions in ({"bioimpedance": False}, {"arm_elbow_length": False}):
        actual = filter_payload_by_permissions(payload, permissions)
        assert "morphology_indices" not in actual
        assert "suyomi" not in actual
        assert "morphology_indices" not in actual["analysis"]["indices"]
    assert payload["morphology_indices"] == snapshot


def test_regional_statistics_do_not_mix_versions_or_invent_missing_scores():
    from services.morphology_indices import regional_summary

    first = calculate_morphology_indices(**profile())
    second = {**first, "reference_version": "future-version"}
    result = regional_summary(
        [("Jizzax", first), ("Jizzax", first), ("Jizzax", second), ("Other", None)]
    )
    assert len(result) == 4
    assert sorted(row["n"] for row in result) == [1, 1, 2, 2]
    assert all(row["sd"] == 0 for row in result if row["n"] == 2)


def test_snapshot_migration_is_additive_reversible_and_preserves_history():
    import importlib.util

    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    from sqlalchemy import create_engine, inspect, text

    path = (
        Path(__file__).resolve().parents[1]
        / "alembic/versions/20261212_1200_a83f17c2d901_morphology_indices.py"
    )
    spec = importlib.util.spec_from_file_location("morphology_migration", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        for table in ("patient_analysis", "research_records"):
            connection.execute(
                text(
                    f"CREATE TABLE {table} (id INTEGER PRIMARY KEY, legacy_payload TEXT)"
                )
            )
            connection.execute(
                text(f"INSERT INTO {table} VALUES (1, 'historical-scores')")
            )
        module.op = Operations(MigrationContext.configure(connection))
        module.upgrade()
        module.upgrade()
        assert connection.execute(
            text("SELECT legacy_payload, morphology_indices FROM patient_analysis")
        ).one() == ("historical-scores", None)
        module.downgrade()
        assert "morphology_indices" not in {
            c["name"] for c in inspect(connection).get_columns("patient_analysis")
        }
        assert (
            connection.execute(
                text("SELECT legacy_payload FROM research_records")
            ).scalar()
            == "historical-scores"
        )


def test_research_api_persists_versioned_device_measurements():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session
    from sqlalchemy.pool import StaticPool

    from models.base import Base
    from models.user import User
    from routers.research_router import router
    from utils.database import get_db
    from utils.security import create_access_token

    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    _, bia = patient_and_bia(profile())
    with Session(engine) as db:
        db.add(
            User(
                id=1,
                name="Synthetic",
                role="researcher",
                email="synthetic@example.test",
            )
        )
        db.commit()
        app = FastAPI()
        app.include_router(router, prefix="/api/research")
        app.dependency_overrides[get_db] = lambda: db
        with TestClient(app) as client:
            headers = {
                "Authorization": f"Bearer {create_access_token({'sub': 'user:1'})}"
            }
            response = client.post(
                "/api/research/",
                headers=headers,
                json={
                    "subject_code": "SYNTHETIC-QA",
                    "gender": "boy",
                    "birth_date": "2022-11-01",
                    "examination_date": "2026-12-12",
                    "chest_standing_height": 110,
                    "weight": 22,
                    "shoulder_length": 18,
                    "forearm_length": 15,
                    "thigh_length": 36,
                    "calf_length": 30,
                    "body_composition_raw": bia,
                },
            )
            assert response.status_code == 200, response.text
            saved = response.json()
            snapshot = saved["morphology_indices"]
            assert snapshot["model_version"] == MODEL_VERSION
            assert (
                snapshot["suyomi"]["status"]
                == snapshot["smmi"]["status"]
                == "available"
            )
            read = client.get(f"/api/research/{saved['id']}", headers=headers)
            assert read.status_code == 200
            assert read.json()["morphology_indices"] == snapshot
            from io import BytesIO

            from openpyxl import load_workbook

            from services.morphology_indices import text

            download = client.get("/api/research/export/xlsx?lang=en", headers=headers)
            assert download.status_code == 200, download.text
            workbook = load_workbook(BytesIO(download.content), data_only=True)
            sheet = workbook["Research Data"]
            column_names = [cell.value for cell in sheet[1]]
            for key in ("suyomi", "smmi"):
                cell = sheet.cell(2, column_names.index(text("en")[key]) + 1)
                assert cell.value == pytest.approx(snapshot[key]["value"], abs=1e-12)
                assert cell.number_format == "0.000"
                assert (
                    sheet.cell(2, column_names.index(f"{key} classification") + 1).value
                    == snapshot[key]["classification"]
                )
            provenance = list(workbook["Value sources"].values)
            assert any(row[1:] == ("ffm", "measured") for row in provenance[1:])
            assert any(
                row[1:] == ("segmental_lean_mass", "device_measured")
                for row in provenance[1:]
            )
    engine.dispose()


def test_raw_analysis_endpoint_computes_snapshot_instead_of_trusting_client_values():
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    from models.base import Base
    from models.user import User
    from services.analyze_workflow_service import store_raw_analysis

    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    measurements, bia = patient_and_bia(profile())
    with Session(engine) as db:
        user = User(id=1, name="Synthetic", role="admin")
        db.add(user)
        db.commit()
        record = store_raw_analysis(
            {
                "name": "Synthetic QA",
                "age": 4,
                "age_total_months": 49.25,
                "gender": "erkak",
                "height": 110,
                "weight": 22,
                "chest": 55,
                "waist": 50,
                "hip": 50,
                "head": 49,
                "bmi": 18.2,
                "z_score": 0,
                "somatotype": "test",
                "recommendations": "",
                "body_composition_raw": bia,
                **measurements,
                "morphology_indices": {"suyomi": {"value": 999}},
            },
            db,
            user,
        )
        assert record.morphology_indices["model_version"] == MODEL_VERSION
        assert record.morphology_indices["suyomi"]["value"] != 999
        assert record.morphology_indices["smmi"]["status"] == "available"
    engine.dispose()


def test_segment_mass_unit_is_validated_independently():
    from services.morphology_indices import morphology_from_measurements

    measurements, bia = patient_and_bia(profile())
    bia["segmental_lean_mass"]["unit"] = "g"
    result = morphology_from_measurements(
        age_months=49.25, sex="M", height_cm=110, measurements=measurements, bia=bia
    )
    assert result["suyomi"]["status"] == "available"
    assert result["smmi"]["value"] is None
    assert result["smmi"]["reason"] == "segmental_lean_unit_must_be_kg"


def test_generated_pdf_and_docx_use_the_same_saved_scores_and_reference():
    from io import BytesIO

    from docx import Document
    from pypdf import PdfReader

    from models.schemas import BodyCompositionInput, PatientData
    from services.analyze_service import calculate_bmi
    from services.docx_services import generate_docx_report
    from services.pdf_services import generate_pdf_report

    args = profile(zq=1.3, zffmi=-0.2, zrl=-0.4, zrm=0.6)
    measurements, bia = patient_and_bia(args)
    patient = PatientData.model_construct(
        first_name="Synthetic",
        last_name="QA",
        age=4,
        age_total_months=args["age_months"],
        gender="erkak",
        height=110,
        weight=22,
        chest=55,
        waist=50,
        head=49,
        region="Jizzax",
        district=None,
        mahalla=None,
        address=None,
        examination_date="2026-12-12",
        birth_date="2022-11-05",
        body_composition=BodyCompositionInput(**bia),
        **measurements,
    )
    analysis = calculate_bmi(patient, {}, "en")
    data = {**patient.model_dump(), "analysis": analysis, "advices": {}}
    pdf_text = "\n".join(
        page.extract_text()
        for page in PdfReader(BytesIO(generate_pdf_report(data, "en").getvalue())).pages
    )
    doc = Document(generate_docx_report(data, "en"))
    doc_text = "\n".join(
        [p.text for p in doc.paragraphs]
        + [
            cell.text
            for table in doc.tables
            for row in table.rows
            for cell in row.cells
        ]
    )
    for text in (pdf_text, doc_text):
        for key in ("suyomi", "smmi"):
            assert (
                f"{analysis['indices']['morphology_indices'][key]['value']:.3f}" in text
            )
        assert REFERENCE_VERSION in text
        assert MODEL_VERSION in text
        assert "research_candidate_pending_author_release" in text
        assert not any(old in text for old in ("HMAI", "MII", "ADI", "MCRI"))


def test_full_analysis_saves_snapshot_and_stored_reports_keep_original_values(
    monkeypatch,
):
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    from models.base import Base
    from models.schemas import PatientData
    from models.userdata import PatientAnalysis
    from services import analyze_workflow_service as workflow

    measurements, bia = patient_and_bia(profile(zq=0.7))
    patient = PatientData(
        firstName="Synthetic",
        lastName="QA",
        region="Jizzax",
        examinationDate="2026-12-12",
        birthDate="2022-11-05",
        age=4,
        ageTotalMonths=49.25,
        gender="erkak",
        height=110,
        weight=22,
        chest=55,
        waist=50,
        head=49,
        consentConfirmed=True,
        consentGuardianName="Synthetic guardian",
        bodyComposition=bia,
        **measurements,
    )
    monkeypatch.setattr(workflow, "get_ml_predictions", lambda *a, **kw: {})
    monkeypatch.setattr(workflow, "generate_parent_tips", lambda **kw: [])
    monkeypatch.setattr(workflow, "insert_analysis_event", lambda *a, **kw: None)
    monkeypatch.setattr(workflow, "record_audit_log", lambda **kw: None)
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        result = workflow.analyze_and_store(patient, db, None)
        record = db.get(PatientAnalysis, result["id"])
        snapshot = result["analysis"]["indices"]["morphology_indices"]
        assert record.morphology_indices == snapshot
        assert snapshot["suyomi"]["status"] == "available"
        # A future runtime gate must not alter the saved research observation.
        monkeypatch.setenv("APP_ENV", "production")
        report = workflow.build_pdf_report_data_by_id(record.id, db, "en")
        assert report["analysis"]["indices"]["morphology_indices"] == snapshot
        record.morphology_indices = None
        db.commit()
        legacy = workflow.build_pdf_report_data_by_id(record.id, db, "en")
        assert (
            legacy["analysis"]["indices"]["morphology_indices"]["suyomi"]["value"]
            is None
        )
    engine.dispose()
