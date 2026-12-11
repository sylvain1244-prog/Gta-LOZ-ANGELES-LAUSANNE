// Lieux animés : bar-terrasse, scène DJ en plein air, food truck, glacier, brasserie, boulodrome, échecs géants,
// cercle de danse. Chaque lieu a ses PNJ avec une personnalité (touriste, étudiante, banquier, mamie, skateur…),
// un prénom et des répliques. On peut leur parler, commander, danser ou défier les papys à la pétanque.
import { THREE, scene, rand } from './core.js';
import { S, addMoney } from './game.js';
import { PL } from './mission.js';
import { groundAt } from './world.js';
import { makeHuman, animate } from './human.js';
import { ENV } from './env.js';
import { supState } from './powers.js';
import { addStyle } from './activities.js';
import { findSpot, LIFE_DBG } from './life.js';
import { PROF_DBG } from './profesia.js';
import { ARC_DBG } from './arcade.js';
import { AR_DBG } from './arene.js';
import { WANTED } from './wanted.js';

let A = null, ready = false, ov = null, game = null;
const venues = [], npcs = [], busy = [];
const st = () => { const s = supState(); if (!s.lieux) s.lieux = { pet: 0, petW: 0, drinks: 0, dances: 0, met: [] }; return s.lieux; };
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .7, metalness: o.m ?? 0, ...(o.e ? { emissive: o.e, emissiveIntensity: o.ei ?? .7 } : {}) });
const pick = a => a[Math.random() * a.length | 0];
const night = () => ENV.hour >= 20 || ENV.hour < 5;
const day = () => ENV.hour >= 8 && ENV.hour < 20;
function ctex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function signTex(txt, col, bg = '#0b0d14') { return ctex(512, 96, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = col; c.font = 'bold 52px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = col; c.shadowBlur = 14; c.fillText(txt, W / 2, H / 2 + 2); }); }

// ------------------------------------------------------------------ personnalités
const P = {
  touriste: { lab: 'touriste', col: 0x3a8ac8, look: () => ({ outfit: 11, hat: 1, glasses: Math.random() < .6 ? 1 : 0 }), names: ['Kenji', 'Mary-Lou', 'Hans', 'Giulia', 'Sven'],
    lines: ['Excuse me… euh, pardon ! C’est par où, la Cathédrale ? Tout monte, ici !', 'On m’a dit que Lausanne avait trois étages. Je suis au rez-de-chaussée ou au sous-sol ?', 'J’ai déjà pris quatre cents photos du lac. Ma femme dit que c’est trop. Elle a tort.'],
    gift: { txt: 'Tu peux me prendre en photo devant la fontaine ? … Parfait ! Tiens, pour le service.', cash: 20 } },
  etudiant: { lab: 'étudiante', col: 0x5a5e66, look: () => ({ outfit: 6, body: 1, hair: 5, glasses: Math.random() < .5 ? 1 : 0 }), names: ['Léa', 'Noémie', 'Leïla', 'Chloé'],
    lines: ['J’ai un partiel de physique demain à l’EPFL. Tu sais calculer la trajectoire d’un humain qui vole ? Pour… une amie.', 'Le m2 était encore bondé. Si tu voles, tu me prends sur ton dos la prochaine fois ?', 'Je révise ici, la terrasse c’est ma bibliothèque. Le serveur me connaît par mon prénom.'] },
  banquier: { lab: 'banquier', col: 0x14161a, look: () => ({ outfit: Math.random() < .5 ? 0 : 1, watch: true, hair: 1 }), names: ['Monsieur Delacrétaz', 'Maître Rochat', 'Monsieur Zbinden'],
    lines: ['Les marchés tremblent à chaque orage sur le Léman. Vos histoires de super-pouvoirs, c’est mauvais pour les assurances.', 'Un conseil gratuit : ne gardez jamais tout votre argent au même endroit. Surtout pas dans un coffre que quelqu’un peut traverser.', 'Je déjeune ici depuis vingt-deux ans. Même table, même risotto.'],
    gift: { txt: 'Tiens, un petit tuyau boursier. Et une enveloppe, pour la discrétion.', cash: 60 } },
  artiste: { lab: 'peintre', col: 0x5a4632, look: () => ({ outfit: 12, hat: 3, beard: 2 }), names: ['Aloys', 'Fernande', 'Basile'],
    lines: ['Regarde cette lumière sur les toits. Le Léman la renvoie dans les rues, c’est pour ça que tout brille.', 'Je peins les héros de la ville. Tu veux poser ? Je te fais le menton plus héroïque.', 'Avant, il y avait un cinéma ici. Maintenant, il y a moi.'] },
  skateur: { lab: 'skateur', col: 0x1c2a4a, look: () => ({ outfit: 10, hat: 2 }), names: ['Yanis', 'Kilian', 'Matteo', 'Djibril'],
    lines: ['T’as vu la pente de la rue du Petit-Chêne ? C’est notre piste olympique.', 'Si tu me montres comment tu voles, je te montre un kickflip. Deal ?', 'Les gardes nous chassent de la Riponne. Toi, ils te chassent aussi, non ?'],
    gift: { txt: 'Allez, fais une figure avec moi ! … Wouah, propre !', style: 120 } },
  retraite: { lab: 'retraité', col: 0x4a4e55, look: () => ({ outfit: pick([1, 12, 3]), hairCol: 4, hat: 3, beard: Math.random() < .6 ? 1 : 0 }), names: ['Marcel', 'Jean-Daniel', 'Roger', 'Pierrot'],
    lines: ['De mon temps, les héros portaient un chapeau et on se vouvoyait.', 'J’ai vu le grand orage de 64. Le lac était monté jusqu’à Ouchy… enfin, il était déjà à Ouchy.', 'Tu tires ou tu pointes ? Ici, on respecte la boule.'] },
  mamie: { lab: 'grand-mère', col: 0x6a1a3a, look: () => ({ outfit: 7, body: 1, hairCol: 7, hair: 7, glasses: 1 }), names: ['Madame Bovet', 'Germaine', 'Odette', 'Yvonne'],
    lines: ['Mon petit, tu es tout pâle. Tu manges assez, avec tout ce vol ?', 'Mon petit-fils dit que tu es un justicier. Moi je dis : un justicier, ça dit bonjour.', 'Je viens à la terrasse tous les jours à 15 heures. À mon âge, c’est mon sport.'],
    gift: { txt: 'Tiens, une meringue double crème de Gruyère. Ça donne des forces.', hp: 30, karma: 2 } },
  ouvrier: { lab: 'ouvrier', col: 0xe86a1a, look: () => ({ outfit: 9, hat: 1, build: 2 }), names: ['Toni', 'Paulo', 'Rui'],
    lines: ['Chaque fois qu’un super-vilain casse un mur, c’est moi qui le remonte. Merci pour le boulot, j’imagine.', 'On creuse sous le Flon depuis des mois. Il y a des trucs bizarres là-dessous, des lumières violettes.', 'Pause de midi. Papet vaudois, et je suis reparti.'] },
  sportive: { lab: 'coureuse', col: 0x7a1a1e, look: () => ({ outfit: 4, body: 1, hair: 5 }), names: ['Mélanie', 'Sarah', 'Anouk'],
    lines: ['Je prépare les 20 km de Lausanne. Toi, tu triches, tu voles.', 'Les escaliers de la Cathédrale, quarante fois par semaine. Mes mollets sont des héros aussi.'] },
  rappeur: { lab: 'rappeur', col: 0x22252a, look: () => ({ outfit: 6, chain: true, hat: 1, build: 2 }), names: ['MC Flon', 'Kalif du 1004', 'Nino Riponne'],
    lines: ['J’écris un son sur toi : « Il vole au-dessus du Flon, plus haut que les ponts ». Ça claque ?', 'Le 1004, c’est le code postal des vrais. Respecte le quartier.', 'Si tu passes à la scène ce soir, je te fais une dédicace.'] },
  serveur: { lab: 'serveur', col: 0xe8e4dc, look: () => ({ outfit: 0, hair: 1 }), names: ['Fabrice', 'Luana', 'Joaquim'],
    lines: ['Une table pour un héros ? En terrasse, évidemment.', 'Attention, le plateau ! Trois cafés, un thé froid, un chasselas.', 'Si tu bats les papys à la pétanque, le prochain verre est pour moi.'] },
  dj: { lab: 'DJ', col: 0x2a1a12, look: () => ({ outfit: 2, glasses: 1, hair: 3 }), names: ['DJ Orage', 'DJ Sirène'],
    lines: ['Ce soir, set spécial « Orage du Léman ». Les basses font trembler la Cathédrale.', 'Monte le son ! Tu veux une dédicace ?'] },
  chef: { lab: 'cuisinier', col: 0xe8e4dc, look: () => ({ outfit: 5, hat: 2, build: 2 }), names: ['Chef Gilles', 'Chef Mireille'],
    lines: ['Papet vaudois, saucisse aux choux, et le poireau qui fond. Rien de mieux après un combat.', 'J’ai nourri trois super-héros cette semaine. Le quatrième, c’est toi ?'] },
  glacier: { lab: 'glacière', col: 0xf2c8d8, look: () => ({ outfit: 5, body: 1, hair: 6 }), names: ['Carla', 'Sofia'],
    lines: ['Parfum du jour : meringue-double-crème. Le parfum des champions.', 'Une glace contre la chaleur des lasers ?'] },
  danseur: { lab: 'danseur', col: 0x1c2a4a, look: () => ({ outfit: 10, hat: 2 }), names: ['B-Boy Léman', 'Ritchie', 'Lou'],
    lines: ['Le sol de Saint-François est parfait pour les coupoles.', 'On s’entraîne pour la battle du Flon. Tu danses ?'] },
};
const HERO_LINES = ['C’est toi ! Celui qui a sauvé le bus hier ! Je peux avoir une photo ?', 'Merci pour ce que tu fais pour la ville.', 'Ma fille a ton poster dans sa chambre.'];
const VILLAIN_LINES = ['Euh… je ne veux pas d’ennuis. Je paie l’addition et je m’en vais.', 'On dit que tu as fait sauter un camion de la Garde. C’était… impressionnant.', 'Ne me regarde pas comme ça, j’ai rien vu, rien entendu.'];

function look(arch) { return { skin: rand(0, 6) | 0, hair: rand(0, 4) | 0, hairCol: rand(0, 5) | 0, beard: 0, build: rand(0, 3) | 0, outfit: 5, shoes: rand(0, 3) | 0, watch: false, chain: false, body: Math.random() < .45 ? 1 : 0, hat: 0, glasses: 0, ...P[arch].look() }; }
function npc(arch, x, y, z, ry, anim, extra = {}) {
  const hm = makeHuman(look(arch)); hm.g.position.set(x, y, z); hm.g.rotation.y = ry; Object.assign(hm.g.userData, { realPriority: anim === 'sit' ? 2 : 1 }); scene.add(hm.g);
  const n = { hm, arch, name: pick(P[arch].names), x, y, z, ry, anim, t: rand(0, 10), when: 'all', ...extra };
  npcs.push(n); return n;
}

// ------------------------------------------------------------------ placement
function clear(q, r) { return busy.every(b => Math.hypot(b.x - q.x, b.z - q.z) > (b.r || 6) + r); }
// sol assez plat sous tout le lieu (pas de pente ni de marche)
export function flat(q, r, tol = .45) { for (let k = 0; k < 12; k++) { const a = k * .5236, rr = k % 2 ? r : r * .55, x = q.x + Math.cos(a) * rr, z = q.z + Math.sin(a) * rr; if (Math.abs(groundAt(x, z, q.y + 1.5) - q.y) > tol) return false; } return true; }
function place(at, r, d0 = 14) {
  for (let d = d0; d <= 95; d += 7) for (let a = rand(0, 1); a < 6.8; a += .45) { const q = findSpot(at.x + Math.cos(a) * d, at.z + Math.sin(a) * d, r, 3); if (q && clear(q, r) && flat(q, r)) { busy.push({ x: q.x, z: q.z, r }); return q; } }
  return null;
}
function group(sp, face) { const g = new THREE.Group(); g.position.set(sp.x, sp.y, sp.z); g.rotation.y = face !== undefined ? face : Math.atan2(-sp.x, -sp.z); scene.add(g); return g; }
// position monde d'un point local du groupe
function wpos(g, lx, lz) { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); const x = g.position.x + lx * c + lz * s, z = g.position.z - lx * s + lz * c; return { x, z, y: groundAt(x, z, g.position.y + 1.2) }; }
const add = (g, m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
function chairAt(g, lx, lz, ry, mat) { const s = add(g, new THREE.Mesh(new THREE.BoxGeometry(.42, .05, .42), mat), lx, .45, lz); s.rotation.y = ry; const b = new THREE.Mesh(new THREE.BoxGeometry(.42, .45, .05), mat); b.position.set(0, .22, -.2); s.add(b); }
function tableAt(g, lx, lz, h = .74, r = .45, top = 0xe8e2d4) { add(g, new THREE.Mesh(new THREE.CylinderGeometry(r, r, .04, 14), std(top, { r: .4 })), lx, h, lz); add(g, new THREE.Mesh(new THREE.CylinderGeometry(.04, .06, h, 6), std(0x222428, { m: .6, r: .4 })), lx, h / 2, lz); }
// guirlande d'ampoules entre deux points (locaux)
const bulbs = [];
function garland(g, a, b, n = 10, sag = .5) {
  const geo = new THREE.SphereGeometry(.06, 6, 4), cols = [0xffd36a, 0xff6a5a, 0x6ad0ff, 0x9aff6a, 0xff9ae0];
  for (let i = 0; i <= n; i++) { const t = i / n, m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cols[i % cols.length], toneMapped: false })); m.position.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t); g.add(m); bulbs.push(m); }
}
function seated(g, arch, lx, lz, ry) { const w = wpos(g, lx, lz); return npc(arch, w.x, w.y, w.z, g.rotation.y + ry, 'sit', { talkHead: Math.random() < .6 }); }
function standing(g, arch, lx, lz, ry, anim = 'idle', extra) { const w = wpos(g, lx, lz); return npc(arch, w.x, w.y, w.z, g.rotation.y + ry, anim, extra); }
function venue(def) { venues.push(def); if (def.static) freeze(def.g); return def; }
// décor immobile : on fige ses matrices (moins de calcul à chaque image)
function freeze(g) { g.updateMatrixWorld(true); g.traverse(o => { o.matrixAutoUpdate = false; }); }
const CLIENTS = ['touriste', 'etudiant', 'banquier', 'artiste', 'mamie', 'retraite', 'ouvrier', 'sportive', 'rappeur', 'skateur'];

// ------------------------------------------------------------------ 1. bar-terrasse « Le Grand Pont » (Flon)
function buildBar() {
  const sp = place(PL.flon, 6.5); if (!sp) return;
  const g = group(sp, Math.atan2(PL.flon.x - sp.x, PL.flon.z - sp.z));
  const wood = std(0x5a3a22), dark = std(0x1a1c22, { m: .5, r: .4 });
  add(g, new THREE.Mesh(new THREE.BoxGeometry(5, 1.1, .7), wood), 0, .55, -3.6);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(5.2, .06, .9), std(0x2a2a2a, { m: .4, r: .3 })), 0, 1.12, -3.6);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.8, .2), dark), 0, 1.4, -4.6);
  for (let i = 0; i < 18; i++) add(g, new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .3, 6), new THREE.MeshStandardMaterial({ color: pick([0x2a8a3a, 0x8a3a1a, 0xd8c8a0, 0x3a5aa8]), roughness: .15, transparent: true, opacity: .8 })), -2.2 + (i % 9) * .55, 1.75 + (i / 9 | 0) * .55, -4.4);
  for (const y of [1.55, 2.1]) add(g, new THREE.Mesh(new THREE.BoxGeometry(5, .05, .3), wood), 0, y, -4.4);
  const sg = add(g, new THREE.Mesh(new THREE.PlaneGeometry(4.2, .8), new THREE.MeshBasicMaterial({ map: signTex('LE GRAND PONT', '#ffb84a'), toneMapped: false })), 0, 3.2, -4.48);
  void sg;
  for (const x of [-3.2, 3.2]) { add(g, new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3.2, 6), dark), x, 1.6, -4.4); add(g, new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3.2, 6), dark), x, 1.6, 3.4); }
  garland(g, [-3.2, 3.1, -4.4], [-3.2, 3.1, 3.4], 12); garland(g, [3.2, 3.1, -4.4], [3.2, 3.1, 3.4], 12); garland(g, [-3.2, 3.1, -.5], [3.2, 3.1, -.5], 10); garland(g, [-3.2, 3.1, 3.4], [3.2, 3.1, 3.4], 10);
  const lt = new THREE.PointLight(0xffc07a, 0, 14, 1.6); lt.position.set(0, 2.8, 0); g.add(lt);
  const chairM = std(0x2a2a2a, { m: .5, r: .4 });
  [[-1.8, -1.6], [1.8, -1.6], [-1.8, 1.6], [1.8, 1.6], [0, .1]].forEach(([x, z], i) => {
    tableAt(g, x, z, i === 4 ? 1.05 : .74, i === 4 ? .38 : .45, i === 4 ? 0x2a2a2a : 0xe8e2d4);
    if (i === 4) { for (const s of [-1, 1]) standing(g, pick(CLIENTS), x + s * .65, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, 'talk', { when: 'night' }); return; }
    for (const s of [-1, 1]) { chairAt(g, x + s * .75, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, chairM); if (Math.random() < .75) seated(g, pick(CLIENTS), x + s * .75, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); }
  });
  const barman = standing(g, 'serveur', 0, -4.15, 0, 'idle'); barman.name = 'Fabrice';
  const w0 = wpos(g, 0, -2.6);
  const waiter = npc('serveur', w0.x, w0.y, w0.z, 0, 'walk', { path: [[0, -2.6], [-1.8, -.6], [-1.8, 2.6], [1.8, 2.6], [1.8, -.6]].map(([x, z]) => wpos(g, x, z)), pi: 0, tray: true });
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .02, 12), std(0xcccccc, { m: .7, r: .3 })); tray.position.set(.25, .12, .25); waiter.hm.torso.add(tray);
  const bp = wpos(g, 0, -2.9);
  venue({ static: true, id: 'bar', name: 'Bar Le Grand Pont', col: '#ffb84a', g, x: bp.x, z: bp.z, light: lt, r: 2.2, label: () => 'Commander un verre au Grand Pont · 8 CHF', fn: () => buy(8, 'Verre au Grand Pont', () => { S.hp = Math.min(100, S.hp + 25); st().drinks++; say('serveur', 'Fabrice', pick(['Et un sirop de framboise pour le héros ! Santé.', 'Un thé froid maison. Ça remet d’aplomb.', 'Le chasselas, c’est pour après tes heures de service.'])); }) });
}

// ------------------------------------------------------------------ 2. scène DJ en plein air (Flon, le soir)
function buildClub() {
  const sp = place(PL.flon, 8, 22); if (!sp) return;
  const g = group(sp, Math.atan2(PL.flon.x - sp.x, PL.flon.z - sp.z));
  const dark = std(0x15161c, { m: .3, r: .5 });
  add(g, new THREE.Mesh(new THREE.BoxGeometry(7, .6, 3.2), dark), 0, .3, -5);
  for (const x of [-3.4, 3.4]) { add(g, new THREE.Mesh(new THREE.BoxGeometry(.2, 4.4, .2), dark), x, 2.2, -6.4); add(g, new THREE.Mesh(new THREE.BoxGeometry(1, 1.6, .8), std(0x0b0b0d)), x * .92, 1.4, -4.2); }
  add(g, new THREE.Mesh(new THREE.BoxGeometry(7.2, .25, .25), dark), 0, 4.4, -6.4);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, .7), std(0x202230, { e: 0x3a2aff, ei: .25 })), 0, 1.1, -4.6);
  const scr = add(g, new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.4), new THREE.MeshBasicMaterial({ map: signTex('SCÈNE DU FLON', '#ff4ad8'), toneMapped: false })), 0, 2.8, -6.3);
  const dance = add(g, new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshStandardMaterial({ map: ctex(64, 64, (c) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = ['#2a0a3a', '#0a2a3a', '#3a0a1a', '#1a1a3a'][(i * 3 + j) % 4]; c.fillRect(i * 8, j * 8, 8, 8); } }), emissive: 0xffffff, emissiveIntensity: .12 })), 0, .04, 0);
  dance.rotation.x = -Math.PI / 2; dance.material.map.repeat.set(3, 2.3); dance.material.map.wrapS = dance.material.map.wrapT = THREE.RepeatWrapping; dance.material.map.magFilter = THREE.NearestFilter;
  const spots = [0xff3a8a, 0x3ab0ff, 0x9aff3a].map((c, i) => { const l = new THREE.SpotLight(c, 0, 22, .45, .5, 1.2); l.position.set(-3 + i * 3, 4.3, -6.2); l.target.position.set(0, 0, 0); g.add(l); g.add(l.target); return l; });
  const beams = [0xff3a8a, 0x3ab0ff, 0x9aff3a].map((c, i) => { const m = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5, 12, 1, true).translate(0, -2.5, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.position.set(-3 + i * 3, 4.3, -6.2); g.add(m); return m; });
  const dj = standing(g, 'dj', 0, -5.3, 0, 'dj'); dj.y += .6; dj.hm.g.position.y += .6; dj.when = 'night';
  const crowd = ['etudiant', 'rappeur', 'skateur', 'sportive', 'touriste', 'etudiant', 'rappeur', 'artiste', 'skateur', 'etudiant'];
  crowd.forEach((a, i) => { const x = rand(-3.6, 3.6), z = rand(-2.2, 3); standing(g, a, x, z, Math.PI + rand(-.4, .4), 'dance', { when: i < 3 ? 'all' : 'night', dph: rand(0, 6) }); });
  venue({ id: 'club', name: 'Scène du Flon', col: '#ff4ad8', g, x: sp.x, z: sp.z, r: 4, scr, spots, beams, cd: 0, label: () => night() ? 'Danser sur la piste' : 'Scène du Flon · soirée dès 20h', fn: v => {
    if (!night()) { A.toast('La soirée commence à 20h. Repasse plus tard !'); return; }
    if (v.cd > 0) { A.toast('Reprends ton souffle…'); return; }
    v.cd = 15; v.boost = 6; st().dances++; addStyle(150, 'Piste de danse'); A.shake && A.shake(.15); say('dj', 'DJ Orage', pick(['Faites du bruit pour le héros du Léman !', 'Toute la piste avec toi ! Les mains en l’air !', 'Dédicace spéciale : ça vient d’en haut, ça vole bas !']));
  } });
}

// ------------------------------------------------------------------ 3. food truck « Papet Express » (Riponne)
function buildTruck() {
  const sp = place(PL.riponne, 5); if (!sp) return;
  const g = group(sp, Math.atan2(PL.riponne.x - sp.x, PL.riponne.z - sp.z));
  const body = std(0x2d6a3a, { r: .5, m: .2 });
  add(g, new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.3, 2.2), body), 0, 1.55, -1.6);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 2.1), std(0xe9e6df, { r: .4 })), 2.8, 1.2, -1.6);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(.05, .7, 1.6), std(0x6a9ab8, { r: .1, m: .3 })), 3.5, 1.6, -1.6);
  for (const x of [-1.5, 1.3, 2.8]) for (const z of [-2.7, -.5]) { const w = add(g, new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .25, 14), std(0x111111)), x, .38, z); w.rotation.x = Math.PI / 2; }
  add(g, new THREE.Mesh(new THREE.BoxGeometry(3, 1, .05), std(0x0b0b0b, { e: 0xffd36a, ei: .15 })), -.3, 1.7, -.48);
  const aw = add(g, new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.4), new THREE.MeshStandardMaterial({ map: ctex(64, 8, c => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#ffffff' : '#2d6a3a'; c.fillRect(k * 8, 0, 8, 8); } }), side: THREE.DoubleSide })), -.3, 2.6, .1);
  aw.rotation.x = -Math.PI / 2 + .35;
  add(g, new THREE.Mesh(new THREE.PlaneGeometry(4, .75), new THREE.MeshBasicMaterial({ map: signTex('PAPET EXPRESS', '#ffe9a0', '#1d3a22'), toneMapped: false })), -.3, 3.1, -.48);
  add(g, new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.2), new THREE.MeshStandardMaterial({ map: ctex(90, 120, (c, W, H) => { c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = 'bold 11px sans-serif'; ['MENU', 'Papet vaudois 12.-', 'Malakoffs 9.-', 'Röstis 10.-', 'Thé froid 4.-'].forEach((t, i) => c.fillText(t, 6, 18 + i * 22)); }) })), 1.9, 1.2, .9).rotation.y = -.3;
  const chef = standing(g, 'chef', -.3, -1.6, 0, 'talk'); void chef;
  for (let i = 0; i < 4; i++) standing(g, pick(CLIENTS), -.3 + rand(-.3, .3), 1.2 + i * .9, Math.PI, i ? 'idle' : 'talk', { when: i > 1 ? 'day' : 'all' });
  for (const x of [-3.6, 3.8]) { tableAt(g, x, 2.2, 1.05, .35, 0x8a6a44); }
  const w = wpos(g, -.3, .6);
  venue({ static: true, id: 'truck', name: 'Papet Express', col: '#9aff6a', g, x: w.x, z: w.z, r: 2.4, label: () => 'Papet vaudois · 12 CHF (santé pleine)', fn: () => buy(12, 'Papet Express', () => { S.hp = 100; say('chef', 'Chef Gilles', pick(['Voilà, bien chaud ! Le poireau, c’est ce qui donne des super-pouvoirs, tout le monde le sait.', 'Avec une saucisse aux choux en plus, offerte. Tu en as besoin.'])); }) });
}

// ------------------------------------------------------------------ 4. glacier « Gelato del Lago » (Saint-François)
function buildGlacier() {
  const sp = place(PL.stf, 5); if (!sp) return;
  const g = group(sp, Math.atan2(PL.stf.x - sp.x, PL.stf.z - sp.z));
  add(g, new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 1), std(0xf2c8d8, { r: .4 })), 0, .5, -1.5);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(2.1, .3, .9), std(0xbfe8ff, { r: .1, m: .1 })), 0, 1.15, -1.5);
  for (let i = 0; i < 6; i++) add(g, new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), std([0xffe9c0, 0x6a3a1a, 0xf8a0c0, 0x9ad08a, 0xfff2a0, 0xc0a0ff][i])), -.75 + i * .3, 1.3, -1.5);
  const um = add(g, new THREE.Mesh(new THREE.ConeGeometry(1.6, .6, 10, 1, true), new THREE.MeshStandardMaterial({ map: ctex(64, 8, c => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#ffffff' : '#f28ab0'; c.fillRect(k * 8, 0, 8, 8); } }), side: THREE.DoubleSide })), 0, 2.6, -1.5); void um;
  add(g, new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.5, 6), std(0xdddddd)), 0, 1.3, -1.5);
  add(g, new THREE.Mesh(new THREE.PlaneGeometry(2, .45), new THREE.MeshBasicMaterial({ map: signTex('GELATO DEL LAGO', '#f28ab0', '#fff8f0'), toneMapped: false })), 0, .6, -.99);
  standing(g, 'glacier', 0, -2.3, 0, 'talk', { when: 'day' });
  const chairM = std(0xf2c8d8, { r: .5 });
  [[-2.2, 1.3], [2.2, 1.3]].forEach(([x, z]) => { tableAt(g, x, z, .74, .4, 0xffffff); for (const s of [-1, 1]) { chairAt(g, x + s * .7, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, chairM); if (Math.random() < .7) seated(g, pick(['mamie', 'touriste', 'etudiant', 'sportive']), x + s * .7, z, s > 0 ? -Math.PI / 2 : Math.PI / 2).when = 'day'; } });
  const w = wpos(g, 0, -.4);
  venue({ static: true, id: 'glace', name: 'Gelato del Lago', col: '#f28ab0', g, x: w.x, z: w.z, r: 2, label: () => day() ? 'Glace double crème · 5 CHF (+énergie)' : 'Glacier fermé (ouvert 8h-20h)', fn: () => { if (!day()) { A.toast('Fermé. Reviens demain matin !'); return; } buy(5, 'Glace', () => { S.hp = Math.min(100, S.hp + 15); const s = supState(); s.energy = Math.min(100, s.energy + 35); say('glacier', 'Carla', pick(['Meringue et double crème, la spécialité. Ton énergie remonte, non ?', 'Pistache-chasselas. Ne demande pas, goûte.'])); }); } });
}

// ------------------------------------------------------------------ 5. brasserie « Le Beffroi » sous auvent (Cathédrale)
function buildBrasserie() {
  const sp = place(PL.cath, 6); if (!sp) return;
  const g = group(sp, Math.atan2(PL.cath.x - sp.x, PL.cath.z - sp.z));
  add(g, new THREE.Mesh(new THREE.BoxGeometry(8, 3.4, .3), std(0xd8c8a8, { r: .85 })), 0, 1.7, -3.4);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, .1), std(0x3a2414)), 0, 1.15, -3.2);
  for (const x of [-2.6, 2.6]) add(g, new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), std(0xffd9a0, { e: 0xffb860, ei: .5 })), x, 1.6, -3.24);
  const aw = add(g, new THREE.Mesh(new THREE.PlaneGeometry(8, 2.6), new THREE.MeshStandardMaterial({ map: ctex(128, 8, c => { for (let k = 0; k < 16; k++) { c.fillStyle = k % 2 ? '#f1e2b8' : '#7a1a1e'; c.fillRect(k * 8, 0, 8, 8); } }), side: THREE.DoubleSide })), 0, 2.85, -2.1);
  aw.rotation.x = -Math.PI / 2 + .45;
  add(g, new THREE.Mesh(new THREE.PlaneGeometry(4, .6), new THREE.MeshBasicMaterial({ map: signTex('BRASSERIE LE BEFFROI', '#f1e2b8', '#3a0d10'), toneMapped: false })), 0, 3.35, -3.22);
  const lt = new THREE.PointLight(0xffc07a, 0, 12, 1.6); lt.position.set(0, 2.4, -1); g.add(lt);
  const chairM = std(0x7a6a3a, { r: .6 });
  for (let i = 0; i < 6; i++) { const x = -3 + (i % 3) * 3, z = -1.2 + (i / 3 | 0) * 2.2; tableAt(g, x, z, .74, .38, 0x1a1a1a); for (const s of [-1, 1]) { chairAt(g, x + s * .65, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, chairM); if (Math.random() < .6) seated(g, pick(['banquier', 'retraite', 'mamie', 'artiste', 'touriste', 'etudiant']), x + s * .65, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); } }
  standing(g, 'serveur', 2.5, 1.8, Math.PI, 'walk', { path: [[2.5, 1.8], [-3, 1.8], [-3, .2], [3.5, .2]].map(([x, z]) => wpos(g, x, z)), pi: 0 });
  const w = wpos(g, 0, -2.6);
  venue({ static: true, id: 'cafe', name: 'Brasserie Le Beffroi', col: '#f1e2b8', g, x: w.x, z: w.z, light: lt, r: 2, label: () => 'Un café serré au Beffroi · 4 CHF (+énergie)', fn: () => buy(4, 'Café au Beffroi', () => { const s = supState(); s.energy = Math.min(100, s.energy + 50); say('serveur', 'Luana', pick(['Un ristretto. Tes pouvoirs vont crépiter.', 'Café et carac au chocolat. La carac, c’est cadeau.'])); }) });
}

// ------------------------------------------------------------------ 6. boulodrome de la Cité (Cathédrale) et mini-jeu de pétanque
function buildPetanque() {
  const sp = place(PL.cath, 7, 20); if (!sp) return;
  const g = group(sp);
  const sand = add(g, new THREE.Mesh(new THREE.BoxGeometry(4, .06, 13), std(0xc8b48a, { r: 1 })), 0, .03, 0); void sand;
  for (const s of [-1, 1]) add(g, new THREE.Mesh(new THREE.BoxGeometry(.12, .2, 13), std(0x6b4a2a)), 2 * s, .1, 0);
  for (const s of [-1, 1]) add(g, new THREE.Mesh(new THREE.BoxGeometry(4.1, .2, .12), std(0x6b4a2a)), 0, .1, 6.5 * s);
  const boules = []; const bm = std(0x9aa0a8, { m: .9, r: .25 });
  for (let i = 0; i < 6; i++) boules.push(add(g, new THREE.Mesh(new THREE.SphereGeometry(.075, 10, 8), bm), rand(-.8, .8), .13, -3 + rand(-.8, .8)));
  const coch = add(g, new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), std(0xd8a21a)), .1, .09, -3.4);
  // bancs
  for (const z of [-2, 2]) { add(g, new THREE.Mesh(new THREE.BoxGeometry(.4, .08, 2), std(0x6b4a2a)), 3, .45, z); add(g, new THREE.Mesh(new THREE.BoxGeometry(.3, .45, .3), std(0x555555)), 3, .22, z); }
  const thrower = standing(g, 'retraite', 0, 5.5, Math.PI, 'idle', { when: 'day', thrower: true });
  standing(g, 'retraite', .9, 5.9, Math.PI + .3, 'talk', { when: 'day' });
  standing(g, 'retraite', -1, -4.6, .2, 'idle', { when: 'day' });
  seated(g, 'mamie', 3, -2, -Math.PI / 2).when = 'day'; seated(g, 'retraite', 3, 2, -Math.PI / 2).when = 'day';
  thrower.name = 'Marcel';
  const w = wpos(g, 0, 6.4);
  venue({ id: 'pet', name: 'Boulodrome de la Cité', col: '#d8a21a', g, x: w.x, z: w.z, r: 2.2, boules, coch, throwT: 3, flying: null, thrower, label: () => day() ? 'Défier Marcel à la pétanque (gain 80 CHF)' : 'Boulodrome · les papys reviennent à 8h', fn: () => { if (!day()) { A.toast('Les papys sont couchés. Reviens à 8h !'); return; } if (WANTED.level > 0) { A.toast('Pas avec la Garde aux trousses !', true); return; } startPet(); } });
}
// animation d'un lancer de boule par Marcel
function petTick(v, dt) {
  if (!v.boules) return;
  if (!day() || game) return;
  v.throwT -= dt;
  if (!v.flying && v.throwT <= 0) { const b = v.boules[Math.random() * 6 | 0]; v.flying = { b, t: 0, from: new THREE.Vector3(0, 1.2, 5.2), to: new THREE.Vector3(rand(-1, 1), .13, -3 + rand(-1.2, 1.2)) }; v.thrower.throwA = .6; }
  if (v.flying) {
    const f = v.flying; f.t += dt / 1.1; const t = Math.min(1, f.t);
    f.b.position.lerpVectors(f.from, f.to, t); f.b.position.y = f.from.y + (f.to.y - f.from.y) * t + Math.sin(t * Math.PI) * 2;
    if (t >= 1) { v.flying = null; v.throwT = rand(4, 8); }
  }
}
function startPet() {
  const s = st(); const goal = 0.5 + rand(-.25, .25);
  game = { goal, me: [], him: [], turn: 'me', m: 0, dir: 1, msg: 'Arrête la jauge le plus près possible du cochonnet', done: false };
  // Marcel joue d'abord ses trois boules
  for (let i = 0; i < 3; i++) game.him.push({ x: goal + rand(-.22, .22) * (1 - Math.min(.6, s.petW * .05)), y: rand(-.25, .25) });
  ov.classList.remove('hidden');
  ov.innerHTML = `<div class="li-h"><b>Pétanque contre Marcel</b><span class="li-s">Boule 1/3</span><button type="button" class="li-x">Quitter</button></div><canvas width="640" height="220"></canvas><div class="li-b"><button type="button" class="li-go">Lancer</button></div><div class="li-f">Appuie sur <b>Lancer</b> (ou Espace) quand le curseur passe sur le cochonnet doré. La boule la plus proche gagne la mène.</div>`;
  ov.querySelector('.li-x').onclick = endPet; ov.querySelector('.li-go').onclick = throwBall;
}
function throwBall() {
  if (!game || game.done) return;
  game.me.push({ x: game.m + rand(-.03, .03), y: rand(-.2, .2) });
  ov.querySelector('.li-s').textContent = 'Boule ' + Math.min(3, game.me.length + 1) + '/3';
  if (game.me.length >= 3) finishPet();
}
function finishPet() {
  const g = game, d = b => Math.hypot(b.x - g.goal, b.y * .25), bestHim = Math.min(...g.him.map(d)), bestMe = Math.min(...g.me.map(d));
  const win = bestMe < bestHim, pts = win ? g.me.filter(b => d(b) < bestHim).length : g.him.filter(b => d(b) < bestMe).length;
  g.done = true; const s = st();
  if (win) { s.petW++; s.pet = Math.max(s.pet, pts); addMoney(80 + pts * 20, 'Pétanque gagnée'); g.msg = 'Gagné ' + pts + ' point' + (pts > 1 ? 's' : '') + ' ! +' + (80 + pts * 20) + ' CHF. Marcel : « Tu as pointé comme un Vaudois ! »'; }
  else g.msg = 'Perdu ' + pts + ' point' + (pts > 1 ? 's' : '') + '. Marcel : « Reviens quand tu veux, petit. »';
  ov.querySelector('.li-b').innerHTML = '<button type="button" class="li-again">Rejouer</button> <button type="button" class="li-x2">Fermer</button>';
  ov.querySelector('.li-again').onclick = startPet; ov.querySelector('.li-x2').onclick = endPet;
}
function endPet() { game = null; ov.classList.add('hidden'); ov.innerHTML = ''; }
function petDraw(dt) {
  if (!game) return; const cv = ov.querySelector('canvas'); if (!cv) return; const c = cv.getContext('2d'), W = 640, H = 220;
  if (!game.done) { game.m += game.dir * dt * (.7 + st().petW * .03); if (game.m > 1) { game.m = 1; game.dir = -1; } if (game.m < 0) { game.m = 0; game.dir = 1; } }
  c.fillStyle = '#c8b48a'; c.fillRect(0, 0, W, H); c.fillStyle = '#b8a47a'; for (let i = 0; i < 90; i++) c.fillRect((i * 97) % W, (i * 53) % H, 3, 3);
  c.strokeStyle = '#6b4a2a'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6);
  const X = v => 30 + v * (W - 60), Y = v => H / 2 + v * 160;
  c.fillStyle = '#d8a21a'; c.beginPath(); c.arc(X(game.goal), Y(0), 6, 0, 7); c.fill();
  const ball = (b, col) => { c.fillStyle = col; c.beginPath(); c.arc(X(b.x), Y(b.y), 11, 0, 7); c.fill(); c.strokeStyle = '#0006'; c.lineWidth = 2; c.stroke(); };
  game.him.forEach(b => ball(b, '#5a6070')); game.me.forEach(b => ball(b, '#d8dde4'));
  if (!game.done) { c.fillStyle = '#ff4a4a'; c.fillRect(X(game.m) - 2, 10, 4, H - 20); }
  c.fillStyle = '#1a1a1a'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.fillText(game.msg, W / 2, 26);
  c.font = '13px sans-serif'; c.textAlign = 'left'; c.fillStyle = '#3a3d42'; c.fillText('● Marcel', 16, H - 14); c.fillStyle = '#f4f6f8'; c.fillText('● Toi', 96, H - 14);
}

// ------------------------------------------------------------------ 7. échecs géants (Riponne)
function buildChess() {
  const sp = place(PL.riponne, 5, 20); if (!sp) return;
  const g = group(sp);
  const tex = ctex(64, 64, c => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#2a2a2a' : '#e9e2d0'; c.fillRect(i * 8, j * 8, 8, 8); } }); tex.magFilter = THREE.NearestFilter;
  const b = add(g, new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshStandardMaterial({ map: tex, roughness: .8 })), 0, .03, 0); b.rotation.x = -Math.PI / 2;
  const W = std(0xf1ece0, { r: .5 }), K = std(0x1a1a1a, { r: .5 }), pieces = [];
  const shape = k => k === 0 ? new THREE.CylinderGeometry(.14, .2, .45, 10).translate(0, .22, 0) : k === 1 ? new THREE.CylinderGeometry(.12, .24, .75, 10).translate(0, .37, 0) : new THREE.ConeGeometry(.22, .95, 10).translate(0, .47, 0);
  for (let i = 0; i < 8; i++) for (const [row, mat] of [[0, W], [1, W], [6, K], [7, K]]) { if (Math.random() < .3) continue; const m = add(g, new THREE.Mesh(shape(row === 1 || row === 6 ? 0 : (i % 3) + 1 > 2 ? 2 : 1), mat), -2.625 + i * .75, .03, -2.625 + row * .75); pieces.push(m); }
  standing(g, 'retraite', -3.8, 0, Math.PI / 2, 'idle', { when: 'day', name: 'Jean-Daniel' });
  standing(g, 'etudiant', 3.8, 0, -Math.PI / 2, 'idle', { when: 'day' });
  for (let i = 0; i < 3; i++) standing(g, pick(CLIENTS), rand(-2, 2), 3.9 + rand(0, .6), Math.PI, 'idle', { when: 'day' });
  venue({ id: 'chess', name: 'Échecs géants', col: '#e9e2d0', g, x: sp.x, z: sp.z, r: 0, pieces, mt: 5 });
}

// ------------------------------------------------------------------ 8. cercle de danse (Saint-François)
function buildBreak() {
  const sp = place(PL.stf, 4.5, 18); if (!sp) return;
  const g = group(sp);
  const mat = add(g, new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), std(0x2a2d33, { r: .4 })), 0, .03, 0); mat.rotation.x = -Math.PI / 2;
  add(g, new THREE.Mesh(new THREE.BoxGeometry(.6, .4, .3), std(0x111111)), 2.4, .2, 0);
  const star = standing(g, 'danseur', 0, 0, 0, 'spin', { when: 'day' }); star.name = 'B-Boy Léman';
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + .2; if (Math.cos(a) > .9) continue; standing(g, pick(['touriste', 'etudiant', 'skateur', 'rappeur', 'mamie', 'sportive']), Math.cos(a) * 3, Math.sin(a) * 3, Math.atan2(-Math.cos(a), -Math.sin(a)) - g.rotation.y, 'clap', { when: 'day' }); }
  venue({ static: true, id: 'break', name: 'Cercle de danse', col: '#3ab0ff', g, x: sp.x, z: sp.z, r: 3.6, star, label: () => day() ? 'Donner 5 CHF à B-Boy Léman' : 'Les danseurs reviennent demain', fn: () => { if (!day()) return; buy(5, 'Pourboire danseur', () => { const s = supState(); if (s.align === 'hero') s.karma = Math.min(100, s.karma + 2); star.boost = 3; addStyle(40, 'Généreux'); say('danseur', 'B-Boy Léman', 'Merci ! Celle-là, c’est pour toi : coupole, freeze, et… le salut du Léman !'); }); } });
}

// ------------------------------------------------------------------ interactions
function buy(price, why, fn) { if (S.money < price) { A.toast('Pas assez d’argent', true); return; } addMoney(-price, why); fn(); }
function say(arch, name, txt) { A.say([{ who: name + ' · ' + P[arch].lab, col: '#' + P[arch].col.toString(16).padStart(6, '0'), txt }]); }
function talk(n) {
  const s = st(), sup = supState(), d = P[n.arch], col = '#' + d.col.toString(16).padStart(6, '0'), who = n.name + ' · ' + d.lab;
  n.talking = 3.5;
  const key = n.arch + ':' + n.name, first = !s.met.includes(key);
  if (first) { s.met.push(key); if (s.met.length > 80) s.met.shift(); }
  const lines = [];
  if (first && Math.random() < .5) lines.push({ who, col, txt: sup.align === 'hero' ? pick(HERO_LINES) : pick(VILLAIN_LINES) });
  lines.push({ who, col, txt: pick(d.lines) });
  if (first && d.gift && !n.gave) {
    n.gave = true; const gf = d.gift; lines.push({ who, col, txt: gf.txt });
    if (gf.cash) addMoney(gf.cash, 'Cadeau de ' + n.name); if (gf.hp) S.hp = Math.min(100, S.hp + gf.hp); if (gf.karma && sup.align === 'hero') sup.karma = Math.min(100, sup.karma + gf.karma); if (gf.style) addStyle(gf.style, 'Figure avec ' + n.name);
  }
  A.say(lines);
}

// ------------------------------------------------------------------ animations maison
function pose(n, dt, vis) {
  const h = n.hm; let a = n.anim;
  if (n.talking > 0) { n.talking -= dt; a = n.anim === 'sit' ? 'sit' : 'talk'; }
  if (a === 'dance' || a === 'dj' || a === 'spin' || a === 'clap') {
    animate(h, 'idle', dt);
    const t = n.t * (a === 'dance' ? 4.2 : 3) + (n.dph || 0), club = venues.find(v => v.id === 'club'), bo = (club && club.boost > 0) || n.boost > 0 ? 1.5 : 1;
    if (a === 'dance') { h.L.sh.rotation.x = -1.6 - Math.sin(t) * .9 * bo; h.R.sh.rotation.x = -1.6 + Math.sin(t) * .9 * bo; h.L.el.rotation.x = -.6; h.R.el.rotation.x = -.6; h.root.position.y = .98 + Math.abs(Math.sin(t)) * .08 * bo; h.torso.rotation.x = Math.sin(t * .5) * .12; h.L.kn.rotation.x = Math.max(0, Math.sin(t)) * .5; h.R.kn.rotation.x = Math.max(0, -Math.sin(t)) * .5; h.g.rotation.y = n.ry + Math.sin(t * .25) * .5; }
    if (a === 'dj') { h.L.sh.rotation.x = -.9; h.R.sh.rotation.x = -.9 + Math.sin(t * 2) * .3; h.L.el.rotation.x = -.8; h.R.el.rotation.x = -.8; h.head.rotation.x = Math.sin(t * 2.6) * .15; h.root.position.y = .98 + Math.abs(Math.sin(t * 1.3)) * .03; }
    if (a === 'clap') { const c = Math.sin(t * 3.4) > 0 ? .35 : .15; h.L.sh.rotation.x = -1.1; h.R.sh.rotation.x = -1.1; h.L.sh.rotation.z = c; h.R.sh.rotation.z = -c; h.L.el.rotation.x = -.7; h.R.el.rotation.x = -.7; h.root.position.y = .98 + Math.abs(Math.sin(t * 1.7)) * .03; }
    if (a === 'spin') { const sp = n.boost > 0 ? 9 : 5; h.g.rotation.y += dt * sp; h.root.position.y = .98 + Math.abs(Math.sin(t * 1.2)) * .12; h.L.sh.rotation.x = -2.6; h.R.sh.rotation.x = -.4; h.L.hip.rotation.x = -.9 + Math.sin(t * 2) * .4; h.R.hip.rotation.x = .3; h.L.kn.rotation.x = .9; }
    return;
  }
  if (n.thrower && n.throwA > 0) { n.throwA -= dt; animate(h, 'idle', dt); h.R.sh.rotation.x = -1.8 + (.6 - n.throwA) * 3; h.torso.rotation.x = .25; h.L.kn.rotation.x = .5; return; }
  if (n.path) { // serveur qui fait sa tournée
    const tg = n.path[n.pi], dx = tg.x - n.x, dz = tg.z - n.z, d = Math.hypot(dx, dz);
    if (n.pause > 0) { n.pause -= dt; animate(h, 'talk', dt); return; }
    if (d < .25) { n.pi = (n.pi + 1) % n.path.length; n.pause = rand(.8, 2.4); }
    else { const v = Math.min(d, dt * 1.25); n.x += dx / d * v; n.z += dz / d * v; n.y = tg.y; h.g.position.set(n.x, n.y, n.z); h.g.rotation.y = Math.atan2(dx, dz); animate(h, 'walk', dt); }
    return;
  }
  animate(h, a === 'idle' && Math.sin(n.t * .4) > .75 ? 'talk' : a, dt);
  if (n.talkHead && a === 'sit') h.head.rotation.y = Math.sin(n.t * .9) * .4;
}

// ------------------------------------------------------------------ init et boucle
export function initLieux(api) {
  A = api; st();
  ov = document.createElement('div'); ov.id = 'lieux'; ov.className = 'hidden'; document.body.appendChild(ov);
  ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'click'].forEach(ev => ov.addEventListener(ev, e => e.stopPropagation()));
  addEventListener('keydown', e => { if (!game) return; e.stopPropagation(); e.preventDefault(); if (e.code === 'Escape') endPet(); else if ((e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') && !e.repeat) { game.done ? startPet() : throwBall(); } }, true);
  try {
    for (const k in LIFE_DBG.inst) for (const q of LIFE_DBG.inst[k].list) busy.push({ x: q.x, z: q.z, r: 1.5 });
    for (const q of LIFE_DBG.people) busy.push({ x: q.x, z: q.z, r: 1.5 });
    for (const q of PROF_DBG.trees) busy.push({ x: q.x, z: q.z, r: 1.5 });
    for (const f of PROF_DBG.fountains) busy.push({ x: f.g.position.x, z: f.g.position.z, r: 4 });
    if (PROF_DBG.pitch) busy.push({ x: PROF_DBG.pitch.g.position.x, z: PROF_DBG.pitch.g.position.z, r: 22 });
    for (const s of ARC_DBG.spots || []) if (s.w) busy.push({ x: s.w.x, z: s.w.z, r: 4 });
    for (const p of AR_DBG.pads || []) busy.push({ x: p.x, z: p.z, r: p.label && /ar[eè]ne/i.test(p.label()) ? 24 : 5 });
    const giv = [['flon', -18, -12], ['riponne', 22, -16], ['riponne', -40, 34], ['cath', 26, -20], ['cath', 12, 26]];
    for (const [k, dx, dz] of giv) busy.push({ x: PL[k].x + dx, z: PL[k].z + dz, r: 4 });
    for (const k in PL) busy.push({ x: PL[k].x, z: PL[k].z, r: 6 });
    for (const f of [buildBar, buildClub, buildTruck, buildGlacier, buildBrasserie, buildPetanque, buildChess, buildBreak]) { try { f(); } catch (e) { console.warn('lieu', f.name, e); } }
  } catch (e) { console.warn('lieux', e); }
  ready = true;
}
let promptN = null;
export function lieuxTick(dt) {
  if (!ready || !A) return;
  const p = A.pl, inside = A.inside(), nt = night(), dy = day();
  // lumières des lieux selon l'heure
  for (const v of venues) {
    if (v.cd > 0) v.cd -= dt; if (v.boost > 0) v.boost -= dt;
    const d = Math.hypot(p.x - v.x, p.z - v.z); if (d > 120) continue;
    if (v.light) v.light.intensity = nt || ENV.hour < 7 || ENV.hour > 18.5 ? 9 : 0;
    if (v.spots) { const t = performance.now() * .001, on = nt ? 1 : 0; v.spots.forEach((l, i) => { l.intensity = on * (40 + Math.sin(t * 5 + i * 2) * 25) * (v.boost > 0 ? 1.6 : 1); l.target.position.set(Math.sin(t * 1.3 + i * 2) * 3.5, 0, Math.cos(t * 1.1 + i) * 2.5); }); v.beams.forEach((m, i) => { m.visible = !!on; m.rotation.x = Math.cos(t * 1.1 + i) * .35; m.rotation.z = -Math.sin(t * 1.3 + i * 2) * .45; }); v.scr.material.color.setHSL((t * .08) % 1, .6, nt ? .75 : .45); }
    if (v.id === 'pet') petTick(v, dt);
    if (v.pieces && dy) { v.mt -= dt; if (v.mt <= 0) { v.mt = rand(6, 12); const m = v.pieces[Math.random() * v.pieces.length | 0]; m.position.x = Math.max(-2.625, Math.min(2.625, m.position.x + (Math.random() < .5 ? -.75 : .75))); m.position.z = Math.max(-2.625, Math.min(2.625, m.position.z + (Math.random() < .5 ? -.75 : .75))); } }
  }
  const tb = performance.now() * .002; for (let i = 0; i < bulbs.length; i++) bulbs[i].visible = (nt || ENV.hour > 18 || ENV.hour < 7) && (Math.sin(tb + i * .7) > -.95);
  // PNJ : visibles selon l'heure et la distance, animés de près
  let best = null, bd = 2.4;
  for (const n of npcs) {
    const d = Math.hypot(p.x - n.x, p.z - n.z), shown = n.when === 'all' || (n.when === 'night' ? nt : dy);
    const vis = shown && d < 80 && !inside; n.hm.g.visible = vis; if (!vis) continue;
    n.t += dt; if (n.boost > 0) n.boost -= dt;
    if (d < 55) pose(n, dt, vis);
    if (d < bd && !n.path) { bd = d; best = n; }
    if (d < 3 && n.anim !== 'sit' && !n.path && n.anim !== 'spin' && n.anim !== 'dance') n.hm.g.rotation.y += (Math.atan2(p.x - n.x, p.z - n.z) - n.hm.g.rotation.y) * Math.min(1, dt * 2);
  }
  petDraw(dt);
  if (game || p.car || inside || A.busyUI()) return;
  // invite : le lieu (comptoir) passe avant les PNJ
  for (const v of venues) if (v.fn && Math.hypot(p.x - v.x, p.z - v.z) < v.r + .6) { A.prompt('<b>E</b> ' + v.label(), () => v.fn(v)); return; }
  if (best) A.prompt('<b>E</b> Parler à ' + best.name + ' (' + P[best.arch].lab + ')', () => talk(best));
  void promptN;
}
export function lieuxMini(dot) { for (const v of venues) dot(v.x, v.z, v.col, 3.2); }
export function lieuxPanel() {
  const s = st();
  return `<h4 class="emp-sub">Lieux animés</h4><p style="color:var(--muted);margin:2px 0 6px">${venues.map(v => v.name).join(' · ')}. Pétanque : ${s.petW} victoire${s.petW > 1 ? 's' : ''} (meilleure mène ${s.pet} pts) · verres au Grand Pont : ${s.drinks} · danses : ${s.dances} · habitants rencontrés : ${s.met.length}.</p>`;
}
export const lieuxBusy = () => !!game;
export const LIEUX_DBG = { venues, npcs, busy, startPet, throwBall, talk, get game() { return game; }, st };
