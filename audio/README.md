# Phrases audio en derja (à enregistrer par l'équipe)

Enregistrez chaque phrase avec un téléphone, dans une pièce calme, voix souriante et posée.
Lisez le texte arabe avec votre accent naturel. L'annonce fait répéter des mots longs (« نأكّد », « نبطّل »), normalement mieux reconnus qu'un simple « ey » ou « le ».
Nettoyez avec Audacity (gratuit) : couper les silences, normaliser le volume, exporter en **MP3 mono**.

| Fichier | Quand | Texte à lire (derja en écriture arabe, à adapter) |
|---|---|---|
| `annonce.mp3` | Début de l'appel | « أهلا وسهلا، معاك «أكّد» من طرف البوتيك. عندك كوموند جديدة. باش تأكّدها، قول «نأكّد» ولاّ انزل على واحد. باش تبطّلها، قول «نبطّل» ولاّ انزل على اثنين. باش تبدّل العنوان، قول «نبدّل العنوان» ولاّ انزل على ثلاثة. المكالمة هاذي أوتوماتيكية ومسجّلة. » |
| `merci_confirme.mp3` | Après confirmation | « يعيشك! الكوموند متاعك تأكّدت، وباش توصلك في أقرب وقت. بالسلامة. » |
| `annule.mp3` | Après annulation | « باهي، الكوموند تبطّلت. يعيشك، بالسلامة. » |
| `adresse.mp3` | Changement d'adresse | « باهي. قلّي العنوان الجديد بعد الصفّارة. » |
| `merci_adresse.mp3` | Adresse reçue | « يعيشك، العنوان الجديد وصل. البوتيك باش تتّصل بيك كان لازم. بالسلامة. » |
| `pas_compris.mp3` | Réponse incomprise | « سامحني، ما فهمتكش. نعاود. » |
| `au_revoir.mp3` | Fin sans réponse | « موش مشكلة، باش نعاودو نتّصلو بيك. بالسلامة. » |

## Optionnel : relance WhatsApp « vocale »

Hors de la fenêtre de 24 h, WhatsApp n'autorise que les **modèles** de message, et un modèle ne peut pas contenir de note vocale.
Astuce : créer une courte **vidéo** `relance.mp4` (image fixe du logo + voix derja) et l'utiliser comme en-tête vidéo
du modèle `akked_relance` (activer `WA_REMINDER_VIDEO=true`). À vérifier dans la documentation Meta des modèles.
