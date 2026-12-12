from datetime import date, datetime
from io import BytesIO

import pytest
from docx import Document
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from models.base import Base
from models.user import User
from models.userdata import ResearchRecord
from routers.research_router import download_research_docx
from services.research_docx import LABELS, _format_date, generate_researcher_docx


@pytest.mark.parametrize("value,expected", [
    (None, "-"), ("", "-"),
    ("2026-11-01", "01.11.2026"), ("2026.11.01", "01.11.2026"),
    ("01.11.2026", "01.11.2026"),
    (date(2026, 11, 1), "01.11.2026"),
    (datetime(2026, 11, 1, 10, 30), "01.11.2026"),
])
def test_optional_date_always_formats_as_text(value, expected):
    assert _format_date(value) == expected


@pytest.mark.parametrize("lang", list(LABELS))
@pytest.mark.parametrize("examination_date", [None, "", "2026-11-01"])
def test_research_docx_generates_with_optional_dates_in_every_language(lang, examination_date):
    output = generate_researcher_docx({"examination_date": examination_date}, lang=lang)
    assert output.tell() == 0
    document = Document(output)
    signature = document.tables[-1].cell(0, 1).text
    assert _format_date(examination_date) in signature


@pytest.fixture
def research_db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        owner = User(id=1, name="Owner", email="owner@example.test", hashed_password="unused", role="researcher")
        other = User(id=2, name="Other", email="other@example.test", hashed_password="unused", role="researcher")
        db.add_all([owner, other])
        db.flush()
        db.add(ResearchRecord(id=1, created_by_id=1, examination_date=None))
        db.commit()
        yield db, owner, other
    engine.dispose()


@pytest.mark.asyncio
async def test_download_returns_readable_docx_when_examination_date_is_missing(research_db):
    db, owner, _ = research_db
    response = download_research_docx(1, lang="uz", db=db, current_user=owner)
    assert response.status_code == 200
    assert response.media_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    assert "attachment;" in response.headers["Content-Disposition"]
    content = b"".join([chunk async for chunk in response.body_iterator])
    assert Document(BytesIO(content)).tables


def test_download_keeps_owner_permission_check(research_db):
    db, _, other = research_db
    with pytest.raises(HTTPException) as error:
        download_research_docx(1, lang="uz", db=db, current_user=other)
    assert error.value.status_code == 403
