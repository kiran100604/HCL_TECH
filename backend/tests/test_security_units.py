"""PII masking, PAN encryption/hashing and password hashing. Pure: no DB."""
import logging

from app.common.masker import MaskingFilter, mask_email, mask_mobile, mask_pan, mask_text
from app.security.crypto import decrypt_pan, encrypt_pan, hash_password, pan_hash, verify_password


def test_mask_pan():
    assert mask_pan("ABCDE1234F") == "ABCDE****F"


def test_mask_mobile_and_email():
    assert mask_mobile("9876543210") == "******3210"
    assert mask_email("neha.kulkarni@example.com") == "n***@example.com"


def test_mask_text_hides_all_pii():
    text = ("PAN abcde1234f, call 9876543210 or +91 98765 43210, mail neha.kulkarni@example.com, "
            "UPI neha.kulkarni@okbank, card 4111 1111 1111 1234")
    out = mask_text(text)
    for secret in ("abcde1234f", "ABCDE1234F", "9876543210", "neha.kulkarni@example.com", "neha.kulkarni@okbank",
                   "4111 1111 1111 1234"):
        assert secret not in out
    assert "ABCDE****F" in out and "**** **** **** 1234" in out


def test_mask_text_keeps_money_and_dates():
    text = "Premium INR 21,417 for 1000000 cover from 2026-11-26"
    assert mask_text(text) == text


def test_logging_filter_masks(caplog):
    logger = logging.getLogger("pii-test")
    record = logger.makeRecord("pii-test", logging.INFO, __file__, 1, "pan=%s", ("ABCDE1234F",), None)
    MaskingFilter().filter(record)
    assert record.getMessage() == "pan=ABCDE****F"


def test_pan_encryption_round_trip_and_randomised():
    a, b = encrypt_pan("abcde1234f"), encrypt_pan("ABCDE1234F")
    assert a != b                                   # random nonce
    assert "ABCDE1234F" not in a
    assert decrypt_pan(a) == decrypt_pan(b) == "ABCDE1234F"


def test_pan_hash_is_stable_and_case_insensitive():
    assert pan_hash("abcde1234f") == pan_hash("ABCDE1234F")
    assert pan_hash("ABCDE1234F") != pan_hash("ABCDE1234G")


def test_password_hashing():
    h = hash_password("Demo@1234")
    assert h.startswith("$2") and "Demo@1234" not in h
    assert verify_password("Demo@1234", h)
    assert not verify_password("demo@1234", h)
    assert not verify_password("anything", None)


def test_pgcrypto_style_2a_hash_verifies():
    import bcrypt
    h = bcrypt.hashpw(b"Demo@1234", bcrypt.gensalt(prefix=b"2a")).decode()
    assert h.startswith("$2a$") and verify_password("Demo@1234", h)
