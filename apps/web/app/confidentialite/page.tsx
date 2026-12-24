import type { Metadata } from 'next';

const CONTACT = 'rubiconsaki@gmail.com';

export const metadata: Metadata = {
  title: 'Akked — Politique de confidentialité',
  description: 'Données traitées par Akked, services utilisés et demandes de suppression.',
};

export default function PrivacyPage() {
  return (
    <main className="legal">
      <h1>Politique de confidentialité</h1>
      <p className="muted">Akked · dernière mise à jour : 24 décembre 2026</p>

      <h2>Qui sommes-nous ?</h2>
      <p>
        Akked est un projet développé par quatre étudiants en informatique en Tunisie, actuellement en phase de test. Il aide les
        boutiques en ligne à confirmer les commandes payées à la livraison, par WhatsApp ou par appel vocal.
      </p>
      <p>
        Contact : <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
      </p>

      <h2>Quelles données traitons-nous ?</h2>
      <ul>
        <li><strong>La commande, transmise par la boutique :</strong> nom, numéro de téléphone, adresse de livraison, produit et montant.</li>
        <li><strong>Vos réponses :</strong> boutons choisis, messages écrits, nouvelle adresse et texte tiré de vos messages vocaux.</li>
        <li><strong>Le suivi :</strong> date et état des messages (envoyé, distribué, lu) et des appels.</li>
      </ul>
      <p>
        Nous n&apos;enregistrons pas vos messages vocaux WhatsApp dans notre base : ils sont transcrits, puis seul le texte est gardé.
        Si vous recevez un appel, votre réponse est enregistrée par notre prestataire téléphonique pour être transcrite.
      </p>

      <h2>Pourquoi ?</h2>
      <p>
        Uniquement pour confirmer, annuler ou corriger une commande que vous avez passée, et pour vérifier que vos réponses sont bien
        comprises. Nous ne vendons pas vos données et ne les utilisons pas pour de la publicité.
      </p>

      <h2>Qui peut y accéder ?</h2>
      <p>La boutique concernée, notre équipe, et les services techniques suivants, seulement pour faire fonctionner Akked :</p>
      <ul>
        <li><strong>Meta (WhatsApp) :</strong> envoi et réception des messages ;</li>
        <li><strong>Groq :</strong> transcription de la voix et compréhension des réponses ;</li>
        <li><strong>Twilio :</strong> appels téléphoniques, lorsqu&apos;ils sont activés ;</li>
        <li><strong>Supabase, Render et Vercel :</strong> base de données et hébergement.</li>
      </ul>
      <p>Ces services peuvent traiter les données en dehors de la Tunisie, notamment en Europe et aux États-Unis.</p>

      <h2>Combien de temps ?</h2>
      <p>
        Les données d&apos;une commande sont supprimées au plus tard 12 mois après sa création, ou plus tôt si vous ou la boutique le
        demandez. Les prestataires cités appliquent aussi leurs propres durées de conservation.
      </p>

      <h2 id="suppression">Vos droits et la suppression de vos données</h2>
      <p>
        Vous pouvez demander à consulter, corriger ou supprimer vos données, ou refuser d&apos;être contacté. Écrivez à{' '}
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a> en indiquant le numéro de téléphone utilisé pour la commande. Nous pourrons vous
        demander de confirmer que ce numéro est le vôtre. Nous répondons sous 30 jours.
      </p>
      <p>
        Vous pouvez aussi vous adresser à l&apos;Instance nationale de protection des données personnelles (INPDP) en Tunisie.
      </p>

      <h2>Modifications</h2>
      <p>Si cette politique change, la nouvelle version est publiée sur cette page avec sa date.</p>
    </main>
  );
}
