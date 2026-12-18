import {studioKey,fetchStudio,releaseStudio,studioActions,setStudioTip} from './studio-interiors.js';
import {bakeryMobiverse,dressShop} from './shop-fitout.js';
import { prepareMobiverse, enterMobiverse } from './mobiverse.js';
import { placeModel } from './modeles3d.js'; // v60 : modèles GLB de Toledo (bougeoir, tube à rayons X)
import { planFlonCommerces44 } from './flon-commerces44.js';
import { cinemaRoom } from './cinema.js';
// V10 : intérieurs visitables. Chaque lieu a une porte réelle sur une façade (trouvée sur l'empreinte swissBUILDINGS3D
// la plus proche du lieu) et une salle fermée construite 40 m sous la porte : on y entre avec E, on en sort par la porte.
// Le sol et les murs de la salle sont branchés sur groundAt / solidAt via W.inside (voir world.js).
import { THREE, scene, $ } from './core.js';
import { W, terrainH, groundAt, solidAt, groundRing } from './world.js';
import { makeHuman, animate } from './human.js';
import { S, addMoney, save } from './game.js';
setStudioTip(v => addMoney(v, 'Coup de main à la réserve du kiosque'));
import { PL } from './mission.js';
import { WANTED, addWanted } from './wanted.js';
import { supState } from './powers.js';
import { ENV } from './env.js';
import { meuble, remplace } from './meubles.js';

let A = null;
export const INT = { cur: null, list: [] };
const DEPTH = 40;

// lieux (entièrement fictifs) ; at = lieu de référence, r = rayon de recherche de la façade
const DEFS = [
  { id: 'neon', name: 'Bar Le Néon', at: 'flon', r: 70, hw: 7, hd: 5.5, wall: 0x4a3a52, floor: 0x4a3a30, ceil: 0x2a2430, build: barNeon,
    act: { txt: 'commander un verre · 12 CHF', cost: 12, run: () => { S.stamina = 100; S.hp = Math.min(100, S.hp + 10); return 'Un verre au comptoir. Endurance au maximum.'; } } },
  { id: 'cafe', name: 'Café des Escaliers', at: 'stf', r: 60, hw: 6, hd: 5, wall: 0xd8cbb2, floor: 0x6b4a32, ceil: 0xe8e0d0, build: cafe,
    act: { txt: 'manger un plat du jour · 22 CHF', cost: 22, run: () => { S.hp = Math.min(100, S.hp + 45); return 'Plat du jour avalé. Santé +45.'; } } },
  { id:'pizza_bourg',name:'Pizza Bourg',at:'stf',dx:23,dz:-24,r:95,recall:true,poi:'🍕',
    storefront:{top:'PIZZA BOURG',sub:'FOUR · SALLE · À EMPORTER',accent:0xc45a41},
    hw:6.22,hd:4.72,H:3.65,wall:0x8e6d57,floor:0x805b49,ceil:0xd0a98b,build:pizzaBourg,
    act:{txt:'commander une margherita · 16 CHF',cost:16,run:()=>{S.stamina=Math.min(100,S.stamina+30);return 'Margherita sortie du four. Endurance +30, dans la limite de la jauge.';}} },
  { id:'kiosk_lausanne',name:'Kiosque du Flon',at:'flon',dx:-76,dz:-81,r:67,recall:true,poi:'🗞️',
    storefront:{top:'KIOSQUE DU FLON',sub:'PRESSE · CARTES DU LÉMAN',accent:0x427d75},
    hw:4.8,hd:5,H:3.3,wall:0xb7c7bb,floor:0x818175,ceil:0xeae1cd,
    build(R){dressShop(THREE,IH,R,'news');R.acts=[
      {at:[0,-.7],txt:'Consulter la gazette',run:()=> 'Gazette du Flon : les commerces ouverts sont indiqués sur la carte.'},
      {at:[-2.75,1.35],txt:'Lire la vitrine',run:()=> 'Cartes et journaux du Léman.'}
    ];} },
  { id: 'planque', name: 'Ta planque', at: 'riponne', r: 70, hw: 5, hd: 4.5, wall: 0xb8b0a2, floor: 0x7a5a3c, ceil: 0xe0dad0, build: flat,
    act: { txt: 'dormir et sauvegarder', cost: 0, run: () => { S.hp = 100; S.stamina = 100; ENV.hour = (ENV.hour + 8) % 24; save(A.pl); return 'Tu dors 8 heures. Partie sauvegardée.'; } } },
  { id: 'notaire', name: 'Étude du Notaire', at: 'cath', r: 60, hw: 5.5, hd: 4.5, wall: 0x3a2a20, floor: 0x5a3a26, ceil: 0x2a2018, build: office, needDone: 'c1m1',
    act: { txt: 'consulter les registres', cost: 0, run: () => 'Les registres parlent de terrains au bord du lac. Le Notaire n’en dira pas plus… pour l’instant.' } },
  // V20 : huit nouveaux intérieurs (lieux fictifs)
  { id: 'pharma', name: 'Pharmacie du Grand-Pont', at: 'stf', dx: 34, dz: 8, r: 60, hw: 5, hd: 4.5, wall: 0xf2f4f2, floor: 0xd8dcd8, ceil: 0xf8f8f8, build: pharmacie,
    act: { txt: 'soins complets · 30 CHF', cost: 30, run: () => { S.hp = 100; S.stamina = 100; return 'Pansements, vitamines et un sermon sur les super-pouvoirs. Santé au maximum.'; } } },
  { id: 'boulange', name: 'Boulangerie Chez Mireille', at: 'riponne', dx: -34, dz: 6, r: 60, hw: 5, hd: 4, wall: 0xf0e2c8, floor: 0x9a6a42, ceil: 0xf4ead8, build: boulangerie,
    act: { txt: 'un croissant et une tresse · 6 CHF', cost: 6, run: () => { S.hp = Math.min(100, S.hp + 25); const s = supState(); s.energy = Math.min(100, s.energy + 25); return 'Encore tiède. Santé +25, énergie +25.'; } } },
  { id: 'gym', late: true, recall: true, name: 'Foudre Fitness', poi: '🏋', storefront: {top:'FOUDRE FITNESS',sub:'ENTRAÎNEMENT · CARDIO · BOXE',accent:0x52c9b5}, H:3.6, hw: 7, hd: 5.5, wall: 0x2a2d33, floor: 0x1a1c20, ceil: 0x15161a, build: gym,
    act: { txt: 's’entraîner · 15 CHF', cost: 15, run: () => { const s = supState(); s.energy = 100; S.stamina = 100; ENV.hour = (ENV.hour + 1) % 24; return 'Une heure de sac de frappe et de tractions. Énergie et endurance au maximum.'; } } },
  { id: 'fnac', late: true, recall:true, name: 'Fnac · Flon', poi:'🛍️', storefront:{top:'fnac',sub:'LIVRES · MANGAS · MULTIMÉDIA',accent:0xf0ae38}, hw:7.8,hd:6,H:3.7,wall:0xe0d4b8,floor:0x8c7660,ceil:0xf3ebd9,build:fnac44,
    act:{txt:'voir la sélection du libraire',cost:0,run:()=> 'Au rayon BD : la sélection Léman, les mangas et les nouveautés jeux vidéo.'} },
  { id: 'decathlon', late:true, recall:true, name:'Decathlon · Bel-Air', poi:'🛍️', storefront:{top:'DECATHLON',sub:'SPORT · RUNNING · ATELIER',accent:0x477bff}, hw:8.1,hd:6.4,H:3.8,wall:0xd2dbea,floor:0x8b969e,ceil:0xe4ecff,build:deca44,
    act:{txt:'parler à l’accueil sport',cost:0,run:()=> 'Le rayon running est à gauche, le football et l’atelier vélo sont au fond.'} },
  { id: 'musee', name: 'Musée de l’Orage', at: 'cath', dx: -34, dz: -8, r: 60, hw: 7.5, hd: 5.5, H: 4.2, wall: 0xf4f2ee, floor: 0x8a7a68, ceil: 0xfaf8f4, build: musee,
    act: { txt: 'lire la vitrine de l’Éclat', cost: 0, run: () => { const s = supState(); if (!s.museum) { s.museum = 1; if (s.align === 'hero') s.karma = Math.min(100, (s.karma || 0) + 3); } return '« 1964 : un orage violet frappe la Cathédrale. On retrouve ce cristal dans le clocher. Il n’a jamais cessé de briller. »'; } } },
  { id: 'banque', name: 'Banque du Léman', at: 'stf', dx: -38, dz: -6, r: 60, hw: 8, hd: 6, H: 4, wall: 0xe8e2d6, floor: 0xd8d2c4, ceil: 0xf2eee6, build: banque,
    act: { txt: 'aller au coffre', cost: 0, run: () => {
      const s = supState(), d = Math.floor(Date.now() / 36e5);
      if (s.align === 'villain') { if (s.bankT === d) return 'Le coffre a déjà été vidé. Reviens dans une heure.'; s.bankT = d; addMoney(1500, 'Braquage du coffre'); addWanted(3, 'braquage de la Banque du Léman'); return 'Tu arraches la porte du coffre. +1500 CHF… et la Garde arrive !'; }
      if (s.bankT === d) return 'Le conseiller : « Vos intérêts sont déjà versés pour cette heure. »';
      s.bankT = d; const v = Math.min(500, Math.max(20, Math.round(S.money * .02))); addMoney(v, 'Intérêts'); return 'Le conseiller verse tes intérêts : +' + v + ' CHF.'; } } },
  { id: 'cine', name: 'Cinéma du Léman', at: 'flon', dx: -44, dz: 6, r: 70, hw: 7, hd: 9, H: 4.6, wall: 0x3a0d14, floor: 0x2a0a10, ceil: 0x14080a, build: R => cinemaRoom(R), poi: '🎬' }, // v60 : accueil + salle 1 (cinema.js)
  { id: 'qg', name: 'La Crypte · QG des héros', at: 'cath', dx: 30, dz: 10, r: 60, hw: 7, hd: 5.5, H: 4, wall: 0x22202a, floor: 0x2a2832, ceil: 0x15141a, build: qg,
    act: { txt: 'recharger tes pouvoirs', cost: 0, run: () => { const s = supState(); s.energy = 100; S.hp = 100; return 'L’Éclat du QG crépite. Énergie et santé au maximum. Éclipse a laissé un mot : « Ne fais confiance à personne qui sourit trop. »'; } } },
  { id: 'hotel', name: 'Grand Hôtel des Alpes', at: 'riponne', dx: 36, dz: 4, r: 60, hw: 8, hd: 6, H: 4.2, wall: 0xe6d8c0, floor: 0x7a2a2a, ceil: 0xf2ead8, build: hotel,
    act: { txt: 'prendre une chambre · 60 CHF', cost: 60, run: () => { S.hp = 100; S.stamina = 100; ENV.hour = (ENV.hour + 8) % 24; save(A.pl); return 'Une nuit dans des draps de soie. Partie sauvegardée.'; } } },
  // v42 : le MAD (club du Flon, Rue de Genève) et le MAD Café, ajoutés après la construction du Flon
  { id: 'mad', late: true, name: 'MAD · Moulin à Danse', hw: 11, hd: 8, H: 5.6, wall: 0x16101e, floor: 0x141018, ceil: 0x0a080e, build: madClub,
    act: { txt: 'danser jusqu’à l’aube · entrée 25 CHF', cost: 25, run: () => { const s = supState(); S.stamina = 100; s.energy = Math.min(100, (s.energy || 0) + 40); ENV.hour = (ENV.hour + 3) % 24; const k = (S.madVisits = (S.madVisits || 0) + 1);
      return ['Trois heures sur la piste du grand étage. Endurance au maximum, énergie +40.', 'Le DJ te reconnaît et lance ton morceau. La salle crie. Énergie +40.', 'Au petit matin, un videur te glisse : « Ici, on ne parle pas affaires. Sauf au Bedroom. » Énergie +40.'][(k - 1) % 3]; } } },
  { id: 'chalet', late: true, name: 'Les Chalets · MadHouse', hw: 6, hd: 7, H: 4, wall: 0x8a4a2c, floor: 0xa01418, ceil: 0x1a1c26, build: chalet,
    act: { txt: 'partager une fondue · 34 CHF', cost: 34, run: () => { S.hp = 100; S.stamina = 100; return 'Fondue au chaud sous les guirlandes. Santé et endurance au maximum.'; } } },
  { id: 'madcafe', late: true, name: 'MAD Café', hw: 8, hd: 6, H: 3.6, wall: 0x5a4640, floor: 0x6a4a32, ceil: 0x3a3230, build: madCafe,
    act: { txt: 'un burger et des frites · 24 CHF', cost: 24, run: () => { S.hp = Math.min(100, S.hp + 55); S.stamina = 100; return 'Burger maison, frites, sauce du chef. Santé +55. Sur le Wall of Fame, quelqu’un a dessiné ta silhouette.'; } } },
];

// ------------------------------------------------------------------ construction
const mats = new Map();
function mat(c, o = {}) { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .75, metalness: o.m ?? 0, emissive: o.e ?? c, emissiveIntensity: o.ei ?? .28, toneMapped: o.tm ?? true })); return mats.get(k); }
function box(R, w, h, d, c, x, y, z, o = {}, solid = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y + h / 2, z); if (o.ry) m.rotation.y = o.ry; R.g.add(m);
  if (solid) R.solids.push([x - w / 2 - .25, x + w / 2 + .25, z - d / 2 - .25, z + d / 2 + .25]);
  return m;
}
function cyl(R, r, h, c, x, y, z, o = {}, solid = false) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), mat(c, o)); m.position.set(x, y + h / 2, z); R.g.add(m); if (solid) R.solids.push([x - r - .25, x + r + .25, z - r - .25, z + r + .25]); return m; }
function npc(R, look, x, z, h, anim) { const hm = makeHuman(look); hm.g.position.set(x, 0, z); hm.g.rotation.y = h; Object.assign(hm.g.userData, { realOnly: true, realPriority: anim === 'sit' ? 2 : 1 }); R.g.add(hm.g); R.npcs.push({ hm, anim }); }
const LK = (o) => Object.assign({ skin: 1, hair: 0, hairCol: 0, beard: 0, build: 1, outfit: 0, shoes: 0, watch: false, chain: false, body: 0, hat: 0, glasses: 0, face: true }, o);

function tableSimple(R, x, z, c = 0x5a3a24, chairs = 4) {
  cyl(R, .45, .04, c, x, .74, z); cyl(R, .05, .74, 0x222222, x, 0, z);
  for (let k = 0; k < chairs; k++) { const a = k / chairs * Math.PI * 2 + .4, cx = x + Math.sin(a) * .8, cz = z + Math.cos(a) * .8; box(R, .42, .05, .42, c, cx, .45, cz); box(R, .42, .5, .05, c, cx - Math.sin(a) * .2, .48, cz - Math.cos(a) * .2, { ry: a }); for (const [lx, lz] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) box(R, .04, .45, .04, 0x222222, cx + lx, 0, cz + lz); }
}
// table et tabourets de la bibliothèque (les formes simples restent le temps du chargement)
const SETS = [['table_jardin', 'tabouret_jardin'], ['hotel_table_repas', 'hotel_tabouret']];
function table(R, x, z, c = 0x5a3a24, chairs = 4) {
  const [t, st] = SETS[c === 0x2a2a2a || c === 0x3a2a1e ? 1 : 0], n = R.g.children.length;
  tableSimple(R, x, z, c, chairs); R.solids.push([x - .3, x + .3, z - .3, z + .3]);
  const old = R.g.children.slice(n);
  meuble(R.g, t, x, 0, z, 0, { old });
  for (let k = 0; k < chairs; k++) { const a = k / chairs * Math.PI * 2 + .4; meuble(R.g, st, x + Math.sin(a) * .75, 0, z + Math.cos(a) * .75, a + Math.PI); }
}
function lamp(R, x, z, H, c = 0xffd9a0) { box(R, .02, .5, .02, 0x222222, x, H - .5, z); const s = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), mat(c, { e: c, ei: 2.2, tm: false })); s.position.set(x, H - .62, z); R.g.add(s); }
function barNeon(R) {
  const { hw, hd } = R;
  box(R, 6, 1.1, .7, 0x4a2a1c, 0, 0, -hd + 2, { r: .4 }, true); box(R, 6.2, .06, .9, 0x1a1a1a, 0, 1.1, -hd + 2, { r: .2, m: .4 });
  box(R, 6.4, 2.2, .35, 0x20181c, 0, .9, -hd + .3); // étagère
  for (let i = 0; i < 26; i++) { const c = [0x3a7a3a, 0x8a5a1a, 0xc0c0d0, 0x6a1a2a, 0xd8b04a][i % 5]; cyl(R, .05, .3, c, -3 + i * .24, 1.3 + (i % 2) * .62, -hd + .35, { e: c, ei: .5 }); }
  for (let i = -2; i <= 2; i++) { cyl(R, .2, .05, 0xb02a3a, i * 1.15, .78, -hd + 2.75); cyl(R, .04, .78, 0x333333, i * 1.15, 0, -hd + 2.75); }
  const neonC = [0xff3a8a, 0x3ad8ff];
  box(R, 5, .06, .06, neonC[0], 0, 2.6, -hd + .5, { e: neonC[0], ei: 3, tm: false }); box(R, .06, .06, hd * 1.6, neonC[1], -hw + .1, 2.7, 0, { e: neonC[1], ei: 3, tm: false }); box(R, .06, .06, hd * 1.6, neonC[0], hw - .1, 2.7, 0, { e: neonC[0], ei: 3, tm: false });
  table(R, -4, 1.6, 0x2a2a2a, 3); table(R, 4.2, 1.2, 0x2a2a2a, 3); table(R, 4.6, -1.8, 0x2a2a2a, 2);
  box(R, 1.6, .8, .8, 0x4a1a2a, -5.6, 0, -1.5, {}, true); // banquette
  npc(R, LK({ outfit: 2, hair: 1, beard: 1 }), 0, -hd + 1.3, 0, 'idle');
  npc(R, LK({ body: 1, hair: 4, hairCol: 6, outfit: 6 }), -1.15, -hd + 2.9, Math.PI, 'talk');
  npc(R, LK({ outfit: 4, skin: 4, hair: 3 }), 4.2, 2.0, Math.PI, 'talk');
  R.actAt = [0, -hd + 2.9];
}
function cafe(R) {
  const { hw, hd } = R;
  box(R, 3.6, 1.05, .7, 0x6b4a32, -hw + 2.6, 0, -hd + 1.4, {}, true); box(R, 3.8, .05, .85, 0xe8e4dc, -hw + 2.6, 1.05, -hd + 1.4, { r: .25 });
  box(R, .5, .55, .45, 0x8a8a8a, -hw + 1.4, 1.1, -hd + 1.4, { m: .7, r: .3 }); // machine à café
  box(R, 4, .9, .3, 0x5a3a26, -hw + 2.6, 1.4, -hd + .2);
  for (let i = 0; i < 8; i++) box(R, .22, .22, .22, [0xc9a46a, 0xe8e0d0, 0x8a5a3a][i % 3], -hw + 1 + i * .45, 1.65, -hd + .25);
  // Deux tables Bistro, hors de l’axe de sortie et des places occupées par les PNJ.
  table(R, 1.5, -2); table(R, 1.5, 1); table(R, 3.8, 1.2); table(R, -2.5, 1.5);
  const bistroFirst=R.g.children.length;tableSimple(R,3.8,-2,0x5a3a24,2);
  prepareMobiverse(R,'table_bourg_0_7x0_7_brun_fonte',3.8,0,-2,0,{foot:[.54,.54],old:R.g.children.slice(bistroFirst),group:'bistro-cafe'});
  for(const side of [-1,1]) prepareMobiverse(R,'chaise_bourg_miel_2b',3.8+side*.76,0,-2,-side*Math.PI/2,{foot:[.34,.35],group:'bistro-cafe'});
  for (const [x, z] of [[2.6, -.5], [-1, -1], [2.6, 2.6]]) lamp(R, x, z, R.H);
  meuble(R.g, 'retro70_plant', hw - .6, 0, hd - .8); meuble(R.g, 'tableau_emeraude', .4, .2, -hd + .04); meuble(R.g, 'tableau_emeraude', 1.6, .2, -hd + .04);
  box(R, 1.6, 1, .05, 0x2a3a2a, hw - 1.2, 1.3, -hd + .04); // ardoise du menu
  npc(R, LK({ outfit: 1, hair: 2, hairCol: 2 }), -hw + 2.6, -hd + .75, 0, 'idle');
  npc(R, LK({ body: 1, hair: 7, hairCol: 4, outfit: 8, glasses: 1 }), 1.5, -1.2, Math.PI, 'talk');
  npc(R, LK({ outfit: 3, skin: 3, beard: 2 }), 3.8, 1.9, Math.PI, 'talk');
  R.actAt = [-hw + 2.6, -hd + 2.2];
}
function flat(R) {
  const { hw, hd } = R;
  remplace(R.g, () => {
  box(R, 1.8, .45, 2.1, 0x4a4a5a, -hw + 1.2, 0, -hd + 1.3, {}, true); box(R, 1.8, .2, 2.1, 0xe8e4dc, -hw + 1.2, .45, -hd + 1.3); box(R, 1.8, .9, .1, 0x5a3a26, -hw + 1.2, .3, -hd + .2); box(R, .6, .12, .4, 0xffffff, -hw + 1.2, .65, -hd + .55);
  }, 'retro70_bed', -hw + 1.2, 0, -hd + 1.3, 0);
  remplace(R.g, () => {
  box(R, 2.2, .45, .9, 0x6a3a2a, 2.2, 0, 1.4, {}, true); box(R, 2.2, .5, .2, 0x6a3a2a, 2.2, .45, 1.8); // canapé
  }, 'canape_riad', 2.2, 0, 1.4, Math.PI, { s: 1.25 });
  box(R, 1.6, .45, .4, 0x1a1a1a, 2.2, 0, -1.6, {}, true); box(R, 1.4, .8, .05, 0x101418, 2.2, .7, -1.65, { e: 0x2a4a6a, ei: .9 }); // TV
  remplace(R.g, () => {
  box(R, 1.1, .4, .6, 0x5a3a26, 2.2, 0, .2); // table basse
  }, 'table_basse_retro', 2.2, 0, .2, 0);
  remplace(R.g, () => {
  box(R, 1, 1.9, .5, 0x5a3a26, hw - .4, 0, -hd + .4, { ry: 0 }, true); // armoire
  }, 'garde_manger_retro', hw - .5, 0, -hd + .3, 0);
  remplace(R.g, () => {
  box(R, 2.6, .05, 1.8, 0x8a2a2a, 1.6, .01, 0); // tapis
  }, 'tapis_riad', 1.6, .005, 0, 0, { s: 1.5 });
  box(R, 1, .8, .6, 0x3a3a3a, -hw + .6, 0, 1.5, {}, true); box(R, .5, .6, .05, 0x2a2a2a, -hw + .6, .8, 1.3); // coffre
  lamp(R, 0, 0, R.H);
  R.actAt = [-hw + 1.2, -hd + 2.8];
}
function office(R) {
  const { hw, hd } = R;
  const desk=box(R, 2.2, .78, 1, 0x3a2416, 0, 0, -hd + 1.8, { r: .4 }, true);
  prepareMobiverse(R,'bureau_etabli_1_4m_fume_noir',0,0,-hd+1.8,0,{old:[desk]});
  box(R, .7, 1.1, .7, 0x1a1a1a, 0, 0, -hd + .9);
  for (const x of [-hw + .3, hw - .3]) for (let k = 0; k < 3; k++) { box(R, .4, 2.4, 1.6, 0x2a1a10, x, 0, -2 + k * 1.8, {}, true); for (let s = 0; s < 5; s++) for (let b = 0; b < 8; b++) box(R, .25, .3, .14, [0x6a1a1a, 0x1a3a5a, 0x3a5a2a, 0xa08a5a][(s + b + k) % 4], x, .1 + s * .46, -2.6 + k * 1.8 + b * .18); }
  box(R, 3.4, .03, 2.4, 0x6a1a1a, 0, .01, .5); // tapis
  const oldLamp=box(R, .6, .25, .4, 0xd8b04a, .55, .78, -hd + 1.8, { m: .8, r: .3 });
  prepareMobiverse(R,'lampe_compas_anthracite',.44,.754,-hd+1.8,0,{old:[oldLamp]});
  lamp(R, 0, 0, R.H, 0xffe0b0);
  for (const x of [-1.8, 1.8]) meuble(R.g, 'hotel_tableau', x, 0, -hd + .04, 0);
  npc(R, LK({ hair: 3, hairCol: 4, beard: 2, build: 2, outfit: 1, glasses: 1 }), 0, -hd + 1, 0, 'idle');
  R.actAt = [0, -hd + 2.9];
}

// ---- V20 : nouveaux décors intérieurs
const pick = a => a[Math.random() * a.length | 0];
function painting(R, x, y, z, w, h, ry, seed) {
  const c = document.createElement('canvas'); c.width = 96; c.height = 72; const g = c.getContext('2d'), r = n => (Math.sin(seed * 91.7 + n * 12.9) * 43758.5) % 1;
  g.fillStyle = ['#1d3a5a', '#e8d8b0', '#2a1a3a', '#c86a3a'][seed % 4]; g.fillRect(0, 0, 96, 72);
  for (let i = 0; i < 9; i++) { g.fillStyle = `hsl(${Math.abs(r(i)) * 360},65%,${40 + Math.abs(r(i + 9)) * 35}%)`; g.beginPath(); g.arc(Math.abs(r(i + 2)) * 96, Math.abs(r(i + 4)) * 72, 6 + Math.abs(r(i + 6)) * 22, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const f = box(R, w + .14, h + .14, .05, 0x8a6a2a, x, y - .07, z, { ry, m: .6, r: .3 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25 })); m.position.set(x + Math.sin(ry) * .03, y + h / 2, z + Math.cos(ry) * .03); m.rotation.y = ry; R.g.add(m); return f;
}
function plant(R, x, z, s = 1) { remplace(R.g, () => plantSimple(R, x, z, s), 'retro70_plant', x, 0, z, 0, { s: s * 1.15 }); }
function plantSimple(R, x, z, s) { cyl(R, .22 * s, .45 * s, 0x8a5a3a, x, 0, z); const l = new THREE.Mesh(new THREE.IcosahedronGeometry(.45 * s, 0), mat(0x3a7a3a, { ei: .15 })); l.position.set(x, .45 * s + .4 * s, z); R.g.add(l); }
// fausses fenêtres : vue de la ville (couleur mise à jour à l'entrée selon l'heure)
function fakeWindows(R, n = 2) {
  if (!R.winMat) R.winMat = new THREE.MeshBasicMaterial({ color: 0x9fc8ee, toneMapped: false });
  for (const sx of [-1, 1]) for (let i = 0; i < n; i++) {
    const z = -R.hd + (i + 1) * (R.hd * 2) / (n + 1), x = sx * (R.hw - .03), m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), R.winMat); m.position.set(x, 1.7, z); m.rotation.y = -sx * Math.PI / 2; R.g.add(m);
    box(R, .08, .08, 1.5, 0xe8e4dc, x - sx * .02, 2.44, z); box(R, .08, .08, 1.5, 0xe8e4dc, x - sx * .02, .95, z); box(R, .08, 1.6, .08, 0xe8e4dc, x - sx * .02, .9, z); box(R, .2, .06, 1.5, 0xd8d2c4, x - sx * .08, .9, z);
  }
}
function shelfWall(R, x, z, w, cols, rows = 4, ry = 0) {
  box(R, w, 2.2, .4, 0xe8e8e8, x, 0, z, { ry }, true);
  for (let r = 0; r < rows; r++) for (let i = 0; i < Math.floor(w / .22); i++) { const c = pick(cols); box(R, .16, .2 + (i % 3) * .05, .14, c, x - w / 2 + .15 + i * .22, .25 + r * .5, z + .08, { ei: .35 }); }
}
// v60 : les vieux meubles dessinés en boîtes de 6 salles (pharmacie, banque, Fnac, Decathlon, salle de sport, centres de soins)
// sont remplacés par le mobilier Möbiverse (Leïla & Charlie, Têtard Studio). [id, x, z, rotation, collision [demi-x, demi-z], y]
const RW = Math.PI / 2;
function mobi(R, list) { for (const [id, x, z, rot = 0, foot = null, y = 0] of list) prepareMobiverse(R, id, x, y, z, rot, foot ? { foot } : {}); }
function pharmacie(R) {
  const { hw, hd } = R;
  mobi(R, [
    ['kiosque_gondole_murale_4m_h2_1_5e_garnie', -2.05, -hd + .04, 0, [2.15, .4]], ['kiosque_gondole_murale_4m_h2_1_5e_garnie', 2.05, -hd + .04, 0, [2.15, .4]],
    ['kiosque_comptoir_2_4m_lisse', 0, -hd + 1.9, 0, [1.4, .5]], ['kiosque_terminal', .65, -hd + 1.9, 0, null, 1.0],
    ['kiosque_tourniquet_cartes_5n_garni', 2.1, -hd + 1.9, 0, [.35, .35]],
    ['kiosque_gondole_murale_3m_h2_1_5e_garnie', -hw + .04, .3, RW, [.4, 1.6]], ['kiosque_gondole_murale_3m_h2_1_5e_garnie', hw - .04, .3, -RW, [.4, 1.6]],
    ['kiosque_gondole_centrale_3m_h1_4_3e_garnie', -2.1, 1.1, RW, [.6, 1.6]], ['kiosque_gondole_centrale_3m_h1_4_3e_garnie', 2.1, 1.1, RW, [.6, 1.6]],
    ['plante_pot_beton_figuier_lyre_anthracite', hw - .5, hd - .5, 0, [.3, .3]], ['plante_pot_beton_figuier_lyre_anthracite', -hw + .5, hd - .5, 0, [.3, .3]],
    ['kiosque_signaletique_chevalet', -1.3, hd - 1.2, .3],
  ]);
  box(R, .8, .25, .06, 0x2aff6a, -.3, 2.55, -hd + .5, { e: 0x2aff6a, ei: 3, tm: false }); box(R, .25, .8, .06, 0x2aff6a, -.3, 2.27, -hd + .5, { e: 0x2aff6a, ei: 3, tm: false });
  for (const [x, z] of [[-1.5, 0], [1.5, 0], [0, 2]]) lamp(R, x, z, R.H, 0xf0fff4);
  npc(R, LK({ body: 1, hair: 5, hairCol: 3, outfit: 5, glasses: 1 }), 0, -hd + 1.2, 0, 'idle');
  npc(R, LK({ hair: 3, hairCol: 4, outfit: 12, beard: 1 }), .2, .4, Math.PI * .8, 'phone');
  R.actAt = [0, -hd + 2.6];
}
function boulangerie(R) {
  const { hw, hd } = R;
  box(R, 4, .9, .8, 0xd8c8a8, 0, 0, -hd + 1.8, {}, true); box(R, 4, .5, .8, 0xbfe4ff, 0, .9, -hd + 1.8, { r: .05, ei: .4 });
  for (let i = 0; i < 14; i++) { const t = i % 3; const m = t ? box(R, .28, .12, .16, 0xc8883a, -1.7 + i * .26, 1.0, -hd + 1.75, { ei: .3 }) : cyl(R, .1, .1, 0xd8a050, -1.7 + i * .26, 1.0, -hd + 1.85, { ei: .3 }); void m; }
  box(R, 4.5, 2.2, .4, 0x8a5a3a, 0, 0, -hd + .25, {}, true);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .28, 3, 6), mat(r % 2 ? 0xb8783a : 0xd8a058, { ei: .3 })); l.rotation.z = Math.PI / 2; l.position.set(-1.9 + i * .47, .35 + r * .5, -hd + .4); R.g.add(l); }
  table(R, 2.8, 1.5, 0xe8e4dc, 2); table(R, -2.8, 1.5, 0xe8e4dc, 2); plant(R, hw - .6, hd - .8);
  lamp(R, -1, 0, R.H, 0xffe0a0); lamp(R, 1, 0, R.H, 0xffe0a0);
  npc(R, LK({ body: 1, hair: 7, hairCol: 2, outfit: 5, build: 2 }), 0, -hd + 1.0, 0, 'talk');
  npc(R, LK({ body: 1, hair: 4, hairCol: 7, outfit: 7, glasses: 1 }), 2.8, .7, 0, 'talk');
  fakeWindows(R, 1); bakeryMobiverse(THREE,R,{box,signTex}); R.actAt = [0, -hd + 2.8];
}
function shopShelves44(R, sport) {
  const {hw,hd,H}=R, theme=sport?0x2e56bc:0xad7127;
  const L=[];
  for(const dir of [-1,1]){ const x=dir*(hw-.04), rot=-dir*RW; L.push(['kiosque_gondole_murale_4m_h2_1_5e_garnie',x,-2.3,rot,[.4,2.1]],['kiosque_gondole_murale_4m_h2_1_5e_garnie',x,1.8,rot,[.4,2.1]]);
    L.push(['kiosque_gondole_centrale_3m_h1_4_3e_garnie',dir*2.6,-.3,RW,[.6,1.6]],['kiosque_gondole_centrale_3m_h1_4_3e_garnie',dir*2.6,3.1,RW,[.6,1.6]]); }
  L.push(['kiosque_comptoir_2_4m_lisse',0,-hd+1.6,0,[1.4,.5]],['kiosque_terminal',.8,-hd+1.6,0,null,1.0]);
  if(sport) L.push(['kiosque_gondole_murale_3m_h2_1_5e_garnie',0,-hd+.04,0,[1.6,.4]],['kiosque_frigo_4p_garni',-(hw-2.7),-hd+.04,0,[1.5,.85]],['kiosque_gondole_murale_3m_h2_1_5e_garnie',hw-2.7,-hd+.04,0,[1.6,.4]],
    ['banc_forge_1_8m_naturel',0,2.6,0,[.95,.3]],['kiosque_carton_moyen_pile2',-(hw-1.3),hd-1.2,.4,[.25,.2]],['kiosque_carton_moyen_pile2',hw-1.3,hd-1.2,-.3,[.25,.2]]);
  else L.push(['kiosque_presentoir_presse_2_4m_garni',0,-hd+.04,0,[1.3,.4]],['bibliotheque_echafaudage_3x5_naturel_garnie',-(hw-2.9),-hd+.26,0,[1.45,.4]],['bibliotheque_echafaudage_3x5_naturel_garnie',hw-2.9,-hd+.26,0,[1.45,.4]],
    ['kiosque_tourniquet_cartes_5n_garni',0,2.4,0,[.35,.35]],['fauteuil_atelier_cognac_fume_ecru',-(hw-1.6),hd-1.3,Math.PI*.8,[.5,.5]],['plante_pot_beton_olivier_brut',hw-1.1,hd-1.1,0,[.6,.6]]);
  mobi(R,L);
  for(const x of [-2.6,2.6]) for(const z of [-hd+1.5,0,hd-1.1])box(R,2.8,.045,.075,0xf5f3de,x,H-.16,z,{e:0xfff4d4,ei:2,tm:false});
  const marker = new THREE.Mesh(new THREE.PlaneGeometry(4.5,.88), new THREE.MeshBasicMaterial({map:signTex(sport?'ATELIER & FOOTBALL':'LIBRAIRIE & MULTIMÉDIA'),toneMapped:false}));
  marker.position.set(0,2.64,-hd+.04);R.g.add(marker);
  box(R,4.6,.05,.05,theme,0,2.18,-hd+.05,{e:theme,ei:1.4,tm:false});
  npc(R,LK({outfit:sport?4:1,hair:3,glasses:sport?0:1}),0,-hd+.95,0,'idle');
  R.actAt=[0,-hd+2.6];
}
function fnac44(R){shopShelves44(R,false);}
function deca44(R){shopShelves44(R,true);}
function gym(R) {
  const { hw, hd } = R;
  box(R, hw * 2 - .2, 2.4, .04, 0xbfd8e8, 0, .2, -hd + .05, { m: .9, r: .05, ei: .3 }); // miroir
  for (let i = 0; i < 3; i++) { const x = -4.5 + i * 1.6; box(R, .8, .25, 1.8, 0x1a1a1a, x, 0, -hd + 2, {}, true); box(R, .7, .05, 1.5, 0x333333, x, .25, -hd + 2.1); box(R, .06, 1.2, .06, 0x888888, x - .3, .25, -hd + 1.25); box(R, .06, 1.2, .06, 0x888888, x + .3, .25, -hd + 1.25); box(R, .7, .3, .2, 0x2a2a2a, x, 1.3, -hd + 1.25, { e: 0x3ab0ff, ei: .8 }); }
  box(R, 2.4, .08, .08, 0xaaaaaa, 3, 1.3, -hd + 1.4, { m: .9 }); for (const s of [-1, 1]) { cyl(R, .28, .08, 0x1a1a1a, 3 + s * 1.1, 1.06, -hd + 1.4); box(R, .1, 1.5, .1, 0x444444, 3 + s * .8, 0, -hd + 1.4, {}, true); }
  for (let i = 0; i < 2; i++) { cyl(R, .28, 1.1, 0xb02a2a, -3 + i * 2, .5, 2.4); box(R, .05, .5, .05, 0x333333, -3 + i * 2, 1.6, 2.4); }
  box(R, 3, .02, 2.4, 0x2a5a8a, 3.5, .01, 2, { ei: .25 }); // tapis de sol
  mobi(R, [ // v60 : vestiaires, bancs, frigo à boissons et plantes Möbiverse à la place des vieux casiers et haltères en boîtes
    ['nacre_vestiaire_2_4m_garni', hw - .3, 1.5, -RW, [.4, 1.3]], ['nacre_vestiaire_2_4m_garni', hw - .3, -1.1, -RW, [.4, 1.3]],
    ['banc_forge_1_8m_naturel', hw - 1.4, 1.5, RW, [.3, .95]], ['banc_forge_1_8m_naturel', 3, -hd + 2.3, 0, [.95, .3]],
    ['kiosque_frigo_4p_garni', -hw + .04, -.6, RW, [.85, 1.5]],
    ['plante_pot_beton_figuier_lyre_anthracite', -hw + .5, hd - .5, 0, [.3, .3]], ['plante_pot_beton_figuier_lyre_anthracite', hw - .5, hd - .5, 0, [.3, .3]],
  ]);
  for (const [x, z] of [[-3, 0], [3, 0]]) lamp(R, x, z, R.H, 0xe8f4ff);
  box(R, 6, .06, .06, 0xffe02a, 0, 2.9, -hd + .2, { e: 0xffe02a, ei: 3, tm: false });
  npc(R, LK({ outfit: 4, build: 2, hair: 3, skin: 4 }), -4.5, -hd + 2.1, Math.PI, 'run');
  npc(R, LK({ body: 1, outfit: 10, hair: 5, hairCol: 1 }), -2.9, -hd + 2.1, Math.PI, 'walk');
  npc(R, LK({ outfit: 10, build: 2, beard: 1 }), -3, 1.8, 0, 'interact');
  for(const x of [-4.9,0,4.9])box(R,3.15,.055,.075,0xdafff3,x,R.H-.16,.1,{e:0xaef8eb,ei:1.9,tm:false});
  R.actAt = [3, -hd + 3.2];
}
function musee(R) {
  const { hw, hd } = R;
  for (let i = 0; i < 3; i++) painting(R, -4 + i * 4, 1.2, -hd + .04, 1.8, 1.3, 0, i + 3);
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) painting(R, sx * (hw - .04), 1.2, -2 + i * 4, 1.6, 1.1, -sx * Math.PI / 2, i * 2 + (sx > 0 ? 7 : 11));
  box(R, .9, 1, .9, 0xf8f6f0, 0, 0, -.5, {}, true); const cr = new THREE.Mesh(new THREE.OctahedronGeometry(.28, 0), mat(0xb04aff, { e: 0xb04aff, ei: 2.5, tm: false })); cr.position.set(0, 1.45, -.5); R.g.add(cr); R.spin = cr;
  box(R, .8, .7, .8, 0xbfe0ff, 0, 1, -.5, { r: .05, ei: .1 }).material = new THREE.MeshStandardMaterial({ color: 0xbfe0ff, transparent: true, opacity: .25, roughness: .05 });
  for (const x of [-3.5, 3.5]) { box(R, .6, .9, .6, 0xf8f6f0, x, 0, 1.5, {}, true); const st = new THREE.Mesh(new THREE.TorusKnotGeometry(.18, .06, 48, 8), mat(0xb08a3a, { m: .8, r: .3 })); st.position.set(x, 1.2, 1.5); R.g.add(st); }
  box(R, 2.4, .45, .5, 0x3a2a1e, 0, 0, 2.6); // banc
  for (const [x, z] of [[-4, -2], [0, -2], [4, -2], [0, 1.5]]) lamp(R, x, z, R.H, 0xfff4e0);
  npc(R, LK({ outfit: 0, hair: 1, build: 2, hat: 1 }), hw - 1, hd - 1.2, -Math.PI * .75, 'idle');
  npc(R, LK({ outfit: 11, hat: 1, glasses: 1, body: 1, hair: 5 }), -4, -hd + 1.8, Math.PI, 'phone');
  npc(R, LK({ outfit: 12, hair: 0, hairCol: 4, beard: 2 }), 3, -hd + 1.6, Math.PI, 'idle');
  R.actAt = [0, .6];
}
function banque(R) {
  const { hw, hd } = R;
  const L = [];
  for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3; L.push(['kiosque_comptoir_2_4m_lisse', x, -hd + 2.4, 0, [1.4, .5]], ['kiosque_terminal', x + .75, -hd + 2.4, 0, null, 1.0]); box(R, 2.4, .9, .04, 0xbfe0ff, x, 1.0, -hd + 2.1, { r: .05, ei: .3 }); npc(R, LK({ outfit: i % 2 ? 8 : 1, body: i % 2, hair: i % 2 ? 7 : 1, hairCol: i }), x, -hd + 1.6, 0, 'idle'); }
  // porte du coffre
  const v = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, .3, 32), mat(0x9aa0a8, { m: .95, r: .25 })); v.rotation.x = Math.PI / 2; v.position.set(hw - 2, 1.5, -hd + .2); R.g.add(v);
  for (let k = 0; k < 6; k++) { const sp = box(R, .08, .9, .08, 0x6a6e74, hw - 2 + Math.cos(k) * .1, 1.05, -hd + .4, { m: .9 }); sp.rotation.z = k * Math.PI / 3; }
  cyl(R, .28, .2, 0xd8b04a, hw - 2, 1.4, -hd + .38, { m: .9 });
  L.push( // v60 : salon d'attente, file à cordons, bibliothèque et lustre Möbiverse à la place des colonnes et du tapis en boîtes
    ['tapis_medaillon', -.5, 2.5, 0], ['poteaux_cordon_ensemble', 0, -hd + 3.8, 0, [.9, .25]],
    ['fauteuil_majordome_2p_champagne', -hw + .6, 2.5, RW, [.6, .95]], ['table_basse_dalle_1_3x0_7m_brut_fume', -hw + 2, 2.5, RW, [.45, .75]],
    ['fauteuil_majordome_1p_emeraude', -hw + 3.3, 1.8, -RW, [.6, .6]], ['fauteuil_majordome_1p_emeraude', -hw + 3.3, 3.2, -RW, [.6, .6]],
    ['bibliotheque_veilleuse_noyer_garnie', hw - .32, 1.6, -RW, [.4, .95]], ['nacre_tableau_grand', -hw + .06, -1.4, RW, null, .9],
    ['plante_pot_beton_olivier_brut', hw - .9, hd - .9, 0, [.6, .6]], ['plante_pot_beton_figuier_lyre_anthracite', -hw + .5, hd - .5, 0, [.3, .3]],
    ['lustre_cascade_petit', -.5, 2.5, 0, null, R.H - .05]);
  mobi(R, L);
  placeModel('candle-holder-tavern', R.g, { x: -hw + 2, y: .38, z: 2.5, h: .32 }); // bougeoir de Toledo sur la table basse
  for (const [x, z] of [[-4, -1], [4, -1], [3, 3]]) lamp(R, x, z, R.H, 0xfff4e0);
  npc(R, LK({ outfit: 0, build: 2, hair: 3, glasses: 1 }), hw - 3.6, -hd + 1.4, 0, 'idle');
  npc(R, LK({ outfit: 0, build: 2, hair: 3, skin: 5 }), hw - 1.4, hd - 2.2, -Math.PI * .75, 'idle');
  npc(R, LK({ outfit: 3, hair: 2 }), 1.5, 1.2, Math.PI, 'phone');
  R.actAt = [hw - 2, -hd + 1.6];
}
function cinema(R) {
  const { hw, hd } = R;
  const c = document.createElement('canvas'); c.width = 256; c.height = 112; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 256, 112); gr.addColorStop(0, '#1a2a6a'); gr.addColorStop(1, '#ff6a2a'); g.fillStyle = gr; g.fillRect(0, 0, 256, 112); g.fillStyle = '#fff'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('LE HÉROS DU LÉMAN III', 128, 62);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(hw * 1.6, hw * .7), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); scr.position.set(0, 2.4, -hd + .05); R.g.add(scr); R.screen = scr;
  box(R, hw * 1.7, .3, .3, 0x5a0a14, 0, 3.9, -hd + .1);
  for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) { if (i === 4) continue; const x = -3.6 + i * .9, z = -hd + 3 + r * 1.3, y = r * .12; box(R, .7, .45 + y, .6, 0x8a0a1a, x, 0, z, {}, true); box(R, .7, .6, .12, 0x8a0a1a, x, .45 + y, z + .3); if ((r * 9 + i) % 3 === 0) npc(R, LK({ body: (r + i) % 2, hair: (i % 7), hairCol: r, outfit: [5, 6, 2, 11, 7][(r + i) % 5], skin: (i + r) % 6 }), x, z - .05, Math.PI, 'sit'); }
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) box(R, .1, .3, .1, 0xffc070, sx * (hw - .1), 2.5, -hd + 2 + i * 3, { e: 0xffc070, ei: 2.5, tm: false });
  // v61 (cahier, section 5) : un accueil à l'entrée (caisse, pop-corn, affiches) ; la salle de projection garde ses rangées
  mobi(R, [['kiosque_comptoir_2_4m_lisse', hw - 1.7, 4.2, -RW, [.5, 1.4]], ['kiosque_terminal', hw - 1.7, 3.5, -RW, null, 1.0], ['poteaux_cordon_ensemble', hw - 3.2, 2.9, RW, [.25, .9]]]);
  box(R, .45, .5, .4, 0xd8262a, hw - 1.7, 1.0, 4.95); box(R, .38, .3, .34, 0xfff2b0, hw - 1.7, 1.12, 4.95, { e: 0xffe08a, ei: .6, r: .2 }); // machine à pop-corn
  [['LE HÉROS DU LÉMAN III', '#1a2a6a', '#ff6a2a'], ['KITSUNE · L’ESPRIT DU LAC', '#3a0a14', '#e8e0d0'], ['LES DEUX SERMENTS · BIENTÔT', '#0a1a1a', '#d8b46a']].forEach(([t, c1, c2], i) => {
    const c = document.createElement('canvas'); c.width = 160; c.height = 240; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 240); gr.addColorStop(0, c1); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 160, 240);
    g.fillStyle = c2; g.font = 'bold 17px sans-serif'; g.textAlign = 'center'; t.split(' · ').forEach((w, k) => g.fillText(w, 80, 150 + k * 24)); g.strokeStyle = c2; g.lineWidth = 3; g.strokeRect(6, 6, 148, 228);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(.8, 1.2), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); pm.position.set(-hw + .04, 1.6, 2.2 + i * 1.1); pm.rotation.y = Math.PI / 2; R.g.add(pm); });
  npc(R, LK({ body: 1, hair: 4, hairCol: 2, outfit: 5 }), hw - .75, 4.2, -Math.PI / 2, 'idle');
  lamp(R, hw - 1.7, 4.2, R.H, 0xffd9a0); lamp(R, -hw + 1.2, 3.3, R.H, 0xffd9a0); { const l = new THREE.PointLight(0xffd9a0, 2.2, 7, 1.6); l.position.set(hw - 2.4, R.H - .5, 3.8); R.g.add(l); }
  R.actAt = [hw - 2.6, 4.2];
}
function qg(R) {
  const { hw, hd } = R;
  for (const sx of [-1, 1]) { const x = sx * (hw - .8), z = -hd + .8; placeModel('candelabra-fer-forge', R.g, { x, z, h: 1.72 }); R.solids.push([x - .35, x + .35, z - .35, z + .35]); } // v62 : candélabres en fer forgé (Grab3D, CC0)
  cyl(R, 1.3, .9, 0x1a1a22, 0, 0, -.5, { m: .6 }, true);
  const holo = new THREE.Mesh(new THREE.SphereGeometry(.7, 20, 14), new THREE.MeshBasicMaterial({ color: 0x3ab0ff, wireframe: true, transparent: true, opacity: .55, toneMapped: false })); holo.position.set(0, 1.8, -.5); R.g.add(holo); R.spin = holo;
  cyl(R, 1.32, .03, 0x3ab0ff, 0, .9, -.5, { e: 0x3ab0ff, ei: 2, tm: false });
  // vitrines de costumes
  for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3; box(R, 1.2, .2, 1, 0x3a3a44, x, 0, -hd + .7, {}, true); const gl = box(R, 1.2, 2.4, 1, 0xbfe0ff, x, .2, -hd + .7); gl.material = new THREE.MeshStandardMaterial({ color: 0xbfe0ff, transparent: true, opacity: .15, roughness: .05 }); const hm = makeHuman(LK({ outfit: [0, 4, 10, 6][i], hair: 3 })); hm.g.position.set(x, .2, -hd + .7); R.g.add(hm.g); hm.head.visible = i % 2 === 0; box(R, .9, .05, .06, [0xffd36a, 0xb04aff, 0x3ab0ff, 0xff4a4a][i], x, 2.5, -hd + 1.22, { e: [0xffd36a, 0xb04aff, 0x3ab0ff, 0xff4a4a][i], ei: 3, tm: false }); }
  // mannequins d'entraînement
  for (let i = 0; i < 3; i++) { cyl(R, .18, 1.6, 0xb08a5a, hw - 1.4, 0, -2 + i * 1.6, {}, true); box(R, .7, .12, .12, 0xb08a5a, hw - 1.4, 1.2, -2 + i * 1.6); cyl(R, .2, .3, 0xb08a5a, hw - 1.4, 1.6, -2 + i * 1.6); }
  // écrans
  for (let i = 0; i < 3; i++) box(R, 1.6, .9, .05, 0x101418, -hw + .05, 1.5, -2.5 + i * 2.2, { ry: Math.PI / 2, e: [0x2a6aff, 0x2aff6a, 0xff4a4a][i], ei: .7 });
  box(R, .06, .06, hd * 2, 0xb04aff, -hw + .2, 3.5, 0, { e: 0xb04aff, ei: 3, tm: false }); box(R, .06, .06, hd * 2, 0xb04aff, hw - .2, 3.5, 0, { e: 0xb04aff, ei: 3, tm: false });
  npc(R, LK({ skin: 4, hair: 3, outfit: 0 }), -2, 1.2, Math.PI * .8, 'idle');
  R.actAt = [0, 1.2];
}
function hotel(R) {
  const { hw, hd } = R;
  box(R, 4, 1.1, .9, 0x3a2014, 0, 0, -hd + 1.8, { r: .35 }, true); box(R, 4.2, .06, 1, 0xd8b04a, 0, 1.1, -hd + 1.8, { m: .8, r: .3 });
  box(R, 4.6, 2.4, .2, 0x5a3a26, 0, .2, -hd + .12); for (let i = 0; i < 12; i++) box(R, .25, .3, .04, 0xd8b04a, -1.9 + (i % 6) * .75, .9 + (i / 6 | 0) * .7, -hd + .24, { m: .8 }); // clés
  const sg = box(R, 3, .4, .04, 0xd8b04a, 0, 2.75, -hd + .25, { e: 0xd8b04a, ei: 1.2, m: .7 }); void sg;
  for (const x of [-4, 4]) { const ch = new THREE.Mesh(new THREE.IcosahedronGeometry(.45, 1), mat(0xfff4d0, { e: 0xffe0a0, ei: 2, tm: false })); ch.position.set(x, R.H - .7, .5); R.g.add(ch); box(R, .03, .6, .03, 0xd8b04a, x, R.H - .6, .5); }
  for (const sx of [-1, 1]) {
    remplace(R.g, () => { box(R, 2.2, .45, .9, 0x1a3a2a, sx * (hw - 2), 0, 1.8, {}, true); box(R, 2.2, .5, .2, 0x1a3a2a, sx * (hw - 2), .45, 1.8 + .35); }, 'hotel_meridienne', sx * (hw - 2), 0, 1.8, Math.PI);
    remplace(R.g, () => { box(R, 1, .4, .6, 0x3a2014, sx * (hw - 2), 0, .7); }, 'hotel_table_basse', sx * (hw - 2), 0, .6, 0);
  }
  for (const sx of [-1, 1]) meuble(R.g, 'hotel_bibliotheque', sx * 3.4, 0, -hd + .22, 0);
  box(R, 3, .02, hd * 1.6, 0x7a1a2a, 0, .01, .5, { ei: .25 }); box(R, 3.2, .02, hd * 1.6 + .2, 0xd8b04a, 0, .005, .5, { m: .5 });
  plant(R, -hw + .7, -hd + .7, 1.3); plant(R, hw - .7, -hd + .7, 1.3); plant(R, -hw + .7, hd - .8, 1.1); plant(R, hw - .7, hd - .8, 1.1);
  for (let i = 0; i < 2; i++) painting(R, -hw + .04, 1.3, -1 + i * 3, 1.4, 1, Math.PI / 2, i + 21);
  for (const x of [-1.5, 1.5]) placeModel('candle-holder-tavern', R.g, { x, y: 1.16, z: -hd + 1.8, h: .3 });
  for (const sx of [-1, 1]) { const x = sx * 2.75, z = -hd + 1.8; placeModel('candelabra-fer-forge', R.g, { x, z, h: 1.72 }); R.solids.push([x - .35, x + .35, z - .35, z + .35]); } // v62 : candélabres en fer forgé (Grab3D, CC0) // v60 : bougeoirs de Toledo sur la réception
  npc(R, LK({ outfit: 0, hair: 1, hairCol: 3 }), 0, -hd + 1.1, 0, 'idle');
  npc(R, LK({ outfit: 9, hat: 1, build: 1, skin: 2 }), 2.6, 0, -Math.PI / 2, 'idle'); // groom
  npc(R, LK({ outfit: 8, body: 1, hair: 7, hairCol: 5, glasses: 1 }), -(hw - 2), 1.5, 0, 'sit');
  npc(R, LK({ outfit: 1, hair: 0, hairCol: 4, beard: 2 }), hw - 2, 1.5, 0, 'sit');
  prepareMobiverse(R,'fauteuil_majordome_1p_emeraude',hw-2,0,-2.15,0,{foot:[.74,.71]});
  prepareMobiverse(R,'lampadaire_plisse',hw-1,0,-2.2,0,{foot:[.42,.43]});
  fakeWindows(R, 2); R.actAt = [0, -hd + 2.8];
}

// v42 : le MAD, grande salle sombre : piste lumineuse, cabine du DJ, murs à tourbillons colorés, bar, boule à facettes
function swirlTex(seed, w = 512, h = 256, txt) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), pal = ['#ff2a6a', '#ffd23a', '#2ad0ff', '#7a3aff', '#3aff8a', '#ff7a2a'];
  g.fillStyle = '#120c1a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { const cx = ((i * 97 + seed * 53) % w), cy = ((i * 61 + seed * 31) % h); g.strokeStyle = pal[(i + seed) % pal.length]; g.lineWidth = 10 + (i % 3) * 6; g.beginPath(); for (let a = 0; a < 18; a += .2) { const r = a * (5 + i % 4); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.stroke(); }
  if (txt) { g.font = `900 ${h * .62}px Arial Black, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = '#120c1a'; g.strokeText(txt, w / 2, h / 2 + 6); g.fillStyle = '#fff'; g.fillText(txt, w / 2, h / 2 + 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export { swirlTex };
function madClub(R) {
  const { hw, hd, H } = R, tiles = [], cols = [0xff2a6a, 0xffd23a, 0x2ad0ff, 0x7a3aff, 0x3aff8a];
  // piste de 8 × 6 dalles lumineuses
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.92, .06, .92), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: cols[(i + j) % 5], emissiveIntensity: 1, toneMapped: false })); m.position.set(-3.5 + i, .03, -2.4 + j); R.g.add(m); tiles.push(m); }
  // cabine du DJ sur estrade, platines, enceintes
  box(R, 6, .5, 2.4, 0x1a1a22, 0, 0, -hd + 1.3, {}, true);
  const boothFirst=R.g.children.length;
  box(R, 3.2, 1.05, .7, 0x0e0e12, 0, .5, -hd + 1.6, { r: .3, m: .5 }, true);
  for (const x of [-.8, .8]) cyl(R, .28, .04, 0x2a2a2a, x, 1.55, -hd + 1.6, { m: .6 });
  prepareMobiverse(R,'cabine_dj_flon',0,.5,-hd+1.66,0,{old:R.g.children.slice(boothFirst)});
  for (const x of [-hw + 1, hw - 1]) {
    const speakerStart=R.g.children.length;
    box(R, 1.2, 2.6, 1, 0x0c0c10, x, 0, -hd + 1, {}, true);
    for (const y of [.7, 1.8]) cyl(R, .36, .06, 0x333333, x, y, -hd + 1.52);
    prepareMobiverse(R,'enceinte_flon',x,0,-hd+1,0,{old:R.g.children.slice(speakerStart)});
  }
  npc(R, LK({ outfit: 6, hair: 2, beard: 1, skin: 3 }), 0, -hd + 1.1, 0, 'dance'); R.npcs[R.npcs.length - 1].hm.g.position.y = .5;
  // murs : grands panneaux à tourbillons et lettres « MAD »
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - .2, H - .6), new THREE.MeshBasicMaterial({ map: swirlTex(3, 1024, 256, 'MAD'), color: 0x8a5a80, toneMapped: false })); wl.position.set(0, H / 2 + .2, -hd + .04); R.g.add(wl);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(hd * 2 - 4, H - 1.4), new THREE.MeshBasicMaterial({ map: swirlTex(s > 0 ? 5 : 8), color: 0x6a2a50, toneMapped: false })); p.position.set(s * (hw - .04), H / 2 + .3, -.6); p.rotation.y = -s * Math.PI / 2; R.g.add(p); }
  // barres LED au plafond (couleurs tournantes)
  const leds = []; for (let k = -2; k <= 2; k++) { const m = box(R, hw * 1.7, .08, .08, cols[(k + 5) % 5], 0, H - .4, k * 2.6, { e: cols[(k + 5) % 5], ei: 3, tm: false }); m.material = m.material.clone(); leds.push(m); }
  // boule à facettes
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: .1, flatShading: true, emissive: 0x666677, emissiveIntensity: .6 })); ball.position.set(-5.5, H - 1.1, -1); R.g.add(ball); R.spin = ball;
  // bar à droite, banquettes à gauche
  const counterStart=R.g.children.length;
  box(R, 1, 1.1, 6, 0x2a1a30, hw - 1.5, 0, 2.5, { r: .4 }, true);
  box(R, 1.2, .06, 6.2, 0x111111, hw - 1.5, 1.1, 2.5, { m: .5, r: .2 });
  const counterFallback=R.g.children.slice(counterStart);
  // Modules à l'échelle d'origine ; l'ancien comptoir disparaît seulement si les quatre sont chargés.
  for(const z of [.43,2.07,3.71])prepareMobiverse(R,'comptoir_flon',hw-1.5,0,z,-Math.PI/2, {group:'bar-flon',old:counterFallback});
  prepareMobiverse(R,'comptoir_angle_flon',hw-1.5,0,5.33,-Math.PI/2,{group:'bar-flon',old:counterFallback});
  for(const z of [1.14,2.31,3.48])prepareMobiverse(R,'backbar_flon',hw-.30,0,z,-Math.PI/2);
  npc(R, LK({ outfit: 2, hair: 4, hairCol: 6, body: 1 }), hw - .83, 2.71, -Math.PI / 2, 'talk');
  for(const z of [.44,1.37,2.31,3.25,4.19,5.13])prepareMobiverse(R,'tabouret_flon',hw-2.52,0,z,0,{foot:[.36,.36]});
  for(const z of [-2.7,-1.55,-.4])prepareMobiverse(R,'banquette_module_flon',-hw+.58,0,z,Math.PI/2,{foot:[.46,.69]});
  for(const x of [-3.8,3.8])prepareMobiverse(R,'projecteur_flon',x,H-.76,-hd+1.34,.12*x);
  remplace(R.g, () => { box(R, 1, .8, 5, 0x3a1030, -hw + .6, 0, 3, {}, true); }, 'canape_cosmos', -hw + .7, 0, 1.6, Math.PI / 2, { s: 1.2 });
  meuble(R.g, 'canape_cosmos', -hw + .7, 0, 4.4, Math.PI / 2, { s: 1.2 });
  for (const z of [1.6, 4.4]) meuble(R.g, 'table_basse_cosmos', -hw + 2, 0, z, Math.PI / 2);
  prepareMobiverse(R,'table_flon',-hw+2.1,0,-1.25,0,{foot:[.56,.56]});
  prepareMobiverse(R,'boule_facettes_flon',-5.5,H-1.55,-1,0,{old:[ball],spin:true});
  // danseurs
  const looks = [{ outfit: 4, hair: 3 }, { body: 1, hair: 4, hairCol: 2, outfit: 6 }, { outfit: 1, skin: 4, hair: 1 }, { body: 1, hair: 5, hairCol: 4, outfit: 3 }, { outfit: 5, skin: 2, hair: 2, beard: 1 }, { body: 1, hair: 4, hairCol: 1, outfit: 2 }, { outfit: 0, skin: 5, hair: 3 }, { body: 1, hair: 5, hairCol: 3, outfit: 4, skin: 1 }];
  looks.forEach((l, i) => { const a = i / looks.length * 6.28, r = 1.6 + (i % 3) * .7; npc(R, LK(l), Math.cos(a) * r * 1.3, Math.sin(a) * r * .9 - .2, a + Math.PI, 'dance'); R.npcs[R.npcs.length - 1].hm.ph = i * .7; });
  const decor = madDecor(R);
  R.actAt = [0, 2.2];
  let t = 0; R.tick = dt => { t += dt; decor(t); const beat = Math.floor(t * 2.1);
    tiles.forEach((m, i) => { m.material.emissive.setHex(cols[(i * 3 + beat + (i >> 3)) % 5]); m.material.emissiveIntensity = ((i + beat) % 4 === 0) ? 2 : .55; });
    leds.forEach((m, i) => { m.material.emissive.setHex(cols[(i + beat) % 5]); }); };
}
// v50 : d'après photos : charpente métallique en étoile, boules noires, grand symbole de paix à facettes, faisceaux, foule
function madDecor(R) {
  const { hw, hd, H } = R, steel = new THREE.MeshStandardMaterial({ color: 0x8a8478, metalness: .7, roughness: .35, emissive: 0x2a2418 });
  const bar = (w, d, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .09, d), steel); m.position.set(x, y, z); m.rotation.y = ry; R.g.add(m); };
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; bar(.1, 6, Math.sin(a) * 3.6, H - .25, Math.cos(a) * 3.6, a); }
  for (const r of [1.1, 4, 6.5]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .07, 6, 36), steel); t.rotation.x = Math.PI / 2; t.position.y = H - .25; R.g.add(t); }
  const black = new THREE.MeshStandardMaterial({ color: 0x0a0a0e, metalness: .8, roughness: .2 }), eye = new THREE.MeshBasicMaterial({ color: 0xbfe0ff, toneMapped: false });
  for (let k = 0; k < 14; k++) { const a = k * 2.4, r = 2 + (k % 4) * 1.1, x = Math.sin(a) * r, z = Math.cos(a) * r, y = H - .7 - (k % 3) * .35;
    const b = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), black); b.position.set(x, y, z); R.g.add(b);
    const e = new THREE.Mesh(new THREE.SphereGeometry(.05, 6, 5), eye); e.position.set(x, y - .18, z + .08); R.g.add(e); }
  const mirror = new THREE.MeshStandardMaterial({ color: 0xff8aa8, metalness: .9, roughness: .2, flatShading: true, emissive: 0xaa2050, emissiveIntensity: .8 });
  const peace = new THREE.Group(); peace.add(new THREE.Mesh(new THREE.TorusGeometry(1, .14, 6, 32), mirror));
  for (const [len, a] of [[2, 0], [1, Math.PI * .75], [1, -Math.PI * .75]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.2, len, .18), mirror); if (len === 1) { m.position.set(-Math.sin(a) * .5, Math.cos(a) * .5, 0); m.rotation.z = a; } peace.add(m); }
  peace.position.set(0, H - 1.7, -hd + 2.6); peace.scale.setScalar(1.35); R.g.add(peace);
  const beams = []; [0xff2a6a, 0x7a3aff, 0x2ad0ff, 0xff2a6a, 0x7a3aff, 0x2ad0ff].forEach((c, i) => {
    const g = new THREE.ConeGeometry(.55, H, 10, 1, true).translate(0, -H / 2, 0), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(-6 + i * 2.4, H - .3, -3); R.g.add(m); beams.push(m); });
  // Les danseurs articulés de mad() occupent la piste ; pas de figurants en capsules.
  return t => { peace.rotation.y = Math.sin(t * .6) * .5; beams.forEach((m, i) => { m.rotation.z = Math.sin(t * 1.3 + i) * .6; m.rotation.x = .3 + Math.sin(t * .9 + i * 2) * .35; }); };
}
// v50 : Le Chalet (d'après photos) : charpente en bois, tapis rouge, guirlandes, fauteuils, lampes en fil de fer
function chalet(R) {
  const { hw, hd, H } = R;
  const beam = (w, h, x, y, z, rz = 0) => { const m = box(R, w, h, .18, 0xa8603a, x, y, z, { ei: .3 }); m.rotation.z = rz; };
  for (let z = -hd + 1; z < hd; z += 2.6) { const run = hw - .1, rise = 1.3, L = Math.hypot(run, rise), a = Math.atan2(rise, run);
    for (const s of [-1, 1]) { beam(L, .18, s * run / 2, H - rise / 2 - .2, z, -s * a); beam(.18, H - rise, s * (hw - .12), 0, z); }
    beam(hw, .14, 0, H - .85, z); }
  // fenêtres à petits bois (côté droit et fond) et guirlandes
  const night = new THREE.MeshBasicMaterial({ color: 0x1a3a5a, toneMapped: false });
  const win = (x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), night); m.position.set(x, 1.7, z); m.rotation.y = ry; R.g.add(m); const along = ry ? [0, 1] : [1, 0];
    for (const k of [-.75, 0, .75]) box(R, .07, 1.25, .07, 0xa8603a, x + along[0] * k, 1.08, z + along[1] * k, { ei: .3 }); box(R, ry ? .07 : 1.55, .07, ry ? 1.55 : .07, 0xa8603a, x, 1.68, z, { ei: .3 }); };
  for (let z = -hd + 2.3; z < hd - 1; z += 2.6) win(hw - .04, z, -Math.PI / 2);
  for (const x of [-3.4, -1.15, 1.15, 3.4]) win(x, -hd + .04, 0);
  const pts = []; for (let k = 0; k <= 90; k++) { const z = -hd + k * hd * 2 / 90, d = Math.abs(Math.sin(k * .5)) * .15; pts.push(-hw + .2, 2.55 - d, z, hw - .2, 2.55 - d, z); }
  for (let k = 0; k <= 40; k++) pts.push(-hw + k * hw / 20, 2.55 - Math.abs(Math.sin(k * .5)) * .15, -hd + .2);
  R.g.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: 0xffe6b0, size: .11, toneMapped: false })));
  for (const z of [-3.5, .5]) for (let k = 0; k < 26; k++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.13, 0), mat(k % 3 ? 0xd8a830 : 0xb02a2a, { m: .7, r: .3, ei: .5 })); m.position.set(Math.sin(k * 5) * .18, H - .45 + Math.cos(k * 3) * .12, z + k * .08); R.g.add(m); }
  // tables dressées, tabourets et peaux grises
  for (const [x, z] of [[-.9, -4.6], [1.6, -4.6], [4, -4.6], [1.6, -2.2], [4, -2.2], [1.6, .2], [4, .2]]) {
    meuble(R.g, 'table_cuisine_riad', x, 0, z, 0); R.solids.push([x - .75, x + .75, z - .55, z + .55]);
    for (const [dx, dz] of [[-.3, -.65], [.3, -.65], [-.3, .65], [.3, .65]]) { meuble(R.g, 'tabouret_riad', x + dx, 0, z + dz); const f = new THREE.Mesh(new THREE.IcosahedronGeometry(.2, 1), mat(0x6a625e, { r: 1, ei: .25 })); f.scale.set(1, .45, 1); f.position.set(x + dx, .52, z + dz); R.g.add(f); }
    cyl(R, .07, .14, 0xfff0c8, x, .77, z, { e: 0xffd890, ei: 2, tm: false }); }
  // coin salon : fauteuils et guéridons noirs avec lampes en fil de fer
  const fauteuil = (x, z, ry) => { const g = new THREE.Group(); const p = (w, h, d, c, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, { r: .85 })); m.position.set(px, py, pz); g.add(m); };
    p(.7, .22, .7, 0x9a4a48, 0, .33, 0); p(.7, .55, .16, 0xa8706a, 0, .7, -.3); for (const s of [-1, 1]) { p(.09, .07, .75, 0x2a1a18, s * .4, .62, 0); p(.05, .62, .05, 0x8a8a90, s * .4, .31, .32); p(.05, .62, .05, 0x8a8a90, s * .4, .31, -.32); }
    g.position.set(x, 0, z); g.rotation.y = ry; R.g.add(g); R.solids.push([x - .45, x + .45, z - .45, z + .45]); };
  fauteuil(1.7, 2.9, Math.PI / 2); fauteuil(1.7, 4.2, Math.PI / 2);
  for (const z of [2.8, 4.3]) { cyl(R, .45, .05, 0x1a1a1e, 3, .6, z, { m: .5, r: .3 }); cyl(R, .05, .6, 0x1a1a1e, 3, 0, z);
    const w = new THREE.Mesh(new THREE.IcosahedronGeometry(.2, 0), new THREE.MeshBasicMaterial({ color: 0x222226, wireframe: true })); w.position.set(3, .87, z); R.g.add(w); cyl(R, .06, .12, 0xfff4d8, 3, .72, z, { e: 0xffe8b0, ei: 2.5, tm: false }); }
  box(R, .6, 1.1, .6, 0x15151a, hw - .6, 0, 3.5, {}, true); box(R, .04, .45, .3, 0xff7a20, hw - .92, .45, 3.5, { e: 0xff6a10, ei: 2.5, tm: false }); // poêle
  // office et mange-debout à gauche
  box(R, .9, 1.05, 4.5, 0x8a8e96, -hw + .7, 0, -1.6, { m: .6, r: .35 }, true); for (let k = 0; k < 9; k++) cyl(R, .16, .14, k % 2 ? 0xc02a2a : 0xe8d8c0, -hw + .6, 1.05, -3.5 + k * .45);
  for (const z of [1.4, 3.6]) { cyl(R, .36, 1.1, 0x14141a, -2.4, 0, z, {}, true); meuble(R.g, 'tabouret_cosmos', -3.2, 0, z, 0, { s: 1.45 }); }
  npc(R, LK({ outfit: 0, hair: 3, skin: 2 }), -hw + 1.7, -1.6, Math.PI / 2, 'idle');
  npc(R, LK({ body: 1, hair: 4, hairCol: 2, outfit: 5 }), 1.3, -2.95, 0, 'talk'); npc(R, LK({ outfit: 2, hair: 1 }), 4.3, .95, Math.PI, 'talk'); npc(R, LK({ body: 1, hair: 5, outfit: 8 }), -3.2, 2.2, Math.PI / 2, 'phone');
  for (const [x, z] of [[-2, -3], [2, 0], [0, 4]]) { const l = new THREE.PointLight(0xff4a30, 9, 9, 1.8); l.position.set(x, H - 1.4, z); R.g.add(l); }
  R.actAt = [-hw + 1.8, -1.6];
}
// v42 : MAD Café : burgers, grand comptoir, « Wall of Fame » couvert de photos et de signatures
function madCafe(R) {
  const { hw, hd, H } = R;
  box(R, 5.5, 1.05, .8, 0x2a1a12, -1, 0, -hd + 1.8, { r: .5 }, true); box(R, 5.7, .06, 1, 0xb8b0a0, -1, 1.05, -hd + 1.8, { r: .3 });
  box(R, 5.8, .9, .5, 0x3a3a3e, -1, 1.3, -hd + .3, { m: .5, r: .3 }); // plaques de cuisson
  for (let i = 0; i < 6; i++) cyl(R, .16, .08, 0x8a5a2a, -3.4 + i * .95, 1.1, -hd + 1.7); // burgers au comptoir
  npc(R, LK({ outfit: 1, hair: 2, beard: 1, skin: 3 }), -1, -hd + 1.0, 0, 'idle');
  for (let i = 0; i < 5; i++) meuble(R.g, 'tabouret_retro', -3 + i * 1, 0, -hd + 2.65, 0, { s: 1.25 });
  plant(R, hw - .6, -hd + .7, 1.2); plant(R, hw - .6, hd - .8, 1.2);
  // Wall of Fame (mur gauche) : cadres de toutes les couleurs
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g = c.getContext('2d'); g.fillStyle = '#1a1416'; g.fillRect(0, 0, 1024, 384);
  for (let i = 0; i < 46; i++) { const x = (i * 131) % 980, y = ((i * 71) % 300) + 10, w = 50 + (i % 4) * 14, h = 40 + (i % 3) * 16; g.fillStyle = ['#e8d8b0', '#c03a3a', '#2a6ab0', '#f0c040', '#3a9a5a'][i % 5]; g.fillRect(x, y, w, h); g.fillStyle = `hsl(${i * 47 % 360},40%,${30 + i % 4 * 10}%)`; g.fillRect(x + 4, y + 4, w - 8, h - 8); }
  g.font = '900 64px Arial Black, Arial'; g.fillStyle = '#ffd23a'; g.textAlign = 'center'; g.fillText('WALL OF FAME', 512, 210);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const wf = new THREE.Mesh(new THREE.PlaneGeometry(hd * 2 - 1, H - .8), new THREE.MeshBasicMaterial({ map: t })); wf.position.set(-hw + .04, H / 2 + .1, 0); wf.rotation.y = Math.PI / 2; R.g.add(wf);
  // enseigne lumineuse et tables
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.1), new THREE.MeshBasicMaterial({ map: swirlTex(2, 512, 140, 'MAD CAFÉ'), toneMapped: false })); sg.position.set(-1, H - .7, -hd + .05); R.g.add(sg);
  table(R, 2.8, -.5, 0x3a2a1e, 4); table(R, 5.4, -.5, 0x3a2a1e, 2); table(R, 2.8, 2.6, 0x3a2a1e, 4); table(R, -3, 2.2, 0x3a2a1e, 4);
  npc(R, LK({ body: 1, hair: 4, hairCol: 2, outfit: 3 }), 2.8, .4, Math.PI, 'talk'); npc(R, LK({ outfit: 5, hair: 1, skin: 4 }), 2.8, -1.4, 0, 'talk'); npc(R, LK({ outfit: 2, hair: 3 }), -3, 3.1, Math.PI, 'phone');
  for (const x of [-hw + 2, 0, hw - 2]) lamp(R, x, 0, H, 0xffc880);
  prepareMobiverse(R,'nacre_fauteuil_sauge',hw-1.55,0,3.4,-Math.PI/3,{foot:[.51,.51]});
  // Lampe Nacre sur un socle existant dans la zone décorée, hors du passage.
  box(R,.42,.67,.42,0x363130,hw-1.55,0,2.56,{r:.4},true);
  prepareMobiverse(R,'nacre_lampe_table',hw-1.55,.67,2.56);
  R.actAt = [-1, -hd + 2.9];
}
function pizzaBourg(R) {
  const {hw,hd,H}=R;
  const countStart=R.g.children.length;
  box(R,2.44,1.08,.76,0x483027,0,0,-2.18,{r:.52},true);
  box(R,2.49,.05,.80,0x6e3025,0,1.03,-2.18);
  prepareMobiverse(R,'comptoir_bourg_2_4m_brun',0,0,-2.18,0,{old:R.g.children.slice(countStart)});
  for(const [id,x] of [['pizza_planche_miel',-.62],['pile_assiettes_4',.74]])prepareMobiverse(R,id,x,1.08,-2.18);
  const base=box(R,1.85,1.1,.49,0x48352b,0,0,-hd+.40,{},true);
  prepareMobiverse(R,'arriere_bar_bourg_2t_brun_garni',0,0,-hd+.40,0,{old:[base]});
  prepareMobiverse(R,'neon_pizza_0_7m',-2.05,1.94,-hd+.12);
  // Cuisine compacte derrière le comptoir ; le couloir à gauche reste ouvert.
  prepareMobiverse(R,'nacre_cuisine_piano_2_4m_garni',3.52,0,-hd+.61,0,{foot:[1.37,.55]});
  prepareMobiverse(R,'nacre_cuisine_hotte_2m',3.52,2.38,-hd+.61);
  prepareMobiverse(R,'nacre_cuisine_plan_1_8m_garnie',-3.77,0,-hd+.53,0,{foot:[1.02,.46]});
  npc(R,LK({outfit:5,hair:2,skin:3}),3.25,-3.03,Math.PI,'idle');
  prepareMobiverse(R,'sol_tomettes_12x9m',0,.001,0);
  for(const x of [-3.5,3.5])for(const z of [-.4,2.12]){
    const top=box(R,.8,.76,.8,0x614133,x,0,z,{},true);
    prepareMobiverse(R,'table_bourg_0_8x0_8_brun_bois_dressee',x,0,z,0,{old:[top]});
    const side=Math.sign(x);
    prepareMobiverse(R,'chaise_bourg_miel_2b',x+side*.86,0,z,-side*Math.PI/2,{foot:[.34,.35]});
    prepareMobiverse(R,'chaise_bourg_miel_2b',x-side*.86,0,z,side*Math.PI/2,{foot:[.34,.35]});
  }
  // Collection Pizza Bourg : la décoration est murale et n'empiète pas sur la circulation.
  prepareMobiverse(R,'decor_souvenirs_legere_3x2m',-hw+.07,.8,.62,Math.PI/2);
  for(const x of [-3.5,3.5]){
    const lampStart=R.g.children.length;
    lamp(R,x,1,H,0xffd6ae);
    prepareMobiverse(R,'suspension_bourg_grande_rouge_0_9m',x,H-.932,1,0,{old:R.g.children.slice(lampStart)});
    plant(R,x+Math.sign(x)*1.9,hd-.66,.75);
  }
  const key=new THREE.PointLight(0xffeed3,5.2,12,1.55);key.position.set(0,H-.35,-1);R.g.add(key);
  const menu=new THREE.Mesh(new THREE.PlaneGeometry(2.2,.66),new THREE.MeshBasicMaterial({map:signTex('MARGHERITA · 16 CHF'),toneMapped:false}));
  menu.position.set(2.33,2.32,-hd+.05);R.g.add(menu);
  npc(R,LK({outfit:1,hair:3,skin:3}),0,-3.30,0,'talk');
  npc(R,LK({outfit:3,hair:1,skin:4}),-3.55,-1.15,0,'talk');
  R.actAt=[0,-1.22];
  R.acts=[{at:[2.35,-2.27],txt:'Regarder le coin cuisine',run:()=> 'Une pâte est prête sur le plan de travail. Les assiettes propres attendent à côté du comptoir.'}];
}

function findDoor(ref, rad) {
  let best = null, bd = 1e9;
  for (const f of W.foot) {
    if (f.bb[1] < ref.x - rad || f.bb[0] > ref.x + rad || f.bb[3] < ref.z - rad || f.bb[2] > ref.z + rad) continue;
    for (let k = 0, j = f.p.length - 1; k < f.p.length; j = k++) {
      const [ax, az] = f.p[j], [cx, cz] = f.p[k], ex = cx - ax, ez = cz - az, l = Math.hypot(ex, ez); if (l < 4) continue;
      const mx = (ax + cx) / 2, mz = (az + cz) / 2; let nx = ez / l, nz = -ex / l;
      if (solidAt(mx + nx * .8, mz + nz * .8, terrainH(mx + nx * .8, mz + nz * .8) + 1)) { nx = -nx; nz = -nz; }
      const ox = mx + nx * 1, oz = mz + nz * 1, gy = terrainH(ox, oz);
      if (solidAt(ox, oz, gy + 1) || solidAt(mx + nx * 3, mz + nz * 3, terrainH(mx + nx * 3, mz + nz * 3) + 1)) continue;
      if (INT.list.some(o => Math.hypot(o.x - ox, o.z - oz) < 20)) continue;
      const d = Math.hypot(ox - ref.x, oz - ref.z); if (d < bd) { bd = d; best = { x: ox, z: oz, y: gy, wx: mx, wz: mz, nx, nz }; }
    }
  }
  return best;
}
function signTex(txt) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d');
  x.fillStyle = 'rgba(12,10,14,.78)'; x.fillRect(0, 0, 512, 112); x.fillStyle = '#ffc94a'; x.fillRect(0, 0, 512, 6);
  x.font = '600 44px Barlow Condensed, sans-serif'; x.fillStyle = '#efe6d6'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 256, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// v56 : pendant qu'on est près de la porte (ou d'une action) d'un intérieur, les autres modules (habitants « ? », animaux,
// arrêts de bus… qui ne regardent que x et z) ne peuvent plus remplacer « E sortir » par leur propre invite.
function iPrompt(h, f) { INT.lock = false; A.prompt(h, f); INT.lock = true; }
export function buildInteriors(api) {
  A = api;
  if (!api.__intWrap) { const P0 = api.prompt; api.prompt = (h, f) => { if (INT.cur && INT.lock) return; P0(h, f); }; api.__intWrap = true; }
  for (const D of DEFS) {
    if (D.late) continue;
    const ref0 = PL[D.at]; if (!ref0) continue; const ref = { x: ref0.x + (D.dx || 0), z: ref0.z + (D.dz || 0) };
    const door = findDoor(ref, D.r); if (!door) continue;
    placeInterior(D, door);
  }
  const shops=planFlonCommerces44({foot:W.foot,floor:terrainH,solid:solidAt,rooms:INT.list});
  for(const id of ['fnac','gym','decathlon'])if(shops[id])addInterior(id,shops[id]);
  if(!shops.gym) addInterior('gym',null,{x:-253,z:18},35);
  return INT.list.length;
}
// v49 : d'autres modules (salons.js) ajoutent leurs lieux au catalogue avant addInterior
export function addInteriorDef(D) { if (!DEFS.some(d => d.id === D.id)) DEFS.push({ late: true, ...D }); }
// v42 : un intérieur ajouté plus tard (porte donnée, ou cherchée près d'un point)
export function addInterior(id, door, ref, r = 30) {
  const D = DEFS.find(d => d.id === id); if (!D || INT.list.some(o => o.id === id)) return null;
  if (!door && ref) door = findDoor(ref, r); if (!door) return null;
  return placeInterior(D, door);
}
// v67b : la porte va jusqu'au vrai mur. Les empreintes (W.foot, polygones de la Riviera) sont parfois un peu en avant
// de la façade dessinée (retrait, arcades) : la porte restait seule sur le trottoir. On cherche le mur avec un rayon.
const _rc = new THREE.Raycaster(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _sp = new THREE.Sphere();
function snapWall(door) {
  if (!door || door.nx == null) return door;
  const ox = door.wx + door.nx * 1.5, oz = door.wz + door.nz * 1.5, ms = [];
  scene.traverse(o => {
    if (!o.isMesh || !o.visible || o.isSprite || o.material?.transparent || o.isInstancedMesh) return;
    const g = o.geometry; if (!g) return; if (!g.boundingSphere) g.computeBoundingSphere();
    _sp.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (_sp.distanceToPoint(_o.set(ox, door.y + 1.5, oz)) < 6) ms.push(o);
  });
  let best = null;
  for (const dy of [1.1, 1.7, 2.3]) {
    _rc.set(_o.set(ox, door.y + dy, oz), _d.set(-door.nx, 0, -door.nz)); _rc.far = 5;
    const h = _rc.intersectObjects(ms, false).find(h => h.distance > .3 && Math.abs(h.face?.normal ? _d.copy(h.face.normal).transformDirection(h.object.matrixWorld).y : 0) < .5);
    if (h && (best == null || h.distance > best)) best = h.distance; // le mur le plus en retrait (une enseigne ou un store ne compte pas)
  }
  if (best == null) return door;
  const k = best - 1.5 - .02; if (k < .12 || k > 3) return door; // déjà collée, ou rien de crédible
  const x = door.x - door.nx * k, z = door.z - door.nz * k;
  const y = door.y > 300 ? door.y : Math.max(terrainH(x, z), groundAt(x, z, door.y + 1));
  return { ...door, wx: door.wx - door.nx * k, wz: door.wz - door.nz * k, x, z, y: Math.abs(y - door.y) < 1.2 ? y : door.y };
}
function placeInterior(D, door) {
  door = snapWall(door);
  {
    const R = { ...D, ...door, zone:D.zone || 'lausanne', recall:D.recall ?? !D.late, H: D.H || 3.2, g: new THREE.Group(), solids: [], npcs: [], fy: door.y - DEPTH };
    if(!D.customRoom){
    // salle fermée (faces intérieures)
    const room = new THREE.Mesh(new THREE.BoxGeometry(R.hw * 2, R.H, R.hd * 2), [mat(D.wall), mat(D.wall), mat(D.ceil, { ei: .2 }), mat(D.floor, { r: .55, ei: .22 }), mat(D.wall), mat(D.wall)]);
    room.material.forEach(m => { m.side = THREE.BackSide; }); room.position.y = R.H / 2; R.g.add(room);
    box(R, R.hw * 2, .12, .06, 0x2a2018, 0, 0, -R.hd + .03); box(R, .06, .12, R.hd * 2, 0x2a2018, -R.hw + .03, 0, 0); box(R, .06, .12, R.hd * 2, 0x2a2018, R.hw - .03, 0, 0); // plinthes
    // porte de sortie (paroi +z) et panneau
    box(R, 1.1, 2.2, .08, 0x4a2e1c, 0, 0, R.hd - .05); box(R, .5, .16, .04, 0x2aff7a, 0, 2.45, R.hd - .1, { e: 0x2aff7a, ei: 2, tm: false });
    }
    D.build(R);
    R.g.position.set(R.x, R.fy, R.z); R.g.visible = false; scene.add(R.g);
    // extérieur : encadrement de porte, enseigne, anneau au sol
    const out = new THREE.Group(), ang = Math.atan2(door.nx, door.nz);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, .14), mat(0x2a1e16, { ei: .1 })); fr.position.set(door.wx + door.nx * .05, door.y + 1.25, door.wz + door.nz * .05); fr.rotation.y = ang; out.add(fr);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.25, .06), mat(0x5a3a22, { ei: .15 })); leaf.position.set(door.wx + door.nx * .12, door.y + 1.13, door.wz + door.nz * .12); leaf.rotation.y = ang; out.add(leaf);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .52), new THREE.MeshBasicMaterial({ map: signTex(D.name), transparent: true, toneMapped: false })); sg.position.set(door.wx + door.nx * .2, door.y + 2.95, door.wz + door.nz * .2); sg.rotation.y = ang; out.add(sg);
    const ring = new THREE.Mesh(groundRing(.9, 1.15, door.x, door.y, door.z, 28), new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: .55, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); ring.position.set(door.x, door.y, door.z); out.add(ring);
    if(D.storefront) {
      fr.visible=false;leaf.visible=false;sg.visible=false;
      flonFront44(out,door,D.storefront);
    }
    scene.add(out); R.out = out;
    INT.list.push(R);
    return R;
  }
}

function flonFront44(g,d,c){
 const emit=(w,h,depth,u,y,color,offset=.23,basic=false)=>{
   const m=basic?new THREE.MeshBasicMaterial({color,toneMapped:false}):mat(color,{ei:.30,r:.48});
   const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,depth),m);
   o.position.set(d.wx+d.nx*offset+d.nz*u,d.y+y,d.wz+d.nz*offset-d.nx*u);
   o.rotation.y=Math.atan2(d.nx,d.nz);g.add(o);return o;
 };
 emit(4.75,3.04,.095,0,1.59,0x233235,.11);
 for(const x of [-1.56,0,1.56]){
   emit(x===0?1.16:1.33,2.14,.035,x,1.18,0x536f76,.205);
   emit(.18,1.91,.013,x-.42,1.24,0x86a5aa,.231);
   emit(.025,2.14,.045,x+.01,1.18,0x192b31,.234);
   emit(x===0?1.17:1.34,.035,.035,x,.71,0x273d43,.24);
 }
 emit(.037,.26,.062,.17,1.18,0xdbd3bc,.333);
 emit(4.76,.045,.11,0,2.34,c.accent,.282,true);
 emit(4.71,.11,.12,0,.12,0x505a5c);
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=144;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#152128';ctx.fillRect(0,0,768,144);
 ctx.textBaseline='middle';ctx.fillStyle='#'+c.accent.toString(16).padStart(6,'0');
 ctx.fillRect(0,0,9,144);ctx.textAlign='center';ctx.font='800 59px Arial';ctx.fillText(c.top,384,54);
 ctx.fillStyle='#e8efe8';ctx.font='600 20px Arial';ctx.fillText(c.sub,384,112);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(4.66,.77),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));
 sign.rotation.y=Math.atan2(d.nx,d.nz);sign.position.set(d.wx+d.nx*.25,d.y+2.79,d.wz+d.nz*.25);g.add(sign);
}

// ------------------------------------------------------------------ entrée / sortie
function fade(cb) { const f = $('fade'); if (!f) { cb(); return; } f.classList.add('on'); setTimeout(() => { try { cb(); } finally { setTimeout(() => f.classList.remove('on'), 60); } }, 260); }
let changingRoom = false, doorCooldown = null;
function enter(R, resume = false, entry = null) {
  if (changingRoom || INT.cur) return false;
  if (!resume && WANTED.level) { A.toast('Impossible d’entrer avec la Garde Lémanique aux trousses', true); return; }
  if (R.needDone && !S.mission.done.includes(R.needDone)) { A.toast('Fermé. Le Notaire ne reçoit que ceux qu’il connaît.', true); return; }
  changingRoom = true;
  const apply = () => {
    changingRoom = false;
    R.prepare?.(R);
    INT.cur = R; W.inside = { id: R.id, H: R.H, x: R.x, z: R.z, y: R.fy, hw: R.hw, hd: R.hd, solids: R.solids.map(([a, b, c, d]) => [a + R.x, b + R.x, c + R.z, d + R.z]) };
    R.g.visible = true; R.out.visible = false;
    if(!studioKey(R.id))void enterMobiverse(R);
    if (R.winMat) { const h = ENV.hour, n = h > 20 || h < 6; R.winMat.color.setHex(n ? 0x14203a : h < 8 || h > 18 ? 0xf0a870 : 0x9fc8ee); }
    const p = A.pl; p.saveAt = { x: R.x, z: R.z, ...((R.zone==='ouchy'||R.recall) ? { interior:R.id } : {}) }; p.fly=false; p.x = R.x; p.z = R.z + (entry?.offset ?? R.entryOffset ?? (R.hd - Math.min(2.1, R.hd * .45))); p.y = R.fy; p.vy = 0; p.h = entry ? 0 : Math.PI; if (p.hm) { p.hm.g.position.set(p.x, p.y, p.z); p.hm.g.rotation.y = p.h; } A.setYaw && A.setYaw(entry ? Math.PI : 0); // v49 : un pas dans la pièce, dos à la porte
    A.toast(R.name);
    if (R.onEnter) try { R.onEnter(R); } catch (e) { console.warn('intérieur', e); }
    if (!resume && (R.zone==='ouchy'||R.recall)) A.commitPosition?.();
    if(studioKey(R.id))void switchStudio(true);
  };
  if(resume) apply(); else fade(apply);
  return true;
}
export function restoreOuchyInterior(id,zone='ouchy'){const R=INT.list.find(r=>(r.zone==='ouchy'||r.recall)&&r.zone===zone&&r.id===id);return !!R && enter(R,true);}
export function requestInteriorExit() {
  if(S.state!=='play'||A?.busyUI?.())return false;
  return exitInteriorTo(INT.cur);
}
let studioButton, studioJob=0;
function positionStudio(R, x,z){
 const p=A.pl;
 INT.cur=R;
 W.inside={id:R.id,H:R.H,x:R.x,z:R.z,y:R.fy,hw:R.hw,hd:R.hd,solids:R.solids.map(([a,b,c,d])=>[a+R.x,b+R.x,c+R.z,d+R.z])};
 Object.assign(p,{x:R.x+x,z:R.z+z,y:R.fy,vx:0,vz:0,vy:0,footSpeed:0,h:Math.PI});
 p.hm?.g.position.set(p.x,p.y,p.z);
 A.releaseRoomInput?.();A.setYaw?.(0);
}
async function switchStudio(auto=false){
 const R=INT.cur;if(!R||A.busyUI?.())return;
 if(R.studioParent){
  const original=R.studioParent, old=R.studioReturn;
  R.g.removeFromParent();releaseStudio(R.g);original.g.visible=true;
  positionStudio(original,...old);
  void enterMobiverse(original);
  studioControl(original);
  return;
 }
 const key=studioKey(R.id);if(!key)return;
 if(R.studioPending){
   if(auto)return;
   R.studioPending=false;studioJob++;void enterMobiverse(R);studioControl(R);return;
 }
 const thisJob=++studioJob;R.studioPending=true;
 A.releaseRoomInput?.();studioControl(R);
 A.toast('Chargement du décor original…');
 try{
  const still=()=>INT.cur!==R||thisJob!==studioJob;
  const g=await fetchStudio(key,still);
  if(still()){releaseStudio(g.group);return;}
  const old=[A.pl.x-R.x,A.pl.z-R.z];
  const visit={...R,studioParent:R,studioReturn:old,g:g.group,H:g.H,hw:g.hw,hd:g.hd,solids:g.solids,npcs:[],acts:studioActions(R,g,key),actAt:null,tick:null,spin:null,onLeave:R.onLeave?()=>R.onLeave(R):null,studioPending:false,studioFront:g.front};
  visit.g.position.set(R.x,R.fy,R.z);scene.add(visit.g);R.g.visible=false;
  positionStudio(visit,...g.spawn);
  A.toast(R.name+' · Décor original Têtard Studio');
 }catch(e){if(thisJob===studioJob&&INT.cur===R){void enterMobiverse(R);A.toast('Décor original indisponible. Le commerce reste ouvert.',true);console.warn('Visite Têtard Studio',e);}}
 finally{if(thisJob===studioJob){R.studioPending=false;studioControl(INT.cur);}}
}
function studioControl(R){
 if(!studioButton){
   if(!($('studio-interior-toggle')))return;
   studioButton=$('studio-interior-toggle');studioButton.onclick=()=>switchStudio(false);
 }
 const show=!!R&&!!studioKey(R.id);
 studioButton.classList.toggle('hidden',!show);
 studioButton.textContent=R?.studioPending?'Chargement… · passer':R?.studioParent?'Décor léger':'Décor original · Têtard Studio';
}
function leave() { return requestInteriorExit(); }
function exitSpot(door, fallback) {
  const safe=(x,z,y,tol,carCheck=true)=>{
    if(![x,z,y].every(Number.isFinite))return null;
    if(A.interiorDry?.(x,z)===false)return null;
    const at=groundAt(x,z,y+1);
    if(!Number.isFinite(at)||Math.abs(at-y)>tol)return null;
    const free=[[0,0],[.4,0],[-.4,0],[0,.4],[0,-.4]].every(([dx,dz])=>!solidAt(x+dx,z+dz,at+.75));
    if(!free||(carCheck&&A.carNear?.(x,z,1.7)))return null;
    return {x,z,y:at};
  };
  const offsets=[[2.1,0],[2.35,-.5],[2.35,.5],[1.72,0],[1.64,-.6],[1.64,.6]];
  for(const d of [3.1,4.4,5.9,7.2,9.0])for(const a of [0,-.9,.9,-1.8,1.8])offsets.push([d,a]);
  for(const [d,a] of offsets){
    const hit=safe(door.x+door.nx*d-door.nz*a,door.z+door.nz*d+door.nx*a,door.y,1.55);
    if(hit)return hit;
  }
  const atDoor=safe(door.x,door.z,door.y,.9);
  if(atDoor)return atDoor;
  const q=fallback?.();
  if(q)for(const [u,v] of [[0,0],[2,0],[-2,0],[0,2],[0,-2],[3,3],[-3,3],[3,-3],[-3,-3]]){
    const hit=safe(q.x+u,q.z+v,q.y,2.2);
    if(hit)return {...hit,fallback:true};
  }
  return null;
}
// An authored second entrance may provide a second exit to the same loaded district.
export function exitInteriorTo(R, alternate = null, after = null) {
  if (!R || INT.cur !== R || changingRoom) return false;
  const door=alternate||R;
  changingRoom = true;
  fade(() => {
    try {
      // Plan and validate the outdoor position before hiding the room or clearing the save anchor.
      const out=exitSpot(door,A.interiorSafePoint);
      if(!out){A.toast('La sortie est obstruée. Réessaie dans un instant.',true);return;}
      if (R.onLeave) try { R.onLeave(R); } catch (e) { console.warn('intérieur', e); }
      const p=A.pl;
      A.releaseRoomInput?.();
      INT.cur = null; W.inside = null; R.g.visible = false; R.out.visible = true;
      if(R.studioParent){R.g.removeFromParent();releaseStudio(R.g);R.studioParent.g.visible=false;}
      studioJob++;R.studioPending=false;studioControl(null);
      doorCooldown={id:R.id,left:1.15};
      Object.assign(p,{saveAt:null,x:out.x,z:out.z,y:out.y,vy:0,fly:false,ground:true,footSpeed:0,h:Math.atan2(door.nx,door.nz)});
      if(p.hm){p.hm.g.position.set(p.x,p.y,p.z);p.hm.g.rotation.y=p.h;}
      A.setYaw?.(p.h+Math.PI);
      if(R.zone==='ouchy'||R.recall)A.commitPosition?.();
      if(out.fallback)A.toast('Sortie dégagée · retour à un point sûr du quartier.');
      after?.();
    } finally {changingRoom=false;}
  });
  return true;
}
export const insideNow = () => !!INT.cur;
export function interiorsMini(dot) { if (!INT.cur) for (const o of INT.list) if (!/^(bij|pal|res)_(?!lausanne)/.test(o.id)) dot(o.x, o.z, '#ffc94a', 2.6); }
export function updateInteriors(dt) {
  if (!A || S.state !== 'play' || changingRoom) return;
  INT.lock = false; // v56 Claude : la sortie et les actions de la pièce gardent la main sur le bouton Action
  const p = A.pl, R = INT.cur;
  studioControl(R);
  if (!R) {
    if (p.car || p.fly || A.busyUI?.()) return;
    if(doorCooldown&&(doorCooldown.left-=dt)<=0)doorCooldown=null;
    for (const o of INT.list) {
      if(o.id===doorCooldown?.id)continue;
      const near=d=>d&&Math.hypot(p.x-d.x,p.z-d.z)<1.4&&Math.abs(p.y-d.y)<2;
      if(near(o)){ A.prompt('<b>E</b> entrer · '+o.name,()=>enter(o));return; }
      if(near(o.altEntry)){ A.prompt('<b>E</b> '+o.altEntry.name,()=>enter(o,false,o.altEntry));return; }
    }
    return;
  }
  // garde le joueur dans la salle, hors des meubles
  const lx = p.x - R.x, lz = p.z - R.z;
  p.x = R.x + Math.max(-R.hw + .4, Math.min(R.hw - .4, lx)); p.z = R.z + Math.max(-R.hd + .4, Math.min(R.hd - .4, lz));
  for (const [a, b, c, d] of W.inside.solids) if (p.x > a && p.x < b && p.z > c && p.z < d) { const dl = [p.x - a, b - p.x, p.z - c, d - p.z], m = Math.min(...dl); if (m === dl[0]) p.x = a; else if (m === dl[1]) p.x = b; else if (m === dl[2]) p.z = c; else p.z = d; }
  for (const n of R.npcs) animate(n.hm, n.anim, dt);
  if (R.tick) R.tick(dt);
  if (R.spin) { R.spin.rotation.y += dt * .8; R.spin.position.y += Math.sin(performance.now() * .002) * .002; }
  if (A.busyUI?.()) return;
  if (Math.abs(p.x-R.x)<1.48 && p.z>R.z+(R.studioFront??R.hd)-2.18) { iPrompt('<b>E</b> sortir', leave); return; }
  if (R.studioPending) return;
  if (R.acts) { let best = null, bd = 1.5; for (const a of R.acts) { if (a.when && !a.when()) continue; const d = Math.hypot(p.x - (R.x + a.at[0]), p.z - (R.z + a.at[1])); if (d < bd) { bd = d; best = a; } }
    if (best) { iPrompt('<b>E</b> ' + (typeof best.txt === 'function' ? best.txt() : best.txt), () => { const c = best.cost || 0; if (S.money < c) { A.toast('Pas assez d’argent', true); return; } if (c) addMoney(-c, R.name); const m = best.run(R); if (m) A.toast(m); }); return; } }
  if (!R.actAt) return;
  const [ax, az] = R.actAt;
  if (Math.hypot(p.x - (R.x + ax), p.z - (R.z + az)) < 1.6) {
    const ac = R.act;
    iPrompt('<b>E</b> ' + ac.txt, () => { if (S.money < ac.cost) { A.toast('Pas assez d’argent', true); return; } if (ac.cost) addMoney(-ac.cost, R.name); A.toast(ac.run()); });
  }
}
window.__LZI = INT; // accès pour les tests navigateur
// v49 : outils de construction partagés avec salons.js
export const IH = { mat, box, cyl, npc, LK, table, lamp, painting, plant, shelfWall, signTex, swirlTex };
