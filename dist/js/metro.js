// Métro « m2 » : quatre stations en surface (édicules vitrés, totem lumineux, escaliers qui descendent),
// des voyageurs qui attendent, et un trajet animé sous terre. 3 CHF le ticket ; le métro sème la Garde (-1 étoile).
import { THREE, scene, rand } from './core.js';
import { S, addMoney } from './game.js';
import { PL } from './mission.js';
import { groundAt } from './world.js';
import { makeHuman, animate } from './human.js';
import { WANTED, lowerWanted } from './wanted.js';
import { findSpot } from './life.js';
import { LIEUX_DBG, flat } from './lieux.js';
import { ENV } from './env.js';
import { supState } from './powers.js';

let A = null, ready = false, ov = null, ride = null;
const stations = [], riders = [];
const st = () => { const s = supState(); if (!s.metro) s.metro = { rides: 0 }; return s.metro; };
const DEFS = [
  { id: 'flon', name: 'Lausanne-Flon', at: 'flon', dx: -6, dz: 10 },
  { id: 'stf', name: 'Saint-François', at: 'stf', dx: 10, dz: -8 },
  { id: 'rip', name: 'Riponne – M. Béjart', at: 'riponne', dx: -8, dz: 12 },
  { id: 'bes', name: 'Bessières', at: 'cath', dx: -14, dz: 18 },
];
function ctex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .6, metalness: o.m ?? 0, ...(o.e ? { emissive: o.e, emissiveIntensity: o.ei ?? .8 } : {}) });

function build(def) {
  const busy = LIEUX_DBG.busy, b = PL[def.at];
  let sp = null;
  for (let R = 0; R <= 60 && !sp; R += 6) for (let a = 0; a < 6.28 && !sp; a += .6) { const q = findSpot(b.x + def.dx + Math.cos(a) * R, b.z + def.dz + Math.sin(a) * R, 3.6, 3); if (q && flat(q, 3) && busy.every(o => Math.hypot(o.x - q.x, o.z - q.z) > (o.r || 6) + 3.6)) sp = q; }
  if (!sp) return;
  busy.push({ x: sp.x, z: sp.z, r: 4 });
  const g = new THREE.Group(); g.position.set(sp.x, sp.y, sp.z); g.rotation.y = Math.atan2(b.x - sp.x, b.z - sp.z); scene.add(g);
  const frame = std(0x2a2d33, { m: .6, r: .35 }), glass = new THREE.MeshStandardMaterial({ color: 0xbfe0ff, transparent: true, opacity: .28, roughness: .05, metalness: .3, depthWrite: false });
  const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  // trémie : sol sombre et marches qui « descendent » (illusion), garde-corps vitrés
  const hole = add(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.2), new THREE.MeshStandardMaterial({ map: ctex(32, 128, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#6a6e76'); gr.addColorStop(1, '#050608'); c.fillStyle = gr; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff22'; for (let i = 0; i < 16; i++) c.fillRect(0, i * 8, W, 2); }), roughness: .9 })), 0, .04, 0);
  hole.rotation.x = -Math.PI / 2; hole.castShadow = false;
  for (const s of [-1, 1]) { add(new THREE.Mesh(new THREE.BoxGeometry(.06, 1, 4.2), glass), s * 1.25, .55, 0); add(new THREE.Mesh(new THREE.BoxGeometry(.08, .06, 4.2), frame), s * 1.25, 1.06, 0); }
  add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 1, .06), glass), 0, .55, -2.1);
  // auvent
  add(new THREE.Mesh(new THREE.BoxGeometry(3.2, .1, 5), frame), 0, 2.7, .2);
  add(new THREE.Mesh(new THREE.BoxGeometry(3, .04, 4.8), glass), 0, 2.62, .2);
  for (const [x, z] of [[-1.45, -2.1], [1.45, -2.1], [-1.45, 2.4], [1.45, 2.4]]) add(new THREE.Mesh(new THREE.BoxGeometry(.1, 2.7, .1), frame), x, 1.35, z);
  // totem lumineux
  add(new THREE.Mesh(new THREE.BoxGeometry(.35, 3.6, .35), frame), 2.2, 1.8, 2.4);
  const logo = new THREE.MeshBasicMaterial({ map: ctex(128, 128, (c, W, H) => { c.fillStyle = '#e2001a'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = 'bold 96px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('m', W / 2, H / 2 - 6); }), toneMapped: false });
  for (const s of [-1, 1]) { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), logo), 2.2, 3.7, 2.4 + s * .01); m.scale.z = 1; m.rotation.y = s > 0 ? 0 : Math.PI; const bx = add(new THREE.Mesh(new THREE.BoxGeometry(.85, .85, .2), frame), 2.2, 3.7, 2.4); void bx; m.position.z = 2.4 + s * .11; }
  const plate = new THREE.MeshBasicMaterial({ map: ctex(512, 64, (c, W, H) => { c.fillStyle = '#1b1e24'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = 'bold 36px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(def.name, W / 2, H / 2 + 2); }), toneMapped: false });
  const pl = add(new THREE.Mesh(new THREE.PlaneGeometry(2.9, .36), plate), 0, 2.45, 2.66); void pl;
  const pl2 = add(new THREE.Mesh(new THREE.PlaneGeometry(2.9, .36), plate), 0, 2.45, -2.16); pl2.rotation.y = Math.PI;
  const light = new THREE.PointLight(0xdfefff, 0, 9, 1.6); light.position.set(0, 2.4, .2); g.add(light);
  // voyageurs
  for (let i = 0; i < 2; i++) {
    const hm = makeHuman({ skin: rand(0, 6) | 0, hair: rand(0, 6) | 0, hairCol: rand(0, 6) | 0, beard: 0, build: 1, outfit: [0, 5, 6, 8, 11, 12][rand(0, 6) | 0], shoes: 0, watch: false, chain: false, body: Math.random() < .5 ? 1 : 0, hat: 0, glasses: 0 });
    const lx = -2.2 + i * .7, lz = 2.6 + i * .5, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), x = sp.x + lx * c + lz * s, z = sp.z - lx * s + lz * c;
    hm.g.position.set(x, groundAt(x, z, sp.y + 1), z); hm.g.rotation.y = rand(0, 6.28); scene.add(hm.g); riders.push({ hm, x, z, anim: i ? 'phone' : 'idle' });
  }
  g.updateMatrixWorld(true); g.traverse(o => { o.matrixAutoUpdate = false; });
  stations.push({ ...def, g, x: sp.x, z: sp.z, y: sp.y, light, entry: { x: sp.x + Math.sin(g.rotation.y) * 2.6, z: sp.z + Math.cos(g.rotation.y) * 2.6 } });
}

// ------------------------------------------------------------------ menu et trajet
function openMenu(from) {
  if (ride) return;
  ov.classList.remove('hidden');
  const list = stations.filter(s => s !== from).map(s => { const d = Math.hypot(s.x - from.x, s.z - from.z), min = Math.max(1, Math.round(d / 120)); return `<button type="button" data-to="${s.id}"><b>${s.name}</b><span>${min} min</span></button>`; }).join('');
  ov.innerHTML = `<div class="mt-h"><span class="mt-logo">m</span><b>${from.name}</b><button type="button" class="mt-x">Fermer</button></div><div class="mt-l">${list}</div><div class="mt-f">Ticket 3 CHF · ${WANTED.level ? 'le métro va semer la Garde (−1 étoile)' : 'trajet rapide entre les quartiers'}</div>`;
  ov.querySelector('.mt-x').onclick = close;
  ov.querySelectorAll('[data-to]').forEach(b => b.onclick = () => go(from, stations.find(s => s.id === b.dataset.to)));
}
function close() { ov.classList.add('hidden'); ov.innerHTML = ''; }
function go(from, to) {
  if (S.money < 3) { A.toast('Il faut 3 CHF pour le ticket', true); return; }
  addMoney(-3, 'Ticket m2'); st().rides++;
  ov.innerHTML = `<canvas class="mt-c" width="640" height="300"></canvas>`;
  ov.classList.add('mt-full');
  ride = { from, to, t: 0, dur: 4.2 };
}
function arrive() {
  const to = ride.to; ride = null; ov.classList.remove('mt-full'); close();
  A.teleport(to.entry.x, to.entry.z);
  const lost = lowerWanted();
  A.toast('m2 · ' + to.name + (lost ? ' · la Garde a perdu ta trace (−1 étoile)' : ''));
}
function drawRide(dt) {
  const now = performance.now(); ride.t += Math.min(.1, (now - (ride.last || now)) / 1000); ride.last = now; const c = ov.querySelector('canvas'); if (!c) return; const x = c.getContext('2d'), W = 640, H = 300, t = ride.t;
  const k = Math.min(1, t / .8, (ride.dur - t) / .8); // accélère puis freine
  x.fillStyle = '#07080b'; x.fillRect(0, 0, W, H);
  // tunnel en perspective : anneaux qui défilent
  const cx = W / 2, cy = H * .46;
  for (let i = 0; i < 14; i++) { const z = ((i - t * 6 * Math.max(.15, k)) % 14 + 14) % 14 + .4, r = 520 / z; x.strokeStyle = `rgba(180,200,220,${Math.min(.5, .9 / z)})`; x.lineWidth = Math.max(1, 6 / z); x.strokeRect(cx - r * 1.3, cy - r * .9, r * 2.6, r * 1.8); if (i % 3 === 0) { x.fillStyle = `rgba(255,220,150,${Math.min(.9, 2 / z)})`; x.fillRect(cx + r * 1.2, cy - r * .5, Math.max(2, 18 / z), Math.max(2, 6 / z)); } }
  // rails
  x.strokeStyle = '#3a3d44'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 6, cy + 10); x.lineTo(cx - 230, H); x.moveTo(cx + 6, cy + 10); x.lineTo(cx + 230, H); x.stroke();
  // cadre de la cabine (vitre avant)
  x.fillStyle = '#1b1e24'; x.fillRect(0, 0, W, 34); x.fillRect(0, H - 60, W, 60); x.fillRect(0, 0, 40, H); x.fillRect(W - 40, 0, 40, H);
  x.fillStyle = '#e2001a'; x.fillRect(52, 8, 22, 20); x.fillStyle = '#fff'; x.font = 'bold 17px sans-serif'; x.textAlign = 'left'; x.fillText('m', 57, 24);
  x.fillStyle = '#ffd36a'; x.font = 'bold 16px sans-serif'; x.fillText(t < ride.dur - 1.4 ? 'Prochain arrêt : ' + ride.to.name : 'Arrêt : ' + ride.to.name + ' · descendez à droite', 84, 24);
  x.fillStyle = '#9aa7b0'; x.font = '13px sans-serif'; x.fillText('Départ ' + ride.from.name + ' · métro automatique, sans conducteur', 56, H - 28);
  const p = Math.min(1, t / ride.dur); x.fillStyle = '#ffffff22'; x.fillRect(56, H - 18, W - 112, 5); x.fillStyle = '#e2001a'; x.fillRect(56, H - 18, (W - 112) * p, 5);
  if (t < .5 || t > ride.dur - .5) { x.fillStyle = `rgba(0,0,0,${t < .5 ? 1 - t / .5 : (t - ride.dur + .5) / .5})`; x.fillRect(0, 0, W, H); }
  if (t >= ride.dur) arrive();
}

export function initMetro(api) {
  A = api; st();
  ov = document.createElement('div'); ov.id = 'metro'; ov.className = 'hidden'; document.body.appendChild(ov);
  ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'click'].forEach(ev => ov.addEventListener(ev, e => e.stopPropagation()));
  addEventListener('keydown', e => { if (ov.classList.contains('hidden')) return; e.stopPropagation(); if (e.code === 'Escape' && !ride) close(); }, true);
  for (const d of DEFS) { try { build(d); } catch (e) { console.warn('métro', d.id, e); } }
  ready = true;
}
export function metroTick(dt) {
  if (!ready || !A) return;
  if (ride) { drawRide(dt); return; }
  const p = A.pl, inside = A.inside(), h = ENV.hour, dark = h > 18.5 || h < 7;
  for (const s of stations) if (Math.hypot(p.x - s.x, p.z - s.z) < 140) s.light.intensity = dark ? 6 : 0;
  for (const r of riders) { const d = Math.hypot(p.x - r.x, p.z - r.z), v = d < 70 && !inside; r.hm.g.visible = v; if (v && d < 45) animate(r.hm, r.anim, dt); }
  if (p.car || p.fly || p.y >= 300 || inside || A.busyUI() || !ov.classList.contains('hidden')) return;
  for (const s of stations) if (Math.hypot(p.x - s.x, p.z - s.z) < 2.8) { A.prompt('<b>E</b> Prendre le métro m2 · ' + s.name, () => openMenu(s)); return; }
}
export function metroMini(dot) { for (const s of stations) dot(s.x, s.z, '#e2001a', 3.4); }
export function metroPanel() { return `<h4 class="emp-sub">Métro m2</h4><p style="color:var(--muted);margin:2px 0 6px">Stations : ${stations.map(s => s.name).join(' · ')} (points rouges sur la carte). Trajets effectués : ${st().rides}.</p>`; }
export const metroBusy = () => !!ride;
export const METRO_DBG = { stations, openMenu, go, get ride() { return ride; } };
