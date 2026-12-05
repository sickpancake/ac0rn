"""SQLAlchemy models (mirror supabase/migrations/0001_init.sql) and the session factory."""

import os
import uuid
from datetime import UTC, date, datetime
from pathlib import Path

from sqlalchemy import (
    Date,
    DateTime,
    Float,
    ForeignKey,
    Identity,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    Uuid,
    create_engine,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from sqlalchemy.pool import NullPool

SQLITE_PATH = Path(__file__).resolve().parents[1] / "ac0rn.db"


class Base(DeclarativeBase):
    pass


def _now() -> datetime:
    return datetime.now(UTC)


class Business(Base):
    __tablename__ = "businesses"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[str] = mapped_column(Text, index=True)
    name: Mapped[str] = mapped_column(Text)
    business_type: Mapped[str] = mapped_column(Text)
    mode: Mapped[str] = mapped_column(Text)
    building_id: Mapped[str | None] = mapped_column(Text)
    floor_area_m2: Mapped[float] = mapped_column(Numeric(asdecimal=False))
    lng: Mapped[float | None] = mapped_column(Float)
    lat: Mapped[float | None] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Activity(Base):
    __tablename__ = "activities"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    business_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), index=True
    )
    period_start: Mapped[date] = mapped_column(Date)
    period_end: Mapped[date] = mapped_column(Date)
    category: Mapped[str] = mapped_column(Text)
    subcategory: Mapped[str | None] = mapped_column(Text)
    quantity: Mapped[float] = mapped_column(Numeric(asdecimal=False))
    unit: Mapped[str] = mapped_column(Text)
    scope: Mapped[int] = mapped_column(SmallInteger)
    kg_co2e: Mapped[float] = mapped_column(Numeric(asdecimal=False))
    source: Mapped[str] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class EmissionFactor(Base):
    __tablename__ = "emission_factors"
    id: Mapped[int] = mapped_column(Integer, Identity(always=True), primary_key=True)
    category: Mapped[str] = mapped_column(Text)
    subcategory: Mapped[str | None] = mapped_column(Text)
    unit: Mapped[str] = mapped_column(Text)
    kg_co2e_per_unit: Mapped[float] = mapped_column(Numeric(asdecimal=False))
    scope: Mapped[int | None] = mapped_column(SmallInteger)
    source: Mapped[str] = mapped_column(Text)
    source_url: Mapped[str | None] = mapped_column(Text)
    year: Mapped[int | None] = mapped_column(Integer)


class BenchmarkRow(Base):
    __tablename__ = "benchmarks"
    property_type: Mapped[str] = mapped_column(String, primary_key=True)
    n: Mapped[int] = mapped_column(Integer)
    p10: Mapped[float | None] = mapped_column(Numeric(asdecimal=False))
    p25: Mapped[float | None] = mapped_column(Numeric(asdecimal=False))
    median: Mapped[float] = mapped_column(Numeric(asdecimal=False))
    p75: Mapped[float | None] = mapped_column(Numeric(asdecimal=False))
    p90: Mapped[float | None] = mapped_column(Numeric(asdecimal=False))
    unit: Mapped[str] = mapped_column(Text, default="kg_m2")
    source: Mapped[str] = mapped_column(Text)
    year: Mapped[int | None] = mapped_column(Integer)


def database_url() -> str:
    url = os.getenv("DATABASE_URL")
    if os.getenv("CLERK_JWKS_URL") and (
        not url
        or not url.startswith(("postgres://", "postgresql://", "postgresql+psycopg://"))
    ):
        raise RuntimeError("Signed-in accounts require a Postgres DATABASE_URL")
    if not url:
        if "VERCEL" in os.environ:
            raise RuntimeError(
                "Add DATABASE_URL in Vercel → Project → Settings → Environment Variables. "
                "Use the Supabase Transaction pooler connection string from "
                "Supabase → Connect → Connection String → Transaction pooler (port 6543)."
            )
        return f"sqlite:///{SQLITE_PATH}"
    # Supabase hands out postgres:// or postgresql:// URIs; SQLAlchemy needs the psycopg 3 driver named.
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


def make_engine(url: str):
    if url.startswith("sqlite"):
        eng = create_engine(url, connect_args={"check_same_thread": False})
        Base.metadata.create_all(
            eng
        )  # Postgres schema comes from supabase/migrations instead
        return eng
    # Supabase's transaction pooler manages connections and doesn't support prepared statements.
    return create_engine(
        url, poolclass=NullPool, connect_args={"prepare_threshold": None}
    )


SessionLocal = sessionmaker(expire_on_commit=False)


def init_db(url: str | None = None) -> None:
    SessionLocal.configure(bind=make_engine(url or database_url()))


init_db()
