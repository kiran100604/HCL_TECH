"""Claim help: rules explained for a plan or for the caller's own policy."""
from tests.conftest import needs_db
from tests.test_journey import login

BASE = {"planCode": "BG-FS", "condition": "ACCIDENT", "admissionDate": "2026-11-26", "bill": 100000,
        "consumables": 5000}


@needs_db
def test_visitor_accident_next_day_is_estimated(client):
    r = client.post("/api/claim-guide", json=BASE).json()
    assert r["eligible"] and r["payableAmount"] == 95000
    assert all(x["status"] != "FAIL" for x in r["rules"])


@needs_db
def test_illness_in_first_month_fails_that_rule_and_reimbursement_needs_bills(client):
    r = client.post("/api/claim-guide", json={**BASE, "condition": "FEVER_INFECTION", "mode": "REIMBURSEMENT"}).json()
    assert r["payableAmount"] == 0 and any(x["status"] == "FAIL" for x in r["rules"])
    assert "Hospital bills" in [x["name"] for x in r["documents"]]


@needs_db
def test_maternity_gives_no_amount(client):
    r = client.post("/api/claim-guide", json={**BASE, "condition": "MATERNITY"}).json()
    assert r["payableAmount"] is None and r["maternity"]


@needs_db
def test_another_persons_policy_is_hidden(client):
    mine = client.get("/api/policies", headers=login(client, "neha.kulkarni@example.com")).json()[0]
    body = {**BASE, "policyId": mine["id"], "memberId": mine["members"][0]["memberId"]}
    assert client.post("/api/claim-guide", json=body).status_code == 404
    other = login(client, "priya.nair@example.com")
    assert client.post("/api/claim-guide", json=body, headers=other).status_code == 404
    own = client.post("/api/claim-guide", json=body, headers=login(client, "neha.kulkarni@example.com"))
    assert own.status_code == 200, own.text
