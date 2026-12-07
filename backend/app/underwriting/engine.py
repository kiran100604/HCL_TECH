"""Underwriting rules (SS-D2). Pure: no I/O. Severity: DECLINED > REFERRED > ACCEPTED."""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass

from app.common.clock import age_on

ADULTS = {"SELF", "SPOUSE", "FATHER", "MOTHER"}
SERIOUS = {"CANCER": "Cancer", "HEART_DISEASE": "Heart disease", "KIDNEY_DISEASE": "Kidney disease", "HIV": "HIV"}
SERIOUS_LOOKBACK_YEARS = 5
MAX_AUTO_SUM_INSURED = 2_000_000


@dataclass(frozen=True)
class Applicant:
    name: str
    dob: dt.date
    relationship: str
    has_condition: bool = False
    condition: str | None = None
    since_year: int | None = None


def evaluate(members: list[Applicant], sum_insured: int, ped_waiting_months: int, today: dt.date) -> dict:
    declined, referred, accepted = [], [], []
    for m in members:
        age = age_on(m.dob, today)
        if m.relationship in ADULTS:
            if not 18 <= age <= 65:
                declined.append({"code": "ADULT_ENTRY_AGE",
                                 "message": f"Entry age for adults is 18 to 65; {m.name} is {age}."})
        elif (today - m.dob).days < 91 or age > 25:
            declined.append({"code": "CHILD_ENTRY_AGE",
                             "message": f"Entry age for children is 91 days to 25 years; {m.name} is outside it."})
        if not m.has_condition:
            continue
        recent = m.since_year is None or today.year - m.since_year <= SERIOUS_LOOKBACK_YEARS
        if m.condition in SERIOUS and recent:
            referred.append({"code": "SERIOUS_CONDITION",
                             "message": f"{SERIOUS[m.condition]} declared for {m.name} within the last 5 years "
                                        f"needs an underwriter's review."})
        else:
            label = (m.condition or "condition").replace("_", " ").lower()
            if label == "other":
                label = "declared condition"
            accepted.append({"code": "PED_STANDARD_WAIT",
                             "message": f"{m.name}'s {label} is accepted with the standard {ped_waiting_months}-month "
                                        f"waiting period and no extra premium."})
    if sum_insured > MAX_AUTO_SUM_INSURED:
        referred.append({"code": "HIGH_SUM_INSURED",
                         "message": "Cover above INR 20 lakh needs medical tests and an underwriter."})

    if declined:
        return {"status": "DECLINED", "reasons": declined + referred,
                "nextStep": "We can't offer this cover online. Compare other options or contact customer care."}
    if referred:
        return {"status": "REFERRED", "reasons": referred,
                "nextStep": "An underwriter will review your proposal and contact you within 2 working days."}
    if not accepted:
        accepted.append({"code": "STANDARD", "message": "All members are within entry ages. Accepted at standard terms."})
    return {"status": "ACCEPTED", "reasons": accepted, "nextStep": None}
