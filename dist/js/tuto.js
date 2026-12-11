// v53 « Le grand tutoriel » : 9 chapitres, une quarantaine d'étapes (4 à 5 minutes), qui expliquent TOUT le jeu
// en le faisant : se déplacer, sprinter, sauter, s'accroupir, SE METTRE À COUVERT derrière un rebord (exercice avec
// de vrais tireurs), frapper, changer d'arme, viser, recharger, le mode Super et les pouvoirs, les véhicules, la police,
// les menus (téléphone, vue, carte, Empire), les missions « ! » et « ? », le menu principal et l'appartement.
// - Nouvelle partie : il se joue sur le quai d'Ouchy, juste après l'éclair, avec Leïla comme guide (arrivee.js appelle
//   startTuto({ ctx: 'ouchy', onDone })) ; les deux tireurs de l'exercice sont des guetteurs du Velvet Syndicate.
// - Ailleurs (Empire › Refaire le tutoriel, menu principal › Monde libre › Grand tutoriel) : un muret d'exercice
//   et deux tireurs d'entraînement apparaissent là où tu es.
// - Les anciens joueurs (guide v39 déjà vu) se voient proposer une fois le nouveau tutoriel.
// + fiches d'aide à la 1re ouverture de chaque écran, et le « Guide des boutons » (tout sur une page) dans l'Empire.
// Remplace le guide v39 (23 étapes) : mêmes exports, mêmes branchements dans main.js.
import { THREE, scene, TOUCH } from './core.js';
import { S, load, addMoney } from './game.js';
import { cycleWeapon, weapState, selectWeapon, curWeapon, makeHostile, removeHostile } from './weapons.js';
import { groundAt, solidAt } from './world.js';
import { initCouvert, COVER } from './couvert.js';
import { WANTED, clearWanted } from './wanted.js';
import { trCur } from './trains.js';
import { initFilm, playFilm } from './film.js';
import { initJournal } from './journal.js';

let A = null, on = false, i = 0, card = null, ring = null, t0 = 0, ref = null, wait = 0, gl = null, help = null;
let opts = {}, startAt = 0, lockT = 0, lockFull = 1, drill = null, stuckT = 0;
const KEY = 'lzs-tuto3', OLD2 = 'lzs-tuto2', OLD = 'lzs-tuto', HELP = 'lzs-help-on';
const T = () => TOUCH || document.body.classList.contains('touch');
const el = id => document.getElementById(id);
const vis = e => e && e.offsetParent !== null && e.getBoundingClientRect().width > 0;
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
const body = c => document.body.classList.contains(c);
const menuBtn = id => () => (body('menu-open') || !T()) ? el(id) : (el('t-menu') || el(id));
const kb = (pc, tel) => ({ pc, tel });
const owned = () => weapState().owned.filter(k => k !== 'poing');

// ------------------------------------------------------------------ les chapitres et les étapes
// h titre, t texte, keys {pc, tel}, target élément à entourer, done condition (sinon bouton Suivant), init, ch chapitre
const CH = ['Premiers pas', 'Lire l’écran', 'Se battre', 'Se mettre à couvert', 'Les super-pouvoirs', 'Les véhicules', 'Police et santé', 'Les menus', 'Le journal de bord', 'L’histoire', 'Argent et empire', 'La vie à Lausanne'];
const closePh = () => { try { const L = window.__LZ; if (L && L.PHONE && L.PHONE.open) L.togglePhone(); } catch (e) {} };
const STEPS = [
  // 1 — premiers pas
  { ch: 0, h: 'Bienvenue dans le grand tutoriel 🎓', t: () => (opts.ctx === 'ouchy' ? 'Leïla te guide. ' : '') + 'En 12 chapitres et environ 6 minutes, tu vas apprendre tout le jeu : bouger, te battre, te mettre à couvert, voler, conduire, lire la carte, suivre ton journal de bord, comprendre l’histoire et gagner de l’argent. Tu peux le passer, et le refaire quand tu veux dans MENU › Empire.', next: 'C’est parti' },
  { ch: 0, h: 'Se déplacer', t: () => T() ? 'Pose le pouce sur la moitié gauche de l’écran et glisse : un joystick apparaît sous ton doigt. Plus tu pousses loin, plus tu vas vite. Marche quelques mètres.' : 'Avance avec Z Q S D (clavier français) ou W A S D. Marche quelques mètres.', keys: kb('ZQSD / WASD', 'Joystick à gauche'), target: () => T() ? el('joy') : null, done: () => ref && Math.hypot(A.pl.x - ref.x, A.pl.z - ref.z) > 6, init: () => { ref = { x: A.pl.x, z: A.pl.z }; } },
  { ch: 0, h: 'Regarder autour de toi', t: () => T() ? 'Glisse le doigt sur la moitié droite de l’écran pour tourner la caméra. Fais un tour pour voir le quartier.' : 'Clique dans le jeu, puis bouge la souris pour tourner la caméra.', keys: kb('Souris', 'Glisser à droite'), done: () => ref != null && Math.abs(angle(A.yaw() - ref)) > 1.2, init: () => { ref = A.yaw(); } },
  { ch: 0, h: 'Sprinter', t: () => 'SPRINT bascule la course : tu cours deux fois plus vite, mais ça vide ton endurance (la barre bleue sous la vie). Quand elle est vide, tu marches le temps de reprendre ton souffle. Cours un peu.', keys: kb('Maj', 'SPRINT'), target: () => el('b-run'), done: () => spd > 5.6, init: () => { spd = 0; } },
  { ch: 0, h: 'Sauter', t: () => 'SAUT te fait passer par-dessus un banc, un trottoir ou une barrière. En voiture, ce même bouton est le frein à main pour déraper dans les virages. Saute !', keys: kb('Espace', 'SAUT'), target: () => el('b-jump'), done: () => (!A.pl.ground || A.pl.vy > .5) && !A.pl.fly && !A.pl.car },
  { ch: 0, h: 'S’accroupir', t: () => 'ACCROUPI te baisse. Tu avances lentement et sans bruit, tu es une cible plus petite, et surtout tu peux disparaître derrière un rebord : c’est la base pour survivre à une fusillade. Accroupis-toi.', keys: kb('C', 'ACCROUPI'), target: () => el('b-crouch'), done: () => A.pl.crouch },
  { ch: 0, h: 'Se relever', t: () => 'Appuie encore une fois sur ACCROUPI pour te relever. Debout, tu cours et tu sautes ; accroupi, tu te caches.', keys: kb('C', 'ACCROUPI'), target: () => el('b-crouch'), done: () => !A.pl.crouch },
  // 2 — lire l'écran
  { ch: 1, h: 'Ta fiche', t: () => 'En haut à gauche : ton ARGENT en francs (CHF), l’heure et ton statut. La barre rouge, c’est ta VIE ; la bleue, ton ENDURANCE. Si la vie tombe à zéro, tu te réveilles à l’hôpital et tu paies 500 CHF.', target: () => el('stats'), next: 'Suivant' },
  { ch: 1, h: 'L’objectif', t: () => 'En haut au centre, l’OBJECTIF te dit toujours quoi faire ensuite. Perdu ? Relis-le, et suis le point jaune et la ligne GPS. Juste en dessous apparaissent les étoiles de police quand tu fais des bêtises.', target: () => el('obj'), next: 'Suivant' },
  { ch: 1, h: 'La mini-carte', t: () => 'En haut à droite, la mini-carte : le nord est en haut et la flèche, c’est toi. Elle montre les rues, la cible en jaune, le chemin GPS, les ennemis en rouge. À Vevey, Montreux et Villeneuve, c’est la vraie carte de la ville.', target: () => el('mini'), next: 'Suivant' },
  { ch: 1, skipIf: () => !vis(el('sup-en')), h: 'L’énergie des pouvoirs', t: () => 'Le cadre doré montre ton énergie SOLAIRE (barre jaune) et ta SURCHAUFFE (barre rouge). Chaque pouvoir vide l’énergie, le soleil et le repos la rechargent. Si tu enchaînes trop, tu surchauffes et les pouvoirs se bloquent un moment.', target: () => el('sup'), next: 'Suivant' },
  // 3 — se battre
  { ch: 2, h: 'Le bouton Action', t: () => T() ? 'ACTION change selon la situation : Parler, Entrer, Prendre, Sortir de voiture… Quand un texte « E … » apparaît au centre de l’écran, touche ACTION. Le petit ☰ à côté choisit ce qu’il fait le reste du temps.' : 'Quand un texte « E … » apparaît au centre de l’écran, appuie sur E pour parler, entrer, prendre ou utiliser.', keys: kb('E', 'ACTION'), target: () => el('t-act') || el('b-act'), next: 'Suivant' },
  { ch: 2, h: 'Frapper', t: () => 'Au début tu as tes POINGS. TIR donne un coup ; enchaîne pour un combo. Le point au centre de l’écran devient rouge sur un ennemi, blanc sur un passant : ne frappe pas les passants, sinon la police arrive. Donne deux coups dans le vide.', keys: kb('Clic gauche', 'TIR'), target: () => el('b-fire'), done: () => COVER.STATS.shots - ref >= 2, init: () => { ref = COVER.STATS.shots; } },
  { ch: 2, h: 'Changer d’arme', t: () => 'L’encadré ARME (en bas) montre l’arme en main et les munitions : chargeur / réserve. ' + (T() ? 'Touche ARME (ou l’encadré)' : 'Appuie sur X, la molette ou les chiffres 1 à 5') + ' pour sortir ton pistolet, la Vipère 9.', keys: kb('X · 1-5', 'ARME'), target: () => el('b-weap') || el('weap'), done: () => weapState().cur !== 'poing', init: () => { const w = weapState(); if (!owned().length) { w.owned.push('vipere'); w.mag.vipere = 12; w.ammo.vipere = 24; } if (w.cur !== 'poing') ref = 'skip'; }, skipIf: () => ref === 'skip' },
  { ch: 2, h: 'Viser et tirer', t: () => T() ? 'TIR vise tout seul l’ennemi le plus proche devant toi (aide à la visée). Pour viser toi-même, place le point du centre sur la cible avec le doigt droit. Les tirs font du bruit : en ville, la police finit par venir.' : 'Clic droit pour viser (la caméra se rapproche de l’épaule), clic gauche pour tirer. Les tirs font du bruit : en ville, la police finit par venir.', keys: kb('Clic droit + gauche', 'TIR'), target: () => el('b-fire'), next: 'Suivant' },
  { ch: 2, h: 'Recharger', t: () => 'Quand le chargeur est vide, tu recharges tout seul, mais ça prend une seconde où tu es sans défense. Recharge plutôt à l’abri, avant de sortir. Les balles et de meilleures armes s’achètent dans Téléphone › Armes.', keys: kb('R', '☰ Action › Recharger'), target: () => el('weap'), next: 'Suivant' },
  // 4 — se mettre à couvert
  { ch: 3, h: 'Sors dans la rue', t: () => 'Pour l’exercice de couverture, il faut de la place et du ciel au-dessus de toi. Sors de là où tu es (la porte, puis ACTION), le tutoriel reprend dehors.', done: () => !indoor(), skipIf: () => !indoor() },
  { ch: 3, h: 'Pourquoi se mettre à couvert ?', t: () => 'Les ennemis visent ton torse et ta tête. Accroupi derrière un REBORD (muret, bac à fleurs, voiture, angle de mur), tu es plus bas que le rebord : les balles passent au-dessus et presque aucune ne te touche. Debout derrière, ta tête dépasse : tu restes à moitié exposé.', next: 'Compris', init: () => drillSetup() },
  { ch: 3, side: true, h: 'Va derrière le muret', t: () => 'Un muret vient d’apparaître devant toi (le cercle doré). Va derrière, du côté du cercle, puis ' + (T() ? 'touche 🛡 COUVERT (ce bouton vert apparaît quand tu es près d’un abri) : Kaito se colle au muret et s’accroupit.' : 'appuie sur C tout près du muret : Kaito se colle à l’abri et s’accroupit.'), keys: kb('C près d’un abri', '🛡 COUVERT'), target: () => T() ? el('b-cover') : null, done: () => drill && behindWall() && A.pl.crouch },
  { ch: 3, side: true, h: () => opts.ctx === 'ouchy' ? 'Les guetteurs du Velvet tirent !' : 'Ils tirent !', t: () => (opts.ctx === 'ouchy' ? 'Deux guetteurs d’Orsini ouvrent le feu depuis le quai. ' : 'Deux tireurs d’entraînement ouvrent le feu. ') + 'Reste accroupi derrière le muret et regarde le bandeau en bas : « À couvert », les balles passent au-dessus. Si tu te lèves, il devient jaune : ta tête dépasse.', done: () => drill && COVER.STATS.safe - ref >= 3, init: () => { drillFire(); ref = COVER.STATS.safe; } },
  { ch: 3, side: true, h: 'Riposte depuis l’abri', t: () => 'Pour tirer, Kaito sort la tête une seconde puis se recache tout seul. Tire, cache-toi, recommence : élimine les deux tireurs. Tu peux aussi utiliser un pouvoir (bulle ⚡). Attention : s’ils te contournent, le muret ne te protège plus de ce côté.', keys: kb('Clic gauche', 'TIR'), target: () => el('b-fire'), done: () => drill && drill.foes.length && drill.foes.every(h => h.dead), init: () => armUp() },
  { ch: 3, h: 'Les bons réflexes', t: () => 'Choisis toujours un abri ENTRE toi et le tireur. Une voiture arrêtée, l’angle d’un immeuble, un banc de pierre ou un bac à fleurs font l’affaire. Recharge à l’abri, change d’abri en sprintant, et ne reste jamais debout à découvert pendant une fusillade.', next: 'Suivant', init: () => drillClean(false) },
  // 5 — les super-pouvoirs
  { ch: 4, h: 'Deux façons de jouer', t: () => 'Le jeu se joue en MAFIA CLASSIQUE (poings, armes, voitures, comme un parrain) ou en mode SUPER (pouvoirs). SUPER ON/OFF passe de l’un à l’autre ; en mode Super, tes coups de poing deviennent surpuissants. Héros ou vilain : ta réputation suit ce que tu fais en ville.', keys: kb('H', 'Bulle ⚡ › Super ON/OFF'), next: 'Suivant' },
  { ch: 4, h: 'La bulle des pouvoirs ⚡', t: () => T() ? 'Touche le gros bouton doré POUVOIRS : la bulle s’ouvre avec tes pouvoirs (vol, laser, glace, onde, dash…). Touche-le maintenant.' : 'Appuie sur Entrée pour ouvrir la barre des pouvoirs (ou clique sur le bouton doré).', keys: kb('Entrée', 'POUVOIRS'), target: () => el('t-pow'), done: () => body('pow-open') || A.pl.fly, wait: .6 },
  { ch: 4, h: 'Voler', t: () => 'Le premier pouvoir est le VOL. Décolle ! En vol, ' + (T() ? 'ACTION monte et SAUT descend ; le joystick te dirige.' : 'Espace monte, C descend, Maj accélère.') + ' Pour atterrir, descends jusqu’au sol (ou touche à nouveau Vol).', keys: kb('B', 'Vol'), target: () => el('pbar') || el('t-pow'), done: () => A.pl.fly },
  { ch: 4, h: 'Atterrir', t: () => 'Survole un peu le quartier, puis pose-toi : descends jusqu’au sol ou touche Vol une seconde fois.', keys: kb('C · B', 'SAUT · Vol'), done: () => !A.pl.fly },
  { ch: 4, h: 'Laser, glace, onde, dash', t: () => 'LASER brûle une cible au loin (et fait fondre les voitures). GLACE gèle un ennemi ou une voiture sur place. ONDE repousse tout le monde autour de toi. DASH te projette en avant pour esquiver. ' + (T() ? 'Ils sont tous dans la bulle ⚡.' : 'Clavier : J laser, K glace, N onde, U dash.'), keys: kb('J · K · N · U', 'Bulle ⚡'), target: () => el('pbar') || el('t-pow'), next: 'Suivant' },
  { ch: 4, h: 'Plus de pouvoirs', t: () => '« Tous » dans la bulle ouvre la liste complète : téléportation, invisibilité, foudre, bouclier, télékinésie… Les pouvoirs grisés s’achètent avec ton argent ou tes points de mission, dans Empire › Pouvoirs.', next: 'Suivant', init: () => document.body.classList.remove('pow-open') },
  // 6 — les véhicules
  { ch: 5, h: 'Monter en voiture', t: () => 'Près d’une voiture, ' + (T() ? 'touche AUTO' : 'appuie sur F') + ' pour monter. Si elle n’est pas à toi, tu la voles… et la police peut s’en mêler. Tes voitures à toi sont dans Téléphone › Garage.', keys: kb('F', 'AUTO'), target: () => el('b-car'), next: 'Suivant' },
  { ch: 5, h: 'Conduire', t: () => (T() ? 'Le joystick accélère, freine et tourne. SAUT = frein à main pour les virages serrés. ' : 'Z/W accélère, S freine et recule, Q/D (A/D) tournent, Espace = frein à main. ') + 'PHARES la nuit, VUE pour passer à l’intérieur. À l’arrêt, ACTION te fait sortir.', keys: kb('ZQSD · Espace · L', 'Joystick · SAUT · PHARES'), next: 'Suivant' },
  { ch: 5, h: 'Les transports', t: () => 'Pas de voiture ? Le m2 relie Ouchy, la Gare et le Flon. Les bus TL s’arrêtent aux abris vitrés (3 CHF). À la gare CFF, le train t’emmène à Vevey, Montreux et Villeneuve, et le vapeur traverse le lac.', next: 'Suivant' },
  // 7 — police et santé
  { ch: 6, h: 'La police', t: () => 'Voler, frapper un passant ou tirer en pleine rue fait apparaître des ÉTOILES sous l’objectif : la Garde te recherche, plus nombreuse à chaque étoile. Cache-toi, change de voiture ou éloigne-toi pour qu’elles s’éteignent. Si elle t’attrape : amende.', target: () => el('obj'), next: 'Suivant' },
  { ch: 6, h: 'Ta santé', t: () => 'Quand tu es touché, l’écran rougit et la barre de vie baisse. Mets-toi à l’abri pour souffler. Un gilet (Téléphone › Équipement) encaisse une partie des coups. À zéro : K.-O., hôpital, et 500 CHF de soins.', target: () => el('stats'), next: 'Suivant' },
  // 8 — les menus
  { ch: 7, h: 'Le MENU', t: () => T() ? 'MENU (en haut à droite) ouvre quatre boutons : Téléphone, Vue, Carte et Empire. Touche MENU.' : 'En haut à droite : Tél. (Tab), Vue (V), Carte (M) et Empire (Échap).', keys: kb('Tab · V · M · Échap', 'MENU'), target: () => el('t-menu') || el('topbtns'), done: () => !T() || body('menu-open'), wait: .3 },
  { ch: 7, h: 'Le Téléphone ☏', t: () => 'Ton téléphone, c’est ton inventaire et ta boutique : Journal de bord (quoi faire ensuite), Messages (contrats et histoire), GPS, Taxi, Voyage rapide, Banque, Garage (tes voitures), Équipement (gilet, lampe…) et Armes (l’armurerie).', keys: kb('Tab', 'Tél.'), target: menuBtn('btn-phone'), next: 'Suivant' },
  { ch: 7, h: 'La Vue', t: () => 'VUE change la caméra : derrière toi, plus loin, ou au-dessus de l’épaule pour viser. En voiture, elle passe à l’intérieur. Choisis celle qui te va.', keys: kb('V', 'Vue'), target: menuBtn('btn-cam'), next: 'Suivant' },
  { ch: 7, h: 'La grande Carte', t: () => 'CARTE montre toute la ville. Touche un endroit : un repère se pose et le GPS trace le chemin à pied. Dans les villes de la Riviera : P = parking, B = arrêt de bus, 🚆 = gare, ⚓ = débarcadère.', keys: kb('M', 'Carte'), target: menuBtn('btn-map'), next: 'Suivant' },
  { ch: 7, h: 'L’Empire', t: () => 'EMPIRE met le jeu en pause : SAUVEGARDE (pense à sauvegarder !), compétences, carrière, pouvoirs à acheter, météo et heure. Le Guide des boutons et ce tutoriel s’y trouvent aussi.', keys: kb('Échap', 'Empire'), target: menuBtn('btn-menu'), next: 'Suivant' },
  // 9 — le journal de bord (v54)
  { ch: 8, phone: true, h: 'Ton journal de bord 📓', t: () => 'Tu ne sais plus quoi faire ? Ton téléphone a un JOURNAL DE BORD qui te le dit toujours. Ouvre le téléphone' + (T() ? ' : MENU puis Tél.' : ' avec Tab.'), keys: kb('Tab', 'MENU › Tél.'), target: menuBtn('btn-phone'), done: () => el('phone') && !el('phone').classList.contains('hidden'), wait: .3 },
  { ch: 8, phone: true, h: 'Ouvre le Journal', t: () => 'C’est la première application, en haut à gauche de l’écran du téléphone : « Journal de bord ». Touche-la.', target: () => document.querySelector('#phone [data-app="journal"]'), done: () => (el('ph-title') || {}).textContent === 'Journal de bord', wait: .3, skipIf: () => !el('phone') || el('phone').classList.contains('hidden') },
  { ch: 8, phone: true, h: 'Lire le journal', t: () => '📌 MAINTENANT : ton objectif en cours, avec le GPS. 🧭 À FAIRE ENSUITE : la prochaine mission de l’histoire, le Carnet de Leïla, les rencontres « ? » et comment gagner de l’argent, chacun avec un bouton pour y aller. 📖 La Ligne du Léman et 🗒 l’Historique de tes objectifs. « Comprendre le jeu » rouvre tout ce tutoriel sur une page.', next: 'Suivant' },
  // 10 — l'histoire (v54)
  { ch: 9, h: 'Qui est Kaito ?', t: () => 'Kaito a vécu une autre vie, loin d’ici, et il y est mort. Il revient à Lausanne dans un éclair bleu et or, sur le quai d’Ouchy, avec des pouvoirs qu’il ne comprend pas encore. Leïla le trouve la première : elle devient son guide, puis bien plus.', next: 'Suivant', init: closePh },
  { ch: 9, h: 'Les familles de Lausanne', t: () => 'La ville est tenue par des familles : le Black Leman des Varenne (la Cité et la Riponne), la Night Crown de la Reine Saskia (le Flon, la nuit), le Velvet Syndicate de Madame Orsini (Ouchy), les North Ghosts (la Sallaz), les Iron Wolves (la Blécherette) et l’Helvetic Shadow, la société secrète du Notaire. Tes choix te rapprochent des unes et te fâchent avec les autres.', next: 'Suivant' },
  { ch: 9, h: 'La Ligne du Léman', t: () => 'L’histoire principale suit le lac : Lausanne, puis Vevey, Montreux et Villeneuve, jusqu’à la grande bataille sur « L’Étoile du Léman ». On change de ville en train depuis la gare CFF (avec un billet) ou en bateau à vapeur depuis Ouchy. Menu principal › Continuer l’histoire reprend toujours où tu en es.', next: 'Suivant' },
  { ch: 9, h: 'Le Carnet de Leïla', t: () => 'Leïla note ton parcours en 4 chapitres : 1. Lausanne (l’éclair, le Velvet, la nuit chez elle), 2. Vevey (la Grand-Place et « Le Boucher »), 3. Montreux (« Le filleul » du Don), 4. Villeneuve (« Le Bout-du-Lac »). Elle t’appelle quand tu arrives dans une nouvelle ville.', next: 'Suivant' },
  { ch: 9, h: 'Les héros et la saga', t: () => 'En mode Super, une saga en 4 actes se joue en ville : des menaces à neutraliser, 6 Jetons du Léman à trouver, d’autres héros costumés (l’Aiguille d’Or, Borée du Léman, Éclipse de Sauvabelin) et un boss à la fin de chaque acte. Les « ! » violets lancent les Chroniques, des enquêtes à part.', next: 'Suivant' },
  { ch: 9, h: 'Tes choix comptent', t: () => 'Dans les dialogues, tu choisis souvent ta réponse. Ça change ta réputation auprès des familles (Téléphone › Contacts), qui t’aide ou te tire dessus, et la fin de l’histoire.', next: 'Suivant' },
  // 11 — argent et empire (v54)
  { ch: 10, h: 'Gagner de l’argent', t: () => 'Les missions « ! » et « ? » paient. Les contrats arrivent par Messages. Plante ton drapeau dans une RUELLE (Action) pour toucher un revenu chaque minute. Achète des PROPRIÉTÉS dans Téléphone › Banque & Empire : elles rapportent chaque heure de jeu.', next: 'Suivant' },
  { ch: 10, h: 'Dépenser', t: () => 'Dans le téléphone : Armes (armurerie et munitions), Garage et concessions (voitures et motos, peinture), Équipement (gilet, lampe, tenues). Dans l’Empire : de nouveaux pouvoirs (régénération, ralenti, tornade, météore, grappin, filet, rage) contre de l’argent ou des points de mission.', next: 'Suivant' },
  { ch: 10, h: 'Ton rang', t: () => 'Plus tu réussis, plus tu montes : Inconnu, Associé, Initié, Soldat, Homme de confiance, Lieutenant, Capitaine, Consigliere, Parrain, puis Légende du Léman. Chaque promotion débloque des missions et des récompenses.', next: 'Suivant' },
  { ch: 10, h: 'Sauvegarder', t: () => 'La partie s’enregistre toute seule toutes les 30 secondes, et quand tu dors chez toi. Avant une grosse mission, passe quand même par Empire › Sauvegarder. Au lancement, « Continuer » reprend ta partie.', next: 'Suivant' },
  // 12 — la vie à Lausanne
  { ch: 11, h: 'Les missions « ! »', t: () => 'Un « ! » au-dessus d’une personne : elle a une mission de l’HISTOIRE pour toi. Approche et touche ACTION pour lui parler. L’objectif en haut t’indique toujours la prochaine.', next: 'Suivant', init: () => document.body.classList.remove('menu-open') },
  { ch: 11, h: 'Les missions « ? »', t: () => 'Un « ? » au-dessus d’un passant : il a un service à te demander, une mission ANNEXE (un colis, une course, un voyou à calmer…). Ce n’est pas obligatoire, mais ça rapporte de l’argent et de la réputation.', next: 'Suivant' },
  { ch: 11, h: 'Le menu principal', t: () => 'Au lancement, le menu principal : « La Ligne du Léman » suit ton histoire de Lausanne à Villeneuve (Continuer l’histoire), puis les Chapitres, le Monde libre, la Création d’aventure, les Courses, l’Action, la Police, les Mini-jeux et les Super-héros.', next: 'Suivant' },
  { ch: 11, h: 'Chez toi', t: () => 'Ton appartement est à la Rue du Petit-Chêne, au-dessus de la gare. Tu peux y dormir (le temps passe et la partie est sauvegardée), te changer et retrouver Leïla. Le Carnet de Leïla, dans le menu Histoire, résume les 4 chapitres du lac.', next: 'Suivant' },
  { ch: 11, h: 'Pour souffler', t: () => 'Entre deux missions : adopte un chien, mange une glace à Ouchy, prends le m2 ou un bus TL, joue aux mini-jeux et aux défis du menu principal, visite les Mondes bonus, ou revois le film « Lausanne vue du ciel ». Et en cas de doute : Téléphone › Journal de bord.', next: 'Suivant' },
  { ch: 11, h: 'À toi de jouer !', t: () => 'C’est tout ! Suis l’objectif et ton journal de bord, aide les gens qui ont un « ? », et souviens-toi : accroupi derrière un rebord, les balles passent au-dessus. ' + (S.sup && S.sup.tutoPaid ? '' : 'Voici 200 CHF pour bien démarrer. ') + 'Bonne chance, Kaito.', next: 'Terminer', end: true },
];
let spd = 0, lastP = null, spdT = 0;

// fiches à la première ouverture de chaque écran
const SCREENS = [
  { id: 'phone', on: () => vis(el('phone')) && !el('phone').classList.contains('hidden'), h: 'Le Téléphone', t: 'Ici tu gères tout : le Journal de bord te dit quoi faire ensuite, Messages pour les contrats, GPS pour viser un lieu, Garage pour tes voitures, Équipement pour ce que tu portes, Armes pour t’équiper. Ferme-le avec le bouton du bas.' },
  { id: 'bigmap', on: () => !el('bigmap').classList.contains('hidden'), h: 'La grande Carte', t: 'Glisse pour te déplacer, + et − pour zoomer. Touche un endroit pour poser un repère : le GPS trace la route. « Moi » recentre sur toi, « Effacer » retire le repère.' },
  { id: 'pause', on: () => !el('pause').classList.contains('hidden'), h: 'L’Empire (pause)', t: 'Ton rang, ton argent, tes compétences et ta carrière. Pense à SAUVEGARDER. Tu peux aussi changer la météo ou l’heure, relire le Guide des boutons et refaire le grand tutoriel.' },
  { id: 'tmenu', on: () => el('tmenu') && !el('tmenu').classList.contains('hidden'), h: 'Liste des choix', t: 'Touche un choix pour le lancer ou pour en faire ton action par défaut. Les cases grisées marquées « Magasin » s’achètent dans Empire › Pouvoirs.' },
  { id: 'train', on: () => el('train') && vis(el('train')) && !el('train').classList.contains('hidden'), h: 'Le train', t: 'Choisis ta destination : le billet est débité de ton argent et tu arrives à la gare de la ville. Pour revenir, reprends le train au quai.' },
  { id: 'story', on: () => el('story') && !el('story').classList.contains('hidden') && vis(el('story')), h: 'Le Mode Histoire', t: 'Lis l’intrigue, puis choisis une ville. Dans la ville : choisis ton parrain, regarde le journal des missions et lance la suivante.' },
];

const indoor = () => { try { if (A.inside()) return true; const c = trCur(); return !!(c && c.id === 'appart'); } catch (e) { return false; } };
function angle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

// ------------------------------------------------------------------ l'exercice de couverture : un muret et deux tireurs
function clearDir(p, ux, uz, len) { for (let d = 2; d <= len; d += 1.5) if (solidAt(p.x + ux * d, p.z + uz * d, p.y + 1)) return false; return true; }
function drillSetup() {
  drillClean(true); const p = A.pl;
  let ux = 0, uz = 1;
  if (opts.ctx === 'ouchy') { const l = Math.hypot(14, -10); ux = 14 / l; uz = -10 / l; } // vers le quai, là où arrivent les hommes du Velvet
  else { let best = null; for (let a = 0; a < 16; a++) { const ang = a / 16 * Math.PI * 2, x = Math.sin(ang), z = Math.cos(ang); if (!clearDir(p, x, z, 20)) continue; const g = groundAt(p.x + x * 17, p.z + z * 17, p.y + 3); const dy = Math.abs(g - p.y); if (!best || dy < best.dy) best = { x, z, dy }; } if (best) { ux = best.x; uz = best.z; } }
  const rot = Math.atan2(ux, uz), wx = p.x + ux * 3.2, wz = p.z + uz * 3.2, wy = opts.ctx === 'ouchy' ? p.y : groundAt(wx, wz, p.y + 2);
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xb9ab90, roughness: .92 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(3, .95, .5), m); b.position.y = .475; b.castShadow = b.receiveShadow = true; g.add(b);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(3.12, .1, .62), new THREE.MeshStandardMaterial({ color: 0xd9d0bf, roughness: .8 })); cap.position.y = 1; g.add(cap);
  for (const sx of [-1, 1]) { const pt = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), new THREE.MeshStandardMaterial({ color: 0x6a5a3a, roughness: .9 })); pt.position.set(sx * 1.85, .25, 0); g.add(pt); const fl = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), new THREE.MeshStandardMaterial({ color: sx > 0 ? 0xd84a6a : 0xe8b030, roughness: .7 })); fl.position.set(sx * 1.85, .62, 0); g.add(fl); }
  g.position.set(wx, wy, wz); g.rotation.y = rot; scene.add(g);
  // le cercle doré : là où se cacher (du côté du joueur)
  const sx = wx - ux * .85, sz = wz - uz * .85;
  const rg = new THREE.Mesh(new THREE.RingGeometry(.45, .62, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide }));
  rg.position.set(sx, wy + .06, sz); scene.add(rg);
  const box = COVER.add({ x: wx, z: wz, y: wy, h: 1.05, hw: 1.6, hd: .3, rot });
  drill = { g, rg, box, ux, uz, wx, wz, wy, rot, foes: [], fire: false };
}
function behindWall() {
  if (!drill) return false; const p = A.pl, dx = p.x - drill.wx, dz = p.z - drill.wz;
  const along = dx * drill.ux + dz * drill.uz, side = dx * drill.uz - dz * drill.ux; // along < 0 : côté joueur
  return along < -.2 && along > -2.2 && Math.abs(side) < 1.9;
}
const FOE_LOOK = [{ skin: 0, hair: 1, hairCol: 0, beard: 0, build: 2, outfit: 5, shoes: 1, watch: true, chain: false, body: 0, hat: 0, glasses: 1, face: false },
  { skin: 3, hair: 3, hairCol: 0, beard: 1, build: 2, outfit: 5, shoes: 1, watch: false, chain: true, body: 0, hat: 0, glasses: 0, face: false }];
function drillFire() {
  if (!drill || drill.foes.length) return;
  const d = drill, col = opts.ctx === 'ouchy' ? 0x8a3ac0 : 0xe86a2a;
  for (let k = 0; k < 2; k++) {
    const side = k ? 2.6 : -2.6, dist = 15 + k * 2.5;
    const x = d.wx + d.ux * dist + d.uz * side, z = d.wz + d.uz * dist - d.ux * side;
    const y = opts.ctx === 'ouchy' ? d.wy : groundAt(x, z, d.wy + 3);
    const h = makeHostile(x, y, z, col, { gang: 'tuto', hp: 55, look: FOE_LOOK[k], calm: () => !drill || !drill.fire, onKill: () => { A.toast(opts.ctx === 'ouchy' ? '🎯 Guetteur du Velvet à terre' : '🎯 Tireur d’entraînement touché'); } });
    h.alert = true; h.fireT = 1 + k * .6; h.hm.g.rotation.y = Math.atan2(A.pl.x - x, A.pl.z - z); d.foes.push(h);
  }
  d.fire = true; d.w0 = WANTED.level;
  try { A.setYaw(Math.atan2(-d.ux, -d.uz)); } catch (e) {} // regarder vers les tireurs, par-dessus le muret
}
// pour riposter de loin il faut une arme à feu : on sort le pistolet (et on garantit des balles)
function armUp() {
  const w = weapState(); if (!w.owned.includes('vipere')) w.owned.push('vipere');
  w.mag = w.mag || {}; w.ammo = w.ammo || {};
  if (curWeapon().melee) { const g = owned().find(k => k !== 'matraque') || 'vipere'; if ((w.mag[g] || 0) + (w.ammo[g] || 0) < 8) { w.mag[g] = Math.max(w.mag[g] || 0, 12); w.ammo[g] = Math.max(w.ammo[g] || 0, 24); } selectWeapon(g); A.toast('🔫 Kaito sort son pistolet : les poings ne portent pas jusque-là'); }
  else { const c = w.cur; if ((w.mag[c] || 0) + (w.ammo[c] || 0) < 6) { w.ammo[c] = (w.ammo[c] || 0) + 24; } }
}
function drillClean(all) {
  if (!drill) return; const d = drill;
  if (d.foes.length && WANTED.level > (d.w0 || 0)) { clearWanted(); A.toast('La Garde ne s’en mêle pas : c’était de la légitime défense'); } // l'exercice ne donne pas d'étoiles
  for (const h of d.foes) removeHostile(h); d.foes = []; d.fire = false;
  if (d.rg) { scene.remove(d.rg); d.rg = null; }
  if (all) { scene.remove(d.g); COVER.remove(d.box); drill = null; }
}
// le muret est solide : on repousse le joueur hors de la boîte
function drillTick() {
  if (!drill) return; const p = A.pl, d = drill;
  if (d.rg) d.rg.material.opacity = .55 + Math.sin(performance.now() / 180) * .35;
  if (d.fire && S.hp < 35) S.hp = 35; // l'exercice ne te met jamais K.-O.
  if (Math.abs(p.y - d.wy) > 1.2) return;
  const dx = p.x - d.wx, dz = p.z - d.wz, c = Math.cos(d.rot), s = Math.sin(d.rot), lx = dx * c - dz * s, lz = dx * s + dz * c;
  const hw = 1.5 + .3, hd = .25 + .3;
  if (Math.abs(lx) < hw && Math.abs(lz) < hd) { const nz = lz < 0 ? -hd : hd; p.x = d.wx + lx * c + nz * s; p.z = d.wz - lx * s + nz * c; }
}

// ------------------------------------------------------------------ la carte du tutoriel
function build() {
  if (card) return;
  const st = document.createElement('style');
  st.textContent = `#tuto{position:fixed;z-index:44;left:50%;top:calc(56px + env(safe-area-inset-top));transform:translateX(-50%);width:min(440px,60vw);background:rgba(12,10,6,.95);border:1px solid #ffd36a;border-radius:14px;padding:7px 12px 8px;color:#f4efe4;font-family:var(--body,system-ui);box-shadow:0 10px 40px #000a;pointer-events:auto;touch-action:manipulation}
#tuto.hidden,#tu-help.hidden,#tu-gl.hidden{display:none}
#tuto .tu-top{display:flex;align-items:center;gap:6px;font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:#8ac8ff;font-weight:800;white-space:nowrap;overflow:hidden}#tuto .tu-top span{margin-left:auto;color:#b8b0a0;letter-spacing:.04em;font-weight:600;text-transform:none}
#tuto .tu-h{font-weight:800;color:#ffd36a;font-size:15.5px;margin-top:2px}
#tuto p{margin:3px 0 5px;font-size:13px;line-height:1.32}#tuto .tu-k{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 5px}#tuto .tu-k b{font-size:11px;font-weight:700;background:#ffffff14;border:1px solid #ffffff2a;border-radius:6px;padding:2px 7px;color:#fff}#tuto .tu-k b em{font-style:normal;color:#b8b0a0;font-weight:600;margin-right:4px}
#tuto .tu-b{display:flex;gap:7px;justify-content:flex-end;align-items:center}
#tuto button,#tu-help button,#tu-gl button{font-family:inherit;font-weight:700;border-radius:9px;padding:6px 12px;font-size:13px;border:1px solid #ffffff33;background:#ffffff10;color:#fff;position:relative;overflow:hidden}
#tuto .tu-go,#tu-help .tu-go,#tu-gl .tu-go{background:#ffd36a;color:#1a1200;border:0}#tuto .tu-go.lock{background:#5a4c2a;color:#1a1200}#tuto .tu-go i{position:absolute;left:0;top:0;bottom:0;background:#ffd36a;z-index:0}#tuto .tu-go s{position:relative;z-index:1;text-decoration:none}
#tuto .tu-skip{font-size:11.5px!important;opacity:.8}
#tuto .tu-do{font-size:12px;color:#7ad86a;font-weight:700;margin-right:auto}#tuto .tu-bar{display:flex;gap:2px;margin-top:6px}#tuto .tu-bar i{flex:1;height:3px;background:#ffffff1a;border-radius:2px}#tuto .tu-bar i.d{background:#ffd36a}#tuto .tu-bar i.c{background:#ffd36a88}
#tu-ring{position:fixed;z-index:43;pointer-events:none;border:3px solid #ffd36a;border-radius:16px;box-shadow:0 0 0 4px #ffd36a55,0 0 24px #ffd36a;animation:tuPulse 1s ease-in-out infinite}#tu-ring.hidden{display:none}
body.pow-open #tuto,body.menu-open #tuto{left:8px;transform:none;top:auto;bottom:calc(8px + env(safe-area-inset-bottom));width:min(340px,46vw)}
#tuto.side{left:calc(8px + env(safe-area-inset-left));transform:none;top:calc(136px + env(safe-area-inset-top));width:min(310px,40vw)}#tuto.side p{font-size:12px}
#tu-chap{position:fixed;inset:0;z-index:45;display:flex;align-items:center;justify-content:center;flex-direction:column;pointer-events:none;opacity:0;transition:opacity .5s;text-shadow:0 2px 14px #000;font-family:var(--body,system-ui)}#tu-chap.on{opacity:1}#tu-chap small{letter-spacing:.3em;color:#8ac8ff;font-size:12px;font-weight:800}#tu-chap b{font-size:clamp(26px,6vw,44px);color:#ffd36a;font-family:var(--serif,serif)}
#tu-help{position:fixed;z-index:62;left:calc(10px + env(safe-area-inset-left));bottom:calc(10px + env(safe-area-inset-bottom));width:min(330px,46vw);background:rgba(12,10,6,.95);border:1px solid #6ad0ff;border-radius:12px;padding:8px 11px;color:#eef6fb;font-family:var(--body,system-ui);box-shadow:0 8px 30px #000b}
#tu-help b{color:#8fdcff;font-size:14px}#tu-help p{margin:3px 0 6px;font-size:12.5px;line-height:1.3}#tu-help div{display:flex;justify-content:flex-end;gap:6px}
#tu-gl{position:fixed;inset:0;z-index:64;background:#05070a;color:#f4efe4;font-family:var(--body,system-ui);display:flex;flex-direction:column;padding:calc(10px + env(safe-area-inset-top)) calc(14px + env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left))}
#tu-gl header{display:flex;align-items:center;gap:8px;margin-bottom:6px}#tu-gl header b{color:#ffd36a;font-size:18px;margin-right:auto}
#tu-gl .gl{overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px;padding-bottom:10px}
#tu-gl .gl section{background:#ffffff0c;border:1px solid #ffffff1c;border-radius:10px;padding:7px 10px}#tu-gl .gl h4{margin:0 0 3px;color:#ffd36a;font-size:13.5px}#tu-gl .gl p{margin:0;font-size:12.5px;line-height:1.3;color:#e8e2d6}
#tu-gl .gl h3{grid-column:1/-1;margin:6px 0 0;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#9aa4ad}
@keyframes tuPulse{50%{transform:scale(1.08);opacity:.75}}
@media (max-height:420px){#tuto{top:calc(40px + env(safe-area-inset-top));width:min(420px,56vw);padding:5px 10px 6px}#tuto p{font-size:12px;margin:2px 0 4px;line-height:1.25}#tuto .tu-h{font-size:14px}#tuto button{padding:5px 10px;font-size:12px}#tuto .tu-k b{font-size:10.5px;padding:1px 6px}#tuto .tu-k{margin-bottom:3px}#tu-help p{font-size:12px}}
@media (max-height:420px){#tuto.side{top:calc(132px + env(safe-area-inset-top));width:min(300px,39vw)}}
body.phoneon #tuto{left:6px;transform:none;top:auto;bottom:calc(8px + env(safe-area-inset-bottom));width:min(250px,27vw)}
@media (orientation:portrait){#tuto{width:min(440px,94vw);top:calc(64px + env(safe-area-inset-top))}body.pow-open #tuto,body.menu-open #tuto{width:min(420px,94vw)}body.phoneon #tuto{left:50%;transform:translateX(-50%);top:calc(4px + env(safe-area-inset-top));bottom:auto;width:94vw}}`;
  document.head.appendChild(st);
  card = document.createElement('div'); card.id = 'tuto'; card.className = 'hidden'; document.body.appendChild(card);
  ring = document.createElement('div'); ring.id = 'tu-ring'; ring.className = 'hidden'; document.body.appendChild(ring);
  help = document.createElement('div'); help.id = 'tu-help'; help.className = 'hidden'; document.body.appendChild(help);
  gl = document.createElement('div'); gl.id = 'tu-gl'; gl.className = 'hidden'; document.body.appendChild(gl);
  for (const n of [card, help, gl]) ['pointerdown', 'pointerup', 'touchstart', 'click', 'keydown'].forEach(ev => n.addEventListener(ev, e => e.stopPropagation()));
}
const txt = v => typeof v === 'function' ? v() : v;
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
let chapShown = -1;
function chapterCard(n) {
  const c = document.createElement('div'); c.id = 'tu-chap'; c.innerHTML = `<small>CHAPITRE ${n + 1} / ${CH.length}</small><b>${CH[n]}</b>`; document.body.appendChild(c);
  requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('on'))); setTimeout(() => { c.classList.remove('on'); setTimeout(() => c.remove(), 600); }, 1500);
}
function show() {
  const s = STEPS[i]; if (!s) return finish();
  ref = null; wait = s.wait || 0; s.init && s.init(); stuckT = 0;
  if (s.skipIf && s.skipIf()) { i++; return show(); }
  t0 = performance.now();
  if (s.ch !== chapShown) { chapShown = s.ch; if (i > 0) chapterCard(s.ch); }
  const words = txt(s.t).split(/\s+/).length; lockT = lockFull = s.next && !s.end ? Math.min(7, 1.6 + words * .12) : 0; // le temps de lire
  const bars = CH.map((_, k) => `<i class="${k < s.ch ? 'd' : k === s.ch ? 'c' : ''}"></i>`).join('');
  const keys = s.keys ? `<div class="tu-k">${T() ? `<b><em>Bouton</em>${s.keys.tel}</b>` : `<b><em>Clavier</em>${s.keys.pc}</b><b><em>Tactile</em>${s.keys.tel}</b>`}</div>` : '';
  card.innerHTML = `<div class="tu-top">🎓 ${opts.ctx === 'ouchy' ? 'Leïla te guide · ' : ''}Chap. ${s.ch + 1}/${CH.length} · ${CH[s.ch]}<span class="tu-clk">⏱ ${mmss((performance.now() - startAt) / 1000)}</span></div><div class="tu-h">${txt(s.h)}</div><p>${txt(s.t)}</p>${keys}<div class="tu-b">${s.done ? '<span class="tu-do">À toi !</span>' : ''}${i > 0 && !s.done ? '<button type="button" class="tu-back">‹</button>' : ''}<button type="button" class="tu-skip">Passer le tutoriel</button>${s.next ? `<button type="button" class="tu-go${lockT ? ' lock' : ''}"><i style="width:0"></i><s>${s.next}</s></button>` : (s.done ? '<button type="button" class="tu-go tu-sk1" style="display:none"><s>Étape suivante</s></button>' : '')}</div><div class="tu-bar">${bars}</div>`;
  card.querySelector('.tu-skip').onclick = () => askSkip();
  const bk = card.querySelector('.tu-back'); if (bk) bk.onclick = () => { let j = i - 1; while (j > 0 && STEPS[j].done) j--; i = Math.max(0, j); show(); };
  const go = card.querySelector('.tu-go'); if (go && !go.classList.contains('tu-sk1')) go.onclick = () => { if (lockT > 0) return; step(); };
  card.classList.toggle('side', !!s.side); card.classList.remove('hidden');
}
function askSkip() {
  const b = card.querySelector('.tu-b'); if (!b || b.dataset.ask) return; b.dataset.ask = 1;
  b.innerHTML = '<span class="tu-do" style="color:#ffb0a0">Passer tout le tutoriel ?</span><button type="button" class="tu-no">Non, continuer</button><button type="button" class="tu-go tu-yes"><s>Oui, passer</s></button>';
  b.querySelector('.tu-no').onclick = () => show(); b.querySelector('.tu-yes').onclick = () => finish(true);
}
function step() { const s = STEPS[i]; if (s && s.end) return finish(); i++; show(); }
function finish(skipped) {
  on = false; card.classList.add('hidden'); ring.classList.add('hidden'); document.body.classList.remove('pow-open', 'menu-open');
  drillClean(true);
  ls(KEY, skipped ? 'passé' : '1'); ls(OLD2, '1'); ls(OLD, '1');
  if (!skipped && !(S.sup && S.sup.tutoPaid)) { addMoney(200, 'Grand tutoriel terminé'); if (S.sup) S.sup.tutoPaid = true; A.toast('🎓 Grand tutoriel terminé en ' + mmss((performance.now() - startAt) / 1000) + ' · +200 CHF'); }
  else if (skipped) A.toast('Tutoriel passé · tu peux le refaire : MENU › Empire › Refaire le tutoriel');
  const cb = opts.onDone; opts = {}; if (cb) setTimeout(() => cb(!!skipped), 400);
}
// o : { ctx: 'ouchy' | 'libre', onDone(skipped) }
export function startTuto(o = {}) {
  build(); gl.classList.add('hidden'); help.classList.add('hidden');
  if (on) drillClean(true);
  opts = o || {}; on = true; i = 0; chapShown = -1; startAt = performance.now(); ls(HELP, '1');
  if (A.pl.car) A.toast('Sors de la voiture pour suivre le tutoriel (ACTION à l’arrêt)');
  show();
}
export const tutoActive = () => on;

// Guide des boutons : tout sur une page, à relire à tout moment
function glossary() {
  build();
  const sec = (h, t) => `<section><h4>${h}</h4><p>${t}</p></section>`;
  const blocks = CH.map((c, n) => `<h3>${n + 1}. ${c}</h3>` + STEPS.filter(s => s.ch === n && !s.end && s !== STEPS[0]).map(s => sec(txt(s.h), txt(s.t))).join('')).join('');
  gl.innerHTML = `<header><b>📘 Guide des boutons</b><button type="button" class="tu-go" id="gl-run">Refaire le grand tutoriel</button><button type="button" id="gl-x">Fermer</button></header><div class="gl">
${blocks}<h3>Les écrans</h3>${SCREENS.map(s => sec(s.h, s.t)).join('')}
<h3>Raccourcis clavier</h3>${sec('Sur ordinateur', 'ZQSD/WASD bouger · Maj sprint · Espace saut · C accroupi (près d’un mur : à couvert) · F voiture · E action · L phares · V vue · M carte · Tab téléphone · Échap Empire · X ou 1-5 armes · R recharger · Entrée barre des pouvoirs · H Super ON/OFF · B vol · J laser · K glace · N onde · U dash.')}</div>`;
  gl.querySelector('#gl-x').onclick = () => gl.classList.add('hidden');
  gl.querySelector('#gl-run').onclick = () => { gl.classList.add('hidden'); const r = el('btn-resume'); if (r && S.state !== 'play') r.click(); setTimeout(() => startTuto({ ctx: 'libre' }), 250); };
  gl.classList.remove('hidden');
}
export const openGuide = glossary;

let hq = null;
function helpTick() {
  if (on || !gl.classList.contains('hidden')) return;
  if (ls(HELP) !== '1') return;
  if (hq) { if (!hq.on()) { help.classList.add('hidden'); hq = null; } return; }
  for (const s of SCREENS) {
    if (ls('lzs-help-' + s.id) || !s.on()) continue;
    hq = s; ls('lzs-help-' + s.id, '1');
    help.innerHTML = `<b>ℹ️ ${s.h}</b><p>${s.t}</p><div><button type="button" class="tu-go">Compris</button></div>`;
    help.querySelector('.tu-go').onclick = () => help.classList.add('hidden');
    help.classList.remove('hidden'); return;
  }
}
// joueur qui a déjà vu un ancien guide (ou une partie en cours) : on lui propose une fois le grand tutoriel
function offer() {
  build();
  help.innerHTML = `<b>🎓 Nouveau : le grand tutoriel</b><p>Environ 4 minutes pour tout savoir : s’accroupir et se mettre à couvert derrière un rebord pendant les fusillades, les armes, les pouvoirs, les voitures, la carte, les missions « ! » et « ? »…</p><div><button type="button" class="gl-no">Plus tard</button><button type="button" class="tu-go">Commencer</button></div>`;
  help.querySelector('.gl-no').onclick = () => { help.classList.add('hidden'); ls(KEY, 'plus-tard'); A.toast('Le tutoriel reste dans MENU › Empire › Refaire le tutoriel'); };
  help.querySelector('.tu-go').onclick = () => { help.classList.add('hidden'); startTuto({ ctx: 'libre' }); };
  help.classList.remove('hidden');
}
// lancer depuis le menu principal : on entre en jeu d'abord (nouvelle partie : le tutoriel se joue à Ouchy avec Leïla)
function fromHub() {
  const H = window.__HUB; try { H && H.close && H.close(); } catch (e) {}
  if (S.state === 'play') return setTimeout(() => startTuto({ ctx: 'libre' }), 300);
  const t = el('title'); if (t) t.classList.add('hidden');
  if (load()) { el('btn-continue').click(); let n = 0; const w = setInterval(() => { if (S.state === 'play' && !body('prologue') && !A.dialogOpen()) { clearInterval(w); setTimeout(() => startTuto({ ctx: 'libre' }), 900); } if (++n > 120) clearInterval(w); }, 300); return; }
  try { localStorage.removeItem(KEY); } catch (e) {}
  el('btn-new').click(); el('btn-edgo').click();
}
function hubCard() {
  try { const H = window.__HUB; if (!H || !H.MODES || hubCard.done) return; const row = H.MODES.libre; if (!row) return; hubCard.done = true;
    if (!row.some(c => c.id === 'tuto')) row.unshift({ id: 'tuto', ico: '🎓', name: 'Grand tutoriel', d: 'Tous les boutons et tout le jeu en 4 minutes : couverture, armes, pouvoirs, voitures, carte, missions.', run: fromHub });
  } catch (e) {}
}

export function initTuto(api) {
  A = api; build();
  // pendant le tutoriel, les événements aléatoires (rival, fourgon, appels…) attendent
  try { const bu = api.busyUI, b2 = api.busy; if (bu) api.busyUI = () => bu() || on; if (b2) api.busy = () => b2() || on; } catch (e) {}
  try { initCouvert(api); } catch (e) { console.warn('couvert', e); }
  try { initJournal(api); } catch (e) { console.warn('journal', e); }
  try { initFilm(); } catch (e) { console.warn('film', e); }
  setInterval(() => { if (on && S.state !== 'play') { card.classList.add('hidden'); ring.classList.add('hidden'); } helpTick(); }, 250);
  // l'encadré de l'arme devient un bouton (tactile) : arme suivante
  try { const w = el('weap'); if (w) { w.style.pointerEvents = 'auto'; w.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (S.state === 'play') cycleWeapon(1); }); } } catch (e) {}
  // relancer : boutons dans l'écran Empire (pause)
  try {
    const r = el('btn-resume');
    if (r && r.parentNode) {
      const g = document.createElement('button'); g.className = 'btn small'; g.type = 'button'; g.id = 'btn-guide'; g.textContent = '📘 Guide des boutons';
      const b = document.createElement('button'); b.className = 'btn small'; b.type = 'button'; b.id = 'btn-tuto'; b.textContent = '🎓 Refaire le tutoriel';
      const f = document.createElement('button'); f.className = 'btn small'; f.type = 'button'; f.id = 'btn-film'; f.textContent = '🎬 Lausanne vue du ciel';
      r.parentNode.insertBefore(f, r.nextSibling);
      r.parentNode.insertBefore(b, r.nextSibling); r.parentNode.insertBefore(g, r.nextSibling);
      f.onclick = () => playFilm();
      g.onclick = () => glossary();
      b.onclick = () => { r.click(); setTimeout(() => startTuto({ ctx: 'libre' }), 250); };
    }
  } catch (e) {}
  hubCard(); setTimeout(hubCard, 1500); setTimeout(hubCard, 5000);
}
let auto = 0, offered = false;
// nouvelle partie : c'est l'arrivée à Ouchy (arrivee.js) qui lance le tutoriel, on ne propose rien avant
const arrivalPending = () => { const a = window.__ARR; if (a && a.run) return true; const s = S.sup && S.sup.arr; const met = S.sup && S.sup.appart && S.sup.appart.met; return !(s && s.done && s.done.includes(1)) && !met; };
export function tutoTick(dt) {
  if (!A || !card) return;
  if (!on) {
    if (S.state !== 'play' || body('prologue') || (el('story') && vis(el('story')))) { auto = 0; return; }
    if (ls(KEY) || offered || arrivalPending()) return;
    auto += dt; if (auto < 6 || A.dialogOpen() || A.busyUI() || A.pl.car) return;
    offered = true; offer(); return;
  }
  // vitesse au sol (étape Sprinter)
  spdT += dt; if (spdT > .5) { if (lastP && !A.pl.car && !A.pl.fly) spd = Math.max(spd * .5, Math.hypot(A.pl.x - lastP.x, A.pl.z - lastP.z) / spdT); lastP = { x: A.pl.x, z: A.pl.z }; spdT = 0; }
  drillTick();
  // pendant un dialogue, une cinématique ou un menu : on cache la carte
  const hide = S.state !== 'play' || A.dialogOpen() || body('prologue') || (body('phoneon') && !(STEPS[i] && STEPS[i].phone));
  card.classList.toggle('hidden', hide); if (hide && lockT > 0) t0 += dt * 1000;
  const clk = card.querySelector('.tu-clk'); if (clk) clk.textContent = '⏱ ' + mmss((performance.now() - startAt) / 1000);
  const s = STEPS[i]; if (!s) return;
  if (lockT > 0 && !hide) { lockT = Math.max(0, lockFull - (performance.now() - t0) / 1000); const go = card.querySelector('.tu-go'); if (go && !go.classList.contains('tu-yes')) { const f = go.querySelector('i'); if (f) f.style.width = Math.min(100, (1 - Math.max(0, lockT) / lockFull) * 100) + '%'; if (lockT <= 0) go.classList.remove('lock'); } }
  const tg = !hide && s.target && s.target();
  if (tg && vis(tg)) { const r = tg.getBoundingClientRect(), m = 6; Object.assign(ring.style, { left: r.left - m + 'px', top: r.top - m + 'px', width: r.width + m * 2 + 'px', height: r.height + m * 2 + 'px', borderRadius: getComputedStyle(tg).borderRadius }); ring.classList.remove('hidden'); }
  else ring.classList.add('hidden');
  // étape pratique : après 15 s, on propose de passer l'étape (si on bloque)
  if (s.done && !hide) { stuckT += dt; if (stuckT > 15) { const b = card.querySelector('.tu-sk1'); if (b && b.style.display === 'none') { b.style.display = ''; b.onclick = () => { if (drill && drill.foes.length) drill.foes.forEach(h => { if (!h.dead) { h.dead = true; h.hm.g.visible = false; } }); step(); }; } } }
  if (!hide && s.done && performance.now() - t0 > 600 && s.done()) { if (wait > 0) { wait -= dt; return; } const d = card.querySelector('.tu-do'); if (d) d.textContent = '✔ Bravo !'; i++; setTimeout(show, 700); t0 = performance.now() + 1e9; }
}
export const TUTO_DBG = { get i() { return i; }, set i(v) { i = v; show(); }, get on() { return on; }, get n() { return STEPS.length; }, get drill() { return drill; }, STEPS, CH, startTuto, step, glossary, finish, fromHub, offer };
window.__TUTO = TUTO_DBG;
