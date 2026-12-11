// v57 « Survol des villes » : l'avion vole au-dessus de la vraie ville où l'on se trouve (Lausanne, Ouchy, Vevey,
// Montreux, Villeneuve), et pas seulement dans le petit monde de l'aéro-club.
// • Avions de passage : trois appareils tournent haut dans le ciel de chaque ville (de la vie dans le ciel).
// • Vol panoramique : téléphone → app « Avion » → l'appareil apparaît au-dessus de Kaito et il prend les commandes.
//   Joystick gauche/droite = virer, haut/bas = monter/descendre (ou Saut / Accroupi), Sprint = plein gaz, Action (E) = atterrir.
import { THREE, scene } from './core.js';
import { buildAircraft, AIRCRAFT } from './aviation-models.js';
import { groundAt, solidAt, W } from './world.js';
import { trCur } from './trains.js';

let A = null, flight = null, passing = [], passScene = '?';
const models = new Map();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const PLANES57 = { get flight() { return flight; }, get passing() { return passing; } };
export const SURVOL_TYPES = [
  { id: 'school', name: 'Écolier 40', speed: 34, turbo: 52 },
  { id: 'vision', name: 'Halo V', speed: 46, turbo: 72 },
  { id: 'jet', name: 'Toledo Citation', speed: 55, turbo: 85 },
];
function model(id) {
  const m = buildAircraft(THREE, id); m.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = true; } });
  return m;
}
const base = () => { const sc = trCur(); return sc ? { x: sc.spawn?.x ?? 0, z: sc.spawn?.z ?? 0, y: sc.Y ?? 0, id: sc.id } : { x: 0, z: 0, y: 0, id: 'lausanne' }; };
const ground = (x, z, py) => groundAt(x, z, py);

export function initSurvol(api) { A = api; }

// ---------------------------------------------------------------- avions de passage
function setupPassing() {
  const b = base(); passScene = b.id;
  for (const p of passing) scene.remove(p.m);
  passing = SURVOL_TYPES.map((t, i) => {
    const m = model(t.id); m.scale.setScalar(1.15); scene.add(m);
    return { m, cx: b.x + (i - 1) * 60, cz: b.z + (i - 1) * 40, y: b.y + 150 + i * 28 + (b.id === 'lausanne' ? 90 : 20), r: 210 + i * 70, a: i * 2.1, w: (i % 2 ? -1 : 1) * (.05 + i * .012) };
  });
}
function tickPassing(dt) {
  const b = base(); if (b.id !== passScene || !passing.length) setupPassing();
  const hide = A.inside();
  for (const p of passing) {
    p.a += p.w * dt; const x = p.cx + Math.cos(p.a) * p.r, z = p.cz + Math.sin(p.a) * p.r;
    const dir = p.w > 0 ? 1 : -1, hx = -Math.sin(p.a) * dir, hz = Math.cos(p.a) * dir;
    p.m.position.set(x, p.y + Math.sin(p.a * 3) * 4, z); p.m.rotation.set(0, Math.atan2(hx, hz) - Math.PI, .28 * dir, 'YXZ'); // les modèles regardent vers -z
    p.m.visible = !hide;
    for (const pr of p.m.userData.props || []) pr.rotation.z += dt * 40;
  }
}

// ---------------------------------------------------------------- vol panoramique piloté
export function survolStart(id = 'school') {
  if (!A || flight) return false;
  const p = A.pl; if (A.inside()) { A.toast('Sors d’abord du bâtiment', true); return false; }
  if (p.car && A.exitCar) A.exitCar();
  const t = SURVOL_TYPES.find(q => q.id === id) || SURVOL_TYPES[0];
  const m = model(t.id); scene.add(m);
  const g = ground(p.x, p.z, p.y + 1);
  flight = { t, m, x: p.x, z: p.z, y: Math.max(p.y, g) + 45, h: A.yaw() + Math.PI, bank: 0, pitch: 0, v: t.speed, vy: 0, time: 0 };
  p.fly = false; p.vy = 0; if (p.hm) p.hm.g.visible = false;
  A.toast('✈ ' + t.name + ' · Survol de ' + (trCur()?.name || 'Lausanne') + ' · Action (E) pour atterrir');
  return true;
}
export function survolStop(msg = true) {
  if (!flight) return; const p = A.pl, f = flight;
  scene.remove(f.m); f.m.traverse(o => { if (o.isMesh) { o.geometry.dispose(); } });
  // atterrissage : on repose Kaito au sol sous l'avion, sur un endroit où l'on peut marcher
  let q = { x: f.x, z: f.z };
  try { const s = A.snapToWalk(f.x, f.z); if (s && Math.hypot(s.x - f.x, s.z - f.z) < 60) q = s; } catch (e) { }
  p.x = q.x; p.z = q.z; p.y = ground(q.x, q.z, f.y) + .2; p.vy = 0; p.fly = false; p.ground = false;
  if (p.hm) { p.hm.g.visible = true; p.hm.g.rotation.set(0, p.hm.g.rotation.y, 0); }
  flight = null; if (msg) A.toast('Atterrissage réussi');
}
export const survolActive = () => !!flight;
export const survolCamDist = () => flight ? 9 + flight.t.speed * .04 : 0;

// appelé par updatePlayer avant le vol du héros : renvoie true si l'avion pilote
export function survolFly(dt, mx, my, inp) {
  if (!flight) return false;
  const f = flight, p = A.pl, t = f.t;
  if (A.inside()) { survolStop(false); return false; }
  if (inp.act) { survolStop(); return true; }
  f.time += dt;
  const target = inp.turbo ? t.turbo : t.speed;
  f.v = lerp(f.v, target, Math.min(1, dt * .8));
  const turn = clamp(-mx, -1, 1);
  f.h = wrap(f.h + turn * dt * (1.15 - f.v / 160));
  f.bank = lerp(f.bank, turn * .55, Math.min(1, dt * 3));
  const climb = clamp(my + (inp.up ? 1 : 0) - (inp.down ? 1 : 0), -1, 1);
  f.vy = lerp(f.vy, climb * 16, Math.min(1, dt * 2));
  f.pitch = lerp(f.pitch, clamp(f.vy / 40, -.35, .35), Math.min(1, dt * 3));
  let nx = f.x + Math.sin(f.h) * f.v * dt, nz = f.z + Math.cos(f.h) * f.v * dt, ny = f.y + f.vy * dt;
  // limites de la ville : demi-tour doux au bord de la carte
  const b = base(), R = b.id === 'lausanne' ? Math.min(W.ring - 40, 360) : 420, dx = nx - b.x, dz = nz - b.z, d = Math.hypot(dx, dz);
  if (d > R) { const back = Math.atan2(-dx, -dz); f.h = wrap(f.h + clamp(wrap(back - f.h), -1, 1) * dt * 1.6); if (d > R + 40) { nx = b.x + dx / d * (R + 40); nz = b.z + dz / d * (R + 40); } }
  // relief et immeubles : l'avion remonte tout seul au lieu de s'écraser
  const g = ground(nx, nz, ny + 2);
  if (ny < g + 8) { ny = lerp(ny, g + 8, Math.min(1, dt * 4)); if (f.vy < 0) f.vy = 0; }
  if (solidAt(nx, nz, ny) || solidAt(nx, nz, ny - 2)) { ny += 14 * dt + 1; f.v *= .97; }
  ny = Math.min(ny, b.y + (b.id === 'lausanne' ? 420 : 340));
  f.x = nx; f.z = nz; f.y = ny;
  // le joueur suit l'avion (caméra, mini-carte, sauvegarde de position)
  p.x = f.x; p.z = f.z; p.y = f.y; p.vy = 0; p.ground = false; p.footSpeed = 0;
  if (p.hm) p.hm.g.visible = false;
  A.setYaw?.(f.h + Math.PI);
  f.m.position.set(f.x, f.y - 1.2, f.z); f.m.rotation.set(f.pitch, f.h - Math.PI, f.bank, 'YXZ'); // les modèles regardent vers -z
  for (const pr of f.m.userData.props || []) pr.rotation.z += dt * 60;
  return true;
}

export function survolTick(dt) { if (!A) return; try { tickPassing(dt); } catch (e) { } }
export const survolTypes = () => SURVOL_TYPES.map(t => ({ ...t, label: AIRCRAFT.find(a => a.id === t.id)?.name || t.name }));

window.__SURVOL = { start: survolStart, stop: survolStop, active: survolActive, types: survolTypes };
