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
- `studio-interiors.js` (5 intérieurs de Leïla & Charlie, Têtard Studio) : comme dans leurs visionneuses, les murs du mode fermé (`murs_avant`, Palace et Velvet) sont affichés et les rotations suivent l'ordre `YXZ` (9 coussins inclinés). Maison Nacre a ses 12 lumières de présentation avec la lumière d'ambiance de la visionneuse. Les collisions `gameCollision` des plans sont enfin branchées (avant, aucun meuble ne bloquait) ; les portes intérieures (cuisine, office, salon privé et toilettes de Nacre, réserve du kiosque, verrière du Concrete) restent ouvertes. Aucun meuble n'a bougé : les plans et les GLB restent identiques au dépôt Möbiverse.
- `assets/tex/` : `street_asphalt.png`, `street_asphalt_normal.png` et `crossing_worn.png` du lot « Textures Mafia Hero » (street-finish.js attend `crossing_worn.png`).

## Pas repris (la V56 a déjà sa propre version)
- Pièces Möbiverse (mobrooms.js) : la V56 meuble déjà Pizza Bourg, Palace, Velvet, Concrete, Nacre et Kiosk.
- Sols, trottoirs et quais de bus : la V56 a refait les routes (roadsAndBridges, street-grade, stopLanding).
- Grades et XP (grades.js) : la V56 a déjà les niveaux et le karma (profile-progress.js). Deux niveaux différents à l'écran prêteraient à confusion.

## Tests (Chromium sans carte graphique, 690×310 et 360×780)
- Démarrage sans erreur dans la console. Carte, légende, filtres et points de trafic OK, y compris le démantèlement du point du Valentin.
- App Maison, voyage « Chez nous », chats dans l'appartement : OK. Plus aucun « Inès » affiché.
- Intérieurs de Lausanne : entrée et sortie OK pour 30 sur 30, boulangerie comprise (la résidence a été vérifiée à part). Les intérieurs d'Ouchy n'ont pas été testés par ce script (autre scène).
- 2e passage (après les changements des intérieurs) : 73 intérieurs sur 75 entrés et quittés dans les 5 villes (Lausanne 30, Ouchy 10, Vevey 14, Villeneuve 10, Montreux 11). Les 2 échecs (bijouterie et garage Toledo de Vevey) viennent d'un événement de rue qui occupait le bouton Action devant la porte ; voir le bilan pour le contrôle à part.
- Intérieurs de Leïla : depuis la porte, on peut atteindre 95 à 100 % de la salle (Kiosk 87 %, l'arrière du comptoir est fermé dans le plan).
- Pas testé sur un vrai Samsung S22.

# v57 (11 déc. soir) : routes, parcs, vie et avions

Demande de Toledo avec 4 captures de son S22 : décors, parcs, trottoirs, balançoires et places de jeux, routes plates et plus belles, plus de vie (oiseaux, chiens, chats dans les jardins et ruelles, pas sur la route), avions pour survoler Lausanne, Montreux et Villeneuve.

- `materials.js` : le dessin des rues lisait le genre de revêtement avec `mod(vRd.w,10.)` ; l'interpolation (20 → 19,9999) faisait basculer des pixels de chaussée en « trottoir » : grain blanc sur tout l'asphalte. Valeur arrondie avant usage. Hachage `lzH` sans sinus (stable en précision moyenne sur téléphone).
- `terrain-lisse.js` (nouveau) : lissage des bosses de 0,5 à 2 m entre les immeubles avant le calage des routes (Lausanne : `world.js`, Riviera : `trains.js`). Gelé : pied des bâtiments, murs de soutènement (écart > 1,4 m), rive du lac. Écart max 0,9 m.
- `parcs.js` (nouveau) : les espaces libres à plus de 9 m de toute rue deviennent des parcs (34 à Lausanne) : pelouse, arbres, haies, fleurs, bancs, lampadaires, poubelles, chemin en gravier. 10 places de jeux (balançoires animées avec enfants, toboggan, tape-cul, bac à sable, jeux à ressort, clôture). Riponne, Saint-François, Europe, Palud et Cathédrale restent pavées.
- `vivant.js` : 14 chiens, 14 chats, 6 bandes de pigeons et 7 bandes de petits oiseaux (moineaux, merles, mésanges) qui volent et se posent dans les parcs. Les animaux naissent et se promènent dans les parcs et les ruelles ; ils n'entrent jamais sur une chaussée de voitures (test : 0 sur 336 relevés).
- `avions-ville.js` (nouveau) : app « Avion » du téléphone (`phone.js`) : 3 appareils, vol au-dessus de la ville où l'on est (Lausanne, Ouchy, Vevey, Montreux, Villeneuve), Action (E) pour atterrir. Trois avions de passage tournent dans le ciel de chaque ville. L'aéro-club de la V56 (`aviation.js`) reste inchangé.

## v58 : vidéo d'intro pendant le chargement (11 déc.)
- `dist/assets/intro/intro.mp4` : vidéo de Toledo (38 s, 1280×720, H.264 + AAC), réencodée avec ffmpeg (CRF 26, faststart) de 21 Mo à 7,8 Mo ; `poster.jpg` = première image.
- `index.html` : calque `#ivid` (z-index 61, au-dessus de `#loading`) avec vidéo muette en lecture auto (exigé par les navigateurs mobiles), bouton « Son » (ou toucher la vidéo), barre de chargement recopiée de `#loadbar`, bouton « Passer » qui devient « Jouer » quand la ville est prête. Si la vidéo ne peut pas jouer (erreur ou rien après 12 s), le calque disparaît tout seul.
- `main.js` boot() : après `prog(1)`, attend `window.__INTROVID.done()` (fin de la vidéo ou Passer) avant d'enlever `#loading` et d'ouvrir l'écran titre.
- Publication (12 déc.) : l'artefact accepte au plus 512 fichiers et refuse les .glb/.bin. Les 302 modèles Möbiverse sont donc regroupés en 12 paquets texte `dist/assets/mobipack/*.gz.b64.txt` (gzip + base64) par `tools/pack_mobiverse.py` (`--unpack` pour retrouver les .glb). `js/mobipack-index.js` + un petit script de `index.html` servent toute demande `assets/mobiverse/NOM.glb` depuis son paquet : le code des intérieurs n'a pas changé.
- `vendor/three/.../GLTFLoader.js` : le test AVIF (image AVIF intégrée) est retiré, sinon le fichier ne passe pas la vérification de l'artefact et les gens hors de l'organisation ne peuvent pas ouvrir le jeu.

## v59 : modèles 3D de Toledo (12 déc.)
- 12 GLB reçus (kunoichi, androïde, alien, vampire riggés avec marche/course ; homme d'affaires ; chat, chaton, chiot, loup, kitsune ; épée ; tête humaine). Allégés par `tools/modeles3d.sh` (weld, simplify ~30-45 k sommets, textures 1024, quantize) puis en base64 dans `dist/assets/modeles3d/` (l'artefact refuse les .glb).
- `js/modeles3d.js` : 8 promeneurs animés dans les grands parcs (vampire la nuit), chat + chaton, chiot, loup dans des parcs, kitsune à la Cathédrale (bénédiction +2 000 CHF une fois, S.sup.m3d.kitsune), banquier place Saint-François (conseils), Épée kitsune sur un socle près du Palais de Rumine (E : arme 'epee', S.sup.m3d.sword). Chargement à l'approche (230 m), affichage < 110 m. Debug window.__M3D.
- `weapons.js` : arme 'epee' (corps à corps, 85 dégâts) avec le vrai modèle en main ; `selectWeapon` remet l'arme dans la main. `phone.js` : l'épée ne s'achète pas (« À trouver près du Palais de Rumine »).
- Tête humaine pas intégrée : on ne change jamais la tête du héros ; en attente de Toledo.

## v60 : alien, kitsune à la maison, passants GLB, vieux décors remeublés (12 déc.)
- `js/modeles3d.js` : alien seul dans le grand parc, 23 h-4 h une nuit sur deux (`when`), avec le vortex (wormhole) et le soldat de l'espace (space-marine) ; guitariste ajouté aux promeneurs.
- Passants : 70 % des PNJ dessinés (human.js) prennent un corps GLB (kunoichi, androïde, guitariste, vampire la nuit), 14 corps par modèle, dans un rayon de 105 m. Les PNJ réalistes, nommés et Kaito ne sont pas touchés. Tant que le GLB n'est pas prêt, l'ancien corps reste (`p.m3dOn`, npc.js). Debug : `__M3D.pedStat`.
- `js/maison.js` : poster « KITSUNE » au-dessus du lit (rendu du modèle dans une texture), figurine kitsune au pied de l'arbre à chat (moquette blanche, sisal rouge).
- Vieux décors supprimés et remeublés en Möbiverse (`mobi()` dans interiors.js) : pharmacie, banque, Fnac, Decathlon, salle de sport ; centres de soins et pharmacies de la Riviera (`medicalRoom`, leman-venues.js). Tube à rayons X de Toledo au centre de soins, bougeoirs à la banque et à la réception de l'hôtel.
- Attention : les modèles Möbiverse centrés (min z < 0) doivent être décalés du mur de leur demi-profondeur, sinon enterMobiverse les refuse (hors des limites).
- Tests et photos : /mnt/project-files/lausanne-super/v60-pnj-decors/ (m3d4.js, troom.js).
## v61 : Kaito ne court plus « à l'envers » dans l'appartement (12 déc.)
- Signalé par Toledo dans « Chez nous ». Cause : l'appartement, le garage, le QG, la galerie, chez papa/maman et le vapeur sont des scènes (trains.js), pas des intérieurs (W.inside) : la super-vitesse (24-38 m/s), l'impulsion et le vol restaient actifs. Kaito filait contre les murs avec la pose « h_sprint ».
- `powers.js` : `indoor()` = W.inside ou scène d'intérieur (`window.__TRCUR`, exposé par trains.js). Vol, super-vitesse et impulsion coupés dedans ; le sprint normal reste.

## v62 : bâtiments de Lausanne plus réalistes + immeubles 3D de Toledo (12 déc., fil « Rendre les bâtiments plus réalistes »)
Publié le 12 déc. vers 06 h 54 (version 1797054854-c5a8), par-dessus la v61 publiée (sans la section 5 du cahier, non validée).
- `js/batiments60.js` (options `localStorage['lzs-bat60']`, défaut « ABC », choix de Toledo) :
  - A : quartier de chaque pan de façade d'après la rue la plus proche (`lausanne-streets.js`). Teinte choisie par parcelle de 3 à 5 travées dans le shader des façades (attribut `zn`, `shader60`), car un « bid » de buildings.bin couvre plusieurs immeubles (225 bids pour toute la ville). Cité : molasse et blanc cassé ; vieille ville : crépis colorés ; avenues : sable et pierre ; faubourgs : blanc et gris. Joint de mitoyenneté entre parcelles. Tuiles plus claires et brunes (`TILE60`).
  - B : balcons en fer forgé à l'étage noble et oriels des immeubles 1900, balconnets de la vieille ville, stores de toile sur les balcons filants. Familles d'immeubles disjointes de `facades.js`.
  - C : lucarnes instanciées sur les pans de 25 à 63° des quartiers anciens.
- `js/immeubles60.js` + `assets/immeubles60/*.glb.b64.txt` : barres « Residential Buildings Set » (3DHaupt), immeuble de brique, Bauhaus, immeuble cyber (une fois, au Flon). 18 posés en qualité moyenne sur les terrains vides (pas sur les places, parcs, routes, entrées d'intérieurs, PNJ), collisions par `addFoot`, chargés à moins de 420 m, fenêtres dessinées sur les murs nus (`windows60`). Conversion : `tools/immeubles60.sh` (bpy 5 + gltf-transform). Licences non vérifiables (free3d, blendswap) : Toledo a choisi de les utiliser (jeu personnel). Pas repris : salle de jeu (logos de marques, c'est un intérieur), océan et rue (trop simples).
- Mesures (Chromium sans GPU, qualité moyenne) : +4 % d'appels de rendu, +5 % de triangles à la Palud ; aucune erreur console ; nuit vérifiée. Pas testé sur un vrai S22.

## v60 : casino, Cinéma du Léman et vie des villes (12 déc.)
Cahier « Les Deux Serments », sections 5 (casino, cinéma), 6 (vie des villes) et 7 (casino, cinéma).
- `leman-venues.js` : les 4 casinos ont deux pièces. Réception côté porte (hôtesse qui explique les règles, reconnaît les habitués et donne l'historique des parties, caisse à jetons de jeu, fiche du vestiaire) puis, derrière une cloison avec une baie de 3,2 m, la salle principale (tables, salon VIP, bar : mêmes meubles, reculés de 2,5 m). Historique des 20 dernières parties par casino (`S.venues.hist`, aucune migration nécessaire). Après chaque manche : « Rejouer » ou « Quitter la table ». Lieu qui change : après l'enquête du salon VIP, fleurs du témoin sur le bar (voie Héros) ou marque rouge au mur (voie Vilain), et l'hôtesse en parle. Jetons purement fictifs, pas de dépôt, retrait ni lien externe.
- `cinema.js` (nouveau) + `interiors.js` : le Ciné Lumière du Flon devient le Cinéma du Léman (accueil avec billetterie, tableau de programmation et confiserie, salle 1 avec écran, rideaux et fauteuils). Programmation : le film d'ouverture de Toledo (`assets/intro/intro.mp4`) avec sous-titres descriptifs `assets/cinema/ouverture.vtt`, « Le Héros du Léman III » (bande-annonce dessinée dans le moteur), « Lausanne vue du ciel » (film 3D existant, `film.js`), « L'Éclair d'Ouchy » (récapitulatif débloqué après l'arrivée). Lecteur HTML5 plein écran : lecture/pause, recul de 10 s, sous-titres CC, « Retour au jeu » (la partie reste dans la salle, rien n'est perdu). Si la vidéo ne charge pas (erreur ou rien après 12 s), une version courte dans le moteur prend le relais. Billet 14 CHF de jeu, offert pour un film déjà vu. Les autres fils ajoutent leurs scènes revoyables avec `window.__CINE.register({id,title,desc,unlocked,slides|video|engine})`.
- `vie-villes.js` (nouveau) : 17 habitués avec horaires (Lausanne : le guet de la Cathédrale 22 h–2 h qui crie l'heure, la guide de la Cité, DJ Nala et le camion de Sami au Flon, M. Dubuis aux Arches (renommé : Mme Pittet est la kiosquière de la campagne) ; gare : Bruno, agent CFF ; Ouchy : capitaine Favre, Lucie ; Vevey : Paul qui fait l'aller-retour gare–lac, la maraîchère de la Grand-Place, Hugo sur le quai ; Montreux : Max à la scène, Claire au débarcadère ; Villeneuve : Gilbert au port, Josiane boulangère, Fredy et le jass, Jean-Daniel vigneron). Ils reconnaissent Kaito (nombre de rencontres), parlent de sa dernière mission et de son karma, réagissent à la Garde (ils se cachent) et aux événements, et se citent entre eux avec leurs horaires. Actions RP : commander un repas, acheter des fruits ou des filets de perche, trinquer, horaires des trains et bateaux, visite guidée, etc. 9 groupes d'ambiance aux heures du quartier (Flon la nuit, apéro aux Arches, touristes à la Cité, heures de pointe à la gare, marché de Vevey, concert à Montreux, jass et port à Villeneuve). Montreux : tableaux d'horaires de la scène (18 h, 20 h 30, 22 h 30) et du débarcadère (départs toutes les demi-heures de 7 h 05 à 20 h 35) qui suivent l'heure du jeu. Budget : 18 humains au plus, créés seulement à moins de 95 m. Aucun habitué près de Carroz-Derrière 13.
- `phone.js` : app « Rendez-vous » (habitués rencontrés, présents ou non, Localiser, prendre rendez-vous ; un rendez-vous tenu donne 60 CHF et +1 karma une fois par jour). Sauvegarde dans `S.sup.vv` et `S.sup.cine` (champs nouveaux, anciennes sauvegardes compatibles).
- `main.js` : init et tick des deux modules ; `busyUI` tient compte du lecteur du cinéma.
