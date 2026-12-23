"""Transcription audio → texte avec Whisper large-v3 via l'API gratuite de Groq."""

from __future__ import annotations

import os

import httpx

GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions"


class TranscriptionError(RuntimeError):
    pass


async def transcribe(audio: bytes, filename: str, content_type: str) -> str:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise TranscriptionError("GROQ_API_KEY manquante (voir apps/voice-ai/.env.example)")

    data = {
        "model": os.getenv("GROQ_STT_MODEL", "whisper-large-v3"),
        "response_format": "json",
        "temperature": "0",
    }
    language = os.getenv("GROQ_STT_LANGUAGE") or "ar"
    if language != "auto":
        data["language"] = language

    async with httpx.AsyncClient(timeout=30) as client:
        res = await client.post(
            GROQ_URL,
            headers={"Authorization": f"Bearer {api_key}"},
            data=data,
            files={"file": (filename, audio, content_type)},
        )
    if res.status_code != 200:
        raise TranscriptionError(f"Groq HTTP {res.status_code} : {res.text[:300]}")
    return res.json().get("text", "").strip()
