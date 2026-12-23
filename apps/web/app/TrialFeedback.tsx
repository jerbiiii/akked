'use client';

import { useState } from 'react';
import { api, Intent, TrialSummary } from '@/lib/api';

const CHOICES: [Intent, string][] = [
  ['confirm', '✅ Confirmer'],
  ['cancel', '❌ Annuler'],
  ['change_address', '📍 Changer l’adresse'],
  ['unclear', '❓ Autre chose'],
];
const LABEL = Object.fromEntries(CHOICES) as Record<Intent, string>;

/** Après une réponse vocale : ce que la personne voulait dire, pour mesurer le taux de réussite. */
export function TrialFeedback({ text, detected }: { text: string; detected: Intent }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<TrialSummary | null>(null);

  async function save(expected: Intent) {
    setBusy(true);
    setError(null);
    try {
      setSummary(await api.addTrial({ text, detected, expected }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (summary) {
    return (
      <div style={{ marginTop: 8 }}>
        <strong>
          Essai noté · réussite : {summary.correct}/{summary.total} ({Math.round((summary.correct / summary.total) * 100)} %)
        </strong>
        <span className="muted"> · actions déclenchées à tort : {summary.wrongActions}</span>
        {summary.errors.length > 0 && (
          <details>
            <summary className="muted">Dernières erreurs</summary>
            <ul className="events">
              {summary.errors.map((e) => (
                <li key={e.id}>
                  <bdi>« {e.text || 'aucune parole'} »</bdi> : compris {LABEL[e.detected]}, voulu {LABEL[e.expected]}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    );
  }

  return (
    <div style={{ marginTop: 8 }}>
      <div className="muted" style={{ marginBottom: 4 }}>Pour mesurer la qualité : que voulait dire la personne ?</div>
      <div className="actions">
        {CHOICES.map(([intent, label]) => (
          <button key={intent} disabled={busy} onClick={() => save(intent)}>{label}</button>
        ))}
      </div>
      {error && <div className="alert error" style={{ marginTop: 6, marginBottom: 0 }}>{error}</div>}
    </div>
  );
}
