"""Tools the voice agent can call. Each returns exact figures as text for Gemini to read out."""
from __future__ import annotations

import os

from . import engine, store
from .money import fmt, parse_amount


def _agent(field_agent_id: str) -> str:
    return (field_agent_id or os.getenv("HISAAB_AGENT", "FA-01")).upper().strip()


def _err(exc: Exception) -> dict:
    return {"ok": False, "error": str(exc)}


def log_money(direction: str, amount: str, mode: str, counterparty: str, category: str,
              note: str = "", field_agent_id: str = "") -> dict:
    """Record money that came in or went out, as the field worker said it.

    Args:
      direction: "in" if the worker received money, "out" if the worker paid money.
      amount: what the worker said, e.g. "12500", "12,500", "2.5k", "1.2 lakh". Do not convert it yourself.
      mode: "cash", "upi", "bank" or "cheque".
      counterparty: who paid or who was paid, e.g. "Gupta Kirana", "Petrol pump", "Branch".
      category: for "in": collection, advance_received, refund_received, other_in.
        For "out": supplier_payment, cash_deposit, fuel, food, transport, salary_advance, refund_given, other_out.
      note: optional short note such as an invoice number.
      field_agent_id: leave empty for the signed-in field agent.
    """
    try:
        data = store.load()
        aid = _agent(field_agent_id)
        e = engine.log_money(data, agent_id=aid, direction=direction, amount=parse_amount(amount),
                             mode=mode, counterparty=counterparty, category=category, note=note,
                             when=store.now())
        store.save(data)
        out = {"ok": True, "entry_id": e["id"], "logged": f"{fmt(e['amount'])} {e['direction']} by {e['mode']}, "
               f"{e['counterparty']}, {e['category']}", "cash_in_hand_now": fmt(engine.cash_in_hand(data, aid))}
        if e["applied"]:
            out["settled_dues"] = [f"{a['due_id']}: {fmt(a['amount'])}" for a in e["applied"]]
            left = [d for d in data["dues"] if d["id"] in {a["due_id"] for a in e["applied"]}]
            out["still_outstanding_with_party"] = fmt(sum(d["amount"] - d["settled"] for d in left))
        return out
    except Exception as exc:  # noqa: BLE001  (tools must answer, not crash the live session)
        return _err(exc)


def undo_last_entry(field_agent_id: str = "") -> dict:
    """Remove the last entry this field agent logged by voice, for example after a wrong amount."""
    data = store.load()
    e = engine.undo_last(data, _agent(field_agent_id))
    if not e:
        return {"ok": False, "error": "nothing logged by voice yet"}
    store.save(data)
    return {"ok": True, "removed": f"{e['id']} {fmt(e['amount'])} {e['direction']} {e['counterparty']}"}


def money_summary(period: str = "today", field_agent_id: str = "", whole_team: bool = False) -> dict:
    """Totals of money in and money out, by category and by mode, plus cash in hand.

    Args:
      period: "today", "yesterday", "week" or "month".
      field_agent_id: leave empty for the signed-in field agent.
      whole_team: True for a manager asking about all field agents together.
    """
    try:
        data = store.load()
        return {"ok": True, **engine.summary(data, None if whole_team else _agent(field_agent_id),
                                              period, store.today())}
    except Exception as exc:  # noqa: BLE001
        return _err(exc)


def check_payments(field_agent_id: str = "", whole_team: bool = False) -> dict:
    """Check logged money against bank and UPI records: short payments, missing credits, unlogged receipts.

    Args:
      field_agent_id: leave empty for the signed-in field agent.
      whole_team: True for a manager checking everyone.
    """
    data = store.load()
    return {"ok": True, **engine.reconcile(data, None if whole_team else _agent(field_agent_id))}


def whats_due(days: int = 7, field_agent_id: str = "", whole_team: bool = False) -> dict:
    """Money still to collect from customers and still to pay to suppliers, overdue first.

    Args:
      days: look this many days ahead (overdue items are always included).
      field_agent_id: leave empty for the signed-in field agent.
      whole_team: True for a manager asking about the whole business.
    """
    data = store.load()
    return {"ok": True, **engine.dues(data, None if whole_team else _agent(field_agent_id),
                                      int(days), store.today())}


def cash_forecast(days: int = 7) -> dict:
    """Business-level cash position for the next days: bank balance, cash with agents, dues in and out."""
    data = store.load()
    return {"ok": True, **engine.forecast(data, int(days), store.today())}


def team_overview() -> dict:
    """Manager view: each field agent's collections, spends, cash in hand, issues and overdue amounts today."""
    data = store.load()
    return {"ok": True, **engine.team_overview(data, store.today())}


def reset_demo_data() -> dict:
    """Restore the demo ledger to its starting state. Only when the user asks to reset the demo."""
    store.reset()
    return {"ok": True, "reset": True}


ALL_TOOLS = [log_money, undo_last_entry, money_summary, check_payments, whats_due,
             cash_forecast, team_overview, reset_demo_data]
