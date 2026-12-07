"""Idempotent payment (SS-E1, E3). One transaction: charge, record, issue.

Safety, in order: (1) the proposal row is locked, so concurrent requests queue; (2) the same
Idempotency-Key returns the stored result; (3) the database allows one SUCCESS payment and one
policy per proposal.
"""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Header
from sqlalchemy import Connection

from app.common import clock
from app.common.api_model import ApiModel
from app.common.audit import audit
from app.common.errors import ApiError, not_found, validation
from app.common.money import to_int
from app.db import get_conn, one, scalar
from app.payment import gateway
from app.policy import service as policies
from app.security.auth import CurrentUser, customer_only

router = APIRouter(prefix="/api/payments", tags=["payments"])


class PaymentIn(ApiModel):
    proposal_id: int
    method: Literal["UPI", "CARD", "NETBANKING"]
    upi_id: str | None = None
    card_number: str | None = None
    bank_code: str | None = None


def _view(conn: Connection, payment_id: int) -> dict:
    p = one(conn, """SELECT pay.*, pol.id AS policy_id, pol.policy_no FROM payment pay
                     LEFT JOIN policy pol ON pol.proposal_id = pay.proposal_id AND pay.status = 'SUCCESS'
                     WHERE pay.id = :id""", id=payment_id)
    return {"paymentId": p["id"], "status": p["status"], "amount": to_int(p["amount"]), "gatewayRef": p["gateway_ref"],
            "failureReason": p["failure_reason"],
            "policy": None if p["policy_id"] is None else {"policyId": p["policy_id"], "policyNo": p["policy_no"]}}


def _replay(conn: Connection, key: str, proposal_id: int) -> dict | None:
    row = one(conn, "SELECT id, proposal_id FROM payment WHERE idempotency_key = :k", k=key)
    if row is None:
        return None
    if row["proposal_id"] != proposal_id:
        raise ApiError(409, "CONFLICT", "This payment key was already used for something else.")
    audit(conn, None, "PAYMENT_DUPLICATE_PREVENTED", "payment", row["id"])
    return _view(conn, row["id"])


@router.post("")
def pay(body: PaymentIn, idempotency_key: str | None = Header(None, alias="Idempotency-Key"),
        user: CurrentUser = Depends(customer_only), conn: Connection = Depends(get_conn)) -> dict:
    key = (idempotency_key or "").strip()
    if not 8 <= len(key) <= 100:
        raise validation("Idempotency-Key", "An Idempotency-Key header is required.")
    key = f"{user.id}:{key}"
    # Lock first, so a concurrent request with the same key waits here and then sees the committed result.
    proposal = one(conn, """SELECT pr.id, pr.status, q.total, q.valid_till FROM proposal pr JOIN quote q ON q.id = pr.quote_id
                            WHERE pr.id = :p AND pr.customer_id = :me FOR UPDATE OF pr""",
                   p=body.proposal_id, me=user.id)
    if proposal is None:
        raise not_found("Proposal")
    replay = _replay(conn, key, body.proposal_id)
    if replay:
        return replay
    if proposal["status"] != "ACCEPTED":
        raise ApiError(409, "PROPOSAL_NOT_ACCEPTED", "Only an accepted proposal can be paid.")
    if scalar(conn, "SELECT 1 FROM payment WHERE proposal_id = :p AND status = 'SUCCESS'", p=body.proposal_id):
        raise ApiError(409, "ALREADY_PAID", "This proposal is already paid. See My policies.")
    if proposal["valid_till"] < clock.today():
        raise ApiError(409, "CONFLICT", "This quote has expired. Please get a new quote.")
    result = gateway.charge(body.method, body.upi_id, body.card_number, body.bank_code)
    payment_id = scalar(conn, """
        INSERT INTO payment (proposal_id, idempotency_key, method, payer_ref_masked, amount, status, gateway_ref, failure_reason)
        VALUES (:p, :k, :m, :payer, :amt, :st, :ref, :why) RETURNING id""",
        p=body.proposal_id, k=key, m=body.method, payer=result.payer_masked,
        amt=proposal["total"],                       # the amount always comes from the server-side quote
        st="SUCCESS" if result.success else "FAILED", ref=result.reference, why=result.failure_reason)
    audit(conn, user.id, "PAYMENT_SUCCESS" if result.success else "PAYMENT_FAILED", "payment", payment_id,
          {"proposalId": body.proposal_id, "method": body.method})
    if result.success:
        policies.issue(conn, body.proposal_id, user.id)
    return _view(conn, payment_id)
