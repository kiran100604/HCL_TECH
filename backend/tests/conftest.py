"""Shared fixtures. API tests need the database (docker compose up -d db); they skip if it's not running."""
import random
import string
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.db import get_engine


def _db_available() -> bool:
    try:
        with get_engine().connect() as c:
            c.execute(text("SELECT 1 FROM plan LIMIT 1"))
        return True
    except Exception:  # noqa: BLE001
        return False


DB_UP = _db_available()
needs_db = pytest.mark.skipif(not DB_UP, reason="Database not running: docker compose up -d db")


@pytest.fixture(scope="session")
def client():
    if not DB_UP:
        pytest.skip("Database not running: docker compose up -d db")
    from app.main import app
    with TestClient(app) as c:
        yield c


def random_pan() -> str:
    letters = "".join(random.choices(string.ascii_uppercase, k=5))
    return f"{letters}{random.randint(0, 9999):04d}{random.choice(string.ascii_uppercase)}"


def random_mobile() -> str:
    return f"9{random.randint(0, 999999999):09d}"


def new_customer(**overrides) -> dict:
    tag = uuid.uuid4().hex[:10]
    body = {"fullName": "Test Customer", "email": f"t{tag}@example.com", "mobile": random_mobile(),
            "password": "Demo@1234", "dob": "1991-03-14", "pan": random_pan(), "pinCode": "411013",
            "city": "Pune", "consent": True}
    body.update(overrides)
    return body


@pytest.fixture
def customer(client):
    """A freshly registered customer: (token, registration body, me)."""
    body = new_customer()
    r = client.post("/api/auth/register", json=body)
    assert r.status_code == 201, r.text
    data = r.json()
    return {"token": data["token"], "body": body, "me": data["user"],
            "headers": {"Authorization": f"Bearer {data['token']}"}}
