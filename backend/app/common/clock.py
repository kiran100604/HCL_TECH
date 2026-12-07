"""Business clock. Every "today" in the rules comes from here, so demo dates match the spec (25 Nov 2026)."""
from __future__ import annotations

import datetime as dt

from app.config import get_settings


def today() -> dt.date:
    return get_settings().business_date


def age_on(dob: dt.date, on: dt.date) -> int:
    """Completed years on a date."""
    years = on.year - dob.year
    if (on.month, on.day) < (dob.month, dob.day):
        years -= 1
    return years


def add_years(day: dt.date, years: int) -> dt.date:
    try:
        return day.replace(year=day.year + years)
    except ValueError:  # 29 Feb
        return day.replace(year=day.year + years, day=28)
