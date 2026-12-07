"""JWT issue/verify, the current user, role checks and the login rate limiter."""
from __future__ import annotations

import datetime as dt
import threading
import time
from collections import defaultdict, deque
from dataclasses import dataclass

import jwt
from fastapi import Depends, Request

from app.common.errors import ApiError
from app.config import get_settings

CUSTOMER = "CUSTOMER"
CLAIMS_OFFICER = "CLAIMS_OFFICER"
SENIOR_CLAIMS_MANAGER = "SENIOR_CLAIMS_MANAGER"
UNDERWRITER = "UNDERWRITER"
ADMIN = "ADMIN"
STAFF_CLAIMS = (CLAIMS_OFFICER, SENIOR_CLAIMS_MANAGER)

AUTHORITY_LIMIT = {CLAIMS_OFFICER: 100000, SENIOR_CLAIMS_MANAGER: None}  # None = unlimited


@dataclass(frozen=True)
class CurrentUser:
    id: int
    role: str
    name: str


def issue_token(user_id: int, role: str, name: str) -> str:
    s = get_settings()
    now = dt.datetime.now(dt.timezone.utc)
    payload = {"sub": str(user_id), "role": role, "name": name, "iat": now,
               "exp": now + dt.timedelta(minutes=s.jwt_expiry_minutes)}
    return jwt.encode(payload, s.jwt_secret, algorithm="HS256")


def _decode(token: str) -> CurrentUser:
    try:
        p = jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"], options={"require": ["exp", "sub"]})
        return CurrentUser(id=int(p["sub"]), role=p["role"], name=p.get("name", ""))
    except jwt.ExpiredSignatureError:
        raise ApiError(401, "UNAUTHENTICATED", "Your session has expired. Please sign in again.")
    except (jwt.PyJWTError, KeyError, ValueError):
        raise ApiError(401, "UNAUTHENTICATED", "Please sign in.")


def _bearer(request: Request) -> str | None:
    header = request.headers.get("Authorization", "")
    if header.lower().startswith("bearer "):
        return header[7:].strip() or None
    return None


def optional_user(request: Request) -> CurrentUser | None:
    token = _bearer(request)
    return _decode(token) if token else None


def current_user(request: Request) -> CurrentUser:
    token = _bearer(request)
    if not token:
        raise ApiError(401, "UNAUTHENTICATED", "Please sign in.")
    return _decode(token)


def require_roles(*roles: str):
    def _check(user: CurrentUser = Depends(current_user)) -> CurrentUser:
        if user.role not in roles:
            raise ApiError(403, "FORBIDDEN", "You don't have access to this.")
        return user
    return _check


customer_only = require_roles(CUSTOMER)


class LoginRateLimiter:
    """In-memory sliding window of failed logins per client IP."""

    def __init__(self) -> None:
        self._failures: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def _trim(self, key: str, now: float) -> deque:
        window = get_settings().login_window_seconds
        q = self._failures[key]
        while q and now - q[0] > window:
            q.popleft()
        return q

    def check(self, key: str) -> None:
        with self._lock:
            if len(self._trim(key, time.monotonic())) >= get_settings().login_max_failures:
                raise ApiError(429, "RATE_LIMITED", "Too many sign-in attempts. Please wait a few minutes and try again.")

    def fail(self, key: str) -> None:
        with self._lock:
            self._trim(key, time.monotonic()).append(time.monotonic())

    def reset(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)


login_limiter = LoginRateLimiter()
