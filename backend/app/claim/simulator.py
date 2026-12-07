"""Claim simulator: "if this happened, what would each plan pay?" (public, nothing is stored).

It calls the same pure rules engine that checks real claims (engine.check), so the answer before buying and the
check after filing cannot drift apart. No AI is involved and nothing here is a claim decision.
"""
from __future__ import annotations

import datetime as dt
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import Field
from sqlalchemy import Connection

from app.claim.engine import ClaimFacts, PolicyFacts, Wording, check, waiting_days
from app.common import clock
from app.common.api_model import ApiModel
from app.common.errors import validation
from app.common.money import d, to_number
from app.db import all_rows, get_conn

router = APIRouter(prefix="/api", tags=["claim simulator"])


class SimulateIn(ApiModel):
    sum_insured: Literal[500000, 1000000, 2000000] = 1000000
    days_after_start: int = Field(ge=0, le=3650)
    accident: bool = False
    pre_existing: bool = False
    bill: int = Field(gt=0, le=100_000_000)
    consumables: int = Field(0, ge=0)


def simulate(case: SimulateIn, plan: dict, today: dt.date) -> dict:
    """One plan, one situation. Assumes the policy starts today and is renewed every year without a break."""
    admission = today + dt.timedelta(days=case.days_after_start)
    wording = Wording(plan["version"], plan["initial_wait_days"], plan["ped_wait_months"],
                      tuple(plan["non_payable_categories"]))
    policy = PolicyFacts("ACTIVE", today, admission, today, d(case.sum_insured), d(plan["copay_pct"]))
    claim = ClaimFacts(admission, d(case.bill), (("CONSUMABLES", d(case.consumables)),) if case.consumables else (),
                       case.pre_existing, case.accident)
    result = check(claim, policy, wording)

    first_day = 0 if case.accident else wording.initial_wait_days
    if case.pre_existing:
        first_day = max(first_day, waiting_days(wording.ped_wait_months))
    return {
        "planCode": plan["code"], "planName": plan["name"], "insurer": plan["insurer"], "version": plan["version"],
        "eligible": result["eligible"], "payableAmount": result["payableAmount"],
        "youPay": case.bill - result["payableAmount"], "reasons": result["reasons"], "routedTo": result["routedTo"],
        "firstPayableDay": first_day, "firstPayableDate": (today + dt.timedelta(days=first_day)).isoformat(),
        "roomRentRule": plan["room_rent_rule"], "copayPct": to_number(plan["copay_pct"]),
    }


@router.post("/claim-simulator")
def run(body: SimulateIn, conn: Connection = Depends(get_conn)) -> dict:
    if body.consumables > body.bill:
        raise validation("consumables", "Consumables cannot be more than the total bill.")
    today = clock.today()
    plans = all_rows(conn, """
        SELECT p.code, p.name, i.name AS insurer, p.copay_pct, p.room_rent_rule, w.version, w.initial_wait_days,
               w.ped_wait_months, w.non_payable_categories
        FROM plan p JOIN insurer i ON i.id = p.insurer_id
        JOIN plan_wording w ON w.plan_id = p.id AND w.effective_from <= :today
             AND (w.superseded_on IS NULL OR w.superseded_on >= :today)
        JOIN rating_base rb ON rb.plan_id = p.id AND rb.sum_insured = :cover
        WHERE p.status = 'ACTIVE' AND p.product_line = 'HEALTH'
        ORDER BY p.id""", today=today, cover=body.sum_insured)
    results = [simulate(body, dict(p), today) for p in plans]
    results.sort(key=lambda r: (-r["payableAmount"], r["firstPayableDay"]))
    return {"asOf": today.isoformat(), "results": results}
