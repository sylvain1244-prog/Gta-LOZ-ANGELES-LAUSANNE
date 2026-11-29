# BUG_REPORT

| # | État | Bug | Détail |
|---|---|---|---|
| 1 | Corrigé V4 | Choix de dialogue impossibles au toucher | La couche tactile plein écran passait par-dessus le HUD. Le HUD est maintenant au-dessus (z-index 5 contre 4) |
| 2 | Corrigé V5 | « Nouvelle partie » gardait les ruelles d'une partie précédente | Remise à zéro des ruelles, du respect des bandes et de la carrière |
| 3 | Corrigé V5 | Effacer la sauvegarde sans confirmation | Confirmation ajoutée (idée de la V3 ChatGPT) |
| 9 | Corrigé V6 | Galaxy S22 Ultra mis en qualité LOW | Détection par la puce graphique |
| 4 | Ouvert | La caméra peut passer dans un mur dans les ruelles étroites | Pas de collision caméra-bâtiments |
| 5 | Ouvert | Les patrouilles de la Garde Lémanique foncent vers le joueur sans suivre les routes | À brancher sur le graphe routier |
| 6 | Ouvert | Pas de tir depuis un véhicule | — |
| 7 | Ouvert | La moitié est du Pont Bessières est hors zone jouable | Résolu par l'extension de la zone (V6) |
| 8 | Ouvert | Le choix à +1 000 CHF de la quête 1 reste verrouillé | La compétence Négociation ne dépasse pas 1 pour l'instant |

Tests automatiques utilisés : Playwright + Chromium (rendu logiciel SwiftShader), écran PC 1100×660 et téléphone 400×820 tactile ; manette simulée en remplaçant `navigator.getGamepads`.

## #10 — Listes Messages/Contacts plantaient avec le chef de bande (corrigé V7)
Le contact « bande » n'a pas de famille (`f: null`) ; `FACTIONS[c.f].col` levait une erreur. Corrigé avec `fcol()`/`fname()` dans phone.js.

## À vérifier sur téléphone réel
- La mini IA (capacité `sample`) n'a été testée qu'avec une réponse simulée : le vrai appel n'est possible qu'une fois l'artefact ouvert sur claude.ai.
- L'enregistrement de photo (`downloads`) : idem, testé avec une simulation.

## #11 — Routes qui clignotent aux carrefours (corrigé V8)
Rubans de routes superposés à la même hauteur : combat de profondeur. Les routes n'écrivent plus la profondeur et sont dessinées dans un ordre fixe.

## #12 — Fenêtres qui scintillent au loin (corrigé V8)
Motif procédural plus fin qu'un pixel. Fondu vers une teinte moyenne selon fwidth().

## #13 — Anneaux flottants dans les rues en pente (corrigé V8)
Anneaux plats remplacés par des anneaux qui suivent le sol (groundRing).

## #14 — Asphalte invisible, routes « dallées » (corrigé V10)
Les rubans de routes (asphalte, pavés, chemins) avaient leurs triangles dans le mauvais sens : la face visible regardait vers le sol, three.js les éliminait. On voyait le sol dallé du terrain à la place. Ordre des indices corrigé dans `buildRoads`.

## #15 — Arrestation au moindre contact d'une patrouille (corrigé V10)
À moins de 5 m d'une patrouille à pied, la vie baissait de 10/s jusqu'à l'« interpellation ». Remplacé par une jauge d'interpellation (immobile 4,5 s près d'une patrouille).
