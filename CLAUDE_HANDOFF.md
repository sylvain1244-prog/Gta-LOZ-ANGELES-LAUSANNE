# LOZ’ANGELES — reprise Claude

Préserver le moteur Three.js local, les données géographiques, les missions et les sauvegardes. Ne pas réécrire le projet en un HTML simplifié.

## Modules récents
- urban-detail.js : mobilier, nuages et éclairage local.
- storefronts.js : commerces décoratifs et enseignes nocturnes.
- human.js : détails du visage et animation de parole.
- vehicle.js : détails carrosserie et habitacle.
- transit.js : navettes décoratives sur segments routiers, sans collisions ni embarquement.
- main.js : six défis de carrière persistants.

## Priorités avant toute nouvelle version
1. Exécuter npm run check et node --test scripts/immersion.test.mjs. Tester le démarrage réel via serveur HTTP, console WebGL et Android tactile. Vérifier les exports/imports, les erreurs GPU et le temps de chargement. Aucun test runtime confirmé lors de cette passe.
2. Profiler nearRoad et la génération des façades; index spatial, budgets de draw calls, LOD, mutualisation des géométries et textures. Vérifier orientation des façades et des jantes, habitacle et éclairage.
3. Corriger les navettes: itinéraires continus, voies, collisions, arrêts, embarquement. Le métro M2 nécessite des données et un système dédié.
4. Ajouter intérieurs accessibles, garages et personnalisation persistante, métiers et économie équilibrée, PNJ avec horaires, cinématiques interactives. Ne pas annoncer ces systèmes avant implémentation et tests.
5. Vérifier GitHub Pages, URL publique, chargement des assets relatifs et sauvegardes anciennes. Ne modifier aucun autre dépôt.

## Critères de livraison
Jeu jouable sans erreur bloquante, commandes clavier et tactiles, sauvegarde/reprise, missions existantes préservées, rapport de tests et URL vérifiée. Les commerces et marques sont fictifs.
