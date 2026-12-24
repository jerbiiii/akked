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
CONFIRM_AR = {"ايوه", "ايوا", "باهي", "بهي", "نعم", "اكيد", "ناكد", "ناكدها", "اكد", "مريقل", "واخا", "اوكي", "اوكيه", "مزيان", "موافق", "تمام", "وي"}
# إيه / إييه, puis كونفيرمي et ses variantes (« nconfirmi » écrit par Whisper)
CONFIRM_AR_PATTERN = re.compile(r"اي+ه?|ا?ناكد(ها|و)?|ن?كو?نفي?رمي?(ها)?|ا?بعث(ي?ها|ي?هو|و)?لي")
# « nconfirmi » coupé en deux par Whisper : « كون فرمي »
SPLIT_CONFIRMI_PATTERN = re.compile(r"ن?كو?نفي?رمي?(ها)?")
CANCEL_AR = {"لا", "لالا", "نبطل", "نبطلها", "بطل", "بطلها", "ابطل", "نلغي", "نلغيها", "الغي", "الغيها", "نون"}
# ما نحبش / مانحبهاش, انبطل
CANCEL_AR_PATTERN = re.compile(r"(ما)?نحب(ها|و)?ش|ا?نبطل(ها|و)?")
ADDRESS_AR = {"عنوان", "العنوان", "عنواني", "نبدل", "نبدلها", "بدل", "البلاصة", "بلاصة", "لادريس", "لادريسة", "الادريسة"}
ADDRESS_AR_PATTERN = re.compile(r"ا?نبدل(ها|و)?")
# « mouch behi » ne doit jamais confirmer : dans le doute, on redemande
NEGATION = {"mouch", "moch", "mech", "manich", "موش", "مش", "مانيش"}
# « ما نكونفيرمي(ش) » : Whisper peut perdre le « ch » final, donc « ma » bloque la confirmation
MA = {"ما", "ma"}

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

    wants_address = bool(token_set & (ADDRESS_LATIN | ADDRESS_AR)) or any(ADDRESS_AR_PATTERN.fullmatch(t) for t in token_set) or "adress" in joined
    confirm_hits = len(token_set & (CONFIRM_LATIN | CONFIRM_AR))
    cancel_hits = len(token_set & (CANCEL_LATIN | CANCEL_AR))
    confirm_hits += sum(1 for t in token_set if CONFIRM_AR_PATTERN.fullmatch(t))
    confirm_hits += sum(1 for a, b in zip(tokens, tokens[1:]) if SPLIT_CONFIRMI_PATTERN.fullmatch(a + b))
    cancel_hits += sum(1 for t in token_set if CANCEL_AR_PATTERN.fullmatch(t))
    if short_answer:
        cancel_hits += len(token_set & WEAK_CANCEL_LATIN)

    # Le changement d'adresse prime : « ey ama nbaddel l'adresse »
    if wants_address:
        return IntentResult("change_address", 0.85)
    if token_set & NEGATION:
        return IntentResult("unclear", 0.3)
    if confirm_hits and not cancel_hits and token_set & MA:
        return IntentResult("unclear", 0.3)
    if confirm_hits and not cancel_hits:
        return IntentResult("confirm", 0.95 if short_answer else 0.8)
    if cancel_hits and not confirm_hits:
        return IntentResult("cancel", 0.95 if short_answer else 0.8)
    return IntentResult("unclear", 0.3 if (confirm_hits or cancel_hits) else 0.0)
