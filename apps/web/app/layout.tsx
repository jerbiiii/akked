import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Akked — Confirmation des commandes',
  description: 'Confirmez vos commandes COD automatiquement par WhatsApp et appel vocal en derja.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
