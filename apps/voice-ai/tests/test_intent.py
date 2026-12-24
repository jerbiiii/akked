import pytest

from app.intent import detect_intent


@pytest.mark.parametrize(
    "text, expected",
    [
        ("ey", "confirm"),
        ("Eyh behi", "confirm"),
        ("Oui je confirme", "confirm"),
        ("ey nconfirmi el commande", "confirm"),
        ("باهي", "confirm"),
        ("إيه نعم", "confirm"),
        ("le", "cancel"),
        ("Non merci", "cancel"),
        ("nbattel", "cancel"),
        ("لا", "cancel"),
        ("ma nhebech, nbattelha", "cancel"),
        ("ey ama nbaddel l'adresse", "change_address"),
        ("Je veux changer l'adresse", "change_address"),
        ("نبدل العنوان", "change_address"),
        ("إيه، باهي.", "confirm"),
        ("إييه", "confirm"),
        ("أيوا", "confirm"),
        ("نأكّد", "confirm"),
        ("إيه نكونفيرمي", "confirm"),
        ("كنفرمي", "confirm"),
        ("وي، كونفيرمي", "confirm"),
        ("لا، نبطّل", "cancel"),
        ("نبطلها", "cancel"),
        ("ما نحبش", "cancel"),
        ("مانحبهاش", "cancel"),
        ("نبدّل العنوان", "change_address"),
        ("موش باهي", "unclear"),
        ("mouch behi", "unclear"),
        ("ما نكونفيرميش", "unclear"),
        ("Amém.", "unclear"),
        ("شكرا", "unclear"),
        ("انبطل", "cancel"),
        ("انأكد", "confirm"),
        ("انبدل", "change_address"),
        ("ابعثهالي", "confirm"),
        ("ما تبعثهاليش", "unclear"),
        ("نهيّن، كون فرمي.", "confirm"),
        ("ما كون فرمي", "unclear"),
        ("ما نكونفيرمي", "unclear"),
        ("chkoun enti ?", "unclear"),
        ("", "unclear"),
    ],
)
def test_detect_intent(text, expected):
    assert detect_intent(text).intent == expected


def test_le_in_long_sentence_is_not_cancel():
    # « le » dans une phrase française ne doit pas annuler la commande
    assert detect_intent("je confirme le colis").intent == "confirm"
