/**
 * Détection de l'intention (derja, français, arabe) — portage TypeScript de
 * apps/voice-ai/app/intent.py, pour que l'API fonctionne seule dans le cloud gratuit
 * (un seul service à héberger). Garder les deux listes synchronisées.
 */
export type Intent = 'confirm' | 'cancel' | 'change_address' | 'unclear';

export interface IntentResult {
  intent: Intent;
  confidence: number;
}

const CONFIRM_LATIN = new Set([
  'ey', 'eyh', 'eya', 'eyy', 'ay', 'aye', 'ih', 'iyeh',
  'behi', 'bahi', 'mriguel', 'mrigel', 'sahbi',
  'nconfirmi', 'confirmi', 'nconfirme', 'confirm', 'confirme', 'confirmer', 'confirmee',
  'akked', 'nakked', 'nakkedha', "d'accord", 'daccord', 'dacc',
  'oui', 'ok', 'okay', 'okey', 'wakha', 'yes', 'yep', 'ouais', 'nheb', 'nhebha',
]);
const CANCEL_LATIN = new Set([
  'nbattel', 'battel', 'battelha', 'nbattelha', 'tbattel',
  'non', 'annule', 'annuler', 'annulee', 'no', 'nope', 'lala', 'lele',
]);
/** Trop courts pour être fiables dans une phrase longue (ex. « le colis »). */
const WEAK_CANCEL_LATIN = new Set(['le', 'la', 'lee', 'laa']);
const ADDRESS_LATIN = new Set(['adresse', 'adress', 'address', "l'adresse", 'nbaddel', 'baddel', 'blasa', 'blasti', '3onwen']);

// Écriture arabe, déjà normalisée (sans hamza ni voyelles courtes)
const CONFIRM_AR = new Set(['اي', 'ايه', 'باهي', 'نعم', 'اكيد', 'ناكد', 'مريقل', 'واخا', 'اوكي', 'مزيان']);
const CANCEL_AR = new Set(['لا', 'لالا', 'نبطل', 'نبطلها', 'بطل', 'ابطل', 'مانحبش']);
const CANCEL_AR_PHRASES = ['ما نحبش'];
const ADDRESS_AR = new Set(['عنوان', 'العنوان', 'نبدل', 'بدل', 'البلاصة', 'بلاصة']);

const ARABIC_DIACRITICS = /[ً-ْٰـ]/g;

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(ARABIC_DIACRITICS, '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '');
}

export function tokenize(text: string): string[] {
  return normalize(text).match(/[\p{L}\p{N}_']+/gu) ?? [];
}

const countIn = (tokens: Set<string>, ...sets: Set<string>[]) =>
  [...tokens].filter((t) => sets.some((s) => s.has(t))).length;

export function detectIntent(text: string): IntentResult {
  const tokens = tokenize(text);
  if (tokens.length === 0) return { intent: 'unclear', confidence: 0 };

  const joined = tokens.join(' ');
  const set = new Set(tokens);
  const shortAnswer = tokens.length <= 3;

  const wantsAddress = countIn(set, ADDRESS_LATIN, ADDRESS_AR) > 0 || joined.includes('adress');
  const confirmHits = countIn(set, CONFIRM_LATIN, CONFIRM_AR);
  let cancelHits = countIn(set, CANCEL_LATIN, CANCEL_AR);
  cancelHits += CANCEL_AR_PHRASES.filter((p) => joined.includes(p)).length;
  if (shortAnswer) cancelHits += countIn(set, WEAK_CANCEL_LATIN);

  // Le changement d'adresse prime : « ey ama nbaddel l'adresse »
  if (wantsAddress) return { intent: 'change_address', confidence: 0.85 };
  if (confirmHits && !cancelHits) return { intent: 'confirm', confidence: shortAnswer ? 0.95 : 0.8 };
  if (cancelHits && !confirmHits) return { intent: 'cancel', confidence: shortAnswer ? 0.95 : 0.8 };
  return { intent: 'unclear', confidence: confirmHits || cancelHits ? 0.3 : 0 };
}
