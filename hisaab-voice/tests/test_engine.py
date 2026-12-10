from datetime import date, datetime, timedelta, timezone

import pytest

from hisaab_voice import engine, seed

IST = timezone(timedelta(hours=5, minutes=30))
TODAY = date(2026, 12, 12)


@pytest.fixture
def data():
    return seed.build(TODAY)


def at(h, m=0):
    return datetime(2026, 12, 12, h, m, tzinfo=IST)


def test_cash_in_hand(data):
    # 1500 opening + 22000 cash in - 350 - 180 - 20000 deposit - 300 yesterday
    assert engine.cash_in_hand(data, "FA-01") == 267_000


def test_summary_today(data):
    s = engine.summary(data, "FA-01", "today", TODAY)
    assert s["money_in"] == "₹42,500"
    assert s["money_out"] == "₹20,530"
    assert s["net"] == "₹21,970"
    assert s["cash_in_hand_now"] == "₹2,670"


def test_reconcile_finds_seeded_problems(data):
    r = engine.reconcile(data)
    gaps = {m["entry"].split(" ₹")[0]: m["gap"] for m in r["amount_mismatch"]}
    assert gaps == {"Sharma General Store": "₹2,000", "Branch": "₹2,000"}
    assert [u["bank_party"] for u in r["in_bank_but_not_logged"]] == ["PATEL MED AND GEN"]
    assert r["logged_but_not_in_bank"] == []
    assert r["matched"] == 5


def test_reconcile_for_one_agent_scopes_unlogged(data):
    r = engine.reconcile(data, "FA-03")
    assert r["amount_mismatch"] == []
    assert r["in_bank_but_not_logged"] == []


def test_log_collection_settles_oldest_due(data):
    e = engine.log_money(data, agent_id="FA-01", direction="in", amount=1_000_000, mode="cash",
                         counterparty="Verma Traders", category="collection", note="", when=at(17))
    assert e["applied"] == [{"due_id": "D02", "amount": 1_000_000}]
    d02 = next(d for d in data["dues"] if d["id"] == "D02")
    assert d02["amount"] - d02["settled"] == 850_000
    assert engine.cash_in_hand(data, "FA-01") == 267_000 + 1_000_000


def test_undo_restores_dues_and_cash(data):
    engine.log_money(data, agent_id="FA-01", direction="in", amount=1_000_000, mode="cash",
                     counterparty="Verma Traders", category="collection", note="", when=at(17))
    removed = engine.undo_last(data, "FA-01")
    assert removed["counterparty"] == "Verma Traders"
    assert next(d for d in data["dues"] if d["id"] == "D02")["settled"] == 0
    assert engine.cash_in_hand(data, "FA-01") == 267_000
    assert engine.undo_last(data, "FA-01") is None  # seed entries are not undoable


def test_log_money_masks_note_and_validates(data):
    e = engine.log_money(data, agent_id="FA-02", direction="out", amount=50_000, mode="upi",
                         counterparty="Shree Transport", category="supplier_payment",
                         note="paid to acct 123456789012", when=at(18))
    assert "123456789012" not in e["note"]
    with pytest.raises(ValueError):
        engine.log_money(data, agent_id="FA-02", direction="in", amount=100, mode="upi",
                         counterparty="X", category="fuel", note="", when=at(18))
    with pytest.raises(ValueError):
        engine.log_money(data, agent_id="FA-09", direction="in", amount=100, mode="upi",
                         counterparty="X", category="collection", note="", when=at(18))


def test_dues_overdue_first(data):
    d = engine.dues(data, None, 7, TODAY)
    assert d["to_collect"][0]["party"] == "New Balaji Stores"
    assert d["to_collect"][0]["status"] == "overdue by 5 days"
    assert d["to_collect"][0]["outstanding"] == "₹15,000"
    assert d["total_to_pay"] == "₹49,500"


def test_forecast_flags_shortfall_if_nothing_collected(data):
    f = engine.forecast(data, 7, TODAY)
    assert f["bank_balance_now"] == "₹36,850"
    assert f["shortfall_if_no_collections"] == "2026-12-16"


def test_team_overview(data):
    t = engine.team_overview(data, TODAY)
    ravi = t["agents"][0]
    assert ravi["collected_today"] == "₹42,500"
    assert ravi["issues"] == 2
    imran = t["agents"][2]
    assert imran["overdue_to_collect"] == "₹15,000"
