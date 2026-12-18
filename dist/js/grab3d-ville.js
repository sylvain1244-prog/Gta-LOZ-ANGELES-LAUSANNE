// v64 : modèles 3D Grab3D (grab3d.com, licence CC0) envoyés par Toledo le 13 déc., placés « intelligemment » dans les villes.
//  Bâtiments : immeuble à balcons, maisons en rangée, maison moderne, maison de verre, café, grand magasin, banque.
//   - Riviera (Vevey, Montreux, Villeneuve) et quartier de la gare de Lausanne : ils REMPLACENT quelques bâtiments
//     ordinaires du registre (sans nom, sans commerce, loin des repères, de la famille et des lieux de l'histoire),
//     à la place exacte de leur emprise, façade tournée vers la rue. Les repères (gare, églises, château, quais) restent intacts.
//   - Lausanne (centre) : les îlots y sont des volumes swisstopo d'un seul tenant (Flon, Cité, Saint-François…) ; on ne les
//     découpe pas, les modèles vont sur les terrains libres, comme les immeubles de la v60.
//  Rue : barrières rouges et blanches (fins d'impasse, petits chantiers sur trottoir), arceaux à vélos près des gares et places.
//  Montreux : la grande scène de concert sur les quais. Villeneuve : la cabane (capite) dans les vignes. Blécherette : l'aérogare.
// Fichiers : assets/grab3d-ville/pack-*.txt (NOM<TAB>base64 du .glb) (textures 512 px, géométrie meshopt), chargés à l'approche.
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
import { S, addMoney } from './game.js';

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
export const G3 = { loaded: {}, lausanne: [], cities: {}, glass: [], errors: [], anim: [] };
if (typeof window !== 'undefined') window.__G3V = G3;

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const files = {};
// v64 : les modèles sont regroupés en 3 paquets texte (une ligne « nom<TAB>base64 » par modèle), pour rester sous la limite de fichiers de l'hébergement
const PACKS = {"batiments": ["apartment-building", "row-houses", "modern-house", "glass-house", "cafe-building", "department-store", "bank"], "rue": ["bicycle", "mountain-bike", "e-scooter", "kick-scooter", "moped", "scooter", "bike-rack", "road-barrier", "taxi", "ice-cream-truck", "excavator", "cement-mixer", "hot-air-balloon"], "lieux": ["concert-stage", "mountain-hut", "airport-terminal", "car-dealership", "bus-station", "warehouse-interior", "spiral-staircase"]}, PACK_OF = {}, packs = {};
for (const k in PACKS) for (const n of PACKS[k]) PACK_OF[n] = k;
function pack(k) {
  return packs[k] ??= fetch('assets/grab3d-ville/pack-' + k + '.txt').then(r => { if (!r.ok) throw new Error('paquet ' + k + ' HTTP ' + r.status); return r.text(); })
    .then(t => { const m = new Map(); for (const line of t.split('\n')) { const i = line.indexOf('\t'); if (i > 0) m.set(line.slice(0, i), line.slice(i + 1).trim()); } return m; })
    .catch(e => { delete packs[k]; throw e; });
}
export function loadG3(name) {
  return files[name] ??= (async () => {
    const pk = PACK_OF[name]; if (!pk) throw new Error(name + ' : paquet inconnu');
    const txt = (await pack(pk)).get(name); if (!txt) throw new Error(name + ' absent du paquet ' + pk);
    const raw = atob(txt), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const gl = await loader.parseAsync(b.buffer, 'assets/grab3d-ville/');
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
// v64 : petits objets répétés (vélos, trottinettes, barrières…) découpés en cases de 120 m,
// affichées seulement près du joueur (S22 : moins de triangles à dessiner)
const CULL = [], CELL = 120, CULL_R = 170;
async function instanced(name, list, parent, shadow = false, cull = true) {
  if (!list.length) return null; const root = await loadG3(name); root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), off = new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  const byMat = new Map(); root.traverse(o => { if (!o.isMesh) return; const g = flatGeo(o.geometry); g.applyMatrix4(o.matrixWorld.clone().premultiply(off)); (byMat.get(o.material) || byMat.set(o.material, []).get(o.material)).push(g); });
  const merged = [...byMat].map(([mat, gs]) => [mat, gs.length > 1 ? mergeGeometries(gs) : gs[0]]);
  const cells = new Map(); for (const l of list) { const k = cull ? Math.floor(l.x / CELL) + ',' + Math.floor(l.z / CELL) : '0'; (cells.get(k) || cells.set(k, []).get(k)).push(l); }
  const grp = new THREE.Group(); grp.name = 'grab3d ' + name; const d = new THREE.Object3D();
  for (const part of cells.values()) { const cg = new THREE.Group(); let cx = 0, cz = 0;
    for (const [mat, geo] of merged) { const im = new THREE.InstancedMesh(geo, mat, part.length);
      part.forEach((l, i) => { d.position.set(l.x, l.y, l.z); d.rotation.set(0, l.a || 0, 0); d.scale.setScalar(l.s || 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
      im.castShadow = shadow && QKEY !== 'low'; im.receiveShadow = true; im.computeBoundingSphere(); cg.add(im); }
    for (const l of part) { cx += l.x / part.length; cz += l.z / part.length; }
    grp.add(cg); if (cull) CULL.push({ g: cg, p: new THREE.Vector3(cx, 0, cz), w: null }); }
  parent.add(grp); return grp;
}
let cullT = 0;
function cullTick(px, pz) {
  const t = performance.now(); if (t - cullT < 400) return; cullT = t;
  for (let i = CULL.length - 1; i >= 0; i--) { const c = CULL[i];
    if (!c.g.parent || !c.g.parent.parent) { if (c.seen) CULL.splice(i, 1); continue; } c.seen = true;
    if (!c.w) { c.g.parent.updateWorldMatrix(true, false); c.w = c.p.clone().applyMatrix4(c.g.parent.matrixWorld); }
    c.g.visible = Math.hypot(c.w.x - px, c.w.z - pz) < (c.r ?? CULL_R + CELL * .71); }
}


// ------------------------------------------------------------------ v64 : rues vivantes (affiches, deux-roues, taxis, glacier, chantier, montgolfière)
// affiches F12 (format suisse 268,5 × 128 cm) : réclames parodiques du jeu et une votation, dessinées en code
const POSTERS = [
  { bg: ['#0f2a55', '#2d6fd6'], t: 'LEMAN-OS 7', s: 'Le téléphone des héros', fg: '#fff', mark: 'tel' },
  { bg: ['#4a2614', '#9a5a2c'], t: 'Chocolat du Lavaux', s: 'Fondant comme le lac au soleil', fg: '#ffe7c2', mark: 'choc' },
  { bg: ['#2a0f3d', '#8a2fb8'], t: 'Festival du Rivage', s: 'Montreux · ce soir 21 h', fg: '#ffd8ff', mark: 'note' },
  { bg: ['#4d0a0a', '#c4202c'], t: 'HÉROS 3', s: 'Cinéma du Léman · dès mercredi', fg: '#fff', mark: 'star' },
  { bg: ['#1d5a2a', '#e8b04a'], t: 'Pizza du Bourg', s: 'Livrée en super-vitesse', fg: '#fffbe6', mark: 'pizza' },
  { bg: ['#f4f1e8', '#f4f1e8'], t: 'OUI', s: 'aux pistes cyclables · votation du 7 mars', fg: '#c4202c', mark: 'vote' },
  { bg: ['#0a4a7a', '#7fc4e8'], t: 'Bateaux du Léman', s: 'Lausanne · Vevey · Montreux', fg: '#fff', mark: 'boat' },
  { bg: ['#f1c21b', '#f7dc6f'], t: 'Raclette Kaito', s: 'Le fromage qui sauve la soirée', fg: '#2a1a08', mark: 'cheese' },
];
let posterTex = null;
function posterAtlas() {
  if (posterTex) return posterTex;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const d = c.getContext('2d'), PW = 512, PH = 244;
  POSTERS.forEach((P, i) => { const x = (i % 2) * PW, y = ((i / 2) | 0) * 256 + 6, g = d.createLinearGradient(x, y, x + PW, y + PH);
    g.addColorStop(0, P.bg[0]); g.addColorStop(1, P.bg[1]); d.fillStyle = g; d.fillRect(x, y, PW, PH);
    d.save(); d.translate(x, y); d.fillStyle = P.fg; d.strokeStyle = P.fg; d.lineWidth = 6;
    const m = P.mark;
    if (m === 'tel') { d.globalAlpha = .9; d.fillStyle = '#0b0f18'; d.fillRect(392, 30, 86, 176); d.fillStyle = '#5fc8ff'; d.fillRect(400, 44, 70, 140); d.fillStyle = '#f2c94c'; d.beginPath(); d.moveTo(440, 60); d.lineTo(418, 118); d.lineTo(440, 112); d.lineTo(428, 168); d.lineTo(460, 100); d.lineTo(440, 106); d.closePath(); d.fill(); }
    if (m === 'choc') { for (let k = 0; k < 6; k++) { d.fillStyle = k % 2 ? '#5a2e14' : '#6e3a1c'; d.fillRect(380 + (k % 3) * 40, 50 + ((k / 3) | 0) * 60, 36, 54); } d.fillStyle = '#d8c08a'; d.fillRect(372, 170, 128, 30); }
    if (m === 'note') { d.font = '120px serif'; d.fillText('♪', 400, 170); d.font = '70px serif'; d.fillText('♫', 330, 120); }
    if (m === 'star') { d.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 26 : 62, a = -Math.PI / 2 + k * Math.PI / 5; d.lineTo(430 + Math.cos(a) * r, 110 + Math.sin(a) * r); } d.closePath(); d.fillStyle = '#f2c94c'; d.fill(); }
    if (m === 'pizza') { d.fillStyle = '#e8b04a'; d.beginPath(); d.arc(430, 120, 76, 0, 7); d.fill(); d.fillStyle = '#c4302c'; for (let k = 0; k < 7; k++) { d.beginPath(); d.arc(430 + Math.cos(k * .9) * 46, 120 + Math.sin(k * .9) * 46, 12, 0, 7); d.fill(); } }
    if (m === 'vote') { d.fillStyle = '#c4202c'; d.fillRect(0, 0, PW, 26); d.fillRect(0, PH - 26, PW, 26); d.fillRect(392, 66, 96, 96); d.fillStyle = '#fff'; d.fillRect(428, 80, 24, 68); d.fillRect(406, 102, 68, 24); }
    if (m === 'boat') { d.fillStyle = '#fff'; d.fillRect(340, 150, 150, 26); d.beginPath(); d.moveTo(330, 176); d.lineTo(500, 176); d.lineTo(480, 196); d.lineTo(350, 196); d.closePath(); d.fill(); d.fillStyle = '#e8e2d0'; d.fillRect(392, 112, 22, 40); d.fillRect(430, 112, 22, 40); }
    if (m === 'cheese') { d.fillStyle = '#ffe28a'; d.beginPath(); d.moveTo(340, 190); d.lineTo(500, 190); d.lineTo(500, 110); d.closePath(); d.fill(); d.fillStyle = '#e8b84a'; for (const [a, b, r] of [[460, 170, 10], [480, 140, 7], [430, 178, 6]]) { d.beginPath(); d.arc(a, b, r, 0, 7); d.fill(); } }
    d.fillStyle = P.fg; d.textBaseline = 'alphabetic';
    const big = P.t.length > 12 ? 50 : 64; d.font = `900 ${big}px Arial,sans-serif`; let w = d.measureText(P.t).width; const sx = Math.min(1, 300 / w);
    d.save(); d.translate(26, 110); d.scale(sx, 1); d.fillText(P.t, 0, 0); d.restore();
    d.font = '600 24px Arial,sans-serif'; w = d.measureText(P.s).width; d.save(); d.translate(28, 160); d.scale(Math.min(1, 320 / w), 1); d.fillText(P.s, 0, 0); d.restore();
    d.globalAlpha = .7; d.font = '600 14px Arial,sans-serif'; d.fillText('Loz’Angeles · affichage', 28, 224); d.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  posterTex = t; return t;
}
const POSTER_MAT = [];
function billboards(parent, ctx, n, salt = 0) {
  const { floor, clear, onRoad, roads } = ctx, tex = posterAtlas(), faces = [], frame = [], used = [];
  const uvOf = i => ({ u0: (i % 2) * .5 + .003, u1: (i % 2) * .5 + .497, v0: 1 - (((i / 2) | 0) * 256 + 6 + 244) / 1024, v1: 1 - (((i / 2) | 0) * 256 + 6) / 1024 });
  const plane = (uv, x, y, z, ang) => { const g = new THREE.PlaneGeometry(2.69, 1.28), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, uv.u0 + a.getX(i) * (uv.u1 - uv.u0), uv.v0 + a.getY(i) * (uv.v1 - uv.v0)); g.rotateY(ang).translate(x, y, z); faces.push(g); };
  let k = 0;
  for (const r of roads) { if (k >= n) break; if (!(r.car ?? !/foot|path|step|pedestrian|cycle/.test(r.k || '')) || (r.w || 5) < 6.5 || r.bridge) continue;
    for (let i = 1; i < r.p.length && k < n; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az); if (L < 10 || hash(ax * .71 + bz * 1.3 + salt) > .3) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx, hw = (r.w || 5) / 2, cx = (ax + bx) / 2, cz = (az + bz) / 2;
      if (used.some(u => Math.hypot(u[0] - cx, u[1] - cz) < 70)) continue;
      for (const sd of [1, -1]) { let ok = null;
        for (let o = hw + 1.6; o < hw + 4 && !ok; o += .4) { const x = cx + nx * sd * o, z = cz + nz * sd * o, pts = [-1.4, 0, 1.4].map(u => [x + dx * u, z + dz * u]);
          if (pts.every(([px, pz]) => floor(px, pz) != null && !onRoad(px, pz) && clear(px, pz, .4))) ok = [x, z]; }
        if (!ok) continue;
        const [x, z] = ok, y = floor(x, z), ang = Math.atan2(-dz, dx), p0 = (k * 3 + salt) % POSTERS.length;
        plane(uvOf(p0), x + nx * .06, y + 1.9, z + nz * .06, ang); plane(uvOf((p0 + 3) % POSTERS.length), x - nx * .06, y + 1.9, z - nz * .06, ang + Math.PI);
        frame.push(new THREE.BoxGeometry(2.85, 1.44, .1).rotateY(ang).translate(x, y + 1.9, z));
        for (const u of [-1.05, 1.05]) frame.push(new THREE.BoxGeometry(.1, 1.3, .1).rotateY(ang).translate(x + dx * u, y + .62, z + dz * u));
        used.push([cx, cz]); k++; break; } } }
  if (!faces.length) return 0;
  const fm = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, roughness: .4 }); POSTER_MAT.push(fm);
  parent.add(new THREE.Mesh(mergeGeometries(faces), fm));
  const fr = new THREE.Mesh(mergeGeometries(frame.map(g => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: 0x2e3b33, roughness: .5, metalness: .5 })); fr.castShadow = QKEY !== 'low'; parent.add(fr);
  return k;
}
// cherche un terrain libre, plat, hors chaussée, d'au moins w × d autour d'un point
function findLot(o) {
  const { near, rmin = 0, rmax = 80, w, d, floor, clear, onRoad, flat = .9, faceTo, avoid = [], ok } = o; if (!near || !Number.isFinite(near[0])) return null;
  const hw = w / 2, hd = d / 2;
  for (let r = rmin; r <= rmax; r += 3) for (let t = (hash(near[0] + r) * 6.28); t < 6.28 + hash(near[0] + r) * 6.28; t += .45) { const x = near[0] + Math.cos(t) * r, z = near[1] + Math.sin(t) * r;
    if (avoid.some(q => Math.hypot(q[0] - x, q[1] - z) < (q[2] || 20))) continue;
    if (ok && !ok(x, z)) continue;
    const f = faceTo && Math.hypot(faceTo[0] - x, faceTo[1] - z) > 3 ? faceTo : [x, z + 10], ry = Math.atan2(f[0] - x, f[1] - z), cs = Math.cos(ry), sn = Math.sin(ry);
    const pts = []; for (let u = -hw; u <= hw + .01; u += Math.min(2, w / 2)) for (let v = -hd; v <= hd + .01; v += Math.min(2, d / 2)) pts.push([x + u * cs + v * sn, z - u * sn + v * cs]);
    const ys = pts.map(([a, b]) => floor(a, b)); if (ys.some(y => y == null)) continue; if (Math.max(...ys) - Math.min(...ys) > flat) continue;
    if (!pts.every(([a, b]) => !onRoad(a, b) && clear(a, b, .25))) continue;
    return { x, z, y: Math.min(...ys), ry, cs, sn, corners: [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [x + u * cs + v * sn, z - u * sn + v * cs]) }; }
  return null;
}
const loc = (L, u, v) => [L.x + u * L.cs + v * L.sn, L.z - u * L.sn + v * L.cs];
function put(list, file, x, y, z, a, s = 1) { (list[file] || (list[file] = [])).push({ x, y, z, a, s }); }
// ctx : floor, clear, onRoad, roads, anchors [[x,z]], lake (point au bord du lac ou null), gare, solid(corners, y, h), salt
function vivant(parent, ctx) {
  const { floor, clear, onRoad, roads, anchors = [], lake, gare, racks = [], solid, salt = 0, avoid = [] } = ctx, L = {}, res = {};
  // distance au bord de la chaussée carrossable la plus proche (taxis le long du trottoir, jamais sur la pelouse)
  const RG = new Map(), RC = 6; for (const r of roads) { if (!(r.car ?? !/foot|path|step|pedestrian|cycle/.test(r.k || '')) || r.bridge || !r.p) continue; for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2)); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, kk = Math.floor(x / RC) + ',' + Math.floor(z / RC); (RG.get(kk) || RG.set(kk, []).get(kk)).push([x, z, (r.w || 5) / 2]); } } }
  const curb = (x, z) => { let bd = 99; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b, h] of RG.get((Math.floor(x / RC) + i) + ',' + (Math.floor(z / RC) + j)) || []) bd = Math.min(bd, Math.hypot(a - x, b - z) - h); return bd; };
  // vélos aux arceaux (2 ou 3 par arceau)
  racks.forEach((r, i) => { const ux = Math.cos(r.a), uz = -Math.sin(r.a); for (const o of [-.85, .1, .9]) if (hash(r.x * 3.1 + o + i) < .7) put(L, hash(r.z + o) < .5 ? 'bicycle' : 'mountain-bike', r.x + ux * o, r.y, r.z + uz * o, r.a + (hash(o + r.x) - .5) * .12); });
  // trottinettes en libre-service près des places
  for (const q of anchors.slice(1, 3)) { const Lt = findLot({ near: q, rmin: 5, rmax: 30, w: 2.6, d: 1.2, floor, clear, onRoad, avoid }); if (!Lt) continue;
    for (let k = 0; k < 3; k++) { const [x, z] = loc(Lt, (k - 1) * .75, 0); put(L, k === 1 ? 'kick-scooter' : 'e-scooter', x, floor(x, z) ?? Lt.y, z, Lt.ry + (k - 1) * .08); } }
  // scooters et mobylettes garés le long des trottoirs
  let ms = 0;
  for (const r of roads) { if (ms >= 7) break; if (!(r.car ?? !/foot|path|step|pedestrian|cycle/.test(r.k || '')) || (r.w || 5) < 5 || r.bridge) continue;
    for (let i = 1; i < r.p.length && ms < 7; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], Ls = Math.hypot(bx - ax, bz - az); if (Ls < 6 || hash(ax * 2.9 + bz * .3 + salt) > .18) continue;
      const dx = (bx - ax) / Ls, dz = (bz - az) / Ls, nx = -dz, nz = dx, hw = (r.w || 5) / 2, sd = hash(ax + bz) < .5 ? 1 : -1, x = (ax + bx) / 2 + nx * sd * (hw + 1.1), z = (az + bz) / 2 + nz * sd * (hw + 1.1);
      if (floor(x, z) == null || onRoad(x, z) || !clear(x, z, .6) || avoid.some(q => Math.hypot(q[0] - x, q[1] - z) < 10)) continue;
      put(L, ['moped', 'scooter', 'scooter'][ms % 3], x, floor(x, z), z, Math.atan2(nx * sd, nz * sd) + (hash(x) - .5) * .3); ms++; } }
  // camion de glaces au bord du lac (ou sur une place)
  { const Lt = findLot({ near: lake || anchors[1] || anchors[0], rmin: 4, rmax: 60, w: 3.2, d: 6.4, floor, clear, onRoad, flat: .5, avoid });
    if (Lt) { put(L, 'ice-cream-truck', Lt.x, Lt.y, Lt.z, Lt.ry); solid?.(Lt.corners, Lt.y, 4.2); res.glacier = [Math.round(Lt.x), Math.round(Lt.z)]; } }
  // petit chantier clôturé : pelleteuse, toupie à béton, gravier, barrières
  { const Lt = findLot({ near: gare || anchors[0], rmin: 30, rmax: 260, w: 15, d: 11, floor, clear, onRoad, flat: 1.1, avoid });
    if (Lt) { put(L, 'excavator', ...(([x, z]) => [x, Lt.y, z])(loc(Lt, -3, -.5)), Lt.ry + .6); put(L, 'cement-mixer', ...(([x, z]) => [x, Lt.y, z])(loc(Lt, 3.6, 0)), Lt.ry - .2);
      const gr = new THREE.Mesh(new THREE.BoxGeometry(14.6, .08, 10.6), new THREE.MeshStandardMaterial({ color: 0x8c7d68, roughness: 1 })); gr.position.set(Lt.x, Lt.y + .02, Lt.z); gr.rotation.y = Lt.ry; gr.receiveShadow = true; parent.add(gr);
      for (const [u0, v0, u1, v1] of [[-7.3, -5.3, 7.3, -5.3], [-7.3, 5.3, 7.3, 5.3], [-7.3, -5.3, -7.3, 5.3], [7.3, -5.3, 7.3, 5.3]]) { const len = Math.hypot(u1 - u0, v1 - v0), n = Math.round(len / 2.05), along = Math.atan2(u1 - u0, v1 - v0);
        for (let k = 0; k < n; k++) { if (v0 === v1 && v0 > 0 && k === ((n / 2) | 0)) continue; const t = (k + .5) / n, [x, z] = loc(Lt, u0 + (u1 - u0) * t, v0 + (v1 - v0) * t); put(L, 'road-barrier', x, floor(x, z) ?? Lt.y, z, Lt.ry + along + Math.PI / 2); } }
      solid?.(Lt.corners, Lt.y, 3.8); res.chantier = [Math.round(Lt.x), Math.round(Lt.z)]; } }
  for (const f in L) instanced(f, L[f], parent, /taxi|ice|excav|cement/.test(f)).catch(() => {});
  res.n = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v.length]));
  return res;
}
// taxis dans les places de stationnement peintes les plus proches de la gare (jamais sur une pelouse)
export function g3Taxis(parent, bays, gare, floor, tag, rmax = 260) {
  if (!bays || !bays.length || !gare) return null;
  const pick = bays.filter(b => b.center && b.box).map(b => ({ b, d: Math.hypot(b.center[0] - gare[0], b.center[1] - gare[1]) })).filter(o => o.d < rmax).sort((p, q) => p.d - q.d).filter((o, i, A) => i === 0 || Math.hypot(o.b.center[0] - A[0].b.center[0], o.b.center[1] - A[0].b.center[1]) < 25).slice(0, 2);
  if (!pick.length) return null; const list = [];
  for (const { b } of pick) { const [p0, p1] = b.box, a = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]), y = floor(b.center[0], b.center[1]); if (y == null || !Number.isFinite(y)) continue; list.push({ x: b.center[0], y, z: b.center[1], a }); b.g3taxi = true; }
  instanced('taxi', list, parent, true).catch(() => {});
  const r = list.map(o => [Math.round(o.x), Math.round(o.z)]); if (tag) (G3.cities[tag] || (G3.cities[tag] = {})).taxis = r; else G3.lausanneTaxis = r; return r;
}
// montgolfière qui flotte lentement (un seul modèle, animé dans g3Tick)
function balloon(parent, x, y, z, ph = 0) {
  loadG3('hot-air-balloon').then(root => { const m = root.clone(true); m.position.set(x, y, z); m.scale.setScalar(1.15); parent.add(m); G3.anim.push({ m, x, y, z, ph }); }).catch(() => {});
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
  return { barriers: bar.length, racks: rack.length, rackList: rack };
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
    const rails = (D.rail || []).flatMap(r => r.p.slice(1).map((q, i) => [r.p[i], q])), park = (D.parkings || []).filter(q => q.p);
    const nearRail = (x, z) => rails.some(([a, b]) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < 7; });
    const inPark = (x, z) => park.some(q => { let c = false; for (let i = 0, j = q.p.length - 1; i < q.p.length; j = i++) { const [xi, zi] = q.p[i], [xj, zj] = q.p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; });
    CTX.set(sc.id, { sc, g, solids, floor, clear, onRoad: (x, z) => onRoad(x, z) || nearRail(x, z) || inPark(x, z), L, Y, avoid: (sc.id === 'villeneuve' ? ['carroz13', 'arvel18'] : []).map(k => L[k]).filter(q => Array.isArray(q) && Number.isFinite(q[0])) });
    res.kit = streetKit(g, { floor, clear, onRoad, roads: D.roads || [], anchors, solidsPush: (x, z, y, r = .55) => solids.push({ x, z, r, y0: y - 1, top: y + 1.1 }) }, sig);
    const solid = (corners, y, h) => solids.push({ poly: corners, bb: [Math.min(...corners.map(q => q[0])), Math.max(...corners.map(q => q[0])), Math.min(...corners.map(q => q[1])), Math.max(...corners.map(q => q[1]))], y0: y - .3, top: y + h, g3: 'vivant' });
    const lake = [L.debarcadere, L.quai, L.port, ...(Array.isArray(L.quais) && Array.isArray(L.quais[0]) ? L.quais : [])].find(q => Array.isArray(q) && Number.isFinite(q[0])) || null;
    const avoidF = (sc.id === 'villeneuve' ? ['carroz13', 'arvel18', 'tours_bleues'] : []).map(k => L[k]).filter(q => Array.isArray(q) && Number.isFinite(q[0])).map(q => [q[0], q[1], 90]);
    res.pubs = billboards(g, { floor, clear, onRoad, roads: D.roads || [] }, sc.id === 'cff' ? 3 : 6, sc.id.length);
    res.vivant = vivant(g, { floor, clear, onRoad, roads: D.roads || [], anchors, lake, gare: L.gare || L.place_gare, racks: res.kit.rackList, solid, salt: sc.id.length, avoid: avoidF });
    delete res.kit.rackList;
    if (sc.id === 'vevey' && lake) balloon(g, lake[0] + 60, Y + 70, lake[1] + 140, 1.3);
    // Montreux : grande scène de concert sur les quais (près du marché couvert), face à la place
    if (sc.id === 'montreux') res.scene = special(g, solids, { file: 'concert-stage', near: L.marche || L.quais?.[0], s: 1.8, w: 7.2, d: 5.75, h: 4.3, floor, clear, onRoad, faceTo: L.marche, rmin: 14, rmax: 70 });
    // Villeneuve : capite (cabane) dans les vignes, loin des maisons de la famille
    if (sc.id === 'villeneuve' && Array.isArray(L.vignes)) res.cabane = special(g, solids, { file: 'mountain-hut', near: L.vignes, s: .75, w: 13.8, d: 12.2, h: 7.1, floor, clear, onRoad, faceTo: L.gare, rmin: 0, rmax: 170, flat: 2.4, avoid: ['carroz13', 'arvel18', 'tours_bleues'].map(k => L[k]).filter(q => Array.isArray(q) && Number.isFinite(q[0])) });
  } catch (e) { console.warn('grab3d ville', sc.id, e); res.err = String(e); }
  G3.cities[sc.id] = Object.assign(G3.cities[sc.id] || {}, res);
  return res;
}
function special(g, solids, o) {
  if (!o.near || !Number.isFinite(o.near[0])) return null; const hw = o.w * o.s / 2 + .6, hd = o.d * o.s / 2 + .6;
  for (let r = o.rmin; r <= o.rmax; r += 3) for (let t = 0; t < 6.28; t += .4) { const x = o.near[0] + Math.cos(t) * r, z = o.near[1] + Math.sin(t) * r;
    if (o.avoid?.some(q => Math.hypot(q[0] - x, q[1] - z) < (q[2] ?? o.avoidR ?? 130))) continue;
    const f = o.faceTo && Math.hypot(o.faceTo[0] - x, o.faceTo[1] - z) > 3 ? o.faceTo : [x, z + 10], ry = Math.atan2(f[0] - x, f[1] - z), cs = Math.cos(ry), sn = Math.sin(ry);
    const pts = []; for (let u = -hw; u <= hw; u += 2) for (let v = -hd; v <= hd; v += 2) pts.push([x + u * cs + v * sn, z - u * sn + v * cs]);
    const ys = pts.map(([a, b]) => o.floor(a, b)); if (ys.some(y => y == null)) continue;
    if (Math.max(...ys) - Math.min(...ys) > (o.flat ?? .9)) continue;
    if (!pts.every(([a, b]) => !o.onRoad(a, b) && o.clear(a, b, .2))) continue;
    // pas par-dessus un autre modèle déjà posé (scène de concert, concession…)
    if (Array.isArray(solids) && pts.some(([a, b]) => solids.some(q => q.poly && q.g3 && a > q.bb[0] - .5 && a < q.bb[1] + .5 && b > q.bb[2] - .5 && b < q.bb[3] + .5))) continue;
    const lo = Math.min(...ys), hi = Math.max(...ys);
    // v67b : la concession se pose sur le point le plus haut de son emprise (sinon ses voitures d'exposition s'enfoncent dans le sol) ;
    // un socle en béton ferme le dessous du côté bas
    const y = (o.top ? hi : lo) - .03 - (o.sink || 0) * o.s, place = { file: o.file, x, z, y, ry, sx: o.s, sy: o.s, sz: o.s };
    if (o.file) loadG3(o.file).then(root => { const m = placeModel(root, place); g.add(m); place.mesh = m; }).catch(() => {});
    if (o.top && hi - lo > .08) { const sk = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 1.1, hi - lo + .5, hd * 2 - 1.1), new THREE.MeshStandardMaterial({ color: 0xa9a59c, roughness: .9 }));
      sk.position.set(x, (hi + lo) / 2 - .27, z); sk.rotation.y = ry; g.add(sk); }
    const toW = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
    // boîtes de collision : toute l'emprise par défaut, ou seulement les parties bâties (o.boxes, coordonnées du modèle, non mises à l'échelle)
    const boxes = o.boxes || [[-o.w / 2, o.w / 2, -o.d / 2, o.d / 2, o.h]];
    for (const [u0, u1, v0, v1, h] of boxes) { const corners = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => toW(u * o.s, v * o.s));
      const sol = { poly: corners, bb: [Math.min(...corners.map(q => q[0])), Math.max(...corners.map(q => q[0])), Math.min(...corners.map(q => q[1])), Math.max(...corners.map(q => q[1]))], y0: y - .3, top: y + h * o.s, g3: o.file };
      if (o.addSolid) o.addSolid(sol); else solids.push(sol); }
    const out = { x: Math.round(x), z: Math.round(z) }; Object.defineProperty(out, 't', { value: { y, ry, s: o.s, toW, place } }); return out; }
  return null;
}

// ------------------------------------------------------------------ v64b : concession, gare routière, dépôt du port, belvédère, quai fleuri
const CTX = new Map(), INTER = [];
// concession Grab3D (façade vitrée = +Z) posée près de la salle d'achat Auto-Toledo ; sa porte mène directement dans cette salle
const DEALER = { file: 'car-dealership', s: .72, w: 24, d: 24, h: 8.2, boxes: [[-12, 12, -12, 4.2, 8.2]] }, DEALER_DOOR = [-4, 5.4];
function dealer(R, c) {
  if (!R) return null;
  const opt = { ...DEALER, near: [R.x, R.z], faceTo: [R.x, R.z], rmin: 18, rmax: 360, top: true, floor: c.floor, clear: c.clear, onRoad: c.onRoad, addSolid: c.addSolid, avoid: c.avoid };
  const at = special(c.g, c.solids, { ...opt, flat: .5 }) || special(c.g, c.solids, { ...opt, flat: 1.6 });
  if (!at) return null;
  const [dx, dz] = at.t.toW(DEALER_DOOR[0] * DEALER.s, DEALER_DOOR[1] * DEALER.s);
  R.altEntry = { x: dx, z: dz, y: at.t.y + .2, name: 'Concession Auto-Toledo · salle d’achat' };
  // v67b : on entre aussi dans l'atelier de la concession, à pied ou en voiture (réparation, tuning, livraison d'un de nos véhicules)
  const [ax, az] = at.t.toW(5 * DEALER.s, 9.5 * DEALER.s);
  const atelier = { x: ax, z: az, y: at.t.y + .1, h: at.t.ry, name: 'Atelier de la concession Auto-Toledo' };
  return { x: at.x, z: at.z, door: [Math.round(dx), Math.round(dz)], room: R.id, atelier };
}
// interactions simples (bouton Action), vérifiées dans g3Tick
function inter(o) { INTER.push(o); return o; }
function interTick(px, pz) {
  const A = G3.api; if (!A || !INTER.length) return; const p = A.pl; if (!p || p.car || W.inside) return;
  const city = A.currentCity?.() || 'lausanne';
  for (const o of INTER) { if (o.city !== city) continue; const y = typeof o.y === 'function' ? o.y() : o.y;
    if (Math.hypot(p.x - o.x, p.z - o.z) < (o.r || 1.6) && Math.abs(p.y - y) < 2.2) { A.prompt('<b>E</b> ' + o.label, () => o.fn(A, p)); return; } }
}
// dépôt du port (intérieur d'entrepôt Grab3D ouvert sur deux côtés) : des caisses à fouiller une fois par jour
const DEPOT = { file: 'warehouse-interior', s: 2.4, w: 4, d: 4, h: 3, boxes: [[-2, -1.75, -2, 2, 3], [-2, 2, -2, -1.75, 3], [-.7, 1.8, -1.7, -.9, 2.6], [.9, 1.8, 1.1, 1.5, 1.3]] };
function depot(c, near, city) {
  const at = special(c.g, c.solids, { ...DEPOT, near, faceTo: c.L.gare || [0, 0], rmin: 6, rmax: 140, flat: .6, floor: c.floor, clear: c.clear, onRoad: c.onRoad, addSolid: c.addSolid, avoid: c.avoid });
  if (!at) return null;
  const [ix, iz] = at.t.toW(.2 * DEPOT.s, .4 * DEPOT.s);
  inter({ city, x: ix, z: iz, y: at.t.y + .2, r: 2.2, label: 'fouiller les caisses du dépôt', fn: (A) => {
    const day = new Date().toDateString(), st = (S.sup ||= {}); if (st.g3depot === day) { A.toast('Les caisses sont vides. Le prochain arrivage, c’est demain.'); return; }
    st.g3depot = day; addMoney(150, 'Caisses du dépôt du port'); A.toast('📦 Une enveloppe oubliée entre deux palettes : +150 CHF'); } });
  return { x: at.x, z: at.z };
}
// belvédère : deux escaliers en colimaçon empilés et une plate-forme ; on y monte et on redescend avec le bouton Action
function belvedere(c, near, city) {
  const H = 8.2, at = special(c.g, c.solids, { file: null, s: 1, w: 3.6, d: 3.6, h: H - .4, boxes: [], near, faceTo: c.L.debarcadere || near, rmin: 0, rmax: 60, flat: .35, floor: c.floor, clear: c.clear, onRoad: c.onRoad });
  if (!at) return null; const { y } = at.t, x = at.x, z = at.z, top = y + H;
  loadG3('spiral-staircase').then(root => { for (const k of [0, 1]) { const m = placeModel(root, { file: 'spiral-staircase', x, z, y: y + k * 4.09, ry: k * Math.PI }); c.g.add(m); } }).catch(() => {});
  const stone = new THREE.MeshStandardMaterial({ color: 0xd9d0bd, roughness: .85 }), iron = new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: .5, metalness: .6 });
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, .22, 28), stone); deck.position.set(x, top - .11, z);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1.85, .04, 6, 40).rotateX(Math.PI / 2), iron); rail.position.set(x, top + 1.05, z);
  const bars = []; for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; bars.push(new THREE.CylinderGeometry(.025, .025, 1.05, 5).translate(x + Math.cos(a) * 1.85, top + .52, z + Math.sin(a) * 1.85)); }
  const poles = []; for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + .4; poles.push(new THREE.CylinderGeometry(.07, .09, H, 8).translate(x + Math.cos(a) * 1.7, y + H / 2, z + Math.sin(a) * 1.7)); }
  c.g.add(deck, rail, new THREE.Mesh(mergeGeometries(bars.concat(poles)), iron));
  c.solids.push({ x, z, r: 1.05, y0: y - .3, top: top - .6, g3: 'belvedere' });
  for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + .4; c.solids.push({ x: x + Math.cos(a) * 1.7, z: z + Math.sin(a) * 1.7, r: .12, y0: y - .3, top: top - .3, g3: 'belvedere' }); }
  // plate-forme praticable : seulement quand on est déjà en haut (on ne « saute » pas dessus en passant dessous)
  const sc = c.sc, f0 = sc.floor; if (f0) sc.floor = (px, pz) => (Math.hypot(px - x, pz - z) < 1.9 && (G3.api?.pl?.y ?? 0) > top - 1.4) ? top : f0(px, pz);
  inter({ city, x: x + 1.5, z, y, r: 1.4, label: 'monter au belvédère', fn: (A, p) => { p.x = x + 1.45; p.z = z; p.y = top + .05; p.vy = 0; p.fly = false; A.toast('Belvédère des Fleurs · vue sur le Léman et les Dents-du-Midi'); } });
  inter({ city, x: x + 1.45, z, y: top, r: 1.2, label: 'redescendre', fn: (A, p) => { p.x = x + 2.4; p.z = z; p.y = y + .1; p.vy = 0; } });
  return { x, z, top: Math.round(top - c.Y) };
}
// plates-bandes fleuries (mêmes fleurs scannées que les quais d'Ouchy), affichées à moins de 70 m
function flowerBeds(c, from, to, n, city) {
  const out = [], L0 = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const pals = [['gaz', 'periV'], ['urs', 'peri'], ['gazR', 'urs'], ['periV', 'gaz'], ['peri', 'gazR']];
  for (let i = 0; i < n * 3 && out.length < n; i++) { const t = (i + .5) / (n * 3), q = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    if (out.some(b => Math.hypot(b.x - q[0], b.z - q[1]) < L0 / n * .8)) continue;
    const at = special(c.g, c.solids, { file: null, s: 1, w: 7, d: 2.6, h: .45, boxes: [[-3.5, 3.5, -1.3, 1.3, .45]], near: q, faceTo: [q[0] + (to[1] - from[1]), q[1] - (to[0] - from[0])], rmin: 0, rmax: 30, flat: .5, floor: c.floor, clear: c.clear, onRoad: c.onRoad });
    if (!at) continue; out.push({ ...at, ...at.t, pal: pals[out.length % pals.length] }); }
  if (!out.length) return [];
  const stone = [], soil = []; for (const b of out) { const { toW, y } = b; for (const [u, v, w, d] of [[0, -1.25, 7.1, .2], [0, 1.25, 7.1, .2], [-3.5, 0, .2, 2.6], [3.5, 0, .2, 2.6]]) { const [wx, wz] = toW(u, v); stone.push(new THREE.BoxGeometry(w, .42, d).rotateY(b.ry).translate(wx, y + .21, wz)); }
    const [sx, sz] = toW(0, 0); soil.push(new THREE.BoxGeometry(6.8, .3, 2.3).rotateY(b.ry).translate(sx, y + .2, sz)); }
  for (const [gs, col] of [[stone, 0xc9bfa8], [soil, 0x3a2a1c]]) { const m = new THREE.Mesh(mergeGeometries(gs), new THREE.MeshStandardMaterial({ color: col, roughness: .92 })); m.receiveShadow = true; c.g.add(m); }
  import('./ouchy.js').then(O => O.flowerVariants().then(V => {
    for (const b of out) { const grp = new THREE.Group(), by = new Map(), R = mulberry(b.x * 7 + b.z);
      for (let u = -3.2; u <= 3.2; u += .4) for (let v = -1.0; v <= 1.0; v += .4) { const e = Math.min(3.4 - Math.abs(u), 1.2 - Math.abs(v));
        const sp = e < .35 ? 'gazR' : (Math.floor((Math.abs(u) * .9 + Math.abs(v) * 1.6) / .9) % 2 ? b.pal[0] : b.pal[1]); const vs = V[sp]; if (!vs || !vs.length) continue;
        const va = vs[(R() * vs.length) | 0], [wx, wz] = b.toW(u + (R() - .5) * .1, v + (R() - .5) * .1); (by.get(va) || by.set(va, []).get(va)).push([wx, b.y + .36, wz, va.base * (.85 + R() * .3), R() * 6.28]); }
      const d = new THREE.Object3D();
      for (const [va, L] of by) { const im = new THREE.InstancedMesh(va.geo, va.mat, L.length); L.forEach(([x, y, z, sc, r], i) => { d.position.set(x, y, z); d.rotation.set(0, r, 0); d.scale.setScalar(sc); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.computeBoundingSphere(); grp.add(im); }
      c.g.add(grp); CULL.push({ g: grp, p: new THREE.Vector3(b.x, 0, b.z), w: null, r: QKEY === 'low' ? 40 : 70 }); }
  })).catch(e => console.warn('quai fleuri', e));
  return out.map(b => [b.x, b.z]);
}
function mulberry(a) { a = (a * 1e3) | 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// appelé par trains.js juste après installToledoHall (les salles Auto-Toledo existent alors)
export function g3AfterToledo(sc, rooms) {
  const c = CTX.get(sc.id); if (!c) return null; const res = {}, L = c.L;
  try {
    res.concession = dealer((rooms || []).find(r => r.toledoMode === 'buy'), c);
    if (sc.id === 'vevey') res.gareRoutiere = special(c.g, c.solids, { file: 'bus-station', s: .85, w: 24, d: 24, h: 6.3, boxes: [[-3, 5, -12, -7, 4]], sink: .36, near: L.gare, faceTo: L.gare, rmin: 22, rmax: 360, flat: .9, floor: c.floor, clear: c.clear, onRoad: c.onRoad });
    if (sc.id === 'villeneuve') res.depot = depot(c, L.port || L.gare, sc.id);
    if (sc.id === 'montreux') { res.belvedere = belvedere(c, [(L.debarcadere[0] + L.freddie[0]) / 2, (L.debarcadere[1] + L.freddie[1]) / 2], sc.id); res.fleurs = flowerBeds(c, L.debarcadere, L.freddie, QKEY === 'low' ? 4 : 7, sc.id); }
  } catch (e) { console.warn('grab3d v64b', sc.id, e); res.err = String(e); }
  G3.cities[sc.id] = Object.assign(G3.cities[sc.id] || {}, res);
  return res;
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
  G3.api = API; const t0 = performance.now(), zoneAt = zoneMaker(W.roads), road = lausanneRoadIndex(), lakeY = 372 - (W.meta?.H0 ?? 0);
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
    const anchors = [LAUSANNE_LM['Flon'], LAUSANNE_LM['Saint-François'], LAUSANNE_LM['Riponne'], [-150, 330]];
    G3.lausanneKit = streetKit(scene, { floor, clear, onRoad: sig.onRoad, roads, anchors }, sig);
    G3.lausannePubs = billboards(scene, { floor, clear, onRoad: sig.onRoad, roads }, QKEY === 'low' ? 5 : 9, 0);
    const solid = (corners, y, h) => addFoot([{ p: corners, y, top: y + h, g3: 'vivant' }]);
    const avoidV = keep.map(([a, b, R]) => [a, b, Math.min(R, 18)]);
    G3.lausanneVivant = vivant(scene, { floor, clear: (x, z, d) => clear(x, z, d) && !(parkAt && parkAt(x, z)), onRoad: sig.onRoad, roads, anchors, lake: null, gare: [-150, 330], racks: G3.lausanneKit.rackList, solid, salt: 0, avoid: avoidV });
    delete G3.lausanneKit.rackList;
    g3Taxis(scene, W.streetBays, [-150, 330], floor, null, 450);
    balloon(scene, 40, terrainH(40, -120) + 150, -120, 0);
    // concession Auto-Toledo à côté de la salle d'achat du Flon
    import('./toledo-hall.js').then(T => { const R = T.toledoDoors('lausanne').find(r => r.toledoMode === 'buy');
      G3.lausanneConcession = dealer(R, { g: scene, solids: null, floor, clear: (x, z, d) => clear(x, z, d) && !(parkAt && parkAt(x, z)) && !kept(x, z, 0), onRoad: sig.onRoad, avoid: Object.values(LAUSANNE_LM).map(q => [q[0], q[1], 55]),
        addSolid: o => addFoot([{ p: o.poly, y: o.y0 + .3, top: o.top, g3: 'concession' }]) }); }).catch(e => G3.errors.push('concession: ' + e.message));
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
  try { cullTick(px, pz); } catch (e) {}
  try { interTick(px, pz); } catch (e) {}
  if (G3.anim.length) { const t = performance.now() / 1000; for (const a of G3.anim) { if (!a.m.parent || !a.m.parent.visible) continue; a.m.position.set(a.x + Math.sin(t * .03 + a.ph) * 40, a.y + Math.sin(t * .23 + a.ph) * 4, a.z + Math.cos(t * .021 + a.ph) * 30); a.m.rotation.y = t * .02; } }
  const n = WORLD.night.value > .55 ? 1 : 0; if (n === lastN) return; lastN = n;
  for (const m of G3.glass) m.emissiveIntensity = n ? .55 : 0;
  for (const m of POSTER_MAT) m.emissiveIntensity = n ? .55 : 0;
}
