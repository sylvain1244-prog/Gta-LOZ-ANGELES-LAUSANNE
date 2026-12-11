// v24 « Néo-Lausanne 2150 », v27 « Los Angeles 2100 » : une ville du futur qui flotte à 700 m au-dessus de Lausanne.
// Gratte-ciel de verre et de lumière, flèche géante, monorail, voitures volantes, robots, hologrammes.
// On y va par la Machine temporelle (Flon) ou depuis le menu « Mondes et mini-jeux » du titre.
import { THREE, scene } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, groundAt } from './world.js';
import { PL } from './mission.js';

export const FY = 700, FR = 380;
const BLOCK = 70;
let A = null, city = null, on = false, portal = null, back = null;
let seed = 2150; const rnd = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (seed / 2147483647) * (b - a); };
const pick = a => a[Math.floor(rnd(0, a.length))];

// ------------------------------------------------------------------ textures
function winTex(base, lit, pal) {
  // 4 colonnes × 8 étages : vitrages en bandes horizontales, étages allumés ou éteints
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 64, 128);
  for (let r = 0; r < 8; r++) {
    const floorOn = Math.random() < lit, col = Math.random() < .75 ? pal[0] : pick(pal);
    for (let k = 0; k < 4; k++) { x.globalAlpha = floorOn ? (Math.random() < .85 ? .75 + Math.random() * .25 : .15) : (Math.random() < .12 ? .8 : .08); x.fillStyle = col; x.fillRect(k * 16 + 1, r * 16 + 3, 14, 11); }
  }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.magFilter = THREE.LinearFilter; return t;
}
function roadTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), k = 512 / BLOCK, rw = 9 * k;
  x.fillStyle = '#34465c'; x.fillRect(0, 0, 512, 512); // dalles des îlots
  x.strokeStyle = 'rgba(120,170,220,.12)'; x.lineWidth = 2; for (let i = 0; i <= 512; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.moveTo(0, i); x.lineTo(512, i); x.stroke(); }
  x.fillStyle = '#0b0f16'; x.fillRect(0, 0, 512, rw); x.fillRect(0, 512 - rw, 512, rw); x.fillRect(0, 0, rw, 512); x.fillRect(512 - rw, 0, rw, 512);
  x.fillStyle = '#2ff0ff'; for (const o of [rw - 4, 512 - rw]) { x.fillRect(0, o, 512, 4); x.fillRect(o, 0, 4, 512); }
  x.fillStyle = 'rgba(255,60,200,.8)'; for (let i = 0; i < 512; i += 40) { x.fillRect(i, 0, 22, 3); x.fillRect(i, 509, 22, 3); x.fillRect(0, i, 3, 22); x.fillRect(509, i, 3, 22); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const HOLO = ['LOS ANGELES 2100', 'BIENVENUE EN 2100', 'SUNSET BLVD · NIVEAU 40', 'TACOS ORBITAUX', 'STUDIOS HOLO', 'SURF ANTI-G', 'MÉTRO LA–LUNE', 'PLAGE VIRTUELLE', 'ROBO-VALET 24/7', 'TAXI-DRONE'];
function holoTex(t, c1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.strokeStyle = c1; x.lineWidth = 5; x.strokeRect(5, 5, 502, 118);
  let s = 60; x.font = `800 ${s}px system-ui, sans-serif`; while (x.measureText(t).width > 470 && s > 20) { s -= 2; x.font = `800 ${s}px system-ui, sans-serif`; }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = c1; x.shadowBlur = 16; x.fillStyle = '#fff'; x.fillText(t, 256, 66);
  x.globalAlpha = .15; x.fillStyle = c1; for (let y = 0; y < 128; y += 4) x.fillRect(0, y, 512, 1);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
// UV des façades à l'échelle du monde : une fenêtre ≈ 2 m × 3,5 m quelle que soit la taille de la tour
function scaleUV(g, su, sv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
const put = (g, x, y, z, ry = 0) => { g.rotateY(ry); g.translate(x, y, z); return g; };

// ------------------------------------------------------------------ construction de la ville
function build() {
  seed = 2150;
  const g = new THREE.Group(); g.name = 'neo-lausanne'; scene.add(g);
  const solids = [], roofs = [], tops = [];
  const pal1 = ['#bfe8ff', '#7fd8ff', '#ffffff', '#ffd9a0'], pal2 = ['#ff6ad5', '#c08cff', '#6af2ff'], pal3 = ['#ffe9b0', '#fff', '#a0ffd8'];
  const MW = [
    new THREE.MeshStandardMaterial({ color: 0x1a2a3e, roughness: .18, metalness: .7, emissive: 0xffffff, emissiveMap: winTex('#05080e', .6, pal1), emissiveIntensity: 1.3 }),
    new THREE.MeshStandardMaterial({ color: 0x2a1a3a, roughness: .2, metalness: .6, emissive: 0xffffff, emissiveMap: winTex('#07040c', .5, pal2), emissiveIntensity: 1.2 }),
    new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: .35, metalness: .3, emissive: 0xffffff, emissiveMap: winTex('#000', .45, pal3), emissiveIntensity: .9 }),
  ];
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, roughness: .25, metalness: .95 });
  const NEON = [0x2ff0ff, 0xff3ad0, 0xb06cff, 0xffd23a].map(c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
  const buckets = { w0: [], w1: [], w2: [], metal: [], n0: [], n1: [], n2: [], n3: [] };
  const neon = (geo) => buckets['n' + Math.floor(rnd(0, 4))].push(geo);
  // contours néon des bâtiments (lignes fines, fusionnées par couleur)
  const edgeGeos = [[], [], [], []];
  const edgeAdd = (w, h, d, x, y, z, ry = 0) => { const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)); e.rotateY(ry); e.translate(x, y, z); edgeGeos[Math.floor(rnd(0, 4))].push(e); };

  // sol : un disque de dalles avec les rues lumineuses
  const ground = new THREE.CircleGeometry(FR + 12, 96); ground.rotateX(-Math.PI / 2);
  { const P = ground.attributes.position, uv = ground.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / BLOCK, -P.getZ(i) / BLOCK); }
  const gm = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ map: roadTex(), roughness: .35, metalness: .3, emissive: 0xffffff, emissiveMap: roadTex(), emissiveIntensity: .35 })); gm.position.y = FY; gm.receiveShadow = true; g.add(gm);
  // dessous de la ville (visible en volant) et anneau de bord
  const under = new THREE.Mesh(new THREE.ConeGeometry(FR + 12, 160, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x20262e, metalness: .8, roughness: .4, side: THREE.DoubleSide })); under.rotation.x = Math.PI; under.position.y = FY - 80; g.add(under);
  for (let k = 0; k < 6; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry((FR + 12) * (1 - k * .15), .8, 6, 96), NEON[k % 2]); r.rotation.x = Math.PI / 2; r.position.y = FY - 2 - k * 25; g.add(r); }
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(FR + 12, FR + 12, 3, 96, 1, true), new THREE.MeshBasicMaterial({ color: 0x2ff0ff, transparent: true, opacity: .35, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })); edge.position.y = FY + 1.5; g.add(edge);

  // tours : un ou plusieurs gratte-ciel par îlot
  for (let bx = -6; bx < 6; bx++) for (let bz = -6; bz < 6; bz++) {
    const cx = bx * BLOCK + BLOCK / 2, cz = bz * BLOCK + BLOCK / 2, d = Math.hypot(cx, cz);
    if (d > FR - 40) continue;
    if (d < 80) continue; // grande place centrale (la Flèche)
    if (reserved(cx, cz)) continue; // monuments de Lausanne et front de lac
    if (rnd() < .12) { park(cx, cz); continue; }
    const n = rnd() < .5 ? 1 : rnd() < .6 ? 2 : 4, lot = BLOCK - 22;
    for (let k = 0; k < n; k++) {
      const sx = n === 1 ? 0 : n === 2 ? (k ? 1 : -1) * lot / 4 : ((k & 1) ? 1 : -1) * lot / 4, sz = n === 4 ? ((k & 2) ? 1 : -1) * lot / 4 : 0;
      const x = cx + sx, z = cz + sz, wmax = n === 1 ? lot * .8 : lot / 2 - 3;
      const far = 1 - d / FR, h = (n === 1 ? rnd(80, 260) : rnd(40, 160)) * (.55 + far * .8);
      tower(x, z, wmax, h);
    }
  }
  function tower(x, z, wmax, h) {
    const ty = rnd(), bucket = buckets['w' + Math.floor(rnd(0, 3))];
    if (ty < .34) { // prisme de verre, avec retraits
      let w = rnd(wmax * .6, wmax), dd = rnd(wmax * .6, wmax), y = 0, steps = rnd() < .5 ? 1 : 3;
      for (let s = 0; s < steps; s++) { const hh = h / steps * (s === 0 ? 1.1 : .95); bucket.push(put(scaleUV(new THREE.BoxGeometry(w, hh, dd), w / 12, hh / 28), x, FY + y + hh / 2, z)); edgeAdd(w + .2, hh, dd + .2, x, FY + y + hh / 2, z); if (s === 0) solids.push({ x, z, hw: w / 2, hd: dd / 2, y0: FY, top: FY + y + hh }); y += hh; neon(put(new THREE.BoxGeometry(w + .6, .5, dd + .6), x, FY + y, z)); w *= .72; dd *= .72; }
      for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (rnd() < .6) neon(put(new THREE.BoxGeometry(.4, h * .6, .4), x + ex * w / .72 / 2, FY + h * .32, z + ez * dd / .72 / 2));
      roofs.push({ x, z, hw: w / .72 / 2, hd: dd / .72 / 2, top: FY + y }); tops.push([x, FY + y, z]);
      if (rnd() < .5) buckets.metal.push(put(new THREE.ConeGeometry(1.2, rnd(15, 40), 6), x, FY + y + 12, z));
    } else if (ty < .6) { // cylindre avec anneaux de néon
      const r = rnd(wmax * .3, wmax * .5); bucket.push(put(scaleUV(new THREE.CylinderGeometry(r * .8, r, h, 28), Math.PI * 2 * r / 12, h / 28), x, FY + h / 2, z));
      solids.push({ x, z, r, y0: FY, top: FY + h }); roofs.push({ x, z, r: r * .8, top: FY + h }); tops.push([x, FY + h, z]);
      for (let y = 30; y < h; y += rnd(25, 45)) { const t = new THREE.TorusGeometry(r * (1 - y / h * .2) + 1.2, .45, 6, 32); t.rotateX(Math.PI / 2); neon(put(t, x, FY + y, z)); }
      buckets.metal.push(put(new THREE.CylinderGeometry(.5, .5, 30, 6), x, FY + h + 15, z));
    } else if (ty < .8) { // tour torsadée : étages qui tournent
      const w = rnd(wmax * .55, wmax * .8), fl = Math.floor(h / 6);
      for (let i = 0; i < fl; i++) { const sg = scaleUV(new THREE.BoxGeometry(w, 5.4, w * .7), w / 12, 5.4 / 28); bucket.push(put(sg, x, FY + i * 6 + 2.7, z, i * .045)); }
      solids.push({ x, z, r: w * .42, y0: FY, top: FY + fl * 6 }); roofs.push({ x, z, r: w * .35, top: FY + fl * 6 }); tops.push([x, FY + fl * 6, z]);
      neon(put(new THREE.BoxGeometry(w * 1.02, .4, w * .72), x, FY + fl * 6, z, fl * .045));
    } else { // aiguille effilée et dôme
      const r = rnd(wmax * .3, wmax * .45);
      bucket.push(put(scaleUV(new THREE.CylinderGeometry(r * .25, r, h, 6), r * 4 / 12, h / 28), x, FY + h / 2, z));
      solids.push({ x, z, r: r * .9, y0: FY, top: FY + h * .5 });
      const dome = new THREE.SphereGeometry(r * 1.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); buckets.metal.push(put(dome, x, FY, z));
      neon(put(new THREE.CylinderGeometry(.6, .6, h * .4, 6), x, FY + h + h * .2 - 2, z)); tops.push([x, FY + h, z]);
    }
  }
  function park(cx, cz) {
    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, .4, 32), new THREE.MeshStandardMaterial({ color: 0x1a5a3a, emissive: 0x0a3a20, roughness: .8 })); lawn.position.set(cx, FY + .2, cz); g.add(lawn);
    for (let i = 0; i < 7; i++) { const a = rnd(0, 6.28), d = rnd(4, 18), tx = cx + Math.cos(a) * d, tz = cz + Math.sin(a) * d, th = rnd(4, 8);
      buckets.metal.push(put(new THREE.CylinderGeometry(.25, .35, th, 6), tx, FY + th / 2, tz));
      const crown = new THREE.SphereGeometry(rnd(1.8, 3), 10, 8); neon(put(crown, tx, FY + th + 1.5, tz)); }
  }

  // la Flèche du Léman : monument central de 320 m
  const SP = 320;
  buckets.w2.push(put(scaleUV(new THREE.CylinderGeometry(3, 18, SP, 8), 5, SP / 28), 0, FY + SP / 2, 0));
  solids.push({ x: 0, z: 0, r: 17, y0: FY, top: FY + SP * .6 });
  for (let i = 1; i < 8; i++) { const t = new THREE.TorusGeometry(26 - i * 2.4, .9, 8, 48); t.rotateX(Math.PI / 2 + (i % 2 ? .25 : -.25)); neon(put(t, 0, FY + i * 38, 0)); }
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(10, 0), new THREE.MeshBasicMaterial({ color: 0x9ff8ff, toneMapped: false })); crystal.position.y = FY + SP + 12; g.add(crystal);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 6, 1600, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x6af2ff, transparent: true, opacity: .18, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); beam.position.y = FY + SP + 800; g.add(beam);
  // place centrale : dalle claire, cercle de néon, fontaine-hologramme
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, .3, 64), new THREE.MeshStandardMaterial({ color: 0x3a4658, roughness: .25, metalness: .6 })); plaza.position.y = FY + .15; g.add(plaza);
  for (const r of [30, 52, 68]) { const t = new THREE.TorusGeometry(r, .3, 4, 96); t.rotateX(Math.PI / 2); neon(put(t, 0, FY + .4, 0)); }

  // passerelles aériennes entre tours voisines
  for (let i = 0; i < 40; i++) {
    const a = pick(tops), b = pick(tops), dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), y = Math.min(a[1], b[1]) * .3 + FY * .7;
    if (L < 40 || L > 90 || y < FY + 30) continue;
    const br = new THREE.BoxGeometry(3, 1.2, L); br.rotateY(Math.atan2(dx, dz)); br.translate((a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2); buckets.metal.push(br);
    const ln = new THREE.BoxGeometry(.25, .25, L); ln.rotateY(Math.atan2(dx, dz)); ln.translate((a[0] + b[0]) / 2, y + .8, (a[2] + b[2]) / 2); neon(ln);
  }
  const LMo = landmarks({ g, buckets, neon, solids, roofs, tops, NEON, metal, MW, edgeAdd });
  [LMo.dome, ...LMo.beams.map(b => b.m), ...LMo.pods.pods.map(p => p.p), ...LMo.swans.map(w => w.s)].forEach(o => o.traverse(q => q.userData.anim = true));
  const LA = laExtras(g, neon);
  edgeGeos.forEach((arr, i) => { if (arr.length) g.add(new THREE.LineSegments(mergeGeometries(arr), new THREE.LineBasicMaterial({ color: NEON[i].color, toneMapped: false, transparent: true, opacity: .85 }))); });
  // fusion par matériau : peu d'appels de rendu pour toute la ville
  const mats = { w0: MW[0], w1: MW[1], w2: MW[2], metal, n0: NEON[0], n1: NEON[1], n2: NEON[2], n3: NEON[3] };
  for (const k in buckets) if (buckets[k].length) { const m = new THREE.Mesh(mergeGeometries(buckets[k].map(q => q.index ? q.toNonIndexed() : q)), mats[k]); m.castShadow = k[0] === 'w'; m.receiveShadow = true; g.add(m); }

  // monorail circulaire
  const RR = 250, rail = new THREE.Mesh(new THREE.TorusGeometry(RR, 1.2, 8, 160), metal); rail.rotation.x = Math.PI / 2; rail.position.y = FY + 34; g.add(rail);
  const pillars = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; pillars.push(put(new THREE.CylinderGeometry(1, 1.4, 34, 8), Math.cos(a) * RR, FY + 17, Math.sin(a) * RR)); }
  g.add(new THREE.Mesh(mergeGeometries(pillars.map(q => q.toNonIndexed())), metal));
  const train = new THREE.Group(); const tb = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, metalness: .5, roughness: .2 });
  for (let i = 0; i < 6; i++) { const car = new THREE.Mesh(new THREE.CapsuleGeometry(2, 11, 4, 12), tb); car.rotation.x = Math.PI / 2; car.userData.i = i; const st = new THREE.Mesh(new THREE.BoxGeometry(.3, .5, 12), NEON[0]); st.position.set(2.05, 0, 0); car.add(st); train.add(car); }
  g.add(train);

  // voitures volantes (instanciées)
  const NC = 90, carGeo = new THREE.CapsuleGeometry(1.1, 3.2, 4, 10); carGeo.rotateX(Math.PI / 2);
  const carM = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ color: 0x8a96a8, metalness: .8, roughness: .25 }), NC);
  const glowGeo = new THREE.BoxGeometry(2.4, .25, .3); glowGeo.translate(0, -.3, -2.6);
  const glowM = new THREE.InstancedMesh(glowGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NC);
  const cars = []; const cc = [0xff3ad0, 0x2ff0ff, 0xffd23a, 0xff4a4a].map(c => new THREE.Color(c));
  for (let i = 0; i < NC; i++) { const ax = rnd() < .5, lane = Math.round(rnd(-5, 5)) * BLOCK + (rnd() < .5 ? -3 : 3); cars.push({ ax, lane, t: rnd(-FR, FR), v: rnd(18, 40) * (rnd() < .5 ? -1 : 1), y: FY + pick([14, 28, 45, 70, 100, 140]) + rnd(-2, 2) }); glowM.setColorAt(i, pick(cc)); carM.setColorAt(i, new THREE.Color().setHSL(rnd(), .3, rnd(.3, .8))); }
  carM.frustumCulled = glowM.frustumCulled = false; g.add(carM, glowM);

  // robots piétons (instanciés)
  const NR = 70, rb = new THREE.CapsuleGeometry(.32, .9, 4, 8); rb.translate(0, .8, 0);
  const robM = new THREE.InstancedMesh(rb, new THREE.MeshStandardMaterial({ color: 0xe8edf2, metalness: .4, roughness: .3 }), NR);
  const hg = new THREE.SphereGeometry(.24, 10, 8); hg.translate(0, 1.72, 0);
  const headM = new THREE.InstancedMesh(hg, new THREE.MeshBasicMaterial({ color: 0x6af2ff, toneMapped: false }), NR);
  const robots = []; for (let i = 0; i < NR; i++) { const ax = rnd() < .5; robots.push({ ax, lane: Math.round(rnd(-5, 5)) * BLOCK + (rnd() < .5 ? -10.5 : 10.5), t: rnd(-FR * .8, FR * .8), v: rnd(1, 1.8) * (rnd() < .5 ? -1 : 1), ph: rnd(0, 6) }); }
  robM.frustumCulled = headM.frustumCulled = false; g.add(robM, headM);

  // hologrammes géants
  const holos = [];
  for (let i = 0; i < 14; i++) { const T = pick(tops), c1 = pick(['#2ff0ff', '#ff3ad0', '#ffd23a', '#b06cff']);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 7.5), new THREE.MeshBasicMaterial({ map: holoTex(HOLO[i % HOLO.length], c1), transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.position.set(T[0], T[1] + 14, T[2]); g.add(m); holos.push({ m, y: T[1] + 14, s: rnd(.1, .3) * (i % 2 ? 1 : -1), ph: rnd(0, 6) }); }

  // éclairage : lumières de la place et halo de la Flèche
  const pl1 = new THREE.PointLight(0x6af2ff, 3000, 260, 1.6); pl1.position.set(0, FY + 40, 0); g.add(pl1);
  const pl2 = new THREE.PointLight(0xff3ad0, 1500, 200, 1.6); pl2.position.set(60, FY + 25, -40); g.add(pl2);

  // portail du retour, au bord de la place
  back = makePortal(0x2ff0ff); back.position.set(-12, FY, 62); g.add(back);

  g.updateMatrixWorld(true);
  g.traverse(o => { if (!o.userData.anim && o !== train && o.parent !== train && !holos.some(h => h.m === o) && o !== crystal && o !== carM && o !== glowM && o !== robM && o !== headM) o.matrixAutoUpdate = false; });
  g.visible = false;
  return { g, solids, roofs, tops, cars, carM, glowM, robots, robM, headM, train, holos, crystal, RR, LM: LMo, LA };
}
function makePortal(col) {
  const p = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, .22, 10, 48), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); ring.position.y = 2.6; p.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.25, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); disc.position.y = 2.6; p.add(disc);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, .4, 24), new THREE.MeshStandardMaterial({ color: 0x30363e, metalness: .8, roughness: .3 })); base.position.y = .2; p.add(base);
  p.userData = { ring, disc }; return p;
}

// ------------------------------------------------------------------ entrer / sortir
export function futurEnter() {
  if (!city) city = build();
  if (!W.floats) W.floats = [];
  if (!city.hooked) {
    city.hooked = true;
    W.floats.push((x, z) => on && Math.hypot(x, z) < FR + 10 ? FY : null);
    W.floats.push((x, z) => { if (!on) return null; let best = null; for (const r of city.roofs) if (r.r ? Math.hypot(x - r.x, z - r.z) < r.r : Math.abs(x - r.x) < r.hw && Math.abs(z - r.z) < r.hd) best = Math.max(best ?? -1e9, r.top); return best; });
  }
  on = true; city.g.visible = true; W.xSolids = city.solids;
  const p = A.pl; if (p.car && A.exitCar) A.exitCar();
  p.x = 0; p.z = 72; p.y = FY + .5; p.vy = 0; p.fly = false; A.setYaw && A.setYaw(Math.PI); // face à la grande avenue sud
  if (p.hm) p.hm.g.position.set(p.x, p.y, p.z);
  A.say && A.say([{ who: 'Machine temporelle', col: '#2ff0ff', txt: 'Saut réussi : an 2100, Los Angeles. La mégapole flotte à 700 m au-dessus de l’océan de lumière. Lettres géantes sur la colline, palmiers néon, ascenseur spatial, anneaux orbitaux et drones qui dessinent dans le ciel. Le portail bleu te ramène en 2026.' }]);
  return city;
}
export function futurLeave() {
  if (!on) return; on = false; if (city) city.g.visible = false; W.xSolids = null;
  const p = A.pl, h = portal ? portal.position : { x: PL.flon.x, z: PL.flon.z };
  p.x = h.x + 3; p.z = h.z + 3; p.y = groundAt(p.x, p.z) + .5; p.vy = 0; p.fly = false; if (p.hm) p.hm.g.position.set(p.x, p.y, p.z);
}
export const futurOn = () => on;
export const futurTops = () => city ? city.tops : [];

// ------------------------------------------------------------------ boucle
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
let leaveCb = null;
export function futurTick(dt) {
  if (!A) return;
  const p = A.pl, t = performance.now() / 1000;
  if (portal) { portal.userData.ring.rotation.z += dt; portal.userData.disc.material.opacity = .3 + Math.sin(t * 3) * .1;
    if (!on && !p.car && !A.inside() && Math.hypot(p.x - portal.position.x, p.z - portal.position.z) < 3.5) A.prompt('<b>E</b> Machine temporelle : voyager à Los Angeles 2100', () => A.goFutur ? A.goFutur() : futurEnter()); }
  if (!on || !city) return;
  const c = city;
  // chute hors de la ville : la ville te rattrape
  if (p.y < FY - 40) { p.x = 0; p.z = 75; p.y = FY + .5; p.vy = 0; A.toast('Le champ de gravité de Los Angeles 2100 t’a rattrapé', true); }
  if (Math.hypot(back.position.x - p.x, back.position.z - p.z) < 3.2 && Math.abs(p.y - FY) < 4) A.prompt('<b>E</b> Portail : revenir en 2026', () => (leaveCb ? leaveCb() : futurLeave()));
  back.userData.ring.rotation.z += dt; back.userData.disc.material.opacity = .3 + Math.sin(t * 3) * .1;
  c.crystal.rotation.y += dt * .6; c.crystal.position.y = FY + 332 + Math.sin(t) * 2;
  for (const h of c.holos) { h.m.rotation.y += h.s * dt; h.m.position.y = h.y + Math.sin(t + h.ph) * 1.5; h.m.material.opacity = .85 + (Math.random() < .015 ? -.6 : 0); }
  // monorail
  c.train.children.forEach(car => { const a = t * .09 + car.userData.i * .056; car.position.set(Math.cos(a) * c.RR, FY + 37.5, Math.sin(a) * c.RR); car.rotation.set(Math.PI / 2, 0, 0); car.rotation.z = 0; car.lookAt(Math.cos(a + .01) * c.RR, FY + 37.5, Math.sin(a + .01) * c.RR); });
  // voitures volantes
  c.cars.forEach((k, i) => { k.t += k.v * dt; if (k.t > FR) k.t = -FR; if (k.t < -FR) k.t = FR;
    const x = k.ax ? k.t : k.lane, z = k.ax ? k.lane : k.t, yaw = k.ax ? (k.v > 0 ? Math.PI / 2 : -Math.PI / 2) : (k.v > 0 ? 0 : Math.PI);
    Q.setFromAxisAngle(UP, yaw); V.set(x, k.y + Math.sin(t * 2 + i) * .4, z); M4.compose(V, Q, S1); c.carM.setMatrixAt(i, M4); c.glowM.setMatrixAt(i, M4); });
  c.carM.instanceMatrix.needsUpdate = c.glowM.instanceMatrix.needsUpdate = true;
  // robots
  c.robots.forEach((r, i) => { r.t += r.v * dt; if (Math.abs(r.t) > FR * .85) r.v *= -1;
    const x = r.ax ? r.t : r.lane, z = r.ax ? r.lane : r.t, yaw = r.ax ? (r.v > 0 ? Math.PI / 2 : -Math.PI / 2) : (r.v > 0 ? 0 : Math.PI), ok = Math.hypot(x, z) < FR;
    Q.setFromAxisAngle(UP, yaw); V.set(x, FY + Math.abs(Math.sin(t * 6 + r.ph)) * .08, z); M4.compose(V, Q, ok ? S1 : V.clone().set(0, 0, 0)); c.robM.setMatrixAt(i, M4); c.headM.setMatrixAt(i, M4); });
  c.robM.instanceMatrix.needsUpdate = c.headM.instanceMatrix.needsUpdate = true;
  // v25 : écrans, projecteurs, métro m2, lac, cygnes, dôme
  const L = c.LM; scrT -= dt; if (scrT <= 0) { scrT = .12; for (const S of L.screens) drawScreen(S, t); }
  for (const b of L.beams) if (b.sweep) { b.m.rotation.set(Math.PI + Math.sin(t * .4 + b.ph) * .5, 0, Math.cos(t * .33 + b.ph) * .5); }
  for (const p of L.pods.pods) { p.t = (p.t + dt * .035) % 1; const q = L.pods.curve.getPointAt(p.t), q2 = L.pods.curve.getPointAt(Math.min(1, p.t + .01)); p.p.position.copy(q); p.p.lookAt(q2); p.p.rotateX(Math.PI / 2); }
  L.water.offset.set(t * .01, t * .02);
  for (const w of L.swans) { w.s.position.y = FY + 1 + Math.sin(t + w.ph) * .3; w.s.position.x += dt * 1.5; if (w.s.position.x > 170) w.s.position.x = -170; }
  if (L.dome) L.dome.rotation.y += dt * .2;
  laTick(c.LA, dt, t);
}
let scrT = 0;
export function futurMini(dot) { if (portal) dot(portal.position.x, portal.position.z, '#2ff0ff', 4.5); }
export function initFutur(api, onLeave) {
  A = api; leaveCb = onLeave || null;
  try {
    const f = PL.flon; if (!f) return;
    const q = A.snapToWalk(f.x + 18, f.z - 14); portal = makePortal(0x2ff0ff); portal.position.set(q.x, groundAt(q.x, q.z, (q.y ?? 0) + 2), q.z); scene.add(portal);
  } catch (e) { console.warn('futur', e); }
}
export const FUT_DBG = { enter: futurEnter, leave: futurLeave, get city() { return city; }, get portal() { return portal; } };

// ------------------------------------------------------------------ v25 : les lieux de Lausanne, version 2150
// Positions reprises du vrai plan (Flon au centre, échelle 0,85) : Cathédrale au nord-est, Riponne au nord,
// Saint-François au sud-est, Tour Bel-Air à l'ouest, Grand-Pont au-dessus de la place, le lac et Ouchy au sud.
export const LM = { cath: [277, -214], rip: [83, -264], stf: [128, 55], belair: [-112, 12], ouchy: [0, 318] };
const LAKE_Z = 250;
export function reserved(x, z) {
  if (z > LAKE_Z - 25) return true; // le front de lac
  for (const k of ['cath', 'rip', 'stf', 'belair']) { const [a, b] = LM[k]; if (Math.hypot(x - a, z - b) < (k === 'cath' ? 62 : k === 'rip' ? 58 : 40)) return true; }
  return false;
}
const SIGNS = [['RAMEN DE VENICE', '#ff3ad0'], ['BAR NÉON', '#2ff0ff'], ['HÔTEL ORBITE', '#ffd23a'], ['CYBER-KEBAB', '#ff5a3a'], ['TACOS 3000', '#ffe9a0'], ['PHARMA+', '#3aff8a'], ['ROBO-COIFFEUR', '#b06cff'], ['KARAOKÉ ZÉRO-G', '#ff3ad0'], ['CLONES & CIE', '#2ff0ff'], ['BURGER 2100', '#ffd23a'], ['CAFÉ QUANTIQUE', '#ff9a3a'], ['SALON HOLO', '#6af2ff'], ['TÉLÉPORT EXPRESS', '#3aff8a'], ['GYM ANTI-G', '#ff3a6a'], ['SUSHI MALIBU', '#2ff0ff'], ['ARCADE 8-BIT', '#c8ff3a']];
let _atlas = null;
function signAtlas() {
  if (_atlas) return _atlas;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d');
  SIGNS.forEach(([t, col], i) => {
    const X = (i % 2) * 512, Y = Math.floor(i / 2) * 128;
    x.fillStyle = 'rgba(4,6,12,.85)'; x.fillRect(X + 6, Y + 8, 500, 112);
    x.strokeStyle = col; x.lineWidth = 5; x.shadowColor = col; x.shadowBlur = 14; x.strokeRect(X + 12, Y + 14, 488, 100);
    let s = 64; x.font = `800 ${s}px system-ui, sans-serif`; while (x.measureText(t).width > 450 && s > 22) { s -= 2; x.font = `800 ${s}px system-ui, sans-serif`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.shadowBlur = 22; x.fillText(t, X + 256, Y + 66); x.shadowBlur = 0;
    x.fillStyle = col; x.globalAlpha = .9; x.fillText(t, X + 256, Y + 66); x.globalAlpha = 1;
  });
  _atlas = new THREE.CanvasTexture(c); _atlas.colorSpace = THREE.SRGBColorSpace; _atlas.anisotropy = 4; return _atlas;
}
// un panneau (quad) tiré de l'atlas, posé face à la direction (nx, nz)
function signQuad(i, w, h, x, y, z, nx, nz) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, u0 = (i % 2) * .5, v1 = 1 - Math.floor(i / 2) * .125, v0 = v1 - .125;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * .5, v0 + uv.getY(k) * .125);
  g.rotateY(Math.atan2(nx, nz)); g.translate(x, y, z); return g;
}
function screenCanvas() { const c = document.createElement('canvas'); c.width = 256; c.height = 144; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, x: c.getContext('2d'), t }; }
const ADS = [['PACIFIC AIRLINES', 'LA–Lune en 14 min', '#2ff0ff'], ['CHOCOLAT QUANTIQUE', 'fond dans 2 dimensions', '#ffd23a'], ['STUDIOS HOLO', 'joue dans ton propre film', '#ff3ad0'], ['FONDUE ORBITALE', 'au 300e étage', '#ff9a3a']];
function drawScreen(S, t) {
  const { x, c } = S, a = ADS[S.k], ph = t * .6 + S.k;
  const g = x.createLinearGradient(0, 0, 256, 144); g.addColorStop(0, '#060818'); g.addColorStop(1, a[2] + '55'); x.fillStyle = g; x.fillRect(0, 0, 256, 144);
  x.strokeStyle = a[2]; x.globalAlpha = .35; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(128 + Math.sin(ph + i) * 60, 72 + Math.cos(ph * 1.3 + i) * 30, 10 + i * 6, 0, 7); x.stroke(); } x.globalAlpha = 1;
  x.fillStyle = '#fff'; x.font = '800 24px system-ui,sans-serif'; x.textAlign = 'center'; x.fillText(a[0], 128, 60);
  x.fillStyle = a[2]; x.font = '600 15px system-ui,sans-serif'; x.fillText(a[1], 128, 88);
  x.fillStyle = 'rgba(255,255,255,.06)'; for (let y = (t * 40) % 4; y < 144; y += 4) x.fillRect(0, y, 256, 1);
  S.t.needsUpdate = true; if (Math.floor(t / 6) % ADS.length !== S.lastK) { S.lastK = Math.floor(t / 6) % ADS.length; S.k = (S.base + S.lastK) % ADS.length; }
}
function landmarks(C) {
  const { g, buckets, neon, solids, roofs, tops, NEON, metal, MW, edgeAdd } = C, out = { screens: [], beams: [], pods: null, water: null, arches: [] };
  const glass = MW[0], white = MW[2];
  const box = (b, w, h, d, x, y, z, ry = 0, su = 12, sv = 28) => { b.push(put(scaleUV(new THREE.BoxGeometry(w, h, d), w / su, h / sv), x, y, z, ry)); edgeAdd(w, h, d, x, y, z, ry); };
  // --- Cathédrale 2150 : nef de verre, transept, tour-lanterne et flèche de lumière
  { const [cx, cz] = LM.cath, ry = .35;
    const loc = (lx, lz) => [cx + lx * Math.cos(ry) + lz * Math.sin(ry), cz - lx * Math.sin(ry) + lz * Math.cos(ry)];
    let [x, z] = loc(0, 0); box(buckets.w2, 22, 26, 70, x, FY + 13, z, ry); solids.push({ x, z, r: 24, y0: FY, top: FY + 26 });
    [x, z] = loc(0, -8); box(buckets.w2, 50, 22, 16, x, FY + 11, z, ry);
    [x, z] = loc(0, -8); box(buckets.w1, 14, 60, 14, x, FY + 30, z, ry); solids.push({ x, z, r: 9, y0: FY, top: FY + 60 }); tops.push([x, FY + 60, z]);
    buckets.metal.push(put(new THREE.ConeGeometry(8, 70, 8), x, FY + 95, z, ry)); neon(put(new THREE.CylinderGeometry(.5, .5, 80, 6), x, FY + 100, z));
    for (const lz of [-30, 30]) { const [tx, tz] = loc(0, lz); box(buckets.w1, 10, 40, 10, tx, FY + 20, tz, ry); buckets.metal.push(put(new THREE.ConeGeometry(6, 26, 4), tx, FY + 53, tz, ry + .785)); }
    // rosace : anneau et disque de lumière sur la façade ouest
    const [rx, rz] = loc(0, 35.5); const ro = new THREE.Mesh(new THREE.CircleGeometry(7, 24), new THREE.MeshBasicMaterial({ map: roseTex(), toneMapped: false, side: THREE.DoubleSide })); ro.position.set(rx, FY + 16, rz); ro.rotation.y = ry; g.add(ro);
    const ring = new THREE.TorusGeometry(7.4, .35, 6, 40); ring.rotateY(ry); neon(put(ring, rx, FY + 16, rz));
    out.beams.push(beamCone(x, FY + 130, z, 0xb06cff, g));
    sign(g, 'CATHÉDRALE 2100', '#b06cff', 24, 4.5, ...loc(0, 37), FY + 30, ry); }
  // --- Palais de Rumine (Riponne) : palais à arcades lumineuses et dôme holographique
  { const [cx, cz] = LM.rip;
    box(buckets.w2, 80, 24, 26, cx, FY + 12, cz - 10); solids.push({ x: cx, z: cz - 10, hw: 40, hd: 13, y0: FY, top: FY + 24 }); roofs.push({ x: cx, z: cz - 10, hw: 40, hd: 13, top: FY + 24 }); tops.push([cx, FY + 24, cz - 10]);
    for (const sx of [-34, 34]) box(buckets.w1, 12, 38, 12, cx + sx, FY + 19, cz - 10);
    for (let i = -3; i <= 3; i++) { const a = new THREE.TorusGeometry(4, .3, 6, 24, Math.PI); neon(put(a, cx + i * 10, FY + 4, cz + 3.2)); }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(16, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2ff0ff, wireframe: true, transparent: true, opacity: .55, toneMapped: false })); dome.position.set(cx, FY + 24, cz - 10); g.add(dome); out.dome = dome;
    // place de la Riponne : grille de dalles lumineuses
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(70, 30), new THREE.MeshBasicMaterial({ map: gridTex(), transparent: true, opacity: .9, toneMapped: false })); pl.rotation.x = -Math.PI / 2; pl.position.set(cx, FY + .2, cz + 22); g.add(pl);
    sign(g, 'PALAIS DE RUMINE', '#2ff0ff', 26, 5, cx, cz + 3.4, FY + 28, 0); }
  // --- Saint-François : église au clocher-aiguille
  { const [cx, cz] = LM.stf; box(buckets.w2, 16, 18, 36, cx, FY + 9, cz); solids.push({ x: cx, z: cz, hw: 8, hd: 18, y0: FY, top: FY + 18 });
    box(buckets.w1, 9, 46, 9, cx, FY + 23, cz - 20); solids.push({ x: cx, z: cz - 20, hw: 4.5, hd: 4.5, y0: FY, top: FY + 46 });
    buckets.metal.push(put(new THREE.ConeGeometry(5.5, 30, 4), cx, FY + 61, cz - 20, .785)); neon(put(new THREE.TorusGeometry(6, .3, 6, 30).rotateX(Math.PI / 2), cx, FY + 46, cz - 20)); }
  // --- Tour Bel-Air 2150 : 400 m, couronne et anneaux
  { const [cx, cz] = LM.belair, H = 400;
    box(buckets.w0, 30, H * .55, 30, cx, FY + H * .275, cz); box(buckets.w0, 22, H * .3, 22, cx, FY + H * .55 + H * .15, cz); box(buckets.w1, 14, H * .15, 14, cx, FY + H * .85 + H * .075, cz);
    solids.push({ x: cx, z: cz, hw: 15, hd: 15, y0: FY, top: FY + H }); tops.push([cx, FY + H, cz]);
    for (let y = 40; y < H; y += 40) neon(put(new THREE.BoxGeometry(y < H * .55 ? 31 : y < H * .85 ? 23 : 15, .6, y < H * .55 ? 31 : y < H * .85 ? 23 : 15), cx, FY + y, cz));
    neon(put(new THREE.CylinderGeometry(.8, .8, 60, 6), cx, FY + H + 30, cz)); out.beams.push(beamCone(cx, FY + H + 10, cz, 0x2ff0ff, g));
    sign(g, 'TOUR BEL-AIR', '#ffd23a', 26, 5, cx, cz + 15.4, FY + 34, 0); }
  // --- Grand-Pont 2150 : arches de lumière de Bel-Air à Saint-François, au-dessus de la place
  { const [ax, az] = LM.belair, [bx, bz] = LM.stf, sx = ax + 16, ex = bx - 9, z0 = 32, y = FY + 28, L = ex - sx;
    buckets.metal.push(put(new THREE.BoxGeometry(L, 1.6, 12), (sx + ex) / 2, y, z0));
    neon(put(new THREE.BoxGeometry(L, .4, .4), (sx + ex) / 2, y + 1, z0 - 6)); neon(put(new THREE.BoxGeometry(L, .4, .4), (sx + ex) / 2, y + 1, z0 + 6));
    for (let i = 0; i < 8; i++) { const cxA = sx + (i + .5) * L / 8, ar = new THREE.TorusGeometry(L / 16, .8, 6, 24, Math.PI); neon(put(ar, cxA, y - L / 16 - .5, z0)); }
    roofs.push({ x: (sx + ex) / 2, z: z0, hw: L / 2, hd: 6, top: y + .8 });
    sign(g, 'GRAND-PONT', '#ff3ad0', 18, 3.4, (sx + ex) / 2, z0 + 6.4, y - 3, 0); }
  // --- front de lac : le Léman holographique et le château d'Ouchy
  { const shape = new THREE.Shape(); const R = FR + 12, a0 = Math.asin((LAKE_Z - 10) / R);
    shape.moveTo(-Math.cos(a0) * R, LAKE_Z - 10); shape.lineTo(Math.cos(a0) * R, LAKE_Z - 10); shape.absarc(0, 0, R, a0, Math.PI - a0, false);
    const wg = new THREE.ShapeGeometry(shape, 40); wg.rotateX(Math.PI / 2); const wtex = waterTex();
    const P = wg.attributes.position, uv = wg.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / 40, P.getZ(i) / 40);
    const water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x0a2a4a, metalness: .9, roughness: .15, emissive: 0xffffff, emissiveMap: wtex, emissiveIntensity: .9, transparent: true, opacity: .92, side: THREE.DoubleSide })); water.position.y = FY + .25; g.add(water); out.water = wtex;
    const quay = new THREE.BoxGeometry(2 * Math.cos(a0) * R, .6, 2); neon(put(quay, 0, FY + .3, LAKE_Z - 10));
    const [ox, oz] = LM.ouchy; box(buckets.w2, 24, 14, 16, ox, FY + 7, oz); solids.push({ x: ox, z: oz, hw: 12, hd: 8, y0: FY, top: FY + 14 });
    box(buckets.w1, 8, 30, 8, ox - 8, FY + 15, oz - 2); buckets.metal.push(put(new THREE.ConeGeometry(6, 14, 4), ox - 8, FY + 37, oz - 2, .785));
    roofs.push({ x: ox, z: oz, hw: 12, hd: 8, top: FY + 14 }); tops.push([ox, FY + 14, oz]);
    const pier = new THREE.BoxGeometry(6, .5, 50); buckets.metal.push(put(pier, ox, FY + .4, oz - 32)); roofs.push({ x: ox, z: oz - 32, hw: 3, hd: 25, top: FY + .65 });
    sign(g, 'MARINA · PORT SPATIAL', '#2ff0ff', 22, 4, ox, oz - 8.4, FY + 20, Math.PI);
    // cygnes holographiques sur le lac
    out.swans = []; for (let i = 0; i < 8; i++) { const s = swan(); s.position.set(-150 + i * 40, FY + 1, LAKE_Z + 30 + (i % 3) * 25); s.rotation.y = Math.PI / 2; g.add(s); out.swans.push({ s, ph: i }); } }
  // --- métro m2 2150 : tube de verre du lac à la Riponne, avec capsules
  { const pts = [[30, LAKE_Z + 40], [60, 150], [100, 40], [96, -100], [83, -228]].map(([x, z]) => new THREE.Vector3(x, FY + 14, z));
    const curve = new THREE.CatmullRomCurve3(pts); const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 3, 10, false), new THREE.MeshStandardMaterial({ color: 0x9fdfff, transparent: true, opacity: .22, metalness: .5, roughness: .05, depthWrite: false, side: THREE.DoubleSide })); g.add(tube);
    neon(new THREE.TubeGeometry(curve, 120, .25, 4, false).translate(0, -3, 0));
    const pods = []; const pm = new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false });
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 6, 4, 10), pm); p.rotation.x = Math.PI / 2; g.add(p); pods.push({ p, t: i / 4 }); }
    out.pods = { curve, pods }; sign(g, 'M2 · LAC ⇄ RIPONNE', '#ffd23a', 16, 3, 30, LAKE_Z + 32, FY + 22, 0); }
  // --- avenue des arches : tunnel de néons sur l'avenue sud
  for (let i = 0; i < 9; i++) { const z = 90 + i * 17, ar = new THREE.TorusGeometry(8, .35, 6, 32, Math.PI); neon(put(ar, 0, FY, z)); }
  // --- enseignes lumineuses sur les tours, côté rue
  { const geos = []; let n = 0;
    for (const s of solids) { if (n > 140 || !s.hw || s.hw < 6 || s.top - FY < 30) continue;
      for (const [nx, nz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { if (Math.random() < .45) continue; const i = Math.floor(Math.random() * SIGNS.length), y = FY + 6 + Math.random() * 18, w = Math.min(10, (nx ? s.hd : s.hw) * 1.4);
        geos.push(signQuad(i, w, w / 4, s.x + nx * (s.hw + .3), y, s.z + nz * (s.hd + .3), nx, nz)); n++; } }
    if (geos.length) g.add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ map: signAtlas(), toneMapped: false, transparent: true }))); }
  // --- écrans géants animés
  { let k = 0; for (const s of solids) { if (k >= 6 || !s.hw || s.hw < 10 || s.top - FY < 120) continue;
      const S = screenCanvas(); S.k = S.base = k % ADS.length; S.lastK = 0;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.hw * 1.6, s.hw * .9), new THREE.MeshBasicMaterial({ map: S.t, toneMapped: false })); m.position.set(s.x, FY + 60 + k * 9, s.z + s.hd + .4); g.add(m); out.screens.push(S); k++; } }
  // --- projecteurs dans le ciel
  for (let i = 0; i < 6; i++) { const T = tops[(i * 13 + 5) % tops.length]; out.beams.push(beamCone(T[0], T[1] + 1, T[2], [0xff3ad0, 0x2ff0ff, 0xffd23a][i % 3], g, true)); }
  return out;
}
function sign(g, t, col, w, h, x, z, y, ry) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const k = c.getContext('2d');
  let s = 62; k.font = `800 ${s}px system-ui,sans-serif`; while (k.measureText(t).width > 480 && s > 20) { s -= 2; k.font = `800 ${s}px system-ui,sans-serif`; }
  k.textAlign = 'center'; k.textBaseline = 'middle'; k.shadowColor = col; k.shadowBlur = 18; k.fillStyle = col; k.fillText(t, 256, 50); k.shadowBlur = 6; k.fillStyle = '#fff'; k.fillText(t, 256, 50);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
}
function beamCone(x, y, z, col, g, sweep) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(14, 260, 16, 1, true).translate(0, -130, 0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  m.rotation.x = Math.PI; m.position.set(x, y, z); g.add(m); return { m, sweep: !!sweep, ph: Math.random() * 6 };
}
function roseTex() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#12082a'; x.fillRect(0, 0, 256, 256);
  const cols = ['#ff3ad0', '#2ff0ff', '#ffd23a', '#b06cff']; for (let r = 5; r > 0; r--) for (let i = 0; i < 12; i++) { x.fillStyle = cols[(i + r) % 4]; x.beginPath(); x.moveTo(128, 128); x.arc(128, 128, r * 24, i / 12 * 6.283, (i + .8) / 12 * 6.283); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function gridTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#2ff0ff'; x.globalAlpha = .7; x.lineWidth = 2;
  for (let i = 0; i <= 256; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); } for (let j = 0; j <= 128; j += 16) { x.beginPath(); x.moveTo(0, j); x.lineTo(256, j); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function waterTex() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#02101e'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(47,240,255,.5)' : 'rgba(255,58,208,.35)'; x.fillRect(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 30, 1.5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
function swan() {
  const s = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x9ff8ff, transparent: true, opacity: .6, wireframe: true, toneMapped: false });
  const body = new THREE.Mesh(new THREE.SphereGeometry(2, 10, 8), m); body.scale.set(1, .55, 1.6); s.add(body);
  const neck = new THREE.Mesh(new THREE.TorusGeometry(1.4, .25, 6, 12, Math.PI * 1.2), m); neck.position.set(0, 1.6, 2); neck.rotation.y = Math.PI / 2; s.add(neck);
  return s;
}

// ------------------------------------------------------------------ v27 : Los Angeles 2100
// Lettres géantes sur une colline flottante, palmiers néon, ascenseur spatial, anneaux orbitaux,
// planète à anneaux, autoroutes de lumière et un spectacle de 600 drones au-dessus de l'océan.
export function palmGeos(h = 10, bend = 1.4) {
  const tr = new THREE.CylinderGeometry(.22, .38, h, 7, 8); tr.translate(0, h / 2, 0);
  const P = tr.attributes.position; for (let i = 0; i < P.count; i++) { const k = P.getY(i) / h; P.setX(i, P.getX(i) + k * k * bend); }
  tr.computeVertexNormals();
  const fr = [];
  for (let i = 0; i < 9; i++) {
    const f = new THREE.PlaneGeometry(.9, 4.6, 1, 4); f.translate(0, 2.3, 0);
    const Q = f.attributes.position; for (let k = 0; k < Q.count; k++) { const y = Q.getY(k); Q.setZ(k, -y * y * .09); Q.setX(k, Q.getX(k) * (1 - y / 5.2)); }
    f.rotateX(-1.05); f.rotateY(i / 9 * Math.PI * 2); f.translate(bend, h, 0); fr.push(f);
  }
  const cr = mergeGeometries(fr); cr.computeVertexNormals();
  return { tr, cr };
}
function letterTex(ch) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const x = c.getContext('2d');
  x.font = '900 150px system-ui, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = '#2ff0ff'; x.shadowBlur = 30; x.lineWidth = 14; x.strokeStyle = '#2ff0ff'; x.strokeText(ch, 64, 86); x.fillStyle = '#2ff0ff'; x.fillText(ch, 64, 86);
  x.shadowBlur = 0; x.fillStyle = '#ffffff'; x.fillText(ch, 64, 86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
let _gs = null;
function glowSpr() { if (_gs) return _gs; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); _gs = new THREE.CanvasTexture(c); return _gs; }
function textPoints(txt, n) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 60; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.font = '900 48px system-ui, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 120, 32);
  const d = x.getImageData(0, 0, 240, 60).data, pts = [];
  for (let y = 0; y < 60; y += 2) for (let X = 0; X < 240; X += 2) if (d[(y * 240 + X) * 4 + 3] > 128) pts.push([-(X - 120) * .9, (30 - y) * .9, 0]); // inversé : lisible depuis la ville, au nord
  const out = []; for (let i = 0; i < n; i++) out.push(pts[Math.floor(i / n * pts.length)] || [0, 0, 0]); return out;
}
function laExtras(g, neon) {
  const out = { rings: [], drones: null, climbers: [], letters: [], planet: null, lanes: [] };
  const anim = o => { o.traverse(q => q.userData.anim = true); return o; };
  const glow = (col, op = 1) => new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: op < 1, opacity: op, fog: false, depthWrite: op >= 1 });
  // --- colline flottante et lettres géantes « LOS ANGELES 2100 »
  { const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c1622, roughness: .9, emissive: 0x2ff0ff, emissiveMap: gridTex(), emissiveIntensity: .35 }));
    hill.scale.set(320, 210, 45); hill.position.set(-20, FY - 40, -390); g.add(hill);
    const word = 'LOS ANGELES'; let x0 = -20 - (word.length - 1) * 23;
    for (let i = 0; i < word.length; i++) { const ch = word[i]; if (ch === ' ') continue;
      const lx = x0 + i * 46, y = FY + 170 + 30 * Math.sqrt(Math.max(0, 1 - Math.pow((lx + 20) / 300, 2)));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(42, 55), new THREE.MeshBasicMaterial({ map: letterTex(ch), transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      m.position.set(lx, y, -330); m.rotation.x = -.1; g.add(anim(m)); out.letters.push(m);
      const hl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpr(), color: 0x2ff0ff, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); hl.scale.set(80, 90, 1); hl.position.set(lx, y, -334); g.add(hl); } }
  // --- palmiers néon : avenue des arches, place centrale et front de mer
  { const { tr, cr } = palmGeos(11, 1.6), spots = [];
    for (let i = 0; i < 10; i++) for (const sx of [-12.5, 12.5]) spots.push([sx, 96 + i * 16, sx < 0 ? 0 : Math.PI]);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; spots.push([Math.cos(a) * 46, Math.sin(a) * 46, a + Math.PI]); }
    for (let x = -300; x <= 300; x += 24) { const z = LAKE_Z - 14; if (Math.hypot(x, z) < FR - 4) spots.push([x, z, Math.PI / 2]); }
    const trM = new THREE.InstancedMesh(tr, new THREE.MeshStandardMaterial({ color: 0x1a1c24, metalness: .6, roughness: .4, emissive: 0xff3ad0, emissiveIntensity: .25 }), spots.length);
    const crA = new THREE.InstancedMesh(cr, new THREE.MeshBasicMaterial({ color: 0x2ff0ff, toneMapped: false, side: THREE.DoubleSide }), spots.length);
    const ringM = new THREE.InstancedMesh(new THREE.TorusGeometry(.55, .07, 5, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3ad0, toneMapped: false }), spots.length * 3);
    const M = new THREE.Matrix4(), R = new THREE.Matrix4(), col = new THREE.Color();
    spots.forEach(([x, z, ry], i) => { R.makeRotationY(ry); M.makeTranslation(x, FY, z).multiply(R); trM.setMatrixAt(i, M); crA.setMatrixAt(i, M);
      crA.setColorAt(i, col.set(i % 3 === 0 ? 0xff3ad0 : i % 3 === 1 ? 0x2ff0ff : 0xffd23a));
      for (let k = 0; k < 3; k++) { const y = 2 + k * 3, b = Math.pow(y / 11, 2) * 1.6; M.makeTranslation(x, FY + y, z).multiply(R).multiply(new THREE.Matrix4().makeTranslation(b, 0, 0)); ringM.setMatrixAt(i * 3 + k, M); } });
    g.add(trM, crA, ringM); }
  // --- ascenseur spatial : câble de lumière jusqu'en orbite, capsules qui montent et descendent
  { const ex = -250, ez = -150;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(10, 16, 24, 8), new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: .9, roughness: .25 })); base.position.set(ex, FY + 12, ez); g.add(base);
    neon(put(new THREE.TorusGeometry(13, .4, 6, 40).rotateX(Math.PI / 2), ex, FY + 22, ez));
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 3200, 6, 1, true), glow(0x9ff8ff, .55)); cab.position.set(ex, FY + 1600, ez); g.add(cab);
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 3200, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x2ff0ff, transparent: true, opacity: .08, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); halo.position.copy(cab.position); g.add(halo);
    const cg = new THREE.CylinderGeometry(3, 3, 6, 10);
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(cg, glow(i % 2 ? 0xffd23a : 0xff3ad0)); c.position.set(ex, FY + 30, ez); g.add(anim(c)); out.climbers.push({ m: c, t: i / 5, up: i % 2 === 0, x: ex, z: ez }); } }
  // --- anneaux orbitaux et planète à anneaux dans le ciel
  { for (const [r, tilt, col, y] of [[2600, .35, 0x2ff0ff, 2400], [3400, -.22, 0xff3ad0, 3000], [2000, .6, 0xffd23a, 1900]]) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, 6, 6, 160), glow(col, .75)); m.position.set(0, FY + y, -800); m.rotation.set(Math.PI / 2 + tilt, 0, 0); g.add(anim(m)); out.rings.push({ m, s: .02 * Math.sign(tilt) });
      for (let k = 0; k < 6; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(60, 18, 30), glow(0xffffff)); const a = k / 6 * Math.PI * 2; st.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); m.add(st); } }
    const pl = new THREE.Group(); pl.position.set(-4200, FY + 2600, -9000);
    const sph = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), new THREE.MeshBasicMaterial({ color: 0x5a3a9a, fog: false, toneMapped: false })); pl.add(sph);
    const atm = new THREE.Mesh(new THREE.SphereGeometry(960, 40, 24), new THREE.MeshBasicMaterial({ color: 0xc08cff, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.BackSide })); pl.add(atm);
    const rg = new THREE.Mesh(new THREE.RingGeometry(1250, 1900, 80), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: .45, side: THREE.DoubleSide, fog: false, depthWrite: false, toneMapped: false })); rg.rotation.x = 1.25; rg.rotation.y = .3; pl.add(rg);
    g.add(anim(pl)); out.planet = pl; }
  // --- autoroutes de lumière en hauteur (rubans) avec flux de feux
  { const lane = (y, r, col) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .5, 4, 180).rotateX(Math.PI / 2), glow(col, .8)); m.position.y = FY + y; g.add(m); };
    lane(90, 300, 0xff3ad0); lane(96, 304, 0x2ff0ff); lane(150, 220, 0xffd23a);
    const N = 220, fg = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), cl = new Float32Array(N * 3), c1 = new THREE.Color(0xffffff), c2 = new THREE.Color(0xff3a3a);
    for (let i = 0; i < N; i++) { const c = i % 2 ? c1 : c2; cl.set([c.r, c.g, c.b], i * 3); }
    fg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fg.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    const pts = new THREE.Points(fg, new THREE.PointsMaterial({ size: 2.4, vertexColors: true, toneMapped: false, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; g.add(anim(pts));
    out.lanes = { pts, d: Array.from({ length: N }, (_, i) => ({ a: Math.random() * 6.28, v: (i % 2 ? 1 : -1) * (.12 + Math.random() * .1), r: [300, 304, 220][i % 3] + (Math.random() - .5), y: [90, 96, 150][i % 3] + 1 })) }; }
  // --- spectacle de drones au-dessus de l'océan de lumière : figures qui se transforment
  { const N = 600, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), cl = new Float32Array(N * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.2, vertexColors: true, toneMapped: false, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.position.set(0, FY + 120, LAKE_Z + 90); pts.frustumCulled = false; g.add(anim(pts));
    const shapes = [textPoints('LA 2100', N), textPoints('MAFIA HERO', N),
      Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2 * 3, r = 40 + (i % 3) * 8; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 3) * 6]; }),
      Array.from({ length: N }, (_, i) => { const t = i / N * Math.PI * 2; return [16 * Math.pow(Math.sin(t), 3) * 3.2, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 3.2, 0]; }),
      Array.from({ length: N }, (_, i) => { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r * 45, y * 45, Math.sin(a) * r * 45]; })];
    const pals = [[0x2ff0ff, 0xffffff], [0xffd23a, 0xff3ad0], [0xff3ad0, 0x2ff0ff], [0xff3a6a, 0xff9ad0], [0xc08cff, 0x2ff0ff]].map(p => p.map(c => new THREE.Color(c)));
    out.drones = { pts, shapes, pals, k: 0, t: 0, cur: shapes[0].map(p => p.slice()) }; }
  return out;
}
const _c = new THREE.Color();
function laTick(L, dt, t) {
  for (const r of L.rings) r.m.rotation.z += r.s * dt;
  if (L.planet) L.planet.rotation.y += dt * .01;
  for (const c of L.climbers) { c.t = (c.t + dt * .02) % 1; const k = c.up ? c.t : 1 - c.t; c.m.position.y = FY + 30 + k * 2600; }
  for (let i = 0; i < L.letters.length; i++) L.letters[i].material.opacity = .82 + .18 * Math.sin(t * 2 + i * .6) - (Math.random() < .004 ? .6 : 0);
  if (L.lanes.pts) { const P = L.lanes.pts.geometry.attributes.position; L.lanes.d.forEach((d, i) => { d.a += d.v * dt; P.setXYZ(i, Math.cos(d.a) * d.r, FY + d.y, Math.sin(d.a) * d.r); }); P.needsUpdate = true; }
  const D = L.drones; if (D) {
    D.t += dt; if (D.t > 9) { D.t = 0; D.k = (D.k + 1) % D.shapes.length; }
    const tg = D.shapes[D.k], P = D.pts.geometry.attributes.position, Cc = D.pts.geometry.attributes.color, pal = D.pals[D.k], f = Math.min(1, dt * 1.6);
    for (let i = 0; i < tg.length; i++) { const c = D.cur[i]; c[0] += (tg[i][0] - c[0]) * f; c[1] += (tg[i][1] - c[1]) * f; c[2] += (tg[i][2] - c[2]) * f;
      P.setXYZ(i, c[0], c[1] + Math.sin(t * 2 + i) * .3, c[2]); _c.copy(pal[0]).lerp(pal[1], .5 + .5 * Math.sin(t * 3 + i * .05)); Cc.setXYZ(i, _c.r, _c.g, _c.b); }
    if (D.pts.rotation) D.pts.rotation.y = D.k === 4 ? t * .3 : 0;
    P.needsUpdate = Cc.needsUpdate = true;
  }
}
