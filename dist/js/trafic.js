// v56 : POINTS DE TRAFIC de Lausanne (fiction de jeu). Des bandes tiennent des points de cannabis (vert sur la carte)
// et de cocaïne (blanc sur la carte). Des gardes y attendent, calmes tant qu'on ne les provoque pas.
// Héros : démanteler le point et saisir la marchandise pour la Garde (prime, karma +).
// Vilain : braquer le point et rafler la recette (plus d'argent, karma −, police).
// Un point démantelé reste fermé 10 minutes, puis la bande revient. État : S.sup.trafic { t: { id: date }, n }.
import { THREE, scene, rand } from './core.js';
import { W, groundAt } from './world.js';
import { S, addMoney, save } from './game.js';
import { makeHostile, removeHostile } from './weapons.js';
import { supState } from './powers.js';
import { addStyle } from './activities.js';
import { SCENE_MAP } from './trains.js';
import { GANGS, myGang } from './gangs.js';
import { addWanted } from './wanted.js';
import { rewardMul } from './chars.js';

let A = null, ready = false, lastErr = 0;
const CLOSED = 600; // secondes
// repère local (centre 2538150 / 1152600) ; aucun point près des maisons de la famille ni de l'appartement du Petit-Chêne
export const TRAFIC = [
  { id: 'c_valentin', kind: 'cannabis', name: 'Le jardin caché du Valentin', at: [-150, -214], gang: 'svr' },
  { id: 'c_academie', kind: 'cannabis', name: 'La serre de l’Académie', at: [226, -182], gang: 'crb' },
  { id: 'c_montbenon', kind: 'cannabis', name: 'Le kiosque de Montbenon', at: [-232, 200], gang: 'lat' },
  { id: 'k_juin', kind: 'cocaine', name: 'L’arrière-cour du 14-Juin', at: [-150, -62], gang: 'l87' },
  { id: 'k_madeleine', kind: 'cocaine', name: 'La cave de la Madeleine', at: [78, -116], gang: 'nap' },
  { id: 'k_rotillon', kind: 'cocaine', name: 'Le garage du Rôtillon', at: [216, 160], gang: 'blx' },
];
export const KIND = { cannabis: { label: 'Cannabis', col: '#3ccf4e' }, cocaine: { label: 'Cocaïne', col: '#f4f4f4' } };
const st = () => { const s = supState(); if (!s.trafic) s.trafic = { t: {}, n: 0 }; return s.trafic; };
const hero = () => supState().align !== 'villain';
export const traficClosed = p => (Date.now() - (st().t[p.id] || 0)) / 1000 < CLOSED;
const inLausanne = () => { const p = A.pl; return !SCENE_MAP.active() && !W.inside && p.y < 300 && Math.abs(p.x) < 900 && Math.abs(p.z) < 900; };
const gangOf = p => { const me = myGang(); return p.gang === me || (GANGS[me] && GANGS[me].ally === p.gang) ? (p.gang === 'l87' ? 'crb' : 'l87') : p.gang; };

// ------------------------------------------------------------------ icône (dessin original) : feuille verte ou poudre blanche
export function traficGlyph(c, kind) {
  if (kind === 'cannabis') { // feuille à 7 folioles
    c.fillStyle = '#3ccf4e';
    for (const [a, l] of [[0, 7], [-.55, 6], [.55, 6], [-1.1, 4.6], [1.1, 4.6], [-1.6, 3.2], [1.6, 3.2]]) {
      c.save(); c.translate(0, 3); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(1.5, -l * .5, 0, -l); c.quadraticCurveTo(-1.5, -l * .5, 0, 0); c.fill(); c.restore();
    }
    c.strokeStyle = '#3ccf4e'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 3); c.lineTo(0, 6.5); c.stroke();
  } else { // sachet blanc noué
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-1.6, -3.2); c.bezierCurveTo(-7.5, -1, -7.5, 6.5, 0, 6.5); c.bezierCurveTo(7.5, 6.5, 7.5, -1, 1.6, -3.2); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-1.4, -3.4); c.lineTo(-3.8, -6.6); c.lineTo(0, -5.2); c.lineTo(3.8, -6.6); c.lineTo(1.4, -3.4); c.closePath(); c.fill();
    c.fillStyle = '#9aa3ae'; c.fillRect(-2, -4, 4, 1.3);
    c.fillStyle = '#d5dae1'; c.beginPath(); c.ellipse(-2.4, 2, 1.2, 2.4, -.3, 0, 7); c.fill();
  }
}
function spriteFor(kind) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  c.translate(64, 64); c.fillStyle = '#10131a'; c.strokeStyle = KIND[kind].col; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 54, 0, 7); c.fill(); c.stroke();
  c.scale(5, 5); traficGlyph(c, kind);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); m.renderOrder = 5; return m;
}

// ------------------------------------------------------------------ décor du point : caisses, plantes en pots ou table et paquets
const MAT = {};
const mat = (k, o) => MAT[k] || (MAT[k] = new THREE.MeshStandardMaterial(o));
function props(p) {
  const g = new THREE.Group();
  const crate = (x, z, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.8 * s, .6 * s, .6 * s), mat('crate', { color: 0x7a5a36, roughness: .9 })); m.position.set(x, .3 * s, z); m.castShadow = true; g.add(m); };
  if (p.kind === 'cannabis') {
    crate(-1.2, .4, 1); crate(-1.1, -.5, .8);
    for (let i = 0; i < 6; i++) {
      const x = .2 + (i % 3) * .7, z = -.5 + (i / 3 | 0) * .9;
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(.22, .17, .32, 10), mat('pot', { color: 0x3a2a20, roughness: .9 })); pot.position.set(x, .16, z); g.add(pot);
      const pl = new THREE.Mesh(new THREE.ConeGeometry(.32, .9, 7), mat('leaf', { color: 0x2f8a2a, roughness: .8 })); pl.position.set(x, .74, z); pl.rotation.y = i; g.add(pl);
    }
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.2, .06, 1.2), mat('lamp', { color: 0xfff0c0, emissive: 0xffd88a, emissiveIntensity: .9 })); lamp.position.set(.9, 1.75, 0); g.add(lamp);
  } else {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, .06, .9), mat('table', { color: 0x4a4038, roughness: .7 })); top.position.y = .82; g.add(top);
    for (const [x, z] of [[-.7, -.38], [.7, -.38], [-.7, .38], [.7, .38]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, .8, .06), mat('leg', { color: 0x2a2420 })); l.position.set(x, .4, z); g.add(l); }
    for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.22, .1, .16), mat('pack', { color: 0xf4f4f0, roughness: .5 })); b.position.set(-.5 + (i % 4) * .33, .92, -.2 + (i / 4 | 0) * .36); b.rotation.y = rand(-.3, .3); g.add(b); }
    crate(1.4, .2, 1); crate(-1.5, -.1, .9);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(.7, .4, .35), mat('bag', { color: 0x15171c, roughness: .6 })); bag.position.set(1.4, .8, .2); g.add(bag);
  }
  return g;
}

// ------------------------------------------------------------------ init
export function initTrafic(api) {
  A = api;
  for (const p of TRAFIC) {
    const q = A.snapToWalk(p.at[0], p.at[1]); p.x = q.x; p.z = q.z; p.y = q.y ?? groundAt(q.x, q.z);
    p.g = props(p); p.g.position.set(p.x + 1.6, p.y, p.z); scene.add(p.g);
    p.sx = p.x + 1.6; p.sz = p.z; // la marchandise
    p.mk = spriteFor(p.kind); p.mk.position.set(p.x, p.y + 3.2, p.z); scene.add(p.mk);
    p.guards = []; p.provoked = false;
  }
  ready = true;
  window.TRAFIC_DBG = { TRAFIC, st, open: id => { delete st().t[id]; }, kill: id => { const p = TRAFIC.find(p => p.id === id); p && p.guards.forEach(h => { h.dead = true; h.hp = 0; }); } };
}
function spawnGuards(p) {
  const g = gangOf(p), col = new THREE.Color(GANGS[g] ? GANGS[g].col : '#ff3a3a').getHex(), n = 3;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + .4, x = p.x + Math.cos(a) * 3.5, z = p.z + Math.sin(a) * 3.5;
    const h = makeHostile(x, groundAt(x, z, p.y + 1), z, col, { gang: 'trafic', noCount: true, hp: 90, calm: () => !p.provoked,
      onKill: () => { p.provoked = true; addStyle(110, 'Point de ' + KIND[p.kind].label.toLowerCase()); } });
    p.guards.push(h);
  }
}
function clearGuards(p) { p.guards.forEach(removeHostile); p.guards = []; p.provoked = false; }
function seize(p) {
  const s = st(); s.t[p.id] = Date.now(); s.n = (s.n || 0) + 1;
  const sup = supState(), kname = KIND[p.kind].label.toLowerCase();
  if (hero()) {
    const v = Math.round((p.kind === 'cocaine' ? 450 : 320) * rewardMul()); addMoney(v, 'Saisie : ' + p.name);
    sup.karma = Math.max(-100, Math.min(100, (sup.karma || 0) + 5));
    A.toast('Point de ' + kname + ' démantelé · la Garde saisit tout · prime +' + v.toLocaleString('fr-CH') + ' CHF');
  } else {
    const v = Math.round((p.kind === 'cocaine' ? 900 : 620) * rewardMul()); addMoney(v, 'Braquage : ' + p.name);
    sup.karma = Math.max(-100, Math.min(100, (sup.karma || 0) - 5)); addWanted(1, 'braquage d’un point de ' + kname);
    A.toast('Point de ' + kname + ' braqué · recette raflée +' + v.toLocaleString('fr-CH') + ' CHF', true);
  }
  addStyle(300, p.name);
  try { save(A.pl, A.pl.car); } catch (e) {}
}

// ------------------------------------------------------------------ boucle
export function traficTick(dt) {
  if (!ready || !A) return;
  try { tick(dt); } catch (e) { if (Date.now() - lastErr > 5000) { lastErr = Date.now(); console.warn('trafic', e); } }
}
function tick(dt) {
  const pl = A.pl, here = inLausanne(), t = performance.now() / 1000;
  for (const p of TRAFIC) {
    const d = here ? Math.hypot(pl.x - p.x, pl.z - p.z) : 1e9, closed = traficClosed(p);
    p.g.visible = d < 220 && !closed;
    p.mk.visible = d < 260 && d > 6 && !closed;
    if (p.mk.visible) { const k = Math.max(1, d / 40); p.mk.scale.set(1.3 * k, 1.3 * k, 1); p.mk.position.y = p.y + 3.2 + (k - 1) * .5 + Math.sin(t * 2.5 + p.x) * .1; }
    // gardes : présents quand on approche, retirés quand on s'éloigne (ou quand le point est fermé et loin)
    if (!closed && d < 90 && !p.guards.length) spawnGuards(p);
    if (p.guards.length && d > 160) clearGuards(p);
    if (p.guards.some(h => h.dead || h.hp < 90 || h.alert)) p.provoked = true;
    if (closed || pl.car || d > 3.4 || A.dialogOpen()) continue;
    const alive = p.guards.filter(h => !h.dead).length, kname = KIND[p.kind].label.toLowerCase();
    if (alive) A.prompt('<b>E</b> ' + (hero() ? 'Démanteler' : 'Braquer') + ' le point · ' + alive + ' garde' + (alive > 1 ? 's' : ''), () => { p.provoked = true; p.guards.forEach(h => { h.alert = true; }); A.toast((hero() ? 'Les gardes sortent leurs armes !' : 'Ils ne lâcheront pas la recette sans se battre !'), true); });
    else A.prompt('<b>E</b> ' + (hero() ? 'Saisir la marchandise' : 'Rafler la recette'), () => { seize(p); setTimeout(() => clearGuards(p), 12000); });
  }
}
