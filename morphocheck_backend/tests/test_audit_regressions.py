from datetime import datetime, timezone
from io import BytesIO
from types import SimpleNamespace
from zipfile import ZipFile

import pytest
from fastapi import HTTPException, Request, UploadFile
from openpyxl import Workbook, load_workbook
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from models.base import Base
from models.chat import ChatMessage
from models.schemas import UserOut
from models.user import User
from models.userdata import PatientAnalysis
from routers import backup_router
from routers.auth_router import get_current_user, get_optional_user
from routers.chat_router import ChatMessageCreate, send_message
from services import analytics_service
from utils.database import _normalize_db_url
from utils.security import create_access_token
from utils.security_events import get_request_ip
from utils.threat_shield import scan_uploaded_file
from utils.uploads import read_excel_upload
from utils.xlsx_security import force_workbook_strings


@pytest.mark.parametrize(
    "url", ["sqlite:///:memory:", "sqlite:///custom.db", "sqlite:///D:/data/custom.db"]
)
def test_explicit_sqlite_url_is_preserved(url):
    assert _normalize_db_url(url) == url


def test_password_is_never_serialized():
    user = User(id=1, name="Test", role="admin", plain_password="secret")
    assert "plain_password" not in UserOut.model_validate(user).model_dump()


def test_raw_forwarded_header_cannot_spoof_security_ip():
    request = Request(
        {
            "type": "http",
            "client": ("127.0.0.1", 123),
            "headers": [(b"x-forwarded-for", b"8.8.8.8")],
        }
    )
    assert get_request_ip(request) == "127.0.0.1"


def test_postgres_backup_does_not_silently_back_up_sqlite(monkeypatch):
    monkeypatch.setattr(
        backup_router,
        "engine",
        SimpleNamespace(dialect=SimpleNamespace(name="postgresql")),
    )
    with pytest.raises(HTTPException) as error:
        backup_router.get_sqlite_database_path()
    assert error.value.status_code == 501


@pytest.fixture
def audit_db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        db.add_all(
            [
                User(id=i, name=f"User {i}", role="superadmin" if i == 1 else "admin")
                for i in range(1, 4)
            ]
        )
        db.commit()
        yield db
    engine.dispose()


def test_sqlite_trend_filters_owner_and_does_not_call_global_clickhouse(
    audit_db, monkeypatch
):
    def forbidden():
        pytest.fail("Admin must not query the global ClickHouse stream")

    monkeypatch.setattr(analytics_service, "_try_clickhouse", forbidden)
    for owner_id in (2, 3):
        audit_db.add(
            PatientAnalysis(
                name="Test",
                age=20,
                gender="erkak",
                height=175,
                weight=70,
                chest=90,
                waist=80,
                hip=90,
                head=55,
                bmi=22,
                z_score=0,
                somatotype="mezomorf",
                recommendations="Test",
                created_by_id=owner_id,
                created_at=datetime.now(timezone.utc).replace(tzinfo=None),
                is_deleted=0,
            )
        )
    audit_db.commit()
    rows = analytics_service.get_trend_data(audit_db, audit_db.get(User, 2))
    assert sum(row["count"] for row in rows) == 1


def test_reply_cannot_expose_another_private_conversation(audit_db):
    parent = ChatMessage(
        sender_id=1, recipient_id=3, content="Private", message_type="direct"
    )
    audit_db.add(parent)
    audit_db.commit()
    with pytest.raises(HTTPException) as error:
        send_message(
            ChatMessageCreate(recipient_id=1, content="Reply", reply_to_id=parent.id),
            current_user=audit_db.get(User, 2),
            db=audit_db,
        )
    assert error.value.status_code == 400


def test_named_account_without_email_can_authenticate(audit_db):
    token = create_access_token({"sub": "user:2"})
    assert get_current_user(token=token, db=audit_db).id == 2
    assert get_optional_user(token=token, db=audit_db).id == 2


def test_invalid_optional_token_does_not_turn_saved_analysis_into_guest_result(
    audit_db,
):
    assert get_optional_user(token=None, db=audit_db) is None
    with pytest.raises(HTTPException) as error:
        get_optional_user(token="invalid-token", db=audit_db)
    assert error.value.status_code == 401


def test_exported_text_does_not_execute_as_excel_formula():
    workbook = Workbook()
    workbook.active.append(['=HYPERLINK("https://example.test", "click")', 12])
    force_workbook_strings(workbook)
    output = BytesIO()
    workbook.save(output)
    output.seek(0)
    cell = load_workbook(output).active["A1"]
    assert cell.data_type == "s"
    assert cell.value.startswith("=HYPERLINK")


@pytest.mark.asyncio
async def test_excel_rejects_invalid_archive():
    with pytest.raises(HTTPException) as error:
        await read_excel_upload(
            UploadFile(filename="bad.xlsx", file=BytesIO(b"invalid"))
        )
    assert error.value.status_code == 400


@pytest.mark.asyncio
async def test_excel_limits_uncompressed_archive_size(monkeypatch):
    from utils import uploads

    monkeypatch.setattr(uploads, "MAX_EXPANDED_BYTES", 16)
    output = BytesIO()
    with ZipFile(output, "w") as archive:
        archive.writestr("xl/sheet.xml", "x" * 17)
    output.seek(0)
    with pytest.raises(HTTPException) as error:
        await read_excel_upload(UploadFile(filename="big.xlsx", file=output))
    assert error.value.status_code == 413


def test_backup_uses_configured_database_and_merges_research(tmp_path, monkeypatch):
    from models.userdata import ResearchRecord

    target_engine = create_engine("sqlite:///" + (tmp_path / "source.db").as_posix())
    Base.metadata.create_all(target_engine)
    monkeypatch.setattr(backup_router, "engine", target_engine)
    monkeypatch.setattr(backup_router, "BACKUP_DIR", str(tmp_path))
    monkeypatch.setattr(backup_router, "record_audit_log", lambda **kwargs: None)
    user = SimpleNamespace(id=1)
    request = Request({"type": "http", "headers": []})
    with Session(target_engine) as db:
        db.add(User(id=1, name="Test", role="superadmin"))
        db.flush()
        db.add(ResearchRecord(id=1, created_by_id=1))
        db.commit()
        result = backup_router.create_backup(request=request, db=db, current_user=user)
        db.query(ResearchRecord).delete()
        db.commit()
        backup_router.restore_backup(
            result["filename"], request=request, mode="merge", db=db, current_user=user
        )
        assert db.query(ResearchRecord).count() == 1
    target_engine.dispose()


def test_child_bmi_distribution_uses_existing_age_aware_analysis_policy(audit_db):
    audit_db.add(
        PatientAnalysis(
            name="Child",
            age=5,
            gender="erkak",
            height=110,
            weight=19.4,
            chest=55,
            waist=50,
            hip=55,
            head=48,
            bmi=16,
            z_score=0,
            somatotype="mezomorf",
            recommendations="Test",
            created_by_id=2,
            is_deleted=0,
        )
    )
    audit_db.commit()
    result = analytics_service.get_bmi_distribution(audit_db, audit_db.get(User, 2))
    assert result["counts"]["normal"] == 1
    assert result["counts"]["ozgin"] == 0


@pytest.mark.asyncio
async def test_nonmultipart_request_body_is_bounded(async_client):
    response = await async_client.post(
        "/api/auth/login",
        content=b"x" * (12 * 1024 * 1024 + 1),
        headers={"content-type": "application/json"},
    )
    assert response.status_code == 413


def test_binary_document_is_not_malware_just_because_it_contains_mz_bytes():
    assert not scan_uploaded_file(
        "image.png", b"\x89PNG\r\n\x1a\ncompressed-MZ-data"
    ).should_block
    assert scan_uploaded_file("fake.png", b"MZexecutable").should_block
