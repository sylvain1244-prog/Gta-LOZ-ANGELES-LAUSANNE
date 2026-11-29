// Personnages : modèle procédural articulé (squelette simple), personnalisation et système de transitions d'animations
import { THREE, lerp, clamp } from './core.js';
import { MAT } from './materials.js';

export const SKINS = [0xf1d1b8, 0xe3b896, 0xc99a74, 0xa8714f, 0x7a4e34, 0x4f3324];
export const HAIRS = ['Court', 'Plaqué', 'Mi-long', 'Rasé'];
export const BEARDS = ['Aucune', 'Courte', 'Pleine'];
export const BUILDS = ['Mince', 'Normal', 'Costaud'];
export const OUTFITS = [
  { name: 'Costume noir', top: 0x14161a, pants: 0x14161a, shirt: 0xe8e4dc, tie: 0x7a1a1e, jacket: true },
  { name: 'Costume gris', top: 0x4a4e55, pants: 0x3a3d42, shirt: 0xd8dde4, tie: 0x1c2a44, jacket: true },
  { name: 'Blouson cuir', top: 0x2a1a12, pants: 0x1f2a44, shirt: 0x9a9a9a, tie: null, jacket: true },
  { name: 'Veste crème', top: 0xd8ccb0, pants: 0x2a2a2a, shirt: 0x1a1a1a, tie: null, jacket: true },
  { name: 'Sport', top: 0x7a1a1e, pants: 0x1a1a1a, shirt: 0x7a1a1e, tie: null, jacket: false },
  { name: 'Streetwear nuit', top: 0x222631, pants: 0x343942, shirt: 0xb8b9b5, tie: null, jacket: true },
  { name: 'Urbain olive', top: 0x515b42, pants: 0x24272b, shirt: 0xd4c9b4, tie: null, jacket: true },
];
export const SHOES = [0x111111, 0x5a3a22, 0xeeeeee];
export const HAIRCOL = [0x15110e, 0x3a2618, 0x6b4a2a, 0xb08a58, 0x8a8a8a];
export const DEFAULT_LOOK = { skin: 1, hair: 0, hairCol: 0, beard: 1, build: 1, outfit: 0, shoes: 0, watch: true, chain: false };

// Géométries partagées : moins d'allocations pour les détails communs.
const detailGeo = new Map();
function oval(parent, mat, x,y,z, sx,sy,sz) {
  const key = 'sphere';
  if (!detailGeo.has(key)) detailGeo.set(key,new THREE.SphereGeometry(1,12,8));
  const m = new THREE.Mesh(detailGeo.get(key),mat); m.position.set(x,y,z); m.scale.set(sx,sy,sz); parent.add(m); return m;
}
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r0, r1, h, m, s = 8) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, s), m);
const std = c => new THREE.MeshStandardMaterial({ color: c, roughness: .75 });

// articulation : pivot en haut, la géométrie pend vers le bas
function limb(len, r0, r1, mat) { const g = new THREE.Group(); const m = cyl(r0, r1, len, mat); m.position.y = -len / 2; m.castShadow = true; g.add(m); return g; }

export function makeHuman(look = DEFAULT_LOOK) {
  const o = OUTFITS[look.outfit] || OUTFITS[0];
  const bw = [0.88, 1, 1.16][look.build] ?? 1;
  const skin = std(SKINS[look.skin] ?? SKINS[1]), top = std(o.top), pants = std(o.pants), shirt = std(o.shirt), shoe = std(SHOES[look.shoes] ?? 0x111111), hairM = std(HAIRCOL[look.hairCol] ?? 0x15110e);
  const g = new THREE.Group(), root = new THREE.Group(); g.add(root); root.position.y = 0.98;
  const hips = new THREE.Group(); root.add(hips);
  const torso = new THREE.Group(); hips.add(torso); torso.position.y = 0.05;
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * bw, 0.16 * bw, 0.58, 10).scale(1, 1, 0.62), o.jacket ? top : shirt); chest.position.y = 0.3; chest.castShadow = true; torso.add(chest);
  if (o.jacket) { const sh = box(0.12 * bw, 0.5, 0.02, shirt); sh.position.set(0, 0.32, 0.125 * bw); torso.add(sh); if (o.tie) { const t = box(0.045, 0.4, 0.02, std(o.tie)); t.position.set(0, 0.3, 0.135 * bw); torso.add(t); } }
  const belt=box(.29*bw,.035,.20*bw,std(0x24201d));belt.position.set(0,.035,0);hips.add(belt);
  const buckle=box(.045,.032,.015,MAT.chrome||std(0xb3a48b));buckle.position.set(0,.035,.108*bw);hips.add(buckle);
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * bw, 0.17 * bw, 0.18, 10).scale(1, 1, 0.65), pants); pelvis.position.y = -0.02; hips.add(pelvis);
  const neck = cyl(0.055, 0.06, 0.1, skin); neck.position.y = 0.64; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.7; torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 18).scale(0.9, 1.12, 1), skin); skull.position.y = 0.12; skull.castShadow = true; head.add(skull);
  const eyeM = std(0x28201b), white = std(0xe7e2db), lip = std(0x80534a);
  const eyes = [];
  const iris = std(0x65503b), pupil = std(0x121316), highlight = new THREE.MeshBasicMaterial({color:0xf4eee3});
  for (const side of [-1,1]) {
    oval(head,skin,side*.102,.115,-.005,.022,.038,.024);
    const eye = new THREE.Group(); eye.position.set(side*.039,.14,.098); head.add(eye); eyes.push(eye);
    oval(eye,white,0,0,0,.022,.012,.012);
    oval(eye,iris,0,0,.011,.010,.010,.004);
    oval(eye,pupil,0,0,.015,.005,.006,.002);
    oval(eye,highlight,-.003,.004,.017,.002,.002,.001);
    const brow = oval(head,hairM,side*.039,.165,.099,.025,.006,.008); brow.rotation.z=side*.09;
  }
  oval(head,skin,0,.108,.108,.018,.028,.023);
  const mouth=oval(head,lip,0,.067,.101,.027,.005,.008);
  oval(head,skin,0,.078,.105,.019,.005,.007);
  oval(head,skin,0,.039,.076,.058,.027,.037);
  if(o.jacket) {
    for(const side of [-1,1]) {
      const lapel=box(.055*bw,.23,.025,top); lapel.position.set(side*.068*bw,.43,.13*bw); lapel.rotation.z=side*.22; torso.add(lapel);
    }
    for(let i=0;i<3;i++) oval(torso,shoe,0,.15+i*.075,.116*bw,.009,.009,.005);
  }
  const hairs = [
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 8, 0, Math.PI * 2, 0, 1.45).scale(0.92, 1, 1.02), hairM); h.position.y = 0.14; return h; },
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.121, 14, 8, 0, Math.PI * 2, 0, 1.3).scale(0.92, 0.95, 1.08), hairM); h.position.set(0, 0.15, -0.01); return h; },
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, 2.0).scale(0.95, 1.05, 1.05), hairM); h.position.set(0, 0.12, -0.012); return h; },
    () => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.117, 14, 8, 0, Math.PI * 2, 0, 1.2).scale(0.91, 1.1, 1.01), std(0x2a2420)); h.position.y = 0.125; return h; },
  ];
  head.add(hairs[look.hair] ? hairs[look.hair]() : hairs[0]());
  if (look.beard) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 1.6, 1.2).scale(0.92, look.beard === 2 ? 1.1 : 0.9, 1.04), hairM); b.position.set(0, 0.11, 0.01); head.add(b); }
  if (look.chain) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 20), MAT.chrome || std(0xd4b060)); c.rotation.x = 1.3; c.position.set(0, 0.58, 0.04); torso.add(c); }
  const mk = (side) => {
    const sh = new THREE.Group(); sh.position.set(0.24 * bw * side, 0.54, 0); torso.add(sh);
    const up = limb(0.3, 0.06 * bw, 0.05 * bw, o.jacket ? top : (o.name === 'Sport' ? top : skin)); sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.3; up.add(el);
    const lo = limb(0.27, 0.048, 0.04, o.jacket ? top : skin); el.add(lo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6).scale(.8, 1.1, .6), skin); hand.position.y = -0.3; lo.add(hand);
    if (side === -1 && look.watch) { const w = cyl(0.046, 0.046, 0.03, MAT.chrome || std(0xcccccc)); w.position.y = -0.24; lo.add(w); }
    const hip = new THREE.Group(); hip.position.set(0.09 * bw * side, -0.05, 0); hips.add(hip);
    const th = limb(0.45, 0.085 * bw, 0.065 * bw, pants); hip.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.45; th.add(kn);
    const sn = limb(0.44, 0.06, 0.045, pants); kn.add(sn);
    const ft = oval(sn,shoe,0,-.455,.045,.058,.045,.132);ft.castShadow=true;
    const sole=box(.105,.018,.235,std(0x292929));sole.position.set(0,-.49,.05);sn.add(sole);
    return { sh, el, hip, kn };
  };
  const L = mk(1), R = mk(-1);
  const phone = box(0.07, 0.14, 0.012, std(0x0a0a0a)); phone.visible = false; R.el.add(phone); phone.position.set(0, -0.3, 0.05);
  const h = { g, root, hips, torso, head, L, R, phone, eyes, mouth, blinkClock: 0, nextBlink: 2 + Math.random()*4, ph: Math.random() * 6, state: 'idle', w: {}, blend: {} };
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
  aim: t => ({ shL: -1.2, shR: -1.5, elL: -.5, elR: -.05, hipL: 0, hipR: 0, knL: .05, knR: .05, torso: .04, root: 0, rootY: -.02, head: .05, armOut: .02 }),
  ride: t => ({ shL: -1.0, shR: -1.0, elL: -.35, elR: -.35, hipL: -1.35, hipR: -1.35, knL: 1.3, knR: 1.3, torso: .25, root: 0, rootY: -.32, head: -.1, armOut: .15 }),
  fallen: t => ({ shL: -2.8, shR: -.4, elL: -.3, elR: -.8, hipL: -.3, hipR: .2, knL: .6, knR: .2, torso: 0, root: 0, rootY: -.85, head: .2, armOut: .6 }),
  interact: t => ({ shL: .05, shR: -1.4, elL: -.15, elR: -.2, hipL: 0, hipR: 0, knL: 0, knR: 0, torso: .12, root: 0, rootY: 0, head: .2, armOut: .1 }),
};
export function animate(h, state, dt, speedMul = 1) {
  h.ph += dt * speedMul; h.state = state;
  const P = (POSES[state] || POSES.idle)(h.ph);
  const k = 1 - Math.exp(-Math.max(0,dt) * 12); // vitesse de transition
  const b = h.blend;
  for (const key in P) b[key] = b[key] === undefined ? P[key] : lerp(b[key], P[key], k);
  h.L.sh.rotation.x = b.shL; h.R.sh.rotation.x = b.shR; h.L.sh.rotation.z = b.armOut; h.R.sh.rotation.z = -b.armOut;
  h.L.el.rotation.x = b.elL; h.R.el.rotation.x = b.elR;
  h.L.hip.rotation.x = b.hipL; h.R.hip.rotation.x = b.hipR; h.L.kn.rotation.x = b.knL; h.R.kn.rotation.x = b.knR;
  h.torso.rotation.x = b.torso; h.head.rotation.x = b.head; h.root.position.y = 0.98 + b.rootY;
  const gait = ['walk','run','sprint','crouchwalk'].includes(state);
  const sway = gait ? Math.sin(h.ph * (state === 'sprint' ? 13 : state === 'run' ? 10.5 : 7.5)) : 0;
  h.torso.rotation.y = lerp(h.torso.rotation.y, sway*.09, k);
  h.hips.rotation.y = lerp(h.hips.rotation.y, -sway*.07, k);
  h.head.rotation.z = lerp(h.head.rotation.z, -sway*.025, k);
  h.blinkClock += dt;
  if(h.blinkClock > h.nextBlink + .16) { h.blinkClock=0; h.nextBlink=2+Math.random()*4; }
  const blink = h.blinkClock-h.nextBlink;
  for(const eye of h.eyes) eye.scale.y = blink>=0 ? Math.max(.08,1-Math.sin(Math.min(1,blink/.16)*Math.PI)) : 1;
  if(h.mouth){const speaking=state==='talk'||state==='talk_cautious';h.mouth.scale.y=lerp(h.mouth.scale.y,speaking?.005+Math.abs(Math.sin(h.ph*12))*.009:.005,k);}
  h.phone.visible = state === 'phone';
}
