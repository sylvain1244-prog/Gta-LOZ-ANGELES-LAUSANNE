# ROADMAP

Versions jouables successives. Chaque version part de la précédente.

| Version | Contenu prévu | Pourquoi dans cet ordre |
|---|---|---|
| **V7** | Personnages plus variés, nouveaux véhicules, téléphone utile (applis concrètes, messages avec mini IA et phrases toutes faites qui déclenchent des actions) | Fait (V7, 29.11) |
| V8 | Monde par tuiles chargées à la demande, puis Montbenon, Chauderon et la Gare | Agrandir la carte d'un bloc ferait passer les bâtiments de 3 Mo à plus de 15 Mo : il faut d'abord le chargement progressif |
| V9 | Ouchy (lac, port, bateaux) et Sauvabelin (forêt, lac, tour) ; quêtes 02 et 03 débloquées | Elles attendent ces quartiers |
| V10 | Malley ; métro M2 fonctionnel entre Ouchy, le Flon et la Gare | Le M2 relie les quartiers ajoutés |
| V11 | Personnages : entrée et sortie de voiture animées, combat rapproché, expressions faciales simples, emplois du temps des PNJ | Nécessite soit des GLB riggés (sites bloqués depuis l'environnement de Claude), soit un rig procédural plus fin |
| V12 | Rendu : vitrines et balcons procéduraux, reflets d'écran, LOD par tuile, textures compressées KTX2 | Après le découpage en tuiles |
| V13 | Économie : métiers, appartements avec intérieur, garages privés, commerces où entrer | — |
| Continu | Police qui suit les routes, tir depuis un véhicule, campagne (chapitres 2+) | — |

Ordre GeoData de Toledo (V12, `data/atlas.json`) : lot 1 Flon–Saint-François–Montbenon fait ; lot 2 Gare–Grancy–Ouchy (demande d'abord des cellules chargées à la demande : la Gare est à 570 m au sud, Ouchy à 1,8 km) ; lot 3 Riponne–Cité–Bessières (monuments modélisés).

Bible de Lausanne (V11, `data/lausanne-bible.json`) : les secteurs Ouchy, Gare, Montbenon et Malley y sont décrits (repères, matériaux, gameplay) et servent de cahier des charges pour l'extension de la carte.

Références visuelles de l'auteur (images ChatGPT « Ma vision pour LOZ'ANGELES V3 ») : Lausanne HD, immobilier et appartements, garages privés, vie nocturne, personnages articulés, extension du monde ouvert. Elles guident V6 à V11 ; aucune n'est intégrée telle quelle.
