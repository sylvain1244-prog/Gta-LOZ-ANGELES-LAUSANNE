// Repris de « Loz'Angeles city » : concessions physiques (voitures, prestige, motos) et petits boulots aléatoires,
// adaptés aux vrais lieux de la zone pilote.
import { THREE, scene, rand, pick } from './core.js';
import { W, edgePoint, groundAt, inPlay } from './world.js';
import { makeHuman, bakeHuman, animate } from './human.js';
import { S, addMoney } from './game.js';
import { PL } from './mission.js';
import { rewardMul } from './chars.js';

let A = null;
export const DEALERS = [
  { id: 'flon', name: 'Concession du Flon', sub: 'Voitures de tous les jours', at: 'flon', dx: 30, dz: -18, col: 0xe9e2d0 },
  { id: 'prestige', name: 'Prestige Saint-François', sub: 'Voitures de luxe', at: 'stf', dx: -22, dz: 14, col: 0xffd36a },
  { id: 'moto', name: 'Moto Loz', sub: 'Motos et scooters', at: 'riponne', dx: -28, dz: 18, col: 0xff6a3a },
];
function beacon(col, h = 7) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, h, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.position.y = h / 2; g.add(m);
  const r = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.9, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .6, depthWrite: false })); r.position.y = .12; g.add(r);
  scene.add(g); return g;
}
export function initCity(api) {
  A = api;
  for (const d of DEALERS) {
    const b = PL[d.at], q = A.snapToWalk(b.x + d.dx, b.z + d.dz); d.x = q.x; d.z = q.z;
    d.beacon = beacon(d.col); d.beacon.position.set(q.x, groundAt(q.x, q.z, q.y + .5), q.z);
    const c = A.snapToCarRoad(q.x, q.z); d.spawn = c; // livraison sur la route la plus proche
  }
}

// ------------------------------------------------------------------ petits boulots
const JOB_LINES = {
  colis: ['La commerçante', "Ce colis doit arriver avant la fermeture. Ne me demande pas ce qu'il y a dedans, je ne veux pas savoir non plus."],
  dette: ['Le créancier', "Un type me doit de l'argent et fait semblant de ne pas me voir. Toi, il ne te connaît pas encore. Il va courir."],
};
export const GIVERS = []; export let job = null;
let spawnT = 5;
function walkPointNear(x, z, rmin, rmax) {
  const G = W.walkGraph;
  for (let k = 0; k < 40; k++) { const e = pick(G.edges), q = edgePoint(e, rand(0, e.len)), d = Math.hypot(q.x - x, q.z - z); if (d > rmin && d < rmax && inPlay(q.x, q.z)) return { ...q, e }; }
  return null;
}
function free() { return !S.mission.id && !A.busy(); }
function spawnGiver() {
  const pl = A.pl, q = walkPointNear(pl.x, pl.z, 30, 160); if (!q || GIVERS.some(g => Math.hypot(g.x - q.x, g.z - q.z) < 60)) return;
  const type = pick(['colis', 'dette']);
  const hm = bakeHuman(makeHuman({ skin: rand(0, 6) | 0, hair: rand(0, 4) | 0, hairCol: rand(0, 5) | 0, beard: 0, build: 1, outfit: type === 'colis' ? 3 : 1, shoes: 1, watch: false, chain: false }));
  hm.g.position.set(q.x, q.y, q.z); scene.add(hm.g);
  const mark = new THREE.Mesh(new THREE.OctahedronGeometry(.22), new THREE.MeshBasicMaterial({ color: 0xe9b44c })); mark.position.y = 2.25; hm.g.add(mark);
  GIVERS.push({ hm, mark, x: q.x, z: q.z, type, t: 240 });
}
// appelé depuis la messagerie (« Un boulot ? ») : fait venir un donneur près du joueur
export function callGiver() {
  if (!free() || job) return null;
  const pl = A.pl; let g = GIVERS.find(g => Math.hypot(g.x - pl.x, g.z - pl.z) < 160);
  if (!g) { spawnGiver(); g = GIVERS.find(g => Math.hypot(g.x - pl.x, g.z - pl.z) < 160); }
  if (g) { g.t = Math.max(g.t, 240); A.setMarker(g.x, g.z, 0xe9b44c); }
  return g || null;
}
function removeGiver(g) { scene.remove(g.hm.g); GIVERS.splice(GIVERS.indexOf(g), 1); }
function takeJob(g) {
  removeGiver(g); const pl = A.pl;
  A.say([{ who: JOB_LINES[g.type][0], col: '#e9b44c', txt: JOB_LINES[g.type][1] }]);
  const p = walkPointNear(pl.x, pl.z, 120, 380) || walkPointNear(pl.x, pl.z, 60, 500);
  if (g.type === 'colis') { const d = Math.hypot(p.x - pl.x, p.z - pl.z); job = { type: 'colis', x: p.x, z: p.z, t: Math.round(d / 5 + 35), reward: Math.round(100 + d * .8) }; A.setObjective('Livre le colis avant la fermeture', 'Petit boulot'); }
  else {
    const hm = bakeHuman(makeHuman({ skin: 0, hair: 0, hairCol: 2, beard: 0, build: 0, outfit: 3, shoes: 2, watch: true, chain: false })); hm.g.position.set(p.x, p.y, p.z); scene.add(hm.g);
    job = { type: 'dette', x: p.x, z: p.z, t: 180, reward: 200 + (rand(0, 7) | 0) * 50, npc: { hm, e: p.e, t: 0, dir: 1, run: false, x: p.x, z: p.z, y: p.y, caught: false } };
    A.setObjective('Récupère l’argent du mauvais payeur (il va courir)', 'Petit boulot');
  }
  A.setMarker(job.x, job.z, 0x9fe3ff);
}
function endJob(ok, msg) {
  const j = job; job = null; if (j.npc) scene.remove(j.npc.hm.g);
  A.timer(null); A.setMarker(); A.setObjective(null);
  if (ok) { const v = Math.round(j.reward * rewardMul()); addMoney(v, 'Petit boulot'); A.toast((msg || 'Boulot fait') + ' · +' + v.toLocaleString('fr-CH') + ' CHF'); }
  else A.toast(msg || 'Boulot raté', true);
}
export function cityTick(dt) {
  if (!A) return; const pl = A.pl;
  // concessions
  for (const d of DEALERS) { const dd = Math.hypot(pl.x - d.x, pl.z - d.z); d.beacon.children[0].visible = dd > 9; if (!pl.car && dd < 3.2) A.prompt('<b>E</b> entrer : ' + d.name, () => A.openDealer(d.id)); }
  // donneurs de petits boulots (2 au plus, renouvelés)
  spawnT -= dt; if (spawnT <= 0) { spawnT = 25; if (free() && !job && GIVERS.length < 2) spawnGiver(); }
  for (const g of [...GIVERS]) {
    g.t -= dt; g.mark.rotation.y += dt * 2; animate(g.hm, 'phone', dt);
    const d = Math.hypot(pl.x - g.x, pl.z - g.z);
    if (g.t <= 0 || d > 400) { removeGiver(g); continue; }
    if (d < 3 && !pl.car && !job && free()) A.prompt('<b>E</b> petit boulot', () => takeJob(g));
  }
  if (!job) return;
  job.t -= dt; A.timer(job.t);
  if (job.t <= 0) { endJob(false, job.type === 'colis' ? 'Trop tard, la boutique est fermée' : 'Le mauvais payeur s’est volatilisé'); return; }
  if (job.type === 'colis') {
    if (Math.hypot(pl.x - job.x, pl.z - job.z) < 4 && (!pl.car || Math.abs(pl.car.speed) < 3)) endJob(true, 'Colis livré');
    return;
  }
  // dette : il s'enfuit à pied le long des vrais chemins quand tu approches
  const n = job.npc, d = Math.hypot(pl.x - n.x, pl.z - n.z);
  if (!n.caught) {
    if (d < 14) n.run = true;
    if (n.run) {
      n.t += n.dir * 5.6 * dt;
      if (n.t > n.e.len || n.t < 0) { const G = W.walkGraph, nd = G.nodes[n.t > n.e.len ? n.e.b : n.e.a], opts = nd.e.filter(i => i !== n.e.i), ne = G.edges[opts.length ? pick(opts) : n.e.i]; n.dir = ne.a === nd.i ? 1 : -1; n.t = n.dir > 0 ? 0 : ne.len; n.e = ne; }
      const q = edgePoint(n.e, Math.max(0, Math.min(n.e.len, n.t))); n.x = q.x; n.z = q.z; n.y = groundAt(q.x, q.z, q.y + .5);
      n.hm.g.position.set(n.x, n.y, n.z); n.hm.g.rotation.y = q.h + (n.dir < 0 ? Math.PI : 0); animate(n.hm, 'run', dt);
      A.setMarker(n.x, n.z, 0xd8463c); job.x = n.x; job.z = n.z;
    } else animate(n.hm, 'idle', dt);
    if (d < 2.2 && !pl.car) { n.caught = true; n.run = false; }
  } else {
    animate(n.hm, 'hand_over', dt);
    if (d < 3 && !pl.car) A.prompt('<b>E</b> récupérer l’argent', () => endJob(true, 'Dette récupérée'));
    else if (d > 20) n.caught = false;
  }
}
