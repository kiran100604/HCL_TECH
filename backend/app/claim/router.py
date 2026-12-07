"""Claims: raise, track, upload documents, staff queue and decision within authority (SS-G1..G5)."""
from __future__ import annotations

import datetime as dt
import json
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import FileResponse
from pydantic import Field
from sqlalchemy import Connection

from app.claim.engine import ClaimFacts, PolicyFacts, Wording, check
from app.common import clock
from app.common.api_model import ApiModel
from app.common.audit import audit
from app.common.errors import ApiError, not_found, validation
from app.common.money import d, to_int
from app.config import REPO_ROOT
from app.db import all_rows, execute, get_conn, get_engine, one, scalar
from app.security.auth import (AUTHORITY_LIMIT, STAFF_CLAIMS, CurrentUser, current_user, customer_only,
                               require_roles)

router = APIRouter(prefix="/api", tags=["claims"])
UPLOADS = REPO_ROOT / "backend" / "uploads"
MAX_UPLOAD = 5 * 1024 * 1024
staff_only = require_roles(*STAFF_CLAIMS)


class NonPayableIn(ApiModel):
    category: Literal["CONSUMABLES"]
    amount: int = Field(ge=0)


class ClaimIn(ApiModel):
    policy_id: int
    member_id: int
    hospital: str = Field(min_length=2, max_length=150)
    hospital_city: str | None = None
    admission_date: dt.date
    mode: Literal["CASHLESS", "REIMBURSEMENT"]
    estimate: int = Field(gt=0, le=100_000_000)
    non_payable_items: list[NonPayableIn] = Field(default_factory=list)
    condition: str | None = None
    accident: bool = False


class DecisionIn(ApiModel):
    decision: Literal["APPROVE", "REJECT"]
    note: str = Field(min_length=3, max_length=500)


def _event(conn: Connection, claim_id: int, status: str, label: str) -> None:
    at = dt.datetime.combine(clock.today(), dt.datetime.now().time().replace(microsecond=0))
    execute(conn, "INSERT INTO claim_event (claim_id, at, status, label) VALUES (:c, :at, :s, :l)",
            c=claim_id, at=at, s=status, l=label)


def evaluate(conn: Connection, claim_id: int) -> dict:
    r = one(conn, """SELECT c.*, pol.status AS pstatus, pol.start_date, pol.end_date, pol.continuous_since,
                            pol.sum_insured, pol.wording_version, pol.plan_id, p.copay_pct
                     FROM claim c JOIN policy pol ON pol.id = c.policy_id JOIN plan p ON p.id = pol.plan_id
                     WHERE c.id = :id""", id=claim_id)
    # The wording version fixed on the policy at issue, never today's wording.
    w = one(conn, "SELECT * FROM plan_wording WHERE plan_id = :p AND version = :v",
            p=r["plan_id"], v=r["wording_version"])
    approved = scalar(conn, """SELECT COALESCE(SUM(payable_amount), 0) FROM claim
                               WHERE policy_id = :p AND id <> :id AND status IN ('APPROVED','SETTLED')""",
                      p=r["policy_id"], id=claim_id)
    result = check(
        ClaimFacts(r["admission_date"], d(r["estimate"]),
                   tuple((i["category"], d(i["amount"])) for i in r["non_payable_items"]),
                   r["is_pre_existing"], r["accident"]),
        PolicyFacts(r["pstatus"], r["start_date"], r["end_date"], r["continuous_since"], d(r["sum_insured"]),
                    d(r["copay_pct"]), d(approved)),
        Wording(w["version"], w["initial_wait_days"], w["ped_wait_months"], tuple(w["non_payable_categories"])))
    execute(conn, "UPDATE claim SET eligibility = CAST(:e AS jsonb), payable_amount = :p, routed_to = :r WHERE id = :id",
            e=json.dumps({k: result[k] for k in ("eligible", "payableAmount", "reasons")}),
            p=result["payableAmount"], r=result["routedTo"], id=claim_id)
    return result


def view(conn: Connection, claim_id: int) -> dict:
    r = one(conn, """SELECT c.*, pol.policy_no, p.name AS plan_name, m.name AS member_name, u.full_name AS decided_name
                     FROM claim c JOIN policy pol ON pol.id = c.policy_id JOIN plan p ON p.id = pol.plan_id
                     JOIN policy_member m ON m.id = c.member_id LEFT JOIN app_user u ON u.id = c.decided_by
                     WHERE c.id = :id""", id=claim_id)
    docs = all_rows(conn, "SELECT id, type, status, file_path FROM claim_document WHERE claim_id = :c ORDER BY id", c=claim_id)
    events = all_rows(conn, "SELECT at, status, label FROM claim_event WHERE claim_id = :c ORDER BY id", c=claim_id)
    return {"id": r["id"], "claimNo": r["claim_no"], "policyId": r["policy_id"], "policyNo": r["policy_no"],
            "planName": r["plan_name"], "memberName": r["member_name"], "hospital": r["hospital"],
            "admissionDate": r["admission_date"].isoformat(), "mode": r["mode"], "estimate": to_int(r["estimate"]),
            "status": r["status"], "eligibility": r["eligibility"], "routedTo": r["routed_to"],
            "decision": r["decision"], "decisionNote": r["decision_note"], "decidedBy": r["decided_name"],
            "decidedAt": r["decided_at"].isoformat() if r["decided_at"] else None,
            "documents": [{"id": x["id"], "type": x["type"], "status": x["status"], "hasFile": bool(x["file_path"])}
                          for x in docs],
            "events": [{"at": e["at"].replace(tzinfo=None).isoformat(), "status": e["status"], "label": e["label"]}
                       for e in events]}


def _owned_claim(conn: Connection, claim_id: int, user: CurrentUser):
    row = one(conn, """SELECT c.id, c.status, c.claim_no, c.mode FROM claim c JOIN policy p ON p.id = c.policy_id
                       WHERE c.id = :id AND p.customer_id = :me""", id=claim_id, me=user.id)
    if row is None:
        raise not_found("Claim")
    return row


@router.post("/claims", status_code=201)
def create(body: ClaimIn, user: CurrentUser = Depends(customer_only), conn: Connection = Depends(get_conn)) -> dict:
    pol = one(conn, "SELECT id, status FROM policy WHERE id = :p AND customer_id = :me FOR UPDATE",
              p=body.policy_id, me=user.id)
    if pol is None:
        raise not_found("Policy")
    if pol["status"] != "ACTIVE":
        raise ApiError(409, "CONFLICT", "Claims can only be raised on an active policy.")
    member = one(conn, "SELECT has_condition, condition FROM policy_member WHERE id = :m AND policy_id = :p",
                 m=body.member_id, p=body.policy_id)
    if member is None:
        raise validation("memberId", "Choose a member insured under this policy.")
    if sum(i.amount for i in body.non_payable_items) > body.estimate:
        raise validation("nonPayableItems", "Consumables can't be more than the estimate.")
    while True:   # skip numbers already used by seed data
        sequence = scalar(conn, "SELECT nextval('claim_no_seq')")
        number = f"CL-{clock.today():%y}-{sequence:04d}"
        if not scalar(conn, "SELECT 1 FROM claim WHERE claim_no = :n", n=number):
            break
    pre_existing = bool(member["has_condition"] and body.condition and body.condition == member["condition"])
    claim_id = scalar(conn, """
        INSERT INTO claim (claim_no, policy_id, member_id, hospital, hospital_city, admission_date, mode, estimate,
                           non_payable_items, condition, is_pre_existing, accident, status)
        VALUES (:no, :pol, :m, :h, :city, :adm, :mode, :est, CAST(:np AS jsonb), :cond, :pre, :acc, 'DOCUMENTS_PENDING')
        RETURNING id""", no=number, pol=body.policy_id, m=body.member_id, h=body.hospital, city=body.hospital_city,
        adm=body.admission_date, mode=body.mode, est=body.estimate,
        np=json.dumps([i.model_dump() for i in body.non_payable_items]), cond=body.condition, pre=pre_existing,
        acc=body.accident)
    due = ["ID_CARD", "DOCTOR_ADVICE", "COST_ESTIMATE"] + (["BILLS"] if body.mode == "REIMBURSEMENT" else [])
    for kind in due + ["DISCHARGE_SUMMARY"]:
        execute(conn, "INSERT INTO claim_document (claim_id, type, status) VALUES (:c, :t, :s)", c=claim_id, t=kind,
                s="DUE_AFTER_DISCHARGE" if kind == "DISCHARGE_SUMMARY" else "DUE")
    _event(conn, claim_id, "INTIMATED", "Claim intimated")
    evaluate(conn, claim_id)
    audit(conn, user.id, "CLAIM_CREATED", "claim", number, {"policyId": body.policy_id})
    return view(conn, claim_id)


@router.get("/claims")
def mine(user: CurrentUser = Depends(customer_only), conn: Connection = Depends(get_conn)) -> list[dict]:
    ids = all_rows(conn, """SELECT c.id FROM claim c JOIN policy p ON p.id = c.policy_id
                            WHERE p.customer_id = :me ORDER BY c.id DESC""", me=user.id)
    return [view(conn, r["id"]) for r in ids]


@router.get("/claims/{claim_id}")
def get_claim(claim_id: int, user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn)) -> dict:
    if user.role in STAFF_CLAIMS:
        if not scalar(conn, "SELECT 1 FROM claim WHERE id = :id", id=claim_id):
            raise not_found("Claim")
    elif user.role == "CUSTOMER":
        _owned_claim(conn, claim_id, user)
    else:
        raise ApiError(403, "FORBIDDEN", "You don't have access to this.")
    return view(conn, claim_id)


@router.post("/claims/{claim_id}/documents")
def upload(claim_id: int, type: str = Form(...), file: UploadFile = File(...),
           user: CurrentUser = Depends(customer_only), conn: Connection = Depends(get_conn)) -> dict:
    claim = _owned_claim(conn, claim_id, user)
    doc = one(conn, "SELECT id FROM claim_document WHERE claim_id = :c AND type = :t", c=claim_id, t=type)
    if doc is None:
        raise validation("type", "This document is not on the checklist for the claim.")
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in {"pdf", "jpg", "jpeg", "png", "txt"}:
        raise validation("file", "Upload a PDF, JPG, PNG or TXT file.")
    data = file.file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise validation("file", "The file must be 5 MB or smaller.")
    UPLOADS.mkdir(exist_ok=True)
    path = UPLOADS / f"claim{claim_id}_doc{doc['id']}.{ext}"      # server-chosen name, never the client's
    path.write_bytes(data)
    execute(conn, "UPDATE claim_document SET status = 'RECEIVED', file_path = :p, uploaded_at = now() WHERE id = :id",
            p=path.name, id=doc["id"])
    pending = scalar(conn, "SELECT count(*) FROM claim_document WHERE claim_id = :c AND status = 'DUE'", c=claim_id)
    if pending == 0 and claim["status"] == "DOCUMENTS_PENDING":
        execute(conn, "UPDATE claim SET status = 'UNDER_REVIEW' WHERE id = :id", id=claim_id)
        _event(conn, claim_id, "DOCUMENTS_COMPLETE", "Documents complete")
        result = evaluate(conn, claim_id)
        who = "senior claims manager" if result["routedTo"] == "SENIOR_CLAIMS_MANAGER" else "claims officer"
        _event(conn, claim_id, "ELIGIBILITY_CHECK", f"Eligibility checked; waiting for a {who} to decide")
    return view(conn, claim_id)


@router.get("/staff/claims/{claim_id}/documents/{document_id}")
def download(claim_id: int, document_id: int, user: CurrentUser = Depends(staff_only),
             conn: Connection = Depends(get_conn)) -> FileResponse:
    row = one(conn, "SELECT file_path FROM claim_document WHERE id = :d AND claim_id = :c", d=document_id, c=claim_id)
    path = UPLOADS / row["file_path"] if row and row["file_path"] else None      # server-chosen name from upload
    if path is None or not path.is_file():
        raise not_found("Document")
    audit(conn, user.id, "CLAIM_DOCUMENT_VIEWED", "claim_document", document_id)
    # Always a download, never rendered in the page: the file came from a customer.
    return FileResponse(path, filename=path.name, media_type="application/octet-stream")


@router.get("/staff/claims")
def staff_queue(queue: Literal["mine", "all"] = "mine", user: CurrentUser = Depends(staff_only),
                conn: Connection = Depends(get_conn)) -> list[dict]:
    sql = "SELECT id FROM claim"
    if queue == "mine":
        sql += " WHERE routed_to = :role AND decision IS NULL"
    return [view(conn, r["id"]) for r in all_rows(conn, sql + " ORDER BY id DESC LIMIT 100", role=user.role)]


@router.post("/claims/{claim_id}/decision")
def decide(claim_id: int, body: DecisionIn, user: CurrentUser = Depends(staff_only),
           conn: Connection = Depends(get_conn)) -> dict:
    claim = one(conn, "SELECT id, claim_no, decision, estimate, status FROM claim WHERE id = :id FOR UPDATE",
                id=claim_id)
    if claim is None:
        raise not_found("Claim")
    if claim["decision"]:
        raise ApiError(409, "CONFLICT", "This claim has already been decided.")
    result = evaluate(conn, claim_id)          # re-check at decision time
    amount = Decimal(result["payableAmount"]) if result["eligible"] else d(claim["estimate"])
    limit = AUTHORITY_LIMIT[user.role]
    if limit is not None and amount > limit:
        with get_engine().begin() as separate:   # recorded even though this request is rolled back
            audit(separate, user.id, "CLAIM_DECISION_BLOCKED", "claim", claim["claim_no"], {"amount": str(amount)})
        raise ApiError(403, "AUTHORITY_EXCEEDED",
                       "This amount is above your authority. A senior claims manager must decide it.")
    if body.decision == "APPROVE":
        if claim["status"] != "UNDER_REVIEW":
            raise ApiError(409, "CONFLICT", "The claim file is not complete yet.")
        if not result["eligible"]:
            raise ApiError(409, "CONFLICT", "The eligibility rules show nothing payable, so it can't be approved.")
    status = "APPROVED" if body.decision == "APPROVE" else "REJECTED"
    execute(conn, """UPDATE claim SET decision = :dec, decision_note = :n, decided_by = :u, decided_at = now(),
                     status = :s WHERE id = :id""", dec=body.decision, n=body.note, u=user.id, s=status, id=claim_id)
    _event(conn, claim_id, "DECISION", f"Claim {status.lower()} by {user.name}")
    audit(conn, user.id, "CLAIM_" + status, "claim", claim["claim_no"], {"amount": str(amount)})
    return view(conn, claim_id)
