"""Proposal, health declaration and underwriting result (SS-D1..D5). Health data is never logged."""
from __future__ import annotations

import datetime as dt
import json
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import Field
from sqlalchemy import Connection

from app.common import clock
from app.common.api_model import ApiModel
from app.common.audit import audit
from app.common.errors import ApiError, not_found, validation
from app.common.money import to_int
from app.db import all_rows, execute, get_conn, one, scalar
from app.rating.engine import Member, price
from app.rating.schemas import Relationship
from app.rating.tables import load_tables
from app.security.auth import CurrentUser, customer_only
from app.underwriting.engine import Applicant, evaluate

router = APIRouter(prefix="/api/proposals", tags=["proposals"])

Condition = Literal["HYPERTENSION", "DIABETES", "ASTHMA", "THYROID", "CANCER", "HEART_DISEASE",
                    "KIDNEY_DISEASE", "HIV", "OTHER"]


class MemberIn(ApiModel):
    name: str = Field(min_length=2, max_length=100)
    dob: dt.date
    relationship: Relationship
    has_condition: bool = False
    condition: Condition | None = None
    condition_other: str | None = Field(None, max_length=200)
    since_year: int | None = Field(None, ge=1900, le=2100)


class NomineeIn(ApiModel):
    name: str = Field(min_length=2, max_length=100)
    relationship: str = Field(min_length=2, max_length=40)
    dob: dt.date | None = None
    share_pct: int = Field(100, ge=1, le=100)


class AddressIn(ApiModel):
    line1: str = Field(min_length=3, max_length=200)
    city: str = Field(min_length=2, max_length=80)
    pin_code: str = Field(pattern=r"^[1-9][0-9]{5}$")


class CreateIn(ApiModel):
    quote_ref: str


class UpdateIn(ApiModel):
    members: list[MemberIn] = Field(min_length=1, max_length=6)
    nominee: NomineeIn
    address: AddressIn


class SubmitIn(ApiModel):
    declarations_accepted: bool


def _row(conn: Connection, proposal_id: int, user: CurrentUser, lock: bool = False):
    sql = """
        SELECT pr.*, q.quote_ref, q.total, q.sum_insured, q.plan_id, q.members AS quote_members, q.addons,
               q.valid_till, p.code AS plan_code, p.name AS plan_name, p.ped_waiting_months
        FROM proposal pr JOIN quote q ON q.id = pr.quote_id JOIN plan p ON p.id = q.plan_id
        WHERE pr.id = :id AND pr.customer_id = :me"""
    if lock:
        sql += " FOR UPDATE OF pr"
    row = one(conn, sql, id=proposal_id, me=user.id)
    if row is None:
        raise not_found("Proposal")
    return row


def view(conn: Connection, row) -> dict:
    members = all_rows(conn, "SELECT * FROM proposal_member WHERE proposal_id = :p ORDER BY id", p=row["id"])
    return {
        "id": row["id"], "quoteRef": row["quote_ref"], "status": row["status"], "reasons": row["uw_reasons"],
        "nextStep": row["next_step"], "amountDue": to_int(row["total"]), "planCode": row["plan_code"],
        "planName": row["plan_name"], "sumInsured": int(row["sum_insured"]), "quoteMembers": row["quote_members"],
        "members": [{"name": m["name"], "dob": m["dob"].isoformat(), "relationship": m["relationship"],
                     "hasCondition": m["has_condition"], "condition": m["condition"],
                     "conditionOther": m["condition_other"], "sinceYear": m["since_year"]} for m in members],
        "nominee": None if not row["nominee_name"] else {
            "name": row["nominee_name"], "relationship": row["nominee_relationship"],
            "sharePct": row["nominee_share_pct"],
            "dob": row["nominee_dob"].isoformat() if row["nominee_dob"] else None},
        "address": None if not row["address_line1"] else {
            "line1": row["address_line1"], "city": row["address_city"], "pinCode": row["address_pin"]},
    }


@router.post("", status_code=201)
def create(body: CreateIn, user: CurrentUser = Depends(customer_only), conn: Connection = Depends(get_conn)) -> dict:
    quote = one(conn, "SELECT id, customer_id, valid_till FROM quote WHERE quote_ref = :r FOR UPDATE", r=body.quote_ref)
    if quote is None or (quote["customer_id"] is not None and quote["customer_id"] != user.id):
        raise not_found("Quote")
    existing = scalar(conn, "SELECT id FROM proposal WHERE quote_id = :q", q=quote["id"])
    if existing:
        return view(conn, _row(conn, existing, user))      # resume the saved proposal
    if quote["valid_till"] < clock.today():
        raise ApiError(409, "CONFLICT", "This quote has expired. Please get a new quote.")
    execute(conn, "UPDATE quote SET customer_id = :u WHERE id = :q", u=user.id, q=quote["id"])
    pid = scalar(conn, "INSERT INTO proposal (quote_id, customer_id) VALUES (:q, :u) RETURNING id",
                 q=quote["id"], u=user.id)
    return view(conn, _row(conn, pid, user))


@router.get("")
def unfinished(user: CurrentUser = Depends(customer_only), conn: Connection = Depends(get_conn)) -> list[dict]:
    """The caller's own purchases that are not paid yet, so they can carry on after signing in. No health data."""
    rows = all_rows(conn, """
        SELECT pr.id, pr.status, q.quote_ref, q.total, q.valid_till, p.name AS plan_name
        FROM proposal pr JOIN quote q ON q.id = pr.quote_id JOIN plan p ON p.id = q.plan_id
        WHERE pr.customer_id = :me AND pr.status IN ('DRAFT', 'ACCEPTED') AND q.valid_till >= :today
          AND NOT EXISTS (SELECT 1 FROM payment pay WHERE pay.proposal_id = pr.id AND pay.status = 'SUCCESS')
        ORDER BY pr.id DESC""", me=user.id, today=clock.today())
    return [{"id": r["id"], "status": r["status"], "quoteRef": r["quote_ref"], "planName": r["plan_name"],
             "amountDue": to_int(r["total"]), "validTill": r["valid_till"].isoformat()} for r in rows]


@router.get("/{proposal_id}")
def get(proposal_id: int, user: CurrentUser = Depends(customer_only), conn: Connection = Depends(get_conn)) -> dict:
    return view(conn, _row(conn, proposal_id, user))


@router.put("/{proposal_id}")
def update(proposal_id: int, body: UpdateIn, user: CurrentUser = Depends(customer_only),
           conn: Connection = Depends(get_conn)) -> dict:
    row = _row(conn, proposal_id, user, lock=True)
    if scalar(conn, "SELECT 1 FROM payment WHERE proposal_id = :p AND status = 'SUCCESS'", p=proposal_id):
        raise ApiError(409, "ALREADY_PAID", "This proposal is already paid and can't be changed.")
    for i, m in enumerate(body.members):
        if m.dob > clock.today():
            raise validation(f"members.{i}.dob", "Date of birth can't be in the future.")
        if m.has_condition and m.condition is None:
            raise validation(f"members.{i}.condition", "Choose the condition.")
    if body.nominee.share_pct != 100:
        raise validation("nominee.sharePct", "With one nominee the share must be 100%.")
    execute(conn, "DELETE FROM proposal_member WHERE proposal_id = :p", p=proposal_id)
    for m in body.members:
        execute(conn, """
            INSERT INTO proposal_member (proposal_id, name, dob, relationship, has_condition, condition,
                                         condition_other, since_year)
            VALUES (:p, :n, :d, :r, :h, :c, :co, :s)""",
                p=proposal_id, n=m.name.strip(), d=m.dob, r=m.relationship, h=m.has_condition,
                c=m.condition if m.has_condition else None, co=m.condition_other if m.has_condition else None,
                s=m.since_year if m.has_condition else None)
    # Any change resets the underwriting result: it must be submitted again.
    execute(conn, """
        UPDATE proposal SET status = 'DRAFT', uw_reasons = '[]', next_step = NULL, nominee_name = :nn,
               nominee_relationship = :nr, nominee_dob = :nd, nominee_share_pct = :ns, address_line1 = :l, address_city = :c,
               address_pin = :pin, updated_at = now() WHERE id = :p""",
            p=row["id"], nn=body.nominee.name, nr=body.nominee.relationship, nd=body.nominee.dob, ns=body.nominee.share_pct,
            l=body.address.line1, c=body.address.city, pin=body.address.pin_code)
    return view(conn, _row(conn, proposal_id, user))


@router.post("/{proposal_id}/submit")
def submit(proposal_id: int, body: SubmitIn, user: CurrentUser = Depends(customer_only),
           conn: Connection = Depends(get_conn)) -> dict:
    if not body.declarations_accepted:
        raise validation("declarationsAccepted", "Please confirm the declarations to continue.")
    row = _row(conn, proposal_id, user, lock=True)
    members = all_rows(conn, "SELECT * FROM proposal_member WHERE proposal_id = :p ORDER BY id", p=proposal_id)
    if not members or not row["nominee_name"]:
        raise validation("members", "Complete the member, nominee and address details first.")
    today = clock.today()
    result = evaluate([Applicant(m["name"], m["dob"], m["relationship"], m["has_condition"], m["condition"],
                                 m["since_year"]) for m in members],
                      int(row["sum_insured"]), row["ped_waiting_months"], today)
    if result["status"] == "ACCEPTED":
        # The premium must be right for the people actually declared, not just for the ages typed into the quote.
        actual = price(load_tables(conn), row["plan_code"], int(row["sum_insured"]),
                       [Member(m["relationship"], clock.age_on(m["dob"], today)) for m in members],
                       tuple(a["code"] for a in row["addons"]))
        if not actual.ok or actual.total != row["total"]:
            raise ApiError(409, "QUOTE_MISMATCH",
                           "The members' ages don't match your quote, so the premium would be different. "
                           "Please get a new quote with these ages.")
    execute(conn, """UPDATE proposal SET status = :s, uw_reasons = CAST(:r AS jsonb), next_step = :n,
                     declarations_at = now(), updated_at = now() WHERE id = :p""",
            s=result["status"], r=json.dumps(result["reasons"]), n=result["nextStep"], p=proposal_id)
    audit(conn, user.id, "PROPOSAL_" + result["status"], "proposal", proposal_id,
          {"reasonCodes": [r["code"] for r in result["reasons"]]})
    return view(conn, _row(conn, proposal_id, user))
