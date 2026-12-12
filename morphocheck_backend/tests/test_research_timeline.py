import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from models.base import Base
from models.user import User
from models.userdata import ResearchRecord
from routers.research_router import get_research_timeline
from services.measurement_provenance import input_sources


@pytest.fixture
def timeline_db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        owner = User(id=1, name="Owner", email="owner@example.test", hashed_password="unused", role="researcher")
        other = User(id=2, name="Other", email="other@example.test", hashed_password="unused", role="researcher")
        db.add_all([owner, other])
        db.flush()
        db.add_all([
            ResearchRecord(id=1, created_by_id=1, subject_code="MC-001", examination_date="2026-01-01", chest_standing_height=130, weight=30),
            ResearchRecord(id=2, created_by_id=1, subject_code="MC-001", examination_date="2026-03-01", chest_standing_height=132, weight=31),
            ResearchRecord(id=3, created_by_id=2, subject_code="MC-001", examination_date="2026-02-01", chest_standing_height=160, weight=50),
            ResearchRecord(id=4, created_by_id=1, subject_code="MC-001", is_deleted=1),
            ResearchRecord(id=5, created_by_id=1),
        ])
        db.commit()
        yield db, owner, other
    engine.dispose()


def test_timeline_uses_stable_code_and_excludes_other_owners_and_deleted(timeline_db):
    db, owner, _ = timeline_db
    timeline = get_research_timeline(1, db, owner)
    assert timeline["total"] == 2
    assert [visit["id"] for visit in timeline["visits"]] == [1, 2]
    assert timeline["visits"][0]["height"] == 130
    assert len(get_research_timeline(5, db, owner)["visits"]) == 1


def test_timeline_requires_permission_for_anchor_record(timeline_db):
    db, _, other = timeline_db
    with pytest.raises(HTTPException) as error:
        get_research_timeline(1, db, other)
    assert error.value.status_code == 403


def test_provenance_keeps_input_fields_separate_from_identity():
    record = ResearchRecord()
    assert input_sources(record, {"weight": 30, "chest_standing_height": 130, "created_by_id": 1, "full_name": "Child", "waist_circumference": None}, "imported") == {"weight": "imported", "chest_standing_height": "imported"}


@pytest.mark.asyncio
async def test_export_preserves_filters_units_and_value_sources(timeline_db):
    import inspect
    import io

    from openpyxl import load_workbook

    from routers.research_router import export_research_xlsx

    db, owner, _ = timeline_db
    record = db.get(ResearchRecord, 1)
    record.measurement_sources = {"weight": "imported", "chest_standing_height": "measured"}
    db.commit()
    filters = {key: None for key in inspect.signature(export_research_xlsx).parameters if key not in {"db", "current_user", "lang"}}
    response = export_research_xlsx(**filters, lang="en", db=db, current_user=owner)
    content = b"".join([chunk async for chunk in response.body_iterator])
    workbook = load_workbook(io.BytesIO(content), data_only=True)
    metadata = dict(workbook["Metadata"].values)
    assert metadata["Record count"] == 3
    assert metadata["Index reference version"] == "JIZ2038_MASTER_SUYOMI_SMMI_candidate_v1"
    assert "cm" in metadata["Raw units"]
    sources = list(workbook["Value sources"].values)
    assert (1, "weight", "imported") in sources
    assert (1, "chest_standing_height", "measured") in sources


@pytest.mark.asyncio
@pytest.mark.parametrize("ffm", [None, 13.123456])
@pytest.mark.parametrize("lang", ["en", "uz"])
@pytest.mark.parametrize("gender", ["boy", "Ўғиллар", "Қизлар"])
async def test_research_xlsx_v6_numeric_scores_and_provenance(timeline_db, ffm, lang, gender):
    import inspect
    import io

    from openpyxl import load_workbook

    from routers.research_router import export_research_xlsx
    from utils.i18n_export import get_research_header

    db, owner, _ = timeline_db
    record = db.get(ResearchRecord, 1)
    record.birth_date = "2022-01-01"
    record.gender = gender
    record.chest_standing_height = 105
    record.weight = 17
    record.thigh_circumference = 34
    record.calf_circumference = 23
    record.arm_circumference_total = 16
    record.forearm_length = 12.5
    record.lower_leg_total = 65
    record.lower_leg_length = 60
    record.tibiale_height = 32
    record.calf_length = 25
    record.ffm_measured_kg = ffm
    db.commit()
    filters = {
        key: None for key in inspect.signature(export_research_xlsx).parameters
        if key not in {"db", "current_user", "lang"}
    }
    response = export_research_xlsx(**filters, lang=lang, db=db, current_user=owner)
    content = b"".join([chunk async for chunk in response.body_iterator])
    workbook = load_workbook(io.BytesIO(content), data_only=True)
    sheet = workbook["Research Data"]
    headers = [cell.value for cell in sheet[1]]
    from routers.research_router import get_research_calculated_export_headers

    calculated_labels = [label for label, _ in get_research_calculated_export_headers(lang)]
    assert headers[-len(calculated_labels):] == calculated_labels
    from services.xlsx_layout import get_calculated_xlsx_headers

    admin_labels = list(get_calculated_xlsx_headers(lang).values())
    assert headers[-len(admin_labels):] == admin_labels
    forearm_index = headers.index(get_research_header(lang, "forearm_length"))
    assert headers[forearm_index + 1] == get_research_header(lang, "arm_circumference_total")
    assert sheet.cell(sheet.max_row, forearm_index + 1).value == 12.5
    assert sheet.cell(sheet.max_row, forearm_index + 2).value == 16
    if lang == "uz":
        assert "Оёқ узунлиги (см)" in headers
        assert "Оёқнинг умумий узунлиги (см)" in headers
        assert "Пастки оёқ-қўл узунлиги (см)" not in headers
        assert "Қўл айланаси (см)" not in headers
        assert "Болдир баландлиги (см)" not in headers
        calf_columns = [index + 1 for index, label in enumerate(headers) if label == "Болдир узунлиги (см)"]
        assert [sheet.cell(sheet.max_row, column).value for column in calf_columns] == [32, 25]
    # Export is ordered by ID descending; record 1 is the last data row.
    from services.morphology_indices import text as morphology_text
    for key in ("suyomi", "smmi"):
        column = next(cell.column for cell in sheet[1] if cell.value == morphology_text(lang)[key])
        cell = sheet.cell(sheet.max_row, column)
        assert cell.value == "-"  # No snapshot in this historical record.
        assert cell.number_format == "0.000"
    assert "No imputation" in dict(workbook["Metadata"].values)["Index FFM rule"]
    sources = list(workbook["Value sources"].values)
    from routers.research_router import get_research_admin_calculated_headers

    for label, field in get_research_admin_calculated_headers(lang):
        column = headers.index(label) + 1
        value = sheet.cell(sheet.max_row, column).value
        assert value is not None and value != "-", field
        if field in {"ffm", "phase_angle", "bmr", "ideal_weight", "weight_diff", "shoulder_ratio", "thigh_ratio"}:
            assert isinstance(value, (int, float)), field
    assert (1, "ffm", "estimated" if ffm is None else "measured") in sources
    for field in ("phase_angle", "segmental_lean_mass", "segmental_fat_mass", "bmr"):
        assert (1, field, "estimated") in sources
