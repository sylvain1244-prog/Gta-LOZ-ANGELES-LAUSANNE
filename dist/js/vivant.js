// v28 « Ville vivante » : chiens, chats et pigeons qui vivent dans les rues, et un chien à adopter
// qui te suit partout. Plus la végétation des jardins en terrasses (talus de la ville).
// Tout est instancié (une poignée d'appels de rendu) pour rester fluide sur téléphone.
import { THREE, scene, hash } from './core.js';
import { W, groundAt, solidAt } from './world.js';
import { PARKS57, parkAt } from './parcs.js';

let A = null, ready = false;
const rnd = (a, b) => a + Math.random() * (b - a);
const M = new THREE.Matrix4(), P = new THREE.Matrix4(), R = new THREE.Matrix4(), T = new THREE.Matrix4(), Sm = new THREE.Matrix4();
const Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sv = new THREE.Vector3(), E = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const box = (w, h, d, ty = 0) => new THREE.BoxGeometry(w, h, d).translate(0, ty, 0);

// ------------------------------------------------------------------ espèces (pièces : géométrie + position locale)
// le pivot des pattes et de la queue est à leur attache : on les fait pivoter pour marcher / remuer
const DOG = {
  parts: { body: [box(.34, .32, .78), [0, .55, 0]], head: [box(.26, .26, .3), [0, .78, .46]], snout: [box(.15, .12, .18), [0, .72, .66]],
    ear: [box(.08, .15, .05, -.06), null], tail: [new THREE.CylinderGeometry(.025, .045, .36, 5).translate(0, .18, 0), [0, .66, -.38]], leg: [box(.1, .42, .1, -.21), null] },
  ears: [[-.1, .92, .42], [.1, .92, .42]], legs: [[-.11, .44, .27], [.11, .44, .27], [-.11, .44, -.27], [.11, .44, -.27]],
  cols: [0xc8924a, 0x2a2420, 0xf2ead8, 0x8a5a30, 0xd8c8a0, 0x5a5048, 0xe0b060], walk: 1.5, run: 5.2,
};
const CAT = {
  parts: { body: [box(.2, .2, .48), [0, .3, 0]], head: [box(.18, .17, .17), [0, .44, .29]], snout: [box(.08, .06, .06), [0, .4, .39]],
    ear: [new THREE.ConeGeometry(.045, .1, 4).translate(0, .05, 0), null], tail: [new THREE.CylinderGeometry(.018, .025, .42, 5).translate(0, .21, 0), [0, .36, -.23]], leg: [box(.06, .24, .06, -.12), null] },
  ears: [[-.06, .52, .28], [.06, .52, .28]], legs: [[-.07, .24, .17], [.07, .24, .17], [-.07, .24, -.17], [.07, .24, -.17]],
  cols: [0x2a2a2a, 0xe08a3a, 0xf4f0e8, 0x8a8a90, 0xc8a070, 0x5a4030], walk: 1.1, run: 6,
};
const NAMES = ['Rex', 'Filou', 'Pépite', 'Caramel', 'Oscar', 'Lola', 'Gaston', 'Biscotte', 'Nala', 'Moka', 'Pixel', 'Tonnerre'];

function species(def, n, matOpts) {
  const mats = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, ...matOpts });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: .7 });
  const im = {};
  for (const k in def.parts) { const cnt = k === 'leg' ? n * 4 : k === 'ear' ? n * 2 : n; const m = new THREE.InstancedMesh(def.parts[k][0], k === 'snout' ? dark : mats, cnt); m.frustumCulled = false; m.castShadow = k === 'body'; scene.add(m); im[k] = m; }
  return { def, im, list: [] };
}
function colorize(sp) {
  const c = new THREE.Color();
  sp.list.forEach((a, i) => { c.set(a.col); for (const k of ['body', 'head', 'tail']) sp.im[k].setColorAt(i, c); for (let j = 0; j < 4; j++) sp.im.leg.setColorAt(i * 4 + j, c); for (let j = 0; j < 2; j++) sp.im.ear.setColorAt(i * 2 + j, c.clone().multiplyScalar(a.earK)); });
  for (const k in sp.im) if (sp.im[k].instanceColor) sp.im[k].instanceColor.needsUpdate = true;
}
function pose(sp) {
  const d = sp.def;
  sp.list.forEach((a, i) => {
    if (!a.vis) { for (const k in sp.im) { const per = k === 'leg' ? 4 : k === 'ear' ? 2 : 1; for (let j = 0; j < per; j++) sp.im[k].setMatrixAt(i * per + j, ZERO); } return; }
    E.set(0, a.yaw, 0); Q.setFromEuler(E); V.set(a.x, a.y + (a.sit ? -.08 * a.s : 0), a.z); Sv.setScalar(a.s); M.compose(V, Q, Sv);
    const sw = Math.sin(a.ph) * Math.min(1, a.spd / 2) * .7, bob = Math.abs(Math.sin(a.ph)) * .03 * Math.min(1, a.spd);
    const put = (k, idx, off, rx = 0, rz = 0) => { T.makeTranslation(off[0], off[1] + (k === 'leg' ? 0 : bob), off[2]); E.set(rx, 0, rz); R.makeRotationFromEuler(E); P.multiplyMatrices(M, T).multiply(R); sp.im[k].setMatrixAt(idx, P); };
    put('body', i, d.parts.body[1], a.sit ? -.25 : 0); put('head', i, d.parts.head[1], a.headR || 0); put('snout', i, d.parts.snout[1], a.headR || 0);
    put('tail', i, d.parts.tail[1], (a.tailUp ?? -.9) + (a.sit ? .4 : 0), Math.sin(a.wagT) * a.wag);
    d.ears.forEach((o, j) => put('ear', i * 2 + j, o, 0, (j ? -1 : 1) * a.earR));
    d.legs.forEach((o, j) => put('leg', i * 4 + j, o, a.sit && j > 1 ? -1.2 : (j === 0 || j === 3 ? sw : -sw)));
  });
  for (const k in sp.im) sp.im[k].instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------ pigeons (corps + 2 ailes)
let pig = null;
function pigeons(nFlocks, per) {
  const body = new THREE.SphereGeometry(.13, 8, 6).scale(1, .9, 1.5), wing = box(.32, .02, .16).translate(.16, 0, 0);
  const bm = new THREE.MeshStandardMaterial({ color: 0x8a8f9a, roughness: .8 }), wm = new THREE.MeshStandardMaterial({ color: 0x6a707c, roughness: .8 });
  const N = nFlocks * per; pig = { b: new THREE.InstancedMesh(body, bm, N), w: new THREE.InstancedMesh(wing, wm, N * 2), flocks: [], per };
  pig.b.frustumCulled = pig.w.frustumCulled = false; scene.add(pig.b, pig.w);
  const c = new THREE.Color(); for (let i = 0; i < N; i++) pig.b.setColorAt(i, c.set([0x8a8f9a, 0x9aa0a8, 0x6a6e78, 0xd8d8d8, 0x7a6a5a][i % 5]));
  for (let f = 0; f < nFlocks; f++) pig.flocks.push({ x: 1e9, z: 0, fly: 0, birds: Array.from({ length: per }, () => ({ dx: rnd(-3, 3), dz: rnd(-3, 3), x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: rnd(0, 6.3), ph: rnd(0, 6), peck: rnd(0, 3) })) });
}
function placeFlock(f, near) {
  const p = A.pl;
  const qs = quietSpot(p.x, p.z, near ? 12 : 40, near ? 30 : 100);
  if (qs) { f.x = qs.x; f.z = qs.z; f.gy = qs.y; }
  else for (let k = 0; k < 8; k++) { const a = rnd(0, 6.28), d = near ? rnd(12, 30) : rnd(40, 100), q = A.snapToWalk(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d); f.x = q.x; f.z = q.z; f.gy = groundAt(q.x, q.z, (q.y ?? 0) + 2); if (!solidAt(f.x, f.z, f.gy + .5)) break; }
  f.fly = 0; for (const b of f.birds) { b.x = f.x + b.dx; b.z = f.z + b.dz; b.y = groundAt(b.x, b.z, f.gy + 2); }
}
function pigeonTick(dt, t, hide) {
  const p = A.pl;
  pig.flocks.forEach((f, fi) => {
    if (Math.hypot(f.x - p.x, f.z - p.z) > 140 && !f.fly) placeFlock(f, false);
    const near = Math.hypot(f.x - p.x, f.z - p.z) < (p.car ? 14 : 6.5) || A.__boom;
    if (near && !f.fly) { f.fly = 7; for (const b of f.birds) { const a = Math.atan2(b.x - p.x, b.z - p.z) + rnd(-.6, .6); b.vx = Math.sin(a) * rnd(5, 8); b.vz = Math.cos(a) * rnd(5, 8); b.vy = rnd(5, 8); b.yaw = a; } }
    f.birds.forEach((b, i) => {
      const id = fi * pig.per + i;
      if (f.fly) { b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.vy -= dt * 1.2; if (b.vy < 1) b.vy = 1 + Math.sin(t + i); b.ph += dt * 26; }
      else { b.peck -= dt; if (b.peck < 0) { b.peck = rnd(.6, 3); b.yaw += rnd(-1, 1); } b.ph = 0; }
      const flap = f.fly ? Math.sin(b.ph) * .9 : .05, peckY = !f.fly && b.peck < .25 ? -.05 : 0;
      if (hide) { pig.b.setMatrixAt(id, ZERO); pig.w.setMatrixAt(id * 2, ZERO); pig.w.setMatrixAt(id * 2 + 1, ZERO); return; }
      E.set(f.fly ? -.2 : peckY * 6, b.yaw, 0); Q.setFromEuler(E); V.set(b.x, b.y + .12 + peckY, b.z); Sv.setScalar(1); M.compose(V, Q, Sv); pig.b.setMatrixAt(id, M);
      for (const s of [-1, 1]) { E.set(0, s < 0 ? Math.PI : 0, s * flap); R.makeRotationFromEuler(E); T.makeTranslation(0, .05, 0); P.multiplyMatrices(M, T).multiply(R); pig.w.setMatrixAt(id * 2 + (s > 0 ? 1 : 0), P); }
    });
    if (f.fly) { f.fly -= dt; if (f.fly <= 0) placeFlock(f, false); }
  });
  pig.b.instanceMatrix.needsUpdate = pig.w.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------ v57 : petits oiseaux (moineaux, merles, mésanges)
// Ils volent en bandes au-dessus des parcs et des toits, se posent dans l'herbe, s'envolent quand on approche.
let sb = null;
function songbirds(nFlocks, per) {
  const body = new THREE.SphereGeometry(.07, 7, 5).scale(1, .9, 1.6), wing = box(.18, .012, .09).translate(.09, 0, 0);
  const bm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 }), wm = new THREE.MeshStandardMaterial({ color: 0x3a3430, roughness: .8 });
  const N = nFlocks * per; sb = { b: new THREE.InstancedMesh(body, bm, N), w: new THREE.InstancedMesh(wing, wm, N * 2), flocks: [], per };
  sb.b.frustumCulled = sb.w.frustumCulled = false; scene.add(sb.b, sb.w);
  const c = new THREE.Color(); for (let i = 0; i < N; i++) sb.b.setColorAt(i, c.set([0x8a6a48, 0x1c1a1a, 0x5a7ab0, 0xc8a050, 0x7a5a3a][(i * 7 + (i / per | 0)) % 5]));
  for (let f = 0; f < nFlocks; f++) sb.flocks.push({ x: 1e9, z: 0, y: 0, r: rnd(8, 18), a: rnd(0, 6.3), w: rnd(.25, .5) * (f % 2 ? 1 : -1), alt: rnd(7, 22), land: 0, sit: 0, birds: Array.from({ length: per }, () => ({ ox: rnd(-2.5, 2.5), oy: rnd(-1.2, 1.2), oz: rnd(-2.5, 2.5), ph: rnd(0, 6), x: 0, y: 0, z: 0, yaw: 0, gx: 0, gz: 0 })) });
}
function homeFlock(f) {
  const p = A.pl, q = quietSpot(p.x, p.z, 20, 90);
  if (q) { f.x = q.x; f.z = q.z; f.y = q.y; } else { f.x = p.x + rnd(-60, 60); f.z = p.z + rnd(-60, 60); f.y = groundAt(f.x, f.z, p.y + 30); }
  f.sit = 0; f.land = rnd(10, 25);
}
function birdTick(dt, t, hide) {
  if (!sb) return; const p = A.pl;
  sb.flocks.forEach((f, fi) => {
    if (Math.hypot(f.x - p.x, f.z - p.z) > 150) homeFlock(f);
    const near = Math.hypot(f.x - p.x, f.z - p.z) < (p.car ? 16 : 8) || A.__boom;
    if (f.sit > 0) { f.sit -= dt; if (near || f.sit <= 0) { f.sit = 0; f.land = rnd(12, 30); } }
    else { f.a += f.w * dt; f.land -= dt; if (f.land <= 0) { const q = quietSpot(f.x, f.z, 4, 30); if (q && parkAt(q.x, q.z)) { f.x = q.x; f.z = q.z; f.y = q.y; f.sit = rnd(6, 14); for (const b of f.birds) { b.gx = f.x + b.ox * 1.4; b.gz = f.z + b.oz * 1.4; } } else f.land = rnd(5, 12); } }
    const cx = f.x + Math.cos(f.a) * f.r, cz = f.z + Math.sin(f.a) * f.r, cy = f.y + f.alt + Math.sin(t * .5 + fi) * 2;
    f.birds.forEach((b, i) => {
      const id = fi * sb.per + i; let tx, ty, tz;
      if (f.sit > 0) { tx = b.gx; tz = b.gz; ty = groundAt(tx, tz, f.y + 2) + .07; }
      else { tx = cx + b.ox + Math.sin(t * 1.7 + i) * .6; ty = cy + b.oy; tz = cz + b.oz + Math.cos(t * 1.3 + i) * .6; }
      const k = Math.min(1, dt * (f.sit > 0 ? 3 : 2.2)), dx = tx - b.x, dz = tz - b.z;
      if (Math.abs(dx) > 60 || Math.abs(dz) > 60) { b.x = tx; b.y = ty; b.z = tz; }
      b.x += dx * k; b.y += (ty - b.y) * k; b.z += dz * k;
      const moving = Math.hypot(dx, dz) > .15; if (moving) b.yaw = Math.atan2(dx, dz);
      b.ph += dt * (moving || f.sit <= 0 ? 30 : 0);
      if (hide) { sb.b.setMatrixAt(id, ZERO); sb.w.setMatrixAt(id * 2, ZERO); sb.w.setMatrixAt(id * 2 + 1, ZERO); return; }
      const hop = f.sit > 0 && !moving ? Math.max(0, Math.sin(t * 6 + i * 2)) * .04 : 0, flap = f.sit > 0 && !moving ? .05 : Math.sin(b.ph) * 1.0;
      E.set(f.sit > 0 ? 0 : -.15, b.yaw, 0); Q.setFromEuler(E); V.set(b.x, b.y + hop, b.z); Sv.setScalar(1); M.compose(V, Q, Sv); sb.b.setMatrixAt(id, M);
      for (const s of [-1, 1]) { E.set(0, s < 0 ? Math.PI : 0, s * flap); R.makeRotationFromEuler(E); T.makeTranslation(0, .03, 0); P.multiplyMatrices(M, T).multiply(R); sb.w.setMatrixAt(id * 2 + (s > 0 ? 1 : 0), P); }
    });
  });
  sb.b.instanceMatrix.needsUpdate = sb.w.instanceMatrix.needsUpdate = true;
}
// ------------------------------------------------------------------ chiens et chats
let dogs = null, cats = null, pet = null, petT = 0, barkT = 0;
const STORE = 'lzs-chien';
function loadPet() { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { return null; } }
function savePet(v) { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch (e) {} }
// v57 : les animaux vivent dans les parcs, les jardins et les ruelles, jamais sur la chaussée des voitures
let carCells = null;
function carRoads() {
  if (carCells) return carCells; carCells = new Set();
  for (const r of W.roads) if (r.car) for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L)), R = r.w / 2 + .4;
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (let dx = -R; dx <= R; dx += 1) for (let dz = -R; dz <= R; dz += 1) if (dx * dx + dz * dz <= R * R) carCells.add(Math.floor(x + dx) + ',' + Math.floor(z + dz)); } }
  return carCells;
}
const inLausanne = () => A.pl.y < 300 && !A.inside();
const onCarRoad = (x, z) => inLausanne() && carRoads().has(Math.floor(x) + ',' + Math.floor(z));
let lanes = null; // points des ruelles et chemins piétons (sans voitures)
function lanePts() { if (lanes) return lanes; lanes = []; for (const r of W.roads) if (!r.car) for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4)); for (let k = 0; k <= n; k++) lanes.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); } return lanes; }
function parkCellsNear(x, z, d0, d1) { const out = []; for (const P of PARKS57.list) { if (Math.hypot(P.cx - x, P.cz - z) > d1 + 60) continue; for (const k of P.cells) { const [i, j] = k.split(',').map(Number), cx = (i + .5) * 2, cz = (j + .5) * 2, d = Math.hypot(cx - x, cz - z); if (d >= d0 && d <= d1) out.push([cx, cz]); } } return out; }
function quietSpot(x, z, d0, d1) {
  if (inLausanne()) {
    const pool = Math.random() < .6 ? parkCellsNear(x, z, d0, d1) : lanePts().filter(([a, b]) => { const d = Math.hypot(a - x, b - z); return d >= d0 && d <= d1; });
    for (let k = 0; k < 6 && pool.length; k++) { const [a, b] = pool[Math.floor(Math.random() * pool.length)], qx = a + rnd(-.8, .8), qz = b + rnd(-.8, .8), y = groundAt(qx, qz); if (!onCarRoad(qx, qz) && !solidAt(qx, qz, y + .4)) return { x: qx, z: qz, y }; }
  }
  for (let k = 0; k < 10; k++) { const ang = rnd(0, 6.28), d = rnd(d0, d1), q = A.snapToWalk(x + Math.sin(ang) * d, z + Math.cos(ang) * d), qx = q.x + rnd(-1, 1), qz = q.z + rnd(-1, 1), y = groundAt(qx, qz, (q.y ?? 0) + 2);
    if (solidAt(qx, qz, y + .4) || onCarRoad(qx, qz)) continue; return { x: qx, z: qz, y }; }
  return null;
}
function spawnAt(a, near) {
  const p = A.pl, q = quietSpot(p.x, p.z, near ? 8 : 45, near ? 40 : 110);
  if (q) { a.x = q.x; a.z = q.z; a.y = q.y; }
  a.tx = a.x; a.tz = a.z; a.wait = rnd(0, 3); a.vis = true;
}
function newAnimal(sp, i) {
  const d = sp.def, a = { x: 0, y: 0, z: 0, yaw: rnd(0, 6.3), spd: 0, ph: 0, wag: .2, wagT: 0, earR: sp === dogs ? rnd(-.2, .6) : 0, earK: rnd(.6, 1), sit: false, vis: true,
    col: d.cols[i % d.cols.length], s: sp === dogs ? rnd(.75, 1.3) : rnd(.9, 1.1), name: NAMES[i % NAMES.length], i, tailUp: sp === cats ? .6 : -.9, mood: 0 };
  return a;
}
function stepTo(a, tx, tz, spd, dt, sp) {
  const dx = tx - a.x, dz = tz - a.z, L = Math.hypot(dx, dz);
  if (L < .3) { a.spd = Math.max(0, a.spd - dt * 6); return true; }
  const want = Math.atan2(dx, dz); let dy = want - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * Math.min(1, dt * 7);
  a.spd += (spd - a.spd) * Math.min(1, dt * 4);
  const nx = a.x + Math.sin(a.yaw) * a.spd * dt, nz = a.z + Math.cos(a.yaw) * a.spd * dt, ny = groundAt(nx, nz, a.y + 1);
  if (ny - a.y > .6 || solidAt(nx, nz, ny + .3) || (!a.adopted && onCarRoad(nx, nz) && !onCarRoad(a.x, a.z))) { a.wait = .3; a.tx = a.x + rnd(-6, 6); a.tz = a.z + rnd(-6, 6); return true; }
  a.x = nx; a.z = nz; a.y += (ny - a.y) * Math.min(1, dt * 12); a.ph += a.spd * dt * (sp === cats ? 9 : 7);
  return false;
}
function animalTick(sp, dt, hide) {
  const p = A.pl, isDog = sp === dogs, d = sp.def;
  for (const a of sp.list) {
    if (hide) { a.vis = false; continue; }
    a.vis = true; a.wagT += dt * (a.wag > .5 ? 22 : 6);
    const dp = Math.hypot(a.x - p.x, a.z - p.z);
    if (a.adopted) { // le chien compagnon suit le joueur
      if (dp > 60 || (p.car && dp > 25) || p.y - a.y > 20) { if (!p.car && !A.airborne?.()) { const q = A.snapToWalk(p.x - 2, p.z - 2); a.x = q.x; a.z = q.z; a.y = groundAt(q.x, q.z, p.y + 1); } continue; }
      const bx = p.x - Math.sin(A.yaw() ) * 2.2 + Math.cos(A.yaw()) * 1.2, bz = p.z - Math.cos(A.yaw()) * 2.2 - Math.sin(A.yaw()) * 1.2;
      const far = Math.hypot(a.x - bx, a.z - bz); a.sit = far < .6 && a.spd < .2; a.wag = .9;
      if (far > .5) stepTo(a, bx, bz, far > 6 ? d.run * 1.2 : far > 2 ? d.run * .6 : d.walk, dt, sp); else { a.spd = 0; a.yaw += (Math.atan2(p.x - a.x, p.z - a.z) - a.yaw) * dt * 2; }
      continue;
    }
    if (dp > 150) { spawnAt(a, false); continue; }
    a.sit = false;
    if (isDog) {
      if (dp < 7 && !p.car) { a.wag = 1; a.tailUp = -.3; if (dp > 1.8) stepTo(a, p.x, p.z, d.walk * 1.4, dt, sp); else { a.spd = 0; a.sit = true; a.yaw += (Math.atan2(p.x - a.x, p.z - a.z) - a.yaw) * Math.min(1, dt * 4); } continue; }
      a.wag = .3; a.tailUp = -.7;
    } else if (dp < (p.car ? 10 : 4.5) && !(a.mood > 0)) { // le chat file
      const ang = Math.atan2(a.x - p.x, a.z - p.z); a.tx = a.x + Math.sin(ang) * 12; a.tz = a.z + Math.cos(ang) * 12; a.run = 2.5;
    }
    if (a.mood > 0) a.mood -= dt;
    if (a.wait > 0) { a.wait -= dt; a.spd = Math.max(0, a.spd - dt * 5); a.sit = !isDog && a.wait > 1.5; continue; }
    const arrived = stepTo(a, a.tx, a.tz, a.run > 0 ? d.run : d.walk, dt, sp); if (a.run > 0) a.run -= dt;
    if (arrived) { a.wait = rnd(1, isDog ? 4 : 7); const q = quietSpot(a.x, a.z, 3, 16); if (q) { a.tx = q.x; a.tz = q.z; } else { a.tx = a.x + rnd(-3, 3); a.tz = a.z + rnd(-3, 3); } }
    if (onCarRoad(a.x, a.z) && !a.adopted) { const q = quietSpot(a.x, a.z, 2, 12); if (q) { a.tx = q.x; a.tz = q.z; a.run = 1.5; } } // perdu sur la route : il rejoint le trottoir
  }
}
function interact() {
  const p = A.pl; if (p.car || A.busyUI()) return;
  let best = null, bd = 2.6, isDog = true;
  for (const a of dogs.list) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd) { bd = d; best = a; isDog = true; } }
  for (const a of cats.list) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd) { bd = d; best = a; isDog = false; } }
  if (!best) return;
  if (!isDog) { A.prompt('<b>E</b> Caresser le chat', () => { best.mood = 8; best.wait = 6; best.sit = true; A.toast(Math.random() < .7 ? '🐈 Le chat ronronne et se frotte à ta jambe' : '🐈 Le chat te regarde de haut… puis accepte une caresse'); }); return; }
  if (best.adopted) { A.prompt('<b>E</b> Caresser ' + best.name + ' · <b>F</b>… (maintiens E 2 s pour le laisser libre)', () => { petT++; best.wag = 1; if (petT >= 6) { petT = 0; best.adopted = false; pet = null; savePet(null); A.toast('🐕 ' + best.name + ' retourne vivre sa vie dans le quartier'); } else A.toast('🐕 ' + best.name + ' remue la queue · ❤'); }); return; }
  A.prompt('<b>E</b> Caresser le chien · ' + (pet ? 'tu as déjà ' + pet.name : 'puis l’adopter'), () => {
    best.wag = 1; best.pets = (best.pets || 0) + 1;
    if (best.pets >= 2 && !pet) { best.adopted = true; pet = best; savePet({ name: best.name, col: best.col, s: best.s }); A.say ? A.say([{ who: '🐕 ' + best.name, col: '#ffd36a', txt: best.name + ' t’a adopté ! Il te suit partout à pied, t’attend quand tu prends la voiture et revient dès que tu t’arrêtes.' }]) : A.toast('🐕 ' + best.name + ' t’a adopté !'); }
    else A.toast('🐕 ' + best.name + (pet ? ' est content · ❤' : ' remue la queue. Encore une caresse pour l’adopter ?'));
  });
}

// ------------------------------------------------------------------ jardins en terrasses : arbustes, cyprès, fleurs sur les talus
function gardens() {
  const L = W.talus || []; if (!L.length) return 0;
  const roadSet = new Set();
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2), rad = r.w / 2 + 1; for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (let dx = -rad; dx <= rad; dx += 2) for (let dz = -rad; dz <= rad; dz += 2) roadSet.add(Math.floor((x + dx) / 2) + ',' + Math.floor((z + dz) / 2)); } }
  const onRoad = (x, z) => roadSet.has(Math.floor(x / 2) + ',' + Math.floor(z / 2));
  const bush = [], cyp = [], flw = [], used = new Set();
  for (let i = 0; i < L.length; i++) {
    const [x0, z0] = L[i], h = hash(x0 * 1.3 + z0 * 7.1); if (h > .55) continue;
    const x = x0 + (hash(i) - .5) * 1.5, z = z0 + (hash(i + 9) - .5) * 1.5, key = Math.round(x / 2.2) + ':' + Math.round(z / 2.2);
    if (used.has(key) || onRoad(x, z)) continue; const y = groundAt(x, z); if (solidAt(x, z, y + .5)) continue; used.add(key);
    if (h < .07) cyp.push([x, y, z, .8 + hash(i + 3) * .7]); else if (h < .3) bush.push([x, y, z, .6 + hash(i + 5) * .8]); else flw.push([x, y, z, .7 + hash(i + 7) * .6]);
  }
  const lim = (a, n) => a.length > n ? a.filter((_, i) => i % Math.ceil(a.length / n) === 0) : a;
  const mk = (geo, mat, arr, colors, cast) => { if (!arr.length) return; const im = new THREE.InstancedMesh(geo, mat, arr.length), c = new THREE.Color();
    arr.forEach(([x, y, z, s], i) => { E.set(0, hash(x + z) * 6.28, 0); Q.setFromEuler(E); V.set(x, y, z); Sv.set(s, s * (.8 + hash(x) * .4), s); M.compose(V, Q, Sv); im.setMatrixAt(i, M); if (colors) im.setColorAt(i, c.set(colors[i % colors.length])); });
    im.castShadow = !!cast; im.receiveShadow = true; scene.add(im); };
  const B = lim(bush, 1400), C = lim(cyp, 300), F = lim(flw, 1400);
  mk(new THREE.IcosahedronGeometry(.75, 1).translate(0, .45, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95 }), B, [0x2f5a24, 0x3a6a2a, 0x24481c, 0x4a7a30, 0x37602a], true);
  const cg = mergeTree(); mk(cg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, vertexColors: true }), C, null, true);
  mk(new THREE.IcosahedronGeometry(.32, 0).translate(0, .3, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 }), F, [0xe85a8a, 0xf6d84a, 0xf4f0ea, 0xa070e0, 0xff8a4a, 0xd83a4a]);
  return B.length + C.length + F.length;
}
function mergeTree() { // cyprès : tronc + flèche sombre, couleurs par sommet
  const t = new THREE.CylinderGeometry(.1, .14, 1, 5).translate(0, .5, 0), f = new THREE.ConeGeometry(.7, 5, 7).translate(0, 3.2, 0);
  const paint = (g, c) => { const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.toNonIndexed(); };
  const a = paint(t, 0x5a4030), b = paint(f, 0x1f3f1a), pos = [], nor = [], col = [];
  for (const g of [a, b]) { g.computeVertexNormals(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); col.push(...g.attributes.color.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

// ------------------------------------------------------------------ API
export function initVivant(api) {
  A = api;
  try { VIV.plants = gardens(); } catch (e) { console.warn('jardins', e); }
  dogs = species(DOG, 14); cats = species(CAT, 14); pigeons(6, 14); songbirds(7, 9);
  for (let i = 0; i < 14; i++) dogs.list.push(newAnimal(dogs, i));
  for (let i = 0; i < 14; i++) cats.list.push(newAnimal(cats, i));
  const sp = loadPet(); if (sp) { const a = dogs.list[0]; a.name = sp.name; a.col = sp.col; a.s = sp.s || 1; a.adopted = true; pet = a; }
  colorize(dogs); colorize(cats); ready = true;
}
let placed = false;
export function vivantTick(dt) {
  if (!ready || !A) return;
  const p = A.pl, t = performance.now() / 1000, hide = A.inside() || p.y > 300;
  if (!placed && !hide) { placed = true; dogs.list.forEach((a, i) => { spawnAt(a, i < 3); if (a.adopted) { a.x = p.x - 2; a.z = p.z - 2; a.y = groundAt(a.x, a.z, p.y + 1); } }); cats.list.forEach((a, i) => spawnAt(a, i < 2)); pig.flocks.forEach((f, i) => placeFlock(f, i === 0)); }
  animalTick(dogs, dt, hide); animalTick(cats, dt, hide); pose(dogs); pose(cats); pigeonTick(dt, t, hide); birdTick(dt, t, hide);
  if (!hide) interact();
  // un aboiement de temps en temps quand un chien t'a vu
  barkT -= dt; if (barkT < 0 && !hide) { barkT = rnd(14, 30); const d = dogs.list.find(a => !a.adopted && Math.hypot(a.x - p.x, a.z - p.z) < 10); if (d) A.toast('🐕 « Ouaf ! » ' + d.name + ' veut jouer'); }
}
export function vivantMini(dot) {
  if (!ready) return;
  if (pet) dot(pet.x, pet.z, '#ffd36a', 3.2);
}
export const VIV = { get birds() { return sb; }, onCarRoad: (x, z) => onCarRoad(x, z), plants: 0, get dogs() { return dogs; }, get cats() { return cats; }, get pig() { return pig; }, get pet() { return pet; } };
