from unittest.mock import patch

import pytest
from sqlalchemy import inspect
from sqlalchemy.pool import NullPool

from app import db


def test_vercel_requires_database_url(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.delenv("DATABASE_URL", raising=False)

    with pytest.raises(
        RuntimeError, match="Add DATABASE_URL in Vercel.*Transaction pooler.*6543"
    ):
        db.database_url()


def test_local_demo_uses_sqlite(monkeypatch, tmp_path):
    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.delenv("CLERK_JWKS_URL", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setattr(db, "SQLITE_PATH", tmp_path / "ac0rn.db")

    url = db.database_url()
    assert url == f"sqlite:///{tmp_path / 'ac0rn.db'}"
    engine = db.make_engine(url)
    try:
        assert inspect(engine).has_table("businesses")
    finally:
        engine.dispose()


@pytest.mark.parametrize("url", ["", "sqlite:///local.db"])
def test_signed_in_accounts_require_postgres(monkeypatch, url):
    monkeypatch.setenv("CLERK_JWKS_URL", "https://clerk.example/.well-known/jwks.json")
    monkeypatch.setenv("DATABASE_URL", url)
    with pytest.raises(
        RuntimeError, match="Signed-in accounts require a Postgres DATABASE_URL"
    ):
        db.database_url()


def test_vercel_postgres_uses_transaction_pooler_settings(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("DATABASE_URL", "postgresql://user@db.example:6543/postgres")

    with patch.object(db, "create_engine", wraps=db.create_engine) as create_engine:
        engine = db.make_engine(db.database_url())
    assert engine.url.drivername == "postgresql+psycopg"
    assert isinstance(engine.pool, NullPool)
    assert create_engine.call_args.kwargs["connect_args"]["prepare_threshold"] is None
