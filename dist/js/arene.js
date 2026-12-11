// Phase 4 : arène de survie (vagues d'ennemis de plus en plus forts, mini-boss toutes les 5 vagues)
// et stand de tir (cibles qui surgissent, chrono 45 s, record). État dans S.sup.ar (sauvegardé).
import { THREE, scene, rand } from './core.js';
import { groundAt } from './world.js';
import { S, addMoney } from './game.js';
import { PL } from './mission.js';
import { HOSTILES, makeHostile, removeHostile } from './weapons.js';
import { WANTED, clearWanted } from './wanted.js';
import { supState } from './powers.js';
import { addStyle } from './activities.js';
import { findSpot, free } from './life.js';

let A = null, ready = false, hudEl = null;
const st = () => { const s = supState(); if (!s.ar) s.ar = { wave: 0, tir: 0, runs: 0 }; return s.ar; };
const pads = [];
function pad(at, dx, dz, col, label, fn) {
  const sp = findSpot(at.x + dx, at.z + dz, 7, 60) || findSpot(at.x + dx, at.z + dz, 2, 30); if (!sp) return null;
  const g = new THREE.Group(); g.position.set(sp.x, sp.y + .06, sp.z);
  g.add(new THREE.Mesh(new THREE.RingGeometry(1.3, 1.75, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .85, depthWrite: false })));
  const bg = new THREE.CylinderGeometry(.14, .14, 30, 6, 1, true).translate(0, 15, 0);
  g.add(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .25, depthWrite: false, blending: THREE.AdditiveBlending })));
  scene.add(g); const p = { g, x: sp.x, y: sp.y, z: sp.z, label, fn, col }; pads.push(p); return p;
}
function hud(title, val, low) {
  if (!title) { hudEl.classList.add('hidden'); return; }
  hudEl.classList.remove('hidden'); hudEl.querySelector('b').textContent = title; hudEl.querySelector('span').textContent = val; hudEl.classList.toggle('low', !!low);
}

// ================================================================== ARÈNE DE SURVIE
const R = 22; let arena = null, arenaPad = null;
const FOE_LOOK = () => ({ skin: rand(0, 6) | 0, hair: 3, hairCol: 0, beard: rand(0, 2) | 0, build: 2, outfit: 2, shoes: 0, watch: false, chain: true });
function wall(c) {
  const g = new THREE.Group(); g.position.set(c.x, c.y, c.z);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 7, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4a7a, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.position.y = 3.5; g.add(m);
  const base = new THREE.Mesh(new THREE.RingGeometry(R - .4, R, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff4a7a, transparent: true, opacity: .8, depthWrite: false })); base.position.y = .1; g.add(base);
  scene.add(g); return g;
}
function startArena(p) {
  if (arena || tir) return;
  arena = { c: { x: p.x, y: p.y, z: p.z }, wave: 0, foes: [], pause: 2.5, kills: 0, g: wall(p) };
  A.toast('Arène de survie : tiens le plus de vagues possible ! Ne sors pas du cercle.');
}
function spawnWave() {
  const a = arena; a.wave++; const n = Math.min(2 + a.wave, 9), boss = a.wave % 5 === 0;
  for (let i = 0; i < n + (boss ? 1 : 0); i++) {
    const big = boss && i === n, ang = rand(0, 6.28), d = R - 3;
    let x = a.c.x + Math.cos(ang) * d, z = a.c.z + Math.sin(ang) * d; const y = groundAt(x, z, a.c.y + 2);
    const h = makeHostile(x, y, z, big ? 0xffd36a : 0xff4a7a, { gang: 'arena' + a.wave, hp: big ? 500 + a.wave * 60 : 70 + a.wave * 18, alert: true, look: FOE_LOOK(), onKill: () => { a.kills++; addStyle(big ? 500 : 120, big ? 'Champion abattu' : 'Arène'); } });
    h.shooter = big || i % 3 === 0;
    h.sp = big ? 3.2 : 3.6 + Math.min(a.wave, 10) * .15; if (big) h.hm.g.scale.setScalar(1.45);
    a.foes.push(h);
  }
  A.toast('Vague ' + a.wave + (boss ? ' · un champion entre dans l’arène !' : ''));
  A.shake && A.shake(.2);
}
function endArena(why) {
  const a = arena; arena = null; scene.remove(a.g);
  for (const h of a.foes) removeHostile(h);
  const w = a.foes.some(h => !h.dead) ? a.wave - 1 : a.wave, s = st(); s.runs++;
  const best = w > s.wave; if (best) s.wave = w;
  const v = w * 300 + a.kills * 40;
  if (v > 0) addMoney(v, 'Arène de survie');
  hud(null);
  A.say([{ who: 'Arène de survie', col: '#ff4a7a', txt: (why === 'out' ? 'Tu as quitté le cercle. ' : why === 'ko' ? 'Tu es tombé au combat. ' : '') + w + ' vague' + (w > 1 ? 's' : '') + ' tenue' + (w > 1 ? 's' : '') + ', ' + a.kills + ' ennemis à terre.' + (best ? ' Nouveau record !' : ' Record : ' + s.wave + '.') + ' +' + v + ' CHF.' }]);
}
function arenaTick(dt) {
  const a = arena, p = A.pl;
  if (!a) return;
  const d = Math.hypot(p.x - a.c.x, p.z - a.c.z);
  if (S.hp <= 0) return endArena('ko');
  if (d > R + 8 || p.car) return endArena('out');
  if (d > R - 1) A.prompt('<b>Attention</b> : reviens au centre de l’arène', () => {});
  a.g.children[0].material.opacity = .12 + Math.sin(performance.now() * .004) * .05 + (d > R - 3 ? .2 : 0);
  const alive = a.foes.filter(h => !h.dead);
  for (const h of alive) {
    if (!h.shooter) h.fireT = 9; // la plupart se battent au corps à corps
    if (h.frozenT) continue;
    const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz);
    if (l > 4) { h.x += dx / l * h.sp * dt; h.z += dz / l * h.sp * dt; }
    const cx = h.x - a.c.x, cz = h.z - a.c.z, cl = Math.hypot(cx, cz); if (cl > R - 1) { h.x = a.c.x + cx / cl * (R - 1); h.z = a.c.z + cz / cl * (R - 1); }
    h.y = groundAt(h.x, h.z, h.y + 2); h.hm.g.position.set(h.x, h.y, h.z);
    if (l < 2.2) { h.mt = (h.mt || 0) - dt; if (h.mt <= 0) { h.mt = 1.1; A.hurt(h.sp < 3.4 ? 14 : 6); } } // corps à corps
  }
  if (!alive.length) {
    if (a.pause <= 0) { a.pause = 4; if (a.wave) { const s = supState(); s.energy = Math.min(100, s.energy + 35); S.hp = Math.min(100, S.hp + 25); A.toast('Vague ' + a.wave + ' tenue ! Énergie et santé rechargées'); } }
    a.pause -= dt; if (a.pause <= 0) { a.foes.forEach(h => h.dead && removeHostile(h)); a.foes = a.foes.filter(h => !h.dead); spawnWave(); }
    hud('Vague ' + (a.wave + 1), 'dans ' + Math.max(0, a.pause).toFixed(0) + ' s');
  } else hud('Arène · vague ' + a.wave, alive.length + ' ennemi' + (alive.length > 1 ? 's' : ''), alive.length > 5);
}

// ================================================================== STAND DE TIR
let tir = null, tirPad = null;
const boardTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  ['#e63946', '#fff', '#e63946', '#fff', '#e63946'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(64, 64, 62 - i * 12, 0, 6.29); x.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function makeTarget(t, i) {
  let x, z, k = 0;
  do { const ang = t.dir + rand(-.5, .5), d = rand(8, 20); x = t.c.x + Math.sin(ang) * d; z = t.c.z + Math.cos(ang) * d; } while (!free(x, z) && ++k < 10);
  const y = groundAt(x, z, t.c.y + 3);
  const h = makeHostile(x, y, z, 0xffffff, { gang: 'tir' + i, hp: 1, noCount: true, calm: () => true, alert: false, fireT: 1e9, look: FOE_LOOK(), onKill: o => {
    const q = Math.max(0, o.life); const pts = 100 + Math.round(q * 40) + (o.move ? 50 : 0); t.score += pts; t.hits++; addStyle(60, 'Cible +' + pts); o.hm.g.visible = false;
  } });
  h.hm.root.visible = false; // pas de personnage : un panneau-cible sur un poteau
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0x6b4a2a })); post.position.y = .55; g.add(post);
  const b = new THREE.Mesh(new THREE.CircleGeometry(.7, 24), new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide })); b.position.y = 1.2; g.add(b);
  h.hm.g.add(g); h.hm.g.rotation.y = Math.atan2(t.c.x - x, t.c.z - z);
  h.life = rand(2.2, 3.2); h.move = Math.random() < .35 ? rand(-2.2, 2.2) : 0; h.rise = 0;
  t.list.push(h);
}
function startTir(p) {
  if (arena || tir) return;
  const c = { x: p.x, y: p.y, z: p.z };
  // pas de tir vers un mur : on vise la direction la plus dégagée
  let dir = 0, bs = -1;
  for (let a = 0; a < 6.28; a += .26) { let n = 0; for (let d = 6; d <= 22; d += 2) for (const o of [-.4, 0, .4]) if (free(c.x + Math.sin(a + o) * d, c.z + Math.cos(a + o) * d)) n++; if (n > bs) { bs = n; dir = a; } }
  tir = { c, dir, t: 45, next: 1, list: [], score: 0, hits: 0, spawned: 0, wl: WANTED.level };
  A.setYaw && A.setYaw(dir + Math.PI);
  A.toast('Stand de tir : touche un maximum de cibles en 45 s !');
}
function endTir() {
  const t = tir; tir = null; for (const h of t.list) if (!h.gone) removeHostile(h); hud(null);
  const s = st(), best = t.score > s.tir; if (best) s.tir = t.score;
  const v = Math.round(t.score / 4 / 10) * 10; if (v > 0) addMoney(v, 'Stand de tir');
  A.say([{ who: 'Stand de tir', col: '#ffd36a', txt: t.hits + ' cibles sur ' + t.spawned + ' · ' + t.score + ' pts' + (best ? ' : nouveau record !' : ' (record ' + s.tir + ').') + ' +' + v + ' CHF.' }]);
}
function tirTick(dt) {
  const t = tir, p = A.pl; if (!t) return;
  if (Math.hypot(p.x - t.c.x, p.z - t.c.z) > 12 || p.car || S.hp <= 0) { A.toast('Tu as quitté le stand de tir', true); return endTir(); }
  if (WANTED.level > t.wl) clearWanted(); // c'est un stand autorisé : les coups de feu n'alertent pas la Garde
  t.t -= dt; t.next -= dt;
  if (t.next <= 0 && t.t > 1.5) { makeTarget(t, t.spawned++); t.next = Math.max(.55, 1.25 - (45 - t.t) * .012); }
  for (const h of t.list) {
    if (h.dead || h.gone) continue;
    h.rise = Math.min(1, h.rise + dt * 5); h.life -= dt;
    if (h.move) { h.x += Math.cos(h.hm.g.rotation.y) * h.move * dt; h.z -= Math.sin(h.hm.g.rotation.y) * h.move * dt; }
    if (h.life <= 0) { h.gone = true; removeHostile(h); continue; } // ratée
    h.hm.g.position.set(h.x, h.y - (1 - h.rise) * 1.6, h.z);
  }
  hud('Tir · ' + t.score + ' pts', Math.max(0, t.t).toFixed(1) + ' s', t.t < 8);
  if (t.t <= 0) endTir();
}

// ================================================================== init, boucle, panneau
export function initArene(api) {
  A = api; st();
  hudEl = document.createElement('div'); hudEl.id = 'arena'; hudEl.className = 'hidden'; hudEl.innerHTML = '<b></b><span></span>';
  document.getElementById('hud').appendChild(hudEl);
  try {
    arenaPad = pad(PL.flon, -28, 24, 0xff4a7a, () => 'Arène de survie' + (st().wave ? ' (record ' + st().wave + ' vagues)' : ''), startArena);
    tirPad = pad(PL.cath, 16, 18, 0xffd36a, () => 'Stand de tir' + (st().tir ? ' (record ' + st().tir + ' pts)' : ''), startTir);
  } catch (e) { console.warn('arene', e); }
  ready = true;
}
export function areneTick(dt) {
  if (!ready || !A) return;
  const p = A.pl;
  if (!arena && !tir && !p.car && !A.inside()) for (const pd of pads) if (Math.hypot(p.x - pd.x, p.z - pd.z) < 2.6) A.prompt('<b>E</b> ' + pd.label(), () => pd.fn(pd));
  const k = .7 + Math.sin(performance.now() * .004) * .25; for (const pd of pads) pd.g.children[1].material.opacity = (arena || tir) ? .06 : .25 * k;
  arenaTick(dt); tirTick(dt);
}
export const areneBusy = () => !!(arena || tir);
export function areneMini(dot) { for (const pd of pads) dot(pd.x, pd.z, pd.col === 0xff4a7a ? '#ff4a7a' : '#ffd36a'); }
export function arenePanel() {
  const s = st();
  return `<h4 class="emp-sub">Arène et stand de tir</h4><p style="color:var(--muted);margin:2px 0 6px">Arène de survie (rose, près du Flon) : record ${s.wave} vague${s.wave > 1 ? 's' : ''}, un champion toutes les 5 vagues. Stand de tir (doré, près de la Cathédrale) : record ${s.tir} pts en 45 s.</p>`;
}
export const AR_DBG = { pads, get arena() { return arena; }, get tir() { return tir; }, startArena, startTir };
