// Détails de façade en relief, calés exactement sur la grille de fenêtres du shader des bâtiments :
// stores de toile au-dessus des vitrines qui donnent sur une rue, balcons à garde-corps en fer forgé.
// Inspiration : ensembles XVIIe–XVIIIe de la rue de Bourg, vieille ville en molasse, arcades et vitrines du centre.
import { THREE, scene, Q, QKEY, hash } from './core.js';

export const FAC = { CW: 2.7, FH: 3.1 }; // largeur d'une travée, hauteur d'un étage (identiques au shader)
const AWN = [0x7a1f2b, 0x1f4a3a, 0x1d2b4a, 0xb08a3a, 0xe8e0cc, 0x3a3a3a, 0x8a3a1a, 0x2a5a6a];

function railTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 128); x.strokeStyle = '#fff'; x.lineCap = 'round';
  x.lineWidth = 7; x.beginPath(); x.moveTo(0, 6); x.lineTo(256, 6); x.moveTo(0, 122); x.lineTo(256, 122); x.stroke();
  x.lineWidth = 4; for (let i = 8; i < 256; i += 16) { x.beginPath(); x.moveTo(i, 6); x.lineTo(i, 122); x.stroke(); }
  x.lineWidth = 3; for (let i = 0; i < 256; i += 64) { x.beginPath(); x.ellipse(i + 32, 64, 22, 34, 0, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.arc(i + 32, 64, 8, 0, Math.PI * 2); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
// grille grossière des routes pour savoir si une vitrine donne sur la rue
function roadGrid(roads) {
  const S = new Set(), C = 3;
  for (const r of roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.5), rad = r.w / 2 + 1;
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
      for (let dx = -rad; dx <= rad; dx += C) for (let dz = -rad; dz <= rad; dz += C) S.add(Math.floor((x + dx) / C) + ',' + Math.floor((z + dz) / C)); }
  }
  return (x, z) => S.has(Math.floor(x / C) + ',' + Math.floor(z / C));
}

// cands : un élément par fenêtre trouvée { x, y, z, nx, nz, tx, tz, fl, shop, bh, top, wt }
export function buildFacadeDetails(cands, roads) {
  if (!cands.length) return null;
  const onRoad = roadGrid(roads), low = QKEY === 'low';
  const maxAwn = low ? 900 : 2600, maxBal = low ? 0 : QKEY === 'medium' ? 1400 : 3200;
  const awn = [], bal = [];
  for (const c of cands) {
    if (c.shop) {
      if (awn.length < maxAwn && onRoad(c.x + c.nx * 3.5, c.z + c.nz * 3.5) && hash(c.bh * 91 + c.k * 1.7) > .3) awn.push(c);
    } else if (bal.length < maxBal && !(c.x > -330 && c.x < -95 && c.z > 40 && c.z < 235) && c.fl >= 1 && c.fl <= 5 && (c.bh * 3.7 % 1) < .32 && c.wt - c.top > .9 && (c.fl === 1 || (c.bh * 11.3 % 1) < .5)) bal.push(c);
  }
  const g = new THREE.Group(), m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const place = (mesh, i, c, off, up, scl, tilt = 0) => {
    X.set(c.tx, 0, c.tz); Z.set(c.nx, 0, c.nz); m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4);
    if (tilt) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt));
    p.set(c.x + c.nx * off, c.y + up, c.z + c.nz * off); s.set(...scl); mesh.setMatrixAt(i, m4.compose(p, q, s));
  };
  // stores (toile légèrement inclinée) au-dessus des vitrines
  if (awn.length) {
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0, .5);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0 }), awn.length);
    const col = new THREE.Color();
    awn.forEach((c, i) => { place(mesh, i, c, .02, 1.25, [FAC.CW * .82, .06, 1.25], .38); mesh.setColorAt(i, col.setHex(AWN[(hash(c.bh * 17 + c.k) * AWN.length) | 0])); });
    mesh.castShadow = !low; mesh.receiveShadow = true; g.add(mesh);
  }
  // balcons : dalle en pierre + garde-corps en fer forgé
  if (bal.length) {
    const slab = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xcfc8b4, roughness: .9 }), bal.length);
    const rail = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x1c1d20, metalness: .6, roughness: .5, alphaMap: railTexture(), alphaTest: .5, side: THREE.DoubleSide }), bal.length);
    bal.forEach((c, i) => {
      const base = -FAC.FH * .25 - .06; // pied de la fenêtre
      place(slab, i, c, .42, base, [FAC.CW * .86, .14, .84]);
      place(rail, i, c, .82, base + .55, [FAC.CW * .84, .95, 1]);
    });
    slab.castShadow = rail.castShadow = true; slab.receiveShadow = true; g.add(slab, rail);
  }
  scene.add(g);
  return { awnings: awn.length, balconies: bal.length, group: g, awn, bal, cands }; // cands : réutilisées par streetlife.js (V13)
}
