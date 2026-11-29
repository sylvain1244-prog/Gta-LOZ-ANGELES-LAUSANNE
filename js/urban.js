// Mobilier urbain et atmosphère (repris de l'épisode ChatGPT « Living Lausanne », adapté à notre moteur) :
// potelets, poubelles, bacs à fleurs, plaques d'égout (instanciés), halo des lampadaires, nuages,
// et 2 lumières dynamiques réutilisées autour du joueur la nuit (qualité HIGH seulement).
import { THREE, scene, Q, QKEY, hash } from './core.js';
import { W, LAMPS, terrainH, solidAt } from './world.js';
import { ENV } from './env.js';

let root = null, glow = null, clouds = null, lights = [], clock = 0, el = 0;
const dummy = new THREE.Object3D();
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
  const posts = [], caps = [], bins = [], planters = [], leaves = [], covers = [], used = new Set();
  for (const r of W.roads) {
    if (!r.car || r.bridge || r.w < 5) continue;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 8) continue;
      for (let t = 4; t < L - 3; t += low ? 20 : 12) {
        const x = ax + dx * t / L, z = az + dz * t / L, a = Math.atan2(dx, dz);
        if (Math.abs(x) > W.play + 40 || Math.abs(z) > W.play + 40) continue;
        if (hash(x + z) < .3) covers.push({ x, y: terrainH(x, z) + .115, z, a });
        const side = hash(x * 1.7 - z) < .5 ? 1 : -1, px = x + dz / L * (r.w / 2 + 1.1) * side, pz = z - dx / L * (r.w / 2 + 1.1) * side, py = terrainH(px, pz), key = Math.round(px / 4) + ':' + Math.round(pz / 4);
        if (used.has(key) || onRoad(px, pz) || solidAt(px, pz, py + 1)) continue; used.add(key);
        const h = hash(px * 3 + pz);
        if (h < .4) { posts.push({ x: px, y: py + .48, z: pz }); caps.push({ x: px, y: py + .96, z: pz }); }
        else if (h < .62) bins.push({ x: px, y: py + .45, z: pz });
        else if (h < .74) { planters.push({ x: px, y: py + .23, z: pz, a }); leaves.push({ x: px, y: py + .72, z: pz }); }
      }
    }
  }
  batch(new THREE.CylinderGeometry(.065, .09, .96, 8), mat(0x38414a, .4, .7), posts);
  batch(new THREE.SphereGeometry(.09, 8, 5), mat(0xbfc6cb, .3, .7), caps);
  batch(new THREE.CylinderGeometry(.24, .2, .9, 10), mat(0x33453e, .65, .3), bins, !low);
  batch(new THREE.BoxGeometry(.85, .46, .85), mat(0x8b8175), planters, !low);
  batch(new THREE.IcosahedronGeometry(.46, 1), mat(0x416b35, .9), leaves, !low);
  batch(new THREE.CylinderGeometry(.32, .32, .02, 14), mat(0x41454b, .6, .6), covers);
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
  return { posts: posts.length, bins: bins.length, planters: planters.length, covers: covers.length };
}
export function updateUrban(dt, focus) {
  if (!root) return; el += dt; clock += dt;
  const night = Math.max(0, Math.min(1, (Math.abs(ENV.hour - 12) - 5) / 3));
  glow.material.opacity = night * .8;
  clouds.material.opacity = (ENV.weather === 'clair' ? .32 : .55) * (1 - night * .8); clouds.rotation.y = el * .0008;
  if (clock < .35 || !lights.length) return; clock = 0;
  const near = night > .15 ? LAMPS.map(p => ({ p, d: (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2 })).filter(v => v.d < 2500).sort((a, b) => a.d - b.d).slice(0, lights.length) : [];
  lights.forEach((l, i) => { const p = near[i]?.p; l.intensity = p ? night * 45 : 0; if (p) l.position.set(p.x, p.y + 4.7, p.z); });
}
