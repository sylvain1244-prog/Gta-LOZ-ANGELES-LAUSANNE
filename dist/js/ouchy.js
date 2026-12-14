// v55 : quais d'Ouchy plus fidèles et plus vivants (demande de Toledo, 9 déc.)
// - vraies fleurs scannées Poly Haven (CC0, polyhaven.com) : gazanias (orange, et rouges par teinte des pétales), ursinias, pervenches (roses et violettes),
//   dans des bacs en pierre le long du lac, des plates-bandes en mosaïque et des corbeilles sur la pelouse
// - le port d'Ouchy d'après l'orthophoto swisstopo 2023 : digue en enrochement avec feu vert, 4 pontons, ~110 voiliers
//   et bateaux à moteur qui dansent sur l'eau ; à l'est, les petits pontons des pédalos ; des voiliers au large
// - beaucoup plus de promeneurs : bancs, joggeurs, familles, groupes, musicien de rue, glacier, pique-nique ;
//   corps complets près de la caméra, silhouettes instanciées au loin (fluide sur téléphone)
// Tout est ajouté par-dessus la scène 'ouchy' de saga.js, sans y toucher (build enveloppé).
import { THREE, QKEY } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeHuman, animate } from './human.js';
import { FRONT_BEDS } from './ouchy-front.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const load = async n => { const t = await (await fetch('assets/ouchy/' + n + '.glb.b64.txt')).text(), s = atob(t.trim()), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return loader.parseAsync(b.buffer, 'assets/ouchy/'); };
const LOW = QKEY === 'low', MED = QKEY === 'medium';
const UT = { value: 0 };
let BEACON = null, SC = null, Y = 2800, WL = 2798.9, G = null, trCur = null, label = null;
let sd = 9137; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const RR = (a, b) => a + R() * (b - a), PICK = a => a[Math.floor(R() * a.length)];
export const OUCHY = { ready: false, plants: 0, shown: 0, tris: 0, agents: 0, full: 0, boats: 0 };
window.__OUCHY = OUCHY;

// ------------------------------------------------------------------ petits outils de géométrie (couleurs par sommet, une fusion par matériau)
const NI = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); return g; };
function col(g, c) { g = NI(g); const cc = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const bx = (w, h, d, x, y, z, c, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return col(g, c); };
const cy = (r1, r2, h, x, y, z, c, n = 8) => col(new THREE.CylinderGeometry(r1, r2, h, n).translate(x, y, z), c);
const sp = (r, x, y, z, c, w = 8, h = 6) => col(new THREE.SphereGeometry(r, w, h).translate(x, y, z), c);
const VCM = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.r ?? .8, metalness: o.m ?? 0, ...(o.x || {}) });
function mesh(geos, mat, shadow = false) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = shadow && !LOW; m.receiveShadow = true; G.add(m); return m; }
// tangage et roulis des bateaux (dans le shader : aucune mise à jour de matrices)
function bob(mat, amp = .05, roll = .025) {
  mat.onBeforeCompile = s => { s.uniforms.uT = UT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { float ph = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .71;
    float rl = sin(uT * 1.1 + ph) * ${roll.toFixed(3)}, pt = sin(uT * .8 + ph * 1.3) * ${(roll * .5).toFixed(3)};
    transformed.z += transformed.y * rl; transformed.x += transformed.y * pt;
    transformed.y += sin(uT * 1.4 + ph) * ${amp.toFixed(3)} - transformed.z * rl; }
  #endif`); };
  mat.customProgramCacheKey = () => 'bob' + amp + roll;
}
// vent dans les fleurs
function sway(mat) {
  mat.onBeforeCompile = s => { s.uniforms.uT = UT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
    transformed.x += sin(uT * 1.9 + ph) * .06 * transformed.y; transformed.z += cos(uT * 1.6 + ph * 1.3) * .05 * transformed.y; }
  #endif`); };
  mat.customProgramCacheKey = () => 'sway';
}

// ------------------------------------------------------------------ sol praticable en plus (pontons, digue, rampes)
const PADS = [];
const pad = (x0, x1, z0, z1, y) => PADS.push({ x0, x1, z0, z1, yf: typeof y === 'number' ? () => y : y });
const onPad = (x, z) => { for (const p of PADS) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p; return null; };

// ------------------------------------------------------------------ bateaux
function hullGeo(L, B, D) { // proue vers +x, pont à y = 0, quille vers -D
  const sh = new THREE.Shape();
  sh.moveTo(-L / 2, -B * .42); sh.lineTo(L * .12, -B / 2); sh.quadraticCurveTo(L * .4, -B * .44, L / 2, 0); sh.quadraticCurveTo(L * .4, B * .44, L * .12, B / 2); sh.lineTo(-L / 2, B * .42); sh.lineTo(-L / 2, -B * .42);
  const g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 6 }), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), sy = p.getY(i), e = p.getZ(i), t = e / D; const lift = t * Math.max(0, (x - L * .05) / (L * .45)) * D * .7;
    p.setXYZ(i, x * (1 - .05 * t), -e + lift, sy * (1 - .5 * t)); }
  g.computeVertexNormals(); return g;
}
function deckGeo(L, B, y, c) { const sh = new THREE.Shape(); const l = L * .97, b = B * .94; sh.moveTo(-l / 2, -b * .42); sh.lineTo(l * .12, -b / 2); sh.quadraticCurveTo(l * .4, -b * .44, l / 2, 0); sh.quadraticCurveTo(l * .4, b * .44, l * .12, b / 2); sh.lineTo(-l / 2, b * .42); sh.lineTo(-l / 2, -b * .42);
  return col(new THREE.ShapeGeometry(sh, 6).rotateX(-Math.PI / 2).translate(0, y, 0), c); }
function sailRig(L, B) { // voilier au port : pont, roof, mât, bôme et taud bleu
  const g = [deckGeo(L, B, .02, 0xe9e5dc)];
  g.push(bx(L * .32, .5, B * .56, -L * .04, .25, 0, 0xf3f1ea), bx(L * .3, .12, B * .58, -L * .04, .36, 0, 0x2a3440));
  g.push(cy(.055, .075, 10.5, L * .1, 5.25, 0, 0xd6d8dc, 6));
  g.push(col(new THREE.CylinderGeometry(.16, .16, L * .46, 8).rotateZ(Math.PI / 2).translate(L * .1 - L * .23, 1.45, 0), 0x1d3f8a));
  g.push(cy(.02, .02, .7, -L * .47, .35, B * .32, 0xc8ccd0, 4), cy(.02, .02, .7, -L * .47, .35, -B * .32, 0xc8ccd0, 4), cy(.02, .02, .6, L * .4, .3, 0, 0xc8ccd0, 4));
  return mergeGeometries(g);
}
function motorRig(L, B) { // bateau à moteur : cabine avant, pare-brise, bimini, hors-bord
  const g = [deckGeo(L, B, .02, 0xd8cfbf)];
  g.push(bx(L * .34, .55, B * .7, L * .1, .27, 0, 0xf4f2ec), col(new THREE.BoxGeometry(.08, .45, B * .66).rotateZ(-.6).translate(-L * .08, .72, 0), 0x1c2530));
  g.push(bx(L * .3, .05, B * .8, -L * .22, 1.3, 0, 0x203a6a), cy(.025, .025, 1.25, -L * .36, .65, B * .36, 0xc8ccd0, 4), cy(.025, .025, 1.25, -L * .36, .65, -B * .36, 0xc8ccd0, 4));
  g.push(bx(.3, .7, .35, -L / 2 - .12, -.1, 0, 0x222428));
  return mergeGeometries(g);
}
function lakeRig(L) { // voilier qui navigue : grand-voile et foc
  const g = [deckGeo(L, 2.6, .02, 0xe9e5dc), cy(.06, .08, 11.5, L * .1, 5.75, 0, 0xd6d8dc, 6), bx(L * .28, .45, 1.4, -L * .08, .22, 0, 0xf3f1ea)];
  const tri = (a, b, c, k) => { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); t.computeVertexNormals(); return col(t, k); };
  const mx = L * .1;
  g.push(tri([mx, 1.4, 0], [mx, 11.2, 0], [mx - L * .46, 1.5, .05], 0xf7f5ee), tri([mx + .05, 9.8, 0], [L * .48, .5, 0], [mx + .3, 1.0, .05], 0xeef0f4));
  return mergeGeometries(g);
}
const HULLS = [0xf4f4f0, 0xf4f4f0, 0xf4f4f0, 0xf0eee6, 0xf4f4f0, 0x1a2a4a, 0x1f4a3a, 0x8a1f1f, 0xe8dcc0, 0x9ac0dc, 0xf4f4f0, 0x2a2a2e];

const PONT = [-148, -128, -108], DECK = -.5, ARMX = -166;
const zB = t => 46 + 5 * t + 2.5 * Math.sin(Math.PI * t), xB = t => ARMX + 66 * t; // digue sud, de l'angle (-166, 46) au feu (-100, 51)
function buildPort() {
  const wood = [], conc = [], dark = [], white = [], bols = [];
  const ramp = (x, w, z0, len, drop) => { const a = Math.atan2(drop, len), L = Math.hypot(len, drop);
    wood.push(col(new THREE.BoxGeometry(w, .12, L).rotateX(a).translate(x, Y - .06 - drop / 2, z0 + len / 2), 0x8a7258));
    for (const s of [-1, 1]) dark.push(col(new THREE.BoxGeometry(.05, .05, L).rotateX(a).translate(x + s * w / 2, Y + .85 - drop / 2, z0 + len / 2), 0x3a3e44), cy(.025, .025, .9, x + s * w / 2, Y + .45 - drop, z0 + len, 0x3a3e44, 4));
    pad(x - w / 2, x + w / 2, z0 - .5, z0 + len, (X, Z) => Y - .02 + (-drop + .02) * Math.min(1, Math.max(0, (Z - z0) / len))); };
  // les 4 pontons flottants du port, perpendiculaires au quai
  for (const px of PONT) {
    ramp(px, 1.4, 1, 3.6, -DECK);
    const z0 = 4.6, z1 = 35, L = z1 - z0, zc = (z0 + z1) / 2;
    wood.push(bx(2.2, .22, L, px, Y + DECK - .11, zc, 0x9a8266));
    for (let z = z0 + .25; z < z1; z += .5) wood.push(bx(2.22, .02, .04, px, Y + DECK + .005, z, 0x6e5a44));
    dark.push(bx(1.8, .42, L - .4, px, Y + DECK - .42, zc, 0x2c3036));
    for (let z = z0 + 3; z < z1; z += 9) white.push(bx(.28, .85, .28, px, Y + DECK + .42, z, 0xeceae4), bx(.3, .06, .3, px, Y + DECK + .87, z, 0x3a7ab8));
    for (let z = z0 + 6; z < z1; z += 12) { dark.push(cy(.05, .06, 1.1, px + .9, Y + DECK + .55, z, 0x2a2e34, 6)); bols.push([px + .9, Y + DECK + 1.15, z]); }
    pad(px - 1.1, px + 1.1, z0, z1, Y + DECK);
  }
  // digue : bras ouest (perpendiculaire au quai) puis bras sud jusqu'au feu vert
  conc.push(bx(8, .9, 1, -164, Y - .45, .5, 0x9a948a)); pad(-168, -158, -.2, 1.2, Y);
  conc.push(bx(4, 1.1, 45.5, ARMX, Y - .55, 23.5, 0xa8a296)); pad(ARMX - 2, ARMX + 2, 0, 46.5, Y);
  const segs = 12; for (let i = 0; i < segs; i++) { const t0 = i / segs, t1 = (i + 1) / segs, x0 = xB(t0), x1 = xB(t1), z0 = zB(t0), z1 = zB(t1), l = Math.hypot(x1 - x0, z1 - z0) + .3, a = Math.atan2(z1 - z0, x1 - x0);
    conc.push(col(new THREE.BoxGeometry(l, 1.1, 3.6).rotateY(-a).translate((x0 + x1) / 2, Y - .55, (z0 + z1) / 2), 0xa8a296));
    pad(Math.min(x0, x1) - .2, Math.max(x0, x1) + .2, Math.min(z0, z1) - 1.7, Math.max(z0, z1) + 1.7, Y); }
  // feu vert à l'entrée du port
  const tx = xB(1), tz = zB(1);
  white.push(cy(.45, .55, 4, tx, Y + 2, tz, 0xf2f2ee, 10), cy(.5, .5, .7, tx, Y + 3.6, tz, 0x1f8a3a, 10), cy(.3, .3, .5, tx, Y + 4.25, tz, 0xdfe8e0, 8));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0x40ff70 })); beacon.position.set(tx, Y + 4.65, tz); G.add(beacon); BEACON = beacon;
  // enrochement côté lac
  const rk = new THREE.DodecahedronGeometry(1, 0), rocks = [];
  for (let z = 0; z < 47; z += .9) for (let k = 0; k < 2; k++) rocks.push([ARMX - 2.4 - k * 1.3 + RR(-.3, .3), WL - .2 + (1 - k) * .45, z + RR(-.3, .3), RR(.6, 1.05)]);
  for (let t = 0; t <= 1.001; t += .012) for (let k = 0; k < 2; k++) rocks.push([xB(t) + RR(-.3, .3), WL - .2 + (1 - k) * .45, zB(t) + 2.3 + k * 1.3 + RR(-.3, .3), RR(.6, 1.05)]);
  for (let a = 0; a < 6.28; a += .5) rocks.push([tx + Math.cos(a) * 2.6, WL, tz + Math.sin(a) * 2.6, RR(.7, 1.1)]);
  const rim = new THREE.InstancedMesh(rk, new THREE.MeshStandardMaterial({ color: 0x8c8678, roughness: .95, flatShading: true }), rocks.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  rocks.forEach(([x, y, z, s], i) => { e.set(R() * 3, R() * 3, R() * 3); q.setFromEuler(e); m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * .7, s)); rim.setMatrixAt(i, m4); });
  rim.receiveShadow = true; G.add(rim);
  // pieux d'amarrage au bout des places
  const piles = [];
  for (const px of PONT) for (const s of [-1, 1]) for (let z = 4.2; z <= 35; z += 2.85) piles.push(cy(.1, .12, 3.4, px + s * 7.75, WL + .5, z, 0x3a3026, 6));
  // bollards et lampadaires bas des pontons
  for (const [x, y, z] of bols) white.push(sp(.12, x, y, z, 0xfff2cc, 6, 4));
  mesh(wood, VCM({ r: .85 })); mesh(conc, VCM({ r: .95 })); mesh(dark, VCM({ r: .6, m: .3 })); mesh(white, VCM({ r: .5 })); mesh(piles, VCM({ r: .9 }));
  // bateaux : places des pontons, du bras ouest et de la digue sud
  const slots = [];
  for (const px of PONT) for (const s of [-1, 1]) for (let z = 5.6; z <= 34; z += 2.85) slots.push({ x: px + s * (1.1 + .35), z, ry: s > 0 ? 0 : Math.PI, side: s });
  for (let z = 4; z <= 42; z += 2.9) slots.push({ x: ARMX + 2 + .35, z, ry: 0, side: 1 });
  for (let t = .1; t <= .9; t += .046) { const x = xB(t); slots.push({ x, z: zB(t) - 1.8 - .35, ry: Math.PI / 2, side: 1, along: true }); }
  buildBoats(slots);
  if (label) { const s = label('⚓ Port d’Ouchy', '#ffffff', '#1d4a6a', 5); s.position.set(-124.5, Y + 3.4, -1.3); G.add(s); }
}
function buildBoats(slots) {
  const kinds = { sail: { L: 6.2, B: 2.3, D: .9, list: [] }, motor: { L: 5.4, B: 2.1, D: .75, list: [] } };
  for (const s of slots) { const r = R(); if (r < .08) continue; const k = r < .72 ? 'sail' : 'motor', K = kinds[k], sc = RR(.85, 1);
    const half = K.L * sc / 2; let x = s.x, z = s.z;
    if (s.along) z -= half; else x += s.side * half;
    K.list.push({ x, z, ry: s.ry + (s.along ? 0 : 0) , sc, c: PICK(HULLS) }); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (const k of ['sail', 'motor']) {
    const K = kinds[k], n = K.list.length; if (!n) continue;
    const hm = new THREE.MeshStandardMaterial({ roughness: .35 }), rm = VCM({ r: .6 }); bob(hm); bob(rm);
    const hull = new THREE.InstancedMesh(NI(hullGeo(K.L, K.B, K.D)), hm, n), rig = new THREE.InstancedMesh(k === 'sail' ? sailRig(K.L, K.B) : motorRig(K.L, K.B), rm, n);
    // les bateaux le long de la digue sud pointent vers le nord (proue vers -z)
    K.list.forEach((b, i) => { q.setFromAxisAngle(up, b.ry === Math.PI / 2 ? Math.PI / 2 : b.ry); m4.compose(new THREE.Vector3(b.x, WL + .45, b.z), q, new THREE.Vector3(b.sc, b.sc, b.sc)); hull.setMatrixAt(i, m4); rig.setMatrixAt(i, m4); hull.setColorAt(i, c.set(b.c)); });
    hull.castShadow = rig.castShadow = !LOW && !MED; hull.receiveShadow = true; G.add(hull, rig); OUCHY.boats += n;
  }
}
// ------------------------------------------------------------------ pédalos : petits pontons à l'est (comme devant le château, côté Tour Haldimand)
const PEDX = [52, 64, 76], PEDC = [0xf2c418, 0xe8402a, 0x2a7ad8, 0x3ab05a, 0xf28a1a, 0xf4f4f0];
let PED = null; const pedMove = [];
function buildPedalos() {
  const wood = [], dark = [];
  for (const px of PEDX) {
    const a = Math.atan2(.43, 2.4); wood.push(col(new THREE.BoxGeometry(1.2, .1, 2.45).rotateX(a).translate(px, Y - .27, 2.2), 0x8a7258)); pad(px - .6, px + .6, .5, 3.4, (X, Z) => Y - .02 - .43 * Math.min(1, Math.max(0, (Z - 1) / 2.4)));
    wood.push(bx(1.6, .18, 9, px, Y - .54, 7.9, 0x9a8266)); for (let z = 3.6; z < 12.4; z += .45) wood.push(bx(1.62, .02, .04, px, Y - .445, z, 0x6e5a44));
    for (let z = 4; z < 12.5; z += 2.9) for (const s of [-1, 1]) dark.push(cy(.09, .09, 2.2, px + s * .85, WL + .4, z, 0x3a3026, 6));
    pad(px - .8, px + .8, 3.4, 12.4, Y - .45);
  }
  mesh(wood, VCM({ r: .85 })); mesh(dark, VCM({ r: .9 }));
  // Coques profilées et bord arrondi, en conservant animations et points d'amarrage.
  const base=(L,W,H,x,y,z,c)=>col(new THREE.SphereGeometry(1,12,8).scale(L,H,W).translate(x,y,z),c);
  const g=mergeGeometries([
    col(hullGeo(2.62,.52,.31).translate(0,.23,.54),0xffffff),
    col(hullGeo(2.62,.52,.31).translate(0,.23,-.54),0xffffff),
    base(.93,.69,.17,-.1,.30,0,0xe0dfda),
    base(.19,.30,.11,-.53,.56,.33,0x514943),base(.19,.30,.11,-.53,.56,-.33,0x514943),
    base(.22,.22,.064,-.32,.39,.35,0x433f3d),base(.22,.22,.064,-.32,.39,-.35,0x433f3d),
    col(new THREE.BoxGeometry(1.12,.055,.51).rotateZ(-.52).translate(.55,.78,0),0xf2f1ea),
    col(new THREE.TorusGeometry(.15,.018,5,13).rotateY(Math.PI/2).translate(.1,.52,.28),0x4a4645),
  ]);
  const mat=new THREE.MeshStandardMaterial({roughness:.40,vertexColors:true});bob(mat,.04,.03);
  const list = [];
  for (const px of PEDX) for (const s of [-1, 1]) for (let z = 4.2; z <= 11.8; z += 1.55) if (R() > .12) list.push([px + s * (.8 + .35 + .85), z, s > 0 ? 0 : Math.PI]);
  const N = list.length + 3; PED = new THREE.InstancedMesh(g, mat, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  list.forEach(([x, z, ry], i) => { q.setFromAxisAngle(up, ry); m4.compose(new THREE.Vector3(x, WL + .25, z), q, new THREE.Vector3(1, 1, 1)); PED.setMatrixAt(i, m4); PED.setColorAt(i, c.set(PEDC[i % PEDC.length])); });
  for (let k = 0; k < 3; k++) { pedMove.push({ i: list.length + k, cx: 62 + k * 14, cz: 22 + k * 5, r: 6 + k * 2, w: (k % 2 ? -1 : 1) * .07, a: k * 2 }); PED.setColorAt(list.length + k, c.set(PEDC[(k * 2 + 1) % 6])); }
  PED.castShadow = !LOW; PED.receiveShadow = true; G.add(PED);
  if (label) { const s = label('🚲 Pédalos · Location', '#1d2a3a', '#ffd36a', 4.2); s.position.set(64, Y + 2.6, -1.3); G.add(s); }
}
// ------------------------------------------------------------------ voiliers au large
let SAILS = null; const sailors = [];
function buildLakeBoats() {
  const n = 6, hm = new THREE.MeshStandardMaterial({ roughness: .35 }), rm = VCM({ r: .6, x: { side: THREE.DoubleSide } }); bob(hm, .1, .03); bob(rm, .1, .03);
  const hull = new THREE.InstancedMesh(NI(hullGeo(8, 2.6, 1)), hm, n), rig = new THREE.InstancedMesh(lakeRig(8), rm, n), c = new THREE.Color();
  for (let i = 0; i < n; i++) { sailors.push({ z: [90, 140, 210, 300, 420, 560][i], v: RR(2, 3.6) * (i % 2 ? -1 : 1), x: RR(-500, 500), heel: RR(.1, .2) }); hull.setColorAt(i, c.set(PICK(HULLS))); }
  hull.frustumCulled = rig.frustumCulled = false; G.add(hull, rig); SAILS = { hull, rig };
}
// ------------------------------------------------------------------ cygnes et canards
let BIRDS = null; const birds = [];
function swanGeo(duck) {
  const k = duck ? .55 : 1, w = duck ? 0x6a5038 : 0xf6f6f2, g = [col(new THREE.SphereGeometry(.34 * k, 10, 7).scale(1.7, .8, 1).translate(0, .1 * k, 0), w), col(new THREE.ConeGeometry(.14 * k, .35 * k, 6).rotateZ(Math.PI / 2 + .5).translate(-.58 * k, .22 * k, 0), w)];
  if (duck) { g.push(sp(.13, .36 * k + .05, .38 * k, 0, 0x1f5a2a, 8, 6), col(new THREE.ConeGeometry(.04, .14, 5).rotateZ(-Math.PI / 2).translate(.36 * k + .2, .36 * k, 0), 0xd8a020)); }
  else { const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(.4, .15, 0), new THREE.Vector3(.52, .48, 0), new THREE.Vector3(.44, .78, 0), new THREE.Vector3(.5, .88, 0)]);
    g.push(col(new THREE.TubeGeometry(cv, 8, .055, 6), w), sp(.085, .54, .88, 0, w, 8, 6), col(new THREE.ConeGeometry(.04, .16, 6).rotateZ(-Math.PI / 2).translate(.66, .86, 0), 0xe0702a), sp(.03, .6, .9, 0, 0x111111, 5, 4)); }
  return mergeGeometries(g);
}
function buildBirds() {
  const mk = (duck, n) => { const m = new THREE.InstancedMesh(swanGeo(duck), VCM({ r: .7 }), n); m.frustumCulled = false; m.castShadow = !LOW; G.add(m); return m; };
  BIRDS = { swan: mk(false, 9), duck: mk(true, 14) };
  const zones = [[24, 26, 10], [110, 20, 14], [-40, 14, 10], [-125, 22, 8], [150, 30, 12]];
  for (let i = 0; i < 9; i++) { const [cx, cz, r] = zones[i % zones.length]; birds.push({ m: BIRDS.swan, i, cx: cx + RR(-4, 4), cz: cz + RR(-3, 3), r: r * RR(.4, 1), w: RR(.02, .05) * (R() < .5 ? -1 : 1), a: R() * 6.3 }); }
  for (let i = 0; i < 14; i++) { const [cx, cz, r] = zones[(i + 2) % zones.length]; birds.push({ m: BIRDS.duck, i, cx: cx + RR(-5, 5), cz: cz + RR(-3, 3), r: r * RR(.3, .9), w: RR(.04, .09) * (R() < .5 ? -1 : 1), a: R() * 6.3 }); }
}

// ------------------------------------------------------------------ massifs de fleurs (Poly Haven CC0)
// k : agrandissement par rapport à la taille réelle du scan (lisible en jeu), w : empreinte au sol pour le tapis peint,
// tint : teinte appliquée aux seuls pétales (gazanias rouges, pervenches violettes)
const SPEC = { gaz: { f: 'gazania', k: 2, w: .55, c: '#f0761c' }, gazR: { f: 'gazania', k: 2, w: .55, c: '#d8302a', tint: [1, .42, .34] }, urs: { f: 'ursinia', k: 1.8, w: .5, c: '#f7a422' },
  peri: { f: 'periwinkle', k: 1.25, w: .5, c: '#d050b8' }, periV: { f: 'periwinkle', k: 1.25, w: .5, c: '#7a5ae0', tint: [.5, .72, 1.3] } };
const BEDS = [], PLANTS = []; let VARS = null;
function addBed(b) { BEDS.push(b); return b; }
function plantBeds() {
  const P = (sp, x, y, z, s = 1) => PLANTS.push({ sp, x: x + RR(-.05, .05), y, z: z + RR(-.05, .05), s: s * RR(.85, 1.15), r: R() * 6.28 });
  for (const b of BEDS) {
    if (b.kind === 'planter') { // bac le long du lac : pervenches qui débordent, gazanias, héliophilas au centre
      for (let u = -b.L / 2 + .25; u <= b.L / 2 - .2; u += .4) { const k = Math.round(u / .4);
        P(k % 2 ? 'peri' : 'gaz', b.x + u, b.y, b.z - .32); P(k % 3 === 0 ? 'urs' : 'periV', b.x + u + .2, b.y, b.z); P(k % 2 ? 'gaz' : 'gazR', b.x + u, b.y, b.z + .32); }
    } else if (b.kind === 'bande') { // plate-bande en mosaïque : bordure jaune, ruban violet, losanges orange et bleus
      const [A, B2] = b.pal;
      for (let u = -b.L / 2 + .22; u <= b.L / 2 - .2; u += .38) for (let v = -b.D / 2 + .22; v <= b.D / 2 - .2; v += .38) {
        const e = Math.min(b.L / 2 - Math.abs(u), b.D / 2 - Math.abs(v));
        const sp = e < .32 ? (b.rim || 'gazR') : e < .7 ? 'peri' : ((Math.floor((Math.abs(u) * .9 + Math.abs(v) * 1.6) / .9)) % 2 ? A : B2);
        P(sp, b.x + u, b.y, b.z + v); }
    } else { // corbeille ovale sur la pelouse : arbustes au cœur, couronnes de couleurs
      for (let u = -b.a; u <= b.a; u += .4) for (let v = -b.c; v <= b.c; v += .4) {
        const r = Math.hypot(u / b.a, v / b.c); if (r > .96) continue;
        if (r < .28) { P(R() < .6 ? 'periV' : 'peri', b.x + u, b.y, b.z + v, 1.15); continue; }
        const sp = r > .82 ? b.pal[0] : r > .62 ? b.pal[1] : r > .42 ? b.pal[2] : 'periV';
        P(sp, b.x + u, b.y, b.z + v); }
      
    }
  }
  OUCHY.plants = PLANTS.length; OUCHY.beds = BEDS.length; Object.defineProperty(OUCHY, '_P', { value: PLANTS, enumerable: false });
}
function buildBedsGeometry() {
  const stone = [], soilTop = [];
  // bacs en pierre le long du quai, entre les lampadaires (x des lampadaires : -147 + 15k)
  for (let k = 0; k <= 19; k++) { const x = -139.5 + 15 * k; if (x > 140 || Math.abs(x + 4.5) < 1 || (x > 45 && x < 80) || PONT.some(px => Math.abs(px - x) < 5.5)) continue;
    stone.push(bx(9, .5, 1.1, x, Y + .25, -1.35, 0xbdb4a2), bx(9.2, .08, .16, x, Y + .54, -1.92, 0xd2cab8), bx(9.2, .08, .16, x, Y + .54, -.78, 0xd2cab8), bx(.16, .08, 1.26, x - 4.52, Y + .54, -1.35, 0xd2cab8), bx(.16, .08, 1.26, x + 4.52, Y + .54, -1.35, 0xd2cab8));
    addBed({ kind: 'planter', x, z: -1.35, y: Y + .52, L: 8.6, D: .9 }); SC.solids.push({ x, z: -1.35, hw: 4.6, hd: .63, y0: Y, top: Y + .6 }); }
  // plates-bandes surélevées (à la place des anciennes)
  const pals = [['gaz', 'periV'], ['urs', 'periV'], ['gaz', 'peri'], ['periV', 'gazR'], ['gaz', 'periV'], ['urs', 'peri'], ['gaz', 'periV'], ['periV', 'urs'], ['gaz', 'periV']];
  for (let i = 0; i < 9; i++) { const x = -120 + i * 30, z = -16.5;
    stone.push(bx(8.6, .42, .16, x, Y + .21, z - 1.32, 0xb7ae9c), bx(8.6, .42, .16, x, Y + .21, z + 1.32, 0xb7ae9c), bx(.16, .42, 2.8, x - 4.22, Y + .21, z, 0xb7ae9c), bx(.16, .42, 2.8, x + 4.22, Y + .21, z, 0xb7ae9c));
    addBed({ kind: 'bande', x, z, y: Y + .38, L: 8.3, D: 2.5, pal: pals[i] }); }
  // corbeilles ovales sur la pelouse, entre les platanes
  const cpal = [['peri', 'gaz', 'gazR'], ['gazR', 'urs', 'gaz'], ['peri', 'gazR', 'gaz'], ['gazR', 'gaz', 'urs'], ['peri', 'urs', 'gazR'], ['gazR', 'gaz', 'peri'], ['peri', 'gaz', 'urs'], ['gazR', 'urs', 'gaz']];
  [-136, -112, -21, 7, 42, 70, 98, 126].forEach((x, i) => { const z = -31.5, a = 4.2, c = 2.7;
    for (let t = 0; t < 40; t++) { const a0 = t / 40 * Math.PI * 2, a1 = (t + 1) / 40 * Math.PI * 2, x0 = x + Math.cos(a0) * (a + .12), z0 = z + Math.sin(a0) * (c + .12), x1 = x + Math.cos(a1) * (a + .12), z1 = z + Math.sin(a1) * (c + .12);
      stone.push(col(new THREE.BoxGeometry(Math.hypot(x1 - x0, z1 - z0) + .04, .2, .18).rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate((x0 + x1) / 2, Y + .08, (z0 + z1) / 2), 0xc4bcaa)); }
    addBed({ kind: 'oval', x, z, y: Y + .1, a, c, pal: cpal[i] }); SC.solids.push({ x, z, hw: a * .85, hd: c * .8, y0: Y, top: Y + .5 }); });
  mesh(stone, VCM({ r: .92 }), true);
  for (const fb of FRONT_BEDS) addBed({ ...fb }); // bacs du jardin des roses et de la place du m2 (ouchy-front.js)
  plantBeds(); buildCarpet();
}
// tapis peint sous les plantes : de loin, les massifs restent colorés (un seul appel de dessin)
function buildCarpet() {
  const PX = 22, cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const x = cv.getContext('2d');
  x.fillStyle = '#3a2a1e'; x.fillRect(0, 0, 1024, 1024);
  let cx = 0, cyy = 0, rowH = 0; const geos = [];
  for (const b of BEDS) {
    const w = (b.kind === 'oval' ? b.a * 2 : b.L) * PX, h = (b.kind === 'oval' ? b.c * 2 : b.D) * PX;
    if (cx + w > 1024) { cx = 0; cyy += rowH + 2; rowH = 0; } b.reg = [cx, cyy, w, h]; cx += w + 2; rowH = Math.max(rowH, h);
  }
  const toPx = (b, X, Z) => { const [rx, ry, w, h] = b.reg, hw = b.kind === 'oval' ? b.a : b.L / 2, hd = b.kind === 'oval' ? b.c : b.D / 2; return [rx + (X - b.x + hw) / (2 * hw) * w, ry + (Z - b.z + hd) / (2 * hd) * h]; };
  const byBed = new Map(); for (const p of PLANTS) { let best = null, bd = 1e9; for (const b of BEDS) { const d = Math.abs(b.x - p.x) + Math.abs(b.z - p.z) * 2; if (d < bd) { bd = d; best = b; } } p.bed = best; }
  for (const pass of [0, 1]) for (const p of PLANTS) { const [X, Z] = toPx(p.bed, p.x, p.z), S = SPEC[p.sp], r = S.w * .5 * PX * p.s;
    if (!pass) { x.fillStyle = '#2c4f22'; x.beginPath(); x.arc(X, Z, r * .95, 0, 6.3); x.fill(); } else for (let k = 0; k < 6; k++) { x.fillStyle = S.c; x.globalAlpha = .8; x.beginPath(); x.arc(X + (R() - .5) * r * 1.4, Z + (R() - .5) * r * 1.4, Math.max(1, r * .12), 0, 6.3); x.fill(); x.globalAlpha = 1; } }
  for (const b of BEDS) { const [rx, ry, w, h] = b.reg, u0 = rx / 1024, u1 = (rx + w) / 1024, v0 = 1 - ry / 1024, v1 = 1 - (ry + h) / 1024;
    let g;
    if (b.kind === 'oval') { g = new THREE.CircleGeometry(1, 28); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i); uv.setXY(i, u0 + (px + 1) / 2 * (u1 - u0), v1 + (py + 1) / 2 * (v0 - v1)); }
      g.scale(b.a, b.c, 1); }
    else { g = new THREE.PlaneGeometry(b.L, b.D); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v0 : v1); }
    // le plan est dans (x, y) ; y de la forme → -z après rotation, donc le haut de la texture (v1 côté y>0) se retrouve côté -z
    g.rotateX(-Math.PI / 2).translate(b.x, b.y + .005, b.z);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    geos.push(g.index ? g.toNonIndexed() : g); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); m.receiveShadow = true; G.add(m);
}
function petalTint(mat, tint) { // vent + teinte des pétales (pixels où le rouge ou le bleu dominent le vert)
  const T = new THREE.Vector3(...(tint || [1, 1, 1]));
  mat.onBeforeCompile = s => { s.uniforms.uT = UT; s.uniforms.uTint = { value: T };
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
    transformed.x += sin(uT * 1.9 + ph) * .06 * transformed.y; transformed.z += cos(uT * 1.6 + ph * 1.3) * .05 * transformed.y; }
  #endif`);
    s.fragmentShader = 'uniform vec3 uTint;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { vec3 c0 = diffuseColor.rgb; float pet = smoothstep(.0, .08, max(c0.r, c0.b) - c0.g * 1.1); diffuseColor.rgb = mix(c0, clamp(c0 * uTint, 0., 1.), pet); }`); };
  mat.customProgramCacheKey = () => 'fl' + T.toArray().join(',');
}
// v64 : les mêmes fleurs scannées pour les quais de Montreux (grab3d-ville.js)
let FLP = null; export function flowerVariants() { return FLP || (FLP = VARS ? Promise.resolve(VARS) : loadFlowers()); }
export const FLOWER_SPEC = SPEC;
async function loadFlowers() {
  const files = {}, out = {};
  for (const S of Object.values(SPEC)) if (!files[S.f]) files[S.f] = load(S.f);
  for (const [k, S] of Object.entries(SPEC)) {
    const gl = await files[S.f]; gl.scene.updateMatrixWorld(true); const vs = [];
    gl.scene.traverse(o => { if (!o.isMesh) return;
      const g = new THREE.BufferGeometry(); for (const [n, c] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = o.geometry.getAttribute(n); if (!a) continue; const f = new Float32Array(a.count * c); for (let i = 0; i < a.count; i++) { f[i * c] = a.getX(i); f[i * c + 1] = a.getY(i); if (c > 2) f[i * c + 2] = a.getZ(i); } g.setAttribute(n, new THREE.BufferAttribute(f, c)); }
      if (o.geometry.index) g.setIndex(Array.from(o.geometry.index.array));
      g.applyMatrix4(o.matrixWorld); g.computeBoundingBox(); const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()); g.translate(-c.x, -bb.min.y, -c.z);
      const mat = o.material.clone(); mat.vertexColors = false; mat.side = THREE.DoubleSide; mat.alphaTest = .45; mat.transparent = false; mat.envMapIntensity = .6; petalTint(mat, S.tint);
      vs.push({ geo: g, mat, base: S.k, tris: (g.index ? g.index.count : g.attributes.position.count) / 3 }); });
    out[k] = vs; }
  return out;
}
let IMS = []; const camP = new THREE.Vector3(); let lastPX = 1e9, lastPZ = 1e9, plantT = 0;
function setupPlantMeshes() {
  for (const p of PLANTS) { const vs = VARS[p.sp]; p.v = vs[Math.floor(R() * vs.length)]; }
  const cnt = new Map(); for (const p of PLANTS) cnt.set(p.v, (cnt.get(p.v) || 0) + 1);
  for (const [v, n] of cnt) { const im = new THREE.InstancedMesh(v.geo, v.mat, n); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; G.add(im); v.im = im; IMS.push(v); }
}
const BUDGET = QKEY === 'ultra' ? 1.3e6 : QKEY === 'high' ? 9e5 : MED ? 5e5 : 2.4e5, PRAD = QKEY === 'ultra' || QKEY === 'high' ? 62 : MED ? 48 : 34;
function updatePlants(force) {
  if (!IMS.length) return; const cam = window.__LZ && window.__LZ.camera; if (!cam) return; cam.getWorldPosition(camP);
  if (!force && Math.hypot(camP.x - lastPX, camP.z - lastPZ) < 2.5) return; lastPX = camP.x; lastPZ = camP.z;
  const near = []; for (const p of PLANTS) { const d = (p.x - camP.x) ** 2 + (p.z - camP.z) ** 2; if (d < PRAD * PRAD) { p.d = d; near.push(p); } }
  near.sort((a, b) => a.d - b.d);
  for (const v of IMS) v.im.count = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3(); let tris = 0, shown = 0;
  for (const p of near) { if (tris > BUDGET) break; const v = p.v, s = v.base * p.s; q.setFromAxisAngle(up, p.r); m4.compose(pos.set(p.x, p.y, p.z), q, scl.set(s, s, s)); v.im.setMatrixAt(v.im.count++, m4); tris += v.tris; shown++; }
  for (const v of IMS) v.im.instanceMatrix.needsUpdate = true;
  OUCHY.shown = shown; OUCHY.tris = tris;
}

// ------------------------------------------------------------------ décor de vie : glacier, pique-nique
function buildLifeProps() {
  const g = [];
  // kiosque à glaces (stores rayés)
  const kx = -31.5, kz = -12.1; // à l'écart du chemin de la moto de Leïla (arrivee.js)
  g.push(bx(2.4, 1.1, 1.4, kx, Y + .55, kz, 0xf2efe6), bx(2.5, .08, 1.5, kx, Y + 1.12, kz, 0x8a6a4a), bx(2.4, 1.2, .1, kx, Y + 1.75, kz - .65, 0xf2efe6));
  for (let i = 0; i < 6; i++) g.push(col(new THREE.BoxGeometry(.42, .05, 1.2).rotateX(.35).translate(kx - 1.05 + i * .42, Y + 2.45, kz + .25), i % 2 ? 0xffffff : 0xd8405a));
  for (const s of [-1, 1]) g.push(cy(.04, .04, 1.4, kx + s * 1.15, Y + 1.8, kz + .55, 0xb8b8bc, 5));
  for (let i = 0; i < 5; i++) g.push(sp(.09, kx - .7 + i * .35, Y + 1.25, kz + .35, [0xf7e0e8, 0x8a5a3a, 0xf2e6a8, 0xb8e0c0, 0xe8a0b0][i], 6, 5));
  SC.solids.push({ x: kx, z: kz, hw: 1.3, hd: .8, y0: Y, top: Y + 2.6 });
  // nappes de pique-nique
  for (const [x, z, c] of [[-124, -37.5, 0xc83a3a], [113, -38, 0x3a6ac8]]) g.push(bx(1.8, .02, 1.4, x, Y + .01, z, c), bx(.4, .3, .3, x + .5, Y + .16, z - .3, 0x8a6a3a));
  mesh(g, VCM({ r: .7 }), true);
  if (label) { const s = label('🍦 Glaces', '#7a1a2a', '#fff4f0', 2.6); s.position.set(kx, Y + 3.1, kz + .4); G.add(s); }
}

// ------------------------------------------------------------------ promeneurs
const AG = [];
const LOOK = () => { const body = R() < .5 ? 1 : 0; let outfit = Math.floor(R() * 13); if (outfit === 9 || outfit === 0 && R() < .6) outfit = 11; return { skin: Math.floor(R() * 6), hair: Math.floor(R() * 8), hairCol: Math.floor(R() * 9), beard: !body && R() < .25 ? 1 : 0, build: Math.floor(R() * 3), outfit, shoes: Math.floor(R() * 3), watch: false, chain: false, body, hat: 0, glasses: R() < .15 ? 1 : 0, face: false }; };
function agent(o) { const a = { look: LOOK(), sc: 1, pose: 'idle', ry: 0, y: Y, h: null, full: false, d: 1e9, ...o }; if (a.kind === 'walk') { a.x = RR(a.x0, a.x1); a.dir = R() < .5 ? 1 : -1; } AG.push(a); return a; }
function buildPeople() {
  const lanes = [-3.4, -5, -6.6, -10.4];
  for (let i = 0; i < 10; i++) { const x0 = RR(-155, 60), len = RR(60, 150); agent({ kind: 'walk', z: PICK(lanes) + RR(-.2, .2), x0, x1: Math.min(155, x0 + len), sp: RR(1.05, 1.5), pose: 'walk' }); }
  for (let i = 0; i < 3; i++) { const a = agent({ kind: 'walk', z: PICK(lanes), x0: -150, x1: 150, sp: RR(2.7, 3.4), pose: 'run' }); a.look.outfit = PICK([4, 10, 5]); }
  for (let i = 0; i < 3; i++) { const x0 = RR(-140, 20), z = PICK([-5, -6.6]), sp = RR(.95, 1.15), dir = R() < .5 ? 1 : -1, x = RR(x0, x0 + 90);
    const p = agent({ kind: 'walk', z, x0, x1: x0 + 90, sp, pose: 'walk' }), c = agent({ kind: 'walk', z: z + .65, x0, x1: x0 + 90, sp, pose: 'walk', sc: .62, child: true });
    p.x = c.x = x; p.dir = c.dir = dir; c.look.outfit = PICK([5, 11, 4, 6]); }
  for (let i = 0; i < 3; i++) agent({ kind: 'walk', z: -40.5 + RR(-.4, .4), x0: RR(-150, 0), x1: RR(40, 150), sp: RR(1, 1.3), pose: 'walk' });
  // bancs du quai (x = -133 + 19k, assise à z = -8.5, face au lac)
  const benches = []; for (let k = 0; k <= 14; k++) benches.push(-133 + 19 * k); for (let i = benches.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [benches[i], benches[j]] = [benches[j], benches[i]]; }
  benches.slice(0, 5).forEach((x, i) => { if (i % 3 === 0) { agent({ kind: 'sit', x: x - .45, z: -8.42, ry: 0, pose: 'sit' }); agent({ kind: 'sit', x: x + .45, z: -8.42, ry: 0, pose: i % 2 ? 'talk' : 'sit' }); } else agent({ kind: 'sit', x: x + RR(-.5, .5), z: -8.42, ry: 0, pose: R() < .4 ? 'phone' : 'sit' }); });
  // au bord de l'eau, face au lac
  for (const k of [1, 4, 7, 12, 15, 17]) agent({ kind: 'stand', x: -147 + 15 * k + RR(1.2, 2.2), z: -.95, ry: RR(-.3, .3), pose: R() < .35 ? 'phone' : 'idle' });
  // groupes qui discutent
  for (const [cx, cz] of [[-62, -6.2], [36, -7], [96, -5.6]]) { const n = 2 + (R() < .5 ? 1 : 0); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + R(); const x = cx + Math.cos(a) * .75, z = cz + Math.sin(a) * .75;
    agent({ kind: 'stand', x, z, ry: Math.atan2(cx - x, cz - z), pose: i === 0 ? 'talk' : PICK(['idle', 'talk', 'idle']) }); } }
  // danseur de rue sur le quai et son public (hors du trajet de la moto de Leïla)
  const BX = -86, BZ = -6.4; agent({ kind: 'stand', x: BX, z: BZ, ry: 0, pose: 'dance', look: { ...LOOK(), outfit: 6 } });
  for (const a of [-.9, .1, 1.0, 2.4]) { const x = BX + Math.sin(a) * 2.4, z = BZ + Math.cos(a) * 2.4; agent({ kind: 'stand', x, z, ry: Math.atan2(BX - x, BZ - z), pose: R() < .3 ? 'phone' : 'idle' }); }
  // glacier : vendeur et clients
  agent({ kind: 'stand', x: -31.5, z: -12.55, ry: 0, pose: 'talk', look: { ...LOOK(), outfit: 5 } });
  agent({ kind: 'stand', x: -32.1, z: -10.9, ry: Math.PI, pose: 'idle' }); agent({ kind: 'stand', x: -30.7, z: -10.7, ry: Math.PI + .3, pose: 'phone' }); agent({ kind: 'stand', x: -31.4, z: -9.9, ry: Math.PI, pose: 'idle', sc: .62, child: true });
  // pique-nique sur la pelouse
  for (const [x, z] of [[-124, -37.5], [113, -38]]) { agent({ kind: 'sit', x: x - .5, z: z + .1, ry: Math.PI / 2, pose: 'sit', ground: true }); agent({ kind: 'sit', x: x + .3, z: z + .55, ry: Math.PI, pose: 'talk', ground: true }); }
  // marins sur les pontons
  for (const [x, z, ry] of [[-147.4, 14, -Math.PI / 2], [-117.4, 24, Math.PI / 2], [-132.3, 30, -Math.PI / 2]]) agent({ kind: 'stand', x, z, y: Y + DECK, ry, pose: 'interact', look: { ...LOOK(), outfit: PICK([2, 6, 11]) } });
  // Aucun mannequin en sphères/cylindres : seuls les résidents proches sont rendus.
  OUCHY.agents = AG.length;
}
const NFULL = QKEY === 'ultra' ? 9 : QKEY === 'high' ? 8 : MED ? 5 : 3;
const RFULL = LOW ? 24 : 34;
let pickT = 0;
function peopleTick(dt) {
  const pl = window.__LZ && window.__LZ.pl, cam = window.__LZ && window.__LZ.camera; if (!pl || !cam) return; cam.getWorldPosition(camP);
  for (const a of AG) {
    if (a.kind === 'walk') { const dp = Math.hypot(a.x - pl.x, a.z - pl.z); a.wait = dp < 1.3;
      if (!a.wait) { a.x += a.dir * a.sp * dt; if (a.x > a.x1) { a.x = a.x1; a.dir = -1; } else if (a.x < a.x0) { a.x = a.x0; a.dir = 1; } }
      a.ry = a.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
    a.d = Math.hypot(a.x - camP.x, a.z - camP.z);
  }
  pickT -= dt; if (pickT <= 0) { pickT = .3; const s = AG.filter(a => a.d < RFULL).sort((p, q) => p.d - q.d); const keep = new Set(s.slice(0, NFULL)); for (const a of AG) a.wantFull = keep.has(a); }
  let full = 0;
  for (const a of AG) {
    if (!a.wantFull) { if (a.h) a.h.g.visible = false; continue; }
    if (!a.h) {
      a.h = makeHuman(a.look); a.h.g.scale.setScalar(a.sc);
      Object.assign(a.h.g.userData, { realOnly: true, realPriority: a.kind === 'sit' ? 2 : 1 });
      G.add(a.h.g);
    }
    const hm = a.h, gy = a.ground ? Y - .02 : a.y;
    hm.g.visible = true; hm.g.position.set(a.x, gy - (a.ground ? .46 * a.sc : 0), a.z); hm.g.rotation.y = a.ry; full++;
    const pose = a.kind === 'walk' ? (a.wait ? 'idle' : a.pose) : a.kind === 'sit' ? 'sit' : a.pose;
    animate(hm, pose, dt, a.kind === 'walk' ? (a.pose === 'run' ? a.sp / 3.2 : a.sp / 1.4 / Math.max(.7, a.sc)) : 1);
  }
  OUCHY.full = full;
}

// ------------------------------------------------------------------ animation (boucle à part : pas besoin de toucher au onTick de la scène)
const tp = new THREE.Vector3(), ts = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0); // v64 : manquaient (toute l’animation des quais s’arrêtait : voiliers, oiseaux, fleurs)
function animTick(dt) {
  const t = UT.value;
  if (SAILS) { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    sailors.forEach((s, i) => { s.x += s.v * dt; if (s.x > 650) s.x = -650; if (s.x < -650) s.x = 650; e.set(s.v > 0 ? -s.heel : s.heel, s.v > 0 ? 0 : Math.PI, 0, 'YXZ'); q.setFromEuler(e); m4.compose(tp.set(s.x, WL + .5, s.z), q, ts.set(1, 1, 1)); SAILS.hull.setMatrixAt(i, m4); SAILS.rig.setMatrixAt(i, m4); });
    SAILS.hull.instanceMatrix.needsUpdate = SAILS.rig.instanceMatrix.needsUpdate = true; }
  if (BIRDS) { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (const b of birds) { b.a += b.w * dt * 2; const x = b.cx + Math.cos(b.a) * b.r, z = b.cz + Math.sin(b.a) * b.r * .6; const dx = -Math.sin(b.a) * b.w, dz = Math.cos(b.a) * b.r * .6 * b.w / Math.max(b.r, .01);
      q.setFromAxisAngle(UPV, Math.atan2(-dz, dx)); m4.compose(tp.set(x, WL + .02 + Math.sin(t * 1.4 + b.i) * .03, z), q, ts.set(1, 1, 1)); b.m.setMatrixAt(b.i, m4); }
    BIRDS.swan.instanceMatrix.needsUpdate = BIRDS.duck.instanceMatrix.needsUpdate = true; }
  if (PED && pedMove.length) { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (const p of pedMove) { p.a += p.w * dt * 2; const x = p.cx + Math.cos(p.a) * p.r, z = p.cz + Math.sin(p.a) * p.r * .7; q.setFromAxisAngle(UPV, Math.atan2(-Math.cos(p.a) * .7 * Math.sign(p.w), -Math.sin(p.a) * Math.sign(p.w))); m4.compose(tp.set(x, WL + .25, z), q, ts.set(1, 1, 1)); PED.setMatrixAt(p.i, m4); }
    PED.instanceMatrix.needsUpdate = true; }
  if (BEACON) BEACON.visible = (t % 4) < 1.2;
  plantT -= dt; if (plantT <= 0) { plantT = .35; updatePlants(false); }
  if (AG.length) peopleTick(dt);
}
let lastT = 0;
function loop(t) {
  requestAnimationFrame(loop); const dt = Math.min(.1, lastT ? (t - lastT) / 1000 : 0); lastT = t;
  if (!SC || !G || !SC.g || !SC.g.visible || (trCur && trCur() !== SC)) return;
  UT.value = t / 1000;
  try { animTick(dt); } catch (e) { if (!loop.err) { loop.err = 1; console.warn('ouchy', e); } }
}

// ------------------------------------------------------------------ branchement sur la scène
function hideOldBeds(g) { // anciens massifs (boîte brune + boules de couleur) : remplacés
  for (const m of g.children) { if (!m.isMesh || !m.geometry) continue; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox;
    if (b.min.z >= -17.95 && b.max.z <= -15.05 && b.min.y >= Y - .05 && b.max.y <= Y + .75) m.visible = false; }
}
function decorate(sc) {
  if (sc.__ou || !sc.g) return; sc.__ou = true; SC = sc; Y = sc.Y; WL = Y - 1.1;
  G = new THREE.Group(); G.name = 'ouchy-v55'; sc.g.add(G);
  const step = (n, f) => { try { f(); } catch (e) { console.warn('ouchy ' + n, e); } };
  step('anciens massifs', () => hideOldBeds(sc.g));
  step('port', buildPort); step('pédalos', buildPedalos); step('voiliers', buildLakeBoats); step('oiseaux', buildBirds);
  step('massifs', buildBedsGeometry); step('vie', buildLifeProps); step('promeneurs', buildPeople);
  // sol praticable : pontons, digue, rampes
  const f0 = sc.floor, h0 = sc.hAt;
  sc.floor = (x, z) => { const p = onPad(x, z); return p ? p.yf(x, z) : f0(x, z); };
  if (h0) sc.hAt = (x, z) => onPad(x, z) ? 1 : h0(x, z);
  loadFlowers().then(v => { VARS = v; setupPlantMeshes(); updatePlants(true); OUCHY.ready = true; }).catch(e => console.warn('ouchy fleurs', e));
  credit();
}
function credit() { // Poly Haven (CC0) dans « Crédits et licences » si la liste existe
  try { for (const l0 of document.querySelectorAll('li')) if (/Poly Haven/.test(l0.textContent) && !l0.parentNode.querySelector('.cr-ouchy')) { const ul = l0.parentNode, li = document.createElement('li'); li.className = 'cr-ouchy'; li.textContent = 'Fleurs des quais d’Ouchy : Poly Haven « Flower Gazania », « Flower Ursinia », « Periwinkle Plant », CC0. Plan du port : orthophoto swisstopo.'; ul.appendChild(li); } } catch (e) {}
}
export function initOuchy() {
  import('./trains.js').then(m => {
    trCur = m.trCur; label = m.label;
    const sc = m.TRAINS_DBG && m.TRAINS_DBG.SC && m.TRAINS_DBG.SC.ouchy; if (!sc) return;
    if (sc.g) decorate(sc);
    else if (sc.build && !sc.build.__ou) { const b0 = sc.build; sc.build = async s => { const r = await b0(s); try { if (r) decorate(r); } catch (e) { console.warn('ouchy', e); } return r; }; sc.build.__ou = true; }
    requestAnimationFrame(loop);
  }).catch(e => console.warn('ouchy', e));
}
