// ActivitySystem (phase 1) : rang de style (combos C → S), courses d'anneaux aériens, piratage de bornes.
// L'état vit dans S.sup.act (sauvegardé avec la partie). Module autonome : il observe le jeu sans le modifier.
import { THREE, scene, clamp, rand } from './core.js';
import { groundAt } from './world.js';
import { S, addMoney } from './game.js';
import { PL } from './mission.js';
import { HOSTILES } from './weapons.js';
import { addWanted } from './wanted.js';
import { supState, isOn, owned } from './powers.js';

let A = null, ready = false;
const actState = () => { const s = supState(); if (!s.act) s.act = { best: 0, rec: {}, hacks: 0, races: 0 }; return s.act; };

// ------------------------------------------------------------------ rang de style
const RANKS = [['C', 0, '#9fb4c8'], ['B', 300, '#7ac8f0'], ['A', 800, '#ffd36a'], ['S', 1600, '#ff6a4a']];
const combo = { pts: 0, n: 0, t: 0, last: '' };
let styleEl = null, seenDead = new WeakSet(), lastWrecks = 0, lastEnergy = 100, airAcc = 0, styleKey = '';
const rankOf = p => { let r = RANKS[0]; for (const R of RANKS) if (p >= R[1]) r = R; return r; };
export function addStyle(v, label) {
  if (!isOn()) return;
  combo.n++; const mul = 1 + Math.min(combo.n, 20) * .1;
  combo.pts += Math.round(v * mul); combo.t = 4.5; combo.last = label;
}
function cashOut() {
  const r = rankOf(combo.pts), v = Math.round(combo.pts / 5 / 10) * 10, a = actState();
  if (v > 0) { addMoney(v, 'Combo de style rang ' + r[0]); A.toast('Combo rang ' + r[0] + ' · ' + combo.pts + ' pts · +' + v + ' CHF'); }
  if (combo.pts > a.best) { a.best = combo.pts; if (combo.pts > 300) A.toast('Nouveau record de style : ' + combo.pts + ' pts (rang ' + r[0] + ')'); }
  combo.pts = 0; combo.n = 0; combo.last = '';
}
function styleTick(dt) {
  const s = supState(), p = A.pl;
  for (const h of HOSTILES) if (h.dead && !seenDead.has(h)) { seenDead.add(h); if (h.noCount) continue; addStyle(h.gang === 'boss' ? 600 : 100, h.gang === 'boss' ? 'BOSS À TERRE' : 'Neutralisation'); }
  if (s.wrecks > lastWrecks) { addStyle(80 * (s.wrecks - lastWrecks), 'Épave'); } lastWrecks = s.wrecks;
  if ((s.spent || 0) - lastEnergy > 8) { addStyle(30, 'Pouvoir'); lastEnergy = s.spent || 0; } // v53 : énergie illimitée, on compte l'usage
  const alt = p.y - groundAt(p.x, p.z, p.y);
  if (p.fly && (p._sp || 0) > 22 && alt > 12) { airAcc += dt; if (airAcc > 1) { airAcc = 0; addStyle(25, 'Vol rapide'); } }
  else if (p.fly && alt < 4 && (p._sp || 0) > 25) { airAcc += dt; if (airAcc > .6) { airAcc = 0; addStyle(40, 'Rase-mottes'); } }
  if (combo.t > 0) { combo.t -= dt; if (combo.t <= 0) cashOut(); }
  renderStyle();
}
function renderStyle() {
  if (!styleEl) return;
  const on = combo.pts > 0, r = rankOf(combo.pts), key = on + '|' + combo.pts + '|' + combo.last + '|' + Math.ceil(combo.t * 4);
  if (key === styleKey) return; styleKey = key;
  styleEl.classList.toggle('hidden', !on); if (!on) return;
  styleEl.querySelector('b').textContent = r[0]; styleEl.querySelector('b').style.color = r[2];
  styleEl.querySelector('span').textContent = combo.pts + ' pts · x' + (1 + Math.min(combo.n, 20) * .1).toFixed(1);
  styleEl.querySelector('small').textContent = combo.last;
  styleEl.querySelector('i').style.width = clamp(combo.t / 4.5 * 100, 0, 100) + '%';
}

// ------------------------------------------------------------------ courses d'anneaux aériens
const COURSES = [
  { id: 'riponne', name: 'Circuit de la Riponne', at: 'riponne', dx: 12, dz: 8, n: 8, seed: 1 },
  { id: 'stf', name: 'Plongeon de Saint-François', at: 'stf', dx: -10, dz: 10, n: 9, seed: 2 },
  { id: 'cath', name: 'Tour de la Cité', at: 'cath', dx: 10, dz: -10, n: 10, seed: 3 },
];
let pads = [], ringPool = [], race = null, raceEl = null;
function makePad(c) {
  const q = A.snapToWalk(PL[c.at].x + c.dx, PL[c.at].z + c.dz), y = groundAt(q.x, q.z, (q.y ?? 0) + 2);
  const g = new THREE.Group(); g.position.set(q.x, y, q.z);
  g.add(new THREE.Mesh(new THREE.RingGeometry(1.3, 1.7, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5ad8ff, transparent: true, opacity: .8, depthWrite: false })));
  const bg = new THREE.CylinderGeometry(.12, .12, 40, 6, 1, true); bg.translate(0, 20, 0);
  g.add(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0x5ad8ff, transparent: true, opacity: .25, depthWrite: false, blending: THREE.AdditiveBlending })));
  g.children[0].position.y = .08; scene.add(g);
  pads.push({ c, g, x: q.x, y, z: q.z });
}
function ring(i) {
  if (!ringPool[i]) { const m = new THREE.Mesh(new THREE.TorusGeometry(4, .32, 8, 36), new THREE.MeshBasicMaterial({ color: 0x5ad8ff, transparent: true, opacity: .85 })); scene.add(m); ringPool[i] = m; }
  return ringPool[i];
}
function startRace(pad) {
  if (race) return;
  if (!owned('vol') || !isOn()) { A.toast('Il faut le pouvoir de vol (Super ON)', true); return; }
  const c = pad.c; let x = pad.x, z = pad.z, ang = (c.seed * 1.7) % 6.28; const pts = [];
  // tracé : virages doux, altitude qui monte et plonge
  for (let i = 0; i < c.n; i++) {
    ang += Math.sin(i * 1.3 + c.seed) * .9; const d = 34 + (i % 3) * 6;
    x += Math.sin(ang) * d; z += Math.cos(ang) * d;
    const gy = groundAt(x, z, 600), y = gy + 22 + Math.sin(i * .9 + c.seed) * 12 + (i === c.n - 1 ? -10 : 0);
    pts.push(new THREE.Vector3(x, Math.max(gy + 8, y), z));
  }
  pts.forEach((p, i) => { const m = ring(i); m.visible = true; m.position.copy(p); const nx = (pts[i + 1] || p).x - (pts[i - 1] || pad).x, nz = (pts[i + 1] || p).z - (pts[i - 1] || pad).z; m.rotation.set(0, Math.atan2(nx, nz), 0); });
  race = { c, pts, i: 0, t: 18, el: 0 };
  A.toast(c.name + ' : décolle (VOL) et traverse les anneaux !'); raceEl.classList.remove('hidden');
}
function endRace(ok) {
  const r = race; race = null; raceEl.classList.add('hidden');
  ringPool.forEach(m => m && (m.visible = false));
  if (!ok) { A.toast('Course ratée : temps écoulé', true); return; }
  const a = actState(), t = Math.round(r.el * 10) / 10, rec = a.rec[r.c.id], better = !rec || t < rec;
  if (better) a.rec[r.c.id] = t; a.races++;
  const v = 600 + Math.max(0, Math.round((r.c.n * 6 - t) * 40));
  addMoney(v, 'Course : ' + r.c.name); addStyle(400, 'Course terminée');
  A.say([{ who: r.c.name, col: '#5ad8ff', txt: 'Arrivée en ' + t.toFixed(1) + ' s' + (better ? ' : nouveau record !' : ' (record ' + rec.toFixed(1) + ' s).') + ' +' + v + ' CHF.' }]);
}
function raceTick(dt) {
  const p = A.pl;
  if (!race) {
    if (p.car || A.inside()) return;
    for (const pd of pads) { if (Math.hypot(p.x - pd.x, p.z - pd.z) < 2.6) { const rec = actState().rec[pd.c.id]; A.prompt('<b>E</b> ' + pd.c.name + (rec ? ' (record ' + rec.toFixed(1) + ' s)' : ''), () => startRace(pd)); } }
    return;
  }
  race.t -= dt; race.el += dt;
  const tgt = race.pts[race.i], t = performance.now() * .001;
  race.pts.forEach((q, i) => { const m = ringPool[i]; m.visible = i >= race.i; m.material.color.setHex(i === race.i ? 0xffd36a : 0x5ad8ff); m.material.opacity = i === race.i ? .95 : .35; if (i === race.i) m.scale.setScalar(1 + Math.sin(t * 6) * .06); else m.scale.setScalar(1); });
  if (Math.hypot(p.x - tgt.x, p.y + 1 - tgt.y, p.z - tgt.z) < 5) {
    race.i++; race.t += 5.5; addStyle(120, 'Anneau'); A.shake && A.shake(.15);
    if (race.i >= race.pts.length) { endRace(true); return; }
  }
  if (race.t <= 0) { endRace(false); return; }
  raceEl.querySelector('b').textContent = 'Anneau ' + (race.i + 1) + '/' + race.pts.length;
  raceEl.querySelector('span').textContent = Math.max(0, race.t).toFixed(1) + ' s';
  raceEl.classList.toggle('low', race.t < 4);
}

// ------------------------------------------------------------------ piratage de bornes (mini-jeu de réflexe)
const BORNES = [
  { at: 'flon', dx: 14, dz: 16 }, { at: 'riponne', dx: -16, dz: -6 }, { at: 'stf', dx: 8, dz: 18 }, { at: 'cath', dx: -12, dz: -14 }, { mid: ['flon', 'riponne'] },
];
let bornes = [], hack = null, hackEl = null;
function makeBorne(b, i) {
  let x, z;
  if (b.mid) { const a = PL[b.mid[0]], c = PL[b.mid[1]]; x = (a.x + c.x) / 2; z = (a.z + c.z) / 2; } else { x = PL[b.at].x + b.dx; z = PL[b.at].z + b.dz; }
  const q = A.snapToWalk(x, z), y = groundAt(q.x, q.z, (q.y ?? 0) + 2);
  const g = new THREE.Group(); g.position.set(q.x + .9, y, q.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.5, .45), new THREE.MeshStandardMaterial({ color: 0x1b1f26, metalness: .6, roughness: .4 })); body.position.y = .75; g.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.5, .4), new THREE.MeshBasicMaterial({ color: 0x3aff9a })); scr.position.set(0, 1.15, .23); g.add(scr);
  const l = new THREE.PointLight(0x3aff9a, 2, 5, 2); l.position.set(0, 1.2, .6); g.add(l);
  scene.add(g); bornes.push({ i, g, scr, l, x: q.x + .9, z: q.z, cd: 0 });
}
function openHack(b) {
  if (hack || b.cd > 0) return;
  hack = { b, round: 0, pos: 0, dir: 1, speed: 1.1, zone: [.38, .62] }; newZone();
  hackEl.classList.remove('hidden');
  const hero = supState().align === 'hero';
  hackEl.querySelector('.hk-t').textContent = hero ? 'Piratage · réseau d’un gang' : 'Piratage · distributeur de billets';
  hackEl.querySelector('.hk-s').textContent = 'Appuie sur PIRATER quand le curseur est dans la zone verte (3 fois)';
  renderHack();
}
function newZone() { const w = [.24, .17, .11][hack.round] || .1, c = rand(.2 + w / 2, .8 - w / 2); hack.zone = [c - w / 2, c + w / 2]; hack.speed = 1.1 + hack.round * .55; }
function hackPress() {
  if (!hack) return;
  const ok = hack.pos >= hack.zone[0] && hack.pos <= hack.zone[1];
  if (!ok) { closeHack(false); return; }
  hack.round++; A.shake && A.shake(.1);
  if (hack.round >= 3) { closeHack(true); return; }
  newZone(); renderHack();
}
function closeHack(ok) {
  const b = hack.b; hack = null; hackEl.classList.add('hidden'); b.cd = 150;
  const hero = supState().align === 'hero', s = supState();
  if (!ok) { addWanted(1, 'alarme de piratage'); A.toast('Piratage raté : l’alarme sonne !', true); return; }
  actState().hacks++;
  if (hero) { addMoney(600, 'Piratage d’un réseau de gang'); s.karma = clamp(s.karma + 5, -100, 100); A.toast('Réseau du gang coupé · +600 CHF · réputation héros +5'); }
  else { addMoney(1200, 'Distributeur vidé'); s.karma = clamp(s.karma - 5, -100, 100); addWanted(1, 'distributeur piraté'); A.toast('Distributeur vidé · +1 200 CHF · la Garde te cherche'); }
  addStyle(250, 'Piratage');
}
function renderHack() {
  if (!hack) return;
  const z = hackEl.querySelector('.hk-z'), c = hackEl.querySelector('.hk-c');
  z.style.left = hack.zone[0] * 100 + '%'; z.style.width = (hack.zone[1] - hack.zone[0]) * 100 + '%';
  c.style.left = hack.pos * 100 + '%';
  hackEl.querySelector('.hk-r').textContent = 'Couche ' + (hack.round + 1) + '/3';
}
function hackTick(dt) {
  const p = A.pl;
  for (const b of bornes) {
    if (b.cd > 0) b.cd -= dt;
    const ready = b.cd <= 0; b.scr.material.color.setHex(ready ? 0x3aff9a : 0xff4a3a); b.l.color.setHex(ready ? 0x3aff9a : 0xff4a3a);
    if (!hack && !p.car && !A.inside() && Math.hypot(p.x - b.x, p.z - b.z) < 2.2) A.prompt(ready ? '<b>E</b> pirater la borne' : 'Borne verrouillée (' + Math.ceil(b.cd) + ' s)', ready ? () => openHack(b) : null);
  }
  if (!hack) return;
  hack.pos += hack.dir * hack.speed * dt; if (hack.pos > 1) { hack.pos = 1; hack.dir = -1; } if (hack.pos < 0) { hack.pos = 0; hack.dir = 1; }
  if (Math.hypot(p.x - hack.b.x, p.z - hack.b.z) > 6) { hack = null; hackEl.classList.add('hidden'); return; }
  renderHack();
}

// ------------------------------------------------------------------ init, boucle, carte, panneau
export function initActivities(api) {
  A = api; actState();
  const hud = document.getElementById('hud');
  styleEl = document.createElement('div'); styleEl.id = 'style'; styleEl.className = 'hidden';
  styleEl.innerHTML = '<b>C</b><div><span></span><small></small><em><i></i></em></div>'; hud.appendChild(styleEl);
  raceEl = document.createElement('div'); raceEl.id = 'race'; raceEl.className = 'hidden'; raceEl.innerHTML = '<b></b><span></span>'; hud.appendChild(raceEl);
  hackEl = document.createElement('div'); hackEl.id = 'hack'; hackEl.className = 'hidden';
  hackEl.innerHTML = '<div class="hk-t"></div><div class="hk-s"></div><div class="hk-bar"><div class="hk-z"></div><div class="hk-c"></div></div><div class="hk-f"><span class="hk-r"></span><button type="button" class="hk-go">PIRATER</button><button type="button" class="hk-x">Annuler</button></div>';
  document.body.appendChild(hackEl);
  const go = hackEl.querySelector('.hk-go');
  go.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); hackPress(); });
  hackEl.querySelector('.hk-x').addEventListener('click', e => { e.stopPropagation(); if (hack) { hack = null; hackEl.classList.add('hidden'); } });
  addEventListener('keydown', e => { if (!hack) return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) hackPress(); } if (e.code === 'Escape') { hack = null; hackEl.classList.add('hidden'); } }, true);
  COURSES.forEach(makePad); BORNES.forEach(makeBorne);
  lastWrecks = supState().wrecks || 0; lastEnergy = supState().spent || 0;
  ready = true;
}
export function activitiesTick(dt) {
  if (!ready || !A) return;
  styleTick(dt); raceTick(dt); hackTick(dt);
}
export function activitiesMini(dot) {
  if (!ready) return;
  for (const p of pads) dot(p.x, p.z, '#5ad8ff', 4.5);
  for (const b of bornes) if (b.cd <= 0) dot(b.x, b.z, '#3aff9a', 4);
  if (race) { const q = race.pts[race.i]; if (q) dot(q.x, q.z, '#ffd36a', 6); }
}
export const activityBusy = () => !!hack;
export function activitiesPanel() {
  const a = actState(), r = rankOf(a.best);
  return `<h4 class="emp-sub">Activités · défis libres</h4>`
    + `<p style="color:var(--muted);margin:2px 0 6px">Record de style : <b style="color:${r[2]}">${a.best} pts (rang ${r[0]})</b> · courses terminées : ${a.races} · bornes piratées : ${a.hacks}</p>`
    + COURSES.map(c => `<div class="sk"><span><b style="color:#5ad8ff">◎</b> ${c.name}</span><span style="color:var(--muted)">${a.rec[c.id] ? 'record ' + a.rec[c.id].toFixed(1) + ' s' : 'pas encore courue'} · départ à ${PL[c.at].name}</span><span></span></div>`).join('')
    + `<p style="color:var(--muted);margin:6px 0">Combos : enchaîne neutralisations, pouvoirs, épaves, vol rapide et anneaux sans pause de plus de 4 s pour monter de C à S. À la fin du combo, les points sont payés en CHF.</p>`;
}
export const ACT_DBG = { pads: () => pads, bornes: () => bornes, hack: () => hack, race: () => race, combo };
export const raceOn = () => !!race;
