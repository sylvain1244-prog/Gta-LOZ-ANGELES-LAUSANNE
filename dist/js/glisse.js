// Glisse & conduite (phase 3) : surf sur le toit des voitures (figures, score), conduite super-chargée
// (boost d'énergie, drift explosif, super-saut, tremplins). L'état durable vit dans S.sup.gl.
import { THREE, scene, clamp, rand } from './core.js';
import { groundAt } from './world.js';
import { S, addMoney } from './game.js';
import { CARS } from './vehicle.js';
import { animate } from './human.js';
import { supState, isOn, owned, wave, stopFly } from './powers.js';
import { addStyle } from './activities.js';
import { PL } from './mission.js';

let A = null, ready = false;
const gl = () => { const s = supState(); if (!s.gl) s.gl = { surfBest: 0, tricks: 0, jumps: 0, drifts: 0 }; return s.gl; };
const keys = {};
const spend = v => { const s = supState(); s.spent = (s.spent || 0) + v; return true; }; // v53 : pouvoirs illimités

// ------------------------------------------------------------------ surf sur les voitures
const TRICKS = ['Vrille', 'Salto arrière', 'Grab du capot', 'Pirouette', 'Superman', 'Planche du Léman'];
let surf = null, surfEl = null;
function canSurf(c) { return c && !c.bike && !c.wreck && c !== A.pl.car && c.g.visible; }
function startSurf(c) {
  const p = A.pl; if (!canSurf(c)) return;
  if (p.fly) stopFly(false);
  surf = { c, t: 0, acc: 0, spin: 0, trickCd: 0, pts: 0, ox: 0 };
  if (c.ai) { surf.v0 = c.ai.v; c.ai.v = Math.max(c.ai.v, 17); }
  A.toast(document.body.classList.contains('touch') ? 'Surf ! ACTION = figure · SAUT = descendre' : 'Surf ! E = figure · Espace = sauter'); surfEl.classList.remove('hidden');
}
function endSurf(jump) {
  const s = surf; if (!s) return; surf = null; surfEl.classList.add('hidden');
  if (s.c.ai && s.v0) s.c.ai.v = s.v0;
  const p = A.pl;
  if (jump) { p.vy = 10; p.ground = false; addStyle(80, 'Saut du toit'); }
  const g = gl(); if (s.pts > g.surfBest) { g.surfBest = Math.round(s.pts); if (s.pts > 200) A.toast('Record de surf : ' + Math.round(s.pts) + ' pts'); }
  if (p.hm) p.hm.g.rotation.set(0, p.hm.g.rotation.y, 0);
}
function trick() {
  if (!surf || surf.trickCd > 0) return;
  const sp = Math.abs(surf.c.speed || 0), name = TRICKS[Math.random() * TRICKS.length | 0], v = Math.round(120 + sp * 12);
  surf.spin = 1; surf.trickCd = .8; surf.pts += v; gl().tricks++;
  addStyle(v, name); A.shake && A.shake(.12);
}
function surfTick(dt) {
  const p = A.pl;
  if (!surf) {
    if (p.car || A.inside() || !isOn()) return;
    // se poser sur un toit en descendant, ou monter depuis le trottoir
    for (const c of CARS) {
      if (!canSurf(c)) continue;
      const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue;
      const fx = Math.sin(c.h), fz = Math.cos(c.h), lon = dx * fx + dz * fz, lat = dx * fz - dz * fx;
      const above = p.y - c.y;
      if (Math.abs(lon) < 2.2 && Math.abs(lat) < 1.2 && above > .9 && above < 4 && (p.vy || 0) <= 0 && !p.ground) { startSurf(c); return; }
      if (Math.hypot(dx, dz) < 3.4 && above < .9) { A.prompt('<b>E</b> surfer sur le toit · <b>F</b> monter dedans', () => startSurf(c)); return; }
    }
    return;
  }
  const c = surf.c;
  if (!canSurf(c) || p.car || A.inside()) { endSurf(false); return; }
  if (p.fly) { endSurf(false); return; }
  surf.t += dt; surf.trickCd -= dt;
  const fx = Math.sin(c.h), fz = Math.cos(c.h), roof = c.y + 1.5;
  p.x = c.x + fz * surf.ox; p.z = c.z - fx * surf.ox; p.y = roof; p.vy = 0; p.ground = true;
  if (p.hm) {
    p.hm.g.position.set(p.x, p.y, p.z);
    if (surf.spin > 0) surf.spin = Math.max(0, surf.spin - dt * 1.6);
    p.hm.g.rotation.set(0, c.h + Math.PI / 2 + (1 - surf.spin) * Math.PI * 2 * (surf.spin > 0 ? 1 : 0), Math.sin(surf.t * 2.3) * .08 - (c.yawRate || 0) * .25);
    animate(p.hm, surf.spin > 0 ? 'jump' : 'crouch', dt);
  }
  // score : plus la voiture va vite, plus ça rapporte
  const sp = Math.abs(c.speed || Math.hypot(c.vx || 0, c.vz || 0));
  surf.acc += dt; if (surf.acc >= 1) { surf.acc = 0; const v = Math.round(10 + sp * 3); surf.pts += v; addStyle(v, 'Surf ' + Math.round(sp * 3.6) + ' km/h'); }
  A.prompt(document.body.classList.contains('touch') ? 'Figure' : '<b>E</b> figure · <b>Espace</b> sauter', trick);
  surfEl.querySelector('b').textContent = 'SURF · ' + Math.round(sp * 3.6) + ' km/h';
  surfEl.querySelector('span').textContent = Math.round(surf.pts) + ' pts';
  if (keys.jumpEdge) endSurf(true);
}

// ------------------------------------------------------------------ conduite super-chargée
let carEl = null, boostHold = false, jumpEdge = false, driftT = 0, driftAcc = 0, flames = null, nitroAcc = 0;
const RAMPS = [{ at: 'flon', dx: 30, dz: 10 }, { at: 'riponne', dx: -20, dz: 25 }, { at: 'stf', dx: 25, dz: -20 }, { at: 'cath', dx: -30, dz: 15 }];
let ramps = [];
function makeFlames() {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x5ad8ff, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending });
  const cg = new THREE.ConeGeometry(.22, 1.4, 10); cg.rotateX(-Math.PI / 2); cg.translate(0, 0, -.7);
  for (const x of [-.45, .45]) { const f = new THREE.Mesh(cg, m); f.position.set(x, .45, 0); g.add(f); }
  const l = new THREE.PointLight(0x5ad8ff, 5, 8, 2); l.position.set(0, .6, -1); g.add(l);
  g.visible = false; scene.add(g); return g;
}
function air(c) { return c._jy > 0 || c._jv > 0; }
function launch(c, v, label) { c._jv = v; c._jy = Math.max(c._jy || 0, .05); c._air = 0; addStyle(150, label); gl().jumps++; }
function driveTick(dt) {
  const p = A.pl, c = p.car;
  carEl.classList.toggle('hidden', !c || !isOn());
  if (!c) { if (flames) flames.visible = false; driftT = 0; return; }
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  // boost d'énergie (pouvoir super-vitesse)
  const boosting = (boostHold || keys.KeyB) && isOn() && owned('vitesse') && supState().energy > 1;
  if (boosting) {
    supState().energy = Math.max(0, supState().energy - 14 * dt);
    const vf = c.vx * fx + c.vz * fz; if (vf < 75) { c.vx += fx * 32 * dt; c.vz += fz * 32 * dt; }
    nitroAcc += dt; if (nitroAcc > .8) { nitroAcc = 0; addStyle(30, 'Boost'); }
    A.shake && A.shake(.06);
  }
  if (!flames) flames = makeFlames();
  flames.visible = boosting; if (boosting) { const L = (c.M ? c.M.len : 4.5) / 2; flames.position.set(c.x - fx * L, c.y, c.z - fz * L); flames.rotation.set(0, c.h, 0); flames.children.forEach((f, i) => i < 2 && f.scale.set(1, 1, .7 + Math.random() * .6)); }
  carEl.querySelector('#cb-boost').classList.toggle('on', boosting);
  // drift : glisse latérale à bonne vitesse, explosion au relâchement d'un long drift
  const sp = Math.abs(c.speed || 0);
  if ((c.slide || 0) > 3.5 && sp > 9 && !air(c)) { driftT += dt; driftAcc += dt; if (driftAcc > .6) { driftAcc = 0; addStyle(Math.round(40 + sp * 2), 'Drift'); } }
  else if (driftT > 0) {
    if (driftT > 1.4 && isOn()) { wave(c.x, c.y, c.z, 9, .9, true); addStyle(300, 'DRIFT EXPLOSIF'); gl().drifts++; A.toast('Drift explosif !'); }
    driftT = 0; driftAcc = 0;
  }
  // super-saut et tremplins
  if ((jumpEdge || keys.jumpCar) && !air(c) && isOn()) { if (spend(15)) launch(c, 11, 'Super-saut'); else A.toast('Pas assez d’énergie', true); }
  jumpEdge = false; keys.jumpCar = false;
  if (!air(c) && sp > 12) for (const r of ramps) if (Math.hypot(c.x - r.x, c.z - r.z) < 3) { launch(c, 5 + sp * .28, 'Tremplin'); break; }
  if (air(c)) {
    c._air += dt; c._jv -= 22 * dt; c._jy += c._jv * dt;
    if (c._jy <= 0) {
      const t = c._air; c._jy = 0; c._jv = 0; A.shake && A.shake(.4);
      addStyle(Math.round(t * 200), 'Réception ' + t.toFixed(1) + ' s');
      if (t > 1.3 && isOn()) wave(c.x, c.y, c.z, 8, .8, true);
    }
    const gy = groundAt(c.x, c.z, c.y); c.y = gy + Math.max(0, c._jy); c.g.position.y = c.y; c.g.rotation.x = -clamp(c._jv * .02, -.25, .25); p.y = c.y;
  }
}

// ------------------------------------------------------------------ init, boucle, carte
export function initGlisse(api) {
  A = api; gl();
  const hud = document.getElementById('hud');
  surfEl = document.createElement('div'); surfEl.id = 'surf'; surfEl.className = 'hidden'; surfEl.innerHTML = '<b></b><span></span>'; hud.appendChild(surfEl);
  carEl = document.createElement('div'); carEl.id = 'cbar'; carEl.className = 'hidden';
  carEl.innerHTML = '<button type="button" class="tbtn2 pb" id="cb-boost"><i>⚡</i><span>BOOST</span></button><button type="button" class="tbtn2 pb" id="cb-jump"><i>⤒</i><span>SUPER-SAUT</span></button>';
  (document.getElementById('touch') || hud).appendChild(carEl);
  const b = carEl.querySelector('#cb-boost'), j = carEl.querySelector('#cb-jump');
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); boostHold = true; });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { boostHold = false; });
  j.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); jumpEdge = true; });
  addEventListener('keydown', e => {
    if (S.state !== 'play') return;
    if (e.code === 'KeyB' && A.pl.car) keys.KeyB = true;
    if (e.code === 'KeyN' && A.pl.car && !e.repeat) keys.jumpCar = true;
    if (e.code === 'Space' && surf && !e.repeat) keys.jumpEdge = true;
  });
  addEventListener('keyup', e => { if (e.code === 'KeyB') keys.KeyB = false; });
  const bj = document.getElementById('b-jump'); if (bj) bj.addEventListener('pointerdown', () => { if (surf) keys.jumpEdge = true; });
  placeRamps(PL);
  ready = true;
}
function placeRamps(PL) {
  const geo = new THREE.BufferGeometry();
  { const w = 1.8, l = 3, h = .9; const v = [-w, 0, -l, w, 0, -l, -w, h, 0, w, h, 0, -w, 0, l, w, 0, l];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]); geo.computeVertexNormals(); }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffd36a, emissive: 0x5a3a00, emissiveIntensity: .4, roughness: .6, side: THREE.DoubleSide });
  for (const r of RAMPS) {
    const q = A.snapToCarRoad(PL[r.at].x + r.dx, PL[r.at].z + r.dz); if (!q) continue;
    const y = groundAt(q.x, q.z, (q.y ?? 0) + 2), m = new THREE.Mesh(geo, mat);
    m.position.set(q.x, y + .02, q.z); m.rotation.y = q.h || 0; m.receiveShadow = true; scene.add(m);
    ramps.push({ x: q.x, z: q.z, m });
  }
}
export function glisseTick(dt) { if (!ready || !A) return; surfTick(dt); driveTick(dt); keys.jumpEdge = false; }
export function glisseMini(dot) { for (const r of ramps) dot(r.x, r.z, '#ffb03a', 4); }
export function glissePanel() {
  const g = gl();
  return `<h4 class="emp-sub">Glisse et conduite</h4><p style="color:var(--muted);margin:2px 0 6px">Record de surf : <b style="color:var(--gold)">${g.surfBest} pts</b> · figures : ${g.tricks} · sauts : ${g.jumps} · drifts explosifs : ${g.drifts}.<br>Surf : pose-toi sur le toit d’une voiture (ou <b>E</b> à côté), <b>E</b> pour une figure, <b>Espace</b> pour sauter. En voiture : <b>B</b> boost (maintenir), <b>N</b> super-saut, frein à main pour drifter, tremplins jaunes sur les routes (points orange).</p>`;
}
export const surfing = () => !!surf;
export const GL_DBG = { surf: () => surf, ramps, start: c => startSurf(c), trick, end: j => endSurf(j) };
