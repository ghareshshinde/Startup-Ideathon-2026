"""Deterministic money engine. Every rupee figure the agent speaks comes from here.

Pure functions over the ledger dict, so they are easy to test and never call a model.
Amounts are whole paise (int). Directions: "in" = money received, "out" = money paid.
"""
from __future__ import annotations

import re
from collections import defaultdict
from datetime import date, datetime, timedelta
from difflib import SequenceMatcher

from .masking import mask
from .money import fmt

DIRECTIONS = {"in", "out"}
MODES = {"cash", "upi", "bank", "cheque"}
CATEGORIES_IN = {"collection", "advance_received", "refund_received", "other_in"}
CATEGORIES_OUT = {"supplier_payment", "cash_deposit", "fuel", "food", "transport",
                  "salary_advance", "refund_given", "other_out"}
MATCH_WINDOW = timedelta(hours=48)

_NOISE = {"store", "stores", "general", "gen", "the", "ms", "m", "s", "pvt", "ltd",
          "and", "shop", "traders", "enterprises", "co"}


# ---------- helpers ----------

def _norm(name: str) -> str:
    words = re.sub(r"[^a-z0-9 ]", " ", name.lower()).split()
    kept = [w for w in words if w not in _NOISE]
    return " ".join(kept or words)


def same_party(a: str, b: str) -> bool:
    na, nb = _norm(a), _norm(b)
    if not na or not nb:
        return False
    if na == nb or na in nb or nb in na:
        return True
    if na.split()[0] == nb.split()[0] and len(na.split()[0]) >= 4:
        return True
    return SequenceMatcher(None, na, nb).ratio() >= 0.75


def _dt(ts: str) -> datetime:
    return datetime.fromisoformat(ts)


def agent_name(data: dict, agent_id: str) -> str:
    for a in data["agents"]:
        if a["id"] == agent_id:
            return a["name"]
    raise ValueError(f"unknown field agent {agent_id!r}")


def _entries(data: dict, agent_id: str | None) -> list[dict]:
    return [e for e in data["entries"] if agent_id in (None, e["agent_id"])]


def period_range(period: str, today: date) -> tuple[date, date]:
    p = (period or "today").lower().strip()
    if p in {"today", "aaj"}:
        return today, today
    if p in {"yesterday", "kal"}:
        return today - timedelta(days=1), today - timedelta(days=1)
    if p in {"week", "this week", "last 7 days", "hafta"}:
        return today - timedelta(days=6), today
    if p in {"month", "this month", "mahina"}:
        return today.replace(day=1), today
    raise ValueError("period must be today, yesterday, week or month")


# ---------- writing ----------

def log_money(data: dict, *, agent_id: str, direction: str, amount: int, mode: str,
              counterparty: str, category: str, note: str, when: datetime) -> dict:
    direction = direction.lower().strip()
    mode = mode.lower().strip()
    category = category.lower().strip().replace(" ", "_")
    if direction not in DIRECTIONS:
        raise ValueError("direction must be 'in' (received) or 'out' (paid)")
    if mode not in MODES:
        raise ValueError(f"mode must be one of {sorted(MODES)}")
    allowed = CATEGORIES_IN if direction == "in" else CATEGORIES_OUT
    if category not in allowed:
        raise ValueError(f"for money {direction}, category must be one of {sorted(allowed)}")
    if category == "cash_deposit" and mode != "cash":
        raise ValueError("a cash deposit must use mode 'cash'")
    if amount <= 0:
        raise ValueError("amount must be more than zero")
    agent_name(data, agent_id)  # validates the agent

    entry = dict(
        id=f"E{data['next_id']:04d}", agent_id=agent_id, ts=when.isoformat(),
        direction=direction, amount=amount, mode=mode,
        counterparty=mask(counterparty.strip()) or "Unknown", category=category,
        note=mask(note or ""), applied=[], source="voice",
    )
    data["next_id"] += 1

    # Settle open dues with this party, oldest first.
    kind = {"collection": "receivable", "supplier_payment": "payable"}.get(category)
    if kind:
        left = amount
        open_dues = sorted(
            (d for d in data["dues"] if d["kind"] == kind and same_party(d["counterparty"], entry["counterparty"])
             and d["settled"] < d["amount"]),
            key=lambda d: d["due_date"],
        )
        for d in open_dues:
            if left <= 0:
                break
            take = min(left, d["amount"] - d["settled"])
            d["settled"] += take
            left -= take
            entry["applied"].append({"due_id": d["id"], "amount": take})
    data["entries"].append(entry)
    return entry


def undo_last(data: dict, agent_id: str) -> dict | None:
    for i in range(len(data["entries"]) - 1, -1, -1):
        e = data["entries"][i]
        if e["agent_id"] == agent_id and e.get("source") == "voice":
            for a in e.get("applied", []):
                for d in data["dues"]:
                    if d["id"] == a["due_id"]:
                        d["settled"] -= a["amount"]
            return data["entries"].pop(i)
    return None


# ---------- reading ----------

def cash_in_hand(data: dict, agent_id: str) -> int:
    opening = next(a["opening_cash"] for a in data["agents"] if a["id"] == agent_id)
    total = opening
    for e in _entries(data, agent_id):
        if e["mode"] == "cash":
            total += e["amount"] if e["direction"] == "in" else -e["amount"]
    return total


def bank_balance(data: dict) -> int:
    bal = data.get("opening_bank_balance", 0)
    for b in data["bank_events"]:
        bal += b["amount"] if b["direction"] == "in" else -b["amount"]
    return bal


def summary(data: dict, agent_id: str | None, period: str, today: date) -> dict:
    start, end = period_range(period, today)
    rows = [e for e in _entries(data, agent_id) if start <= _dt(e["ts"]).date() <= end]
    tot = {"in": 0, "out": 0}
    by_cat: dict[str, int] = defaultdict(int)
    by_mode: dict[str, int] = defaultdict(int)
    for e in rows:
        tot[e["direction"]] += e["amount"]
        by_cat[f"{e['direction']}:{e['category']}"] += e["amount"]
        by_mode[f"{e['direction']}:{e['mode']}"] += e["amount"]
    out = {
        "period": f"{start.isoformat()} to {end.isoformat()}",
        "entries": len(rows),
        "money_in": fmt(tot["in"]),
        "money_out": fmt(tot["out"]),
        "net": fmt(tot["in"] - tot["out"]),
        "by_category": {k: fmt(v) for k, v in sorted(by_cat.items(), key=lambda kv: -kv[1])},
        "by_mode": {k: fmt(v) for k, v in sorted(by_mode.items(), key=lambda kv: -kv[1])},
    }
    if agent_id:
        out["cash_in_hand_now"] = fmt(cash_in_hand(data, agent_id))
    return out


def reconcile(data: dict, agent_id: str | None = None) -> dict:
    """Match ledger entries to bank and UPI lines. Stateless: recomputed every call."""
    used: set[str] = set()
    matched, mismatched, waiting, cash_only = [], [], [], []
    for e in sorted(_entries(data, agent_id), key=lambda e: e["ts"]):
        is_deposit = e["category"] == "cash_deposit"
        if e["mode"] == "cash" and not is_deposit:
            cash_only.append(e)
            continue
        want_dir = "in" if (is_deposit or e["direction"] == "in") else "out"
        cands = [
            b for b in data["bank_events"]
            if b["id"] not in used and b["direction"] == want_dir
            and abs(_dt(b["ts"]) - _dt(e["ts"])) <= MATCH_WINDOW
            and ((is_deposit and b["mode"] == "cash_deposit")
                 or (not is_deposit and b["mode"] != "cash_deposit" and same_party(b["party"], e["counterparty"])))
        ]
        exact = [b for b in cands if b["amount"] == e["amount"]]
        pick = (exact or sorted(cands, key=lambda b: abs(b["amount"] - e["amount"])))[:1]
        if not pick:
            waiting.append(e)
            continue
        b = pick[0]
        used.add(b["id"])
        if b["amount"] == e["amount"]:
            matched.append((e, b))
        else:
            mismatched.append((e, b))

    unlogged = [b for b in data["bank_events"] if b["id"] not in used]
    if agent_id:
        # Bank lines carry no agent; show only those that look like this agent's parties.
        mine = {_norm(d["counterparty"]) for d in data["dues"] if d["agent_id"] == agent_id}
        mine |= {_norm(e["counterparty"]) for e in _entries(data, agent_id)}
        unlogged = [b for b in unlogged if any(same_party(b["party"], m) for m in mine)]

    def line(e: dict) -> str:
        return f"{e['counterparty']} {fmt(e['amount'])} {e['mode']} ({e['id']}, {agent_name(data, e['agent_id'])})"

    return {
        "matched": len(matched),
        "amount_mismatch": [
            {"entry": line(e), "bank_says": fmt(b["amount"]), "bank_party": b["party"],
             "gap": fmt(e["amount"] - b["amount"]),
             "meaning": "bank received less than logged" if e["amount"] > b["amount"] else "bank received more than logged"}
            for e, b in mismatched
        ],
        "logged_but_not_in_bank": [line(e) for e in waiting],
        "in_bank_but_not_logged": [
            {"bank_party": b["party"], "amount": fmt(b["amount"]), "direction": b["direction"],
             "mode": b["mode"], "time": b["ts"][11:16]} for b in unlogged
        ],
        "cash_entries_without_bank_trail": len(cash_only),
    }


def dues(data: dict, agent_id: str | None, days: int, today: date) -> dict:
    horizon = today + timedelta(days=max(days, 0))
    to_collect, to_pay = [], []
    for d in data["dues"]:
        if agent_id not in (None, d["agent_id"]):
            continue
        left = d["amount"] - d["settled"]
        due = date.fromisoformat(d["due_date"])
        if left <= 0 or due > horizon:
            continue
        row = {"party": d["counterparty"], "outstanding": fmt(left), "due": d["due_date"],
               "status": "overdue by %d days" % (today - due).days if due < today
               else ("due today" if due == today else f"due in {(due - today).days} days"),
               "ref": d.get("note", ""), "_paise": left, "_due": due}
        (to_collect if d["kind"] == "receivable" else to_pay).append(row)
    for rows in (to_collect, to_pay):
        rows.sort(key=lambda r: r["_due"])
    total_c = sum(r["_paise"] for r in to_collect)
    total_p = sum(r["_paise"] for r in to_pay)
    strip = lambda rows: [{k: v for k, v in r.items() if not k.startswith("_")} for r in rows]  # noqa: E731
    return {"within_days": days, "to_collect": strip(to_collect), "total_to_collect": fmt(total_c),
            "to_pay": strip(to_pay), "total_to_pay": fmt(total_p)}


def forecast(data: dict, days: int, today: date) -> dict:
    """Day by day: bank balance plus cash with agents, plus dues to collect, minus dues to pay."""
    bank = bank_balance(data)
    cash = sum(cash_in_hand(data, a["id"]) for a in data["agents"])
    start = bank + cash
    worst_case = start
    running = start
    timeline = []
    for i in range(0, max(days, 1) + 1):
        day = today + timedelta(days=i)
        inflow = outflow = 0
        for d in data["dues"]:
            left = d["amount"] - d["settled"]
            if left <= 0:
                continue
            due = date.fromisoformat(d["due_date"])
            if (i == 0 and due <= day) or (i > 0 and due == day):
                if d["kind"] == "receivable":
                    inflow += left
                else:
                    outflow += left
        running += inflow - outflow
        worst_case -= outflow
        if inflow or outflow:
            timeline.append({"date": day.isoformat(), "expected_in": fmt(inflow),
                             "due_out": fmt(outflow), "balance_if_all_collected": fmt(running),
                             "balance_if_nothing_collected": fmt(worst_case)})
    first_short = next((t["date"] for t in timeline if t["balance_if_nothing_collected"].startswith("-")), None)
    return {"bank_balance_now": fmt(bank), "cash_with_field_agents": fmt(cash),
            "starting_position": fmt(start), "timeline": timeline,
            "shortfall_if_no_collections": first_short}


def team_overview(data: dict, today: date) -> dict:
    rec = reconcile(data)
    rows = []
    for a in data["agents"]:
        s = summary(data, a["id"], "today", today)
        r = reconcile(data, a["id"])
        overdue = sum(d["amount"] - d["settled"] for d in data["dues"]
                      if d["agent_id"] == a["id"] and d["kind"] == "receivable"
                      and date.fromisoformat(d["due_date"]) < today)
        rows.append({"agent": f"{a['name']} ({a['id']}, {a['area']})", "collected_today": s["money_in"],
                     "paid_out_today": s["money_out"], "cash_in_hand": s["cash_in_hand_now"],
                     "issues": len(r["amount_mismatch"]) + len(r["logged_but_not_in_bank"]),
                     "overdue_to_collect": fmt(overdue)})
    return {"business": data["business"], "date": today.isoformat(), "agents": rows,
            "unlogged_bank_receipts": rec["in_bank_but_not_logged"],
            "mismatches": rec["amount_mismatch"]}
