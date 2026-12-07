"""Database access: SQLAlchemy Core with parameterised SQL (no string-built queries)."""
from __future__ import annotations

from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import Connection, create_engine, text
from sqlalchemy.engine import Engine

from app.config import get_settings


@lru_cache
def get_engine() -> Engine:
    return create_engine(get_settings().database_url, pool_pre_ping=True, pool_size=10, max_overflow=20)


def get_conn() -> Iterator[Connection]:
    """FastAPI dependency: one transaction per request, committed on success, rolled back on error."""
    with get_engine().begin() as conn:
        yield conn


def one(conn: Connection, sql: str, **params):
    return conn.execute(text(sql), params).mappings().first()


def all_rows(conn: Connection, sql: str, **params):
    return list(conn.execute(text(sql), params).mappings().all())


def scalar(conn: Connection, sql: str, **params):
    return conn.execute(text(sql), params).scalar()


def execute(conn: Connection, sql: str, **params):
    return conn.execute(text(sql), params)
