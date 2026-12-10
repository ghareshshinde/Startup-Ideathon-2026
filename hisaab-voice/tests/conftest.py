import pytest


@pytest.fixture(autouse=True)
def demo_env(tmp_path, monkeypatch):
    monkeypatch.setenv("HISAAB_DATA", str(tmp_path / "ledger.json"))
    monkeypatch.setenv("HISAAB_TODAY", "2026-12-12")
    monkeypatch.setenv("HISAAB_AGENT", "FA-01")
