// v67 : kit route Grab3D (CC0, grab3d.com) posé sur les chaussées planes des 5 villes.
// Plaques d'égout et grilles d'eau : images vues de dessus des modèles Grab3D (assets/grab3d/regards.jpg),
// posées à plat sur la chaussée (2 appels de dessin). Glissières, flèches au sol, bateaux de trottoir et blocs béton :
// modèles allégés (assets/grab3d/kit-route.glb.b64.txt, 5 700 sommets en tout), en instances (1 appel par modèle).
// Choix de Toledo (14 déc.) : tout le kit sauf les ralentisseurs.
import { THREE } from './core.js';

let packP = null, decalMat = null;
// attributs quantifiés (Int16 normalisés) -> Float32, sinon applyMatrix4 écrête tout à ±1 m
function toFloat(src) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) { const n = a.count, s = a.itemSize, f = new Float32Array(n * s); const get = [a.getX, a.getY, a.getZ, a.getW]; for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) f[i * s + c] = get[c].call(a, i); g.setAttribute(k, new THREE.BufferAttribute(f, s)); }
  if (src.index) g.setIndex(src.index.clone());
  return g;
}
function kitPack() {
  return packP ??= (async () => {
    const [{ GLTFLoader }, res] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), fetch('assets/grab3d/kit-route.glb.b64.txt')]);
    if (!res.ok) throw new Error('kit-route HTTP ' + res.status);
    const raw = atob((await res.text()).trim()), b = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const g = await new GLTFLoader().parseAsync(b.buffer, 'assets/grab3d/');
    const parts = {}; g.scene.updateMatrixWorld(true); // les nœuds quantifiés portent leur échelle : on lit les vraies dimensions
    for (const name of ['rail', 'hwrail', 'arrow', 'ramp', 'jersey']) {
      const n = g.scene.getObjectByName(name); if (!n) continue;
      const geos = [], mats = [];
      n.traverse(o => { if (o.isMesh) { const ge = toFloat(o.geometry).applyMatrix4(o.matrixWorld); if (!ge.attributes.normal) ge.computeVertexNormals(); geos.push(ge); mats.push(o.material); } });
      if (!geos.length) continue;
      // le modèle « flèches » est une planche de 6 flèches (vers +X) rangées le long de Z : on garde la flèche droite (3e)
      if (name === 'arrow') for (let k = 0; k < geos.length; k++) geos[k] = slotZ(geos[k], -2.1, -.1);
      // un seul maillage par modèle : on garde la plus grosse géométrie et son matériau, les autres sont fusionnées si même matériau
      const box = new THREE.Box3(); geos.forEach(ge => { ge.computeBoundingBox(); box.union(ge.boundingBox); });
      const c = box.getCenter(new THREE.Vector3());
      geos.forEach(ge => ge.translate(-c.x, -box.min.y, -c.z));
      parts[name] = { geos, mats, size: box.getSize(new THREE.Vector3()) };
    }
    return parts;
  })().catch(e => { console.warn('kit route', e); packP = null; throw e; });
}
// garde les triangles dont le centre est entre z0 et z1
function slotZ(ge, z0, z1) {
  const g = ge.index ? ge.toNonIndexed() : ge, p = g.attributes.position, keep = [];
  for (let t = 0; t < p.count; t += 3) { const zc = (p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) / 3; if (zc > z0 && zc < z1) keep.push(t); }
  const out = new THREE.BufferGeometry();
  for (const k in g.attributes) {
    const a = g.attributes[k], n = a.itemSize, arr = new Float32Array(keep.length * 3 * n);
    keep.forEach((t, i) => { for (let v = 0; v < 3; v++) for (let c = 0; c < n; c++) arr[(i * 3 + v) * n + c] = a.getComponent(t + v, c); });
    out.setAttribute(k, new THREE.BufferAttribute(arr, n));
  }
  return out;
}
function decals() {
  if (decalMat) return decalMat;
  const t = new THREE.TextureLoader().load('assets/grab3d/regards.jpg'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  decalMat = new THREE.MeshStandardMaterial({ map: t, roughness: .55, metalness: .35, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -10, depthWrite: false });
  return decalMat;
}
// plaque (u0 = 0) ou grille (u0 = .5) : carré texturé à plat
function decalGeo(u0, size) {
  const g = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * .5);
  return g;
}
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

/**
 * roads : [{p, w, drive, motorway?}] ; surf(x,z) : hauteur de la chaussée (null hors chaussée) ; ground(x,z) : sol ;
 * crossings : [{x,z,a,w}] (passages piétons) ; bridges : [{A,B,w}] (bouts de ponts) ; limits : nombre maximum par objet
 */
export function planRoadKit({ roads, surf, ground, crossings = [], bridges = [], low = false }) {
  const plan = { manhole: [], drain: [], arrow: [], ramp: [], rail: [], jersey: [] };
  const L = low ? { manhole: 90, drain: 90, arrow: 24, ramp: 40, rail: 60, jersey: 16 } : { manhole: 220, drain: 220, arrow: 60, ramp: 90, rail: 140, jersey: 30 };
  const push = (k, o) => { if (plan[k].length < L[k] && Number.isFinite(o.y)) plan[k].push(o); };
  // extrémités des chaussées : carrefour (une autre rue y arrive) ou cul-de-sac
  const ends = [];
  for (const r of roads) if (r.drive) for (const e of [0, 1]) { const p = e ? r.p[r.p.length - 1] : r.p[0]; ends.push({ r, e, x: p[0], z: p[1] }); }
  const joined = (x, z, self) => ends.some(o => o.r !== self && Math.hypot(o.x - x, o.z - z) < 3) ||
    roads.some(o => o !== self && o.drive && o.p.some(q => Math.hypot(q[0] - x, q[1] - z) < o.w / 2 + 1));
  for (const r of roads) {
    if (!r.drive || r.p.length < 2) continue;
    const hw = r.w / 2; let acc = hash(r.p[0][0], r.p[0][1]) * 30;
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1], b = r.p[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .5) continue;
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = -uz, nz = ux, ang = Math.atan2(ux, uz);
      for (let t = 0; t < len; t += 1) {
        acc += 1; const x = a[0] + ux * t, z = a[1] + uz * t;
        if (r.w >= 5 && acc % 41 < 1) { const o = hw * .32 * (hash(x, z) < .5 ? -1 : 1), px = x + nx * o, pz = z + nz * o; push('manhole', { x: px, z: pz, y: surf(px, pz), a: ang }); }
        if (r.w >= 5 && !r.motorway && acc % 29 < 1) { const s = hash(z, x) < .5 ? -1 : 1, px = x + nx * s * (hw - .3), pz = z + nz * s * (hw - .3); push('drain', { x: px, z: pz, y: surf(px, pz), a: ang }); }
        // glissières : autoroute et chaussée au bord d'un talus (sol 1,5 m plus bas à 2 m du bord)
        if (acc % 4 < 1) for (const s of [-1, 1]) {
          const ex = x + nx * s * (hw + .45), ez = z + nz * s * (hw + .45), ys = surf(x, z); if (ys == null) continue;
          const drop = ys - ground(x + nx * s * (hw + 2.5), z + nz * s * (hw + 2.5));
          if (r.motorway ? s > 0 || drop > .8 : drop > 1.5) push('rail', { x: ex, z: ez, y: ys, a: ang + Math.PI / 2 + (s > 0 ? Math.PI : 0), m: r.motorway }); // glissière dans l'axe, face à la chaussée
        }
      }
    }
    // flèches au sol 14 m avant un carrefour, voie de droite, sur les rues larges
    if (r.w >= 7) for (const e of [0, 1]) {
      const P = e ? r.p : [...r.p].reverse(), end = P[P.length - 1]; if (!joined(end[0], end[1], r)) continue;
      let need = 14;
      for (let i = P.length - 1; i > 0; i--) {
        const a = P[i], b = P[i - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < need) { need -= len; continue; }
        const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, x = a[0] + ux * need, z = a[1] + uz * need;
        const nx = uz, nz = -ux, px = x + nx * r.w * .25, pz = z + nz * r.w * .25; // voie de droite dans le sens vers le carrefour
        push('arrow', { x: px, z: pz, y: surf(px, pz), a: Math.atan2(uz, -ux) }); break; // la flèche du modèle pointe vers +X : on la tourne vers le carrefour
      }
    }
    // blocs béton : cul-de-sac qui finit sur un talus ou un mur
    for (const e of [0, 1]) {
      const P = e ? r.p : [...r.p].reverse(), q = P[P.length - 1], p = P[P.length - 2], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      if (joined(q[0], q[1], r)) continue;
      const ux = (q[0] - p[0]) / len, uz = (q[1] - p[1]) / len, ys = surf(q[0] - ux * .8, q[1] - uz * .8); if (ys == null) continue;
      const beyond = ground(q[0] + ux * 4, q[1] + uz * 4); if (!(Math.abs(beyond - ys) > 1.2)) continue;
      for (let k = -1; k <= 1; k++) if (Math.abs(k * 3.3) < hw) push('jersey', { x: q[0] - ux * .8 + uz * k * 3.3, z: q[1] - uz * .8 - ux * k * 3.3, y: ys, a: Math.atan2(ux, uz) }); // en travers de la rue
    }
  }
  // bateaux de trottoir des deux côtés de chaque passage piéton
  for (const c of crossings) for (const s of [-1, 1]) {
    const tx = Math.sin(c.a), tz = Math.cos(c.a), nx = -tz, nz = tx, o = c.w / 2 + 1.05, x = c.x + nx * s * o, z = c.z + nz * s * o;
    const y = surf(c.x + nx * s * (c.w / 2 - .3), c.z + nz * s * (c.w / 2 - .3)); if (y == null) continue;
    push('ramp', { x, z, y, a: c.a + (s > 0 ? -Math.PI / 2 : Math.PI / 2) });
  }
  // glissières sur les rampes d'accès aux ponts (8 m de chaque côté des culées)
  for (const b of bridges) if (b.rails) for (const [P, Q] of [[b.A, b.B], [b.B, b.A]]) {
    const L2 = Math.hypot(Q[0] - P[0], Q[1] - P[1]) || 1, ux = (P[0] - Q[0]) / L2, uz = (P[1] - Q[1]) / L2, nx = -uz, nz = ux;
    for (let t = 2; t <= 10; t += 4) for (const s of [-1, 1]) {
      const x = P[0] + ux * t + nx * s * (b.w / 2 - .6), z = P[1] + uz * t + nz * s * (b.w / 2 - .6), y = surf(P[0] + ux * t, P[1] + uz * t);
      push('rail', { x, z, y, a: Math.atan2(ux, uz) + Math.PI / 2 + (s > 0 ? Math.PI : 0) });
    }
  }
  return plan;
}

/** Construit les instances (asynchrone : le paquet se charge en arrière-plan, le jeu n'attend pas). */
export function buildRoadKit(parent, plan, name = 'ville') {
  const group = new THREE.Group(); group.name = name + ' · kit route Grab3D'; parent.add(group);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const place = (geo, mat, list, lift = 0, scale = null, order = 0) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { e.set(0, o.a || 0, 0); q.setFromEuler(e); v.set(o.x, o.y + lift, o.z); M.compose(v, q, scale || one); im.setMatrixAt(i, M); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.renderOrder = order; group.add(im); return im;
  };
  const dm = decals();
  place(decalGeo(0, .8), dm, plan.manhole, .012, null, 4);
  place(decalGeo(.5, .5), dm, plan.drain, .012, null, 4);
  kitPack().then(parts => {
    // dessinés après les chaussées (qui n'écrivent pas la profondeur et sont décalées vers la caméra) : jamais recouverts
    const model = (k, list, scale, lift = 0, flat = false) => { const P = parts[k]; if (!P || !list.length) return; P.geos.forEach((g, i) => { let m = P.mats[i]; if (flat) { m = m.clone(); m.polygonOffset = true; m.polygonOffsetFactor = -8; m.polygonOffsetUnits = -10; } place(g, m, list, lift, scale, 5); }); };
    model('arrow', plan.arrow, new THREE.Vector3(.9, 1, 1), .03, true);
    model('ramp', plan.ramp, null, -.01);
    model('jersey', plan.jersey, null, 0);
    const rails = plan.rail;
    model('hwrail', rails, null, 0);
  }).catch(() => {});
  return group;
}
