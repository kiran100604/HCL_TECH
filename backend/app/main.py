"""SecureShield API. Run: uvicorn app.main:app --port 8080 (from backend/)."""
from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.catalog.router import router as catalog_router
from app.common import errors
from app.common.masker import install_logging
from app.config import get_settings
from app.identity.router import router as identity_router
from app.quote.router import router as quote_router

install_logging()

app = FastAPI(title="SecureShield API", version="0.1.0",
              description="Insurance marketplace backend. Contract: docs/CONTRACT.md")
app.add_middleware(CORSMiddleware, allow_origins=get_settings().cors_origins.split(","),
                   allow_methods=["*"], allow_headers=["*"])
errors.install(app)

app.include_router(identity_router)
app.include_router(catalog_router)
app.include_router(quote_router)


@app.get("/api/health", tags=["ops"])
def health() -> dict:
    s = get_settings()
    return {"status": "UP", "businessDate": s.business_date.isoformat(), "aiEnabled": s.ai_enabled}
