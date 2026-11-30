// NPCManager + TrafficManager : piétons à destination, routines simples, circulation sur le graphe routier réel,
// niveaux de simulation selon la distance (proche : animé ; moyen : déplacé sans animation ; loin : caché)
import { THREE, scene, Q, QKEY, pick, rand, clamp, lerp } from './core.js';
import { W, edgePoint, groundAt } from './world.js';
import { makeHuman, bakeHuman, animate, OUTFITS } from './human.js';
import { spawnCar, driveCar, CARS, carLOD } from './vehicle.js';
import { personOf } from './names.js';
// circulation : modèles courants pondérés (taxis, citadines, compactes, utilitaires, quelques berlines et SUV)
const TRAFFIC_KINDS = ['taxi', 'taxi', 'citadine', 'citadine', 'citadine', 'valmont', 'volta', 'ruelle', 'ruelle', 'volta', 'break', 'berline', 'berline', 'suv', 'fourgon', 'minibus', 'camion', 'ouchy'];

export const PEDS = [];
// V14 : la carte est 4,5 fois plus grande : passants et voitures trop loin du joueur réapparaissent autour de lui
// (cases de 60 m sur les arêtes du graphe, hors de la vue proche), pour garder une ville animée partout
const EG = new WeakMap();
function edgeGrid(G) {
  let m = EG.get(G); if (m) return m; m = new Map();
  for (const e of G.edges) { const q = edgePoint(e, e.len / 2), k = Math.floor(q.x / 60) + ',' + Math.floor(q.z / 60); if (!m.has(k)) m.set(k, []); m.get(k).push(e); }
  EG.set(G, m); return m;
}
export function edgeNear(G, f, r0, r1, ok = () => true) {
  const m = edgeGrid(G);
  for (let k = 0; k < 24; k++) {
    const a = Math.random() * Math.PI * 2, d = rand(r0, r1), x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d;
    const L = m.get(Math.floor(x / 60) + ',' + Math.floor(z / 60)); if (!L) continue;
    const e = pick(L); if (!ok(e)) continue; const t = rand(0, e.len), q = edgePoint(e, t), dd = Math.hypot(q.x - f.x, q.z - f.z);
    if (dd > r0 * .8 && dd < r1 * 1.2) return { e, t };
  }
  return null;
}
const ROLES = [
  { id: 'passant', w: 5, outfit: [2, 3, 4, 5, 6, 10, 12] }, { id: 'touriste', w: 2, outfit: [11, 5, 4], cam: true },
  { id: 'employe', w: 2, outfit: [0, 1] }, { id: 'commercant', w: 1, outfit: [3, 5], stand: true },
  { id: 'ouvrier', w: 1, outfit: [9] }, { id: 'etudiant', w: 2, outfit: [6, 5, 10] }, { id: 'senior', w: 1, outfit: [12, 1, 3], old: true },
];
function roleRoll() { const t = ROLES.reduce((a, r) => a + r.w, 0); let x = Math.random() * t; for (const r of ROLES) if ((x -= r.w) < 0) return r; return ROLES[0]; }

// population variée : hommes et femmes, tous les teints, coiffures, âges, tenues, couvre-chefs et lunettes
function randomLook(role) {
  const fem = Math.random() < .5, old = role.old;
  let outfit = pick(role.outfit); if (!fem && (outfit === 7 || outfit === 8)) outfit = pick([1, 5, 12]); if (fem && Math.random() < .25 && role.id !== 'ouvrier') outfit = pick([7, 8]);
  return { face: QKEY === 'high', body: fem ? 1 : 0, skin: Math.random() * 6 | 0, hair: fem ? pick([4, 4, 5, 6, 7, 2, 0]) : pick([0, 1, 2, 3, 6, 0]), hairCol: old ? pick([4, 7]) : Math.random() < .12 ? 5 + (Math.random() * 4 | 0) : Math.random() * 4 | 0,
    beard: !fem && Math.random() < .35 ? 1 + (Math.random() < .4 ? 1 : 0) : 0, build: Math.random() * 3 | 0, outfit, shoes: Math.random() * 3 | 0, watch: Math.random() < .3, chain: false,
    hat: Math.random() < .14 ? 1 + (Math.random() * 3 | 0) : 0, glasses: Math.random() < (old ? .6 : .18) ? 1 : 0 };
}

export function spawnPeds(n) {
  const G = W.walkGraph; if (!G.edges.length) return;
  for (let i = 0; i < n; i++) {
    const role = roleRoll(), look = randomLook(role), hm = makeHuman(look);
    if (role.cam) { const cam = new THREE.Mesh(new THREE.BoxGeometry(.12, .08, .06), new THREE.MeshStandardMaterial({ color: 0x111111 })); cam.position.set(0, -.28, .06); hm.R.el.add(cam); }
    bakeHuman(hm); scene.add(hm.g);
    const e = pick(G.edges), p = { hm, look, role, e, t: rand(0, e.len), dir: Math.random() < .5 ? 1 : -1, speed: role.old ? rand(.7, 1) : rand(1.1, 1.6), side: rand(-1, 1), wait: 0, state: 'walk', x: 0, z: 0, y: 0 };
    if (role.stand) { p.state = 'stand'; p.speed = 0; }
    p.person = personOf(PEDS.length + Math.random() * 1000, role.id, look.body === 1); // V15 : chaque passant a un nom, un âge, un métier
    PEDS.push(p); stepPed(p, 0);
  }
}
function stepPed(p, dt) {
  const G = W.walkGraph;
  p.t += p.dir * p.speed * dt;
  if (p.t > p.e.len || p.t < 0) { // à l'intersection : choisit une nouvelle rue (destination aléatoire)
    const nd = G.nodes[p.t > p.e.len ? p.e.b : p.e.a], opts = nd.e.filter(i => i !== p.e.i);
    const ne = G.edges[opts.length ? pick(opts) : p.e.i];
    p.dir = ne.a === nd.i ? 1 : -1; p.t = p.dir > 0 ? 0 : ne.len; p.e = ne;
  }
  const q = edgePoint(p.e, clamp(p.t, 0, p.e.len));
  const off = (p.e.r.w / 2 - .6) * p.side;
  p.x = q.x + Math.cos(q.h) * off; p.z = q.z - Math.sin(q.h) * off;
  p.y = groundAt(p.x, p.z, q.y + 0.5);
  p.h = q.h + (p.dir < 0 ? Math.PI : 0);
}
export function updatePeds(dt, focus, playerCar) {
  for (const p of PEDS) {
    let d = Math.hypot(p.x - focus.x, p.z - focus.z);
    if (d > 230 && !p.keep) { const n = edgeNear(W.walkGraph, focus, 90, 200); if (n) { p.e = n.e; p.t = n.t; stepPed(p, 0); d = Math.hypot(p.x - focus.x, p.z - focus.z); } }
    const lod = d < 70 ? 0 : d < 180 ? 1 : 2;
    p.hm.g.visible = lod < 2;
    // évitement : s'écarte d'une voiture qui arrive
    if (playerCar && Math.abs(playerCar.speed) > 3 && Math.hypot(p.x - playerCar.x, p.z - playerCar.z) < 9) { p.side = clamp(p.side + (p.side >= 0 ? 1 : -1) * dt * 3, -1.4, 1.4); p.state = p.role.stand ? 'stand' : 'run'; }
    else if (p.state === 'run') p.state = 'walk';
    if (p.talkT > 0) { p.talkT -= dt; if (p.faceX !== undefined) p.h = Math.atan2(p.faceX - p.x, p.faceZ - p.z); }
    else if (p.state !== 'stand') stepPed(p, dt * (p.state === 'run' ? 2.6 : 1));
    if (lod === 2) continue;
    p.hm.g.position.set(p.x, p.y, p.z); p.hm.g.rotation.y = p.h;
    if (lod === 0) animate(p.hm, p.talkT > 0 ? 'talk' : p.state === 'stand' ? (Math.sin(p.hm.ph * .3) > .6 ? 'phone' : 'talk') : p.state === 'run' ? 'run' : 'walk', dt, p.state === 'walk' ? p.speed / 1.4 : 1);
  }
}

// ---------------------------------------------------------------- circulation
export const TRAFFIC = [];
export function spawnTraffic(n) {
  const G = W.carGraph; if (!G.edges.length) return;
  const cols = [0x1a1d22, 0xd8d8d8, 0x6b0f14, 0x1e3048, 0x8a8f96, 0x2d4a32, 0xc9b994];
  for (let i = 0; i < n; i++) {
    const e = pick(G.edges.filter(e => e.r.w >= 5)), t = rand(0, e.len), q = edgePoint(e, t);
    const c = spawnCar(pick(TRAFFIC_KINDS), q.x, q.z, q.h, { color: Math.random() < .2 ? 0xe8c040 : pick(cols), ai: { e, t, dir: 1, v: rand(6, 10) } });
    if (c.kind === 'taxi') c.paint.color.set(0xe8c040);
    TRAFFIC.push(c);
  }
}
export function updateTraffic(dt, focus) {
  const G = W.carGraph;
  for (const c of TRAFFIC) {
    if (!c.ai) continue; // volée par le joueur
    const a = c.ai;
    if (Math.hypot(c.x - focus.x, c.z - focus.z) > 330 && !c.keep) { const n = edgeNear(G, focus, 140, 280, e => e.r.w >= 5); if (n) { a.e = n.e; a.t = n.t; const q = edgePoint(a.e, a.t); c.x = q.x; c.z = q.z; c.h = q.h + (a.dir < 0 ? Math.PI : 0); c.y = groundAt(c.x, c.z); } }
    // freine derrière un obstacle (autre voiture, joueur, piéton)
    let block = false;
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    for (const o of CARS) if (o !== c) { const dx = o.x - c.x, dz = o.z - c.z; const f = dx * fx + dz * fz; if (f > 0 && f < 9 && Math.abs(dx * fz - dz * fx) < 2.2) block = true; }
    for (const p of PEDS) { const dx = p.x - c.x, dz = p.z - c.z; const f = dx * fx + dz * fz; if (f > 0 && f < 6 && Math.abs(dx * fz - dz * fx) < 1.6) block = true; }
    a.cur = lerp(a.cur ?? a.v, block ? 0 : a.v, Math.min(1, dt * (block ? 4 : 1)));
    a.t += a.dir * a.cur * dt;
    if (a.t > a.e.len || a.t < 0) {
      const nd = G.nodes[a.t > a.e.len ? a.e.b : a.e.a], opts = nd.e.filter(i => i !== a.e.i && G.edges[i].r.w >= 4);
      const ne = G.edges[opts.length ? pick(opts) : a.e.i];
      a.dir = ne.a === nd.i ? 1 : -1; a.t = a.dir > 0 ? 0 : ne.len; a.e = ne;
    }
    const q = edgePoint(a.e, clamp(a.t, 0, a.e.len)), h = q.h + (a.dir < 0 ? Math.PI : 0);
    const lane = Math.min(1.8, a.e.r.w / 4);
    const x = q.x + Math.cos(h) * -lane, z = q.z - Math.sin(h) * -lane;
    const d = Math.hypot(x - focus.x, z - focus.z);
    c.vx = (x - c.x) / Math.max(dt, 1e-3); c.vz = (z - c.z) / Math.max(dt, 1e-3);
    c.x = x; c.z = z; let dh = h - c.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); c.h += dh * Math.min(1, dt * 6);
    c.speed = a.cur; c.brake = block; c.lights = true;
    c.g.visible = d < 260;
    if (d < 260) { carLOD(c, d < 75); c.y = groundAt(c.x, c.z, c.y); c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.h, 0); c.tailM.emissiveIntensity = block ? 2.5 : .8; c.headM.emissiveIntensity = 3; const sp = c.speed * dt / .36; c.wheels.forEach(w => { w.children[0].rotation.x += sp; w.children[1].rotation.x += sp; }); }
  }
}
