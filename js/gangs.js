// Bandes de rue et ruelles à prendre, repris de « Loz'Angeles city » et posés sur les vraies ruelles du centre.
// Les 6 familles restent au sommet ; les bandes tiennent le pavé, ruelle par ruelle. Tout est fictif.
import { THREE, scene, rand, pick } from './core.js';
import { W, groundAt, edgePoint, groundRing, inPlay } from './world.js';
import { S, addMoney, save } from './game.js';
import { PL } from './mission.js';
import { charOf, perk } from './chars.js';
import { makeHostile, removeHostile } from './weapons.js';
import { CONTACTS, receive, phoneState } from './phone.js';

export const GANGS = {
  svr: { name: 'Svrenjak', orig: 'Albanais', boss: 'Gzim', ally: 'nap', col: '#e0453a', at: 'riponne' },
  nap: { name: 'Casa da Napoli', orig: 'Italiens', boss: 'Don Enzo', ally: 'svr', col: '#4cc25a', at: 'stf' },
  lat: { name: 'Latinos', orig: 'Espagnols et Sud-Américains', boss: 'Nacho', ally: 'blx', col: '#3d7be0', at: 'flon' },
  blx: { name: 'TrailerParkBLX', orig: 'Gars du coin', boss: 'Fred', ally: 'lat', col: '#b07a45', at: 'rotillon' },
  crb: { name: 'Les Corbeaux', orig: 'Bande sans drapeau', boss: 'Corvo', ally: null, col: '#f09a2a', at: 'palud' },
  l87: { name: 'Les 87', orig: 'Le réseau du Baron', boss: 'Le Baron', ally: null, col: '#a35ae0', at: 'cath' },
};
export const GIDS = Object.keys(GANGS);
const G_OF = { alanovic: 'svr', giuseppe: 'nap', nicolas: 'blx', pedro: 'lat' };
export const myGang = () => G_OF[charOf().id] || 'svr';
const rival = (a, b) => a !== b && GANGS[a].ally !== b;
// vraies ruelles, passages et escaliers de la zone pilote (noms swissTLM3D)
const NAMES = ['Ruelle du Grand-Pont', 'Ruelle du Flon', 'Ruelle de Bourg', 'Escaliers du Marché', 'Rue Mercerie', 'Rue du Rôtillon', 'Rue de la Louve',
  'Rue Madeleine', 'Passage Jean-Muret', 'Rue Chaucrau', "Escaliers de l'Université", 'Ruelle Grand-Saint-Jean', 'Rue Saint-Laurent', 'Rue Cité-Devant',
  'Passage Saint-François', 'Rue du Petit-Saint-Jean', 'Rue Pépinet', 'Escaliers des Petites-Roches', 'Rue Pré-du-Marché', 'Rue William-Haldimand'];
export const RUELLES = [];
const INC = 140, GUARD_R = 80;
let A = null, lastRu = null, capture = null, attack = null, attackT = 240, incT = 60;

export function gangState() {
  if (!S.ru) S.ru = {};
  if (!S.gr) { S.gr = {}; const me = myGang(); for (const g of GIDS) S.gr[g] = g === me ? 60 : GANGS[me].ally === g ? 45 : 30; }
  for (const r of RUELLES) if (!(r.id in S.ru)) S.ru[r.id] = r.home;
  return S;
}
export const gangCol = o => o === 'me' ? '#e9b44c' : o ? GANGS[o].col : '#9aa7b0';
export const ownerName = o => o === 'me' ? 'toi' : o ? GANGS[o].name : 'personne';
export const ruIncome = () => Math.round(RUELLES.filter(r => S.ru[r.id] === 'me').length * INC * perk('income'));
export function addResp(g, v) { S.gr[g] = Math.max(0, Math.min(100, (S.gr[g] ?? 30) + v)); }

function label(txt, col) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = 'rgba(10,10,14,.62)'; x.fillRect(0, 8, 512, 80); x.fillStyle = col; x.fillRect(0, 8, 10, 80);
  x.font = '600 40px Barlow Condensed, sans-serif'; x.fillStyle = '#efe6d6'; x.textBaseline = 'middle'; x.fillText(txt, 26, 50);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, transparent: true })); s.scale.set(4.4, .82, 1); return s;
}
function anchor(k) {
  if (PL[k]) return PL[k];
  return k === 'palud' ? { x: 55, z: 5 } : { x: 185, z: 140 }; // Place de la Palud, Rôtillon
}
export function initGangs(api) {
  A = api;
  const pts = [];
  for (const n of NAMES) {
    const P = []; for (const r of W.roads) if (r.n === n) for (const p of r.p) if (inPlay(p[0], p[1], -15)) P.push(p);
    if (!P.length) continue; const m = P[P.length >> 1], q = A.snapToWalk(m[0], m[1]);
    if (pts.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 38)) continue;
    pts.push({ n, x: q.x, z: q.z, y: q.y });
  }
  pts.slice(0, 16).forEach((p, i) => {
    let home = null, bd = 1e9; for (const g of GIDS) { const a = anchor(GANGS[g].at), d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd) { bd = d; home = g; } }
    if (i % 6 === 5) home = null; // quelques ruelles libres
    const id = 'R' + String(i + 1).padStart(2, '0'), y = groundAt(p.x, p.z, (p.y ?? 0) + .5);
    const g = new THREE.Group(); g.position.set(p.x, y, p.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4.2, 6), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: .7, roughness: .4 })); pole.position.y = 2.1; g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .9), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false })); flag.position.set(.75, 3.7, 0); g.add(flag);
    const ring = new THREE.Mesh(groundRing(8.4, 9, p.x, y, p.z), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .42, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); g.add(ring);
    const lb = label(id + ' · ' + p.n, '#9aa7b0'); lb.position.y = 5.1; g.add(lb);
    scene.add(g);
    RUELLES.push({ id, name: p.n, x: p.x, z: p.z, y, home, g, flag, ring, lb, guards: [] });
  });
}
export function refresh() {
  for (const r of RUELLES) {
    const c = new THREE.Color(gangCol(S.ru[r.id])); r.flag.material.color.copy(c).multiplyScalar(1.4); r.ring.material.color.copy(c).multiplyScalar(1.3);
    r.lb.material.map.dispose(); const nl = label(r.id + ' · ' + r.name, gangCol(S.ru[r.id])); r.lb.material.map = nl.material.map;
  }
}
function spotNear(x, z, r0, r1) {
  const G = W.walkGraph, c = [];
  for (const e of G.edges) for (let t = 0; t <= e.len; t += 3) { const q = edgePoint(e, t), d = Math.hypot(q.x - x, q.z - z); if (d > r0 && d < r1) c.push(q); }
  return c.length ? pick(c) : { x: x + rand(-3, 3), z: z + rand(-3, 3), y: groundAt(x, z, 999) };
}
function member(g, x, z, extra) {
  const q = spotNear(x, z, 2, 11), G = GANGS[g];
  return makeHostile(q.x, groundAt(q.x, q.z, (q.y ?? 0) + .5), q.z, new THREE.Color(G.col).getHex(),
    { gang: g, look: { skin: rand(0, 6) | 0, hair: rand(0, 4) | 0, hairCol: rand(0, 5) | 0, beard: rand(0, 3) | 0, build: 2, outfit: 2, shoes: 0, watch: false, chain: Math.random() < .5 },
      onKill: o => { addResp(g, -2); addMoney(80, 'Butin : ' + G.name); A.toast(G.name + ' : un homme à terre · +80 CHF'); }, ...extra });
}
const free = () => !A.busy() && !capture;

// ------------------------------------------------------------------ prise d'une ruelle
function startCapture(r) {
  const o = S.ru[r.id], kills = [...r.guards.filter(h => !h.dead)]; r.guards = [];
  if (o) { for (const h of kills) h.alert = true; while (kills.length < 3 + (Math.random() < .5 ? 1 : 0)) kills.push(member(o, r.x, r.z, { alert: true })); }
  capture = { r, kills, hold: o ? 10 : 14, old: o };
  A.toast(o ? GANGS[o].name + ' défendent ' + r.id + ' !' : 'Tiens la ruelle ' + r.id, !!o);
}
function endCapture(ok) {
  const c = capture; capture = null;
  for (const h of c.kills) if (h.dead || !ok) removeHostile(h);
  if (!ok) { A.toast('Prise de ' + c.r.id + ' abandonnée', true); return; }
  S.ru[c.r.id] = 'me'; refresh(); A.onRuelle && A.onRuelle(c.r); // V17 : la ruelle compte pour l'influence du quartier
  addResp(myGang(), 3); if (c.old) { addResp(c.old, -8); if (GANGS[c.old].ally) addResp(GANGS[c.old].ally, -3); }
  A.toast(c.r.id + ' ' + c.r.name + ' est à toi · +' + Math.round(INC * perk('income')) + ' CHF/min' + (c.old ? ' · respect ' + GANGS[c.old].name + ' −8' : ''));
  const P = phoneState(); if (!P.flags.firstRu) { P.flags.firstRu = 1; receive('bande', 'Première ruelle. Les autres bandes vont tester ta prise. Si on t’attaque, reviens et tiens bon.'); }
  save(A.pl, A.pl.car);
}
export const turfText = () => capture ? 'Prise de ' + capture.r.id + ' · ' + capture.txt : attack ? attack.r.id + ' attaquée par ' + GANGS[attack.g].name + ' · ' + Math.ceil(attack.t) + ' s' : null;

export function gangTick(dt) {
  if (!A) return; const pl = A.pl, me = myGang();
  if (lastRu !== S.ru || !S.gr) { gangState(); refresh(); lastRu = S.ru; }
  CONTACTS.bande = { name: GANGS[me].boss, f: null, role: 'Chef de ta bande · ' + GANGS[me].name };
  const P = phoneState(); if (!P.flags.bande && !S.mission.id) { P.flags.bande = 1;
    receive('bande', 'Ici ' + GANGS[me].boss + '. ' + GANGS[me].name + ' tient quelques ruelles du centre, les autres bandes le reste. Plante notre drapeau dans une ruelle et elle te rapporte chaque minute. Les drapeaux sont sur ton GPS.'); }
  for (const r of RUELLES) r.flag.rotation.y = Math.sin(performance.now() / 500 + r.x) * .4;
  // gardes des bandes devant leurs ruelles (seulement près du joueur)
  for (const r of RUELLES) {
    const o = S.ru[r.id], d = Math.hypot(pl.x - r.x, pl.z - r.z);
    if (o && o !== 'me' && o !== me && !r.guards.length && d < GUARD_R && d > 30 && !(capture && capture.r === r) && !(attack && attack.r === r) && RUELLES.filter(x => x.guards.length).length < 2) {
      for (let k = 0; k < 2; k++) r.guards.push(member(o, r.x, r.z, { calm: () => S.gr[o] >= 10 }));
    }
    if (r.guards.length && (d > 150 || S.ru[r.id] !== o)) { for (const h of r.guards) removeHostile(h); r.guards = []; }
  }
  // invite
  if (!capture && !pl.car && free()) for (const r of RUELLES) {
    const o = S.ru[r.id]; if (o === 'me' || o === me || Math.hypot(r.x - pl.x, r.z - pl.z) > 6) continue;
    A.prompt('<b>E</b> prendre ' + r.id + ' ' + r.name + ' (' + (o ? 'tenue par ' + GANGS[o].name : 'libre') + ')', () => startCapture(r)); break;
  }
  if (capture) {
    const c = capture, d = Math.hypot(pl.x - c.r.x, pl.z - c.r.z), alive = c.kills.filter(h => !h.dead).length;
    if (d > 45) endCapture(false);
    else if (alive) c.txt = 'élimine les défenseurs (' + alive + ')';
    else if (d > 9) c.txt = 'reviens dans le cercle';
    else { c.hold -= dt; c.txt = 'tiens la position ' + Math.ceil(c.hold) + ' s'; if (c.hold <= 0) endCapture(true); }
  }
  // contre-attaques sur tes ruelles
  const mine = RUELLES.filter(r => S.ru[r.id] === 'me');
  if (!attack) {
    attackT -= dt;
    if (attackT <= 0) { attackT = rand(200, 320);
      if (mine.length && free()) { const r = pick(mine), g = r.home && rival(me, r.home) ? r.home : pick(GIDS.filter(x => rival(me, x)));
        const kills = []; for (let k = 0; k < 3; k++) kills.push(member(g, r.x, r.z, { alert: true })); attack = { r, g, kills, t: 120 };
        A.toast(GANGS[g].name + ' attaquent ta ruelle ' + r.id + ' !', true); A.alert && A.alert('⚠ WARNING', 'Le clan ' + GANGS[g].name + ' attaque ta ruelle ' + r.id + ' · ' + Math.round(Math.hypot(r.x - A.pl.x, r.z - A.pl.z)) + ' m'); }
    }
  } else {
    const a = attack; a.t -= dt;
    if (a.kills.every(h => h.dead)) { A.toast(a.r.id + ' défendue'); addResp(me, 2); setTimeout(() => a.kills.forEach(removeHostile), 20000); attack = null; }
    else if (a.t <= 0) { S.ru[a.r.id] = a.g; refresh(); A.toast(GANGS[a.g].name + ' ont repris ' + a.r.id, true); a.kills.forEach(removeHostile); attack = null; save(A.pl, A.pl.car); }
  }
  // revenus
  incT -= dt; if (incT <= 0) { incT = 60; const v = ruIncome(); if (v > 0) { addMoney(v, 'Ruelles'); A.toast('Tes ruelles rapportent +' + v.toLocaleString('fr-CH') + ' CHF'); } }
}
export const __gang = { get capture() { return capture; }, get attack() { return attack; }, set attackT(v) { attackT = v; } };
export function nearRu(x, z, r = 22) { let b = null, bd = r; for (const R of RUELLES) { const d = Math.hypot(R.x - x, R.z - z); if (d < bd) { bd = d; b = R; } } return b; }
