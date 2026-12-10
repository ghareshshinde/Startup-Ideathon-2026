"""Ledger storage. A JSON file by default, so the demo runs with zero setup.

HISAAB_DATA  path of the JSON file (default: /tmp/hisaab_ledger.json)
HISAAB_TODAY fixed demo date, YYYY-MM-DD (default: today in IST)
On Cloud Run the file lives on the instance, so deploy with max one instance.
"""
from __future__ import annotations

import json
import os
import threading
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from . import seed

IST = timezone(timedelta(hours=5, minutes=30))
_LOCK = threading.Lock()


def today() -> date:
    fixed = os.getenv("HISAAB_TODAY")
    if fixed:
        return date.fromisoformat(fixed)
    return datetime.now(IST).date()


def now() -> datetime:
    fixed = os.getenv("HISAAB_TODAY")
    current = datetime.now(IST)
    if fixed:
        return datetime.combine(date.fromisoformat(fixed), current.time(), IST)
    return current


def _path() -> Path:
    return Path(os.getenv("HISAAB_DATA", "/tmp/hisaab_ledger.json"))


def load() -> dict:
    with _LOCK:
        p = _path()
        if p.exists():
            data = json.loads(p.read_text())
            if data.get("today") == today().isoformat():
                return data
        data = seed.build(today())
        p.write_text(json.dumps(data, indent=1))
        return data


def save(data: dict) -> None:
    with _LOCK:
        p = _path()
        tmp = p.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, indent=1))
        tmp.replace(p)


def reset() -> dict:
    with _LOCK:
        data = seed.build(today())
        _path().write_text(json.dumps(data, indent=1))
        return data
