from hisaab_voice import tools


def test_voice_flow_log_then_undo():
    r = tools.log_money("in", "18.5k", "upi", "Verma Traders", "collection", note="Invoice 2252")
    assert r["ok"] and r["logged"].startswith("₹18,500 in by upi")
    assert r["still_outstanding_with_party"] == "₹0"
    s = tools.money_summary("today")
    assert s["money_in"] == "₹61,000"
    u = tools.undo_last_entry()
    assert u["ok"]
    assert tools.money_summary("today")["money_in"] == "₹42,500"


def test_bad_input_returns_error_not_exception():
    r = tools.log_money("sideways", "100", "upi", "X", "collection")
    assert r["ok"] is False and "direction" in r["error"]


def test_manager_tools():
    assert tools.team_overview()["agents"][1]["agent"].startswith("Meena")
    assert tools.check_payments(whole_team=True)["matched"] == 5
    assert tools.cash_forecast(7)["shortfall_if_no_collections"] == "2026-12-16"


def test_agent_loads():
    from hisaab_voice.agent import root_agent
    assert root_agent.name == "hisaab_voice"
    assert len(root_agent.tools) == len(tools.ALL_TOOLS)


def test_model_callback_masks_text_turns():
    from google.genai import types
    from google.adk.models import LlmRequest
    from hisaab_voice.agent import _mask_text_turns

    req = LlmRequest(contents=[types.Content(role="user", parts=[
        types.Part(text="Patel paid from account 123456789012, PAN ABCDE1234F")])])
    assert _mask_text_turns(None, req) is None
    text = req.contents[0].parts[0].text
    assert "123456789012" not in text and "ABCDE1234F" not in text
