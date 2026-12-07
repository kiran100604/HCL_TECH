"""Load rating tables from the database (configuration, not code)."""
from __future__ import annotations

from sqlalchemy import Connection

from app.common.money import d
from app.db import all_rows, one
from app.rating.engine import Addon, AgeBand, RatingTables


def load_tables(conn: Connection) -> RatingTables:
    plans = all_rows(conn, "SELECT code, name FROM plan WHERE status = 'ACTIVE'")
    base = all_rows(conn, "SELECT p.code, rb.sum_insured, rb.base_premium FROM rating_base rb JOIN plan p ON p.id = rb.plan_id")
    cfg = one(conn, "SELECT version, online_discount_pct, tax_pct FROM rating_config WHERE active ORDER BY version DESC LIMIT 1")
    factors = all_rows(conn, "SELECT factor_type, key, min_age, max_age, value FROM rating_factor WHERE version = :v", v=cfg["version"])
    addons = all_rows(conn, "SELECT code, name, price FROM addon")
    return RatingTables(
        plan_names={r["code"]: r["name"] for r in plans},
        base={(r["code"], int(r["sum_insured"])): d(r["base_premium"]) for r in base},
        family_factors={r["key"]: d(r["value"]) for r in factors if r["factor_type"] == "FAMILY"},
        age_bands=tuple(sorted((AgeBand(r["min_age"], r["max_age"], d(r["value"]))
                                for r in factors if r["factor_type"] == "AGE_BAND"), key=lambda b: b.min_age)),
        discount_pct=d(cfg["online_discount_pct"]),
        tax_pct=d(cfg["tax_pct"]),
        addons={r["code"]: Addon(r["code"], r["name"], d(r["price"])) for r in addons},
    )
