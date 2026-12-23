# Akked dans le cloud — version 0 dinar

Objectif : ne plus dépendre d'un PC puissant. On **développe dans le navigateur** et on **héberge gratuitement**, sans carte bancaire autant que possible.

## Architecture

| Rôle | Service gratuit | Limites de l'offre gratuite | Carte bancaire |
|---|---|---|---|
| **Développer** (VS Code dans le navigateur) | **GitHub Codespaces** | 120 heures-cœur/mois par compte GitHub Free, soit ~60 h sur une machine 2 cœurs. **Chaque membre a son propre quota** : ~240 h/mois pour l'équipe | Non |
| **Base de données** | **Supabase** (recommandé) | 500 Mo, projet mis en pause après 7 jours sans activité (à vérifier sur supabase.com/pricing) | Non |
| Base de données (alternative) | Neon | 1 Go, 100 heures de calcul/mois, s'endort après 5 min. ⚠ pg-boss interroge la base en continu : l'API allumée 24 h/24 consommerait le quota | Non |
| **API** (NestJS + transcription Groq + intentions) | **Render**, offre Free | 750 h/mois, **s'endort après 15 min** sans requête (réveil ~1 min) | À vérifier à l'inscription (sources contradictoires) |
| Garder l'API éveillée | **cron-job.org** : appel de `/health` toutes les 10 min | Un service allumé 24 h/24 ≈ 730 h < 750 h | Non |
| **Tableau de bord** (Next.js) | **Vercel**, offre Hobby | Usage non commercial ; suffisant pour une démo | Non |
| **Transcription derja** | **Groq** (Whisper large-v3) | 10 requêtes/min, **100/jour** (doc Groq, 23/12/2026) | Non |
| WhatsApp | Numéro de test Meta | 5 destinataires | Non |
| Appels | Essai Twilio | ~75 min, numéros vérifiés uniquement | Non |

Le service Python `apps/voice-ai` n'est **plus nécessaire en production** : la transcription et la détection d'intention sont intégrées à l'API (fichier `apps/api/src/voice/intent.ts`). Il reste utile dans Codespaces pour expérimenter. **Un seul service à héberger = tient dans l'offre gratuite.**

```
Client WhatsApp / téléphone
        │
   Meta · Twilio ──webhooks──▶  API NestJS (Render, gratuit) ──▶ Groq Whisper (gratuit)
                                  │        ▲
                                  ▼        │ /health toutes les 10 min (cron-job.org)
                           PostgreSQL (Supabase, gratuit)
                                  ▲
Vendeur ─▶ Tableau de bord Next.js (Vercel, gratuit)
```

---

## Étape 1 — Mettre le code sur GitHub

Créez un dépôt **privé** (gratuit) et poussez-y le dossier `akked`. Invitez les 3 autres membres.

## Étape 2 — Développer avec Codespaces (sans installer quoi que ce soit)

1. Sur la page du dépôt : **Code → Codespaces → Create codespace**. Le fichier `.devcontainer/devcontainer.json` installe Node 22, Python 3.12 et les dépendances.
2. Créez `apps/api/.env` à partir de `.env.example` (`DATABASE_URL` = celle de Supabase, étape 3).
3. Lancez : `npm run db:migrate`, puis `npm run dev:api` et `npm run dev:web` dans deux terminaux.
4. Onglet **Ports** : clic droit sur le port **4000** → **Port Visibility → Public**. L'URL `https://…-4000.app.github.dev` sert de `PUBLIC_URL` pour les webhooks pendant le développement (pas besoin de tunnel).

**Économiser le quota :**
- Arrêtez le codespace quand vous ne codez pas (il s'arrête seul après 30 min d'inactivité par défaut).
- Gardez la machine **2 cœurs**.
- Supprimez les codespaces inutilisés (le stockage compte aussi).

## Étape 3 — Base de données Supabase

1. <https://supabase.com> → nouveau projet (région Europe).
2. **Connect → Session pooler** : copiez l'URL (compatible IPv4, nécessaire pour Render). Remplacez `[YOUR-PASSWORD]`.
3. Mettez-la dans `DATABASE_URL`. Les tables sont créées automatiquement au démarrage de l'API (`prisma db push`).

## Étape 4 — API sur Render

1. <https://render.com> → **New → Blueprint** → choisissez le dépôt : `render.yaml` est détecté.
2. Renseignez les variables marquées « sync: false » : `DATABASE_URL`, `PUBLIC_URL` (l'URL Render, ex. `https://akked-api.onrender.com`), `WEB_ORIGIN` (l'URL Vercel), `DASHBOARD_PASSWORD` (mot de passe du tableau de bord, 12 caractères minimum), clés WhatsApp, `GROQ_API_KEY`, Twilio si utilisé.
3. Vérifiez <https://akked-api.onrender.com/health> → `{"status":"ok"}`.
4. Dans Meta, remplacez l'URL du webhook par `https://akked-api.onrender.com/webhooks/whatsapp`.

**Pourquoi le garder éveillé ?** Une API endormie rate les relances programmées et met ~1 min à répondre : Meta et Twilio peuvent abandonner. Sur <https://cron-job.org> (gratuit), créez une tâche **toutes les 10 minutes** vers `/health`.

## Étape 5 — Tableau de bord sur Vercel

1. <https://vercel.com> → **Add New → Project** → le dépôt → **Root Directory : `apps/web`**.
2. Variable `NEXT_PUBLIC_API_URL` = l'URL Render.
3. Déployez : vous obtenez `https://akked-xxx.vercel.app` → à mettre dans `WEB_ORIGIN` sur Render.

## Plan B si Render demande une carte bancaire

- **Pendant les démos** : tout tourne dans Codespaces, port 4000 public. Lancez le codespace 10 min avant le rendez-vous.
- Limite : les relances programmées ne partent que tant que le codespace est allumé. Pour une démo, le mode démo (relance après 2 min) suffit.
- Autres hébergeurs gratuits à tester : Koyeb, Fly.io, Railway (conditions changeantes, souvent carte demandée), **Oracle Cloud Always Free** (très généreux mais carte demandée pour vérifier l'identité, sans prélèvement).

## Sécurité minimale

- Ne commitez **jamais** les fichiers `.env` (déjà dans `.gitignore`) : mettez les secrets dans Codespaces (**Settings → Secrets → Codespaces**), Render et Vercel.
- Sans `DASHBOARD_PASSWORD`, l'API refuse toutes les commandes. Le changer déconnecte tout le monde.
- `WA_APP_SECRET` est obligatoire : sans lui, les réponses WhatsApp sont refusées. Les appels Twilio sont vérifiés avec `TWILIO_AUTH_TOKEN`.
- Le jeton WhatsApp temporaire expire vite : créez un **utilisateur système** dans Meta Business pour un jeton durable.
