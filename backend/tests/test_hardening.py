"""Inputs that used to give wrong answers, and PDF ingestion."""
import pytest

from app.ai.advisor import GUARANTEE_RE, parse_rules
from app.ai.ingest import parse
from tests.test_ai import advise, ask, no_model  # noqa: F401 - fixture: never call a paid model
from tests.test_journey import login


@pytest.mark.parametrize("message, ages", [
    ("I am 35, wife 33, two kids aged 6 and 8, Pune, 10 lakh", [6, 8, 33, 35]),
    ("My wife and I are 33 and 35, our child is 6, Pune, 10 lakh", [6, 33, 35]),
    ("I'm 35 and my parents are 62 and 60, Mumbai, 10 lakh", [35, 60, 62]),
])
def test_parser_reads_the_whole_family(message, ages):
    assert sorted(m["age"] for m in parse_rules(message)["members"]) == ages


def test_guarantee_detection():
    assert not GUARANTEE_RE.search("I need a plan that will cover me 35 and my wife 33 in Pune")
    for question in ("Will Family Shield definitely pay all our claims?", "Will it cover my surgery?",
                     "Will my claim be paid?"):
        assert GUARANTEE_RE.search(question), question


def test_unread_ages_are_asked_not_dropped(client):
    out = advise(client, "I am 35 with two kids, Pune, 10 lakh")
    assert out["clarifyingQuestion"] and out["recommendations"] == []


@pytest.mark.parametrize("question", ["does it cover treatment in singapore?", "is dental treatment covered?",
                                      "is treatment abroad covered?", "is maternity covered?"])
def test_uncovered_topics_are_not_found(client, question):
    out = ask(client, question, planCode="BG-FS")
    assert out["sources"] == [] and out["followUpRequired"], out


def test_typo_still_finds_waiting_periods(client):
    out = ask(client, "how long is the wating period?", planCode="BG-FS")
    assert out["sources"][0]["section"] == "Waiting periods", out


def test_claim_outcome_is_not_predicted(client):
    out = ask(client, "will you pay for my knee surgery?", planCode="BG-FS")
    assert out["sources"] == [] and "claims officer decides" in out["answer"]


def test_pdf_is_split_by_heading(tmp_path):
    lines = ["Waiting periods", "Covered after 24 months.", "Exclusions", "Consumables are not paid."]
    stream = "BT /F1 12 Tf 14 TL 72 700 Td " + " ".join(f"({line}) Tj T*" for line in lines) + " ET"
    objects = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>",
               "<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",
               f"<</Length {len(stream)}>>stream\n{stream}\nendstream", "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"]
    body = "".join(f"{n} 0 obj\n{o}\nendobj\n" for n, o in enumerate(objects, 1))
    pdf = tmp_path / "sample.pdf"
    pdf.write_bytes(f"%PDF-1.4\n{body}trailer\n<</Root 1 0 R>>\nstartxref\n0\n%%EOF".encode())
    pdf.with_suffix(".yaml").write_text("title: Sample\nsections: [Waiting periods, Exclusions]\n", encoding="utf-8")
    meta, sections = parse(pdf)
    assert meta["title"] == "Sample"
    assert sections == [("Waiting periods", "Covered after 24 months."), ("Exclusions", "Consumables are not paid.")]


def test_only_claim_staff_can_download_a_claim_document(client):
    neha = login(client, "neha.kulkarni@example.com")
    policy = next(p for p in client.get("/api/policies", headers=neha).json() if p["policyNo"] == "POL-HF-25-001207")
    member = client.get(f"/api/policies/{policy['id']}", headers=neha).json()["members"][0]
    claim = client.post("/api/claims", headers=neha, json={
        "policyId": policy["id"], "memberId": member["memberId"], "hospital": "City Hospital", "mode": "CASHLESS",
        "admissionDate": "2026-11-23", "estimate": 1000}).json()
    after = client.post(f"/api/claims/{claim['id']}/documents", headers=neha, data={"type": "ID_CARD"},
                        files={"file": ("id.txt", b"synthetic id")}).json()
    doc = next(x for x in after["documents"] if x["type"] == "ID_CARD")
    assert doc["hasFile"]
    url = f"/api/staff/claims/{claim['id']}/documents/{doc['id']}"
    got = client.get(url, headers=login(client, "sunil.pawar@secureshield.example"))
    assert got.status_code == 200 and got.content == b"synthetic id"
    assert client.get(url, headers=neha).status_code == 403
    assert client.get(url).status_code == 401
