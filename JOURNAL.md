# Journal du projet Akked

Ce qui a été fait, dans l'ordre. Mis à jour à chaque étape.

## 1. Étude et plan
- Étude complète du projet (Claude Doc « Akked — Étude complète de projet ») : marché, concurrence, modèle économique, finances, juridique, roadmap.
- Plan du MVP sur 6 semaines : `../MVP_Akked.md`, avec l'appel vocal IA en derja et une section « Version 0 dinar ».

## 2. Code du MVP (dossier `akked/`)
- **API** NestJS + Prisma + PostgreSQL, file de tâches pg-boss (dans Postgres, pas de Redis).
  - Commandes : création, import CSV, statistiques (argent économisé = annulations × coût d'un retour).
  - WhatsApp Cloud API : message de confirmation avec boutons, relance, réponses texte et vocales.
  - Appel Twilio : menu (1/2/3) ou réponse vocale, transcription, détection d'intention.
- **Tableau de bord** Next.js : statistiques, nouvelle commande, import CSV, tableau en direct.
- **Service vocal Python** (`apps/voice-ai`) : 17 tests réussis.

## 3. Passage au cloud gratuit (PC peu puissant)
- Transcription Groq + détection d'intention **intégrées à l'API** (`apps/api/src/voice/intent.ts`) : un seul service à héberger. Mêmes 17 cas de test réussis qu'en Python.
- Ajouts : `.devcontainer/` (GitHub Codespaces), `render.yaml` (Render), page `/health`, création automatique des tables au démarrage, guide `DEPLOY.md`.

## 4. GitHub
- Dépôt Git créé, premier commit, poussé sur <https://github.com/jerbiiii/akked> (privé, branche `main`).

## 5. Simulateur de démo (0 dinar, sans WhatsApp ni Twilio)
Problème : sans clés WhatsApp/Twilio, on ne peut pas montrer le MVP.
Solution : bouton **🧪 Simuler** sur chaque commande du tableau de bord. Le vendeur joue le client :
- boutons rapides « Nconfirmi », « Nbattel », « Adresse » ;
- texte libre (« eyh behi », « le », « nbaddel l'adresse ») ;
- **réponse à la voix avec le micro** du navigateur → transcription Groq → intention → le statut change en direct ;
- si le client veut changer d'adresse, il la donne ensuite par texte ou à la voix.

Routes ajoutées : `POST /orders/:id/simulate/text` et `POST /orders/:id/simulate/voice`.
Seule clé nécessaire pour la voix : `GROQ_API_KEY` (gratuite). Le texte marche sans aucune clé.

## 6. Mise en ligne : où on en est
| Étape | État |
|---|---|
| Compte Supabase (via GitHub `jerbiiii`) | ✅ connecté. 3 anciens projets en pause |
| Projet Supabase `akked` (Europe, Data API désactivée) | ⏳ formulaire rempli, **attend le mot de passe** (à saisir par toi) |
| Adresse de connexion (Session pooler) | ⏳ après création du projet |
| Service Render `akked-api` | ⏳ à faire (connexion Render par toi) |
| Tableau de bord sur Vercel | ⏳ à faire (connexion Vercel par toi) |
| Ping cron-job.org toutes les 10 min | ⏳ à faire |

### Ce que toi seul peux faire (Claude ne saisit jamais de mot de passe ni de clé)
1. **Supabase** : dans le formulaire ouvert, « Generate a password » (lettres et chiffres seulement), le copier dans un endroit sûr, « Create new project ».
2. **Groq** : <https://console.groq.com/keys> → créer une clé (gratuit).
3. **Render** et **Vercel** : se connecter avec GitHub et accepter l'accès au dépôt `akked`.
4. Coller les secrets dans Render : `DATABASE_URL` (adresse Supabase avec ton mot de passe), `GROQ_API_KEY`. Les clés WhatsApp/Twilio peuvent attendre : le simulateur suffit pour la démo.

Ensuite Claude fait le reste : création des services, liens entre eux, vérification de `/health`, test complet en ligne.
