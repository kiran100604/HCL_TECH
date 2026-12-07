"""Buy journey and claims, following spec §3.11 scenarios 3 and 8-12."""
import uuid
from concurrent.futures import ThreadPoolExecutor

from tests.conftest import new_customer

FAMILY = [("SELF", 35, "1991-03-14"), ("SPOUSE", 33, "1993-05-01"), ("SON", 6, "2020-05-01")]


def register(client):
    data = client.post("/api/auth/register", json=new_customer()).json()
    return {"Authorization": f"Bearer {data['token']}"}


def login(client, email):
    r = client.post("/api/auth/login", json={"login": email, "password": "Demo@1234"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def proposal(client, headers, condition=None, extra=None):
    people = FAMILY + ([extra] if extra else [])
    quote = client.post("/api/quotes", headers=headers, json={
        "planCode": "BG-FS", "sumInsured": 1000000, "members": [{"relationship": r, "age": a} for r, a, _ in people]})
    assert quote.status_code == 201, quote.text
    pid = client.post("/api/proposals", headers=headers, json={"quoteRef": quote.json()["quoteRef"]}).json()["id"]
    members = [{"name": f"Person {r}", "dob": dob, "relationship": r} for r, _, dob in people]
    if condition:
        members[1].update(hasCondition=True, condition=condition, sinceYear=2022)
    r = client.put(f"/api/proposals/{pid}", headers=headers, json={
        "members": members, "nominee": {"name": "Nominee One", "relationship": "Spouse"},
        "address": {"line1": "12 Test Street", "city": "Pune", "pinCode": "411013"}})
    assert r.status_code == 200, r.text
    r = client.post(f"/api/proposals/{pid}/submit", headers=headers, json={"declarationsAccepted": True})
    assert r.status_code == 200, r.text
    return r.json()


def pay(client, headers, pid, key=None, upi="success@okbank"):
    return client.post("/api/payments", headers={**headers, "Idempotency-Key": key or str(uuid.uuid4())},
                       json={"proposalId": pid, "method": "UPI", "upiId": upi})


def test_underwriting_outcomes(client):
    h = register(client)
    assert proposal(client, h, "HYPERTENSION")["status"] == "ACCEPTED"
    referred = proposal(client, h, "HEART_DISEASE")
    assert referred["status"] == "REFERRED" and referred["reasons"]
    assert pay(client, h, referred["id"]).status_code == 409


def test_double_click_pays_once_then_cancel_in_free_look(client):
    h = register(client)
    pid = proposal(client, h)["id"]
    key = str(uuid.uuid4())
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda _: pay(client, h, pid, key), range(2)))
    assert [r.status_code for r in results] == [200, 200], [r.text for r in results]
    assert results[0].json()["paymentId"] == results[1].json()["paymentId"]
    assert pay(client, h, pid).json()["code"] == "ALREADY_PAID"
    policies = client.get("/api/policies", headers=h).json()
    assert len(policies) == 1
    detail = client.get(f"/api/policies/{policies[0]['id']}", headers=h).json()
    assert (detail["startDate"], detail["endDate"], detail["wordingVersion"]) == ("2026-11-26", "2027-11-25", "2026.1")
    assert detail["freeLookEnd"] == "2026-12-25"
    assert client.get(f"/api/policies/{detail['id']}", headers=register(client)).status_code == 404
    cancelled = client.post(f"/api/policies/{detail['id']}/cancel", headers=h, json={"confirm": True})
    assert cancelled.status_code == 200, cancelled.text


def test_failed_payment_issues_nothing_and_can_retry(client):
    h = register(client)
    pid = proposal(client, h)["id"]
    failed = pay(client, h, pid, upi="fail@okbank").json()
    assert failed["status"] == "FAILED" and failed["policy"] is None
    assert client.get("/api/policies", headers=h).json() == []
    assert pay(client, h, pid).json()["status"] == "SUCCESS"


def test_cashless_claim_goes_to_senior_manager(client):
    h = login(client, "neha.kulkarni@example.com")
    policy = next(p for p in client.get("/api/policies", headers=h).json() if p["policyNo"] == "POL-HF-25-001207")
    member = client.get(f"/api/policies/{policy['id']}", headers=h).json()["members"][0]
    claim = client.post("/api/claims", headers=h, json={
        "policyId": policy["id"], "memberId": member["memberId"], "hospital": "City Hospital", "mode": "CASHLESS",
        "admissionDate": "2026-11-23", "estimate": 125000,
        "nonPayableItems": [{"category": "CONSUMABLES", "amount": 12500}]})
    assert claim.status_code == 201, claim.text
    claim = claim.json()
    assert claim["eligibility"]["payableAmount"] == 112500
    assert claim["routedTo"] == "SENIOR_CLAIMS_MANAGER"
    assert next(x for x in claim["documents"] if x["type"] == "DISCHARGE_SUMMARY")["status"] == "DUE_AFTER_DISCHARGE"
    for kind in ("ID_CARD", "DOCTOR_ADVICE", "COST_ESTIMATE"):
        r = client.post(f"/api/claims/{claim['id']}/documents", headers=h, data={"type": kind},
                        files={"file": ("synthetic.txt", b"synthetic test document", "text/plain")})
        assert r.status_code == 200, r.text
    assert r.json()["status"] == "UNDER_REVIEW"
    assert client.get(f"/api/claims/{claim['id']}", headers=register(client)).status_code == 404
    body = {"decision": "APPROVE", "note": "Checked against wording"}
    officer = login(client, "sunil.pawar@secureshield.example")
    blocked = client.post(f"/api/claims/{claim['id']}/decision", headers=officer, json=body)
    assert blocked.status_code == 403 and blocked.json()["code"] == "AUTHORITY_EXCEEDED", blocked.text
    senior = login(client, "rahul.verma@secureshield.example")
    done = client.post(f"/api/claims/{claim['id']}/decision", headers=senior, json=body)
    assert done.status_code == 200 and done.json()["status"] == "APPROVED", done.text


def test_priya_waiting_period_blocks_claim(client):
    h = login(client, "priya.nair@example.com")
    claim = client.get("/api/claims", headers=h).json()
    seeded = next(c for c in claim if c["claimNo"] == "CL-26-0389")
    assert seeded["eligibility"]["eligible"] is False
