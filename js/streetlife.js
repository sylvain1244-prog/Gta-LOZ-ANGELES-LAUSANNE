// V13 : vie de rue, d'après les images d'ambiance envoyées par Toledo (terrasses de café, drapeaux suisses aux façades,
// lanternes murales, chevalets d'ardoise). Tout est instancié (1 appel de rendu par type d'objet) et posé sur les
// vitrines et fenêtres déjà repérées par facades.js, donc calé sur les vrais bâtiments swissBUILDINGS3D.
import { THREE, QKEY, hash } from './core.js';
import { W, terrainH, solidAt, inPlay } from './world.js';
import { districtAt } from './lausanne.js';
import { brandFor, brandAtlas, BRANDS } from './names.js';

export const LIFE = { t: { value: 0 }, lantern: null, stats: null };
const PTERR = { 0: .5, 1: .3, 2: .55, 3: .35, 4: .55, 5: .35, 6: .3, 7: .6, 8: .3, 9: .2 }; // part de vitrines avec terrasse
const CLOTH = [0xf4f1e8, 0x9b1c24, 0x1f4a3a, 0xe9dcc0, 0x2b3a5a];
const CHAIR = [0xb07a3e, 0xc4904f, 0x3a3c40, 0x9a6a36, 0x2f5a44]; // rotin, bois, fer noir, vert bistrot
const PARASOL = [0xefe4c8, 0xa8232d, 0x2a6a4c, 0xe2cf98, 0xefe4c8];

function merge(list) {
  const pos = [], nor = [], uv = [];
  for (let g of list) { g = g.index ? g.toNonIndexed() : g; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return o;
}
// grille des chaussées carrossables (une terrasse ne se pose jamais sur la route)
function roadGridOf(keep) {
  const S = new Set(), C = 1.5;
  for (const r of W.roads) { if (!keep(r)) continue; for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1), rad = r.w / 2 + .4;
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
      for (let dx = -rad; dx <= rad; dx += C) for (let dz = -rad; dz <= rad; dz += C) S.add(Math.floor((x + dx) / C) + ',' + Math.floor((z + dz) / C)); } } }
  return (x, z) => S.has(Math.floor(x / C) + ',' + Math.floor(z / C));
}
function flagTexture(kind) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  if (kind === 0) { // Suisse
    x.fillStyle = '#d52b1e'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fff'; x.fillRect(52, 24, 24, 80); x.fillRect(24, 52, 80, 24);
  } else if (kind === 1) { // Vaud : blanc en haut, vert en bas, devise dorée
    x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#1e8a3c'; x.fillRect(0, 64, 128, 64);
    x.fillStyle = '#1e8a3c'; x.font = 'bold 13px serif'; x.textAlign = 'center'; x.fillText('LIBERTÉ', 64, 30); x.fillText('ET PATRIE', 64, 48);
  } else { // Lausanne : blanc en haut, rouge en bas
    x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#c8102e'; x.fillRect(0, 64, 128, 64);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// tissu qui ondule : le bord libre (uv.x = 1) bouge, le bord tenu par la hampe reste fixe
function waving(m) {
  m.onBeforeCompile = s => {
    s.uniforms.uT = LIFE.t;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .23;
      transformed.z += sin(uv.x * 5.5 - uT * 3.2 + ph) * .12 * uv.x + sin(uv.y * 4. + uT * 2.1 + ph) * .03 * uv.x;`);
  };
  return m;
}

export function buildStreetLife(root) {
  const F = W.facades; if (!F || !F.awn) return null;
  const low = QKEY === 'low', onCar = roadGridOf(r => r.car), onAny = roadGridOf(() => true);
  const maxT = low ? 140 : 420, maxF = low ? 120 : 340;
  const brands = [], signCap = low ? 140 : QKEY === 'medium' ? 260 : 380; LIFE.shops = [];
  const tables = [], chairs = [], parasols = [], easels = [], lanterns = [], flags = [[], [], []], poles = [], pots = [], ledges = [], lintels = [], signs = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3();
  const mat = (x, y, z, ang, sc = 1) => { q.setFromAxisAngle(Y, ang); p.set(x, y, z); s.set(sc, sc, sc); return new THREE.Matrix4().compose(p, q, s); };
  const free = (x, z, y) => inPlay(x, z, 35) && !onCar(x, z) && !solidAt(x, z, y + 1);
  const usedT = new Set();
  // terrasses devant les vitrines à store
  for (const c of F.awn) {
    if (tables.length >= maxT) break;
    const d = districtAt(c.x, c.z).code; if (hash(c.bh * 5.3 + c.k * .71) > (PTERR[d] ?? .3)) continue;
    const tx = c.x + c.nx * 2.3, tz = c.z + c.nz * 2.3, gy = terrainH(tx, tz), key = Math.round(tx / 2.5) + ':' + Math.round(tz / 2.5);
    if (usedT.has(key) || !free(tx, tz, gy) || !free(c.x + c.nx * 3.2, c.z + c.nz * 3.2, gy) || Math.abs(gy - (c.y - 1.4)) > .8) continue; usedT.add(key);
    const face = Math.atan2(c.nx, c.nz), h = hash(c.bh * 3.1 + c.k);
    tables.push({ x: tx, z: tz, d, nx: c.nx, nz: c.nz, m: mat(tx, gy, tz, face), col: CLOTH[(h * CLOTH.length) | 0] });
    const cc = CHAIR[(hash(c.bh * 7.7) * CHAIR.length) | 0];
    for (const sd of [-1, 1]) chairs.push({ m: mat(tx + c.tx * .72 * sd, gy, tz + c.tz * .72 * sd, Math.atan2(-c.tx * sd, -c.tz * sd)), col: cc });
    if (h > .55) parasols.push({ m: mat(tx, gy, tz, face), col: PARASOL[(hash(c.bh * 2.9) * PARASOL.length) | 0] });
    // bac à fleurs qui ferme la terrasse côté rue (repris de la préversion V20, adapté)
    if (h > .25) { const px = tx + c.nx * 1.1 + c.tx * 1.1, pz = tz + c.nz * 1.1 + c.tz * 1.1, py = terrainH(px, pz); if (free(px, pz, py)) pots.push({ m: mat(px, py, pz, face), col: [0x4f7a3a, 0x6b8f3e, 0x9b2f4a, 0xc87a2a][(h * 37 | 0) % 4] }); }
    if (h < .3) { const ex = c.x + c.nx * 1.1 + c.tx * 1.25, ez = c.z + c.nz * 1.1 + c.tz * 1.25, ey = terrainH(ex, ez); if (free(ex, ez, ey)) easels.push({ m: mat(ex, ey, ez, face) }); }
  }
  // lanternes murales à côté des vitrines (allumées la nuit)
  for (const c of F.awn) {
    if (lanterns.length >= (low ? 160 : 600) || hash(c.bh * 9.1 + c.k * 2.3) > .45) continue;
    const lx = c.x + c.nx * .22 + c.tx * 1.32, lz = c.z + c.nz * .22 + c.tz * 1.32;
    lanterns.push({ m: mat(lx, c.y + .55, lz, Math.atan2(c.nx, c.nz)) });
  }
  // appuis et linteaux en relief sur les fenêtres d'étage, enseignes en bandeau au-dessus de vitrines sans store
  // (idée de la préversion V20, calée ici sur nos fenêtres ; plafonds par qualité, jamais sous un balcon)
  { const cap = low ? 350 : QKEY === 'medium' ? 1000 : 2000, balK = new Set((F.bal || []).map(c => c.bh + ':' + c.k + ':' + c.fl)), awnK = new Set(F.awn.map(c => c.bh + ':' + c.k));
    const box = (c, out, up, w, h, d) => { X.set(c.tx, 0, c.tz); Z.set(c.nx, 0, c.nz); m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4); p.set(c.x + c.nx * out, c.y + up, c.z + c.nz * out); s.set(w, h, d); return new THREE.Matrix4().compose(p, q, s); };
    // V17 : vitrines à enseigne tirées dans un ordre pseudo-aléatoire (réparties sur toute la carte, pas les premières trouvées)
    const shopSet = new Set((F.cands || []).filter(c => c.shop && !awnK.has(c.bh + ':' + c.k) && hash(c.bh * 2.7 + c.k * 1.3) < .42 && inPlay(c.x, c.z, 30))
      .sort((a, b) => hash(a.bh * 1.7 + a.k * .3) - hash(b.bh * 1.7 + b.k * .3)).slice(0, signCap));
    for (const c of F.cands || []) {
      // V15 : enseigne en bandeau + panneau de marque parodique (atlas), une par vitrine retenue
      if (c.shop) { if (shopSet.has(c)) {
        const d = districtAt(c.x, c.z).code, b = brandFor(c.bh * 1.31 + c.k * .17, d);
        signs.push({ m: box(c, .07, 1.08, 2.1, .36, .1), col: new THREE.Color(BRANDS[b][1]).getHex() });
        Z.set(c.nx, 0, c.nz); X.crossVectors(Y, Z); m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4); p.set(c.x + c.nx * .13, c.y + 1.08, c.z + c.nz * .13); s.set(2.02, .3, 1);
        brands.push({ m: new THREE.Matrix4().compose(p, q, s), b }); LIFE.shops.push({ x: c.x + c.nx * 1.5, z: c.z + c.nz * 1.5, y: c.y, nx: c.nx, nz: c.nz, b, name: BRANDS[b][0], cat: BRANDS[b][3], d }); } continue; }
      if (ledges.length >= cap || c.fl > 6 || c.wt - c.top < .35 || balK.has(c.bh + ':' + c.k + ':' + c.fl) || !inPlay(c.x, c.z, 30)) continue;
      if (districtAt(c.x, c.z).code === 1 && hash(c.bh) < .6) continue; // Flon : façades industrielles plus lisses
      ledges.push({ m: box(c, .1, -.8, 1.5, .1, .22) }); lintels.push({ m: box(c, .07, .84, 1.5, .12, .16) });
    } }
  // drapeaux à hampe oblique, au 2e étage des façades sur rue (un par immeuble au plus)
  const usedB = new Set();
  for (const c of F.cands || []) {
    const fk = c.bh + ':' + Math.floor(c.k / 8); // au plus un drapeau tous les ~20 m de façade
    if (poles.length >= maxF || c.shop || c.fl < 1 || c.fl > 2 || usedB.has(fk)) continue;
    if (hash(c.bh * 13.7 + Math.floor(c.k / 8) * 3.1) > .45 || !(onAny(c.x + c.nx * 4, c.z + c.nz * 4) || onAny(c.x + c.nx * 7, c.z + c.nz * 7))) continue; usedB.add(fk);
    const d = districtAt(c.x, c.z).code, kind = d === 1 ? 2 : hash(c.bh * 4.1) < .5 ? 0 : hash(c.bh * 6.3) < .6 ? 1 : 2;
    // hampe : part du mur au-dessus de la fenêtre, inclinée de 35° vers le haut
    const ax = c.x + c.tx * 1.0, az = c.z + c.tz * 1.0, ay = c.y + 1.0, L = 2.2, up = Math.sin(.61) * L, out = Math.cos(.61) * L;
    X.set(c.nx, 0, c.nz); Z.set(c.tx, 0, c.tz);
    const dir = new THREE.Vector3(c.nx * out, up, c.nz * out).normalize();
    q.setFromUnitVectors(Y, dir); p.set(ax + c.nx * out / 2, ay + up / 2, az + c.nz * out / 2); s.set(1, 1, 1);
    poles.push(new THREE.Matrix4().compose(p, q, s));
    // tissu vertical, accroché sous la hampe, plan (normale de façade, verticale)
    m4.makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y)); q.setFromRotationMatrix(m4);
    p.set(ax + c.nx * (out * .55), ay + up * .55 - .62, az + c.nz * (out * .55)); s.set(1, 1, 1);
    flags[kind].push(new THREE.Matrix4().compose(p, q, s));
  }
  const add = (geo, material, items, shadow, getM = it => it.m) => {
    if (!items.length) return null;
    const im = new THREE.InstancedMesh(geo, material, items.length), col = new THREE.Color();
    items.forEach((it, i) => { im.setMatrixAt(i, getM(it)); if (it.col !== undefined) im.setColorAt(i, col.setHex(it.col)); });
    im.castShadow = !!shadow && !low; im.receiveShadow = true; root.add(im); return im;
  };
  const M = (color, r = .7, m = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...extra });
  // table bistrot : nappe + pied en fonte
  add(merge([new THREE.CylinderGeometry(.42, .44, .22, 14).translate(0, .66, 0)]), M(0xffffff, .85), tables, true);
  add(merge([new THREE.CylinderGeometry(.03, .03, .56, 6).translate(0, .28, 0), new THREE.CylinderGeometry(.22, .24, .03, 10).translate(0, .015, 0)]), M(0x1e1f22, .45, .6), tables);
  // chaise (assise, dossier, pieds)
  { const g = [new THREE.BoxGeometry(.42, .05, .42).translate(0, .46, 0), new THREE.BoxGeometry(.42, .42, .05).translate(0, .69, -.19)];
    for (const [lx, lz] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) g.push(new THREE.BoxGeometry(.035, .46, .035).translate(lx, .23, lz));
    add(merge(g), M(0xffffff, .75), chairs, true); }
  // parasol : mât + toile conique
  add(merge([new THREE.CylinderGeometry(.03, .03, 2.35, 6).translate(0, 1.17, 0)]), M(0x2a2b2e, .4, .6), parasols);
  add(merge([new THREE.ConeGeometry(1.35, .45, 10, 1, true).translate(0, 2.42, 0)]), M(0xffffff, .9, 0, { side: THREE.DoubleSide }), parasols, true);
  // chevalet d'ardoise
  add(merge([new THREE.BoxGeometry(.56, .78, .03).rotateX(-.22).translate(0, .55, .08), new THREE.BoxGeometry(.6, .82, .02).rotateX(.22).translate(0, .55, -.1)]), M(0x22262a, .9), easels);
  // lanterne murale : cage noire + verre lumineux
  add(merge([new THREE.BoxGeometry(.2, .05, .2).translate(0, .2, 0), new THREE.BoxGeometry(.05, .05, .25).translate(0, .05, -.12)]), M(0x15161a, .5, .6), lanterns);
  LIFE.lantern = M(0x332a1c, .4, 0, { emissive: 0xffb45a, emissiveIntensity: 0 });
  add(merge([new THREE.BoxGeometry(.16, .26, .16).translate(0, .05, 0)]), LIFE.lantern, lanterns);
  add(merge([new THREE.BoxGeometry(1.1, .4, .45).translate(0, .2, 0)]), M(0x7b736a, .9), pots.map(it => ({ m: it.m })), true);
  add(merge([new THREE.IcosahedronGeometry(.32, 1).scale(1.5, .8, .6).translate(0, .58, 0)]), M(0xffffff, .9), pots);
  add(new THREE.BoxGeometry(1, 1, 1), M(0xcfc6b3, .9), ledges, true);
  add(new THREE.BoxGeometry(1, 1, 1), M(0xd8d0bd, .9), lintels);
  add(new THREE.BoxGeometry(1, 1, 1), M(0xffffff, .6, .2), signs);
  if (brands.length) { // panneaux de marque : un seul InstancedMesh, case de l'atlas par instance
    const atlas = brandAtlas(THREE), geo = new THREE.PlaneGeometry(1, 1);
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(brands.map(b => b.b)), 1));
    LIFE.brandMat = new THREE.MeshStandardMaterial({ map: atlas, emissiveMap: atlas, emissive: 0xffffff, emissiveIntensity: .05, roughness: .55 });
    LIFE.brandMat.onBeforeCompile = sh => { sh.vertexShader = 'attribute float aCell;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vec2 cellUv = vec2((mod(aCell, 4.) + uv.x) / 4., 1. - (floor(aCell / 4.) + 1. - uv.y) / 12.);
      vMapUv = cellUv; vEmissiveMapUv = cellUv;`); };
    add(geo, LIFE.brandMat, brands); }
  // drapeaux
  add(new THREE.CylinderGeometry(.025, .025, 2.2, 5), M(0xd8d8d8, .35, .8), poles, false, it => it);
  const cloth = new THREE.PlaneGeometry(1.15, 1.15, 8, 3).translate(.575, 0, 0);
  flags.forEach((L, k) => add(cloth, waving(new THREE.MeshStandardMaterial({ map: flagTexture(k), roughness: .9, side: THREE.DoubleSide })), L, true, it => it));
  LIFE.stats = { terrasses: tables.length, chaises: chairs.length, parasols: parasols.length, chevalets: easels.length, lanternes: lanterns.length, drapeaux: poles.length, bacs: pots.length, appuis: ledges.length, linteaux: lintels.length, enseignes: signs.length, marques: brands.length };
  LIFE.spots = tables.map(t => ({ x: t.x, z: t.z, d: t.d, nx: t.nx, nz: t.nz }));
  return LIFE.stats;
}
export function updateStreetLife(el, night) {
  LIFE.t.value = el;
  if (LIFE.lantern) LIFE.lantern.emissiveIntensity = night * 2.2;
  if (LIFE.brandMat) LIFE.brandMat.emissiveIntensity = .05 + night * .95;
}
