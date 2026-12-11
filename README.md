# Loz’Angeles Super · passage de relais V56

- Référence : V56 publique, commit source 8ba9ede9d36c3b2e60e35fb98d12fe0e6de882cd.
- Comparaison visuelle : https://mafia-hero-ouchy.sylvain1244.chatgpt.site
- `dist/` contient tous les fichiers du jeu livré, octet pour octet, hors métadonnées propres à son ancien hébergeur. Les documents de passation sont à côté et ne modifient pas le jeu.
- Les sauvegardes sont dans le navigateur. Elles ne font pas partie du ZIP et ne migrent pas automatiquement d'un domaine à l'autre.
- Les GLB originaux Möbiverse restent crédités à Leïla & Charlie, Têtard Studio. Réserve le dépôt de travail à un accès privé ; aucun besoin de publier le ZIP, les modèles, ni le dépôt source.

## Démarrer la version intacte

1. Cloner la branche atlas-v56 dans un dossier différent de l’ancien projet Claude, ou extraire le ZIP V56.
2. Dans le dossier qui contient `dist`, vérifier l’archive avec `py verifier_v56.py` sur Windows ou `python3 verifier_v56.py` sur macOS/Linux.
3. Windows : `py -m http.server 8080 --bind 127.0.0.1 --directory dist`. Sur macOS/Linux, remplacer `py` par `python3`.
4. Ouvrir http://127.0.0.1:8080/ dans Chrome. Ne pas double-cliquer sur `index.html` : modules et ressources sont chargés par HTTP. Aucun npm install ni compilation requis. La typographie peut utiliser une police locale de secours hors ligne.
5. Avec Claude Code sur ordinateur, ouvrir ce dossier extrait et coller `Prompt_Claude_Loz_Angeles_V56.txt`. Avec Claude sur téléphone, préférer un nouveau projet et un dépôt GitHub **privé** contenant les fichiers décompressés, pas le ZIP. Une base en lecture seule (par exemple `base-v56-atlas`) et une branche distincte pour les modifications (par exemple `claude/amelioration-01`). Garder l’ancien projet de Claude séparé. Les autorisations GitHub et la capacité de modifier des fichiers dépendent de l'interface Claude utilisée.

## Fichiers à lire en premier (selon la demande)

- `dist/index.html`, `dist/js/main.js` : ouverture du jeu et raccordement des modules.
- `dist/js/game.js`, `arrivee.js`, `intro.js` : état, sauvegarde et reprise.
- `dist/js/interiors.js`, `studio-interiors.js`, `shops-riviera.js` : portes, sorties, aménagements visitables.
- `dist/js/home-arrangements.js`, `home-decor.js`, `home-furniture-bounds.js`, `appart.js`, `leman-venues.js` : quatre aménagements, collisions, lieux et achats.
- `dist/js/world/roadsAndBridges.js` : routes, ponts et raccords de terrain, avec la configuration existante.
- `dist/assets/mobiverse/plans/` : plans d’origine. Ne lire que le plan concerné, pas tous les modèles. L’accès à la scène charge déjà les GLB concernés à la demande.
- Ne pas mettre `dist/assets/`, `dist/data/`, `dist/vendor/` ni `dist/games/` dans le contexte Claude par défaut. Les conserver physiquement dans la copie qui sert à exécuter le jeu.

## Contrôles ciblés avant d’accepter une modification

- Référence inchangée : le vérificateur compare chaque fichier à la V56 et signale tout changement.
- Pour une future amélioration, le même contrôle indique quels fichiers ont changé ; comparer avec le diff attendu. Garder le manifeste original tel quel.
- Après changement d’intérieur, entrer et ressortir de Pizza Bourg, marcher dans le magasin, puis reprendre une sauvegarde de test. Répéter pour le logement concerné. Tester l’achat une seule fois, le retour à la porte et le bouton Action au tactile.
- Si la reprise ou les routes sont touchées : tester Continuer à plusieurs reprises sans rejouer l’intro, puis vérifier les points d’accès concernés, le Flon et le pont Bessières.
- Ne pas confondre simulation et test sur téléphone. Les tests automatisés ne garantissent pas le rendu ni la fluidité sur un Samsung physique.
