# Mémoire commune ChatGPT / Claude Code
Base : ZIP original 54 fichiers, 17 modules JS. Three.js r160, géodonnées swisstopo, textures Poly Haven. Préserver les licences, missions, factions, téléphone et sauvegarde v1.
Épisode 01 : mesure FPS sur temps réel plutôt que delta simulation plafonné, borne résolution dynamique, remise à zéro des commandes au changement de focus, pause et sauvegarde lorsque l’onglet devient invisible, confirmation avant effacement, export JSON, message d’erreur au chargement du module. Contrôle syntaxique et imports locaux. Aucun test graphique interactif effectué.
Prochain épisode : tester sur navigateur et Android, puis améliorer personnages et caméra sans remplacer les systèmes existants.

EP02 : modifications dans js/human.js et js/main.js. Conserver les indices de tenues existants. Tester visuellement les visages, collisions caméra et performances PNJ avant EP03.

EP03 : js/world.js buildUrbanDetails et js/env.js transition lampadaires. Mobilier décoratif, non géolocalisé individuellement. Ne pas prétendre que Ouchy est jouable : zone active existante 500 × 500 m.

EP04–07 : consulter CHANGELOG.md. Sauvegarde v1 compatible via champ career facultatif. Tester conduite, réparation, récompenses et pause en navigateur avant publication. Les épisodes restent partiels.

V3 Immersion : quatre découvertes rémunérées, trois résidences achetables (patrimoine abstrait, sans intérieur), sauvegarde rétrocompatible. Tests : node scripts/check.mjs et node scripts/immersion.test.mjs. Test WebGL à faire.
