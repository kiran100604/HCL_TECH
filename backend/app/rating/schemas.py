"""Wire shapes for pricing (docs/CONTRACT.md §5)."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.common.api_model import ApiModel
from app.common.money import to_int, to_number
from app.rating.engine import Member, PremiumBreakdown

Relationship = Literal["SELF", "SPOUSE", "SON", "DAUGHTER", "FATHER", "MOTHER"]
AddonCode = Literal["CRITICAL_ILLNESS", "PERSONAL_ACCIDENT", "OUTPATIENT"]


class MemberIn(ApiModel):
    relationship: Relationship
    age: int = Field(ge=0, le=120)

    def to_engine(self) -> Member:
        return Member(self.relationship, self.age)


class AddonOut(ApiModel):
    code: str
    name: str
    price: int


class PremiumBreakdownOut(ApiModel):
    status: str
    message: str | None
    plan_code: str
    plan_name: str
    sum_insured: int
    family_type: str | None
    eldest_age: int | None
    base_premium: int | None
    family_factor: float | None
    age_factor: float | None
    plan_premium: int | None
    discount_pct: float | None
    discount: int | None
    addons: list[AddonOut]
    tax_pct: float | None
    taxes: int | None
    total: int | None
    monthly: int | None

    @classmethod
    def of(cls, b: PremiumBreakdown) -> "PremiumBreakdownOut":
        return cls(
            status=b.status, message=b.message, plan_code=b.plan_code, plan_name=b.plan_name,
            sum_insured=b.sum_insured, family_type=b.family_type if b.ok else None, eldest_age=b.eldest_age,
            base_premium=to_int(b.base_premium), family_factor=to_number(b.family_factor),
            age_factor=to_number(b.age_factor), plan_premium=to_int(b.plan_premium),
            discount_pct=to_number(b.discount_pct), discount=to_int(b.discount),
            addons=[AddonOut(code=a.code, name=a.name, price=to_int(a.price)) for a in b.addons],
            tax_pct=to_number(b.tax_pct), taxes=to_int(b.taxes), total=to_int(b.total), monthly=to_int(b.monthly),
        )
