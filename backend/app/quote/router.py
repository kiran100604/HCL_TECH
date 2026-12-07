"""Quote preview (public) and saved quotes with a reference valid for 7 days (SS-C2..C5)."""
from __future__ import annotations

import datetime as dt
import json

from fastapi import APIRouter, Depends
from pydantic import Field, field_validator
from sqlalchemy import Connection
from sqlalchemy.exc import IntegrityError

from app.common import clock
from app.common.api_model import ApiModel
from app.common.audit import audit
from app.common.errors import ApiError, not_found, validation
from app.common.money import d
from app.db import execute, get_conn, one
from app.rating.engine import Addon, PremiumBreakdown, RatingInputError, price
from app.rating.schemas import AddonCode, MemberIn, PremiumBreakdownOut
from app.rating.tables import load_tables
from app.config import get_settings
from app.security.auth import CurrentUser, optional_user

router = APIRouter(prefix="/api/quotes", tags=["quotes"])


class QuoteRequest(ApiModel):
    plan_code: str
    sum_insured: int = Field(gt=0)
    members: list[MemberIn] = Field(min_length=1, max_length=6)
    addons: list[AddonCode] = Field(default_factory=list)
    pin_code: str | None = None

    @field_validator("pin_code")
    @classmethod
    def _pin(cls, v):
        if v is not None and not (len(v) == 6 and v.isdigit()):
            raise ValueError("PIN code must be 6 digits.")
        return v


class QuoteOut(ApiModel):
    quote_ref: str
    valid_till: dt.date
    expired: bool
    breakdown: PremiumBreakdownOut


def compute(conn: Connection, req: QuoteRequest) -> PremiumBreakdown:
    try:
        return price(load_tables(conn), req.plan_code.upper(), req.sum_insured,
                     [m.to_engine() for m in req.members], tuple(req.addons))
    except RatingInputError as e:
        raise validation(e.field, str(e))


@router.post("/preview", response_model=PremiumBreakdownOut, response_model_by_alias=True)
def preview(req: QuoteRequest, conn: Connection = Depends(get_conn)):
    return PremiumBreakdownOut.of(compute(conn, req))


def _ref_base(conn: Connection, plan_code: str, sum_insured: int, on: dt.date) -> str:
    short = one(conn, "SELECT short_code FROM plan WHERE code = :c", c=plan_code)["short_code"]
    return f"{short}-{sum_insured // 100000}L-{on:%Y}-{on:%m%d}"   # FS-10L-2026-1125 (spec §3.12)


@router.post("", response_model=QuoteOut, response_model_by_alias=True, status_code=201)
def save_quote(req: QuoteRequest, conn: Connection = Depends(get_conn),
               user: CurrentUser | None = Depends(optional_user)):
    b = compute(conn, req)
    if not b.ok:
        raise ApiError(409, "NOT_QUOTABLE", b.message or "This combination can't be quoted.")
    if user is not None and user.role != "CUSTOMER":
        raise ApiError(403, "FORBIDDEN", "Only customers can save quotes.")
    today = clock.today()
    valid_till = today + dt.timedelta(days=get_settings().quote_validity_days)
    base_ref = _ref_base(conn, b.plan_code, b.sum_insured, today)
    params = dict(
        customer=user.id if user else None, plan=b.plan_code, si=b.sum_insured,
        members=json.dumps([m.model_dump() for m in req.members]), pin=req.pin_code,
        ft=b.family_type, eldest=b.eldest_age, base=b.base_premium, ff=b.family_factor, af=b.age_factor,
        pp=b.plan_premium, dpct=b.discount_pct, disc=b.discount,
        addons=json.dumps([{"code": a.code, "name": a.name, "price": str(a.price)} for a in b.addons]),
        tpct=b.tax_pct, taxes=b.taxes, total=b.total, monthly=b.monthly, created=today, valid=valid_till)
    for attempt in range(1, 200):
        ref = base_ref if attempt == 1 else f"{base_ref}-{attempt}"
        try:
            with conn.begin_nested():
                execute(conn, """
                    INSERT INTO quote (quote_ref, customer_id, plan_id, sum_insured, members, pin_code, family_type,
                        eldest_age, base_premium, family_factor, age_factor, plan_premium, discount_pct, discount,
                        addons, tax_pct, taxes, total, monthly, created_on, valid_till)
                    VALUES (:ref, :customer, (SELECT id FROM plan WHERE code = :plan), :si, CAST(:members AS jsonb),
                        :pin, :ft, :eldest, :base, :ff, :af, :pp, :dpct, :disc, CAST(:addons AS jsonb), :tpct,
                        :taxes, :total, :monthly, :created, :valid)""", ref=ref, **params)
            break
        except IntegrityError:
            continue
    else:
        raise ApiError(409, "CONFLICT", "Couldn't allocate a quote reference. Please try again.")
    audit(conn, user.id if user else None, "QUOTE_SAVED", "quote", ref, {"plan": b.plan_code, "total": str(b.total)})
    return QuoteOut(quote_ref=ref, valid_till=valid_till, expired=False, breakdown=PremiumBreakdownOut.of(b))


def load_quote_breakdown(row) -> PremiumBreakdown:
    """Rebuild the stored (server-computed) breakdown. Never recomputed from client input."""
    return PremiumBreakdown(
        status="OK", plan_code=row["plan_code"], plan_name=row["plan_name"], sum_insured=int(row["sum_insured"]),
        family_type=row["family_type"], eldest_age=row["eldest_age"], base_premium=d(row["base_premium"]),
        family_factor=d(row["family_factor"]), age_factor=d(row["age_factor"]), plan_premium=d(row["plan_premium"]),
        discount_pct=d(row["discount_pct"]), discount=d(row["discount"]),
        addons=tuple(Addon(a["code"], a["name"], d(a["price"])) for a in row["addons"]),
        tax_pct=d(row["tax_pct"]), taxes=d(row["taxes"]), total=d(row["total"]), monthly=d(row["monthly"]))


QUOTE_SQL = """
    SELECT q.*, p.code AS plan_code, p.name AS plan_name
    FROM quote q JOIN plan p ON p.id = q.plan_id WHERE q.quote_ref = :ref
"""


def get_quote_row(conn: Connection, ref: str, user: CurrentUser | None):
    row = one(conn, QUOTE_SQL, ref=ref)
    # A saved quote is visible to its owner; an anonymous (unowned) quote to anyone holding the reference.
    if row is None or (row["customer_id"] is not None and (user is None or user.id != row["customer_id"])):
        raise not_found("Quote")
    return row


@router.get("/{ref}", response_model=QuoteOut, response_model_by_alias=True)
def get_quote(ref: str, conn: Connection = Depends(get_conn), user: CurrentUser | None = Depends(optional_user)):
    row = get_quote_row(conn, ref, user)
    return QuoteOut(quote_ref=row["quote_ref"], valid_till=row["valid_till"], expired=row["valid_till"] < clock.today(),
                    breakdown=PremiumBreakdownOut.of(load_quote_breakdown(row)))
