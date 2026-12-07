"""Registration with KYC (SS-A1, A2), sign-in (A3, A4), simulated OTP (A5), and /me."""
from __future__ import annotations

import datetime as dt
import re

from fastapi import APIRouter, Depends, Request
from pydantic import field_validator
from sqlalchemy import Connection
from sqlalchemy.exc import IntegrityError

from app.common import clock
from app.common.api_model import ApiModel
from app.common.audit import audit
from app.common.errors import ApiError
from app.common.masker import mask_mobile, mask_pan
from app.db import execute, get_conn, one, scalar
from app.security.auth import AUTHORITY_LIMIT, CurrentUser, current_user, customer_only, issue_token, login_limiter
from app.security.crypto import encrypt_pan, hash_password, pan_hash, verify_password

router = APIRouter(prefix="/api", tags=["identity"])

PAN_RE = re.compile(r"^[A-Z]{5}[0-9]{4}[A-Z]$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")
MOBILE_RE = re.compile(r"^[6-9][0-9]{9}$")
SANDBOX_OTP = "123456"
INVALID_LOGIN = "Invalid email/mobile or password."


class RegisterIn(ApiModel):
    full_name: str
    email: str
    mobile: str
    password: str
    dob: dt.date
    pan: str
    pin_code: str
    city: str | None = None
    consent: bool
    renewal_reminders: bool = False
    quote_ref: str | None = None

    @field_validator("full_name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = " ".join(v.split())
        if not 2 <= len(v) <= 100 or not re.fullmatch(r"[A-Za-z .'-]+", v):
            raise ValueError("Enter your full name as on your PAN card (letters and spaces only).")
        return v

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.fullmatch(v) or len(v) > 254:
            raise ValueError("Enter a valid email address, like name@example.com.")
        return v

    @field_validator("mobile")
    @classmethod
    def _mobile(cls, v: str) -> str:
        v = re.sub(r"[\s-]", "", v)
        if v.startswith("+91"):
            v = v[3:]
        if not MOBILE_RE.fullmatch(v):
            raise ValueError("Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9.")
        return v

    @field_validator("password")
    @classmethod
    def _password(cls, v: str) -> str:
        if len(v) < 8 or not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
            raise ValueError("Use at least 8 characters, with at least one letter and one number.")
        if len(v.encode()) > 72:
            raise ValueError("Use at most 72 characters.")
        return v

    @field_validator("dob")
    @classmethod
    def _dob(cls, v: dt.date) -> dt.date:
        age = clock.age_on(v, clock.today())
        if age < 18:
            raise ValueError("You must be at least 18 years old to buy a policy.")
        if age > 100:
            raise ValueError("Check the date of birth.")
        return v

    @field_validator("pan")
    @classmethod
    def _pan(cls, v: str) -> str:
        v = v.strip().upper()
        if not PAN_RE.fullmatch(v):
            raise ValueError(f"PAN must be 5 letters, 4 digits, 1 letter (10 characters). You entered {len(v)} characters.")
        return v

    @field_validator("pin_code")
    @classmethod
    def _pin(cls, v: str) -> str:
        v = v.strip()
        if not re.fullmatch(r"[1-9][0-9]{5}", v):
            raise ValueError("PIN code must be 6 digits.")
        return v

    @field_validator("consent")
    @classmethod
    def _consent(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Please accept the terms, privacy notice and KYC consent to continue.")
        return v


class Me(ApiModel):
    id: int
    full_name: str
    email: str
    mobile_masked: str
    role: str
    kyc_status: str | None = None
    mobile_verified: bool | None = None
    pan_masked: str | None = None
    authority_limit: int | None = None


class AuthOut(ApiModel):
    token: str
    user: Me


class LoginIn(ApiModel):
    login: str
    password: str


class OtpIn(ApiModel):
    otp: str


class OtpOut(ApiModel):
    mobile_verified: bool
    kyc_status: str


def load_me(conn: Connection, user_id: int) -> dict:
    row = one(conn, """
        SELECT u.id, u.full_name, u.email, u.mobile, u.role, c.kyc_status, c.mobile_verified, c.pan_masked
        FROM app_user u LEFT JOIN customer_profile c ON c.user_id = u.id WHERE u.id = :id""", id=user_id)
    if row is None:
        raise ApiError(401, "UNAUTHENTICATED", "Please sign in.")
    me = {"id": row["id"], "fullName": row["full_name"], "email": row["email"],
          "mobileMasked": mask_mobile(row["mobile"]), "role": row["role"]}
    if row["role"] == "CUSTOMER":
        me.update(kycStatus=row["kyc_status"], mobileVerified=row["mobile_verified"], panMasked=row["pan_masked"])
    if row["role"] in AUTHORITY_LIMIT:
        me["authorityLimit"] = AUTHORITY_LIMIT[row["role"]]  # null = no upper limit
    return me


@router.post("/auth/register", status_code=201)
def register(body: RegisterIn, conn: Connection = Depends(get_conn)) -> dict:
    errors = []
    if scalar(conn, "SELECT 1 FROM app_user WHERE email = :e", e=body.email):
        errors.append({"field": "email", "message": "An account with this email already exists. Try signing in."})
    if scalar(conn, "SELECT 1 FROM app_user WHERE mobile = :m", m=body.mobile):
        errors.append({"field": "mobile", "message": "An account with this mobile number already exists. Try signing in."})
    if errors:
        raise ApiError(409, "DUPLICATE_USER", "You may already have an account.", errors)
    p_hash = pan_hash(body.pan)
    if scalar(conn, "SELECT 1 FROM customer_profile WHERE pan_hash = :h", h=p_hash):
        raise ApiError(409, "DUPLICATE_PAN", "This PAN is already registered.",
                       [{"field": "pan", "message": "This PAN is already registered with another account."}])
    try:
        with conn.begin_nested():
            user_id = scalar(conn, """
                INSERT INTO app_user (full_name, email, mobile, password_hash, role)
                VALUES (:n, :e, :m, :p, 'CUSTOMER') RETURNING id""",   # role is never taken from the request
                n=body.full_name, e=body.email, m=body.mobile, p=hash_password(body.password))
            execute(conn, """
                INSERT INTO customer_profile (user_id, dob, pan_encrypted, pan_hash, pan_masked, pin_code, city,
                                              kyc_status, mobile_verified, consent_at, renewal_reminders)
                VALUES (:u, :dob, :enc, :h, :masked, :pin, :city, 'PENDING', FALSE, now(), :rr)""",
                u=user_id, dob=body.dob, enc=encrypt_pan(body.pan), h=p_hash, masked=mask_pan(body.pan),
                pin=body.pin_code, city=body.city, rr=body.renewal_reminders)
    except IntegrityError:  # lost a race with a concurrent registration
        raise ApiError(409, "DUPLICATE_USER", "You may already have an account.")
    if body.quote_ref:
        execute(conn, "UPDATE quote SET customer_id = :u WHERE quote_ref = :r AND customer_id IS NULL",
                u=user_id, r=body.quote_ref)
    audit(conn, user_id, "REGISTERED", "app_user", user_id, {"kyc": "PENDING"})
    return {"token": issue_token(user_id, "CUSTOMER", body.full_name), "user": load_me(conn, user_id)}


@router.post("/auth/login")
def login(body: LoginIn, request: Request, conn: Connection = Depends(get_conn)) -> dict:
    ident = body.login.strip().lower()
    key = f"{request.client.host if request.client else 'unknown'}|{ident}"   # per client IP and account
    login_limiter.check(key)
    digits = re.sub(r"[\s-]", "", ident).removeprefix("+91")
    row = one(conn, "SELECT id, full_name, role, password_hash, status FROM app_user WHERE email = :e OR mobile = :m",
              e=ident, m=digits)
    if not verify_password(body.password, row["password_hash"] if row else None) or row["status"] != "ACTIVE":
        login_limiter.fail(key)
        raise ApiError(401, "UNAUTHENTICATED", INVALID_LOGIN)   # never says which field was wrong
    login_limiter.reset(key)
    me = load_me(conn, row["id"])
    return {"token": issue_token(row["id"], row["role"], row["full_name"]), "user": me}


@router.post("/auth/otp/verify", response_model=OtpOut, response_model_by_alias=True)
def verify_otp(body: OtpIn, user: CurrentUser = Depends(customer_only), conn: Connection = Depends(get_conn)):
    if body.otp.strip() != SANDBOX_OTP:
        raise ApiError(400, "VALIDATION_FAILED", "Please fix the highlighted fields.",
                       [{"field": "otp", "message": "That code is not right. In the sandbox the code is 123456."}])
    # Simulated KYC: once the mobile is verified, the PAN check is treated as passed.
    execute(conn, "UPDATE customer_profile SET mobile_verified = TRUE, kyc_status = 'VERIFIED' WHERE user_id = :u", u=user.id)
    audit(conn, user.id, "KYC_VERIFIED", "app_user", user.id)
    return OtpOut(mobile_verified=True, kyc_status="VERIFIED")


@router.get("/me")
def me(user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn)) -> dict:
    return load_me(conn, user.id)
