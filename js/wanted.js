// WantedSystem : recherche arcade à 5 niveaux, patrouilles de la « Garde Lémanique » (police entièrement fictive).
// Monte avec le tir, les PNJ touchés, les véhicules volés ou percutés ; redescend quand on reste hors de vue.
import { THREE, scene, clamp } from './core.js';
import { spawnCar, driveCar, CARS } from './vehicle.js';
import { S } from './game.js';
import { pathBetween } from './route.js';
import { groundAt } from './world.js';

let A = null;
export const WANTED = { level: 0, heat: 0, lose: 0, cars: [], seen: 0, arrest: 0, sx: 0, sz: 0, sr: 0, blocks: [], heli: null, out: false };
// V10 : l'interpellation n'est plus un contact. Il faut rester immobile (ou coincé en voiture) près d'une patrouille pendant ARREST_T s.
const ARREST_T = 4.5;
let lastX = null, lastZ = null;
export const POLICE_NAME = 'Garde Lémanique';

export function initWanted(api) { A = api; }
export function addWanted(n, why) {
  const before = WANTED.level;
  WANTED.level = clamp(Math.max(WANTED.level, n), 0, 5); WANTED.lose = 0; WANTED.seen = 4; if (A) { WANTED.sx = A.pl.x; WANTED.sz = A.pl.z; }
  if (WANTED.level > before) { A.toast('Recherche niveau ' + WANTED.level + (why ? ' · ' + why : ''), true); syncCars(); }
  render();
}
export function bumpWanted(why) { addWanted(Math.min(5, WANTED.level + 1), why); }
export function lowerWanted() { if (!WANTED.level) return false; WANTED.level--; WANTED.lose = 0; syncCars(); render(); return true; }
export function clearWanted() { WANTED.level = 0; WANTED.lose = 0; WANTED.arrest = 0; syncCars(); clearExtras(); render(); }

function makePatrol(q) {
  const c = spawnCar('citadine', q.x, q.z, q.h, { color: 0xe8e8ea }); c.npc = true; c.police = true; c.lights = true;
  const bar = new THREE.Group();
  const mB = new THREE.MeshStandardMaterial({ color: 0x1f4cff, emissive: 0x2a5aff, emissiveIntensity: 2 }), mR = new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff2030, emissiveIntensity: 2 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .26), mB), b2 = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .26), mR);
  b1.position.x = -.28; b2.position.x = .28; bar.add(b1, b2); bar.position.y = 1.62; c.g.add(bar);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.76, .12, 2.6), new THREE.MeshStandardMaterial({ color: 0x1c3a8a })); stripe.position.y = .78; c.g.add(stripe);
  c.siren = { mB, mR };
  return c;
}
function syncCars() {
  const want = [0, 1, 2, 2, 3, 4][WANTED.level];
  while (WANTED.cars.length > want) { const c = WANTED.cars.pop(); scene.remove(c.g); CARS.splice(CARS.indexOf(c), 1); }
  const pl = A.pl;
  while (WANTED.cars.length < want) {
    const a = Math.random() * Math.PI * 2, q = A.snapToCarRoad(pl.x + Math.sin(a) * 75, pl.z + Math.cos(a) * 75);
    WANTED.cars.push(makePatrol(q));
  }
}
function render() {
  const e = document.getElementById('wanted'); if (!e) return;
  e.classList.toggle('hidden', !WANTED.level);
  if (!WANTED.level) return;
  const need = loseNeed();
  e.innerHTML = '<small>Recherche</small><b>' + '★'.repeat(WANTED.level) + '</b><i>' + '☆'.repeat(5 - WANTED.level) + '</i>' + (WANTED.lose > 0 ? '<em>' + Math.ceil(need - WANTED.lose) + ' s</em>' : '')
    + (WANTED.arrest > .05 ? '<span class="arr"><span style="width:' + Math.round(WANTED.arrest / ARREST_T * 100) + '%"></span></span><em class="arrt">Bouge !</em>' : '');
}

let T = 0, routeT = 0, routeK = 0, blockT = 12;
WANTED.testBlock = () => { blockT = 0; }; // outil de test
const loseNeed = () => 5 + WANTED.level * 2.5;
export function updateWanted(dt) {
  if (!A) return; T += dt;
  const pl = A.pl;
  // vitesse du joueur (à pied ou en voiture), mesurée d'une image à l'autre
  const sp = lastX === null || dt <= 0 ? 0 : Math.hypot(pl.x - lastX, pl.z - lastZ) / dt; lastX = pl.x; lastZ = pl.z;
  if (!WANTED.level) { WANTED.arrest = 0; return; }
  let near = 1e9;
  const prot = A.protection ? A.protection() : 0;
  // V18 : zone de recherche autour du dernier endroit où tu as été vu (rayon selon le niveau)
  WANTED.sr = 70 + WANTED.level * 30;
  for (const c of WANTED.cars) near = Math.min(near, Math.hypot(pl.x - c.x, pl.z - c.z));
  const heliSees = WANTED.heli && Math.hypot(WANTED.heli.x - pl.x, WANTED.heli.z - pl.z) < 150 && !A.inside();
  if (near < 90 || heliSees) { WANTED.sx = pl.x; WANTED.sz = pl.z; }
  WANTED.out = Math.hypot(pl.x - WANTED.sx, pl.z - WANTED.sz) > WANTED.sr;
  // V18 : les patrouilles suivent le réseau routier (itinéraire recalculé à tour de rôle) ; hors de vue, elles fouillent la zone
  routeT -= dt; if (routeT <= 0 && WANTED.cars.length) { routeT = .45; const c = WANTED.cars[routeK++ % WANTED.cars.length], d = Math.hypot(pl.x - c.x, pl.z - c.z);
    if (d < 90) c.goal = { x: pl.x, z: pl.z }; else if (!c.goal || Math.hypot(c.goal.x - c.x, c.goal.z - c.z) < 20 || Math.random() < .15) { const a = Math.random() * 6.28, r = Math.random() * WANTED.sr; c.goal = { x: WANTED.sx + Math.sin(a) * r, z: WANTED.sz + Math.cos(a) * r }; }
    if (d > 28) { const r = pathBetween(c.x, c.z, c.goal.x, c.goal.z, true); c.path = r ? r.pts : null; c.pk = 0; } else c.path = null; }
  for (const c of WANTED.cars) {
    const dx = pl.x - c.x, dz = pl.z - c.z, d = Math.hypot(dx, dz);
    let tx = pl.x, tz = pl.z;
    if (c.path && c.path.length > 1) { // prochain point de l'itinéraire à plus de 9 m
      while (c.pk < c.path.length - 1 && Math.hypot(c.path[c.pk][0] - c.x, c.path[c.pk][1] - c.z) < 9) c.pk++;
      tx = c.path[c.pk][0]; tz = c.path[c.pk][1];
    } else if (d >= 90 && c.goal) { tx = c.goal.x; tz = c.goal.z; }
    let dh = Math.atan2(tx - c.x, tz - c.z) - c.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const boost = 1 + WANTED.level * .05, turn = Math.abs(dh) > 1 ? .55 : 1;
    // à pied : la patrouille freine avant d'arriver sur le joueur (elle ne l'écrase plus) ; en voiture : poursuite
    const thr = pl.car ? (d > 9 ? Math.min(1, .7 * boost) * turn : .2) : (d > 16 ? Math.min(1, .65 * boost) * turn : d > 9 ? .15 : (c.speed > .5 ? -.8 : 0));
    // coincée contre un mur : marche arrière quelques instants
    c.stuckT = (Math.abs(c.speed) < .8 && thr > .3) ? (c.stuckT || 0) + dt : 0; if (c.stuckT > 1.6) c.revT = 1.2;
    if (c.revT > 0) { c.revT -= dt; driveCar(c, { thr: -.7, steer: clamp(dh * 2, -1, 1), hand: false }, dt); }
    else driveCar(c, { thr, steer: clamp(-dh * 2, -1, 1), hand: false }, dt);
    const on = Math.sin(T * 12) > 0; c.siren.mB.emissiveIntensity = on ? 3 : .2; c.siren.mR.emissiveIntensity = on ? .2 : 3;
    // choc en voiture : dégâts légers, jamais mortels
    if (pl.car && d < 5 && Math.abs(pl.car.speed - c.speed) > 6 && S.hp > 20) S.hp = Math.max(20, S.hp - 5 * dt * (1 - prot));
    // patrouille bloquée trop loin : on la replace sur la route
    if (d > 260) { const a = Math.random() * 6.28, q = A.snapToCarRoad(pl.x + Math.sin(a) * 90, pl.z + Math.cos(a) * 90); c.x = q.x; c.z = q.z; c.h = q.h; c.speed = 0; c.path = null; }
  }
  extrasTick(dt, pl);
  // interpellation : patrouille à moins de 7 m ET joueur arrêté (à pied < 1,6 m/s, en voiture coincé < 1,5 m/s)
  const stuck = near < 7 && (pl.car ? Math.abs(pl.car.speed) < 1.5 : sp < 1.6);
  WANTED.arrest = stuck ? WANTED.arrest + dt * (1 - prot * .5) : Math.max(0, WANTED.arrest - dt * 2);
  if (WANTED.arrest >= ARREST_T) { WANTED.arrest = 0; A.busted('arrest'); return; }
  // hors de vue : plus de 100 m de toute patrouille ; le brouilleur et la discrétion accélèrent la perte
  // V18 : hors de vue ET hors de la zone de recherche = perte rapide ; caché dans la zone = lente ; l'hélicoptère empêche de se cacher
  const need = loseNeed(), rate = A.loseRate ? A.loseRate() : 1;
  if (near > 100 && !heliSees) WANTED.lose += dt * rate * (WANTED.out ? 1.5 : .4); else WANTED.lose = Math.max(0, WANTED.lose - dt * 1.5);
  if (WANTED.lose >= need) { WANTED.level--; WANTED.lose = 0; A.toast(WANTED.level ? 'Recherche réduite · niveau ' + WANTED.level : 'Recherche abandonnée'); syncCars(); if (!WANTED.level) clearExtras(); }
  // santé à zéro : K.-O. (hôpital), pas une arrestation
  if (S.hp <= 0) A.busted('ko');
  render();
}

// ------------------------------------------------------------------ V18 : barrages (niveau 3+) et hélicoptère (niveau 4+)
function makeBlock(x, z, h) {
  const g = new THREE.Group(), cars = [];
  for (const s of [-1, 1]) { const ox = Math.cos(h) * 2.6 * s, oz = -Math.sin(h) * 2.6 * s, c = makePatrol({ x: x + ox, z: z + oz, h: h + Math.PI / 2 + (s > 0 ? .3 : -.3) }); c.block = true; cars.push(c); }
  // herse (bande cloutée) en travers de la chaussée
  const strip = new THREE.Mesh(new THREE.BoxGeometry(7, .06, .5), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: .8, roughness: .4 }));
  strip.position.set(x + Math.sin(h) * -6, groundAt(x, z) + .04, z + Math.cos(h) * -6); strip.rotation.y = h; scene.add(strip);
  return { x: x + Math.sin(h) * -6, z: z + Math.cos(h) * -6, cars, strip, t: 45, hit: false };
}
function makeHeli() {
  const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: 0x1c3a8a, roughness: .5, metalness: .4 }), dark = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: .6 });
  const cab = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8).scale(1, .8, 1.5), body); g.add(cab);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, 5), body); tail.position.set(0, .2, -3.6); g.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(.1, 1, .6), body); fin.position.set(0, .7, -6); g.add(fin);
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(9, .05, .3), dark); rotor.position.y = 1.3; g.add(rotor);
  const rotor2 = new THREE.Mesh(new THREE.BoxGeometry(.3, .05, 9), dark); rotor.add(rotor2);
  for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, 3), dark); sk.position.set(s * .9, -1.3, 0); g.add(sk); }
  // projecteur : cône lumineux vers le sol
  const cone = new THREE.Mesh(new THREE.ConeGeometry(9, 60, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  cone.position.y = -30; g.add(cone);
  g.userData.keepFar = true; scene.add(g); const p = A.pl;
  return { g, rotor, cone, x: p.x + 120, z: p.z + 120, y: (p.y || 0) + 70 };
}
function extrasTick(dt, pl) {
  // barrages : devant le joueur en voiture rapide
  blockT -= dt;
  if (WANTED.level >= 3 && pl.car && blockT <= 0 && WANTED.blocks.length < 2 && Math.abs(pl.car.speed) > 8) {
    blockT = 30; const h = pl.car.h, ax = pl.x + Math.sin(h) * 120, az = pl.z + Math.cos(h) * 120, q = A.snapToCarRoad(ax, az);
    if (Math.hypot(q.x - ax, q.z - az) < 30) { WANTED.blocks.push(makeBlock(q.x, q.z, q.h)); A.toast('Barrage de la Garde Lémanique devant toi !', true); }
  }
  for (const b of [...WANTED.blocks]) {
    b.t -= dt; const d = Math.hypot(pl.x - b.x, pl.z - b.z);
    for (const c of b.cars) { const on = Math.sin(T * 12) > 0; c.siren.mB.emissiveIntensity = on ? 3 : .2; c.siren.mR.emissiveIntensity = on ? .2 : 3; }
    if (pl.car && d < 4.2 && !b.hit) { b.hit = true; pl.car.speed *= .35; pl.car.vx *= .35; pl.car.vz *= .35; pl.car.damage = Math.min(100, pl.car.damage + 14); A.toast('Herse ! Pneus crevés', true); }
    if (b.t <= 0 || d > 320) removeBlock(b);
  }
  // hélicoptère
  if (WANTED.level >= 4 && !WANTED.heli) { WANTED.heli = makeHeli(); A.toast('Hélicoptère de la Garde Lémanique en approche', true); A.alert && A.alert('⚠ HÉLICOPTÈRE', 'La Garde Lémanique t’a repéré du ciel'); }
  if (WANTED.heli) {
    const H = WANTED.heli, tx = pl.x, tz = pl.z, dx = tx - H.x, dz = tz - H.z, d = Math.hypot(dx, dz), v = Math.min(d, 21 * dt);
    if (d > .1) { H.x += dx / d * v; H.z += dz / d * v; }
    H.y += ((groundAt(H.x, H.z) || 0) + 55 - H.y) * Math.min(1, dt); H.g.position.set(H.x, H.y, H.z); H.g.rotation.y = Math.atan2(dx, dz); H.rotor.rotation.y += dt * 30;
    H.cone.material.opacity = A.night ? .04 + A.night() * .1 : .08;
    if (WANTED.level < 4) { scene.remove(H.g); WANTED.heli = null; }
  }
}
function removeBlock(b) { for (const c of b.cars) { scene.remove(c.g); const i = CARS.indexOf(c); if (i >= 0) CARS.splice(i, 1); } scene.remove(b.strip); WANTED.blocks.splice(WANTED.blocks.indexOf(b), 1); }
function clearExtras() { for (const b of [...WANTED.blocks]) removeBlock(b); if (WANTED.heli) { scene.remove(WANTED.heli.g); WANTED.heli = null; } }
