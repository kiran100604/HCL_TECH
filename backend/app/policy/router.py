"""My policies, policy detail and free-look cancellation (SS-F1..F3)."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from app.common import clock
from app.common.api_model import ApiModel
from app.common.audit import audit
from app.common.errors import ApiError, not_found, validation
from app.common.money import to_int
from app.db import all_rows, execute, get_conn, one, scalar
from app.policy.service import refund_for
from app.security.auth import CurrentUser, customer_only

router = APIRouter(prefix="/api/policies", tags=["policies"])

SQL = """SELECT pol.*, p.code AS plan_code, p.name AS plan_name, i.name AS insurer
         FROM policy pol JOIN plan p ON p.id = pol.plan_id JOIN insurer i ON i.id = p.insurer_id
         WHERE pol.customer_id = :me"""


def summary(conn: Connection, r) -> dict:
    today = clock.today()
    members = all_rows(conn, "SELECT id, name, relationship FROM policy_member WHERE policy_id = :p ORDER BY id",
                       p=r["id"])
    display = r["status"]
    if display == "ACTIVE" and r["start_date"] > today:
        display = "STARTS_LATER"
    elif display == "ACTIVE" and r["end_date"] < today:
        display = "EXPIRED"
    return {"id": r["id"], "policyNo": r["policy_no"], "planCode": r["plan_code"], "planName": r["plan_name"],
            "insurer": r["insurer"], "status": r["status"], "displayStatus": display,
            "startDate": r["start_date"].isoformat(), "endDate": r["end_date"].isoformat(),
            "sumInsured": int(r["sum_insured"]), "premiumPaid": to_int(r["premium_paid"]),
            "wordingVersion": r["wording_version"], "freeLookEnd": r["free_look_end"].isoformat(),
            "renewalInDays": max(0, (r["end_date"] - today).days),
            "members": [{"memberId": m["id"], "name": m["name"], "relationship": m["relationship"]} for m in members]}


def owned(conn: Connection, policy_id: int, user: CurrentUser, lock: bool = False):
    sql = SQL + " AND pol.id = :id" + (" FOR UPDATE OF pol" if lock else "")
    row = one(conn, sql, me=user.id, id=policy_id)
    if row is None:
        raise not_found("Policy")       # someone else's policy looks exactly like a missing one
    return row


@router.get("")
def my_policies(user: CurrentUser = Depends(customer_only), conn: Connection = Depends(get_conn)) -> list[dict]:
    return [summary(conn, r) for r in all_rows(conn, SQL + " ORDER BY pol.start_date DESC, pol.id DESC", me=user.id)]


@router.get("/{policy_id}")
def detail(policy_id: int, user: CurrentUser = Depends(customer_only), conn: Connection = Depends(get_conn)) -> dict:
    r = owned(conn, policy_id, user)
    nominee = None if not r["nominee_name"] else {
        "name": r["nominee_name"], "relationship": r["nominee_relationship"], "sharePct": r["nominee_share_pct"]}
    return {**summary(conn, r), "addons": r["addons"], "nominee": nominee}


def preview(conn: Connection, r) -> dict:
    today = clock.today()
    has_claim = bool(scalar(conn, "SELECT 1 FROM claim WHERE policy_id = :p LIMIT 1", p=r["id"]))
    refund, days = refund_for(r["premium_paid"], r["start_date"], today, has_claim)
    if r["status"] != "ACTIVE":
        eligible, value, reason = False, 0, "This policy is not active."
    elif today > r["free_look_end"]:
        eligible, value = False, 0
        reason = f"The 30-day free-look period ended on {r['free_look_end']:%d %b %Y}."
    else:
        eligible, value = True, to_int(refund)
        if has_claim:
            reason = "A claim has been made on this policy, so there is no refund."
        elif days == 0:
            reason = "Cover hasn't started yet, so you get the full premium back."
        else:
            reason = f"Premium paid minus the risk premium for {days} day(s) in force."
    return {"eligible": eligible, "refund": value, "daysInForce": days,
            "premiumPaid": to_int(r["premium_paid"]), "reason": reason}


@router.get("/{policy_id}/cancel-preview")
def cancel_preview(policy_id: int, user: CurrentUser = Depends(customer_only),
                   conn: Connection = Depends(get_conn)) -> dict:
    return preview(conn, owned(conn, policy_id, user))


class CancelIn(ApiModel):
    confirm: bool


@router.post("/{policy_id}/cancel")
def cancel(policy_id: int, body: CancelIn, user: CurrentUser = Depends(customer_only),
           conn: Connection = Depends(get_conn)) -> dict:
    if not body.confirm:
        raise validation("confirm", "Please confirm the cancellation.")
    r = owned(conn, policy_id, user, lock=True)
    p = preview(conn, r)
    if not p["eligible"]:
        raise ApiError(409, "CONFLICT", p["reason"])
    execute(conn, "UPDATE policy SET status = 'CANCELLED', cancelled_on = :d, refund_amount = :a WHERE id = :id",
            d=clock.today(), a=p["refund"], id=policy_id)
    audit(conn, user.id, "POLICY_CANCELLED", "policy", r["policy_no"], {"refund": p["refund"]})
    return {"status": "CANCELLED", "refund": p["refund"]}
