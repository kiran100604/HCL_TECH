"""Policy issuance (SS-E2) and the free-look refund rule (SS-F2)."""
from __future__ import annotations

import datetime as dt
import json
from decimal import Decimal

from sqlalchemy import Connection

from app.common import clock
from app.common.audit import audit
from app.common.money import d, round_rupee
from app.db import execute, one, scalar

FREE_LOOK_DAYS = 30


def policy_dates(today: dt.date) -> tuple[dt.date, dt.date, dt.date]:
    """(start, end, free_look_end). Cover starts the next day and lasts one year."""
    start = today + dt.timedelta(days=1)
    end = clock.add_years(start, 1) - dt.timedelta(days=1)
    return start, end, start + dt.timedelta(days=FREE_LOOK_DAYS - 1)


def wording_in_force(conn: Connection, plan_id: int, on: dt.date) -> str:
    version = scalar(conn, """SELECT version FROM plan_wording WHERE plan_id = :p AND effective_from <= :d
                              AND (superseded_on IS NULL OR superseded_on >= :d)
                              ORDER BY effective_from DESC LIMIT 1""", p=plan_id, d=on)
    if version is None:
        raise RuntimeError("No policy wording in force for this plan")
    return version


def refund_for(premium_paid: Decimal, start: dt.date, today: dt.date, has_claim: bool) -> tuple[Decimal, int]:
    """(refund, days in force). No refund once a claim exists; full refund before the start date."""
    days = max(0, (today - start).days + 1)
    if has_claim:
        return d(0), days
    risk = round_rupee(d(premium_paid) * d(days) / d(365))
    return max(d(0), d(premium_paid) - risk), days


def issue(conn: Connection, proposal_id: int, customer_id: int) -> dict:
    """Called inside the payment transaction, only after a successful charge."""
    row = one(conn, """SELECT pr.*, q.plan_id, q.sum_insured, q.total, q.addons FROM proposal pr
                       JOIN quote q ON q.id = pr.quote_id WHERE pr.id = :p""", p=proposal_id)
    today = clock.today()
    start, end, free_look_end = policy_dates(today)
    sequence = scalar(conn, "SELECT nextval('policy_no_seq')")
    number = f"POL-HF-{today:%y}-{sequence:06d}"
    count = scalar(conn, "SELECT count(*) FROM proposal_member WHERE proposal_id = :p", p=proposal_id)
    policy_id = scalar(conn, """
        INSERT INTO policy (policy_no, proposal_id, plan_id, customer_id, sum_insured, policy_type, start_date, end_date,
            continuous_since, premium_paid, addons, free_look_end, wording_version, nominee_name,
            nominee_relationship, nominee_share_pct)
        VALUES (:no, :pr, :plan, :cust, :si, :type, :start, :end, :start, :premium, CAST(:addons AS jsonb), :fle, :wv,
            :nn, :nr, :ns) RETURNING id""",
        no=number, pr=proposal_id, plan=row["plan_id"], cust=customer_id, si=row["sum_insured"],
        type="INDIVIDUAL" if count == 1 else "FAMILY_FLOATER", start=start, end=end, premium=row["total"],
        addons=json.dumps(row["addons"]), fle=free_look_end, wv=wording_in_force(conn, row["plan_id"], start),
        nn=row["nominee_name"], nr=row["nominee_relationship"], ns=row["nominee_share_pct"])
    execute(conn, """INSERT INTO policy_member (policy_id, name, dob, relationship, has_condition, condition, since_year)
                     SELECT :pol, name, dob, relationship, has_condition, condition, since_year
                     FROM proposal_member WHERE proposal_id = :p ORDER BY id""", pol=policy_id, p=proposal_id)
    audit(conn, customer_id, "POLICY_ISSUED", "policy", number, {"proposalId": proposal_id})
    return {"policyId": policy_id, "policyNo": number}
