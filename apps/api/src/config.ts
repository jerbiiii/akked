/** Lecture centralisée des variables d'environnement. */
export const env = {
  /** Variable obligatoire (ou valeur par défaut). Lève une erreur claire si absente. */
  get(key: string, fallback?: string): string {
    const value = process.env[key] || fallback;
    if (value === undefined || value === '') {
      throw new Error(`Variable d'environnement manquante : ${key} (voir apps/api/.env.example)`);
    }
    return value;
  },

  /** Variable optionnelle. */
  opt(key: string): string | undefined {
    return process.env[key] || undefined;
  },

  flag(key: string): boolean {
    return process.env[key] === 'true';
  },
};
