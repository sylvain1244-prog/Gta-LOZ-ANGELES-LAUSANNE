# Loz’Angeles Super · Les Deux Serments

Branche `claude/project-thread-tmhi37`, partie de `claude/project-thread-ke21mg` (V56 Atlas + nos ajouts jusqu’à v59). Rien n’est publié sur la V56 publique ni sur l’artefact principal : la copie de test est un artefact séparé.

## 1. Inventaire (12 déc. 2026, Chromium sans carte graphique, 690×310 tactile)

| Système | État | Ce qui a été vérifié |
|---|---|---|
| Voitures | Jouable | Entrée dans une voiture du trafic, 21 m parcourus en 2,5 s, sortie (F). 100+ modèles. |
| Motos, scooters | Jouable | Scooter livré puis conduit (lent en montée : 4 m en 2,5 s, à revoir). |
| Vélos | Non vérifié | Modèles électriques (Super73, Motocompacto) au catalogue, conduite non testée. |
| Bateaux | Présent mais incomplet | Catalogue Auto-Toledo Nautique (visite, achat), bateaux décoratifs à Ouchy, traversée de l’Étoile du Léman (passager). **Aucun bateau pilotable.** |
| Jet-ski | Absent | |
| Avions | Jouable | App « Avion » (survol, testé), aéro-club V56 avec portes et « Cargaison fantôme » (présent, vol complet non retesté). |
| Vol de Kaito | Jouable | Testé dans les versions précédentes ; non retesté par ce script. |
| Pouvoirs | Jouable | 15 pouvoirs, illimités ; dégâts sur un ennemi vérifiés. |
| Combats | Présent mais incomplet | Armes, poings, couvert, ennemis OK. Pas de verrouillage de cible (assistance de tir seulement), esquive = dash. |
| Gangs | Jouable | Ruelles de Lausanne, 13 gangs Riviera (36/36 quêtes Riviera testées le 6 déc.). |
| PNJ | Jouable | Piétons, trafic, quêtes annexes, promeneurs GLB. |
| LEMAN-OS | Non vérifié | 18 apps présentes ; l’ouverture automatique de chaque app n’a rien affiché dans le test (à refaire à la main). |
| Garages et tuning | Non vérifié ici | Auto-Toledo (achat, essai, tuning) testé par d’autres fils. |
| Logements | Non vérifié ici | Appartement du Petit-Chêne, résidences des casinos (visite, achat). |
| Boutiques | Jouable | 73/75 intérieurs entrés et quittés le 11 déc. |
| Casino | Présent mais incomplet | 5 casinos (blackjack, roulette, jetons fictifs) ; partie complète non retestée. |
| Quêtes | Jouable, mais trop d’histoires parallèles | Arrivée, 4 actes + Jetons, Chroniques + Acte V (l’Architecte), Riviera, Saga du vapeur, 31 annexes. |
| Courses | Non vérifié ici | Léman Motorsport, 10 circuits. |
| Mini-jeux | Jouable | 11 mini-jeux d’histoire (le jeu de rythme s’ouvre et se ferme), Mes jeux. |
| Cinéma | Présent mais incomplet | Ciné Lumière (Flon) : décor seulement, pas de lecteur. |

**« Plus que mille » : introuvable** dans la V56, notre artefact, les zips du dossier du projet et le prompt V56. Le 12 déc., Toledo ne se souvenait plus de ce que c'était (une mission) : on garde H.S. (Henri Sauvain, le Notaire). La révélation reste dans un seul bloc `REVELATION` de `js/serments.js`.

## 2. Principes

- Tout tient dans un module : `js/serments.js` (campagne, scènes, alliances, rival) et `js/bateau.js` (bateau pilotable). Branchement par quelques lignes dans `main.js`, `phone.js` et `hub.js`.
- Sauvegarde : `S.sup.serm` (dans la sauvegarde existante, rien ne change pour les anciennes parties). Une copie de l’ancienne sauvegarde est gardée sous `lzs-save-avant-serments` au premier lancement de la campagne.
- La campagne se lance depuis le menu (carte en tête « Les Deux Serments ») et depuis l’app **Serments** de LEMAN-OS. Elle n’efface ni l’Arrivée, ni les Chroniques, ni la Riviera.
- Points de reprise à chaque étape. En cas de K.-O., Kaito reprend près de l’action, sans rejouer le dialogue déjà lu, sans perdre l’étape validée. Récompenses versées une seule fois (`paid[]`).
- Finissable sans mini-jeu (tous passables), sans véhicule acheté (bateau prêté, scooter offert, train gratuit pendant la campagne), sans faction imposée (l’indépendant est toujours possible).
- Scènes : bandes noires, sous-titres, bouton **Passer**, caméra dans le moteur. Revoir depuis l’app Serments > Scènes. Pas de vidéo obligatoire : si une vidéo existe un jour, elle passe devant, sinon la version moteur, sinon un récapitulatif écrit.
- Les maisons de la famille (Carroz-Derrière 13, tours d’Arvel) restent hors de toute action : le chapitre V se joue au port de Villeneuve, à plus de 800 m.

## 3. Le fil rouge

**La Chambre des Serments** enregistre en secret chaque pacte passé autour du Léman (familles, Garde, commerces). Celui qui tient son **Registre** peut faire chanter toutes les alliances. Son chef signe « H.S. » : c’est l’indice déjà présent dans le jeu (Dossier « Notaire », salon du Capitaine). Kaito remonte de quai en quai jusqu’à lui.

Deux camps veulent le Registre :
- **Les Veilleurs du Léman** protègent les quartiers. Alliés : **Borée du Léman** (le héros de glace des quais) et **l’inspectrice Morel** (Garde lémanique). Soutien : **sauvetage** (quand Kaito tombe sous 25 % pendant un combat de campagne, Borée gèle les ennemis et le relève, une fois par combat) et **protection** des civils (moins d’ennemis près des témoins).
- **Le Pacte des Ombres** échange des services contre de l’influence. Alliés : **Madame Orsini** (Velvet Syndicate) et **Luciano Bianchi** (Maison Moretti). Soutien : **contacts et routes** (un bateau prêté à Montreux, une entrée discrète au port de Villeneuve qui saute la première vague).
- **Indépendant** : Kaito ne prête aucun serment. Alliés : **Leïla** (elle croise les indices et trouve les points faibles) et **Nadia la faussaire** (faux laissez-passer). Soutien : **renseignement** (point faible du rival affiché, +30 % de dégâts sur le chef) et **sabotage** (le courant du dépôt coupé, une vague d’ennemis en moins).

L’allégeance bouge avec les **actes** (aider, laisser faire, frapper) et les **promesses** : chaque promesse faite dans un dialogue est notée, puis tenue ou rompue. L’app Serments montre les relations (« Confiance », « Influence », « Liberté ») et leurs effets débloqués, sans dire quelle fin elles donnent.

## 4. Les cinq chapitres

### I. Le Dernier Quai · Ouchy
- **Objectif** : rejoindre le débarcadère, puis remonter la piste d’une cargaison marquée d’un sceau (un cercle et deux mains).
- **Lieux** : quai d’Ouchy, débarcadère, pontons.
- **PNJ** : Leïla (appel LEMAN-OS), Noé Chappuis (pêcheur témoin), deux hommes de la Chambre, un coureur.
- **Intro (scène, 4 répliques)** : « Ouchy, 23 h. Le dernier bateau est rentré. Quelqu’un, sur ce quai, a vu ce qu’il ne fallait pas voir. »
- **Actions** : marcher jusqu’au débarcadère (apprend le déplacement), répondre à l’appel (apprend LEMAN-OS), parler (E), utiliser un pouvoir en situation (glace ou laser sur les hommes de la Chambre).
- **Appel de Leïla** : « Kaito ? Un pêcheur vient d’appeler la Garde, puis plus rien. Noé, ponton est. Des hommes chargeaient des caisses avec un sceau… un cercle et deux mains. Et un type file déjà vers l’ouest avec un sac. Tu fais quoi ? »
- **Choix 1** : *Aider Noé* (promesse « Je te protège », +Veilleurs) → combat de 2 hommes autour de lui, Noé donne le nom du bateau : la *Sirène* et le mot « Velvet Vice ». *Poursuivre le coureur* (+Liberté) → course le long du quai, il lâche un jeton gravé « VV » ; Noé est retrouvé plus tard par la Garde.
- **Récompense** : 400 CHF, indice 1.
- **Reprise** : début de chaque étape. **Fin** : l’indice est lu, objectif suivant « Velvet Vice, au Flon ».

### II. Deux versions · Lausanne (bloc A)
- **Objectif** : entrer par la vraie porte de Velvet Vice (le Velours, Flon) et démêler deux récits.
- **Lieux** : Velvet Vice (plan de Leïla & Charlie, collisions actives), Grand Casino du Flon, kiosque de Lausanne.
- **PNJ** : **Mira**, informatrice au bar ; **Lucien Vartan**, émissaire du Pacte, dans l’alcôve gauche ; Hélène, croupière du casino ; Mme Pittet, kiosque.
- **Mira** : « La *Sirène* ? C’est le Pacte qui achète les alliances, une par une. Vartan te sourira, il te dira le contraire. »
- **Vartan** : « Le Pacte n’achète rien : il échange. Quelqu’un imite notre sceau pour nous faire porter le chapeau. Aide-nous et Orsini s’en souviendra. »
- **Deux pistes** (facultatives, en parlant) : le casino (Hélène : les jetons « VV » sortent d’une série réservée, « payée en liquide par un notaire ») ; le kiosque (Mme Pittet : « des téléphones jetables, livrés chaque jeudi à Vevey »).
- **Prendre un risque** : fouiller la loge pendant que Vartan est au bar (mini-jeu de chiffre facultatif, ou combat de 3 gardes si on est vu).
- **Choix 2 (qui croire)** : *Mira* (+Veilleurs) → prochain contact à Vevey : **l’inspectrice Morel** ; Mira reste au bar et t’aide au chapitre V. *Vartan* (+Pacte, promesse « Je ramène le Registre au Pacte ») → prochain contact : **Luciano Bianchi** ; Vartan t’ouvre la route du port au chapitre V. *Le carnet de la loge* (+Liberté) → prochain contact : **Nadia la faussaire** ; la loge reste fouillée.
- **Conséquence visible** : en revenant au Velvet Vice, la salle a changé (Mira sert « le verre de Kaito », ou Vartan a pris la place au bar, ou la loge est sens dessus dessous et un videur te surveille).
- **Récompense** : 600 CHF, indice 2. **Reprise** : devant la porte du Velvet Vice ou à l’intérieur. **Fin** : prendre le train pour Vevey (gratuit pendant la campagne).

### III. Le Rival du Léman · Vevey
- **Objectif** : de la gare au rivage, retrouver le contact, puis survivre à **Ressac**.
- **Lieux** : place de la Gare, Grande-Place, quai, débarcadère.
- **PNJ** : contact du chapitre II, un marchand, des passants, **Ressac** (ancien sauveteur du lac passé à la Chambre).
- **Tension** : 1. les réverbères clignotent en bleu ; 2. un étal renversé à la Grande-Place (3 hommes à neutraliser) ; 3. l’eau monte sur le quai et des passants sont bloqués.
- **Première apparition (scène)** : Ressac sort du lac sur une colonne d’eau. « On m’a dit qu’un éclair était tombé à Ouchy. Je m’attendais à plus grand. »
- **Point de reprise** juste avant le combat.
- **Phase 1, au sol** : il s’accroupit et brille en bleu → charge en ligne droite (esquive sur le côté ou dash) ; il lève les bras et un anneau d’eau se forme → onde de choc (saute ou décolle). La glace le fige 3 s et ouvre une fenêtre de dégâts doublés.
- **Phase 2, au-dessus du lac** : il s’envole, lance des lances d’eau précédées d’un trait de visée, et soulève des vagues sur le quai. Reprendre de la hauteur et frapper quand il recharge (il s’arrête et souffle).
- **Choix 3** : le ponton cède avec des passants dessus pendant que Ressac fuit. *Aider les gens* (+Veilleurs) → ces passants et Morel répondront à ton appel au chapitre V. *Poursuivre Ressac* (+Liberté, +respect de Ressac) → tu le rattrapes au bout de la digue ; il lâche le lieu du prochain rendez-vous et, au chapitre V, **c’est lui** qui répondra à ton appel.
- **Récompense** : 900 CHF, indice 3. **Fin** : direction Montreux.

### IV. Les feux de la Riviera · Montreux
- **Objectif** : intercepter la *Sirène* qui brûle au large et sauver le Registre avant qu’il coule.
- **Lieux** : débarcadère de Montreux, lac, route du quai, aérodrome (annexe).
- **PNJ** : le prêteur du bateau (Luciano si Pacte, Morel si Veilleurs, Nadia sinon), l’équipage de la *Sirène*.
- **Mission lac (principale)** : prendre la vedette prêtée au débarcadère (aucun achat), la piloter (joystick ou ZQSD, Action pour accoster), rejoindre la *Sirène*, éteindre les feux à la glace ou monter à bord et combattre, rapporter la mallette, accoster et repartir à pied.
- **Piste terrestre** : si on ne veut pas du bateau, suivre la camionnette de la Chambre sur la route du quai avec le scooter offert ou n’importe quel véhicule.
- **Annexe avion** : reconnaissance depuis l’aérodrome existant : photographier le port de Villeneuve donne une option de plus au chapitre V (une entrée par les toits).
- **Récompense** : 1 200 CHF, indice 4 (la mallette contient la moitié du Registre et un cachet « H.S. »).
- **Fin** : train ou bateau pour Villeneuve.

### V. Les Deux Serments · Villeneuve
- **Objectif** : prendre le dépôt du port de Villeneuve, affronter « H.S. » et décider à qui revient le Registre.
- **Lieux** : port de Villeneuve, dépôt, bout de la digue.
- **Phase 1 · le dépôt** : 2 vagues d’hommes de la Chambre. Raccourcis : entrée discrète (Pacte), toits (reconnaissance en avion), sabotage du courant (indépendant).
- **Phase 2 · l’appel** : Kaito appelle à l’aide : selon le chapitre III, Morel et les passants de Vevey **ou** Ressac répondent. Selon le chapitre II, Mira ou Vartan ouvrent la porte du bureau. Kaito peut refuser et finir seul.
- **Phase 3 · H.S.** : révélation (bloc à part), puis combat contre le chef et ses deux gardes.
- **Choix final** : *Serment des Veilleurs* (le Registre à Morel, toutes les alliances publiées) ; *Pacte des Ombres* (le Registre à Orsini, l’influence au Pacte) ; *Indépendant* (Kaito brûle les pages qui menacent les gens et garde le reste).
- Chaque issue : une scène de résolution, un générique, un épilogue jouable.

| Issue | PNJ qui réagit | Lieu qui change | Activité |
|---|---|---|---|
| Veilleurs | Mira (Velvet Vice) te remercie, Morel t’appelle | Bannières bleues des Veilleurs sur le quai d’Ouchy | **Patrouilles** : secours rémunérés dans la ville |
| Pacte | Vartan t’offre la table VIP | Velvet Vice : salon VIP ouvert, videur qui te salue | **Contrats du Pacte** : livraisons discrètes |
| Indépendant | Leïla commente la nouvelle ville | Bureau d’enquête à l’appartement (tableau des indices) | **Enquêtes libres** : affaires à résoudre |

## 5. Combat (portée de ce fil)

Pour le rival et les combats de campagne : verrouillage de cible (anneau sur l’ennemi, caméra qui le suit, bouton **Cible**), esquive dédiée avec quelques images d’invulnérabilité, arrêt sur image léger et flash à l’impact, rôles des pouvoirs affichés (Glace = ouvrir une fenêtre, Onde = contenir, Bouclier = se protéger, Vitesse = poursuivre, Vol = reprendre de la hauteur ou secourir).

## 6. Hors de ce fil

Les sections 5 à 8 du cahier des charges (refaire les intérieurs pièce par pièce, animer les villes, casino et cinéma complets, contrôle des GLB) touchent les mêmes fichiers que les fils PNJ/décors et bâtiments. Elles sont proposées à part.

## 7. Décisions de Toledo (12 déc.)

- On garde H.S. comme chef de la Chambre des Serments.
- **Nouvelle partie = Ouchy avec Leïla** : plus de prologue « 10 ans plus tard » ni d'appel d'Aurelio. `main.js` (bouton de création du héros) saute l'intro et le prologue ; `arrivee.js` lance l'éclair d'Ouchy et la rencontre avec Leïla ; `story.js` attend la fin de l'arrivée avant d'afficher « Acte I » ; la diapo 2 du Mode Histoire raconte l'éclair d'Ouchy.

## 8. Tests passés (Playwright, Chromium sans GPU, écran tactile 690×310)

Pilote automatique `~/t/drv.js` (copie dans `/mnt/project-files/lausanne-super/deux-serments/tests/`), qui joue chaque étape comme un joueur : touche Action sur les invites, choix de dialogue, voyages gratuits, combats.

| Parcours | Résultat |
|---|---|
| Noé aidé · Mira · passants sauvés · vedette · assaut de face · Veilleurs appelés · **fin des Veilleurs** | passe, générique, épilogue |
| Coureur poursuivi · Mira · Ressac poursuivi · route du quai · finir seul · **fin du Pacte** | passe |
| Noé · Vartan · vedette · **fin du Pacte** | passe |
| Noé · « pas encore » · loge fouillée (combat) · carnet · Ressac poursuivi puis appelé · courant coupé · **fin sans serment** | passe |
| Nouvelle partie sans sauvegarde | Kaito tombe à Ouchy, Leïla l'accueille, pas de prologue |
| Sauvegarde au chapitre III, rechargement, Continuer | reprise au même chapitre et à la même étape, intro non rejouée, copie de l'ancienne sauvegarde dans `lzs-save-avant-serments` |
| K.O. pendant le combat de Vevey | retour à 10 m de l'action, même étape, sans redire les dialogues |
| Récompenses | chaque prime est payée une seule fois (clés `c1`…`c4`, `fin`) |

Corrigé pendant les tests : l'inspectrice Morel apparaissait devant la porte du garage de Vevey (la touche Action ouvrait le garage), la Sirène et ses feux étaient sur la terre ferme à Montreux, la vedette accostait toute seule près des feux, le choix final pouvait s'afficher deux fois, la copie de l'ancienne sauvegarde visait la mauvaise clé.

Non testé automatiquement : le mini-jeu « chiffre » de la loge (le combat est l'autre voie), le ressenti des boutons CIBLE et ESQUIVE sur un vrai téléphone, la reconnaissance en avion du chapitre IV (facultative).

## 9. La boucle du Régent des Heures (12 déc., suite demandée par Toledo)

Le vrai mystère : **ce n’est pas la première fois que Kaito tombe à Ouchy, c’est la première fois qu’il découvre qu’il est déjà tombé.** La scène d’arrivée (`arrivee.js`) et « Chez nous » ne changent pas. La campagne passe de 5 à **10 chapitres**, toujours dans les zones jouables des 5 villes (rien près de Carroz-Derrière 13 ni des tours d’Arvel).

| Chapitre | Ville | Ce qui se passe |
|---|---|---|
| I. Le Dernier Quai | Ouchy | inchangé |
| II. La photo impossible | Lausanne (Flon, Cathédrale) | Velvet Vice inchangé, puis **H.S., le Notaire** se présente comme l’arbitre des serments des familles et montre une **photo de Kaito au Flon datée de 2006**. Il attend « depuis vingt ans que la prophétie s’accomplisse ». Kaito pose à Leïla la question du quai. |
| III. Le Rival du Léman | Vevey | 1er **trou de mémoire** (le trajet en train). Kaito repose à Leïla **mot pour mot** la question du Flon : elle commence à **dater les pages du Carnet**. Ressac ne nomme plus le Notaire (« mon client »). |
| IV. Les feux de la Riviera | Montreux | trou de mémoire (le visage de Noé). Dans la mallette : 2e photo, Montreux 2014. |
| V. Le dépôt du port | Villeneuve | trou de mémoire (le nom de Mitsukette). Assaut et chefs comme avant, plus de révélation ici : la 2e moitié du Registre et **onze encoches** gravées dans le bureau. |
| VI. Les Deux Serments | Lausanne, parvis de la Cathédrale | trou de mémoire inversé (Kaito connaît le nombre de marches). Conseil des familles : Morel, Orsini et **Cesare Lorenzi, le Parrain de la Riviera**. Kaito prête serment : Veilleurs, Pacte ou aucun (`choice.oath`). Le Parrain refuse et attaque. |
| VII. Le Ressac | Vevey | trou de mémoire (la voix de Ressac). Revanche contre Ressac s’il a fui au chap. III, sinon combat côte à côte. Ressac révèle une 3e photo et prévient : le Parrain t’attend au m2, quelqu’un lui a donné ton heure. |
| VIII. La trahison du m2 | Lausanne-Flon | Embuscade : le Parrain (bouclier tant que ses hommes tiennent) et 2 vagues. Puis **le Notaire tombe le masque** : il a livré Kaito, il sert le **Régent des Heures**, exilé d’un autre monde qui enferme Kaito dans la boucle ; les guerres des familles cachaient ce qui se répétait. |
| IX. Les onze traces | Villeneuve (collège, Grand-Rue, église, port, quais, Hôtel de Ville, gare) | Leïla trouve des pages qu’elle n’a pas écrites. **Onze messages** à retrouver ; le 1er : « Quand tu m’entendras, tu penseras que c’est la première fois. » ; le 11e : pourquoi il est là (libérer les mondes tenus par le Régent). Les traces 6 à 8 apprennent le duel. Juste avant le départ, la phrase de Leïla. |
| X. La dernière minute | Ouchy, le quai | Les alliés (selon le serment) tiennent les passages, **aucun renfort** ne vient. **Duel** contre le Régent, puis la victoire rend à chaque monde son temps **sans rembobiner Lausanne**. Choix final : **Héros** (Veilleurs), **Mafia** (Pacte), **Vilain** (garder le Registre, nouvelle fin) ou **Sans serment**. Le serment de la Cathédrale est tenu ou rompu selon ce choix. |

**Le duel** (`duel` dans `serments.js`) : la pluie tombe autour du quai ; juste avant chaque attaque, elle **se fige en or** et le Régent prend une pose lisible (bras tendu = tir, bras levés = frappe au sol, il s’élève = plongée). Esquive dans la dernière fraction de seconde : **esquive parfaite**, ralenti, et fenêtre de **contre** (laser à distance, onde de choc au sol ou riposte aérienne selon l’attaque). Trop tôt : « il te suit du regard », le coup part quand même. Trop tard : touché (les dégâts du duel passent même avec le Bouclier, pour que le duel puisse se perdre). 3 phases de 4 contres ; en phase 3, trois **échos dorés des anciens Kaito** attaquent avec ses gestes. Sur téléphone : deux gros boutons **ESQUIVER** et **CONTRER** (clavier : 2 et 3), les autres boutons d’action sont masqués pendant le duel, la caméra regarde celui qui attaque. **Défaite = on reprend au duel**, au début de la phase atteinte (sauvegardée dans `serm.duel`), jamais au début du jeu.

**Sauvegardes** : `serm.v` passe à 2. Une ancienne partie en cours (5 chapitres) garde ses choix et reprend au début du chapitre en cours ; une ancienne campagne finie continue au chapitre VI (`oldEnding` garde l’ancienne fin). Copie de l’ancienne sauvegarde dans `lzs-save-avant-boucle`. Nouvelle prime de fin `fin10` (8 000 CHF), l’ancienne `fin` n’est pas repayée.

### Tests de la boucle (Playwright, Chromium sans GPU, tactile 690×310)

| Parcours | Résultat |
|---|---|
| I → X : Noé · Vartan · passants · vedette · serment du Pacte · **fin Mafia** | passe (10 min 40 de jeu automatique), 5 trous de mémoire, 9 pages datées, primes payées une fois |
| I → X : coureur · carnet (combat) · Ressac poursuivi puis allié · serment libre · **fin Sans serment** | passe |
| VI → X · serment des Veilleurs · **fin Héros** | passe |
| Duel : reprise à la phase 2 sauvegardée, défaite (PV à 0) → reprise au duel, phase 2, à Ouchy, puis victoire · **fin Vilain** | passe |
| Ancienne sauvegarde en cours (chap. IV, étape 5) | reprend au début du chap. IV, choix gardés, copie `lzs-save-avant-boucle` |
| Ancienne campagne finie (fin Veilleurs) | continue au chap. VI, `oldEnding` gardée |
| Nouvelle partie, reprise au chap. III, K.-O. pendant un combat | passent toujours |

Corrigé pendant ces tests : le menu du vapeur de Montreux (autre module) restait ouvert d’une ville à l’autre et bloquait la touche Action (fermé maintenant à chaque voyage de la campagne, et Luciano/Morel/Nadia attendent hors du rayon du vapeur) ; la migration se faisait avant le chargement de la sauvegarde ; le Bouclier rendait le duel impossible à perdre.
Non testé automatiquement : le ressenti des boutons ESQUIVER/CONTRER sur un vrai téléphone (le pilote automatique esquive dans la fenêtre parfaite).
