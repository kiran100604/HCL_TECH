"""Money helpers. Money is always Decimal, never float."""
from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal

ONE = Decimal("1")
HUNDRED = Decimal("100")


def d(value) -> Decimal:
    """Convert to Decimal without passing through float."""
    if isinstance(value, Decimal):
        return value
    if isinstance(value, float):
        return Decimal(repr(value))
    return Decimal(str(value))


def round_rupee(value: Decimal) -> Decimal:
    """Round to the nearest rupee, half up (29,947.50 -> 29,948)."""
    return d(value).quantize(ONE, rounding=ROUND_HALF_UP)


def pct_of(amount: Decimal, pct: Decimal) -> Decimal:
    return round_rupee(d(amount) * d(pct) / HUNDRED)


def to_int(value: Decimal | None) -> int | None:
    """Whole-rupee Decimal -> int for JSON. Refuses to drop paise silently."""
    if value is None:
        return None
    v = d(value)
    if v != v.to_integral_value():
        raise ValueError(f"Expected whole rupees, got {v}")
    return int(v)


def to_number(value: Decimal | None) -> float | None:
    """Factor -> JSON number for display only (never used in arithmetic)."""
    return None if value is None else float(value)
