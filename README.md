# Akked — MVP

Confirmation automatique des commandes en paiement à la livraison : **WhatsApp** → **relance** → **appel vocal IA en derja**.
Version « 0 dinar » : uniquement des offres gratuites (voir `../MVP_Akked.md`, section 9).

> **PC peu puissant ?** Développez dans le navigateur avec GitHub Codespaces et hébergez gratuitement (Supabase + Render + Vercel) : voir **[DEPLOY.md](DEPLOY.md)**.

```
apps/
├── api/        NestJS + Prisma + pg-boss : commandes, WhatsApp, appels Twilio, webhooks
├── web/        Next.js : tableau de bord en direct + mode démo
└── voice-ai/   FastAPI (Python) : transcription Groq Whisper + intention (mots-clés)
audio/          phrases derja enregistrées par l'équipe (voir audio/README.md)
```

## Parcours d'une commande

1. Commande créée (formulaire ou CSV) → **modèle WhatsApp** avec 3 boutons : Confirmer / Annuler / Changer l'adresse.
2. Pas de réponse après 2 min (mode démo) ou 2 h → **modèle de relance**.
3. Toujours rien et Twilio configuré → **appel vocal** : annonce en derja, réponse par la voix (« ey », « le ») ou par touche (1/2/3).
4. Le client peut aussi répondre par **texte** ou **note vocale** WhatsApp : transcription + intention.
5. Le tableau de bord se met à jour toutes les 3 secondes.

## Démarrage (Windows, PowerShell)

### 1. Prérequis
- Node.js 20+ et Python 3.11+
- Une base PostgreSQL gratuite : [Neon](https://neon.tech) ou [Supabase](https://supabase.com) (ou `docker compose up postgres` si Docker est installé)

### 2. Installation
```powershell
npm install
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env.local
Copy-Item apps/voice-ai/.env.example apps/voice-ai/.env
```
Remplissez `DATABASE_URL` dans `apps/api/.env`, puis créez les tables :
```powershell
npm run db:migrate
```

### 3. Service vocal (Python)
```powershell
cd apps/voice-ai
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m pytest
uvicorn app.main:app --reload --port 8000
```
Clé gratuite Groq : <https://console.groq.com/keys> → `GROQ_API_KEY` dans `apps/voice-ai/.env`.

### 4. API et tableau de bord (deux autres terminaux)
```powershell
npm run dev:api
```
```powershell
npm run dev:web
```
Ouvrez <http://localhost:3000>.

### 5. Rendre l'API joignable par Meta et Twilio (gratuit)
```powershell
cloudflared tunnel --url http://localhost:4000
```
(ou `ngrok http 4000`). Copiez l'URL https obtenue dans `PUBLIC_URL` (`apps/api/.env`) et redémarrez l'API.

## Configuration WhatsApp (numéro de test gratuit)

1. <https://developers.facebook.com> → créer une app de type **Business** → ajouter **WhatsApp**.
2. Dans *API Setup* : récupérer le **Phone number ID** et un **jeton d'accès** → `WA_PHONE_NUMBER_ID`, `WA_ACCESS_TOKEN`.
3. Ajouter jusqu'à **5 numéros destinataires** (vos téléphones + le téléphone de démo).
4. *Configuration → Webhook* : URL `{PUBLIC_URL}/webhooks/whatsapp`, jeton = `WA_VERIFY_TOKEN`, s'abonner au champ **messages**.
5. Créer deux **modèles** de catégorie **Utilité**, avec 4 variables et **3 boutons de réponse rapide** :

| Modèle | Corps proposé | Boutons (dans cet ordre) |
|---|---|---|
| `akked_confirmation` | `Ahla {{1}} 👋 Commande mte3ek men {{4}} : {{2}}, {{3}} DT. Tconfirmiha ?` | Nconfirmi · Nbattel · Nbaddel l'adresse |
| `akked_relance` | `Commande en attente de confirmation. Ahla {{1}}, commande mte3ek men {{4}} : {{2}}, {{3}} DT, mazelet ma tconfirmetch. Tconfirmiha walla tbattelha ?` | mêmes boutons |

L'ordre des boutons compte : 0 = Confirmer, 1 = Annuler, 2 = Changer l'adresse. Réglez la validité du message sur 12 heures (10 minutes par défaut).

## Configuration Twilio (optionnel, essai gratuit)

1. Créer un compte d'essai sur <https://www.twilio.com/try-twilio>, obtenir un numéro.
2. **Vérifier** le numéro du téléphone de démo (*Verified Caller IDs*) : l'essai n'appelle que des numéros vérifiés.
3. Renseigner `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`.
4. Enregistrer les fichiers audio de `audio/README.md`.

Coût réel vers un mobile tunisien : environ 1,27 $/min → réservé aux démos.

## Commandes utiles

| Commande | Rôle |
|---|---|
| `npm run typecheck` | Vérifie les types de l'API et du web |
| `npm run build` | Compile l'API et le web |
| `python -m pytest` (dans `apps/voice-ai`) | Teste la détection d'intention |

## À faire après le MVP
- Authentification et plusieurs boutiques
- Un compte par vendeur (aujourd'hui : un seul mot de passe partagé, `DASHBOARD_PASSWORD`)
- Intégrations Shopify, WooCommerce, Converty, transporteurs
- Chiffrement des numéros en base, suppression automatique après 12 mois (loi 2004-63)
