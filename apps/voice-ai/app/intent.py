"""Détection de l'intention d'une réponse client en derja, français ou arabe.

Volontairement simple (mots-clés) : fiable, gratuit, explicable.
À enrichir avec les vraies réponses collectées pendant les tests.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Literal

Intent = Literal["confirm", "cancel", "change_address", "unclear"]

# Mots en écriture latine (derja « arabizi » et français), sans accents
CONFIRM_LATIN = {
    "ey", "eyh", "eya", "eyy", "ay", "aye", "ih", "iyeh",
    "behi", "bahi", "mriguel", "mrigel", "sahbi",
    "nconfirmi", "confirmi", "nconfirme", "confirm", "confirme", "confirmer", "confirmee",
    "akked", "nakked", "nakkedha", "d'accord", "daccord", "dacc",
    "oui", "ok", "okay", "okey", "wakha", "yes", "yep", "ouais", "nheb", "nhebha",
}
CANCEL_LATIN = {
    "nbattel", "battel", "battelha", "nbattelha", "tbattel",
    "non", "annule", "annuler", "annulee", "no", "nope", "lala", "lele",
}
# Mots trop courts pour être fiables dans une phrase longue (ex. « le colis »)
WEAK_CANCEL_LATIN = {"le", "la", "lee", "laa"}
ADDRESS_LATIN = {"adresse", "adress", "address", "l'adresse", "nbaddel", "baddel", "blasa", "blasti", "3onwen"}

# Mots en écriture arabe (sans voyelles courtes)
CONFIRM_AR = {"اي", "إي", "ايه", "إيه", "باهي", "نعم", "اكيد", "أكيد", "نأكد", "ناكد", "مريقل", "واخا", "اوكي", "مزيان"}
CANCEL_AR = {"لا", "لالا", "نبطل", "نبطلها", "بطل", "ابطل", "ما نحبش", "مانحبش"}
ADDRESS_AR = {"عنوان", "العنوان", "نبدل", "بدل", "البلاصة", "بلاصة"}

ARABIC_DIACRITICS = re.compile(r"[ً-ْٰـ]")  # voyelles courtes + tatweel


@dataclass
class IntentResult:
    intent: Intent
    confidence: float


def normalize(text: str) -> str:
    text = ARABIC_DIACRITICS.sub("", text.lower().strip())
    # Retire les accents latins (é → e) sans toucher aux lettres arabes
    decomposed = unicodedata.normalize("NFKD", text)
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def tokenize(text: str) -> list[str]:
    return re.findall(r"[\w']+", normalize(text))


def detect_intent(text: str) -> IntentResult:
    tokens = tokenize(text)
    if not tokens:
        return IntentResult("unclear", 0.0)

    joined = " ".join(tokens)
    token_set = set(tokens)
    short_answer = len(tokens) <= 3

    wants_address = bool(token_set & (ADDRESS_LATIN | ADDRESS_AR)) or "adress" in joined
    confirm_hits = len(token_set & (CONFIRM_LATIN | CONFIRM_AR))
    cancel_hits = len(token_set & (CANCEL_LATIN | CANCEL_AR))
    cancel_hits += sum(1 for phrase in CANCEL_AR if " " in phrase and phrase in joined)
    if short_answer:
        cancel_hits += len(token_set & WEAK_CANCEL_LATIN)

    # Le changement d'adresse prime : « ey ama nbaddel l'adresse »
    if wants_address:
        return IntentResult("change_address", 0.85)
    if confirm_hits and not cancel_hits:
        return IntentResult("confirm", 0.95 if short_answer else 0.8)
    if cancel_hits and not confirm_hits:
        return IntentResult("cancel", 0.95 if short_answer else 0.8)
    return IntentResult("unclear", 0.3 if (confirm_hits or cancel_hits) else 0.0)
