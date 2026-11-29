// WantedSystem : recherche arcade à 5 niveaux, patrouilles de la « Garde Lémanique » (police entièrement fictive).
// Monte avec le tir, les PNJ touchés, les véhicules volés ou percutés ; redescend quand on reste hors de vue.
import { THREE, scene, clamp } from './core.js';
import { spawnCar, driveCar, CARS } from './vehicle.js';
import { S } from './game.js';

let A = null;
export const WANTED = { level: 0, heat: 0, lose: 0, cars: [], seen: 0 };
export const POLICE_NAME = 'Garde Lémanique';

export function initWanted(api) { A = api; }
export function addWanted(n, why) {
  const before = WANTED.level;
  WANTED.level = clamp(Math.max(WANTED.level, n), 0, 5); WANTED.lose = 0; WANTED.seen = 4;
  if (WANTED.level > before) { A.toast('Recherche niveau ' + WANTED.level + (why ? ' · ' + why : ''), true); syncCars(); }
  render();
}
export function bumpWanted(why) { addWanted(Math.min(5, WANTED.level + 1), why); }
export function lowerWanted() { if (!WANTED.level) return false; WANTED.level--; WANTED.lose = 0; syncCars(); render(); return true; }
export function clearWanted() { WANTED.level = 0; WANTED.lose = 0; syncCars(); render(); }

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
  const need = 6 + WANTED.level * 3;
  e.innerHTML = '<small>Recherche</small><b>' + '★'.repeat(WANTED.level) + '</b><i>' + '☆'.repeat(5 - WANTED.level) + '</i>' + (WANTED.lose > 0 ? '<em>' + Math.ceil(need - WANTED.lose) + ' s</em>' : '');
}

let T = 0;
export function updateWanted(dt) {
  if (!A) return; T += dt;
  const pl = A.pl; if (!WANTED.level) return;
  let near = 1e9;
  const prot = A.protection ? A.protection() : 0;
  for (const c of WANTED.cars) {
    const dx = pl.x - c.x, dz = pl.z - c.z, d = Math.hypot(dx, dz); near = Math.min(near, d);
    let dh = Math.atan2(dx, dz) - c.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const boost = 1 + WANTED.level * .05;
    driveCar(c, { thr: d > 9 ? Math.min(1, .7 * boost) : .2, steer: clamp(-dh * 2, -1, 1), hand: false }, dt);
    const on = Math.sin(T * 12) > 0; c.siren.mB.emissiveIntensity = on ? 3 : .2; c.siren.mR.emissiveIntensity = on ? .2 : 3;
    // contact : la patrouille percute ou interpelle
    if (d < 5 && ((pl.car && Math.abs(pl.car.speed - c.speed) > 4) || !pl.car)) S.hp = Math.max(0, S.hp - (pl.car ? 7 : 10) * dt * (1 - prot));
    // patrouille bloquée trop loin : on la replace sur la route
    if (d > 220) { const a = Math.random() * 6.28, q = A.snapToCarRoad(pl.x + Math.sin(a) * 80, pl.z + Math.cos(a) * 80); c.x = q.x; c.z = q.z; c.h = q.h; c.speed = 0; }
  }
  // hors de vue : plus de 110 m de toute patrouille ; le brouilleur et la discrétion accélèrent la perte
  const need = 6 + WANTED.level * 3, rate = A.loseRate ? A.loseRate() : 1;
  if (near > 110) WANTED.lose += dt * rate; else WANTED.lose = Math.max(0, WANTED.lose - dt * 2);
  if (WANTED.lose >= need) { WANTED.level--; WANTED.lose = 0; A.toast(WANTED.level ? 'Recherche réduite · niveau ' + WANTED.level : 'Recherche abandonnée'); syncCars(); }
  // interpellation : santé à zéro pendant une recherche
  if (S.hp <= 0) A.busted();
  render();
}
