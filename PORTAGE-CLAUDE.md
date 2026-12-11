# Portage de nos ajouts sur la V56 Atlas (11 déc.)

Base : V56 Atlas (commit 8ba9ede). `verifier_v56.py` signale donc les fichiers ci-dessous comme modifiés : c'est voulu.

## Ajouté
- `js/carte.js`, `js/trafic.js` : icônes de la carte et de la mini-carte (« ? » jaunes = Mode Histoire, « ? » bleus = quêtes annexes, événements, cannabis vert, cocaïne blanche), légende avec filtres (elle reprend aussi les pictogrammes de la V56, l'ancien volet « Légende carte / mini-carte » est masqué), GPS en touchant une icône, 6 points de trafic (démanteler en héros, braquer en vilain).
- `main.js` : import et branchement de carte.js (init, mini-carte, grande carte, tick).
- `annexes.js`, `riviera.js` : « ? » bleu pour les quêtes annexes.
- `maison.js` : chats Adès (noir et blanc) et Mitsukette (siamoise), app Maison du téléphone (`phone.js` : entrée « Maison », voyages vers la maison, le garage, la rue et Ouchy).
- Inès devient Leïla dans tous les textes (appart, arrivée, famille, hub, journal, lieux, ouchy, profil, souvenirs, tuto). La pilote « Inès S. » des courses reste Inès.
- `world.js` (resolve) : dans un intérieur, les bâtiments de la ville ne repoussent plus le héros. La V56 bloquait encore la sortie de la boulangerie et de la résidence de Lausanne.
- `interiors.js` : près de la porte d'un intérieur, aucun autre module ne peut remplacer « E sortir ».

## Pas repris (la V56 a déjà sa propre version)
- Pièces Möbiverse (mobrooms.js) : la V56 meuble déjà Pizza Bourg, Palace, Velvet, Concrete, Nacre et Kiosk.
- Sols, trottoirs et quais de bus : la V56 a refait les routes (roadsAndBridges, street-grade, stopLanding).
- Grades et XP (grades.js) : la V56 a déjà les niveaux et le karma (profile-progress.js). Deux niveaux différents à l'écran prêteraient à confusion.

## Tests (Chromium sans carte graphique, 690×310 et 360×780)
- Démarrage sans erreur dans la console. Carte, légende, filtres et points de trafic OK, y compris le démantèlement du point du Valentin.
- App Maison, voyage « Chez nous », chats dans l'appartement : OK. Plus aucun « Inès » affiché.
- Intérieurs de Lausanne : entrée et sortie OK pour 30 sur 30, boulangerie comprise (la résidence a été vérifiée à part). Les intérieurs d'Ouchy n'ont pas été testés par ce script (autre scène).
- Pas testé sur un vrai Samsung S22.
