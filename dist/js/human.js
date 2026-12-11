// Personnages : modèle procédural articulé (squelette simple), personnalisation et système de transitions d'animations
import { THREE, lerp, clamp } from './core.js';
import { MAT } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { registerHuman, realAnimate } from './realhuman.js';

export const SKINS = [0xf1d1b8, 0xe3b896, 0xc99a74, 0xa8714f, 0x7a4e34, 0x4f3324];
export const HAIRS = ['Court', 'Plaqué', 'Mi-long', 'Rasé', 'Long', 'Queue de cheval', 'Bouclé', 'Chignon'];
export const BODIES = ['Homme', 'Femme'];
export const HATS = ['Aucun', 'Casquette', 'Bonnet', 'Chapeau'];
export const BEARDS = ['Aucune', 'Courte', 'Pleine'];
export const BUILDS = ['Mince', 'Normal', 'Costaud'];
export const OUTFITS = [
  { name: 'Costume noir', top: 0x14161a, pants: 0x14161a, shirt: 0xe8e4dc, tie: 0x7a1a1e, jacket: true },
  { name: 'Costume gris', top: 0x4a4e55, pants: 0x3a3d42, shirt: 0xd8dde4, tie: 0x1c2a44, jacket: true },
  { name: 'Blouson cuir', top: 0x2a1a12, pants: 0x1f2a44, shirt: 0x9a9a9a, tie: null, jacket: true },
  { name: 'Veste crème', top: 0xd8ccb0, pants: 0x2a2a2a, shirt: 0x1a1a1a, tie: null, jacket: true },
  { name: 'Sport', top: 0x7a1a1e, pants: 0x1a1a1a, shirt: 0x7a1a1e, tie: null, jacket: false, sleeves: 'short' },
  { name: 'Jean et t-shirt', top: 0xe8e4dc, pants: 0x2a3a5a, shirt: 0xe8e4dc, tie: null, jacket: false, sleeves: 'short' },
  { name: 'Sweat à capuche', top: 0x5a5e66, pants: 0x22252a, shirt: 0x5a5e66, tie: null, jacket: false, sleeves: 'long', hood: true },
  { name: 'Robe', top: 0x6a1a3a, pants: 0xd8b09a, shirt: 0x6a1a3a, tie: null, jacket: false, sleeves: 'short', skirt: 0x6a1a3a, legs: 0x2a2224 },
  { name: 'Tailleur', top: 0x2a2f3a, pants: 0x2a2f3a, shirt: 0xe8e4dc, tie: null, jacket: true, skirt: 0x2a2f3a, legs: 0x3a302c },
  { name: 'Gilet de chantier', top: 0xe86a1a, pants: 0x3a3f46, shirt: 0x3a4a5a, tie: null, jacket: false, sleeves: 'long', vest: 0xe86a1a },
  { name: 'Survêtement', top: 0x1c2a4a, pants: 0x1c2a4a, shirt: 0x1c2a4a, tie: null, jacket: false, sleeves: 'long', stripe: true },
  { name: 'Touriste', top: 0x3a8ac8, pants: 0xc8b48a, shirt: 0x3a8ac8, tie: null, jacket: false, sleeves: 'short' },
  { name: 'Manteau long', top: 0x5a4632, pants: 0x1f1f22, shirt: 0xd8d0c0, tie: null, jacket: true, coat: true },
];
export const SHOES = [0x111111, 0x5a3a22, 0xeeeeee];
export const HAIRCOL = [0x15110e, 0x3a2618, 0x6b4a2a, 0xb08a58, 0x8a8a8a, 0xd8bc84, 0x9a4a22, 0xe4dccc, 0x5a2a4a];
export const HAIRCOL_NAMES = ['Noir', 'Brun', 'Châtain', 'Blond', 'Gris', 'Blond clair', 'Roux', 'Platine', 'Prune'];
export const DEFAULT_LOOK = { skin: 1, hair: 0, hairCol: 0, beard: 1, build: 1, outfit: 0, shoes: 0, watch: true, chain: false, body: 0, hat: 0, glasses: 0 };

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r0, r1, h, m, s = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, s), m);
const std = c => new THREE.MeshStandardMaterial({ color: c, roughness: .75 });

// v43 : corps organiques (demande de Toledo : « trop cubique »). Profils tournés (LatheGeometry) pour le torse,
// le bassin et les membres (muscles, extrémités arrondies : plus de jour aux coudes et genoux), tête modelée
// (mâchoire, nuque, oreilles et nez fusionnés), mains avec doigts et pouce, chaussures arrondies.
// Toutes les géométries sont partagées entre personnages (cache) : moins de mémoire et de temps de création.
const FM = new Map(), SPH = new THREE.SphereGeometry(1, 10, 6), SPHL = new THREE.SphereGeometry(1, 7, 5), GC = new Map();
function fstd(c) { if (!FM.has(c)) FM.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: .55 })); return FM.get(c); }
function oval(parent, mat, x, y, z, sx, sy, sz, lo) { const m = new THREE.Mesh(lo ? SPHL : SPH, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m; }
const geo = (k, f) => { let g = GC.get(k); if (!g) { g = f(); GC.set(k, g); } return g; };
const r2 = v => Math.round(v * 1000) / 1000;
const V2 = (r, y) => new THREE.Vector2(Math.max(r, 0), y);
const M4 = new THREE.Matrix4();
function placed(g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return g.clone().applyMatrix4(M4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
}
const uSph = (w = 12, h = 8) => new THREE.SphereGeometry(1, w, h);

// membre : pivot en haut, pend vers le bas ; galbe musculaire (bp = position du galbe depuis le bas, amp = ampleur)
function limbGeo(len, r0, r1, bp, amp, seg = 9) {
  return geo(['L', r2(len), r2(r0), r2(r1), bp, amp, seg].join(), () => {
    const p = [];
    for (let i = 0; i <= 2; i++) { const a = -Math.PI / 2 + i * Math.PI / 6; p.push(V2(Math.cos(a) * r1, -len + Math.sin(a) * r1 * .85)); }
    for (let i = 1; i < 6; i++) { const t = i / 6, r = r1 + (r0 - r1) * t + amp * r0 * Math.exp(-((t - bp) ** 2) / .05); p.push(V2(r, -len + t * len)); }
    for (let i = 0; i <= 3; i++) { const a = i * Math.PI / 6; p.push(V2(Math.cos(a) * r0, Math.sin(a) * r0 * .7)); }
    p[p.length - 1].x = 0;
    return new THREE.LatheGeometry(p, seg);
  });
}
function limb(len, r0, r1, mat, bp = .6, amp = .1, lo) { const g = new THREE.Group(); const m = new THREE.Mesh(limbGeo(len, r0, r1, bp, amp, lo ? 7 : 9), mat); m.castShadow = true; g.add(m); return g; }

// torse : profil (rayon, hauteur) de la taille aux épaules, aplati en profondeur
const TORSO = { m: [[.10, -.07], [.148, -.03], [.152, .06], [.162, .15], [.18, .25], [.198, .35], [.21, .43], [.214, .49], [.205, .535], [.17, .575], [.115, .615], [.07, .64]],
  f: [[.10, -.07], [.142, -.03], [.128, .08], [.132, .16], [.152, .26], [.17, .36], [.18, .43], [.182, .49], [.174, .535], [.142, .575], [.095, .61], [.06, .63]] };
const TZ = .62;
function torsoR(fem, y) { const P = TORSO[fem ? 'f' : 'm']; if (y <= P[0][1]) return P[0][0]; for (let i = 1; i < P.length; i++) if (y <= P[i][1]) { const a = P[i - 1], b = P[i], t = (y - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * t; } return P[P.length - 1][0]; }
function torsoGeo(fem, bw, k = 1, y0 = -1, y1 = 1, phi0 = 0, phiL = Math.PI * 2, close = true) {
  return geo(['T', fem, r2(bw), k, y0, y1, r2(phi0), r2(phiL)].join(), () => {
    const P = TORSO[fem ? 'f' : 'm'], p = [];
    const ys = P.map(q => q[1]).filter(y => y > y0 && y < y1); if (y0 > -1) ys.unshift(y0); if (y1 < 1) ys.push(y1);
    if (close && y0 <= -1) p.push(V2(0, P[0][1] - .005));
    for (const y of ys) p.push(V2(torsoR(fem, y) * bw * k, y));
    if (close && y1 >= 1) p.push(V2(0, P[P.length - 1][1] + .004));
    const full = phiL > 6, g = new THREE.LatheGeometry(p, full ? 14 : 5, full ? Math.PI : phi0, phiL).scale(1, 1, TZ); // couture dans le dos
    if (fem) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); if (z > 0) a.setZ(i, z + bustZ(x / bw, y) * bw * k * Math.min(1, (z / (torsoR(fem, y) * bw * k * TZ)) ** 2)); } g.computeVertexNormals(); }
    return g;
  });
}
// poitrine féminine : déformation douce du torse (plus de sphères posées dessus)
const bustZ = (x, y) => .04 * Math.exp(-(((y - .395) / .065) ** 2)) * Math.exp(-(((Math.abs(x) - .062) / .058) ** 2));
const front = (fem, bw, y, x = 0) => torsoR(fem, y) * bw * TZ + (fem ? bustZ(x / bw, y) * bw : 0);

function pelvisGeo(w) {
  return geo('P' + r2(w), () => new THREE.LatheGeometry([[0, -.15], [.06, -.145], [.115, -.125], [.152, -.08], [.164, -.02], [.162, .03], [.152, .07], [.142, .1], [0, .11]].map(q => V2(q[0] * w, q[1])), 14).scale(1, 1, .68));
}
function shapeHead(s, k, hole) {
  const a = s.attributes.position;
  for (let i = 0; i < a.count; i++) {
    let x = a.getX(i), y = a.getY(i), z = a.getZ(i);
    if (y < .15) { const t = Math.min(1, (.15 - y) / 1.15); x *= 1 - .3 * t * t; if (z > 0) z *= 1 - .08 * t; else z *= 1 - .3 * t; }
    if (z > .2 && y > .25) z *= .96;
    if (z > .5 && y < -.55) z += .05;
    if (Math.abs(x) > .7 && y > -.1 && y < .35 && z > 0) x *= 1.03; // pommettes
    let kk = k; if (hole && z > .5 && Math.abs(x) < .34 && y > -.5 && y < -.2) kk = .9; // bouche dégagée (rentrée sous la peau)
    a.setXYZ(i, x * .115 * .9 * kk, y * .115 * 1.12 * kk + .12, z * .115 * kk);
  }
  s.computeVertexNormals(); return s;
}
// barbe : coque qui suit exactement la mâchoire (courte ou pleine), bouche dégagée
function beardGeo(full) { return geo('Bd' + full, () => shapeHead(new THREE.SphereGeometry(1, 14, 10, Math.PI / 2 - 1.55, 3.1, full ? 1.85 : 2.02, full ? 1.15 : .95), full ? 1.05 : 1.025, true)); }
// tête : crâne modelé (mâchoire affinée, menton, nuque, front) + oreilles + nez, en une seule géométrie
function headGeo(lo) {
  return geo('H' + !!lo, () => {
    const s = new THREE.SphereGeometry(1, lo ? 12 : 16, lo ? 9 : 12);
    shapeHead(s, 1);
    const parts = [s];
    const q = lo ? .7 : 1, us = (w, h) => uSph(Math.round(w * q), Math.round(h * q));
    for (const sd of [-1, 1]) parts.push(placed(us(8, 6), sd * .1, .113, -.008, 0, sd * .35, 0, .012, .032, .022));
    parts.push(placed(us(10, 8), 0, .108, .106, -.25, 0, 0, .016, .03, .022)); // nez
    if (!lo) parts.push(placed(uSph(8, 6), 0, .089, .111, 0, 0, 0, .019, .009, .014)); // narines
    parts.push(placed(us(10, 8), 0, .048, .074, 0, 0, 0, .034, .02, .024)); // menton
    return mergeGeometries(parts, false);
  });
}
// main : paume, doigts légèrement fléchis, pouce vers l'avant (côté sd)
function handGeo(sd, lo) {
  if (lo) return geo('Ml', () => mergeGeometries([placed(uSph(7, 5), 0, -.025, 0, 0, 0, 0, .021, .042, .038), placed(uSph(7, 5), 0, -.07, .01, .3, 0, 0, .017, .042, .034)]));
  return geo('M' + sd, () => mergeGeometries([
    placed(uSph(9, 6), 0, -.025, 0, 0, 0, 0, .021, .042, .038),
    placed(uSph(9, 6), 0, -.072, .01, .3, 0, 0, .017, .042, .034),
    placed(uSph(7, 5), -sd * .006, -.03, .036, -.55, 0, 0, .013, .03, .014),
  ]));
}
// chaussure arrondie : bout effilé et plus bas, talon rond
function shoeGeo(lo) {
  return geo('S' + !!lo, () => {
    const g = new RoundedBoxGeometry(.1, .075, .26, lo ? 1 : 2, .03), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const z = a.getZ(i), t = Math.max(0, z / .13); a.setX(i, a.getX(i) * (1 - .28 * t * t)); if (a.getY(i) > 0) a.setY(i, a.getY(i) - .022 * t); }
    g.computeVertexNormals(); return g;
  });
}

export function makeHuman(look = DEFAULT_LOOK) {
  const o = OUTFITS[look.outfit] || OUTFITS[0];
  const lod = look.face === false, fem = look.body === 1, bw = ([0.88, 1, 1.16][look.build] ?? 1) * (fem ? .9 : 1), hw = fem ? 1.14 : 1;
  const skinM = new THREE.MeshStandardMaterial({ color: SKINS[look.skin] ?? SKINS[1], roughness: .6 });
  const skin = skinM, top = std(o.top), pants = std(o.pants), shirt = std(o.shirt), shoe = std(SHOES[look.shoes] ?? 0x111111), hairM = std(HAIRCOL[look.hairCol] ?? 0x15110e);
  shoe.roughness = .5;
  const g = new THREE.Group(), root = new THREE.Group(); g.add(root); root.position.y = 0.98;
  const keep = [];
  const hips = new THREE.Group(); root.add(hips);
  const torso = new THREE.Group(); hips.add(torso); torso.position.y = 0.05;
  const fb = fem ? bw / .9 : bw; // les profils féminins sont déjà plus fins
  const chest = new THREE.Mesh(torsoGeo(fem, fb), o.jacket ? top : shirt); chest.castShadow = true; torso.add(chest);
  const F = (y, x = 0) => front(fem, fb, y, x);
  // plastron (chemise visible sous la veste) : bande du même profil, légèrement en avant
  let dressO = null;
  if (o.jacket) { const sh = new THREE.Mesh(torsoGeo(fem, fb, 1.012, .2, .6, -.24, .48, false), shirt); sh.userData.dressy = true; torso.add(sh); dressO = sh;
    if (o.tie) { const y0 = .56, y1 = .13, z0 = F(y0) + .012, z1 = F(y1) + .012, t = box(0.045, Math.hypot(y0 - y1, z0 - z1), 0.012, std(o.tie)); t.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2); t.rotation.x = Math.atan2(z0 - z1, y0 - y1); torso.add(t); } }
  const pelvis = new THREE.Mesh(pelvisGeo(bw * hw), o.skirt ? std(o.skirt) : pants); pelvis.position.y = -0.02; pelvis.castShadow = true; hips.add(pelvis);
  if (o.skirt) { const sk = new THREE.Mesh(geo('K' + r2(bw * hw), () => new THREE.LatheGeometry([[.27, -.21], [.25, -.1], [.21, .05], [.17, .21]].map(q => V2(q[0] * bw * hw, q[1])), 18).scale(1, 1, .8)), new THREE.MeshStandardMaterial({ color: o.skirt, roughness: .8, side: THREE.DoubleSide })); sk.position.y = -0.3; sk.castShadow = true; hips.add(sk); keep.push(sk); }
  if (o.vest) { const v = new THREE.Mesh(torsoGeo(fem, fb, 1.05, .06, .56, 0, Math.PI * 2, false), new THREE.MeshStandardMaterial({ color: o.vest, roughness: .6, emissive: o.vest, emissiveIntensity: .15, side: THREE.DoubleSide })); torso.add(v); keep.push(v);
    const stM = new THREE.MeshStandardMaterial({ color: 0xdedede, emissive: 0x888888, side: THREE.DoubleSide });
    for (const yy of [.2, .36]) keep.push(torso.add(new THREE.Mesh(torsoGeo(fem, fb, 1.065, yy - .018, yy + .018, 0, Math.PI * 2, false), stM)).children.at(-1)); }
  if (o.coat) { const ct = new THREE.Mesh(geo('C' + r2(bw), () => new THREE.LatheGeometry([[.27, -.28], [.24, -.1], [.21, .1], [.19, .27]].map(q => V2(q[0] * bw, q[1])), 18).scale(1, 1, .75)), new THREE.MeshStandardMaterial({ color: o.top, roughness: .85, side: THREE.DoubleSide })); ct.position.y = -0.3; ct.castShadow = true; hips.add(ct); keep.push(ct); }
  if (o.hood) { const hd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, .7, .8), top); hd.position.set(0, 0.6, -0.09); hd.rotation.x = -1.2; torso.add(hd); keep.push(hd); }
  const neck = new THREE.Mesh(geo('N', () => new THREE.LatheGeometry([[.07, -.04], [.06, .02], [.056, .08], [.056, .12]].map(q => V2(q[0], q[1])), 12)), skin); neck.position.y = 0.6; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.7; torso.add(head);
  const skull = new THREE.Mesh(headGeo(lod), skin); skull.castShadow = true; head.add(skull);
  // visage : détaillé (joueur, contacts, éditeur) ou simple (foule)
  const eyes = []; let mouth;
  if (look.face !== false) {
    const white = fstd(0xe7e2db), iris = fstd([0x4a3424, 0x65503b, 0x3a5a6a, 0x4a5a3a][(look.skin + look.hair) % 4]), pupil = fstd(0x121316), lip = fstd(fem ? 0x9a4a4a : 0x80534a);
    for (const sd of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(sd * .039, .14, .098); head.add(eye); eyes.push(eye);
      oval(eye, white, 0, 0, 0, .021, .012, .012); oval(eye, iris, 0, 0, .0105, .0095, .0095, .004); oval(eye, pupil, 0, 0, .0145, .0048, .0055, .002);
      oval(head, skin, sd * .039, .153, .094, .026, .008, .014); // paupière / arcade
      const br = oval(head, hairM, sd * .041, .168, .1, .026, .0055, .008); br.rotation.z = sd * .12;
    }
    mouth = oval(head, lip, 0, .067, .1, .026, .006, .009);
    if (o.jacket) for (const sd of [-1, 1]) { const y0 = .54, y1 = .32, z0 = F(y0, .07 * bw) + .008, z1 = F(y1, .07 * bw) + .008, lp = box(.055 * bw, Math.hypot(y0 - y1, z0 - z1), .012, top); lp.position.set(sd * .07 * bw, (y0 + y1) / 2, (z0 + z1) / 2); lp.rotation.set(Math.atan2(z0 - z1, y0 - y1), 0, sd * .22); torso.add(lp); }
  } else {
    const eyeM = fstd(0x111111); for (const sd of [-1, 1]) oval(head, eyeM, .038 * sd, .14, .097, .011, .009, .006, true);
    for (const sd of [-1, 1]) { const b = oval(head, hairM, sd * .04, .168, .1, .024, .006, .008, true); b.rotation.z = sd * .12; }
    mouth = oval(head, fstd(0x7a4038), 0, .067, .1, .024, .005, .008, true);
  }
  const hairs = [
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.122, 16, 10, 0, Math.PI * 2, 0, 1.45).scale(0.92, 1, 1.02), hairM); h.position.y = 0.14; return h; },
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.121, 16, 10, 0, Math.PI * 2, 0, 1.3).scale(0.92, 0.95, 1.08), hairM); h.position.set(0, 0.15, -0.01); return h; },
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12, 0, Math.PI * 2, 0, 2.0).scale(0.95, 1.05, 1.05), hairM); h.position.set(0, 0.12, -0.012); return h; },
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.117, 16, 10, 0, Math.PI * 2, 0, 1.2).scale(0.91, 1.1, 1.01), std(0x2a2420)); h.position.y = 0.125; return h; },
    () => { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.SphereGeometry(0.126, 16, 12, 0, Math.PI * 2, 0, 1.6).scale(0.95, 1.04, 1.05), hairM); t.position.y = 0.13; g.add(t);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.125, 0.3, 14, 1, true, Math.PI * .55, Math.PI * .9), hairM); back.position.set(0, 0.02, -0.012); g.add(back); /* v43 : derrière la tête */ return g; },
    () => { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.SphereGeometry(0.121, 16, 10, 0, Math.PI * 2, 0, 1.35).scale(0.92, .98, 1.06), hairM); t.position.y = 0.145; g.add(t);
      const pt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.012, 0.24, 10), hairM); pt.position.set(0, 0.07, -0.14); pt.rotation.x = .35; g.add(pt); return g; },
    () => { const h = new THREE.Mesh(geo('curl', () => { const g = new THREE.SphereGeometry(.14, 18, 12, 0, Math.PI * 2, 0, 2.0), q = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const th = Math.acos(Math.max(-1, Math.min(1, v.y / .14))), f = Math.max(0, v.z / .14); let n = 1 + .09 * Math.sin(v.x * 70) * Math.sin(v.y * 70) * Math.sin(v.z * 70 + 1); if (th > 2.0 - .95 * f) n *= .72; v.multiplyScalar(n); q.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g.scale(.95, 1, 1.05); }), hairM); h.position.set(0, 0.135, -0.018); return h; }, /* v43 : bouclé, sans cacher le visage */
    () => { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.SphereGeometry(0.121, 16, 10, 0, Math.PI * 2, 0, 1.35).scale(0.92, .98, 1.06), hairM); t.position.y = 0.145; g.add(t);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), hairM); bun.position.set(0, 0.25, -0.09); g.add(bun); return g; },
  ];
  const hairObj = hairs[look.hair] ? hairs[look.hair]() : hairs[0](); head.add(hairObj);
  let beardObj = null; if (look.beard) { beardObj = new THREE.Mesh(beardGeo(look.beard === 2 ? 1 : 0), hairM); head.add(beardObj); }
  if (look.hat === 1) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 8, 0, Math.PI * 2, 0, 1.4).scale(.95, .9, 1.02), std(0x1c2a44)); c.position.y = 0.15; head.add(c); keep.push(c); const v = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .012, 16, 1, false, -1.1, 2.2).scale(1, 1, 1.2), std(0x1c2a44)); v.position.set(0, 0.165, 0.06); head.add(v); keep.push(v); }
  if (look.hat === 2) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 8, 0, Math.PI * 2, 0, 1.5).scale(.96, 1.08, 1.04), std([0x7a1a1e, 0x2a3a2a, 0x3a3a3a][(look.skin + look.hair) % 3])); c.position.y = 0.15; head.add(c); keep.push(c); }
  if (look.hat === 3) { const hm = std(0x2a2520), br = cyl(0.19, 0.19, 0.012, hm, 20); br.position.y = 0.205; head.add(br); const cr = cyl(0.1, 0.11, 0.1, hm, 16); cr.position.y = 0.26; head.add(cr); keep.push(br, cr); }
  if (look.glasses) { const gm = std(0x101010); for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.TorusGeometry(.019, .0035, 5, 14), gm); l.position.set(0.04 * sx, 0.14, 0.113); head.add(l); keep.push(l); } const br2 = box(0.03, 0.005, 0.005, gm); br2.position.set(0, 0.145, 0.115); head.add(br2); keep.push(br2); }
  if (look.chain) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 20), MAT.chrome || std(0xd4b060)); c.rotation.x = 1.3; c.position.set(0, 0.58, 0.04); torso.add(c); keep.push(c); }
  const mk = (side) => {
    const sh = new THREE.Group(); sh.position.set((fem ? 0.19 : 0.215) * bw * side, 0.525, 0); torso.add(sh);
    const up = limb(0.3, 0.057 * bw, 0.045 * bw, o.jacket ? top : (o.sleeves ? shirt : skin), .55, .12, lod); sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.3; up.add(el);
    const lo = limb(0.27, 0.046 * bw, 0.034, o.jacket ? top : (o.sleeves === 'long' ? shirt : skin), .72, .14, lod); el.add(lo);
    if (o.jacket || o.sleeves === 'long') { const cuff = new THREE.Mesh(geo('cf', () => new THREE.CylinderGeometry(.038, .036, .03, 12, 1, true)), o.jacket ? shirt : top); cuff.position.y = -.262; lo.add(cuff); }
    const hand = new THREE.Mesh(handGeo(side, lod), skin); hand.position.y = -0.285; hand.castShadow = true; lo.add(hand);
    if (side === -1 && look.watch) { const w = cyl(0.042, 0.042, 0.026, MAT.chrome || std(0xcccccc), 14); w.position.y = -0.235; lo.add(w); keep.push(w); }
    const hip = new THREE.Group(); hip.position.set(0.09 * bw * hw * side, -0.05, 0); hips.add(hip);
    const legM = o.skirt ? std(o.legs || SKINS[look.skin] || 0xc99a74) : pants;
    const th = limb(0.45, 0.088 * bw * (fem ? 1.05 : 1), 0.058 * bw, legM, .72, .1, lod); hip.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.45; th.add(kn);
    const sn = limb(0.44, 0.058, 0.04, legM, .72, .2, lod); kn.add(sn);
    if (o.stripe) { const sp = box(0.012, 0.86, 0.02, std(0xe8e4dc)); sp.position.set(0.08 * bw * side, -0.42, 0); th.add(sp); }
    const ft = new THREE.Mesh(shoeGeo(lod), shoe); ft.position.set(0, -0.47, 0.05); ft.castShadow = true; sn.add(ft);
    return { sh, el, hip, kn, up, lo, hand, th, sn, ft };
  };
  const L = mk(1), R = mk(-1);
  const phone = box(0.07, 0.14, 0.012, std(0x0a0a0a)); phone.visible = false; R.el.add(phone); phone.position.set(0, -0.3, 0.05);
  keep.push(phone);
  // v44 : les maillages du corps procédural sont remplacés à l'écran par le corps réaliste (realhuman.js) près de la caméra
  const ks = new Set(keep); g.traverse(q => { if (q.isMesh && !ks.has(q)) q.userData.rb = 1; });
  const h = { g, root, hips, torso, head, L, R, phone, eyes, mouth, hairObj, beardObj, chest, pelvis, mouthS: mouth.scale.y, blinkT: 0, nextBlink: 2 + Math.random() * 4, ph: Math.random() * 6, state: 'idle', w: {}, blend: {},
    look, skinM: skin, hairM, shirtM: o.jacket ? shirt : null, tieO: o.jacket && o.tie ? torso.children.find(q => q.isMesh && q.geometry.type === 'BoxGeometry' && q.material.color.getHex() === o.tie) || null : null, dressO, orphan: 0 };
  registerHuman(h);
  return h;
}

// poses cibles par état ; le système mélange vers la pose cible (transitions douces)
export const POSES = {
  // v42 : danse (MAD) : bras levés en rythme, genoux qui rebondissent
  dance: t => { const s = Math.sin(t * 8), c = Math.cos(t * 4); return { shL: -2.2 + s * .5, shR: -1.4 - s * .6, elL: -.6, elR: -.9 + c * .3, hipL: Math.max(0, s) * .3, hipR: Math.max(0, -s) * .3, knL: Math.max(0, s) * .45, knR: Math.max(0, -s) * .45, torso: c * .12, root: 0, rootY: Math.abs(s) * .06, head: c * .2, armOut: .35 + c * .15 }; },
  idle: t => ({ shL: 0.05 + Math.sin(t * 1.6) * .02, shR: 0.05, elL: -0.15, elR: -0.15, hipL: 0, hipR: 0, knL: 0, knR: 0, torso: Math.sin(t * 1.6) * .015, root: 0, rootY: 0, head: 0, armOut: .06 }),
  walk: t => { const s = Math.sin(t * 7.5); return { shL: -s * .55, shR: s * .55, elL: -.3, elR: -.3, hipL: s * .6, hipR: -s * .6, knL: Math.max(0, -Math.cos(t * 7.5)) * .9, knR: Math.max(0, Math.cos(t * 7.5)) * .9, torso: .04, root: 0, rootY: Math.abs(Math.cos(t * 7.5)) * .03, head: 0, armOut: .08 }; },
  run: t => { const s = Math.sin(t * 10.5); return { shL: -s * 1.0, shR: s * 1.0, elL: -1.2, elR: -1.2, hipL: s * .95, hipR: -s * .95, knL: Math.max(0, -Math.cos(t * 10.5)) * 1.5, knR: Math.max(0, Math.cos(t * 10.5)) * 1.5, torso: .16, root: 0, rootY: Math.abs(Math.cos(t * 10.5)) * .07, head: -.08, armOut: .1 }; },
  sprint: t => { const s = Math.sin(t * 13); return { shL: -s * 1.3, shR: s * 1.3, elL: -1.5, elR: -1.5, hipL: s * 1.15, hipR: -s * 1.15, knL: Math.max(0, -Math.cos(t * 13)) * 1.8, knR: Math.max(0, Math.cos(t * 13)) * 1.8, torso: .3, root: 0, rootY: Math.abs(Math.cos(t * 13)) * .08, head: -.18, armOut: .12 }; },
  crouch: t => ({ shL: -.2, shR: -.2, elL: -.6, elR: -.6, hipL: -1.2, hipR: -1.0, knL: 2.0, knR: 1.8, torso: .35, root: 0, rootY: -.4, head: -.25, armOut: .15 }),
  crouchwalk: t => { const s = Math.sin(t * 6); return { shL: -.2 - s * .2, shR: -.2 + s * .2, elL: -.7, elR: -.7, hipL: -1.1 + s * .35, hipR: -1.1 - s * .35, knL: 1.8, knR: 1.8, torso: .4, root: 0, rootY: -.38, head: -.3, armOut: .15 }; },
  jump: t => ({ shL: -2.6, shR: -2.6, elL: -.2, elR: -.2, hipL: -.7, hipR: -.2, knL: 1.2, knR: .5, torso: .05, root: 0, rootY: 0, head: .1, armOut: .3 }),
  drive: t => ({ shL: -1.15, shR: -1.15, elL: -.5, elR: -.5, hipL: -1.45, hipR: -1.45, knL: 1.5, knR: 1.5, torso: -.1, root: 0, rootY: -.42, head: 0, armOut: .12 }),
  sit: t => ({ shL: -.2, shR: -.2, elL: -1.0, elR: -1.0, hipL: -1.5, hipR: -1.5, knL: 1.55, knR: 1.55, torso: -.05, root: 0, rootY: -.5, head: 0, armOut: .1 }),
  talk: t => ({ shL: .05, shR: -.5 - Math.sin(t * 3) * .35, elL: -.15, elR: -1.1 + Math.sin(t * 4.3) * .3, hipL: 0, hipR: 0, knL: 0, knR: 0, torso: Math.sin(t * 2) * .03, root: 0, rootY: 0, head: Math.sin(t * 1.3) * .1, armOut: .2 }),
  phone: t => ({ shL: .05, shR: -.3, elL: -.15, elR: -2.3, hipL: 0, hipR: 0, knL: 0, knR: 0, torso: .02, root: 0, rootY: 0, head: .15, armOut: .45 }),
  // poses du contenu narratif (TALK_CAUTIOUS, POINT_DOWNHILL, HAND_OVER_ITEM) et scooter
  talk_cautious: t => ({ shL: .05, shR: -.35 - Math.sin(t * 2.4) * .2, elL: -.2, elR: -1.2 + Math.sin(t * 3.1) * .2, hipL: 0, hipR: 0, knL: 0, knR: 0, torso: .08, root: 0, rootY: -.02, head: .12 + Math.sin(t * .9) * .05, armOut: .12 }),
  point_down: t => ({ shL: .05, shR: -1.25, elL: -.15, elR: -.05, hipL: 0, hipR: 0, knL: 0, knR: 0, torso: .1, root: 0, rootY: 0, head: .3, armOut: .05 }),
  hand_over: t => ({ shL: -.9, shR: -.9, elL: -.5, elR: -.5, hipL: 0, hipR: 0, knL: 0, knR: 0, torso: .1, root: 0, rootY: 0, head: .15, armOut: .05 }),
  aim: t => ({ shL: -1.2, shR: -1.5, elL: -.5, elR: -.05, hipL: 0, hipR: 0, knL: .05, knR: .05, torso: .04, root: 0, rootY: -.02, head: .05, armOut: .02 }),
  ride: t => ({ shL: -1.0, shR: -1.0, elL: -.35, elR: -.35, hipL: -1.35, hipR: -1.35, knL: 1.3, knR: 1.3, torso: .25, root: 0, rootY: -.32, head: -.1, armOut: .15 }),
  fallen: t => ({ shL: -2.8, shR: -.4, elL: -.3, elR: -.8, hipL: -.3, hipR: .2, knL: .6, knR: .2, torso: 0, root: 0, rootY: -.85, head: .2, armOut: .6 }),
  interact: t => ({ shL: .05, shR: -1.4, elL: -.15, elR: -.2, hipL: 0, hipR: 0, knL: 0, knR: 0, torso: .12, root: 0, rootY: 0, head: .2, armOut: .1 }),
};
export function animate(h, state, dt, speedMul = 1) {
  h.ph += dt * speedMul; h.state = state;
  const P = (POSES[state] || POSES.idle)(h.ph);
  if (P.twist === undefined) P.twist = 0; if (P.armOutR === undefined) P.armOutR = P.armOut; if (P.legOut === undefined) P.legOut = 0; // v48 : poses de pouvoirs
  const k = Math.min(1, dt * 12); // vitesse de transition
  const b = h.blend;
  for (const key in P) b[key] = b[key] === undefined ? P[key] : lerp(b[key], P[key], k);
  h.L.sh.rotation.x = b.shL; h.R.sh.rotation.x = b.shR; h.L.sh.rotation.z = b.armOut; h.R.sh.rotation.z = -b.armOutR; h.torso.rotation.y = b.twist; h.L.hip.rotation.z = b.legOut; h.R.hip.rotation.z = -b.legOut;
  h.L.el.rotation.x = b.elL; h.R.el.rotation.x = b.elR;
  h.L.hip.rotation.x = b.hipL; h.R.hip.rotation.x = b.hipR; h.L.kn.rotation.x = b.knL; h.R.kn.rotation.x = b.knR;
  h.torso.rotation.x = b.torso; h.head.rotation.x = b.head; h.root.position.y = 0.98 + b.rootY;
  h.phone.visible = state === 'phone';
  // clignement des yeux et bouche qui bouge quand le personnage parle
  if (h.eyes && h.eyes.length) { h.blinkT += dt; if (h.blinkT > h.nextBlink + .16) { h.blinkT = 0; h.nextBlink = 2 + Math.random() * 4; } const bl = h.blinkT - h.nextBlink; for (const e of h.eyes) e.scale.y = bl >= 0 ? Math.max(.08, 1 - Math.sin(Math.min(1, bl / .16) * Math.PI)) : 1; }
  if (h.mouth) { const sp = state === 'talk' || state.startsWith('talk'); h.mouth.scale.y = lerp(h.mouth.scale.y, sp ? h.mouthS * (1 + Math.abs(Math.sin(h.ph * 12)) * 2.2) : h.mouthS, k); }
  if (h.real) realAnimate(h, state, dt, speedMul, b);
}
