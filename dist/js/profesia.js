import {roadClearance,fountainSpot} from './clean-district.js';
// Décors repris de l'artefact « Profesia — Cité de la Foudre 3D » : fontaines à jets animés, arbres à feuillage
// facetté, nuages qui dérivent, bannières de la Foudre (éclair jaune sur bleu), bancs et lanternes,
// et un terrain de foot de quartier « Foudre FC » où des jeunes jouent pour de vrai (ballon, buts, projecteurs la nuit).
import { THREE, scene, rand } from './core.js';
import { W, groundAt, terrainH, solidAt } from './world.js';
import { PL } from './mission.js';
import { makeHuman, animate } from './human.js';
import { ENV } from './env.js';
import { findSpot } from './life.js';
import { buildFountain } from './fontaines.js'; // v54

let A = null, ready = false;
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .75, metalness: o.m ?? 0, flatShading: !!o.flat, ...(o.e !== undefined ? { emissive: o.e, emissiveIntensity: o.ei ?? 0 } : {}) });
const ctex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const stoneM = std(0xb9b2a4, { r: .9 }), woodM = std(0x5a3a1e), ironM = std(0x2a2a30, { m: .5, r: .5 });
const lanternM = std(0xfff2c0, { e: 0xffc060 }), headM = std(0xffffff, { e: 0xffffee });
const waterM = new THREE.MeshStandardMaterial({ color: 0x3a8fc0, roughness: .1, metalness: .3, transparent: true, opacity: .85 });
const fountains = [], clouds = [], flags = [], glow = [lanternM, headM];
let pitch = null;

// ------------------------------------------------------------------ fontaine (Profesia : bassin, colonne, jets de particules)
function fountain(at, r = 3.2) {
  const sp = findSpot(at.x, at.z, r + 3, 60); if (!sp) return;
  const off=roadClearance(W.roads), rr=Math.min(r,3.2)+.55;
  const q=fountainSpot(sp.x,sp.z,rr,{floor:(x,z)=>groundAt(x,z,terrainH(x,z)+1),free:(x,z)=>!solidAt(x,z,terrainH(x,z)+.9),offRoad:off});
  if(!q)return;sp.x=q[0];sp.z=q[1];sp.y=groundAt(...q,terrainH(...q)+1);
  // v54 : grande fontaine à vasque détaillée (fontaines.js) ; l'ancienne version reste en secours
  try { const fg = buildFountain(scene, sp.x, sp.y, sp.z, { style: 'vasque', r: Math.min(r, 3.2), cover: true, name: 'Fontaine à vasque' });
    fountains.push({ g: fg, N: 0 });
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4, d = r + 3.2; const b = new THREE.Group(); b.position.copy(fg.position); scene.add(b); bench(b, Math.cos(a) * d, Math.sin(a) * d, -a + Math.PI / 2); lantern(b, Math.cos(a + .55) * (d + .6), Math.sin(a + .55) * (d + .6)); }
    return; } catch (e) { console.warn('fontaine v54', e); }
  const g = new THREE.Group(); g.position.set(sp.x, sp.y, sp.z);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(r, r + .5, 1.2, 32), stoneM); basin.position.y = .6; g.add(basin);
  const w = new THREE.Mesh(new THREE.CircleGeometry(r - .4, 32), waterM); w.rotation.x = -Math.PI / 2; w.position.y = 1.15; g.add(w);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.5, .8, 3, 12), stoneM); col.position.y = 2.5; g.add(col);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.3, .5, .5, 16), stoneM); bowl.position.y = 4.1; g.add(bowl);
  const N = 90, pos = new Float32Array(N * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xdff6ff, size: .28, transparent: true, opacity: .85, depthWrite: false })); pts.position.y = 4.3; pts.frustumCulled = false; g.add(pts);
  scene.add(g);
  fountains.push({ g, pos, N, r, pts, ph: Array.from({ length: N }, () => Math.random()), an: Array.from({ length: N }, () => Math.random() * 6.28) });
  // bancs et lanternes autour, comme sur les places de Profesia
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4, d = r + 3.2; bench(g, Math.cos(a) * d, Math.sin(a) * d, -a + Math.PI / 2); lantern(g, Math.cos(a + .55) * (d + .6), Math.sin(a + .55) * (d + .6)); }
}
function fountainsTick(dt) {
  const p = A.pl;
  for (const f of fountains) {
    if (!f.N) continue;
    if (Math.hypot(p.x - f.g.position.x, p.z - f.g.position.z) > 90) continue;
    for (let i = 0; i < f.N; i++) {
      f.ph[i] += dt * .55; if (f.ph[i] > 1) { f.ph[i] -= 1; f.an[i] = Math.random() * 6.28; }
      const t = f.ph[i], rr = t * (f.r - .7);
      f.pos[i * 3] = Math.cos(f.an[i]) * rr; f.pos[i * 3 + 1] = 2.6 * t - 6.2 * t * t; f.pos[i * 3 + 2] = Math.sin(f.an[i]) * rr;
    }
    f.pts.geometry.attributes.position.needsUpdate = true;
  }
}
function bench(g, x, z, ry) {
  const b = new THREE.Group();
  const s = new THREE.Mesh(new THREE.BoxGeometry(2.2, .12, .6), woodM); s.position.y = .55; b.add(s);
  const bk = new THREE.Mesh(new THREE.BoxGeometry(2.2, .5, .1), woodM); bk.position.set(0, .85, -.28); b.add(bk);
  for (const q of [-.9, .9]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.1, .55, .55), ironM); l.position.set(q, .27, 0); b.add(l); }
  b.position.set(x, 0, z); b.rotation.y = ry; g.add(b);
}
function lantern(g, x, z) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 3.4, 6), ironM); pole.position.set(x, 1.7, z); g.add(pole);
  const h = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), lanternM); h.position.set(x, 3.5, z); g.add(h);
}

// ------------------------------------------------------------------ arbres de Profesia (tronc + 4 boules facettées), instanciés
const trees = [];
function treeRow(at, n, spread = 55) {
  for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
    const sp = findSpot(at.x + rand(-spread, spread), at.z + rand(-spread, spread), 2.2, 8); if (!sp) continue;
    if (trees.some(t => Math.hypot(t.x - sp.x, t.z - sp.z) < 7)) continue;
    trees.push({ ...sp, s: rand(.55, .85), ry: rand(0, 6.28), c: [0x3a8a44, 0x4a9a3a, 0x2f7a4a, 0x6a9a2a][rand(0, 4) | 0] }); i++;
  }
}
function buildTrees() {
  if (!trees.length) return;
  const trunk = new THREE.CylinderGeometry(.45, .7, 7, 8).translate(0, 3.5, 0);
  const parts = [[0, 8, 0, 3.2], [1.6, 7, .8, 2.2], [-1.5, 7.3, -.6, 2.3], [0, 9.6, 0, 2.2]].map(([a, b, c, r]) => new THREE.IcosahedronGeometry(r, 1).translate(a, b, c));
  const leaves = parts.reduce((acc, g) => { acc.push(g); return acc; }, []);
  const tm = new THREE.InstancedMesh(trunk, std(0x6b4a2b), trees.length);
  const lms = leaves.map(g => new THREE.InstancedMesh(g, std(0xffffff, { flat: true }), trees.length));
  const o = new THREE.Object3D(), c = new THREE.Color();
  trees.forEach((t, i) => {
    o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.ry, 0); o.scale.setScalar(t.s); o.updateMatrix();
    tm.setMatrixAt(i, o.matrix); lms.forEach(m => { m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHex(t.c)); });
  });
  for (const m of [tm, ...lms]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
}

// ------------------------------------------------------------------ bannières de la Foudre (drapeau bleu, éclair jaune)
const banT = ctex(64, 128, (c, w, h) => {
  c.fillStyle = '#1d2f7a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4c63a';
  c.beginPath(); c.moveTo(36, 16); c.lineTo(16, 68); c.lineTo(30, 68); c.lineTo(24, 112); c.lineTo(50, 56); c.lineTo(36, 56); c.closePath(); c.fill();
  c.fillStyle = '#f4c63a'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5);
});
function banners(at, n) {
  const sp = findSpot(at.x, at.z, 6, 50); if (!sp) return;
  const mat = new THREE.MeshStandardMaterial({ map: banT, side: THREE.DoubleSide, roughness: .8 });
  for (let k = 0; k < n; k++) {
    const a = k / n * 6.28 + rand(-.2, .2), d = rand(7, 11), x = sp.x + Math.cos(a) * d, z = sp.z + Math.sin(a) * d;
    const q = findSpot(x, z, .6, 6); if (!q) continue;
    const g = new THREE.Group(); g.position.set(q.x, q.y, q.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 6.5, 6), ironM); pole.position.y = 3.25; g.add(pole);
    const geo = new THREE.PlaneGeometry(1.3, 2.6, 6, 1); geo.translate(.68, 0, 0);
    const fl = new THREE.Mesh(geo, mat); fl.position.y = 5; g.add(fl);
    g.rotation.y = rand(0, 6.28); scene.add(g);
    flags.push({ fl, base: geo.attributes.position.array.slice(), ph: rand(0, 6) });
  }
}
function flagsTick(dt) {
  const p = A.pl;
  for (const f of flags) {
    const wp = f.fl.parent.position; if (Math.hypot(p.x - wp.x, p.z - wp.z) > 70) continue;
    f.ph += dt * 3; const a = f.fl.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = f.base[i * 3]; a.array[i * 3 + 2] = Math.sin(f.ph + x * 2.4) * .18 * x; }
    a.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ nuages de Profesia (5 boules aplaties), qui dérivent
function buildClouds() {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .9, fog: false });
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(rand(10, 20), 10, 8), mat); s.position.set(k * 14 - 28, rand(-3, 5), rand(-6, 6)); s.scale.y = .6; g.add(s); }
    const a = rand(0, 6.28), r = rand(80, 480); g.position.set(Math.cos(a) * r, rand(140, 220), Math.sin(a) * r); g.userData.v = rand(1.5, 3.5);
    scene.add(g); clouds.push(g);
  }
  clouds.mat = mat;
}
function cloudsTick(dt) {
  const h = ENV.hour, day = h > 6.5 && h < 19.5 ? 1 : h > 5.5 && h < 20.5 ? .5 : .12;
  const wet = ENV.weather === 'pluie' || ENV.weather === 'orage';
  clouds.mat.color.setScalar(wet ? .45 * day + .1 : day); clouds.mat.opacity = wet ? .97 : .88;
  for (const g of clouds) { g.position.x += g.userData.v * dt; if (g.position.x > 600) g.position.x = -600; }
}

// ------------------------------------------------------------------ terrain « Foudre FC » : pelouse rayée, buts, projecteurs, match de quartier
const pitchT = (w, h) => ctex(512, Math.round(512 * h / w), (c, W, H) => {
  for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#4aa83a' : '#56b845'; c.fillRect(i * W / 10, 0, W / 10, H); }
  c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(12, 12, W - 24, H - 24);
  c.beginPath(); c.moveTo(W / 2, 12); c.lineTo(W / 2, H - 12); c.stroke(); c.beginPath(); c.arc(W / 2, H / 2, H * .17, 0, 6.29); c.stroke();
  c.strokeRect(12, H * .3, W * .12, H * .4); c.strokeRect(W - 12 - W * .12, H * .3, W * .12, H * .4);
  c.fillStyle = '#f4c63a'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.globalAlpha = .55; c.fillText('⚡ FOUDRE FC', W / 2, H * .62); c.globalAlpha = 1;
});
function goal(g, x, dir) {
  const wm = std(0xffffff, { r: .4 });
  for (const s of [-2.2, 2.2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.15, 2, .15), wm); p.position.set(x, 1, s); g.add(p); }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(.15, .15, 4.55), wm); bar.position.set(x, 2, 0); g.add(bar);
  const net = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2, 4.4), new THREE.MeshStandardMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: .5 }));
  net.position.set(x + dir * .65, 1, 0); g.add(net);
}
function floodlight(g, x, z) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.2, .3, 11, 8), std(0xaaaaaa, { m: .5 })); pole.position.set(x, 5.5, z); g.add(pole);
  const h = new THREE.Mesh(new THREE.BoxGeometry(2, 1, .4), headM); h.position.set(x, 11, z); h.lookAt(0, 0, 0); g.add(h);
}
function buildPitch() {
  const PW = 30, PH = 18;
  let sp = null;
  for (const k of ['riponne', 'cath', 'stf', 'flon']) { const at = PL[k]; for (let tr = 0; tr < 10 && !sp; tr++) { const a = tr * .63, d = 40 + tr * 9; sp = findSpot(at.x + Math.cos(a) * d, at.z + Math.sin(a) * d, 13, 30); } if (sp) break; }
  if (!sp) return;
  const g = new THREE.Group(); g.position.set(sp.x, sp.y + .05, sp.z); g.rotation.y = rand(0, 3.14);
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(PW + 2, PH + 2), new THREE.MeshStandardMaterial({ map: pitchT(PW, PH), roughness: .9 }));
  turf.rotation.x = -Math.PI / 2; turf.receiveShadow = true; g.add(turf);
  // grillage bas autour
  const fm = new THREE.MeshStandardMaterial({ color: 0x334455, wireframe: true, transparent: true, opacity: .22 });
  for (const [x, z, w, d] of [[0, -(PH / 2 + 1.6), PW + 4, .05], [0, PH / 2 + 1.6, PW + 4, .05]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, 2.4, d, 14, 2, 1), fm); f.position.set(x, 1.2, z); g.add(f); }
  goal(g, -PW / 2, -1); goal(g, PW / 2, 1);
  floodlight(g, -PW / 2 - 2, -PH / 2 - 2.5); floodlight(g, PW / 2 + 2, PH / 2 + 2.5);
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.22, 1), std(0xffffff, { flat: true })); ball.castShadow = true; g.add(ball);
  const lamp = new THREE.PointLight(0xfff4dd, 0, 45, 1.2); lamp.position.set(0, 10, 0); g.add(lamp);
  scene.add(g); g.updateMatrixWorld(true);
  const kids = [];
  const TEAM = [0x1d2f7a, 0xe63946];
  for (let i = 0; i < 6; i++) {
    const team = i % 2, hm = makeHuman({ skin: rand(0, 6) | 0, hair: rand(0, 4) | 0, hairCol: rand(0, 5) | 0, beard: 0, build: 0, outfit: rand(0, 8) | 0, shoes: rand(0, 3) | 0, watch: false, chain: false, body: Math.random() < .45 ? 1 : 0 });
    hm.g.scale.setScalar(.85); g.add(hm.g);
    // maillot de l'équipe : petit dossard coloré
    const bib = new THREE.Mesh(new THREE.BoxGeometry(.46, .4, .3), std(TEAM[team])); bib.position.y = 1.18; hm.g.add(bib);
    const k = { hm, team, x: (team ? 1 : -1) * rand(3, 11), z: rand(-6, 6), h: 0, cd: 0 }; kids.push(k);
  }
  // un public sur le banc de touche
  for (let i = 0; i < 3; i++) bench(g, -6 + i * 6, PH / 2 + 3, Math.PI);
  pitch = { g, lamp, kids, ball, b: { x: 0, z: 0, y: .22, vx: 0, vz: 0, vy: 0 }, PW, PH, score: [0, 0], cheer: 0 };
}
const inv = new THREE.Matrix4(), tmp = new THREE.Vector3();
function pitchTick(dt) {
  if (!pitch) return;
  const p = A.pl, P = pitch, wp = P.g.position, d = Math.hypot(p.x - wp.x, p.z - wp.z);
  P.g.visible = d < 160; if (d > 70) return;
  const b = P.b, hw = P.PW / 2, hh = P.PH / 2;
  // le joueur peut taper dans le ballon en passant dessus
  tmp.set(p.x, p.y, p.z); inv.copy(P.g.matrixWorld).invert(); tmp.applyMatrix4(inv);
  if (!p.car && Math.hypot(tmp.x - b.x, tmp.z - b.z) < .9 && b.y < .6) { const a = Math.atan2(b.x - tmp.x, b.z - tmp.z); b.vx = Math.sin(a) * 13; b.vz = Math.cos(a) * 13; b.vy = 4; }
  // ballon
  b.vy -= 18 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
  if (b.y < .22) { b.y = .22; b.vy = Math.abs(b.vy) > 2 ? -b.vy * .45 : 0; }
  const f = Math.pow(.55, dt); b.vx *= f; b.vz *= f;
  if (Math.abs(b.z) > hh) { b.z = Math.sign(b.z) * hh; b.vz = -b.vz * .6; }
  if (Math.abs(b.x) > hw) {
    if (Math.abs(b.z) < 2.1 && b.y < 2) { // but !
      const t = b.x > 0 ? 0 : 1; P.score[t]++; P.cheer = 2.5;
      if (d < 40) A.toast('⚡ But au Foudre FC ! ' + (t ? 'Rouges' : 'Bleus') + ' · ' + P.score[0] + '–' + P.score[1]);
      Object.assign(b, { x: 0, z: 0, y: 1.5, vx: 0, vz: 0, vy: 3 });
    } else { b.x = Math.sign(b.x) * hw; b.vx = -b.vx * .6; }
  }
  P.ball.position.set(b.x, b.y, b.z); P.ball.rotation.x += b.vz * dt * 3; P.ball.rotation.z -= b.vx * dt * 3;
  // joueurs : le plus proche de chaque équipe va au ballon, les autres tiennent leur poste
  P.cheer -= dt;
  for (const t of [0, 1]) {
    const mine = P.kids.filter(k => k.team === t); let best = null, bd = 1e9;
    for (const k of mine) { const dd = Math.hypot(k.x - b.x, k.z - b.z); if (dd < bd) { bd = dd; best = k; } }
    for (const k of mine) {
      k.cd -= dt;
      let tx, tz;
      if (k === best) { tx = b.x + (t ? .5 : -.5); tz = b.z; }
      else { const i = mine.indexOf(k); tx = (t ? 1 : -1) * (i === 0 ? hw * .65 : 3) + b.x * .3; tz = (i - 1) * 5 + b.z * .3; }
      const dx = tx - k.x, dz = tz - k.z, dl = Math.hypot(dx, dz), sp = k === best ? 5.2 : 3;
      let st = 'idle';
      if (dl > .4) { const m = Math.min(dl, sp * dt); k.x += dx / dl * m; k.z += dz / dl * m; k.h = Math.atan2(dx, dz); st = k === best ? 'run' : 'walk'; }
      else k.h = Math.atan2(b.x - k.x, b.z - k.z);
      if (k === best && bd < .8 && k.cd <= 0 && b.y < .7) { // frappe vers le but adverse
        const gx = t ? -hw - .5 : hw + .5, a = Math.atan2(gx - b.x, rand(-2.5, 2.5) - b.z), pw = Math.abs(gx - b.x) < 12 ? 15 : rand(7, 11);
        b.vx = Math.sin(a) * pw; b.vz = Math.cos(a) * pw; b.vy = rand(0, 3); k.cd = .8;
      }
      if (P.cheer > 0) st = 'jump';
      k.hm.g.position.set(k.x, 0, k.z); k.hm.g.rotation.y = k.h; animate(k.hm, st, dt);
    }
  }
}

// ------------------------------------------------------------------ init et boucle
export function initProfesia(api) {
  A = api;
  try {
    fountain(PL.riponne, 3.6); fountain(PL.cath, 3); fountain({ x: (PL.stf.x + PL.riponne.x) / 2, z: (PL.stf.z + PL.riponne.z) / 2 }, 2.6);
    for (const k of ['flon', 'riponne', 'stf', 'cath']) { treeRow(PL[k], 9); banners(PL[k], 4); }
    buildTrees(); buildClouds(); buildPitch();
  } catch (e) { console.warn('profesia', e); }
  ready = true;
}
export function profesiaTick(dt) {
  if (!ready || !A) return;
  const night = ENV.hour > 19.5 || ENV.hour < 6.5;
  for (const m of glow) m.emissiveIntensity = night ? 2.2 : 0;
  if (pitch) pitch.lamp.intensity = night ? 60 : 0;
  fountainsTick(dt); flagsTick(dt); cloudsTick(dt); pitchTick(dt);
}
export const PROF_DBG = { fountains, trees, flags, clouds, get pitch() { return pitch; } };
