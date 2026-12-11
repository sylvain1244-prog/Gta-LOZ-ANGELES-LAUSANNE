// Chroniques du Léman : 4 aventures à étapes (personnages, dialogues à choix, combats, objets à trouver),
// puis l'Acte V « La Dernière Nuit » et la vraie fin du jeu (bataille avec les 3 héros alliés,
// l'Architecte de l'Éclipse, épilogue selon ton camp, générique). Et le Codex de l'univers.
// État dans S.sup.chron { active, step, done: [], fin: false, choice: {} }.
import { THREE, scene, clamp, rand } from './core.js';
import { groundAt } from './world.js';
import { S, addMoney } from './game.js';
import { PL } from './mission.js';
import { HOSTILES, makeHostile, removeHostile } from './weapons.js';
import { makeHuman, animate } from './human.js';
import { supState, codeName, damageHostile, emit, ring } from './powers.js';
import { storyState } from './story.js';
import { BOSSES, startBoss, bossActive } from './boss.js';
import { addStyle } from './activities.js';

let A = null, ready = false, hudEl = null, finEl = null;
const GOLD = '#ffd36a';
const st = () => { const s = supState(); if (!s.chron) s.chron = { active: null, step: 0, done: [], fin: false, choice: {} }; return s.chron; };
const hero = () => supState().align === 'hero';
const karma = v => { const s = supState(); s.karma = clamp(s.karma + v, -100, 100); };

// ================================================================== les aventures
const Q = [
  { id: 'violon', name: 'Chronique I · Le Violon du Grand-Pont', need: 0, col: '#f2b36a',
    giver: { at: 'flon', dx: -18, dz: -12, name: 'Lina, violoniste de rue', col: 0xc2683a, look: { skin: 1, hair: 1, hairCol: 2, outfit: 5 } },
    steps: [
      { t: 'npc', lines: [
        'Hé, toi, le masqué ! Tu es bien celui qui a arrêté la camionnette hier, non ?',
        'Ce soir, trois hommes en gris ont arraché l’étui du vieux Bernasconi, le luthier du Flon. Il pleurait sur le trottoir.',
        'Dans cet étui, il n’y a pas qu’un violon. Il gardait un éclat violet, tombé du ciel la nuit de l’Orage. Il disait qu’il chantait tout seul.',
        'Ils sont partis vers Saint-François. Je t’en supplie, rattrape-les.'] },
      { t: 'fight', at: 'stf', dx: -24, dz: 22, n: 4, hp: 130, foe: 'Homme en gris', obj: 'Rattrape les hommes en gris près de Saint-François' },
      { t: 'collect', at: 'stf', dx: -26, dz: 26, n: 1, label: 'l’étui du luthier', obj: 'Récupère l’étui tombé pendant la bagarre' },
      { t: 'mini', game: 'rythme', obj: 'Joue la mélodie de Lina pour vérifier le violon' }, // v54 mini-jeu
      { t: 'npc', at: 'flon', dx: -18, dz: -12, who: 'giver', obj: 'Rapporte l’étui à Lina, au Flon', lines: [
        'Tu l’as ! Écoute… l’éclat vibre encore. Le vieux Bernasconi dit qu’il répond aux Jetons du Léman.',
        'Il veut l’apporter à la Cathédrale pour le mettre à l’abri. Mais ces hommes en gris paieraient une fortune pour l’avoir.'],
        choice: [
          { txt: 'Rendre l’étui au luthier (héros : +karma, +800 CHF)', key: 'rendu', fn: () => { karma(8); addMoney(800, 'Chronique : le violon rendu'); } },
          { txt: 'Garder l’éclat et le revendre (vilain : +2 000 CHF)', key: 'vendu', fn: () => { karma(-8); addMoney(2000, 'Chronique : éclat revendu'); } }] },
    ],
    end: 'Le soir même, on entend un violon sur le Grand-Pont. La musique sonne un peu… électrique.' },

  { id: 'taupe', name: 'Chronique II · La Taupe de la Garde', need: 1, col: '#7ac8f0',
    giver: { at: 'riponne', dx: 22, dz: -16, name: 'Inspectrice Morel, Garde Lémanique', col: 0x1d3a6a, look: { skin: 0, hair: 2, hairCol: 0, outfit: 1 } },
    steps: [
      { t: 'npc', lines: [
        'Pas un geste brusque, le masqué. Je ne suis pas là pour toi… pas ce soir.',
        'Chaque fois que la Garde prépare une descente chez le Roi de Cendre, ses hommes ont déjà filé. Quelqu’un chez nous les prévient.',
        'Le traître laisse ses messages dans trois boîtes aux lettres mortes. Une sur un toit. Trouve-les avant l’aube.'] },
      { t: 'collect', at: 'riponne', dx: -30, dz: 20, n: 3, spread: [[0, 0, 0], [40, -36, 0], [-18, -60, 24]], label: 'une enveloppe scellée', obj: 'Trouve les 3 boîtes aux lettres mortes (une est sur un toit)' },
      { t: 'mini', game: 'chiffre', obj: 'Déchiffre le mot de passe des enveloppes' }, // v54 mini-jeu
      { t: 'npc', at: 'cath', dx: -22, dz: 18, name: '« Le Comptable »', col: 0x4a4a4a, look: { skin: 2, hair: 0, hairCol: 1, outfit: 2 }, obj: 'Les enveloppes mènent à un homme près de la Cathédrale', lines: [
        'Tu as lu mes enveloppes ? Dommage. Tu sais, je ne travaille pas vraiment pour le Roi de Cendre.',
        'Je travaille pour celui qui a construit l’Orage. On l’appelle l’Architecte. Et toi, tu n’es qu’une de ses expériences ratées.',
        'Messieurs, occupez-vous de lui.'] },
      { t: 'fight', at: 'cath', dx: -22, dz: 18, n: 3, hp: 180, foe: 'Garde du Comptable', obj: 'Neutralise les gardes du Comptable' },
      { t: 'npc', at: 'riponne', dx: 22, dz: -16, who: 'giver', obj: 'Fais ton rapport à l’inspectrice Morel', lines: [
        'L’Architecte… Ce nom revient dans de vieux rapports de l’Institut Lémanique des Hautes Énergies. Un projet fermé il y a dix ans.',
        'Si l’Orage n’était pas un accident, alors tes pouvoirs non plus. Fais attention à toi.'],
        choice: [
          { txt: 'Livrer le Comptable à la Garde (héros : +karma, +1 200 CHF)', key: 'livre', fn: () => { karma(10); addMoney(1200, 'Chronique : taupe démasquée'); } },
          { txt: 'Le faire chanter pour ton compte (vilain : +2 500 CHF)', key: 'chantage', fn: () => { karma(-10); addMoney(2500, 'Chronique : chantage'); } }] },
    ],
    end: 'Le nom de l’Architecte est désormais dans ton Codex. Quelqu’un, quelque part, a vu ton visage.' },

  { id: 'foot', name: 'Chronique III · Les Enfants du Foudre FC', need: 2, col: '#6fd08c',
    giver: { at: 'riponne', dx: -40, dz: 34, name: 'Coach Samir', col: 0x1d2f7a, look: { skin: 3, hair: 0, hairCol: 0, outfit: 6 } },
    steps: [
      { t: 'npc', lines: [
        'Tu tombes bien ! Le ballon des petits s’est mis à briller en plein match, violet comme l’Orage.',
        'Puis des ombres sont sorties du sol. Des silhouettes qui nous ressemblaient… Les enfants se sont cachés partout dans le quartier.',
        'Trouve-les, rassure-les. Moi je garde le ballon, il me brûle presque les mains.'] },
      { t: 'collect', at: 'riponne', dx: -10, dz: 10, n: 3, spread: [[0, 0, 0], [-46, 30, 0], [30, 50, 0]], label: 'un enfant caché', kid: true, obj: 'Retrouve les 3 enfants cachés' },
      { t: 'mini', game: 'penalty', obj: 'Séance de tirs au but avec les gamins' }, // v54 mini-jeu
      { t: 'fight', at: 'riponne', dx: -40, dz: 34, n: 5, hp: 120, foe: 'Reflet', shadow: true, obj: 'Les Reflets attaquent le terrain : défends le Foudre FC' },
      { t: 'npc', at: 'riponne', dx: -40, dz: 34, who: 'giver', obj: 'Retourne voir le coach Samir', lines: [
        'Ils sont partis… Regarde le ballon : il est redevenu normal. L’éclat qui était dedans s’est éteint.',
        'Les gamins ont déjà fait un dessin de toi. Tiens, et prends ça : c’est tout ce que le club peut t’offrir.'],
        choice: [
          { txt: 'Accepter le maillot du club (+1 point de pouvoir, +1 500 CHF)', key: 'maillot', fn: () => { const s = supState(); s.tokens = (s.tokens || 0) + 1; addMoney(1500, 'Chronique : Foudre FC'); karma(hero() ? 6 : 0); } },
          { txt: 'Garder l’éclat éteint pour l’étudier (+1 point de pouvoir)', key: 'eclat', fn: () => { const s = supState(); s.tokens = (s.tokens || 0) + 1; } }] },
    ],
    end: 'Au prochain match, le Foudre FC porte un éclair sur le maillot. En ton honneur.' },

  { id: 'carnet', name: 'Chronique IV · Le Carnet de l’Architecte', need: 3, col: '#d08cff',
    giver: { at: 'cath', dx: 26, dz: -20, name: 'Prof. Valérie Rochat', col: 0xe8e2d4, look: { skin: 0, hair: 1, hairCol: 3, outfit: 4 } },
    steps: [
      { t: 'npc', lines: [
        'Vous êtes celui que la presse appelle « ' + '%NAME%' + ' » ? Alors vous devez savoir la vérité.',
        'J’ai travaillé dix ans à l’Institut Lémanique des Hautes Énergies. Notre directeur, le Dr Aurèle Vasseur, voulait capter la foudre du Léman.',
        'La nuit de l’Orage, ce n’était pas un accident. C’était son premier essai. Il se fait appeler l’Architecte maintenant.',
        'Il a installé un relais sur les toits pour piloter la Faille. Il faut le couper. Vous savez voler, n’est-ce pas ?'] },
      { t: 'goto', at: 'cath', dx: -30, dz: -30, air: 34, r: 5, obj: 'Vole jusqu’au relais de l’Architecte, au-dessus des toits', lines: ['Le relais grésille sous tes doigts. Une alarme hurle : des gardes arrivent !'] },
      { t: 'mini', game: 'relais', obj: 'Capte le message du relais avant l’arrivée des gardes' }, // v54 mini-jeu
      { t: 'fight', at: 'cath', dx: -30, dz: -30, n: 4, hp: 200, foe: 'Garde de l’Institut', obj: 'Repousse les gardes de l’Institut' },
      { t: 'collect', at: 'cath', dx: -30, dz: -30, n: 3, spread: [[6, 4, 0], [-30, 24, 0], [20, -26, 18]], label: 'une page du carnet', obj: 'Ramasse les 3 pages du carnet de l’Architecte (une flotte en hauteur)' },
      { t: 'npc', at: 'cath', dx: 26, dz: -20, who: 'giver', obj: 'Apporte les pages à la professeure Rochat', lines: [
        'Mon Dieu… Regardez ce schéma. Les six Jetons, la flèche de la Cathédrale, la Faille…',
        'Il ne veut pas seulement ouvrir la Faille. Il veut la rabattre sur toute la ville, et faire de chaque Lausannois un de ses Reflets.',
        'Quand le Roi de Cendre tombera, Vasseur sortira de l’ombre. Ce sera la dernière nuit. Préparez-vous.'],
        choice: [
          { txt: 'Lui confier le carnet (+2 000 CHF, elle prévient les autres héros)', key: 'confie', fn: () => { karma(6); addMoney(2000, 'Chronique : carnet confié'); } },
          { txt: 'Garder le carnet (+1 point de pouvoir, tu connais ses plans)', key: 'garde', fn: () => { const s = supState(); s.tokens = (s.tokens || 0) + 1; karma(-4); } }] },
    ],
    end: 'Le Codex s’enrichit : l’Architecte a un visage, un nom et un plan.' },
];
// ------------------------------------------------------------------ Acte V
const FIN = { id: 'finale', name: 'Acte V · La Dernière Nuit', col: '#ff6a8a',
  giver: { at: 'cath', dx: 12, dz: 26, name: 'Éclipse de Sauvabelin', col: 0xc06bff, look: { skin: 4, hair: 3, hairCol: 0, outfit: 0 }, cape: 0x3a0b5a },
  steps: [
    { t: 'npc', lines: [
      'Tu as vaincu le Roi de Cendre. Regarde le ciel au-dessus de la flèche : il se fend.',
      'Le Dr Vasseur, l’Architecte, rabat la Faille sur la ville. Trois ancrages violets la tiennent ouverte : au Flon, à Saint-François et à la Riponne.',
      'L’Aiguille d’Or et Borée nous rejoignent. Cette nuit, peu importe qui tu es : Lausanne a besoin de toi.'] },
    { t: 'fight', at: 'flon', dx: 10, dz: 16, n: 5, hp: 170, foe: 'Reflet', shadow: true, anchor: true, allies: true, obj: 'Brise l’ancrage du Flon (bats ses Reflets)' },
    { t: 'fight', at: 'stf', dx: 14, dz: -12, n: 6, hp: 190, foe: 'Reflet', shadow: true, anchor: true, allies: true, obj: 'Brise l’ancrage de Saint-François' },
    { t: 'fight', at: 'riponne', dx: 6, dz: -20, n: 7, hp: 210, foe: 'Reflet', shadow: true, anchor: true, allies: true, obj: 'Brise l’ancrage de la Riponne' },
    { t: 'boss', at: 'cath', dx: 0, dz: 18, allies: true, obj: 'Affronte l’Architecte de l’Éclipse sur le parvis de la Cathédrale' },
  ] };
BOSSES.push({ id: 'architecte', name: 'L’Architecte de l’Éclipse', title: 'Dr Aurèle Vasseur', hp: 4200, col: 0xb46cff, cape: 0x1a0830, outfit: 4, scale: 1.7, fly: true, alt: 8, speed: 8, attacks: ['bolt', 'summon', 'blink', 'dive', 'slam', 'bolt'],
  intro: 'J’ai fendu le ciel pour faire de cette ville une œuvre parfaite. Tu n’es qu’une étincelle de mon Orage. Une étincelle, ça s’éteint.',
  win: 'L’Architecte s’effondre. Au-dessus de la Cathédrale, la Faille se referme dans un dernier éclair violet.' });
const ARCH = BOSSES.length - 1;

// ================================================================== moteur d'aventure
let giverNpcs = [], cur = null; // cur = { q, step, objs: {...} }
const ALLY = [{ name: 'L’Aiguille d’Or', col: 0xf1d9a0, cape: 0xd9a21a, outfit: 3 }, { name: 'Borée du Léman', col: 0x67d8ff, cape: 0x1d5fae, outfit: 1 }, { name: 'Éclipse de Sauvabelin', col: 0xc06bff, cape: 0x3a0b5a, outfit: 0 }];
const pos = (at, dx = 0, dz = 0, air = 0) => { const b = PL[at]; const q = A.snapToWalk(b.x + dx, b.z + dz); const y = groundAt(q.x, q.z, (q.y ?? 0) + 2); return { x: q.x, y: y + air, z: q.z, g: y }; };
function mkNpc(p, def) {
  const hm = makeHuman({ skin: 0, hair: 0, hairCol: 0, beard: 0, build: 1, outfit: 0, shoes: 0, watch: false, chain: false, ...def.look });
  hm.g.position.set(p.x, p.g ?? p.y, p.z); scene.add(hm.g);
  if (def.cape) { const cg = new THREE.PlaneGeometry(.7, 1.3, 1, 4); cg.translate(0, -.62, 0); const c = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: def.cape, side: THREE.DoubleSide })); c.position.set(0, .6, -.16); hm.torso.add(c); }
  // marqueur « ! » au-dessus de la tête
  const tag = new THREE.Mesh(new THREE.OctahedronGeometry(.22), new THREE.MeshBasicMaterial({ color: GOLD, toneMapped: false })); tag.position.y = 2.45; tag.scale.y = 1.6; hm.g.add(tag);
  return { hm, x: p.x, y: p.g ?? p.y, z: p.z, tag, t: rand(0, 5) };
}
function dropNpc(n) { if (n) scene.remove(n.hm.g); }
// balise lumineuse de l'objectif
let beacon = null;
function setBeacon(p, col) {
  if (!beacon) { beacon = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 80, 10, 1, true).translate(0, 40, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); scene.add(beacon); }
  beacon.visible = !!p; if (p) { beacon.position.set(p.x, p.g ?? p.y - 1, p.z); beacon.material.color.set(col || '#9fe3ff'); }
}
function questById(id) { return id === 'finale' ? FIN : Q.find(q => q.id === id); }
function available() {
  const c = st(), s = storyState();
  if (c.active) return [];
  const out = Q.filter(q => !c.done.includes(q.id) && (s.done || s.act >= q.need));
  if (s.done && !c.fin && !(s.bossBeat < 4)) out.push(FIN);
  return out;
}
function syncGivers() {
  const av = available().map(q => q.id), have = giverNpcs.map(g => g.q.id);
  for (const g of giverNpcs.filter(g => !av.includes(g.q.id))) dropNpc(g.n);
  giverNpcs = giverNpcs.filter(g => av.includes(g.q.id));
  for (const id of av) if (!have.includes(id)) { const q = questById(id), p = pos(q.giver.at, q.giver.dx, q.giver.dz); giverNpcs.push({ q, n: mkNpc(p, q.giver), p }); }
}
function begin(q) {
  const c = st(); c.active = q.id; c.step = 0;
  for (const g of giverNpcs) dropNpc(g.n); giverNpcs = [];
  enterStep();
}
function fillName(t) { return t.replace('%NAME%', codeName()); }
function enterStep() {
  const c = st(), q = questById(c.active); clearStep();
  const S0 = q.steps[c.step];
  if (!S0) { cur = null; return finishQuest(); }
  cur = { q, s: S0, o: {} };
  const who = S0.who === 'giver' ? q.giver : S0;
  if (S0.t === 'npc') {
    const p = S0.at ? pos(S0.at, S0.dx, S0.dz) : pos(q.giver.at, q.giver.dx, q.giver.dz);
    cur.o.npc = mkNpc(p, { look: (who.look || q.giver.look), cape: who.cape || (S0.who === 'giver' ? q.giver.cape : undefined) }); cur.o.p = p; cur.o.name = who.name || q.giver.name; cur.o.col = '#' + (who.col ?? q.giver.col).toString(16).padStart(6, '0');
    // le premier dialogue démarre tout de suite (on vient de parler au donneur)
    if (c.step === 0) talk();
  } else if (S0.t === 'goto') {
    cur.o.p = pos(S0.at, S0.dx, S0.dz, S0.air || 0);
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), new THREE.MeshBasicMaterial({ color: q.col, wireframe: true, toneMapped: false })); orb.position.set(cur.o.p.x, cur.o.p.y + 1, cur.o.p.z); scene.add(orb); cur.o.orb = orb;
  } else if (S0.t === 'collect') {
    const base = pos(S0.at, S0.dx, S0.dz); cur.o.items = [];
    for (const sp of (S0.spread || [[0, 0, 0]])) {
      const p = pos(S0.at, S0.dx + sp[0], S0.dz + sp[1], sp[2]);
      let m;
      if (S0.kid) { const n = mkNpc(p, { look: { skin: rand(0, 6) | 0, hair: rand(0, 4) | 0, hairCol: rand(0, 5) | 0, outfit: rand(0, 8) | 0 } }); n.hm.g.scale.setScalar(.7); n.tag.material = n.tag.material.clone(); n.tag.material.color.set(q.col); m = n.hm.g; m.userData.n = n; }
      else { m = new THREE.Mesh(new THREE.OctahedronGeometry(.45), new THREE.MeshBasicMaterial({ color: q.col, toneMapped: false })); const h = new THREE.Mesh(new THREE.SphereGeometry(.9, 12, 8), new THREE.MeshBasicMaterial({ color: q.col, transparent: true, opacity: .2, depthWrite: false })); m.add(h); m.position.set(p.x, p.y + 1.2, p.z); scene.add(m); }
      cur.o.items.push({ m, p, got: false });
    }
    void base;
  } else if (S0.t === 'fight') {
    const p = pos(S0.at, S0.dx, S0.dz); cur.o.p = p; cur.o.foes = [];
    for (let i = 0; i < S0.n; i++) { const a = i / S0.n * 6.28, f = pos(S0.at, S0.dx + Math.cos(a) * 7, S0.dz + Math.sin(a) * 7); cur.o.foes.push(foe(f, S0)); }
    if (S0.anchor) { const g = new THREE.Mesh(new THREE.OctahedronGeometry(1.6), new THREE.MeshBasicMaterial({ color: 0xb46cff, wireframe: true, toneMapped: false })); g.position.set(p.x, p.g + 6, p.z); scene.add(g); const col = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, 120, 10, 1, true).translate(0, 60, 0), new THREE.MeshBasicMaterial({ color: 0xb46cff, transparent: true, opacity: .25, depthWrite: false, blending: THREE.AdditiveBlending })); col.position.set(p.x, p.g, p.z); scene.add(col); cur.o.anchor = [g, col]; }
  } else if (S0.t === 'boss') {
    const p = pos(S0.at, S0.dx, S0.dz); cur.o.p = p; cur.o.bossWait = 1.5;
  } else if (S0.t === 'mini') { // v54 : mini-jeu de l'histoire (js/minijeux.js), jamais bloquant
    const me = cur; setTimeout(() => { if (cur !== me) return; if (window.__MJ) window.__MJ.play(S0.game, { story: true }, () => { if (cur === me) next(); }); else next(); }, 500);
  }
  if (S0.allies) spawnAllies();
  setBeacon(stepTarget(), q.col);
  if (S0.obj) A.toast(q.name.split(' · ')[0] + ' : ' + S0.obj);
}
function foe(p, S0) {
  const look = S0.shadow ? { skin: 5, hair: 3, hairCol: 0, beard: 0, build: 2, outfit: 2, shoes: 0, watch: false, chain: false } : { skin: rand(0, 6) | 0, hair: 3, hairCol: 0, beard: rand(0, 2) | 0, build: 2, outfit: 2, shoes: 0, watch: false, chain: true };
  const h = makeHostile(p.x, p.g, p.z, S0.shadow ? 0xb46cff : 0x8a8f99, { gang: 'chron', hp: S0.hp, alert: false, look, onKill: () => addStyle(110, S0.foe + ' à terre') });
  if (S0.shadow) h.hm.g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (o.material.color) o.material.color.multiplyScalar(.15); if (o.material.emissive) { o.material.emissive.setHex(0x5a1aa8); o.material.emissiveIntensity = .7; } } });
  h.sp = 3.6; h.shooter = Math.random() < .35; return h;
}
function stepTarget() {
  if (!cur) return null; const o = cur.o, s = cur.s;
  if (s.t === 'collect') { const it = o.items.find(i => !i.got); return it ? it.p : null; }
  return o.p || null;
}
function clearStep() {
  if (!cur) return; const o = cur.o;
  if (o.npc) dropNpc(o.npc); if (o.orb) scene.remove(o.orb);
  if (o.items) for (const it of o.items) scene.remove(it.m);
  if (o.foes) for (const h of o.foes) { if (h.dead) setTimeout(() => removeHostile(h), 8000); else removeHostile(h); }
  if (o.anchor) o.anchor.forEach(m => scene.remove(m));
  cur = null;
}
function next() { const c = st(); c.step++; enterStep(); }
function talk() {
  const S0 = cur.s, o = cur.o, lines = S0.lines.map(t => ({ who: o.name, col: o.col, txt: fillName(t) }));
  if (S0.choice) lines.push({ who: codeName(), col: GOLD, txt: 'Alors, que fais-tu ?', choices: S0.choice.map(ch => ({ txt: ch.txt, fn: () => { st().choice[cur.q.id] = ch.key; ch.fn(); } })) });
  o.talking = true; A.say(lines, () => { o.talking = false; next(); });
}
function finishQuest() {
  const c = st(), q = questById(c.active); c.active = null; c.step = 0; setBeacon(null); dismissAllies();
  if (q === FIN) return ending();
  c.done.push(q.id); addStyle(500, 'Chronique terminée');
  A.say([{ who: q.name, col: q.col, txt: q.end }, { who: 'Chroniques du Léman', col: GOLD, txt: 'Chronique terminée (' + c.done.length + '/4). Une nouvelle page s’ajoute à ton Codex (EMPIRE).' }]);
}
// ------------------------------------------------------------------ alliés (Acte V)
let allies = [];
function spawnAllies() {
  if (allies.length) return; const p = A.pl;
  ALLY.forEach((d, i) => { const n = mkNpc({ x: p.x + Math.cos(i * 2.1) * 3, y: p.y, z: p.z + Math.sin(i * 2.1) * 3 }, { look: { skin: [1, 0, 4][i], hair: 3, hairCol: 0, outfit: d.outfit, build: 2 }, cape: d.cape }); n.tag.visible = false; n.hitT = rand(.3, .8); n.d = d; allies.push(n); ring(n.x, n.y + .1, n.z, 2, d.col, .5); });
  A.toast('L’Aiguille d’Or, Borée et Éclipse combattent à tes côtés !');
}
function dismissAllies() { for (const a of allies) { ring(a.x, a.y + .1, a.z, 2, a.d.col, .5); dropNpc(a); } allies = []; }
function alliesTick(dt) {
  const p = A.pl;
  allies.forEach((a, i) => {
    let tgt = null, bd = 28; for (const h of HOSTILES) if (!h.dead && h.hm.g.visible) { const d = Math.hypot(h.x - a.x, h.z - a.z); if (d < bd) { bd = d; tgt = h; } }
    const ang = i * 2.1 + performance.now() * .0003, hx = tgt ? tgt.x : p.x + Math.cos(ang) * 3, hz = tgt ? tgt.z : p.z + Math.sin(ang) * 3;
    const dx = hx - a.x, dz = hz - a.z, l = Math.hypot(dx, dz); let anim = 'idle';
    const far = Math.hypot(p.x - a.x, p.z - a.z) > 60; if (far) { a.x = p.x + Math.cos(ang) * 4; a.z = p.z + Math.sin(ang) * 4; }
    if (l > (tgt ? 6 : 1)) { const m = Math.min(l, 8.5 * dt); a.x += dx / l * m; a.z += dz / l * m; anim = 'run'; }
    a.y = groundAt(a.x, a.z, Math.max(a.y, p.y) + 2); a.hm.g.position.set(a.x, a.y, a.z); if (l > .1) a.hm.g.rotation.y = Math.atan2(dx, dz);
    if (tgt && l < 10) { anim = 'aim'; a.hitT -= dt; if (a.hitT <= 0) { a.hitT = .8; damageHostile(tgt, tgt.gang === 'boss' ? 45 : 40); for (let k = 0; k < 6; k++) { const t = k / 6; emit(a.x + (tgt.x - a.x) * t, a.y + 1.3 + (tgt.y - a.y) * t, a.z + (tgt.z - a.z) * t, 0, 0, 0, .3, a.d.col); } } }
    animate(a.hm, anim, dt);
  });
}
// ================================================================== la fin
function ending() {
  const c = st(); c.fin = true; const sp = supState(), sStory = storyState(), H = hero(), k = sp.karma;
  addMoney(10000, 'La Dernière Nuit'); sp.tokens = (sp.tokens || 0) + 2;
  const title = H ? (k >= 60 ? 'Protecteur du Léman' : 'Héros de Lausanne') : (k <= -60 ? 'Souverain de la Nuit' : 'Le Maître du Chaos');
  const epi = H ? [
    'Au matin, la brume se lève sur le Léman. Pour la première fois depuis l’Orage, le ciel au-dessus de la Cathédrale est simplement bleu.',
    'Le Dr Vasseur est remis à la Garde Lémanique. L’inspectrice Morel signe le procès-verbal sans quitter des yeux la silhouette masquée sur le toit d’en face.',
    'L’Aiguille d’Or veille sur les hauteurs, Borée sur les quais, Éclipse sur la forêt de Sauvabelin. Et sur le Grand-Pont, un violon joue pour ' + codeName() + '.',
    'Les Jetons du Léman se sont éteints. Mais les pouvoirs, eux, sont restés. La ville a désormais ses gardiens.'] : [
    'Au matin, la Faille est refermée, et c’est toi qui en tiens la clé. L’Architecte croupit dans une cave du Flon, à ta merci.',
    'Les familles du milieu viennent une à une baiser ta bague. Même la Garde Lémanique détourne le regard quand ' + codeName() + ' passe.',
    'Les trois autres héros ont combattu à tes côtés pour sauver la ville, puis sont repartis sans un mot. Ils savent qu’un jour, ils devront t’arrêter.',
    'Lausanne n’a pas été engloutie par l’Éclipse. Elle a simplement changé de souverain.'];
  const stats = [['Fortune', 'CHF ' + Math.round(S.money).toLocaleString('fr-CH')], ['Réputation', (k > 0 ? '+' : '') + k + ' · ' + title], ['Jetons du Léman', (sStory.jet || []).length + ' / 6'], ['Chroniques', c.done.length + ' / 4'], ['Ennemis neutralisés', sp.kills || 0], ['Vies sauvées', sp.saves || 0]];
  finEl.innerHTML = `<div class="fin-roll"><small>Épilogue</small><h1>${title}</h1><h2>${codeName()}</h2>${epi.map(t => `<p>${t}</p>`).join('')}
    <div class="fin-stats">${stats.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>
    <div class="fin-cred"><small>Mafia Hero Lausanne</small><p>Une saga en cinq actes et quatre chroniques</p><p>Avec L’Aiguille d’Or · Borée du Léman · Éclipse de Sauvabelin</p><p>Le Baron du Flon · la Vipère de Saint-François · le Corbeau de la Riponne · le Roi de Cendre · l’Architecte de l’Éclipse</p><p>Lina, l’inspectrice Morel, le coach Samir, la professeure Rochat et le Foudre FC</p><p>Créé par toi, avec Claude</p><h3>FIN</h3><p class="fin-r">+10 000 CHF · +2 points de pouvoir · la ville reste ouverte</p></div></div>
    <button type="button" class="fin-go">Continuer à jouer librement</button>`;
  finEl.classList.remove('hidden'); finEl.scrollTop = 0; finEl.querySelector('.fin-roll').style.animationPlayState = 'running';
  finEl.querySelector('.fin-go').onclick = e => { e.stopPropagation(); finEl.classList.add('hidden'); A.toast('Mafia Hero Lausanne : saga terminée. La ville est à toi.'); };
}
// ================================================================== boucle
function hud() {
  const c = st();
  if (!c.active || !cur) { hudEl.classList.add('hidden'); return; }
  const s = cur.s, q = cur.q; let txt = s.obj || ('Parle à ' + (cur.o.name || q.giver.name));
  if (s.t === 'collect') txt += ' (' + cur.o.items.filter(i => i.got).length + '/' + cur.o.items.length + ')';
  if (s.t === 'fight') txt += ' (' + cur.o.foes.filter(h => !h.dead).length + ' restant' + (cur.o.foes.filter(h => !h.dead).length > 1 ? 's' : '') + ')';
  const html = `<small style="color:${q.col}">${q.name}</small>${txt}`; if (hudEl._h !== html) { hudEl.innerHTML = html; hudEl._h = html; }
  hudEl.classList.remove('hidden');
}
function stepTick(dt) {
  const p = A.pl, s = cur.s, o = cur.o, now = performance.now() * .001;
  if (s.t === 'npc') {
    const n = o.npc; n.tag.rotation.y += dt * 2; n.tag.position.y = 2.45 + Math.sin(now * 3) * .08;
    const d = Math.hypot(p.x - n.x, p.z - n.z); n.hm.g.rotation.y = Math.atan2(p.x - n.x, p.z - n.z); animate(n.hm, o.talking ? 'talk' : 'idle', dt);
    if (!o.talking && d < 3 && !p.car) A.prompt('<b>E</b> Parler à ' + o.name, talk);
  } else if (s.t === 'goto') {
    o.orb.rotation.y += dt; o.orb.rotation.x += dt * .5;
    if (Math.hypot(p.x - o.p.x, p.y - o.p.y, p.z - o.p.z) < (s.r || 4)) { if (s.lines) { const q = cur.q; A.say(s.lines.map(t => ({ who: q.name.split(' · ')[1], col: q.col, txt: t }))); } next(); return; }
  } else if (s.t === 'collect') {
    for (const it of o.items) if (!it.got) {
      if (it.m.userData.n) { const n = it.m.userData.n; animate(n.hm, 'crouch', dt); n.tag.rotation.y += dt * 2; }
      else { it.m.rotation.y += dt * 2; it.m.position.y = it.p.y + 1.2 + Math.sin(now * 2.5) * .2; }
      const dy = it.m.userData.n ? 0 : (p.y + 1 - it.m.position.y);
      if (Math.hypot(p.x - it.p.x, dy, p.z - it.p.z) < (it.m.userData.n ? 2.2 : 1.9)) { it.got = true; scene.remove(it.m); addStyle(100, 'Trouvé'); A.toast('Tu as trouvé ' + s.label + ' (' + o.items.filter(i => i.got).length + '/' + o.items.length + ')'); setBeacon(stepTarget(), cur.q.col); }
    }
    if (o.items.every(i => i.got)) { next(); return; }
  } else if (s.t === 'fight') {
    const alive = o.foes.filter(h => !h.dead);
    for (const h of alive) {
      const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz);
      if (l < 30) h.alert = true; if (!h.shooter) h.fireT = 9;
      if (h.alert && !h.frozenT && l > 2.2) { h.x += dx / l * h.sp * dt; h.z += dz / l * h.sp * dt; h.y = groundAt(h.x, h.z, h.y + 2); h.hm.g.position.set(h.x, h.y, h.z); }
      if (l < 2.3 && Math.abs(p.y - h.y) < 2) { h.mt = (h.mt || 0) - dt; if (h.mt <= 0) { h.mt = 1.1; A.hurt(7); } }
    }
    if (o.anchor) { o.anchor[0].rotation.y += dt * 1.5; o.anchor[0].rotation.x += dt; }
    if (!alive.length) { if (o.anchor) { ring(o.p.x, o.p.g + .2, o.p.z, 16, 0xb46cff, .8); A.shake && A.shake(.6); A.toast('Ancrage brisé !'); } next(); return; }
  } else if (s.t === 'boss') {
    if (o.bossOn) return;
    o.bossWait -= dt; if (o.bossWait > 0) return;
    if (Math.hypot(p.x - o.p.x, p.z - o.p.z) > 45 || bossActive()) return;
    o.bossOn = true;
    startBoss(ARCH, o.p.x, o.p.z, () => { setTimeout(() => { if (cur && cur.s.t === 'boss') next(); }, 2500); });
  }
}
export function initChroniques(api) {
  A = api; st();
  window.__CHRON = { begin: id => begin(questById(id)), get cur() { return cur; }, next: () => next() }; // v54 : tests
  hudEl = document.createElement('div'); hudEl.id = 'chron'; hudEl.className = 'hidden';
  const tray = document.getElementById('ltray'); (tray || document.getElementById('hud')).appendChild(hudEl);
  finEl = document.createElement('div'); finEl.id = 'fin'; finEl.className = 'hidden'; document.body.appendChild(finEl);
  ['pointerdown', 'touchstart', 'click'].forEach(ev => finEl.addEventListener(ev, e => e.stopPropagation()));
  ready = true;
}
let syncT = 0, restored = false, finIntro = false;
export function chroniquesTick(dt) {
  if (!ready || !A || S.state !== 'play') return;
  const c = st(), p = A.pl;
  if (!restored) { restored = true; if (c.active) { if (questById(c.active)) enterStep(); else c.active = null; } }
  syncT -= dt; if (syncT <= 0) { syncT = 2; syncGivers(); }
  // annonce de l'Acte V quand la saga des 4 actes est finie
  const s = storyState();
  if (s.done && !c.fin && !c.active && !finIntro && (s.bossBeat || 0) >= 4 && !A.busyUI()) { finIntro = true; setTimeout(() => A.say([{ who: 'Acte V · La Dernière Nuit', col: '#ff6a8a', txt: 'Le Roi de Cendre est tombé… mais au-dessus de la Cathédrale, le ciel se fend. Quelqu’un t’attend sur le parvis : Éclipse de Sauvabelin (point rose sur la carte).' }]), 6000); }
  for (const g of giverNpcs) {
    const n = g.n, d = Math.hypot(p.x - n.x, p.z - n.z); n.tag.rotation.y += dt * 2; n.tag.position.y = 2.45 + Math.sin(performance.now() * .003) * .08;
    if (d < 40) { n.hm.g.rotation.y = Math.atan2(p.x - n.x, p.z - n.z); animate(n.hm, Math.sin(n.t += dt) > .6 ? 'talk' : 'idle', dt); }
    if (d < 3 && !p.car && !A.busyUI()) A.prompt('<b>E</b> ' + g.q.name.split(' · ')[1] + ' · parler à ' + g.q.giver.name, () => begin(g.q));
  }
  if (cur) stepTick(dt);
  if (allies.length) alliesTick(dt);
  if (beacon && beacon.visible) beacon.material.opacity = .16 + Math.sin(performance.now() * .004) * .06;
  hud();
}
export function chroniquesMini(dot) {
  for (const g of giverNpcs) dot(g.n.x, g.n.z, g.q === FIN ? '#ff6a8a' : g.q.col, 5);
  const t = stepTarget(); if (t) dot(t.x, t.z, cur.q.col, 6);
}
// ------------------------------------------------------------------ Codex de l'univers
export function chroniquesPanel() {
  const c = st(), s = storyState(), met = s.met || [], ch = c.choice;
  const list = Q.map(q => `<div class="sk"><span><b style="color:${c.done.includes(q.id) ? '#7fd08a' : c.active === q.id ? GOLD : 'var(--muted)'}">${c.done.includes(q.id) ? '✓' : c.active === q.id ? '▶' : (s.done || s.act >= q.need) ? '!' : '○'}</b> ${q.name}</span></div>`).join('') +
    `<div class="sk"><span><b style="color:${c.fin ? '#7fd08a' : c.active === 'finale' ? GOLD : 'var(--muted)'}">${c.fin ? '✓' : c.active === 'finale' ? '▶' : '○'}</b> ${FIN.name}${s.done ? '' : ' (après l’Acte IV)'}</span></div>`;
  const C = [
    ['La nuit de l’Orage', 'Une nuit d’automne, un éclair violet frappe la flèche de la Cathédrale à 3 h 12. Une poignée de Lausannois se réveillent avec des pouvoirs. Toi, sous le Grand-Pont du Flon.', true],
    ['Les Jetons du Léman', 'L’éclair s’est brisé en six Jetons, éparpillés dans les quartiers (deux flottent en hauteur). Ils résonnent entre eux, et avec la Faille.', true],
    ['Les familles', 'Les clans du milieu de Lausanne ont vu dans l’Orage une arme. Ils engagent des colosses, des tueuses et des fous volants.', true],
    ['Le Roi de Cendre', 'Chef de guerre qui rassemble les familles sous son éclipse. Il croit commander. Il obéit.', s.act >= 1 || s.done],
    ['L’Aiguille d’Or', 'Coursière ultra-rapide, sentinelle des hauteurs du Flon. Parle peu, voit tout.', met.includes('aiguille')],
    ['Borée du Léman', 'Ancien sauveteur du lac, il gèle l’eau d’un geste. Garde les quais d’Ouchy.', met.includes('boree')],
    ['Éclipse de Sauvabelin', 'Ombre et foudre. Vit dans la forêt au-dessus de la ville. La première à avoir compris ce qu’était la Faille.', met.includes('eclipse')],
    ['L’Architecte', 'Un nom murmuré par les traîtres de la Garde. ' + (c.done.includes('carnet') ? 'En réalité le Dr Aurèle Vasseur, ancien directeur de l’Institut Lémanique des Hautes Énergies, qui a provoqué l’Orage.' : 'Personne ne sait encore qui se cache derrière.'), c.done.includes('taupe') || c.done.includes('carnet')],
    ['Le Monde Parallèle', 'De l’autre côté de la Faille, des îles flottent au-dessus d’une ville inversée. Les Reflets y sont des copies d’ombre de ceux qui ont reçu un pouvoir.', (supState().para || {}).runs > 0],
    ['La Dernière Nuit', c.fin ? (hero() ? 'La Faille est refermée. Lausanne a ses gardiens.' : 'La Faille est refermée, et c’est toi qui en tiens la clé.') : 'À écrire.', c.fin],
  ];
  return `<h4 class="emp-sub">Chroniques du Léman · ${c.done.length}/4</h4>${list}` +
    `<h4 class="emp-sub">Codex de l’univers</h4>` + C.map(([t, d, on]) => `<p style="margin:2px 0 6px;color:${on ? 'var(--white,#f4ecdc)' : 'var(--muted)'}"><b style="color:${on ? GOLD : 'var(--muted)'}">${on ? t : '???'}</b>${on ? ' · ' + d : ' · encore inconnu'}</p>`).join('');
}
export const CHRON_DBG = { Q, FIN, st, begin, get cur() { return cur; }, next, ending, get givers() { return giverNpcs; }, syncGivers };
