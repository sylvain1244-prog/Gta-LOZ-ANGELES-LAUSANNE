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
