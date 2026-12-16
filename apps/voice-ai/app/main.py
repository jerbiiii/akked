"""Service vocal Akked : transcription (Groq Whisper) + intention (mots-clés)."""

from __future__ import annotations

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel

from .intent import detect_intent
from .transcribe import TranscriptionError, transcribe

load_dotenv()

app = FastAPI(title="Akked voice-ai", version="0.1.0")

MAX_AUDIO_BYTES = 10 * 1024 * 1024  # 10 Mo


class TextIn(BaseModel):
    text: str


class Understanding(BaseModel):
    text: str
    intent: str
    confidence: float


async def _read_audio(file: UploadFile) -> bytes:
    audio = await file.read()
    if not audio:
        raise HTTPException(400, "Fichier audio vide")
    if len(audio) > MAX_AUDIO_BYTES:
        raise HTTPException(413, "Fichier audio trop lourd")
    return audio


async def _transcribe(file: UploadFile) -> str:
    audio = await _read_audio(file)
    try:
        return await transcribe(audio, file.filename or "audio.ogg", file.content_type or "audio/ogg")
    except TranscriptionError as exc:
        raise HTTPException(502, str(exc)) from exc


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/intent", response_model=Understanding)
def intent(body: TextIn) -> Understanding:
    result = detect_intent(body.text)
    return Understanding(text=body.text, intent=result.intent, confidence=result.confidence)


@app.post("/transcribe")
async def transcribe_route(file: UploadFile = File(...)) -> dict:
    return {"text": await _transcribe(file)}


@app.post("/understand", response_model=Understanding)
async def understand(file: UploadFile = File(...)) -> Understanding:
    text = await _transcribe(file)
    result = detect_intent(text)
    return Understanding(text=text, intent=result.intent, confidence=result.confidence)
