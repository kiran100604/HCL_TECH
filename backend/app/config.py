"""Application settings, read from environment variables or the repo-root .env file."""
from __future__ import annotations

import datetime as dt
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=REPO_ROOT / ".env", extra="ignore")

    database_url: str = "postgresql+psycopg2://secureshield:secureshield@localhost:5433/secureshield"

    jwt_secret: str = "change-me-dev-only-jwt-secret-at-least-32-bytes"
    jwt_expiry_minutes: int = 60
    pan_enc_key: str = "ZGV2LW9ubHktcGFuLWtleS0zMi1ieXRlcy1sb25nISE="  # base64, 32 bytes
    pan_hmac_key: str = "dev-only-pan-hmac-key"

    business_date: dt.date = dt.date(2026, 11, 25)
    quote_validity_days: int = 7

    login_max_failures: int = 10
    login_window_seconds: int = 300

    ai_enabled: bool = True
    ai_provider: str = "anthropic"
    ai_api_key: str = ""
    ai_model: str = "claude-sonnet-5-5"
    ai_timeout_seconds: float = 8.0

    cors_origins: str = "http://localhost:5173"


@lru_cache
def get_settings() -> Settings:
    return Settings()
