"""Load engine reference data into Supabase: emission_factors and benchmarks.

    cd api && DATABASE_URL=postgresql://... uv run python -m scripts.seed_reference

Idempotent: each table is replaced in one transaction, so re-running after a data change is safe.
"""

from sqlalchemy import delete, insert
from sqlalchemy.orm import Session

from app import db, engine

FACTOR_COLS = (
    "category",
    "subcategory",
    "unit",
    "kg_co2e_per_unit",
    "scope",
    "source",
    "source_url",
    "year",
)
BENCH_COLS = (
    "property_type",
    "n",
    "p10",
    "p25",
    "median",
    "p75",
    "p90",
    "unit",
    "source",
    "year",
)


def factor_row(r: dict) -> dict:
    if (
        "kg_co2e_per_cad" in r
    ):  # spend_factors.json row: applies to purchased_goods and purchased_services
        r = {
            **r,
            "category": "spend",
            "unit": "CAD",
            "kg_co2e_per_unit": r["kg_co2e_per_cad"],
            "scope": 3,
        }
    return {c: r.get(c) for c in FACTOR_COLS}


def seed(session: Session) -> tuple[int, int]:
    factors = [factor_row(r) for r in engine.factors()]
    benches = [{c: r.get(c) for c in BENCH_COLS} for r in engine.benchmarks()]
    session.execute(delete(db.EmissionFactor))
    session.execute(delete(db.BenchmarkRow))
    if factors:
        session.execute(insert(db.EmissionFactor), factors)
    if benches:
        session.execute(insert(db.BenchmarkRow), benches)
    session.commit()
    return len(factors), len(benches)


if __name__ == "__main__":
    if not db.database_url().startswith("postgresql"):
        raise SystemExit("Set DATABASE_URL to the Supabase Postgres connection string.")
    with db.SessionLocal() as s:
        n_factors, n_benches = seed(s)
        print(f"seeded {n_factors} emission_factors, {n_benches} benchmarks")
