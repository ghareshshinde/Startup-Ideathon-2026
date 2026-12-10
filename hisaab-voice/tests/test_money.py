import pytest

from hisaab_voice.money import fmt, parse_amount


@pytest.mark.parametrize("said,paise", [
    ("12500", 1_250_000), ("12,500", 1_250_000), ("Rs 1,20,000", 12_000_000),
    ("2.5k", 250_000), ("2 lakh", 20_000_000), ("1.5 lac", 15_000_000),
    ("₹350", 35_000), ("5 hazaar", 500_000), (99.5, 9_950), (180, 18_000),
])
def test_parse_amount(said, paise):
    assert parse_amount(said) == paise


@pytest.mark.parametrize("bad", ["", "nothing", "0", -5, True])
def test_parse_amount_rejects(bad):
    with pytest.raises(ValueError):
        parse_amount(bad)


def test_fmt_indian_grouping():
    assert fmt(12_000_000) == "₹1,20,000"
    assert fmt(1_250_050) == "₹12,500.50"
    assert fmt(99_900) == "₹999"
    assert fmt(-400_000) == "-₹4,000"
    assert fmt(1_000_000_000) == "₹1,00,00,000"
