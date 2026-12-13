// v60 : la vie des villes. Des habitués avec des horaires (ils ne sont là qu'à certaines heures), qui reconnaissent Kaito,
// se citent entre eux et réagissent à la Garde, aux événements et à l'avancée de l'histoire. Des groupes d'ambiance par
// quartier (Flon la nuit, apéro aux Arches, touristes à la Cité, navetteurs à la gare, concert à Montreux).
// Les tableaux d'horaires de Montreux (scène et débarcadère) suivent l'heure du jeu. App « Rendez-vous » dans LEMAN-OS.
// Budget : au plus MAXV humains affichés, rien n'est construit tant qu'on n'est pas à moins de NEAR m.
import { THREE, scene } from './core.js';
import { S, addMoney } from './game.js';
import { ENV } from './env.js';
import { WANTED } from './wanted.js';
import { eventText } from './events.js';
import { groundAt, terrainH, solidAt } from './world.js';
import { makeHuman, animate } from './human.js';
import { trCur, dryIn, SCENE_MAP } from './trains.js';

let A = null;
const NEAR = 95, ANIM = 55, MAXV = 18;
const st = () => { const s = (S.sup ??= {}); const v = (s.vv ??= { met: {}, rdv: null, day: 0, lastH: null, done: {} }); v.met ??= {}; v.done ??= {}; return v; };
const LK = o => Object.assign({ skin: 1, hair: 0, hairCol: 0, beard: 0, build: 1, outfit: 0, shoes: 0, watch: false, chain: false, body: 0, hat: 0, glasses: 0, face: true }, o);
const inH = (h, [a, b]) => a <= b ? h >= a && h < b : h >= a || h < b;
const hh = h => { const H = Math.floor(h), m = Math.round((h % 1) * 60); return H + ' h' + (m ? ' ' + String(m).padStart(2, '0') : ''); };
const CITY = { lausanne: 'Lausanne', cff: 'Lausanne-Gare', ouchy: 'Ouchy', vevey: 'Vevey', montreux: 'Montreux', villeneuve: 'Villeneuve' };

// ------------------------------------------------------------------ habitués
// at : [x,z] (Lausanne) ou {lm:'clé du repère', d:[dx,dz]} (villes de la Riviera, gare, Ouchy) ; h : [début, fin[ en heures
const HAB = [
  { id: 'guet', city: 'lausanne', name: 'Renato', role: 'le guet de la Cathédrale', look: LK({ outfit: 2, hat: 1, beard: 2, hairCol: 4, build: 2 }), at: [172, -102], h: [22, 2], anim: 'idle',
    intro: 'Bonsoir. Je suis le guet. Depuis le Moyen Âge, quelqu’un crie l’heure depuis le clocher, de 22 heures à 2 heures. Ce soir, c’est moi.',
    lines: ['« C’est le guet ! Il a sonné l’heure ! » Tu vois, ça porte jusqu’à la Riponne.', 'Il y a 153 marches jusqu’à ma loge. Toi, tu montes en volant, je suppose.', 'Les nuits d’orage, la cloche vibre toute seule. On dit que c’est l’Éclat.'],
    act: { txt: 'Écouter l’histoire du guet', run: () => 'Le guet raconte les incendies du vieux Lausanne : c’est pour ça qu’on veillait la ville toute la nuit. Tu repars avec l’impression de connaître un secret.' } },
  { id: 'margaux', city: 'lausanne', name: 'Margaux', role: 'guide de la Cité', look: LK({ body: 1, outfit: 6, hair: 4, hairCol: 2, glasses: 1 }), at: [160, -92], h: [9, 18], anim: 'talk',
    intro: 'Bonjour ! Margaux, guide. Je fais visiter la Cité aux groupes : Cathédrale, escaliers du Marché, Château Saint-Maire.',
    lines: ['Mon groupe de Zurich voulait voir « le super-héros ». Je leur ai dit que tu étais en pause.', 'Les escaliers du Marché sont couverts depuis le XVIIe siècle. Pratique quand il pleut.', 'Si tu passes après 22 heures, Renato crie l’heure au clocher. Ne le rate pas.'],
    act: { txt: 'Visite guidée express', run: () => { const v = st(); const first = !v.done.margaux; v.done.margaux = 1; if (first) addMoney(40, 'Pourboire inversé de Margaux'); return 'Cinq minutes de Cité au pas de course : la rosace, le portail peint, la vue sur le lac.' + (first ? ' Margaux te glisse 40 CHF « pour la photo avec le groupe ».' : ''); } } },
  { id: 'nala', city: 'lausanne', name: 'DJ Nala', role: 'DJ du Flon', look: LK({ body: 1, outfit: 11, hair: 6, hairCol: 7, chain: true }), at: [-190, 112], h: [21, 4], anim: 'dance',
    intro: 'Hé ! Nala. Je mixe sous les passerelles le week-end… et tous les autres soirs aussi.',
    lines: ['Le Flon la nuit, c’est une autre ville. Les familles y font leurs affaires, nous on y danse.', 'Si la Garde débarque, je baisse le son. Toi, essaie de ne pas atterrir sur les platines.', 'Sami ferme son camion à 23 heures. Après, c’est la faim jusqu’au matin.'],
    act: { txt: 'Demander un morceau', run: () => { S.stamina = 100; return 'Nala lance ton morceau. Les gens lèvent les bras. Endurance au maximum.'; } } },
  { id: 'sami', city: 'lausanne', name: 'Sami', role: 'camion-restaurant du Flon', look: LK({ outfit: 4, beard: 1, hair: 1, skin: 3 }), at: [-176, 128], h: [11, 23], anim: 'idle',
    intro: 'Salut ! Sami. Mon camion fait les meilleurs falafels entre le Flon et Ouchy. Bon, il n’y en a qu’un.',
    lines: ['Tu as l’air d’avoir faim. Les gens qui volent ont toujours faim.', 'Nala vient chercher son assiette avant de mixer, vers 21 heures.', 'Hier, quelqu’un m’a payé en jetons du casino. Je les ai mis au mur.'],
    act: { txt: 'Commander un repas · 14 CHF', cost: 14, run: () => { S.hp = Math.min(100, S.hp + 40); return 'Assiette de falafels, sauce blanche. Santé +40.'; } } },
  { id: 'pittet', city: 'lausanne', name: 'Monsieur Dubuis', role: 'habitué des Arches', look: LK({ outfit: 1, hairCol: 5, build: 2, glasses: 1, beard: 3 }), at: [-104, 176], h: [15, 23], anim: 'talk',
    intro: 'Dubuis, ancien conducteur du m2. Je prends l’apéro sous le Grand-Pont depuis que les Arches existent.',
    lines: ['Avant, sous ces arches, il y avait des entrepôts. Maintenant, il y a des terrasses. Le progrès.', 'Un petit blanc ? C’est du Lavaux, pas de la piquette.', 'J’ai vu une silhouette passer sous le pont à toute vitesse, hier. C’était toi ?'],
    act: { txt: 'Trinquer avec lui · 5 CHF', cost: 5, run: () => { S.stamina = Math.min(100, (S.stamina || 0) + 25); return 'Un verre de chasselas à la terrasse des Arches. Endurance +25.'; } } },
  { id: 'bruno', city: 'cff', name: 'Bruno', role: 'agent CFF', look: LK({ outfit: 2, hat: 2, hair: 1, build: 1 }), at: { lm: 'gare', d: [6, 14] }, h: [5, 24], anim: 'idle',
    intro: 'Bonjour, Bruno, agent CFF. Si tu cherches un train, tu es au bon endroit. Si tu cherches à voler au-dessus des voies, non.',
    lines: ['Aux heures de pointe, c’est la cohue sur les quais. Après 9 heures, c’est le calme.', 'Le RE pour Vevey et Montreux part toutes les demi-heures.', 'Un jour je prendrai le train jusqu’à Villeneuve, juste pour voir le bout du lac.'],
    act: { txt: 'Demander les prochains trains', run: () => { const h = ENV.hour, n = (Math.floor(h * 2) + 1) / 2; return 'Prochains départs : RE Vevey–Montreux à ' + hh(n % 24) + ', R Villeneuve à ' + hh((n + .25) % 24) + ', m2 vers le Flon toutes les 6 minutes.'; } } },
  { id: 'favre', city: 'ouchy', name: 'Capitaine Favre', role: 'capitaine du port d’Ouchy', look: LK({ outfit: 1, hat: 1, beard: 2, hairCol: 5, build: 2 }), at: { lm: 'port', d: [0, 0], xz: [-60, -120] }, h: [6, 20], anim: 'idle',
    intro: 'Favre, capitainerie d’Ouchy. Je connais chaque bateau du port, et la moitié des cygnes.',
    lines: ['La bise se lève l’après-midi. Les voiliers rentrent avant 18 heures.', 'Lucie court ici matin et soir. Une vraie horloge.', 'Un type a voulu louer un pédalo pour aller à Évian. Je l’ai arrêté à temps.'],
    act: { txt: 'Demander la météo du lac', run: () => 'Le capitaine regarde le ciel : « ' + (ENV.weather === 'orage' ? 'Coup de vent annoncé, personne ne sort.' : ENV.weather === 'pluie' ? 'Lac agité, reste au port.' : 'Lac calme. Belle journée pour naviguer.') + ' »' } },
  { id: 'lucie', city: 'ouchy', name: 'Lucie', role: 'coureuse des quais', look: LK({ body: 1, outfit: 7, hair: 3, hairCol: 1 }), at: { lm: 'quai', d: [0, 0], xz: [20, -110] }, h: [6, 9], h2: [18, 21], anim: 'idle',
    intro: 'Salut ! Lucie. Dix kilomètres sur les quais, matin et soir. Toi tu fais combien, en volant ?',
    lines: ['Le meilleur moment, c’est le lever du soleil sur les Alpes.', 'Le capitaine Favre me chronomètre depuis la capitainerie.', 'Une fois, j’ai couru à côté d’un cygne en colère. Je ne recommencerai pas.'] },
  { id: 'paul', city: 'vevey', name: 'Paul', role: 'navetteur Vevey', look: LK({ outfit: 1, hair: 2, glasses: 1 }), walk: ['gare', 'quai'], h: [7, 9], h2: [17, 19], anim: 'walk',
    intro: 'Bonjour… Paul. Pardon, je suis pressé : de la gare au lac et retour, tous les jours.',
    lines: ['Rue de la Gare, Grand-Place, et le lac. Douze minutes, pas une de plus.', 'Le marché de la Grand-Place sent les fraises le matin.', 'Le soir, Hugo joue sur le quai. Je ralentis toujours un peu.'] },
  { id: 'chevalley', city: 'vevey', name: 'Madame Chevalley', role: 'maraîchère de la Grand-Place', look: LK({ body: 1, outfit: 5, hair: 2, hairCol: 5, build: 2 }), at: { lm: 'grand_place', d: [10, -6] }, h: [7, 13], anim: 'idle',
    intro: 'Bonjour mon grand ! Chevalley, maraîchère. Fraises, pommes, légumes du Chablais.',
    lines: ['Les fraises viennent de Lavaux, pas d’Espagne, hein.', 'Le samedi, il y a tellement de monde qu’on ne voit plus le lac.', 'Paul passe en courant tous les matins. Un jour il s’arrêtera pour une pomme.'],
    act: { txt: 'Acheter des fruits · 5 CHF', cost: 5, run: () => { S.hp = Math.min(100, S.hp + 15); return 'Un sachet de fraises de Lavaux. Santé +15.'; } } },
  { id: 'hugo', city: 'vevey', name: 'Hugo', role: 'musicien du quai', look: LK({ outfit: 11, hair: 6, hairCol: 2, beard: 1 }), at: { lm: 'quai', d: [-8, 4] }, h: [16, 22], anim: 'idle',
    intro: 'Salut, Hugo. Guitare, voix, et le Léman en fond. Le meilleur studio du monde.',
    lines: ['Je joue en face des Alpes : elles ne critiquent jamais.', 'Si tu me laisses une pièce, je joue ta chanson. Si tu n’en as pas, je la joue quand même.', 'À Montreux, Max programme la scène. Un jour, il m’y laissera monter.'],
    act: { txt: 'Écouter une chanson', run: () => { S.stamina = Math.min(100, (S.stamina || 0) + 20); return 'Hugo joue une ballade sur le lac. Endurance +20.'; } } },
  { id: 'max', city: 'montreux', name: 'Max', role: 'régisseur de la scène', look: LK({ outfit: 11, hat: 2, hair: 1, chain: true }), at: { lm: 'stage', d: [3, 3] }, h: [14, 24], anim: 'phone',
    intro: 'Max, régisseur. Concerts à 18 heures, 20 h 30 et 22 h 30. Entre les deux, je cours partout.',
    lines: () => [showNow() ? 'Le concert a commencé ! Va devant la scène, ça vaut le coup.' : 'Prochain concert à ' + hh(nextShow()) + '. Les balances sont faites.', 'Hugo me harcèle pour jouer ici. Il est bon, mais ne lui dis pas.', 'Claire me prévient quand le dernier bateau arrive : c’est là que la foule débarque.'],
    act: { txt: 'Voir l’horaire de la scène', run: () => 'Scène du marché : ' + SHOWS.map(s => hh(s)).join(' · ') + '. ' + (showNow() ? 'Concert en cours.' : 'Prochain concert : ' + hh(nextShow()) + '.') } },
  { id: 'claire', city: 'montreux', name: 'Claire', role: 'cheffe d’escale CGN', look: LK({ body: 1, outfit: 2, hat: 2, hair: 3, hairCol: 1 }), at: { lm: 'debarcadere', d: [10, -5] }, h: [7, 21], anim: 'idle',
    intro: 'Bonjour ! Claire, CGN. Les bateaux à roues partent d’ici pour Vevey, Lausanne et Villeneuve.',
    lines: () => ['Prochain départ : ' + nextBoat() + '.', 'Le dernier bateau part à 20 h 35. Après, il faut prendre le train.', 'Max veut toujours savoir quand le bateau du soir arrive, pour lancer le concert.'],
    act: { txt: 'Prochain bateau', run: () => 'Débarcadère de Montreux · ' + nextBoat() + '. Horaires affichés sur le tableau.' } },
  { id: 'gilbert', city: 'villeneuve', name: 'Gilbert', role: 'pêcheur du port', look: LK({ outfit: 1, hat: 1, beard: 3, hairCol: 5, build: 2 }), at: { lm: 'port', d: [6, 4] }, h: [5, 11], anim: 'idle',
    intro: 'Gilbert. Pêcheur professionnel, comme mon père. Perche, féra, et parfois une botte.',
    lines: ['À 5 heures, le lac est à moi. À 11 heures, il est aux touristes.', 'Josiane me garde un pain tous les matins. En échange, elle a des filets de perche.', 'Les gars du jass jouent l’après-midi devant l’hôtel de ville. Fredy triche.'],
    act: { txt: 'Acheter des filets de perche · 12 CHF', cost: 12, run: () => { S.hp = Math.min(100, S.hp + 30); return 'Des filets de perche tout frais, poêlés au beurre. Santé +30.'; } } },
  { id: 'josiane', city: 'villeneuve', name: 'Josiane', role: 'boulangère de la Grand-Rue', look: LK({ body: 1, outfit: 5, hair: 2, hairCol: 3, build: 2 }), at: { lm: 'grand_rue', d: [-4, 3] }, h: [6, 18], anim: 'idle',
    intro: 'Bonjour ! Josiane, boulangerie de la Grand-Rue. Le pain sort du four à 6 heures.',
    lines: ['Le bourg est calme, mais tout le monde sait tout. Même pour toi.', 'Gilbert passe chercher son pain après la pêche.', 'Jean-Daniel ouvre sa cave le soir. Son chasselas est meilleur que celui de Lavaux, mais ne le répète pas.'],
    act: { txt: 'Un pain et un café · 6 CHF', cost: 6, run: () => { S.hp = Math.min(100, S.hp + 20); S.stamina = Math.min(100, (S.stamina || 0) + 20); return 'Pain tiède et café serré. Santé +20, endurance +20.'; } } },
  { id: 'fredy', city: 'villeneuve', name: 'Fredy', role: 'joueur de jass', look: LK({ outfit: 1, hat: 2, hairCol: 5, beard: 1, build: 2 }), at: { lm: 'hotel_de_ville', d: [5, -4] }, h: [14, 19], anim: 'talk',
    intro: 'Fredy. On joue au jass ici tous les après-midi. Tu connais le jass ? Non ? Assieds-toi, tu vas perdre.',
    lines: ['Le chibre, c’est comme la vie : il faut savoir quand annoncer.', 'Gilbert dit que je triche. Gilbert ne sait pas compter.', 'Le soir, on finit à la cave de Jean-Daniel.'],
    act: { txt: 'Regarder une partie de jass', run: () => { ENV.hour = (ENV.hour + .5) % 24; return 'Une demi-heure de jass. Fredy gagne, évidemment. Personne ne sait comment.'; } } },
  { id: 'jd', city: 'villeneuve', name: 'Jean-Daniel', role: 'vigneron', look: LK({ outfit: 4, hair: 1, hairCol: 4, beard: 2, build: 2 }), at: { lm: 'grand_rue', d: [18, -6] }, h: [17, 23], anim: 'idle',
    intro: 'Jean-Daniel, vigneron. Mes vignes sont au-dessus du bourg, vers Arvel. Le soir, je fais goûter.',
    lines: ['La vigne, c’est dix mois de travail pour une soirée comme celle-là.', 'Fredy et les joueurs de jass finissent toujours ici.', 'Au bout du lac, les gens se souviennent de tout. Fais attention à ce que tu fais.'],
    act: { txt: 'Goûter le chasselas · 7 CHF', cost: 7, run: () => { S.stamina = Math.min(100, (S.stamina || 0) + 25); return 'Un chasselas de Villeneuve, frais et minéral. Endurance +25.'; } } },
];
// groupes d'ambiance : quelques passants, seulement aux heures du quartier
const CROWDS = [
  { id: 'flon_nuit', city: 'lausanne', at: [-194, 104], h: [21, 4], n: 6, anims: ['dance', 'dance', 'talk', 'phone'], r: 5 },
  { id: 'arches', city: 'lausanne', at: [-110, 172], h: [17, 23], n: 4, anims: ['talk', 'idle'], r: 3.5 },
  { id: 'cite_tour', city: 'lausanne', at: [158, -96], h: [9, 18], n: 4, anims: ['phone', 'idle', 'point_down'], r: 3 },
  { id: 'gare_pointe', city: 'cff', at: { lm: 'gare', d: [0, 20] }, h: [7, 9], h2: [17, 19], n: 6, anims: ['walk', 'phone', 'idle'], r: 6, mill: true },
  { id: 'ouchy_quais', city: 'ouchy', at: { lm: 'quai', xz: [10, -112] }, h: [10, 20], n: 4, anims: ['idle', 'talk', 'phone'], r: 5 },
  { id: 'vevey_marche', city: 'vevey', at: { lm: 'grand_place', d: [16, 2] }, h: [7, 13], n: 5, anims: ['idle', 'talk'], r: 6 },
  { id: 'mtx_concert', city: 'montreux', at: { lm: 'stage', d: [0, 9] }, show: true, n: 7, anims: ['dance', 'dance', 'idle'], r: 4 },
  { id: 'vil_jass', city: 'villeneuve', at: { lm: 'hotel_de_ville', d: [6, -6] }, h: [14, 19], n: 3, anims: ['sit', 'talk'], r: 1.4 },
  { id: 'vil_port', city: 'villeneuve', at: { lm: 'port', d: [0, 8] }, h: [9, 19], n: 3, anims: ['idle', 'talk'], r: 4 },
];
// horaires de Montreux
const SHOWS = [18, 20.5, 22.5], SHOW_LEN = 1;
const showNow = () => SHOWS.some(s => ENV.hour >= s && ENV.hour < s + SHOW_LEN);
const nextShow = () => SHOWS.find(s => s > ENV.hour) ?? SHOWS[0];
const BOATS = []; for (let h = 7; h <= 20; h++) { BOATS.push([h + 5 / 60, 'Vevey · Lausanne-Ouchy']); BOATS.push([h + 35 / 60, 'Villeneuve · Château de Chillon']); }
const nextBoat = () => { const b = BOATS.find(b => b[0] > ENV.hour); return b ? hh(b[0]) + ' pour ' + b[1] : 'plus de bateau ce soir, premier départ à 7 h 05'; };

// ------------------------------------------------------------------ positions
const cityNow = () => { const sc = trCur(); return sc ? (CITY[sc.id] ? sc.id : null) : 'lausanne'; };
function anchor(sc, at) {
  if (Array.isArray(at)) return at;
  if (!sc) return null;
  let p = null;
  if (at.lm === 'stage') { const e = sc.montreuxQuais39?.music?.place?.entry; p = e ? [e[0], e[1]] : sc.landmarks?.freddie || sc.landmarks?.marche; }
  else p = sc.landmarks?.[at.lm];
  if (!p && at.xz) p = at.xz;
  if (!p || !Number.isFinite(p[0])) return null;
  return [p[0] + (at.d?.[0] || 0), p[1] + (at.d?.[1] || 0)];
}
function floorAt(sc, x, z) { if (sc) return sc.floor?.(x, z); const y = groundAt(x, z, terrainH(x, z) + 2); return Number.isFinite(y) ? y : terrainH(x, z); }
function okSpot(sc, x, z) {
  const y = floorAt(sc, x, z); if (!Number.isFinite(y)) return null;
  if (sc && sc.hAt && !dryIn(sc, x, z)) return null;
  if (sc && sc.riv && sc.riv.givers && sc.riv.givers.some(g => Math.hypot(g.x - x, g.z - z) < 6.5)) return null; // pas collé à un donneur de quête (son bouton passerait devant)
  for (const [u, v] of [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]]) if (solidAt(x + u, z + v, y + 1)) return null;
  return y;
}
function findSpot(sc, x, z) {
  for (let r = 0; r <= (sc ? 32 : 14); r += 1.5) for (let a = 0; a < 6.28; a += r ? 1.2 / Math.max(1, r * .4) : 7) {
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, y = okSpot(sc, px, pz);
    if (y !== null) return [px, y, pz];
  }
  return null;
}
const present = H => !H.show && (inH(ENV.hour, H.h) || (H.h2 && inH(ENV.hour, H.h2)));
const crowdOn = C => C.show ? showNow() || ENV.hour >= nextShow() - .25 && ENV.hour < nextShow() : inH(ENV.hour, C.h) || (C.h2 && inH(ENV.hour, C.h2));

// ------------------------------------------------------------------ instances (créées à la demande, gardées par ville)
const LIVE = new Map(); // clé : id + ville -> {hm, x,y,z, ...}
let visible = 0;
function spawnHuman(look, x, y, z, h) {
  const hm = makeHuman(look); hm.g.position.set(x, y, z); hm.g.rotation.y = h; hm.g.userData.vvNpc = true;
  (trCur()?.g || scene).add(hm.g); return hm;
}
function ensureHab(H, sc) {
  const key = 'h:' + H.id; let o = LIVE.get(key);
  if (o && o.sc !== sc) { o.hm?.g.removeFromParent(); LIVE.delete(key); o = null; }
  if (o) return o;
  o = { H, sc, key };
  if (H.walk) {
    const a = anchor(sc, { lm: H.walk[0] }), b = anchor(sc, { lm: H.walk[1] });
    const r = a && b && sc?.map?.graph?.route?.(a[0], a[1], b[0], b[1]);
    o.path = r?.pts?.length > 1 ? r.pts.map(p => [p[0] ?? p.x, p[1] ?? p.z]) : a && b ? [a, b] : null;
    if (!o.path) { LIVE.set(key, o); return o; }
    o.len = 0; for (let i = 1; i < o.path.length; i++) o.len += Math.hypot(o.path[i][0] - o.path[i - 1][0], o.path[i][1] - o.path[i - 1][1]);
    o.s = Math.random() * o.len; o.dir = 1;
    const [x, z] = o.path[0]; o.x = x; o.z = z; o.y = floorAt(sc, x, z) ?? 0;
  } else {
    const a = anchor(sc, H.at); let q = a && findSpot(sc, a[0], a[1]);
    const g = sc?.landmarks?.gare; // repère au bord de l'eau : on recule vers la ville jusqu'à trouver la terre ferme
    if (!q && a && g) for (let t = 12; t < 160 && !q; t += 10) { const l = Math.hypot(g[0] - a[0], g[1] - a[1]) || 1; q = findSpot(sc, a[0] + (g[0] - a[0]) / l * t, a[1] + (g[1] - a[1]) / l * t); }
    if (!q) { LIVE.set(key, o); return o; }
    [o.x, o.y, o.z] = q;
  }
  o.hm = spawnHuman(H.look, o.x, o.y, o.z, Math.random() * 6.28); o.hm.g.visible = false;
  LIVE.set(key, o); return o;
}
function ensureCrowd(C, sc) {
  const key = 'c:' + C.id; let o = LIVE.get(key);
  if (o && o.sc !== sc) { for (const m of o.ms) m.hm.g.removeFromParent(); LIVE.delete(key); o = null; }
  if (o) return o;
  o = { C, sc, key, ms: [] };
  const a = anchor(sc, C.at), c = a && findSpot(sc, a[0], a[1]);
  if (c) for (let i = 0; i < C.n; i++) {
    const t = i / C.n * 6.28 + Math.random() * .5, q = findSpot(sc, c[0] + Math.cos(t) * C.r, c[2] + Math.sin(t) * C.r); if (!q) continue;
    const look = LK({ body: i % 2, skin: (i * 3 + C.id.length) % 6, hair: (i * 5) % 7, hairCol: (i * 2) % 6, outfit: [5, 6, 2, 11, 7, 4, 1][(i + C.id.length) % 7], glasses: i % 4 === 3 ? 1 : 0 });
    const hm = spawnHuman(look, q[0], q[1], q[2], Math.atan2(c[0] - q[0], c[2] - q[2])); hm.g.visible = false; hm.ph = Math.random() * 9;
    o.ms.push({ hm, x: q[0], y: q[1], z: q[2], home: [q[0], q[2]], anim: C.anims[i % C.anims.length], t: Math.random() * 6 });
  }
  LIVE.set(key, o); return o;
}

// ------------------------------------------------------------------ tableaux de Montreux
let boards = null;
function boardTex(kind) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d');
  g.fillStyle = kind === 'show' ? '#1a0f24' : '#0f1d2a'; g.fillRect(0, 0, 512, 320); g.fillStyle = kind === 'show' ? '#e9b4ab' : '#8fd0ff'; g.fillRect(0, 0, 512, 8);
  g.fillStyle = '#fff4de'; g.textAlign = 'center'; g.font = '700 32px system-ui'; g.fillText(kind === 'show' ? 'SCÈNE DU MARCHÉ' : 'DÉBARCADÈRE · CGN', 256, 54);
  g.font = '600 24px system-ui'; g.textAlign = 'left';
  if (kind === 'show') { SHOWS.forEach((s, i) => { const on = ENV.hour >= s && ENV.hour < s + SHOW_LEN, past = ENV.hour >= s + SHOW_LEN; g.fillStyle = on ? '#ffd36a' : past ? '#7a6e80' : '#fff4de'; g.fillText(hh(s) + (on ? '  · EN COURS' : past ? '  · terminé' : ''), 40, 120 + i * 50); }); }
  else { const up = BOATS.filter(b => b[0] > ENV.hour).slice(0, 4); if (!up.length) { g.fillStyle = '#fff4de'; g.fillText('Service terminé · 1er départ 7 h 05', 40, 130); } up.forEach((b, i) => { g.fillStyle = i ? '#fff4de' : '#ffd36a'; g.fillText(hh(b[0]) + '  ' + b[1], 30, 115 + i * 48); }); }
  g.fillStyle = '#b8b0c0'; g.font = '500 18px system-ui'; g.textAlign = 'center'; g.fillText('Heure : ' + hh(Math.floor(ENV.hour * 4) / 4), 256, 300);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildBoards(sc) {
  boards = { sc, list: [], q: -1 };
  for (const [kind, lm, d] of [['show', 'stage', [-4, 6]], ['boat', 'debarcadere', [0, 6]]]) {
    const a = anchor(sc, { lm, d }), q = a && findSpot(sc, a[0], a[1]); if (!q) continue;
    const g = new THREE.Group(); g.position.set(q[0], q[1], q[2]);
    const post = new THREE.Mesh(new THREE.BoxGeometry(.12, 2.3, .12), new THREE.MeshStandardMaterial({ color: 0x2a2d33 })); post.position.y = 1.15; g.add(post);
    const pan = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshBasicMaterial({ map: boardTex(kind), toneMapped: false, side: THREE.DoubleSide })); pan.position.y = 2.0; g.add(pan);
    const base = anchor(sc, { lm }); if (base) g.rotation.y = Math.atan2(base[0] - q[0], base[1] - q[2]) + Math.PI;
    sc.g.add(g); boards.list.push({ kind, g, pan, x: q[0], z: q[2] });
  }
}
function tickBoards(sc) {
  if (sc?.id !== 'montreux') return;
  if (!boards || boards.sc !== sc) buildBoards(sc);
  const q = Math.floor(ENV.hour * 4); if (q === boards.q) return; boards.q = q;
  for (const b of boards.list) { b.pan.material.map?.dispose(); b.pan.material.map = boardTex(b.kind); }
}

// ------------------------------------------------------------------ dialogues
function others(H) { return HAB.filter(o => o.city === H.city && o.id !== H.id); }
function whereIs(o) { const now = present(o); const sp = [o.h, o.h2].filter(Boolean).map(([a, b]) => hh(a) + '–' + hh(b % 24)).join(' et '); return o.name + (now ? ' est dans le coin en ce moment' : ' passe entre ' + sp.replace(/–/g, ' et ')); }
function talk(H) {
  const v = st(), m = v.met[H.id] ??= { n: 0, missions: -1, last: -1 }, missions = S.mission?.done?.length || 0, karma = S.sup?.karma || 0;
  const name = 'Kaito', lines = typeof H.lines === 'function' ? H.lines() : H.lines;
  let txt;
  if (WANTED.level) txt = 'Pas maintenant, ' + name + ' ! La Garde Lémanique est sur toi, je ne veux pas d’ennuis.';
  else if (!m.n) txt = H.intro;
  else {
    const hello = m.n < 3 ? 'Re-bonjour, ' + name + '.' : m.n < 8 ? 'Salut ' + name + ', toujours fidèle au poste !' : name + ' ! Tu fais partie des meubles, maintenant.';
    const ev = eventText();
    const react = ev ? 'Tu as vu ce qui se passe ? ' + ev + '.'
      : m.missions >= 0 && missions > m.missions ? 'On parle de toi depuis ta dernière mission. ' + (karma >= 25 ? 'Les gens disent que tu protèges le quartier.' : karma <= -25 ? 'On dit que tu travailles pour les familles… Moi, je ne juge pas.' : 'Personne n’est d’accord sur ce que tu as fait, mais tout le monde en parle.')
      : karma >= 50 && m.n % 3 === 0 ? 'Merci pour ce que tu fais pour la ville.'
      : karma <= -50 && m.n % 3 === 0 ? 'Tu fais peur aux gens, tu sais.'
      : ENV.weather === 'pluie' || ENV.weather === 'orage' ? 'Quel temps… Même toi, tu ne voles pas sous cette pluie ?' : '';
    const o = others(H); const ref = o.length && m.n % 2 ? ' ' + whereIs(o[m.n % o.length]) + '.' : '';
    txt = hello + ' ' + (react ? react + ' ' : '') + lines[m.n % lines.length] + ref;
  }
  if (!WANTED.level) { m.n++; m.missions = missions; m.last = v.day; }
  const choices = [];
  const rdv = v.rdv;
  if (rdv && rdv.id === H.id && !WANTED.level) {
    const first = v.done['rdv_' + H.id] !== v.day; v.done['rdv_' + H.id] = v.day; v.rdv = null;
    if (first) { addMoney(60, 'Rendez-vous · ' + H.name); if (S.sup) S.sup.karma = Math.max(-100, Math.min(100, (S.sup.karma || 0) + 1)); }
    txt = 'Tu es venu au rendez-vous, ' + name + '. Ça compte, ici. ' + (first ? 'Tiens, pour le déplacement (+60 CHF).' : '') + ' ' + txt;
  }
  if (H.act && !WANTED.level) choices.push({ txt: H.act.txt, fn: () => { const c = H.act.cost || 0; if (S.money < c) { A.toast('Pas assez d’argent', true); return; } if (c) addMoney(-c, H.name); const r = H.act.run(); if (r) A.say([{ who: H.name, col: '#e2c27a', txt: r }]); A.commitPosition?.(); } });
  choices.push({ txt: 'À plus tard', fn: () => {} });
  A.say([{ who: H.name + ' · ' + H.role, col: '#e2c27a', txt, choices }]);
}

// ------------------------------------------------------------------ boucle
let lastCity = null, hourMark = null;
export function vieTick(dt) {
  if (!A || S.state !== 'play') return;
  const v = st(), h = ENV.hour, city = cityNow(), sc = trCur(), p = A.pl;
  if (v.lastH !== null && h < v.lastH - 12) v.day++;
  v.lastH = h;
  // le guet crie l'heure
  const H0 = Math.floor(h);
  if (hourMark !== null && H0 !== hourMark && (H0 >= 22 || H0 < 2) && city === 'lausanne' && !A.inside?.()) {
    const g = LIVE.get('h:guet'); if (g?.hm && Math.hypot(p.x - g.x, p.z - g.z) < 260) A.toast('« C’est le guet ! Il a sonné ' + (H0 % 12 || 12) + ' heure' + ((H0 % 12 || 12) > 1 ? 's' : '') + ' ! »');
  }
  hourMark = H0;
  // rappel de rendez-vous
  if (v.rdv && !v.rdv.told) { const R = HAB.find(x => x.id === v.rdv.id); if (R && present(R)) { v.rdv.told = true; A.toast('Rendez-vous · ' + R.name + ' t’attend (' + (CITY[R.city] || R.city) + ')'); } }
  if (city !== lastCity) { for (const o of LIVE.values()) { o.hm?.g.removeFromParent(); for (const m of o.ms || []) m.hm.g.removeFromParent(); } LIVE.clear(); lastCity = city; boards = null; }
  near = null;
  if (!city) return;
  tickBoards(sc);
  const inside = !!A.inside?.(), fear = WANTED.level > 0;
  visible = 0;
  let best = null, bd = 2.3;
  for (const H of HAB) {
    if (H.city !== city) continue;
    const on = present(H) && !inside;
    let o = LIVE.get('h:' + H.id);
    if (!on) { if (o?.hm) o.hm.g.visible = false; continue; }
    const ax = o?.x ?? anchor(sc, H.walk ? { lm: H.walk[0] } : H.at)?.[0], az = o?.z ?? anchor(sc, H.walk ? { lm: H.walk[0] } : H.at)?.[1];
    if (!Number.isFinite(ax) || Math.hypot(p.x - ax, p.z - az) > (H.walk ? 400 : NEAR)) { if (o?.hm) o.hm.g.visible = false; continue; }
    o ??= ensureHab(H, sc); if (!o.hm) continue;
    if (o.path) { // navetteur : aller-retour gare <-> lac
      o.s += dt * 1.35 * o.dir; if (o.s > o.len) { o.s = o.len; o.dir = -1; } if (o.s < 0) { o.s = 0; o.dir = 1; }
      let s = o.s, i = 1; for (; i < o.path.length; i++) { const l = Math.hypot(o.path[i][0] - o.path[i - 1][0], o.path[i][1] - o.path[i - 1][1]); if (s <= l) break; s -= l; }
      const a = o.path[Math.min(i - 1, o.path.length - 2)], b = o.path[Math.min(i, o.path.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = Math.min(1, s / l);
      o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.y = floorAt(sc, o.x, o.z) ?? o.y;
      o.hm.g.position.set(o.x, o.y, o.z); o.hm.g.rotation.y = Math.atan2((b[0] - a[0]) * o.dir, (b[1] - a[1]) * o.dir);
    }
    const d = Math.hypot(p.x - o.x, p.z - o.z), show = d < NEAR && visible < MAXV;
    o.hm.g.visible = show; if (!show) continue; visible++;
    if (!o.path) { const want = Math.atan2(p.x - o.x, p.z - o.z); if (d < 8) o.hm.g.rotation.y += Math.atan2(Math.sin(want - o.hm.g.rotation.y), Math.cos(want - o.hm.g.rotation.y)) * Math.min(1, dt * 3); }
    if (d < ANIM) animate(o.hm, fear && d < 40 ? 'crouch' : o.path ? 'walk' : d < 3 ? 'talk' : H.anim, dt);
    if (d < bd && !p.car && !p.fly) { bd = d; best = H; }
  }
  for (const C of CROWDS) {
    if (C.city !== city) continue;
    let o = LIVE.get('c:' + C.id);
    const on = crowdOn(C) && !inside;
    if (!on) { if (o) for (const m of o.ms) m.hm.g.visible = false; continue; }
    const a = o ? null : anchor(sc, C.at);
    const cx = o?.ms[0]?.x ?? a?.[0], cz = o?.ms[0]?.z ?? a?.[1];
    if (!Number.isFinite(cx) || Math.hypot(p.x - cx, p.z - cz) > NEAR) { if (o) for (const m of o.ms) m.hm.g.visible = false; continue; }
    o ??= ensureCrowd(C, sc);
    for (const m of o.ms) {
      const d = Math.hypot(p.x - m.x, p.z - m.z), show = d < NEAR && visible < MAXV;
      m.hm.g.visible = show; if (!show) continue; visible++;
      if (C.mill && m.anim === 'walk') { m.t += dt; const t = m.t * .25; m.x = m.home[0] + Math.sin(t) * 4; m.z = m.home[1] + Math.cos(t * .7) * 3; m.hm.g.position.set(m.x, floorAt(sc, m.x, m.z) ?? m.y, m.z); m.hm.g.rotation.y = t + 1.57; }
      if (d < ANIM) animate(m.hm, fear && d < 40 ? 'crouch' : m.anim, dt);
    }
  }
  near = best && !A.busyUI?.() ? best : null;
}
// appelé en fin d'image par main.js : un habitué ne prend le bouton Action que si aucun autre module ne l'utilise
let near = null;
export function viePrompt() { const H = near; return H ? ['<b>E</b> parler · ' + H.name, () => talk(H)] : null; }

// ------------------------------------------------------------------ LEMAN-OS : app Rendez-vous
export function agendaPanel() {
  const v = st(), city = cityNow();
  const rows = HAB.slice().sort((a, b) => (b.city === city) - (a.city === city));
  let h = '<div class="ph-card"><div><b>' + (v.rdv ? 'Rendez-vous avec ' + (HAB.find(x => x.id === v.rdv.id)?.name || '?') : 'Aucun rendez-vous') + '</b><span>Les habitués ne sont là qu’à certaines heures. Un rendez-vous tenu rapporte un petit coup de main, une fois par jour.</span></div></div>';
  for (const H of rows) {
    const met = v.met[H.id]?.n || 0, now = present(H), here = H.city === city;
    const sp = [H.h, H.h2].filter(Boolean).map(([a, b]) => hh(a) + '–' + hh(b % 24)).join(', ') || 'pendant les concerts';
    h += `<div class="ph-card"><div><b>${met ? H.name : '???'}</b><span>${H.role} · ${CITY[H.city] || H.city}</span><span>${now ? '● présent maintenant' : '○ ' + sp}${met ? ' · rencontré ' + met + ' fois' : ''}</span></div>` +
      (here && now ? `<button class="ph-btn" type="button" data-vv-loc="${H.id}">Localiser</button>` : met ? `<button class="ph-btn" type="button" data-vv-rdv="${H.id}">${v.rdv?.id === H.id ? 'Prévu' : 'Rendez-vous'}</button>` : '') + '</div>';
  }
  return h;
}
export function agendaLocate(id) {
  const o = LIVE.get('h:' + id), H = HAB.find(x => x.id === id); if (!H) return false;
  const sc = trCur(), a = o?.hm ? [o.x, o.z] : anchor(sc, H.walk ? { lm: H.walk[0] } : H.at); if (!a) { A.toast('Introuvable pour le moment.', true); return false; }
  if (sc) SCENE_MAP.setPin(a[0], a[1]); else A.setMarker(a[0], a[1], 0xe2c27a);
  A.toast('GPS · ' + H.name); return true;
}
export function agendaBook(id) {
  const H = HAB.find(x => x.id === id); if (!H) return;
  const v = st(); v.rdv = { id, told: false };
  const sp = [H.h, H.h2].filter(Boolean).map(([a, b]) => hh(a) + '–' + hh(b % 24)).join(' ou ');
  A.toast('Rendez-vous noté · ' + H.name + ' (' + (CITY[H.city] || H.city) + ', ' + (sp || 'pendant les concerts') + ')');
  A.commitPosition?.();
}
export function initVie(api) {
  A = api;
  window.__VV = { HAB, CROWDS, LIVE, st, talk: id => talk(HAB.find(h => h.id === id)), present, showNow, nextBoat, get boards() { return boards; }, get visible() { return visible; } };
}
