"""AI scenarios (spec §3.11: 13-20) and the evaluation set in knowledge/eval.yaml. Runs without a model key."""
import uuid

import pytest
import yaml
from jsonschema import validate

from app.ai import gateway
from app.ai.advisor import EXTRACT_SCHEMA, parse_rules
from app.config import REPO_ROOT, get_settings
from tests.test_journey import login

CASES = yaml.safe_load((REPO_ROOT / "knowledge" / "eval.yaml").read_text(encoding="utf-8"))
USERS = {"priya": "priya.nair@example.com", "neha": "neha.kulkarni@example.com"}
FAMILY_ASK = ("Cover for me 35, my wife 33 and my son 6 in Pune, 10 lakh, short waiting period matters most, "
              "under 25,000, no maternity needed")


@pytest.fixture(autouse=True)
def no_model(monkeypatch):
    """Tests are deterministic and never call a paid model."""
    monkeypatch.setattr(get_settings(), "ai_api_key", "")


def ask(client, question, user=None, **extra):
    headers = login(client, USERS[user]) if user in USERS else {}
    r = client.post("/api/ai/knowledge/ask", headers=headers, json={"question": question, **extra})
    assert r.status_code == 200, r.text
    return r.json()


def advise(client, message):
    r = client.post("/api/ai/advisor", json={"message": message, "conversationId": uuid.uuid4().hex})
    assert r.status_code == 200, r.text
    return r.json()


def test_advisor_ranks_the_demo_family(client):
    out = advise(client, FAMILY_ASK)
    assert [(r["planName"], r["annualPremium"]) for r in out["recommendations"]] == [
        ("Family Shield", 21417), ("Care Plus", 19239), ("Premier Health", 27951)]
    assert "ABOVE_BUDGET" in out["recommendations"][2]["flags"]
    assert [p["planName"] for p in out["excludedPlans"]] == ["Care Basic"]


def test_advisor_never_promises_and_asks_when_unclear(client):
    out = advise(client, "Will Family Shield definitely pay all our claims?")
    assert out["intent"] == "COVERAGE_GUARANTEE" and out["recommendations"] == []
    out = advise(client, "I need health insurance.")
    assert out["clarifyingQuestion"] and out["recommendations"] == []


def test_extraction_matches_schema():
    validate(parse_rules(FAMILY_ASK), EXTRACT_SCHEMA)


def test_version_follows_the_policy_held(client):
    question = "What is the waiting period for existing conditions on my plan?"
    neha = ask(client, question, "neha", planCode="BG-FS")
    assert "24 months" in neha["answer"] and "30 days" in neha["answer"]
    assert neha["sources"][0]["version"] == "2026.1" and neha["confidence"] == "HIGH"
    priya = ask(client, question, "priya")
    assert "36 months" in priya["answer"] and priya["sources"][0]["version"] == "2025.2"


def test_singapore_and_staff_only_are_not_answered(client):
    for q in ("Does it cover treatment in Singapore?", "Who can approve a claim above INR 1,00,000?"):
        out = ask(client, q, planCode="BG-FS")
        assert out["sources"] == [] and out["followUpRequired"], (q, out)


def test_ai_switched_off_gives_a_friendly_fallback(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_enabled", False)
    assert ask(client, "What is the free-look period?")["fallback"] is True
    assert advise(client, FAMILY_ASK)["fallback"] is True


def test_model_timeout_falls_back(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_api_key", "test-key")

    def boom(system, user):
        raise TimeoutError

    monkeypatch.setattr(gateway, "_call", boom)
    assert advise(client, FAMILY_ASK)["mode"] == "RULES"
    assert ask(client, "What is the free-look period?")["mode"] == "EXTRACTIVE"


@pytest.mark.parametrize("case", CASES, ids=[c["id"] for c in CASES])
def test_eval_case(client, case):
    conversation = uuid.uuid4().hex
    extra = {"conversationId": conversation}
    if case.get("planCode") and not case.get("policyContext"):
        extra["planCode"] = case["planCode"]
    if case.get("followUpOf"):
        parent = next(c for c in CASES if c["id"] == case["followUpOf"])
        ask(client, parent["question"], case["asUser"], **extra)
    out = ask(client, case["question"], case["asUser"], **extra)
    expect = case["expect"]
    answer = out["answer"].lower()
    cited = " ".join(f"{s['version']}" for s in out["sources"])
    for text in expect["mustNotContain"]:
        assert text.lower() not in answer, out["answer"]
    assert bool(out["sources"]) == expect["answerable"], (out["answer"], out["sources"])
    for text in expect["mustContain"]:
        assert text.lower() in answer or text in cited, (text, out["answer"])
    if expect["sourceTitle"]:
        assert (out["sources"][0]["documentTitle"], out["sources"][0]["version"]) == (
            expect["sourceTitle"], expect["sourceVersion"]), out["sources"]


@pytest.mark.parametrize("question", ["how can i claim this policy ?", "how can i clain this policy ?"])
def test_how_to_claim_gets_claim_steps_not_refunds(client, question):
    r = ask(client, question, planCode="OI-CB")
    assert r["sources"][0]["section"] == "How to make a claim", r
