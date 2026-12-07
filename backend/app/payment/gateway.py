"""In-process sandbox gateway with deterministic outcomes. No real money moves."""
from __future__ import annotations

import re
import uuid
from dataclasses import dataclass

from app.common.errors import validation


@dataclass(frozen=True)
class GatewayResult:
    success: bool
    reference: str
    failure_reason: str | None
    payer_masked: str


def charge(method: str, upi_id: str | None, card_number: str | None, bank_code: str | None) -> GatewayResult:
    ref = "SBX-" + uuid.uuid4().hex[:10].upper()
    if method == "UPI":
        upi = (upi_id or "").strip().lower()
        if not re.fullmatch(r"[a-z0-9._-]{2,}@okbank", upi):
            raise validation("upiId", "Enter a sandbox UPI ID ending in @okbank, e.g. name@okbank.")
        ok = upi != "fail@okbank"
        return GatewayResult(ok, ref, None if ok else "The bank rejected this UPI payment.", upi[0] + "***@okbank")
    if method == "CARD":
        card = re.sub(r"[\s-]", "", card_number or "")
        if not re.fullmatch(r"\d{16}", card):
            raise validation("cardNumber", "Enter a 16-digit sandbox card number.")
        ok = card != "4000000000000002"
        return GatewayResult(ok, ref, None if ok else "Your card was declined.", "**** " + card[-4:])
    bank = (bank_code or "").strip().upper()
    if not bank:
        raise validation("bankCode", "Choose a bank.")
    ok = bank != "FAILBANK"
    return GatewayResult(ok, ref, None if ok else "The bank rejected this payment.", bank[:20])
