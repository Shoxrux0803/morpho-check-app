from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text

from alembic import command
from models.base import Base


@pytest.mark.parametrize("existing_schema", [False, True])
def test_migrations_bootstrap_and_preserve_existing_schema(
    tmp_path, monkeypatch, existing_schema
):
    database_url = "sqlite:///" + (tmp_path / "migrations.db").as_posix()
    engine = create_engine(database_url)
    if existing_schema:
        Base.metadata.create_all(engine)
        with engine.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO users (id, name, role) VALUES (1, 'Preserved', 'admin')"
                )
            )
    monkeypatch.setenv("DATABASE_URL", database_url)
    backend = Path(__file__).resolve().parents[1]
    config = Config(str(backend / "alembic.ini"))
    config.set_main_option("script_location", str(backend / "alembic"))
    command.upgrade(config, "head")
    inspector = inspect(engine)
    for table in Base.metadata.tables.values():
        assert {column.name for column in table.columns} == {
            column["name"] for column in inspector.get_columns(table.name)
        }
    if existing_schema:
        with engine.connect() as conn:
            assert (
                conn.scalar(text("SELECT name FROM users WHERE id = 1")) == "Preserved"
            )
    else:
        command.downgrade(config, "base")
        command.upgrade(config, "head")
    engine.dispose()
