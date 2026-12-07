"""AI endpoints. With AI turned off (or an unexpected failure) both return a friendly fallback."""
from __future__ import annotations

import logging
import time
import uuid

from fastapi import APIRouter, Depends
from pydantic import Field
from sqlalchemy import Connection

from app.ai import advisor, knowledge, log as ai_log
from app.common import clock
from app.common.api_model import ApiModel
from app.common.errors import ApiError
from app.config import get_settings
from app.db import get_conn, one
from app.security.auth import CurrentUser, optional_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/ai", tags=["ai"])


class AskIn(ApiModel):
    question: str = Field(min_length=3, max_length=500)
    policy_id: int | None = None
    plan_code: str | None = None
    conversation_id: str | None = Field(None, max_length=60)


class AdvisorIn(ApiModel):
    message: str = Field(min_length=2, max_length=1000)
    conversation_id: str | None = Field(None, max_length=60)


def _fallback(message: str, link: str) -> dict:
    return {"fallback": True, "message": message, "link": link}


@router.post("/knowledge/ask")
def ask(body: AskIn, user: CurrentUser | None = Depends(optional_user), conn: Connection = Depends(get_conn)) -> dict:
    started = time.monotonic()
    conversation = body.conversation_id or f"c-{uuid.uuid4().hex[:12]}"
    top = None
    unavailable = _fallback("Ask SecureShield is unavailable right now. You can still read plan details, or contact "
                            "customer care.", "/plans")
    if not get_settings().ai_enabled:
        response = unavailable
    else:
        try:
            response, top = knowledge.ask(conn, user, body.question, body.policy_id, body.plan_code, conversation)
        except ApiError:
            raise
        except Exception as e:  # noqa: BLE001
            logger.warning("Knowledge assistant failed: %s", type(e).__name__)
            response = unavailable
    outcome = "FALLBACK" if response["fallback"] else "ANSWERED" if response["sources"] else "NOT_FOUND"
    ai_log.record(conn, user.id if user else None, "KNOWLEDGE", body.question, response, started, outcome,
                  response.get("confidence"), top)
    return response


@router.post("/advisor")
def advise(body: AdvisorIn, user: CurrentUser | None = Depends(optional_user),
           conn: Connection = Depends(get_conn)) -> dict:
    started = time.monotonic()
    conversation = body.conversation_id or f"a-{uuid.uuid4().hex[:12]}"
    unavailable = _fallback("The plan advisor is unavailable right now. Compare all plans side by side instead.", "/plans")
    if not get_settings().ai_enabled:
        response = unavailable
    else:
        profile = None
        if user and user.role == "CUSTOMER":
            row = one(conn, "SELECT city, dob FROM customer_profile WHERE user_id = :u", u=user.id)
            if row:
                profile = {"city": row["city"], "age": clock.age_on(row["dob"], clock.today())}
        try:
            response = advisor.advise(conn, body.message, f"{user.id if user else 'anon'}:{conversation}", profile)
            response["conversationId"] = conversation
        except ApiError:
            raise
        except Exception as e:  # noqa: BLE001
            logger.warning("Advisor failed: %s", type(e).__name__)
            response = unavailable
    outcome = ("FALLBACK" if response["fallback"] else "NO_GUARANTEE" if response["intent"] == "COVERAGE_GUARANTEE"
               else "CLARIFY" if response["clarifyingQuestion"] else "RECOMMENDED")
    ai_log.record(conn, user.id if user else None, "ADVISOR", body.message, response, started, outcome)
    return response
