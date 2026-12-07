"""PII masking for logs and for anything sent to an AI service (PAN, mobile, email, UPI id, card)."""
from __future__ import annotations

import logging
import re

PAN_RE = re.compile(r"\b([A-Za-z]{5})(\d{4})([A-Za-z])\b")
EMAIL_RE = re.compile(r"\b([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b")
UPI_RE = re.compile(r"\b([A-Za-z0-9._-])[A-Za-z0-9._-]*@([A-Za-z]{2,})\b")
CARD_RE = re.compile(r"\b(?:\d[ -]?){12}(\d{4})\b")
MOBILE_RE = re.compile(r"(?<!\d)(?:\+?91[ -]?)?([6-9]\d{5})(\d{4})(?!\d)")


def mask_pan(pan: str) -> str:
    pan = pan.strip().upper()
    return f"{pan[:5]}****{pan[-1]}" if len(pan) == 10 else "**********"


def mask_mobile(mobile: str) -> str:
    digits = re.sub(r"\D", "", mobile)
    return f"******{digits[-4:]}" if len(digits) >= 4 else "******"


def mask_email(email: str) -> str:
    local, _, domain = email.partition("@")
    return f"{local[:1]}***@{domain}" if domain else "***"


def mask_text(text: str | None) -> str:
    """Mask every PAN, card, email, UPI id and mobile number found in free text."""
    if not text:
        return text or ""
    out = PAN_RE.sub(lambda m: f"{m.group(1).upper()}****{m.group(3).upper()}", text)
    out = CARD_RE.sub(lambda m: f"**** **** **** {m.group(1)}", out)
    out = EMAIL_RE.sub(lambda m: f"{m.group(1)}***@{m.group(2)}", out)
    out = UPI_RE.sub(lambda m: f"{m.group(1)}***@{m.group(2)}", out)
    out = MOBILE_RE.sub(lambda m: f"******{m.group(2)}", out)
    return out


class MaskingFilter(logging.Filter):
    """Applied to every log record, so PII never reaches the log output."""

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            message = record.getMessage()
        except Exception:  # noqa: BLE001
            return True
        record.msg = mask_text(message)
        record.args = ()
        return True


def install_logging() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    masking = MaskingFilter()
    for handler in logging.getLogger().handlers:
        handler.addFilter(masking)
