// Mobilier urbain et atmosphère (repris de l'épisode ChatGPT « Living Lausanne », adapté à notre moteur) :
// potelets, poubelles, bacs à fleurs, plaques d'égout (instanciés), halo des lampadaires, nuages,
// et 2 lumières dynamiques réutilisées autour du joueur la nuit (qualité HIGH seulement).
import { THREE, scene, Q, QKEY, hash } from './core.js';
import { W, LAMPS, terrainH, solidAt, addObstacle, inPlay } from './world.js';
import { PROPS, FOUNTAINS, TROLLEY_STREETS } from './lausanne.js';
import { ENV } from './env.js';
import { buildStreetLife, updateStreetLife } from './streetlife.js';

let root = null, glow = null, clouds = null, lights = [], clock = 0, el = 0;
const dummy = new THREE.Object3D();
function mergeG(list) { // fusion simple (même attributs position/normal/uv) sans dépendance
  const geos = list.map(g => g.index ? g.toNonIndexed() : g), out = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'uv']) { let n = 0; geos.forEach(g => n += g.attributes[a].array.length); const arr = new Float32Array(n); let o = 0; geos.forEach(g => { arr.set(g.attributes[a].array, o); o += g.attributes[a].array.length; }); out.setAttribute(a, new THREE.BufferAttribute(arr, a === 'uv' ? 2 : 3)); }
  return out;
}
const free = (onRoad, x, z) => !onRoad(x, z) && !solidAt(x, z, terrainH(x, z) + 1);
// V11 : fontaines de Lausanne sur les places (bassin octogonal en molasse, colonne, jets d'eau) ;
// Place de la Palud : Fontaine de la Justice, colonne et statue polychrome
function buildFountains(onRoad) {
  const stone = mat(0xc8bfa8, .82), water = new THREE.MeshStandardMaterial({ color: 0x3f7f9a, roughness: .08, metalness: .1, transparent: true, opacity: .85 });
  const basins = [], cols = [], tops = [], justice = [];
  for (const f of FOUNTAINS) {
    if (!inPlay(f.x, f.z, 40)) continue;
    // cherche un emplacement libre (ni chaussée, ni bâtiment) en spirale autour du centre de la place
    let p = null;
    for (let r = 0; r < 24 && !p; r += 1.5) for (let k = 0; k < 12 && !p; k++) { const a = k / 12 * Math.PI * 2, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; if ([[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([dx, dz]) => free(onRoad, x + dx, z + dz))) p = { x, z }; }
    if (!p) continue;
    let y = 1e9; for (const [dx, dz] of [[0, 0], [1.7, 0], [-1.7, 0], [0, 1.7], [0, -1.7]]) y = Math.min(y, terrainH(p.x + dx, p.z + dz));
    basins.push({ x: p.x, y, z: p.z, a: hash(p.x) * 3 }); cols.push({ x: p.x, y, z: p.z }); tops.push({ x: p.x, y: y + .62, z: p.z });
    if (f.justice) justice.push({ x: p.x, y, z: p.z, a: 0 });
    const poly = []; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; poly.push([p.x + Math.cos(a) * 1.75, p.z + Math.sin(a) * 1.75]); }
    addObstacle(poly, y - 1, y + .75);
  }
  batch(new THREE.CylinderGeometry(1.75, 1.85, .75, 8).translate(0, .375, 0), stone, basins, true);
  batch(new THREE.CylinderGeometry(1.5, 1.5, .02, 8), water, tops);
  batch(mergeG([new THREE.CylinderGeometry(.22, .28, 1.9, 8).translate(0, 1.2, 0), new THREE.CylinderGeometry(.34, .34, .14, 8).translate(0, 2.2, 0), new THREE.SphereGeometry(.18, 8, 6).translate(0, 2.4, 0),
    new THREE.CylinderGeometry(.03, .03, .5, 5).rotateZ(Math.PI / 2).translate(.4, 1.5, 0), new THREE.CylinderGeometry(.03, .03, .5, 5).rotateZ(Math.PI / 2).translate(-.4, 1.5, 0)]), stone, cols, true);
  if (justice.length) { // statue de la Justice : robe bleue, manteau rouge, glaive et balance dorés
    batch(new THREE.CylinderGeometry(.18, .28, 1.4, 8).translate(0, 3.6, 0), mat(0x2d4f9a, .6), justice, true);
    batch(new THREE.CylinderGeometry(.2, .23, .5, 8).translate(0, 4.2, 0), mat(0xa52a2a, .6), justice);
    batch(mergeG([new THREE.SphereGeometry(.14, 8, 6).translate(0, 4.6, 0), new THREE.BoxGeometry(.04, .8, .04).translate(.3, 4.7, 0), new THREE.BoxGeometry(.5, .03, .03).translate(-.3, 4.5, 0)]), mat(0xd4af37, .3, .8), justice);
    batch(new THREE.CylinderGeometry(.3, .3, 3, 8).translate(0, 1.5, 0), stone, justice, true);
  }
  return basins.length;
}
// V11 : lignes aériennes des trolleybus TL (bible : caténaires doubles) sur les grands axes, poteaux tous les ~32 m
function buildTrolleyWires() {
  const pts = [], poles = [], low = QKEY === 'low';
  const yAt = (r, x, z) => (r.bridge ? r.bridge.deckAt(x, z) ?? terrainH(x, z) : terrainH(x, z));
  let len = 0;
  for (const r of W.roads) {
    if (!r.car || !TROLLEY_STREETS.has(r.n)) continue;
    const hw = r.w / 2, lanes = r.w >= 7 ? [-r.w / 4, r.w / 4] : [0];
    let acc = 0;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az); if (L < .5) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux, n = Math.max(1, Math.ceil(L / 6));
      if (!inPlay(ax, az, 60)) continue;
      for (let k = 0; k < n; k++) {
        const t0 = k * L / n, t1 = (k + 1) * L / n, x0 = ax + ux * t0, z0 = az + uz * t0, x1 = ax + ux * t1, z1 = az + uz * t1;
        const y0 = yAt(r, x0, z0) + 5.9, y1 = yAt(r, x1, z1) + 5.9;
        for (const o of lanes) for (const w of [-.3, .3]) pts.push(x0 + nx * (o + w), y0, z0 + nz * (o + w), x1 + nx * (o + w), y1, z1 + nz * (o + w));
        acc += t1 - t0; len += t1 - t0;
        if (acc > 32) { acc = 0; // portique : deux poteaux et un câble transversal
          for (const s of [-1, 1]) { const px = x1 + nx * (hw + .9) * s, pz = z1 + nz * (hw + .9) * s; if (!solidAt(px, pz, terrainH(px, pz) + 1)) poles.push({ x: px, y: yAt(r, x1, z1), z: pz }); }
          pts.push(x1 - nx * (hw + .9), y1 + .25, z1 - nz * (hw + .9), x1 + nx * (hw + .9), y1 + .25, z1 + nz * (hw + .9));
        }
      }
    }
  }
  if (!pts.length) return 0;
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  root.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1a1c1f, transparent: true, opacity: low ? .6 : .85 })));
  batch(new THREE.CylinderGeometry(.09, .13, 6.4, 6).translate(0, 3.2, 0), mat(0x3d4a44, .5, .6), poles, !low);
  return Math.round(len) / 1000;
}
// V11 : places de parc en zone bleue (bible : peinture bleue #1D4ED8) le long des rues de quartier
function buildBlueZones(onRoad) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 160; const x = c.getContext('2d');
  x.clearRect(0, 0, 64, 160); x.strokeStyle = '#2a5cf0'; x.lineWidth = 6; x.strokeRect(3, 3, 58, 154);
  const tex = new THREE.CanvasTexture(c), list = [];
  for (const r of W.roads) {
    if (!r.car || r.bridge || r.w < 4.5 || r.w > 9.5 || TROLLEY_STREETS.has(r.n)) continue;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az); if (L < 14) continue;
      if (hash(ax * .3 + az) > .6) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, s = hash(bx + bz) < .5 ? 1 : -1, nx = -uz * s, nz = ux * s;
      for (let t = 6; t < L - 6; t += 5.2) {
        const px = ax + ux * t + nx * (r.w / 2 - 1.1), pz = az + uz * t + nz * (r.w / 2 - 1.1);
        if (!inPlay(px, pz, 30)) continue;
        const yF = terrainH(px + ux * 2, pz + uz * 2), yB = terrainH(px - ux * 2, pz - uz * 2);
        list.push({ x: px, z: pz, y: terrainH(px, pz) + .13, a: Math.atan2(ux, uz), pitch: -Math.atan2(yF - yB, 4) });
      }
    }
  }
  if (!list.length) return 0;
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .3, depthWrite: false, roughness: .6, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -8 }), list.length);
  const o = new THREE.Object3D(); o.rotation.order = 'YXZ';
  list.forEach((b, i) => { o.position.set(b.x, b.y, b.z); o.rotation.set(b.pitch, b.a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.renderOrder = 4; im.receiveShadow = true; root.add(im);
  return list.length;
}
const mat = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
function batch(geo, m, items, shadow) {
  if (!items.length) return null;
  const im = new THREE.InstancedMesh(geo, m, items.length);
  items.forEach((p, i) => { dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, p.a || 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
  im.castShadow = !!shadow; im.receiveShadow = true; root.add(im); return im;
}
function roadGrid() { // cases de 3 m occupées par une chaussée (évite de poser un objet sur la route)
  const S = new Set();
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.5), rad = r.w / 2;
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (let dx = -rad; dx <= rad; dx += 1.5) for (let dz = -rad; dz <= rad; dz += 1.5) S.add(Math.floor((x + dx) / 1.5) + ',' + Math.floor((z + dz) / 1.5)); }
  }
  return (x, z) => S.has(Math.floor(x / 1.5) + ',' + Math.floor(z / 1.5));
}
export function buildUrban() {
  if (root) return; root = new THREE.Group(); root.name = 'mobilier urbain'; scene.add(root);
  const onRoad = roadGrid(), low = QKEY === 'low';
  const posts = [], caps = [], bins = [], planters = [], leaves = [], covers = [], hyd = [], posta = [], used = new Set();
  for (const r of W.roads) {
    if (!r.car || r.bridge || r.w < 5) continue;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 8) continue;
      // V11 : borne hydrante tous les ~60 m environ, au bord du trottoir
      for (let t = 9 + hash(ax + bz) * 20; t < L - 3; t += 60) {
        const s2 = hash(ax * 2.3 + t) < .5 ? 1 : -1, hx = ax + dx * t / L + dz / L * (r.w / 2 + 1.7) * s2, hz = az + dz * t / L - dx / L * (r.w / 2 + 1.7) * s2;
        if (inPlay(hx, hz, 40) && !onRoad(hx, hz) && !solidAt(hx, hz, terrainH(hx, hz) + 1)) hyd.push({ x: hx, y: terrainH(hx, hz), z: hz, a: Math.atan2(dx, dz) });
      }
      for (let t = 4; t < L - 3; t += low ? 20 : 12) {
        const x = ax + dx * t / L, z = az + dz * t / L, a = Math.atan2(dx, dz);
        if (!inPlay(x, z, 40)) continue;
        if (hash(x + z) < .3) covers.push({ x, y: terrainH(x, z) + .115, z, a });
        const side = hash(x * 1.7 - z) < .5 ? 1 : -1, px = x + dz / L * (r.w / 2 + 1.1) * side, pz = z - dx / L * (r.w / 2 + 1.1) * side, py = terrainH(px, pz), key = Math.round(px / 4) + ':' + Math.round(pz / 4);
        if (used.has(key) || onRoad(px, pz) || solidAt(px, pz, py + 1)) continue; used.add(key);
        const h = hash(px * 3 + pz);
        if (h < .4) { posts.push({ x: px, y: py + .48, z: pz }); caps.push({ x: px, y: py + .96, z: pz }); }
        else if (h < .62) bins.push({ x: px, y: py + .45, z: pz });
        else if (h < .74) { planters.push({ x: px, y: py + .23, z: pz, a }); leaves.push({ x: px, y: py + .72, z: pz }); }
        else if (h < .8) posta.push({ x: px, y: py, z: pz, a: a + Math.PI / 2 * side }); // boîtes aux lettres jaunes
      }
    }
  }
  batch(new THREE.CylinderGeometry(.065, .09, .96, 8), mat(0x38414a, .4, .7), posts);
  batch(new THREE.SphereGeometry(.09, 8, 5), mat(0xbfc6cb, .3, .7), caps);
  batch(new THREE.CylinderGeometry(.24, .2, .9, 10), mat(PROPS.bin, .55, .45), bins, !low); // fonte vert foncé lausannoise
  // borne hydrante suisse : fût jaune, chapeau et sorties
  { const g = [new THREE.CylinderGeometry(.13, .15, .75, 10).translate(0, .375, 0), new THREE.CylinderGeometry(.17, .17, .1, 10).translate(0, .8, 0),
      new THREE.SphereGeometry(.12, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, .85, 0), new THREE.CylinderGeometry(.05, .05, .36, 8).rotateZ(Math.PI / 2).translate(0, .55, 0)];
    batch(mergeG(g), mat(PROPS.hydrant, .5, .2), hyd, !low); }
  // boîte aux lettres jaune sur pied, avec fente noire et bande
  { batch(mergeG([new THREE.BoxGeometry(.42, .5, .28).translate(0, 1.05, 0), new THREE.CylinderGeometry(.04, .04, .8, 6).translate(0, .4, 0)]), mat(PROPS.post, .45, .1), posta, !low);
    batch(new THREE.BoxGeometry(.3, .03, .02).translate(0, 1.18, .145), mat(0x111111, .6), posta); }
  batch(new THREE.BoxGeometry(.85, .46, .85), mat(0x8b8175), planters, !low);
  batch(new THREE.IcosahedronGeometry(.46, 1), mat(0x416b35, .9), leaves, !low);
  batch(new THREE.CylinderGeometry(.32, .32, .02, 14), mat(0x41454b, .6, .6), covers);
  const fn = buildFountains(onRoad), tl = buildTrolleyWires(), bz = buildBlueZones(onRoad);
  let life = null; try { life = buildStreetLife(root); } catch (e) { console.warn('vie de rue', e); }
  // halo autour de la tête des lampadaires (visible la nuit)
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,220,155,.9)'); g.addColorStop(.2, 'rgba(255,183,85,.4)'); g.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  glow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(LAMPS.flatMap(p => [p.x, p.y + 5.15, p.z]), 3)),
    new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: 0xffd6a0, size: 2.8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  glow.frustumCulled = false; root.add(glow);
  // nuages lointains
  const cp = []; for (let i = 0; i < 90; i++) { const a = hash(i + 20) * Math.PI * 2, r = 600 + hash(i + 200) * 1700; cp.push(Math.cos(a) * r, 300 + hash(i + 400) * 180, Math.sin(a) * r); }
  const cc = document.createElement('canvas'); cc.width = cc.height = 128; const cx = cc.getContext('2d'), cg = cx.createRadialGradient(64, 64, 5, 64, 64, 64); cg.addColorStop(0, 'rgba(255,255,255,.55)'); cg.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = cg; cx.fillRect(0, 0, 128, 128);
  clouds = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)), new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cc), size: 180, transparent: true, depthWrite: false, opacity: .35, fog: false }));
  clouds.frustumCulled = false; root.add(clouds);
  if (Q().bloom) for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffc38a, 0, 23, 2); root.add(l); lights.push(l); } // toujours visibles (intensité 0) : pas de recompilation des shaders
  return { posts: posts.length, bins: bins.length, planters: planters.length, covers: covers.length, hydrants: hyd.length, mailboxes: posta.length, fountains: fn, trolleyKm: tl, blueZones: bz, life };
}
export function updateUrban(dt, focus) {
  if (!root) return; el += dt; clock += dt;
  const night = Math.max(0, Math.min(1, (Math.abs(ENV.hour - 12) - 5) / 3));
  glow.material.opacity = night * .8; updateStreetLife(el, night);
  clouds.material.opacity = (ENV.weather === 'clair' ? .32 : .55) * (1 - night * .8); clouds.rotation.y = el * .0008;
  if (clock < .35 || !lights.length) return; clock = 0;
  const near = night > .15 ? LAMPS.map(p => ({ p, d: (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2 })).filter(v => v.d < 2500).sort((a, b) => a.d - b.d).slice(0, lights.length) : [];
  lights.forEach((l, i) => { const p = near[i]?.p; l.intensity = p ? night * 45 : 0; if (p) l.position.set(p.x, p.y + 4.7, p.z); });
}
