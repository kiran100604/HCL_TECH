"""Evidence for the demo: live counters from the database (admin only)."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from app.db import all_rows, get_conn, one, scalar
from app.security.auth import ADMIN, CurrentUser, require_roles

router = APIRouter(prefix="/api/admin", tags=["admin"])
admin_only = require_roles(ADMIN)


@router.get("/metrics")
def metrics(user: CurrentUser = Depends(admin_only), conn: Connection = Depends(get_conn)) -> dict:
    count = lambda sql: int(scalar(conn, sql) or 0)
    ai = one(conn, """SELECT count(*) AS total, COALESCE(avg(latency_ms), 0) AS avg,
                             COALESCE(percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms), 0) AS p95,
                             count(*) FILTER (WHERE fallback) AS fallbacks,
                             count(*) FILTER (WHERE outcome = 'NOT_FOUND') AS not_found,
                             count(*) FILTER (WHERE module = 'KNOWLEDGE') AS knowledge
                      FROM ai_interaction""")
    total, knowledge = ai["total"], ai["knowledge"]
    group = lambda sql: {r["k"]: r["n"] for r in all_rows(conn, sql)}
    return {
        "ai": {
            "total": total,
            "byModule": group("SELECT module AS k, count(*) AS n FROM ai_interaction GROUP BY module"),
            "fallbackRate": round(ai["fallbacks"] / total, 3) if total else 0,
            "notFoundRate": round(ai["not_found"] / knowledge, 3) if knowledge else 0,
            "avgLatencyMs": int(ai["avg"]), "p95LatencyMs": int(ai["p95"]),
            "confidence": {"HIGH": 0, "MEDIUM": 0, "LOW": 0,
                           **group("SELECT confidence AS k, count(*) AS n FROM ai_interaction "
                                   "WHERE confidence IS NOT NULL GROUP BY confidence")},
            "guardrailBlocks": count("SELECT count(*) FROM audit_log WHERE action = 'CLAIM_DECISION_BLOCKED'"),
        },
        "business": {
            "quotes": count("SELECT count(*) FROM quote"),
            "proposals": group("SELECT status AS k, count(*) AS n FROM proposal WHERE status <> 'DRAFT' GROUP BY status"),
            "payments": {
                "SUCCESS": count("SELECT count(*) FROM payment WHERE status = 'SUCCESS'"),
                "FAILED": count("SELECT count(*) FROM payment WHERE status = 'FAILED'"),
                "duplicatesPrevented": count("SELECT count(*) FROM audit_log WHERE action = 'PAYMENT_DUPLICATE_PREVENTED'")},
            "policies": count("SELECT count(*) FROM policy"),
            "claims": {"total": count("SELECT count(*) FROM claim"),
                       "autoRoutedToSenior": count("SELECT count(*) FROM claim WHERE routed_to = 'SENIOR_CLAIMS_MANAGER'")},
        },
    }


@router.get("/ai-interactions")
def interactions(page: int = 0, size: int = 20, module: str | None = None, user: CurrentUser = Depends(admin_only),
                 conn: Connection = Depends(get_conn)) -> dict:
    page, size = max(0, page), min(max(1, size), 100)
    where = " WHERE module = :m" if module else ""
    rows = all_rows(conn, f"""SELECT id, module, question_masked, confidence, sources, latency_ms, fallback, outcome,
                                     created_at FROM ai_interaction{where} ORDER BY id DESC LIMIT :s OFFSET :o""",
                    m=module, s=size, o=page * size)
    return {"page": page, "size": size,
            "total": scalar(conn, f"SELECT count(*) FROM ai_interaction{where}", m=module),
            "items": [{"id": r["id"], "module": r["module"], "questionMasked": r["question_masked"],
                       "confidence": r["confidence"], "sources": r["sources"], "latencyMs": r["latency_ms"],
                       "fallback": r["fallback"], "outcome": r["outcome"], "createdAt": r["created_at"].isoformat()}
                      for r in rows]}
