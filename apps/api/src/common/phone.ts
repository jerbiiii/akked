import { BadRequestException } from '@nestjs/common';

/**
 * Normalise un numéro tunisien au format international sans « + » (ex. 21698123456),
 * format attendu par l'API WhatsApp.
 */
export function normalizeTnPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 8) return `216${digits}`;
  if (digits.startsWith('00216') && digits.length === 13) return digits.slice(2);
  if (digits.startsWith('216') && digits.length === 11) return digits;
  // Numéros étrangers (tests) : on accepte un format international déjà complet
  if (digits.length >= 10 && digits.length <= 15 && !digits.startsWith('0')) return digits;
  throw new BadRequestException(`Numéro de téléphone invalide : « ${input} »`);
}
