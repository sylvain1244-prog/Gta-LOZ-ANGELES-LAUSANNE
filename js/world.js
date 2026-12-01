// WorldEngine : TerrainEngine, BuildingGenerator, RoadEngine, ponts, collisions (partition spatiale), lac et Alpes
import { THREE, scene, Q, hash, srand, clamp, lerp } from './core.js';
import { MAT, WORLD, refl } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildFacadeDetails, FAC } from './facades.js';
import { buildRoofDetails } from './roofs.js';
import { districtAt, STYLE } from './lausanne.js';

// binaires servis en base64 (.b64.txt), décodés ici
export function b64buf(t) { const s = atob(t.trim()); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
export const W = { meta: null, H: null, n: 0, grid: 2, ring: 400, play: 250, roads: [], foot: [], bridges: [], carGraph: null, walkGraph: null };

// ---------------------------------------------------------------- chargement des données géographiques
// V14 : binaires compressés en gzip avant le base64 (meta.gz) ; décompression native du navigateur
async function gunzip(buf) {
  if (typeof DecompressionStream === 'undefined') throw new Error('navigateur trop ancien (DecompressionStream absent)');
  return await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export async function loadGeo(progress) {
  const get = async (p, kind) => { const r = await fetch(kind === 'bin' ? p + '.b64.txt' : p); if (!r.ok) throw new Error(p + ' ' + r.status); if (kind !== 'bin') return r.json(); const b = b64buf(await r.text()); return W.meta && W.meta.gz ? gunzip(b) : b; };
  W.meta = await get('data/meta.json'); progress(0.1);
  const tb = await get('data/terrain.bin', 'bin'); progress(0.3);
  const hd = new DataView(tb);
  W.grid = hd.getFloat32(12, true); W.n = W.nx = hd.getInt32(16, true);
  // V12 : emprise rectangulaire (en-tête de 32 octets : nx, nz, coin nord-ouest) ; ancien format carré centré accepté
  const rect = !!W.meta.bounds;
  W.nz = rect ? hd.getInt32(20, true) : W.nx;
  W.x0 = rect ? hd.getFloat32(24, true) : -(W.nx - 1) * W.grid / 2; W.z0 = rect ? hd.getFloat32(28, true) : W.x0;
  W.x1 = W.x0 + (W.nx - 1) * W.grid; W.z1 = W.z0 + (W.nz - 1) * W.grid;
  W.H = new Float32Array(W.nx * W.nz);
  const raw = new Int16Array(tb, rect ? 32 : 24, W.nx * W.nz);
  for (let i = 0; i < raw.length; i++) W.H[i] = raw[i] / 100;
  W.ring = Math.max(-W.x0, W.x1, -W.z0, W.z1); W.play = W.meta.play;
  W.pbox = W.meta.playBox || [-W.play, W.play, -W.play, W.play];
  // V14 : plusieurs zones jouables (centre, couloir sud Gare–Ouchy, couloir ouest Chauderon–Malley)
  W.pboxes = W.meta.playBoxes || [W.pbox];
  // V14 : Léman (372 m) : le relief au niveau du lac passe sous l'eau (quais nets, pas de scintillement avec le plan d'eau)
  W.lakeY = 372 - W.meta.H0;
  for (let i = 0; i < W.H.length; i++) if (W.H[i] < W.lakeY + .45) W.H[i] = W.lakeY - 2.6;
  W.bld = await get('data/buildings.bin', 'bin'); progress(0.6);
  // V14 : en-tête avec origine des positions (n négatif) ; ancien format (n positif, origine 0) accepté
  { const dv = new DataView(W.bld), n0 = dv.getInt32(0, true), n = Math.abs(n0), h = n0 < 0 ? 12 : 4;
    W.bldD = { n, ox: n0 < 0 ? dv.getFloat32(4, true) : 0, oz: n0 < 0 ? dv.getFloat32(8, true) : 0, P: new Int16Array(W.bld, h, n * 3), B: new Uint16Array(W.bld.slice(h + n * 6, h + n * 8)), F: new Uint8Array(W.bld, h + n * 8, n) }; }
  W.foot = await get('data/footprints.json'); progress(0.7);
  W.roads = await get('data/roads.json'); progress(0.8);
}

// V12 : zone jouable et emprise rendue, rectangulaires (marge m en mètres, négative = vers l'intérieur)
export function inPlay(x, z, m = 0) { for (const b of W.pboxes) if (x >= b[0] - m && x <= b[1] + m && z >= b[2] - m && z <= b[3] + m) return true; return false; }
// V14 : zone jouable la plus proche (point ramené dans le rectangle le plus proche, marge m)
export function clampPlay(x, z, m = 0) {
  let bx = x, bz = z, bd = Infinity;
  for (const b of W.pboxes) { const cx = clamp(x, b[0] - m, b[1] + m), cz = clamp(z, b[2] - m, b[3] + m), d = (cx - x) ** 2 + (cz - z) ** 2; if (d < bd) { bd = d; bx = cx; bz = cz; } }
  return [bx, bz, bd > 0];
}
// V14 : eau du Léman sous ce point
export const isLake = (x, z) => inBounds(x, z) ? terrainH(x, z) < W.lakeY - 1 : z > W.z1 - 50;
export function inBounds(x, z, m = 0) { return x >= W.x0 - m && x <= W.x1 + m && z >= W.z0 - m && z <= W.z1 + m; }
// ---------------------------------------------------------------- relief
export function terrainH(x, z) {
  const g = W.grid, n = W.nx;
  const fx = clamp((x - W.x0) / g, 0, W.nx - 1.001), fz = clamp((z - W.z0) / g, 0, W.nz - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, H = W.H;
  const a = H[j * n + i], b = H[j * n + i + 1], c = H[(j + 1) * n + i], d = H[(j + 1) * n + i + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
// sol réel sous un point, en tenant compte des tabliers de ponts (py = hauteur précédente)
export function groundAt(x, z, py) {
  const I = W.inside; // V10 : intérieur visité (salle sous la porte)
  if (I && py !== undefined && py < I.y + 8 && Math.abs(x - I.x) < I.hw + 1 && Math.abs(z - I.z) < I.hd + 1) return I.y;
  let h = terrainH(x, z);
  for (const b of W.bridges) {
    const d = b.deckAt(x, z);
    if (d !== null && (py === undefined || py > d - 2.5)) h = Math.max(h, d);
  }
  return h;
}

// anneau posé sur le sol (suit la pente) : géométrie locale centrée sur (x, y, z)
export function groundRing(r0, r1, x, y, z, seg = 40, lift = .15) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    for (const r of [r0, r1]) { const px = x + c * r, pz = z + s * r; pos.push(c * r, groundAt(px, pz, y + 2.5) - y + lift, s * r); }
    if (i) { const o = (i - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// V12 : relief découpé en cellules d'environ 440 m (élimination hors champ par cellule) avec niveau de détail :
// pas de 2 m dans la zone jouable (4 m en LOW), 8 m pour le décor autour ; jupes sous les bords contre les fissures
// entre cellules de pas différents ; normales calculées sur le relief (pas de couture d'éclairage entre cellules)
// V14 : carte 4,5 fois plus grande : chaque cellule a un maillage grossier (8 m) toujours prêt et un maillage fin (2 m)
// construit à la demande quand la caméra s'approche (updateTerrainLOD), puis libéré quand elle s'éloigne
const TERR = { cells: [], group: null };
function terrainCell(cx0, cz0, cx1, cz1, st) {
  const nx = Math.max(1, Math.round((cx1 - cx0) / st)), nz = Math.max(1, Math.round((cz1 - cz0) / st));
    const pos = [], nrm = [], uv = [], paved = [], green = [];
    const vert = (x, z, dy) => { const h = terrainH(x, z), hx = terrainH(x + 2, z) - terrainH(x - 2, z), hz = terrainH(x, z + 2) - terrainH(x, z - 2), l = Math.hypot(hx / 4, 1, hz / 4);
      pos.push(x, h - dy, z); nrm.push(-hx / 4 / l, 1 / l, -hz / 4 / l); uv.push(x, z); return pos.length / 3 - 1; };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) vert(cx0 + (cx1 - cx0) * i / nx, cz0 + (cz1 - cz0) * j / nz, 0);
    const V = (i, j) => j * (nx + 1) + i;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = V(i, j), b = V(i + 1, j), c = V(i, j + 1), d = V(i + 1, j + 1);
      const ny = (nrm[a * 3 + 1] + nrm[b * 3 + 1] + nrm[c * 3 + 1] + nrm[d * 3 + 1]) / 4, x = pos[a * 3], z = pos[a * 3 + 2];
      const L = ny < 0.86 || (!inPlay(x, z, 60) && hash(Math.floor(x / 40) * 7 + Math.floor(z / 40)) > 0.6) ? green : paved;
      L.push(a, c, b, b, c, d);
    }
    // jupe : bande verticale de 3 m sous le pourtour de la cellule
    const edge = []; for (let i = 0; i <= nx; i++) edge.push(V(i, 0)); for (let j = 1; j <= nz; j++) edge.push(V(nx, j)); for (let i = nx - 1; i >= 0; i--) edge.push(V(i, nz)); for (let j = nz - 1; j >= 1; j--) edge.push(V(0, j)); edge.push(V(0, 0));
    for (let k = 0; k < edge.length - 1; k++) { const a = edge[k], b = edge[k + 1], a2 = vert(pos[a * 3], pos[a * 3 + 2], 3), b2 = vert(pos[b * 3], pos[b * 3 + 2], 3); green.push(a, b, a2, b, b2, a2, a, a2, b, b, a2, b2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex([...paved, ...green]); g.addGroup(0, paved.length, 0); g.addGroup(paved.length, green.length, 1); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, [MAT.sidewalk, MAT.grass]); mesh.receiveShadow = true; mesh.userData.tris = (paved.length + green.length) / 3;
    return mesh;
}
function buildTerrain() {
  const CS = 440, group = new THREE.Group(); group.name = 'relief';
  for (let cz0 = W.z0; cz0 < W.z1 - 1e-3; cz0 += CS) for (let cx0 = W.x0; cx0 < W.x1 - 1e-3; cx0 += CS) {
    const cx1 = Math.min(W.x1, cx0 + CS), cz1 = Math.min(W.z1, cz0 + CS);
    let near = false; for (const b of W.pboxes) if (b[0] - 60 < cx1 && b[1] + 60 > cx0 && b[2] - 60 < cz1 && b[3] + 60 > cz0) near = true;
    // cellule entièrement sous le lac : pas de relief (le plan d'eau suffit)
    let dry = false; for (let z = cz0; z <= cz1 && !dry; z += 20) for (let x = cx0; x <= cx1; x += 20) if (terrainH(x, z) > W.lakeY - 2) { dry = true; break; }
    if (!dry) continue;
    const coarse = terrainCell(cx0, cz0, cx1, cz1, W.grid * 4); group.add(coarse);
    TERR.cells.push({ cx0, cz0, cx1, cz1, near, coarse, fine: null, x: (cx0 + cx1) / 2, z: (cz0 + cz1) / 2 });
  }
  scene.add(group); TERR.group = group;
  W.terrainStats = { cells: TERR.cells.length, get tris() { let t = 0; for (const c of TERR.cells) t += (c.fine && c.fine.visible ? c.fine : c.coarse).userData.tris; return t; } };
  updateTerrainLOD(new THREE.Vector3((W.pbox[0] + W.pbox[1]) / 2, 0, (W.pbox[2] + W.pbox[3]) / 2), 99);
  return group;
}
// au plus `budget` cellules fines construites par appel (pas d'à-coup) ; distance au bord de la cellule
export function updateTerrainLOD(p, budget = 1) {
  if (!TERR.group) return;
  const fine = Q().pr < 1 ? 2 : 1, R = 480;
  for (const c of TERR.cells) {
    if (!c.near) { c.coarse.visible = !c.coarse.userData.far; continue; }
    const dx = Math.max(c.cx0 - p.x, 0, p.x - c.cx1), dz = Math.max(c.cz0 - p.z, 0, p.z - c.cz1), d = Math.hypot(dx, dz);
    if (d < R) {
      if (!c.fine && budget > 0) { budget--; c.fine = terrainCell(c.cx0, c.cz0, c.cx1, c.cz1, W.grid * fine); TERR.group.add(c.fine); }
      if (c.fine) { c.fine.visible = true; c.coarse.visible = false; } else c.coarse.visible = !c.coarse.userData.far;
    } else if (c.fine && d > R + 260) { TERR.group.remove(c.fine); c.fine.geometry.dispose(); c.fine = null; c.coarse.visible = !c.coarse.userData.far; }
    else if (c.fine) { c.fine.visible = true; c.coarse.visible = false; }
    else c.coarse.visible = !c.coarse.userData.far;
  }
}

// ---------------------------------------------------------------- ponts (tabliers interpolés entre les culées)
const BRIDGE_NAMES = { 'Rue du Grand-Pont': 'Grand-Pont', 'Pont Charles-Bessières': 'Pont Bessières', 'Pont Chauderon': 'Pont Chauderon' }; // noms swissTLM3D
function buildBridges() {
  const groups = {};
  for (const r of W.roads) if (BRIDGE_NAMES[r.n]) (groups[r.n] = groups[r.n] || []).push(r);
  for (const name in groups) {
    const pts = groups[name].flatMap(r => r.p);
    let A = pts[0], B = pts[1], best = 0;
    for (const p of pts) for (const q of pts) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d > best) { best = d; A = p; B = q; } }
    const L = Math.sqrt(best), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L;
    const hA = terrainH(A[0] - dx * 3, A[1] - dz * 3), hB = terrainH(B[0] + dx * 3, B[1] + dz * 3);
    const w = Math.max(...groups[name].map(r => r.w)) + 4;
    const deckH = (x, z) => lerp(hA, hB, clamp(((x - A[0]) * dx + (z - A[1]) * dz) / L, 0, 1));
    // segments réels de la chaussée (le pont suit le tracé swissTLM3D)
    const segs = [];
    for (const r of groups[name]) for (let i = 1; i < r.p.length; i++) segs.push([r.p[i - 1], r.p[i]]);
    const br = {
      name: BRIDGE_NAMES[name], A, B, L, dx, dz, w, hA, hB, segs,
      deckAt(x, z) {
        let best = 1e9;
        for (const [p, q] of segs) { const ex = q[0] - p[0], ez = q[1] - p[1], l2 = ex * ex + ez * ez || 1, t = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / l2, 0, 1); best = Math.min(best, Math.hypot(x - p[0] - ex * t, z - p[1] - ez * t)); }
        if (best > w / 2) return null;
        const y = deckH(x, z);
        return y > terrainH(x, z) + 0.3 ? y : null;
      },
    };
    W.bridges.push(br);
    for (const r of groups[name]) r.bridge = br;
    // structure : tablier, parapets, piles en molasse, le long du tracé
    const grp = new THREE.Group();
    for (const [p, q] of segs) {
      const sl = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(sl / 6)), ux = (q[0] - p[0]) / sl, uz = (q[1] - p[1]) / sl, ang = Math.atan2(ux, uz);
      for (let k = 0; k < n; k++) {
        const tm = (k + .5) * sl / n, x = p[0] + ux * tm, z = p[1] + uz * tm, y = deckH(x, z), gnd = terrainH(x, z);
        if (y - gnd < 1.2) continue;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, sl / n + .3), MAT.bridgeStone); slab.position.set(x, y - .75, z); slab.rotation.y = ang; grp.add(slab);
        for (const s of [-1, 1]) {
          const par = new THREE.Mesh(new THREE.BoxGeometry(.5, 1.1, sl / n + .3), MAT.bridgeStone);
          par.position.set(x + uz * s * (w / 2 - .25), y + .55, z - ux * s * (w / 2 - .25)); par.rotation.y = ang; grp.add(par);
        }
        if ((Math.round(x * 7 + z * 3) & 3) === 0 && y - gnd > 4) {
          const ph = y - gnd - 1.2, pile = new THREE.Mesh(new THREE.BoxGeometry(w * .85, ph, 2.4), MAT.bridgeStone);
          pile.position.set(x, gnd + ph / 2, z); pile.rotation.y = ang; pile.castShadow = true; grp.add(pile);
        }
        if (k % 3 === 1) for (const s of [-1, 1]) LAMPS.push({ x: x + uz * s * (w / 2 - .4), z: z - ux * s * (w / 2 - .4), y });
      }
    }
    // fusion en un seul maillage (un seul appel de rendu par pont)
    const geos = []; grp.children.forEach(m => { m.updateMatrix(); geos.push(m.geometry.clone().applyMatrix4(m.matrix)); });
    if (geos.length) { const mg = new THREE.Mesh(mergeGeometries(geos), MAT.bridgeStone); mg.castShadow = mg.receiveShadow = true; scene.add(mg); }
  }
}

// ---------------------------------------------------------------- routes, places et chemins
export const LAMPS = [];
function roadY(r, x, z) { return r.bridge ? r.bridge.deckAt(x, z) ?? terrainH(x, z) : terrainH(x, z); }
// V10 : rues pavées de la Cité (pavés réels, chaussée partagée sans trottoir)
const COBBLE_STREETS = new Set(['Place de la Cathédrale', 'Rue Cité-Devant', 'Rue Cité-Derrière', "Rue de l'Académie"]);
function buildRoads() {
  // V14 : rubans regroupés par type et par cellule de 400 m (élimination hors champ)
  const buckets = {}, put = (k, r, item) => { const m = r.p[r.p.length >> 1], key = k + '|' + Math.floor((m[0] - W.x0) / 400) + ',' + Math.floor((m[1] - W.z0) / 400); (buckets[key] = buckets[key] || []).push(item); };
  for (const r of W.roads) {
    const kind = r.car && r.k !== 8 && !COBBLE_STREETS.has(r.n) ? 'asphalt' : COBBLE_STREETS.has(r.n) ? 'cobble' : (r.k === 8 || r.k === 12 || r.k === 10 || r.k === 11 || r.k === 4) ? 'cobble' : 'path';
    const P = [];
    for (let i = 0; i < r.p.length - 1; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 2));
      for (let k = 0; k < n; k++) P.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
    }
    P.push(r.p[r.p.length - 1]);
    if (P.length < 2) continue;
    const pos = [], uv = [], idx = [], hw = r.w / 2;
    let along = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const nx = -tz, nz = tx, [x, z] = P[i];
      if (i) along += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]);
      for (const s of [-1, 1]) {
        const ex = x + nx * hw * s, ez = z + nz * hw * s;
        const yc = terrainH(x, z), y = r.bridge ? (r.bridge.deckAt(x, z) ?? terrainH(ex, ez)) : Math.min(Math.max(terrainH(ex, ez), yc - 0.4), yc + 0.6); // V20 : la chaussée ne grimpe plus les talus
        pos.push(ex, y + 0.1, ez); uv.push(s * hw, along);
      }
      if (i) { const o = (i - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    put(kind, r, { pos, uv, idx });
    // V10 : trottoirs avec bordure (17 cm) le long des routes carrossables ; dessinés sous l'asphalte et les pavés,
    // si bien qu'aux carrefours la chaussée transversale les recouvre proprement
    if (kind === 'asphalt' && r.w >= 5 && !r.bridge && r.p.some(([x, z]) => inPlay(x, z, 80))) for (const s of [-1, 1]) { // V12 : trottoirs seulement près de la zone jouable
      const tp = [], tu = [], ti = []; let al = 0;
      const prof = [[0, 0], [.02, .17], [.2, .17], [1.95, .15], [2.1, 0]]; // décalage depuis le bord, hauteur
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const nx = -tz * s, nz = tx * s, [x, z] = P[i]; if (i) al += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]);
        const y0 = Math.max(terrainH(x + nx * hw, z + nz * hw), terrainH(x, z) - 0.4) + .1;
        for (const [o, h] of prof) { const ex = x + nx * (hw + o), ez = z + nz * (hw + o); tp.push(ex, Math.min(Math.max(y0, terrainH(ex, ez) + .1), y0 + .35) + h, ez); tu.push(o, al); }
        if (i) { const q = (i - 1) * 5; for (let k = 0; k < 4; k++) { const a0 = q + k, b0 = q + 5 + k; s > 0 ? ti.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0) : ti.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); } }
      }
      put('trottoir', r, { pos: tp, uv: tu, idx: ti });
    }
    // lampadaires le long des rues
    if (r.w >= 4 && kind !== 'path') for (let t = 0; t < P.length; t += 14) {
      const i = Math.min(P.length - 1, t + (hash(t + r.p[0][0]) * 4 | 0)), a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; const s = hash(i + r.p[0][1]) < .5 ? 1 : -1;
      const x = P[i][0] - tz / tl * (hw + 0.8) * s, z = P[i][1] + tx / tl * (hw + 0.8) * s;
      if (inBounds(x, z, -20) && !solidAt(x, z, terrainH(x, z) + 1)) LAMPS.push({ x, z, y: roadY(r, P[i][0], P[i][1]) });
    }
  }
  W.roadMeshes = [];
  for (const key in buckets) {
    const L = buckets[key], k = key.split('|')[0]; if (!L.length) continue;
    let off = 0; const pos = [], uv = [], idx = [];
    for (const b of L) { for (const v of b.pos) pos.push(v); for (const v of b.uv) uv.push(v); for (const i of b.idx) idx.push(i + off); off += b.pos.length / 3; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, k === 'asphalt' ? MAT.asphalt : k === 'cobble' ? MAT.cobble : k === 'trottoir' ? MAT.trottoir : MAT.path);
    // anti-scintillement : les rubans de routes se chevauchent aux carrefours (mêmes hauteurs) ; sans écriture de profondeur,
    // l'ordre de rendu fixe tranche (chemins < pavés < asphalte) au lieu d'un combat de profondeur qui clignote
    const mt = m.material; mt.depthWrite = false; mt.polygonOffset = true; mt.polygonOffsetFactor = -2; mt.polygonOffsetUnits = -4;
    m.receiveShadow = true; m.renderOrder = k === 'asphalt' ? 3 : k === 'cobble' ? 2 : k === 'trottoir' ? 1.5 : 1; scene.add(m); W.roadMeshes.push(m); g.computeBoundingSphere();
  }
  // marquages au sol (ligne centrale) sur les routes larges
  const mk = [];
  for (const r of W.roads) if (r.car && r.w >= 7 && r.k !== 8) for (let i = 0; i < r.p.length - 1; i++) {
    const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az);
    for (let t = 1.5; t < l - 1.5; t += 6) { const x = ax + (bx - ax) * t / l, z = az + (bz - az) * t / l; mk.push({ x, z, y: roadY(r, x, z) + 0.1, a: Math.atan2(bx - ax, bz - az) }); }
  }
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 3).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -8 }), mk.length);
  im.renderOrder = 4;
  const o = new THREE.Object3D();
  mk.forEach((m, i) => { o.position.set(m.x, m.y, m.z); o.rotation.set(0, m.a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  scene.add(im);
  buildCrossings();
}
// V10 : passages piétons jaunes (norme suisse : bandes jaunes parallèles à la chaussée, 0,5 m, 4 m de long)
// à l'entrée des carrefours entre routes carrossables
export const CROSSINGS = [];
function buildCrossings() {
  const car = W.roads.filter(r => r.car && !r.bridge && r.w >= 5 && !COBBLE_STREETS.has(r.n));
  const G = new Map(), C = 6, cell = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C);
  // V20 : échantillons tous les 1,5 m avec la direction locale (pour distinguer un vrai carrefour d'une simple continuation)
  car.forEach((r, ri) => { for (let i = 0; i < r.p.length - 1; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, n = Math.max(1, Math.ceil(l / 1.5)); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, key = cell(x, z); if (!G.has(key)) G.set(key, []); G.get(key).push([x, z, ri, (bx - ax) / l, (bz - az) / l]); } } });
  const near = (x, z, fn) => { const gx = Math.floor(x / C), gz = Math.floor(z / C); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const s of G.get((gx + dx) + ',' + (gz + dz)) || []) fn(s); };
  // largeur de la route transversale qui touche l'extrémité (0 si c'est la même rue qui continue tout droit)
  const otherNear = (x, z, ri, tx, tz) => { let w = 0; near(x, z, ([px, pz, rj, ux, uz]) => { if (rj === ri || (px - x) ** 2 + (pz - z) ** 2 >= 9) return; const cos = Math.abs(ux * tx + uz * tz); if (cos > .9 && car[rj].n === car[ri].n) return; w = Math.max(w, car[rj].w); }); return w; };
  // un point est-il sur la chaussée d'une autre route ?
  const onOther = (x, z, ri) => { let hit = false; near(x, z, ([px, pz, rj]) => { if (!hit && rj !== ri) { const rr = car[rj].w / 2 + .4; if ((px - x) ** 2 + (pz - z) ** 2 < rr * rr) hit = true; } }); return hit; };
  // direction moyenne de la route entre deux distances (corde), pour des bandes bien parallèles à la chaussée
  const at = (P, d) => { let acc = 0; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], l = Math.hypot(bx - ax, bz - az); if (acc + l >= d) { const t = (d - acc) / (l || 1); return [ax + (bx - ax) * t, az + (bz - az) * t]; } acc += l; } return null; };
  const bars = [], seen = [];
  car.forEach((r, ri) => {
    for (const end of [0, 1]) {
      const P = end ? [...r.p].reverse() : r.p, [x0, z0] = P[0];
      const p1 = at(P, 3); if (!p1) continue;
      let t0x = p1[0] - x0, t0z = p1[1] - z0; const t0l = Math.hypot(t0x, t0z) || 1; t0x /= t0l; t0z /= t0l;
      const w2 = otherNear(x0, z0, ri, t0x, t0z); if (!w2) continue;
      const d = w2 / 2 + 3.2, pA = at(P, d - 2.5), pM = at(P, d), pB = at(P, d + 2.5);
      if (!pA || !pM || !pB) continue;
      const [x, z] = pM; let tx = pB[0] - pA[0], tz = pB[1] - pA[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      // pas de passage dans un virage serré
      const ax1 = pM[0] - pA[0], az1 = pM[1] - pA[1], bx1 = pB[0] - pM[0], bz1 = pB[1] - pM[1];
      if ((ax1 * bx1 + az1 * bz1) / ((Math.hypot(ax1, az1) * Math.hypot(bx1, bz1)) || 1) < .93) continue;
      if (!inPlay(x, z, 60) || hash(x * .37 + z * 1.3) > .8) continue;
      if (seen.some(([sx, sz]) => (sx - x) ** 2 + (sz - z) ** 2 < 225)) continue;
      const nx = -tz, nz = tx, hw = r.w / 2 - .25, a = Math.atan2(tx, tz);
      // les bandes ne doivent pas déborder sur la chaussée transversale
      let clash = false;
      for (const o of [-hw, 0, hw]) for (const f of [-2, 2]) if (onOther(x + nx * o + tx * f, z + nz * o + tz * f, ri)) clash = true;
      if (clash) continue;
      const yF = terrainH(x + tx * 2, z + tz * 2), yB = terrainH(x - tx * 2, z - tz * 2), raw = Math.atan2(yF - yB, 4);
      if (Math.abs(raw) > .3) continue; // rue trop raide : pas de passage
      const pitch = -raw; seen.push([x, z]);
      for (let o = -hw + .25; o <= hw - .25 + 1e-3; o += 1) { const bx = x + nx * o, bz = z + nz * o; bars.push({ x: bx, z: bz, y: Math.max(terrainH(bx, bz), terrainH(x, z) - .4) + .12 + Math.abs(raw) * .9, a, pitch }); }
      CROSSINGS.push({ x, z, a, w: r.w, pitch });
      W.crossings = CROSSINGS;
    }
  });
  if (!bars.length) return;
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 4).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -8 }), bars.length);
  im.renderOrder = 4; im.receiveShadow = true;
  const o = new THREE.Object3D(); o.rotation.order = 'YXZ';
  bars.forEach((b, i) => { o.position.set(b.x, b.y, b.z); o.rotation.set(b.pitch, b.a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  scene.add(im);
}

// graphes routiers (voitures et piétons) : extrémités fusionnées à 2,5 m près
function buildGraph(filter) {
  const nodes = [], edges = [];
  const NG = new Map(); // V14 : recherche par cases de 5 m (plus de boucle sur tous les nœuds)
  const node = (x, z) => { const gx = Math.floor(x / 5), gz = Math.floor(z / 5);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const n of NG.get((gx + dx) + ',' + (gz + dz)) || []) if (Math.abs(n.x - x) < 2.5 && Math.abs(n.z - z) < 2.5) return n;
    const n = { i: nodes.length, x, z, e: [] }; nodes.push(n); const k = gx + ',' + gz; if (!NG.has(k)) NG.set(k, []); NG.get(k).push(n); return n; };
  for (const r of W.roads) {
    if (!filter(r)) continue;
    const a = node(...r.p[0]), b = node(...r.p[r.p.length - 1]);
    let len = 0; for (let i = 1; i < r.p.length; i++) len += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]);
    if (len < 1) continue;
    const e = { i: edges.length, a: a.i, b: b.i, r, len }; edges.push(e); a.e.push(e.i); b.e.push(e.i);
  }
  return { nodes, edges };
}
export function edgePoint(e, t) { // t : distance depuis le nœud a
  const p = e.r.p; let acc = 0;
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (acc + l >= t || i === p.length - 1) { const u = l ? clamp((t - acc) / l, 0, 1) : 0; const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u; return { x, z, y: roadY(e.r, x, z), h: Math.atan2(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) }; }
    acc += l;
  }
}

// ---------------------------------------------------------------- bâtiments réels (swissBUILDINGS3D)
const FACADE = [0xefe6d2, 0xe9dcc0, 0xf2ead8, 0xdcc9a3, 0xe8d2b0, 0xd9d4c8, 0xe6c9b0, 0xf4efe4, 0xcfc6b4, 0xe3d5a8];
function buildBuildings() {
  const { n, P, B, F, ox, oz } = W.bldD;
  const X = i => P[i * 3] / 20 + ox, Y = i => P[i * 3 + 1] / 20, Z = i => P[i * 3 + 2] / 20 + oz;
  const BUCKETS = ['plaster', 'molasse', 'tile', 'slate', 'flat', 'copper'], cands = [], roofs = [];
  // V11 : quartier de chaque bâtiment (centre de son emprise) et style du Flon (béton/brique, verre miroir, Corten)
  const BB = new Map();
  for (let i = 0; i < n; i++) { const id = B[i], x = X(i), z = Z(i); let e = BB.get(id); if (!e) BB.set(id, e = [x, x, z, z]); else { if (x < e[0]) e[0] = x; if (x > e[1]) e[1] = x; if (z < e[2]) e[2] = z; if (z > e[3]) e[3] = z; } }
  const DS = new Map();
  for (const [id, e] of BB) {
    const cx = (e[0] + e[1]) / 2, cz = (e[2] + e[3]) / 2, d = districtAt(cx, cz).code, r = hash(id * 1.31 + .5);
    // Les Miroirs : cubes en verre autour de la Place de l'Europe ; ailleurs dans le Flon, un bloc sur cinq en Corten
    const st = d !== 1 ? 0 : Math.hypot(cx + 193, cz - 113) < 70 || r < .18 ? 1 : r < .4 ? 2 : 0;
    DS.set(id, [d, st]);
  }
  W.blockStyle = DS;
  // V14 : maillages découpés en cellules de 400 m (élimination hors champ et au loin), deux passes sans tableaux géants
  const CSZ = 400, cellOf = (x, z) => Math.floor((x - W.x0) / CSZ) + ',' + Math.floor((z - W.z0) / CSZ);
  const keyOf = new Int32Array(n / 3).fill(-1), keys = [], kIdx = new Map(), counts = [];
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
  const tri = t => { a.set(X(t), Y(t), Z(t)); b.set(X(t + 1), Y(t + 1), Z(t + 1)); c.set(X(t + 2), Y(t + 2), Z(t + 2)); nn.subVectors(c, b).cross(v.subVectors(a, b)).normalize(); return isFinite(nn.x); };
  for (let t = 0; t < n; t += 3) {
    if (!tri(t)) continue;
    const bid = B[t], flags = F[t], kind = flags & 3, wall = (flags >> 2) & 1, h = hash(bid + 0.37);
    const [dc, dst] = DS.get(bid), sty = STYLE[dc] || STYLE[0];
    let bucket;
    if (wall) bucket = kind === 1 || (dst === 0 && hash(bid + .71) < sty.molasse) ? 'molasse' : 'plaster';
    else bucket = Math.abs(nn.y) > 0.96 ? 'flat' : kind === 1 ? 'copper' : (h < 1 - sty.slate ? 'tile' : 'slate');
    const key = bucket + '|' + cellOf((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3);
    let ki = kIdx.get(key); if (ki === undefined) { ki = keys.length; kIdx.set(key, ki); keys.push(key); counts.push(0); }
    keyOf[t / 3] = ki; counts[ki] += 3;
    const tx = -nn.z, tz = nn.x, tl = Math.hypot(tx, tz) || 1;
    if (!wall && kind !== 1 && Math.abs(nn.y) > .25 && inPlay(a.x, a.z, 60)) roofs.push(bid, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, bucket === 'flat' ? 0 : 1, h);
    if (wall && kind !== 1 && Math.abs(nn.y) < .2 && inPlay(a.x, a.z, 50)) windowCands(a, b, c, tx / tl, tz / tl, nn, h, Math.max(a.y, b.y, c.y), cands);
  }
  const G = keys.map((k, i) => ({ k, o: 0, pos: new Float32Array(counts[i] * 3), uv: new Float32Array(counts[i] * 2), col: new Float32Array(counts[i] * 3), wb: new Float32Array(counts[i] * 3), wt: new Float32Array(counts[i]), ds: new Float32Array(counts[i] * 2) }));
  const col = new THREE.Color();
  for (let t = 0; t < n; t += 3) {
    const ki = keyOf[t / 3]; if (ki < 0) continue; tri(t);
    const g = G[ki], bid = B[t], wall = (F[t] >> 2) & 1, kind = F[t] & 3, h = hash(bid + 0.37), [dc, dst] = DS.get(bid);
    const tx = -nn.z, tz = nn.x, tl = Math.hypot(tx, tz) || 1, wt = Math.max(a.y, b.y, c.y);
    col.set(FACADE[(h * FACADE.length) | 0]);
    for (const p of [c, b, a]) {
      const o = g.o++;
      g.pos[o * 3] = p.x; g.pos[o * 3 + 1] = p.y; g.pos[o * 3 + 2] = p.z;
      // UV en mètres : murs (horizontal le long de la façade, vertical = altitude), toits (plan)
      g.uv[o * 2] = wall ? (p.x * tx + p.z * tz) / tl : p.x; g.uv[o * 2 + 1] = wall ? p.y : p.z;
      g.col[o * 3] = col.r; g.col[o * 3 + 1] = col.g; g.col[o * 3 + 2] = col.b;
      g.wb[o * 3] = terrainH(p.x, p.z); g.wb[o * 3 + 1] = h; g.wb[o * 3 + 2] = kind === 1 ? 1 : 0;
      g.wt[o] = wt; g.ds[o * 2] = dc; g.ds[o * 2 + 1] = dst;
    }
  }
  const meshes = [], MATS = { plaster: MAT.plaster, molasse: MAT.molasse, tile: MAT.rooftile, slate: MAT.slate, flat: MAT.flatroof, copper: MAT.copper };
  windows(MAT.plaster, false); windows(MAT.molasse, true);
  for (const g of G) {
    const geo = new THREE.BufferGeometry(), bucket = g.k.split('|')[0];
    geo.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(g.col, 3)); geo.setAttribute('wb', new THREE.BufferAttribute(g.wb, 3)); geo.setAttribute('wt', new THREE.BufferAttribute(g.wt, 1)); geo.setAttribute('ds', new THREE.BufferAttribute(g.ds, 2));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, MATS[bucket]); m.castShadow = true; m.receiveShadow = true; m.userData.cell = true; scene.add(m); meshes.push(m);
  }
  W.facades = buildFacadeDetails(cands, W.roads);
  W.roofs = buildRoofDetails(roofs);
  return meshes;
}
// V14 : au loin (au-delà de la distance de vue de la qualité), les cellules de bâtiments sont masquées
export function updateCells(p) {
  const far = Q().far + 250;
  for (const L of [W.meshes, W.roadMeshes]) for (const m of L || []) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - p.x, s.center.z - p.z) - s.radius < far; }
  for (const c of TERR.cells) { const d = Math.hypot(Math.max(c.cx0 - p.x, 0, p.x - c.cx1), Math.max(c.cz0 - p.z, 0, p.z - c.cz1)); c.coarse.userData.far = d > far; }
  for (const m of W.instParts || []) { const c = m.userData.c; m.visible = Math.hypot(c[0] - p.x, c[1] - p.z) - c[2] < Math.min(far, m.userData.cullD); }
  // objets posés (personnages, voitures garées, drapeaux des ruelles, enseignes…) : masqués au-delà de 420 m ;
  // on ne réaffiche que ce que cette fonction a masqué (la logique du jeu garde la main sur le reste)
  for (const o of scene.children) {
    if (o.userData.keepFar || o.isLight || (!o.isGroup && !o.isMesh) || (o.position.x === 0 && o.position.z === 0)) continue;
    if (o.isMesh && o.geometry && (o.geometry.boundingSphere || o.geometry.computeBoundingSphere() || o.geometry.boundingSphere).radius > 60) { o.userData.keepFar = true; continue; } // lac, grands décors
    const d = Math.hypot(o.position.x - p.x, o.position.z - p.z);
    if (d > 420 && o.visible) { o.visible = false; o.userData.farHidden = true; }
    else if (d < 400 && o.userData.farHidden) { o.visible = true; o.userData.farHidden = false; }
  }
  updateTerrainLOD(p);
}
// V14 : les grands ensembles instanciés (lampadaires, arbres, mobilier, appuis, terrasses…) sont redécoupés en cases de 250 m,
// rattachées à l'objet d'origine (sa visibilité et son matériau restent pilotés comme avant) ; petits objets masqués au-delà de 380 m
export function splitInstances() {
  W.instParts = W.instParts || [];
  const list = []; scene.traverse(o => { if (o.isInstancedMesh && !o.userData.part && o.count > 300) list.push(o); });
  const M = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const im of list) {
    const cells = new Map();
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); v.setFromMatrixPosition(M); const k = Math.floor(v.x / 500) + "," + Math.floor(v.z / 500); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
    if (cells.size < 3) continue;
    im.geometry.computeBoundingSphere(); const gr = im.geometry.boundingSphere.radius;
    const cullD = gr < 3 ? (Q().pr < 1 ? 380 : 500) : gr < 9 ? 900 : 1e9;
    for (const ids of cells.values()) {
      const part = new THREE.InstancedMesh(im.geometry, im.material, ids.length);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      ids.forEach((i, j) => { im.getMatrixAt(i, M); part.setMatrixAt(j, M); v.setFromMatrixPosition(M); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); if (im.instanceColor) { const c = new THREE.Color(); im.getColorAt(i, c); part.setColorAt(j, c); } });
      part.castShadow = im.castShadow; part.receiveShadow = im.receiveShadow; part.renderOrder = im.renderOrder; part.userData.part = true;
      part.userData.cullD = cullD; part.userData.c = [(x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + gr];
      part.computeBoundingSphere(); im.add(part); W.instParts.push(part);
    }
    im.layers.disable(0); im.userData.split = true; // l'original ne dessine plus rien, ses enfants dessinent
  }
  return W.instParts.length;
}
// centres des fenêtres d'un triangle de façade, dans l'espace (u, hauteur au-dessus du sol) du shader
function windowCands(A, B, C, tx, tz, nn, bh, wt, out) {
  const V = [A, B, C].map(p => ({ p, u: p.x * tx + p.z * tz, h: p.y - terrainH(p.x, p.z) }));
  const u0 = Math.min(...V.map(v => v.u)), u1 = Math.max(...V.map(v => v.u)), h1 = Math.max(...V.map(v => v.h));
  const [a, b, c] = V, den = (b.h - c.h) * (a.u - c.u) + (c.u - b.u) * (a.h - c.h); if (Math.abs(den) < 1e-6) return;
  const nl = Math.hypot(nn.x, nn.z) || 1;
  for (let k = Math.floor(u0 / FAC.CW); k <= Math.ceil(u1 / FAC.CW); k++) {
    const uc = (k + .5) * FAC.CW;
    for (let fl = 0; fl < 40; fl++) {
      const shop = fl === 0, hc = (fl + (shop ? .45 : .55)) * FAC.FH; if (hc > h1) break;
      const w1 = ((b.h - c.h) * (uc - c.u) + (c.u - b.u) * (hc - c.h)) / den, w2 = ((c.h - a.h) * (uc - c.u) + (a.u - c.u) * (hc - c.h)) / den, w3 = 1 - w1 - w2;
      if (w1 < 0 || w2 < 0 || w3 < 0) continue;
      const x = w1 * A.x + w2 * B.x + w3 * C.x, y = w1 * A.y + w2 * B.y + w3 * C.y, z = w1 * A.z + w2 * B.z + w3 * C.z;
      out.push({ x, y, z, nx: -nn.x / nl, nz: -nn.z / nl, tx, tz, fl, k, shop, bh, wt, top: y + (shop ? .72 : .5) * FAC.FH / 2 });
    }
  }
}
// fenêtres procédurales sur les façades (vitres le jour, lumières au hasard la nuit)
function windows(m, stoneWall) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    prev(sh);
    sh.uniforms.uNight = WORLD.night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 wb;attribute float wt;attribute vec2 ds;varying vec2 vDS;varying vec3 vWB;varying vec2 vUv2;varying float vY;varying float vWT;varying vec2 vXZ;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvWB=wb;vDS=ds;vUv2=uv;vY=position.y;vWT=wt;vXZ=position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;varying vec2 vDS;varying vec3 vWB;varying vec2 vUv2;varying float vY;varying float vWT;varying vec2 vXZ;float wH(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}'
        + 'const vec3 LZPAL[10]=vec3[10](vec3(0.871,0.791,0.631),vec3(0.723,0.584,0.352),vec3(0.761,0.521,0.238),vec3(0.799,0.546,0.445),vec3(0.694,0.665,0.597),vec3(0.855,0.708,0.342),vec3(0.610,0.651,0.509),vec3(0.913,0.880,0.807),vec3(0.761,0.451,0.301),vec3(0.597,0.638,0.658));')
      .replace('#include <color_fragment>', '')
      .replace('#include <map_fragment>', `#include <map_fragment>
        const float FH=3.1; float hgt=vY-vWB.x; float fl=floor(hgt/3.1); float cu=floor(vUv2.x/2.7);
        vec2 cell=vec2(fract(vUv2.x/2.7),fract(hgt/3.1));
        float shop=step(fl,0.5);
        // V11 (bible de Lausanne) : quartier et style du bloc. Flon : entrepôts en béton armé ou brique à toit plat,
        // cubes en verre miroir (Les Miroirs), bardage en acier Corten
        float dc=floor(vDS.x+.5), fst=floor(vDS.y+.5);
        float flon=1.-step(.5,abs(dc-1.)), mirror=flon*(1.-step(.5,abs(fst-1.))), corten=flon*(1.-step(.5,abs(fst-2.)));
        // une façade de bloc = plusieurs maisons mitoyennes, de largeur typique du quartier (en travées de 2,7 m)
        float hwMin=dc<.5?9.:dc<1.5?20.:dc<2.5?6.:dc<3.5?16.:dc<4.5?11.:dc<5.5?14.:dc<6.5?12.:dc<7.5?7.:dc<8.5?18.:16.;
        float hwR=dc<.5?8.:dc<1.5?20.:dc<2.5?5.:dc<3.5?14.:dc<4.5?9.:dc<5.5?12.:dc<6.5?10.:dc<7.5?6.:dc<8.5?14.:12.;
        float shP=dc<.5?.58:dc<1.5?0.:dc<2.5?.85:dc<3.5?.2:dc<4.5?.3:dc<5.5?.25:dc<6.5?.4:dc<7.5?.7:dc<8.5?.35:.3;
        float nCol=max(2.,floor((hwMin+hwR*fract(vWB.y*7.77+cu*0.))/2.7+.5));
        float cOff=cu+floor(fract(vWB.y*3.1)*nCol), hi=floor(cOff/nCol), li=cOff-hi*nCol;
        float hh=wH(vec2(hi,vWB.y*17.)), hh2=wH(vec2(hi*1.7,vWB.y*5.+2.));
        // teinte de chaque maison : pastels vaudois (Cité, Palud), pierre et blancs (Bourg, Riponne, Bel-Air)
        int pi=int(floor(hh*10.)); if((dc>2.5&&dc<6.5)||(dc>7.5&&dc<8.5)){int Q5[5]=int[5](0,1,4,7,9); pi=Q5[int(floor(hh*5.))];}
        vec3 tint=mix(vColor,LZPAL[pi]*1.08,${stoneWall ? '.32' : '.85'})*(.94+.12*hh2);
        diffuseColor.rgb*=tint;
        vec2 wsz=mix(mix(vec2(.46,.5),vec2(.8,.72),shop),mix(vec2(.86,.48),vec2(.9,.74),shop),flon);
        vec2 wc=mix(vec2(.5,.55),vec2(.5,.45),shop);
        wsz*=mix(vec2(1.),vec2(mix(.84,1.1,hh2),mix(.9,1.12,fract(hh*7.3))),(1.-shop)*(1.-flon));
        // portes d'entrée en bois au rez-de-chaussée (vieille ville), avec imposte vitrée
        float door=shop*(1.-flon)*step(wH(vec2(cu*1.7+vWB.y*31.,5.)),.22);
        wsz=mix(wsz,vec2(.36,.78),door); wc=mix(wc,vec2(.5,.405),door);
        float win=step(abs(cell.x-wc.x),wsz.x*.5)*step(abs(cell.y-wc.y),wsz.y*.5)*mix(step(.6,hgt),step(.05,hgt),door)*(1.-vWB.z);
        float fr=win*(1.-step(abs(cell.x-wc.x),wsz.x*.5-.04)*step(abs(cell.y-wc.y),wsz.y*.5-.04));
        float lit=step(mix(.58,.35,shop),wH(vec2(cu+vWB.y*91.,fl+vWB.y*13.)));
        vec3 glass=mix(mix(vec3(.2,.25,.3),vec3(.32,.38,.44),wH(vec2(cu,fl))),vec3(.04,.05,.07),uNight);
        // reflet du ciel dans les vitres le jour : dégradé vertical et reflet en biais
        float wy=clamp((cell.y-(wc.y-wsz.y*.5))/max(wsz.y,.01),0.,1.), wx=(cell.x-(wc.x-wsz.x*.5))/max(wsz.x,.01);
        glass=mix(glass,vec3(.56,.66,.78),(.12+.38*wy+.16*step(fract(wx*1.3+wy*.8+fract(vWB.y*3.3)),.16))*(1.-uNight));
        // modénature : soubassement, bandeau d'étage, corniche, encadrements, appuis, volets, enseignes
        float bh=vWB.y, wall=step(.6,hgt)*(1.-vWB.z), upper=(1.-shop)*wall;
        vec3 stone=vec3(.80,.78,.70);
        vec2 dd=abs(cell-wc)-wsz*.5; float od=max(dd.x,dd.y);
        float socle=step(hgt,.55)*(1.-vWB.z);
        float band=step(abs(hgt-FH+.07),.07)*(1.-vWB.z), bandSh=step(abs(hgt-FH+.2),.06)*(1.-vWB.z);
        float corn=step(vWT-.42,vY)*step(4.,hgt)*(1.-vWB.z), cornSh=step(vWT-.62,vY)*(1.-corn)*step(4.,hgt)*(1.-vWB.z);
        float mold=upper*step(od,.035)*step(0.,od);
        float sill=upper*step(abs(cell.x-wc.x),wsz.x*.5+.05)*step(abs(cell.y-(wc.y-wsz.y*.5-.02)),.022);
        float sillSh=upper*step(abs(cell.x-wc.x),wsz.x*.5+.04)*step(abs(cell.y-(wc.y-wsz.y*.5-.065)),.022);
        float hasSh=step(1.-shP,fract(hh*7.13))*step(fl,5.5)*(1.-flon);
        float sx=abs(cell.x-wc.x)-wsz.x*.5-.04;
        float shut=upper*hasSh*step(0.,sx)*step(sx,wsz.x*.5-.01)*step(abs(cell.y-wc.y),wsz.y*.5);
        float sk=fract(hh*13.7); vec3 shCol=sk<.3?vec3(.24,.33,.25):sk<.55?vec3(.42,.44,.42):sk<.75?vec3(.42,.17,.15):vec3(.55,.47,.32);
        shCol*=.82+.18*step(.5,fract(hgt*11.));
        float signB=shop*wall*step(abs(cell.x-.5),.47)*step(abs(cell.y-(wc.y+wsz.y*.5+.085)),.05); signB*=1.-door;
        float sh2=wH(vec2(cu*3.1+bh,7.));
        vec3 signCol=sh2<.25?vec3(.12,.1,.09):sh2<.5?vec3(.55,.08,.1):sh2<.75?vec3(.08,.2,.16):vec3(.75,.62,.32);
        float letters=signB*step(.5,wH(vec2(floor(cell.x*16.)+cu*31.,bh)))*step(abs(cell.y-(wc.y+wsz.y*.5+.085)),.022)*step(abs(cell.x-.5),.3)*step(.35,sh2);
        vec3 conc=fract(bh*5.3)<.22?vec3(.55,.33,.27):fract(bh*5.3)<.4?vec3(.62,.52,.38):vec3(.64,.63,.6);
        conc=mix(conc,vec3(.262,.054,.02)*(.8+.3*step(.5,fract(vUv2.x*2.5)))*(.85+.3*wH(floor(vec2(vUv2.x*.5,hgt*.4)))),corten);
        diffuseColor.rgb=mix(diffuseColor.rgb,conc*(.9+.2*fract(bh*9.1)),flon*mix(.6,.95,corten));
        // pilastre en pierre entre deux maisons mitoyennes
        float pil=(1.-flon)*wall*step(li,.5)*step(cell.x,.08);
        // anti-crénelage : au loin, quand une travée fait moins de quelques pixels, on passe à une teinte moyenne
        float lod=smoothstep(.1,.38,max(fwidth(vUv2.x/2.7),fwidth(hgt/3.1)));
        float area=wsz.x*wsz.y*step(.6,hgt)*(1.-vWB.z);
        vec3 avgCol=mix(diffuseColor.rgb*(1.-.12*(1.-flon)),glass,area*.8);
        mold*=1.-flon; sill*=1.-flon*.5;
        diffuseColor.rgb*=1.-.35*socle;
        diffuseColor.rgb=mix(diffuseColor.rgb,stone,max(band,corn)*.8);
        diffuseColor.rgb*=1.-.38*max(bandSh,cornSh);
        diffuseColor.rgb=mix(diffuseColor.rgb,stone*1.05,max(max(mold,sill)*.85,pil*.7));
        diffuseColor.rgb*=1.-.4*sillSh;
        diffuseColor.rgb=mix(diffuseColor.rgb,shCol,shut);
        diffuseColor.rgb=mix(diffuseColor.rgb,signCol,signB);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.8,.66),letters*.75);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(glass,vec3(.08,.09,.1),flon*fr),win*(1.-fr*.7*(1.-flon)));
        float leaf=door*win*(1.-fr)*step(cell.y,wc.y+wsz.y*.5-.13);
        vec3 wood=fract(vWB.y*17.3)<.4?vec3(.28,.17,.1):fract(vWB.y*17.3)<.7?vec3(.16,.22,.2):vec3(.36,.25,.16);
        float panel=step(abs(fract((cell.x-wc.x)/wsz.x+.5)-.5),.4)*step(abs(fract((cell.y-(wc.y-wsz.y*.5))/(wsz.y-.13)*2.)-.5),.4);
        diffuseColor.rgb=mix(diffuseColor.rgb,wood*(.75+.35*panel),leaf);
        // profondeur : ombre interne en haut et à gauche de la baie
        float inner=win*(1.-fr)*max(step(wc.y+wsz.y*.5-.06,cell.y),step(cell.x,wc.x-wsz.x*.5+.04));
        diffuseColor.rgb*=1.-.45*inner;
        // Les Miroirs : mur-rideau en verre miroir bleu (#334E68) au-dessus du rez, reflet du ciel le jour
        float mUp=mirror*step(3.1,hgt)*(1.-vWB.z);
        vec2 mc=vec2(fract(vUv2.x/1.35),fract(hgt/1.55));
        float mul=1.-step(.045,mc.x)*step(mc.x,.955)*step(.04,mc.y)*step(mc.y,.96);
        float msky=clamp((vY-vWB.x)/max(vWT-vWB.x,1.),0.,1.);
        vec3 mrefl=mix(vec3(.30,.38,.46),vec3(.55,.66,.80),msky)+.22*step(fract(vUv2.x*.07+hgt*.05+fract(vWB.y*3.3)),.12);
        vec3 mAvg=mix(vec3(.033,.076,.138)*1.5+vec3(.3,.38,.47)*.5,vec3(.02,.03,.05),uNight);
        vec3 mcol=mix(mix(vec3(.033,.076,.138)*1.5+mrefl*.55,vec3(.02,.03,.05),uNight),vec3(.12,.12,.13),mul);
        float mlit=step(.7,wH(vec2(floor(vUv2.x/1.35),floor(hgt/3.1)+vWB.y*7.)))*(1.-mul);
        diffuseColor.rgb=mix(diffuseColor.rgb,mcol,mUp);
        avgCol=mix(avgCol,mAvg,mUp);
        diffuseColor.rgb=mix(diffuseColor.rgb,avgCol,lod);
        float winE=mix(win*(1.-fr)*lit,area*mix(.42,.65,shop),lod);
        winE=mix(winE,mix(mlit*.75,.3,lod),mUp);
        signB*=(1.-lod)*(1.-door); letters*=(1.-lod)*(1.-door); winE*=1.-leaf;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 warm=mix(vec3(1.,.72,.42),vec3(.85,.9,1.),step(.8,wH(vec2(fl,cu+3.))));
        totalEmissiveRadiance+=warm*winE*uNight*mix(.75,1.3,shop);
        totalEmissiveRadiance+=(signCol*1.6+vec3(.25))*signB*uNight*step(.4,fract(sh2*5.))*.9+vec3(1.,.9,.7)*letters*uNight*.8;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.12,win*(1.-fr)*(1.-lod)*(1.-leaf));
        roughnessFactor=mix(roughnessFactor,.08,mUp*(1.-mul));`);
  };
  const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + 'win' + (stoneWall ? 's' : 'p');
}

// ---------------------------------------------------------------- collisions : empreintes en partition spatiale (cases de 16 m)
const CELL = 16, GRIDC = new Map();
function buildCollision() {
  W.foot.forEach((f, i) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of f.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    f.bb = [x0, x1, z0, z1];
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
      const k = cx + ',' + cz; if (!GRIDC.has(k)) GRIDC.set(k, []); GRIDC.get(k).push(i);
    }
  });
}
// V11 : petit obstacle ajouté après coup (fontaines) : même partition spatiale que les bâtiments
export function addObstacle(p, y, top) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const i = W.foot.push({ b: -1, y, top, p, bb: [x0, x1, z0, z1], prop: true }) - 1;
  for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
    const k = cx + ',' + cz; if (!GRIDC.has(k)) GRIDC.set(k, []); GRIDC.get(k).push(i);
  }
}
function near(x, z) { return GRIDC.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || []; }
function inPoly(p, x, z) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
export function solidAt(x, z, y) {
  const I = W.inside;
  if (I && y < I.y + 8 && y > I.y - 5) { if (Math.abs(x - I.x) > I.hw - .05 || Math.abs(z - I.z) > I.hd - .05 || y > I.y + 3.15) return true; for (const [a, b, c, d] of I.solids) if (x > a + .25 && x < b - .25 && z > c + .25 && z < d - .25 && y < I.y + 1.2) return true; return false; }
  for (const i of near(x, z)) { const f = W.foot[i]; if (y < f.top && y > f.y - 3 && x >= f.bb[0] && x <= f.bb[1] && z >= f.bb[2] && z <= f.bb[3] && inPoly(f.p, x, z)) return true; }
  return false;
}
// repousse un cercle (p.x, p.z, rayon r) hors des bâtiments ; renvoie true en cas de contact
export function resolve(p, r, y) {
  let hit = false;
  if (W.inside && y < W.inside.y + 8 && y > W.inside.y - 5) return false; // V20 : dans une salle, seuls ses murs comptent (solidAt), pas les bâtiments en pente au-dessus
  const seen = new Set();
  for (const ox of [-r, 0, r]) for (const oz of [-r, 0, r]) for (const i of near(p.x + ox, p.z + oz)) {
    if (seen.has(i)) continue; seen.add(i);
    const f = W.foot[i];
    if (y >= f.top - 0.3 || y < f.y - 3) continue;
    if (p.x < f.bb[0] - r || p.x > f.bb[1] + r || p.z < f.bb[2] - r || p.z > f.bb[3] + r) continue;
    const inside = inPoly(f.p, p.x, p.z);
    let best = 1e9, bx = 0, bz = 0;
    for (let k = 0, j = f.p.length - 1; k < f.p.length; j = k++) {
      const [ax, az] = f.p[j], [cx, cz] = f.p[k], ex = cx - ax, ez = cz - az, l2 = ex * ex + ez * ez || 1;
      const t = clamp(((p.x - ax) * ex + (p.z - az) * ez) / l2, 0, 1), qx = ax + ex * t, qz = az + ez * t, d = Math.hypot(p.x - qx, p.z - qz);
      if (d < best) { best = d; bx = qx; bz = qz; }
    }
    if (inside || best < r) {
      let nx = p.x - bx, nz = p.z - bz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      if (inside) { nx = -nx; nz = -nz; }
      p.x = bx + nx * r; p.z = bz + nz * r; hit = true;
    }
  }
  // bord de la zone jouable (V14 : plusieurs rectangles réunis)
  const [cx, cz, out] = clampPlay(p.x, p.z, 40); if (out) { p.x = cx; p.z = cz; hit = true; }
  // V14 : le Léman (pas de baignade) : on reste sur le quai
  if (W.lakeY !== undefined && terrainH(p.x, p.z) < W.lakeY - 1) {
    let bd = 1e9, bx = p.x, bz = p.z;
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; for (let d = .5; d < 8; d += .5) { const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (terrainH(x, z) >= W.lakeY - 1) { if (d < bd) { bd = d; bx = x; bz = z; } break; } } }
    p.x = bx; p.z = bz; hit = true;
  }
  return hit;
}

// ---------------------------------------------------------------- décor : lampadaires, arbres, bancs, lac, Alpes, ville lointaine
function buildLamps() {
  const n = LAMPS.length, pole = new THREE.CylinderGeometry(0.07, 0.1, 5.2, 6).translate(0, 2.6, 0);
  const head = new THREE.BoxGeometry(0.5, 0.18, 0.5).translate(0, 5.25, 0);
  const pm = new THREE.InstancedMesh(pole, MAT.darkMetal, n), hm = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ color: 0x222, emissive: 0xffd8a0, emissiveIntensity: 2.2 }), n);
  const glow = [], o = new THREE.Object3D();
  LAMPS.forEach((l, i) => { o.position.set(l.x, l.y, l.z); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); hm.setMatrixAt(i, o.matrix); glow.push(l); });
  scene.add(pm, hm);
  // halos au sol (pas de lumières dynamiques par lampadaire, trop coûteux sur mobile)
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,200,140,.4)'); gr.addColorStop(1, 'rgba(255,210,150,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }), n);
  LAMPS.forEach((l, i) => { o.position.set(l.x, l.y + 0.12, l.z); o.updateMatrix(); pool.setMatrixAt(i, o.matrix); });
  pool.renderOrder = 3; scene.add(pool);
  W.lampMeshes = [hm, pool];
}
function buildTrees() {
  const T = [];
  const NT = Q().pr < 1 ? 900 : 1600; // V14 : carte agrandie
  for (let k = 0; k < NT * 5 && T.length < NT; k++) {
    const x = W.x0 + 20 + srand() * (W.x1 - W.x0 - 40), z = W.z0 + 20 + srand() * (W.z1 - W.z0 - 40), y = terrainH(x, z);
    if (y < W.lakeY + .5) continue;
    const s = Math.max(Math.abs(terrainH(x + 2, z) - y), Math.abs(terrainH(x, z + 2) - y));
    if (s < 0.5 && inPlay(x, z) && srand() < .8) continue;
    if (solidAt(x, z, y + 1) || nearRoad(x, z) < 3) continue;
    T.push({ x, y, z, s: 0.8 + srand() * 0.6 });
  }
  // V14 : allées de platanes le long des quais d'Ouchy et des grandes avenues de Sous-Gare (tous les 14 m, côté libre)
  const ALLEES = /^(Quai d'Ouchy|Quai de Belgique|Quai Jean-Pascal-Delamuraz|Avenue de Rhodanie|Place de la Navigation|Boulevard de Grancy|Avenue d'Ouchy|Avenue de Cour)$/;
  for (const r of W.roads) if (ALLEES.test(r.n)) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az); if (L < 1) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let t = 7; t < L; t += 14) for (const sd of [-1, 1]) {
      const x = ax + ux * t - uz * sd * (r.w / 2 + 3.2), z = az + uz * t + ux * sd * (r.w / 2 + 3.2), y = terrainH(x, z);
      if (y < W.lakeY + .5 || solidAt(x, z, y + 1) || nearRoad(x, z) < 1.2 || T.some(q => Math.abs(q.x - x) < 6 && Math.abs(q.z - z) < 6)) continue;
      T.push({ x, y, z, s: 1.15 + hash(x * 3.1 + z) * .25 });
    }
  }
  buildBoat();
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.18, .3, 4, 6).translate(0, 2, 0), MAT.wood, T.length);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.6, 1).translate(0, 5.6, 0), new THREE.MeshStandardMaterial({ color: 0x3e5a2c, roughness: .9, flatShading: true }), T.length);
  const o = new THREE.Object3D();
  T.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.scale.setScalar(t.s); o.rotation.y = t.s * 9; o.updateMatrix(); trunk.setMatrixAt(i, o.matrix); crown.setMatrixAt(i, o.matrix); crown.setColorAt(i, new THREE.Color().setHSL(.24 + t.s * .05, .35, .22 + t.s * .06)); });
  trunk.castShadow = crown.castShadow = true; scene.add(trunk, crown); W.trees = T;
}
// V14 : segments de routes rangés par cases de 32 m (la carte compte maintenant plus de 3000 tronçons)
let RSEG = null;
function roadSegGrid() {
  RSEG = new Map();
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], m = r.w / 2 + 2;
    for (let gx = Math.floor((Math.min(ax, bx) - m) / 32); gx <= Math.floor((Math.max(ax, bx) + m) / 32); gx++) for (let gz = Math.floor((Math.min(az, bz) - m) / 32); gz <= Math.floor((Math.max(az, bz) + m) / 32); gz++) {
      const k = gx + ',' + gz; if (!RSEG.has(k)) RSEG.set(k, []); RSEG.get(k).push([ax, az, bx, bz, r]);
    }
  }
}
// distance au bord de la route la plus proche (au-delà de 32 m : valeur approchée)
export function nearRoad(x, z) {
  if (!RSEG) roadSegGrid();
  let best = 1e9;
  const gx = Math.floor(x / 32), gz = Math.floor(z / 32);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const [ax, az, bx, bz, r] of RSEG.get((gx + dx) + ',' + (gz + dz)) || []) {
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
    const t = clamp(((x - ax) * ex + (z - az) * ez) / l2, 0, 1), d = Math.hypot(x - ax - ex * t, z - az - ez * t) - r.w / 2;
    if (d < best) best = d;
  }
  return best;
}

// V14 : bateau à roues à aubes amarré au port d'Ouchy (bateau générique de la Belle Époque, nom inventé)
function buildBoat() {
  let x = -495, z = 1680; for (; z < 1900; z += 2) if (terrainH(x, z) < W.lakeY - 1) break;
  if (z >= 1900) return; z += 9;
  const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: .5 }), dark = new THREE.MeshStandardMaterial({ color: 0x1f2a33, roughness: .6 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: .7 }), funnel = new THREE.MeshStandardMaterial({ color: 0xe8d8a8, roughness: .5 });
  const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
  const hull = new THREE.Shape(); hull.moveTo(-30, -4); hull.lineTo(26, -4); hull.quadraticCurveTo(34, 0, 26, 4); hull.lineTo(-30, 4); hull.lineTo(-30, -4);
  add(new THREE.ExtrudeGeometry(hull, { depth: 3.2, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 1.6, 0), dark, 0, 0, 0);
  add(new THREE.ExtrudeGeometry(hull, { depth: 1.4, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 3, 0), white, 0, 0, 0);
  add(new THREE.BoxGeometry(44, 2.6, 7), white, -3, 4.4, 0); add(new THREE.BoxGeometry(30, 2.4, 6.2), white, -6, 6.9, 0);
  add(new THREE.BoxGeometry(46, .15, 8), wood, -3, 5.75, 0);
  for (const sd of [-1, 1]) { add(new THREE.CylinderGeometry(4.2, 4.2, 2.6, 18, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2), white, 2, 3, sd * 5.2); }
  for (const fx of [-2, 6]) add(new THREE.CylinderGeometry(.9, 1, 4.5, 12), funnel, fx, 9.6, 0);
  for (let i = -26; i < 24; i += 2.2) for (const sd of [-1, 1]) add(new THREE.BoxGeometry(1.2, .9, .05), new THREE.MeshStandardMaterial({ color: 0x9ab8c8, roughness: .1, metalness: .3 }), i * .8, 4.6, sd * 3.53);
  g.position.set(x, W.lakeY - 1.2, z); g.rotation.y = 0; scene.add(g);
  W.boat = { g, y0: W.lakeY - 1.2, name: 'La Brume d’Ouchy' };
}
export let water;
function buildLakeAndHorizon() {
  // Léman (altitude 372 m) : vagues animées, reflets de Fresnel, couleur variable
  const lakeY = 372 - W.meta.H0;
  const wg = new THREE.PlaneGeometry(14000, 6000, 1, 1).rotateX(-Math.PI / 2);
  const wm = refl(new THREE.MeshStandardMaterial({ color: 0x1d3d52, roughness: .12, metalness: .1, fog: false }), .5);
  wm.onBeforeCompile = sh => {
    sh.uniforms.uT = WORLD.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP2=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;varying vec3 vWP2;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 q=vWP2.xz*.006; float w1=sin(q.x*3.+uT*.9)+sin(q.y*4.1-uT*1.1)+sin((q.x+q.y)*7.3+uT*1.7)*.5;
        float w2=cos(q.x*5.2-uT*1.3)+cos(q.y*2.7+uT*.7);
        normal=normalize(normal+vec3(w1,0.,w2)*.035);
        float fres=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.12,.18),.5+.5*sin(vWP2.x*.0007+vWP2.z*.0011));`);
  };
  water = new THREE.Mesh(wg, wm); water.position.set(0, lakeY, 3700); scene.add(water);
  // terrain lointain (pente de Lausanne vers le lac, collines au nord)
  const fg = new THREE.PlaneGeometry(9000, 9000, 90, 90).rotateX(-Math.PI / 2), fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), z = fp.getZ(i);
    let y;
    if (inBounds(x, z)) y = terrainH(x, z) - 0.5;
    else {
      const ez = clamp(z, W.z0, W.z1), ex = clamp(x, W.x0, W.x1), edge = terrainH(ex, ez);
      const south = Math.max(0, z - W.z1), north = Math.max(0, W.z0 - z);
      y = edge + (lakeY - 3 - edge) * clamp(south / 900, 0, 1) + north * 0.08 + Math.sin(x * .002) * 6 * clamp(north / 400, 0, 1);
      if (z > W.z1 - 150 || (z > 900 && x > W.x1)) y = Math.min(y, lakeY - 2);
    }
    fp.setY(i, y);
  }
  // trou au centre : le relief détaillé prend le relais (pas de recouvrement dans la vallée du Flon)
  { const ix = fg.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) { let inside = true; for (let k = 0; k < 3; k++) { if (!inBounds(fp.getX(ix[t + k]), fp.getZ(ix[t + k]), -1)) inside = false; } if (!inside) keep.push(ix[t], ix[t + 1], ix[t + 2]); }
    fg.setIndex(keep); }
  fg.computeVertexNormals();
  scene.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0x3a4a34, roughness: 1 })));
  // ville lointaine : blocs instanciés avec fenêtres éclairées
  const far = [], o = new THREE.Object3D();
  for (let k = 0; k < 3000 && far.length < 1400; k++) {
    const x = (srand() - .5) * 7000 - 1000, z = -2600 + srand() * 4200;
    if (inBounds(x, z, 30)) continue;
    if (z > 1100 && (x > W.x1 || z > W.z1)) continue; far.push({ x, z, h: 8 + srand() * 18, w: 9 + srand() * 14 });
  }
  // V14 : quartiers hors zones jouables mais dans l'emprise (Montoie, Cour, Vidy, Valency) : blocs génériques, pas de données
  for (let k = 0; k < 8000 && far.length < 2600; k++) {
    const x = W.x0 + srand() * (W.x1 - W.x0), z = W.z0 + srand() * (W.z1 - W.z0);
    if (inPlay(x, z, 175) || terrainH(x, z) < lakeY + 3 || nearRoad(x, z) < 4) continue;
    far.push({ x, z, h: 7 + srand() * 14, w: 9 + srand() * 12, inb: true });
  }
  const fb = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0xd2c8b4, roughness: .9 }), far.length);
  const fr = new THREE.InstancedMesh(new THREE.ConeGeometry(.75, .35, 4).rotateY(Math.PI / 4).translate(0, 1.17, 0), new THREE.MeshStandardMaterial({ color: 0x8a3a26, roughness: .9 }), far.length);
  const fw = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffcf8a, transparent: true, opacity: .75 }), far.length);
  const gy = (x, z) => { if (inBounds(x, z)) return terrainH(x, z); const ez = clamp(z, W.z0, W.z1), ex = clamp(x, W.x0, W.x1), edge = terrainH(ex, ez); const s = Math.max(0, z - W.z1), nn = Math.max(0, W.z0 - z); return edge + (lakeY - 3 - edge) * clamp(s / 900, 0, 1) + nn * .08; };
  far.forEach((b, i) => {
    const y = gy(b.x, b.z); o.position.set(b.x, y - 2, b.z); o.scale.set(b.w, b.h, b.w * .8); o.rotation.set(0, srand() * 3, 0); o.updateMatrix(); fb.setMatrixAt(i, o.matrix); o.scale.set(b.w, b.h * .85, b.w * .8); o.position.y = y - 2 + b.h * .15; o.updateMatrix(); fr.setMatrixAt(i, o.matrix);
    o.position.set(b.x, y + b.h * .5, b.z); o.scale.set(b.w * .8, b.h * .6, 1); o.updateMatrix(); fw.setMatrixAt(i, o.matrix);
  });
  scene.add(fb, fr, fw); W.farWin = fw;
  // Alpes sur la rive d'en face (Chablais savoyard) : silhouette lissée, neige au-dessus de la limite
  const pts = [], cols = [], N = 260;
  const ridge = i => { let h = 0; for (const [f, a, p] of [[.021, 900, 0], [.053, 420, 1.3], [.11, 180, 2.1], [.23, 70, .4]]) h += a * (0.5 + 0.5 * Math.sin(i * f * 6.283 / 2.6 + p)); return 700 + h; };
  for (let i = 0; i <= N; i++) {
    const a = -1.2 + i / N * 2.6, R = 13000, x = Math.sin(a) * R, z = Math.cos(a) * R * .5 + 3000, h = ridge(i), snow = Math.max(0, h - 1250);
    pts.push(x, lakeY, z, x, lakeY + Math.min(h, 1250), z, x, lakeY + h, z);
    cols.push(.10, .13, .18, .16, .19, .24, ...(snow > 0 ? [.82, .86, .92] : [.2, .23, .28]));
  }
  const idx = [];
  for (let i = 0; i < N; i++) { const o = i * 3; idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5); }
  const alps = new THREE.BufferGeometry();
  alps.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); alps.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); alps.setIndex(idx);
  const am = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  W.alps = new THREE.Mesh(alps, am); scene.add(W.alps);
}

export function buildWorld(progress) {
  buildCollision(); progress(0.82);
  buildTerrain();
  buildBridges();
  buildRoads(); progress(0.88);
  W.meshes = buildBuildings(); progress(0.94);
  buildLamps(); buildTrees(); buildLakeAndHorizon();
  W.carGraph = buildGraph(r => r.car);
  W.walkGraph = buildGraph(r => !r.car || r.w <= 7);
  progress(1);
}
