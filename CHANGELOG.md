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
