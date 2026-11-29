# Publication de LOZ’ANGELES (V8)

Le jeu démarre depuis `index.html` à la racine. three.js r160 (RGBELoader, BufferGeometryUtils) est servi en local depuis `vendor/three/` : aucune dépendance CDN, chemins relatifs, compatible GitHub Pages (Settings → Pages → Deploy from a branch → `main` / root).

Test effectué le 2026-11-29 : serveur HTTP local, Chromium (WebGL logiciel), émulation mobile 400×820 tactile, chargement complet, GPS, carte, téléphone, sans erreur console. Seules requêtes externes : Google Fonts (facultatives). Performances sur téléphone physique non mesurées par Claude.

Contrôles : `npm run check` et `node --test scripts/immersion.test.mjs`.

---

# Publication de LOZ’ANGELES V3 Immersion

Le jeu démarre depuis `index.html` à la racine. Le moteur Three.js r160 et ses deux modules complémentaires sont fournis dans `vendor/three/` avec leur licence. Les chemins relatifs permettent un hébergement dans un sous-dossier GitHub Pages.

En local, lancer `python -m http.server 8000` à la racine puis ouvrir `http://localhost:8000/`. Les contrôles du projet se lancent avec `npm run check` et `node scripts/immersion.test.mjs`.

Vérification de cette version en Chromium avec rendu WebGL 2 logiciel : ouverture de Nouvelle partie, validation du personnage et affichage de la ville sur ordinateur et en émulation tactile Android Pixel 7 en paysage. Les performances sur téléphone physique restent à mesurer.
