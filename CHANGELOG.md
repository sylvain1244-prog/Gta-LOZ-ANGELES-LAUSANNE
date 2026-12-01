# CHANGELOG

## V20 — Alertes, banques, épiceries et quêtes annexes (2026-11-30)
- **Alertes animées** : bandeau « ⚠ WARNING » à rayures quand un groupe armé alerté fonce sur toi dans un rayon de 200 m (« Le clan Svrenjak arrive · 3 hommes · 144 m à l’est »). Les ennemis alertés courent désormais vers toi jusqu’à 200 m. Arc rouge au bord de l’écran du côté du tireur et bandeau « ON TE TIRE DESSUS » ; flèche orange vers l’ennemi le plus proche. Bandeaux aussi pour les raids sur tes commerces, les attaques de ruelles, l’hélicoptère et les vigiles de banque. Vibration sur téléphone.
- **6 banques** (BCV Vaudrouille, UBZ Banque, Crédit Suissou, Raiffeisoon, PostFinasse, Banque Migrosso) et **10 épiceries** (Migrosso, Coopla City, Dennair, Aldo Discount, Liddle, Volgue, Épicerie du Coin, Kayoss Kiosque, Spargne, Manorite Food) réparties dans les quartiers. On y entre (E) : guichets vitrés, coffre-fort, file d’attente et vigile, ou rayons, frigo et caisse. Symboles $ et É sur la carte.
- **Braquages** : arme à feu en main, E au comptoir. Les employés lèvent les mains ; reste près du comptoir pendant qu’ils remplissent le sac (épicerie 7 s, 120 à 280 CHF, 2 étoiles ; banque 14 s, 900 à 1800 CHF, alarme puis 3 étoiles et 4 vigiles armés dehors). Partir avant la fin déclenche l’alarme. Délai avant de pouvoir revenir : 6 min (épicerie) et 15 min (banque), gardé dans la sauvegarde.
- **8 quêtes annexes** (colonnes vertes « A ») : Le latte de 8 h 02 (Starbubuck), Les vélos de la Riponne, Taxi pour Ouchy, Graffitis au Flon, La fondue qui fuit, Garde rapprochée, Courses de nuit (Kayoss), Le chat du syndic.
- **Rues** : les passages piétons ne sont plus posés dans les virages serrés, sur les pentes de plus de 17°, à cheval sur la route transversale, ni au milieu d’une rue qui continue tout droit (1112 → 286, mieux placés). Trottoirs et bords de chaussée ne grimpent plus les talus (ils formaient des pans presque verticaux).
- Correctif : dans un intérieur, les bâtiments en pente situés au-dessus ne repoussent plus le joueur.
- Tests (Chromium headless, LOW) : 20 intérieurs placés ; épicerie braquée ; banque braquée (+1228 CHF, 3 étoiles, 4 vigiles dehors, bandeau WARNING, arc de tir) ; groupe Svrenjak signalé à 144 m ; quête an1 lancée ; vues aériennes des passages piétons. Non testé sur téléphone ; les quêtes annexes n’ont pas toutes été jouées jusqu’au bout.

## V19 — Ambiance, radio et tactile (2026-11-30)
- **Radio en voiture** (touche N, bouton RADIO sur téléphone) : 5 stations synthétisées (Léman Lounge 94.2, Flon FM 101.7, Rap du Lac 89.0, Radio Accordéon Vaudois 97.5, Ouchy Classique 88.4) avec sous-titres d'animateurs et publicités parodiques ; la dernière station est retenue.
- **Ambiance sonore** : pluie, vent, tonnerre et rumeur de la ville selon la météo.
- **Neige** : nouvelle météo « neige » (flocons, brouillard, neige qui s'accumule sur les sols et l'herbe), incluse dans la rotation et le bouton météo.
- **Options tactiles** (pause) : sensibilité, taille des boutons, vibrations, inversion vertical ; vibration quand tu prends ou donnes un coup.
- Correctif : une voiture volée de loin s'affichait sans roues (niveau de détail lointain).
- Tests (Chromium headless, LOW, émulation 915×412 tactile) : neige, changement de station, bouton RADIO en voiture, options tactiles appliquées. Non testé sur un vrai téléphone ; le son n'a pas été écouté (headless).

## V18 — Combat et police (2026-11-30)
- **Visée plus fine** : la dispersion se resserre quand tu restes immobile en visant (jusqu'à −65 % en 0,9 s ; le réticule rétrécit), chaque tir la rouvre (recul). Tirs à la tête : sur PC la tête est testée à part (dégâts ×2,4) ; sur téléphone, la visée assistée stabilisée donne une chance de tir à la tête. Marqueur de touche sur le réticule (blanc, rouge pour la tête).
- **Couverture** : un mur ou une voiture entre toi et le tireur réduit fortement ses chances de te toucher (accroupi derrière : −88 %, debout : −60 %) ; accroupi à découvert : −25 %. Indicateur « À couvert » face au tireur alerté le plus proche.
- **Hommes de main mobiles** : ils se rapprochent quand tu es loin, reculent quand tu es trop près et se décalent latéralement (collisions avec les bâtiments respectées).
- **Garde Lémanique plus maligne** :
  - zone de recherche autour du dernier endroit où tu as été vu (70 m + 30 m par étoile), en pointillés sur la mini-carte ; perdre la recherche est rapide hors de la zone, lent si tu te caches dedans ;
  - les patrouilles suivent le vrai réseau routier (itinéraire A* recalculé à tour de rôle), fouillent la zone quand elles t'ont perdu et reculent quand elles sont coincées contre un mur ;
  - 3 étoiles et plus : barrages devant toi (deux voitures en travers et une herse : vitesse −65 %, dégâts) ; 4 étoiles et plus : hélicoptère avec projecteur qui te suit (tant qu'il te voit, impossible de perdre la recherche ; il vole à 75 km/h, une voiture rapide le sème).
- Tests (Chromium headless, LOW) : recherche 4 étoiles (3 patrouilles, itinéraire de 120 points, hélicoptère), barrage déclenché à la Gare, hommes de main qui se déplacent, tir assisté qui touche (marqueur affiché). Le tir à la tête PC et l'indicateur de couverture n'ont pas été vérifiés visuellement.

## V17 — Empire (2026-11-30)
- **Commerces à racheter** (`js/empire.js`) : 23 vraies vitrines à enseigne parodique réparties sur toute la carte (au plus 2 par quartier) : Coopla à Malley, McDonuts en Sous-Gare, Bijouterie Diamantine, UBZ Banque Privée, Swatcho à Ouchy… Prix de 7 000 à 60 000 CHF selon le type (café, restauration, boutique, bar, luxe, banque) et le quartier. Plaque au sol et étiquette flottante : blanche = à racheter, verte = à toi (caisse affichée), rouge = saccagé.
- Chaque commerce remplit sa caisse (une heure d'activité par minute réelle, plafond 8 heures) : il faut passer **encaisser** sur place. Gestion : rénovation (+25 % de recette, 2 niveaux), sécurité (raids moins fréquents, 2 niveaux), réparation après un saccage.
- **15 quartiers** (Flon, Cité, Riponne, Saint-François, Bel-Air, Grand-Chêne, Palud, Montbenon, Chauderon, Gare, Sous-Gare, Ouchy, Sévelin, Prélaz, Malley), chacun tenu au départ par une des six familles avec une force de 35 à 65. Ton influence monte en rachetant des commerces (+22), en prenant des ruelles (+10), en repoussant des raids (+10) et par les assauts (+45). Influence ≥ force : le quartier est à toi (+15 % de recette pour tes commerces, 150 CHF par minute de protection).
- **Guerres de gangs** : toutes les 4 à 7 minutes, une famille rivale attaque un de tes commerces (message, minuteur de 2 min 30, 3 à 5 attaquants). Repoussé : +500 CHF et influence ; raté : commerce saccagé et influence −15. **Assauts** lancés depuis le tableau de l'empire (2 500 CHF, au moins 15 d'influence) : 70 s à tenir le point de ralliement contre trois vagues.
- Tableau de l'empire : sections « Histoires » (progression) et « Commerces et quartiers » (recettes, caisses, influence, boutons d'assaut). Grande carte : quartiers teintés de la couleur de leur maître avec influence/force, commerces (blanc, vert, rouge), raid en cours entouré.
- Enseignes : les vitrines retenues sont tirées dans toute la carte (avant : les premières trouvées, d'où des quartiers sans enseigne en LOW).
- Tests (Chromium headless, LOW) : rachat (Coopla, −13 000 CHF, influence 22), gestion et encaissement, raid déclenché, défendu (+500 CHF, influence 32), assaut sur le Flon lancé depuis le tableau puis réussi (quartier contrôlé, influence 65), grande carte. Pas de test sur téléphone.

## V16 — Histoires (2026-11-30)
- Moteur d'histoires (`js/story.js`) : 23 nouvelles missions démarrées à des points de rendez-vous (colonnes de lumière : or = campagne, bleu = histoire personnelle, rouge = braquage ; aussi sur la grande carte). Types d'étapes : rendez-vous, course contre la montre (à pied ou en voiture), ramassage, combat, défense d'une zone par vagues, fuite de la Garde Lémanique, poursuite (la cible fuit par le graphe routier en s'éloignant du joueur), voiture de mission ou de fuite, choix moraux qui modifient la réputation.
- **Chapitre 2 · Les maîtres de la ville** (5 missions : La nuit du Flon, Les quais d'Ouchy, Fer et rouille à Malley, Le guet de la Cathédrale, Le conseil de Montbenon) et **Chapitre 3 · Légende du Léman** (L'Horloger, Le registre du lac, Légende du Léman, avec trois fins pour Ilyan Rochat).
- **Une histoire par personnage** (3 missions chacun, visibles seulement avec ce personnage) : Alanovic « les fantômes de la guerre » (Dragan, Brik Hoxha, Malley et Prélaz), Giuseppe « le sourire de Naples » (Don Enzo, le comte Valdieri, le photographe), Nicolas « enfant du pays » (escaliers du Flon, sonos de Sévelin, fuite vers la Brume d'Ouchy), Pedro « l'autre rive » (El Contador, Sous-Gare, avenue de Cour).
- **Trois braquages** abstraits (aucune méthode réelle : on tient la zone, on fuit, on livre) : Bijouterie Diamantine (rue de Bourg, plan discret ou rapide), le fourgon de la Gare, le casino de Montbenon.
- Échec propre (interpellation, K.-O., temps écoulé, véhicule détruit, cible échappée) : la mission revient à son point de départ. Munitions de pistolet complétées avant les combats. Récompenses multipliées par le bonus de Pedro, rangs : les missions d'histoire comptent double.
- Sauvegarde : nouveau champ `x` (état étendu : histoire, puis empire), ancien format lu sans perte. Fin du chapitre 1 : l'objectif renvoie vers Aurelio.
- Tests (Chromium headless, LOW) : « La nuit du Flon » jouée de bout en bout (+4000 CHF, mission suivante proposée), « Les quais d'Ouchy » (voiture de mission, poursuite et interception), braquage de la bijouterie complet (plan, défense, vagues, voiture de fuite, fuite, livraison, +18 000 CHF), tous les lieux et arrêts vérifiés dans la zone jouable. Les autres missions n'ont pas été jouées une à une.

## V15 — Ville vivante (2026-11-30)
- **Trolleybus TLZ** (« Transports Lozangelins », exploitant inventé) : 4 lignes bouclées sur les vraies rues à lignes aériennes (9 Prélaz – Saint-François, 1 Malley – Gare, 2 Gare – Ouchy, 3 Saint-François – Gare), 21 arrêts abrités (abri vitré, banc, mât avec numéros de ligne, nom de l'arrêt), 16,5 km de tracé calculé sur le graphe routier. Bus bleu et blanc de 12 m avec perches, girouette lumineuse, bandeau TLZ, phares la nuit, tangage dans les pentes ; arrêt de 7 s à chaque station, freinage derrière les voitures et le joueur, collision (on est repoussé, la voiture est abîmée).
- **Prendre le bus** : E à un arrêt, choix de la ligne puis de la destination, billet 3 CHF, caméra qui suit le bus jusqu'à l'arrêt choisi, E pour descendre en route. Le chauffeur refuse de t'ouvrir avec 2 étoiles de recherche.
- **Métro M2** : 7 entrées sur les vraies stations (Ouchy–Olympique, Jordils, Délices, Grancy, Lausanne-Gare, Lausanne-Flon, Riponne–M. Béjart), totem « M » lumineux la nuit, billet 4 CHF, trajet sur un plan de ligne animé avec bruit de rame, bouton « Arriver ».
- **Enseignes parodiques** : 48 marques inventées ou détournées sans logo (Starbubuck Café, McDonuts, Burger Kong, Migrosso, Coopla, Dinnerz Discount, Kioskoo, Swisscum, Rolax Horlogerie, Swatcho, Chocolats Toblerune, UBZ Banque Privée, Banque Cantonale Vaudouse, Club Nuit Blanche…), choisies selon le quartier (banques et horlogers à Saint-François, bars au Flon, cafés à Ouchy), éclairées la nuit. 140 à 380 vitrines selon la qualité, un seul appel de rendu (atlas de textures).
- **Passants nommés** : chaque passant a un prénom, un nom, un âge et un métier (« Priya Ramos · 42 ans, graphiste ») ; E pour lui parler : il s'arrête, se tourne vers toi et répond selon le quartier, l'heure et ta recherche (plus de 40 répliques).
- Plus de monde : passants 26/40/58/76 et voitures 7/10/14/18 selon la qualité (LOW/MEDIUM/HIGH/ULTRA). Voitures au-delà de 75 m réduites à carrosserie et vitres (2 appels de rendu au lieu d'environ 23).
- Carte : lignes de bus en couleur, arrêts (carrés bleus, noms au zoom), stations M2. Choix de dialogue au clavier : touches 1 à 9 (au lieu de 1 à 3).
- Tests (Chromium headless, SwiftShader, LOW) : arrêt Bel-Air → ligne 9 → Grand-Pont (billet débité, caméra de bord, descente), M2 Lausanne-Gare → Ouchy–Olympique (plan animé, arrivée à Ouchy), dialogue avec un passant nommé, enseignes lisibles de jour, grande carte. 236 à 395 appels de rendu en LOW. Pas testé sur téléphone.

## V14 — Grand Lausanne (2026-11-30)
Carte agrandie sur données officielles swisstopo (même origine locale : missions, ruelles et sauvegardes restent valables).
- Nouvelle emprise 3000 × 2660 m (E 2 535 550 – 2 538 550, N 1 150 700 – 1 153 360) et trois zones jouables réunies : le centre (V12), un couloir sud **Gare – Sous-Gare – Grancy – Délices – Jordils – Ouchy** jusqu'au lac, un couloir ouest **Chauderon – Sévelin – Prélaz – Malley**.
- Importeur (`tools/import_geodata.py`) : zones multiples (`playBoxes`), routes et bâtiments gardés seulement autour des zones, binaires compressés en gzip puis base64 (décompressés par le navigateur, `DecompressionStream`), positions des bâtiments relatives au centre de l'emprise (en-tête à n négatif ; ancien format toujours lu).
- Corrigé : swissBUILDINGS3D livre une partie des murs en « TIN » ; GDAL les perdait lors de la conversion GeoJSON (des immeubles n'avaient que leur toit, aussi dans le centre). L'importeur lit maintenant le WKT lui-même : 2889 bâtiments au lieu de 1709, 1221 empreintes de collision au lieu de 811.
- Léman : le relief au niveau du lac passe sous l'eau, le lac est visible depuis les quais, on ne peut pas y entrer (repoussé sur le quai). Allées de platanes sur les quais d'Ouchy, de Belgique, l'avenue de Rhodanie, le boulevard de Grancy et l'avenue d'Ouchy. Bateau à roues à aubes « La Brume d'Ouchy » (nom inventé) amarré au port.
- Quartiers ajoutés (nom affiché, styles de façades) : Gare, Sous-Gare, Ouchy, Sévelin, Prélaz, Malley. Arrêts du M2 enregistrés pour la suite (Ouchy-Olympique, Jordils, Délices, Grancy, Gare, Flon, Riponne). Lignes aériennes des trolleybus sur l'avenue de la Gare, l'avenue d'Ouchy, l'avenue de Morges, l'avenue de Provence, l'avenue de Cour, l'avenue de Rhodanie.
- 11 lieux à découvrir de plus (Place de la Gare, Boulevard de Grancy, Chemin des Délices, Place de la Navigation, Quai d'Ouchy, Quai de Belgique, Avenue de Rhodanie, Rue de Sébeillon, Avenue de Sévelin, Avenue de Morges, Avenue de Malley).
- Carte et mini-carte : échelle adaptée à la nouvelle emprise (≈ 10 millions de pixels au plus pour les téléphones), lac en bleu, zones hors jeu voilées, contour de chaque zone, zoom jusqu'à ×14. GPS : itinéraires d'un couloir à l'autre (Malley → Riponne : 2,6 km à pied).
- Performances (indispensables pour une carte 4,5 fois plus grande) :
  - bâtiments et routes découpés en cellules de 400 m, masquées au-delà de la distance de vue ; relief à deux niveaux (8 m toujours prêt, 2 m construit à la demande près de la caméra puis libéré) ;
  - grands ensembles instanciés (lampadaires, arbres, mobilier, toits, appuis…) redécoupés en cases de 500 m, petits objets masqués au-delà de 380 à 500 m ; objets posés (voitures garées, drapeaux, personnages) masqués au-delà de 420 m ;
  - passants, contacts, hommes de main : toutes les pièces d'un personnage cuites en un seul maillage skinné (1 appel de rendu au lieu d'environ 40) ; animations, clignement et bouche inchangés ; le joueur garde son modèle détaillé (équipement) ;
  - passants et voitures trop loin du joueur réapparaissent autour de lui (la ville reste animée partout) ; graphes routiers et distance aux routes accélérés par cases.
- Mesures (Chromium headless, SwiftShader, LOW, 1280 × 720) : Riponne V13 193 appels / 676 k triangles ; V14 entre 165 et 390 appels / 270 k à 880 k triangles selon l'instant ; Ouchy 350 appels / 700 k triangles. Pas de mesure sur le Galaxy S22 Ultra.
- Tests : `node scripts/check.mjs`, `node scripts/immersion.test.mjs`, chargement complet en LOW et MEDIUM, déplacements à la Gare, à Ouchy, à Malley, Sous-Gare, vues aériennes, grande carte et GPS, aucune erreur console (seulement les avertissements de lecture de pixels du rendu logiciel).

## V13 — Vie de rue (2026-11-29)
D'après les 15 images d'ambiance de Toledo (terrasses, drapeaux, arcades, vitrines) : nouveau module `js/streetlife.js`, tout instancié, posé sur les vitrines et fenêtres réelles des bâtiments swissBUILDINGS3D.
- Terrasses de café devant les vitrines à store (tables nappées, 2 chaises, parasols, chevalets d'ardoise, bacs à fleurs), plus nombreuses à la Palud, à la Cité et à Saint-François ; jamais sur une chaussée carrossable ni sur une pente.
- Drapeaux suisses, vaudois et lausannois à hampe oblique sur les façades qui donnent sur une rue, tissu qui ondule (shader).
- Lanternes murales près des vitrines, allumées la nuit.
- Repris de la préversion « V20 » de Toledo (faite avec un autre outil) : appuis et linteaux de fenêtres en relief, enseignes en bandeau, bacs à fleurs. Le reste de cette archive n'est pas fusionné : elle part d'une base antérieure à la V11 et aurait effacé la V11, la V12 (géodonnées), le correctif GPS V12.1 et le module `immersion.js` (découvertes et résidences).
- Plafonds par qualité : LOW 140 terrasses, 120 drapeaux, 350 appuis ; MEDIUM et plus 420 terrasses, 340 drapeaux, 1000 appuis (2000 en HIGH). Environ 15 appels de rendu ajoutés.
- `docs/PIPELINE_3D.md` ajouté (fourni dans l'archive V20).
- Tests : check.mjs, immersion.test.mjs, Chromium headless en LOW et MEDIUM, jour et nuit, aucune erreur console. Pas testé sur téléphone. Pas de collision sur ce mobilier.

## V12.1 — GPS et Pont Bessières (2026-11-29)
- Corrigé : depuis le Pont Bessières, le GPS envoyait la voiture vers l'est (rue Caroline), hors de la zone jouable, et le joueur butait contre le bord de la carte.
- Zone jouable élargie à l'est (x 250 → 340) : tout le Pont Bessières et le haut de la rue Caroline sont praticables. Bâtiments et empreintes de collision réimportés (mêmes données swisstopo, relief et rues identiques).
- Le graphe GPS ne garde que les routes atteignables (à moins de 30 m du bord jouable).
- Tests : `node scripts/check.mjs`, `node scripts/immersion.test.mjs`, routes voiture testées entre toutes les places de mission (0 échec), Chromium headless : itinéraires Pont Bessières → Saint-François (529 m) et Saint-François → Cathédrale (867 m) restent dans la zone, aucune erreur console. Pas testé sur téléphone.

## V12 — 2026-11-29 · GeoData, lot 1 (Flon, Saint-François, Montbenon, Chauderon)
- Demande de Toledo : phase « LOZ'ANGELES V4 — GeoData » avec l'archive `LOZ_ANGELES_Atlas_3D.zip` (atlas.json, PROMPT_CLAUDE.md, index.html, original.html). L'archive ne contenait ni `import_geodata.py` ni `PIPELINE_3D.md` : `PROMPT_CLAUDE.md` sert de référence de pipeline, et `tools/import_geodata.py` a été écrit à partir de l'importeur de la phase 1.
- `tools/import_geodata.py` : télécharge les géodonnées officielles swisstopo (swissALTI3D 0,5 m, swissBUILDINGS3D 3.0, swissTLM3D), emprise rectangulaire, et écrit `data/manifest.json` (licence, millésime, URL, tuile, taille, SHA-256) et `data/inventory.json` (un enregistrement par objet swissBUILDINGS3D : UUID, genre, emprise, hauteurs, origine et année de saisie ; EGID absent des tuiles 2020 utilisées, laissé vide).
- Carte agrandie vers l'ouest, sur données officielles uniquement : emprise 1300 × 850 m (E 2 537 250 – 2 538 550, N 1 152 150 – 1 153 000), zone jouable 1010 × 570 m. Nouveaux lieux réels : Esplanade de Montbenon, Allée Ernest-Ansermet, Place Chauderon, Pont Chauderon, Voie du Chariot, Rue du Port-Franc, Rue des Côtes-de-Montbenon, Avenue Jules-Gonin, Rue de Genève (ouest). Même origine locale qu'avant : missions, ruelles et sauvegardes restent valables.
- Pont Chauderon : tablier, parapets et piles construits sur le tracé swissTLM3D du « Pont Chauderon », au-dessus de la Voie du Chariot (on peut passer dessous et dessus).
- Moteur : relief rectangulaire (nouvel en-tête du fichier, ancien format toujours lu), découpé en 6 cellules avec niveau de détail (2 m en zone jouable, 8 m dans le décor, jupes contre les fissures, normales continues) ; collisions, mini-carte, grande carte et GPS du téléphone calés sur la nouvelle emprise ; trottoirs seulement près de la zone jouable.
- Quartiers : Montbenon (molasse, ardoise, grands immeubles) et Chauderon ; le Flon se prolonge jusqu'au Pont Chauderon. Trois nouveaux lieux à découvrir (Esplanade Montbenon, Place Chauderon, Voie du Chariot) plus le Pont Chauderon.
- `data/atlas.json` : catalogue de 20 secteurs fourni par Toledo, gardé comme référence (statut « non cadastre exhaustif »).
- Pas fait dans ce lot (voir `docs/RAPPORT_V12.md`) : monuments modélisés à partir de vues (Palais de justice, Casino), GLB par cellule de 128 m, textures KTX2, mesures sur un vrai téléphone, couverture du sol (pelouses de Montbenon) depuis swissTLM3D.

## V11 — 2026-11-29 · Lausanne réelle (bible de Toledo)
- Source : « GTA Lausanne — Master World-Building Bible » (7 secteurs, palette PBR, transports TL/M2, mobilier suisse), copiée dans `data/lausanne-bible.json`, exploitée par `js/lausanne.js`. Ses coordonnées sont approximatives : dans la carte, les rues swissTLM3D et les bâtiments swissBUILDINGS3D font toujours foi.
- Quartiers calés sur les vraies rues : Flon, Cité, Riponne, Saint-François/Bourg, Bel-Air, Grand-Chêne, Palud/Rôtillon. Le nom du quartier s'affiche sous l'heure.
- Façades : chaque bloc swissBUILDINGS3D est découpé en maisons mitoyennes (6 à 11 m dans la Cité et à la Palud, 11 à 20 m à Saint-François et à la Riponne), chacune avec sa teinte (pastels vaudois dans la vieille ville, pierre et blancs autour des banques), ses fenêtres un peu différentes et un pilastre en pierre entre deux maisons. Volets plus fréquents dans la Cité, rares autour de Saint-François.
- Matériaux par quartier : molasse majoritaire autour de la Riponne et de Saint-François, ardoise sur les toits de Saint-François (mansardes), tuiles dans la Cité. Toits des églises et de la Cathédrale en cuivre patiné (bible : #3E524B), sans cheminées.
- Flon : Les Miroirs, cubes en verre miroir bleu (#334E68) autour de la Place de l'Europe, avec meneaux, reflet du ciel le jour et bureaux allumés la nuit ; un bloc sur cinq environ en bardage d'acier Corten (#8C4227) ; le reste en béton ou brique.
- Mobilier suisse : poubelles en fonte vert foncé (#14532D), bornes hydrantes jaunes, boîtes aux lettres jaunes, 11 fontaines en molasse sur les vraies places (Fontaine de la Justice à la Palud avec statue polychrome), places en zone bleue, lignes aériennes doubles des trolleybus TL sur les grands axes (environ 2,2 km, poteaux et portiques), plaques d'immatriculation VD avec écussons suisse et vaudois. Les fontaines sont solides (collisions).
- Passages piétons au jaune exact de la bible (#FACC15).
- Pas encore fait (hors carte actuelle de 800 m) : Ouchy, Gare, Montbenon, Malley. Tour Bel-Air et Palais de Rumine sans style propre : swissBUILDINGS3D les fusionne dans de grands blocs.

## V10 — 2026-11-29
- Routes : l'asphalte des routes carrossables était invisible vu d'en haut depuis le début (faces du ruban tournées vers le bas, donc éliminées) ; on ne voyait que le sol dallé. Corrigé : asphalte, pavés et chemins s'affichent vraiment.
- Trottoirs : de chaque côté des routes carrossables, trottoir dallé de 1,9 m avec bordure de 17 cm. Aux carrefours, la chaussée transversale passe par-dessus.
- Pavés : Place de la Cathédrale, Rue Cité-Devant, Rue Cité-Derrière et Rue de l'Académie passent en pavés (chaussée partagée, sans trottoir).
- Passages piétons jaunes (bandes parallèles à la chaussée, comme en Suisse) à l'entrée des carrefours, environ 100 dans la zone jouable, inclinés selon la pente.
- Police : un contact avec une patrouille ne fait plus perdre de vie et n'arrête plus. Pour être interpellé, il faut rester immobile (à pied) ou coincé à l'arrêt (en voiture) à moins de 7 m d'une patrouille pendant 4,5 s ; une jauge bleue « Bouge ! » l'annonce. Les patrouilles freinent avant d'arriver sur un joueur à pied. Santé à zéro = hôpital, pas arrestation. On sème la police un peu plus vite (100 m, 7,5 à 17,5 s selon le niveau). Les chocs en voiture avec la police font peu de dégâts et ne descendent jamais sous 20 de vie.
- Intérieurs visitables (`interiors.js`) : Bar Le Néon (Flon), Café des Escaliers (Saint-François), ta planque (Riponne, dormir = sauvegarde + 8 h), Étude du Notaire (Cité, ouverte après « Le retour »). Porte réelle sur une façade avec enseigne et anneau jaune, touche E pour entrer et sortir, fondu au noir, mobilier, personnages, action au comptoir. Fermés quand on est recherché.
- Téléphone, appli « Voyage rapide » : gratuit, seulement vers les lieux de missions déjà accomplies (étapes de « Le retour », quête annexe du Pont Bessières, ruelles prises). Les autres lieux restent affichés avec un cadenas et la mission à faire. Bloqué pendant une recherche, un boulot ou une étape de mission.

## V9 — 2026-11-29
- Toits (`roofs.js`), posés sur les vrais toits swissBUILDINGS3D : environ 390 cheminées en molasse avec chapeau et pot près du faîte des toits en tuiles et en ardoise ; sur les toits plats, blocs techniques de ventilation, cages d'escalier, lanterneaux vitrés et antennes. Tout est instancié, nombre réduit en MEDIUM et LOW.
- Façades : portes d'entrée en bois à panneaux avec imposte vitrée au rez-de-chaussée (environ une travée sur cinq hors Flon), sans enseigne au-dessus.
- Carte : talus en herbe (mêmes pentes que le terrain 3D) et arbres vus du ciel.


## V8 — 2026-11-29
- Itinéraire GPS : chemin le plus court sur les vraies rues (A* sur un graphe fin de tous les sommets swissTLM3D), routes carrossables en voiture, tout le réseau à pied. Tracé sur la mini-carte et la grande carte, distance affichée sous la mini-carte, flèches lumineuses animées au sol devant la voiture. Recalcul automatique quand on change de route ou de cible.
- Nouvelle carte : relief ombré, vrais toits des bâtiments vus du ciel (tuiles rouges, ardoise, toits plats) avec ombre portée, routes avec bordure, chemins piétons en pointillés, ponts, noms des rues. Grande carte : zoom (+/−, molette, pincement), déplacement au doigt, bouton « Moi », toucher = poser un repère GPS, bouton « Effacer ».
- Bugs de textures corrigés : les routes clignotaient aux carrefours (combat de profondeur entre rubans superposés), les fenêtres scintillaient et formaient du bruit au loin (anti-crénelage dans le shader), les anneaux des ruelles et des repères flottaient en l'air dans les rues en pente (ils suivent maintenant le sol).
- Vitres : reflet du ciel le jour.
- Repris du dépôt ChatGPT (adapté) : visages détaillés (yeux avec iris, clignement, nez, oreilles, lèvres qui bougent en parlant, revers de veste) pour le joueur, les contacts et la foule en HIGH ; mobilier urbain (potelets, poubelles, bacs à fleurs, plaques d'égout), halo des lampadaires, nuages, 2 lumières dynamiques autour du joueur la nuit en HIGH.

## V7 — 2026-11-29
- Personnages : femmes et hommes dans la foule (morphologie féminine), 4 nouvelles coiffures, 8 nouvelles tenues (jean, sweat à capuche, robe, tailleur, gilet de chantier, survêtement, touriste, manteau long), couvre-chefs, lunettes, nouvelles couleurs de cheveux. Rôles des passants : touristes avec appareil photo, employés, commerçants, ouvriers, étudiants, seniors plus lents. L'éditeur propose couvre-chef et lunettes.
- Véhicules : 5 nouveaux modèles aux noms inventés (Volta électrique, Compacte Ruelle, Cabriolet Ouchy, Minibus Navette, Camion caisse), vendus chez les concessionnaires. La circulation mélange maintenant 13 modèles.
- Téléphone, Messages : phrases enregistrées qui agissent dans la ville (« Amène-moi ma voiture », « T'as un boulot ? », « Quelle ruelle on prend ? », « Couvre-moi » contre 500 CHF, « On en est où ? », « On se voit ? »). Texte libre : le jeu repère l'intention (voiture, boulot, ruelle, police…) et lance l'action, puis le contact répond. Réponse écrite par une mini IA (capacité « sample » de l'artefact, accord demandé au premier message) ou, sans IA, par des réponses enregistrées. Bouton pour couper l'IA.
- Téléphone, nouvelles applis : Taxi Léman (déplacement immédiat vers les lieux, concessions, ruelles tenues et le repère GPS, prix selon la distance, refusé quand on est recherché ou en plein boulot), Photo (capture de la vue, galerie, enregistrement sur l'appareil quand la plateforme le permet), Météo (temps actuel, conseil route, prochain changement).
- Correctif : les contacts sans famille (chef de ta bande) faisaient planter les listes Messages et Contacts.
- Sauvegarde de la v6 dans `backups/v6/`.

## V6 — 2026-11-29
- Façades : soubassement, bandeau d'étage, corniche, encadrements et appuis de fenêtres, volets peints, enseignes au-dessus des vitrines (allumées la nuit), ombre dans les baies. Tout est dessiné par le shader des bâtiments, sans coût en géométrie.
- Relief (`facades.js`) : stores de toile au-dessus des vitrines qui donnent sur une rue, balcons en pierre à garde-corps en fer forgé (inspirés des maisons XVIIe–XVIIIe de la rue de Bourg). Calés exactement sur la grille de fenêtres.
- Le Flon : style béton armé à toit plat, grandes baies en bandeau, pas de volets ni de balcons (d'après Lausanne Tourisme : quartier d'entrepôts bâti 1874–1915, béton armé, toits plats, plan orthogonal).
- Qualité graphique choisie selon la puce graphique (Adreno 7xx, Xclipse, Mali récents → MEDIUM/HIGH) au lieu de la largeur d'écran : un Galaxy S22 Ultra passait en LOW.
- Correctifs repris de l'épisode 01 ChatGPT : commandes relâchées au changement d'application, sauvegarde et pause quand l'onglet est caché, images/s mesurées en temps réel, message clair si le jeu ne démarre pas.

## V5 — 2026-11-28
- Audit de la V3 Android de ChatGPT : c'est notre v2 empaquetée en un fichier, avec quelques ajouts. Notre v4 reste la base ; ses ajouts sont repris.
- Écran Empire : carrière (distance, distance au volant, réparations), 4 défis, exploration de 12 lieux réels (+100 CHF par découverte), réparation du véhicule, export et import de la sauvegarde en JSON, confirmation avant effacement.
- Manette (API Gamepad standard) : déplacement, regard, conduite à la gâchette, tir et visée, menus.
- Événements aléatoires après le premier chapitre : voleur à rattraper, enveloppe perdue, embuscade d'une bande rivale.
- Correctif : « Nouvelle partie » remet à zéro les ruelles, le respect des bandes et la carrière.
- Sauvegarde de la v4 dans `backups/v4/`.

## V4 — 2026-11-28
- 6 bandes de rue et 16 ruelles à prendre sur les vrais noms de rues ; revenus, gardes, contre-attaques, respect.
- Correctif tactile : les choix de dialogue étaient recouverts par la couche tactile.

## V3 — 2026-11-28
- Fusion avec « Loz'Angeles city » : 4 personnages, catalogue de véhicules et motos, 3 concessions, peinture, 5 commerces, petits boulots.

## V2 — 2026-11-28
- Quête annexe « La Descente des Dossiers », répliques des PNJ, recherche 5 niveaux, armes arcade, équipement, téléphone LEMAN-OS.

## V1 — 2026-11-28
- Zone pilote Flon / Riponne / Saint-François / Cité sur données swisstopo, mission « Le retour », 6 familles, 10 rangs.

---

# Historique ChatGPT (avant la fusion)

# Mémoire commune ChatGPT / Claude Code
Base : ZIP original 54 fichiers, 17 modules JS. Three.js r160, géodonnées swisstopo, textures Poly Haven. Préserver les licences, missions, factions, téléphone et sauvegarde v1.
Épisode 01 : mesure FPS sur temps réel plutôt que delta simulation plafonné, borne résolution dynamique, remise à zéro des commandes au changement de focus, pause et sauvegarde lorsque l’onglet devient invisible, confirmation avant effacement, export JSON, message d’erreur au chargement du module. Contrôle syntaxique et imports locaux. Aucun test graphique interactif effectué.
Prochain épisode : tester sur navigateur et Android, puis améliorer personnages et caméra sans remplacer les systèmes existants.

## EP02 — Human Evolution
Visages procéduraux détaillés, clignements, deux tenues ajoutées sans renuméroter les anciennes, rotation corporelle et transitions exponentielles, caméra avec rapprochement immédiat en collision et distance progressive. Contrôle statique uniquement.

## EP03 — Living Lausanne
Mobilier instancié (bancs, jardinières, poubelles), placement contrôlé par relief, routes et bâtiments ; éclairage nocturne progressif. Décor sans collision physique. Carte inchangée. Test navigateur requis.

## EP04–07 — build cumulatif expérimental
- EP04 : dérive latérale, vitesse après impact, caméra cockpit et collision caméra, indicateur de conduite.
- EP05 : ralentissement aux intersections, retour des piétons sur le côté, repli si aucune route large.
- EP06 : carrière persistante, trois défis avec récompenses uniques, réparation payante depuis le menu Empire.
- EP07 : simulation suspendue dans les menus pause/carte. Pas de refonte AAA ni de test WebGL effectué.

V3 Immersion : quatre découvertes rémunérées, trois résidences achetables (patrimoine abstrait, sans intérieur), sauvegarde rétrocompatible. Tests : node scripts/check.mjs et node scripts/immersion.test.mjs. Test WebGL à faire.
