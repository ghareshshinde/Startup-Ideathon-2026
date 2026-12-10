"""Synthetic demo data for a fictional FMCG distributor. No real people or accounts.

Dates are built relative to "today", so the demo always looks current.
The data hides a few problems on purpose, for the demo to find:
  * a retailer who said 8,000 but paid 6,000 by UPI
  * a 4,200 UPI receipt nobody logged
  * a cash deposit that reached the bank 2,000 short
  * an overdue retailer and a supplier payment due in 2 days
"""
from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))


def _ts(today: date, days_ago: int, hh: int, mm: int = 0) -> str:
    d = today - timedelta(days=days_ago)
    return datetime.combine(d, time(hh, mm), IST).isoformat()


def _day(today: date, offset: int) -> str:
    return (today + timedelta(days=offset)).isoformat()


def build(today: date) -> dict:
    R = 100  # paise per rupee
    t = today
    entries = [
        # Ravi, FA-01, today
        dict(id="E0001", agent_id="FA-01", ts=_ts(t, 0, 10, 5), direction="in", amount=12_500 * R,
             mode="upi", counterparty="Gupta Kirana", category="collection", note="Invoice 2231"),
        dict(id="E0002", agent_id="FA-01", ts=_ts(t, 0, 11, 20), direction="in", amount=8_000 * R,
             mode="upi", counterparty="Sharma General Store", category="collection", note="Said paid full"),
        dict(id="E0003", agent_id="FA-01", ts=_ts(t, 0, 12, 10), direction="in", amount=22_000 * R,
             mode="cash", counterparty="Khan Mobile Point", category="collection", note=""),
        dict(id="E0004", agent_id="FA-01", ts=_ts(t, 0, 13, 0), direction="out", amount=350 * R,
             mode="cash", counterparty="Petrol pump", category="fuel", note="Bike"),
        dict(id="E0005", agent_id="FA-01", ts=_ts(t, 0, 13, 40), direction="out", amount=180 * R,
             mode="cash", counterparty="Dhaba", category="food", note="Lunch"),
        dict(id="E0006", agent_id="FA-01", ts=_ts(t, 0, 15, 30), direction="out", amount=20_000 * R,
             mode="cash", counterparty="Branch", category="cash_deposit", note="Deposited at Andheri branch"),
        # Ravi, yesterday
        dict(id="E0007", agent_id="FA-01", ts=_ts(t, 1, 11, 0), direction="in", amount=9_400 * R,
             mode="bank", counterparty="Joshi Provision", category="collection", note="NEFT"),
        dict(id="E0008", agent_id="FA-01", ts=_ts(t, 1, 16, 0), direction="out", amount=300 * R,
             mode="cash", counterparty="Petrol pump", category="fuel", note=""),
        # Meena, FA-02
        dict(id="E0009", agent_id="FA-02", ts=_ts(t, 0, 10, 30), direction="in", amount=15_750 * R,
             mode="upi", counterparty="Patel Medical", category="collection", note=""),
        dict(id="E0010", agent_id="FA-02", ts=_ts(t, 0, 12, 0), direction="out", amount=40_000 * R,
             mode="upi", counterparty="Sunrise FMCG Depot", category="supplier_payment", note="Part payment"),
        dict(id="E0011", agent_id="FA-02", ts=_ts(t, 0, 14, 15), direction="in", amount=6_300 * R,
             mode="cash", counterparty="Lakshmi Stores", category="collection", note=""),
        dict(id="E0012", agent_id="FA-02", ts=_ts(t, 0, 14, 45), direction="out", amount=120 * R,
             mode="cash", counterparty="Auto", category="transport", note=""),
        # Imran, FA-03
        dict(id="E0013", agent_id="FA-03", ts=_ts(t, 0, 11, 10), direction="in", amount=11_000 * R,
             mode="upi", counterparty="New Balaji Stores", category="collection", note="Part of old due"),
        dict(id="E0014", agent_id="FA-03", ts=_ts(t, 0, 16, 0), direction="out", amount=500 * R,
             mode="cash", counterparty="Office", category="other_out", note="Stationery"),
    ]
    for e in entries:
        e.setdefault("applied", [])
        e.setdefault("source", "seed")

    bank_events = [
        dict(id="B001", ts=_ts(t, 0, 10, 6), direction="in", amount=12_500 * R, mode="upi",
             party="GUPTA KIRANA STORES", ref="UPI/412233/ending 7781"),
        dict(id="B002", ts=_ts(t, 0, 11, 22), direction="in", amount=6_000 * R, mode="upi",
             party="SHARMA GEN STORE", ref="UPI/412290/ending 1209"),
        dict(id="B003", ts=_ts(t, 0, 12, 40), direction="in", amount=4_200 * R, mode="upi",
             party="PATEL MED AND GEN", ref="UPI/412311/ending 5530"),
        dict(id="B004", ts=_ts(t, 0, 15, 55), direction="in", amount=18_000 * R, mode="cash_deposit",
             party="CASH DEP ANDHERI E", ref="CDM/88213"),
        dict(id="B005", ts=_ts(t, 1, 11, 30), direction="in", amount=9_400 * R, mode="bank",
             party="JOSHI PROVISION STORE", ref="NEFT/N3381"),
        dict(id="B006", ts=_ts(t, 0, 10, 31), direction="in", amount=15_750 * R, mode="upi",
             party="PATEL MEDICAL", ref="UPI/412250/ending 9012"),
        dict(id="B007", ts=_ts(t, 0, 12, 2), direction="out", amount=40_000 * R, mode="upi",
             party="SUNRISE FMCG DEPOT", ref="UPI/412301/ending 4410"),
        dict(id="B008", ts=_ts(t, 0, 11, 12), direction="in", amount=11_000 * R, mode="upi",
             party="NEW BALAJI", ref="UPI/412281/ending 6620"),
    ]

    dues = [
        dict(id="D01", agent_id="FA-01", counterparty="Sharma General Store", kind="receivable",
             amount=8_000 * R, settled=8_000 * R, due_date=_day(t, 0), note="Invoice 2240"),
        dict(id="D02", agent_id="FA-01", counterparty="Verma Traders", kind="receivable",
             amount=18_500 * R, settled=0, due_date=_day(t, 1), note="Invoice 2252"),
        dict(id="D03", agent_id="FA-01", counterparty="Khan Mobile Point", kind="receivable",
             amount=7_000 * R, settled=0, due_date=_day(t, 3), note="Invoice 2260"),
        dict(id="D04", agent_id="FA-03", counterparty="New Balaji Stores", kind="receivable",
             amount=26_000 * R, settled=11_000 * R, due_date=_day(t, -5), note="Invoice 2198"),
        dict(id="D05", agent_id="FA-02", counterparty="Lakshmi Stores", kind="receivable",
             amount=9_800 * R, settled=0, due_date=_day(t, 2), note="Invoice 2255"),
        dict(id="D06", agent_id="FA-02", counterparty="Sunrise FMCG Depot", kind="payable",
             amount=80_000 * R, settled=40_000 * R, due_date=_day(t, 2), note="Stock bill SB-771"),
        dict(id="D07", agent_id="FA-01", counterparty="Shree Transport", kind="payable",
             amount=9_500 * R, settled=0, due_date=_day(t, 4), note="Freight"),
    ]

    return dict(
        business="Om Sai Distributors (demo data)",
        today=t.isoformat(),
        agents=[
            dict(id="FA-01", name="Ravi", area="Andheri East", opening_cash=1_500 * R),
            dict(id="FA-02", name="Meena", area="Kurla", opening_cash=1_000 * R),
            dict(id="FA-03", name="Imran", area="Ghatkopar", opening_cash=800 * R),
        ],
        opening_bank_balance=0,  # collection account, swept to the main account each night
        entries=entries,
        bank_events=bank_events,
        dues=dues,
        next_id=len(entries) + 1,
    )
