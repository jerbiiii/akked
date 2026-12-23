'use client';

import { useState } from 'react';
import { computeLosses } from '@/lib/losses';

const FIELDS = [
  { key: 'orders', label: 'Commandes expédiées par mois' },
  { key: 'returns', label: 'Colis retournés par mois' },
  { key: 'costPerReturn', label: "Coût d'un retour (DT)" },
  { key: 'avoidablePct', label: 'Retours évitables (%), hypothèse' },
] as const;

const DEFAULTS = { orders: '300', returns: '45', costPerReturn: '15', avoidablePct: '30' };

const format = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const dt = (n: number) => `${format.format(n)} DT`;

/** Accepte « 1 500 » et « 12,5 » ; une case vide n'est pas un zéro. */
function parse(text: string) {
  const clean = text.replace(/\s/g, '').replace(',', '.');
  return clean === '' ? NaN : Number(clean);
}

/** Outil de vente : montre au vendeur ce que ses retours lui coûtent. */
export function LossCalculator() {
  const [form, setForm] = useState(DEFAULTS);
  const result = computeLosses({
    orders: parse(form.orders),
    returns: parse(form.returns),
    costPerReturn: parse(form.costPerReturn),
    avoidablePct: parse(form.avoidablePct),
  });

  return (
    <details className="card calculator">
      <summary>💸 Calculateur de pertes</summary>
      <div className="calculator-fields">
        {FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <input inputMode="decimal" value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
          </label>
        ))}
      </div>

      {'error' in result ? (
        <div className="alert error" role="alert">{result.error}</div>
      ) : (
        <div aria-live="polite">
          <div className="stats">
            <div className="stat">
              <div className="muted">Perdus chaque mois</div>
              <div className="value loss">{dt(result.monthlyLoss)}</div>
              <div className="muted">{format.format(result.returnRate)} % des colis reviennent</div>
            </div>
            <div className="stat">
              <div className="muted">Perdus chaque année</div>
              <div className="value loss">{dt(result.yearlyLoss)}</div>
            </div>
            <div className="stat">
              <div className="muted">Récupérables chaque mois</div>
              <div className="value">{dt(result.recovered)}</div>
              <div className="muted">estimation, avant abonnement</div>
            </div>
            <div className="stat">
              <div className="muted">{result.net >= 0 ? 'Gain net par mois' : 'Akked coûterait en plus'}</div>
              <div className={`value ${result.net >= 0 ? 'gain' : 'loss'}`}>{dt(Math.abs(result.net))}</div>
              <div className="muted">après {result.plan.name} à {dt(result.plan.cost)}/mois</div>
            </div>
          </div>
          <p className="muted">
            {result.breakEven !== null && `L'abonnement est remboursé à partir de ${format.format(result.breakEven)} retour${result.breakEven > 1 ? 's' : ''} évité${result.breakEven > 1 ? 's' : ''} par mois. `}
            La part évitable est une hypothèse : l'essai gratuit donne le vrai chiffre.
          </p>
        </div>
      )}
    </details>
  );
}
