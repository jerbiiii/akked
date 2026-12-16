export interface CsvOrderRow {
  customerName: string;
  phone: string;
  address: string;
  product: string;
  amount: number;
}

/**
 * Lit un CSV simple (séparateur « , » ou « ; », sans guillemets) avec l'en-tête :
 * client;telephone;adresse;produit;montant
 */
export function parseOrdersCsv(csv: string): { rows: CsvOrderRow[]; errors: string[] } {
  const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { rows: [], errors: ['Fichier vide'] };

  const sep = lines[0].includes(';') ? ';' : ',';
  const header = lines[0].split(sep).map((h) => h.trim().toLowerCase());
  const col = (names: string[]) => header.findIndex((h) => names.includes(h));
  const idx = {
    customerName: col(['client', 'nom', 'customer']),
    phone: col(['telephone', 'téléphone', 'tel', 'phone']),
    address: col(['adresse', 'address']),
    product: col(['produit', 'product']),
    amount: col(['montant', 'prix', 'amount']),
  };

  const missing = Object.entries(idx).filter(([, i]) => i < 0).map(([k]) => k);
  if (missing.length) return { rows: [], errors: [`Colonnes manquantes : ${missing.join(', ')}`] };

  const rows: CsvOrderRow[] = [];
  const errors: string[] = [];
  lines.slice(1).forEach((line, n) => {
    const cells = line.split(sep).map((c) => c.trim());
    const amount = Number((cells[idx.amount] ?? '').replace(',', '.'));
    if (!cells[idx.phone] || Number.isNaN(amount)) {
      errors.push(`Ligne ${n + 2} ignorée (téléphone ou montant invalide)`);
      return;
    }
    rows.push({
      customerName: cells[idx.customerName] ?? '',
      phone: cells[idx.phone],
      address: cells[idx.address] ?? '',
      product: cells[idx.product] ?? '',
      amount,
    });
  });
  return { rows, errors };
}
