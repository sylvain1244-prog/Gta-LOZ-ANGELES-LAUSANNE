// v64 : modèles 3D Grab3D (grab3d.com, licence CC0) envoyés par Toledo le 13 déc., placés « intelligemment » dans les villes.
//  Bâtiments : immeuble à balcons, maisons en rangée, maison moderne, maison de verre, café, grand magasin, banque.
//   - Riviera (Vevey, Montreux, Villeneuve) et quartier de la gare de Lausanne : ils REMPLACENT quelques bâtiments
//     ordinaires du registre (sans nom, sans commerce, loin des repères, de la famille et des lieux de l'histoire),
//     à la place exacte de leur emprise, façade tournée vers la rue. Les repères (gare, églises, château, quais) restent intacts.
//   - Lausanne (centre) : les îlots y sont des volumes swisstopo d'un seul tenant (Flon, Cité, Saint-François…) ; on ne les
//     découpe pas, les modèles vont sur les terrains libres, comme les immeubles de la v60.
//  Rue : barrières rouges et blanches (fins d'impasse, petits chantiers sur trottoir), arceaux à vélos près des gares et places.
//  Montreux : la grande scène de concert sur les quais. Villeneuve : la cabane (capite) dans les vignes. Blécherette : l'aérogare.
// Fichiers : assets/grab3d/NOM.glb.b64.txt (textures 512 px, géométrie meshopt), chargés à l'approche.
import { THREE, scene, QKEY, hash } from './core.js';
import { WORLD } from './materials.js';
import { W, terrainH, solidAt, addFoot, groundAt } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildSignalisationCH } from './signal-ch.js';
import { zoneMaker } from './batiments60.js';
import { CITY_STREET } from './lausanne-streets.js';
import { parkAt } from './parcs.js';

// dimensions des modèles (m) : w = façade (axe X local), d = profondeur (axe Z, façade côté +Z), h = hauteur
export const G3_TYPES = {
  immeuble: { file: 'apartment-building', w: 15.56, d: 13.83, h: 18.3, nom: 'Immeuble à balcons' },
  rangee: { file: 'row-houses', w: 18.7, d: 12.13, h: 10.35, nom: 'Maisons en rangée' },
  moderne: { file: 'modern-house', w: 14.9, d: 9.97, h: 7.8, nom: 'Maison moderne' },
  verre: { file: 'glass-house', w: 11.95, d: 9.48, h: 4.83, nom: 'Maison de verre' },
  cafe: { file: 'cafe-building', w: 12, d: 13.38, h: 10.84, nom: 'Café' },
  magasin: { file: 'department-store', w: 24.02, d: 25.23, h: 27.15, nom: 'Grand magasin' },
  banque: { file: 'bank', w: 16.9, d: 16.97, h: 11.2, nom: 'Banque' },
};
export const G3 = { loaded: {}, lausanne: [], cities: {}, glass: [], errors: [] };
if (typeof window !== 'undefined') window.__G3 = G3;

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const files = {};
export function loadG3(name) {
  return files[name] ??= (async () => {
    const res = await fetch('assets/grab3d/' + name + '.glb.b64.txt'); if (!res.ok) throw new Error(name + ' HTTP ' + res.status);
    const raw = atob((await res.text()).trim()), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const gl = await loader.parseAsync(b.buffer, 'assets/grab3d/');
    gl.scene.traverse(o => { if (!o.isMesh) return; o.castShadow = QKEY !== 'low'; o.receiveShadow = true; const m = o.material; if (!m) return;
      m.envMapIntensity = .8;
      // vitres : reflet léger le jour, lumière chaude la nuit
      if (/glass|window/i.test(m.name) && !m.userData.g3) { m.userData.g3 = 1; m.emissive = new THREE.Color(0xffc27a); m.emissiveIntensity = 0; m.roughness = Math.min(m.roughness ?? .2, .2); G3.glass.push(m); }
      if (m.transparent && m.opacity > .95) m.transparent = false; });
    G3.loaded[name] = 1;
    return gl.scene;
  })().catch(e => { console.warn('grab3d', name, e); G3.errors.push(name + ': ' + e.message); delete files[name]; throw e; });
}
// copie posée : base du modèle à y, centre en (x, z), rotation ry, échelles
function placeModel(root, o) {
  const m = root.clone(true); m.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1); m.rotation.set(0, o.ry || 0, 0); m.position.set(o.x, 0, o.z); m.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(m); m.position.y = o.y - b.min.y; m.updateMatrixWorld(true);
  m.traverse(c => { c.matrixAutoUpdate = false; c.updateMatrix(); }); m.name = 'grab3d ' + (o.type || o.file);
  return m;
}
// modèle → géométries fusionnées par matériau, pour l'instanciation (barrières, arceaux)
function flatGeo(src) {
  const g = new THREE.BufferGeometry();
  for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = src.getAttribute(n); if (!a) continue; const f = new Float32Array(a.count * k);
    for (let i = 0; i < a.count; i++) { f[i * k] = a.getX(i); f[i * k + 1] = a.getY(i); if (k > 2) f[i * k + 2] = a.getZ(i); } g.setAttribute(n, new THREE.BufferAttribute(f, k)); }
  if (src.index) g.setIndex(Array.from(src.index.array)); return g;
}
async function instanced(name, list, parent, shadow = false) {
  if (!list.length) return null; const root = await loadG3(name); root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), off = new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  const byMat = new Map(); root.traverse(o => { if (!o.isMesh) return; const g = flatGeo(o.geometry); g.applyMatrix4(o.matrixWorld.clone().premultiply(off)); (byMat.get(o.material) || byMat.set(o.material, []).get(o.material)).push(g); });
  const grp = new THREE.Group(); grp.name = 'grab3d ' + name; const d = new THREE.Object3D();
  for (const [mat, gs] of byMat) { const geo = gs.length > 1 ? mergeGeometries(gs) : gs[0], im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((l, i) => { d.position.set(l.x, l.y, l.z); d.rotation.set(0, l.a || 0, 0); d.scale.setScalar(l.s || 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.castShadow = shadow && QKEY !== 'low'; im.receiveShadow = true; im.computeBoundingSphere(); grp.add(im); }
  parent.add(grp); return grp;
}

// ------------------------------------------------------------------ géométrie des emprises
const inPolyF = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const areaOf = p => { let a = 0; for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length]; a += x0 * z1 - x1 * z0; } return Math.abs(a) / 2; };
// rectangle d'aire minimale (un côté sur une arête)
function obb(p) {
  let best = null;
  for (let i = 0; i < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az); if (L < .3) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of p) { const u = x * ux + z * uz, v = -x * uz + z * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) { const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2; best = { A, ux, uz, su: u1 - u0, sv: v1 - v0, cx: uc * ux - vc * uz, cz: uc * uz + vc * ux }; } }
  return best;
}
// choisit modèle + rotation (façade vers la rue) + échelles pour une emprise rectangulaire
function fitFoot(o, toRoad, h0, allowed, count, caps) {
  let best = null;
  for (const t of allowed) { if ((count[t] || 0) >= (caps[t] ?? 1)) continue; const T = G3_TYPES[t];
    for (let k = 0; k < 4; k++) {
      const ry = Math.atan2(o.ux, o.uz) + k * Math.PI / 2, fx = Math.sin(ry), fz = Math.cos(ry), dot = fx * toRoad[0] + fz * toRoad[1];
      if (dot < .35) continue;
      const along = (k % 2 === 0) ? o.sv : o.su, deep = (k % 2 === 0) ? o.su : o.sv; // axe X local ⟂ façade
      const sx = along / T.w, sz = deep / T.d; if (sx < .78 || sx > 1.32 || sz < .75 || sz > 1.35 || Math.max(sx / sz, sz / sx) > 1.25) continue;
      const sy = (sx + sz) / 2, sc = Math.abs(Math.log(sx)) + Math.abs(Math.log(sz)) + .55 * Math.abs(Math.log(T.h * sy / Math.max(3, h0))) + (1 - dot) * .6 + hash(o.cx * .13 + o.cz * .7 + k + t.length) * .12;
      if (!best || sc < best.sc) best = { sc, type: t, ry, sx, sy, sz }; } }
  return best;
}
const LM_FAMILLE = ['carroz13', 'arvel18', 'tours_bleues'];

// Riviera et quartier de la gare : bâtiments du registre remplacés. Renvoie la liste et les bâtiments restants.
export function planG3Replace(sc, D, { Y, hz }) {
  const id = sc.id, CAP = { vevey: 6, montreux: 5, villeneuve: 5, cff: 2 }[id] ?? 0;
  const out = { list: [], keep: D.buildings || [], solids: [] }; if (!CAP || !D.buildings) return out;
  const L = D.landmarks || {}, pts = [], fam = [];
  for (const k in L) { const v = L[k]; const add = q => { if (Array.isArray(q) && Number.isFinite(q[0])) (LM_FAMILLE.includes(k) ? fam : pts).push(q); }; if (Array.isArray(v) && Array.isArray(v[0])) v.forEach(add); else add(v); }
  for (const s of D.stations || []) if (Number.isFinite(s.x)) pts.push([s.x, s.z]);
  const gare = L.gare || L.place_gare || [0, 0];
  const roads = (D.roads || []).filter(r => r.p && r.p.length > 1 && !/foot|path|steps|cycle/.test(r.k || ''));
  const toRoad = (x, z) => { let bd = 30, bq = null; for (const r of roads) for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)), qx = ax + ex * t, qz = az + ez * t, d = Math.hypot(qx - x, qz - z) - (r.w || 5) / 2; if (d < bd) { bd = d; bq = [qx, qz]; } }
    if (!bq) return null; const l = Math.hypot(bq[0] - x, bq[1] - z) || 1; return { d: bd, v: [(bq[0] - x) / l, (bq[1] - z) / l] }; };
  const cands = [];
  D.buildings.forEach((b, i) => {
    if (!b.p || b.p.length < 4 || b.name || (b.shops && b.shops.length) || b.approx) return;
    if (!/^(apartments|residential|house|detached|semidetached_house|terrace|building|retail|office|commercial)$/.test(b.kind || 'building')) return;
    let p = b.p; if (p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p = p.slice(0, -1);
    const o = obb(p); if (!o || areaOf(p) / o.A < .82) return;
    if (pts.some(q => Math.hypot(q[0] - o.cx, q[1] - o.cz) < 45) || fam.some(q => Math.hypot(q[0] - o.cx, q[1] - o.cz) < 130)) return;
    const hs = [[o.cx, o.cz], ...p].map(([x, z]) => hz(x, z)); if (Math.max(...hs) - Math.min(...hs) > 1.6 || Math.min(...hs) < .4) return;
    const tr = toRoad(o.cx, o.cz); if (!tr || tr.d > Math.max(o.su, o.sv) * .5 + 9) return;
    cands.push({ i, b, p, o, tr, base: Math.min(...hs), dg: Math.hypot(o.cx - gare[0], o.cz - gare[1]) });
  });
  cands.sort((a, b) => a.dg - b.dg);
  const caps = { immeuble: 2, rangee: 2, moderne: 1, verre: 1, cafe: 1, banque: 1, magasin: 1 }, count = {}, used = new Set();
  for (const c of cands) {
    if (out.list.length >= CAP) break; if (c.dg > 650) break;
    if (out.list.some(q => Math.hypot(q.x - c.o.cx, q.z - c.o.cz) < 60)) continue;
    const lv = c.b.levels || Math.round((c.b.h || 9) / 3), shopSt = /retail|office|commercial/.test(c.b.kind || '');
    const allowed = shopSt ? ['magasin', 'banque', 'cafe'] : lv >= 4 ? ['immeuble', 'cafe', 'banque'] : lv >= 2 ? ['rangee', 'cafe', 'moderne', 'immeuble'] : ['moderne', 'verre', 'rangee'];
    const f = fitFoot(c.o, c.tr.v, c.b.h || lv * 3, allowed, count, caps); if (!f) continue;
    count[f.type] = (count[f.type] || 0) + 1; used.add(c.i);
    const T = G3_TYPES[f.type], y = Y + c.base - .06, hx = T.w * f.sx / 2, hd = T.d * f.sz / 2, cs = Math.cos(f.ry), sn = Math.sin(f.ry);
    const corners = [[-hx, -hd], [hx, -hd], [hx, hd], [-hx, hd]].map(([u, v]) => [c.o.cx + u * cs + v * sn, c.o.cz - u * sn + v * cs]);
    const bb = [Math.min(...corners.map(q => q[0])), Math.max(...corners.map(q => q[0])), Math.min(...corners.map(q => q[1])), Math.max(...corners.map(q => q[1]))];
    out.solids.push({ poly: corners, bb, y0: y - .3, top: y + T.h * f.sy, g3: f.type });
    out.list.push({ type: f.type, file: T.file, x: c.o.cx, z: c.o.cz, y, ry: f.ry, sx: f.sx, sy: f.sy, sz: f.sz, addr: c.b.addr || '', was: c.b.kind });
  }
  out.keep = D.buildings.filter((b, i) => !used.has(i));
  G3.cities[id] = { list: out.list, cands: cands.length };
  return out;
}
export function addG3Replaced(g, list) {
  for (const o of list) loadG3(o.file).then(root => { const m = placeModel(root, o); g.add(m); o.mesh = m; }).catch(() => {});
}

// ------------------------------------------------------------------ mobilier Grab3D commun (barrières, arceaux) + signalisation
function streetKit(parent, ctx, sig) {
  const { floor, clear, onRoad, roads, anchors = [], solidsPush } = ctx, bar = [], rack = [];
  // fin d'impasse : barrières rouges et blanches en travers, au bout de la chaussée
  for (const e of sig.deadEnds) { const n = Math.max(1, Math.min(4, Math.round(e.w / 2.1))), px = -e.dz, pz = e.dx, a = Math.atan2(px, pz) + Math.PI / 2;
    for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * 2.05, x = e.x + px * u - e.dx * .4, z = e.z + pz * u - e.dz * .4, y = floor(x, z); if (y == null) continue; bar.push({ x, y, z, a: Math.atan2(px, pz) - Math.PI / 2 }); solidsPush?.(x, z, y); } }
  // deux petits chantiers sur trottoir (barrières en U autour d'une tranchée)
  let ch = 0;
  for (const r of roads) { if (ch >= 2) break; if (!(r.car ?? !/foot|path|step|pedestrian|cycle/.test(r.k || '')) || (r.w || 5) < 6 || r.bridge) continue;
    for (let i = 1; i < r.p.length && ch < 2; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az); if (L < 14 || hash(ax * 1.3 + bz * .7) > .25) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx, hw = (r.w || 5) / 2, cx = (ax + bx) / 2, cz = (az + bz) / 2;
      for (const s of [1, -1]) { const ox = cx + nx * s * (hw + 1.6), oz = cz + nz * s * (hw + 1.6);
        const pts = [[0, 0], [-1.1, 0], [1.1, 0], [0, .9], [-1.1, .9], [1.1, .9]].map(([u, v]) => [ox + dx * u + nx * s * v, oz + dz * u + nz * s * v]);
        if (!pts.every(([x, z]) => floor(x, z) != null && !onRoad(x, z) && clear(x, z, .3))) continue;
        const y = floor(ox, oz), aR = Math.atan2(dx, dz) + Math.PI / 2, aS = Math.atan2(dx, dz);
        bar.push({ x: ox - nx * s * .25, y, z: oz - nz * s * .25, a: aR }, { x: ox + dx * 1.15 + nx * s * .55, y: floor(ox + dx * 1.15, oz + dz * 1.15) ?? y, z: oz + dz * 1.15 + nz * s * .55, a: aS }, { x: ox - dx * 1.15 + nx * s * .55, y: floor(ox - dx * 1.15, oz - dz * 1.15) ?? y, z: oz - dz * 1.15 + nz * s * .55, a: aS });
        // tranchée : plaque d'acier sombre posée au sol
        const pl = new THREE.Mesh(new THREE.BoxGeometry(1.6, .04, .8), new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: .55, metalness: .6 })); pl.position.set(ox + nx * s * .45, y + .03, oz + nz * s * .45); pl.rotation.y = aR; pl.receiveShadow = true; parent.add(pl);
        solidsPush?.(ox + nx * s * .4, oz + nz * s * .4, y, 1.3); ch++; break; } } }
  // arceaux à vélos près des gares, places et débarcadères
  for (const q of anchors.slice(0, 4)) { let done = false;
    for (let rr = 6; rr < 26 && !done; rr += 2) for (let t = 0; t < 6.28 && !done; t += .52) { const x = q[0] + Math.cos(t) * rr, z = q[1] + Math.sin(t) * rr, a = t;
      const ux = Math.cos(a), uz = -Math.sin(a); // axe long des arceaux : deux supports bout à bout
      const pos = [-1.35, 1.35].map(k => [x + ux * k, z + uz * k]);
      if (!pos.every(([px, pz]) => floor(px, pz) != null && !onRoad(px, pz) && clear(px, pz, .5))) continue;
      for (const [px, pz] of pos) rack.push({ x: px, y: floor(px, pz), z: pz, a }); done = true; } }
  instanced('road-barrier', bar, parent).catch(() => {});
  instanced('bike-rack', rack, parent).catch(() => {});
  return { barriers: bar.length, racks: rack.length };
}

const NICE = { gare: 'Gare', place_gare: 'Gare CFF', debarcadere: 'Débarcadère', marche: 'Place du Marché', grand_place: 'Grand-Place', quai: 'Quais', quais: 'Quais', st_martin: 'Saint-Martin', hotel_de_ville: 'Hôtel de Ville', college: 'Collège', ecole: 'École', eglise: 'Église', eglise_st_vincent: 'Saint-Vincent', chatelard: 'Le Châtelard', port: 'Port', chillon: 'Château de Chillon', vignes: 'Vignes', petit_chene: 'Petit-Chêne', m2_gare: 'Métro m2', cimetiere: 'Cimetière', grand_rue: 'Grand-Rue', rue_du_marche: 'Rue du Marché' };
// Riviera / quartier de la gare : signalisation + barrières + arceaux + pièces spéciales
export function g3CityExtras(sc, D, ctx) {
  const { g, Y, hz, hAt, free, onRoad: onRoadCity, solids } = ctx, L = D.landmarks || {};
  const floor = (x, z) => (hAt(x, z) ?? 0) > .3 ? Y + hz(x, z) : null;
  const props = () => solids.filter(o => !o.poly);
  const clear = (x, z, d) => [[0, 0], [-d, 0], [d, 0], [0, -d], [0, d]].every(([a, b]) => free(x + a, z + b)) && !props().some(o => o.r ? Math.hypot(o.x - x, o.z - z) < o.r + d : Math.abs(o.x - x) < o.hw + d && Math.abs(o.z - z) < o.hd + d);
  const lm = {}; for (const k in NICE) { const q = L[k]; if (Array.isArray(q) && Number.isFinite(q[0]) && !Object.values(lm).some(v => Math.hypot(v[0] - q[0], v[1] - q[1]) < 60)) lm[NICE[k]] = q; }
  const center = L.gare || L.place_gare || [0, 0];
  const avoid = (sc.signals?.poles || []).map(p => [p.x, p.z]);
  const res = { id: sc.id };
  try {
    const sig = buildSignalisationCH(THREE, g, { roads: D.roads, floor, clear, merge: mergeGeometries, landmarks: lm, center, radius: 650, avoid,
      max: sc.id === 'cff' ? { rues: 14, dir: 3, rando: 2, impasse: 2, pieton: 3, cedez: 4, zone30: 2 } : {} });
    res.sig = sig.stats; res.posts = sig.placed; res.dead = sig.deadEnds;
    const onRoad = (x, z) => sig.onRoad(x, z) || (onRoadCity ? onRoadCity(x, z) : false);
    const anchors = [L.gare || L.place_gare, L.debarcadere, L.marche || L.grand_place, L.port].filter(q => Array.isArray(q) && Number.isFinite(q[0]));
    res.kit = streetKit(g, { floor, clear, onRoad, roads: D.roads || [], anchors, solidsPush: (x, z, y, r = .55) => solids.push({ x, z, r, y0: y - 1, top: y + 1.1 }) }, sig);
    // Montreux : grande scène de concert sur les quais (près du marché couvert), face à la place
    if (sc.id === 'montreux') res.scene = special(g, solids, { file: 'concert-stage', near: L.marche || L.quais?.[0], s: 1.8, w: 7.2, d: 5.75, h: 4.3, floor, clear, onRoad, faceTo: L.marche, rmin: 14, rmax: 70 });
    // Villeneuve : capite (cabane) dans les vignes, loin des maisons de la famille
    if (sc.id === 'villeneuve' && Array.isArray(L.vignes)) res.cabane = special(g, solids, { file: 'mountain-hut', near: L.vignes, s: 1, w: 13.8, d: 12.2, h: 7.1, floor, clear, onRoad, faceTo: L.gare, rmin: 0, rmax: 80, flat: 1.4, avoid: ['carroz13', 'arvel18', 'tours_bleues'].map(k => L[k]).filter(q => Array.isArray(q) && Number.isFinite(q[0])) });
  } catch (e) { console.warn('grab3d ville', sc.id, e); res.err = String(e); }
  G3.cities[sc.id] = Object.assign(G3.cities[sc.id] || {}, res);
  return res;
}
function special(g, solids, o) {
  if (!o.near || !Number.isFinite(o.near[0])) return null; const hw = o.w * o.s / 2 + .6, hd = o.d * o.s / 2 + .6;
  for (let r = o.rmin; r <= o.rmax; r += 3) for (let t = 0; t < 6.28; t += .4) { const x = o.near[0] + Math.cos(t) * r, z = o.near[1] + Math.sin(t) * r;
    if (o.avoid?.some(q => Math.hypot(q[0] - x, q[1] - z) < 130)) continue;
    const f = o.faceTo && Math.hypot(o.faceTo[0] - x, o.faceTo[1] - z) > 3 ? o.faceTo : [x, z + 10], ry = Math.atan2(f[0] - x, f[1] - z), cs = Math.cos(ry), sn = Math.sin(ry);
    const pts = []; for (let u = -hw; u <= hw; u += 2) for (let v = -hd; v <= hd; v += 2) pts.push([x + u * cs + v * sn, z - u * sn + v * cs]);
    const ys = pts.map(([a, b]) => o.floor(a, b)); if (ys.some(y => y == null)) continue;
    if (Math.max(...ys) - Math.min(...ys) > (o.flat ?? .9)) continue;
    if (!pts.every(([a, b]) => !o.onRoad(a, b) && o.clear(a, b, .2))) continue;
    const y = Math.min(...ys) - .03, place = { file: o.file, x, z, y, ry, sx: o.s, sy: o.s, sz: o.s };
    loadG3(o.file).then(root => { const m = placeModel(root, place); g.add(m); place.mesh = m; }).catch(() => {});
    const corners = [[-hw + .6, -hd + .6], [hw - .6, -hd + .6], [hw - .6, hd - .6], [-hw + .6, hd - .6]].map(([u, v]) => [x + u * cs + v * sn, z - u * sn + v * cs]);
    solids.push({ poly: corners, bb: [Math.min(...corners.map(q => q[0])), Math.max(...corners.map(q => q[0])), Math.min(...corners.map(q => q[1])), Math.max(...corners.map(q => q[1]))], y0: y - .3, top: y + o.h * o.s, g3: o.file });
    return { x: Math.round(x), z: Math.round(z) }; }
  return null;
}

// ------------------------------------------------------------------ Lausanne (carte principale)
// repères (centres des rues et places du jeu) pour les indicateurs de direction et les chemins pédestres
const LAUSANNE_LM = { 'Gare CFF': [-175, 470], 'Ouchy': [-60, 1250], 'Cathédrale': [228, -100], 'Riponne': [-11, -188], 'Flon': [-193, 113], 'Saint-François': [49, 243], 'Palud': [38, -3], 'Montbenon': [-262, 228], 'Bel-Air': [-250, 0] };
function lausanneRoadIndex() {
  const C = 4, S = new Map();
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 2));
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, key = Math.floor(x / C) * 7919 + Math.floor(z / C); let a = S.get(key); if (!a) S.set(key, a = []); a.push([x, z, r.w / 2, r]); } }
  return (x, z, R) => { let best = null, bd = 1e9; for (let i = Math.floor((x - R) / C); i <= Math.floor((x + R) / C); i++) for (let j = Math.floor((z - R) / C); j <= Math.floor((z + R) / C); j++) { const a = S.get(i * 7919 + j); if (a) for (const e of a) { const d = Math.hypot(e[0] - x, e[1] - z) - e[2]; if (d < bd) { bd = d; best = e; } } }
    return best ? { d: bd, x: best[0], z: best[1], r: best[3] } : null; };
}
export function initGrab3DLausanne(API) {
  if (!W.roads || !W.play) return G3;
  const t0 = performance.now(), zoneAt = zoneMaker(W.roads), road = lausanneRoadIndex(), lakeY = 372 - (W.meta?.H0 ?? 0);
  const keep = [];
  try { for (const o of (window.__LZI?.list || [])) keep.push([o.x, o.z, 24]); } catch (e) {}
  try { for (const k in (API?.places || {})) { const p = API.places[k]; if (p && isFinite(p.x)) keep.push([p.x, p.z, 22]); } } catch (e) {}
  try { for (const n of (window.ANNEXES_DBG?.NPCS || [])) keep.push([n.x, n.z, 14]); } catch (e) {}
  for (const r of W.roads) if (/^(Place|Esplanade|Parvis|Promenade|Square|Jardin|Parc)\b/i.test(r.n || '')) for (const [px, pz] of r.p) keep.push([px, pz, 30]);
  const kept = (x, z, r) => keep.some(([a, b, R]) => Math.hypot(a - x, b - z) < R + r);
  const S = CITY_STREET, PICK = { [S.residential]: ['immeuble', 'rangee', 'moderne', 'verre', 'immeuble'], [S.avenue]: ['cafe', 'banque', 'immeuble', 'magasin'], [S.plain]: ['moderne', 'rangee', 'immeuble', 'verre'], [S.oldTown]: ['cafe', 'rangee'] };
  const CAP = { immeuble: 2, rangee: 2, moderne: 2, verre: 1, cafe: 2, banque: 1, magasin: 1 }, count = {}, max = QKEY === 'low' ? 4 : QKEY === 'medium' ? 8 : 10;
  const P = Math.min((W.ring || W.play) - 20, W.play + 140), step = 7, cands = [], rej = { zone: 0, road: 0, keep: 0, ground: 0 };
  for (let x = -P; x <= P; x += step) for (let z = -P; z <= P; z += step) cands.push([x + (hash(x * .41 + z) - .5) * 3, z + (hash(z * .59 - x) - .5) * 3]);
  cands.sort((a, b) => (a[0] * a[0] + a[1] * a[1]) - (b[0] * b[0] + b[1] * b[1]));
  const list = G3.lausanne = [];
  for (const [x, z] of cands) {
    if (list.length >= max) break;
    if (list.some(o => Math.hypot(o.x - x, o.z - z) < 45)) continue;
    const zn = zoneAt(x, z), L = zn === S.flon || zn === S.cite ? null : PICK[zn] || PICK[S.plain]; if (!L) { rej.zone++; continue; }
    const rd = road(x, z, 30); if (!rd || rd.d < 2.5 || rd.d > 24 || rd.r.bridge) { rej.road++; continue; }
    const ry = Math.atan2(rd.x - x, rd.z - z), cs = Math.cos(ry), sn = Math.sin(ry);
    const i0 = (hash(x * 2.3 + z * 1.1) * L.length) | 0, types = [...new Set(L.slice(i0).concat(L.slice(0, i0)))].filter(t => (count[t] || 0) < CAP[t]);
    let pick = null;
    for (const t of types) { const T = G3_TYPES[t], hw = T.w / 2 + 1.5, hd = T.d / 2 + 1.5; if (kept(x, z, Math.max(hw, hd))) { rej.keep++; continue; }
      let ok = true, lo = 1e9, hi = -1e9;
      for (let u = -hw; u <= hw && ok; u += 2.5) for (let v = -hd; v <= hd && ok; v += 2.5) { const px = x + u * cs + v * sn, pz = z - u * sn + v * cs, gy = terrainH(px, pz); lo = Math.min(lo, gy); hi = Math.max(hi, gy);
        if (gy < lakeY + 2 || hi - lo > 2 || (parkAt && parkAt(px, pz)) || solidAt(px, pz, gy + 1.2) || solidAt(px, pz, gy + 6)) ok = false; else { const q = road(px, pz, 5); if (q && q.d < 1) ok = false; } }
      if (ok) { pick = { t, T, lo }; break; } else rej.ground++; }
    if (!pick) continue;
    // la façade doit se voir depuis la rue (pas de cour intérieure cachée derrière un îlot)
    { const T = pick.T, fx = x + Math.sin(ry) * (T.d / 2 + 1), fz = z + Math.cos(ry) * (T.d / 2 + 1), L = Math.hypot(rd.x - fx, rd.z - fz); let hid = false;
      for (let k = 0; k <= L; k += 1.5) { const px = fx + (rd.x - fx) * k / (L || 1), pz = fz + (rd.z - fz) * k / (L || 1); if (solidAt(px, pz, terrainH(px, pz) + 3)) { hid = true; break; } }
      if (hid) { rej.hidden = (rej.hidden || 0) + 1; continue; } }
    const { t, T, lo } = pick, y = lo - .2;
    const corners = [[-T.w / 2, -T.d / 2], [T.w / 2, -T.d / 2], [T.w / 2, T.d / 2], [-T.w / 2, T.d / 2]].map(([u, v]) => [x + u * cs + v * sn, z - u * sn + v * cs]);
    addFoot([{ p: corners, y, top: y + T.h, g3: t }]);
    list.push({ type: t, file: T.file, x, z, y, ry, zn }); count[t] = (count[t] || 0) + 1;
  }
  // signalisation suisse + barrières + arceaux sur la carte principale
  const floor = (x, z) => groundAt(x, z, terrainH(x, z) + .5);
  const clear = (x, z, d) => [[0, 0], [-d, 0], [d, 0], [0, -d], [0, d]].every(([a, b]) => !solidAt(x + a, z + b, floor(x + a, z + b) + .8));
  try {
    const avoid = (W.signals?.poles || []).map(p => [p.x, p.z]).concat((W.streetBays || []).map(b => b.center).filter(Boolean));
    const roads = W.roads.filter(r => Math.abs(r.p[0][0]) < W.play + 60 && Math.abs(r.p[0][1]) < W.play + 60);
    const sig = buildSignalisationCH(THREE, scene, { roads, floor, clear, merge: mergeGeometries, landmarks: LAUSANNE_LM, center: [0, 60], radius: 330, avoid, max: { rues: 30, dir: 6, rando: 4, impasse: 3, pieton: 5, cedez: 6, zone30: 3 }, bounds: [-W.play - 40, W.play + 40, -W.play - 40, W.play + 40] });
    G3.lausanneSig = sig.stats; G3.lausannePosts = sig.placed; G3.lausanneDead = sig.deadEnds;
    G3.lausanneKit = streetKit(scene, { floor, clear, onRoad: sig.onRoad, roads, anchors: [LAUSANNE_LM['Flon'], LAUSANNE_LM['Saint-François'], LAUSANNE_LM['Riponne'], [-150, 330]] }, sig);
  } catch (e) { console.warn('signalisation suisse Lausanne', e); G3.errors.push('sig: ' + e.message); }
  G3.stats = { placed: list.length, rej, ms: Math.round(performance.now() - t0) };
  const pending = new Set(list);
  G3.tick = (px, pz) => {
    for (const o of pending) { if (Math.hypot(o.x - px, o.z - pz) > 380) continue; pending.delete(o);
      loadG3(o.file).then(root => { const m = placeModel(root, o); scene.add(m); o.mesh = m; }).catch(() => {}); }
  };
  return G3;
}
// lumière des vitres (toutes les villes), appelée à chaque image
let lastN = -1;
export function g3Tick(px, pz) {
  try { G3.tick && G3.tick(px, pz); } catch (e) {}
  const n = WORLD.night.value > .55 ? 1 : 0; if (n === lastN) return; lastN = n;
  for (const m of G3.glass) m.emissiveIntensity = n ? .55 : 0;
}
