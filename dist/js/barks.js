// BarkSystem : répliques d'ambiance des PNJ (content.js) selon le lieu, l'heure, la météo, le rang et le véhicule du joueur.
// La bulle s'affiche au-dessus du PNJ qui parle, jamais sur le personnage du joueur.
import { THREE, scene, camera, pick } from './core.js';
import { W, edgePoint } from './world.js';
import { makeHuman } from './human.js';
import { PEDS } from './npc.js';
import { ENV } from './env.js';
import { S } from './game.js';
import { BARKS } from './content.js';
import { PL } from './mission.js';

const bubble = document.getElementById('bark');
let cool = 4, cur = null, life = 0;
const v = new THREE.Vector3();

// quelques membres de factions postés sur leur territoire de la zone pilote
export function spawnFactionPeds() {
  const posts = [
    ['f_bl', PL.cath, { outfit: 0, build: 2, beard: 1, hairCol: 0 }], ['f_bl', PL.riponne, { outfit: 0, build: 1, beard: 0, hairCol: 1 }],
    ['f_nc', PL.flon, { outfit: 2, build: 1, beard: 0, hairCol: 0, chain: true }], ['f_nc', PL.flon, { outfit: 4, build: 0, beard: 1, hairCol: 0, chain: true }],
  ];
  for (const [role, at, look] of posts) {
    let best = null, bd = 1e9;
    for (const e of W.walkGraph.edges) for (let t = 0; t <= e.len; t += 4) { const q = edgePoint(e, t), d = Math.hypot(q.x - at.x - 10, q.z - at.z - 6); if (d < bd && !PEDS.some(p => p.post && Math.hypot(p.x - q.x, p.z - q.z) < 3)) { bd = d; best = { e, t, q }; } }
    if (!best) continue;
    const hm = makeHuman({ skin: Math.random() * 6 | 0, hair: Math.random() * 4 | 0, shoes: 0, watch: true, chain: false, ...look });
    scene.add(hm.g);
    const p = { hm, role: { id: role, stand: true }, e: best.e, t: best.t, dir: 1, speed: 0, side: .3, wait: 0, state: 'stand', x: best.q.x, z: best.q.z, y: best.q.y, h: 0, post: true };
    PEDS.push(p);
  }
}

function near(key, x, z) {
  if (key === 'bessieres') { const b = W.bridges.find(b => b.name === 'Pont Bessières'); return b && Math.hypot(x - (b.A[0] + b.B[0]) / 2, z - (b.A[1] + b.B[1]) / 2) < 130; }
  const p = PL[key]; return p && Math.hypot(x - p.x, z - p.z) < 110;
}
function fits(b, p, pl) {
  const w = b.when, h = ENV.hour;
  if (!b.who.includes(p.role.id)) return false;
  if (w.district) return false; // quartier hors zone pilote
  // mode Super : répliques réservées au justicier / vilain en cape
  const on = !!(S.sup && S.sup.on);
  if (w.sup !== undefined && w.sup !== on) return false;
  if (w.align && !(on && S.sup.align === w.align)) return false;
  if (w.hours && !(h >= w.hours[0] && h < w.hours[1])) return false;
  if (w.night !== undefined && w.night !== (h >= 20 || h < 5)) return false;
  if (w.weather && !w.weather.includes(ENV.weather)) return false;
  if (w.rankMax !== undefined && S.rank > w.rankMax) return false;
  if (w.rankMin !== undefined && S.rank < w.rankMin) return false;
  if (w.near && !near(w.near, p.x, p.z)) return false;
  if (w.luxuryCar && !(pl.car && pl.car.kind === 'valmont' && Math.abs(pl.car.speed) < 9)) return false;
  return true;
}

export function updateBarks(dt, pl, busy) {
  life -= dt; cool -= dt;
  if (cur && (life <= 0 || busy)) { cur = null; bubble.classList.add('hidden'); }
  if (cur) { place(cur.p); return; }
  if (busy || cool > 0) return;
  // le PNJ visible le plus proche, entre 2,5 et 9 m
  let best = null, bd = 9;
  for (const p of PEDS) { if (!p.hm.g.visible || (p.barkT || 0) > performance.now()) continue; const d = Math.hypot(p.x - pl.x, p.z - pl.z); if (d > 2.5 && d < bd) { bd = d; best = p; } }
  if (!best) return;
  cool = 2.5;
  const opts = BARKS.filter(b => fits(b, best, pl)); if (!opts.length) return;
  const top = Math.max(...opts.map(b => b.prio || 1)), pool = opts.filter(b => (b.prio || 1) === top);
  const b = pick(pool);
  best.barkT = performance.now() + 60000; cool = 9; life = 4.5; cur = { p: best, b };
  bubble.textContent = b.text; bubble.classList.remove('hidden'); place(best);
}
function place(p) {
  v.set(p.x, p.y + 2.25, p.z).project(camera);
  if (v.z > 1) { bubble.style.opacity = 0; return; }
  bubble.style.opacity = 1;
  bubble.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; bubble.style.top = ((1 - v.y) / 2 * innerHeight) + 'px';
}
