from hisaab_voice.masking import contains_pii, mask


def test_masks_identifiers_keeping_last_four():
    text = ("PAN ABCDE1234F, card 4111 1111 1111 1111, Aadhaar 2345 6789 0123, "
            "phone 98765 43210, account 123456789012345, UPI ravi.k@okhdfc, IFSC HDFC0001234")
    out = mask(text)
    for raw in ["ABCDE1234F", "4111 1111 1111 1111", "2345 6789 0123", "98765 43210",
                "123456789012345", "ravi.k@okhdfc", "HDFC0001234"]:
        assert raw not in out
    assert "[PAN ending 234F]" in out
    assert "[CARD ending 1111]" in out
    assert "[UPI ending hdfc]" in out


def test_leaves_amounts_and_names_alone():
    text = "Gupta Kirana paid 12500 by UPI, invoice 2231, total 1,20,000"
    assert mask(text) == text
    assert not contains_pii(text)
