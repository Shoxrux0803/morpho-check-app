from datetime import timedelta

import pytest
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


@pytest.fixture
def research_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        db.add_all([
            User(id=1, name="Superadmin", email="superadmin@example.test", role="superadmin"),
            User(id=2, name="Researcher", email="researcher@example.test", role="researcher"),
            User(id=3, name="Admin", email="admin@example.test", role="admin"),
            User(id=4, name="Deleted", email="deleted@example.test", role="researcher", is_deleted=1),
            User(id=5, name="Assistant", role="field_assistant", supervisor_id=2),
        ])
        db.commit()
        app = FastAPI()
        app.include_router(router, prefix="/api/research")
        app.dependency_overrides[get_db] = lambda: db
        with TestClient(app) as client:
            yield client
    engine.dispose()


@pytest.mark.parametrize("subject", [
    "user:1", "user:2", "user:5",
    "superadmin@example.test", "researcher@example.test",
])
def test_research_list_accepts_current_and_legacy_tokens(research_client, subject):
    token = create_access_token({"sub": subject})
    response = research_client.get(
        "/api/research/?page=1&page_size=20&paginated=true",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0}


@pytest.mark.parametrize("subject,status", [
    ("user:3", 403), ("user:4", 403),
    ("user:999", 401), ("user:invalid", 401),
])
def test_research_list_preserves_access_checks(research_client, subject, status):
    token = create_access_token({"sub": subject})
    response = research_client.get(
        "/api/research/", headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == status


def test_research_list_rejects_expired_and_query_tokens(research_client):
    token = create_access_token({"sub": "user:1"}, timedelta(seconds=-1))
    response = research_client.get(
        "/api/research/", headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 401
    token = create_access_token({"sub": "user:1"})
    assert research_client.get("/api/research/", params={"token": token}).status_code == 401
