import {roadClearance,fountainSpot} from './clean-district.js';
import {moralDelta,applyMoralChoice} from './profile-progress.js';
import {RIVIERA_VOICES,installRivieraVoices} from './riviera-voices.js';
// v29 « Riviera Gang Wars » : la vie et le jeu dans les mini-villes réelles de Montreux (1820) et Villeneuve (1844).
// Décor vivant (terrasses de café, vignes en terrasses, port et bateaux, marché, réverbères, châteaux),
// PNJ (promeneurs, clients en terrasse, marchands, pêcheurs), gangs par quartier, rues à capturer,
// histoires principales et quêtes secondaires. Tout est posé sur les données réelles (OSM, swisstopo, GWR).
import { THREE, scene, rand } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S, addMoney } from './game.js';
import { makeHuman, animate } from './human.js';
import { makeHostile, removeHostile } from './weapons.js';
import { addStyle } from './activities.js';
import { ENV } from './env.js';
import { CAST, makeCast, dressCast } from './heros.js';

let A = null;
const KEY = 'lzs-riviera';
const st = () => { if (!st.v) { try { st.v = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { st.v = {}; } } const v = st.v; v.done = v.done || []; v.ru = v.ru || {}; v.last = v.last || {}; return v; };
const saveSt = () => { try { localStorage.setItem(KEY, JSON.stringify(st())); } catch (e) {} };
export const rivieraProgress=()=>st();
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .7, metalness: o.m ?? 0, ...o.x });
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const bbOf = p => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } return [a, b, c, d]; };
const cen = p => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };
const plen = p => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
const along = (p, d) => { for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (d <= l) { const t = d / (l || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, Math.atan2(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])]; } d -= l; } const q = p[p.length - 1]; return [q[0], q[1], 0]; };
function ctex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function label(txt, col = '#ffffff', bg = 'rgba(10,14,22,.82)', w = 6) {
  const t = ctex(512, 96, (x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.strokeStyle = col; x.lineWidth = 4; x.strokeRect(4, 4, W - 8, H - 8); let s = 54; x.font = `800 ${s}px system-ui,sans-serif`; while (x.measureText(txt).width > W - 30 && s > 18) { s -= 2; x.font = `800 ${s}px system-ui,sans-serif`; } x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, W / 2, H / 2 + 2); });
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); m.scale.set(w, w * 96 / 512, 1); return m;
}

// ------------------------------------------------------------------ enseignes : les chaînes ont des noms inventés (demande de Toledo)
const BRANDS = [[/m[ée]tropole/i, 'Le Métropollle'], [/mc ?donald|mcdo/i, 'Big Léman Burger'], [/subway/i, 'Sous-Marin du Lac'], [/burger king/i, 'Roi du Burger'], [/starbucks/i, 'Starbrew Café'], [/kfc/i, 'Poulet du Chablais'], [/domino/i, 'Pizza Domino du Lac'], [/casino barri/i, 'Casino de Montreux']];
export function brand(n) { if (!n) return n; n = n.replace(/\s*\((?!Forum).*?\)\s*/g, ' ').trim(); for (const [re, v] of BRANDS) if (re.test(n)) return v; return n; }

// ------------------------------------------------------------------ gangs de la Riviera (d'après les cartes de Toledo)
const GANGS = {
  villeneuve: [
    { id: 'cdp', name: 'Contrebandiers du Port', col: 0x3a8ad8, css: '#4a9aef', at: 'port', look: 5, boss: 'cap', beat: 'v5' },
    { id: 'cgr', name: 'Cartel de la Grand-Rue', col: 0xa04ad8, css: '#c07af0', at: 'grand_rue', look: 0, boss: 'nina', beat: 'v4b' },
    { id: 'sdc', name: 'Syndicat des Collines', col: 0xe8862a, css: '#f0a04a', at: 'vignes', look: 2, boss: 'vigneron', beat: 'v3' },
    // v45 : la famille qui tient tous les gangs de Villeneuve (jamais au Carroz : voir FORBID)
    { id: 'lch', name: 'Loups du Chablais', col: 0x8a1a1a, css: '#e05a4a', at: 'gare', look: 3, boss: 'loup', beat: 'v5' },
  ],
  montreux: [
    { id: 'cdl', name: 'Contrebandiers du Lac', col: 0x3a8ad8, css: '#4a9aef', at: 'port', look: 5, chef: 'anna' },
    { id: 'tri', name: 'Triade du Lotus', col: 0xa04ad8, css: '#c07af0', at: 'marche', look: 0, chef: 'luna' },
    { id: 'sdr', name: 'Syndicat de la Riviera', col: 0xd8282e, css: '#f05050', at: 'vignes', look: 2, chef: 'cedric' },
  ],
  // v39 : Vevey, 1800 (gangs inventés)
  vevey: [
    { id: 'rdv', name: 'Rats de la Veveyse', col: 0x5a8a2a, css: '#8ac04a', at: 'veveyse', look: 5, boss: 'roi', beat: 've3' },
    { id: 'cgp', name: 'Clan de la Grande-Place', col: 0xd85a2a, css: '#f07a4a', at: 'marche', look: 0, boss: 'boucher', beat: 've1' },
    { id: 'chq', name: 'Chapeliers du Quai', col: 0x2a5ad8, css: '#5a8aef', at: 'quai', look: 2, boss: 'chapelier', beat: 've5' },
  ],
  // v33 : à bord de l'Étoile du Léman, la coalition du Comte Noir (les trois gangs + le Cartel du Léman)
  vapeur: [
    { id: 'cdl', name: 'Contrebandiers du Lac', col: 0x3a8ad8, css: '#4a9aef', at: 'proue', look: 5 },
    { id: 'tri', name: 'Triade du Lotus', col: 0xa04ad8, css: '#c07af0', at: 'pont', look: 0 },
    { id: 'sdr', name: 'Syndicat de la Riviera', col: 0xd8282e, css: '#f05050', at: 'poupe', look: 2 },
    { id: 'cdx', name: 'Cartel du Léman', col: 0x18181c, css: '#9a9aa8', at: 'pont', look: 3 },
  ],
};
// v33 : choix d'Elio (épargner = allié pour la guerre finale) et crochets fournis par saga.js
const SPARE = { luna: 'grace', cedric: 'recrue', anna: 'alliance' };
export const spared = id => { const c = st().choix || {}; return !!SPARE[id] && c[id] === SPARE[id]; };
export const RIV_HOOKS = { fete: () => 'aucune', board: null, ending: null, onDone: null };
const ALLY = { montreux: { name: 'Famille Moretti', css: '#d8b45a' }, villeneuve: { name: 'Clan du Bout-du-Lac', css: '#ffd36a' }, vevey: { name: 'Confrérie du Raisin d’Or', css: '#e8c45a' } };
const STREETS = {
  villeneuve: [/grand.?rue/i, /temple/i, /quai/i, /march/i, /vigne|chemin/i],
  montreux: [/grand.?rue/i, /march/i, /quai/i, /gare|avenue|rue/i, /vigne|chemin|ch\./i],
  vevey: [/grand.?place|march/i, /rue du lac/i, /quai/i, /simplon|italie/i, /vigne|chemin|avenue/i],
};
const FOE_LOOKS = [
  i => ({ skin: i % 6, hair: 1, hairCol: 0, beard: 1, build: 2, outfit: 0, shoes: 0, watch: true, chain: true, body: 0, hat: 3, glasses: 1 }),
  i => ({ skin: i % 6, hair: 3, hairCol: 1, beard: i % 2, build: 1, outfit: 1, shoes: 0, watch: true, chain: false, body: 0, hat: 0, glasses: 1 }),
  i => ({ skin: (i + 2) % 6, hair: 0, hairCol: 2, beard: 2, build: 2, outfit: 2, shoes: 1, watch: false, chain: true, body: 0, hat: 1, glasses: 0 }),
  i => ({ skin: (i + 1) % 6, hair: 6, hairCol: 0, beard: 0, build: 1, outfit: 6, shoes: 2, watch: false, chain: true, body: i % 3 === 0 ? 1 : 0, hat: 2, glasses: 0 }),
  i => ({ skin: i % 6, hair: 4, hairCol: 3, beard: 0, build: 1, outfit: 12, shoes: 0, watch: true, chain: false, body: 0, hat: 0, glasses: 1 }),
  i => ({ skin: (i + 3) % 6, hair: 3, hairCol: 0, beard: 2, build: 2, outfit: 9, shoes: 1, watch: false, chain: false, body: 0, hat: 2, glasses: 0 }),
];
// v45 : chefs de gang sans fiche de casting (look, nom, points de vie), réutilisés par les combats (bossId) et l'affichage sur leur territoire
const BOSS = {
  loup: { name: 'Dario Ferraz « le Loup »', hp: 1100, look: { skin: 1, hair: 1, hairCol: 7, beard: 2, build: 2, outfit: 12, shoes: 0, watch: true, chain: true, body: 0, hat: 0, glasses: 1 } },
  nina: { name: 'Nina Ferraz « la Comptable »', hp: 520, look: { skin: 0, hair: 5, hairCol: 1, beard: 0, build: 0, outfit: 8, shoes: 0, watch: true, chain: false, body: 1, hat: 0, glasses: 1 } },
  vigneron: { name: 'Le Vigneron', hp: 600, look: { skin: 0, hair: 3, hairCol: 2, beard: 2, build: 2, outfit: 3, shoes: 1, watch: false, chain: false, body: 0, hat: 2, glasses: 0 } },
  cap: { name: 'Le Capitaine', hp: 700, look: { skin: 2, hair: 0, hairCol: 7, beard: 2, build: 2, outfit: 2, shoes: 1, watch: true, chain: true, body: 0, hat: 1, glasses: 0 } },
  boucher: { name: 'Le Boucher de la Grand-Place', hp: 520, look: { skin: 1, hair: 6, hairCol: 0, beard: 1, build: 2, outfit: 5, shoes: 1, watch: false, chain: true, body: 0, hat: 0, glasses: 0 } },
  roi: { name: 'Le Roi des Rats', hp: 560, look: { skin: 3, hair: 3, hairCol: 0, beard: 2, build: 1, outfit: 6, shoes: 2, watch: false, chain: true, body: 0, hat: 0, glasses: 1 } },
  chapelier: { name: 'Le Chapelier', hp: 850, look: { skin: 0, hair: 1, hairCol: 1, beard: 1, build: 1, outfit: 0, shoes: 0, watch: true, chain: false, body: 0, hat: 3, glasses: 0 } },
};
// v45 : le Clan du Bout-du-Lac, la bande d'Elio à Villeneuve (chaque membre rejoint après une quête)
const CREW = [
  { id: 'tiago', name: 'Tiago Da Silva', need: 'v1', look: { skin: 1, hair: 3, hairCol: 0, beard: 0, build: 1, outfit: 6, shoes: 2, watch: false, chain: true, body: 0, hat: 0, glasses: 0 } },
  { id: 'samir', name: 'Samir le mécano', need: 'v2', look: { skin: 2, hair: 0, hairCol: 0, beard: 1, build: 2, outfit: 9, shoes: 1, watch: true, chain: false, body: 0, hat: 0, glasses: 0 } },
  { id: 'lea', name: 'Léa la pilote', need: 'v2', look: { skin: 0, hair: 5, hairCol: 3, beard: 0, build: 0, outfit: 2, shoes: 0, watch: true, chain: false, body: 1, hat: 0, glasses: 1 } },
  { id: 'kosta', name: 'Kosta', need: 'v4', look: { skin: 1, hair: 1, hairCol: 0, beard: 2, build: 2, outfit: 10, shoes: 2, watch: false, chain: true, body: 0, hat: 0, glasses: 0 } },
];
export const rivCrew = () => CREW.filter(m => st().done.includes(m.need)).map(m => m.name);
// v45 : aucun ennemi, aucune poursuite ni explosion près des maisons de famille (Carroz-Derrière 13, les deux tours bleues d'Arvel) : on les garde paisibles
const FORBID = { villeneuve: [['carroz13', 60], ['arvel18', 50], ['tours_bleues', 70]] };
const forbidden = (C, x, z) => (FORBID[C.sc.id] || []).some(([k, r]) => { const q = C.P && C.P[k]; return !!q && Math.hypot(x - q[0], z - q[1]) < r; });

// ------------------------------------------------------------------ histoires et quêtes
// pas : go (aller), talk (dialogue), fight (combat), collect (ramasser), run (course contre la montre), pay (récompense)
const Q = {
  // v45 : Villeneuve refaite · les Loups du Chablais de Dario Ferraz contre le Clan du Bout-du-Lac (la bande d'Elio)
  villeneuve: [
    { id: 'v1', title: 'Le pizzo des Da Silva', giver: 'epicerie', who: 'Madame Da Silva', story: true, steps: [
      { t: 'talk', lines: [['Madame Da Silva', "Ils sont revenus ce matin. Les hommes de Nina Ferraz, la nièce du Loup. Ils appellent ça une « cotisation »."], ['Madame Da Silva', "Deux cents francs par semaine, sinon la vitrine. Mon mari a refusé une fois : un mois à l'hôpital."], ['Tiago Da Silva', "Maman, laisse. Moi, je vais leur parler."], ['Elio Moretti', "Non, Tiago. Toi, tu restes derrière moi."]] },
      { t: 'fight', at: 'epicerie', waves: [3, 3], gang: 1, obj: "Chasse les racketteurs de Nina Ferraz devant l'épicerie" },
      { t: 'talk', lines: [['Tiago Da Silva', "Tu les as vus courir ? Personne n'avait jamais fait ça à Villeneuve !"], ['Tiago Da Silva', "Une ville, ça se tient avec une bande. Laisse-moi être le premier. Le Clan du Bout-du-Lac, ça sonne bien, non ?"], ['Elio Moretti', "Le Clan du Bout-du-Lac. D'accord. Mais on ne touche ni aux écoles, ni aux familles."], ['Madame Da Silva', "L'arrière-boutique est à vous. Et mon neveu dit qu'un carnet de leur racket est caché au cimetière."]] },
      { t: 'pay', money: 700, txt: 'Le Clan du Bout-du-Lac est né : Tiago Da Silva te suit.' }] },
    { id: 'v2', title: 'Le carnet du cimetière', giver: 'cimetiere', who: 'Le fossoyeur', story: true, need: 'v1', steps: [
      { t: 'talk', lines: ["Chut. Les morts dorment, ici. Mais la nuit, les hommes du Loup viennent cacher des choses entre les tombes.", "Trois pages de leur carnet. Tout le racket de Villeneuve est écrit dedans. Trouve-les avant eux."] },
      { t: 'collect', at: 'cimetiere', n: 3, spread: 22, item: 'page du carnet', time: 90, obj: 'Trouve les 3 pages du carnet entre les tombes' },
      { t: 'fight', at: 'cimetiere', waves: [3, 3], gang: 3, allies: 'crew', obj: 'Embuscade des Loups du Chablais entre les tombes' },
      { t: 'chase', at: 'cimetiere', who: 'Le guetteur des Loups', gang: 3, obj: 'Le guetteur file avec la dernière page : rattrape-le' },
      { t: 'talk', lines: [['Le guetteur des Loups', "Lâche-moi ! Prends ta page… Le Loup, c'est Dario Ferraz. Il tient la gare et la route du Chablais."], ['Le guetteur des Loups', "Le Capitaine au port, le Vigneron dans les collines, sa nièce Nina sur la Grand-Rue : tous lui versent sa part."], ['Elio Moretti', "Alors on va lui couper les vivres. Un gang après l'autre."]] },
      { t: 'pay', money: 800, txt: 'Le carnet vaut de l’or.' }] },
    { id: 'v2b', title: 'Le serment du Bout-du-Lac', giver: 'gare', who: 'Bujar Krasniqi', cast: 'bujar', story: true, need: 'v2', steps: [
      { t: 'talk', lines: [['Bujar Krasniqi', "Elio. On m'a dit que tu montais une bande à Villeneuve avec le petit Da Silva."], ['Bujar Krasniqi', "Une bande de deux, c'est une cible. Je t'amène Samir, le meilleur mécano du Chablais, et Léa, qui conduit plus vite que le train."], ['Bujar Krasniqi', "Mais les Loups vont tester ton clan. Ils arrivent par la gare. Tenez le quai !"]] },
      { t: 'defend', at: 'gare', dur: 45, n: 3, every: 9, gang: 3, allies: 'crew', obj: 'Tiens la gare face aux Loups du Chablais' },
      { t: 'talk', lines: [['Samir le mécano', "Ils reculent ! Patron, on est avec toi."], ['Bujar Krasniqi', "Un clan a besoin d'une règle. Choisis-la bien : tes hommes la répéteront dans toute la ville."]] },
      { t: 'choice', key: 'serment', who: 'Elio Moretti', q: 'Quelle règle pour le Clan du Bout-du-Lac ?', opts: [
        { txt: 'On protège le quartier : pas de drogue, pas de racket des petits', v: 'honneur', lines: [['Léa la pilote', "Un clan de protecteurs… À Villeneuve, ça va tout changer."]] },
        { txt: "Le business d'abord : l'argent avant tout", v: 'business', lines: [['Samir le mécano', "Alors on va devenir riches. Ou morts."]] }] },
      { t: 'pay', money: 900, txt: 'Samir et Léa rejoignent le Clan du Bout-du-Lac.' }] },
    { id: 'v3', title: 'Le Syndicat des Collines', giver: 'eglise', who: 'Le sacristain', story: true, need: 'v2b', steps: [
      { t: 'talk', lines: ["Le Syndicat des Collines a pris les vignes sous les falaises. Ses guetteurs surveillent la route de Chillon depuis les ceps.", "Leur chef, le Vigneron, paie le Loup en vin… et en armes. Les vignerons n'osent plus monter."] },
      { t: 'fight', at: 'vignes', waves: [4, 3], gang: 2, bossId: 'vigneron', allies: 'crew', obj: 'Reprends les vignes au Syndicat · le Vigneron' },
      { t: 'talk', lines: [['Le Vigneron', "Arrête ! Je ne suis qu'un paysan, moi. C'est le Loup qui commande."], ['Le Vigneron', "Je sais où il range la caisse du Syndicat. Laisse-moi filer en Valais et je te dis tout."]] },
      { t: 'choice', key: 'vigneron', who: 'Elio Moretti', q: 'Le Vigneron est à genoux entre les ceps.', opts: [
        { txt: "Le laisser filer en Valais contre l'info", v: 'exil', lines: [['Le Vigneron', "Le cabanon tout en haut des vignes, sous les falaises. Bujar connaît le chemin."], ['Tiago Da Silva', "Il ne reviendra pas. Les Loups ne pardonnent pas les bavards."]] },
        { txt: 'Le livrer à la police avec ses armes', v: 'police', lines: [['Le Vigneron', "Tu viens de déclarer la guerre au Loup, gamin."], ['Tiago Da Silva', "Bujar dit que la caisse est dans un cabanon des vignes. On la trouvera sans lui."]] }] },
      { t: 'pay', money: 1300, txt: 'Les habitants applaudissent depuis les balcons.' }] },
    { id: 'v4', title: 'La caisse du Vigneron', giver: 'grand_rue', who: 'Bujar Krasniqi', cast: 'bujar', story: true, need: 'v3', steps: [
      { t: 'talk', lines: [['Bujar Krasniqi', "La caisse du Syndicat est là-haut, dans le cabanon des vignes. Prends-la et file à la gare : Léa t'y attend avec la voiture."], ['Bujar Krasniqi', "Les Loups vont te tomber dessus dès que tu l'auras. Ne t'arrête pas."]] },
      { t: 'collect', at: 'vignes', n: 1, spread: 6, item: 'caisse du Syndicat', obj: 'Récupère la caisse dans le cabanon des vignes' },
      { t: 'run', at: 'gare', time: 80, obj: 'Fonce à la gare avec la caisse : les Loups te traquent' },
      { t: 'fight', at: 'gare', waves: [3, 3], gang: 3, allies: 'crew', obj: "Les Loups t'attendaient à la gare : protège la caisse" },
      { t: 'talk', lines: [['Léa la pilote', "La caisse est dans le coffre ! De quoi payer tout le clan pendant un an."], ['Bujar Krasniqi', "Et mon cousin Kosta veut te rejoindre. Il a vu ce que tu as fait à la gare."]] },
      { t: 'pay', money: 2200, txt: 'La caisse est pleine. Kosta rejoint le Clan du Bout-du-Lac.' }] },
    { id: 'v4b', title: 'La Comptable', giver: 'epicerie', who: 'Tiago Da Silva', story: true, need: 'v4', steps: [
      { t: 'talk', lines: [['Tiago Da Silva', "Nina Ferraz devient folle. Ses hommes mettent le feu aux commerces de la Grand-Rue qui ont arrêté de payer."], ['Tiago Da Silva', "Maman a baissé le rideau. Viens vite, avec tout le clan !"]] },
      { t: 'defend', at: 'grand_rue', dur: 40, n: 3, every: 8, gang: 1, allies: 'crew', obj: 'Défends les commerçants de la Grand-Rue contre les incendiaires' },
      { t: 'chase', at: 'grand_rue', who: 'Nina Ferraz', bossId: 'nina', gang: 1, obj: "Nina Ferraz s'enfuit : rattrape-la" },
      { t: 'fight', at: '@last', n: 3, gang: 1, bossId: 'nina', allies: 'crew', obj: 'Nina Ferraz appelle ses gardes du corps' },
      { t: 'talk', lines: [['Nina Ferraz', "Tu crois que mon oncle va pleurer ? Il a déjà quelqu'un pour me remplacer."], ['Nina Ferraz', "Laisse-moi partir et je te donne ses rendez-vous, ses bateaux, ses comptes. Tout."]] },
      { t: 'choice', key: 'nina', who: 'Elio Moretti', q: 'Nina Ferraz te propose de trahir le Loup.', opts: [
        { txt: 'Accepter : elle devient ta taupe chez les Ferraz', v: 'taupe', lines: [['Nina Ferraz', "Il prépare un gros chargement au port avec le Capitaine. Je te préviendrai."], ['Tiago Da Silva', "Une Ferraz qui nous aide ? J'espère que tu sais ce que tu fais."]] },
        { txt: 'Refuser et la livrer à la police', v: 'police', lines: [['Nina Ferraz', "Erreur, Moretti. Tu ne sauras jamais d'où il frappera."], ['Tiago Da Silva', "Maman va pouvoir rouvrir. C'est tout ce qui compte."]] }] },
      { t: 'pay', money: 2500, txt: 'La Grand-Rue respire.' }] },
    { id: 'v5', title: 'Le Capitaine et le Loup', giver: 'port', who: 'Un pêcheur', story: true, need: 'v4b', steps: [
      { t: 'talk', if: ['nina', 'taupe'], lines: [['Message de Nina', "Le bateau du Capitaine part à minuit avec les armes du Loup. Dario sera sur le ponton. Fais vite."]] },
      { t: 'talk', lines: ["Le port, c'est le royaume du Capitaine. Il fait passer les armes du Loup sur tout le lac.", "Son bateau-entrepôt est amarré au bout du ponton. Fais-le sauter, et Ferraz perd tout."] },
      { t: 'plant', at: 'port', fuse: 12, r: 25, guards: 3, gang: 0, obj: 'Pose la charge sur le bateau-entrepôt du Capitaine', boom: 'Le bateau-entrepôt du Capitaine part en fumée !' },
      { t: 'fight', at: 'port', waves: [4, 4], gang: 0, bossId: 'cap', allies: 'crew', obj: 'Le Capitaine et ses Contrebandiers ripostent' },
      { t: 'talk', lines: [['Le Capitaine', "Mon bateau… Tu ne sais pas ce que tu as fait. Le Loup arrive. Il ne laisse jamais de témoins."]] },
      { t: 'fight', at: 'port', waves: [4, 3], gang: 3, bossId: 'loup', allies: 'crew', obj: 'Dario Ferraz « le Loup » descend au port' },
      { t: 'talk', lines: [['Dario Ferraz', "Vingt ans que je tiens ce bout du lac. Le Comte Noir me paie pour garder la route du Valais."], ['Dario Ferraz', "Rejoins-moi, Moretti. Le Chablais et la Riviera, ensemble. Sinon, finis-en."]] },
      { t: 'choice', key: 'loup', who: 'Elio Moretti', q: 'Dario Ferraz est à terre sur le ponton.', opts: [
        { txt: 'Le chasser de Villeneuve pour toujours', v: 'exil', lines: [['Dario Ferraz', "Tu me laisses vivre ? Ton père aussi était un sentimental."], ['Bujar Krasniqi', "Il ne reviendra pas. Tout le Chablais sait qu'il a perdu."]] },
        { txt: 'Le livrer à la police avec les armes', v: 'police', lines: [['Dario Ferraz', "Les juges ? Le Comte en a plein les poches."], ['Tiago Da Silva', "Peut-être. Mais ce soir, il dort en cellule."]] }] },
      { t: 'talk', lines: ["LOZENEUVE 1844 · Villeneuve est à toi. Le Clan du Bout-du-Lac tient le port, la gare, la Grand-Rue et les collines."] },
      { t: 'pay', money: 5000, txt: 'Villeneuve conquise !' }] },
    { id: 'vs1', title: 'Le collège sous protection', giver: 'college', who: 'La concierge du collège', steps: [
      { t: 'talk', lines: ["Des dealers du Syndicat attendent les enfants à la sortie des cours. La police ne vient jamais à temps.", "Tiens la sortie jusqu'à ce que le dernier bus soit parti. Ici, ce sont des enfants."] },
      { t: 'defend', at: 'ecole', dur: 35, n: 2, every: 8, gang: 2, obj: "Protège la sortie des classes entre l'école et le collège" },
      { t: 'pay', money: 600, txt: 'Les parents te saluent.' }] },
    { id: 'vs2', title: 'Livraison à la Grand-Rue', giver: 'epicerie', who: 'Le fils Da Silva', need: 'v1', steps: [
      { t: 'talk', lines: ["Il faut livrer ces cageots à l'Hôtel de Ville avant la fermeture. Tu cours plus vite que moi !"] },
      { t: 'run', at: 'hotel_de_ville', time: 60, obj: "Livre les cageots à l'Hôtel de Ville" },
      { t: 'pay', money: 350, txt: 'Livré à l’heure !' }] },
    { id: 'vs6', title: 'Les enveloppes du Clan', giver: 'grand_rue', who: 'Samir le mécano', need: 'v2b', steps: [
      { t: 'talk', if: ['serment', 'honneur'], lines: [['Samir le mécano', "Les commerçants veulent remercier le Clan. Toi, tu as dit pas de racket… alors c'est un don, pas une taxe."]] },
      { t: 'talk', if: ['serment', 'business'], lines: [['Samir le mécano', "Le business, c'est le business. Les commerçants paient le Clan, maintenant. Va encaisser."]] },
      { t: 'talk', lines: [['Samir le mécano', "Six enveloppes le long de la Grand-Rue. Les Loups vont essayer de les intercepter."]] },
      { t: 'collect', at: 'grand_rue', n: 6, spread: 60, item: 'enveloppe', time: 120, obj: 'Récupère les 6 enveloppes chez les commerçants' },
      { t: 'fight', at: 'grand_rue', n: 4, gang: 3, obj: 'Les Loups veulent les enveloppes' },
      { t: 'pay', money: 1200, txt: 'La caisse du Clan grossit.' }] },
    { id: 'vs7', title: 'La berline du Loup', giver: 'gare', who: 'Léa la pilote', need: 'v2b', steps: [
      { t: 'talk', lines: [['Léa la pilote', "Chaque soir, la berline blindée du Loup attend devant la gare. C'est avec elle qu'il fait ses tournées."], ['Léa la pilote', "Samir t'a préparé une charge. Glisse-la sous la voiture et cours !"]] },
      { t: 'plant', at: 'gare', car: true, fuse: 10, r: 22, guards: 2, gang: 3, obj: 'Pose la charge sous la berline du Loup', boom: 'La berline du Loup est en feu !' },
      { t: 'fight', at: 'gare', n: 3, gang: 3, obj: 'Les gardes du Loup cherchent le coupable' },
      { t: 'pay', money: 1400, txt: 'Le Loup fera ses tournées à pied.' }] },
    { id: 'vs8', title: 'Le mouchard du port', giver: 'port', who: 'Kosta', need: 'v4', steps: [
      { t: 'talk', lines: [['Kosta', "Un pêcheur vend nos horaires au Capitaine. Il est sur le ponton en ce moment même."], ['Kosta', "Il va courir. Ne le lâche pas."]] },
      { t: 'chase', at: 'port', who: 'Le mouchard', gang: 0, obj: 'Rattrape le mouchard du port' },
      { t: 'talk', lines: [['Le mouchard', "Pitié ! Le Capitaine me tenait par mes dettes…"], ['Kosta', "Va-t'en, et ne remets plus les pieds au port."]] },
      { t: 'pay', money: 900, txt: 'Le port n’a plus d’oreilles pour le Capitaine.' }] },
    // v53 : quêtes annexes des habitants (« ? » doré), loin du Carroz et des tours d'Arvel
    { id: 'qa_vi1', title: 'Les fantômes du cimetière', giver: 'cimetiere', who: 'Le gardien du cimetière', steps: [
      { t: 'talk', lines: ["Des farceurs déguisés en fantômes font fuir les familles du cimetière. Ils ont même caché les clés des caveaux !", "Retrouve les clés dans les allées, puis montre à ces fantômes qu'ils sont bien vivants."] },
      { t: 'collect', at: 'cimetiere', n: 4, spread: 40, item: 'clé des caveaux', time: 120, obj: 'Retrouve les 4 clés des caveaux' },
      { t: 'fight', at: 'cimetiere', n: 3, gang: 0, obj: 'Démasque les faux fantômes du cimetière' },
      { t: 'talk', lines: [["Le gardien du cimetière", "Des contrebandiers sous des draps ! Ils cachaient leur marchandise dans les caveaux."]] },
      { t: 'pay', money: 700, txt: 'Le cimetière retrouve son calme.' }] },
    { id: 'qa_vi2', title: 'Les filets du vieux pêcheur', giver: 'port', who: 'Un vieux pêcheur', steps: [
      { t: 'talk', lines: ["La bise a arraché mes filets cette nuit. Ils sont accrochés partout entre le quai et le port.", "À mon âge, je ne cours plus après les filets. Toi, tu as des jambes."] },
      { t: 'collect', at: 'port', n: 5, spread: 55, item: 'filet de pêche', time: 110, obj: 'Récupère les 5 filets du vieux pêcheur' },
      { t: 'pay', money: 450, txt: 'Le pêcheur te promet une friture de perches.' }] },
    { id: 'qa_vi3', title: 'Le courrier de la factrice', giver: 'hotel_de_ville', who: 'La factrice', steps: [
      { t: 'talk', lines: ["Un recommandé urgent pour le collège, et ma tournée n'est pas finie. Tu me rends service ?"] },
      { t: 'run', at: 'college', time: 70, obj: 'Apporte le recommandé au collège' },
      { t: 'talk', lines: [["Le directeur du collège", "Les résultats des examens ! Les élèves vont être soulagés… ou pas."]] },
      { t: 'pay', money: 380, txt: 'La Poste te doit un timbre.' }] },
    // v33 : la grande guerre (après Villeneuve ET Montreux) et les fêtes
    { id: 'g1', title: 'La Coalition', giver: 'port', who: 'Bujar Krasniqi', cast: 'bujar', story: true, war: true, need: ['v5', 'm5'], steps: [
      { t: 'talk', lines: [['Bujar Krasniqi', "Elio. Mauvaise nouvelle : les gangs de Montreux et ce qui reste des Loups ont signé la paix… entre eux. Contre toi."], ['Bujar Krasniqi', "Derrière eux, un seul homme : le Comte Noir. Le Cartel du Léman, à Lausanne. Celui qui a fait tuer ton père."], ['Bujar Krasniqi', "Ils attaquent le port de Villeneuve ce soir. Le Clan du Bout-du-Lac est avec toi."]] },
      { t: 'fight', at: 'port', waves: [4, 4, 4], gang: -1, allies: true, obj: 'Repousse la Coalition au port de Villeneuve' },
      { t: 'talk', lines: [['Bujar Krasniqi', "Ils reculent ! Mais ce n'était qu'un avant-goût. Le Comte vise Montreux. File voir le Don à la gare."]] },
      { t: 'pay', money: 2500, txt: 'Villeneuve tient bon.' }] },
    { id: 'vn1', title: 'Les guirlandes du port', giver: 'grand_rue', who: 'Le lutin de la Grand-Rue', fete: 'noel', steps: [
      { t: 'talk', lines: ["Joyeux Noël ! Les Contrebandiers ont volé les guirlandes du sapin de Villeneuve.", "Elles traînent entre la Grand-Rue et le port. Rapporte-les toutes avant la nuit !"] },
      { t: 'collect', at: 'grand_rue', n: 6, spread: 70, item: 'guirlande', time: 120, obj: 'Retrouve les 6 guirlandes volées' },
      { t: 'pay', money: 600, txt: 'Le sapin de Villeneuve brille de nouveau.' }] },
    { id: 'vf1', title: 'Le bal du port', giver: 'port', who: "L'organisatrice du bal", fete: 'festival', steps: [
      { t: 'talk', lines: ["Le bal du port commence et le Syndicat veut racketter les musiciens.", "Fais-les partir avant le premier morceau, s'il te plaît !"] },
      { t: 'fight', at: 'scene', n: 4, gang: 2, obj: 'Protège la scène du bal du port' },
      { t: 'pay', money: 700, txt: 'Les musiciens jouent ton morceau préféré.' }] },
  ],
  montreux: [
    { id: 'm1', title: "Le retour d'Elio", giver: 'gare', who: 'Luciano Bianchi', cast: 'luciano', story: true, steps: [
      { t: 'talk', lines: [['Luciano Bianchi', "Elio. Mon filleul. Tu descends enfin du train de Lausanne. Montreux, 1820… la ville de ton père."], ['Luciano Bianchi', "La Famille Moretti a tout perdu : la Triade du Lotus de Luna Chen tient le marché, Anna Vogel et ses Contrebandiers tiennent le port, Cédric Dumont et le Syndicat tiennent les vignes."], ['Luciano Bianchi', "Nos seuls amis, ce sont les Artisans de Jürg Wyss. Va le voir à la Place du Marché. Et fais attention : la Triade sait déjà que tu es là."]] },
      { t: 'go', at: 'marche', r: 10, obj: 'Rejoins Jürg Wyss à la Place du Marché' },
      { t: 'fight', at: 'marche', waves: [3, 3], gang: 1, allies: ['jurg'], obj: 'Embuscade de la Triade au marché !' },
      { t: 'talk', lines: [['Jürg Wyss', "Pas mal, le petit Moretti. Les Artisans n'aiment pas les gangs… mais on aime encore moins la Triade."], ['Jürg Wyss', "Luna Chen prélève sa « taxe » sur chaque étal du marché couvert. Reviens me voir quand tu seras prêt à frapper à la tête."]] },
      { t: 'pay', money: 500, txt: 'Le Don te glisse une enveloppe.' }] },
    { id: 'm2', title: 'Le marché couvert', giver: 'marche', who: 'Jürg Wyss', cast: 'jurg', story: true, need: 'm1', steps: [
      { t: 'talk', lines: [['Jürg Wyss', "Ce soir, les lames de la Triade veulent brûler les étals de ceux qui ne paient plus."], ['Jürg Wyss', "Tiens le marché avec moi. Luna Chen viendra en personne : deux pistolets, quatre lames."], ['Elio Moretti', "Alors je ferai court."]] },
      { t: 'defend', at: 'marche', dur: 35, n: 3, every: 8, gang: 1, allies: ['jurg'], obj: 'Les lames de la Triade attaquent : tiens le marché couvert' },
      { t: 'fight', at: 'marche', n: 3, gang: 1, boss: 'Luna Chen', cast: 'luna', allies: ['jurg'], obj: 'Luna Chen entre dans le marché · fais-la tomber' },
      { t: 'talk', lines: [['Luna Chen', "Ce n'est pas fini, Moretti… Montreux est trop grand pour toi."], ['Luna Chen', "Vas-y. Appelle la police. Ou bien… laisse-moi partir, et un jour je te rendrai la pareille."]] },
      { t: 'choice', key: 'luna', who: 'Elio Moretti', q: 'Luna Chen est à terre. Que fais-tu ?', opts: [
        { txt: 'La laisser partir (elle te devra une faveur)', v: 'grace', lines: [['Luna Chen', "… Tu es plus étrange que ton père, Moretti. Je n'oublierai pas."], ['Jürg Wyss', "Risqué. Mais un ennemi qui te doit la vie vaut mieux qu'un ennemi qui te hait."]] },
        { txt: 'La livrer à la police de Montreux', v: 'police', lines: [['Luna Chen', "Les menottes ne tiendront pas longtemps…"], ['Jürg Wyss', "Le marché respire. Les Artisans sont avec toi, Elio."]] }] },
      { t: 'pay', money: 1100, txt: 'Les marchands t’offrent un panier garni.' }] },
    { id: 'm3', title: 'Cargaison au débarcadère', giver: 'debarcadere', who: 'Jürg Wyss', cast: 'jurg', story: true, need: 'm2', steps: [
      { t: 'talk', lines: [['Jürg Wyss', "Le vapeur a débarqué quatre caisses d'outils pour les Artisans. Les Contrebandiers d'Anna Vogel vont les voler."], ['Jürg Wyss', "Ramasse-les sur le débarcadère, vite !"]] },
      { t: 'collect', at: 'debarcadere', n: 3, spread: 14, item: 'caisse', time: 70, obj: 'Récupère les caisses au débarcadère' },
      { t: 'fight', at: 'debarcadere', waves: [3, 3], gang: 0, obj: 'Les Contrebandiers attaquent le quai !' },
      { t: 'chase', at: 'debarcadere', who: 'Le Contrebandier', gang: 0, obj: 'Un Contrebandier file avec la quatrième caisse : rattrape-le' },
      { t: 'talk', lines: [['Le Contrebandier', "Lâche-moi ! Anna paie mieux que tes Artisans…"], ['Jürg Wyss', "Quatre caisses sur quatre. Les Artisans s'en souviendront, Elio."]] },
      { t: 'pay', money: 1300, txt: 'Les caisses sont à l’abri.' }] },
    { id: 'm3b', title: 'La partie de cartes du Syndicat', giver: 'metropole', who: 'Le saxophoniste', story: true, need: 'm3', steps: [
      { t: 'talk', lines: ["Psst. Le Syndicat de Cédric Dumont joue aux cartes en cachette derrière le Métropollle. Toute la paie de ses hommes est sur la table.", "Six gorilles à la porte. Si tu prends la mallette, Cédric n'aura plus de quoi payer personne."] },
      { t: 'fight', at: 'metropole', waves: [3, 3], gang: 2, obj: 'Force la partie de cartes du Syndicat' },
      { t: 'collect', at: 'metropole', n: 1, spread: 6, item: 'mallette du Syndicat', obj: 'Prends la mallette sur la table de jeu' },
      { t: 'run', at: 'marche', time: 75, obj: 'Ramène la mallette au marché, chez les Artisans' },
      { t: 'talk', lines: [['Luciano Bianchi', "Quarante mille francs. Cédric va devoir sortir du bois. Et quand il sortira, on sera là."]] },
      { t: 'pay', money: 2000, txt: 'Le Syndicat ne peut plus payer ses hommes.' }] },
    { id: 'm4', title: 'Les vignes de Montreux', giver: 'vignes', who: 'Un vigneron', story: true, need: 'm3b', steps: [
      { t: 'talk', lines: ["Le Syndicat de la Riviera tient nos vignes en otage. Ils cachent leurs armes dans une cabane, entre les ceps.", "Fais sauter leur dépôt. Cédric Dumont montera lui-même : toujours en costume, toujours ganté."] },
      { t: 'plant', at: 'vignes', fuse: 12, r: 24, guards: 3, gang: 2, obj: "Pose une charge sur le dépôt d'armes du Syndicat", boom: "Le dépôt d'armes du Syndicat saute !" },
      { t: 'fight', at: 'vignes', waves: [3, 3], gang: 2, boss: 'Cédric Dumont', cast: 'cedric', obj: 'Cédric Dumont monte avec tout le Syndicat' },
      { t: 'talk', lines: [['Cédric Dumont', "Bien joué, Moretti. Mes gants sont fichus et mon Syndicat aussi."], ['Cédric Dumont', "Je connais chaque cave, chaque comptable et chaque juge de la Riviera. Un homme comme moi, ça s'achète… ou ça s'efface."]] },
      { t: 'choice', key: 'cedric', who: 'Elio Moretti', q: 'Que fais-tu de Cédric Dumont ?', opts: [
        { txt: 'Le recruter : ses comptes serviront la Famille', v: 'recrue', lines: [['Cédric Dumont', "Associés, alors. Je garde les gants."]] },
        { txt: "L'exiler : qu'il quitte la Riviera ce soir", v: 'exil', lines: [['Cédric Dumont', "Le train de 22 h pour Genève, donc. Tu le regretteras, Moretti."]] }] },
      { t: 'pay', money: 1800, txt: 'Une bouteille de la cuvée 1820 pour toi.' }] },
    { id: 'm5', title: 'La reine du port', giver: 'port', who: 'Luciano Bianchi', cast: 'luciano', story: true, need: 'm4', steps: [
      { t: 'talk', lines: [['Luciano Bianchi', "Il ne reste qu'Anna Vogel. Elle fait passer tout ce qui traverse le Léman, entre les voiliers du port."], ['Luciano Bianchi', "Nettoie le port. Quand elle verra ses hommes tomber, elle courra vers son hors-bord. Ne la laisse pas partir."]] },
      { t: 'fight', at: 'port', waves: [3, 3], gang: 0, obj: "Nettoie le port des Contrebandiers d'Anna" },
      { t: 'chase', at: 'port', who: 'Anna Vogel', cast: 'anna', gang: 0, obj: 'Anna Vogel court vers son hors-bord : rattrape-la' },
      { t: 'fight', at: '@last', n: 3, gang: 0, boss: 'Anna Vogel', cast: 'anna', obj: 'Fais tomber Anna Vogel' },
      { t: 'talk', lines: [['Anna Vogel', "Tu sais ce qui traverse vraiment le lac, Moretti ? Pas mes cigarettes. Les armes du Comte Noir."], ['Anna Vogel', "Il paie les gangs depuis Lausanne. Sans mes bateaux, tu ne l'attraperas jamais."]] },
      { t: 'choice', key: 'anna', who: 'Elio Moretti', q: 'Anna Vogel te propose ses bateaux.', opts: [
        { txt: "Accepter l'alliance des Contrebandiers", v: 'alliance', lines: [['Anna Vogel', "Marché conclu. Mes bateaux seront là quand tu en auras besoin."]] },
        { txt: 'Refuser et couler sa flotte', v: 'lac', lines: [['Anna Vogel', "Tu fais une erreur. Le Comte, lui, ne refuse jamais rien."]] }] },
      { t: 'talk', lines: [['Luciano Bianchi', "MONTREUX GANG WARS · Montreux est aux Moretti. De la gare au lac, personne ne te tient tête, Elio."]] },
      { t: 'pay', money: 5000, txt: 'Montreux conquise !' }] },
    { id: 'ms1', title: 'Le croissant de la Grand-Rue', giver: 'grand_rue', who: 'La boulangère', steps: [
      { t: 'talk', lines: ["Les croissants doivent arriver chauds au débarcadère pour le premier bateau. Tu as une minute !"] },
      { t: 'run', at: 'debarcadere', time: 60, obj: 'Apporte les croissants au débarcadère' },
      { t: 'pay', money: 300, txt: 'Les passagers se régalent.' }] },
    { id: 'ms2', title: 'Les pickpockets du quai', giver: 'eglise_st_vincent', who: 'Le sacristain', steps: [
      { t: 'talk', lines: ["Des pickpockets volent les touristes sur le quai, entre les palmiers. Rends-leur la monnaie de leur pièce."] },
      { t: 'fight', at: 'debarcadere', n: 3, gang: 0, obj: 'Attrape les pickpockets sur le quai' },
      { t: 'pay', money: 450, txt: 'Les touristes te remercient.' }] },
    { id: 'ms3', title: "L'Ours du quai", giver: 'marche', who: 'Jürg Wyss', cast: 'jurg', need: 'm2', steps: [
      { t: 'talk', lines: [['Jürg Wyss', "Un mercenaire loue ses poings au plus offrant entre le port et le marché : Max, qu'on appelle « The Bear »."], ['Jürg Wyss', "Deux mètres, des poings américains, une plaque d'acier sur la mâchoire. Bonne chance."]] },
      { t: 'fight', at: 'port', n: 2, gang: 0, boss: 'Max « The Bear »', cast: 'max', bossHp: 800, obj: 'Mets Max « The Bear » au tapis' },
      { t: 'pay', money: 1500, txt: 'Même les Contrebandiers n’en reviennent pas.' }] },
    { id: 'ms4', title: 'La dette du croupier', giver: 'grand_rue', who: 'Luciano Bianchi', cast: 'luciano', need: 'm1', steps: [
      { t: 'talk', lines: [['Luciano Bianchi', "Un croupier doit vingt mille francs à la Famille. Il croit qu'on l'a oublié parce que ton père n'est plus là."], ['Luciano Bianchi', "Il est sur la Grand-Rue. Dès qu'il te verra, il courra. Rattrape-le et rappelle-lui qui sont les Moretti."]] },
      { t: 'chase', at: 'grand_rue', who: 'Le croupier', gang: 1, obj: 'Rattrape le croupier en fuite' },
      { t: 'talk', lines: [['Le croupier', "D'accord, d'accord ! Je paie ! Tout, avec les intérêts…"]] },
      { t: 'pay', money: 1000, txt: 'La dette est remboursée.' }] },
    { id: 'ms5', title: 'Le hors-bord de la Triade', giver: 'debarcadere', who: 'Un pêcheur du quai', need: 'm2', steps: [
      { t: 'talk', lines: ["La Triade cache sa drogue dans un hors-bord au port. Les gamins du quai en trouvent tous les jours.", "Fais-le sauter, et que tout Montreux l'entende."] },
      { t: 'plant', at: 'port', fuse: 10, r: 22, guards: 3, gang: 1, obj: 'Pose la charge sur le hors-bord de la Triade', boom: 'Le hors-bord de la Triade vole en éclats !' },
      { t: 'fight', at: 'port', n: 3, gang: 1, obj: 'La Triade veut se venger' },
      { t: 'pay', money: 1300, txt: 'Les pêcheurs t’offrent une tournée.' }] },
    { id: 'qa_mx1', title: 'Les partitions du musicien', giver: 'freddie', who: 'Un musicien de rue', steps: [
      { t: 'talk', lines: ["Un coup de vent a emporté mes partitions le long des quais ! Ce soir je joue devant la statue, et sans elles, je ne sais plus rien.", "Elles volent encore entre les massifs de fleurs. Vite !"] },
      { t: 'collect', at: 'port', n: 5, spread: 60, item: 'partition', time: 110, obj: 'Rattrape les 5 partitions envolées' },
      { t: 'pay', money: 480, txt: 'Le musicien te dédie sa chanson.' }] },
    { id: 'qa_mx2', title: 'Les touristes du quai', giver: 'debarcadere', who: 'Le guide touristique', steps: [
      { t: 'talk', lines: ["Mon groupe de touristes attend le bateau pour Chillon, et la Triade tourne autour comme des mouettes.", "Reste avec nous jusqu'à l'arrivée du bateau. Personne ne vole un sac à mes touristes !"] },
      { t: 'defend', at: 'debarcadere', dur: 35, n: 2, every: 9, gang: 1, obj: 'Protège les touristes jusqu’à l’arrivée du bateau' },
      { t: 'pay', money: 650, txt: 'Les touristes applaudissent depuis le pont du bateau.' }] },
    { id: 'qa_mx3', title: 'Le sac de Madame Rossier', giver: 'marche', who: 'Madame Rossier', steps: [
      { t: 'talk', lines: ["Mon sac ! Un voyou du Syndicat me l'a arraché devant le marché couvert. Il y avait mes lunettes et la photo de mon mari !"] },
      { t: 'chase', at: 'marche', who: 'Le voleur de sac', gang: 2, obj: 'Rattrape le voleur du sac de Madame Rossier' },
      { t: 'talk', lines: [["Madame Rossier", "Mon sac, intact ! Tenez, une tranche de tarte à la crème, je l'avais dedans."]] },
      { t: 'pay', money: 420, txt: 'Madame Rossier raconte ton exploit à tout le marché.' }] },
    { id: 'g2', title: 'Le marché en flammes', giver: 'gare', who: 'Luciano Bianchi', cast: 'luciano', story: true, war: true, need: 'g1', steps: [
      { t: 'talk', lines: [['Luciano Bianchi', "Le Comte Noir a mis le feu au marché couvert. Ses hommes et toute la Coalition y sont."], ['Luciano Bianchi', "Ceux que tu as épargnés se battront peut-être à tes côtés. On récolte ce qu'on sème, Elio."]] },
      { t: 'defend', at: 'marche', dur: 40, n: 3, every: 8, gang: -1, allies: true, obj: 'Tiens le marché pendant que les Artisans éteignent le feu' },
      { t: 'fight', at: 'marche', n: 5, gang: -1, allies: true, boss: 'Le Bras droit du Comte', bossHp: 650, obj: 'Le Bras droit du Comte arrive · fais-le tomber' },
      { t: 'talk', lines: [['Luciano Bianchi', "Le Comte s'enfuit par le lac ! Il a pris le vapeur de 21 h, l'Étoile du Léman, direction Lausanne-Ouchy."], ['Luciano Bianchi', "Jürg t'attend au débarcadère. C'est maintenant ou jamais."]] },
      { t: 'pay', money: 3000, txt: 'Le marché est sauvé.' }] },
    { id: 'g3', title: 'La Bataille du Léman', giver: 'debarcadere', who: 'Jürg Wyss', cast: 'jurg', story: true, war: true, need: 'g2', steps: [
      { t: 'talk', lines: [['Jürg Wyss', "Le vapeur largue les amarres ! Saute à bord, Elio. Le Comte Noir est sur le pont, avec ce qui reste de la Coalition."], ['Elio Moretti', "Cette fois, il ne descendra pas à Ouchy."]] },
      { t: 'hook', fn: 'board' }] },
    { id: 'mn1', title: 'Les cadeaux du Père Noël', giver: 'marche', who: 'Le Père Noël', fete: 'noel', steps: [
      { t: 'talk', lines: ["Ho ho ho ! Mon traîneau a fait un écart au-dessus du quai et huit cadeaux sont tombés dans Montreux.", "La Triade les cherche déjà pour les revendre. Retrouve-les avant eux !"] },
      { t: 'collect', at: 'marche', n: 8, spread: 90, item: 'cadeau', time: 150, obj: 'Retrouve les 8 cadeaux tombés du traîneau' },
      { t: 'fight', at: 'marche', n: 3, gang: 1, obj: 'La Triade veut les cadeaux : défends le marché de Noël' },
      { t: 'pay', money: 800, txt: 'Le Père Noël te réserve un cadeau spécial au QG.' }] },
    { id: 'mf1', title: 'Sécurité du Festival du Lac', giver: 'scene', who: 'La régisseuse', fete: 'festival', steps: [
      { t: 'talk', lines: ["Le Syndicat de la Riviera veut saboter le concert de ce soir. Les techniciens ont vu des hommes en rouge derrière la scène.", "Protège la scène, et je te laisse monter jouer un morceau !"] },
      { t: 'fight', at: 'scene', n: 5, gang: 2, obj: 'Protège la scène du Festival du Lac' },
      { t: 'pay', money: 900, txt: 'Tu as un pass « Artiste » : monte sur scène quand tu veux.' }] },
  ],
  // v39 : l'histoire de Vevey (1800) · Margaux et la Confrérie du Raisin d'Or contre trois gangs (v45 : plus d'action)
  vevey: [
    { id: 've1', title: 'Le marché de la Grand-Place', giver: 'marche', who: 'Margaux, la vigneronne', story: true, steps: [
      { t: 'talk', lines: ["Tu es l'ami des Moretti ? Alors écoute. Le samedi, la Grand-Place est le plus beau marché du Léman… et le Clan de la Grande-Place y prend sa part sur chaque cageot.", "Leur chef, on l'appelle le Boucher. Ma Confrérie du Raisin d'Or vend son vin ici depuis deux cents ans. Aide-nous à les chasser."] },
      { t: 'fight', at: 'marche', waves: [3, 3], gang: 1, bossId: 'boucher', obj: 'Chasse le Clan de la Grande-Place · le Boucher' },
      { t: 'talk', lines: [['Le Boucher', "Tu crois que le marché est à Margaux ? Le Clan paie les Chapeliers, et les Chapeliers paient plus haut que toi."], "Bien joué ! Mais le Clan n'est qu'une façade. Les bouteilles volées partent dans les vignes, sous le Temple Saint-Martin."] },
      { t: 'pay', money: 900, txt: 'Margaux te glisse une bouteille de la Confrérie et une enveloppe.' }] },
    { id: 've2', title: 'Les caves de Saint-Martin', giver: 'st_martin', who: 'Le sacristain de Saint-Martin', story: true, need: 've1', steps: [
      { t: 'talk', lines: ["Chaque nuit, des ombres descendent de nos vignes avec des caisses. Les Rats de la Veveyse cachent leurs bouteilles volées entre les ceps.", "Trouve-les avant qu'ils ne les vendent à Lausanne."] },
      { t: 'collect', at: 'vignes', n: 3, spread: 30, item: 'caisse de vin volée', time: 100, obj: 'Retrouve les 3 caisses cachées dans les vignes' },
      { t: 'fight', at: 'vignes', waves: [3, 2], gang: 0, obj: 'Les Rats de la Veveyse reviennent chercher leurs caisses' },
      { t: 'chase', at: 'vignes', who: 'Un Rat de la Veveyse', gang: 0, obj: 'Un Rat file avec la dernière bouteille : rattrape-le' },
      { t: 'talk', lines: [['Un Rat de la Veveyse', "Aïe ! Va voir le Roi, si t'as du courage… À l'embouchure de la Veveyse, sous les arbres."]] },
      { t: 'pay', money: 1100, txt: 'La Confrérie récupère sa cuvée.' }] },
    { id: 've3', title: 'Le Roi des Rats', giver: 'veveyse', who: 'Un pêcheur de la Veveyse', story: true, need: 've2', steps: [
      { t: 'talk', lines: ["Le Roi des Rats tient l'embouchure. Il prend une taxe sur chaque barque qui remonte la rivière.", "Son hangar à barques est plein d'essence volée. Fais-le sauter : il sortira, et tu l'auras."] },
      { t: 'plant', at: 'veveyse', fuse: 12, r: 24, guards: 3, gang: 0, obj: 'Pose la charge contre le hangar à barques des Rats', boom: 'Le hangar des Rats flambe au bord du lac !' },
      { t: 'fight', at: 'veveyse', waves: [3, 3], gang: 0, bossId: 'roi', obj: "Le Roi des Rats sort de son trou · fais-le tomber" },
      { t: 'talk', lines: [['Le Roi des Rats', "Les Chapeliers m'ont promis de l'or… Ils se réunissent au Château de l'Aile. Je peux t'en dire plus, si tu me laisses vivre."]] },
      { t: 'choice', key: 'roi', who: 'Elio Moretti', q: 'Le Roi des Rats veut négocier.', opts: [
        { txt: 'En faire ton indic chez les Chapeliers', v: 'indic', lines: [['Le Roi des Rats', "Le Chapelier a un fils… non, il a un otage. Méfie-toi de la Rue du Lac."]] },
        { txt: 'Le livrer à la police de Vevey', v: 'police', lines: [['Le Roi des Rats', "Les Chapeliers vont te trouver avant que tu ne les trouves."]] }] },
      { t: 'pay', money: 1500, txt: 'Les pêcheurs t’offrent une friture du lac.' }] },
    { id: 've3b', title: "L'enlèvement de Lucien", giver: 'rue_du_lac', who: 'Margaux, la vigneronne', story: true, need: 've3', steps: [
      { t: 'talk', lines: ["Ils ont pris Lucien, mon fils ! Les Chapeliers l'ont poussé dans une voiture sur la Rue du Lac.", "Ils veulent les caves de la Confrérie en échange. Ramène-le-moi, je t'en supplie."] },
      { t: 'fight', at: 'rue_du_lac', n: 4, gang: 2, obj: 'Les Chapeliers bloquent la Rue du Lac' },
      { t: 'chase', at: 'rue_du_lac', who: 'Le ravisseur', gang: 2, obj: "Le ravisseur s'enfuit avec Lucien : rattrape-le" },
      { t: 'fight', at: '@last', n: 3, gang: 2, obj: 'Libère Lucien des Chapeliers' },
      { t: 'talk', lines: [['Lucien', "Maman disait que tu viendrais…"], "Merci. Les Chapeliers ont signé leur perte. Leur registre est au Château de l'Aile : prends-le."] },
      { t: 'pay', money: 1600, txt: 'Lucien est rentré chez lui.' }] },
    { id: 've4', title: "Le registre du Château de l'Aile", giver: 'chateau_aile', who: 'La gardienne du château', story: true, need: 've3b', steps: [
      { t: 'talk', lines: ["Les Chapeliers du Quai se réunissent dans nos salons comme si le château leur appartenait.", "Leur registre est caché ici : chaque commerçant racketté de Vevey y est écrit. Porte-le à l'Hôtel de Ville, et tiens bon jusqu'à ce que le syndic l'ait mis au coffre."] },
      { t: 'collect', at: 'chateau_aile', n: 1, spread: 8, item: 'registre des Chapeliers', obj: "Prends le registre près du Château de l'Aile" },
      { t: 'run', at: 'hotel_de_ville', time: 80, obj: "Cours à l'Hôtel de Ville avec le registre" },
      { t: 'defend', at: 'hotel_de_ville', dur: 35, n: 3, every: 8, gang: 2, obj: "Les Chapeliers attaquent l'Hôtel de Ville : protège le registre" },
      { t: 'pay', money: 2000, txt: 'Le syndic ouvre une enquête. Les Chapeliers sont furieux.' }] },
    { id: 've5', title: 'Le Chapelier', giver: 'debarcadere', who: 'Margaux, la vigneronne', story: true, need: 've4', steps: [
      { t: 'talk', if: ['roi', 'indic'], lines: [['Le Roi des Rats', "Psst. Le Chapelier a posté des tireurs sur le quai. Ils arriveront par vagues."]] },
      { t: 'talk', lines: ["Le Chapelier sait que c'est toi. Il t'attend sur le quai, avec tous ses hommes, devant le lac.", "Termine ça, et Vevey sera libre. La Confrérie te nommera membre d'honneur."] },
      { t: 'fight', at: 'quai', waves: [4, 3, 3], gang: 2, bossId: 'chapelier', obj: 'Fais tomber le Chapelier sur le quai de Vevey' },
      { t: 'talk', lines: [['Le Chapelier', "Tu crois avoir gagné ? Je ne suis qu'un chapeau parmi d'autres… Le Comte Noir paie tout le monde sur ce lac."]] },
      { t: 'choice', key: 'chapelier', who: 'Elio Moretti', q: 'Le Chapelier est à terre devant la fourchette.', opts: [
        { txt: 'Le livrer au syndic avec son registre', v: 'police', lines: [["Le Chapelier", "Le Comte me sortira de là avant Noël."]] },
        { txt: 'Le mettre dans le premier vapeur pour la France', v: 'exil', lines: [["Le Chapelier", "Évian… Il y a pire, comme exil. On se reverra, Moretti."]] }] },
      { t: 'talk', lines: ["VEVEY 1800 · Vevey est à toi. La Grand-Place, la Veveyse et le quai parlent ton nom."] },
      { t: 'pay', money: 5000, txt: 'Vevey conquise !' }] },
    { id: 'vs3', title: 'Les couverts du lac', giver: 'quai', who: 'Une touriste', steps: [
      { t: 'talk', lines: ["Un voleur a renversé ma boîte de couverts d'argent le long du quai, près de la grande fourchette plantée dans le lac !", "Il y en a partout. Tu peux m'aider ?"] },
      { t: 'collect', at: 'quai', n: 5, spread: 45, item: "couvert d'argent", time: 110, obj: "Ramasse les 5 couverts d'argent sur le quai" },
      { t: 'pay', money: 500, txt: 'La touriste te prend en photo devant la fourchette.' }] },
    { id: 'vs4', title: 'Le chocolat du collège', giver: 'rue_du_lac', who: 'Le chocolatier', need: 've1', steps: [
      { t: 'talk', lines: ["La fête du collège commence et mon chocolat chaud refroidit ! Tu cours plus vite que mon triporteur."] },
      { t: 'run', at: 'college', time: 70, obj: 'Apporte le chocolat chaud au collège' },
      { t: 'pay', money: 350, txt: 'Les élèves t’applaudissent.' }] },
    { id: 'vs5', title: 'Les pickpockets de la Grand-Place', giver: 'hotel_de_ville', who: 'Le garde municipal', steps: [
      { t: 'talk', lines: ["Des pickpockets du Clan travaillent la foule de la Grand-Place. Je suis seul de garde aujourd'hui."] },
      { t: 'fight', at: 'marche', n: 3, gang: 1, obj: 'Attrape les pickpockets de la Grand-Place' },
      { t: 'pay', money: 450, txt: 'Le garde te serre la main.' }] },
    { id: 'vs9', title: 'Le collecteur des Chapeliers', giver: 'fourchette', who: 'Le marchand de glaces', need: 've1', steps: [
      { t: 'talk', lines: ["Le collecteur des Chapeliers vient de vider ma caisse. Il descend le quai avec la recette de tous les kiosques !", "Il court vite, mais il fume trop."] },
      { t: 'chase', at: 'quai', who: 'Le collecteur', gang: 2, obj: 'Rattrape le collecteur des Chapeliers' },
      { t: 'pay', money: 800, txt: 'Les kiosques du quai récupèrent leur recette.' }] },
    { id: 'qa_ve1', title: 'La canne du quai', giver: 'quai', who: 'Le gardien du quai', steps: [
      { t: 'talk', lines: ["Un farceur a volé la canne en bronze qu'on pose près de la statue du quai pour les photos. Les touristes sont désespérés !", "Il court vers le marché avec. Ramène-la !"] },
      { t: 'chase', at: 'quai', who: 'Le farceur', gang: 1, obj: 'Rattrape le farceur à la canne' },
      { t: 'pay', money: 480, txt: 'Les touristes reprennent leurs photos.' }] },
    { id: 'qa_ve2', title: 'Les vendangeurs en retard', giver: 'vignes', who: 'Hélène, vigneronne', steps: [
      { t: 'talk', lines: ["La grêle arrive et mes vendangeurs sont restés à la Fête au village. Il reste des caissettes de raisin entre les rangs.", "Ramasse-les avant l'orage, je te paie en francs et en chasselas."] },
      { t: 'collect', at: 'vignes', n: 6, spread: 60, item: 'caissette de raisin', time: 110, obj: 'Ramasse les 6 caissettes avant la grêle' },
      { t: 'pay', money: 550, txt: 'Hélène te réserve une bouteille de la cuvée.' }] },
    { id: 'qa_ve3', title: 'Le bateau de 17 heures', giver: 'gare', who: 'Une voyageuse pressée', steps: [
      { t: 'talk', lines: ["Mon train avait du retard et mon bateau pour Montreux part dans une minute ! Ma valise est trop lourde…", "Tu cours la porter au débarcadère ? Je te suis !"] },
      { t: 'run', at: 'debarcadere', time: 60, obj: 'Porte la valise au débarcadère avant le départ du bateau' },
      { t: 'pay', money: 400, txt: 'La voyageuse attrape son bateau de justesse.' }] },
    { id: 'ven1', title: 'Les boules de la Grand-Place', giver: 'marche', who: 'Le lutin du marché', fete: 'noel', steps: [
      { t: 'talk', lines: ["Joyeux Noël ! Le Clan a volé les boules du grand sapin de la Grand-Place et les a semées dans les rues.", "Retrouve-les avant la nuit !"] },
      { t: 'collect', at: 'marche', n: 6, spread: 70, item: 'boule de Noël', time: 120, obj: 'Retrouve les 6 boules de Noël' },
      { t: 'pay', money: 600, txt: 'Le sapin de Vevey brille de nouveau.' }] },
    { id: 'vef1', title: 'La fête des vendanges', giver: 'scene', who: "L'organisatrice", fete: 'festival', steps: [
      { t: 'talk', lines: ["La fête des vendanges commence et les Chapeliers veulent racketter les musiciens.", "Protège la scène, s'il te plaît !"] },
      { t: 'fight', at: 'scene', n: 4, gang: 2, obj: 'Protège la scène de la fête des vendanges' },
      { t: 'pay', money: 700, txt: 'Les vignerons t’offrent le premier verre.' }] },
  ],
  // v33 : la bataille finale à bord du vapeur (quête lancée en montant à bord)
  vapeur: [
    { id: 'w3', title: 'La Bataille du Léman', giver: null, who: 'Jürg Wyss', story: true, war: true, steps: [
      { t: 'talk', lines: [['Elio Moretti', "Comte ! Ton bateau ne touchera jamais Ouchy."], ['Le Comte Noir', "Le petit Moretti… Ton père aussi aimait les grands discours. Il est au fond du lac depuis vingt ans."]] },
      { t: 'fight', at: 'proue', n: 5, gang: 0, allies: true, obj: 'Repousse les Contrebandiers à la proue' },
      { t: 'fight', at: 'pont', n: 5, gang: 1, allies: true, obj: 'La Triade tient le pont : dégage-le' },
      { t: 'fight', at: 'poupe', n: 4, gang: 3, allies: true, boss: 'Le Comte Noir', cast: 'comte', bossHp: 1400, obj: 'Le Comte Noir à la poupe · fais-le tomber' },
      { t: 'talk', lines: [['Le Comte Noir', "Assez… Assez ! Oui, j'ai donné l'ordre pour ton père. Il refusait de partager le lac."], ['Le Comte Noir', "Alors, Moretti ? Tu vas faire comme lui… ou comme moi ?"]] },
      { t: 'choice', key: 'final', who: 'Elio Moretti', q: 'Le Comte Noir est à ta merci, au-dessus des eaux noires du Léman.', opts: [
        { txt: "Le livrer à la justice, à Ouchy", v: 'justice', lines: [['Elio Moretti', "Tu vas vivre, Comte. Et tu vas tout raconter à un juge."]] },
        { txt: 'Le laisser au lac, comme mon père', v: 'lac', lines: [['Elio Moretti', "Dis bonjour à mon père."]] }] },
      { t: 'hook', fn: 'ending' },
      { t: 'pay', money: 10000, txt: 'La Riviera a un nouveau maître.' }] },
  ],
};
installRivieraVoices(Q);
const NICE = { gare: 'la gare', marche: 'la Place du Marché', debarcadere: 'le débarcadère', port: 'le port', vignes: 'les vignes', grand_rue: 'la Grand-Rue', epicerie: "l'épicerie Da Silva", cimetiere: 'le cimetière', ecole: "l'école", college: 'le collège', arvel18: "la Route d'Arvel 18", tours_bleues: 'les tours bleues', carroz13: 'le Carroz 13', hotel_de_ville: "l'Hôtel de Ville", eglise: "l'église", eglise_st_vincent: "l'église St-Vincent", rue_du_marche: 'la Rue du Marché', scene: 'la scène', quai: 'le quai', st_martin: 'le Temple Saint-Martin', chateau_aile: "le Château de l'Aile", veveyse: 'l’embouchure de la Veveyse', rue_du_lac: 'la Rue du Lac', grand_place: 'la Grand-Place', metropole: 'le Métropollle', fourchette: 'la fourchette', proue: 'la proue', pont: 'le pont', poupe: 'la poupe' };

// ------------------------------------------------------------------ décor vivant
// C = { sc, D, g, Y, hz, hAt, solids, free(x,z) }
function resolveSpots(C) {
  const { D, hAt, free } = C, L = D.landmarks || {}, P = {};
  for (const k in L) if (L[k] && typeof L[k][0] === 'number') P[k] = [L[k][0], L[k][1]];
  if (L.tours_bleues && L.tours_bleues.length) { const t = L.tours_bleues.filter(Boolean); if (t.length) P.tours_bleues = [t.reduce((a, q) => a + q[0], 0) / t.length, t.reduce((a, q) => a + q[1], 0) / t.length]; }
  const areas = D.areas || [], g0 = P.gare || [0, 0];
  const water = (x, z) => { const h = hAt(x, z); return h !== null && h < .25; };
  // port : marina, sinon débarcadère, sinon bord de l'eau le plus proche du centre
  if (!P.port) { const m = areas.find(a => /marina|harbour/.test(a.kind)); if (m) P.port = cen(m.p); }
  const shore = () => { let best = null, bd = 1e9; for (let x = -400; x <= 400; x += 8) for (let z = -400; z <= 500; z += 8) { if (water(x, z)) continue; const h = hAt(x, z); if (h === null || h > 1.6) continue; if (!(water(x + 8, z) || water(x - 8, z) || water(x, z + 8) || water(x, z - 8))) continue; const d = Math.hypot(x - g0[0], z - g0[1]); if (d < bd) { bd = d; best = [x, z]; } } return best; };
  const sh = shore();
  if (!P.debarcadere) { const pr = areas.find(a => a.kind === 'pier'); P.debarcadere = pr ? cen(pr.p) : sh; }
  if (!P.port) P.port = P.debarcadere || sh;
  if (!P.vignes) { const v = areas.find(a => a.kind === 'vineyard'); if (v) P.vignes = cen(v.p); else { let best = null, bh = -1; for (let x = -340; x <= 340; x += 12) for (let z = -400; z <= 400; z += 12) { const h = hAt(x, z); if (h !== null && h > bh && h < 160 && free(x, z)) { bh = h; best = [x, z]; } } P.vignes = best; } }
  if (!P.grand_rue) { const r = (D.roads || []).find(r => /grand.?rue/i.test(r.n || '')); if (r) P.grand_rue = along(r.p, plen(r.p) / 2); }
  if (!P.rue_du_marche) { const r = (D.roads || []).find(r => /rue du march/i.test(r.n || '')); if (r) P.rue_du_marche = along(r.p, plen(r.p) / 2); }
  if (!P.marche) P.marche = P.rue_du_marche || P.grand_rue;
  if (!P.eglise) { const q = (D.pois || []).find(q => /worship|church/.test(q.kind)); if (q) P.eglise = [q.x, q.z]; }
  if (!P.eglise_st_vincent) P.eglise_st_vincent = P.eglise;
  if (!P.hotel_de_ville) { const q = (D.pois || []).find(q => /townhall/.test(q.kind)); if (q) P.hotel_de_ville = [q.x, q.z]; }
  if (!P.ecole && P.college) P.ecole = P.college; if (!P.college && P.ecole) P.college = P.ecole;
  // tout point inexploitable retombe sur la gare (le jeu reste jouable avec des cartes incomplètes)
  for (const k of Object.keys(NICE)) if (!P[k]) P[k] = null;
  // décale chaque point vers un endroit libre (pas dans un bâtiment, pas dans l'eau)
  for (const k in P) { const q = P[k]; if (!q) continue; if (free(q[0], q[1]) && !water(q[0], q[1])) { P[k] = [q[0], q[1]]; continue; }
    let ok = null; for (let r = 3; r < 60 && !ok; r += 3) for (let a = 0; a < 6.28 && !ok; a += .4) { const x = q[0] + Math.cos(a) * r, z = q[1] + Math.sin(a) * r; if (hAt(x, z) !== null && free(x, z) && !water(x, z)) ok = [x, z]; } P[k] = ok || [q[0], q[1]]; }
  return P;
}

function decorate(C) {
  const { sc, D, g, Y, hz, hAt, free } = C, id = sc.id, P = C.P, M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), V = new THREE.Vector3(), E = new THREE.Euler(), SC = new THREE.Vector3(1, 1, 1);
  const water = (x, z) => { const h = hAt(x, z); return h !== null && h < .25; };
  const put = (im, i, x, y, z, ry = 0, s = 1) => { E.set(0, ry, 0); Qt.setFromEuler(E); SC.set(s, s, s); M.compose(V.set(x, y, z), Qt, SC); im.setMatrixAt(i, M); };
  const inst = (geo, mat, list, f) => { if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((q, i) => f(im, i, q)); im.castShadow = true; im.receiveShadow = true; g.add(im); return im; };
  // ---- devantures : vitrines, stores colorés et enseignes au rez des immeubles des rues commerçantes
  const spots = [];
  try { shopfronts(C, spots); } catch (e) { console.warn('devantures', e); }
  // ---- terrasses de café : tables, chaises, parasols devant les cafés, restaurants et bars, et le long du quai
  for (const q of D.pois || []) if (/cafe|restaurant|bar|pub|ice_cream|bakery/.test(q.kind)) spots.push([q.x, q.z, q.name]);
  const quais = (D.roads || []).filter(r => /quai/i.test(r.n || '') && r.p && r.p.length > 1);
  for (const r of quais) { const L = plen(r.p); for (let d = 20; d < L; d += 55) { const [x, z] = along(r.p, d); spots.push([x, z, '']); } }
  const tables = [], chairs = [], paras = [], seats = [];
  for (const [sx, sz] of spots.slice(0, 40)) {
    let base = null; for (let r = 3; r < 16 && !base; r += 1.5) for (let a = 0; a < 6.28 && !base; a += .5) { const x = sx + Math.cos(a) * r, z = sz + Math.sin(a) * r; if (free(x, z) && free(x + 2.5, z) && free(x - 2.5, z) && !water(x, z) && hAt(x, z) !== null) base = [x, z]; }
    if (!base) continue;
    for (let k = 0; k < 3; k++) { const x = base[0] + (k - 1) * 2.6, z = base[1]; if (!free(x, z) || water(x, z)) continue; const y = Y + hz(x, z); tables.push([x, y, z]); paras.push([x, y, z, (tables.length * 3) % 4]);
      for (const s of [-1, 1]) { chairs.push([x, y, z + s * .75, s > 0 ? Math.PI : 0]); if ((tables.length + s) % 3) seats.push([x, y, z + s * .75, s > 0 ? Math.PI : 0]); } }
  }
  const tableG = mergeGeometries([new THREE.CylinderGeometry(.45, .45, .04, 14).translate(0, .74, 0), new THREE.CylinderGeometry(.04, .04, .72, 6).translate(0, .37, 0), new THREE.CylinderGeometry(.25, .25, .03, 10).translate(0, .015, 0)]);
  C.seats = seats;
  inst(tableG, std(0xdedad2, { m: .6, r: .35 }), tables, (im, i, q) => put(im, i, q[0], q[1], q[2]));
  const chairG = mergeGeometries([new THREE.BoxGeometry(.42, .04, .42).translate(0, .45, 0), new THREE.BoxGeometry(.42, .45, .04).translate(0, .68, -.2), ...[[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]].map(([a, b]) => new THREE.BoxGeometry(.03, .45, .03).translate(a, .22, b))]);
  inst(chairG, std(0x3a3a3a, { m: .5, r: .4 }), chairs, (im, i, q) => put(im, i, q[0], q[1], q[2], q[3]));
  const paraG = mergeGeometries([new THREE.ConeGeometry(1.4, .5, 8, 1, true).translate(0, 2.55, 0), new THREE.CylinderGeometry(.025, .025, 2.4, 5).translate(0, 1.2, 0)]);
  const PCOL = [0xc8102e, 0xf2efe6, 0x2a6a4a, 0x1a3a6a];
  for (let c = 0; c < 4; c++) inst(paraG, std(PCOL[c], { r: .8, x: { side: THREE.DoubleSide } }), paras.filter(p => p[3] === c), (im, i, q) => put(im, i, q[0], q[1], q[2], q[0]));
  // ---- vignes en terrasses : rangées de ceps sur les parcelles (ou les pentes au-dessus de la ville)
  const vines = [], vArea = (D.areas || []).filter(a => a.kind === 'vineyard').map(a => ({ ...a, bb: bbOf(a.p) })), cap = 5500;
  const vTot = vArea.reduce((t, a) => t + (a.bb[1] - a.bb[0]) * (a.bb[3] - a.bb[2]) * .6, 0), rowS = Math.max(2.4, Math.sqrt(vTot / cap / 4 * 2.4) * 1.0 * Math.sqrt(2.4 / 2.4) * (vTot / cap / 4 > 2.4 ? 1 : 1)), segL = 4;
  const vineOk = (x, z) => free(x, z) && !water(x, z) && hAt(x, z) !== null && !C.onRoad(x, z);
  if (vArea.length) { const rs = Math.max(2.4, vTot / cap / segL); const g0 = P.gare || [0, 0]; vArea.sort((a, b) => Math.hypot(cen(a.p)[0] - g0[0], cen(a.p)[1] - g0[1]) - Math.hypot(cen(b.p)[0] - g0[0], cen(b.p)[1] - g0[1]));
    for (const a of vArea) { const [x0, x1, z0, z1] = a.bb; for (let z = z0 + 1; z < z1 && vines.length < cap; z += rs) for (let x = x0 + 2; x < x1; x += segL) if (inPoly(a.p, x, z) && vineOk(x, z)) { const y = Y + hz(x, z), sl = Math.atan2(hz(x + 2, z) - hz(x - 2, z), 4); vines.push([x, y, z, sl]); } } }
  else if (P.vignes) { const [cx, cz] = P.vignes; for (let z = cz - 90; z < cz + 90 && vines.length < 3500; z += 2.4) for (let x = cx - 140; x < cx + 140; x += 1.3) { const h = hAt(x, z); if (h === null || h < 12) continue; const s = Math.abs(hz(x + 4, z) - hz(x - 4, z)) + Math.abs(hz(x, z + 4) - hz(x, z - 4)); if (s > 1.2 && vineOk(x, z)) vines.push([x, Y + h, z]); } }
  const vineG = new THREE.BoxGeometry(segL - .3, 1.05, .55).translate(0, .45, 0);
  inst(vineG, std(0x4a7a2a, { r: .95 }), vines, (im, i, q) => { E.set(0, 0, q[3] || 0); Qt.setFromEuler(E); SC.set(1, .9 + ((i * 37) % 10) / 40, 1); M.compose(V.set(q[0], q[1], q[2]), Qt, SC); im.setMatrixAt(i, M); });
  // ---- port : voiliers et bateaux à moteur sur l'eau, près du port et du débarcadère
  const boats = []; for (const c of [P.port, P.debarcadere]) { if (!c) continue; let n = 0; for (let r = 10; r < 120 && n < 22; r += 7) for (let a = 0; a < 6.28 && n < 22; a += 9 / r) { const x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r; if ((id!=='montreux'||!sc.debarcadere41||Math.hypot(x+106,z-174)>34) && water(x, z) && water(x + 5, z) && water(x - 5, z) && !boats.some(b => Math.hypot(b[0] - x, b[1] - z) < 6.5)) { boats.push([x, z, a + 1.57, n % 3]); n++; } } }
  const hullG = new THREE.CylinderGeometry(1.2, .6, 7, 8, 1).rotateX(Math.PI / 2).scale(1, .45, 1).translate(0, .25, 0);
  const deckG = new THREE.BoxGeometry(1.4, .5, 2.6).translate(0, .75, -.6), mastG = new THREE.CylinderGeometry(.05, .06, 9, 5).translate(0, 5, .4), sailG = new THREE.BufferGeometry();
  sailG.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.2, .5, 0, 9, .5, 0, 1.2, 3.4, 0, 1.2, .3, 0, 8, .3, 0, 1.2, -2.2], 3)); sailG.computeVertexNormals();
  boats.forEach(b => b.y = Y + .1);
  inst(hullG, std(0xf4f2ec, { r: .35 }), boats, (im, i, q) => put(im, i, q[0], q.y, q[1], q[2]));
  inst(deckG, std(0x8a6a48), boats, (im, i, q) => put(im, i, q[0], q.y, q[1], q[2]));
  const sb = boats.filter(b => b[3] !== 2); inst(mastG, std(0xc8c8c8, { m: .6 }), sb, (im, i, q) => put(im, i, q[0], q.y, q[1], q[2]));
  inst(sailG, std(0xffffff, { r: .9, x: { side: THREE.DoubleSide } }), sb, (im, i, q) => put(im, i, q[0], q.y, q[1], q[2]));
  C.boats = boats;
  // ---- le vapeur Belle Époque au débarcadère (roues à aubes, deux ponts, cheminée)
  if (P.debarcadere) { let best = null, bd = 1e9; const [dx, dz] = P.debarcadere; for (let r = 8; r < 60; r += 3) for (let a = 0; a < 6.28; a += .3) { const x = dx + Math.cos(a) * r, z = dz + Math.sin(a) * r; let ok = true; for (let k = -24; k <= 24 && ok; k += 6) ok = water(x + Math.cos(a + 1.57) * k, z + Math.sin(a + 1.57) * k); if (ok && r < bd) { bd = r; best = [x, z, a]; } }
    if(id==='montreux'&&sc.debarcadere41&&[-24,-12,0,12,24].every(k=>water(-113,173+k)))best=[-113,173,0];
    if (best) { const s = new THREE.Group(); s.position.set(best[0], Y, best[1]); s.rotation.y = -best[2]; g.add(s);
      const hullGeo=(width,depth,length=50)=>{
        if(id!=='montreux'||!sc.debarcadere41)return new THREE.BoxGeometry(width,depth,length);
        const w=width/2, sh=new THREE.Shape();sh.moveTo(0,-25);sh.bezierCurveTo(w*.77,-23,w,-17,w,-10);
        sh.lineTo(w,13);sh.bezierCurveTo(w,21,w*.68,24,0,25);sh.bezierCurveTo(-w*.68,24,-w,21,-w,13);
        sh.lineTo(-w,-10);sh.bezierCurveTo(-w,-17,-w*.77,-23,0,-25);
        return new THREE.ExtrudeGeometry(sh,{depth,curveSegments:6,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-depth/2,0);
      };
      const hull = new THREE.Mesh(hullGeo(6.5, 2.2), std(0xf6f4ee, { r: .4 })); hull.position.y = .6; s.add(hull);
      const keel = new THREE.Mesh(hullGeo(6.6, .5, 50.2), std(0x1a2a3a)); keel.position.y = id==='montreux'&&sc.debarcadere41?-.36:-.2; s.add(keel);
      const d1 = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.4, 34), std(0xffffff, { r: .4 })); d1.position.y = 2.9; s.add(d1);
      const win = new THREE.Mesh(new THREE.BoxGeometry(5.9, .9, 33), std(0x2a3a4a, { r: .2, m: .4 })); win.position.y = 3.1; s.add(win);
      const d2 = new THREE.Mesh(new THREE.BoxGeometry(6.2, .2, 38), std(0xd8c8a8)); d2.position.y = 4.2; s.add(d2);
      const fun = new THREE.Mesh(new THREE.CylinderGeometry(.8, .9, 4.5, 14), std(0xe8c868, { r: .4 })); fun.position.set(0, 6.4, 2); s.add(fun);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(.85, .85, .6, 14), std(0x1a1a1a)); top.position.set(0, 8.7, 2); s.add(top);
      for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 1.4, 20, 1, false, 0, Math.PI), std(0xf6f4ee)); w.rotation.z = Math.PI / 2; w.position.set(sd * 3.9, 1.2, 2); s.add(w); }
      const nm = label(id === 'montreux' ? 'LA RIVIERA · 1820' : id === 'vevey' ? 'LA VEVEYSE · 1800' : 'LE CHILLON · 1844', '#1a2a3a', 'rgba(246,244,238,.95)', 7); nm.position.set(0, 2.6, 26); s.add(nm);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), new THREE.MeshBasicMaterial({ map: ctex(64, 44, x => { x.fillStyle = '#d52b1e'; x.fillRect(0, 0, 64, 44); x.fillStyle = '#fff'; x.fillRect(27, 8, 10, 28); x.fillRect(18, 17, 28, 10); }), side: THREE.DoubleSide })); flag.position.set(0, 6.4, -24); s.add(flag);
      C.steamer = s; C.solidsAdd({ x: best[0], z: best[1], r: 4, y0: Y - 2, top: Y + 5 }); } }
  // ---- Montreux : la halle du marché couvert (charpente métallique Belle Époque) au bord du quai
  if (id === 'montreux' && P.marche) { const [mx, mz] = P.marche; let ang = 0, bd = 1e9; for (const q of C.shore || []) { const d = Math.hypot(q[0] - mx, q[1] - mz); if (d < bd) { bd = d; ang = q[2]; } }
    const y = Y + hz(mx, mz), H = new THREE.Group(); H.position.set(mx, y, mz); H.rotation.y = ang + Math.PI / 2; g.add(H);
    const iron = std(0x2f4a44, { m: .6, r: .45 }), cols = [];
    for (let i = -3; i <= 3; i++) for (const s2 of [-1, 1]) { const c = new THREE.CylinderGeometry(.18, .24, 6.2, 8); c.translate(i * 7, 3.1, s2 * 8); cols.push(c); const rot = new THREE.Vector3(i * 7, 0, s2 * 8).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang + Math.PI / 2); C.solidsAdd({ x: mx + rot.x, z: mz + rot.z, r: .35, y0: y - 1, top: y + 6 }); }
    H.add(new THREE.Mesh(mergeGeometries(cols), iron));
    for (const s2 of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(46, .25, 10), std(0x5a6a6a, { m: .4, r: .5 })); r.position.set(0, 7, s2 * 4.6); r.rotation.x = s2 * .32; H.add(r); }
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(46.5, .6, .6), iron); ridge.position.y = 8.6; H.add(ridge);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(44, .35, .3), iron); for (const s2 of [-1, 1]) { const b2 = beam.clone(); b2.position.set(0, 6.1, s2 * 8); H.add(b2); }
    const sign = label('Marché couvert · 1890', '#e8c870', 'rgba(30,40,36,.9)', 8); sign.position.set(0, 10.4, 0); H.add(sign);
    C.solidsAdd({ x: mx, z: mz, r: 0, y0: y - 1, top: y - .5 }); }
  // ---- marché : étals rayés autour de la place (et de la Rue du Marché)
  const stalls = [];
  for (const c of [P.marche, id === 'villeneuve' ? P.rue_du_marche : null]) { if (!c) continue; let n = 0; for (let r = 5; r < 30 && n < 8; r += 3) for (let a = 0; a < 6.28 && n < 8; a += 1.1) { const x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r; if (free(x, z) && free(x + 1.6, z) && free(x - 1.6, z) && !water(x, z) && !stalls.some(s => Math.hypot(s[0] - x, s[1] - z) < 4.2)) { stalls.push([x, z, a]); n++; } } }
  const awn = ctex(128, 64, x => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f6f0e4' : '#c8102e'; x.fillRect(i * 16, 0, 16, 64); } });
  const prods = [0xe84a2a, 0xf2c22a, 0x6ac83a, 0xff8a2a, 0xf2e6c8, 0x8a2a5a];
  stalls.forEach((s, i) => { const y = Y + hz(s[0], s[1]), G = new THREE.Group(); G.position.set(s[0], y, s[1]); G.rotation.y = -s[2] + Math.PI / 2; g.add(G);
    const t = new THREE.Mesh(new THREE.BoxGeometry(3, .9, 1.2), std(0x8a6a48)); t.position.y = .45; G.add(t);
    for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(.85, .16, .9), std(prods[(i + k) % 6], { r: .6 })); f.position.set(-1 + k, .98, 0); G.add(f); }
    for (const sx of [-1.45, 1.45]) for (const sz of [-.6, .9]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.4, 5), std(0x5a4a3a)); p.position.set(sx, 1.2, sz); G.add(p); }
    const a = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), new THREE.MeshStandardMaterial({ map: awn, side: THREE.DoubleSide, roughness: .9 })); a.rotation.x = -Math.PI / 2 + .3; a.position.set(0, 2.45, .15); G.add(a);
    C.solidsAdd({ x: s[0], z: s[1], r: 1.4, y0: y - 1, top: y + 1 }); });
  C.stalls = stalls;
  // ---- réverbères et bancs le long des quais, avec lumière la nuit
  const lamps = [], benches = []; for (const r of quais) { const L = plen(r.p); for (let d = 8; d < L; d += 18) { const [x, z, a] = along(r.p, d), of = Math.max(3, (r.w || 5) / 2 + .8), ox = Math.cos(a) * of, oz = -Math.sin(a) * of; for (const sd of [1, -1]) { const X = x + ox * sd, Z = z + oz * sd; if (!water(X, Z) && free(X, Z) && !C.onRoad(X, Z)) { (Math.round(d / 18) % 2 ? benches : lamps).push([X, Y + hz(X, Z), Z, a]); break; } } } }
  const lampG = mergeGeometries([new THREE.CylinderGeometry(.06, .09, 4.2, 6).translate(0, 2.1, 0), new THREE.CylinderGeometry(.08, .22, .5, 6).translate(0, 4.4, 0)]);
  inst(lampG, std(0x1f2a24, { m: .6, r: .4 }), lamps, (im, i, q) => put(im, i, q[0], q[1], q[2]));
  const glow = inst(new THREE.SphereGeometry(.2, 8, 6).translate(0, 4.1, 0), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), lamps, (im, i, q) => put(im, i, q[0], q[1], q[2]));
  C.glow = glow;
  const benchG = mergeGeometries([new THREE.BoxGeometry(1.7, .06, .45).translate(0, .45, 0), new THREE.BoxGeometry(1.7, .4, .05).translate(0, .7, -.22), new THREE.BoxGeometry(.06, .45, .4).translate(-.75, .22, 0), new THREE.BoxGeometry(.06, .45, .4).translate(.75, .22, 0)]);
  inst(benchG, std(0x6a4a2a, { r: .8 }), benches, (im, i, q) => put(im, i, q[0], q[1], q[2], q[3] + Math.PI / 2));
  C.benches = benches;
  // ---- promenade au bord du lac : balustrade, massifs de fleurs, palmiers en bac, statues et fontaine
  { const shore = [], seen = new Set();
    for (let x = -420; x <= 420; x += 4) for (let z = -420; z <= 520; z += 4) { const h = hAt(x, z); if (h === null || h < .25 || h > 4) continue; let wx = 0, wz = 0;
      for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (water(x + a, z + b)) { wx += a; wz += b; } if (!wx && !wz) continue;
      const key = Math.round(x / 8) + ',' + Math.round(z / 8); if (seen.has(key) || !free(x, z)) continue; seen.add(key); shore.push([x, z, Math.atan2(wx, wz)]); }
    C.shore = shore;
    const posts = [], rails = [], beds = [], flowers = [], tubs = [], trees = [];
    shore.forEach(([x, z, a], i) => { const y = Y + hz(x, z); posts.push([x, y, z, a]); rails.push([x, y, z, a]);
      const bx = x - Math.sin(a) * 3.2, bz = z - Math.cos(a) * 3.2; if (i % 2 === 0 && free(bx, bz) && !water(bx, bz) && !C.onRoad(bx, bz)) { const by = Y + hz(bx, bz); beds.push([bx, by, bz, a]); for (let f = 0; f < 9; f++) flowers.push([bx + Math.cos(a) * ((f % 3) - 1) * .9 + Math.sin(a) * (Math.floor(f / 3) - 1) * .35, by, bz - Math.sin(a) * ((f % 3) - 1) * .9 + Math.cos(a) * (Math.floor(f / 3) - 1) * .35, (i + f) % 5]); }
      else if (i % 5 === 1 && free(bx, bz) && !water(bx, bz)) tubs.push([bx, Y + hz(bx, bz), bz]);
      const tx = x - Math.sin(a) * 7, tz = z - Math.cos(a) * 7; if (i % 3 === 2 && free(tx, tz) && !water(tx, tz) && !C.onRoad(tx, tz)) trees.push([tx, Y + hz(tx, tz), tz]); });
    const trees2 = trees.slice(0, 160); if (id === 'montreux') { const pg2 = palmGeos2(); inst(pg2.tr.clone().scale(1.6, 2, 1.6), std(0x6a5030), trees2, (im, i, q) => put(im, i, q[0], q[1], q[2])); inst(pg2.cr.clone().scale(1.8, 1.8, 1.8).translate(0, 3.2, 0), std(0x3f7a2e, { x: { side: THREE.DoubleSide } }), trees2, (im, i, q) => put(im, i, q[0], q[1], q[2], i)); }
    else { inst(new THREE.CylinderGeometry(.2, .32, 4, 7).translate(0, 2, 0), std(0x7a6a52), trees2, (im, i, q) => put(im, i, q[0], q[1], q[2])); inst(new THREE.IcosahedronGeometry(3, 1).scale(1, .8, 1).translate(0, 5.6, 0), std(0x4a7a32, { r: .9 }), trees2, (im, i, q) => put(im, i, q[0], q[1], q[2], i, .85 + (i % 4) * .08)); }
    inst(new THREE.BoxGeometry(.12, 1, .12).translate(0, .5, 0), std(0xe8e4da, { r: .6 }), posts, (im, i, q) => put(im, i, q[0], q[1], q[2], q[3]));
    inst(new THREE.BoxGeometry(8.2, .1, .14).translate(0, 1, 0), std(0x2a3a34, { m: .6, r: .4 }), rails, (im, i, q) => put(im, i, q[0], q[1], q[2], q[3] + Math.PI / 2));
    inst(new THREE.BoxGeometry(3, .35, 1.2).translate(0, .17, 0), std(0x6a4a2a, { r: 1 }), beds, (im, i, q) => put(im, i, q[0], q[1], q[2], q[3] + Math.PI / 2));
    const FC = [0xe8203a, 0xf2c81a, 0xf27ab0, 0x8a4ae8, 0xffffff];
    for (let c = 0; c < 5; c++) inst(new THREE.IcosahedronGeometry(.22, 0).translate(0, .5, 0), std(FC[c], { r: .7 }), flowers.filter(f => f[3] === c), (im, i, q) => put(im, i, q[0], q[1], q[2], i));
    const pg = id === 'montreux' ? palmGeos2() : null;
    if (pg) { inst(pg.tub, std(0xd8c8a8), tubs, (im, i, q) => put(im, i, q[0], q[1], q[2])); inst(pg.tr, std(0x6a5030), tubs, (im, i, q) => put(im, i, q[0], q[1] + .6, q[2])); inst(pg.cr, std(0x3f7a2e, { x: { side: THREE.DoubleSide } }), tubs, (im, i, q) => put(im, i, q[0], q[1] + .6, q[2], i)); }
    // statues sur le quai : le chanteur au poing levé (Montreux), le pêcheur et la fontaine (Villeneuve)
    const statue = (at, name, pose) => { if (!at) return; const [x, z] = at, y = Y + hz(x, z), G = new THREE.Group(); G.position.set(x, y, z); g.add(G);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.6, 10), std(0x8a8478, { r: .9 })); ped.position.y = .8; G.add(ped);
      const hm = makeHuman({ skin: 0, hair: 0, hairCol: 0, beard: 0, build: 1, outfit: 5, shoes: 0, watch: false, chain: false, body: 0, hat: pose === 'fish' ? 1 : 0, glasses: 0, face: false });
      hm.g.userData.staticSculpture = true;
      hm.g.traverse(o => { if (o.isMesh) { o.material = std(0x6a5a3a, { m: .85, r: .35 }); } }); hm.g.position.y = 1.6; hm.g.scale.setScalar(1.25); G.add(hm.g);
      animate(hm, 'idle', .1); if (pose === 'fist') { hm.R.sh.rotation.x = -2.9; hm.R.sh.rotation.z = -.35; hm.L.sh.rotation.z = .5; } else if (pose === 'fish') { hm.R.sh.rotation.x = -1.2; const rod = new THREE.Mesh(new THREE.CylinderGeometry(.015, .03, 3, 5), std(0x6a5a3a, { m: .85 })); rod.position.set(0, -.5, .9); rod.rotation.x = 1.1; hm.R.el.add(rod); }
      for (let f = 0; f < 14; f++) { const a2 = f / 14 * 6.28, fl = new THREE.Mesh(new THREE.IcosahedronGeometry(.2, 0), std(FC[f % 5])); fl.position.set(Math.cos(a2) * 1.7, .25, Math.sin(a2) * 1.7); G.add(fl); }
      const l = label(name, '#ffe9b0', 'rgba(20,20,20,.7)', 3.8); l.position.y = 5.4; G.add(l); C.solidsAdd({ x, z, r: 1.4, y0: y - 1, top: y + 4 }); C.statues.push(hm); };
    C.statues = [];
    const sp = (k, n) => shore.length ? shore[Math.min(shore.length - 1, Math.floor(shore.length * k))] : null, inl = q => q && [q[0] - Math.sin(q[2]) * 6, q[1] - Math.cos(q[2]) * 6];
    let nearM = null; if (P.marche && shore.length) { let bd = 1e9; for (const q of shore) { const d = Math.hypot(q[0] - P.marche[0], q[1] - P.marche[1]); if (d < bd) { bd = d; nearM = q; } } }
    if (id === 'montreux') { statue((D.landmarks || {}).freddie ? (() => { const f = D.landmarks.freddie; if (free(f[0], f[1]) && !water(f[0], f[1])) return f; let b = null, bd = 1e9; for (const q of shore) { const d = Math.hypot(q[0] - f[0], q[1] - f[1]); if (d < bd) { bd = d; b = q; } } return b ? inl(b) : f; })() : inl(nearM), 'Statue du Chanteur', 'fist'); statue(inl(sp(.2)), 'Le Poète du Lac', 'idle'); }
    else { statue(inl(sp(.5)), 'Le Pêcheur de Villeneuve', 'fish'); }
    // fontaine fleurie
    const fav=inl(id==='montreux'?sp(.75):sp(.25)), offRoad=roadClearance(D.roads||[]);
    const fq=fav&&fountainSpot(...fav,2.8,{floor:(x,z)=>water(x,z)?null:Y+hz(x,z),free,offRoad,max:20});
    if(fq){ const [x, z] = fq, y = Y + hz(x, z);
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, .7, 20), std(0xd8d0bc)); b1.position.set(x, y + .35, z); g.add(b1);
      const wt = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, .1, 20), std(0x4a8ab8, { r: .1, m: .3 })); wt.position.set(x, y + .66, z); g.add(wt);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(.25, .35, 2.2, 10), std(0xd8d0bc)); col.position.set(x, y + 1.6, z); g.add(col);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(.9, .4, .35, 14), std(0xd8d0bc)); cup.position.set(x, y + 2.7, z); g.add(cup);
      C.jet = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.6, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: .5, depthWrite: false })); C.jet.position.set(x, y + 3.5, z); g.add(C.jet);
      C.solidsAdd({ x, z, r: 2.6, y0: y - 1, top: y + 1 }); } }
  // ---- châteaux : Chillon (Villeneuve) et le Châtelard (Montreux), silhouettes posées à leur vraie place
  const castle = (q, name, water0) => { if (!q) return; const [x, z] = q, h0 = hAt(x, z), y = Y + (h0 === null ? 0 : h0), G = new THREE.Group(); G.position.set(x, y, z); g.add(G);
    const stone = std(0xd8d0bc, { r: .9 }), roof = std(0x6a3a2a, { r: .8 });
    if (water0) { const rock = new THREE.Mesh(new THREE.CylinderGeometry(26, 30, 4, 12), std(0x7a7466, { r: 1 })); rock.position.y = 0; G.add(rock); }
    const keep = new THREE.Mesh(new THREE.BoxGeometry(10, 26, 10), stone); keep.position.y = 13; G.add(keep);
    const kr = new THREE.Mesh(new THREE.ConeGeometry(8, 8, 4), roof); kr.position.y = 30; kr.rotation.y = Math.PI / 4; G.add(kr);
    for (const [a, b, w, d, hh] of [[-14, 0, 6, 34, 14], [14, 0, 6, 34, 12], [0, 14, 30, 6, 12], [0, -14, 30, 6, 13]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), stone); m.position.set(a, hh / 2, b); G.add(m); const r = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 2.2, d + 1), roof); r.position.set(a, hh + 1.1, b); G.add(r); }
    for (const [a, b] of [[-16, -16], [16, -16], [-16, 16], [16, 16]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 18, 12), stone); t.position.set(a, 9, b); G.add(t); const c = new THREE.Mesh(new THREE.ConeGeometry(3.6, 6, 12), roof); c.position.set(a, 21, b); G.add(c); }
    const l = label(name, '#ffd36a', 'rgba(20,16,8,.85)', 14); l.position.y = 40; G.add(l); };
  if (id === 'villeneuve') castle(P.chillon, 'Château de Chillon', true); else if (id === 'montreux') castle(P.chatelard, 'Château du Châtelard', false);
  if (id === 'vevey') fork(C);
}

const SHOPS = ['Boulangerie du Lac', 'Pharmacie de la Gare', 'Tabac-Presse', 'Bijouterie Riviera', 'Coiffure Élégance', 'Fromagerie du Chablais', 'Chocolaterie du Léman', 'Boucherie Vaudoise', 'Fleurs du Quai', 'Pizzeria Bella Riva', 'Café du Commerce', 'Optique Léman', 'Banque du Léman', 'Librairie des Alpes', 'Tea-Room Belle Époque', 'Kebab du Port', 'Sushi du Lac', 'Glacier Riviera', 'Bureau de Change', 'Horlogerie Suisse', 'Épicerie fine', 'Boutique Mode', 'Brasserie de la Gare', 'Vins de Lavaux', 'Pressing', 'Cave à vins', 'Crêperie', 'Bar du Marché', 'Kiosque du Lac', 'Antiquités'];
const EAT = /Pizz|Café|Tea|Kebab|Sushi|Glacier|Brasserie|Crêpe|Bar |Burger|Sous-Marin|Métropollle|Restaurant|Bistrot|Trattoria/;
const AWN = [0xc8102e, 0x2a6a4a, 0x1a3a6a, 0xe8a81a, 0x8a2a5a, 0xf2efe6, 0x3a8ab8, 0x5a3a2a, 0xe86a3a, 0x2a2a2a];
const MAIN = /grand.?rue|avenue des alpes|avenue du casino|rue du march|place du march|rue de la gare|place de la gare|quai|rue du temple|place du temple|rue du lac|rue du quai|rue du th[ée]|avenue des planches|rue industrielle|rue des remparts|rue de l.ours|rue de la paix|place de la paix|avenue du midi|rue du pont/i;
function paintG(g, col) { const c = new THREE.Color(col), g2 = g.index ? g.toNonIndexed() : g, n = g2.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g2.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g2; }
function shopfronts(C, spots) {
  const { D, g, Y, sc } = C, pts = {}, PC = 8, id = sc.id;
  for (const r of D.roads || []) { if (!r.n || !MAIN.test(r.n) || !r.p || r.p.length < 2) continue; const L = plen(r.p); for (let d = 0; d <= L; d += 3) { const [x, z] = along(r.p, d); (pts[Math.floor(x / PC) + ',' + Math.floor(z / PC)] = pts[Math.floor(x / PC) + ',' + Math.floor(z / PC)] || []).push([x, z, r.n]); } }
  const nearRoad = (x, z) => { let b = null, bd = 7; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of pts[(Math.floor(x / PC) + i) + ',' + (Math.floor(z / PC) + j)] || []) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; b = q; } } return b; };
  const anyP = {}; for (const r of D.roads || []) { if (!r.p || r.p.length < 2 || /foot/.test(r.k || '')) continue; const L = plen(r.p); for (let d = 0; d <= L; d += 3) { const [x, z] = along(r.p, d); (anyP[Math.floor(x / PC) + ',' + Math.floor(z / PC)] = anyP[Math.floor(x / PC) + ',' + Math.floor(z / PC)] || []).push([x, z, r.n || '']); } }
  const nearAny = (x, z) => { let b = null, bd = 9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of anyP[(Math.floor(x / PC) + i) + ',' + (Math.floor(z / PC) + j)] || []) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; b = q; } } return b; };
  const realAll = (D.pois || []).filter(q => q.name && /src/.test('src') && (q.src === 'web' || /shop|restaurant|cafe|bar|fast_food|convenience|pharmacy|casino|bakery/.test(q.kind || '')) && !/hotel|memorial|police|post_office/.test(q.kind || ''));
  const cand = [];
  for (const s of C.solids) { if (!s.poly || s.top - s.y0 < 3.5) continue; const p = s.poly, [cx, cz] = cen(p); let best = null;
    const hasReal = realAll.some(q => q.x > s.bb[0] - 10 && q.x < s.bb[1] + 10 && q.z > s.bb[2] - 10 && q.z < s.bb[3] + 10); if (!hasReal && s.top - s.y0 < 6) continue;
    for (let i = 0; i < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az); if (L < 4.5) continue;
      let nx = -(bz - az) / L, nz = (bx - ax) / L; const mx = (ax + bx) / 2, mz = (az + bz) / 2; if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const r = nearRoad(mx + nx * 4, mz + nz * 4) || (hasReal ? nearAny(mx + nx * 4, mz + nz * 4) : null); if (r && (!best || L > best.L)) best = { mx, mz, nx, nz, L, ax, az, bx, bz, road: r[2] }; }
    if (best) cand.push({ ...best, y0: s.y0 + .3, real: hasReal }); }
  cand.sort((a, b) => (b.real ? 1 : 0) - (a.real ? 1 : 0));
  // enseignes demandées : le Métropollle (restaurant copié), et les chaînes sous des noms inventés
  const LM = D.landmarks || {}, want = id === 'montreux' ? [['Le Métropollle', LM.metropole || C.P.grand_rue], ['Big Léman Burger', LM.mcdo || C.P.gare], ['Sous-Marin du Lac', LM.subway || C.P.gare]] : (LM.mcdo ? [['Big Léman Burger', LM.mcdo]] : []);
  // vrais commerces OpenStreetMap (quand les données en ont) : chaque devanture prend le nom du commerce le plus proche
  const SHOPK = /shop|restaurant|cafe|bar|pub|fast_food|bakery|supermarket|convenience|pharmacy|bank|hairdresser|clothes|ice_cream|kiosk|butcher|florist|jewelry|optician|books|wine|chocolate|confectionery|beauty|shoes|tobacco|newsagent|deli|cheese|greengrocer|travel_agency|bureau_de_change|car_repair|hardware|gift|mobile_phone|electronics|laundry|dry_cleaning|tailor|watches|toys|sports|furniture|alcohol|beverages|pastry|seafood|variety_store|department_store|mall|art|photo|music|pet|stationery|cosmetics|perfumery|nightclub|casino|cinema|theatre/;
  const real = (D.pois || []).filter(q => q.name && SHOPK.test(q.kind || '')).map(q => ({ ...q, used: false }));
  const named = new Map(); for (const [n, at] of want) { if (!at) continue; let b = null, bd = 1e9; for (const c of cand) { if (named.has(c)) continue; const d = Math.hypot(c.mx - at[0], c.mz - at[1]); if (d < bd) { bd = d; b = c; } } if (b) named.set(b, n); }
  // tout est fusionné (vitrines, lumières, stores, enseignes dans un atlas) : quelques appels de dessin pour 90 boutiques
  let k = 0; const shops = [], wins = [], lits = [], awns = [], signs = [], list = [...named.keys(), ...cand.filter(c => !named.has(c))].slice(0, 96);
  const atlas = document.createElement('canvas'); atlas.width = 2048; atlas.height = 80 * Math.ceil(list.length / 4 || 1); const ax = atlas.getContext('2d');
  const Mx = new THREE.Matrix4(), Mr = new THREE.Matrix4(), hex = c => '#' + c.toString(16).padStart(6, '0');
  const realName = c => { let b = null, bd = 16; for (const q of real) { if (q.used) continue; const d = Math.hypot(q.x - c.mx, q.z - c.mz); if (d < bd) { bd = d; b = q; } } if (!b) return null; b.used = true; c.seat = b.outdoor_seating || /restaurant|cafe|bar|pub|ice_cream/.test(b.kind); return brand(b.name); };
  for (const c of named.keys()) for (const q of real) if (Math.hypot(q.x - c.mx, q.z - c.mz) < 16 && /m[ée]tropole|mc ?donald|subway/i.test(q.name)) q.used = true;
  list.forEach((c, si) => { const n = named.get(c) || realName(c) || SHOPS[(k++ * 7 + (id === 'montreux' ? 3 : 0)) % SHOPS.length], w = Math.min(c.L - 1.2, 7.5), ry = Math.atan2(c.nx, c.nz), spec = named.has(c);
    const ac = n === 'Le Métropollle' ? 0x1a1a1a : n === 'Big Léman Burger' ? 0xd8281a : n === 'Sous-Marin du Lac' ? 0x1a8a3a : AWN[(si * 3) % AWN.length];
    Mx.makeRotationY(ry).setPosition(c.mx + c.nx * .06, c.y0, c.mz + c.nz * .06);
    const T = (geo, y, z, rx = 0) => { if (rx) geo.rotateX(rx); geo.translate(0, y, z); geo.applyMatrix4(Mx); return geo; };
    wins.push(T(new THREE.PlaneGeometry(w, 2.3), 1.35, 0)); lits.push(T(new THREE.PlaneGeometry(w - .4, 1.8), 1.35, .01));
    awns.push(paintG(T(new THREE.BoxGeometry(w, .06, 1.4), 3.05, .62, .32), ac));
    const col = si % 4, row = Math.floor(si / 4), X0 = col * 512, Y0 = row * 80;
    ax.save(); ax.translate(X0, Y0); ax.beginPath(); ax.rect(0, 0, 512, 80); ax.clip();
    ax.fillStyle = spec ? (n === 'Le Métropollle' ? '#111' : hex(ac)) : '#f4efe4'; ax.fillRect(0, 0, 512, 80); if (n === 'Le Métropollle') { ax.strokeStyle = '#d8b45a'; ax.lineWidth = 6; ax.strokeRect(6, 6, 500, 68); }
    let fs = 50; ax.font = `800 ${fs}px Georgia,serif`; while (ax.measureText(n).width > 482 && fs > 20) { fs -= 2; ax.font = `800 ${fs}px Georgia,serif`; } ax.fillStyle = spec ? (n === 'Le Métropollle' ? '#e8c870' : '#fff') : hex(ac); ax.textAlign = 'center'; ax.textBaseline = 'middle'; ax.fillText(n, 256, 42); ax.restore();
    const sw = Math.min(w, 6), sg = new THREE.PlaneGeometry(sw, sw * 80 / 512), uv = sg.attributes.uv, H = atlas.height;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (X0 + uv.getX(i) * 512) / 2048, 1 - (Y0 + (1 - uv.getY(i)) * 80) / H);
    signs.push(T(sg, 3.75, .02));
    if (spec) { const l = label(n, n === 'Le Métropollle' ? '#e8c870' : '#ffffff', n === 'Le Métropollle' ? 'rgba(10,10,10,.9)' : hex(ac), 6); l.position.set(c.mx + c.nx * 1.2, c.y0 + 7.5, c.mz + c.nz * 1.2); g.add(l); }
    shops.push({ n, x: c.mx + c.nx * 2.5, z: c.mz + c.nz * 2.5 });
    if (EAT.test(n) || c.seat) spots.push([c.mx + c.nx * 3.2, c.mz + c.nz * 3.2, n]); });
  if (list.length) {
    const at = new THREE.CanvasTexture(atlas); at.colorSpace = THREE.SRGBColorSpace; at.anisotropy = 4;
    g.add(new THREE.Mesh(mergeGeometries(wins), std(0x5a6c78, { r: .12, m: .35 })));
    const lm = new THREE.Mesh(mergeGeometries(lits), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: .2, depthWrite: false })); g.add(lm); C.lit = [lm];
    const am = new THREE.Mesh(mergeGeometries(awns), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 })); am.castShadow = true; g.add(am);
    g.add(new THREE.Mesh(mergeGeometries(signs), new THREE.MeshBasicMaterial({ map: at }))); }
  C.shops = shops;
}

function palmGeos2() { const tr = new THREE.CylinderGeometry(.12, .18, 3.2, 6).translate(0, 1.6, 0), lv = [];
  for (let i = 0; i < 7; i++) { const l = new THREE.PlaneGeometry(.5, 2.2).translate(0, 1.1, 0).rotateX(1.1).rotateY(i / 7 * 6.28).translate(0, 3.2, 0); lv.push(l); }
  return { tr, cr: mergeGeometries(lv), tub: new THREE.CylinderGeometry(.55, .45, .6, 10).translate(0, .3, 0) }; }

// ------------------------------------------------------------------ PNJ : promeneurs, clients en terrasse, marchands, donneurs de quêtes
function people(C) {
  const { sc, D, g, Y, hz, P } = C, R = []; let k = 0;
  const look = (i, o = {}) => ({ skin: i % 6, hair: (i * 3) % 8, hairCol: (i * 5) % 9, beard: i % 4 === 0 ? 1 : 0, build: i % 3, outfit: [5, 11, 3, 6, 7, 12, 1, 10, 8][i % 9], shoes: i % 3, watch: i % 5 === 0, chain: false, body: i % 2, hat: i % 7 === 0 ? 3 : 0, glasses: i % 6 === 0 ? 1 : 0, face: false, ...o });
  const add = (x, z, ry, kind, o = {}) => { const h = makeHuman(look(k++, o.look)); h.g.position.set(x, Y + hz(x, z), z); h.g.rotation.y = ry; Object.assign(h.g.userData, { realOnly: !o.voice, realPriority: kind === 'sit' || o.voice ? 2 : 1 }); g.add(h.g); const n = { hm: h, x, z, ry, kind, ...o }; R.push(n); return n; };
  // clients en terrasse (assis), marchands, pêcheurs sur le débarcadère
  (C.seats || []).filter((_, i) => i % 2 === 0).slice(0, 6).forEach(s => { const n = add(s[0], s[2], s[3], 'sit'); n.hm.g.position.y = s[1] + .02; });
  (C.stalls || []).forEach((s, i) => { if (i % 2) return; const a = -s[2] + Math.PI / 2, x = s[0] - Math.sin(a) * 1.1, z = s[1] - Math.cos(a) * 1.1; add(x, z, a, 'vendor', { look: { outfit: 3 } }); });
  (C.benches || []).slice(0, 4).forEach(b => { const n = add(b[0], b[2], b[3] + Math.PI / 2, 'sit'); n.hm.g.position.y = b[1] - .02; });
  // promeneurs : sur les trottoirs et rues piétonnes, sinon les rues
  const paths = (D.roads || []).filter(r => r.p && r.p.length > 1 && plen(r.p) > 40).sort((a, b) => (/foot|pedestrian|living|quai/i.test((b.k || '') + (b.n || '')) ? 1 : 0) - (/foot|pedestrian|living|quai/i.test((a.k || '') + (a.n || '')) ? 1 : 0));
  const near = paths.filter(r => { const c = along(r.p, plen(r.p) / 2), g0 = P.gare || [0, 0]; return Math.hypot(c[0] - g0[0], c[1] - g0[1]) < 380; });
  for (let i = 0; i < 11 && near.length; i++) { const r = near[(i * 7) % near.length], L = plen(r.p), d = rand(0, L), [x, z] = along(r.p, d); add(x, z, 0, 'walk', { path: r.p, L, d, dir: i % 2 ? 1 : -1, sp: rand(1.1, 1.6), off: (i % 2 ? 1 : -1) * Math.min(2.5, (r.w || 5) / 2 - .4) }); }
  // promeneurs du bord du lac : ils suivent le quai (points de rive triés de proche en proche)
  if (C.shore && C.shore.length > 10) { const pts = C.shore.map(q => [q[0] - Math.sin(q[2]) * 4.5, q[1] - Math.cos(q[2]) * 4.5]); const path = [pts[0]], left = pts.slice(1);
    while (left.length && path.length < 400) { const l = path[path.length - 1]; let bi = 0, bd = 1e9; left.forEach((q, i) => { const d = Math.hypot(q[0] - l[0], q[1] - l[1]); if (d < bd) { bd = d; bi = i; } }); if (bd > 14) break; path.push(left.splice(bi, 1)[0]); }
    if (path.length > 8) { const L = plen(path); for (let i = 0; i < 5; i++) { const d = L * i / 5, [x, z] = along(path, d); add(x, z, 0, 'walk', { path, L, d, dir: i % 2 ? 1 : -1, sp: rand(.9, 1.3), off: 0, look: i % 3 === 0 ? { outfit: 11 } : undefined }); } } }
  for(const [name,key,line] of RIVIERA_VOICES[sc.id]?.people||[]){
    const a=P[key];if(!a)continue;
    let spot=null;
    for (const r of [5,8,11,15]) {
      for(let i=0;i<12;i++){const t=i*Math.PI/6,x=a[0]+r*Math.cos(t),z=a[1]+r*Math.sin(t);
        if(C.free(x,z)&&!forbidden(C,x,z)&&(C.hAt(x,z)??0)>.30 && !R.some(n=>Math.hypot(n.x-x,n.z-z)<3)){spot=[x,z];break;}}
      if(spot)break;
    }
    if(spot)add(spot[0],spot[1],0,'local',{voice:{name,line}});
  }
  C.people = R;
}

// ------------------------------------------------------------------ rues à capturer (R01 à R05) et drapeaux des gangs
function streets(C) {
  const { sc, D, g, Y, hz, P } = C, gangs = GANGS[sc.id], s = st();
  const byName = {}; for (const r of D.roads || []) { if (!r.n || !r.p || r.p.length < 2 || /foot|steps|path|track|service/.test(r.k || '') && !/quai|vigne|chemin/i.test(r.n)) continue; (byName[r.n] = byName[r.n] || []).push(r); }
  const groups = Object.entries(byName).map(([n, rs]) => { const best = rs.reduce((a, b) => plen(b.p) > plen(a.p) ? b : a); return { n, p: best.p, len: rs.reduce((a, b) => a + plen(b.p), 0), w: best.w || 6 }; }).filter(q => q.len > 30);
  // v45 : pas de rue à capturer près des maisons de famille (FORBID)
  const calm = q => { const [x, z] = along(q.p, plen(q.p) / 2); return (FORBID[sc.id] || []).every(([k, r]) => !P[k] || Math.hypot(x - P[k][0], z - P[k][1]) > r + 70); };
  const used = new Set(), out = [];
  for (const re of STREETS[sc.id]) { const c = groups.filter(q => !used.has(q.n) && re.test(q.n) && calm(q)).sort((a, b) => b.len - a.len)[0]; if (c) { used.add(c.n); out.push(c); } }
  for (const q of groups.filter(q => !used.has(q.n) && calm(q)).sort((a, b) => b.len - a.len)) { if (out.length >= 5) break; used.add(q.n); out.push(q); }
  const centers = gangs.map(G => P[G.at]).map((q, i) => q || [Math.cos(i * 2.1) * 150, Math.sin(i * 2.1) * 150]);
  C.ru = out.slice(0, 5).map((q, i) => {
    const id = sc.id + ':R0' + (i + 1), [x, z] = along(q.p, plen(q.p) / 2); let gi = 0, bd = 1e9; centers.forEach((c, j) => { const d = Math.hypot(c[0] - x, c[1] - z); if (d < bd) { bd = d; gi = j; } });
    // ligne « ruelle capturable » : ruban lumineux le long de la rue, à la couleur du propriétaire
    const pos = [], idx = []; const pts = []; for (let d = 0; d <= plen(q.p); d += 3) pts.push(along(q.p, d));
    pts.forEach(([px, pz, a], k) => { const nx = Math.cos(a) * .35, nz = -Math.sin(a) * .35; pos.push(px + nx, Y + hz(px + nx, pz + nz) + .12, pz + nz, px - nx, Y + hz(px - nx, pz - nz) + .12, pz - nz); if (k && k % 2) idx.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2, k * 2 - 1, k * 2 + 1); });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color: gangs[gi].col, transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 });
    const line = new THREE.Mesh(lg, mat); g.add(line);
    // drapeau au milieu de la rue (sur le côté)
    let fx = x, fz = z; for (let r = 3; r < 14; r += 1.5) { const a = along(q.p, plen(q.p) / 2)[2], X = x + Math.cos(a) * r, Z = z - Math.sin(a) * r; if (C.free(X, Z)) { fx = X; fz = Z; break; } }
    const fy = Y + hz(fx, fz), pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, 6, 6), std(0x2a2a2a, { m: .6 })); pole.position.set(fx, fy + 3, fz); g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshStandardMaterial({ color: gangs[gi].col, side: THREE.DoubleSide, emissive: gangs[gi].col, emissiveIntensity: .25 })); flag.position.set(fx + .9, fy + 5.3, fz); g.add(flag);
    const lab = label('R0' + (i + 1) + ' · ' + q.n, '#ffffff', 'rgba(10,14,22,.8)', 5); lab.position.set(fx, fy + 6.8, fz); g.add(lab);
    return { id, n: q.n, x: fx, z: fz, gi, line, flag, base: gangs[gi] };
  });
  paintRu(C);
}
function paintRu(C) { const gangs = GANGS[C.sc.id], s = st(); for (const r of C.ru || []) { const me = s.ru[r.id] === 'me', c = me ? 0xffc83a : gangs[r.gi].col; r.line.material.color.setHex(c); r.flag.material.color.setHex(c); r.flag.material.emissive.setHex(c); } }

// ------------------------------------------------------------------ construction (appelée par trains.js une fois la ville bâtie)
export function rivieraBuild(sc, D, ctx) {
  const C = { sc, D, ...ctx, extra: [] };
  C.solidsAdd = s => { s.bb = s.bb || null; C.solids.push(s); };
  C.P = resolveSpots(C);
  try { RIV_HOOKS.build && RIV_HOOKS.build(C); } catch (e) { console.warn('saga décor', e); }
  try { decorate(C); } catch (e) { console.warn('riviera décor', e); }
  try { people(C); } catch (e) { console.warn('riviera pnj', e); }
  try { streets(C); } catch (e) { console.warn('riviera rues', e); }
  // donneurs de quêtes : un PNJ avec un « ! » doré au-dessus de la tête
  C.givers = [];
  for (const q of Q[sc.id]) { const at = C.P[q.giver]; if (!at) continue; let x = at[0], z = at[1]; if(C.givers.some(gv=>Math.hypot(gv.x-x,gv.z-z)<3)||!C.free(x,z)){
    let spot=null;for(const rr of [3.6,6,9,13]){for(let i=0;i<12;i++){const k=i*Math.PI/6,a=x+rr*Math.cos(k),b=z+rr*Math.sin(k);if(C.free(a,b)&&(C.hAt(a,b)??0)>.25&&!forbidden(C,a,b)&&!C.givers.some(gv=>Math.hypot(gv.x-a,gv.z-b)<3)){spot=[a,b];break;}}if(spot)break;}
    if(spot)[x,z]=spot;
  }
    const hm = q.cast && CAST[q.cast] ? makeCast(q.cast) : q.who === 'Le Père Noël' && RIV_HOOKS.santa ? RIV_HOOKS.santa() : makeHuman({ skin: (q.id.charCodeAt(1) * 3) % 6, hair: q.id.length % 8, hairCol: 2, beard: 0, build: 1, outfit: /Madame|Lucia|boulang|concierge/.test(q.who) ? 7 : 3, shoes: 1, watch: false, chain: false, body: /Madame|Lucia|boulang|concierge/.test(q.who) ? 1 : 0, hat: 0, glasses: 0, face: false });
    hm.g.position.set(x, C.Y + C.hz(x, z), z); C.g.add(hm.g);
    const ex = label(q.story || q.war ? '!' : '?', q.story || q.war ? '#1a1200' : '#ffffff', q.story || q.war ? '#ffd36a' : '#2f8bff', 1.1); /* v56 Claude : « ? » bleu pour les quêtes annexes */ ex.position.set(x, C.Y + C.hz(x, z) + 2.6, z); C.g.add(ex);
    C.givers.push({ q, x, z, hm, ex }); }
  refreshGivers(C);
  // les chefs des gangs se montrent sur leur territoire (Montreux)
  C.chefs = []; for (const G of GANGS[sc.id]) { if (!G.chef || !C.P[G.at]) continue; const [x0, z0] = C.P[G.at]; let x = x0 + 6, z = z0 + 4; for (let r = 5; r < 30; r += 2) { const X = x0 + r, Z = z0 + r * .5; if (C.free(X, Z) && (C.hAt(X, Z) ?? 0) > .25) { x = X; z = Z; break; } }
    const hm = makeCast(G.chef); hm.g.position.set(x, C.Y + C.hz(x, z), z); C.g.add(hm.g); const l = label(CAST[G.chef].name + ' · ' + G.name, G.css, 'rgba(10,10,14,.85)', 3.6); l.position.set(x, C.Y + C.hz(x, z) + 2.5, z); C.g.add(l); C.chefs.push({ hm, x, z, l, G }); }
  // v45 : les chefs sans fiche de casting (Villeneuve, Vevey) se montrent aussi, jusqu'à leur chute
  for (const G of GANGS[sc.id]) { const B = G.boss && BOSS[G.boss]; if (!B || G.chef || !C.P[G.at]) continue; const [x0, z0] = C.P[G.at]; let x = x0 + 7, z = z0 - 3; for (let r = 6; r < 30; r += 2) { const X = x0 + r * .8, Z = z0 - r * .6; if (C.free(X, Z) && (C.hAt(X, Z) ?? 0) > .25 && !forbidden(C, X, Z)) { x = X; z = Z; break; } }
    const hm = makeHuman({ ...B.look }); hm.g.scale.setScalar(1.1); hm.g.position.set(x, C.Y + C.hz(x, z), z); C.g.add(hm.g); const l = label(B.name + ' · ' + G.name, G.css, 'rgba(10,10,14,.85)', 3.8); l.position.set(x, C.Y + C.hz(x, z) + 2.6, z); C.g.add(l); C.chefs.push({ hm, x, z, l, G, nc: G.boss }); }
  // balise d'objectif (colonne de lumière)
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 80, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.visible = false; C.g.add(beam); C.beam = beam;
  C.items = []; C.foes = []; C.props = []; C.fx = [];
  sc.riv = C;
  return C;
}

// ------------------------------------------------------------------ déroulement des quêtes et combats
let act = null, prevObj = null, curC = null, objT = 0;
const pos = (C, k) => typeof k === 'string' ? C.P[k] : k;
function setObj(C, t) { if (!A.setObjective) return; A.setObjective(t, act ? (C.sc.tag || (C.sc.id === 'montreux' ? 'Montreux 1820' : C.sc.id === 'vevey' ? 'Vevey 1800' : 'Villeneuve 1844')) : 'Riviera'); }
function beamAt(C, q) { if (!q) { C.beam.visible = false; return; } C.beam.visible = true; C.beam.position.set(q[0], C.Y + C.hz(q[0], q[1]) + 40, q[1]); }
function available(C) { const s = st(), f = RIV_HOOKS.fete(); return (Q[C.sc.id] || []).filter(q => q.giver && !s.done.includes(q.id) && (!q.need || [].concat(q.need).every(n => s.done.includes(n))) && (!q.fete || q.fete === f)); }
function startQuest(C, gv) { act = { C, q: gv.q, i: -1 }; gv.ex.visible = false; nextStep(); }
export function startQuestId(id) { const C = curC; if (!C || act) return false; const q = (Q[C.sc.id] || []).find(q => q.id === id); if (!q) return false; act = { C, q, i: -1 }; nextStep(); return true; }
const lineOf = (C, a, l) => { const [w, txt] = Array.isArray(l) ? l : [a.q.who, l], cid = Object.keys(CAST).find(k => CAST[k].name === w); const star = /^(LOZENEUVE|MONTREUX|VEVEY)/.test(txt); return { who: heroName(star ? '★ ' + w : w), col: star ? '#ffd36a' : cid ? CAST[cid].col : ALLY[C.sc.id] ? ALLY[C.sc.id].css : '#d8b45a', txt: heroName(txt) }; };
function nextStep() {
  const a = act; if (!a) return; const C = a.C; a.i++; clearStep(C);
  const s = a.q.steps[a.i]; if (!s) { finishQuest(); return; }
  a.s = s; a.t = s.time || 0;
  if (s.if && !condOK(s.if)) return nextStep(); // v45 : réplique qui dépend d'un choix passé
  if (s.t === 'talk') { beamAt(C, null); A.say(s.lines.map(l => lineOf(C, a, l)), () => nextStep()); return; }
  // v33 : choix d'Elio (enregistrés dans st().choix) et crochets vers saga.js (embarquement, fin)
  if (s.t === 'choice') { beamAt(C, null); A.say([{ ...lineOf(C, a, [s.who || a.q.who, s.q]), choices: s.opts.map(o => {
    const d=moralDelta(s.key,o.v), credited=Object.hasOwn(S.phone?.heroProgress?.decisions||{},s.key);
    return { txt: heroName(o.txt)+(credited||!d?'':' · Karma '+(d>0?'+':'')+d), fn: () => {
      const S2 = st(); S2.choix = S2.choix || {}; S2.choix[s.key] = o.v; saveSt();
      const delta=applyMoralChoice(S,s.key,o.v,()=>A.commitPosition?.());
      if(delta)A.toast('Décision enregistrée · Karma '+(delta>0?'+':'')+delta);
      A.say((o.lines || []).map(l => lineOf(C, a, l)), () => nextStep());
    } };
  }) }]); return; }
  if (s.t === 'hook') { beamAt(C, null); const f = RIV_HOOKS[s.fn]; if (s.fn === 'board') { finishQuest(); setTimeout(() => f && f(C), 50); return; } if (f) f(C, () => nextStep()); else nextStep(); return; }
  if (s.t === 'pay') { addMoney(s.money, a.q.title); addStyle(300, a.q.title); A.toast('✔ ' + a.q.title + ' · +' + s.money + ' CHF · ' + s.txt); nextStep(); return; }
  const q = (s.at === '@last' ? a.last : pos(C, s.at)) || C.P.gare || [0, 0]; a.at = q;
  if (s.t === 'go' || s.t === 'run') { beamAt(C, q); }
  if (s.t === 'collect') { beamAt(C, q); for (let i = 0; i < s.n; i++) { let x = q[0], z = q[1]; for (let k = 0; k < 20; k++) { const an = rand(0, 6.28), r = s.n > 1 ? rand(4, s.spread) : rand(0, s.spread); const X = q[0] + Math.cos(an) * r, Z = q[1] + Math.sin(an) * r; if (C.free(X, Z) && (C.hAt(X, Z) ?? 0) > .25) { x = X; z = Z; break; } }
      const m = new THREE.Mesh(s.item.includes('page') ? new THREE.BoxGeometry(.4, .04, .55) : new THREE.BoxGeometry(.8, .6, .6), new THREE.MeshStandardMaterial({ color: s.item.includes('page') ? 0xf2ead2 : 0x8a6a48, emissive: 0xffc83a, emissiveIntensity: .45 }));
      m.position.set(x, C.Y + C.hz(x, z) + .5, z); C.g.add(m); const sp = label('✦', '#ffd36a', 'rgba(0,0,0,0)', 1.2); sp.position.set(x, C.Y + C.hz(x, z) + 1.6, z); C.g.add(sp); C.items.push({ m, sp, x, z }); } }
  // v45 : combats en vagues (waves), défense d'une position (defend), poursuite (chase), charge explosive (plant)
  if (s.t === 'fight') { beamAt(C, q); const B = bossOf(s), W = s.waves, last = !W || W.length === 1; a.wave = 0; spawnFoes(C, q, W ? W[0] : s.n, s.gang, last ? B.boss : null, last ? s.cast : null, B.hp, { look: B.look, key: B.key }); if (s.allies) spawnAllies(C, q, s.allies); if (W && W.length > 1) A.toast('⚔ Vague 1/' + W.length + ' · ' + gangName(C, s.gang)); }
  if (s.t === 'defend') { beamAt(C, q); a.d = s.dur; a.spawnT = s.every || 9; a.away = 0; spawnFoes(C, q, s.n, s.gang, null, null, null, { r0: 12, r1: 22 }); if (s.allies) spawnAllies(C, q, s.allies); A.timer && A.timer(a.d); }
  if (s.t === 'chase') startChase(C, a, s, q);
  if (s.t === 'plant') { beamAt(C, q); a.ph = 0; a.hold = 0; if (s.car) C.props.push(a.car = carProp(C, q)); if (s.guards) spawnFoes(C, q, s.guards, s.gang, null, null, null, { r0: 4, r1: 12 }); }
  objT = 0; updObj();
}
function freeSpot(C, q, r0, r1) { for (let k = 0; k < 30; k++) { const an = rand(0, 6.28), r = rand(r0, r1); const X = q[0] + Math.cos(an) * r, Z = q[1] + Math.sin(an) * r; if (C.free(X, Z) && (C.hAt(X, Z) ?? 0) > .25 && !forbidden(C, X, Z)) return [X, Z]; } return [q[0], q[1]]; }
// o : { look (boss), key (BOSS), r0, r1 (anneau d'apparition) }
function spawnFoes(C, q, n, gi, boss, cast, bossHp, o = {}) {
  const GL = GANGS[C.sc.id]; let G = GL[Math.max(0, Math.min(GL.length - 1, gi))];
  for (let i = 0; i < n + (boss ? 1 : 0); i++) {
    if (gi < 0) G = GL[i % GL.length]; // v33 : la Coalition mélange tous les gangs
    const big = boss && i === n, [x, z] = freeSpot(C, q, o.r0 || 5, o.r1 || 14);
    const y = C.Y + C.hz(x, z), look = big && cast && CAST[cast] ? CAST[cast].look() : big && o.look ? { ...o.look } : FOE_LOOKS[(G.look + i) % FOE_LOOKS.length](i);
    const h = makeHostile(x, y, z, big ? 0xffd36a : G.col, { gang: 'riv-' + G.id, hp: big ? (bossHp || 420) : 90, alert: !!o.alert, look, onKill: () => addStyle(big ? 500 : 110, big ? boss + ' à terre' : G.name) });
    h.sp = big ? 3 : rand(3.2, 3.9); h.shooter = big || i % 3 === 1; if (big && o.key) h.bossKey = o.key; if (big && cast) { dressCast(cast, h.hm); h.hm.castId = cast; if (h.hm.g.scale.x < 1.05) h.hm.g.scale.setScalar(1.12); h.shooter = cast !== 'max' && cast !== 'jurg'; if (cast === 'max') h.sp = 3.6; } if (big) { if (!cast) h.hm.g.scale.setScalar(o.look ? 1.15 : 1.3); const l = label(boss, '#ffd36a', 'rgba(20,10,10,.85)', 3.6); l.position.y = 2.9; h.hm.g.add(l); }
    C.foes.push(h);
  }
}
const bossOf = s => { const B = s.bossId && BOSS[s.bossId]; return { boss: s.boss || (B && B.name) || null, hp: s.bossHp || (B && B.hp), look: B && B.look, key: s.bossId }; };
function clearStep(C) { for (const it of C.items) { C.g.remove(it.m); C.g.remove(it.sp); } C.items = []; for (const m of C.props || []) C.g.remove(m); C.props = []; for (const h of C.foes) removeHostile(h); C.foes = []; for (const al of C.allies || []) C.g.remove(al.hm.g); C.allies = []; beamAt(C, null); }
// v33 : les personnages épargnés (et les fidèles) viennent se battre avec Elio pendant la guerre
// v45 : mode = true (guerre : fidèles + épargnés), 'crew' (le Clan du Bout-du-Lac à Villeneuve) ou liste de personnages (['jurg'])
function spawnAllies(C, q, mode = true) {
  let ids = Array.isArray(mode) ? mode.slice() : mode === 'crew' ? (st().done.includes('v2') ? ['bujar'] : []) : ['jurg', ...['luna', 'cedric', 'anna'].filter(spared)];
  if (mode === true && C.sc.id === 'villeneuve') ids.unshift('bujar');
  const crew = C.sc.id === 'villeneuve' && !Array.isArray(mode) ? CREW.filter(m => st().done.includes(m.need)) : [];
  const list = [...ids.filter(i => CAST[i]).map(id => ({ id, name: CAST[id].name, hm: () => makeCast(id) })), ...crew.map(m => ({ id: m.id, name: m.name, hm: () => makeHuman({ ...m.look }) }))].slice(0, 5);
  C.allies = [];
  list.forEach((m, i) => { const p = A.pl; let x = p.x + Math.cos(i * 2.1) * 3, z = p.z + Math.sin(i * 2.1) * 3; if (!C.free(x, z) || C.hAt(x, z) === null) { x = p.x; z = p.z; }
    const hm = m.hm(); hm.g.position.set(x, C.Y + C.hz(x, z), z); C.g.add(hm.g); const l = label(m.name + ' · allié', '#7ad86a', 'rgba(10,20,10,.85)', 3); l.position.y = 2.5; hm.g.add(l);
    C.allies.push({ id: m.id, name: m.name, hm, x, z, cd: 1 + i * .3, sp: 3.6 }); });
  if (list.length > 1) A.toast('🤝 ' + list.map(m => m.name.split(' ')[0]).join(', ') + ' se battent avec toi');
}
function alliesTick(C, dt) {
  const p = A.pl;
  for (const al of C.allies || []) { const foes = C.foes.filter(h => !h.dead); let tg = null, bd = 1e9; for (const h of foes) { const d = Math.hypot(h.x - al.x, h.z - al.z); if (d < bd) { bd = d; tg = h; } }
    const gx = tg ? tg.x : p.x + 2, gz = tg ? tg.z : p.z + 2, dx = gx - al.x, dz = gz - al.z, l = Math.hypot(dx, dz), want = tg ? (al.id === 'jurg' || al.id === 'cedric' ? 1.8 : 7) : 3;
    if (l > want) { const nx = al.x + dx / l * al.sp * dt, nz = al.z + dz / l * al.sp * dt; if (C.free(nx, nz) && C.hAt(nx, nz) !== null) { al.x = nx; al.z = nz; } animate(al.hm, 'run', dt); } else animate(al.hm, tg ? 'aim' : 'idle', dt);
    al.hm.g.position.set(al.x, C.Y + C.hz(al.x, al.z), al.z); al.hm.g.rotation.y = Math.atan2(dx, dz);
    al.cd -= dt; if (tg && l < want + 1 && al.cd <= 0) { al.cd = 1.3; tg.alert = true; tg.hp -= tg.hp > 300 ? 22 : 34;
      if (tg.hp <= 0 && !tg.dead) { tg.dead = true; tg.hm.g.rotation.z = Math.PI / 2; tg.hm.g.position.y = tg.y + .25; tg.onKill && tg.onKill(tg); } } }
}
const condOK = c => { const v = (st().choix || {})[c[0]]; return String(c[1]).startsWith('!') ? v !== c[1].slice(1) : v === c[1]; };
const gangName = (C, gi) => gi < 0 ? 'la Coalition' : (GANGS[C.sc.id][gi] || GANGS[C.sc.id][0]).name;
function nextWave(C, a, s) {
  a.wave++; for (const h of C.foes) if (h.dead) removeHostile(h); C.foes = C.foes.filter(h => !h.dead);
  const last = a.wave === s.waves.length - 1, B = bossOf(s);
  spawnFoes(C, a.at, s.waves[a.wave], s.gang, last ? B.boss : null, last ? s.cast : null, B.hp, { look: B.look, key: B.key, r0: 14, r1: 24, alert: true });
  A.toast('⚔ Vague ' + (a.wave + 1) + '/' + s.waves.length + ' · ' + (last && B.boss ? B.boss + ' entre en scène' : 'des renforts arrivent')); A.shake && A.shake(.15); updObj();
}
// poursuite : le fuyard court le long des vraies rues (données de la ville), on le touche ou on l'abat
function chasePath(C, from, len) {
  const R = (C.D.roads || []).filter(r => r.p && r.p.length > 1 && !/steps/.test(r.k || '')), pts = [[from[0], from[1]]], used = new Set();
  let cur = from, prev = null;
  for (let it = 0; it < 8 && plen(pts) < len; it++) {
    let best = null;
    for (const r of R) { if (used.has(r)) continue; for (let i = 0; i < r.p.length; i++) { const d = Math.hypot(r.p[i][0] - cur[0], r.p[i][1] - cur[1]); if (d > (it ? 10 : 35)) continue;
      for (const dir of [1, -1]) { const seg = []; for (let j = i + dir; j >= 0 && j < r.p.length; j += dir) seg.push(r.p[j]); if (!seg.length) continue; const L = plen([cur, ...seg]);
        // préfère les longues rues qui s'éloignent du point précédent
        const away = prev ? Math.hypot(seg[seg.length - 1][0] - prev[0], seg[seg.length - 1][1] - prev[1]) : 0, sc = L + away * .5 - d * 2; if (!best || sc > best.sc) best = { sc, seg, r }; } } }
    if (!best) break; used.add(best.r); prev = cur;
    for (const q of best.seg) { if (forbidden(C, q[0], q[1]) || C.hAt(q[0], q[1]) === null) { it = 99; break; } pts.push(q); if (plen(pts) >= len) break; }
    cur = pts[pts.length - 1];
  }
  if (plen(pts) < 50) { // secours : tout droit en s'éloignant du joueur, tant que le sol est libre
    const p = A.pl, an = Math.atan2(from[1] - p.z, from[0] - p.x); let x = from[0], z = from[1];
    for (let k = 0; k < 40; k++) { let ok = false; for (const da of [0, .4, -.4, .8, -.8, 1.2, -1.2]) { const X = x + Math.cos(an + da) * 5, Z = z + Math.sin(an + da) * 5; if (C.free(X, Z) && C.hAt(X, Z) !== null && !forbidden(C, X, Z)) { x = X; z = Z; ok = true; break; } } if (!ok) break; pts.push([x, z]); }
  }
  return pts;
}
function startChase(C, a, s, q) {
  const path = chasePath(C, q, s.len || 210), [x, z] = path[0], B = bossOf(s), G = GANGS[C.sc.id][Math.max(0, s.gang)] || GANGS[C.sc.id][0];
  const look = s.cast && CAST[s.cast] ? CAST[s.cast].look() : B.look ? { ...B.look } : FOE_LOOKS[(G.look + 2) % FOE_LOOKS.length](3);
  const h = makeHostile(x, C.Y + C.hz(x, z), z, 0xffd36a, { gang: 'riv-' + G.id, hp: s.hp || 150, alert: false, look, onKill: () => addStyle(300, s.who + ' arrêté') });
  if (s.cast) { dressCast(s.cast, h.hm); h.hm.castId = s.cast; }
  h.flee = true; h.fireT = 99; h.calm = () => true; // ne tire pas, il fuit const l = label('🏃 ' + s.who, '#ffd36a', 'rgba(20,10,10,.85)', 3.4); l.position.y = 2.6; h.hm.g.add(l);
  // le fuyard démarre avec une avance d'au moins 14 m sur le joueur
  const L0 = plen(path), p = A.pl; let d0 = 0; while (d0 < L0 * .4) { const [ax, az] = along(path, d0); if (Math.hypot(ax - p.x, az - p.z) >= 14) break; d0 += 2; }
  C.foes.push(h); a.run = { h, path, L: L0, d: d0, trip: rand(3, 5), slow: 0, lost: 0 }; beamAt(C, [x, z]);
  A.toast('🏃 ' + s.who + ' s’enfuit ! Rattrape-le ou abats-le');
}
function chaseTick(C, a, s, dt, p) {
  const R = a.run, h = R.h, dP = Math.hypot(p.x - h.x, p.z - h.z);
  if (h.dead || dP < 2.6) { a.last = [h.x, h.z]; A.toast('✔ ' + (h.dead ? s.who + ' est à terre' : 'Tu as rattrapé ' + s.who)); addStyle(250, 'Poursuite'); return nextStep(); }
  R.trip -= dt; R.slow -= dt; if (R.trip <= 0) { R.trip = rand(3.5, 5.5); R.slow = 1; }
  const sp = (R.slow > 0 ? 1.5 : s.sp || 4.7) * (dP > 40 ? .55 : 1); R.d += sp * dt;
  if (R.d >= R.L) return failQuest(s.who + ' s’est échappé');
  if (dP > 120) { R.lost += dt; if (R.lost > 6) return failQuest('tu as perdu ' + s.who + ' de vue'); } else R.lost = 0;
  const [x, z, an] = along(R.path, R.d); h.x = x; h.z = z; h.y = C.Y + C.hz(x, z); h.hm.g.position.set(x, h.y, z); h.hm.g.rotation.y = an; h.fireT = 99; h.alert = false;
  animate(h.hm, R.slow > 0 ? 'walk' : 'run', dt, R.slow > 0 ? 1 : 1.3); a.at = [x, z]; beamAt(C, a.at);
}
function defendTick(C, a, s, dt, p) {
  a.d -= dt; A.timer && A.timer(a.d);
  if (Math.hypot(p.x - a.at[0], p.z - a.at[1]) > (s.r || 30)) { a.away += dt; if (a.away > 6) return failQuest('tu as abandonné la position'); if (a.away < dt * 1.5) A.toast('⚠ Reviens défendre la position !', true); } else a.away = 0;
  a.spawnT -= dt; if (a.spawnT <= 0 && a.d > 5) { a.spawnT = s.every || 9; for (const h of C.foes) if (h.dead) removeHostile(h); C.foes = C.foes.filter(h => !h.dead); if (C.foes.length < 9) { spawnFoes(C, a.at, s.n, s.gang, null, null, null, { r0: 16, r1: 26, alert: true }); A.toast('⚠ ' + gangName(C, s.gang) + ' : renforts !'); } }
  if (a.d <= 0) { A.timer && A.timer(null); for (const h of C.foes) if (!h.dead) { h.dead = true; h.hm.g.visible = false; } A.toast('✔ Position tenue : ils prennent la fuite'); addStyle(300, 'Défense'); nextStep(); }
}
function carProp(C, q) {
  const [x, z] = freeSpot(C, q, 2, 6), g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: .3, metalness: .6 }), glass = new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: .1, metalness: .3 }), tyre = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: .9 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, .62, 4.6), body); b.position.y = .62; g.add(b); const c = new THREE.Mesh(new THREE.BoxGeometry(1.7, .52, 2.4), glass); c.position.set(0, 1.18, -.2); g.add(c);
  for (const [wx, wz] of [[-.9, 1.5], [.9, 1.5], [-.9, -1.5], [.9, -1.5]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .26, 12).rotateZ(Math.PI / 2), tyre); w.position.set(wx, .36, wz); g.add(w); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.userData.mat = m.material; } }); g.position.set(x, C.Y + C.hz(x, z), z); g.rotation.y = rand(0, 6.28); C.g.add(g); g.userData.xz = [x, z]; return g;
}
function plantTick(C, a, s, dt, p) {
  if (a.ph === 0) { const tgt = a.car ? a.car.userData.xz : a.at, d = Math.hypot(p.x - tgt[0], p.z - tgt[1]);
    if (d < 3.2) { a.hold += dt; setObj(C, '💣 Pose de la charge… ' + Math.min(100, Math.round(a.hold / 1.5 * 100)) + ' %'); objT = .5;
      if (a.hold >= 1.5) { a.ph = 1; a.fz = s.fuse || 12; a.bp = tgt; const bomb = new THREE.Mesh(new THREE.BoxGeometry(.5, .32, .36), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, emissive: 0xff2a1a, emissiveIntensity: .8 })); bomb.position.set(tgt[0], C.Y + C.hz(tgt[0], tgt[1]) + .2, tgt[1]); C.g.add(bomb); C.props.push(bomb); a.bomb = bomb;
        A.toast('💣 Charge posée ! Éloigne-toi d’au moins ' + (s.r || 25) + ' m'); a.at = tgt; } }
    else a.hold = 0; return; }
  a.fz -= dt; A.timer && A.timer(a.fz); if (a.bomb) a.bomb.material.emissiveIntensity = Math.sin(performance.now() / (a.fz < 4 ? 50 : 140)) > 0 ? 1.4 : .1;
  if (a.fz > 0) return;
  A.timer && A.timer(null); const [bx, bz] = a.bp; boom(C, bx, bz, 1);
  for (const h of C.foes) if (!h.dead && Math.hypot(h.x - bx, h.z - bz) < 14) { h.dead = true; h.hm.g.rotation.z = Math.PI / 2; h.hm.g.position.y = h.y + .25; h.onKill && h.onKill(h); }
  if (a.car) { const i = C.props.indexOf(a.car); if (i >= 0) C.props.splice(i, 1); a.car.traverse(m => { if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 1 }); }); a.car.rotation.z = .12; a.car.position.y += .1; C.fx.push({ m: a.car, t: 0, ttl: 40, wreck: true }); a.car = null; }
  if (Math.hypot(p.x - bx, p.z - bz) < (s.r || 25)) { A.hurt(40); A.toast('💥 Trop près de l’explosion !', true); } else A.toast('💥 ' + (s.boom || 'Boum !'));
  addStyle(400, 'Explosion'); nextStep();
}
// boule de feu + fumée (effet léger, retiré au bout de quelques secondes)
function boom(C, x, z, k = 1) {
  const y = C.Y + C.hz(x, z), f = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffa02a, transparent: true, opacity: .95, depthWrite: false, blending: THREE.AdditiveBlending }));
  f.position.set(x, y + 1.5, z); C.g.add(f); C.fx.push({ m: f, t: 0, ttl: 1.1, fire: k });
  const sm = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: 0x2a2624, transparent: true, opacity: .7, depthWrite: false, roughness: 1 }));
  sm.position.set(x, y + 2, z); C.g.add(sm); C.fx.push({ m: sm, t: 0, ttl: 6, smoke: k });
  A.shake && A.shake(.7);
}
function fxTick(C, dt) {
  for (let i = C.fx.length - 1; i >= 0; i--) { const f = C.fx[i]; f.t += dt; const u = f.t / f.ttl;
    if (f.fire) { f.m.scale.setScalar(1 + u * 9 * f.fire); f.m.material.opacity = .95 * (1 - u); }
    else if (f.smoke) { f.m.scale.setScalar(2 + u * 10); f.m.position.y += dt * 2.2; f.m.material.opacity = .7 * (1 - u); }
    if (u >= 1) { C.g.remove(f.m); C.fx.splice(i, 1); } }
}
function finishQuest() { const a = act; act = null; const s = st(); if (!s.done.includes(a.q.id)) s.done.push(a.q.id); saveSt(); const C = a.C; clearStep(C); A.timer && A.timer(null); try { RIV_HOOKS.onDone && RIV_HOOKS.onDone(a.q, C); } catch (e) { console.warn(e); } if (C.lite) return;
  const left = available(C); setObj(C, left.length ? 'Riviera · ' + left.length + ' quête' + (left.length > 1 ? 's' : '') + ' disponible' + (left.length > 1 ? 's' : '') + ' (« ! » histoire, « ? » annexes)' : 'Riviera · toutes les quêtes de ' + C.sc.name + ' sont faites. Capture les rues !');
  refreshGivers(C); }
function failQuest(why) { const a = act; if (!a) return; act = null; clearStep(a.C); A.timer && A.timer(null); A.toast('✖ ' + a.q.title + ' : ' + why + '. Retourne voir ' + a.q.who + ' pour réessayer.', true); refreshGivers(a.C); }
export function refreshGivers(C = curC) { if (!C) return; const av = available(C).map(q => q.id), f = RIV_HOOKS.fete(); for (const gv of C.givers) { gv.ex.visible = av.includes(gv.q.id); gv.hm.g.visible = !gv.q.fete || gv.q.fete === f; } }
function updObj() {
  const a = act; if (!a || !a.s) return; const C = a.C, p = A.pl, s = a.s;
  const d = a.at ? Math.round(Math.hypot(p.x - a.at[0], p.z - a.at[1])) : 0;
  let t = s.obj || ('Va à ' + (NICE[s.at] || 'l’objectif'));
  if (s.t === 'collect') t += ' · ' + (s.n - C.items.length) + '/' + s.n;
  if (s.t === 'fight') { const al = C.foes.filter(h => !h.dead).length; if (s.waves && s.waves.length > 1) t += ' · vague ' + (a.wave + 1) + '/' + s.waves.length; t += ' · ' + al + ' restant' + (al > 1 ? 's' : ''); }
  if (s.t === 'defend') { const al = C.foes.filter(h => !h.dead).length; t += ' · tiens encore ' + Math.max(0, Math.ceil(a.d)) + ' s · ' + al + ' ennemi' + (al > 1 ? 's' : ''); }
  if (s.t === 'plant' && a.ph === 1) t = '💥 Éloigne-toi ! Explosion dans ' + Math.max(0, Math.ceil(a.fz)) + ' s';
  if (d > 12) t += ' · ' + d + ' m';
  setObj(C, t);
}
// capture d'une rue : un combat contre le gang qui la tient
let cap = null;
function startCapture(C, r) { const G = GANGS[C.sc.id][r.gi]; cap = { C, r }; spawnFoes(C, [r.x, r.z], 3 + (Number(r.id.slice(-1)) % 3), r.gi, null); beamAt(C, [r.x, r.z]); A.toast('Prise de ' + r.id.split(':')[1] + ' · ' + r.n + ' contre ' + G.name); }
function capTick() { const c = cap; if (!c) return; const C = c.C, al = C.foes.filter(h => !h.dead).length, p = A.pl;
  setObj(C, 'Prends ' + c.r.n + ' · ' + al + ' ennemi' + (al > 1 ? 's' : '') + ' restant' + (al > 1 ? 's' : ''));
  if (Math.hypot(p.x - c.r.x, p.z - c.r.z) > 90) { cap = null; clearStep(C); A.toast('Tu as quitté ' + c.r.n + ' : la prise est annulée', true); return; }
  if (!al) { cap = null; const s = st(); s.ru[c.r.id] = 'me'; saveSt(); clearStep(C); paintRu(C); addMoney(400, 'Rue prise : ' + c.r.n); addStyle(400, 'Rue capturée');
    const mine = C.ru.filter(r => s.ru[r.id] === 'me').length; setObj(C, mine < 5 ? 'Riviera · ' + mine + '/5 rues à toi · prochains drapeaux de couleur à prendre' : 'Riviera · ' + C.sc.name + ' est à toi'); A.toast('🏴 ' + c.r.n + ' est à toi · +400 CHF · ' + mine + '/5 rues à ' + C.sc.name);
    if (mine === 5) A.say([{ who: '★', col: '#ffd36a', txt: C.sc.name + ' : les cinq rues sont à toi. Les gangs de la Riviera te versent désormais leur part à chaque visite.' }]); } }

// ------------------------------------------------------------------ entrée / sortie / tick
export function rivieraInit(api) { A = api; }
// Kaito voyage avec le même rig, sa tenue et son équipement. Les prescriptions
// lzs-riv-hero des anciennes versions restent intactes, mais ne sont plus lues.
export const KAITO = Object.freeze({name:'Kaito',first:'Kaito',role:'Héros du Léman',col:'#d8b45a',mine:true});
export const rivHero = () => 'kaito';
export const heroInfo = () => KAITO;
export const heroName = t => typeof t === 'string' ? t.replace(/\bElio(?: Moretti)?\b/g, KAITO.name) : t;
export function rivieraEnter(C) {
  curC = C; prevObj = A.objective ? A.objective() : null; const s = st();
  if (C.lite) return;
  refreshGivers(C);
  // revenus des rues tenues depuis la dernière visite (max 2000 CHF)
  const mine = (C.ru || []).filter(r => s.ru[r.id] === 'me').length, last = s.last[C.sc.id] || Date.now(), hrs = (Date.now() - last) / 36e5;
  if (mine && hrs > .05) { const v = Math.min(2000, Math.round(mine * 120 * Math.min(hrs, 16))); if (v > 0) { addMoney(v, 'Rues de ' + C.sc.name); setTimeout(() => A.toast('💰 Tes ' + mine + ' rue' + (mine > 1 ? 's' : '') + ' de ' + C.sc.name + ' ont rapporté ' + v + ' CHF'), 2500); } }
  s.last[C.sc.id] = Date.now(); saveSt();
  const left = available(C).length, me = C.sc.id === 'montreux' ? 'MONTREUX 1820 · Gang Wars' : C.sc.id === 'vevey' ? 'VEVEY 1800 · Gang Wars' : 'LOZENEUVE 1844 · Gang Wars';
  setObj(C, left ? 'Riviera · « ! » = histoire, « ? » = quêtes annexes des habitants, prends les 5 rues (drapeaux)' : 'Riviera · prends les 5 rues (drapeaux)');
  // v45 : les joueurs qui connaissent déjà la ville apprennent qu'il y a du nouveau
  if (s['intro_' + C.sc.id] && !s['v45_' + C.sc.id]) { s['v45_' + C.sc.id] = 1; saveSt(); setTimeout(() => A.toast(C.sc.id === 'villeneuve' ? '🐺 Nouveau : les Loups du Chablais de Dario Ferraz et ton Clan du Bout-du-Lac. Histoire réécrite, nouvelles missions.' : C.sc.id === 'vevey' ? '🎩 Nouveau : histoire de Vevey réécrite (enlèvement, explosions, poursuites) et nouvelles missions.' : '🎷 Nouveau : histoire de Montreux réécrite (embuscades, poursuites, explosions) et nouvelles missions.'), 3500); }
  if (!s['intro_' + C.sc.id]) { s['intro_' + C.sc.id] = 1; s['v45_' + C.sc.id] = 1; saveSt();
    const G = GANGS[C.sc.id]; A.say([{ who: me, col: '#ffd36a', txt: (C.sc.id === 'vevey' ? heroName('Vevey, 1800. Les Moretti t’envoient aider Margaux et la Confrérie du Raisin d’Or.', 'vevey') + ' La gare, la Grand-Place et son marché, le Château de l’Aile, le quai et sa fourchette dans le lac, le Temple Saint-Martin au-dessus des vignes.' : C.sc.id === 'montreux' ? heroName('Montreux, 1820. Tu es Elio Moretti, filleul du Don Luciano Bianchi.', 'montreux') + ' Gare, quai fleuri, marché couvert au bord du lac et vignes au-dessus des toits.' : 'Villeneuve, 1844. La gare, le cimetière, l’école, l’épicerie Da Silva, le port et les vignes sous les falaises. Dario Ferraz, « le Loup », et ses Loups du Chablais tiennent la ville. À toi de monter ton clan.') + ' Les gangs : ' + G.map(g => g.name).join(', ') + '.' },
      { who: me, col: '#ffd36a', txt: 'Les « ! » dorés sont les quêtes de l’histoire, les « ? » bleus les quêtes annexes des habitants. Les drapeaux et lignes de couleur sont les rues capturables R01 à R05 : prends-les pour toucher leur part. Le train pour Lausanne repart devant la gare.' }]); }
}
export function rivieraLeave(C) {
  if (act) { act = null; } if (cap) cap = null; clearStep(C); A.timer && A.timer(null);
  if (A.setObjective) A.setObjective(prevObj || 'Explore Lausanne'); curC = null;
}
export function rivieraTick(dt, C) {
  if (!C || C !== curC) return; const p = A.pl, t = performance.now() / 1000, night = ENV.hour !== undefined && (ENV.hour < 7 || ENV.hour > 19.5);
  // PNJ : promeneurs, assis, marchands (animés seulement près du joueur)
  for (const n of C.people || []) { const d = Math.hypot(n.x - p.x, n.z - p.z); n.hm.g.visible = d < 80; if (d > 55) continue;
    if (n.kind === 'walk') { n.d += n.dir * n.sp * dt; if (n.d < 0 || n.d > n.L) { n.dir *= -1; n.d = Math.max(0, Math.min(n.L, n.d)); }
      const [x, z, a] = along(n.path, n.d), ox = Math.cos(a) * n.off, oz = -Math.sin(a) * n.off; n.x = x + ox; n.z = z + oz;
      if (d < 1.6) { n.hm.g.rotation.y = Math.atan2(p.x - n.x, p.z - n.z); animate(n.hm, 'idle', dt); n.d -= n.dir * n.sp * dt; }
      else { n.hm.g.position.set(n.x, C.Y + C.hz(n.x, n.z), n.z); n.hm.g.rotation.y = a + (n.dir < 0 ? Math.PI : 0); animate(n.hm, 'walk', dt, n.sp / 1.4); } }
    else animate(n.hm, n.kind === 'sit' ? 'sit' : (Math.sin(t * .3 + n.x) > .3 ? 'talk' : 'idle'), dt); }
  for (const c of C.chefs || []) { if (c.nc) { const d = Math.hypot(c.x - p.x, c.z - p.z), gone = st().done.includes(c.G.beat) || C.foes.some(h => h.bossKey === c.nc && !h.dead) || (act && act.s && act.s.t === 'chase' && act.s.bossId === c.nc); c.hm.g.visible = !gone && d < 90; c.l.visible = c.hm.g.visible; if (c.hm.g.visible && d < 50) { c.hm.g.rotation.y = Math.atan2(p.x - c.x, p.z - c.z); animate(c.hm, d < 8 ? 'talk_cautious' : 'idle', dt); } continue; }
    const d = Math.hypot(c.x - p.x, c.z - p.z), id = c.hm.castId, beaten = st().done.some(qid => Q[C.sc.id].some(q => q.id === qid && q.steps.some(s2 => s2.cast === id && s2.t === 'fight'))), friend = beaten && spared(id), gone = C.foes.some(h => h.hm.castId === id) || (C.allies || []).some(al => al.id === id) || (beaten && !friend); if (friend && !c.fr) { c.fr = 1; c.hm.g.remove(c.l); C.g.remove(c.l); c.l = label(CAST[id].name + ' · alliée des Moretti'.replace('alliée', id === 'cedric' ? 'allié' : 'alliée'), '#7ad86a', 'rgba(10,20,10,.85)', 3.6); c.l.position.set(c.x, C.Y + C.hz(c.x, c.z) + 2.5, c.z); C.g.add(c.l); } c.hm.g.visible = !gone && d < 90; c.l.visible = c.hm.g.visible; if (c.hm.g.visible && d < 50) { c.hm.g.rotation.y = Math.atan2(p.x - c.x, p.z - c.z); animate(c.hm, d < 8 ? 'talk_cautious' : 'idle', dt); } }
  for (const gv of C.givers) { if (Math.hypot(gv.x - p.x, gv.z - p.z) < 60) animate(gv.hm, 'idle', dt); gv.ex.position.y = C.Y + C.hz(gv.x, gv.z) + 2.6 + Math.sin(t * 3) * .12; }
  // bateaux qui tanguent, vapeur, réverbères la nuit
  if (C.jet) { C.jet.scale.y = 1 + Math.sin(t * 6) * .12; C.jet.material.opacity = .4 + Math.sin(t * 9) * .1; }
  if (C.steamer) C.steamer.position.y = C.Y + Math.sin(t * .8) * .08;
  if (C.glow) C.glow.material.color.setHex(night ? 0xffe2a0 : 0x9a9a90);
  if (C.lit && C.litN !== night) { C.litN = night; for (const m of C.lit) m.material.opacity = night ? .75 : .18; }
  if (C.beam.visible) C.beam.material.opacity = .22 + Math.sin(t * 4) * .08;
  // ennemis : ils foncent sur le joueur (corps à corps), certains tirent
  for (const h of C.foes) { if (h.dead || h.frozenT || h.flee) continue; const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz);
    if (l < 26) h.alert = true; if (!h.alert) { animate(h.hm, 'talk', dt); continue; } if (!h.shooter) h.fireT = 9;
    if (l > 3) { const nx = h.x + dx / l * h.sp * dt, nz = h.z + dz / l * h.sp * dt; if (C.free(nx, nz)) { h.x = nx; h.z = nz; } else if (C.free(nx, h.z)) h.x = nx; else if (C.free(h.x, nz)) h.z = nz; }
    h.y = C.Y + C.hz(h.x, h.z); h.hm.g.position.set(h.x, h.y, h.z);
    if (l < 2.2) { h.mt = (h.mt || 0) - dt; if (h.mt <= 0) { h.mt = 1.2; A.hurt(h.hp > 200 ? 12 : 6); } } }
  // quête en cours
  if (C.fx && C.fx.length) fxTick(C, dt);
  const a = act;
  if (C.allies && C.allies.length) alliesTick(C, dt);
  if (a && a.s) { const s = a.s; objT -= dt; if (objT <= 0) { objT = .5; updObj(); }
    if (s.time) { a.t -= dt; A.timer && A.timer(a.t); if (a.t <= 0) return failQuest('temps écoulé'); }
    if (S.hp <= 5 && (s.t === 'fight' || s.t === 'defend' || s.t === 'plant')) return failQuest('tu es tombé au combat');
    if ((s.t === 'go' || s.t === 'run') && Math.hypot(p.x - a.at[0], p.z - a.at[1]) < (s.r || 7)) { A.timer && A.timer(null); nextStep(); }
    else if (s.t === 'collect') { for (let i = C.items.length - 1; i >= 0; i--) { const it = C.items[i]; it.m.rotation.y += dt * 2; if (Math.hypot(p.x - it.x, p.z - it.z) < 1.8) { C.g.remove(it.m); C.g.remove(it.sp); C.items.splice(i, 1); A.toast('✦ ' + s.item + ' récupérée'); updObj(); } }
      if (!C.items.length) { A.timer && A.timer(null); nextStep(); } else { const it = C.items[0]; beamAt(C, [it.x, it.z]); a.at = [it.x, it.z]; } }
    else if (s.t === 'fight' && C.foes.length && C.foes.every(h => h.dead)) { if (s.waves && a.wave < s.waves.length - 1) nextWave(C, a, s); else nextStep(); }
    else if (s.t === 'defend') defendTick(C, a, s, dt, p);
    else if (s.t === 'chase') chaseTick(C, a, s, dt, p);
    else if (s.t === 'plant') plantTick(C, a, s, dt, p);
    return; }
  if (cap) return capTick();
  if (A.busyUI()) return;
  // donneurs de quêtes et drapeaux
  for (const gv of C.givers) if (gv.ex.visible && Math.hypot(gv.x - p.x, gv.z - p.z) < 3) { A.prompt('<b>E</b> ' + (gv.q.story ? 'Histoire' : 'Quête') + ' · ' + gv.q.title + ' (' + gv.q.who + ')', () => startQuest(C, gv)); return true; }
  if(!p.fly&&!p.car)for(const n of C.people||[])if(n.voice&&Math.hypot(n.x-p.x,n.z-p.z)<2.2){A.prompt('<b>E</b> Discuter · '+n.voice.name,()=>A.say([{who:n.voice.name,txt:n.voice.line}]));return true;}
  const s = st(); for (const r of C.ru || []) if (s.ru[r.id] !== 'me' && Math.hypot(r.x - p.x, r.z - p.z) < 4) { A.prompt('<b>E</b> Prendre ' + r.id.split(':')[1] + ' · ' + r.n + ' (' + GANGS[C.sc.id][r.gi].name + ')', () => startCapture(C, r)); return true; }
  return false;
}
export const rivBusy = () => !!(act || cap);
export const rivSt = () => st();
export const rivSave = () => saveSt();
export const rivAct = () => act;
export const rivQ = Q;
export const RIV_DBG = { Q, GANGS, st, get act() { return act; }, get cap() { return cap; }, get C() { return curC; }, startQuest: (i) => curC && startQuest(curC, curC.givers[i]), nextStep, startCapture: i => curC && startCapture(curC, curC.ru[i]) };
// v39 : ce que la carte de la ville affiche (quêtes, rues, ennemis, alliés) et la cible du GPS
export function rivMapDots(C, dot) {
  if (!C) return; const s = st();
  for (const r of C.ru || []) dot(r.x, r.z, s.ru[r.id] === 'me' ? '#ffc83a' : GANGS[C.sc.id][r.gi].css, 4);
  for (const gv of C.givers || []) if (gv.ex && gv.ex.visible) dot(gv.x, gv.z, '#e9b44c', 5);
  for (const h of C.foes || []) if (!h.dead) dot(h.x, h.z, '#ff5a5a', 3.5);
  for (const al of C.allies || []) dot(al.x, al.z, '#7fd08a', 3.5);
  const t = rivTarget(C); if (t) dot(t[0], t[1], '#ffd36a', 6.5);
}
export function rivTarget(C) { const a = act; if (!a || a.C !== C || !a.at) return null; return a.at; }

// v39 : Vevey · la grande fourchette plantée dans le lac devant le quai (œuvre d'art, position approximative)
function fork(C) {
  const L = (C.D.landmarks || {}).fourchette; if (!L) return; const [x, z] = L, Y = C.Y, steel = std(0xd8dde2, { r: .25, m: .85 }), G = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.BoxGeometry(.9, 6, .35), steel); handle.position.y = 3; G.add(handle);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, .3), steel); neck.position.y = -.5; G.add(neck);
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(.28, 3.2, .26), steel); t.position.set(-.66 + i * .44, -2.6, 0); G.add(t); }
  G.position.set(x, Y + 5.2, z); G.rotation.z = .06; C.g.add(G);
  const l = label("La Fourchette · Vevey", '#ffe9b0', 'rgba(20,20,20,.7)', 6); l.position.set(x, Y + 10.5, z); C.g.add(l);
}
