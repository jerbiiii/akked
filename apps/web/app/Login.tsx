'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

export function Login({ onDone, expired }: { onDone: () => void; expired: boolean }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.login(password);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <section className="card">
        <h1>Akked</h1>
        <p className="muted">Connectez-vous pour voir vos commandes.</p>
        {expired && !error && <div className="alert info">Session terminée : reconnectez-vous.</div>}
        {error && <div className="alert error" role="alert">{error}</div>}
        <form onSubmit={submit}>
          <label>
            Mot de passe
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? 'Connexion…' : 'Se connecter'}
          </button>
          {busy && <div className="muted">La première connexion peut prendre une minute si le serveur était en veille.</div>}
        </form>
      </section>
    </main>
  );
}
