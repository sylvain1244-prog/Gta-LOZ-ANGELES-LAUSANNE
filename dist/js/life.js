// Vie et décors : terrasses de café avec clients assis, marché de la Riponne avec marchands, musiciens de rue
// et leur public, arrêts de bus, kiosque, bacs à fleurs, vélos garés, pigeons qui s'envolent.
// Tout est procédural (aucun fichier externe), en InstancedMesh pour rester léger sur téléphone.
import { THREE, scene, rand } from './core.js';
import { W, groundAt, terrainH, solidAt } from './world.js';
import { PL } from './mission.js';
import { makeHuman, animate } from './human.js';

let A = null, ready = false;
const people = [], birds = [];
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .7, metalness: o.m ?? 0, ...(o.e ? { emissive: o.e, emissiveIntensity: o.ei ?? .6 } : {}) });

// ------------------------------------------------------------------ emplacements libres (hors bâtiments et chaussées)
let grid = null; const GS = 20, gk = (i, j) => i * 10007 + j;
function onCarRoad(x, z) {
  if (!grid) {
    grid = new Map();
    for (const r of W.roads) if (r.car && r.w >= 3.5) for (let i = 0; i < r.p.length - 1; i++) {
      const g = [r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1], r.w / 2 + .6], m = g[4];
      for (let a = Math.floor((Math.min(g[0], g[2]) - m) / GS); a <= Math.floor((Math.max(g[0], g[2]) + m) / GS); a++) for (let b = Math.floor((Math.min(g[1], g[3]) - m) / GS); b <= Math.floor((Math.max(g[1], g[3]) + m) / GS); b++) { const k = gk(a, b); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(g); }
    }
  }
  for (const g of grid.get(gk(Math.floor(x / GS), Math.floor(z / GS))) || []) { const ex = g[2] - g[0], ez = g[3] - g[1], l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * ex + (z - g[1]) * ez) / l2)); if (Math.hypot(x - g[0] - ex * t, z - g[1] - ez * t) < g[4]) return true; }
  return false;
}
const free = (x, z) => Math.abs(x) < W.play && Math.abs(z) < W.play && !solidAt(x, z, terrainH(x, z) + 1) && !onCarRoad(x, z);
// cherche autour de (x, z) un disque de rayon r entièrement libre
function findSpot(x, z, r, maxR = 40) {
  for (let R = 0; R <= maxR; R += 3) for (let a = 0; a < 6.28; a += R ? 3 / R : 7) {
    const cx = x + Math.cos(a) * R, cz = z + Math.sin(a) * R;
    let ok = free(cx, cz); for (let k = 0; ok && k < 8; k++) ok = free(cx + Math.cos(k * .785) * r, cz + Math.sin(k * .785) * r);
    if (ok) return { x: cx, z: cz, y: groundAt(cx, cz, terrainH(cx, cz) + 1) };
  }
  return null;
}

// ------------------------------------------------------------------ instanciation groupée
const inst = {};
function part(key, geo, mat) { if (!inst[key]) inst[key] = { geo, mat, list: [] }; return key; }
function put(key, x, y, z, ry = 0, s = 1, col) { inst[key].list.push({ x, y, z, ry, s, col }); }
function flush() {
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (const k in inst) {
    const I = inst[k]; if (!I.list.length) continue;
    const m = new THREE.InstancedMesh(I.geo, I.mat, I.list.length);
    I.list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.ry, 0); o.scale.setScalar(p.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (p.col !== undefined) m.setColorAt(i, c.setHex(p.col)); });
    m.castShadow = true; m.receiveShadow = true; scene.add(m); I.mesh = m;
  }
}
// v64 : vélos Grab3D (CC0) à la place des vélos en anneaux et barres ; les anciens restent si le modèle ne charge pas
const BIKE_SPOTS = [];
function grabBikes() {
  if (!BIKE_SPOTS.length) return;
  import('./grab3d-vehicules.js').then(m => m.grab3d('bicycle')).then(src => {
    const o = new THREE.Object3D(), parts = [];
    src.updateMatrixWorld(true);
    src.traverse(n => { if (n.isMesh) parts.push(n); });
    for (const n of parts) {
      const m = new THREE.InstancedMesh(n.geometry, n.material, BIKE_SPOTS.length);
      BIKE_SPOTS.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.ry, 0); o.scale.setScalar(1); o.updateMatrix(); o.matrix.multiply(n.matrixWorld); m.setMatrixAt(i, o.matrix); });
      m.castShadow = true; m.receiveShadow = false; scene.add(m);
    }
    for (const k of ['bkW', 'bkB']) if (inst[k] && inst[k].mesh) { scene.remove(inst[k].mesh); inst[k].mesh.dispose?.(); }
  }).catch(e => console.warn('vélos grab3d', e));
}
const LOOKS = () => ({ skin: rand(0, 6) | 0, hair: rand(0, 4) | 0, hairCol: rand(0, 5) | 0, beard: Math.random() < .3 ? 1 : 0, build: rand(0, 3) | 0, outfit: rand(0, 8) | 0, shoes: rand(0, 3) | 0, watch: Math.random() < .3, chain: false, body: Math.random() < .45 ? 1 : 0 });
function person(x, y, z, ry, anim, extra = {}) {
  const hm = makeHuman(LOOKS()); hm.g.position.set(x, y, z); hm.g.rotation.y = ry; Object.assign(hm.g.userData, { realOnly: true, realPriority: anim === 'sit' ? 2 : 1 }); scene.add(hm.g);
  const p = { hm, x, y, z, anim, t: rand(0, 10), ...extra }; people.push(p); return p;
}

// ------------------------------------------------------------------ décors
function terrace(at) {
  const tTop = part('tTop', new THREE.CylinderGeometry(.45, .45, .04, 16).translate(0, .74, 0), std(0xe8e2d4, { r: .4 }));
  const tLeg = part('tLeg', new THREE.CylinderGeometry(.04, .06, .74, 6).translate(0, .37, 0), std(0x222428, { m: .6, r: .4 }));
  const cSeat = part('cSeat', new THREE.BoxGeometry(.42, .05, .42).translate(0, .45, 0), std(0x6b4a2a));
  const cBack = part('cBack', new THREE.BoxGeometry(.42, .45, .05).translate(0, .7, -.2), std(0x6b4a2a));
  const cLegs = part('cLegs', new THREE.CylinderGeometry(.03, .04, .45, 6).translate(0, .22, 0), std(0x222428, { m: .6, r: .4 }));
  const para = part('para', new THREE.ConeGeometry(1.5, .55, 8, 1, true).translate(0, 2.45, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .8 }));
  const pole = part('pole', new THREE.CylinderGeometry(.03, .03, 2.4, 6).translate(0, 1.2, 0), std(0xdddddd, { m: .5 }));
  const cols = [0xb3121f, 0x1d5fae, 0x2d6a3a, 0xd8a21a, 0xe9e6df];
  const sp = findSpot(at.x, at.z, 4.2); if (!sp) return;
  const pc = cols[Math.random() * cols.length | 0];
  for (let i = 0; i < 4; i++) {
    const x = sp.x + (i % 2 ? 1.6 : -1.6), z = sp.z + (i < 2 ? 1.6 : -1.6), y = groundAt(x, z, sp.y + 1);
    put(tTop, x, y, z); put(tLeg, x, y, z); put(pole, x, y, z); put(para, x, y, z, 0, 1, pc);
    for (let k = 0; k < 2; k++) {
      const a = k * Math.PI + i, cx = x + Math.sin(a) * .75, cz = z + Math.cos(a) * .75, ry = a + Math.PI;
      put(cSeat, cx, y, cz, ry); put(cBack, cx, y, cz, ry); put(cLegs, cx, y, cz, ry);
      if (k === i % 2) person(cx, y, cz, ry, 'sit');
    }
  }
}
function market(at) {
  const cols = [[0xb3121f, 0xffffff], [0x2d6a3a, 0xffffff], [0x1d5fae, 0xffd36a], [0xd8a21a, 0x5a2a0a], [0x7a1a5a, 0xffffff]];
  const counter = part('counter', new THREE.BoxGeometry(2.6, .9, 1).translate(0, .45, 0), std(0x8a6a44));
  const post = part('post', new THREE.BoxGeometry(.08, 2.3, .08).translate(0, 1.15, 0), std(0x3a3a3a, { m: .4 }));
  const crate = part('crate', new THREE.BoxGeometry(.55, .22, .4).translate(0, 1.0, 0), std(0xb08a5a));
  const fruit = part('fruit', new THREE.SphereGeometry(.07, 6, 5).translate(0, 1.13, 0), std(0xffffff, { r: .5 }));
  for (let i = 0; i < 5; i++) {
    const sp = findSpot(at.x + Math.cos(i * 1.25) * 12, at.z + Math.sin(i * 1.25) * 12, 2.2, 20); if (!sp) continue;
    const ry = Math.atan2(at.x - sp.x, at.z - sp.z), fx = Math.sin(ry), fz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry);
    put(counter, sp.x, sp.y, sp.z, ry);
    for (const s of [-1, 1]) for (const b of [-1, 1]) put(post, sp.x + rx * 1.25 * s + fx * .45 * b, sp.y, sp.z + rz * 1.25 * s + fz * .45 * b, ry);
    // auvent rayé (canvas)
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 8; const g = cv.getContext('2d');
    for (let k = 0; k < 8; k++) { g.fillStyle = '#' + (k % 2 ? cols[i][1] : cols[i][0]).toString(16).padStart(6, '0'); g.fillRect(k * 8, 0, 8, 8); }
    const awn = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.5), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide, roughness: .9 }));
    awn.position.set(sp.x, sp.y + 2.35, sp.z); awn.rotation.set(-Math.PI / 2 + .25, ry, 0, 'YXZ'); awn.castShadow = true; scene.add(awn);
    const fc = [0xd8341a, 0xf0b020, 0x5aa02a, 0xe86a1a, 0x8a2a8a][i];
    for (let k = -1; k <= 1; k++) { const cx = sp.x + rx * k * .75, cz = sp.z + rz * k * .75; put(crate, cx, sp.y, cz, ry); for (let f = 0; f < 6; f++) put(fruit, cx + rand(-.2, .2), sp.y, cz + rand(-.12, .12), 0, 1, k === 0 ? fc : [0xd8341a, 0xf0b020, 0x5aa02a][(f + k + 3) % 3]); }
    person(sp.x - fx * .9, sp.y, sp.z - fz * .9, ry, 'talk');
    if (Math.random() < .8) person(sp.x + fx * 1.4 + rand(-.6, .6), sp.y, sp.z + fz * 1.4, ry + Math.PI, Math.random() < .5 ? 'idle' : 'talk');
  }
}
function musician(at, col) {
  const sp = findSpot(at.x, at.z, 3, 30); if (!sp) return;
  const m = person(sp.x, sp.y, sp.z, rand(0, 6.28), 'talk', { music: true });
  const guitar = new THREE.Mesh(new THREE.BoxGeometry(.32, .45, .1), std(col)); guitar.position.set(.05, .05, .2); guitar.rotation.z = .8; m.hm.torso.add(guitar);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(.18, .14, .1, 12, 1, true), std(0x1a1a1a, { r: .9 })); hat.position.set(sp.x + Math.sin(m.hm.g.rotation.y) * .9, sp.y + .05, sp.z + Math.cos(m.hm.g.rotation.y) * .9); scene.add(hat);
  for (let i = 0; i < 4; i++) { const a = m.hm.g.rotation.y + rand(-.9, .9), d = rand(2.2, 3.2), x = sp.x + Math.sin(a) * d, z = sp.z + Math.cos(a) * d; if (!free(x, z)) continue; person(x, groundAt(x, z, sp.y + 1), z, a + Math.PI, 'idle', { fan: true }); }
}
function busStop(at, dx, dz) {
  const sp = findSpot(at.x + dx, at.z + dz, 1.8, 25); if (!sp) return;
  const ry = rand(0, 6.28), g = new THREE.Group(); g.position.set(sp.x, sp.y, sp.z); g.rotation.y = ry;
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: .25, roughness: .1, metalness: .2 });
  const frame = std(0x2a2d33, { m: .6, r: .4 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(3, 2.2, .05), glass); back.position.set(0, 1.2, -.6); g.add(back);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.3, .08, 1.5), frame); roof.position.set(0, 2.35, -.1); g.add(roof);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.35, .08), frame); p.position.set(1.5 * s, 1.17, -.6); g.add(p); }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, .08, .4), std(0x6b4a2a)); bench.position.set(0, .45, -.35); g.add(bench);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .05), std(0x1d5fae, { e: 0x1d5fae, ei: .4 })); sign.position.set(1.75, 2.4, -.1); g.add(sign);
  scene.add(g);
  const fx = Math.sin(ry), fz = Math.cos(ry);
  person(sp.x - fx * .35, sp.y, sp.z - fz * .35, ry, 'sit');
  if (Math.random() < .7) person(sp.x + fx * .6 + Math.cos(ry), sp.y, sp.z + fz * .6 - Math.sin(ry), ry, Math.random() < .5 ? 'phone' : 'idle');
}
function kiosk(at) {
  const sp = findSpot(at.x, at.z, 2.2, 30); if (!sp) return;
  const g = new THREE.Group(); g.position.set(sp.x, sp.y, sp.z); g.rotation.y = rand(0, 6.28);
  const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), std(0x2d4a32)); b.position.y = 1.2; g.add(b);
  const r = new THREE.Mesh(new THREE.ConeGeometry(2.1, .9, 4).rotateY(Math.PI / 4), std(0x1a2a1e)); r.position.y = 2.85; g.add(r);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 48; const c = cv.getContext('2d'); c.fillStyle = '#f1e2b8'; c.fillRect(0, 0, 256, 48); c.fillStyle = '#2d4a32'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('KIOSQUE · JOURNAUX', 128, 36);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(2.3, .42), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), emissive: 0x332a10, emissiveIntensity: .4 })); s.position.set(0, 2.15, 1.21); g.add(s);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .8), std(0xffe2a0, { e: 0xffc060, ei: .8 })); win.position.set(0, 1.35, 1.21); g.add(win);
  scene.add(g);
}
function planters(at, n) {
  const box = part('plBox', new THREE.BoxGeometry(1.2, .5, .6).translate(0, .25, 0), std(0x6a6258, { r: .9 }));
  const fl = part('plFl', new THREE.IcosahedronGeometry(.16, 0).translate(0, .6, 0), std(0xffffff, { r: .8 }));
  const leaf = part('plLeaf', new THREE.IcosahedronGeometry(.28, 0).translate(0, .52, 0), std(0x3a6a2a, { r: .9 }));
  const fc = [0xd8341a, 0xf0b020, 0xe85aa0, 0xffffff, 0x8a4ad8];
  for (let i = 0; i < n; i++) {
    const x = at.x + rand(-28, 28), z = at.z + rand(-28, 28); if (!free(x, z) || !free(x + .7, z) || !free(x - .7, z)) continue;
    const y = groundAt(x, z, terrainH(x, z) + 1), ry = rand(0, 3.14);
    put(box, x, y, z, ry);
    for (let k = -1; k <= 1; k++) { const ox = Math.cos(ry) * k * .38, oz = -Math.sin(ry) * k * .38; put(leaf, x + ox, y, z + oz, 0, 1); put(fl, x + ox + rand(-.08, .08), y + rand(0, .1), z + oz, 0, 1, fc[(i + k + 5) % 5]); }
  }
}
function bikes(at, n) {
  const wheel = part('bkW', new THREE.TorusGeometry(.33, .03, 6, 16), std(0x111111));
  const bar = part('bkB', new THREE.BoxGeometry(.04, .04, .9).translate(0, .5, 0), std(0xffffff, { m: .5, r: .4 }));
  const sp = findSpot(at.x + 10, at.z - 8, 2.5, 25); if (!sp) return;
  const ry = rand(0, 6.28), rx = Math.cos(ry), rz = -Math.sin(ry), fx = Math.sin(ry), fz = Math.cos(ry);
  const cols = [0xb3121f, 0x1d5fae, 0x2d6a3a, 0xd8a21a, 0xe9e6df, 0x222222];
  for (let i = 0; i < n; i++) {
    const x = sp.x + rx * (i - n / 2) * .55, z = sp.z + rz * (i - n / 2) * .55, y = groundAt(x, z, sp.y + 1);
    for (const s of [-1, 1]) { const o = new THREE.Object3D(); void o; inst[wheel].list.push({ x: x + fx * .45 * s, y: y + .33, z: z + fz * .45 * s, ry: ry + Math.PI / 2, s: 1 }); }
    put(bar, x, y, z, ry, 1, cols[i % cols.length]);
    BIKE_SPOTS.push({ x, y, z, ry });
  }
}
// ------------------------------------------------------------------ pigeons
let birdMesh = null;
function pigeons(at, n) {
  const sp = findSpot(at.x, at.z, 3, 25); if (!sp) return;
  for (let i = 0; i < n; i++) { const a = rand(0, 6.28), d = rand(0, 3.5), x = sp.x + Math.cos(a) * d, z = sp.z + Math.sin(a) * d; birds.push({ hx: x, hz: z, x, z, y: groundAt(x, z, sp.y + 1), gy: groundAt(x, z, sp.y + 1), h: rand(0, 6.28), st: 0, t: rand(0, 5), vy: 0, ph: rand(0, 6) }); }
}
function buildBirds() {
  if (!birds.length) return;
  const g = new THREE.SphereGeometry(.11, 6, 5); g.scale(1, .8, 1.5); g.translate(0, .1, 0);
  birdMesh = new THREE.InstancedMesh(g, std(0x8a8f99, { r: .8 }), birds.length); birdMesh.frustumCulled = false; scene.add(birdMesh);
}
const O = new THREE.Object3D();
function birdsTick(dt) {
  if (!birdMesh) return; const p = A.pl;
  birds.forEach((b, i) => {
    const d = Math.hypot(p.x - b.x, p.z - b.z);
    if (b.st === 0) { // au sol : picore, s'envole si on approche
      b.t -= dt; if (b.t <= 0) { b.t = rand(1, 3); b.h += rand(-1.5, 1.5); }
      const hop = Math.max(0, Math.sin(b.ph += dt * 6)) * .03; b.x += Math.sin(b.h) * dt * .15; b.z += Math.cos(b.h) * dt * .15;
      if (Math.hypot(b.x - b.hx, b.z - b.hz) > 4) b.h = Math.atan2(b.hx - b.x, b.hz - b.z);
      b.y = b.gy + hop;
      if (d < 4.5 || (p.car && d < 12)) { b.st = 1; b.vy = rand(4, 6); b.t = rand(7, 12); b.h = Math.atan2(b.x - p.x, b.z - p.z) + rand(-.6, .6); }
    } else { // en vol : s'éloigne, tourne, puis revient se poser
      b.t -= dt; b.vy = b.t > 3 ? Math.max(0, b.vy - dt * 1.5) : -2.2;
      if (b.t <= 3) b.h = Math.atan2(b.hx - b.x, b.hz - b.z);
      b.x += Math.sin(b.h) * dt * 7; b.z += Math.cos(b.h) * dt * 7; b.y += b.vy * dt;
      if (b.t <= 3 && Math.hypot(b.x - b.hx, b.z - b.hz) < 3 || b.t < -6) { b.st = 0; b.x = b.hx + rand(-2, 2); b.z = b.hz + rand(-2, 2); b.gy = groundAt(b.x, b.z, b.gy + 1); b.y = b.gy; }
      b.y = Math.max(b.y, b.gy);
    }
    O.position.set(b.x, b.y, b.z); O.rotation.set(b.st ? -.2 : 0, b.h, b.st ? Math.sin(performance.now() * .03 + i) * .5 : 0); O.scale.setScalar(1); O.updateMatrix(); birdMesh.setMatrixAt(i, O.matrix);
  });
  birdMesh.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------ init et boucle
export function initLife(api) {
  A = api;
  try {
    terrace(PL.flon); terrace(PL.stf); terrace(PL.cath); terrace({ x: (PL.flon.x + PL.stf.x) / 2, z: (PL.flon.z + PL.stf.z) / 2 });
    market(PL.riponne);
    musician(PL.flon, 0x8a4a1a); musician(PL.stf, 0x1a1a1a);
    busStop(PL.riponne, 20, -18); busStop(PL.stf, -18, 14); busStop(PL.flon, 22, 20);
    kiosk(PL.stf);
    for (const k of ['flon', 'riponne', 'stf', 'cath']) { planters(PL[k], 10); bikes(PL[k], 5); pigeons(PL[k], 9); }
    flush(); buildBirds(); setTimeout(grabBikes, 4000);
  } catch (e) { console.warn('décors', e); }
  ready = true;
}
export function lifeTick(dt) {
  if (!ready || !A) return;
  const p = A.pl, inside = A.inside();
  for (const q of people) {
    const d = Math.hypot(p.x - q.x, p.z - q.z), vis = d < 75 && !inside; q.hm.g.visible = vis; if (!vis || d > 55) continue;
    q.t += dt;
    let a = q.anim;
    if (q.anim === 'sit') a = 'sit';
    else if (q.fan) a = Math.sin(q.t * .7) > .85 ? 'jump' : 'idle';
    else if (q.anim === 'idle' && Math.sin(q.t * .4) > .7) a = 'talk';
    animate(q.hm, a, dt);
    if (q.talk && q.anim === 'sit') q.hm.head.rotation.y = Math.sin(q.t * .9) * .4;
    // les passants se tournent vers toi quand tu passes tout près
    if (d < 3 && q.anim !== 'sit' && !q.music) q.hm.g.rotation.y += (Math.atan2(p.x - q.x, p.z - q.z) - q.hm.g.rotation.y) * Math.min(1, dt * 2);
  }
  birdsTick(dt);
}
export const LIFE_DBG = { people, birds, inst };
export { findSpot, free };
