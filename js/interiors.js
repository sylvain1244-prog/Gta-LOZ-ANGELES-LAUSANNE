// V10 : intérieurs visitables. Chaque lieu a une porte réelle sur une façade (trouvée sur l'empreinte swissBUILDINGS3D
// la plus proche du lieu) et une salle fermée construite 40 m sous la porte : on y entre avec E, on en sort par la porte.
// Le sol et les murs de la salle sont branchés sur groundAt / solidAt via W.inside (voir world.js).
import { THREE, scene, $ } from './core.js';
import { W, terrainH, solidAt, groundRing } from './world.js';
import { makeHuman, bakeHuman, animate } from './human.js';
import { S, addMoney, save } from './game.js';
import { PL } from './mission.js';
import { WANTED } from './wanted.js';
import { ENV } from './env.js';

let A = null;
export const INT = { cur: null, list: [] };
const DEPTH = 40;

// lieux (entièrement fictifs) ; at = lieu de référence, r = rayon de recherche de la façade
const DEFS = [
  { id: 'neon', name: 'Bar Le Néon', at: 'flon', r: 70, hw: 7, hd: 5.5, wall: 0x4a3a52, floor: 0x4a3a30, ceil: 0x2a2430, build: barNeon,
    act: { txt: 'commander un verre · 12 CHF', cost: 12, run: () => { S.stamina = 100; S.hp = Math.min(100, S.hp + 10); return 'Un verre au comptoir. Endurance au maximum.'; } } },
  { id: 'cafe', name: 'Café des Escaliers', at: 'stf', r: 60, hw: 6, hd: 5, wall: 0xd8cbb2, floor: 0x6b4a32, ceil: 0xe8e0d0, build: cafe,
    act: { txt: 'manger un plat du jour · 22 CHF', cost: 22, run: () => { S.hp = Math.min(100, S.hp + 45); return 'Plat du jour avalé. Santé +45.'; } } },
  { id: 'planque', name: 'Ta planque', at: 'riponne', r: 70, hw: 5, hd: 4.5, wall: 0xb8b0a2, floor: 0x7a5a3c, ceil: 0xe0dad0, build: flat,
    act: { txt: 'dormir et sauvegarder', cost: 0, run: () => { S.hp = 100; S.stamina = 100; ENV.hour = (ENV.hour + 8) % 24; save(A.pl); return 'Tu dors 8 heures. Partie sauvegardée.'; } } },
  { id: 'notaire', name: 'Étude du Notaire', at: 'cath', r: 60, hw: 5.5, hd: 4.5, wall: 0x3a2a20, floor: 0x5a3a26, ceil: 0x2a2018, build: office, needDone: 'c1m1',
    act: { txt: 'consulter les registres', cost: 0, run: () => 'Les registres parlent de terrains au bord du lac. Le Notaire n’en dira pas plus… pour l’instant.' } },
];

// ------------------------------------------------------------------ construction
const mats = new Map();
function mat(c, o = {}) { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .75, metalness: o.m ?? 0, emissive: o.e ?? c, emissiveIntensity: o.ei ?? .28, toneMapped: o.tm ?? true })); return mats.get(k); }
function box(R, w, h, d, c, x, y, z, o = {}, solid = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y + h / 2, z); if (o.ry) m.rotation.y = o.ry; R.g.add(m);
  if (solid) R.solids.push([x - w / 2 - .25, x + w / 2 + .25, z - d / 2 - .25, z + d / 2 + .25]);
  return m;
}
function cyl(R, r, h, c, x, y, z, o = {}, solid = false) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), mat(c, o)); m.position.set(x, y + h / 2, z); R.g.add(m); if (solid) R.solids.push([x - r - .25, x + r + .25, z - r - .25, z + r + .25]); return m; }
function npc(R, look, x, z, h, anim) { const hm = bakeHuman(makeHuman(look)); hm.g.position.set(x, 0, z); hm.g.rotation.y = h; R.g.add(hm.g); R.npcs.push({ hm, anim }); }
const LK = (o) => Object.assign({ skin: 1, hair: 0, hairCol: 0, beard: 0, build: 1, outfit: 0, shoes: 0, watch: false, chain: false, body: 0, hat: 0, glasses: 0, face: true }, o);

function table(R, x, z, c = 0x5a3a24, chairs = 4) {
  cyl(R, .45, .04, c, x, .74, z); cyl(R, .05, .74, 0x222222, x, 0, z, {}, true);
  for (let k = 0; k < chairs; k++) { const a = k / chairs * Math.PI * 2 + .4, cx = x + Math.sin(a) * .8, cz = z + Math.cos(a) * .8; box(R, .42, .05, .42, c, cx, .45, cz); box(R, .42, .5, .05, c, cx - Math.sin(a) * .2, .48, cz - Math.cos(a) * .2, { ry: a }); for (const [lx, lz] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) box(R, .04, .45, .04, 0x222222, cx + lx, 0, cz + lz); }
}
function lamp(R, x, z, H, c = 0xffd9a0) { box(R, .02, .5, .02, 0x222222, x, H - .5, z); const s = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), mat(c, { e: c, ei: 2.2, tm: false })); s.position.set(x, H - .62, z); R.g.add(s); }
function barNeon(R) {
  const { hw, hd } = R;
  box(R, 6, 1.1, .7, 0x4a2a1c, 0, 0, -hd + 2, { r: .4 }, true); box(R, 6.2, .06, .9, 0x1a1a1a, 0, 1.1, -hd + 2, { r: .2, m: .4 });
  box(R, 6.4, 2.2, .35, 0x20181c, 0, .9, -hd + .3); // étagère
  for (let i = 0; i < 26; i++) { const c = [0x3a7a3a, 0x8a5a1a, 0xc0c0d0, 0x6a1a2a, 0xd8b04a][i % 5]; cyl(R, .05, .3, c, -3 + i * .24, 1.3 + (i % 2) * .62, -hd + .35, { e: c, ei: .5 }); }
  for (let i = -2; i <= 2; i++) { cyl(R, .2, .05, 0xb02a3a, i * 1.15, .78, -hd + 2.75); cyl(R, .04, .78, 0x333333, i * 1.15, 0, -hd + 2.75); }
  const neonC = [0xff3a8a, 0x3ad8ff];
  box(R, 5, .06, .06, neonC[0], 0, 2.6, -hd + .5, { e: neonC[0], ei: 3, tm: false }); box(R, .06, .06, hd * 1.6, neonC[1], -hw + .1, 2.7, 0, { e: neonC[1], ei: 3, tm: false }); box(R, .06, .06, hd * 1.6, neonC[0], hw - .1, 2.7, 0, { e: neonC[0], ei: 3, tm: false });
  table(R, -4, 1.6, 0x2a2a2a, 3); table(R, 4.2, 1.2, 0x2a2a2a, 3); table(R, 4.6, -1.8, 0x2a2a2a, 2);
  box(R, 1.6, .8, .8, 0x4a1a2a, -5.6, 0, -1.5, {}, true); // banquette
  npc(R, LK({ outfit: 2, hair: 1, beard: 1 }), 0, -hd + 1.3, 0, 'idle');
  npc(R, LK({ body: 1, hair: 4, hairCol: 6, outfit: 6 }), -1.15, -hd + 2.9, Math.PI, 'talk');
  npc(R, LK({ outfit: 4, skin: 4, hair: 3 }), 4.2, 2.0, Math.PI, 'talk');
  R.actAt = [0, -hd + 2.9];
}
function cafe(R) {
  const { hw, hd } = R;
  box(R, 3.6, 1.05, .7, 0x6b4a32, -hw + 2.6, 0, -hd + 1.4, {}, true); box(R, 3.8, .05, .85, 0xe8e4dc, -hw + 2.6, 1.05, -hd + 1.4, { r: .25 });
  box(R, .5, .55, .45, 0x8a8a8a, -hw + 1.4, 1.1, -hd + 1.4, { m: .7, r: .3 }); // machine à café
  box(R, 4, .9, .3, 0x5a3a26, -hw + 2.6, 1.4, -hd + .2);
  for (let i = 0; i < 8; i++) box(R, .22, .22, .22, [0xc9a46a, 0xe8e0d0, 0x8a5a3a][i % 3], -hw + 1 + i * .45, 1.65, -hd + .25);
  table(R, 1.5, -2); table(R, 3.8, -2); table(R, 1.5, 1); table(R, 3.8, 1.2); table(R, -2.5, 1.5);
  for (const [x, z] of [[2.6, -.5], [-1, -1], [2.6, 2.6]]) lamp(R, x, z, R.H);
  box(R, 1.6, 1, .05, 0x2a3a2a, hw - 1.2, 1.3, -hd + .04); // ardoise du menu
  npc(R, LK({ outfit: 1, hair: 2, hairCol: 2 }), -hw + 2.6, -hd + .75, 0, 'idle');
  npc(R, LK({ body: 1, hair: 7, hairCol: 4, outfit: 8, glasses: 1 }), 1.5, -1.2, Math.PI, 'talk');
  npc(R, LK({ outfit: 3, skin: 3, beard: 2 }), 3.8, 1.9, Math.PI, 'talk');
  R.actAt = [-hw + 2.6, -hd + 2.2];
}
function flat(R) {
  const { hw, hd } = R;
  box(R, 1.8, .45, 2.1, 0x4a4a5a, -hw + 1.2, 0, -hd + 1.3, {}, true); box(R, 1.8, .2, 2.1, 0xe8e4dc, -hw + 1.2, .45, -hd + 1.3); box(R, 1.8, .9, .1, 0x5a3a26, -hw + 1.2, .3, -hd + .2); box(R, .6, .12, .4, 0xffffff, -hw + 1.2, .65, -hd + .55);
  box(R, 2.2, .45, .9, 0x6a3a2a, 2.2, 0, 1.4, {}, true); box(R, 2.2, .5, .2, 0x6a3a2a, 2.2, .45, 1.8); // canapé
  box(R, 1.6, .45, .4, 0x1a1a1a, 2.2, 0, -1.6, {}, true); box(R, 1.4, .8, .05, 0x101418, 2.2, .7, -1.65, { e: 0x2a4a6a, ei: .9 }); // TV
  box(R, 1.1, .4, .6, 0x5a3a26, 2.2, 0, .2); // table basse
  box(R, 1, 1.9, .5, 0x5a3a26, hw - .4, 0, -hd + .4, { ry: 0 }, true); // armoire
  box(R, 2.6, .05, 1.8, 0x8a2a2a, 1.6, .01, 0); // tapis
  box(R, 1, .8, .6, 0x3a3a3a, -hw + .6, 0, 1.5, {}, true); box(R, .5, .6, .05, 0x2a2a2a, -hw + .6, .8, 1.3); // coffre
  lamp(R, 0, 0, R.H);
  R.actAt = [-hw + 1.2, -hd + 2.8];
}
function office(R) {
  const { hw, hd } = R;
  box(R, 2.2, .78, 1, 0x3a2416, 0, 0, -hd + 1.8, { r: .4 }, true); box(R, .7, 1.1, .7, 0x1a1a1a, 0, 0, -hd + .9);
  for (const x of [-hw + .3, hw - .3]) for (let k = 0; k < 3; k++) { box(R, .4, 2.4, 1.6, 0x2a1a10, x, 0, -2 + k * 1.8, {}, true); for (let s = 0; s < 5; s++) for (let b = 0; b < 8; b++) box(R, .25, .3, .14, [0x6a1a1a, 0x1a3a5a, 0x3a5a2a, 0xa08a5a][(s + b + k) % 4], x, .1 + s * .46, -2.6 + k * 1.8 + b * .18); }
  box(R, 3.4, .03, 2.4, 0x6a1a1a, 0, .01, .5); // tapis
  box(R, .6, .25, .4, 0xd8b04a, .7, .78, -hd + 1.8, { m: .8, r: .3 }); // lampe de bureau
  lamp(R, 0, 0, R.H, 0xffe0b0);
  npc(R, LK({ hair: 3, hairCol: 4, beard: 2, build: 2, outfit: 1, glasses: 1 }), 0, -hd + 1, 0, 'idle');
  R.actAt = [0, -hd + 2.9];
}

function findDoor(ref, rad) {
  let best = null, bd = 1e9;
  for (const f of W.foot) {
    if (f.prop) continue;
    if (f.bb[1] < ref.x - rad || f.bb[0] > ref.x + rad || f.bb[3] < ref.z - rad || f.bb[2] > ref.z + rad) continue;
    for (let k = 0, j = f.p.length - 1; k < f.p.length; j = k++) {
      const [ax, az] = f.p[j], [cx, cz] = f.p[k], ex = cx - ax, ez = cz - az, l = Math.hypot(ex, ez); if (l < 4) continue;
      const mx = (ax + cx) / 2, mz = (az + cz) / 2; let nx = ez / l, nz = -ex / l;
      if (solidAt(mx + nx * .8, mz + nz * .8, terrainH(mx + nx * .8, mz + nz * .8) + 1)) { nx = -nx; nz = -nz; }
      const ox = mx + nx * 1, oz = mz + nz * 1, gy = terrainH(ox, oz);
      if (solidAt(ox, oz, gy + 1) || solidAt(mx + nx * 3, mz + nz * 3, terrainH(mx + nx * 3, mz + nz * 3) + 1)) continue;
      if (INT.list.some(o => Math.hypot(o.x - ox, o.z - oz) < 20)) continue;
      const d = Math.hypot(ox - ref.x, oz - ref.z); if (d < bd) { bd = d; best = { x: ox, z: oz, y: gy, wx: mx, wz: mz, nx, nz }; }
    }
  }
  return best;
}
function signTex(txt) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d');
  x.fillStyle = 'rgba(12,10,14,.78)'; x.fillRect(0, 0, 512, 112); x.fillStyle = '#ffc94a'; x.fillRect(0, 0, 512, 6);
  x.font = '600 44px Barlow Condensed, sans-serif'; x.fillStyle = '#efe6d6'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 256, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function buildInteriors(api) {
  A = api;
  for (const D of DEFS) {
    const ref = PL[D.at]; if (!ref) continue;
    const door = findDoor(ref, D.r); if (!door) continue;
    const R = { ...D, ...door, H: 3.2, g: new THREE.Group(), solids: [], npcs: [], fy: door.y - DEPTH };
    // salle fermée (faces intérieures)
    const room = new THREE.Mesh(new THREE.BoxGeometry(R.hw * 2, R.H, R.hd * 2), [mat(D.wall), mat(D.wall), mat(D.ceil, { ei: .2 }), mat(D.floor, { r: .55, ei: .22 }), mat(D.wall), mat(D.wall)]);
    room.material.forEach(m => { m.side = THREE.BackSide; }); room.position.y = R.H / 2; R.g.add(room);
    box(R, R.hw * 2, .12, .06, 0x2a2018, 0, 0, -R.hd + .03); box(R, .06, .12, R.hd * 2, 0x2a2018, -R.hw + .03, 0, 0); box(R, .06, .12, R.hd * 2, 0x2a2018, R.hw - .03, 0, 0); // plinthes
    // porte de sortie (paroi +z) et panneau
    box(R, 1.1, 2.2, .08, 0x4a2e1c, 0, 0, R.hd - .05); box(R, .5, .16, .04, 0x2aff7a, 0, 2.45, R.hd - .1, { e: 0x2aff7a, ei: 2, tm: false });
    D.build(R);
    R.g.position.set(R.x, R.fy, R.z); R.g.visible = false; scene.add(R.g);
    // extérieur : encadrement de porte, enseigne, anneau au sol
    const out = new THREE.Group(), ang = Math.atan2(door.nx, door.nz);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, .14), mat(0x2a1e16, { ei: .1 })); fr.position.set(door.wx + door.nx * .05, door.y + 1.25, door.wz + door.nz * .05); fr.rotation.y = ang; out.add(fr);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.25, .06), mat(0x5a3a22, { ei: .15 })); leaf.position.set(door.wx + door.nx * .12, door.y + 1.13, door.wz + door.nz * .12); leaf.rotation.y = ang; out.add(leaf);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .52), new THREE.MeshBasicMaterial({ map: signTex(D.name), transparent: true, toneMapped: false })); sg.position.set(door.wx + door.nx * .2, door.y + 2.95, door.wz + door.nz * .2); sg.rotation.y = ang; out.add(sg);
    const ring = new THREE.Mesh(groundRing(.9, 1.15, door.x, door.y, door.z, 28), new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: .55, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); ring.position.set(door.x, door.y, door.z); out.add(ring);
    scene.add(out); R.out = out;
    INT.list.push(R);
  }
  return INT.list.length;
}

// ------------------------------------------------------------------ entrée / sortie
function fade(cb) { const f = $('fade'); if (!f) { cb(); return; } f.classList.add('on'); setTimeout(() => { cb(); setTimeout(() => f.classList.remove('on'), 60); }, 260); }
function enter(R) {
  if (WANTED.level) { A.toast('Impossible d’entrer avec la Garde Lémanique aux trousses', true); return; }
  if (R.needDone && !S.mission.done.includes(R.needDone)) { A.toast('Fermé. Le Notaire ne reçoit que ceux qu’il connaît.', true); return; }
  fade(() => {
    INT.cur = R; W.inside = { x: R.x, z: R.z, y: R.fy, hw: R.hw, hd: R.hd, solids: R.solids.map(([a, b, c, d]) => [a + R.x, b + R.x, c + R.z, d + R.z]) };
    R.g.visible = true; R.out.visible = false;
    const p = A.pl; p.saveAt = { x: R.x, z: R.z }; p.x = R.x; p.z = R.z + R.hd - 1.4; p.y = R.fy; p.vy = 0; if (p.hm) p.hm.g.position.set(p.x, p.y, p.z); A.setYaw && A.setYaw(0);
    A.toast(R.name);
  });
}
function leave() {
  const R = INT.cur; if (!R) return;
  fade(() => {
    INT.cur = null; W.inside = null; R.g.visible = false; R.out.visible = true;
    const p = A.pl; p.saveAt = null; p.x = R.x + R.nx * .6; p.z = R.z + R.nz * .6; p.y = R.y; p.vy = 0; if (p.hm) p.hm.g.position.set(p.x, p.y, p.z); A.setYaw && A.setYaw(Math.atan2(R.nx, R.nz) + Math.PI);
  });
}
export const insideNow = () => !!INT.cur;
export function updateInteriors(dt) {
  if (!A || S.state !== 'play') return;
  const p = A.pl, R = INT.cur;
  if (!R) {
    if (p.car) return;
    for (const o of INT.list) if (Math.hypot(p.x - o.x, p.z - o.z) < 1.4 && Math.abs(p.y - o.y) < 2) { A.prompt('<b>E</b> entrer · ' + o.name, () => enter(o)); return; }
    return;
  }
  // garde le joueur dans la salle, hors des meubles
  const lx = p.x - R.x, lz = p.z - R.z;
  p.x = R.x + Math.max(-R.hw + .4, Math.min(R.hw - .4, lx)); p.z = R.z + Math.max(-R.hd + .4, Math.min(R.hd - .4, lz));
  for (const [a, b, c, d] of W.inside.solids) if (p.x > a && p.x < b && p.z > c && p.z < d) { const dl = [p.x - a, b - p.x, p.z - c, d - p.z], m = Math.min(...dl); if (m === dl[0]) p.x = a; else if (m === dl[1]) p.x = b; else if (m === dl[2]) p.z = c; else p.z = d; }
  for (const n of R.npcs) animate(n.hm, n.anim, dt);
  if (Math.hypot(p.x - R.x, p.z - (R.z + R.hd - .6)) < 1.3) { A.prompt('<b>E</b> sortir', leave); return; }
  const [ax, az] = R.actAt;
  if (Math.hypot(p.x - (R.x + ax), p.z - (R.z + az)) < 1.6) {
    const ac = R.act;
    A.prompt('<b>E</b> ' + ac.txt, () => { if (S.money < ac.cost) { A.toast('Pas assez d’argent', true); return; } if (ac.cost) addMoney(-ac.cost, R.name); A.toast(ac.run()); });
  }
}
window.__LZI = INT; // accès pour les tests navigateur
