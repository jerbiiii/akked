/** Formules de l'étude : prix mensuel, commandes incluses, prix par commande au-delà (DT). */
export const PLANS = [
  { name: 'Starter', price: 59, included: 300, extra: 0.2 },
  { name: 'Pro', price: 199, included: 1500, extra: 0.13 },
  { name: 'Business', price: 549, included: 5000, extra: 0.1 },
] as const;

export interface LossInput {
  /** Commandes expédiées par mois */
  orders: number;
  /** Colis retournés par mois */
  returns: number;
  /** Coût total d'un retour (DT) */
  costPerReturn: number;
  /** Part des retours qu'une confirmation éviterait (%) : hypothèse */
  avoidablePct: number;
}

/** Formule la moins chère pour ce volume, dépassement compris. */
export function cheapestPlan(orders: number) {
  return PLANS.map((p) => ({
    name: p.name,
    cost: p.price + Math.max(0, orders - p.included) * p.extra,
  })).reduce((best, p) => (p.cost < best.cost ? p : best));
}

/** Calcule la perte mensuelle, ou renvoie un message si la saisie est impossible. */
export function computeLosses(input: LossInput) {
  const { orders, returns, costPerReturn, avoidablePct } = input;
  if (![orders, returns, costPerReturn, avoidablePct].every((n) => Number.isFinite(n) && n >= 0)) {
    return { error: 'Remplissez les quatre cases avec des nombres positifs.' };
  }
  if (orders === 0) return { error: 'Indiquez au moins une commande par mois.' };
  if (returns > orders) return { error: 'Il ne peut pas y avoir plus de retours que de commandes.' };
  if (avoidablePct > 100) return { error: 'La part évitable ne peut pas dépasser 100 %.' };

  const plan = cheapestPlan(orders);
  const monthlyLoss = returns * costPerReturn;
  const recovered = (monthlyLoss * avoidablePct) / 100;
  return {
    returnRate: (returns / orders) * 100,
    monthlyLoss,
    yearlyLoss: monthlyLoss * 12,
    recovered,
    plan,
    /** Négatif : Akked coûterait plus qu'il ne rapporte */
    net: recovered - plan.cost,
    /** Retours à éviter chaque mois pour rembourser l'abonnement */
    breakEven: costPerReturn > 0 ? Math.ceil(plan.cost / costPerReturn) : null,
  };
}
