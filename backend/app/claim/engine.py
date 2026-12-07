"""Claim eligibility (SS-G4) and authority routing (SS-G5). Pure: no I/O. It advises; a person decides."""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass
from decimal import Decimal

from app.common.money import d, pct_of

OFFICER_LIMIT = Decimal("100000")


@dataclass(frozen=True)
class Wording:
    version: str
    initial_wait_days: int
    ped_wait_months: int
    non_payable_categories: tuple[str, ...]


@dataclass(frozen=True)
class ClaimFacts:
    admission_date: dt.date
    estimate: Decimal
    non_payable_items: tuple[tuple[str, Decimal], ...]
    pre_existing: bool
    accident: bool


@dataclass(frozen=True)
class PolicyFacts:
    status: str
    start_date: dt.date
    end_date: dt.date
    continuous_since: dt.date
    sum_insured: Decimal
    copay_pct: Decimal
    already_approved: Decimal = Decimal("0")


def waiting_days(months: int) -> int:
    return months * 365 // 12          # 36 months = 1,095 days (spec §3.12)


def route_for(amount: Decimal) -> str:
    return "CLAIMS_OFFICER" if d(amount) <= OFFICER_LIMIT else "SENIOR_CLAIMS_MANAGER"


def inr(amount) -> str:
    """Indian digit grouping: 112500 -> INR 1,12,500."""
    s = str(int(amount))
    head, tail = s[:-3], s[-3:]
    groups: list[str] = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return "INR " + ",".join(groups + [tail])


def check(claim: ClaimFacts, policy: PolicyFacts, wording: Wording) -> dict:
    reasons: list[dict] = []
    blocked = False

    def add(code: str, message: str, section: str, blocking: bool = False) -> None:
        nonlocal blocked
        blocked = blocked or blocking
        reasons.append({"code": code, "message": message, "section": section, "version": wording.version})

    day = (claim.admission_date - policy.continuous_since).days
    if policy.status == "CANCELLED" or not policy.start_date <= claim.admission_date <= policy.end_date:
        add("NOT_IN_FORCE", "The policy was not in force on the admission date.", "Policy period", True)
    else:
        if not claim.accident and day < wording.initial_wait_days:
            add("INITIAL_WAIT", f"Illness claims are not payable in the first {wording.initial_wait_days} days "
                                f"(admission was on day {day}).", "Waiting periods", True)
        needed = waiting_days(wording.ped_wait_months)
        if claim.pre_existing and day < needed:
            add("PED_WAIT", f"This condition was declared at purchase and has a {wording.ped_wait_months}-month "
                            f"waiting period: admission was on day {day} of {needed:,}.", "Waiting periods", True)

    payable = d(0)
    if not blocked:
        add("IN_FORCE", f"Policy in force with {day} days of continuous cover.", "Waiting periods")
        payable = d(claim.estimate)
        deducted = sum((amt for cat, amt in claim.non_payable_items if cat in wording.non_payable_categories), d(0))
        if deducted:
            payable -= deducted
            add("NON_PAYABLE_DEDUCTED", f"{inr(deducted)} of consumables is not payable.", "Non-payable items")
        if policy.copay_pct:
            share = pct_of(payable, policy.copay_pct)
            payable -= share
            add("COPAY", f"The {int(policy.copay_pct)}% co-payment of {inr(share)} is deducted.", "Co-payment")
        available = max(d(0), d(policy.sum_insured) - d(policy.already_approved))
        if payable > available:
            payable = available
            add("SUM_INSURED_CAP", f"Limited to the remaining sum insured of {inr(available)}.", "Sum insured")
        payable = max(d(0), payable)

    return {"eligible": not blocked and payable > 0, "payableAmount": int(payable), "reasons": reasons,
            "routedTo": route_for(claim.estimate if blocked else payable)}
