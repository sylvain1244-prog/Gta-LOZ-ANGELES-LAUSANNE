// v47 : mobilier urbain réaliste, modèles scannés Poly Haven (CC0, polyhaven.com) :
// bancs, banquettes, poubelles métal (neuve / rouillée), bornes incendie, jardinières, sacs-poubelle, blocs béton.
// Instanciés par cases de 96 m (une case n'est dessinée que si elle est proche), servis en .glb.b64.txt.
import { THREE, scene, QKEY, hash } from './core.js';
import { W, terrainH, solidAt, LAMPS } from './world.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const load = async n => { const t = await (await fetch('assets/mobilier/' + n + '.glb.b64.txt')).text(), s = atob(t.trim()), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return loader.parseAsync(b.buffer, 'assets/mobilier/'); };
// modèle → [ { geo, mat, m (matrice locale) } ], centré en x/z ; pick choisit les nœuds d'une variante
function parts(gl, pick) {
  const out = [], box = new THREE.Box3(); gl.scene.updateMatrixWorld(true);
  gl.scene.traverse(o => { if (o.isMesh && (!pick || pick(o))) { out.push({ geo: o.geometry, mat: o.material, m: o.matrixWorld.clone() }); box.expandByObject(o); } });
  const c = box.getCenter(new THREE.Vector3()), off = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z);
  // une seule géométrie par matériau (moins d'appels de dessin sur téléphone)
  const byMat = new Map();
  for (const p of out) { p.m.premultiply(off); p.mat.envMapIntensity = .7; const g = flat(p.geo); g.applyMatrix4(p.m); (byMat.get(p.mat) || byMat.set(p.mat, []).get(p.mat)).push(g); }
  return [...byMat].map(([mat, gs]) => ({ geo: gs.length > 1 ? mergeGeometries(gs) : gs[0], mat, m: new THREE.Matrix4() }));
}
// attributs compressés (meshopt) → flottants, indispensable pour fusionner et transformer
function flat(src) {
  const g = new THREE.BufferGeometry();
  for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const a = src.getAttribute(n); if (!a) continue; const f = new Float32Array(a.count * k);
    for (let i = 0; i < a.count; i++) { f[i * k] = a.getX(i); f[i * k + 1] = a.getY(i); if (k > 2) f[i * k + 2] = a.getZ(i); }
    g.setAttribute(n, new THREE.BufferAttribute(f, k));
  }
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
  if (src.index) g.setIndex(Array.from(src.index.array));
  return g;
}
const top = o => { let n = o; while (n.parent && n.parent.parent) n = n.parent; return n.name; }; // nom du nœud de premier niveau
const CELL = 128, cells = new Map(); let root = null;
export const MOB = { n: 0, cells, ready: false };
const cellOf = (x, z) => Math.floor(x / CELL) + ':' + Math.floor(z / CELL);
function put(kind, x, y, z, a) { const k = cellOf(x, z); let c = cells.get(k); if (!c) cells.set(k, c = { cx: (Math.floor(x / CELL) + .5) * CELL, cz: (Math.floor(z / CELL) + .5) * CELL, items: {} }); (c.items[kind] || (c.items[kind] = [])).push([x, y, z, a]); }
function roadGrid() {
  const S = new Set();
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.5), rad = r.w / 2;
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (let dx = -rad; dx <= rad; dx += 1.5) for (let dz = -rad; dz <= rad; dz += 1.5) S.add(Math.floor((x + dx) / 1.5) + ',' + Math.floor((z + dz) / 1.5)); }
  }
  return (x, z) => S.has(Math.floor(x / 1.5) + ',' + Math.floor(z / 1.5));
}
// emplacements : le long des trottoirs, côté opposé et décalé par rapport au mobilier existant (urban.js)
function plan() {
  const onRoad = roadGrid(), low = QKEY === 'low', used = new Set(), step = low ? 24 : 15;
  const D = MOB.dbg = { u: 0, r: 0, s: 0, ok: 0, play: 0 }; const free = (x, z, y) => { const k = Math.round(x / 3) + ':' + Math.round(z / 3); if (used.has(k)) { D.u++; return false; } if (onRoad(x, z)) { D.r++; return false; } if (solidAt(x, z, y + 1)) { D.s++; return false; } D.ok++; used.add(k); return true; };
  for (const r of W.roads) {
    if (r.bridge || r.w < 3) continue;
    let acc = step * .6; // distance parcourue le long de la rue (les segments OSM sont souvent très courts)
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < .5) continue;
      const nx = dz / L, nz = -dx / L, t0 = step - acc; acc = (acc + L) % step; if (L < 3) continue;
      for (let t = Math.max(1.5, t0); t < L - 1.5; t += step) {
        const x = ax + dx * t / L, z = az + dz * t / L; if (Math.abs(x) > W.play + 30 || Math.abs(z) > W.play + 30) { D.play++; continue; }
        for (const side of [1, -1]) {
        const h = hash(x * 2.31 + z * .77 + side * 5.3);
        let d = r.w / 2 + (r.car ? 1.3 : .9), px = x + nx * d * side, pz = z + nz * d * side;
        if (onRoad(px, pz)) { d += 1.4; px = x + nx * d * side; pz = z + nz * d * side; }
        const py = terrainH(px, pz), face = Math.atan2(-nx * side, -nz * side);
        if (!free(px, pz, py)) continue;
        if (!r.car) { if (h < .28) put(h < .1 ? 'seating' : 'bench', px, py, pz, face + Math.PI); else if (h < .42) put('planter', px, py, pz, face); else if (h < .56) put(h < .5 ? 'can' : 'canRust', px, py, pz, face + Math.PI / 2); continue; }
        if (h < .2) put('bench', px, py, pz, face + Math.PI);
        else if (h < .34) put(h < .3 ? 'can' : 'canRust', px, py, pz, face + Math.PI / 2);
        else if (h < .44) put(h < .4 ? 'hydrant' : 'hydrantOld', px + nx * .5 * side, py, pz + nz * .5 * side, face);
        else if (h < .52) put('planter', px, py, pz, face);
        else if (h < .58) { const b = (u, v) => put('bag', px + u, terrainH(px + u, pz + v), pz + v, hash(u + v + px) * 6.28); b(0, 0); b(.45, .25); if (hash(px) < .5) b(-.3, .4); }
        else if (h < .61 && r.w >= 7) put('barrier', px, py, pz, face + Math.PI / 2);
        }
      }
    }
  }
}
const KINDS = {
  bench: ['painted_wooden_bench'], seating: ['modular_street_seating', o => /^(crossbar|legs_double|legs_single|back_support_[rl]|arm_rest_0[12]|seat|seat_back)$/.test(top(o))],
  can: ['metal_trash_can', o => !/rust/.test(top(o))], canRust: ['metal_trash_can', o => /rust/.test(top(o))],
  hydrant: ['fire_hydrant', o => !/aged/.test(top(o))], hydrantOld: ['fire_hydrant', o => /aged/.test(top(o))],
  planter: ['planter_box_01'], bag: ['trashbag'], barrier: ['concrete_road_barrier'],
};
const dummy = new THREE.Object3D(), M = new THREE.Matrix4();

export async function buildMobilier() {
  import('./ouchy.js').then(o => o.initOuchy()).catch(e => console.warn('ouchy', e)); // v55 : quais d'Ouchy (fleurs, port, promeneurs)
  if (root || !W.roads.length) return; root = new THREE.Group(); root.name = 'mobilier réaliste'; scene.add(root);
  plan(); try { planDecor(); } catch (e) { console.warn('décor v54', e); }
  const files = [...new Set(Object.values(KINDS).map(k => k[0]))], G = {};
  await Promise.all(files.map(async f => { G[f] = await load(f); }));
  const P = {}; for (const k in KINDS) P[k] = parts(G[KINDS[k][0]], KINDS[k][1]); for (const k in DECOR) P[k] = DECOR[k]();
  for (const c of cells.values()) {
    c.g = new THREE.Group(); c.g.visible = false; root.add(c.g);
    for (const k in c.items) {
      const it = c.items[k]; MOB.n += it.length;
      for (const p of P[k]) {
        const im = new THREE.InstancedMesh(p.geo, p.mat, it.length);
        it.forEach(([x, y, z, a], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, a, 0); dummy.updateMatrix(); M.multiplyMatrices(dummy.matrix, p.m); im.setMatrixAt(i, M); });
        im.castShadow = k !== 'bag' && QKEY !== 'low'; im.receiveShadow = true; im.computeBoundingSphere(); c.g.add(im);
      }
    }
  }
  MOB.ready = true;
  try { await buildLamps(); } catch (e) { console.warn('lampadaires v54', e); }
}
// seules les cases proches de la caméra sont dessinées
const cp = new THREE.Vector3();
export function updateMobilier(cam) {
  if (!MOB.ready || !cam) return; cam.getWorldPosition(cp); const R = QKEY === 'low' ? 110 : 150;
  for (const c of cells.values()) c.g.visible = cp.y < 300 && Math.hypot(c.cx - cp.x, c.cz - cp.z) < R;
  try { lampsTick(R * .75); } catch (e) {}
}

// ------------------------------------------------------------------ v54 : lampadaires et décor de rue
// Lampadaires en fonte « Street Lamp 01 » et lanternes murales « Street Lamp 02 » (Poly Haven, CC0, polyhaven.com) dans
// les rues piétonnes et étroites ; mâts modernes gris à tête LED (géométrie maison) le long des grandes routes.
// Près de la caméra : le vrai modèle ; plus loin : une version simplifiée (mêmes positions, mêmes halos de nuit).
// Décor ajouté : potelets aux entrées des rues piétonnes, arceaux à vélos, suspensions de géraniums aux lampadaires.
const LP = { old: [], modern: [], wall: [], ready: false, glow: [], near: new Set() };
MOB.lamps = LP;
function nearestRoad(x, z) {
  let best = null, bd = 1e9;
  for (const r of W.roads) { if (r.bridge) continue; for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i]; if (Math.max(ax, bx) < x - 20 || Math.min(ax, bx) > x + 20 || Math.max(az, bz) < z - 20 || Math.min(az, bz) > z + 20) continue;
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)), d = Math.hypot(x - ax - ex * t, z - az - ez * t) - r.w / 2;
    if (d < bd) { bd = d; best = { r, a: Math.atan2(ex, ez), nx: x - (ax + ex * t), nz: z - (az + ez * t) }; } } }
  return best;
}
function planDecor() {
  const low = QKEY === 'low';
  // tri des lampadaires : grandes routes = mâts modernes, le reste = fonte ancienne
  for (const l of LAMPS) { const n = nearestRoad(l.x, l.z); const big = n && n.r.car && n.r.w >= 7.5; const a = n ? Math.atan2(-n.nx, -n.nz) : 0;
    (big ? LP.modern : LP.old).push({ x: l.x, y: l.y, z: l.z, a }); }
  // lanternes murales et potelets dans les rues piétonnes
  const maxW = low ? 70 : 220; let acc = 0;
  for (const r of W.roads) {
    if (r.car || r.bridge || r.w < 2.5) continue;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 1) continue;
      const nx = dz / L, nz = -dx / L;
      for (let t = (acc % 17); t < L; t += 17) {
        if (LP.wall.length >= maxW) break;
        const x = ax + dx * t / L, z = az + dz * t / L; if (Math.abs(x) > W.play + 30 || Math.abs(z) > W.play + 30) continue;
        const side = hash(x * 1.7 + z) < .5 ? 1 : -1, y = terrainH(x, z);
        for (let d = r.w / 2 + .2; d < r.w / 2 + 6; d += .25) { const px = x + nx * d * side, pz = z + nz * d * side; if (solidAt(px, pz, y + 3)) { const wx = px - nx * side * .12, wz = pz - nz * side * .12; if (!solidAt(wx, wz, y + 3)) LP.wall.push({ x: wx, y: Math.max(y, terrainH(wx, wz)) + 3.1, z: wz, a: Math.atan2(-nx * side, -nz * side) }); break; } }
      }
      acc += L;
    }
    // potelets (3 bornes) aux deux bouts de la rue piétonne, là où elle touche une rue à voitures
    for (const e of [0, r.p.length - 1]) { const [x, z] = r.p[e], q = r.p[e ? e - 1 : 1]; if (!q) continue; const n = nearestRoad(x, z); if (!n || n === r || !n.r.car) continue;
      const ux = q[0] - x, uz = q[1] - z, ul = Math.hypot(ux, uz) || 1, px = -uz / ul, pz = ux / ul;
      for (const k of [-1, 0, 1]) { const bx = x + ux / ul * 1.2 + px * k * Math.min(1.3, r.w / 3), bz = z + uz / ul * 1.2 + pz * k * Math.min(1.3, r.w / 3); if (!solidAt(bx, bz, terrainH(bx, bz) + .5)) put('bollard', bx, terrainH(bx, bz), bz, 0); } }
  }
  // arceaux à vélos le long des routes à voitures (rares)
  let n = 0; for (const r of W.roads) { if (!r.car || r.bridge || r.w < 6) continue; for (let i = 1; i < r.p.length && n < (low ? 15 : 60); i += 3) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az); if (L < 6 || hash(ax * 3.1 + bz) > .08) continue;
    const nx = (bz - az) / L, nz = -(bx - ax) / L, d = r.w / 2 + 1.1, x = (ax + bx) / 2 + nx * d, z = (az + bz) / 2 + nz * d, y = terrainH(x, z); if (solidAt(x, z, y + 1)) continue; const a = Math.atan2(bx - ax, bz - az);
    for (let k = 0; k < 4; k++) put('rack', x + Math.sin(a) * (k - 1.5) * .9, y, z + Math.cos(a) * (k - 1.5) * .9, a + Math.PI / 2); n++; } }
}
// ---- géométries maison (fusionnées, instanciées)
function lathe(pts, seg = 10) { return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg); }
const box = (w, h, d, x, y, z, rx = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z);
function strip(g) { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.index) { const a = []; for (let i = 0; i < g.getAttribute('position').count; i++) a.push(i); g.setIndex(a); } return g; }
const merge = gs => mergeGeometries(gs.map(strip));
function modernGeo() { // mât conique gris, crosse, tête LED plate
  const pole = lathe([[.13, 0], [.12, .3], [.09, .35], [.075, 7.4], [0, 7.45]], 10);
  const arm = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 7.2, 0), new THREE.Vector3(0, 7.75, .35), new THREE.Vector3(0, 7.7, 1.25)), 8, .05, 6);
  const head = box(.32, .09, .8, 0, 7.66, 1.5, .06), door = box(.12, .4, .03, 0, .9, .09);
  return { metal: merge([pole, arm, head, door]), glow: strip(box(.26, .02, .66, 0, 7.6, 1.5, .06)) };
}
function oldFarGeo() { // version simplifiée du lampadaire en fonte (vue lointaine)
  const p = lathe([[.16, 0], [.14, .5], [.08, .6], [.06, 3.2], [.09, 3.35], [.05, 3.5]], 6), c = lathe([[.05, 3.45], [.22, 3.75], [.2, 4.3], [.12, 4.45], [.03, 4.65], [0, 4.7]], 6);
  return { metal: merge([p, c]), glow: strip(lathe([[.16, 3.78], [.18, 4.25], [0, 4.26]], 6)) };
}
function bollardGeo() { return strip(lathe([[.11, 0], [.1, .05], [.09, .75], [.1, .78], [.1, .86], [.06, .95], [0, .97]], 10)); }
function rackGeo() { return strip(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.35, 0, 0), new THREE.Vector3(-.35, .62, 0), new THREE.Vector3(-.25, .8, 0), new THREE.Vector3(.25, .8, 0), new THREE.Vector3(.35, .62, 0), new THREE.Vector3(.35, 0, 0)]), 16, .025, 5)); }
const GLOW = new THREE.MeshStandardMaterial({ color: 0x2a2a28, emissive: 0xffd9a0, emissiveIntensity: 0 });
const GLOW_LED = new THREE.MeshStandardMaterial({ color: 0x303436, emissive: 0xf4f6ff, emissiveIntensity: 0 });
const DECOR = { bollard: () => [{ geo: bollardGeo(), mat: new THREE.MeshStandardMaterial({ color: 0x55595e, roughness: .45, metalness: .5 }), m: new THREE.Matrix4() }],
  rack: () => [{ geo: rackGeo(), mat: new THREE.MeshStandardMaterial({ color: 0x8c9196, roughness: .35, metalness: .7 }), m: new THREE.Matrix4() }] };
function inst(geo, mat, list, sc = 1, shadow = true) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); im.count = list.length;
  list.forEach((l, i) => { dummy.position.set(l.x, l.y, l.z); dummy.rotation.set(0, l.a || 0, 0); dummy.scale.setScalar(sc); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
  dummy.scale.setScalar(1); im.castShadow = shadow && (QKEY === 'high' || QKEY === 'ultra'); im.receiveShadow = true; im.computeBoundingSphere(); im.frustumCulled = false; return im;
}
async function buildLamps() {
  const low = QKEY === 'low', g = new THREE.Group(); g.name = 'lampadaires v54'; scene.add(g); LP.g = g;
  // anciens lampadaires (mât + boîte) : cachés, leur matériau sert encore d'interrupteur jour/nuit (env.js)
  const n = LAMPS.length; for (const o of scene.children) if (o.isInstancedMesh && o.count === n && o.geometry.parameters && (o.geometry.parameters.height === 5.2 || (o.geometry.parameters.width === .5 && o.geometry.parameters.height === .18))) { o.visible = false; (LP.hidden || (LP.hidden = [])).push(o); }
  // mâts modernes : toujours dessinés (peu de triangles)
  const mg = modernGeo(), mm = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: .4, metalness: .6 });
  g.add(inst(mg.metal, mm, LP.modern), inst(mg.glow, GLOW_LED, LP.modern, 1, false));
  // fonte ancienne : version lointaine globale (les cases proches mettent leur exemplaire à l'échelle 0)
  const fg = oldFarGeo(), fm = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: .5, metalness: .5 });
  LP.far = [inst(fg.metal, fm, LP.old, 1.0, false), inst(fg.glow, GLOW, LP.old, 1, false)]; g.add(...LP.far);
  // vrais modèles Poly Haven par cases
  const [m1, m2] = await Promise.all([load('street_lamp_01'), load('street_lamp_02')]);
  const glassOf = gl => { gl.scene.traverse(o => { if (o.isMesh && /glass/i.test(o.material.name)) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffc985); o.material.emissiveIntensity = 0; o.material.transparent = false; o.material.opacity = 1; LP.glow.push(o.material); } }); };
  glassOf(m1); glassOf(m2);
  const P1 = parts(m1), P2 = parts(m2);
  const LCELL = new Map(), key = (x, z) => Math.floor(x / CELL) + ':' + Math.floor(z / CELL);
  LP.old.forEach((l, i) => { const k = key(l.x, l.z); let c = LCELL.get(k); if (!c) LCELL.set(k, c = { cx: (Math.floor(l.x / CELL) + .5) * CELL, cz: (Math.floor(l.z / CELL) + .5) * CELL, old: [], wall: [], idx: [] }); c.old.push(l); c.idx.push(i); });
  LP.wall.forEach(l => { const k = key(l.x, l.z); let c = LCELL.get(k); if (!c) LCELL.set(k, c = { cx: (Math.floor(l.x / CELL) + .5) * CELL, cz: (Math.floor(l.z / CELL) + .5) * CELL, old: [], wall: [], idx: [] }); c.wall.push(l); });
  const S1 = 1.22; // le modèle fait 3,9 m : on le porte à 4,7 m comme les candélabres de la vieille ville
  for (const c of LCELL.values()) {
    c.g = new THREE.Group(); c.g.visible = false; g.add(c.g);
    for (const [P, list, sc] of [[P1, c.old, S1], [P2, c.wall, 1.25]]) { if (!list.length) continue;
      for (const p of P) { const im = new THREE.InstancedMesh(p.geo, p.mat, list.length);
        list.forEach((l, i) => { dummy.position.set(l.x, l.y, l.z); dummy.rotation.set(0, l.a, 0); dummy.scale.setScalar(sc); dummy.updateMatrix(); M.multiplyMatrices(dummy.matrix, p.m); im.setMatrixAt(i, M); });
        dummy.scale.setScalar(1); im.castShadow = QKEY === 'high' || QKEY === 'ultra'; im.receiveShadow = true; im.computeBoundingSphere(); c.g.add(im); } }
  }
  // suspensions de géraniums sous la traverse d'un lampadaire sur trois
  const baskets = LP.old.filter((l, i) => hash(l.x * .3 + l.z) < .33);
  if (baskets.length) { const bg = merge([lathe([[0, -.42], [.13, -.38], [.18, -.25], [.185, -.2], [0, -.2]], 10), new THREE.CylinderGeometry(.006, .006, .2, 3).translate(0, -.1, 0)]), fl = new THREE.IcosahedronGeometry(.15, 0);
    const pts = []; baskets.forEach(l => { for (const s of [-1, 1]) pts.push({ x: l.x + Math.cos(l.a) * s * .33 * S1, y: l.y + 2.67 * S1 - .14, z: l.z - Math.sin(l.a) * s * .33 * S1, a: l.a }); });
    const bm = inst(bg, new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: .6 }), pts, 1, false), fm2 = inst(fl, new THREE.MeshStandardMaterial({ color: 0xd8304a, roughness: .8 }), pts.map(p => ({ ...p, y: p.y - .16 })), 1, false);
    const lf = inst(new THREE.IcosahedronGeometry(.19, 0), new THREE.MeshStandardMaterial({ color: 0x3a7a2c, roughness: .85 }), pts.map(p => ({ ...p, y: p.y - .27 })), 1, false); g.add(bm, fm2, lf); LP.baskets = pts.length; }
  LP.cells = LCELL; LP.ready = true; LP.n = { old: LP.old.length, modern: LP.modern.length, wall: LP.wall.length };
  for (const li of document.querySelectorAll('li')) if (/Poly Haven/.test(li.textContent) && !li.parentNode.querySelector('.cr-lamp')) { const e = document.createElement('li'); e.className = 'cr-lamp'; e.textContent = 'Mobilier urbain, lampadaires « Street Lamp 01 » et « Street Lamp 02 » : Poly Haven (polyhaven.com), licence CC0.'; li.after(e); }
}
const Z = new THREE.Matrix4().makeScale(0, 0, 0);
function lampsTick(R) {
  if (!LP.ready) return;
  // nuit : même interrupteur que les anciens lampadaires (env.js règle leur intensité)
  const hm = W.lampMeshes && W.lampMeshes[0], on = hm ? hm.material.emissiveIntensity > 1 : false, k = on ? 2.6 : 0;
  if (GLOW.emissiveIntensity !== k) { GLOW.emissiveIntensity = k; GLOW_LED.emissiveIntensity = on ? 2.2 : 0; for (const m of LP.glow) m.emissiveIntensity = on ? 3 : 0; }
  let changed = false;
  for (const [k2, c] of LP.cells) { const v = cp.y < 300 && Math.hypot(c.cx - cp.x, c.cz - cp.z) < R; if (v !== c.g.visible) { c.g.visible = v; changed = true; } }
  if (!changed) return;
  const [fm, fgl] = LP.far;
  for (const c of LP.cells.values()) for (let j = 0; j < c.idx.length; j++) { const i = c.idx[j], l = c.old[j];
    if (c.g.visible) { fm.setMatrixAt(i, Z); fgl.setMatrixAt(i, Z); } else { dummy.position.set(l.x, l.y, l.z); dummy.rotation.set(0, l.a, 0); dummy.updateMatrix(); fm.setMatrixAt(i, dummy.matrix); fgl.setMatrixAt(i, dummy.matrix); } }
  fm.instanceMatrix.needsUpdate = fgl.instanceMatrix.needsUpdate = true;
}
