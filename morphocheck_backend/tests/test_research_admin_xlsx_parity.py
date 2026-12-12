from datetime import datetime
from types import SimpleNamespace

import pytest

from models.schemas import PatientData
from routers.admin_router import (
    ADMIN_XLSX_REPORT_COLUMN_KEYS,
    build_admin_xlsx_body_composition_values,
)
from routers.research_router import (
    RESEARCH_ADMIN_CALCULATED_FIELDS,
    build_research_index_export_values,
    get_research_admin_calculated_headers,
    get_research_calculated_export_fields,
    get_research_calculated_export_headers,
    get_research_xlsx_export_field_order,
)
from services.analyze_service import calculate_bmi
from services.body_composition_service import (
    calculate_body_composition,
    estimate_phase_angle_from_anthropometry,
    estimate_segmental_composition,
)
from services.xlsx_layout import get_calculated_xlsx_headers


def record(**overrides):
    values = {
        "birth_date": "2022-01-01", "examination_date": "2026-01-01",
        "created_at": datetime(2026, 1, 1), "gender": "erkak",
        "chest_standing_height": 105, "weight": 17, "torso_length": 50,
        "trunk_length": None, "chest_circumference_pause": 55, "shoulder_width": 25,
        "thigh_circumference": 34, "calf_circumference": 23,
        "arm_circumference_total": 16, "settlement": None, "birth_place": None,
        "ffm_measured_kg": None,
    }
    values.update(overrides)
    return SimpleNamespace(**values)


@pytest.mark.parametrize("alias,canonical", [
    ("Ўғиллар", "erkak"), ("Қизлар", "ayol"),
    (" ЎҒИЛЛАР ", "erkak"), (" ҚИЗЛАР ", "ayol"),
    ("Ўғил бола", "erkak"), ("Қиз бола", "ayol"),
    ("male", "erkak"), ("female", "ayol"),
    ("O'g'illar", "erkak"), ("Qizlar", "ayol"),
])
def test_imported_gender_labels_calculate_the_same_indices_as_canonical_gender(alias, canonical):
    actual = build_research_index_export_values(record(gender=alias), "en", estimate_missing_ffm=True)
    expected = build_research_index_export_values(record(gender=canonical), "en", estimate_missing_ffm=True)
    for field in ("suyomi", "smmi"):
        assert actual[field] is None  # Historical rows remain unmodified.
    assert actual == expected


@pytest.mark.parametrize("age,height,weight", [(4, 105, 17), (12, 150, 45), (25, 170, 65)])
@pytest.mark.parametrize("sex", ["erkak", "ayol"])
@pytest.mark.parametrize("measured", [False, True])
def test_research_added_columns_match_admin_calculation(age, height, weight, sex, measured):
    ffm = weight * 0.8 if measured else None
    research = record(
        birth_date=f"{2026-age}-01-01", chest_standing_height=height,
        weight=weight, gender=sex, ffm_measured_kg=ffm,
    )
    # Construct only calculation inputs; form/consent validation is independent.
    patient = PatientData.model_construct(
        age=age, gender=sex, height=height, weight=weight, chest=55,
        body_length=50, shoulder_breadth=25, thigh_circumference=34,
        calf_circumference=23, shoulder_circumference=16,
        region=None, district=None, mahalla=None, address=None,
    )
    if ffm is not None:
        from models.schemas import BodyCompositionInput

        patient.body_composition = BodyCompositionInput(ffm_measured_kg=ffm)
    settings = {"bmi_cat_normal": {"en": "Configured normal"}}
    admin = calculate_bmi(patient, settings, "en")
    actual = build_research_index_export_values(
        research, "en", estimate_missing_ffm=True, all_settings=settings,
    )
    canonical = calculate_body_composition(
        weight_kg=weight, raw={"ffm_measured_kg": ffm},
        sex=sex, age_months=age * 12,
    )
    body = build_admin_xlsx_body_composition_values(canonical, admin["indices"])
    assert actual["tvi"] == admin["bmi"]
    for key in ("shoulder_ratio", "thigh_ratio", "bmi_category", "ideal_weight", "weight_diff"):
        assert actual[key] == admin[key]
    limits = admin["ideal_weight_range"]
    assert actual["weight_range"] == f"{limits['min']}-{limits['max']}"
    assert actual["ffm"] == body["ffm"]
    assert actual["bmr"] == canonical["bmr_kcal_day"]["value"]
    assert actual["phase_angle"] == estimate_phase_angle_from_anthropometry(
        age_months=age * 12, sex=sex, bmi=admin["bmi"],
    )
    segments = estimate_segmental_composition(
        ffm_kg=body["ffm"], fat_mass_kg=body["fat_mass"],
        age_months=age * 12, sex=sex,
    )
    for key in ("segmental_lean_mass", "segmental_fat_mass"):
        expected = ", ".join(
            f"{part.replace('_', ' ').title()}: {segments[key][part]} kg"
            for part in ("right_arm", "left_arm", "trunk", "right_leg", "left_leg")
        )
        assert actual[key] == expected


@pytest.mark.parametrize("ffm", [0, -1, 18, float("nan"), float("inf")])
def test_invalid_ffm_is_not_exported_as_an_estimate(ffm):
    values = build_research_index_export_values(record(ffm_measured_kg=ffm), estimate_missing_ffm=True)
    assert values["ffm"] is None
    assert values["segmental_lean_mass"] is None


def test_missing_age_keeps_independent_metrics_without_inventing_age():
    values = build_research_index_export_values(record(birth_date=None), estimate_missing_ffm=True)
    assert values["ffm"] > 0
    assert values["shoulder_ratio"] > 0
    for field in ("bmr", "phase_angle", "segmental_lean_mass", "segmental_fat_mass", "ideal_weight", "weight_range", "bmi_category"):
        assert values[field] is None


@pytest.mark.parametrize("lang", ["uz", "ru", "en", "kz", "ky", "tg", "tm", "tr"])
def test_new_headers_are_present_and_export_order_has_no_duplicates(lang):
    headers = get_research_admin_calculated_headers(lang)
    assert [field for _, field in headers] == RESEARCH_ADMIN_CALCULATED_FIELDS
    assert all(label and label != field for label, field in headers)
    order = get_research_xlsx_export_field_order()
    assert len(order) == len(set(order))
    assert set(RESEARCH_ADMIN_CALCULATED_FIELDS) <= set(order)


@pytest.mark.parametrize("lang", ["uz", "ru", "en", "kz", "ky", "tg", "tm", "tr"])
def test_research_calculated_columns_follow_admin_order_and_keep_extra_indices(lang):
    aliases = {"bmi": "tvi", "somatotype": "morphological_type"}
    admin = ADMIN_XLSX_REPORT_COLUMN_KEYS
    expected = [aliases.get(field, field) for field in admin[admin.index("shoulder_ratio"):]]
    actual = get_research_calculated_export_fields()
    assert actual[-len(expected):] == expected
    assert actual[:-len(expected)] == [
        "z_h", "z_w", "z_bmi", "z_body_length", "centile", "corridor", "acm_percent",
    ]
    assert [field for _, field in get_research_calculated_export_headers(lang)] == actual
    assert [label for label, _ in get_research_calculated_export_headers(lang)[-len(expected):]] == list(
        get_calculated_xlsx_headers(lang).values()
    )


def test_research_uz_headers_match_the_exact_admin_labels_requested():
    expected = [
        "Бўй-ёш z-score", "Вазн-ёш z-score", "ТВИ-ёш z-score",
        "Тана узунлиги z-score", "Сентил интервали", "Соғломлик йўлаги", "ACM (%)",
        "Елка проп.", "Сон проп.", "BMI", "Ҳолат", "Соматотип",
        "Идеал Вазн (кг)", "Фарқ (кг)", "Вазн Оралиғи", "PBF / Ёғ (%)",
        "Fat mass / Ёғ (кг)", "FFM / Ёғсиз масса (кг)",
        "SMM / Скелет мушак массаси (кг)", "Visceral Fat / Висцерал ёғ",
        "Phase Angle / Фаза бурчаги (°)",
        "Segmental Lean Mass / Сегментал ёғсиз масса",
        "Segmental Fat Mass / Сегментал ёғ массаси", "BMR (ккал/кун)",
        "Mineral/Bone mass / Суяк массаси (кг)",
        *list(get_calculated_xlsx_headers("uz").values())[18:],
    ]
    actual = [label for label, _ in get_research_calculated_export_headers("uz")]
    assert actual == expected


@pytest.mark.asyncio
@pytest.mark.parametrize("lang", ["uz", "ru", "en", "kz", "ky", "tg", "tm", "tr"])
@pytest.mark.parametrize("role", ["researcher", "superadmin"])
@pytest.mark.parametrize("privacy_enabled", [False, True])
async def test_download_keeps_admin_calculated_columns_and_values_together(
    monkeypatch, lang, role, privacy_enabled,
):
    import inspect
    from io import BytesIO
    from unittest.mock import MagicMock

    from openpyxl import load_workbook

    from models.userdata import ResearchRecord
    from routers import research_router

    records = [
        ResearchRecord(id=1, id_code="ORDER-1", **vars(record())),
        ResearchRecord(
            id=2, id_code="ORDER-2",
            **vars(record(weight=19, gender="ayol", ffm_measured_kg=14.2)),
        ),
    ]
    query = MagicMock()
    for method in ("options", "filter", "order_by", "limit"):
        getattr(query, method).return_value = query
    query.all.return_value = records
    db = MagicMock()
    db.query.return_value = query
    monkeypatch.setattr(research_router, "apply_research_filters", lambda q, *a, **kw: q)
    monkeypatch.setattr(
        research_router, "get_child_privacy_enabled", lambda *a: privacy_enabled,
    )
    monkeypatch.setattr(research_router.clinical_service, "get_all_settings", lambda db: {})
    filters = {
        key: None for key in inspect.signature(research_router.export_research_xlsx).parameters
        if key not in {"db", "current_user", "lang"}
    }
    response = research_router.export_research_xlsx(
        **filters, lang=lang, db=db, current_user=SimpleNamespace(role=role),
    )
    content = b"".join([chunk async for chunk in response.body_iterator])
    sheet = load_workbook(BytesIO(content), data_only=True)["Research Data"]
    headers = [cell.value for cell in sheet[1]]
    admin_headers = list(get_calculated_xlsx_headers(lang).values())
    assert headers[-len(admin_headers):] == admin_headers
    fields = get_research_calculated_export_fields()
    start = sheet.max_column - len(fields)
    assert sheet.max_column == start + len(fields)
    for row_number, research in enumerate(records, 2):
        expected = build_research_index_export_values(
            research, lang, estimate_missing_ffm=True, all_settings={},
        )
        for column, field in enumerate(fields, start + 1):
            value = expected[field]
            actual = sheet.cell(row_number, column).value
            if isinstance(value, (int, float)):
                assert actual == pytest.approx(value), field
            else:
                assert actual == (value if value is not None else "-"), field
