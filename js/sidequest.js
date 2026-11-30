// SideQuestEngine : exécute les quêtes annexes décrites dans content.js (format questId / dialogues / rewards).
// Phase 1 : « La Descente des Dossiers » (Pont Bessières -> Flon) est jouable ; les quêtes 02 et 03 attendent leurs quartiers.
import { THREE, scene, clamp } from './core.js';
import { W, edgePoint, groundAt, resolve } from './world.js';
import { makeHuman, bakeHuman, animate } from './human.js';
import { spawnCar, driveCar, CARS, attachHeadlight } from './vehicle.js';
import { MAT } from './materials.js';
import { S, FACTIONS, say, addMoney, addRep, skillUp, checkRank, save } from './game.js';
import { QUESTS, FACTION_KEY, SKILL_KEY, ANIM_KEY } from './content.js';
import { PL } from './mission.js';
import { addWanted, WANTED } from './wanted.js';
import { rewardBonus } from './equipment.js';
import { rewardMul } from './chars.js';

const Q1 = QUESTS.SQ_01_DESCENTE_DOSSIERS;
let A = null; // API fournie par main.js
let giver = null, courier = null, brief = null, fastCar = null, cafe = null, hideout = null;
let timer = null, stopT = 0, lastStep = null;
export const SQ = { get giver() { return giver; }, get brief() { return brief; }, get courier() { return courier; }, get fastCar() { return fastCar; } };

export function sideState() { if (!S.side) S.side = { active: null, step: null, bonus: 0, done: [] }; return S.side; }
export function questStatus(q) {
  const s = sideState();
  if (s.done.includes(q.questId)) return 'Terminée';
  if (q.locked) return 'Prévue · ' + q.locked;
  if (s.active === q.questId) return 'En cours';
  if (S.rank < (q.prereq?.minRank || 0)) return 'Rang Associé requis';
  return 'Disponible · ' + q.giver.name + ', Pont Bessières';
}
export function sideActive() { return !!sideState().active; }

// ------------------------------------------------------------------ lieux
function bessieres() { return W.bridges.find(b => b.name === 'Pont Bessières'); }
function onDeck(b, u, side) { // point du tablier à la fraction u depuis la culée côté Cité (la moitié est du pont sort de la zone jouable)
  const x = b.A[0] + b.dx * b.L * u + b.dz * side, z = b.A[1] + b.dz * b.L * u - b.dx * side;
  return { x, z, y: groundAt(x, z, 999), h: Math.atan2(b.dx, b.dz) };
}
// au lancement d'une partie : une quête interrompue reprend chez le donneur
export function sideStart() {
  if (!A) return; clearAll();
  if (giver) { scene.remove(giver.hm.g); giver = null; }
  const s = sideState(); if (s.active) { s.active = null; s.step = null; s.bonus = 0; } lastStep = null;
}
export function initSide(api) {
  A = api;
  const b = bessieres();
  if (b) { const g = onDeck(b, .1, b.w / 2 - 1.3); A.places.vaucher = { x: g.x, z: g.z, y: g.y, name: 'Pont Bessières' }; }
  const f = PL.flon;
  hideout = A.snapToCarRoad(f.x - 70, f.z + 10); // planque des North Ghosts (fictive), bas du Flon
  cafe = A.snapToWalk(f.x + 45, f.z - 25);       // café privé du Flon (fictif)
}

// ------------------------------------------------------------------ personnages et objets
function spawnGiver(at) {
  if (giver) scene.remove(giver.hm.g);
  const hm = bakeHuman(makeHuman({ skin: 0, hair: 1, hairCol: 4, beard: 0, build: 0, outfit: 1, shoes: 1, watch: true, chain: false }));
  hm.g.position.set(at.x, at.y ?? groundAt(at.x, at.z), at.z); scene.add(hm.g);
  giver = { hm, x: at.x, z: at.z, anim: 'idle' };
}
function makeBriefcase() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(.46, .34, .12), MAT.leather); body.position.y = .17; g.add(body);
  const h = new THREE.Mesh(new THREE.TorusGeometry(.07, .015, 6, 12, Math.PI), MAT.chrome); h.position.y = .34; g.add(h);
  return g;
}
function makeScooter() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x2a6a8a, roughness: .35, metalness: .4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(.5, .45, 1.5), m); body.position.set(0, .5, 0); g.add(body);
  const col = new THREE.Mesh(new THREE.BoxGeometry(.12, .8, .12), MAT.darkMetal); col.position.set(0, .95, .62); col.rotation.x = -.25; g.add(col);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .7, 6), MAT.chrome); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.35, .72); g.add(bar);
  const wheels = [];
  for (const z of [-.6, .65]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .14, 14), MAT.rubber); w.rotation.z = Math.PI / 2; w.position.set(0, .27, z); g.add(w); wheels.push(w); }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2cc, emissiveIntensity: 3 })); lamp.position.set(0, 1.1, .82); g.add(lamp);
  const rider = bakeHuman(makeHuman({ skin: 3, hair: 3, hairCol: 0, beard: 0, build: 0, outfit: 4, shoes: 2, watch: false, chain: false }));
  rider.g.position.set(0, .25, -.15); g.add(rider.g);
  const bc = makeBriefcase(); bc.position.set(0, .72, -.62); g.add(bc);
  scene.add(g); return { g, wheels, rider, bc };
}

// itinéraire du coursier : plus court chemin sur le vrai réseau routier, par étapes
function nearestNode(x, z) { let best = 0, bd = 1e18; for (const n of W.carGraph.nodes) { if (!n.e.length) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n.i; } } return best; }
function pathEdges(from, to) {
  const G = W.carGraph, dist = new Float64Array(G.nodes.length).fill(Infinity), prev = new Int32Array(G.nodes.length).fill(-1), done = new Uint8Array(G.nodes.length);
  dist[from] = 0;
  for (;;) {
    let u = -1, bd = Infinity; for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; }
    if (u < 0 || u === to) break; done[u] = 1;
    for (const ei of G.nodes[u].e) { const e = G.edges[ei], v = e.a === u ? e.b : e.a; if (dist[u] + e.len < dist[v]) { dist[v] = dist[u] + e.len; prev[v] = ei; } }
  }
  const out = []; let v = to;
  while (v !== from && prev[v] >= 0) { const e = G.edges[prev[v]], u = e.a === v ? e.b : e.a; out.unshift({ e, dir: e.a === u ? 1 : -1 }); v = u; }
  return out;
}
function courierRoute(start) {
  const pts = [start, PL.riponne, PL.stf, hideout].map(p => nearestNode(p.x, p.z));
  let r = []; for (let i = 1; i < pts.length; i++) r = r.concat(pathEdges(pts[i - 1], pts[i]));
  return r;
}

// ------------------------------------------------------------------ étapes
function setStep(step) {
  const s = sideState(); s.step = step; lastStep = step;
  A.setMarker();
  const O = Q1.objectives;
  if (step === 'car') {
    if (!fastCar || !CARS.includes(fastCar)) { const b = bessieres(), p = b ? onDeck(b, .2, 1.8) : A.snapToCarRoad(A.pl.x, A.pl.z); fastCar = spawnCar('valmont', p.x, p.z, (p.h || 0) + Math.PI, { color: 0x3a0d12, owner: 'player' }); attachHeadlight(fastCar); }
    A.setMarker(fastCar.x, fastCar.z, 0x5bb8dc); A.setObjective(O.car, Q1.title);
  }
  if (step === 'chase') {
    const b = bessieres(), st = b ? onDeck(b, .3, -1.6) : A.snapToCarRoad(A.pl.x + 30, A.pl.z);
    const route = courierRoute(st), len = route.reduce((a, r) => a + r.e.len, 0);
    courier = { ...makeScooter(), route, i: 0, t: 0, x: st.x, z: st.z, y: st.y, h: 0, v: clamp(len / (Q1.chaseTime - 12), 7, 13), cur: 0, len, state: 'ride' };
    if (route.length) { const r = route[0]; courier.t = r.dir > 0 ? 0 : r.e.len; }
    timer = Q1.chaseTime; stopT = 0;
    A.toast('Le coursier démarre vers le Flon !', true); A.setObjective(O.chase, Q1.title);
  }
  if (step === 'grab') { A.setObjective(O.grab, Q1.title); A.setMarker(brief.position.x, brief.position.z, 0xffd36a); }
  if (step === 'lose') { addWanted(2, 'les North Ghosts ont prévenu la Garde Lémanique'); A.setObjective(O.lose, Q1.title); }
  if (step === 'deliver') { spawnGiver(cafe); A.setMarker(cafe.x, cafe.z); A.setObjective(O.deliver, Q1.title); }
  save(A.pl, A.pl.car);
}
function clearAll() {
  if (courier) { scene.remove(courier.g); courier = null; }
  if (brief) { scene.remove(brief); brief = null; }
  timer = null; A.timer(null);
}
function fail(msg) {
  A.toast(msg, true); clearAll();
  const s = sideState(); s.active = null; s.step = null; s.bonus = 0;
  if (giver) scene.remove(giver.hm.g); giver = null; A.setObjective(null);
}
function startQuest(bonus) {
  const s = sideState(); s.active = Q1.questId; s.bonus = bonus; setStep('car');
}
function talkIntro() {
  const D = Q1.dialogues, col = FACTIONS.bl.col;
  const lines = D.intro.map(l => ({ who: l.speaker, col, txt: l.text, anim: l.animation }));
  const neg = D.playerChoices[1], sk = SKILL_KEY[neg.skillCheck.skill], lvl = S.skills[sk] || 0, ok = lvl >= neg.skillCheck.minLevel;
  lines.push({ who: 'Toi', col: '#ffffff', txt: '…', choices: [
    { txt: D.playerChoices[0].label, fn: () => startQuest(0) },
    ok ? { txt: neg.label + ' (Négociation ' + lvl + ')', fn: () => { say([{ who: 'Maître Vaucher', col, txt: 'Soit. Mille francs de plus, si la mallette revient intacte.' }]); startQuest(neg.bonusReward); } }
       : { txt: neg.label + ' (Négociation ' + neg.skillCheck.minLevel + ' requise, tu as ' + lvl + ')', fn: () => { say([{ who: 'Maître Vaucher', col, txt: 'Tu marchandes avant d’avoir fait tes preuves ? Le tarif reste le même.' }]); startQuest(0); } },
  ] });
  sayAnimated(lines);
}
function sayAnimated(lines, cb) { // pose du donneur selon la réplique (animation du JSON)
  say(lines.map(l => ({ ...l, onShow: () => { if (giver && l.anim) giver.anim = ANIM_KEY[l.anim] || 'talk'; } })), () => { if (giver) giver.anim = 'idle'; cb && cb(); });
  if (giver && lines[0].anim) giver.anim = ANIM_KEY[lines[0].anim] || 'talk';
}
function finishQuest() {
  const D = Q1.dialogues, col = FACTIONS.bl.col, s = sideState();
  sayAnimated(D.outro.map(l => ({ who: l.speaker, col, txt: l.text, anim: l.animation })), () => {
    const R = Q1.rewards, cash = Math.round((R.currency + (s.bonus || 0)) * (1 + rewardBonus()) * rewardMul());
    addMoney(cash, 'Quête : ' + Q1.title);
    for (const k in R.reputation) addRep(FACTION_KEY[k], R.reputation[k]);
    for (const k in R.skillXp) skillUp(SKILL_KEY[k], 1); // +100 XP Conduite = +1 niveau (texte de la quête)
    s.done.push(Q1.questId); s.active = null; s.step = null; s.bonus = 0; lastStep = null;
    checkRank(A.toast); A.setMarker(); A.setObjective(null);
    A.toast('Quête accomplie · +' + cash.toLocaleString('fr-CH') + ' CHF · Black Leman +15 · North Ghosts −10 · Conduite +1');
    A.onQuestDone && A.onQuestDone(Q1.questId);
    save(A.pl, A.pl.car);
    setTimeout(() => { if (giver && !s.active) { scene.remove(giver.hm.g); giver = null; } }, 12000);
  });
}

// ------------------------------------------------------------------ boucle
export function sideTick(dt, mainBusy) {
  const s = sideState(), pl = A.pl;
  if (giver) { giver.hm.g.lookAt(pl.x, giver.hm.g.position.y, pl.z); animate(giver.hm, giver.anim, dt); }
  if (mainBusy) return;
  // disponibilité : le donneur attend sur le Pont Bessières
  if (!s.active) {
    if (s.done.includes(Q1.questId) || S.rank < Q1.prereq.minRank || !A.places.vaucher) return;
    if (!giver) { spawnGiver(A.places.vaucher); A.setMarker(giver.x, giver.z, 0xd9b46a); A.setObjective('Quête annexe : Maître Vaucher t’attend sur le Pont Bessières', 'Quête annexe'); }
    if (!pl.car && Math.hypot(pl.x - giver.x, pl.z - giver.z) < 4 && !A.dialogOpen()) A.prompt('<b>E</b> parler à Maître Vaucher', () => { pl.act = 'talk'; talkIntro(); });
    return;
  }
  const step = s.step;
  if (step === 'car' && pl.car && pl.car.M.maxV >= 44) setStep('chase');
  if (step === 'chase' && courier) tickCourier(dt);
  if (step === 'grab') {
    brief.rotation.y += dt;
    const d = Math.hypot(pl.x - brief.position.x, pl.z - brief.position.z);
    if (d < 3) { if (pl.car) A.hint('Sors du véhicule (F) pour ramasser la mallette'); else A.prompt('<b>E</b> ramasser la mallette', () => { scene.remove(brief); brief = null; A.toast('Mallette récupérée'); setStep('lose'); }); }
  }
  if (step === 'lose' && WANTED.level === 0) { A.toast('Poursuite semée'); setStep('deliver'); }
  if (step === 'deliver' && giver && Math.hypot(pl.x - giver.x, pl.z - giver.z) < 4) {
    if (pl.car) A.hint('Descends pour remettre la mallette');
    else A.prompt('<b>E</b> remettre la mallette à Maître Vaucher', () => { pl.act = 'talk'; s.step = 'outro'; finishQuest(); });
  }
  if (timer !== null) { timer -= dt; A.timer(timer); if (timer <= 0) fail('Trop tard : le coursier a disparu dans le Flon. Retourne voir Maître Vaucher.'); }
}

function tickCourier(dt) {
  const c = courier, pl = A.pl, car = pl.car;
  if (c.state === 'ride') {
    // blocage de route : le coursier freine devant la voiture du joueur
    const fx = Math.sin(c.h), fz = Math.cos(c.h); let block = false;
    if (car) { const dx = car.x - c.x, dz = car.z - c.z, f = dx * fx + dz * fz; if (f > 0 && f < 7 && Math.abs(dx * fz - dz * fx) < 2.6) block = true; }
    c.cur += ((block ? 0 : c.v) - c.cur) * Math.min(1, dt * (block ? 5 : 1.5));
    stopT = block && c.cur < 1.5 ? stopT + dt : 0;
    let rem = c.cur * dt;
    while (rem > 0 && c.i < c.route.length) {
      const r = c.route[c.i], goal = r.dir > 0 ? r.e.len : 0, left = Math.abs(goal - c.t);
      if (rem < left) { c.t += r.dir * rem; rem = 0; } else { rem -= left; c.i++; if (c.i < c.route.length) { const n = c.route[c.i]; c.t = n.dir > 0 ? 0 : n.e.len; } }
    }
    if (c.i >= c.route.length) { fail('Le coursier a atteint la planque des North Ghosts. Retourne voir Maître Vaucher.'); return; }
    const r = c.route[c.i], q = edgePoint(r.e, clamp(c.t, 0, r.e.len)), h = q.h + (r.dir < 0 ? Math.PI : 0);
    const x = q.x + Math.cos(h) * -1.2, z = q.z - Math.sin(h) * -1.2;
    c.x = x; c.z = z; c.y = groundAt(x, z, q.y + .5);
    let dh = h - c.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); c.h += dh * Math.min(1, dt * 7);
    c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.h, -dh * .3);
    c.wheels.forEach(w => w.rotation.x += c.cur * dt / .27);
    animate(c.rider, 'ride', dt);
    // interception : choc arcade ou blocage complet
    const hit = car && Math.hypot(car.x - c.x, car.z - c.z) < 3.6 && Math.abs(car.speed) > 4;
    if (hit || stopT > 1.2) knockDown(hit);
  }
}
function knockDown(hit) {
  const c = courier; c.state = 'down'; timer = null; A.timer(null);
  c.g.rotation.z = Math.PI / 2.4; c.g.position.y = c.y + .25;
  c.rider.g.position.set(.9, -.1, .3); animate(c.rider, 'idle', 1);
  c.g.remove(c.bc);
  brief = makeBriefcase(); const p = { x: c.x + Math.cos(c.h) * 2.4, z: c.z - Math.sin(c.h) * 2.4 }; resolve(p, .3, c.y + 1);
  brief.position.set(p.x, groundAt(p.x, p.z, c.y + .5), p.z); scene.add(brief);
  A.toast(hit ? 'Choc ! Le coursier est à terre, la mallette a glissé.' : 'Route bloquée : le coursier lâche la mallette.');
  if (A.pl.car) { A.pl.car.damage = Math.min(100, A.pl.car.damage + (hit ? 6 : 0)); }
  setStep('grab');
  setTimeout(() => { if (courier) { scene.remove(courier.g); courier = null; } }, 20000);
}
