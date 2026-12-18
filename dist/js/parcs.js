// v57 « Parcs et places de jeux » : les grands espaces vides loin des rues deviennent des parcs de quartier
// (pelouse, arbres, haies, fleurs, bancs, chemins en gravier) et les plus grands reçoivent une place de jeux
// (balançoires, toboggan, tape-cul, bac à sable, jeux à ressort) avec quelques enfants qui jouent.
// Tout est inventé pour le jeu et instancié : quelques appels de rendu seulement, pour le téléphone.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeHuman, animate, DEFAULT_LOOK } from './human.js';

export const PARKS57 = { list: [], cells: new Set(), kids: [], swings: [], CELL: 2 };
const key = (i, j) => i + ',' + j;

// Cellules « parc » : loin de toute rue (> 9 m), hors bâtiment, pente douce. world.js colore aussi ces cellules en pelouse.
export function planParks(W, terrainH, solidAt) {
  const C = PARKS57.CELL, lim = W.play + 20, nearRoad = new Set();
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / C)), R = r.w / 2 + 9;
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; if (Math.abs(x) > lim + 20 || Math.abs(z) > lim + 20) continue;
      for (let dx = -R; dx <= R; dx += C) for (let dz = -R; dz <= R; dz += C) if (Math.hypot(dx, dz) <= R) nearRoad.add(key(Math.floor((x + dx) / C), Math.floor((z + dz) / C))); }
  }
  // places célèbres gardées pavées (Riponne, Saint-François, Europe au Flon, Palud)
  const KEEP = [[-11, -188, 40], [49, 243, 32], [-193, 113, 40], [38, -3, 25], [211, -72, 25]];
  const ok = new Set();
  for (let i = Math.floor(-lim / C); i <= Math.floor(lim / C); i++) for (let j = Math.floor(-lim / C); j <= Math.floor(lim / C); j++) {
    if (nearRoad.has(key(i, j))) continue;
    const x = (i + .5) * C, z = (j + .5) * C, h = terrainH(x, z);
    if (KEEP.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)) continue;
    if (solidAt(x, z, h + 1) || solidAt(x, z, h + .3)) continue;
    const s = Math.max(Math.abs(terrainH(x + 1, z) - terrainH(x - 1, z)), Math.abs(terrainH(x, z + 1) - terrainH(x, z - 1)));
    if (s > .9) continue; // > ~24° : talus, pas une pelouse
    ok.add(key(i, j));
  }
  // grappes : seules celles d'au moins 160 m² deviennent des parcs
  const seen = new Set(), list = [];
  for (const k0 of ok) {
    if (seen.has(k0)) continue;
    const cl = [], st = [k0]; seen.add(k0);
    while (st.length) { const k = st.pop(); cl.push(k); const [i, j] = k.split(',').map(Number);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = key(i + a, j + b); if (ok.has(q) && !seen.has(q)) { seen.add(q); st.push(q); } } }
    if (cl.length < 40) continue;
    let sx = 0, sz = 0; for (const k of cl) { const [i, j] = k.split(',').map(Number); sx += (i + .5) * C; sz += (j + .5) * C; }
    list.push({ cells: cl, set: new Set(cl), cx: sx / cl.length, cz: sz / cl.length, area: cl.length * C * C });
  }
  list.sort((a, b) => b.area - a.area);
  PARKS57.list = list; PARKS57.cells = new Set(list.flatMap(p => p.cells));
  return list;
}
export const parkAt = (x, z) => PARKS57.cells.has(key(Math.floor(x / PARKS57.CELL), Math.floor(z / PARKS57.CELL)));

// ---------------------------------------------------------------- géométries
function paint(T, g, c) { const col = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; }
function prep(g) { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; }
function part(T, geo, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const g = prep(geo); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return paint(T, g, c); }
function merged(T, parts) { const g = mergeGeometries(parts); g.computeVertexNormals(); return g; }

function treeGeo(T, broad) {
  const trunk = part(T, new T.CylinderGeometry(.13, .19, 2.4, 6), 0x5a4330, 0, 1.2, 0);
  const crowns = broad
    ? [part(T, new T.IcosahedronGeometry(1.7, 1), 0x3e6a2c, 0, 3.4, 0), part(T, new T.IcosahedronGeometry(1.25, 1), 0x4c7a33, .8, 3.9, .3), part(T, new T.IcosahedronGeometry(1.15, 1), 0x35602a, -.7, 3.7, -.4)]
    : [part(T, new T.ConeGeometry(1.3, 3.6, 8), 0x2f5527, 0, 3.6, 0), part(T, new T.ConeGeometry(1.0, 2.6, 8), 0x386030, 0, 4.9, 0)];
  return merged(T, [trunk, ...crowns]);
}
function benchGeo(T) {
  const wood = 0x8a5a32, iron = 0x2c3434, p = [];
  for (const dz of [-.18, 0, .18]) p.push(part(T, new T.BoxGeometry(1.7, .05, .14), wood, 0, .46, dz));
  for (const dy of [.66, .82]) p.push(part(T, new T.BoxGeometry(1.7, .1, .04), wood, 0, dy, -.3, -.15));
  for (const sx of [-.72, .72]) { p.push(part(T, new T.BoxGeometry(.06, .46, .5), iron, sx, .23, 0)); p.push(part(T, new T.BoxGeometry(.06, .5, .06), iron, sx, .65, -.29, -.15)); }
  return merged(T, p);
}
function lampGeo(T) { return merged(T, [part(T, new T.CylinderGeometry(.06, .09, 3.6, 6), 0x2c3434, 0, 1.8, 0), part(T, new T.SphereGeometry(.24, 10, 8), 0xfff2c8, 0, 3.75, 0)]); }
function binGeo(T) { return merged(T, [part(T, new T.CylinderGeometry(.24, .21, .8, 10), 0x3d6b4a, 0, .5, 0), part(T, new T.CylinderGeometry(.05, .05, .5, 5), 0x2c3434, 0, .25, 0)]); }

function swingFrame(T) {
  const metal = 0x2f6fa8, p = [];
  for (const sx of [-1.9, 1.9]) for (const dz of [-.75, .75]) p.push(part(T, new T.CylinderGeometry(.06, .06, 2.65, 6), metal, sx, 1.25, dz * .5, dz > 0 ? -.29 : .29));
  p.push(part(T, new T.CylinderGeometry(.07, .07, 4.1, 8), metal, 0, 2.5, 0, 0, 0, Math.PI / 2));
  return merged(T, p);
}
function swingSeat(T) { // pivot au sommet (barre à 2,5 m) : on fait tourner autour de x
  const rope = 0x9a9a9a;
  return merged(T, [part(T, new T.CylinderGeometry(.012, .012, 2, 4), rope, -.22, -1, 0), part(T, new T.CylinderGeometry(.012, .012, 2, 4), rope, .22, -1, 0), part(T, new T.BoxGeometry(.5, .05, .22), 0xd8402a, 0, -2.02, 0)]);
}
function slideGeo(T) {
  const p = [], y = 1.5;
  p.push(part(T, new T.BoxGeometry(1.1, .08, 1.1), 0xe8c23a, 0, y, 0));
  for (const [sx, sz] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) p.push(part(T, new T.CylinderGeometry(.05, .05, y + .9, 6), 0x2f6fa8, sx, (y + .9) / 2, sz));
  for (const sx of [-.5, .5]) p.push(part(T, new T.BoxGeometry(.05, .5, 1.1), 0x2f6fa8, sx, y + .3, 0));
  // échelle
  for (const sx of [-.3, .3]) p.push(part(T, new T.BoxGeometry(.05, 1.9, .05), 0x2f6fa8, sx, .9, -1.05, .35));
  for (let k = 1; k < 6; k++) p.push(part(T, new T.BoxGeometry(.6, .04, .05), 0xe8e8e8, 0, k * .27, -.55 - k * .09));
  // pente du toboggan
  const L = 3.0, a = Math.atan2(y - .2, 2.6);
  p.push(part(T, new T.BoxGeometry(.7, .05, L), 0xd8402a, 0, (y + .2) / 2, .55 + 1.3, a));
  for (const sx of [-.36, .36]) p.push(part(T, new T.BoxGeometry(.05, .2, L), 0xd8402a, sx, (y + .2) / 2 + .1, .55 + 1.3, a));
  return merged(T, p);
}
function seesawGeo(T) { return merged(T, [part(T, new T.BoxGeometry(.3, .5, .3), 0x2f6fa8, 0, .25, 0), part(T, new T.BoxGeometry(.25, .06, 3.2), 0xe8c23a, 0, .55, 0, .12), part(T, new T.BoxGeometry(.5, .05, .05), 0x2c3434, 0, .78, 1.35, .12), part(T, new T.BoxGeometry(.5, .05, .05), 0x2c3434, 0, .4, -1.35, .12)]); }
function sandGeo(T) {
  const p = [part(T, new T.BoxGeometry(3, .12, 3), 0xe6cf98, 0, .1, 0)];
  for (const [w, d, x, z] of [[3.2, .16, 0, 1.55], [3.2, .16, 0, -1.55], [.16, 3.2, 1.55, 0], [.16, 3.2, -1.55, 0]]) p.push(part(T, new T.BoxGeometry(w, .3, d), 0x8a5a32, x, .15, z));
  p.push(part(T, new T.ConeGeometry(.3, .3, 8), 0xd8402a, .6, .3, .4)); p.push(part(T, new T.BoxGeometry(.3, .2, .3), 0x3a8ad8, -.5, .25, -.3));
  return merged(T, p);
}
function springGeo(T, c) { return merged(T, [part(T, new T.CylinderGeometry(.12, .12, .45, 8), 0x444444, 0, .22, 0), part(T, new T.SphereGeometry(.32, 10, 8), c, 0, .72, 0), part(T, new T.BoxGeometry(.15, .25, .15), c, 0, .95, .3), part(T, new T.CylinderGeometry(.02, .02, .4, 4), 0x2c3434, 0, 1.0, .1, 0, 0, Math.PI / 2)]); }
function fenceGeo(T, w, d) {
  const p = [], c = 0x3d6b4a;
  for (const [L, x, z, ry] of [[w, 0, d / 2, 0], [w, 0, -d / 2, 0], [d, w / 2, 0, Math.PI / 2], [d, -w / 2, 0, Math.PI / 2]]) {
    p.push(part(T, new T.BoxGeometry(L, .05, .05), c, x, .75, z, 0, ry));
    p.push(part(T, new T.BoxGeometry(L, .05, .05), c, x, .3, z, 0, ry));
  }
  return merged(T, p);
}

// ---------------------------------------------------------------- construction
export function buildParks(T, scene, W, { terrainH, solidAt, addFoot, grassMat }) {
  const list = PARKS57.list; if (!list.length) return 0;
  const C = PARKS57.CELL, root = new T.Group(); root.name = 'Lausanne · parcs et places de jeux'; scene.add(root);
  const vc = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .82 });
  const inst = (geo, arr, cast = true) => { if (!arr.length) return null; const m = new T.InstancedMesh(geo, vc, arr.length), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
    arr.forEach((o, i) => { E.set(0, o.ry || 0, 0); Q.setFromEuler(E); V.set(o.x, o.y, o.z); S.setScalar(o.s || 1); M.compose(V, Q, S); m.setMatrixAt(i, M); });
    m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };
  const H = (x, z) => terrainH(x, z);
  const rnd = (a) => { const s = Math.sin(a * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
  const cellXY = k => { const [i, j] = k.split(',').map(Number); return [(i + .5) * C, (j + .5) * C]; };
  const trees = [], broad = [], benches = [], lamps = [], bins = [], bushes = [], flowers = [], foot = [];
  const gravel = { pos: [], idx: [] };
  let playgrounds = 0;
  const playSlots = [];
  list.forEach((P, pi) => {
    const isEdge = k => { const [i, j] = k.split(',').map(Number); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !P.set.has(key(i + a, j + b))); };
    // place de jeux : un rectangle de 12 × 10 m entièrement dans le parc et peu pentu
    let pg = null;
    if (pi < 10 && P.cells.length >= 70) {
      let best = null;
      for (const k of P.cells) { const [i, j] = k.split(',').map(Number); let fit = true;
        for (let a = -3; a <= 2 && fit; a++) for (let b = -3; b <= 2 && fit; b++) if (!P.set.has(key(i + a, j + b))) fit = false;
        if (!fit) continue; const [x, z] = cellXY(k); const hs = [H(x - 6, z - 5), H(x + 6, z - 5), H(x - 6, z + 5), H(x + 6, z + 5), H(x, z)];
        const sp = Math.max(...hs) - Math.min(...hs); const d = Math.hypot(x - P.cx, z - P.cz);
        const sc = sp * 4 + d * .05; if (sp < 1.6 && (!best || sc < best.sc)) best = { x, z, sc }; }
      if (best) { pg = best; P.playground = { x: best.x, z: best.z }; playSlots.push({ ...best, ry: 0 }); playgrounds++; }
    }
    const inPg = (x, z) => pg && Math.abs(x - pg.x) < 7 && Math.abs(z - pg.z) < 6;
    P.cells.forEach((k, ci) => {
      const [x0, z0] = cellXY(k), r = rnd(x0 * 3.1 + z0 * 7.7), x = x0 + (rnd(ci + x0) - .5) * 1.2, z = z0 + (rnd(ci + z0) - .5) * 1.2;
      if (inPg(x, z)) return;
      const y = H(x, z), edge = isEdge(k);
      if (edge && r < .45) { bushes.push({ x, y, z, s: .7 + rnd(r * 9) * .6, ry: r * 6 }); return; }
      if (r < .085) { (r < .05 ? broad : trees).push({ x, y, z, s: .85 + rnd(r * 13) * .45, ry: r * 40 }); foot.push({ p: [[x - .25, z - .25], [x + .25, z - .25], [x + .25, z + .25], [x - .25, z + .25]], y, top: y + 3 }); return; }
      if (r > .93) flowers.push({ x, y: y + .02, z, s: .8 + rnd(r) * .5, ry: r * 20 });
    });
    // chemin en gravier : une boucle autour du centre, bancs, lampadaires et poubelles le long
    const R = Math.max(4, Math.min(14, Math.sqrt(P.area) * .28)), seg = Math.max(16, Math.round(R * 2.4));
    let lastOk = false;
    for (let s = 0; s < seg; s++) {
      const a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2;
      const pts = [a0, a1].map(a => [P.cx + Math.cos(a) * R, P.cz + Math.sin(a) * R]);
      const okSeg = pts.every(([x, z]) => parkAt(x, z) && !inPg(x, z));
      if (!okSeg) { lastOk = false; continue; }
      const w = .75, vi = gravel.pos.length / 3;
      for (const [x, z] of pts) { const nx = x - P.cx, nz = z - P.cz, l = Math.hypot(nx, nz) || 1;
        for (const sd of [-1, 1]) { const px = x + nx / l * w * sd, pz = z + nz / l * w * sd; gravel.pos.push(px, H(px, pz) + .05, pz); } }
      gravel.idx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
      if (s % 7 === 3) { const [x, z] = pts[0], nx = x - P.cx, nz = z - P.cz, l = Math.hypot(nx, nz) || 1, bx = x + nx / l * 1.5, bz = z + nz / l * 1.5;
        if (parkAt(bx, bz)) { benches.push({ x: bx, y: H(bx, bz), z: bz, ry: Math.atan2(-nx, -nz) }); foot.push({ p: [[bx - .5, bz - .5], [bx + .5, bz - .5], [bx + .5, bz + .5], [bx - .5, bz + .5]], y: H(bx, bz), top: H(bx, bz) + .5, low: true }); } }
      if (s % 9 === 6) { const [x, z] = pts[0], nx = x - P.cx, nz = z - P.cz, l = Math.hypot(nx, nz) || 1, lx = x - nx / l * 1.3, lz = z - nz / l * 1.3; lamps.push({ x: lx, y: H(lx, lz), z: lz }); }
      if (s % 11 === 2) { const [x, z] = pts[1], nx = x - P.cx, nz = z - P.cz, l = Math.hypot(nx, nz) || 1, ox = x + nx / l * 1.2, oz = z + nz / l * 1.2; bins.push({ x: ox, y: H(ox, oz), z: oz }); }
      lastOk = true;
    }
  });
  inst(treeGeo(T, false), trees); inst(treeGeo(T, true), broad); inst(benchGeo(T), benches); inst(lampGeo(T), lamps); inst(binGeo(T), bins);
  { const g = merged(T, [part(T, new T.IcosahedronGeometry(.6, 1), 0x3a6a2a, 0, .4, 0), part(T, new T.IcosahedronGeometry(.45, 1), 0x4a7a30, .3, .55, .1)]); inst(g, bushes); }
  { const p = []; const cols = [0xe85a8a, 0xf6d84a, 0xf4f0ea, 0xa070e0, 0xff8a4a]; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; p.push(part(T, new T.IcosahedronGeometry(.13, 0), cols[i], Math.cos(a) * .35, .22, Math.sin(a) * .35)); } p.push(part(T, new T.CylinderGeometry(.5, .55, .12, 10), 0x3a5a2a, 0, .06, 0)); inst(merged(T, p), flowers, false); }
  if (gravel.pos.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(gravel.pos, 3)); g.setIndex(gravel.idx); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xc9b896, roughness: .97, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 })); m.receiveShadow = true; m.name = 'Parcs · chemins en gravier'; root.add(m); }
  // places de jeux
  const swingF = swingFrame(T), seatG = swingSeat(T), slide = slideGeo(T), saw = seesawGeo(T), sand = sandGeo(T), springA = springGeo(T, 0xd8402a), springB = springGeo(T, 0x3aa85a), fence = fenceGeo(T, 13, 11);
  const floorMat = new T.MeshStandardMaterial({ color: 0x7a9a4a, roughness: .95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 });
  const rubber = new T.MeshStandardMaterial({ color: 0xc0553a, roughness: .9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -5 });
  const ground = (x, z, w, d, mat) => { const g = new T.PlaneGeometry(w, d, Math.ceil(w), Math.ceil(d)).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, H(x + p.getX(i), z + p.getZ(i)) + .06); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.position.set(x, 0, z); m.receiveShadow = true; root.add(m); };
  const add = (geo, x, z, ry = 0, dy = 0) => { const m = new T.Mesh(geo, vc); m.position.set(x, H(x, z) + dy, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; root.add(m); return m; };
  const kidLooks = [{ skin: 0, outfit: 7, body: 1, hairCol: 3, shoes: 2 }, { skin: 2, outfit: 5, body: 0, hairCol: 1, shoes: 2 }, { skin: 1, outfit: 11, body: 1, hairCol: 6, shoes: 2 }, { skin: 3, outfit: 4, body: 0, hairCol: 0, shoes: 2 }]; // habits d'enfants : robe, jean, touriste, sport
  for (const [n, S] of playSlots.entries()) {
    const { x, z } = S;
    ground(x, z, 12.5, 10.5, floorMat); ground(x - 2.5, z - 2, 5.5, 3.5, rubber);
    add(fence, x, z);
    add(swingF, x - 2.5, z - 2);
    for (const sx of [-1, 1]) { const seat = new T.Mesh(seatG, vc); const by = H(x - 2.5, z - 2) + 2.5; seat.position.set(x - 2.5 + sx, by, z - 2); seat.castShadow = true; root.add(seat);
      const sw = { seat, ph: rnd(n * 7 + sx) * 6, amp: .35 + rnd(n + sx * 3) * .25, kid: null, x: x - 2.5 + sx, z: z - 2, by };
      if (sx < 0 || n % 2 === 0) { try { const look = kidLooks[(n * 2 + (sx > 0 ? 1 : 0)) % kidLooks.length]; const h = makeHuman({ ...DEFAULT_LOOK, beard: 0, watch: false, ...look, build: 0, face: false }); h.g.scale.setScalar(.62); root.add(h.g); sw.kid = h; seatKid(sw, 0); animate(h, 'sit', 1); } catch (e) { } }
      PARKS57.swings.push(sw); }
    add(slide, x + 3, z - 2, Math.PI);
    add(saw, x + 2.5, z + 3, Math.PI / 2);
    add(sand, x - 2.5, z + 2.6);
    add(springA, x + .2, z + 3.2); add(springB, x - .5, z + 1.2);
    benches.push({ x: x + 5.5, y: H(x + 5.5, z + 4), z: z + 4, ry: -Math.PI / 2 });
    foot.push({ p: [[x - 4.5, z - 2.6], [x - .5, z - 2.6], [x - .5, z - 1.4], [x - 4.5, z - 1.4]], y: H(x - 2.5, z - 2), top: H(x - 2.5, z - 2) + .2, low: true });
    foot.push({ p: [[x + 2.4, z - 3.2], [x + 3.6, z - 3.2], [x + 3.6, z - .8], [x + 2.4, z - .8]], y: H(x + 3, z - 2), top: H(x + 3, z - 2) + 2.2 });
    // un enfant au bac à sable et un sur le tape-cul
    for (const [kx, kz, st] of [[x - 2.2, z + 2.3, 'sit'], [x + 2.5, z + 4.3, 'idle']]) { try { const h = makeHuman({ ...DEFAULT_LOOK, beard: 0, watch: false, ...kidLooks[(n + 2) % 4], build: 0, face: false }); h.g.scale.setScalar(.6); h.g.position.set(kx, H(kx, kz) + (st === 'sit' ? .12 : 0), kz); h.g.rotation.y = n; root.add(h.g); PARKS57.kids.push({ h, st }); } catch (e) { } }
  }
  if (addFoot && foot.length) addFoot(foot);
  PARKS57.root = root;
  return { parks: list.length, playgrounds, trees: trees.length + broad.length, benches: benches.length };
}

// 14 déc. : l'enfant est posé sur la planche et suit exactement sa rotation (même pivot, même angle que s.seat).
// Planche : dessus à 1,995 m sous la barre. Pose 'sit' : bassin à 0,48 m de l'origine (fesses ~0,40), × échelle 0,62.
const KID_SEAT_Y = -1.995 - .40 * .62, KID_SEAT_Z = -.05;
function seatKid(s, a) {
  const c = Math.cos(a), sn = Math.sin(a), g = s.kid.g;
  g.position.set(s.x, s.by + KID_SEAT_Y * c - KID_SEAT_Z * sn, s.z + KID_SEAT_Y * sn + KID_SEAT_Z * c);
  g.rotation.set(a, 0, 0);
}
// balançoires et enfants : animés seulement quand on est à moins de 90 m
export function parksTick(dt, pl) {
  if (!PARKS57.root || !pl) return;
  for (const s of PARKS57.swings) {
    if (Math.hypot(s.x - pl.x, s.z - pl.z) > 90) continue;
    s.ph += dt * 1.9; const a = Math.sin(s.ph) * s.amp; s.seat.rotation.x = a;
    if (s.kid) { seatKid(s, a); animate(s.kid, 'sit', dt); }
  }
  for (const k of PARKS57.kids) if (Math.hypot(k.h.g.position.x - pl.x, k.h.g.position.z - pl.z) < 90) animate(k.h, k.st, dt);
}
