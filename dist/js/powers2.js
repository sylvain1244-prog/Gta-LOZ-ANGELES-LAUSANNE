// Cinq nouveaux super-pouvoirs, disponibles dès le départ :
//  - Clones d'ombre ([) : deux doubles sombres combattent à tes côtés 12 s
//  - Singularité (]) : un mini trou noir aspire et broie les ennemis devant toi
//  - Frappe sismique (;) : bond puis impact au sol qui fend le bitume (en vol : piqué foudroyant)
//  - Aura de soin (') : 8 s de soin pour toi, et les passants à terre se relèvent
//  - Pas de l'éclair (Alt gauche) : éclair instantané de 18 m vers l'avant, qui frappe tout sur le trajet
import { THREE, scene, rand } from './core.js';
import { groundAt, solidAt } from './world.js';
import { S } from './game.js';
import { HOSTILES } from './weapons.js';
import { PEDS } from './npc.js';
import { makeHuman, animate } from './human.js';
import { supState, isOn, ring, emit, damageHostile, spend, boomSound, wave, stopFly } from './powers.js';
import { addStyle } from './activities.js';

let A = null;
export const P2 = { clone: 35, singul: 40, seisme: 30, aura: 30, eclair: 20 };
const NAMES = { clone: 'Clones d’ombre', singul: 'Singularité', seisme: 'Frappe sismique', aura: 'Aura de soin', eclair: 'Pas de l’éclair' };
const clones = [], holes = []; let slam = null, auraT = 0, auraMesh = null, cdT = {};
const fwd = () => { const y = A.yaw(); return { x: -Math.sin(y), z: -Math.cos(y) }; };

export function firePower2(k) {
  const p = A.pl;
  if (!isOn()) { A.toast('Pouvoirs coupés · active-les d’abord', true); return; }
  if (p.car || A.busyUI()) return;
  if (A.inside() && k !== 'aura') { A.toast(NAMES[k] + ' : pas assez de place ici. Sors dans la rue.', true); return; } // v49 : l'aura de soin marche aussi en intérieur
  if ((cdT[k] || 0) > 0) return;
  if (!spend(P2[k])) { A.toast('Pas assez d’énergie pour ' + NAMES[k], true); return; }
  cdT[k] = .6;
  ({ clone: castClones, singul: castHole, seisme: castSlam, aura: castAura, eclair: castBolt })[k]();
}
// ------------------------------------------------------------------ clones d'ombre
function castClones() {
  const p = A.pl;
  for (const c of clones) scene.remove(c.hm.g); clones.length = 0;
  for (const s of [-1, 1]) {
    const hm = makeHuman({ skin: 5, hair: 3, hairCol: 0, beard: 0, build: 2, outfit: 2, shoes: 0, watch: false, chain: false });
    hm.g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .78; if (o.material.color) o.material.color.multiplyScalar(.18); if (o.material.emissive) { o.material.emissive.setHex(0x6a2ad8); o.material.emissiveIntensity = .9; } } });
    const f = fwd(), x = p.x + f.z * s * 1.6, z = p.z - f.x * s * 1.6; hm.g.position.set(x, p.y, z); scene.add(hm.g);
    clones.push({ hm, x, z, y: p.y, t: 12, hitT: rand(.2, .6), side: s });
    ring(x, p.y + .1, z, 2, 0x9b5cff, .5);
  }
  A.toast('Clones d’ombre : ils frappent tes ennemis 12 s');
}
function clonesTick(dt) {
  const p = A.pl;
  for (const c of clones) {
    c.t -= dt;
    let tgt = null, bd = 22; for (const h of HOSTILES) if (!h.dead && h.hm.g.visible) { const d = Math.hypot(h.x - c.x, h.z - c.z); if (d < bd) { bd = d; tgt = h; } }
    const f = fwd(), hx = tgt ? tgt.x : p.x + f.z * c.side * 1.8 - f.x * 1.2, hz = tgt ? tgt.z : p.z - f.x * c.side * 1.8 - f.z * 1.2;
    const dx = hx - c.x, dz = hz - c.z, l = Math.hypot(dx, dz), sp = tgt ? 9 : 7;
    let st = 'idle';
    if (l > (tgt ? 1.6 : .6)) { const m = Math.min(l, sp * dt); c.x += dx / l * m; c.z += dz / l * m; st = 'run'; }
    c.y = groundAt(c.x, c.z, Math.max(c.y, p.y) + 2); c.hm.g.position.set(c.x, c.y, c.z); if (l > .1) c.hm.g.rotation.y = Math.atan2(dx, dz);
    if (tgt && l < 2.2) { st = 'aim'; c.hitT -= dt; if (c.hitT <= 0) { c.hitT = .55; damageHostile(tgt, 34); emit(tgt.x, tgt.y + 1.2, tgt.z, rand(-2, 2), rand(1, 3), rand(-2, 2), .4, 0x9b4dff); } }
    animate(c.hm, st, dt);
    if (c.t < 1) c.hm.g.traverse(o => { if (o.isMesh) o.material.opacity = Math.max(0, c.t) * .78; });
  }
  for (let i = clones.length - 1; i >= 0; i--) if (clones[i].t <= 0) { ring(clones[i].x, clones[i].y + .1, clones[i].z, 1.5, 0x9b5cff, .4); scene.remove(clones[i].hm.g); clones.splice(i, 1); }
}
// ------------------------------------------------------------------ singularité
const holeG = new THREE.SphereGeometry(1, 24, 16);
function castHole() {
  const p = A.pl, f = fwd(); let x = p.x + f.x * 12, z = p.z + f.z * 12;
  for (let d = 2; d <= 12; d += 1) if (solidAt(p.x + f.x * d, p.z + f.z * d, p.y + 1.5)) { x = p.x + f.x * (d - 1.5); z = p.z + f.z * (d - 1.5); break; }
  const y = groundAt(x, z, p.y + 2) + 2.2;
  const core = new THREE.Mesh(holeG, new THREE.MeshBasicMaterial({ color: 0x000000 }));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.7, .25, 10, 40), new THREE.MeshBasicMaterial({ color: 0xb46cff, transparent: true, opacity: .85, toneMapped: false }));
  const g = new THREE.Group(); g.add(core); g.add(halo); g.position.set(x, y, z); scene.add(g);
  const lt = new THREE.PointLight(0x9b5cff, 8, 18, 1.5); g.add(lt);
  holes.push({ g, halo, x, y, z, t: 4.2 });
  boomSound(.4); A.toast('Singularité !');
}
function holesTick(dt) {
  for (const H of holes) {
    H.t -= dt; const k = Math.min(1, (4.2 - H.t) * 3); H.g.scale.setScalar(.2 + k * .8 + Math.sin(H.t * 20) * .04);
    H.halo.rotation.x += dt * 3; H.halo.rotation.y += dt * 5;
    for (let i = 0; i < 4; i++) { const a = rand(0, 6.28), r = rand(4, 8); emit(H.x + Math.cos(a) * r, H.y + rand(-2, 2), H.z + Math.sin(a) * r, -Math.cos(a) * r * 1.4, rand(-1, 1), -Math.sin(a) * r * 1.4, .6, 0xb46cff); }
    for (const h of HOSTILES) { if (h.dead) continue; const dx = H.x - h.x, dz = H.z - h.z, d = Math.hypot(dx, dz); if (d < 14 && d > .8) { const pull = (h.gang === 'boss' ? 2 : 9) * dt; h.x += dx / d * pull; h.z += dz / d * pull; h.hm.g.position.x = h.x; h.hm.g.position.z = h.z; } if (d < 3.2) { h.sDmg = (h.sDmg || 0) + dt; if (h.sDmg > .25) { h.sDmg = 0; damageHostile(h, 22); } } }
    for (const q of PEDS) { if (q.down) continue; const dx = H.x - q.x, dz = H.z - q.z, d = Math.hypot(dx, dz); if (d < 9 && d > 1.5) { q.x += dx / d * 3 * dt; q.z += dz / d * 3 * dt; } }
    if (H.t <= 0) { wave(H.x, H.y - 2, H.z, 9, .8, true); scene.remove(H.g); addStyle(150, 'Singularité'); }
  }
  for (let i = holes.length - 1; i >= 0; i--) if (holes[i].t <= 0) holes.splice(i, 1);
}
// ------------------------------------------------------------------ frappe sismique
function castSlam() {
  const p = A.pl;
  if (p.fly) stopFly(true);
  const alt = p.y - groundAt(p.x, p.z, p.y);
  if (alt > 3) { p.vy = -38; slam = { dive: true, from: alt }; }
  else { p.vy = 13; p.ground = false; p.y += .2; slam = { up: .45 }; }
  A.toast('Frappe sismique !');
}
function slamTick(dt) {
  if (!slam) return; const p = A.pl;
  if (slam.up !== undefined) { slam.up -= dt; if (slam.up <= 0) { p.vy = -34; slam = { dive: true, from: 6 }; } return; }
  emit(p.x, p.y + 1, p.z, rand(-1, 1), 4, rand(-1, 1), .3, 0xffd36a);
  if (p.ground || p.y - groundAt(p.x, p.z, p.y) < .3) {
    const r = Math.min(18, 10 + slam.from * .15); slam = null;
    wave(p.x, p.y, p.z, r, 1.5, true); A.shake && A.shake(1);
    // fissures au sol
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + rand(-.2, .2), L = rand(r * .5, r), m = new THREE.Mesh(new THREE.BoxGeometry(.35, .08, L), new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false })); m.position.set(p.x + Math.sin(a) * L / 2, p.y + .05, p.z + Math.cos(a) * L / 2); m.rotation.y = a; scene.add(m); setTimeout(() => scene.remove(m), 2200); }
    addStyle(120, 'Frappe sismique');
  }
}
// ------------------------------------------------------------------ aura de soin
function castAura() {
  auraT = 8;
  if (!auraMesh) { auraMesh = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, .1, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0x6affb0, transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(auraMesh); }
  let up = 0; const p = A.pl;
  for (const q of PEDS) if (q.down && Math.hypot(q.x - p.x, q.z - p.z) < 14) { q.down = false; q.hm.g.rotation.z = 0; q.hm.g.position.y = q.y; up++; }
  if (up) { const s = supState(); s.karma = Math.min(100, s.karma + up * 2); addStyle(80 * up, 'Passants soignés'); }
  A.toast('Aura de soin' + (up ? ' · ' + up + ' passant' + (up > 1 ? 's' : '') + ' relevé' + (up > 1 ? 's' : '') : ''));
}
function auraTick(dt) {
  if (!auraMesh) return; auraMesh.visible = auraT > 0; if (auraT <= 0) return;
  auraT -= dt; const p = A.pl, t = performance.now() * .001;
  S.hp = Math.min(100, S.hp + 9 * dt);
  auraMesh.position.set(p.x, p.y + .3 + (t * 1.5 % 2), p.z); auraMesh.material.opacity = .35 * (1 - (t * 1.5 % 2) / 2);
  if (Math.random() < .5) emit(p.x + rand(-1.5, 1.5), p.y + .3, p.z + rand(-1.5, 1.5), 0, rand(1.5, 3), 0, .8, 0x6affb0);
}
// ------------------------------------------------------------------ pas de l'éclair
function castBolt() {
  const p = A.pl, f = fwd(); let d = 0;
  for (let k = 1; k <= 18; k++) { if (solidAt(p.x + f.x * k, p.z + f.z * k, p.y + 1)) break; d = k; }
  if (d < 2) { A.toast('Trop près d’un mur', true); supState().energy += P2.eclair; return; }
  const x0 = p.x, z0 = p.z, y0 = p.y;
  p.x += f.x * d; p.z += f.z * d; p.y = groundAt(p.x, p.z, p.y + 2) + (p.fly ? 2 : 0);
  let n = 0;
  for (const h of HOSTILES) { if (h.dead) continue; const t = Math.max(0, Math.min(1, ((h.x - x0) * f.x + (h.z - z0) * f.z) / d)), px = x0 + f.x * d * t, pz = z0 + f.z * d * t; if (Math.hypot(h.x - px, h.z - pz) < 2.2) { damageHostile(h, 70); n++; } }
  for (let i = 0; i <= 24; i++) { const t = i / 24; emit(x0 + f.x * d * t + rand(-.3, .3), y0 + 1 + rand(-.4, .6), z0 + f.z * d * t + rand(-.3, .3), rand(-1, 1), rand(0, 2), rand(-1, 1), .45, 0xbfe8ff); }
  ring(p.x, p.y + .1, p.z, 2.5, 0xbfe8ff, .4); boomSound(.3); A.shake && A.shake(.2);
  if (n) addStyle(90 * n, 'Pas de l’éclair');
}
// ------------------------------------------------------------------ init, boucle
export function initPowers2(api) {
  A = api;
  addEventListener('keydown', e => {
    if (e.repeat || S.state !== 'play') return;
    const k = { BracketLeft: 'clone', BracketRight: 'singul', Semicolon: 'seisme', Quote: 'aura', AltLeft: 'eclair', Backslash: 'aura' }[e.code];
    if (k) { e.preventDefault(); firePower2(k); }
  });
}
export function powers2Tick(dt) {
  if (!A) return;
  for (const k in cdT) cdT[k] -= dt;
  clonesTick(dt); holesTick(dt); slamTick(dt); auraTick(dt);
}
