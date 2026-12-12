import os
import secrets
import tempfile
from pathlib import Path

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

# Set these before importing the application: tests must never use the local DB.
_test_directory = tempfile.TemporaryDirectory(prefix="morphocheck-tests-")
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(_test_directory.name) / "test.db").as_posix()
os.environ["SECRET_KEY"] = secrets.token_urlsafe(48)
os.environ["CACHE_BACKEND"] = "memory"

from main import app, ensure_schema_updates
from models.base import Base
from utils.database import engine


@pytest.fixture(scope="session", autouse=True)
def test_database():
    Base.metadata.create_all(bind=engine)
    yield
    engine.dispose()
    _test_directory.cleanup()


@pytest_asyncio.fixture
async def async_client():
    ensure_schema_updates()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client
