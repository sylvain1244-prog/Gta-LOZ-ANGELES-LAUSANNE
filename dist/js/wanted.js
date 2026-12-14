// WantedSystem : recherche arcade à 5 niveaux, patrouilles de la « Garde Lémanique » (police entièrement fictive).
// Monte avec le tir, les PNJ touchés, les véhicules volés ou percutés ; redescend quand on reste hors de vue.
import { THREE, scene, clamp } from './core.js';
import { spawnCar, driveCar, CARS } from './vehicle.js';
import { S } from './game.js';

let A = null;
export const WANTED = { level: 0, heat: 0, lose: 0, cars: [], seen: 0, arrest: 0 };
// V10 : l'interpellation n'est plus un contact. Il faut rester immobile (ou coincé en voiture) près d'une patrouille pendant ARREST_T s.
const ARREST_T = 4.5;
let lastX = null, lastZ = null;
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
export function clearWanted() { WANTED.level = 0; WANTED.lose = 0; WANTED.arrest = 0; syncCars(); render(); }

function makePatrol(q) {
  const c = spawnCar('g3_police', q.x, q.z, q.h, { color: 0xe8e8ea }); c.npc = true; c.police = true; c.lights = true; // v64 : voiture de police Grab3D
  const bar = new THREE.Group();
  const mB = new THREE.MeshStandardMaterial({ color: 0x1f4cff, emissive: 0x2a5aff, emissiveIntensity: 2 }), mR = new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff2030, emissiveIntensity: 2 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .26), mB), b2 = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .26), mR);
  b1.position.x = -.28; b2.position.x = .28; bar.add(b1, b2); bar.position.y = 1.62; bar.scale.set(.8, .6, .8); if (c.M.grab3d) bar.position.y = 1.66; c.g.add(bar);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.76, .12, 2.6), new THREE.MeshStandardMaterial({ color: 0x1c3a8a })); stripe.position.y = .78; if (!c.M.grab3d) c.g.add(stripe); // le modèle Grab3D a déjà sa livrée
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

let T = 0;
const loseNeed = () => 5 + WANTED.level * 2.5;
export function updateWanted(dt) {
  if (!A) return; T += dt;
  const pl = A.pl;
  // vitesse du joueur (à pied ou en voiture), mesurée d'une image à l'autre
  const sp = lastX === null || dt <= 0 ? 0 : Math.hypot(pl.x - lastX, pl.z - lastZ) / dt; lastX = pl.x; lastZ = pl.z;
  if (!WANTED.level) { WANTED.arrest = 0; return; }
  let near = 1e9;
  const prot = A.protection ? A.protection() : 0;
  for (const c of WANTED.cars) {
    const dx = pl.x - c.x, dz = pl.z - c.z, d = Math.hypot(dx, dz); near = Math.min(near, d);
    let dh = Math.atan2(dx, dz) - c.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const boost = 1 + WANTED.level * .05;
    // à pied : la patrouille freine avant d'arriver sur le joueur (elle ne l'écrase plus) ; en voiture : poursuite
    const thr = pl.car ? (d > 9 ? Math.min(1, .7 * boost) : .2) : (d > 16 ? Math.min(1, .65 * boost) : d > 9 ? .15 : (c.speed > .5 ? -.8 : 0));
    driveCar(c, { thr, steer: clamp(-dh * 2, -1, 1), hand: false }, dt);
    const on = Math.sin(T * 12) > 0; c.siren.mB.emissiveIntensity = on ? 3 : .2; c.siren.mR.emissiveIntensity = on ? .2 : 3;
    // choc en voiture : dégâts légers, jamais mortels
    if (pl.car && d < 5 && Math.abs(pl.car.speed - c.speed) > 6 && S.hp > 20) S.hp = Math.max(20, S.hp - 5 * dt * (1 - prot));
    // patrouille bloquée trop loin : on la replace sur la route
    if (d > 220) { const a = Math.random() * 6.28, q = A.snapToCarRoad(pl.x + Math.sin(a) * 80, pl.z + Math.cos(a) * 80); c.x = q.x; c.z = q.z; c.h = q.h; c.speed = 0; }
  }
  // interpellation : patrouille à moins de 7 m ET joueur arrêté (à pied < 1,6 m/s, en voiture coincé < 1,5 m/s)
  const stuck = near < 7 && !(A.airborne && A.airborne()) && (pl.car ? Math.abs(pl.car.speed) < 1.5 : sp < 1.6);
  WANTED.arrest = stuck ? WANTED.arrest + dt * (1 - prot * .5) : Math.max(0, WANTED.arrest - dt * 2);
  if (WANTED.arrest >= ARREST_T) { WANTED.arrest = 0; A.busted('arrest'); return; }
  // hors de vue : plus de 100 m de toute patrouille ; le brouilleur et la discrétion accélèrent la perte
  const need = loseNeed(), rate = A.loseRate ? A.loseRate() : 1;
  if (near > 100) WANTED.lose += dt * rate; else WANTED.lose = Math.max(0, WANTED.lose - dt * 1.5);
  if (WANTED.lose >= need) { WANTED.level--; WANTED.lose = 0; A.toast(WANTED.level ? 'Recherche réduite · niveau ' + WANTED.level : 'Recherche abandonnée'); syncCars(); }
  // santé à zéro : K.-O. (hôpital), pas une arrestation
  if (S.hp <= 0) A.busted('ko');
  render();
}
