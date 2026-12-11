// v28 « Le Réincarné », v48 « Kaito » : le héros principal, d'après la fiche de personnage de Toledo.
// Visage inchangé (demande de Toledo) : on ne touche qu'aux cheveux, à la cicatrice et au reste du corps.
// Cheveux en pointes, blancs à droite, noirs à reflets rouges à gauche, collés au crâne : sur le corps réaliste
// ils sont taillés dans la surface même du crâne GLB et attachés à l'os de la tête (realhuman.js → hairFor).
// Tenues : gilet rayé (fiche), costume blanc, blouson de cuir. Gants mitaines, montre dorée, aura d'éclairs.
import { THREE } from './core.js';
import { makeHuman, OUTFITS, POSES } from './human.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { setHeroHair } from './realhuman.js';

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, ...o });
const GOLD = std(0xd9a62a, { metalness: .9, roughness: .28, emissive: 0x5a3a00, emissiveIntensity: .35 });
const RED = std(0x9a0e18, { roughness: .4, emissive: 0x5a0008, emissiveIntensity: .6 });

function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; }
function setMat(o, m) { if (!o) return; o.traverse(q => { if (q.isMesh) q.material = m; }); }

// ------------------------------------------------------------------ tenues
export const HERO_STYLES = [
  { k: 'gilet', name: 'Gilet rayé', top: 0x1d2436, up: 0xefeee9, lo: null, pants: 0x1d2436, shoe: 0x4a2618 },
  { k: 'blanc', name: 'Costume blanc', top: 0xeae7e0, up: 0xeae7e0, lo: 0xeae7e0, pants: 0xeae7e0, shoe: 0x4a2618 },
  { k: 'cuir', name: 'Blouson de cuir', top: 0x17171a, up: 0x17171a, lo: 0x17171a, pants: 0x1e1e22, shoe: 0x33221a },
];
export function heroStyle() { try { const v = +localStorage.getItem('lzs-tenue'); return v >= 0 && v < HERO_STYLES.length ? v | 0 : 0; } catch (e) { return 0; } }
const GLOVE = std(0x121214, { roughness: .45 });
export function setHeroStyle(hm, i) {
  i = ((i | 0) + HERO_STYLES.length) % HERO_STYLES.length;
  try { localStorage.setItem('lzs-tenue', String(i)); } catch (e) {}
  if (!hm || !hm.angel) return i;
  const S = HERO_STYLES[i], a = hm.angel; a.style = i;
  const top = std(S.top, { roughness: i === 2 ? .35 : .75 }), up = std(S.up, { roughness: .75 }), pants = std(S.pants, { roughness: .75 }), shoe = std(S.shoe, { roughness: .35 });
  const lo = S.lo === null ? hm.skinM : std(S.lo, { roughness: .75 });
  hm.chest.material = top; if (hm.pelvis) setMat(hm.pelvis, pants);
  for (const L of [hm.L, hm.R]) { setMat(L.up, up); setMat(L.lo, lo); setMat(L.th, pants); setMat(L.sn, pants); setMat(L.ft, shoe); setMat(L.hand, GLOVE); }
  for (const k in a.parts) a.parts[k].visible = a.parts[k].userData.st.includes(i);
  return i;
}

// ------------------------------------------------------------------ cheveux
// tris : triangles du crâne (positions et normales, repère de la tête : y en haut, z vers l'avant, x à gauche du perso)
// o : { yTop, yFront (lisière du front), zFront (avant du crâne) }
let RNG = 1; const rnd = () => (RNG = (RNG * 16807) % 2147483647) / 2147483647;
const CW = new THREE.Color(0xe9ebf0), CW2 = new THREE.Color(0xc9cdd6), CB = new THREE.Color(0x131317), CR = new THREE.Color(0xa0101c), CR2 = new THREE.Color(0xd42030);
export function buildHair(tris, o) {
  RNG = 7;
  const P = tris.p, N = tris.n, n = P.length / 3, parts = [];
  const yTop = o.yTop, yF = o.yFront, span = Math.max(.01, yTop - yF);
  const colAt = (x, y, z, k) => x < -.006 ? (k % 3 ? CW : CW2) : x > .006 ? (k % 5 === 1 ? CR : k % 7 === 3 ? CR2 : CB) : (k % 2 ? CW : CB);
  // coque : le crâne lui-même, légèrement gonflé (plus de volume sur le dessus)
  { const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], up = Math.max(0, Math.min(1, (y - yF) / span));
      const off = o.off + o.vol * up * up;
      pos[i * 3] = x + N[i * 3] * off; pos[i * 3 + 1] = y + N[i * 3 + 1] * off; pos[i * 3 + 2] = z + N[i * 3 + 2] * off;
      c.copy(x < -.004 ? CW : CB); if (x > .004 && Math.sin(z * 90 + y * 40) > .93) c.copy(CR); col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N.slice(), 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g); }
  // mèches en pointes, plantées dans la coque (aucun jour entre les cheveux et la tête)
  const cent = []; for (let t = 0; t < n; t += 3) { const c = new THREE.Vector3(), m = new THREE.Vector3(); for (let k = 0; k < 3; k++) { c.x += P[(t + k) * 3] / 3; c.y += P[(t + k) * 3 + 1] / 3; c.z += P[(t + k) * 3 + 2] / 3; m.x += N[(t + k) * 3]; m.y += N[(t + k) * 3 + 1]; m.z += N[(t + k) * 3 + 2]; } cent.push([c, m.normalize()]); }
  for (let i = cent.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [cent[i], cent[j]] = [cent[j], cent[i]]; }
  const keep = [], minD = o.gap;
  for (const q of cent) { if (keep.length >= o.max) break; if (keep.every(k => k[0].distanceTo(q[0]) > minD)) keep.push(q); }
  const zF = o.zFront, Y = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), qq = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3();
  let k = 0;
  for (const [p, nr] of keep) {
    const up = Math.max(0, Math.min(1, (p.y - yF) / span)), front = p.z > zF * .55 && p.y < yF + span * .55;
    let len, r;
    if (front) { // frange : mèches qui retombent vers l'avant et sur le côté, sans descendre sous les sourcils
      dir.set(Math.sign(p.x || 1) * .5 + nr.x * .3, -.45, .7).normalize(); len = o.s * (.05 + rnd() * .025); r = o.s * .02;
    } else { // mèches rejetées vers l'arrière et le haut, qui s'écartent sur les côtés
      dir.copy(nr).multiplyScalar(.7).add(new THREE.Vector3(nr.x * .4, .3 + up * .2, -.75)).normalize(); len = o.s * (.045 + up * .045 + rnd() * .03); r = o.s * (.026 + rnd() * .01);
    }
    const g = new THREE.ConeGeometry(r, len, 5, 1).translate(0, len / 2, 0).scale(1, 1, .55).toNonIndexed();
    qq.setFromUnitVectors(Y, dir); m4.compose(p.clone().addScaledVector(nr, o.off * .5), qq, sc.set(1, 1, 1)); g.applyMatrix4(m4);
    const c = colAt(p.x, p.y, p.z, k++), cc = new Float32Array(g.attributes.position.count * 3);
    for (let v = 0; v < cc.length; v += 3) { cc[v] = c.r; cc[v + 1] = c.g; cc[v + 2] = c.b; }
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); parts.push(g);
  }
  for (const g of parts) { if (g.attributes.uv) g.deleteAttribute('uv'); }
  const geo = mergeGeometries(parts, false);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .05, side: THREE.DoubleSide }));
  m.castShadow = true; m.name = 'kaetoHair'; return m;
}
// crâne de la tête procédurale (human.js) : ellipsoïde échantillonné
function procScalp() {
  const s = new THREE.SphereGeometry(1, 28, 20).toNonIndexed(), a = s.attributes.position, cx = 0, cy = .132, cz = -.004, rx = .1, ry = .128, rz = .118;
  const p = [], n = [], v = new THREE.Vector3(), nn = new THREE.Vector3();
  const ok = (x, y, z) => y > (z > .02 ? .2 : z > -.04 ? .155 : .07) + Math.max(0, Math.abs(x) - .08) * 0;
  for (let t = 0; t < a.count; t += 3) {
    const tri = []; let good = true;
    for (let k = 0; k < 3; k++) { v.fromBufferAttribute(a, t + k); const x = cx + v.x * rx, y = cy + v.y * ry, z = cz + v.z * rz; if (!ok(x, y, z)) good = false; tri.push([x, y, z, v.x / rx, v.y / ry, v.z / rz]); }
    if (!good) continue;
    for (const q of tri) { p.push(q[0], q[1], q[2]); nn.set(q[3], q[4], q[5]).normalize(); n.push(nn.x, nn.y, nn.z); }
  }
  return { p: new Float32Array(p), n: new Float32Array(n) };
}
export const HAIR_REAL = { off: .006, vol: .016, s: 1, gap: .016, max: 120 };
setHeroHair(sc => buildHair(sc, { ...HAIR_REAL, yTop: sc.yTop, yFront: .136, zFront: sc.zFront }));

function bolt(size, m) {
  const s = new THREE.Shape(); s.moveTo(.2, 1); s.lineTo(-.25, .05); s.lineTo(.05, .05); s.lineTo(-.2, -1); s.lineTo(.3, .15); s.lineTo(0, .15); s.lineTo(.35, 1); s.lineTo(.2, 1);
  const g = new THREE.ExtrudeGeometry(s, { depth: .15, bevelEnabled: false }); g.scale(size, size, size); return new THREE.Mesh(g, m);
}

// ------------------------------------------------------------------ aura d'éclairs (bleu et or) autour du corps
function makeAura() {
  const mk = col => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(7 * 6 * 2 * 3), 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); l.frustumCulled = false; return l; };
  const g = new THREE.Group(); g.add(mk(0xa8dcff), mk(0xffd36a)); g.visible = false; g.userData.t = 0; return g;
}
function regenAura(au) {
  for (const l of au.children) {
    const a = l.geometry.attributes.position, arr = a.array; let w = 0;
    for (let arc = 0; arc < 7; arc++) {
      let ang = rnd2() * 6.28, y = .1 + rnd2() * 1.6, r = .26 + rnd2() * .18, px = Math.sin(ang) * r, pz = Math.cos(ang) * r;
      for (let s = 0; s < 6; s++) {
        ang += (rnd2() - .5) * .9; y += (rnd2() - .45) * .22; r = .24 + rnd2() * .22;
        const nx = Math.sin(ang) * r, nz = Math.cos(ang) * r;
        arr[w++] = px; arr[w++] = y; arr[w++] = pz; arr[w++] = nx; arr[w++] = y; arr[w++] = nz; px = nx; pz = nz;
      }
    }
    a.needsUpdate = true;
  }
}
const rnd2 = Math.random;

// ------------------------------------------------------------------ habillage complet
export function dressAngel(hm) {
  if (!hm || hm.angel) return hm && hm.angel;
  const t = hm.torso, head = hm.head;
  for (const c of [...t.children]) if (c.isMesh && c !== hm.chest && (c.userData.dressy || (c.geometry.type === 'BoxGeometry' && c.position.z > .1))) c.visible = false; // cravate, revers de veste d'origine
  if (hm.hairObj) hm.hairObj.visible = false; if (hm.beardObj) hm.beardObj.visible = false;
  // détails du torse pour le corps simple (le corps réaliste les peint dans son shader)
  const A = new THREE.Group(); t.add(A); const parts = {};
  const part = (k, o, st) => { o.userData.st = st; parts[k] = o; A.add(o); return o; };
  const shirtM = std(0xefeee9, { roughness: .7 });
  const v = new THREE.Shape(); v.moveTo(-.07, .6); v.lineTo(.07, .6); v.lineTo(0, .36); v.lineTo(-.07, .6);
  part('v', mesh(new THREE.ShapeGeometry(v), shirtM, 0, 0, .132), [0, 1]).rotation.x = -.12;
  part('tie', mesh(new THREE.BoxGeometry(.034, .22, .008), std(0x2a1218, { roughness: .5 }), 0, .47, .136), [0]).rotation.x = -.12;
  part('bar', mesh(new THREE.BoxGeometry(.05, .008, .01), GOLD, 0, .45, .142), [0]);
  part('pin', bolt(.03, GOLD), [0, 1, 2]).position.set(.075, .44, .13);
  const tee = new THREE.Shape(); tee.moveTo(-.06, .6); tee.lineTo(.06, .6); tee.lineTo(.03, .15); tee.lineTo(-.03, .15); tee.lineTo(-.06, .6);
  part('tee', mesh(new THREE.ShapeGeometry(tee), std(0x2b2b30, { roughness: .8 }), 0, 0, .134), [2]).rotation.x = -.06;
  const belt = part('belt', mesh(new THREE.CylinderGeometry(.172, .172, .04, 16, 1, true).scale(1, 1, .66), std(0x5a3520, { roughness: .45 }), 0, .03, 0), [0, 1, 2]);
  belt.add(mesh(new THREE.BoxGeometry(.05, .035, .012), GOLD, 0, 0, .116));
  // montre dorée (gauche) et bracelets de perles (droite)
  const extra = [];
  const watch = mesh(new THREE.CylinderGeometry(.044, .044, .022, 12), GOLD, 0, -.21, 0); hm.L.lo.add(watch); extra.push(watch);
  for (const y of [-.2, -.225]) { const b = mesh(new THREE.TorusGeometry(.043, .006, 5, 14), std(y < -.21 ? 0x6a1a14 : 0x2a1c14, { roughness: .3 }), 0, y, 0); b.rotation.x = Math.PI / 2; hm.R.lo.add(b); extra.push(b); }
  // tête : cheveux collés au crâne + cicatrice (rien d'autre ne change sur le visage)
  const spk = buildHair(procScalp(), { yTop: .26, yFront: .19, zFront: .118, off: .004, vol: .008, s: 1, gap: .026, max: 55 }); head.add(spk);
  const scarM = new THREE.MeshBasicMaterial({ color: 0x8a0a14 }), scar = new THREE.Group(); head.add(scar);
  for (const [x, y, rz, l] of [[.043, .178, .3, .035], [.04, .2, -.4, .025], [.036, .112, -.25, .03], [.05, .095, .5, .02]]) { const s = mesh(new THREE.BoxGeometry(.0035, l, .003), scarM, x, y, .104); s.rotation.z = rz; scar.add(s); }
  const fx = new THREE.Group(); fx.visible = false; t.add(fx);
  const aura = makeAura(); hm.g.add(aura);
  hm.angel = { fx, A, spk, parts, aura, procHead: [spk, scar], extra, t: 0, style: 0, auraT: 0, hairFor: true };
  setHeroStyle(hm, heroStyle());
  return hm.angel;
}
// chaque image : aura d'éclairs pendant le vol rapide, la super-vitesse et les attaques
export function angelTick(hm, dt, on, flying, speed) {
  const a = hm && hm.angel; if (!a) return;
  a.fx.visible = false;
  a.auraT = Math.max(0, a.auraT - dt);
  const show = on && (a.auraT > 0 || (flying && speed > 9));
  a.aura.visible = show && hm.g.visible;
  if (show) { a.t -= dt; if (a.t <= 0) { a.t = .06; regenAura(a.aura); } }
}

// ------------------------------------------------------------------ poses de la fiche (pouvoirs)
// clés : épaules, coudes, hanches, genoux, torse, tête, bras écartés ; v48 ajoute twist (torse), armOutR et legOut
Object.assign(POSES, {
  // vol : poing droit tendu, bras gauche replié le long du corps, jambe droite pliée
  h_fly: t => ({ shL: .55, shR: -3.05, elL: -1.35, elR: -.05, hipL: .06, hipR: -.32, knL: .12, knR: 1.15 + Math.sin(t * 3) * .05, torso: .02, root: 0, rootY: 0, head: -.75, armOut: .32, armOutR: .1, twist: -.12, legOut: .05 }),
  // vol turbo : les deux poings en avant
  h_flyT: t => ({ shL: -3.0, shR: -3.05, elL: -.05, elR: -.05, hipL: .05, hipR: -.1, knL: .15, knR: .45, torso: 0, root: 0, rootY: 0, head: -.8, armOut: .1, armOutR: .1, twist: 0, legOut: .04 }),
  // foudre, télékinésie : bras tendu vers la cible, garde large
  h_zap: t => ({ shL: .35, shR: -1.6, elL: -.9, elR: -.05, hipL: -.45, hipR: .2, knL: .55, knR: .35, torso: .12, root: 0, rootY: -.1, head: -.05, armOut: .45, armOutR: .15, twist: -.4, legOut: .22 }),
  // laser des yeux et souffle de glace : poings serrés, garde basse, buste en avant
  h_beam: t => ({ shL: -.55, shR: -.4, elL: -1.7, elR: -1.5, hipL: -.55, hipR: .25, knL: .75, knR: .45, torso: .3, root: 0, rootY: -.16, head: -.25, armOut: .4, armOutR: .45, twist: .15 + Math.sin(t * 20) * .02, legOut: .3 }),
  // atterrissage en force : genou à terre, poing au sol
  h_slam: t => ({ shL: -.7, shR: .15, elL: -1.1, elR: -.25, hipL: -1.45, hipR: .25, knL: 1.9, knR: 1.95, torso: .55, root: 0, rootY: -.52, head: -.35, armOut: .35, armOutR: .12, twist: .1, legOut: .12 }),
  // super-saut : genoux repliés, poing levé
  h_leap: t => ({ shL: -.5, shR: -2.85, elL: -1.4, elR: -.1, hipL: -1.35, hipR: -.45, knL: 1.95, knR: 1.15, torso: .2, root: 0, rootY: 0, head: .05, armOut: .35, armOutR: .1, twist: .1, legOut: .1 }),
  // super-coup de poing
  h_punch: t => ({ shL: -.4, shR: -1.6, elL: -1.6, elR: 0, hipL: -.5, hipR: .3, knL: .45, knR: .2, torso: .2, root: 0, rootY: -.06, head: 0, armOut: .3, armOutR: .05, twist: .55, legOut: .15 }),
  // super-vitesse : buste très penché, bras qui pompent
  h_sprint: t => { const s = Math.sin(t * 15); return { shL: -s * 1.5, shR: s * 1.5, elL: -1.6, elR: -1.6, hipL: s * 1.25, hipR: -s * 1.25, knL: Math.max(0, -Math.cos(t * 15)) * 2, knR: Math.max(0, Math.cos(t * 15)) * 2, torso: .55, root: 0, rootY: Math.abs(Math.cos(t * 15)) * .06 - .05, head: -.4, armOut: .12, twist: s * .12, legOut: 0 }; },
});

// ------------------------------------------------------------------ v32 « Hero 1 » (fiche « Montreux: Gang Wars » de Toledo)
// Brun aux cheveux courts, barbe de trois jours, blouson de cuir violet à fleur de lys dorée, sweat noir à capuche,
// médaillon, jean noir, holster de cuisse, bottes brunes et sac à dos.
let H1 = -1;
export function hero1Look() {
  if (H1 < 0) { H1 = OUTFITS.length; OUTFITS.push({ name: 'Hero 1 · cuir violet', top: 0x3f2547, pants: 0x131317, shirt: 0x17171b, tie: null, jacket: true }); }
  return { skin: 1, hair: 0, hairCol: 0, beard: 1, build: 2, outfit: H1, shoes: 1, watch: false, chain: false, body: 0, hat: 0, glasses: 0, face: true };
}
function fleur(col) { // fleur de lys en relief (3 pétales + bandeau)
  const m = std(col, { metalness: .8, roughness: .3, emissive: 0x3a2a08 }), g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6).scale(.7, 1.6, .4), m); p.position.y = .02; g.add(p);
  for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6).scale(.6, 1.3, .4), m); q.position.set(s * .024, .008, 0); q.rotation.z = s * .7; g.add(q); }
  const b = new THREE.Mesh(new THREE.BoxGeometry(.05, .008, .01), m); b.position.y = -.004; g.add(b);
  const st = new THREE.Mesh(new THREE.ConeGeometry(.01, .03, 6), m); st.position.y = -.022; st.rotation.z = Math.PI; g.add(st); return g;
}
export function dressHero1(hm) {
  if (!hm || hm.h1) return hm; hm.h1 = true; hm.noSuper = true;
  const t = hm.torso, L = hm.L, R = hm.R, black = std(0x141417, { roughness: .8 }), leather = std(0x3f2547, { roughness: .38, metalness: .15 }), boot = std(0x3a2a1c, { roughness: .6 }), gold = 0xc8a04a;
  // blouson : col relevé, revers, fermeture, manches en cuir, poignets
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.1, .14, .09, 12, 1, true).scale(1, 1, .8), new THREE.MeshStandardMaterial({ color: 0x3f2547, roughness: .4, side: THREE.DoubleSide })); col.position.y = .6; t.add(col);
  for (const s of [-1, 1]) { const lp = new THREE.Mesh(new THREE.BoxGeometry(.07, .26, .012), leather); lp.position.set(s * .075, .42, .13); lp.rotation.z = s * .18; t.add(lp); }
  const zip = new THREE.Mesh(new THREE.BoxGeometry(.008, .4, .01), std(0x9a9aa0, { metalness: .9, roughness: .3 })); zip.position.set(.06, .3, .133); t.add(zip);
  for (const S of [L, R]) { if (S.up) S.up.traverse(q => { if (q.isMesh) q.material = leather; }); if (S.lo) S.lo.traverse(q => { if (q.isMesh) q.material = leather; }); }
  // capuche noire du sweat, rabattue dans le dos
  const hood = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, .7, .8), black); hood.position.set(0, .6, -.1); hood.rotation.x = -1.2; t.add(hood);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .14, 4), std(0xe8e4dc)); c.position.set(s * .03, .5, .135); t.add(c); }
  // fleurs de lys dorées : poitrine et épaule
  const f1 = fleur(gold); f1.position.set(-.1, .43, .128); f1.scale.setScalar(1.3); t.add(f1);
  const f2 = fleur(gold); f2.position.set(0, -.08, .06); f2.rotation.y = Math.PI / 2; if (L.sh) L.sh.add(f2);
  // médaillon
  const ch = new THREE.Mesh(new THREE.TorusGeometry(.075, .004, 4, 20, Math.PI), std(0xc0c0c8, { metalness: .9, roughness: .25 })); ch.rotation.z = Math.PI; ch.position.set(0, .6, .08); ch.rotation.x = -.35; t.add(ch);
  const md = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .006, 16), std(0xd8d8e0, { metalness: .95, roughness: .2 })); md.rotation.x = Math.PI / 2; md.position.set(0, .52, .136); t.add(md);
  // holster de cuisse (droite) avec pistolet, ceinture
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(.172, .172, .04, 14).scale(1, 1, .66), std(0x1a1410, { roughness: .5 })); belt.position.y = .06; hm.hips.add(belt);
  if (R.th) { const hs = new THREE.Mesh(new THREE.BoxGeometry(.07, .2, .13), std(0x1a1410, { roughness: .55 })); hs.position.set(-.08, -.16, .01); R.th.add(hs);
    const gun = new THREE.Mesh(new THREE.BoxGeometry(.035, .07, .12), std(0x222226, { metalness: .7, roughness: .35 })); gun.position.set(-.09, -.04, .02); R.th.add(gun);
    for (const y of [-.1, -.24]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .02, 10), std(0x1a1410)); st.position.y = y; R.th.add(st); } }
  // bottes brunes montantes
  for (const S of [L, R]) if (S.sn) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(.062, .056, .2, 10), boot); bt.position.y = -.36; S.sn.add(bt); if (S.ft) S.ft.traverse(q => { if (q.isMesh) q.material = boot; }); }
  // sac à dos sombre
  const bag = new THREE.Mesh(new THREE.BoxGeometry(.26, .34, .12), std(0x26262c, { roughness: .85 })); bag.position.set(0, .3, -.19); t.add(bag);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(.27, .1, .13), std(0x1c1c22)); flap.position.set(0, .44, -.19); t.add(flap);
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.035, .4, .015), std(0x1c1c22)); st.position.set(s * .09, .32, .122); st.rotation.x = .05; t.add(st); }
  // cheveux bruns foncés plus fournis, coiffés en arrière
  if (hm.hairObj) hm.hairObj.traverse(q => { if (q.isMesh) q.material = std(0x1a120c, { roughness: .7 }); });
  const top = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.4).scale(.95, .7, 1.08), std(0x1a120c, { roughness: .7 })); top.position.set(0, .2, -.005); hm.head.add(top);
  return hm;
}
export function makeHero1() { const hm = makeHuman(hero1Look()); dressHero1(hm); return hm; }

// ------------------------------------------------------------------ v32 le casting « Montreux: Gang Wars » (fiches de Toledo)
const OUTX = {};
function outfit(key, o) { if (OUTX[key] === undefined) { OUTX[key] = OUTFITS.length; OUTFITS.push(o); } return OUTX[key]; }
const M = (c, o) => std(c, o);
function addTo(parent, mesh, x, y, z) { mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh; }
function pistol(hand) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.03, .05, .16), M(0x1c1c20, { metalness: .7, roughness: .35 })); b.position.z = .06; g.add(b); const gr = new THREE.Mesh(new THREE.BoxGeometry(.028, .09, .04), M(0x2a2420)); gr.position.set(0, -.05, 0); g.add(gr); g.position.set(0, -.1, .03); if (hand) hand.add(g); return g; }
export const CAST = {
  elio: { name: 'Elio Moretti', role: 'Famille Moretti', col: '#c07af0', look: () => hero1Look(), dress: hm => dressHero1(hm) },
  luciano: { name: 'Luciano Bianchi', role: 'Le Don · Famille Moretti', col: '#d8b45a',
    look: () => ({ skin: 1, hair: 1, hairCol: 7, beard: 0, build: 1, outfit: outfit('luciano', { name: 'Costume anthracite', top: 0x3a3c42, pants: 0x33353a, shirt: 0x3a1418, tie: null, jacket: true }), shoes: 0, watch: true, chain: false, body: 0, hat: 0, glasses: 0, face: true }),
    dress: hm => { const t = hm.torso; const f = fleur(0xd8b45a); f.position.set(-.12, .46, .13); t.add(f); addTo(t, new THREE.Mesh(new THREE.BoxGeometry(.06, .025, .012), M(0x7a1424)), .11, .44, .132);
      const vest = new THREE.Mesh(new THREE.CylinderGeometry(.19, .155, .4, 10, 1, true).scale(1, 1, .64), new THREE.MeshStandardMaterial({ color: 0x3a3c42, roughness: .6, side: THREE.DoubleSide })); vest.position.y = .26; t.add(vest);
      if (hm.hairObj) hm.hairObj.traverse(q => { if (q.isMesh) q.material = M(0xb8b8b4, { roughness: .5 }); }); } },
  jurg: { name: 'Jürg Wyss', role: 'Clan des Artisans', col: '#7ad86a',
    look: () => ({ skin: 0, hair: 3, hairCol: 2, beard: 2, build: 2, outfit: outfit('jurg', { name: 'Parka kaki', top: 0x4a5034, pants: 0x3a3a34, shirt: 0x5a4a3a, tie: null, jacket: true, coat: true }), shoes: 1, watch: false, chain: false, body: 0, hat: 2, glasses: 0, face: true }),
    dress: hm => { hm.g.scale.setScalar(1.08); for (let i = 0; i < 4; i++) addTo(hm.torso, new THREE.Mesh(new THREE.BoxGeometry(.09, .07, .02), M(0x3e4430)), (i % 2 ? .09 : -.09), (i < 2 ? .4 : .22), .13);
      const hm2 = new THREE.Group(); addTo(hm2, new THREE.Mesh(new THREE.CylinderGeometry(.015, .018, .36, 6), M(0x6a4a2a)), 0, 0, 0); addTo(hm2, new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .14), M(0x55585e, { metalness: .8 })), 0, .17, 0); hm2.position.set(0, -.12, .03); hm2.rotation.x = 1.4; if (hm.R.hand) hm.R.hand.add(hm2); } },
  anna: { name: 'Anna Vogel', role: 'Contrebandiers du Lac', col: '#4a9aef',
    look: () => ({ skin: 0, hair: 5, hairCol: 5, beard: 0, build: 0, outfit: outfit('anna', { name: 'Cuir et cargo', top: 0x2e2a28, pants: 0x4a4a36, shirt: 0x3a3a3a, tie: null, jacket: true }), shoes: 1, watch: false, chain: false, body: 1, hat: 0, glasses: 0, face: true }),
    dress: hm => { const sc = new THREE.Mesh(new THREE.TorusGeometry(.085, .035, 8, 16), M(0xc8b89a, { roughness: .9 })); sc.rotation.x = Math.PI / 2; addTo(hm.torso, sc, 0, .6, 0);
      const k = new THREE.Mesh(new THREE.BoxGeometry(.02, .03, .14), M(0x9a9aa0, { metalness: .9 })); if (hm.L.th) addTo(hm.L.th, k, .07, -.15, .03); pistol(hm.R.hand); } },
  cedric: { name: 'Cédric Dumont', role: 'Syndicat de la Riviera', col: '#e8404a',
    look: () => ({ skin: 1, hair: 1, hairCol: 1, beard: 1, build: 1, outfit: outfit('cedric', { name: 'Costume bordeaux', top: 0x5a1820, pants: 0x1a1a1e, shirt: 0x141416, tie: null, jacket: true }), shoes: 0, watch: true, chain: false, body: 0, hat: 0, glasses: 0, face: true }),
    dress: hm => { for (const S of [hm.L, hm.R]) if (S.hand) S.hand.traverse(q => { if (q.isMesh) q.material = M(0x111111, { roughness: .4 }); });
      const w = new THREE.Mesh(new THREE.TorusGeometry(.04, .012, 6, 12), M(0xd8b45a, { metalness: .9, roughness: .2 })); if (hm.L.lo) addTo(hm.L.lo, w, 0, -.2, 0); } },
  luna: { name: 'Luna Chen', role: 'Triade du Lotus', col: '#c07af0',
    look: () => ({ skin: 1, hair: 7, hairCol: 0, beard: 0, build: 0, outfit: outfit('luna', { name: 'Qipao violet', top: 0x5a2478, pants: 0x1a1a1e, shirt: 0x5a2478, tie: null, jacket: false, sleeves: 'short', skirt: 0x5a2478, legs: 0x1a1a1e }), shoes: 0, watch: false, chain: false, body: 1, hat: 0, glasses: 0, face: true }),
    dress: hm => { const col = new THREE.Mesh(new THREE.CylinderGeometry(.06, .07, .07, 10), M(0x5a2478)); addTo(hm.torso, col, 0, .62, 0);
      for (let i = 0; i < 3; i++) addTo(hm.torso, new THREE.Mesh(new THREE.SphereGeometry(.012, 6, 4), M(0xd8b45a, { metalness: .8 })), .06, .5 - i * .06, .11);
      pistol(hm.R.hand); pistol(hm.L.hand); } },
  max: { name: 'Max « The Bear »', role: 'Mercenaire', col: '#f0a04a',
    look: () => ({ skin: 2, hair: 3, hairCol: 0, beard: 1, build: 2, outfit: outfit('max', { name: 'Gilet tactique', top: 0x4a3a2a, pants: 0x3a3a30, shirt: 0x2a2a26, tie: null, jacket: false, sleeves: 'short', vest: 0x3a3228 }), shoes: 1, watch: false, chain: false, body: 0, hat: 0, glasses: 0, face: true }),
    dress: hm => { hm.g.scale.setScalar(1.28); const plate = new THREE.Mesh(new THREE.BoxGeometry(.16, .07, .06), M(0x4a4a50, { metalness: .8, roughness: .35 })); addTo(hm.head, plate, 0, .02, .1);
      for (const S of [hm.L, hm.R]) if (S.hand) addTo(S.hand, new THREE.Mesh(new THREE.TorusGeometry(.035, .012, 6, 12), M(0xc8a04a, { metalness: .9, roughness: .2 })), 0, -.06, .04);
      for (let i = 0; i < 6; i++) addTo(hm.torso, new THREE.Mesh(new THREE.BoxGeometry(.06, .08, .03), M(0x2e2a22)), -.12 + (i % 3) * .12, i < 3 ? .36 : .2, .14); } },
  bujar: { name: 'Bujar Krasniqi', role: 'Le Réseau albanais', col: '#d8b45a',
    look: () => ({ skin: 2, hair: 1, hairCol: 0, beard: 0, build: 1, outfit: outfit('bujar', { name: 'Blouson brodé', top: 0x3a2040, pants: 0x18181c, shirt: 0x141416, tie: null, jacket: true }), shoes: 0, watch: true, chain: false, body: 0, hat: 0, glasses: 0, face: true }),
    dress: hm => { const g = M(0xc8a04a, { metalness: .7, roughness: .35, emissive: 0x2a1a04 });
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const sw = new THREE.Mesh(new THREE.TorusGeometry(.025, .005, 4, 10, Math.PI * 1.4), g); sw.position.set(s * .1, .5 - i * .08, .128); sw.rotation.z = i * 1.1 * s; hm.torso.add(sw); }
      const cr = new THREE.Group(); addTo(cr, new THREE.Mesh(new THREE.BoxGeometry(.012, .05, .006), M(0xd8d8e0, { metalness: .95 })), 0, 0, 0); addTo(cr, new THREE.Mesh(new THREE.BoxGeometry(.032, .01, .006), M(0xd8d8e0, { metalness: .95 })), 0, .01, 0); cr.position.set(0, .46, .135); hm.torso.add(cr); } },
  // v33 : le grand méchant de la guerre finale
  comte: { name: 'Le Comte Noir', role: 'Cartel du Léman', col: '#ff5a5a',
    look: () => ({ skin: 0, hair: 1, hairCol: 7, beard: 2, build: 1, outfit: outfit('comte', { name: 'Redingote noire', top: 0x101014, pants: 0x101014, shirt: 0x6a0a14, tie: null, jacket: true, coat: true }), shoes: 0, watch: true, chain: false, body: 0, hat: 0, glasses: 0, face: true }),
    dress: hm => { hm.g.scale.setScalar(1.1); const red = M(0x8a0a14, { roughness: .5 });
      const sc = new THREE.Mesh(new THREE.TorusGeometry(.08, .03, 8, 16), red); sc.rotation.x = Math.PI / 2; addTo(hm.torso, sc, 0, .6, .01); addTo(hm.torso, new THREE.Mesh(new THREE.BoxGeometry(.06, .3, .02), red), .05, .42, .13).rotation.z = .15;
      const mask = new THREE.Mesh(new THREE.SphereGeometry(.105, 12, 8, -Math.PI / 2, Math.PI / 2, .3, 1.5), M(0xe8e8ec, { metalness: .6, roughness: .25 })); addTo(hm.head, mask, 0, .1, .012);
      const cane = new THREE.Group(); addTo(cane, new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .9, 6), M(0x111111, { metalness: .4 })), 0, -.4, 0); addTo(cane, new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), M(0xd8b45a, { metalness: .9, roughness: .2 })), 0, .05, 0); if (hm.L.hand) { cane.position.set(0, -.08, .04); hm.L.hand.add(cane); }
      const coat = new THREE.MeshStandardMaterial({ color: 0x101014, roughness: .55, side: THREE.DoubleSide }); for (const sd of [-1, 1]) { const tail = new THREE.Mesh(new THREE.PlaneGeometry(.2, .7, 1, 3).translate(0, -.35, 0), coat); tail.position.set(sd * .12, .02, -.05); tail.rotation.y = sd * .45; hm.hips.add(tail); }
      if (hm.hairObj) hm.hairObj.traverse(q => { if (q.isMesh) q.material = M(0xe0e0e4, { roughness: .5 }); }); pistol(hm.R.hand); } },
  santa: { name: 'Le Père Noël', role: 'Marché de Noël', col: '#ff5a5a',
    look: () => ({ skin: 0, hair: 1, hairCol: 7, beard: 2, build: 2, outfit: outfit('santa', { name: 'Habit rouge', top: 0xc8102e, pants: 0xc8102e, shirt: 0xc8102e, tie: null, jacket: true, coat: true }), shoes: 1, watch: false, chain: false, body: 0, hat: 0, glasses: 0, face: true }),
    dress: hm => { const w = M(0xf6f6f6, { roughness: .9 }); hm.g.scale.setScalar(1.08);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(.12, .3, 12), M(0xc8102e)); hat.rotation.z = .3; addTo(hm.head, hat, -.03, .3, 0); addTo(hm.head, new THREE.Mesh(new THREE.TorusGeometry(.11, .03, 6, 16), w), 0, .19, 0).rotation.x = Math.PI / 2; addTo(hm.head, new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), w), -.1, .42, 0);
      addTo(hm.head, new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 1.5, .8), w), 0, .04, .05);
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .06, 14).scale(1, 1, .7), M(0x111111)); addTo(hm.hips, belt, 0, .06, 0); addTo(hm.hips, new THREE.Mesh(new THREE.BoxGeometry(.07, .06, .02), M(0xd8b45a, { metalness: .9 })), 0, .06, .13); } },
};
export function makeCast(id) { const C = CAST[id]; const hm = makeHuman(C.look()); C.dress(hm); hm.castId = id; return hm; }
export function dressCast(id, hm) { const C = CAST[id]; if (C && hm) C.dress(hm); return hm; }
