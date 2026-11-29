# ARCHITECTURE

Jeu web en modules ES (`web/js/`), three.js r160 chargé par importmap depuis jsDelivr. Point d'entrée : `web/index.html` → `js/main.js`.

## Modules
| Fichier | Rôle | Dépend de |
|---|---|---|
| core.js | rendu, scène, caméra, qualité LOW/MEDIUM/HIGH/ULTRA, résolution dynamique | — |
| materials.js | textures PBR Poly Haven, matériaux | core |
| world.js | terrain swissALTI3D, bâtiments swissBUILDINGS3D, routes swissTLM3D, ponts, collisions, graphes route/piéton | core, materials |
| env.js | cycle jour/nuit, météo, HDRI | core, materials, world |
| human.js | personnages articulés procéduraux, poses et animations | core, materials |
| vehicle.js | catalogue (voitures, motos, signatures), physique, dégâts, son | core, materials, world |
| npc.js | piétons et circulation | core, human, vehicle, world |
| game.js | état S, familles, rangs, compétences, sauvegarde, dialogues | core, human |
| mission.js | lieux clés, mission « Le retour » | chars, core, game |
| content.js / sidequest.js / barks.js | quêtes annexes au format JSON de l'auteur, répliques des PNJ | … |
| wanted.js | recherche 5 niveaux, Garde Lémanique (fictive) | core, game, vehicle |
| weapons.js | armes arcade, hostiles génériques (`makeHostile`) | core, game, human, wanted, world |
| equipment.js | équipement et effets | core, game, materials |
| phone.js | téléphone LEMAN-OS (messages, contacts, GPS, taxi, banque, garage, équipement, armes, photo, météo, concessions) | nombreux |
| route.js | itinéraire GPS : graphe fin des routes, A*, ruban au sol, tracé 2D | core, world |
| roofs.js | cheminées, blocs techniques, cages d'escalier, lanterneaux, antennes sur les toits réels | core, materials |
| urban.js | mobilier urbain instancié, halos, nuages, lumières proches | core, world, env |
| chat.js | messagerie intelligente : phrases enregistrées → actions (voiture, boulot, ruelle, avocat, objectif, rendez-vous), intention du texte libre, réponse mini IA (`claude.use('sample')`) ou enregistrée | game, phone, chars, city, wanted, gangs, mission |
| chars.js | 4 personnages et bonus | game |
| city.js | concessions, petits boulots | chars, core, game, human, mission, world |
| gangs.js | bandes de rue, 16 ruelles à prendre, contre-attaques | chars, core, game, mission, phone, weapons, world |
| career.js | distance, défis, découverte des lieux, coût de réparation | game, mission, world |
| events.js | événements aléatoires (voleur, enveloppe, embuscade) | chars, city, core, game, gangs, human, wanted, weapons, world |
| facades.js | stores et balcons instanciés, calés sur la grille de fenêtres du shader | core |
| gamepad.js | lecture de la manette (API Gamepad) | — |
| main.js | joueur, caméra, HUD, menus, entrées, boucle | tous |

## Objet API partagé
`main.js` passe un objet `API` aux systèmes (`initSide`, `initWanted`, `initWeapons`, `initPhone`, `initCity`, `initGangs`, `initCareer`, `initEvents`) : joueur, toast, prompt, marqueur, objectif, minuteur, dégâts, livraison de véhicule, `busy()`, etc.

## Boucle (main.js, `frame`)
`padTick` → `updatePlayer` → mission, quêtes, armes → `updateWanted`, `updateHostiles`, `phoneTick`, `cityTick`, `gangTick`, `careerTick`, `eventTick` → caméra, HUD, rendu.

## Données
`web/data/` : `terrain.bin.b64.txt`, `buildings.bin.b64.txt`, `roads.json` (avec les vrais noms de rues), `footprints.json`, `meta.json`. Régénérées par `tools/import_geo.py`.
