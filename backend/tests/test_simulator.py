"""Claim simulator: same rules engine as real claims, applied to every plan."""
import datetime as dt

from app.claim.simulator import SimulateIn, simulate
from tests.conftest import needs_db

TODAY = dt.date(2026, 11, 25)
PLAN = {"code": "X", "name": "X", "insurer": "I", "version": "1", "initial_wait_days": 30, "ped_wait_months": 24,
        "non_payable_categories": ["CONSUMABLES"], "copay_pct": 10, "room_rent_rule": "Any room"}


def run(**kw):
    case = {"days_after_start": 400, "bill": 100000, "consumables": 10000, **kw}
    return simulate(SimulateIn(**case), PLAN, TODAY)


def test_deducts_consumables_then_copay():
    r = run()
    assert r["payableAmount"] == 81000 and r["youPay"] == 19000


def test_illness_in_initial_wait_pays_nothing_but_accident_does():
    assert run(days_after_start=10)["payableAmount"] == 0
    assert run(days_after_start=10, accident=True)["payableAmount"] == 81000


def test_declared_condition_waits_and_reports_first_day():
    r = run(pre_existing=True)
    assert not r["eligible"] and r["firstPayableDay"] == 730
    assert run(pre_existing=True, days_after_start=730)["eligible"]


def test_never_pays_more_than_cover():
    assert run(sum_insured=500000, bill=900000, consumables=0)["payableAmount"] == 500000


@needs_db
def test_api_is_public_and_compares_plans(client):
    r = client.post("/api/claim-simulator", json={"daysAfterStart": 540, "bill": 200000, "preExisting": True})
    assert r.status_code == 200, r.text
    paid = {x["planCode"]: x["payableAmount"] for x in r.json()["results"]}
    assert paid["HL-PH"] > 0 and paid["BG-FS"] == 0      # 12-month wait is over, 24-month wait is not
    bad = client.post("/api/claim-simulator", json={"daysAfterStart": 5, "bill": 100, "consumables": 200})
    assert bad.status_code == 400
