"""Rupee amounts as whole paise, so every figure is exact.

Gemini never does arithmetic in this app. It passes what the worker said
(a number or a phrase like "2.5 lakh") and these helpers turn it into paise.
"""
from __future__ import annotations

import re
from decimal import Decimal, InvalidOperation

_UNITS = {
    "k": Decimal(1_000),
    "thousand": Decimal(1_000),
    "hazar": Decimal(1_000),
    "hazaar": Decimal(1_000),
    "hajar": Decimal(1_000),
    "lakh": Decimal(100_000),
    "lakhs": Decimal(100_000),
    "lac": Decimal(100_000),
    "l": Decimal(100_000),
    "crore": Decimal(10_000_000),
    "cr": Decimal(10_000_000),
}

_AMOUNT_RE = re.compile(
    r"(?P<num>\d+(?:[.,]\d+)*)\s*(?P<unit>k|thousand|hazaa?r|hajar|lakhs?|lac|l|crore|cr)?\b",
    re.IGNORECASE,
)


def parse_amount(value: float | int | str) -> int:
    """Return paise for 12500, "12,500", "Rs 1,20,000", "2.5k", "2 lakh"."""
    if isinstance(value, bool):
        raise ValueError("amount must be a number")
    if isinstance(value, (int, float)):
        rupees = Decimal(str(value))
    else:
        text = value.lower().replace("₹", " ").replace("rs.", " ").replace("rs", " ")
        text = text.replace("rupees", " ").replace("rupaye", " ").replace("inr", " ")
        match = _AMOUNT_RE.search(text)
        if not match:
            raise ValueError(f"no amount found in {value!r}")
        num = match.group("num").replace(",", "")
        try:
            rupees = Decimal(num)
        except InvalidOperation as exc:  # pragma: no cover
            raise ValueError(f"bad amount {value!r}") from exc
        unit = (match.group("unit") or "").lower()
        if unit:
            rupees *= _UNITS[unit]
    if rupees <= 0:
        raise ValueError("amount must be more than zero")
    paise = (rupees * 100).quantize(Decimal(1))
    return int(paise)


def fmt(paise: int) -> str:
    """Indian grouping: 12000050 paise -> '₹1,20,000.50'; whole rupees drop the decimals."""
    sign = "-" if paise < 0 else ""
    paise = abs(paise)
    rupees, rem = divmod(paise, 100)
    digits = str(rupees)
    if len(digits) > 3:
        head, tail = digits[:-3], digits[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        digits = ",".join(groups + [tail])
    out = f"{sign}₹{digits}"
    if rem:
        out += f".{rem:02d}"
    return out
