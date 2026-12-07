"""Append-only audit log (a DB trigger rejects UPDATE and DELETE)."""
from __future__ import annotations

import json

from sqlalchemy import Connection

from app.db import execute


def audit(conn: Connection, actor_id: int | None, action: str, entity: str, entity_id, details: dict | None = None) -> None:
    execute(conn,
            "INSERT INTO audit_log (actor_id, action, entity, entity_id, details) "
            "VALUES (:actor, :action, :entity, :eid, CAST(:details AS jsonb))",
            actor=actor_id, action=action, entity=entity, eid=None if entity_id is None else str(entity_id),
            details=json.dumps(details or {}, default=str))
