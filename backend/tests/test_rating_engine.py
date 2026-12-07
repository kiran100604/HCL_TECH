"""Rating engine against every number in the spec (§3.11 scenarios 4, 5, 7 and §3.12). Pure: no DB."""
from decimal import Decimal

import pytest

from app.rating.engine import (NOT_OFFERED, NOT_RATED, OK, Addon, AgeBand, Member, RatingInputError,
                               RatingTables, classify, price)

D = Decimal

# The spec's tables, typed in independently of the SQL seed (so a seed typo is caught by the API test).
TABLES = RatingTables(
    plan_names={"OI-CB": "Care Basic", "OI-CP": "Care Plus", "BG-FS": "Family Shield", "HL-PH": "Premier Health"},
    base={("OI-CB", 500000): D(5600), ("OI-CB", 1000000): D(8200), ("OI-CB", 2000000): D(11400),
          ("OI-CP", 500000): D(7400), ("OI-CP", 1000000): D(10600), ("OI-CP", 2000000): D(14800),
          ("BG-FS", 500000): D(8300), ("BG-FS", 1000000): D(11800), ("BG-FS", 2000000): D(16500),
          ("HL-PH", 1000000): D(15400), ("HL-PH", 2000000): D(21600)},
    family_factors={"1A": D("1.00"), "2A": D("1.55"), "2A1C": D("1.65"), "2A2C": D("1.75")},
    age_bands=(AgeBand(0, 30, D("1.00")), AgeBand(31, 35, D("1.10")), AgeBand(36, 40, D("1.25")),
               AgeBand(41, 45, D("1.45")), AgeBand(46, 50, D("1.75"))),
    discount_pct=D(5), tax_pct=D(0),
    addons={"CRITICAL_ILLNESS": Addon("CRITICAL_ILLNESS", "Critical illness cover", D(2300)),
            "PERSONAL_ACCIDENT": Addon("PERSONAL_ACCIDENT", "Personal accident cover", D(650)),
            "OUTPATIENT": Addon("OUTPATIENT", "Outpatient (OPD) cover", D(1400))},
)

KULKARNI = [Member("SELF", 35), Member("SPOUSE", 33), Member("SON", 6)]


@pytest.mark.parametrize("plan, cover, expected", [
    ("OI-CB", 1000000, 14883),   # scenario 4
    ("OI-CP", 1000000, 19239),
    ("BG-FS", 1000000, 21417),
    ("HL-PH", 1000000, 27951),
    ("BG-FS", 2000000, 29948),   # scenario 5: 29,947.50 rounded half up
])
def test_spec_plan_premiums(plan, cover, expected):
    b = price(TABLES, plan, cover, KULKARNI)
    assert b.status == OK
    assert b.plan_premium == D(expected)


def test_half_up_rounding_is_not_bankers():
    b = price(TABLES, "BG-FS", 2000000, KULKARNI)
    assert D(16500) * D("1.65") * D("1.10") == D("29947.500")
    assert b.plan_premium == D(29948)


def test_family_shield_breakdown_with_two_addons():  # scenario 7
    b = price(TABLES, "BG-FS", 1000000, KULKARNI, ["CRITICAL_ILLNESS", "PERSONAL_ACCIDENT"])
    assert (b.base_premium, b.family_factor, b.age_factor) == (D(11800), D("1.65"), D("1.10"))
    assert b.family_type == "2A1C" and b.eldest_age == 35
    assert b.plan_premium == D(21417)
    assert b.discount == D(1071)
    assert sum(a.price for a in b.addons) == D(2950)
    assert b.taxes == D(0)
    assert b.total == D(23296)
    assert b.monthly == D(1941)


def test_change_cover_10l_to_20l_difference():
    before = price(TABLES, "BG-FS", 1000000, KULKARNI)
    after = price(TABLES, "BG-FS", 2000000, KULKARNI)
    assert after.plan_premium - before.plan_premium == D(8531)
    assert after.total - before.total == D(8105)   # (29948-1497) - (21417-1071)


def test_premier_5l_not_offered():
    b = price(TABLES, "HL-PH", 500000, KULKARNI)
    assert b.status == NOT_OFFERED and b.total is None and "isn't offered" in b.message


def test_cover_above_20l_not_rated():
    b = price(TABLES, "BG-FS", 2500000, KULKARNI)
    assert b.status == NOT_RATED and "underwriter" in b.message


def test_eldest_over_50_not_rated():
    b = price(TABLES, "BG-FS", 1000000, [Member("SELF", 55), Member("SPOUSE", 50)])
    assert b.status == NOT_RATED and b.total is None


def test_one_adult_with_child_not_rated():
    b = price(TABLES, "BG-FS", 1000000, [Member("SELF", 35), Member("SON", 6)])
    assert b.status == NOT_RATED and b.family_type == "UNSUPPORTED"


@pytest.mark.parametrize("members, expected", [
    ([Member("SELF", 30)], "1A"),
    ([Member("SELF", 30), Member("SPOUSE", 29)], "2A"),
    ([Member("SELF", 30), Member("SPOUSE", 29), Member("SON", 2)], "2A1C"),
    ([Member("SELF", 30), Member("SPOUSE", 29), Member("SON", 2), Member("DAUGHTER", 1)], "2A2C"),
    ([Member("SELF", 30), Member("SPOUSE", 29), Member("SON", 2), Member("SON", 3), Member("SON", 4)], "UNSUPPORTED"),
    ([Member("SON", 4)], "UNSUPPORTED"),
])
def test_classify(members, expected):
    assert classify(members) == expected


@pytest.mark.parametrize("age, factor", [(30, "1.00"), (31, "1.10"), (35, "1.10"), (36, "1.25"), (45, "1.45"), (50, "1.75")])
def test_age_band_boundaries(age, factor):
    assert price(TABLES, "OI-CB", 1000000, [Member("SELF", age)]).age_factor == D(factor)


def test_single_adult_price():
    b = price(TABLES, "OI-CB", 500000, [Member("SELF", 28)])
    assert b.plan_premium == D(5600) and b.discount == D(280) and b.total == D(5320)


def test_tax_applies_after_discount_and_addons():
    taxed = RatingTables(**{**TABLES.__dict__, "tax_pct": D(18)})
    b = price(taxed, "BG-FS", 1000000, KULKARNI, ["OUTPATIENT"])
    assert b.taxes == D(round((21417 - 1071 + 1400) * 0.18))  # 3914.28 -> 3914
    assert b.total == D(21417 - 1071 + 1400) + b.taxes


@pytest.mark.parametrize("plan, members, addons, field", [
    ("XX-NO", KULKARNI, [], "planCode"),
    ("BG-FS", [], [], "members"),
    ("BG-FS", KULKARNI, ["GOLD"], "addons"),
    ("BG-FS", KULKARNI, ["OUTPATIENT", "OUTPATIENT"], "addons"),
    ("BG-FS", [Member("COUSIN", 30)], [], "members.0.relationship"),
])
def test_invalid_input_raises(plan, members, addons, field):
    with pytest.raises(RatingInputError) as e:
        price(TABLES, plan, 1000000, members, addons)
    assert e.value.field == field


def test_money_is_decimal_never_float():
    b = price(TABLES, "BG-FS", 1000000, KULKARNI, ["CRITICAL_ILLNESS"])
    for v in (b.base_premium, b.plan_premium, b.discount, b.taxes, b.total, b.monthly):
        assert isinstance(v, Decimal)
