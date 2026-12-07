"""Every AI request is logged with module, masked input, sources, output, confidence and latency."""
from __future__ import annotations

import json
import time

from sqlalchemy import Connection

from app.common.masker import mask_text
from app.db import execute


def record(conn: Connection, user_id: int | None, module: str, question: str, response: dict, started: float,
           outcome: str, confidence: str | None = None, top_score: float | None = None) -> None:
    execute(conn, """
        INSERT INTO ai_interaction (user_id, module, question_masked, response_json, sources, confidence, top_score,
                                    latency_ms, fallback, outcome)
        VALUES (:u, :m, :q, CAST(:r AS jsonb), CAST(:s AS jsonb), :c, :t, :l, :f, :o)""",
        u=user_id, m=module, q=mask_text(question)[:2000], r=json.dumps(response, default=str),
        s=json.dumps(response.get("sources", []), default=str), c=confidence, t=top_score,
        l=int((time.monotonic() - started) * 1000), f=bool(response.get("fallback")), o=outcome)
