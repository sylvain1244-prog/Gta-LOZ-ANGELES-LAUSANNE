# PROJECT_MEMORY — LOZ'ANGELES (Black Leman Engine)

À lire en premier par toute IA (ChatGPT, Claude) qui reprend le projet.

## Identité
- Jeu d'action-aventure 3D fictif, arcade, sur la **vraie géographie de Lausanne** (données swisstopo).
- Thème : empire criminel fictif. 6 familles au sommet (Black Leman, Night Crown, Iron Wolves, Velvet Syndicate, North Ghosts, Helvetic Shadow), 6 bandes de rue en dessous (Svrenjak, Casa da Napoli, Latinos, TrailerParkBLX, Les Corbeaux, Les 87).
- 4 personnages jouables : Alanovic, Giuseppe, Nicolas, Pedro (bonus dans `web/js/chars.js`).
- Langue du jeu et de l'auteur : français.

## Règles de l'auteur (à respecter)
- Toujours partir de la version la plus avancée et ajouter, ne jamais recommencer à zéro.
- Aucun élément lié au football. Aucune méthode criminelle réelle. Aucun asset Rockstar / GTA.
- Ne jamais prétendre qu'un fichier, un asset ou un test existe s'il n'existe pas.
- Pas de bouton factice : chaque bouton fait vraiment quelque chose.
- Jouable sur téléphone Android (tactile) et sur PC (clavier, souris, manette).

## Décisions prises
| Date | Décision |
|---|---|
| 2026-11-28 | Nouveau moteur sur vraie géographie, l'ancien « Loz'Angeles city » reste intact à part |
| 2026-11-28 | Fusion : base = ce moteur ; 6 familles gardées ; personnages, véhicules, concessions, petits boulots repris |
| 2026-11-28 | Le jeu reste un jeu de mafia : retour des bandes et des ruelles à prendre |
| 2026-11-28 | La V3 Android produite par ChatGPT part de notre v2 : on garde notre v4 comme base et on reprend ses ajouts (réparation, export, défis, découvertes) |

## Où sont les choses
- Jeu publié : https://claude.ai/artifact/N1gVpiRZ1crmaDDWogpQLA (même lien à chaque version).
- Sources : `web/` (jeu), `tools/` (import des données), `docs/` (licences, performances, fonctionnalités).
- Sauvegardes de versions : `backups/v4/` (avant la V5).
- Fichier de ChatGPT reçu : `references/LOZANGELES_V3_ANDROID_chatgpt.html`.

## Contraintes techniques à connaître
- V7 : l'artefact déclare les capacités `sample` (mini IA des messages) et `downloads` (photos). Hors claude.ai, `window.claude` est absent : le jeu passe en réponses enregistrées et cache le bouton d'enregistrement.
- three.js r160 en modules ES, sans outil de build.
- L'hébergement des artefacts ne sert pas les .bin / .hdr : les binaires sont en base64 (`.b64.txt`).
- Zone jouable : carré de 500 m centré sur la Riponne / le Flon (repère local E0 2538150, N0 1152600, H0 450).
- Réseau de l'environnement de Claude : OSM/Overpass, Quaternius, Kenney bloqués ; swisstopo et Poly Haven accessibles.
- Sauvegarde : `localStorage` clé `loza-save-v1` (exportable/importable en JSON depuis l'écran Empire).

---

## Mémoire ChatGPT (avant la fusion)

# Mémoire commune ChatGPT / Claude Code
Base : ZIP original 54 fichiers, 17 modules JS. Three.js r160, géodonnées swisstopo, textures Poly Haven. Préserver les licences, missions, factions, téléphone et sauvegarde v1.
Épisode 01 : mesure FPS sur temps réel plutôt que delta simulation plafonné, borne résolution dynamique, remise à zéro des commandes au changement de focus, pause et sauvegarde lorsque l’onglet devient invisible, confirmation avant effacement, export JSON, message d’erreur au chargement du module. Contrôle syntaxique et imports locaux. Aucun test graphique interactif effectué.
Prochain épisode : tester sur navigateur et Android, puis améliorer personnages et caméra sans remplacer les systèmes existants.

EP02 : modifications dans js/human.js et js/main.js. Conserver les indices de tenues existants. Tester visuellement les visages, collisions caméra et performances PNJ avant EP03.

EP03 : js/world.js buildUrbanDetails et js/env.js transition lampadaires. Mobilier décoratif, non géolocalisé individuellement. Ne pas prétendre que Ouchy est jouable : zone active existante 500 × 500 m.

EP04–07 : consulter CHANGELOG.md. Sauvegarde v1 compatible via champ career facultatif. Tester conduite, réparation, récompenses et pause en navigateur avant publication. Les épisodes restent partiels.

V3 Immersion : quatre découvertes rémunérées, trois résidences achetables (patrimoine abstrait, sans intérieur), sauvegarde rétrocompatible. Tests : node scripts/check.mjs et node scripts/immersion.test.mjs. Test WebGL à faire.

## V10 (2026-11-29)
- Routes visibles (winding corrigé), trottoirs, pavés de la Cité, passages piétons jaunes.
- Police : jauge d'interpellation (4,5 s immobile près d'une patrouille) au lieu de l'arrestation au contact.
- Intérieurs (`js/interiors.js`) : salles fermées 40 m sous la porte, branchées sur groundAt/solidAt via `W.inside`.
- Voyage rapide gratuit (appli téléphone) limité aux lieux de missions accomplies.
- Test WebGL fait en SwiftShader (headless). Test sur vrai téléphone : à faire par Toledo.

## V11 (2026-11-29) — bible de Lausanne
- Toledo a fourni une « bible » (Gemini) : `data/lausanne-bible.json` (7 secteurs, palette PBR, mobilier suisse). Coordonnées approximatives : ne pas les préférer aux données swisstopo.
- `js/lausanne.js` : palette, secteurs, quartiers locaux (`districtAt`), styles par quartier, fontaines, rues des trolleybus.
- Bâtiments : attribut `ds` (quartier, style Flon 0 béton / 1 verre miroir / 2 Corten) par bloc ; le shader découpe chaque façade en maisons mitoyennes (teinte, fenêtres, pilastre). Les blocs swissBUILDINGS3D regroupent souvent plusieurs immeubles (225 identifiants dans la carte) : impossible d'isoler la Tour Bel-Air ou le Palais de Rumine sans réimport.
- `addObstacle` (world.js) ajoute un petit solide (fontaines) dans la partition des collisions ; ces entrées de `W.foot` ont `prop: true`.
- Test WebGL (SwiftShader headless, MEDIUM et LOW) : captures avant/après, aucune erreur console. Vrai téléphone : à faire par Toledo.

## V12 (2026-11-29) — GeoData, lot 1
- Archive de Toledo `LOZ_ANGELES_Atlas_3D.zip` : atlas.json (copié dans `data/atlas.json`), PROMPT_CLAUDE.md (pipeline de référence), index.html, original.html. Pas de `import_geodata.py` ni de `PIPELINE_3D.md` dedans.
- `tools/import_geodata.py` (dépendances : numpy, tifffile, imagecodecs, shapely, gdal-bin) régénère `data/` : terrain.bin (en-tête 32 octets : E0, N0, H0, pas, nx, nz, x0, z0), buildings.bin, footprints.json, roads.json, meta.json (`bounds`, `playBox`), manifest.json, inventory.json. Puis encoder en base64 : `base64 -w 0 terrain.bin > data/terrain.bin.b64.txt` (idem buildings).
- swissBUILDINGS3D : seules les éditions 2020 sont découpées par feuille (1243-14, 1243-32) ; les éditions 2023–2026 sont nationales (trop lourdes). EGID vide dans ces tuiles.
- Emprise locale x −900…400, z −400…450 ; zone jouable x −760…250, z −250…320. `inPlay` et `inBounds` (world.js) remplacent les tests carrés `Math.abs(x) < W.play`.
- Ordre de livraison de Toledo : Flon–Saint-François–Montbenon (fait, V12) ; puis Gare–Grancy–Ouchy ; puis Riponne–Cité–Bessières.


## V12.1 (2026-11-29)
GPS : graphe limité à la zone jouable (EDGE 30 m dans js/route.js). playBox élargie à x 340 (tools/import_geodata.py PX1) pour le Pont Bessières et la rue Caroline. Toute route GPS de mission doit rester dans pbox ± 40 (bord physique).

## V13 (2026-11-29)
Vie de rue : js/streetlife.js (appelé par buildUrban), utilise W.facades.awn / .cands / .bal. LIFE.spots = positions des terrasses (tests). La préversion V20 externe est basée sur une version antérieure à la V11 : ne jamais la fusionner telle quelle (elle remplace immersion.js et les données V12).

## V14 (2026-11-30) — Grand Lausanne
- Données : `tools/import_geodata.py` avec REGIONS (3 rectangles), sortie gzip+base64 (`meta.gz`), `buildings.bin` à en-tête 12 octets (n négatif, OX, OZ). Lire via `W.bldD` (jamais `W.bld` directement).
- Murs swissBUILDINGS3D en TIN : lus par `wkt_polys` (CSV WKT d'ogr2ogr), ne plus repasser par GeoJSON.
- Zones jouables : `W.pboxes`, `inPlay` (union), `clampPlay`, `isLake`. `W.pbox` = boîte englobante (cartes).
- Rendu : `updateCells(camera.position)` toutes les 0,25 s (cellules bâtiments/routes, relief fin à la demande, `splitInstances`, masquage des objets posés au-delà de 420 m ; `userData.keepFar` pour les exceptions).
- Personnages de foule : `bakeHuman(makeHuman(look))` (1 SkinnedMesh). Ne pas cuire le joueur (dressHuman modifie ses pièces).
- Passants/voitures relocalisés autour du joueur (`edgeNear` dans npc.js, `p.keep`/`c.keep` pour l'empêcher).
- Sauvegarde : `backups/v13/` dans le dossier projet.

## V15 (2026-11-30) — Ville vivante
- `js/transit.js` : lignes TLZ (LINES, arrêts accrochés par nom de rue swissTLM3D), bus cinématiques sur `line.P` (pas dans CARS), `RIDE` (trajet bus/métro, le joueur est masqué, main.js saute updatePlayer), `transitPrompts` doit être appelé avant le test de la touche E (sinon promptFn est nul).
- `js/names.js` : noms/métiers/répliques (personOf, talkLine), BRANDS (48 enseignes parodiques, jamais de logo), atlas 4×12 ; `LIFE.shops` (streetlife.js) liste les vitrines avec marque, utile pour l'empire.
- `js/people.js` : E pour parler aux passants (`p.person`, `p.talkT`).
- `route.js` exporte `pathBetween(ax, az, bx, bz, car)`. `vehicle.js` exporte `carLOD(c, near)`. `API.mapLayer(fn)` ajoute une couche à la grande carte.

## V16 (2026-11-30) — Histoires
- `js/story.js` : STORY (id, kind main/perso/heist, ch, giver, need, steps). Lieux SPOTS en repère local, vérifiés dans la zone jouable. `S.x.story = { done, choices }`. `beginById(id)` pour tester en console. `API.onBusted(fn)` appelé par busted().
- Tests : le jeu headless tourne ~3 fois moins vite que le temps réel (dt plafonné à 0,05 s à 2 i/s) : attendre en conséquence.

## V17 (2026-11-30) — Empire
- `js/empire.js` : BIZ (tirés de LIFE.shops après buildUrban), ZONES (quartiers de DISTRICTS), `S.x.emp = { own, infl, ctrl, raidT }`. Raids seulement hors mission (story, c1m1, quêtes, contrat). `EMPIRE.influence(code, v)` ; `API.onRuelle` relie gangs.js à l'influence.

## V18 (2026-11-30) — Combat et police
- wanted.js : `WANTED.sx/sz/sr/out` (zone de recherche), `blocks`, `heli`, `testBlock()`. Patrouilles : `c.path` via `pathBetween`, une voiture recalculée toutes les 0,45 s.
- weapons.js : `A.aimSpread()`, `A.onHit(head, kill)`, `A.coverMul(hx, hz)` fournis par main.js (aimSteady, coverAt).

## V19 (2026-11-30) — Ambiance et tactile
- `js/audio.js` : RADIO, radioToggle/Next, radioTick(dt, inCar), radioEnterCar (localStorage `loza-radio`), ambienceTick. Météo 'neige' dans env.js, uniform `WORLD.snow` dans materials.js.
- main.js : OPT {sens,size,vib,inv} dans localStorage `loza-touch`, `buzz()`, classe `body.incar`. enterCar appelle `carLOD(c, true)`.
- Reste à faire : test sur vrai S22 (tactile, performances, son), jouer toutes les missions une par une.

## V20 (2026-11-30) — Alertes, banques, épiceries
- `js/alerts.js` : alertBanner(title, sub, kind, dur), shotAt(x, z), alertsTick(dt, yaw). API.alert / API.shotAt. weapons.js : les hostiles alertés courent vers le joueur jusqu'à 200 m (sauf h.hold).
- interiors.js : DEFS acceptent `pos` ; BANKS/SHOPS par quartier ; ROBBERY, `S.x.rob[id] = horodatage`. Pose 'hands_up' dans human.js.
- world.js : resolve() ignore les bâtiments quand le joueur est dans une salle (W.inside). Passages piétons filtrés (virage, pente > .3 rad, chevauchement, continuation de la même rue).
- story.js : kind 'annexe' (an1–an8, couleur verte, lettre A).
