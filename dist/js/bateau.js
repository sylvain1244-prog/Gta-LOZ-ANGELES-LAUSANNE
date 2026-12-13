// Vedette pilotable (12 déc. 2026, campagne « Les Deux Serments », chapitre IV).
// Avant ce module, aucun bateau du jeu ne se pilotait (catalogue, décor et traversée en passager seulement).
// La vedette flotte sur l'eau des villes de la Riviera (et d'Ouchy) : hAt < 0,25 = lac. Joystick ou ZQSD : avancer et barrer.
// ACTION (E) près d'un quai : accoster, Kaito descend sur la terre ferme la plus proche.
import { THREE, scene, clamp, lerp } from './core.js';
import { trCur, dryIn } from './trains.js';

let A = null, boat = null;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function model() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: .45 }), red = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: .5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d2a36, roughness: .3, metalness: .2 }), glass = new THREE.MeshStandardMaterial({ color: 0x3a5a70, roughness: .1, metalness: .5, transparent: true, opacity: .7 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.3, .7, 6.4), white); hull.position.y = .25; g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.8, 4, 1), white); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, .45); bow.position.set(0, .25, 4); g.add(bow);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.34, .16, 6.42), red); stripe.position.y = .38; g.add(stripe);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, .9, 1.6), white); cab.position.set(0, 1.05, .2); g.add(cab);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, .5, .05), glass); win.position.set(0, 1.2, 1.02); win.rotation.x = -.3; g.add(win);
  const motor = new THREE.Mesh(new THREE.BoxGeometry(.5, .8, .5), dark); motor.position.set(0, .4, -3.35); g.add(motor);
  const light = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0x4aa8ff, toneMapped: false })); light.position.set(0, 1.6, .2); g.add(light);
  g.userData.light = light; return g;
}
const water = (c, x, z) => !!c && c.hAt && (c.hAt(x, z) ?? -1) < .25 && !dryIn(c, x, z);
export function initBateau(api) { A = api; }
// x, z : point d'eau de départ ; h : cap (0 = +z)
export function bateauStart(x, z, h = 0) {
  const c = trCur(); if (!A || boat || !c || !water(c, x, z)) return false;
  const p = A.pl; if (p.car && A.exitCar) A.exitCar(); if (p.fly) p.fly = false;
  const m = model(); scene.add(m);
  boat = { m, x, z, h, v: 0, y: c.Y + .1, t: 0, c };
  if (p.hm) p.hm.g.visible = true;
  A.setYaw && A.setYaw(h + Math.PI);
  return true;
}
export function bateauStop(dock = true) {
  if (!boat) return false; const b = boat, p = A.pl, c = trCur();
  let land = null;
  if (dock && c) { for (let r = 2; r < 16 && !land; r += 1) for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, X = b.x + Math.cos(a) * r, Z = b.z + Math.sin(a) * r; if (c.floor(X, Z) != null && dryIn(c, X, Z)) { land = { x: X, z: Z }; break; } } if (!land) { A.toast('Trop loin d’un quai pour accoster', true); return false; } }
  scene.remove(b.m); boat = null;
  if (land) { p.x = land.x; p.z = land.z; p.y = (c.floor(land.x, land.z) ?? c.Y) + .3; p.vy = 0; p.ground = false; A.toast('⚓ Vedette amarrée'); }
  if (p.hm) { p.hm.g.visible = true; p.hm.g.rotation.set(0, p.hm.g.rotation.y, 0); }
  return true;
}
export const bateauActive = () => !!boat;
export const bateauCamDist = () => boat ? 5 + Math.abs(boat.v) * .08 : 0;
// appelé par updatePlayer : renvoie true si la vedette pilote le joueur
export function bateauDrive(dt, mx, my, inp) {
  if (!boat) return false;
  const b = boat, p = A.pl, c = trCur();
  if (!c || c !== b.c || A.inside()) { scene.remove(b.m); boat = null; return false; }
  if (inp.act) { bateauStop(true); return true; }
  b.t += dt;
  const target = clamp(my, -.4, 1) * (inp.turbo ? 24 : 16);
  b.v = lerp(b.v, target, Math.min(1, dt * (target ? .9 : .6)));
  b.h = wrap(b.h - clamp(mx, -1, 1) * dt * (.4 + Math.min(1, Math.abs(b.v) / 8)) * Math.sign(b.v || 1));
  const nx = b.x + Math.sin(b.h) * b.v * dt, nz = b.z + Math.cos(b.h) * b.v * dt;
  if (water(c, nx, nz) && water(c, nx + Math.sin(b.h) * 3, nz + Math.cos(b.h) * 3)) { b.x = nx; b.z = nz; }
  else { b.v *= -.25; if (Math.abs(b.v) > 2) A.shake && A.shake(.2); }
  const bob = Math.sin(b.t * 1.6) * .08, roll = Math.sin(b.t * 1.1) * .03 - clamp(mx, -1, 1) * Math.min(.12, Math.abs(b.v) * .008);
  b.m.position.set(b.x, b.y + bob, b.z); b.m.rotation.set(-Math.min(.08, b.v * .004), b.h, roll, 'YXZ');
  b.m.userData.light.material.color.setHex(Math.sin(b.t * 6) > 0 ? 0x4aa8ff : 0x10203a);
  // Kaito à la barre
  const sx = Math.sin(b.h), sz = Math.cos(b.h);
  p.x = b.x - sx * .9; p.z = b.z - sz * .9; p.y = b.y + .55 + bob; p.vy = 0; p.ground = true; p.footSpeed = 0;
  if (p.hm) { p.hm.g.position.set(p.x, p.y, p.z); p.hm.g.rotation.y = b.h; }
  if (Math.abs(b.v) > 3 && Math.random() < .5) { /* sillage léger, sans particules coûteuses */ }
  const near = (() => { for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; if (c.floor(b.x + Math.cos(a) * 6, b.z + Math.sin(a) * 6) != null && dryIn(c, b.x + Math.cos(a) * 6, b.z + Math.sin(a) * 6)) return true; } return false; })();
  if (near && A.hint) A.hint('<b>E</b> Accoster');
  return true;
}
export const BATEAU = { start: bateauStart, stop: bateauStop, active: bateauActive, pos: () => boat ? { x: boat.x, z: boat.z } : { x: 0, z: 0 }, get boat() { return boat; } };
