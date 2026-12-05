"""Pure calculation engine. No network or database access. See docs/CONTRACTS.md."""

from app.engine.core import (
    benchmark,
    benchmarks,
    detect_mode,
    emissions_kg,
    factors,
    footprint,
    parse_csv,
    projection,
    rank_actions,
    scope_of,
)

__all__ = [
    "benchmark",
    "benchmarks",
    "detect_mode",
    "emissions_kg",
    "factors",
    "footprint",
    "parse_csv",
    "projection",
    "rank_actions",
    "scope_of",
]
