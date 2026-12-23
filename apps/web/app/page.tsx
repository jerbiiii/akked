'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { api, Order, OrderStatus, session, Stats } from '@/lib/api';
import { Login } from './Login';
import { LossCalculator } from './LossCalculator';
import { Simulator } from './Simulator';

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'En attente',
  WA_SENT: 'WhatsApp envoyé',
  REMINDED: 'Relancé',
  CALLING: 'Appel en cours',
  CONFIRMED: 'Confirmée',
  CANCELLED: 'Annulée',
  ADDRESS_CHANGE: 'Nouvelle adresse',
  NO_ANSWER: 'Sans réponse',
};

const EMPTY_FORM = { customerName: '', phone: '', address: '', product: '', amount: '', sendNow: true };
const REFRESH_MS = 3000;

/** Affiche la connexion ou le tableau de bord. */
export default function Page() {
  const [state, setState] = useState<'loading' | 'login' | 'expired' | 'open'>('loading');

  useEffect(() => {
    session.onEnd(() => setState('expired'));
    setState(session.active() ? 'open' : 'login');
  }, []);

  function logout() {
    session.end();
    setState('login');
  }

  if (state === 'loading') return null;
  if (state === 'open') return <Dashboard onLogout={logout} />;
  return <Login expired={state === 'expired'} onDone={() => setState('open')} />;
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [simFor, setSimFor] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [o, s] = await Promise.all([api.orders(), api.stats()]);
      setOrders(o);
      setStats(s);
    } catch (e) {
      setError(`API injoignable : ${(e as Error).message}`);
    }
  }, []);

  // Rafraîchissement en direct : le vendeur voit le statut changer pendant la démo
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  async function run(key: string, action: () => Promise<unknown>, success?: string) {
    setBusy(key);
    setError(null);
    setInfo(null);
    try {
      await action();
      if (success) setInfo(success);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await run('create', async () => {
      const res = await api.create({ ...form, amount: Number(form.amount.replace(',', '.')) });
      setForm(EMPTY_FORM);
      setInfo(
        res.warning
          ? `Commande créée. WhatsApp non envoyé (${res.warning}) : utilisez 🧪 Simuler pour la démo.`
          : form.sendNow ? 'Commande créée, message WhatsApp envoyé.' : 'Commande créée.',
      );
    });
  }

  function removeOrder(o: Order) {
    const question = `Supprimer définitivement la commande de ${o.customerName || 'ce client'} (${o.product}) et tous ses échanges ?`;
    if (window.confirm(question)) run(`remove-${o.id}`, () => api.remove(o.id), 'Commande supprimée.');
  }

  async function importFile(file: File) {
    const csv = await file.text();
    await run('import', async () => {
      const res = await api.importCsv(csv);
      setInfo(`${res.created} commande(s) importée(s)${res.errors.length ? ` · ${res.errors.length} erreur(s) : ${res.errors.join(' ; ')}` : ''}`);
    });
  }

  return (
    <main>
      <header className="top">
        <div>
          <h1>Akked</h1>
          <div className="muted">Confirmation automatique des commandes · WhatsApp + appel vocal en derja</div>
        </div>
        <div className="muted">
          Mise à jour toutes les {REFRESH_MS / 1000} s <button onClick={onLogout}>Se déconnecter</button>
        </div>
      </header>

      {error && <div className="alert error">{error}</div>}
      {info && <div className="alert info">{info}</div>}

      <section className="stats">
        <div className="card stat">
          <div className="muted">Commandes</div>
          <div className="value">{stats?.total ?? '–'}</div>
        </div>
        <div className="card stat">
          <div className="muted">Confirmées</div>
          <div className="value">{stats?.confirmed ?? '–'}</div>
        </div>
        <div className="card stat">
          <div className="muted">Annulées avant envoi</div>
          <div className="value">{stats?.cancelled ?? '–'}</div>
        </div>
        <div className="card stat">
          <div className="muted">Taux de confirmation</div>
          <div className="value">{stats ? `${stats.confirmationRate} %` : '–'}</div>
        </div>
        <div className="card stat highlight">
          <div className="muted">DT économisés (colis refusés évités)</div>
          <div className="value">{stats ? `${stats.savedDt} DT` : '–'}</div>
        </div>
      </section>

      <LossCalculator />

      <div className="grid-2">
        <section className="card">
          <h2>Nouvelle commande</h2>
          <form onSubmit={submit}>
            <label>
              Client
              <input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} placeholder="Sami" required />
            </label>
            <label>
              Téléphone
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="98 123 456" inputMode="tel" required />
            </label>
            <label>
              Adresse
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Rue de Marseille, Tunis" required />
            </label>
            <label>
              Produit
              <input value={form.product} onChange={(e) => setForm({ ...form, product: e.target.value })} placeholder="Sac en cuir noir" required />
            </label>
            <label>
              Montant (DT)
              <input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="89" inputMode="decimal" required />
            </label>
            <label className="check">
              <input type="checkbox" checked={form.sendNow} onChange={(e) => setForm({ ...form, sendNow: e.target.checked })} />
              Envoyer le WhatsApp tout de suite
            </label>
            <button className="primary" disabled={busy === 'create'}>
              {busy === 'create' ? 'Envoi…' : 'Créer la commande'}
            </button>
          </form>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '16px 0' }} />
          <label>
            Importer un CSV (client;telephone;adresse;produit;montant)
            <input type="file" accept=".csv,text/csv" disabled={busy === 'import'} onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
          </label>
        </section>

        <section className="card">
          <h2>Commandes</h2>
          {orders.length === 0 ? (
            <p className="muted">Aucune commande pour le moment.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Commande</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <Fragment key={o.id}>
                  <tr>
                    <td>
                      <strong>{o.customerName || '—'}</strong>
                      <div className="muted">+{o.phone}</div>
                      <div className="muted">{o.address}</div>
                      {o.newAddress && <div style={{ color: 'var(--warn)', fontSize: 13 }}>📍 {o.newAddress}</div>}
                    </td>
                    <td>
                      {o.product}
                      <div className="muted">{o.amount} DT</div>
                    </td>
                    <td>
                      <span className={`badge ${o.status}`}>{STATUS_LABEL[o.status]}</span>
                      <ul className="events">
                        {o.events.slice(0, 3).map((ev) => (
                          <li key={ev.id}>
                            {ev.direction === 'IN' ? '←' : '→'} {ev.channel === 'VOICE' ? '📞' : '💬'} {ev.content}
                            {ev.status ? ` (${ev.status})` : ''}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td>
                      <div className="actions">
                        <button disabled={busy === `start-${o.id}`} onClick={() => run(`start-${o.id}`, () => api.start(o.id), 'Message WhatsApp envoyé.')}>
                          💬 WhatsApp
                        </button>
                        <button disabled={busy === `call-${o.id}`} onClick={() => run(`call-${o.id}`, () => api.call(o.id), 'Appel lancé : le téléphone va sonner.')}>
                          📞 Appeler
                        </button>
                        <button onClick={() => setSimFor(simFor === o.id ? null : o.id)}>
                          🧪 {simFor === o.id ? 'Fermer' : 'Simuler'}
                        </button>
                        <button disabled={busy === `remove-${o.id}`} onClick={() => removeOrder(o)}>
                          🗑 Supprimer
                        </button>
                      </div>
                    </td>
                  </tr>
                  {simFor === o.id && (
                    <tr>
                      <td colSpan={4}>
                        <Simulator order={o} onDone={refresh} />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </main>
  );
}
