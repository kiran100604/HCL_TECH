"""Plans, comparison, add-ons and glossary (public)."""
from __future__ import annotations

import json
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Connection

from app.claim.engine import OFFICER_LIMIT
from app.common import clock
from app.common.api_model import ApiModel
from app.common.errors import ApiError, not_found, validation
from app.common.money import to_int, to_number
from app.config import REPO_ROOT
from app.db import all_rows, get_conn
from app.rating.engine import Member, RatingInputError, price
from app.rating.schemas import PremiumBreakdownOut
from app.rating.tables import load_tables

router = APIRouter(prefix="/api", tags=["catalogue"])

GLOSSARY_FILE = REPO_ROOT / "backend" / "app" / "data" / "glossary.json"
PLAN_SQL = """
    SELECT p.code, p.name, i.name AS insurer, p.copay_pct, p.room_rent_rule, p.ped_waiting_months,
           p.restoration, p.has_restoration, p.maternity, p.has_maternity, p.cashless_hospitals, p.csr_pct, p.popular
    FROM plan p JOIN insurer i ON i.id = p.insurer_id
    WHERE p.status = 'ACTIVE' AND p.product_line = 'HEALTH'
    ORDER BY p.id
"""


class PlanCard(ApiModel):
    code: str
    name: str
    insurer: str
    copay_pct: float
    room_rent_rule: str
    ped_waiting_months: int
    restoration: str
    has_restoration: bool
    maternity: str
    has_maternity: bool
    cashless_hospitals: int
    csr_pct: float
    popular: bool
    pricing: PremiumBreakdownOut | None = None


class CompareOut(ApiModel):
    plans: list[PlanCard]


class AddonInfo(ApiModel):
    code: str
    name: str
    price: int
    description: str


class GlossaryTerm(ApiModel):
    term: str
    definition: str


def parse_members(raw: str | None) -> list[Member]:
    """`SELF:35,SPOUSE:33,SON:6` -> members."""
    if not raw:
        return []
    out = []
    for part in raw.split(","):
        rel, _, age = part.strip().partition(":")
        if not rel or not age.strip().isdigit():
            raise validation("members", "Write members as RELATIONSHIP:AGE, e.g. SELF:35,SPOUSE:33,SON:6.")
        out.append(Member(rel.strip().upper(), int(age)))
    return out


def plan_cards(conn: Connection, members: list[Member], cover: int | None, addons: tuple[str, ...] = ()) -> list[PlanCard]:
    rows = all_rows(conn, PLAN_SQL)
    tables = load_tables(conn) if members and cover else None
    cards = []
    for r in rows:
        pricing = None
        if tables:
            try:
                pricing = PremiumBreakdownOut.of(price(tables, r["code"], cover, members, addons))
            except RatingInputError as e:
                raise validation(e.field, str(e))
        cards.append(PlanCard(
            code=r["code"], name=r["name"], insurer=r["insurer"], copay_pct=to_number(r["copay_pct"]),
            room_rent_rule=r["room_rent_rule"], ped_waiting_months=r["ped_waiting_months"],
            restoration=r["restoration"], has_restoration=r["has_restoration"], maternity=r["maternity"],
            has_maternity=r["has_maternity"], cashless_hospitals=r["cashless_hospitals"],
            csr_pct=to_number(r["csr_pct"]), popular=r["popular"], pricing=pricing))
    return cards


def _check_cover(cover: int | None, members: list[Member]) -> None:
    if bool(cover) != bool(members):
        raise validation("cover" if not cover else "members", "Give both members and cover to see premiums.")


def _total_key(c: PlanCard):
    ok = c.pricing is not None and c.pricing.total is not None
    return (0 if ok else 1, c.pricing.total if ok else 0)


@router.get("/plans", response_model=list[PlanCard], response_model_by_alias=True)
def list_plans(members: str | None = None, cover: int | None = None, pin: str | None = None,
               sort: Literal["PREMIUM", "CASHLESS", "CSR", "WAIT"] | None = None,
               filter: str | None = Query(None, description="NO_COPAY,MATERNITY,RESTORATION"),
               conn: Connection = Depends(get_conn)):
    parsed = parse_members(members)
    _check_cover(cover, parsed)
    if pin is not None and not (len(pin) == 6 and pin.isdigit()):
        raise validation("pin", "PIN code must be 6 digits.")
    cards = plan_cards(conn, parsed, cover)
    for f in [x.strip().upper() for x in (filter or "").split(",") if x.strip()]:
        if f == "NO_COPAY":
            cards = [c for c in cards if c.copay_pct == 0]
        elif f == "MATERNITY":
            cards = [c for c in cards if c.has_maternity]
        elif f == "RESTORATION":
            cards = [c for c in cards if c.has_restoration]
        else:
            raise validation("filter", f"Unknown filter {f}. Use NO_COPAY, MATERNITY or RESTORATION.")
    if sort == "PREMIUM":
        cards.sort(key=_total_key)
    elif sort == "CASHLESS":
        cards.sort(key=lambda c: -c.cashless_hospitals)
    elif sort == "CSR":
        cards.sort(key=lambda c: -c.csr_pct)
    elif sort == "WAIT":
        cards.sort(key=lambda c: (c.ped_waiting_months, _total_key(c)))
    return cards


@router.get("/plans/compare", response_model=CompareOut, response_model_by_alias=True)
def compare(codes: str, members: str | None = None, cover: int | None = None, conn: Connection = Depends(get_conn)):
    wanted = [c.strip().upper() for c in codes.split(",") if c.strip()]
    if not 1 <= len(wanted) <= 3:
        raise validation("codes", "Choose 1 to 3 plans to compare.")
    if len(set(wanted)) != len(wanted):
        raise validation("codes", "Each plan can be compared once.")
    parsed = parse_members(members)
    _check_cover(cover, parsed)
    by_code = {c.code: c for c in plan_cards(conn, parsed, cover)}
    missing = [c for c in wanted if c not in by_code]
    if missing:
        raise not_found(f"Plan {missing[0]}")
    return CompareOut(plans=[by_code[c] for c in wanted])


@router.get("/plans/{code}/claim-rules")
def claim_rules(code: str, conn: Connection = Depends(get_conn)) -> dict:
    """The claim rules of the wording on sale today: the same rows the claim engine reads."""
    rows = all_rows(conn, """
        SELECT p.name, i.name AS insurer, p.copay_pct, p.room_rent_rule, w.version, w.initial_wait_days,
               w.ped_wait_months, w.non_payable_categories
        FROM plan p JOIN insurer i ON i.id = p.insurer_id JOIN plan_wording w ON w.plan_id = p.id
        WHERE p.code = :code AND p.status = 'ACTIVE' AND w.effective_from <= :today
          AND (w.superseded_on IS NULL OR w.superseded_on >= :today)
        ORDER BY w.effective_from DESC LIMIT 1""", code=code.upper(), today=clock.today())
    if not rows:
        raise not_found(f"Plan {code}")
    r = rows[0]
    return {"planName": r["name"], "insurer": r["insurer"], "version": r["version"],
            "initialWaitDays": r["initial_wait_days"], "pedWaitMonths": r["ped_wait_months"],
            "nonPayable": list(r["non_payable_categories"]), "copayPct": to_number(r["copay_pct"]),
            "roomRentRule": r["room_rent_rule"], "officerLimit": int(OFFICER_LIMIT)}


@router.get("/addons", response_model=list[AddonInfo], response_model_by_alias=True)
def addons(conn: Connection = Depends(get_conn)):
    rows = all_rows(conn, "SELECT code, name, price, description FROM addon ORDER BY price DESC")
    return [AddonInfo(code=r["code"], name=r["name"], price=to_int(r["price"]), description=r["description"]) for r in rows]


@router.get("/glossary", response_model=list[GlossaryTerm], response_model_by_alias=True)
def glossary():
    if not GLOSSARY_FILE.exists():
        return []
    try:
        data = json.loads(GLOSSARY_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        raise ApiError(500, "INTERNAL_ERROR", "The glossary file is not valid JSON.")
    return [GlossaryTerm(term=t["term"], definition=t["definition"]) for t in data]
