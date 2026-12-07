"""Phase 1 API: catalogue, quotes, registration/KYC, login, /me. Runs against the real database."""
import pytest
from sqlalchemy import text

from app.db import get_engine
from tests.conftest import new_customer, random_pan

FAMILY = "SELF:35,SPOUSE:33,SON:6"
KULKARNI = [{"relationship": "SELF", "age": 35}, {"relationship": "SPOUSE", "age": 33}, {"relationship": "SON", "age": 6}]


# ------------------------------------------------------------------ catalogue
def test_plans_with_spec_premiums(client):  # scenario 4
    r = client.get(f"/api/plans?members={FAMILY}&cover=1000000&pin=411013")
    assert r.status_code == 200
    totals = {p["code"]: p["pricing"]["planPremium"] for p in r.json()}
    assert totals == {"OI-CB": 14883, "OI-CP": 19239, "BG-FS": 21417, "HL-PH": 27951}


def test_plan_card_shape_matches_spec_table(client):  # scenario 6
    fs = next(p for p in client.get("/api/plans").json() if p["code"] == "BG-FS")
    assert fs == {"code": "BG-FS", "name": "Family Shield", "insurer": "Bluecrest General", "copayPct": 0,
                  "roomRentRule": "Any room", "pedWaitingMonths": 24, "restoration": "Once a year",
                  "hasRestoration": True, "maternity": "Not covered", "hasMaternity": False,
                  "cashlessHospitals": 9800, "csrPct": 96, "popular": True, "pricing": None}


def test_sort_and_filters(client):
    by_premium = [p["code"] for p in client.get(f"/api/plans?members={FAMILY}&cover=1000000&sort=PREMIUM").json()]
    assert by_premium == ["OI-CB", "OI-CP", "BG-FS", "HL-PH"]
    no_copay = [p["code"] for p in client.get("/api/plans?filter=NO_COPAY").json()]
    assert "OI-CB" not in no_copay and len(no_copay) == 3
    assert [p["code"] for p in client.get("/api/plans?filter=MATERNITY").json()] == ["HL-PH"]
    assert client.get("/api/plans?sort=WAIT").json()[0]["code"] == "HL-PH"


def test_premier_5l_not_offered_in_list(client):
    ph = next(p for p in client.get(f"/api/plans?members={FAMILY}&cover=500000").json() if p["code"] == "HL-PH")
    assert ph["pricing"]["status"] == "NOT_OFFERED" and ph["pricing"]["total"] is None


def test_compare_three(client):
    r = client.get(f"/api/plans/compare?codes=BG-FS,OI-CP,HL-PH&members={FAMILY}&cover=1000000")
    assert r.status_code == 200
    assert [p["code"] for p in r.json()["plans"]] == ["BG-FS", "OI-CP", "HL-PH"]
    assert client.get("/api/plans/compare?codes=BG-FS,OI-CP,HL-PH,OI-CB").status_code == 400
    assert client.get("/api/plans/compare?codes=XX-YY").status_code == 404


def test_bad_members_query_gives_field_error(client):
    r = client.get("/api/plans?members=SELF-35&cover=1000000")
    assert r.status_code == 400 and r.json()["fieldErrors"][0]["field"] == "members"


def test_addons_and_glossary(client):
    assert {a["code"]: a["price"] for a in client.get("/api/addons").json()} == \
        {"CRITICAL_ILLNESS": 2300, "PERSONAL_ACCIDENT": 650, "OUTPATIENT": 1400}
    assert client.get("/api/glossary").status_code == 200


# ------------------------------------------------------------------ quotes
def test_preview_breakdown_scenario_7(client):
    r = client.post("/api/quotes/preview", json={"planCode": "BG-FS", "sumInsured": 1000000, "members": KULKARNI,
                                                  "addons": ["CRITICAL_ILLNESS", "PERSONAL_ACCIDENT"]})
    b = r.json()
    assert r.status_code == 200
    assert (b["basePremium"], b["familyFactor"], b["ageFactor"], b["planPremium"]) == (11800, 1.65, 1.1, 21417)
    assert (b["discount"], sum(a["price"] for a in b["addons"]), b["taxes"], b["total"], b["monthly"]) == \
        (1071, 2950, 0, 23296, 1941)


def test_same_number_everywhere(client):  # scenario 5: identical on every screen
    preview = client.post("/api/quotes/preview", json={"planCode": "BG-FS", "sumInsured": 2000000, "members": KULKARNI}).json()
    listed = next(p for p in client.get(f"/api/plans?members={FAMILY}&cover=2000000").json() if p["code"] == "BG-FS")
    compared = client.get(f"/api/plans/compare?codes=BG-FS&members={FAMILY}&cover=2000000").json()["plans"][0]
    saved = client.post("/api/quotes", json={"planCode": "BG-FS", "sumInsured": 2000000, "members": KULKARNI}).json()
    assert preview["planPremium"] == listed["pricing"]["planPremium"] == compared["pricing"]["planPremium"] \
        == saved["breakdown"]["planPremium"] == 29948
    assert preview["total"] == listed["pricing"]["total"] == saved["breakdown"]["total"]


def test_preview_validation(client):
    r = client.post("/api/quotes/preview", json={"planCode": "BG-FS", "sumInsured": 1000000,
                                                  "members": [{"relationship": "SELF", "age": 35}], "addons": ["GOLD"]})
    assert r.status_code == 400 and r.json()["code"] == "VALIDATION_FAILED"
    r = client.post("/api/quotes/preview", json={"planCode": "NOPE", "sumInsured": 1000000, "members": KULKARNI})
    assert r.status_code == 400 and r.json()["fieldErrors"][0]["field"] == "planCode"


def test_anonymous_quote_ref_then_attached_on_register(client):
    r = client.post("/api/quotes", json={"planCode": "BG-FS", "sumInsured": 1000000, "members": KULKARNI,
                                          "addons": ["CRITICAL_ILLNESS", "PERSONAL_ACCIDENT"], "pinCode": "411013"})
    assert r.status_code == 201
    q = r.json()
    assert q["quoteRef"].startswith("FS-10L-2026-1125")
    assert q["validTill"] == "2026-12-02" and q["breakdown"]["total"] == 23296
    reg = client.post("/api/auth/register", json=new_customer(quoteRef=q["quoteRef"])).json()
    h = {"Authorization": f"Bearer {reg['token']}"}
    assert client.get(f"/api/quotes/{q['quoteRef']}", headers=h).status_code == 200
    # now owned: no longer visible anonymously or to another customer
    assert client.get(f"/api/quotes/{q['quoteRef']}").status_code == 404
    other = client.post("/api/auth/register", json=new_customer()).json()
    assert client.get(f"/api/quotes/{q['quoteRef']}", headers={"Authorization": f"Bearer {other['token']}"}).status_code == 404


def test_unpriceable_quote_cannot_be_saved(client):
    r = client.post("/api/quotes", json={"planCode": "HL-PH", "sumInsured": 500000, "members": KULKARNI})
    assert r.status_code == 409 and r.json()["code"] == "NOT_QUOTABLE"


# ------------------------------------------------------------------ registration and KYC
def test_register_masks_pan_and_creates_customer(client):  # scenario 1
    body = new_customer(pan="abcde1234f".replace("abcde", random_pan()[:5].lower()))
    r = client.post("/api/auth/register", json={**body, "role": "ADMIN"})  # role in the body must be ignored
    assert r.status_code == 201, r.text
    me = r.json()["user"]
    assert me["role"] == "CUSTOMER" and me["kycStatus"] == "PENDING"
    assert me["panMasked"] == body["pan"][:5].upper() + "****" + body["pan"][-1].upper()
    assert me["mobileMasked"] == "******" + body["mobile"][-4:]
    with get_engine().connect() as c:
        row = c.execute(text("SELECT pan_encrypted, pan_masked FROM customer_profile cp JOIN app_user u ON u.id = cp.user_id "
                             "WHERE u.email = :e"), {"e": body["email"]}).mappings().one()
    assert body["pan"].upper() not in row["pan_encrypted"]


def test_duplicate_email_and_pan_rejected(client, customer):  # scenario 1
    dup_email = client.post("/api/auth/register", json=new_customer(email=customer["body"]["email"]))
    assert dup_email.status_code == 409 and dup_email.json()["fieldErrors"][0]["field"] == "email"
    dup_pan = client.post("/api/auth/register", json=new_customer(pan=customer["body"]["pan"].lower()))
    assert dup_pan.status_code == 409 and dup_pan.json()["code"] == "DUPLICATE_PAN"


def test_invalid_registration_inline_errors(client):  # scenario 2
    r = client.post("/api/auth/register", json=new_customer(pan="ABCDE123F", password="weak", dob="2010-01-01",
                                                            pinCode="41101", email="nope", consent=False))
    assert r.status_code == 400
    errors = {e["field"]: e["message"] for e in r.json()["fieldErrors"]}
    assert errors["pan"] == "PAN must be 5 letters, 4 digits, 1 letter (10 characters). You entered 9 characters."
    assert {"password", "dob", "pinCode", "email", "consent"} <= set(errors)


def test_otp_verifies_mobile_and_kyc(client, customer):
    bad = client.post("/api/auth/otp/verify", json={"otp": "000000"}, headers=customer["headers"])
    assert bad.status_code == 400 and bad.json()["fieldErrors"][0]["field"] == "otp"
    ok = client.post("/api/auth/otp/verify", json={"otp": "123456"}, headers=customer["headers"])
    assert ok.json() == {"mobileVerified": True, "kycStatus": "VERIFIED"}
    me = client.get("/api/me", headers=customer["headers"]).json()
    assert me["kycStatus"] == "VERIFIED" and me["mobileVerified"] is True


# ------------------------------------------------------------------ sign-in
def test_login_with_email_or_mobile(client, customer):
    for login in (customer["body"]["email"].upper(), customer["body"]["mobile"]):
        r = client.post("/api/auth/login", json={"login": login, "password": "Demo@1234"})
        assert r.status_code == 200 and r.json()["user"]["id"] == customer["me"]["id"]


def test_login_errors_are_generic(client, customer):
    wrong_pw = client.post("/api/auth/login", json={"login": customer["body"]["email"], "password": "Wrong1234"})
    no_user = client.post("/api/auth/login", json={"login": "nobody@example.com", "password": "Wrong1234"})
    assert wrong_pw.status_code == no_user.status_code == 401
    assert wrong_pw.json() == no_user.json() == {"code": "UNAUTHENTICATED", "message": "Invalid email/mobile or password.",
                                                 "fieldErrors": []}


def test_me_requires_valid_token(client):
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/me", headers={"Authorization": "Bearer not-a-jwt"}).status_code == 401


def test_customer_only_endpoint_rejects_missing_token(client):
    assert client.post("/api/auth/otp/verify", json={"otp": "123456"}).status_code == 401


def test_audit_log_is_append_only(client, customer):
    with get_engine().connect() as c:
        with pytest.raises(Exception):
            c.execute(text("UPDATE audit_log SET action = 'X' WHERE actor_id = :u"), {"u": customer["me"]["id"]})
