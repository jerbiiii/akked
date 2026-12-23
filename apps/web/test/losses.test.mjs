import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cheapestPlan, computeLosses } from '../lib/losses.ts';

const base = { orders: 300, returns: 45, costPerReturn: 15, avoidablePct: 30 };

test('cas type : 300 commandes, 45 retours', () => {
  const r = computeLosses(base);
  assert.equal(r.returnRate, 15);
  assert.equal(r.monthlyLoss, 675);
  assert.equal(r.yearlyLoss, 8100);
  assert.equal(r.recovered, 202.5);
  assert.equal(r.net, 143.5);
  assert.equal(r.breakEven, 4);
});

test('petit vendeur : le gain net peut être négatif', () => {
  assert.equal(computeLosses({ ...base, orders: 50, returns: 5 }).net, 22.5 - 59);
});

test('choisit la formule la moins chère, dépassement compris', () => {
  assert.deepEqual(cheapestPlan(300), { name: 'Starter', cost: 59 });
  assert.deepEqual(cheapestPlan(500), { name: 'Starter', cost: 99 });
  assert.equal(cheapestPlan(1500).name, 'Pro');
  assert.equal(cheapestPlan(5000).name, 'Business');
});

test('refuse les saisies impossibles', () => {
  for (const bad of [{ orders: NaN }, { orders: 0 }, { returns: 301 }, { avoidablePct: 101 }, { costPerReturn: -1 }]) {
    assert.ok(computeLosses({ ...base, ...bad }).error, JSON.stringify(bad));
  }
});

test('coût de retour nul : pas de seuil de rentabilité', () => {
  assert.equal(computeLosses({ ...base, costPerReturn: 0 }).breakEven, null);
});
