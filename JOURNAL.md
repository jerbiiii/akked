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

## 6. Mise en ligne (16/12/2026)
| Étape | État |
|---|---|
| Projet Supabase `akked` (Londres, eu-west-2, Data API désactivée) | ✅ |
| Connexion via Session pooler (IPv4, compatible Render) | ✅ `aws-0-eu-west-2.pooler.supabase.com:5432` |
| API Render `akked-api` (offre Free, Frankfurt) | ✅ <https://akked-api.onrender.com/health> |
| Clé Groq dans Render | ✅ |
| Test en ligne : commande créée + « eyh behi nconfirmi » → CONFIRMED (95 %) | ✅ |
| Tableau de bord sur Vercel (`apps/web`, `NEXT_PUBLIC_API_URL`) | ✅ <https://akked-gamma.vercel.app> |
| `WEB_ORIGIN` sur Render = `https://akked-gamma.vercel.app,http://localhost:3000` | ✅ CORS vérifié |
| Test par l'interface : commande « Amira » créée, réponse « le, nbattelha » → Annulée (95 %), 15 DT économisés | ✅ |
| Réponse à la voix (micro) | ⏳ à tester par l'équipe (le micro ne peut pas être utilisé par Claude) |
| Ping cron-job.org toutes les 10 min vers `/health` | ⚠ tâche « Akked API - garder eveille » (`*/10 * * * *`), corrigée le 23/12 ; exécutions du 24/12 consultées toutes réussies |
| WhatsApp et Twilio réels | ⏳ plus tard : clés Meta/Twilio à saisir dans Render → Environment |

### Panne du ping (constatée le 23/12/2026)
- La tâche était désactivée. Dernière exécution : vendredi 18/12 à 0 h 10, « Failed (output too large) ». `/health` ne renvoie que 49 octets : cron-job.org a donc reçu une autre page, sans doute de Render (cause exacte non confirmée, les journaux de cette date ne sont plus disponibles).
- Correction : tâche réactivée, méthode `HEAD` (réponse sans contenu), réponses enregistrées dans l'historique pour diagnostiquer un nouvel échec.

## 6 bis. WhatsApp Cloud API (✅ rétabli par Meta, constaté le 24/12/2026)
> **Le 24/12/2026, le compte est de nouveau actif** : Business Support Home affiche « No account issues ». Modèles toujours « In review ». Rien d'autre n'est configuré : reste destinataires, clés Render, webhook, test d'envoi.
>
> Historique du blocage : **compte WhatsApp désactivé par Meta le 23/12/2026**, quelques minutes après l'envoi des deux modèles. Motif affiché : non-respect de la politique commerciale de WhatsApp, **sans règle précise** ; durée affichée : permanente. Cause réelle inconnue. Aucun message n'avait été envoyé.
> Recours : demande de révision envoyée au support Meta le 23/12/2026 à 22 h 19, dossier `29602970846022902` : <https://business.facebook.com/direct-support/case-detail/29602970846022902/?business_id=4257458051052825>. Type choisi : « Appeal API Onboarding Decision » ; « Appeal Business Ban Decision » exige un numéro actif, que le formulaire ne propose pas pour un compte désactivé. Réponse attendue. Ne pas créer un autre compte pour contourner le blocage pendant la révision.
> En attendant : la démo passe par 🧪 Simuler, qui n'a pas besoin de WhatsApp.

| Étape | État |
|---|---|
| Compte développeur Meta | ✅ débloqué le 23/12 |
| App Meta « Akked » (ID `1809770216745251`), portefeuille « Akked » | ✅ créés ; portefeuille non vérifié |
| Conditions WhatsApp Business / Cloud API | ✅ acceptées par l'équipe |
| Numéro de test **+1 555 648 9873** (Phone Number ID `1436211519585370`) | ✅ compte rétabli le 24/12 |
| Destinataires (5 maximum, chacun validé par un code) | ⏳ à ajouter par l'équipe |
| Modèles `akked_confirmation` et `akked_relance` (Utilité, `fr`, 4 variables, 3 boutons, validité 12 h) | ⏳ envoyés le 23/12, « In review » le 24/12 |
| Clés dans Render : `WA_PHONE_NUMBER_ID`, `WA_ACCESS_TOKEN`, `WA_VERIFY_TOKEN`, `WA_APP_SECRET` | ✅ saisies le 24/12, API redémarrée (jeton d'accès remplacé le 24/12 par celui d'un utilisateur système Meta ; à confirmer par un envoi réel) |
| Webhook `https://akked-api.onrender.com/webhooks/whatsapp`, champ `messages` | ✅ validé et abonné à `messages` le 24/12 ; message d'essai envoyé par Meta (bouton « Test ») |
| Publication de l'app Meta | ✅ publiée le 24/12, avec la page de confidentialité https://akked-gamma.vercel.app/confidentialite (contact : adresse Gmail de l'équipe) |
| Destinataire de test | ✅ enregistré le 24/12 ; message d'exemple de Meta envoyé, livré et lu |
| Vraie réponse d'un téléphone | ✅ testée le 24/12 à 16:29 : « Ey » envoyé depuis WhatsApp → commande confirmée automatiquement. Le premier essai avait échoué car le compte WhatsApp n'était pas abonné à l'app ; corrigé avec `scripts/abonnement-whatsapp.ps1` (à relancer pour tout nouveau compte WhatsApp) |
| Premier message envoyé par Akked | ⏳ attend la validation du modèle par Meta (erreur `#132001` d'ici là) ; le jeton de Render est accepté |
| Vraie note vocale (24/12) | ✅ 16:45 : note vocale comprise, commande confirmée. À 16:38, un premier essai « ey, nconfirmi » (écrit « نهيّن، كون فرمي » par Whisper) avait été **annulé** par l'IA. Corrigé : ce mot coupé est reconnu, « ma » bloque la confirmation, et l'IA seule ne peut plus confirmer ni annuler à partir d'une voix (Akked redemande) |
| Jeton durable (`akked-api`) | ❌ erreur `#10` : Akked reçoit mais ne peut pas répondre. L'accès a été donné à « Test WhatsApp Account », alors qu'il faut aussi « Test Messaging Account » (`4200245046934791`, catégorie **Messaging accounts**) |
| Test d'un vrai envoi | ⏳ |

**À savoir pour les modèles :**
- Meta refuse un texte qui commence ou finit par une variable.
- Boutons sans emoji : Nconfirmi · Nbattel · Nbaddel l'adresse. L'emoji ✅ disparaissait à la saisie ; le code n'utilise que l'ordre des boutons.
- Le premier texte de relance (« mazelna nestannew confirmation… Enzel aala bouton 👇 ») a été jugé « Marketing » par Meta, avec refus annoncé. Texte envoyé à la place :
  `Commande en attente de confirmation. Ahla {{1}}, commande mte3ek men {{4}} : {{2}}, {{3}} DT, mazelet ma tconfirmetch. Tconfirmiha walla tbattelha ?`
- Validité de 12 h : sans ce réglage, un message non remis en 10 minutes (téléphone éteint) serait abandonné.

## 6 ter. Connexion par mot de passe (23/12/2026)
Avant, toute personne ayant l'adresse pouvait lire et modifier les commandes.
- **API fermée par défaut** : seuls `/health`, `/auth/login`, les fichiers `/audio` et les webhooks signés sont accessibles sans connexion.
- **Un mot de passe partagé** : variable `DASHBOARD_PASSWORD` dans Render (12 caractères minimum), saisie par l'équipe. Session de 7 jours ; changer le mot de passe déconnecte tout le monde.
- **10 essais ratés** en 15 minutes bloquent le visiteur.
- **Webhooks** : signature Meta (`WA_APP_SECRET`) et signature Twilio désormais obligatoires.
- **Build corrigé** : le cache TypeScript produisait un `dist` incomplet en local.
- **Tests** : `npm test -w apps/api` (9 tests, sans base de données). Interface vérifiée en local dans le navigateur.
- **En ligne** : mot de passe enregistré dans Render, connexion confirmée par l'équipe le 23/12. Sans connexion, `/orders` répond 401.
- **Limite** : un seul compte pour tous. Il faudra un compte par vendeur avant d'en accueillir plusieurs.

## 6 quater. Suppression d'une commande (23/12/2026)
- Bouton « 🗑 Supprimer » avec confirmation : efface définitivement la commande, ses échanges et ses appels. Sert à nettoyer après une démo et à répondre à un client qui demande l'effacement de ses données.
- Une relance programmée ou un bouton WhatsApp lié à une commande supprimée est ignoré.
- Reste à faire : suppression automatique après 12 mois, consentement et déclaration INPDP avant de vrais clients.

## 6 quinquies. Reconnaissance vocale en arabe (23/12/2026)
- **Problème** (test au micro) : Whisper devinait la langue et croyait entendre du portugais : « Amém », « Ei, bem », « E aí, bebê ? » → « Pas compris ».
- **Correction** : langue `ar` par défaut (`GROQ_STT_LANGUAGE`, `auto` pour revenir à la détection), plus de mots arabes reconnus (إيه، نأكّد، كونفيرمي، نبطّل، ما نحبش…).
- **Prudence** : « mouch behi » / « موش باهي » ne confirme plus une commande : on redemande.
- **Phrases** : `audio/README.md` est en écriture arabe et demande de dire « نأكّد » ou « نبطّل », a priori plus faciles à reconnaître que « ey » ou « le ».

### Améliorations suivantes (23/12/2026)
- Essais réels : « نبدّل العنوان » compris une fois sur deux (entendu « بدا نرن وين »).
- **Vocabulaire attendu** fourni à Whisper ; **silences** et texte inventé écartés ; fin d'enregistrement moins coupée dans le simulateur.
- **Avis d'une IA** (Groq, `openai/gpt-oss-120b`) seulement si aucun mot-clé n'est trouvé. Si elle est en panne : « Pas compris ».
- **Testé en ligne, à l'écrit** : « ابعثهالي » → confirmation, « ma 3adech lezma » → annulation, « توا نسكن في سوسة » → adresse, 2 questions → « Pas compris ». « بدا نرن وين » reste « Pas compris » (trop déformé). Effet du vocabulaire sur la voix : à mesurer au micro.
- **Limite gratuite Groq** (doc du 23/12) : 100 transcriptions et 100 avis d'IA par jour, 10 par minute. Suffisant pour les démos, pas pour un vrai vendeur actif.
- **Données personnelles** : les voix, et les textes sans mot-clé, partent chez Groq (États-Unis). À indiquer dans la déclaration INPDP.
- **Mesure intégrée** : après chaque réponse vocale dans 🧪 Simuler, cliquer sur ce que la personne voulait dire. Le taux de réussite, les actions déclenchées à tort et les dernières erreurs s'affichent (table `VoiceTrial`, sans audio ni lien avec un client).
- **À faire** : collecter 20 à 30 réponses de vraies personnes. Objectif : 0 action déclenchée à tort.

## 6 sexies. Calculateur de pertes (23/12/2026)
Outil de vente dans le tableau de bord (« 💸 Calculateur de pertes », replié par défaut), pour l'étape 1 du script de démo.
- **Saisie** : commandes par mois, colis retournés, coût d'un retour (15 DT par défaut), part des retours évitables (30 % par défaut).
- **Résultat** : perte par mois et par an, montant récupérable, gain net après abonnement (formule la moins chère de l'étude), nombre de retours à éviter pour le rembourser.
- **Honnêteté** : les 30 % sont une hypothèse, pas une mesure ; à remplacer par le résultat des essais. Si Akked coûte plus qu'il ne rapporte (petit volume), l'écran le dit.
- **Rien n'est enregistré** : les chiffres du vendeur restent dans le navigateur.
- **Tests** : `npm test -w apps/web` (5 tests).

## 6 septies. Kit de vente (24/12/2026)
- [`KIT_VENTE.md`](KIT_VENTE.md) : profils à viser, messages de contact (français et derja, **derja à relire par l'équipe**), questionnaire, démo de 5 minutes sans WhatsApp, objections, engagements à demander.
- [`modeles/suivi_vendeurs.csv`](modeles/suivi_vendeurs.csv) : modèle de suivi vide. La version remplie ne va jamais sur GitHub.
- Tableau de bord sur téléphone : le tableau des commandes défile dans sa carte, la page ne déborde plus.

## 7. Le MVP en ligne
- **Tableau de bord :** <https://akked-gamma.vercel.app>
- **API :** <https://akked-api.onrender.com>. Ping cron-job.org toutes les 10 min (≈ 730 h/mois, sous les 750 h gratuites). Si le ping s'arrête, elle s'endort et la 1re requête prend ~1 min : ouvrir le tableau de bord 2 min avant une démo
- **Démo :** créer une commande (décocher « Envoyer le WhatsApp »), cliquer 🧪 Simuler, répondre comme le client.
- Les 2 commandes de test (« Test Démo », « Amira ») sont dans la base : à garder ou supprimer avec le bouton 🗑 du tableau de bord.

### Problèmes rencontrés et corrections
- **L'API écoutait sur `API_PORT`** alors que Render impose `PORT` → corrigé dans `main.ts`.
- **`P1013 invalid port number in database URL`** : le mot de passe de la base contenait des caractères spéciaux. Mot de passe Supabase réinitialisé avec lettres et chiffres uniquement.
- Accès GitHub de Render : l'application Render est installée sur le compte `jerbiiii` (à limiter au seul dépôt `akked` dans GitHub → Settings → Applications si ce n'est pas déjà le cas).

### Ce que toi seul peux faire (Claude ne saisit jamais de mot de passe ni de clé)
1. **Supabase** : dans le formulaire ouvert, « Generate a password » (lettres et chiffres seulement), le copier dans un endroit sûr, « Create new project ».
2. **Groq** : <https://console.groq.com/keys> → créer une clé (gratuit).
3. **Render** et **Vercel** : se connecter avec GitHub et accepter l'accès au dépôt `akked`.
4. Coller les secrets dans Render : `DATABASE_URL` (adresse Supabase avec ton mot de passe), `GROQ_API_KEY`. Les clés WhatsApp/Twilio peuvent attendre : le simulateur suffit pour la démo.

Ensuite Claude fait le reste : création des services, liens entre eux, vérification de `/health`, test complet en ligne.
