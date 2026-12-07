"""SecureShield API. Run: uvicorn app.main:app --port 8080 (from backend/)."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.admin.router import router as admin_router
from app.ai.ingest import ingest_all
from app.ai.router import router as ai_router
from app.catalog.router import router as catalog_router
from app.claim.guide import router as guide_router
from app.claim.router import router as claim_router
from app.claim.simulator import router as simulator_router
from app.common import errors
from app.common.masker import install_logging
from app.config import get_settings
from app.identity.router import router as identity_router
from app.payment.router import router as payment_router
from app.policy.router import router as policy_router
from app.proposal.router import router as proposal_router
from app.quote.router import router as quote_router

install_logging()

@asynccontextmanager
async def lifespan(_: FastAPI):
    if get_settings().ingest_on_startup:
        try:
            ingest_all()
        except Exception as e:  # noqa: BLE001 - the core journey must start even if AI indexing fails
            logging.getLogger(__name__).warning("Knowledge ingestion failed: %s: %s", type(e).__name__, e)
    yield


app = FastAPI(title="SecureShield API", version="0.2.0", lifespan=lifespan,
              description="Insurance marketplace backend. Contract: docs/CONTRACT.md")
app.add_middleware(CORSMiddleware, allow_origins=get_settings().cors_origins.split(","),
                   allow_methods=["*"], allow_headers=["*"])
errors.install(app)

app.include_router(identity_router)
app.include_router(catalog_router)
app.include_router(quote_router)
app.include_router(proposal_router)
app.include_router(payment_router)
app.include_router(policy_router)
app.include_router(claim_router)
app.include_router(simulator_router)
app.include_router(guide_router)
app.include_router(ai_router)
app.include_router(admin_router)


@app.get("/api/health", tags=["ops"])
def health() -> dict:
    s = get_settings()
    return {"status": "UP", "businessDate": s.business_date.isoformat(), "aiEnabled": s.ai_enabled}
