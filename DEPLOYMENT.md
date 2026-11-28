# Publication de LOZ’ANGELES V3 Immersion

Le jeu démarre depuis `index.html` à la racine. Le moteur Three.js r160 et ses deux modules complémentaires sont fournis dans `vendor/three/` avec leur licence. Les chemins relatifs permettent un hébergement dans un sous-dossier GitHub Pages.

En local, lancer `python -m http.server 8000` à la racine puis ouvrir `http://localhost:8000/`. Les contrôles du projet se lancent avec `npm run check` et `node scripts/immersion.test.mjs`.

Vérification de cette version en Chromium avec rendu WebGL 2 logiciel : ouverture de Nouvelle partie, validation du personnage et affichage de la ville sur ordinateur et en émulation tactile Android Pixel 7 en paysage. Les performances sur téléphone physique restent à mesurer.
