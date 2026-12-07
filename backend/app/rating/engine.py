"""The one premium engine (SS-C1..C3). Pure: no I/O. Every screen and the AI advisor call `price()`.

    familyType  = classify(members)                 1A | 2A | 2A1C | 2A2C, else UNSUPPORTED
    eldestAge   = max(member ages)
    base        = rating_base[plan, sumInsured]     missing -> NOT_OFFERED
    planPremium = round_half_up(base x familyFactor x ageFactor)
    discount    = round_half_up(planPremium x discount%)
    addons      = sum of fixed add-on prices
    taxes       = round_half_up((planPremium - discount + addons) x tax%)
    total       = planPremium - discount + addons + taxes
    monthly     = round_half_up(total / 12)         display only
"""
from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal

from app.common.money import d, pct_of, round_rupee

ADULT_RELATIONSHIPS = {"SELF", "SPOUSE", "FATHER", "MOTHER"}
CHILD_RELATIONSHIPS = {"SON", "DAUGHTER"}
MAX_RATED_SUM_INSURED = 2_000_000

OK = "OK"
NOT_OFFERED = "NOT_OFFERED"
NOT_RATED = "NOT_RATED_IN_DEMO"


class RatingInputError(ValueError):
    """Input that is invalid (not merely unpriced): unknown plan/add-on, no members, bad age."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field


@dataclass(frozen=True)
class Member:
    relationship: str
    age: int


@dataclass(frozen=True)
class AgeBand:
    min_age: int
    max_age: int
    factor: Decimal


@dataclass(frozen=True)
class Addon:
    code: str
    name: str
    price: Decimal


@dataclass(frozen=True)
class RatingTables:
    plan_names: dict[str, str]                      # plan code -> name
    base: dict[tuple[str, int], Decimal]            # (plan code, sum insured) -> base premium
    family_factors: dict[str, Decimal]              # 1A/2A/2A1C/2A2C -> factor
    age_bands: tuple[AgeBand, ...]
    discount_pct: Decimal
    tax_pct: Decimal
    addons: dict[str, Addon]


@dataclass(frozen=True)
class PremiumBreakdown:
    status: str
    plan_code: str
    plan_name: str
    sum_insured: int
    message: str | None = None
    family_type: str | None = None
    eldest_age: int | None = None
    base_premium: Decimal | None = None
    family_factor: Decimal | None = None
    age_factor: Decimal | None = None
    plan_premium: Decimal | None = None
    discount_pct: Decimal | None = None
    discount: Decimal | None = None
    addons: tuple[Addon, ...] = field(default_factory=tuple)
    tax_pct: Decimal | None = None
    taxes: Decimal | None = None
    total: Decimal | None = None
    monthly: Decimal | None = None

    @property
    def ok(self) -> bool:
        return self.status == OK


def classify(members: list[Member]) -> str:
    adults = sum(1 for m in members if m.relationship in ADULT_RELATIONSHIPS)
    children = sum(1 for m in members if m.relationship in CHILD_RELATIONSHIPS)
    return {(1, 0): "1A", (2, 0): "2A", (2, 1): "2A1C", (2, 2): "2A2C"}.get((adults, children), "UNSUPPORTED")


def _lakh(sum_insured: int) -> str:
    return f"INR {sum_insured // 100000} lakh"


def price(tables: RatingTables, plan_code: str, sum_insured: int, members: list[Member],
          addon_codes: list[str] | tuple[str, ...] = ()) -> PremiumBreakdown:
    if plan_code not in tables.plan_names:
        raise RatingInputError("planCode", f"Unknown plan {plan_code}.")
    if not members:
        raise RatingInputError("members", "Add at least one person to cover.")
    for i, m in enumerate(members):
        if m.relationship not in ADULT_RELATIONSHIPS | CHILD_RELATIONSHIPS:
            raise RatingInputError(f"members.{i}.relationship", f"Unknown relationship {m.relationship}.")
        if m.age < 0 or m.age > 120:
            raise RatingInputError(f"members.{i}.age", "Age must be between 0 and 120.")
    unknown = [c for c in addon_codes if c not in tables.addons]
    if unknown:
        raise RatingInputError("addons", f"Unknown add-on {unknown[0]}.")
    if len(set(addon_codes)) != len(addon_codes):
        raise RatingInputError("addons", "Each add-on can be selected once.")

    plan_name = tables.plan_names[plan_code]
    head = dict(plan_code=plan_code, plan_name=plan_name, sum_insured=sum_insured)

    family_type = classify(members)
    eldest = max(m.age for m in members)
    if family_type == "UNSUPPORTED":
        return PremiumBreakdown(status=NOT_RATED, eldest_age=eldest, family_type=family_type, **head,
                                message="This family combination isn't priced online in this demo. "
                                        "We price 1 adult, 2 adults, or 2 adults with 1 or 2 children.")

    band = next((b for b in tables.age_bands if b.min_age <= eldest <= b.max_age), None)
    if band is None:
        top = max(b.max_age for b in tables.age_bands)
        return PremiumBreakdown(status=NOT_RATED, eldest_age=eldest, family_type=family_type, **head,
                                message=f"Premiums for an eldest member older than {top} aren't priced online in "
                                        f"this demo. Please contact us for a quote.")

    base = tables.base.get((plan_code, sum_insured))
    if base is None:
        if sum_insured > MAX_RATED_SUM_INSURED:
            msg = ("Cover above INR 20 lakh isn't priced online. It needs medical tests, "
                   "and an underwriter will review the proposal.")
            status = NOT_RATED
        else:
            msg = f"{plan_name} isn't offered with {_lakh(sum_insured)} cover."
            status = NOT_OFFERED
        return PremiumBreakdown(status=status, eldest_age=eldest, family_type=family_type, **head, message=msg)

    family_factor = tables.family_factors[family_type]
    plan_premium = round_rupee(base * family_factor * band.factor)
    discount = pct_of(plan_premium, tables.discount_pct)
    chosen = tuple(tables.addons[c] for c in addon_codes)
    addons_total = sum((a.price for a in chosen), d(0))
    taxable = plan_premium - discount + addons_total
    taxes = pct_of(taxable, tables.tax_pct)
    total = taxable + taxes
    monthly = round_rupee(total / d(12))

    return PremiumBreakdown(
        status=OK, **head, family_type=family_type, eldest_age=eldest,
        base_premium=base, family_factor=family_factor, age_factor=band.factor,
        plan_premium=plan_premium, discount_pct=tables.discount_pct, discount=discount,
        addons=chosen, tax_pct=tables.tax_pct, taxes=taxes, total=total, monthly=monthly,
    )
