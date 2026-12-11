// v40 : ruelles plus vivantes. Lanternes murales sur les façades des ruelles et passages piétons,
// lampes suspendues au-dessus du Rôtillon et des ruelles (câble tendu entre les façades),
// toit en bois des Escaliers du Marché (escaliers couverts réels), grilles d'égout dans les rigoles.
// Tout est fusionné en quelques maillages ; les verres s'allument la nuit.
import { THREE, scene, QKEY, hash } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, terrainH, solidAt } from './world.js';
import { ENV } from './env.js';

const R = { root: null, glass: null, glow: null, n: { wall: 0, hang: 0, roof: 0, grates: 0 } };
const std = (color, r = .7, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...o });
function put(list, geo, x, y, z, ry = 0, rx = 0) { const g = geo.clone(); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); list.push(g); }
function mesh(list, m, shadow) { if (!list.length) return null; const me = new THREE.Mesh(mergeGeometries(list), m); me.castShadow = !!shadow; me.receiveShadow = true; me.matrixAutoUpdate = false; R.root.add(me); return me; }

// cherche une façade de chaque côté d'un point de la ruelle (jusqu'à 5 m du bord)
function wallSide(x, z, nx, nz, hw, y) {
  for (let d = hw; d < hw + 5; d += .35) if (solidAt(x + nx * d, z + nz * d, y + 3)) return d;
  return 0;
}

export function buildRuelles() {
  if (R.root) return R.n;
  R.root = new THREE.Group(); R.root.name = 'ruelles'; scene.add(R.root);
  const low = QKEY === 'low';
  const metal = [], glass = [], cable = [], wood = [], tiles = [], grates = [], glowPts = [];
  const bracket = new THREE.BoxGeometry(.05, .05, .55), cage = new THREE.BoxGeometry(.3, .42, .3), capG = new THREE.ConeGeometry(.26, .2, 4), pane = new THREE.BoxGeometry(.24, .32, .24);
  const shade = new THREE.ConeGeometry(.3, .22, 12, 1, true), bulb = new THREE.SphereGeometry(.09, 8, 6);
  const lim = W.play + 30, used = [];
  const free = (x, z, r) => !used.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < r * r);
  for (const r of W.roads) {
    if (r.car || r.w > 5.5 || r.bridge) continue;
    const ruelle = /^(Rue du Rôtillon|Ruelle|Rue Mercerie|Rue de la Louve|Rue Centrale|Passage|Rue du Pré|Rue Saint-Etienne)/.test(r.n || '');
    let acc = 0;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az); if (L < 1) continue;
      const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx, hw = r.w / 2;
      for (let t = (11 - acc % 11) % 11; t < L; t += 11) {
        const x = ax + tx * t, z = az + tz * t; if (Math.abs(x) > lim || Math.abs(z) > lim) continue;
        const y = terrainH(x, z), k = hash(x * 1.3 + z * .7);
        // lanterne murale (côté alterné, sinon l'autre)
        let side = k < .5 ? 1 : -1, d = wallSide(x, z, nx * side, nz * side, hw, y);
        if (!d) { side = -side; d = wallSide(x, z, nx * side, nz * side, hw, y); }
        if (d && free(x, z, 7)) {
          used.push([x, z]);
          const wx = x + nx * side * (d - .05), wz = z + nz * side * (d - .05), a = Math.atan2(nx * side, nz * side);
          const lx = wx - nx * side * .5, lz = wz - nz * side * .5, ly = y + 3.5;
          put(metal, bracket, (wx + lx) / 2, ly + .32, (wz + lz) / 2, a);
          put(metal, cage, lx, ly, lz, a); put(metal, capG, lx, ly + .3, lz, a + Math.PI / 4);
          put(glass, pane, lx, ly, lz, a); glowPts.push(lx, ly, lz); R.n.wall++;
          // lampe suspendue entre les deux façades dans les ruelles connues
          const d2 = ruelle ? wallSide(x, z, -nx * side, -nz * side, hw, y) : 0;
          if (d2 && d + d2 < 13 && hash(x - z) < .7) {
            const ox = x - nx * side * d2, oz = z - nz * side * d2, mx = (wx + ox) / 2, mz = (wz + oz) / 2, span = d + d2, hy = y + 5.6;
            for (const [px, pz] of [[wx, wz], [ox, oz]]) { const c = new THREE.CylinderGeometry(.012, .012, span / 2 + .1, 3); c.rotateZ(Math.PI / 2); c.rotateY(a + Math.PI / 2); c.translate((px + mx) / 2, hy + .25, (pz + mz) / 2); cable.push(c); }
            put(metal, shade, mx, hy, mz); put(glass, bulb, mx, hy - .08, mz); glowPts.push(mx, hy - .1, mz); R.n.hang++;
          }
        }
        // grille d'égout au bord de la rigole
        if (!low && k > .8) { const gx = x + nx * (hw - .25), gz = z + nz * (hw - .25); const g = new THREE.BoxGeometry(.3, .02, .5); g.rotateY(Math.atan2(tx, tz)); g.translate(gx, terrainH(gx, gz) + .13, gz); grates.push(g); R.n.grates++; }
      }
      acc += L;
    }
  }
  // toit des Escaliers du Marché (piliers et charpente en bois, tuiles)
  const esc = W.roads.filter(r => r.n === 'Escaliers du Marché');
  for (const r of esc) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az); if (L < .5) continue;
    const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx, a = Math.atan2(tx, tz), n = Math.max(1, Math.ceil(L / 2.4)), hw = Math.max(1.3, r.w / 2 + .2);
    for (let k = 0; k < n; k++) {
      const tm = (k + .5) * L / n, x = ax + tx * tm, z = az + tz * tm, y = terrainH(x, z), seg = L / n + .25;
      for (const s of [-1, 1]) {
        const px = x + nx * s * hw, pz = z + nz * s * hw, post = new THREE.BoxGeometry(.16, 2.7, .16); post.translate(px, terrainH(px, pz) + 1.35, pz); wood.push(post);
        const beam = new THREE.BoxGeometry(.14, .18, seg); beam.rotateY(a); beam.translate(px, y + 2.75, pz); wood.push(beam);
        const roof = new THREE.BoxGeometry(hw + .55, .07, seg + .05); roof.translate(s * (hw + .55) / 2, 0, 0); roof.rotateZ(s * -.5); roof.rotateY(a); roof.translate(x, y + 3.1, z); tiles.push(roof);
      }
      const ridge = new THREE.BoxGeometry(.2, .2, seg); ridge.rotateY(a); ridge.translate(x, y + 3.15, z); wood.push(ridge);
      R.n.roof++;
    }
  }
  mesh(metal, std(0x1d2024, .45, .7), !low);
  R.glass = mesh(glass, std(0xfff1d0, .3, 0, { emissive: 0xffc070, emissiveIntensity: 0 }));
  mesh(cable, std(0x111111, .8));
  mesh(wood, std(0x5a3d26, .85), !low);
  mesh(tiles, std(0x9a5a40, .8, 0, { side: THREE.DoubleSide }), !low);
  mesh(grates, std(0x2a2c2e, .5, .6));
  // halos des lanternes la nuit
  if (glowPts.length) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,225,160,.95)'); g.addColorStop(.25, 'rgba(255,185,90,.4)'); g.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    R.glow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(glowPts, 3)),
      new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: 0xffd6a0, size: 2.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    R.glow.frustumCulled = false; R.root.add(R.glow);
  }
  return R.n;
}

let last = -1;
export function ruellesTick() {
  if (!R.root) return;
  const night = Math.max(0, Math.min(1, (Math.abs(ENV.hour - 12) - 5) / 3)), v = Math.round(night * 20) / 20;
  if (v === last) return; last = v;
  if (R.glass) R.glass.material.emissiveIntensity = .15 + v * 2.2;
  if (R.glow) R.glow.material.opacity = v * .85;
}
export const RUELLES_DBG = R;
