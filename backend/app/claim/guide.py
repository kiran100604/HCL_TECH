"""Claim help: "this happened to me" -> verdict, every rule with pass/fail, documents and who decides.

Signed-in customers are checked against their own policy (dates, wording version, declared conditions, cover
already used); visitors against a plan. The verdict comes from the same engine that checks filed claims.
Nothing is stored and health details are never logged. It is not a claim decision.
"""
from __future__ import annotations

import datetime as dt
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import Field
from sqlalchemy import Connection

from app.claim.engine import ClaimFacts, PolicyFacts, Wording, check, inr, waiting_days
from app.common import clock
from app.common.api_model import ApiModel
from app.common.errors import not_found, validation
from app.common.money import d
from app.db import all_rows, get_conn, one, scalar
from app.security.auth import CurrentUser, optional_user

router = APIRouter(prefix="/api", tags=["claim help"])

Condition = Literal["ACCIDENT", "FEVER_INFECTION", "SURGERY", "HYPERTENSION", "DIABETES", "ASTHMA", "THYROID",
                    "HEART_DISEASE", "KIDNEY_DISEASE", "CANCER", "HIV", "OTHER", "MATERNITY"]


class GuideIn(ApiModel):
    policy_id: int | None = None
    member_id: int | None = None
    plan_code: str | None = None
    sum_insured: Literal[500000, 1000000, 2000000] = 1000000
    bought_on: dt.date | None = None
    declared: bool = False             # visitors only; a real policy knows what each member declared
    condition: Condition
    admission_date: dt.date
    mode: Literal["CASHLESS", "REIMBURSEMENT"] = "CASHLESS"
    bill: int = Field(gt=0, le=100_000_000)
    consumables: int = Field(0, ge=0)


def rule(status: str, title: str, detail: str) -> dict:
    return {"status": status, "title": title, "detail": detail}


def build(case: GuideIn, plan: dict, policy: PolicyFacts, declared: bool) -> dict:
    """Pure: run the engine, then explain every rule, including the ones that passed."""
    wording = Wording(plan["version"], plan["initial_wait_days"], plan["ped_wait_months"],
                      tuple(plan["non_payable_categories"]))
    accident = case.condition == "ACCIDENT"
    consumables = (("CONSUMABLES", d(case.consumables)),) if case.consumables else ()
    result = check(ClaimFacts(case.admission_date, d(case.bill), consumables, declared, accident), policy, wording)
    reasons = {r["code"]: r["message"] for r in result["reasons"]}
    day = (case.admission_date - policy.continuous_since).days
    in_force = "NOT_IN_FORCE" not in reasons
    needed = waiting_days(wording.ped_wait_months)

    rules = [rule("PASS", "Policy active on admission date",
                  f"Cover runs {policy.start_date:%d %b %Y} to {policy.end_date:%d %b %Y}.") if in_force
             else rule("FAIL", "Policy active on admission date", reasons["NOT_IN_FORCE"])]
    if accident:
        rules.append(rule("PASS", f"{wording.initial_wait_days}-day initial wait", "Does not apply to accidents."))
    elif not in_force:
        rules.append(rule("INFO", f"{wording.initial_wait_days}-day initial wait", "Not checked: policy not active."))
    elif "INITIAL_WAIT" in reasons:
        rules.append(rule("FAIL", f"{wording.initial_wait_days}-day initial wait", reasons["INITIAL_WAIT"]))
    else:
        rules.append(rule("PASS", f"{wording.initial_wait_days}-day initial wait", f"Completed: day {day} of cover."))
    title = f"{wording.ped_wait_months}-month wait for declared conditions"
    if not declared:
        rules.append(rule("PASS", title, "Does not apply: this condition was not declared at purchase."))
    elif "PED_WAIT" in reasons:
        rules.append(rule("FAIL", title, reasons["PED_WAIT"]))
    elif in_force:
        rules.append(rule("PASS", title, f"Completed: day {day} of {needed}."))
    else:
        rules.append(rule("INFO", title, "Not checked: policy not active."))
    if "CONSUMABLES" in wording.non_payable_categories:
        rules.append(rule("LIMIT" if case.consumables else "INFO", "Consumables are not paid",
                          reasons.get("NON_PAYABLE_DEDUCTED", "Gloves, syringes and similar items are deducted.")))
    copay = int(policy.copay_pct)
    rules.append(rule("LIMIT", "Co-payment", reasons.get("COPAY", f"You pay {copay}% of every claim.")) if copay
                 else rule("PASS", "Co-payment", "None on this plan."))
    left = max(0, int(policy.sum_insured - policy.already_approved))
    rules.append(rule("LIMIT" if "SUM_INSURED_CAP" in reasons else "PASS", "Cover left",
                      reasons.get("SUM_INSURED_CAP", f"{inr(left)} of your cover is available.")))
    if plan["room_rent_rule"] != "Any room":
        rules.append(rule("INFO", "Room rent limit",
                          f"{plan['room_rent_rule']}. Not included in the estimate; it can reduce it."))

    first_day = 0 if accident else wording.initial_wait_days
    if declared:
        first_day = max(first_day, needed)
    documents = [{"name": "Health card or ID", "when": "Now"}, {"name": "Doctor's advice", "when": "Now"},
                 {"name": "Cost estimate", "when": "Now"}]
    if case.mode == "REIMBURSEMENT":
        documents.append({"name": "Hospital bills", "when": "Now"})
    documents.append({"name": "Discharge summary", "when": "After discharge"})

    maternity = plan["maternity"] if case.condition == "MATERNITY" else None
    estimate = maternity is None      # maternity limits are not modelled, so no amount is shown for it
    return {
        "planName": plan["name"], "planCode": plan["code"], "wordingVersion": wording.version, "maternity": maternity,
        "eligible": result["eligible"] if estimate else None,
        "payableAmount": result["payableAmount"] if estimate else None,
        "youPay": case.bill - result["payableAmount"] if estimate else None,
        "declared": declared, "rules": rules, "documents": documents, "routedTo": result["routedTo"],
        "firstPayableDate": (policy.continuous_since + dt.timedelta(days=first_day)).isoformat(),
    }


PLAN_SQL = """SELECT p.code, p.name, p.copay_pct, p.room_rent_rule, p.maternity, w.version, w.initial_wait_days,
                     w.ped_wait_months, w.non_payable_categories
              FROM plan p JOIN plan_wording w ON w.plan_id = p.id"""


@router.post("/claim-guide")
def guide(body: GuideIn, user: CurrentUser | None = Depends(optional_user), conn: Connection = Depends(get_conn)) -> dict:
    if body.consumables > body.bill:
        raise validation("consumables", "Consumables cannot be more than the total bill.")
    if body.policy_id is not None:
        pol = None if user is None else one(conn, "SELECT * FROM policy WHERE id = :p AND customer_id = :me",
                                            p=body.policy_id, me=user.id)
        if pol is None:
            raise not_found("Policy")
        member = one(conn, "SELECT has_condition, condition FROM policy_member WHERE id = :m AND policy_id = :p",
                     m=body.member_id, p=body.policy_id)
        if member is None:
            raise validation("memberId", "Choose a member insured under this policy.")
        # The wording fixed on the policy at issue, never today's.
        plan = one(conn, PLAN_SQL + " WHERE p.id = :p AND w.version = :v", p=pol["plan_id"], v=pol["wording_version"])
        used = scalar(conn, """SELECT COALESCE(SUM(payable_amount), 0) FROM claim
                               WHERE policy_id = :p AND status IN ('APPROVED','SETTLED')""", p=pol["id"])
        policy = PolicyFacts(pol["status"], pol["start_date"], pol["end_date"], pol["continuous_since"],
                             d(pol["sum_insured"]), d(plan["copay_pct"]), d(used))
        declared = bool(member["has_condition"] and member["condition"] == body.condition)
    else:
        rows = all_rows(conn, PLAN_SQL + """ WHERE p.code = :c AND p.status = 'ACTIVE' AND w.effective_from <= :t
                        AND (w.superseded_on IS NULL OR w.superseded_on >= :t)""",
                        c=body.plan_code, t=clock.today())
        if not rows:
            raise not_found("Plan")
        plan = rows[0]
        start = body.bought_on or clock.today()
        # Assumes yearly renewal without a break up to the admission date.
        end = max(start + dt.timedelta(days=364), body.admission_date)
        policy = PolicyFacts("ACTIVE", start, end, start, d(body.sum_insured), d(plan["copay_pct"]))
        declared = body.declared
    return build(body, dict(plan), policy, declared)
