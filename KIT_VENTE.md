# Kit de vente Akked

Objectif de cette phase : **obtenir 10 rendez-vous et comprendre le problème des vendeurs**, pas encore encaisser.

## 1. Quels vendeurs contacter

| Bon profil | À éviter pour l'instant |
|---|---|
| Vend sur Instagram, Facebook ou une boutique en ligne, payé à la livraison | Paiement par carte uniquement |
| Au moins 100 commandes et **15 retours par mois** | Moins de 14 retours par mois : l'abonnement coûterait plus qu'il ne rapporte (voir ci-dessous) |
| Confirme déjà par téléphone ou WhatsApp, à la main | Plus de 3 000 commandes : trop tôt pour un MVP |

Calcul du seuil : Starter 59 DT ÷ (15 DT par retour × 30 % évitables) ≈ 13,1, soit 14 retours par mois. Les 15 DT et les 30 % sont des **hypothèses** à vérifier avec les vendeurs.

Où les trouver : boutiques où vous ou vos proches avez déjà commandé, commerçants du quartier qui vendent en ligne, pages Instagram et Facebook tunisiennes actives.

## 2. Message de contact

À envoyer **à la main, un par un**, en citant quelque chose de vrai sur la boutique. Pas d'envoi en masse. Une seule relance après 4 jours, puis on arrête.

**Français**
> Bonjour, nous sommes 4 étudiants en informatique. J'ai vu votre boutique [nom], surtout [produit]. Nous développons Akked, un outil qui confirme automatiquement les commandes payées à la livraison, pour réduire les colis refusés.
> Avant d'aller plus loin, on aimerait comprendre comment vous faites aujourd'hui. Auriez-vous 15 minutes cette semaine ? Rien à acheter.

**Derja** (à relire par l'équipe avant le premier envoi)
> Aslema, a7na 4 tlaba fel informatique. Chofna la boutique mte3kom [nom], w 3jebna [produit]. 9a3din na3mlou fi Akked, outil yconfirmi les commandes wa7dou bech yna99es les colis elli yarj3ou.
> N7ebbou nefhmou kifech te5dmou tawa. 3andkom 15 d9i9a el jem3a hedhi ? Ma fama chay lel bi3.

**Relance unique**
> Bonjour, je me permets une seule relance : 15 minutes pour nous parler de vos colis retournés, ce serait possible ? Sinon pas de souci, bonne continuation.

## 3. Questionnaire vendeur (10 minutes, avant la démo)

Laissez parler. Demandez ce qui s'est **passé**, pas ce que la personne ferait.

1. Combien de commandes expédiez-vous par mois ?
2. Combien de colis sont revenus le mois dernier ?
3. Que vous coûte un retour : livraison, retour, emballage, publicité ?
4. Racontez-moi le dernier colis refusé. Pourquoi ?
5. Comment confirmez-vous aujourd'hui ? Qui le fait, combien de temps par jour ?
6. Combien de clients ne répondent pas ? Que faites-vous alors ?
7. Avez-vous déjà essayé ou payé une solution ? Pourquoi arrêtée ou gardée ?
8. Qu'est-ce qui vous empêcherait d'utiliser un outil automatique ?

Les réponses 1 à 3 servent directement dans le calculateur.

## 4. Démo (5 minutes)

### Préparation
- [ ] Ouvrir <https://akked-gamma.vercel.app> 2 minutes avant et se connecter **avant** d'arriver devant le vendeur.
- [ ] Autoriser le micro et faire un essai vocal dans le même navigateur.
- [ ] Supprimer les anciennes commandes de test.
- [ ] Prévoir un partage de connexion.
- [ ] Endroit calme pour la voix.

### Déroulé
| Temps | Action | Phrase |
|---|---|---|
| 0:00 | Ouvrir 💸 Calculateur, saisir **ses** chiffres | « D'après vos chiffres, les retours vous coûtent environ … DT par mois. » |
| 1:00 | Créer une commande avec un nom et un numéro inventés, case WhatsApp **décochée** | « Une commande arrive sur votre page. » |
| 1:30 | 🧪 Simuler | « Voici une simulation : vous jouez le client. Votre voix sera envoyée à un service de transcription, d'accord ? » |
| 2:00 | 🎤 Le vendeur répond : « إيه، نأكّد » | Le statut passe à « Confirmée ». |
| 3:00 | Refaire avec « لا، نبطّل » | « Ce colis ne part pas : c'est un retour évité. » |
| 4:00 | Se taire et écouter | « Qu'est-ce qui manquerait pour que ça vous serve ? » |

Si le vendeur refuse la voix, utilisez les boutons ✅ ❌ 📍. Si la voix comprend mal, dites-le, passez aux boutons et notez l'erreur : c'est une donnée utile.

**Avec WhatsApp** (seulement quand un vrai envoi aura été testé) : cochez la case, envoyez au téléphone de l'équipe et tendez-le au vendeur. Le numéro de test n'accepte que 5 destinataires validés.

## 5. Ce qu'on peut dire, et ce qu'on ne peut pas

| À dire | À ne pas dire |
|---|---|
| « C'est un prototype, nous cherchons nos premiers testeurs. » | « Des vendeurs l'utilisent déjà. » |
| « 30 % de retours évités est une hypothèse, l'essai donnera votre chiffre. » | « Vous allez réduire vos retours de 30 %. » |
| « Ce que vous voyez est une simulation. » | Laisser croire qu'un vrai appel est parti |
| « La date de l'essai dépend de WhatsApp, nous vous préviendrons. » | Promettre une date |

## 6. Objections fréquentes

- **« Je le fais déjà moi-même. »** → « Combien de temps par jour ? Et le soir, qui répond ? »
- **« Mes clients n'aiment pas les robots. »** → « C'est ce que nous voulons mesurer. Le client peut aussi appuyer sur un bouton. »
- **« C'est cher. »** → Reprendre le calculateur. S'il montre une perte, le reconnaître : Akked n'est pas pour cette boutique aujourd'hui.
- **« Et les données de mes clients ? »** → « Pas de vraies commandes avant la déclaration INPDP et un accès séparé pour chaque vendeur. »

## 7. Conclure

Demander **un** engagement concret :
1. « Voulez-vous être parmi les premiers testeurs ? L'essai sera gratuit sur 100 commandes. »
2. « Connaissez-vous un autre vendeur qui a ce problème ? »

Conditions avant un essai avec de vrais clients : WhatsApp testé avec un vrai numéro, déclaration INPDP, un compte par vendeur, suppression automatique des données.

## 8. Suivi

Modèle : [`modeles/suivi_vendeurs.csv`](modeles/suivi_vendeurs.csv). Copiez-le dans un tableur **privé** partagé entre vous quatre ; ne mettez jamais la version remplie sur GitHub (noms et numéros).

Étapes : `À contacter` → `Contacté` → `RDV pris` → `Démo faite` → `Testeur` ou `Refus`.

| Objectif des 2 premières semaines | Cible |
|---|---|
| Vendeurs contactés | 40 |
| Rendez-vous | 10 |
| Testeurs intéressés | 3 |

**Quand changer de direction :** si moins de 3 vendeurs sur 10 citent les retours comme un vrai problème, revoir l'offre avant de continuer à développer.
