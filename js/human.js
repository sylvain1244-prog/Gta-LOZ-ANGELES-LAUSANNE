// Personnages : modèle procédural articulé (squelette simple), personnalisation et système de transitions d'animations
import { THREE, lerp, clamp } from './core.js';
import { MAT } from './materials.js';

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
const cyl = (r0, r1, h, m, s = 8) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, s), m);
const std = c => new THREE.MeshStandardMaterial({ color: c, roughness: .75 });

// articulation : pivot en haut, la géométrie pend vers le bas
// matériaux et géométrie partagés pour les détails du visage (moins d'allocations)
const FM = new Map(), SPH = new THREE.SphereGeometry(1, 12, 8);
function fstd(c) { if (!FM.has(c)) FM.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: .55 })); return FM.get(c); }
function oval(parent, mat, x, y, z, sx, sy, sz) { const m = new THREE.Mesh(SPH, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m; }
function limb(len, r0, r1, mat) { const g = new THREE.Group(); const m = cyl(r0, r1, len, mat); m.position.y = -len / 2; m.castShadow = true; g.add(m); return g; }

export function makeHuman(look = DEFAULT_LOOK) {
  const o = OUTFITS[look.outfit] || OUTFITS[0];
  const fem = look.body === 1, bw = ([0.88, 1, 1.16][look.build] ?? 1) * (fem ? .9 : 1), hw = fem ? 1.14 : 1;
  const skin = std(SKINS[look.skin] ?? SKINS[1]), top = std(o.top), pants = std(o.pants), shirt = std(o.shirt), shoe = std(SHOES[look.shoes] ?? 0x111111), hairM = std(HAIRCOL[look.hairCol] ?? 0x15110e);
  const g = new THREE.Group(), root = new THREE.Group(); g.add(root); root.position.y = 0.98;
  const hips = new THREE.Group(); root.add(hips);
  const torso = new THREE.Group(); hips.add(torso); torso.position.y = 0.05;
  const chest = new THREE.Mesh(new THREE.CylinderGeometry((fem ? .18 : .2) * bw, (fem ? .14 : .16) * bw, 0.58, 10).scale(1, 1, 0.62), o.jacket ? top : shirt); chest.position.y = 0.3; chest.castShadow = true; torso.add(chest);
  if (o.jacket) { const sh = box(0.12 * bw, 0.5, 0.02, shirt); sh.position.set(0, 0.32, 0.125 * bw); torso.add(sh); if (o.tie) { const t = box(0.045, 0.4, 0.02, std(o.tie)); t.position.set(0, 0.3, 0.135 * bw); torso.add(t); } }
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * bw * hw, 0.17 * bw * hw, 0.18, 10).scale(1, 1, 0.65), o.skirt ? std(o.skirt) : pants); pelvis.position.y = -0.02; hips.add(pelvis);
  if (o.skirt) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * bw * hw, 0.27 * bw * hw, 0.42, 12, 1, true).scale(1, 1, .8), new THREE.MeshStandardMaterial({ color: o.skirt, roughness: .8, side: THREE.DoubleSide })); sk.position.y = -0.3; sk.castShadow = true; hips.add(sk); }
  if (fem) { const bust = new THREE.Mesh(new THREE.SphereGeometry(0.075 * bw, 10, 8).scale(1.9, .8, .9), o.jacket ? top : shirt); bust.position.set(0, 0.42, 0.06 * bw); torso.add(bust); }
  if (o.vest) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.205 * bw, 0.165 * bw, 0.5, 10, 1, true).scale(1, 1, .64), new THREE.MeshStandardMaterial({ color: o.vest, roughness: .6, emissive: o.vest, emissiveIntensity: .15, side: THREE.DoubleSide })); v.position.y = .3; torso.add(v);
    for (const yy of [.2, .36]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.207 * bw, 0.19 * bw, 0.035, 10, 1, true).scale(1, 1, .65), new THREE.MeshStandardMaterial({ color: 0xdedede, emissive: 0x888888, side: THREE.DoubleSide })); st.position.y = yy; torso.add(st); } }
  if (o.coat) { const ct = new THREE.Mesh(new THREE.CylinderGeometry(0.19 * bw, 0.26 * bw, 0.55, 12, 1, true).scale(1, 1, .75), new THREE.MeshStandardMaterial({ color: o.top, roughness: .85, side: THREE.DoubleSide })); ct.position.y = -0.3; ct.castShadow = true; hips.add(ct); }
  if (o.hood) { const hd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, .7, .8), top); hd.position.set(0, 0.6, -0.09); hd.rotation.x = -1.2; torso.add(hd); }
  const neck = cyl(0.055, 0.06, 0.1, skin); neck.position.y = 0.64; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.7; torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12).scale(0.9, 1.12, 1), skin); skull.position.y = 0.12; skull.castShadow = true; head.add(skull);
  // visage : détaillé (joueur, contacts, éditeur) ou simple (foule) ; idée reprise de l'épisode ChatGPT « Human Evolution »
  const eyes = []; let mouth;
  if (look.face !== false) {
    const white = fstd(0xe7e2db), iris = fstd([0x4a3424, 0x65503b, 0x3a5a6a, 0x4a5a3a][(look.skin + look.hair) % 4]), pupil = fstd(0x121316), lip = fstd(fem ? 0x9a4a4a : 0x80534a);
    for (const sd of [-1, 1]) {
      oval(head, skin, sd * .102, .115, -.005, .022, .038, .024); // oreilles
      const eye = new THREE.Group(); eye.position.set(sd * .039, .14, .098); head.add(eye); eyes.push(eye);
      oval(eye, white, 0, 0, 0, .022, .012, .012); oval(eye, iris, 0, 0, .011, .010, .010, .004); oval(eye, pupil, 0, 0, .015, .005, .006, .002);
      const br = oval(head, hairM, sd * .039, .165, .099, .025, .006, .008); br.rotation.z = sd * .09;
    }
    oval(head, skin, 0, .108, .108, .018, .028, .023); // nez
    mouth = oval(head, lip, 0, .067, .101, .027, .005, .008);
    oval(head, skin, 0, .039, .076, .058, .027, .037); // menton
    if (o.jacket) for (const sd of [-1, 1]) { const lp = box(.055 * bw, .23, .025, top); lp.position.set(sd * .068 * bw, .43, .13 * bw); lp.rotation.z = sd * .22; torso.add(lp); }
  } else {
    const eyeM = fstd(0x111111); for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), eyeM); e.position.set(0.038 * sd, 0.14, 0.1); head.add(e); }
    const brow = box(0.1, 0.012, 0.02, hairM); brow.position.set(0, 0.17, 0.103); head.add(brow);
    mouth = box(0.05, 0.008, 0.01, fstd(0x6a3a30)); mouth.position.set(0, 0.06, 0.104); head.add(mouth);
  }
  const hairs = [
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 8, 0, Math.PI * 2, 0, 1.45).scale(0.92, 1, 1.02), hairM); h.position.y = 0.14; return h; },
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.121, 14, 8, 0, Math.PI * 2, 0, 1.3).scale(0.92, 0.95, 1.08), hairM); h.position.set(0, 0.15, -0.01); return h; },
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, 2.0).scale(0.95, 1.05, 1.05), hairM); h.position.set(0, 0.12, -0.012); return h; },
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.117, 14, 8, 0, Math.PI * 2, 0, 1.2).scale(0.91, 1.1, 1.01), std(0x2a2420)); h.position.y = 0.125; return h; },
    () => { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.SphereGeometry(0.126, 14, 10, 0, Math.PI * 2, 0, 1.6).scale(0.95, 1.04, 1.05), hairM); t.position.y = 0.13; g.add(t);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.3, 12, 1, true, Math.PI * .55, Math.PI * .9), hairM); back.position.set(0, 0.02, -0.01); back.rotation.y = Math.PI; g.add(back); return g; },
    () => { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.SphereGeometry(0.121, 14, 8, 0, Math.PI * 2, 0, 1.35).scale(0.92, .98, 1.06), hairM); t.position.y = 0.145; g.add(t);
      const pt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.012, 0.24, 8), hairM); pt.position.set(0, 0.07, -0.14); pt.rotation.x = .35; g.add(pt); return g; },
    () => { const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.155, 1).scale(1, .92, 1), hairM); h.position.set(0, 0.16, -0.015); return h; },
    () => { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.SphereGeometry(0.121, 14, 8, 0, Math.PI * 2, 0, 1.35).scale(0.92, .98, 1.06), hairM); t.position.y = 0.145; g.add(t);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hairM); bun.position.set(0, 0.25, -0.09); g.add(bun); return g; },
  ];
  head.add(hairs[look.hair] ? hairs[look.hair]() : hairs[0]());
  if (look.beard) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 1.6, 1.2).scale(0.92, look.beard === 2 ? 1.1 : 0.9, 1.04), hairM); b.position.set(0, 0.11, 0.01); head.add(b); }
  if (look.hat === 1) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.128, 14, 8, 0, Math.PI * 2, 0, 1.4).scale(.95, .9, 1.02), std(0x1c2a44)); c.position.y = 0.15; head.add(c); const v = box(0.17, 0.012, 0.1, std(0x1c2a44)); v.position.set(0, 0.165, 0.13); head.add(v); }
  if (look.hat === 2) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, 1.5).scale(.96, 1.08, 1.04), std([0x7a1a1e, 0x2a3a2a, 0x3a3a3a][(look.skin + look.hair) % 3])); c.position.y = 0.15; head.add(c); }
  if (look.hat === 3) { const hm = std(0x2a2520), br = cyl(0.19, 0.19, 0.012, hm, 16); br.position.y = 0.205; head.add(br); const cr = cyl(0.1, 0.11, 0.1, hm, 14); cr.position.y = 0.26; head.add(cr); }
  if (look.glasses) { const gm = std(0x101010); for (const sx of [-1, 1]) { const l = box(0.042, 0.03, 0.008, gm); l.position.set(0.04 * sx, 0.14, 0.112); head.add(l); } const br2 = box(0.11, 0.008, 0.008, gm); br2.position.set(0, 0.15, 0.112); head.add(br2); }
  if (look.chain) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 20), MAT.chrome || std(0xd4b060)); c.rotation.x = 1.3; c.position.set(0, 0.58, 0.04); torso.add(c); }
  const mk = (side) => {
    const sh = new THREE.Group(); sh.position.set(0.24 * bw * side, 0.54, 0); torso.add(sh);
    const sh0 = sh; sh0.position.x = (fem ? 0.215 : 0.24) * bw * side;
    const up = limb(0.3, 0.06 * bw, 0.05 * bw, o.jacket ? top : (o.sleeves ? shirt : skin)); sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.3; up.add(el);
    const lo = limb(0.27, 0.048, 0.04, o.jacket ? top : (o.sleeves === 'long' ? shirt : skin)); el.add(lo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6).scale(.8, 1.1, .6), skin); hand.position.y = -0.3; lo.add(hand);
    if (side === -1 && look.watch) { const w = cyl(0.046, 0.046, 0.03, MAT.chrome || std(0xcccccc)); w.position.y = -0.24; lo.add(w); }
    const hip = new THREE.Group(); hip.position.set(0.09 * bw * hw * side, -0.05, 0); hips.add(hip);
    const legM = o.skirt ? std(o.legs || SKINS[look.skin] || 0xc99a74) : pants;
    const th = limb(0.45, 0.085 * bw, 0.065 * bw, legM); hip.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.45; th.add(kn);
    const sn = limb(0.44, 0.06, 0.045, legM); kn.add(sn);
    if (o.stripe) { const sp = box(0.012, 0.86, 0.02, std(0xe8e4dc)); sp.position.set(0.07 * side, -0.42, 0); th.add(sp); }
    const ft = box(0.1, 0.07, 0.25, shoe); ft.position.set(0, -0.47, 0.05); ft.castShadow = true; sn.add(ft);
    return { sh, el, hip, kn };
  };
  const L = mk(1), R = mk(-1);
  const phone = box(0.07, 0.14, 0.012, std(0x0a0a0a)); phone.visible = false; R.el.add(phone); phone.position.set(0, -0.3, 0.05);
  const h = { g, root, hips, torso, head, L, R, phone, eyes, mouth, mouthS: mouth.scale.y, blinkT: 0, nextBlink: 2 + Math.random() * 4, ph: Math.random() * 6, state: 'idle', w: {}, blend: {} };
  return h;
}

// poses cibles par état ; le système mélange vers la pose cible (transitions douces)
const POSES = {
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
  hands_up: t => ({ shL: -2.85 + Math.sin(t * 9) * .04, shR: -2.85 - Math.sin(t * 9) * .04, elL: -.7, elR: -.7, hipL: 0, hipR: 0, knL: .08, knR: .08, torso: -.04, root: 0, rootY: -.03, head: -.1, armOut: .35 }), // V20 : braquage
  aim: t => ({ shL: -1.2, shR: -1.5, elL: -.5, elR: -.05, hipL: 0, hipR: 0, knL: .05, knR: .05, torso: .04, root: 0, rootY: -.02, head: .05, armOut: .02 }),
  ride: t => ({ shL: -1.0, shR: -1.0, elL: -.35, elR: -.35, hipL: -1.35, hipR: -1.35, knL: 1.3, knR: 1.3, torso: .25, root: 0, rootY: -.32, head: -.1, armOut: .15 }),
  fallen: t => ({ shL: -2.8, shR: -.4, elL: -.3, elR: -.8, hipL: -.3, hipR: .2, knL: .6, knR: .2, torso: 0, root: 0, rootY: -.85, head: .2, armOut: .6 }),
  interact: t => ({ shL: .05, shR: -1.4, elL: -.15, elR: -.2, hipL: 0, hipR: 0, knL: 0, knR: 0, torso: .12, root: 0, rootY: 0, head: .2, armOut: .1 }),
};
export function animate(h, state, dt, speedMul = 1) {
  h.ph += dt * speedMul; h.state = state;
  const P = (POSES[state] || POSES.idle)(h.ph);
  const k = Math.min(1, dt * 12); // vitesse de transition
  const b = h.blend;
  for (const key in P) b[key] = b[key] === undefined ? P[key] : lerp(b[key], P[key], k);
  h.L.sh.rotation.x = b.shL; h.R.sh.rotation.x = b.shR; h.L.sh.rotation.z = b.armOut; h.R.sh.rotation.z = -b.armOut;
  h.L.el.rotation.x = b.elL; h.R.el.rotation.x = b.elR;
  h.L.hip.rotation.x = b.hipL; h.R.hip.rotation.x = b.hipR; h.L.kn.rotation.x = b.knL; h.R.kn.rotation.x = b.knR;
  h.torso.rotation.x = b.torso; h.head.rotation.x = b.head; h.root.position.y = 0.98 + b.rootY;
  h.phone.visible = state === 'phone';
  // clignement des yeux et bouche qui bouge quand le personnage parle
  if (h.eyes && h.eyes.length) { h.blinkT += dt; if (h.blinkT > h.nextBlink + .16) { h.blinkT = 0; h.nextBlink = 2 + Math.random() * 4; } const bl = h.blinkT - h.nextBlink; for (const e of h.eyes) e.scale.y = bl >= 0 ? Math.max(.08, 1 - Math.sin(Math.min(1, bl / .16) * Math.PI)) : 1; }
  if (h.mouth) { const sp = state === 'talk' || state.startsWith('talk'); h.mouth.scale.y = lerp(h.mouth.scale.y, sp ? h.mouthS * (1 + Math.abs(Math.sin(h.ph * 12)) * 2.2) : h.mouthS, k); }
}

// V14 : « cuisson » d'un personnage de foule : toutes les pièces (30 à 45 maillages) deviennent un seul maillage skinné
// à couleurs de sommets ; les articulations (groupes) servent d'os, donc animate() et le clignement marchent sans changement.
// Un passant = 1 appel de rendu au lieu d'environ 40 (la carte agrandie garde beaucoup de monde autour du joueur).
const BAKE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide });
export function bakeHuman(h) {
  const g = h.g, pos0 = g.position.clone(), rot0 = g.rotation.clone();
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.updateMatrixWorld(true);
  const bones = [], bi = new Map(), parts = [], keep = new Set([h.phone]);
  const boneOf = o => { if (!bi.has(o)) { bi.set(o, bones.length); bones.push(o); } return bi.get(o); };
  g.traverse(o => {
    if (!o.isMesh || keep.has(o) || o.isSkinnedMesh) return;
    let p = o.parent; while (p && p.isMesh) p = p.parent;
    // la bouche (mise à l'échelle quand le personnage parle) est son propre os
    parts.push({ o, b: boneOf(o === h.mouth ? o : p) });
  });
  if (!parts.length) { g.position.copy(pos0); g.rotation.copy(rot0); return h; }
  let nv = 0; const geos = parts.map(({ o, b }) => { let ge = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); ge = ge.applyMatrix4(o.matrixWorld); nv += ge.attributes.position.count; return { ge, b, c: (Array.isArray(o.material) ? o.material[0] : o.material).color || new THREE.Color(0x888888) }; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4);
  let k = 0;
  for (const { ge, b, c } of geos) {
    if (!ge.attributes.normal) ge.computeVertexNormals();
    const p = ge.attributes.position, n = ge.attributes.normal;
    for (let i = 0; i < p.count; i++, k++) { P.set([p.getX(i), p.getY(i), p.getZ(i)], k * 3); N.set([n.getX(i), n.getY(i), n.getZ(i)], k * 3); C.set([c.r, c.g, c.b], k * 3); SI[k * 4] = b; SW[k * 4] = 1; }
    ge.dispose();
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3));
  G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  for (const { o } of parts) { o.visible = false; if (o !== h.mouth && !o.children.length) o.parent.remove(o); }
  const sk = new THREE.SkinnedMesh(G, BAKE_MAT); sk.castShadow = true;
  g.add(sk); g.updateMatrixWorld(true);
  sk.bind(new THREE.Skeleton(bones), sk.matrixWorld);
  sk.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.3); sk.frustumCulled = true;
  h.baked = sk;
  g.position.copy(pos0); g.rotation.copy(rot0);
  return h;
}
