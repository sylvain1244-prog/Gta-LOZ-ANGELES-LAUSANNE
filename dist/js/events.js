// Événements aléatoires en ville : voleur à rattraper, enveloppe perdue, embuscade d'une bande rivale.
// Un seul événement à la fois, jamais pendant une quête, un contrat, un petit boulot ou une prise de ruelle.
import { THREE, scene, rand, pick } from './core.js';
import { W, edgePoint, groundAt } from './world.js';
import { makeHuman, animate } from './human.js';
import { S, addMoney, addRep } from './game.js';
import { rewardMul } from './chars.js';
import { addWanted } from './wanted.js';
import { makeHostile, removeHostile } from './weapons.js';
import { job } from './city.js';
import { GANGS, RUELLES, myGang, __gang } from './gangs.js';

let A = null, ev = null, nextT = 90;
export const EVENTS = { get cur() { return ev; }, set nextT(v) { nextT = v; } };
export function initEvents(api) { A = api; }
function walkNear(x, z, r0, r1) {
  const G = W.walkGraph;
  for (let k = 0; k < 60; k++) { const e = pick(G.edges), t = rand(0, e.len), q = edgePoint(e, t), d = Math.hypot(q.x - x, q.z - z); if (d > r0 && d < r1 && Math.abs(q.x) < W.play && Math.abs(q.z) < W.play) return { ...q, e, t }; }
  return null;
}
const free = () => !A.busy() && !job && !__gang.capture && !__gang.attack && !A.dialogOpen();

function startThief() {
  const pl = A.pl, q = walkNear(pl.x, pl.z, 25, 60); if (!q) return false;
  const hm = makeHuman({ skin: rand(0, 6) | 0, hair: 2, hairCol: 0, beard: 0, build: 0, outfit: 2, shoes: 2, watch: false, chain: false });
  hm.g.position.set(q.x, q.y, q.z); scene.add(hm.g);
  ev = { type: 'vol', t: 70, hm, e: q.e, s: q.t, dir: 1, x: q.x, z: q.z, caught: false, txt: '' };
  A.toast('Au voleur ! Un pickpocket file avec un sac. Rattrape-le à pied.', true); return true;
}
function startEnvelope() {
  const pl = A.pl, q = walkNear(pl.x, pl.z, 30, 90); if (!q) return false;
  const m = new THREE.Mesh(new THREE.BoxGeometry(.32, .04, .22), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, emissive: 0x6a5a30, emissiveIntensity: .8 }));
  const y = groundAt(q.x, q.z, q.y + .5); m.position.set(q.x, y + .05, q.z); scene.add(m);
  ev = { type: 'env', t: 50, m, x: q.x, z: q.z, y, txt: '' };
  A.setMarker(q.x, q.z, 0xe8dcc0); A.toast('Un coursier a perdu une enveloppe dans la rue. Trouve-la avant les autres.'); return true;
}
function startAmbush() {
  const pl = A.pl, me = myGang();
  const r = RUELLES.find(r => { const o = S.ru?.[r.id]; return o && o !== 'me' && o !== me && GANGS[me].ally !== o && Math.hypot(r.x - pl.x, r.z - pl.z) < 90; });
  if (!r) return false;
  const g = S.ru[r.id], kills = [];
  for (let k = 0; k < 3; k++) { const q = walkNear(pl.x, pl.z, 14, 26) || { x: pl.x + rand(-15, 15), z: pl.z + rand(-15, 15), y: pl.y };
    kills.push(makeHostile(q.x, groundAt(q.x, q.z, (q.y ?? pl.y) + .5), q.z, new THREE.Color(GANGS[g].col).getHex(), { gang: g, alert: true,
      onKill: () => { addMoney(80, 'Butin : ' + GANGS[g].name); A.toast(GANGS[g].name + ' : un homme à terre · +80 CHF'); } })); }
  ev = { type: 'amb', g, kills, t: 90, txt: '' };
  A.toast('Embuscade ! ' + GANGS[g].name + ' t’attendaient sur leur terrain.', true); return true;
}
function end(ok, msg, reward) {
  const e = ev; ev = null; nextT = rand(120, 200);
  if (e.hm) setTimeout(() => scene.remove(e.hm.g), ok ? 4000 : 0);
  if (e.m) scene.remove(e.m);
  if (e.kills) setTimeout(() => e.kills.forEach(removeHostile), ok ? 15000 : 0);
  if (e.type === 'env') A.setMarker();
  if (reward) { const v = Math.round(reward * rewardMul()); addMoney(v, msg); A.toast(msg + ' · +' + v.toLocaleString('fr-CH') + ' CHF'); }
  else A.toast(msg, !ok);
}
export const eventText = () => ev && ev.txt ? ev.txt : null;

export function eventTick(dt) {
  if (!A) return; const pl = A.pl;
  if (!ev) {
    if (S.mission.id) return; // après le premier chapitre, comme les petits boulots
    nextT -= dt; if (nextT > 0 || !free()) return;
    nextT = 30; const opts = [startThief, startEnvelope, startAmbush].sort(() => Math.random() - .5);
    for (const f of opts) if (f()) break; return;
  }
  ev.t -= dt;
  if (ev.type === 'vol') {
    const n = ev, d = Math.hypot(pl.x - n.x, pl.z - n.z);
    if (!n.caught) {
      n.s += n.dir * (d < 25 ? 5.4 : 3.2) * dt;
      if (n.s > n.e.len || n.s < 0) { const G = W.walkGraph, nd = G.nodes[n.s > n.e.len ? n.e.b : n.e.a], o = nd.e.filter(i => i !== n.e.i), ne = G.edges[o.length ? pick(o) : n.e.i]; n.dir = ne.a === nd.i ? 1 : -1; n.s = n.dir > 0 ? 0 : ne.len; n.e = ne; }
      const q = edgePoint(n.e, Math.max(0, Math.min(n.e.len, n.s))); n.x = q.x; n.z = q.z;
      n.hm.g.position.set(q.x, groundAt(q.x, q.z, q.y + .5), q.z); n.hm.g.rotation.y = q.h + (n.dir < 0 ? Math.PI : 0); animate(n.hm, 'run', dt);
      A.setMarker(n.x, n.z, 0xd8463c); n.txt = 'Rattrape le voleur · ' + Math.round(d) + ' m · ' + Math.ceil(n.t) + ' s';
      if (d < 2.4 && !pl.car) { n.caught = true; A.setMarker(); end(true, 'Sac rendu à sa propriétaire', 250); addRep('bl', 1); return; }
      if (n.t <= 0 || d > 220) { A.setMarker(); end(false, 'Le voleur s’est fondu dans la foule'); }
    }
    return;
  }
  if (ev.type === 'env') {
    const d = Math.hypot(pl.x - ev.x, pl.z - ev.z); ev.m.rotation.y += dt * 2; ev.txt = 'Enveloppe perdue · ' + Math.round(d) + ' m · ' + Math.ceil(ev.t) + ' s';
    if (d < 2.5 && !pl.car) A.prompt('<b>E</b> ramasser l’enveloppe', () => { const v = 300 + (rand(0, 7) | 0) * 50; if (Math.random() < .4) addWanted(1, 'témoin'); end(true, 'Enveloppe ramassée', v); });
    else if (ev.t <= 0) end(false, 'Quelqu’un a ramassé l’enveloppe avant toi');
    return;
  }
  if (ev.type === 'amb') {
    const alive = ev.kills.filter(h => !h.dead); ev.txt = 'Embuscade de ' + GANGS[ev.g].name + ' · ' + alive.length + ' restant' + (alive.length > 1 ? 's' : '');
    if (!alive.length) { end(true, 'Embuscade repoussée', 200); return; }
    if (ev.t <= 0 || alive.every(h => Math.hypot(h.x - pl.x, h.z - pl.z) > 120)) end(false, 'Tu as semé l’embuscade');
  }
}
