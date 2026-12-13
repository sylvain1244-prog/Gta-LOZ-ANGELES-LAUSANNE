# Import Grab3D — Claude

Statut : pack préparé hors GitHub, fichiers binaires pas encore importés. Ne pas supposer leur présence.

Décompresser `LOZ-ANGELES-GLB-trie.zip` à la racine du dépôt, sans écraser les assets existants. Le pack contient `public/assets/grab3d/catalogue.json`, README.md et licenses/.

| Dossier sous public/assets/grab3d | GLB | Usage |
|---|---:|---|
| vehicules | 36 | circulation, secours, transports |
| garage | 30 | garages et ateliers |
| habitacles | 31 | intérieurs des véhicules |
| supermarche | 30 | commerces et kiosques |
| electronique | 46 | maisons, bureaux, clubs |
| salle-de-bain | 28 | logements et sanitaires |
| confiserie | 30 | commerces et restauration |
| voirie | 3 | rues, barrières et vélos |

Total : 234 GLB uniques, en-têtes glTF 2.0 vérifiés, sans dépendances externes référencées. Les sept archives comprennent leurs licences CC0 ; vérifier la licence des trois GLB individuels avant publication. Lire le catalogue, conserver matériaux, vérifier échelles/pivots/collisions, charger à la demande, instancier les objets répétés. Adapter les URL au moteur existant. Ne pas remplacer les scènes ni modifier les quêtes. Les véhicules ne sont pas nécessairement animés ou pilotables. Tester sur mobile avant intégration générale.
