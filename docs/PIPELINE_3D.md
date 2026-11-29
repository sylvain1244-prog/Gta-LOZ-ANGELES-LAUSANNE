# LOZ’ANGELES V4 — chaîne de production géographique
Zone de recherche initiale (choix de production, non limite administrative) : longitude 6.59–6.67, latitude 46.50–46.56. Époque cible : état contemporain, millésime à fixer d’après les fichiers acquis.

## Acquisition
1. Exécuter `python import_geodata.py` sur une machine connectée. Examiner manifest.json, les millésimes, les formats, les emprises et les conditions de réutilisation. Les identifiants STAC sont des candidats, vérifier les collections qui échouent.
2. Privilégier les bâtiments 3.0 en GDB à éléments séparés ou solides selon disponibilité. Vaud ne figure pas dans la liste EGID de novembre 2026 : ne pas supposer CityGML disponible. Éviter les doublons 2.0/3.0.
3. Télécharger les fichiers sélectionnés depuis le manifeste ou `python import_geodata.py --download --max-files 30` (sélection brute limitée, potentiellement volumineuse). Garder les sources intactes.
4. Dans QGIS, inspecter les couches GDB, conserver les coordonnées Z et découper à l’emprise. Exporter les surfaces en format 3D compatible avec Blender via GDAL ou un convertisseur approprié. Ne jamais réduire les surfaces verticales à un GeoJSON 2D.
5. Mosaïquer les rasters ALTI3D, contrôler CRS LV95 et altitude LN02. Créer un terrain triangulé avec bords de tuiles partagés et maillage plus fin aux rues pentues.

## Convention moteur
Origine moteur existante : E0=2538150 N0=1152600 H0=450 (data/meta.json). Three.js : x=E-E0, y=H-H0, z=-(N-N0). Blender : x=E-E0, y=N-N0, z=H-H0. Export glTF Y-up avec conversion unique. 1 unité=1 mètre. Test sur trois points non colinéaires.

## Architecture de production
Tuiles de 256 m, identifiants stables, manifeste avec bounding boxes, version, URL source, checksum, date, licence, LOD et statut. GLB par tuile et monuments séparés. Géométrie cadastrale conservée ; façades enrichies par modules de fenêtres, corniches, balcons, vitrines, descentes pluviales et joints. Ne pas ajouter de hauteur arbitraire aux monuments. Séparer ponts du sol, niveaux piétons et routes, collisions et navigation. Souterrains non documentés : fictifs et étiquetés.

## Priorités artistiques
Flon : volumes industriels reconvertis, trame orthogonale, façades contemporaines, socles et passages entre niveaux. Saint-François : église gothique, vitrines et fronts de pierre, réseau de rues piétonnes distinct du réseau bus. Montbenon : terrasse, talus, murets et panorama. Gare : bâtiment historique et état des travaux selon millésime, parvis et différence nord/sud. Ouchy : digues, quais, hôtels, arbres, eau et horizons alpins. Riponne : place ouverte et composition monumentale de Rumine. Cité : toiture irrégulière, contreforts, escaliers, pierre et ruelles.

## Validation
Contrôler fermeture des volumes, normales, absence de NaN, coutures de terrain, raccords de chaussée, dégagement sous ponts, collisions piéton/voiture, attribution et provenance. Cibles initiales Android à mesurer : 30 FPS, textures 512–1024 pour décor courant, 2048 monuments, LOD et instancing, chargement asynchrone et éviction des tuiles distantes. Tester sur appareil réel ; ne pas annoncer des performances non mesurées.

Source officielle bâtiments : https://www.swisstopo.admin.ch/fr/modele-du-territoire-swissbuildings3d-3-0-beta
Visualisation : https://map.geo.admin.ch/
