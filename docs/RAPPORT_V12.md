# Rapport V12 — GeoData, lot 1 (Flon, Saint-François, Montbenon, Chauderon)

Référence : `PROMPT_CLAUDE.md` de l'archive `LOZ_ANGELES_Atlas_3D.zip` (Toledo, 2026-11-29). L'archive ne contenait ni `import_geodata.py` ni `PIPELINE_3D.md` ; le script `tools/import_geodata.py` a été écrit pour ce lot.

## Données (étapes 1 et 2 du pipeline)
| Jeu | Tuile | Millésime | Taille | SHA-256 (début) |
|---|---|---|---|---|
| swissALTI3D 0,5 m | 2537-1152 | 2021 | 16,9 Mo | 8ed5ccf4b3eeba49 |
| swissALTI3D 0,5 m | 2537-1153 | 2021 | 16,3 Mo | 206b53393154d638 |
| swissALTI3D 0,5 m | 2538-1152 | 2021 | 17,2 Mo | 25c8204a01d26e63 |
| swissALTI3D 0,5 m | 2538-1153 | 2021 | 17,4 Mo | 99a660ef6505d8e0 |
| swissBUILDINGS3D 3.0 | 1243-14 | 2020 | 47,5 Mo | 56cf825178412e4f |
| swissBUILDINGS3D 3.0 | 1243-32 | 2020 | 24,5 Mo | 35a52f111384c289 |
| swissTLM3D routes | service identify (emprise) | non fourni par le service | — | — |

Détail complet (URL, empreintes entières) : `data/manifest.json`. Licence : géodonnées ouvertes swisstopo, mention « © swisstopo ».
Repère : LV95 (EPSG:2056), altitudes telles que livrées par swisstopo ; origine locale inchangée (E0 2 538 150, N0 1 152 600, H0 450).
Emprise : E 2 537 250 – 2 538 550, N 1 152 150 – 1 153 000 (1300 × 850 m) ; zone jouable 1010 × 570 m.
Inventaire : `data/inventory.json`, 348 objets swissBUILDINGS3D (UUID, genre, emprise, hauteurs, origine et année de saisie : 2012 à 2020). EGID vide dans ces tuiles.

## Construction (étape 3)
- Relief, rues, chemins et escaliers viennent des données ; ponts, rues et bâtiments sont des couches distinctes.
- Ponts : Grand-Pont, Pont Bessières et, nouveau, Pont Chauderon (tracé swissTLM3D « Pont Chauderon »). La Voie du Chariot passe dessous ; le tablier n'entre pas en collision avec la rue inférieure (test du tablier par hauteur, comme les deux autres ponts).
- Le Flon reste une plateforme remblayée : aucune arche enfouie n'est montrée.

## Écarts et inconnues
- Monuments (étape 4) : pas encore modélisés à partir de vues. Le Palais de justice de Montbenon et le Casino ont les volumes et toitures swissBUILDINGS3D, avec les façades procédurales du jeu.
- Esplanade de Montbenon : dallée, pas en pelouse. La couverture du sol swissTLM3D n'est pas encore importée ; on n'invente pas les pelouses.
- Export GLB par cellule de 128 m, KTX2 et Meshopt (étape 5) : non fait. Le relief est découpé en 6 cellules avec niveaux de détail ; le reste est encore chargé d'un bloc.
- Bâtiments : swissBUILDINGS3D livre souvent un îlot entier comme un seul objet ; le découpage en maisons reste procédural (V11).
- Silhouettes lointaines hors emprise : blocs décoratifs génériques, pas des données.

## Mesures (étape 6), Chromium headless, rendu logiciel SwiftShader, 1280 × 720
Même point de vue (Place de la Riponne), sans ombres. Les nombres varient de ±15 % selon les passants et la circulation.

| Version | Qualité | Appels de rendu | Triangles |
|---|---|---|---|
| V11 | LOW | 164 | 468 000 |
| V12 | LOW | 209 | 612 000 |
| V11 | MEDIUM | 211 | 756 000 |
| V12 | MEDIUM | 117 | 784 000 |

Budget du pipeline : 150 appels et 400 000 triangles. V11 le dépassait déjà ; V12 reste au même niveau en MEDIUM et monte de 30 % en LOW. Prochaine étape pour tenir le budget : cellules chargées à la demande et instances découpées par cellule.
Pas de mesure d'images par seconde sur un vrai téléphone : à faire sur le Galaxy S22 Ultra.

## Tests faits
- `node scripts/check.mjs` (0 erreur), `node --test scripts/immersion.test.mjs` (réussi).
- Chargement complet, nouvelle partie, déplacement du joueur à Montbenon, Place Chauderon, sur et sous le Pont Chauderon, Voie du Chariot, Riponne : quartier affiché correct, aucune erreur console, captures aériennes et au sol.
- Non testé : contrôles tactiles sur appareil, perte de contexte WebGL, sauvegarde après déplacement dans la nouvelle zone (format inchangé).
