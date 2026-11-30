// V20 : alertes animées. Bandeau « WARNING » quand un groupe armé fonce sur toi (jusqu'à 200 m),
// flèche rouge sur le bord de l'écran quand on te tire dessus, et annonces d'événements (raids, attaques de ruelles).
import { HOSTILES } from './weapons.js';
import { GANGS } from './gangs.js';

let A = null, el = null, dirEl = null, arrowEl = null;
const queue = []; let showT = 0, scanT = 0, shotBannerT = 0, dirT = 0, dirX = 0, dirZ = 0, trackX = 0, trackZ = 0, trackT = 0;
const NAMES = { story: 'Des hommes armés', rob: 'Les vigiles de la banque', raid: 'Une bande rivale', me: null };
const groupName = g => GANGS[g] ? 'Le clan ' + GANGS[g].name : NAMES[g] || 'Des hommes armés';
const CARD = ['au nord', 'au nord-est', 'à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest'];
// repère : le nord de la carte est −z
const cardinal = (dx, dz) => CARD[Math.round(((Math.atan2(dx, -dz) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];

export function initAlerts(api) {
  A = api;
  el = document.createElement('div'); el.id = 'alertbar'; el.innerHTML = '<div class="ab-stripe"></div><div class="ab-body"><b class="ab-t"></b><span class="ab-s"></span></div><div class="ab-stripe"></div>';
  document.body.appendChild(el);
  dirEl = document.createElement('div'); dirEl.id = 'dmgdir'; document.body.appendChild(dirEl);
  arrowEl = document.createElement('div'); arrowEl.id = 'threatdir'; arrowEl.innerHTML = '<i></i>'; document.body.appendChild(arrowEl);
}
// title : gros titre ; sub : détail ; kind : 'warn' (rouge), 'info' (or)
export function alertBanner(title, sub, kind = 'warn', dur = 4.2) {
  if (!el) return;
  if (queue.some(q => q.sub === sub)) return;
  queue.push({ title, sub, kind, dur });
  if (showT <= 0) nextBanner();
}
function nextBanner() {
  const q = queue.shift(); if (!q) { el.classList.remove('on'); return; }
  el.className = 'on ' + q.kind; el.querySelector('.ab-t').textContent = q.title; el.querySelector('.ab-s').textContent = q.sub;
  void el.offsetWidth; el.classList.add('anim'); showT = q.dur;
  if (navigator.vibrate && q.kind === 'warn') try { navigator.vibrate([60, 60, 60]); } catch (e) {}
}
// appelé par weapons.js quand un ennemi tire sur le joueur
export function shotAt(x, z) {
  dirX = x; dirZ = z; dirT = 1.2;
  if (shotBannerT <= 0) { shotBannerT = 9; const p = A.pl; alertBanner('⚠ ON TE TIRE DESSUS', 'Tireur ' + cardinal(x - p.x, z - p.z) + ' · ' + Math.round(Math.hypot(x - p.x, z - p.z)) + ' m · mets-toi à couvert', 'warn', 3); }
}
function screenAngle(x, z, yaw) {
  const p = A.pl, dx = x - p.x, dz = z - p.z, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  return Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
}
export function alertsTick(dt, yaw) {
  if (!A || !el) return;
  if (showT > 0) { showT -= dt; if (showT <= 0) { el.classList.remove('anim'); nextBanner(); } }
  shotBannerT -= dt;
  // flèche de tir
  if (dirT > 0) { dirT -= dt; dirEl.style.opacity = Math.min(1, dirT * 1.5); dirEl.style.transform = 'translate(-50%,-50%) rotate(' + screenAngle(dirX, dirZ, yaw) + 'rad)'; } else dirEl.style.opacity = 0;
  // groupes qui arrivent
  scanT -= dt;
  if (scanT <= 0) {
    scanT = .5; const p = A.pl, groups = new Map();
    for (const h of HOSTILES) {
      if (h.dead || !h.alert) continue;
      const d = Math.hypot(h.x - p.x, h.z - p.z); if (d > 200) continue;
      const g = h.gang || 'story'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push({ h, d });
    }
    let near = null;
    for (const [g, L] of groups) {
      const fresh = L.filter(o => !o.h.warned); L.forEach(o => { if (!near || o.d < near.d) near = o; });
      if (!fresh.length || fresh.every(o => o.d < 25)) { fresh.forEach(o => { o.h.warned = true; }); continue; }
      fresh.forEach(o => { o.h.warned = true; });
      const c = fresh.reduce((a, o) => ({ x: a.x + o.h.x / fresh.length, z: a.z + o.h.z / fresh.length, d: Math.min(a.d, o.d) }), { x: 0, z: 0, d: 1e9 });
      alertBanner('⚠ WARNING', groupName(g) + (fresh.length > 1 ? ' arrive · ' + fresh.length + ' hommes' : ' arrive') + ' · ' + Math.round(c.d) + ' m ' + cardinal(c.x - p.x, c.z - p.z));
    }
    if (near && near.d > 8) { trackX = near.h.x; trackZ = near.h.z; trackT = 1; } else trackT = 0;
  }
  // flèche de menace (ennemi alerté le plus proche, hors de vue)
  if (trackT > 0 && !A.inside()) { const a = screenAngle(trackX, trackZ, yaw); arrowEl.style.opacity = Math.abs(a) > .6 ? .9 : .35; arrowEl.style.transform = 'translate(-50%,-50%) rotate(' + a + 'rad)'; } else arrowEl.style.opacity = 0;
}
export const ALERTS = { banner: alertBanner, shotAt, get queue() { return queue; } };
