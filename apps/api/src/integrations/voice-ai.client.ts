import { Injectable } from '@nestjs/common';
import { env } from '../config';
import { detectIntent, Intent } from '../voice/intent';

export type { Intent };

export interface Understanding {
  text: string;
  intent: Intent;
  confidence: number;
}

const GROQ_STT_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';

/**
 * Compréhension des réponses clients.
 * - Par défaut (cloud gratuit) : intégré à l'API → Groq Whisper + mots-clés en TypeScript.
 * - Si VOICE_AI_URL est renseignée : délègue au service Python apps/voice-ai (expérimentations).
 */
@Injectable()
export class VoiceAiClient {
  private get remoteUrl() {
    return env.opt('VOICE_AI_URL');
  }

  async understand(audio: Buffer, fileName: string, mimeType: string): Promise<Understanding> {
    if (this.remoteUrl) return this.postAudio<Understanding>('/understand', audio, fileName, mimeType);
    const text = await this.groqTranscribe(audio, fileName, mimeType);
    return { text, ...detectIntent(text) };
  }

  async transcribe(audio: Buffer, fileName: string, mimeType: string): Promise<string> {
    if (this.remoteUrl) return (await this.postAudio<{ text: string }>('/transcribe', audio, fileName, mimeType)).text;
    return this.groqTranscribe(audio, fileName, mimeType);
  }

  async classify(text: string): Promise<Understanding> {
    if (this.remoteUrl) {
      const res = await fetch(`${this.remoteUrl}/intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error(`Service vocal : HTTP ${res.status}`);
      return (await res.json()) as Understanding;
    }
    return { text, ...detectIntent(text) };
  }

  private audioForm(audio: Buffer, fileName: string, mimeType: string) {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(audio)], { type: mimeType }), fileName);
    return form;
  }

  private async postAudio<T>(path: string, audio: Buffer, fileName: string, mimeType: string): Promise<T> {
    const res = await fetch(`${this.remoteUrl}${path}`, { method: 'POST', body: this.audioForm(audio, fileName, mimeType) });
    if (!res.ok) throw new Error(`Service vocal : HTTP ${res.status} ${await res.text()}`);
    return (await res.json()) as T;
  }

  /** Whisper large-v3 via l'offre gratuite de Groq. */
  private async groqTranscribe(audio: Buffer, fileName: string, mimeType: string): Promise<string> {
    const form = this.audioForm(audio, fileName, mimeType);
    form.append('model', env.get('GROQ_STT_MODEL', 'whisper-large-v3'));
    form.append('response_format', 'json');
    form.append('temperature', '0');
    // Sans langue imposée, Whisper prend « eyh behi » pour du portugais
    const language = env.get('GROQ_STT_LANGUAGE', 'ar');
    if (language !== 'auto') form.append('language', language);

    const res = await fetch(GROQ_STT_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.get('GROQ_API_KEY')}` },
      body: form,
    });
    if (!res.ok) throw new Error(`Groq : HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
    return (((await res.json()) as { text?: string }).text ?? '').trim();
  }
}
