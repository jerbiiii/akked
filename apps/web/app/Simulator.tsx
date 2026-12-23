'use client';

import { useRef, useState } from 'react';
import { api, Order, SimulationResult } from '@/lib/api';
import { TrialFeedback } from './TrialFeedback';

const INTENT_LABEL: Record<SimulationResult['intent'], string> = {
  confirm: '✅ Confirmation',
  cancel: '❌ Annulation',
  change_address: '📍 Changement d’adresse',
  unclear: '❓ Pas compris',
};

const STOP_DELAY_MS = 400;

/**
 * Simulateur de démo gratuit : le vendeur joue le client, par texte, bouton
 * ou à la voix (micro du navigateur), sans WhatsApp ni Twilio.
 */
export function Simulator({ order, onDone }: { order: Order; onDone: () => void }) {
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Numéro de la réponse vocale à noter ; null pour un texte ou une adresse dictée. */
  const [trial, setTrial] = useState<number | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  const waitingAddress = order.status === 'ADDRESS_CHANGE' && !order.newAddress;

  async function send(action: () => Promise<SimulationResult>, isVoiceAnswer = false) {
    setBusy(true);
    setError(null);
    try {
      setResult(await action());
      setTrial(isVoiceAnswer ? Date.now() : null);
      setText('');
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, noiseSuppression: true, echoCancellation: true, autoGainControl: true },
      });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const audio = new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' });
        send(() => api.simulateVoice(order.id, audio), !waitingAddress);
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setError('Micro inaccessible : autorisez le micro dans le navigateur.');
    }
  }

  function stopRecording() {
    setRecording(false);
    setBusy(true);
    // Petite marge : on coupe souvent la fin du dernier mot
    setTimeout(() => recorder.current?.stop(), STOP_DELAY_MS);
  }

  return (
    <div className="simulator">
      <div className="muted" style={{ marginBottom: 6 }}>
        🧪 {waitingAddress ? 'Le client donne sa nouvelle adresse :' : 'Répondez comme le client :'}
      </div>

      {!waitingAddress && (
        <div className="actions" style={{ marginBottom: 6 }}>
          <button disabled={busy} onClick={() => send(() => api.simulateText(order.id, 'ey nconfirmi'))}>✅ Nconfirmi</button>
          <button disabled={busy} onClick={() => send(() => api.simulateText(order.id, 'le nbattel'))}>❌ Nbattel</button>
          <button disabled={busy} onClick={() => send(() => api.simulateText(order.id, "nbaddel l'adresse"))}>📍 Adresse</button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) send(() => api.simulateText(order.id, text.trim()));
        }}
        style={{ display: 'flex', gap: 6 }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={waitingAddress ? 'Rue Habib Bourguiba, Sousse' : 'ex. « eyh behi » ou « le »'}
          style={{ flex: 1 }}
        />
        <button disabled={busy || !text.trim()}>Envoyer</button>
      </form>

      <div style={{ marginTop: 6 }}>
        {!waitingAddress && (
          <div className="muted" style={{ marginBottom: 6 }}>
            À la voix, dites par exemple : <bdi lang="ar">« إيه، نأكّد »</bdi> · <bdi lang="ar">« لا، نبطّل »</bdi> · <bdi lang="ar">« نبدّل العنوان »</bdi>
          </div>
        )}
        {recording ? (
          <button className="recording" onClick={stopRecording}>⏹ Arrêter et analyser</button>
        ) : (
          <button disabled={busy} onClick={startRecording}>🎤 Répondre à la voix (derja)</button>
        )}
      </div>

      {busy && <div className="muted" style={{ marginTop: 6 }}>Analyse…</div>}
      {error && <div className="alert error" style={{ marginTop: 6, marginBottom: 0 }}>{error}</div>}
      {result && (
        <div className="result">
          <div>{result.text ? `« ${result.text} »` : 'Aucune parole entendue : rapprochez-vous du micro.'}</div>
          <strong>{INTENT_LABEL[result.intent]}</strong>
          <span className="muted"> · confiance {Math.round(result.confidence * 100)} %</span>
          {trial && <TrialFeedback key={trial} text={result.text} detected={result.intent} />}
        </div>
      )}
    </div>
  );
}
