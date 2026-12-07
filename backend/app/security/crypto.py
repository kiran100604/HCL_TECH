"""Passwords (bcrypt), PAN encryption (AES-256-GCM) and PAN hashing (HMAC-SHA256)."""
from __future__ import annotations

import base64
import hashlib
import hmac
import os

import bcrypt
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.config import get_settings

_DUMMY_HASH = bcrypt.hashpw(b"timing-equaliser", bcrypt.gensalt(rounds=10))


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=10)).decode()


def verify_password(password: str, password_hash: str | None) -> bool:
    """Constant-ish time: runs bcrypt even when the user doesn't exist."""
    if not password_hash:
        bcrypt.checkpw(password.encode(), _DUMMY_HASH)
        return False
    try:
        return bcrypt.checkpw(password.encode(), password_hash.encode())
    except ValueError:
        return False


def _pan_key() -> bytes:
    key = base64.b64decode(get_settings().pan_enc_key)
    if len(key) != 32:
        raise RuntimeError("PAN_ENC_KEY must be base64 of exactly 32 bytes")
    return key


def encrypt_pan(pan: str) -> str:
    nonce = os.urandom(12)
    ct = AESGCM(_pan_key()).encrypt(nonce, pan.strip().upper().encode(), b"pan")
    return base64.b64encode(nonce + ct).decode()


def decrypt_pan(token: str) -> str:
    raw = base64.b64decode(token)
    return AESGCM(_pan_key()).decrypt(raw[:12], raw[12:], b"pan").decode()


def pan_hash(pan: str) -> str:
    return hmac.new(get_settings().pan_hmac_key.encode(), pan.strip().upper().encode(), hashlib.sha256).hexdigest()
