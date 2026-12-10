"""Mask personal and account identifiers before text reaches the model or the ledger.

Keeps only the last 4 characters so a worker can still tell records apart.
Runs on every text turn (before_model_callback) and on every note we store.
Limit: in live audio sessions the raw audio goes to Gemini; masking applies to
the transcript, the stored records and all text turns.
"""
from __future__ import annotations

import re

# Order matters: the most specific patterns run first.
_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("PAN", re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b")),
    ("IFSC", re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b")),
    ("EMAIL", re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b")),
    ("UPI", re.compile(r"\b[\w.-]{2,}@[a-zA-Z]{2,}\b")),
    ("CARD", re.compile(r"\b(?:\d[ -]?){12,18}\d\b")),
    ("AADHAAR", re.compile(r"\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b")),
    ("PHONE", re.compile(r"(?:\+91[ -]?|\b0)?\b[6-9]\d{4}[ -]?\d{5}\b")),
    ("ACCOUNT", re.compile(r"\b\d{9,18}\b")),
]


def _luhn_ok(digits: str) -> bool:
    total, alt = 0, False
    for ch in reversed(digits):
        d = int(ch)
        if alt:
            d *= 2
            if d > 9:
                d -= 9
        total += d
        alt = not alt
    return total % 10 == 0


def _tag(kind: str, raw: str) -> str:
    tail = re.sub(r"[^A-Za-z0-9]", "", raw)[-4:]
    return f"[{kind} ending {tail}]"


def mask(text: str) -> str:
    """Return text with PAN, Aadhaar, card, account, phone, UPI, IFSC and email masked."""
    if not text:
        return text
    out = text
    for kind, pattern in _PATTERNS:
        def repl(m: re.Match[str], kind: str = kind) -> str:
            raw = m.group(0)
            if kind == "CARD":
                digits = re.sub(r"\D", "", raw)
                if not (13 <= len(digits) <= 19 and _luhn_ok(digits)):
                    return raw  # leave for the Aadhaar / account rules
            return _tag(kind, raw)

        out = pattern.sub(repl, out)
    return out


def contains_pii(text: str) -> bool:
    return mask(text) != text
