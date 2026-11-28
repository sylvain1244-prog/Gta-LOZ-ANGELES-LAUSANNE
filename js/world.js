// WorldEngine : TerrainEngine, BuildingGenerator, RoadEngine, ponts, collisions (partition spatiale), lac et Alpes
import { THREE, scene, Q, hash, srand, clamp, lerp } from './core.js';
import { MAT, WORLD, refl } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// binaires servis en base64 (.b64.txt), décodés ici
export function b64buf(t) { const s = atob(t.trim()); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
export const W = { meta: null, H: null, n: 0, grid: 2, ring: 400, play: 250, roads: [], foot: [], bridges: [], carGraph: null, walkGraph: null };

// ---------------------------------------------------------------- chargement des données géographiques
export async function loadGeo(progress) {
  const get = async (p, kind) => { const r = await fetch(kind === 'bin' ? p + '.b64.txt' : p); if (!r.ok) throw new Error(p + ' ' + r.status); return kind === 'bin' ? b64buf(await r.text()) : r.json(); };
  W.meta = await get('data/meta.json'); progress(0.1);
  const tb = await get('data/terrain.bin', 'bin'); progress(0.3);
  const hd = new DataView(tb);
  W.grid = hd.getFloat32(12, true); W.n = hd.getInt32(16, true);
  W.H = new Float32Array(W.n * W.n);
  const raw = new Int16Array(tb, 24, W.n * W.n);
  for (let i = 0; i < raw.length; i++) W.H[i] = raw[i] / 100;
  W.ring = (W.n - 1) * W.grid / 2; W.play = W.meta.play;
  W.bld = await get('data/buildings.bin', 'bin'); progress(0.6);
  W.foot = await get('data/footprints.json'); progress(0.7);
  W.roads = await get('data/roads.json'); progress(0.8);
}

// ---------------------------------------------------------------- relief
export function terrainH(x, z) {
  const g = W.grid, n = W.n;
  const fx = clamp((x + W.ring) / g, 0, n - 1.001), fz = clamp((z + W.ring) / g, 0, n - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, H = W.H;
  const a = H[j * n + i], b = H[j * n + i + 1], c = H[(j + 1) * n + i], d = H[(j + 1) * n + i + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
// sol réel sous un point, en tenant compte des tabliers de ponts (py = hauteur précédente)
export function groundAt(x, z, py) {
  let h = terrainH(x, z);
  for (const b of W.bridges) {
    const d = b.deckAt(x, z);
    if (d !== null && (py === undefined || py > d - 2.5)) h = Math.max(h, d);
  }
  return h;
}

function buildTerrain() {
  const n = W.n, step = Q().pr < 1 ? 2 : 1, m = Math.floor((n - 1) / step);
  const g = new THREE.PlaneGeometry(W.ring * 2, W.ring * 2, m, m); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainH(x, z)); uv.setXY(i, x, z);
  }
  g.computeVertexNormals();
  // pentes fortes et talus en herbe, le reste pavé
  const idx = g.index.array, nrm = g.attributes.normal, paved = [], green = [];
  for (let t = 0; t < idx.length; t += 3) {
    const ny = (nrm.getY(idx[t]) + nrm.getY(idx[t + 1]) + nrm.getY(idx[t + 2])) / 3;
    const x = pos.getX(idx[t]), z = pos.getZ(idx[t]);
    const out = Math.abs(x) > W.play + 60 || Math.abs(z) > W.play + 60;
    (ny < 0.86 || (out && hash(Math.floor(x / 40) * 7 + Math.floor(z / 40)) > 0.6) ? green : paved).push(idx[t], idx[t + 1], idx[t + 2]);
  }
  g.setIndex([...paved, ...green]); g.clearGroups(); g.addGroup(0, paved.length, 0); g.addGroup(paved.length, green.length, 1);
  const mesh = new THREE.Mesh(g, [MAT.sidewalk, MAT.grass]); mesh.receiveShadow = true; scene.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------- ponts (tabliers interpolés entre les culées)
const BRIDGE_NAMES = { 'Rue du Grand-Pont': 'Grand-Pont', 'Pont Charles-Bessières': 'Pont Bessières' };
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
function buildRoads() {
  const buckets = { asphalt: [], cobble: [], path: [] };
  for (const r of W.roads) {
    const kind = r.car && r.k !== 8 ? 'asphalt' : (r.k === 8 || r.k === 12 || r.k === 10 || r.k === 11 || r.k === 4) ? 'cobble' : 'path';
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
        const y = r.bridge ? (r.bridge.deckAt(x, z) ?? terrainH(ex, ez)) : Math.max(terrainH(ex, ez), terrainH(x, z) - 0.4);
        pos.push(ex, y + 0.07, ez); uv.push(s * hw, along);
      }
      if (i) { const o = (i - 1) * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    }
    buckets[kind].push({ pos, uv, idx });
    // lampadaires le long des rues
    if (r.w >= 4 && kind !== 'path') for (let t = 0; t < P.length; t += 14) {
      const i = Math.min(P.length - 1, t + (hash(t + r.p[0][0]) * 4 | 0)), a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; const s = hash(i + r.p[0][1]) < .5 ? 1 : -1;
      const x = P[i][0] - tz / tl * (hw + 0.8) * s, z = P[i][1] + tx / tl * (hw + 0.8) * s;
      if (Math.abs(x) < W.ring - 20 && Math.abs(z) < W.ring - 20 && !solidAt(x, z, terrainH(x, z) + 1)) LAMPS.push({ x, z, y: roadY(r, P[i][0], P[i][1]) });
    }
  }
  for (const k in buckets) {
    const L = buckets[k]; if (!L.length) continue;
    let off = 0; const pos = [], uv = [], idx = [];
    for (const b of L) { pos.push(...b.pos); uv.push(...b.uv); for (const i of b.idx) idx.push(i + off); off += b.pos.length / 3; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, k === 'asphalt' ? MAT.asphalt : k === 'cobble' ? MAT.cobble : MAT.path);
    m.receiveShadow = true; m.renderOrder = k === 'asphalt' ? 2 : 1; scene.add(m);
  }
  // marquages au sol (ligne centrale) sur les routes larges
  const mk = [];
  for (const r of W.roads) if (r.car && r.w >= 7 && r.k !== 8) for (let i = 0; i < r.p.length - 1; i++) {
    const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az);
    for (let t = 1.5; t < l - 1.5; t += 6) { const x = ax + (bx - ax) * t / l, z = az + (bz - az) * t / l; mk.push({ x, z, y: roadY(r, x, z) + 0.1, a: Math.atan2(bx - ax, bz - az) }); }
  }
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 3).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: .6, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -8 }), mk.length);
  const o = new THREE.Object3D();
  mk.forEach((m, i) => { o.position.set(m.x, m.y, m.z); o.rotation.set(0, m.a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  scene.add(im);
}

// graphes routiers (voitures et piétons) : extrémités fusionnées à 2,5 m près
function buildGraph(filter) {
  const nodes = [], edges = [];
  const node = (x, z) => { for (const n of nodes) if (Math.abs(n.x - x) < 2.5 && Math.abs(n.z - z) < 2.5) return n; const n = { i: nodes.length, x, z, e: [] }; nodes.push(n); return n; };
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
  const dv = new DataView(W.bld), n = dv.getInt32(0, true);
  const P = new Int16Array(W.bld, 4, n * 3), B = new Uint16Array(W.bld.slice(4 + n * 6, 4 + n * 8)), F = new Uint8Array(W.bld, 4 + n * 8, n);
  const out = { plaster: [], molasse: [], tile: [], slate: [], flat: [] };
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let t = 0; t < n; t += 3) {
    a.set(P[t * 3] / 20, P[t * 3 + 1] / 20, P[t * 3 + 2] / 20);
    b.set(P[t * 3 + 3] / 20, P[t * 3 + 4] / 20, P[t * 3 + 5] / 20);
    c.set(P[t * 3 + 6] / 20, P[t * 3 + 7] / 20, P[t * 3 + 8] / 20);
    nn.subVectors(c, b).cross(v.subVectors(a, b)).normalize();
    if (!isFinite(nn.x)) continue;
    const bid = B[t], flags = F[t], kind = flags & 3, wall = (flags >> 2) & 1, h = hash(bid + 0.37);
    let bucket;
    if (wall) bucket = kind === 1 || (h < 0.22 && a.z < 60) ? 'molasse' : 'plaster';
    else bucket = Math.abs(nn.y) > 0.96 ? 'flat' : (h < 0.68 ? 'tile' : 'slate');
    const L = out[bucket];
    // UV en mètres : murs (horizontal le long de la façade, vertical = altitude), toits (plan)
    const tx = -nn.z, tz = nn.x, tl = Math.hypot(tx, tz) || 1;
    const col = new THREE.Color(FACADE[(h * FACADE.length) | 0]);
    for (const p of [c, b, a]) {
      const gy = terrainH(p.x, p.z);
      L.push(p.x, p.y, p.z, wall ? (p.x * tx + p.z * tz) / tl : p.x, wall ? p.y : p.z, col.r, col.g, col.b, gy, h, kind === 1 ? 1 : 0);
    }
  }
  const meshes = [];
  for (const k in out) {
    const L = out[k], cnt = L.length / 11; if (!cnt) continue;
    const pos = new Float32Array(cnt * 3), uv = new Float32Array(cnt * 2), col = new Float32Array(cnt * 3), wb = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) { const o = i * 11; pos.set(L.slice(o, o + 3), i * 3); uv.set(L.slice(o + 3, o + 5), i * 2); col.set(L.slice(o + 5, o + 8), i * 3); wb.set(L.slice(o + 8, o + 11), i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('wb', new THREE.BufferAttribute(wb, 3));
    g.computeVertexNormals();
    const mat = { plaster: MAT.plaster, molasse: MAT.molasse, tile: MAT.rooftile, slate: MAT.slate, flat: MAT.flatroof }[k];
    if (k === 'plaster' || k === 'molasse') windows(mat);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; scene.add(m); meshes.push(m);
  }
  return meshes;
}
// fenêtres procédurales sur les façades (vitres le jour, lumières au hasard la nuit)
function windows(m) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    prev(sh);
    sh.uniforms.uNight = WORLD.night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 wb;varying vec3 vWB;varying vec2 vUv2;varying float vY;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvWB=wb;vUv2=uv;vY=position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;varying vec3 vWB;varying vec2 vUv2;varying float vY;float wH(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float hgt=vY-vWB.x; float fl=floor(hgt/3.1); float cu=floor(vUv2.x/2.7);
        vec2 cell=vec2(fract(vUv2.x/2.7),fract(hgt/3.1));
        float shop=step(fl,0.5);
        vec2 wsz=mix(vec2(.46,.5),vec2(.8,.72),shop);
        vec2 wc=mix(vec2(.5,.55),vec2(.5,.45),shop);
        float win=step(abs(cell.x-wc.x),wsz.x*.5)*step(abs(cell.y-wc.y),wsz.y*.5)*step(.6,hgt)*(1.-vWB.z);
        float fr=win*(1.-step(abs(cell.x-wc.x),wsz.x*.5-.04)*step(abs(cell.y-wc.y),wsz.y*.5-.04));
        float lit=step(mix(.58,.35,shop),wH(vec2(cu+vWB.y*91.,fl+vWB.y*13.)));
        vec3 glass=mix(mix(vec3(.2,.25,.3),vec3(.32,.38,.44),wH(vec2(cu,fl))),vec3(.04,.05,.07),uNight);
        diffuseColor.rgb=mix(diffuseColor.rgb,glass,win*(1.-fr*.7));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 warm=mix(vec3(1.,.72,.42),vec3(.85,.9,1.),step(.8,wH(vec2(fl,cu+3.))));
        totalEmissiveRadiance+=warm*win*(1.-fr)*lit*uNight*mix(.75,1.3,shop);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.12,win*(1.-fr));`);
  };
  const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + 'win';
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
  for (const i of near(x, z)) { const f = W.foot[i]; if (y < f.top && y > f.y - 3 && x >= f.bb[0] && x <= f.bb[1] && z >= f.bb[2] && z <= f.bb[3] && inPoly(f.p, x, z)) return true; }
  return false;
}
// repousse un cercle (p.x, p.z, rayon r) hors des bâtiments ; renvoie true en cas de contact
export function resolve(p, r, y) {
  let hit = false;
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
  // bord de la zone jouable
  const lim = W.play + 40;
  if (Math.abs(p.x) > lim) { p.x = Math.sign(p.x) * lim; hit = true; }
  if (Math.abs(p.z) > lim) { p.z = Math.sign(p.z) * lim; hit = true; }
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
  for (let k = 0; k < 900 && T.length < 260; k++) {
    const x = (srand() - .5) * 2 * (W.ring - 20), z = (srand() - .5) * 2 * (W.ring - 20), y = terrainH(x, z);
    const s = Math.max(Math.abs(terrainH(x + 2, z) - y), Math.abs(terrainH(x, z + 2) - y));
    if (s < 0.5 && Math.abs(x) < W.play && Math.abs(z) < W.play && srand() < .8) continue;
    if (solidAt(x, z, y + 1) || nearRoad(x, z) < 3) continue;
    T.push({ x, y, z, s: 0.8 + srand() * 0.6 });
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.18, .3, 4, 6).translate(0, 2, 0), MAT.wood, T.length);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.6, 1).translate(0, 5.6, 0), new THREE.MeshStandardMaterial({ color: 0x3e5a2c, roughness: .9, flatShading: true }), T.length);
  const o = new THREE.Object3D();
  T.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.scale.setScalar(t.s); o.rotation.y = t.s * 9; o.updateMatrix(); trunk.setMatrixAt(i, o.matrix); crown.setMatrixAt(i, o.matrix); crown.setColorAt(i, new THREE.Color().setHSL(.24 + t.s * .05, .35, .22 + t.s * .06)); });
  trunk.castShadow = crown.castShadow = true; scene.add(trunk, crown);
}
export function nearRoad(x, z) {
  let best = 1e9;
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
    const t = clamp(((x - ax) * ex + (z - az) * ez) / l2, 0, 1), d = Math.hypot(x - ax - ex * t, z - az - ez * t) - r.w / 2;
    if (d < best) best = d;
  }
  return best;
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
    if (Math.abs(x) <= W.ring && Math.abs(z) <= W.ring) y = terrainH(x, z) - 0.5;
    else {
      const ez = clamp(z, -W.ring, W.ring), ex = clamp(x, -W.ring, W.ring), edge = terrainH(ex, ez);
      const south = Math.max(0, z - W.ring), north = Math.max(0, -z - W.ring);
      y = edge + (lakeY - 3 - edge) * clamp(south / 900, 0, 1) + north * 0.08 + Math.sin(x * .002) * 6 * clamp(north / 400, 0, 1);
      if (z > 900) y = Math.min(y, lakeY - 2);
    }
    fp.setY(i, y);
  }
  // trou au centre : le relief détaillé prend le relais (pas de recouvrement dans la vallée du Flon)
  { const ix = fg.index.array, keep = [], R = W.ring - 1;
    for (let t = 0; t < ix.length; t += 3) { let inside = true; for (let k = 0; k < 3; k++) { if (Math.abs(fp.getX(ix[t + k])) > R || Math.abs(fp.getZ(ix[t + k])) > R) inside = false; } if (!inside) keep.push(ix[t], ix[t + 1], ix[t + 2]); }
    fg.setIndex(keep); }
  fg.computeVertexNormals();
  scene.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0x3a4a34, roughness: 1 })));
  // ville lointaine : blocs instanciés avec fenêtres éclairées
  const far = [], o = new THREE.Object3D();
  for (let k = 0; k < 3000 && far.length < 1400; k++) {
    const x = (srand() - .5) * 5000, z = -2400 + srand() * 3400;
    if (Math.abs(x) < W.ring + 30 && Math.abs(z) < W.ring + 30) continue;
    if (z > 1100) continue; far.push({ x, z, h: 8 + srand() * 18, w: 9 + srand() * 14 });
  }
  const fb = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0xd2c8b4, roughness: .9 }), far.length);
  const fr = new THREE.InstancedMesh(new THREE.ConeGeometry(.75, .35, 4).rotateY(Math.PI / 4).translate(0, 1.17, 0), new THREE.MeshStandardMaterial({ color: 0x8a3a26, roughness: .9 }), far.length);
  const fw = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffcf8a, transparent: true, opacity: .75 }), far.length);
  const gy = (x, z) => { const ez = clamp(z, -W.ring, W.ring), ex = clamp(x, -W.ring, W.ring), edge = terrainH(ex, ez); const s = Math.max(0, z - W.ring), nn = Math.max(0, -z - W.ring); return edge + (lakeY - 3 - edge) * clamp(s / 900, 0, 1) + nn * .08; };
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

// EP03 : mobilier procédural, placé hors chaussées et bâtiments.
function buildUrbanDetails() {
  const limit = Q().pr < 1 ? 45 : 95;
  const spots = [], occupied = [];
  for (const r of W.roads) {
    if (!r.car || r.w < 5 || r.bridge || spots.length >= limit) continue;
    for (let i = 1; i < r.p.length && spots.length < limit; i++) {
      const [ax,az] = r.p[i-1], [bx,bz] = r.p[i], dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);
      if (L < 8) continue;
      for (const side of [-1,1]) {
        const x=(ax+bx)/2-dz/L*(r.w/2+2.1)*side, z=(az+bz)/2+dx/L*(r.w/2+2.1)*side;
        if (Math.abs(x)>W.play || Math.abs(z)>W.play || occupied.some(p=>Math.hypot(p.x-x,p.z-z)<14)) continue;
        const y=terrainH(x,z), a=Math.atan2(dx,dz);
        let safe=true;
        for(const u of [-.85,0,.85]) for(const v of [-.5,0,.5]) {
          const xx=x+Math.sin(a)*u+Math.cos(a)*v, zz=z+Math.cos(a)*u-Math.sin(a)*v;
          if(nearRoad(xx,zz)<.65 || solidAt(xx,zz,y+.5) || Math.abs(terrainH(xx,zz)-y)>.22) safe=false;
        }
        if(!safe) continue;
        const p={x,y,z,a}; spots.push(p); occupied.push(p); break;
      }
    }
  }
  const metal=new THREE.MeshStandardMaterial({color:0x303b40,roughness:.65,metalness:.55});
  const wood=new THREE.MeshStandardMaterial({color:0x805332,roughness:.85});
  const concrete=new THREE.MeshStandardMaterial({color:0x88847c,roughness:.95});
  const leaves=new THREE.MeshStandardMaterial({color:0x476b37,roughness:1});
  const batches=new Map(), o=new THREE.Object3D();
  function part(key,geo,mat,p,u,h,v){
    if(!batches.has(key)) batches.set(key,{geo:geo(),mat,matrices:[]});
    o.position.set(p.x+Math.sin(p.a)*u+Math.cos(p.a)*v,p.y+h,p.z+Math.cos(p.a)*u-Math.sin(p.a)*v);
    o.rotation.set(0,p.a,0); o.updateMatrix(); batches.get(key).matrices.push(o.matrix.clone());
  }
  const box=(x,y,z)=>()=>new THREE.BoxGeometry(x,y,z);
  spots.forEach((p,i)=>{
    if(i%3===0){
      for(const u of [-.6,.6]) part('leg',box(.36,.42,.09),metal,p,u,.21,0);
      part('seat',box(.48,.09,1.65),wood,p,0,.46,0);
      part('back',box(.08,.32,1.65),wood,p,0,.76,-.23);
      for(const u of [-.6,.6]) part('backSupport',box(.07,.45,.07),metal,p,u,.65,-.23);
    } else if(i%3===1){
      part('planter',box(.85,.52,.85),concrete,p,0,.26,0);
      part('shrub',()=>new THREE.IcosahedronGeometry(.48,1),leaves,p,0,.78,0);
    } else {
      part('bin',()=>new THREE.CylinderGeometry(.25,.23,.75,10),metal,p,0,.375,0);
      part('lid',()=>new THREE.CylinderGeometry(.28,.28,.08,10),metal,p,0,.78,0);
    }
  });
  for(const {geo,mat,matrices} of batches.values()){
    const mesh=new THREE.InstancedMesh(geo,mat,matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m)); mesh.receiveShadow=true; mesh.castShadow=Q().shadows; mesh.computeBoundingSphere(); scene.add(mesh);
  }
  W.urbanCount=spots.length;
}

export function buildWorld(progress) {
  buildCollision(); progress(0.82);
  buildTerrain();
  buildBridges();
  buildRoads(); progress(0.88);
  W.meshes = buildBuildings(); progress(0.94);
  buildLamps(); buildTrees(); buildUrbanDetails(); buildLakeAndHorizon();
  W.carGraph = buildGraph(r => r.car);
  W.walkGraph = buildGraph(r => !r.car || r.w <= 7);
  progress(1);
}
