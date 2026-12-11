// v53 « Se mettre à couvert » : accroupi derrière un rebord, un muret, une voiture ou l'angle d'un mur,
// les balles des ennemis passent au-dessus. Module à part : rien de l'existant n'est retiré.
// - Couverture passive : accroupi (C / bouton ACCROUPI) avec un obstacle entre toi et le tireur, tu es presque intouchable.
//   Debout derrière un obstacle bas, tu restes à moitié exposé. Sans obstacle du côté du tireur (il te contourne) : aucune protection.
// - Bouton COUVERT (tactile, à la place de PHARES quand tu es à pied) ou C (accroupi) tout près d'un abri : Kaito se colle à l'abri le plus proche et s'accroupit.
//   Tirer depuis l'abri le fait se relever une seconde (il « sort la tête ») : il redevient en partie exposé.
// - weapons.js appelle window.__COVER.mul(x, z) au moment où un ennemi tire, et window.__COVER.shot() quand tu tires.
// - D'autres modules peuvent poser des abris : window.__COVER.add({ x, z, hw, hd, h }) (boîte alignée sur les axes, h = hauteur).
import { S } from './game.js';
import { TOUCH } from './core.js';
import { solidAt } from './world.js';
import { CARS } from './vehicle.js';

let A = null, cov = null, peek = 0, hud = null, btn = null, lastFire = -9, lastProt = 1, slide = null, wasCrouch = false;
const BOXES = [];
const STATS = { shots: 0, hits: 0, safe: 0 }; // compteurs lus par le tutoriel
const now = () => performance.now() / 1000;
const body = c => document.body.classList.contains(c);

function carAt(x, z) {
  for (const c of CARS) { if (!c || c.hidden || (c.g && !c.g.visible) || Math.abs(c.speed || 0) > 2 || c === A.pl.car) continue;
    const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
    const ch = Math.cos(c.h || 0), sh = Math.sin(c.h || 0), lx = dx * ch - dz * sh, lz = dx * sh + dz * ch; // repère de la voiture
    if ((Math.abs(lx) < 1.05 && Math.abs(lz) < 2.3) || (Math.abs(lx) < 2.3 && Math.abs(lz) < 1.05 && c.bike)) return true; }
  return false;
}
function boxAt(x, z, y) {
  for (const b of BOXES) { let dx = x - b.x, dz = z - b.z; if (b.rot) { const c = Math.cos(b.rot), s = Math.sin(b.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; dx = lx; dz = lz; }
    if (Math.abs(dx) < b.hw && Math.abs(dz) < b.hd && (b.y === undefined || (y > b.y - .5 && y < b.y + (b.h || 1) + .2))) return b; }
  return null;
}
// qu'y a-t-il au point (x, z) à la hauteur y ? 'mur' (bâtiment, plein), 'voiture', 'muret' (abri posé) ou null
function obstacle(x, z, y) {
  const b = boxAt(x, z, y); if (b) return b.h && b.h > 1.6 ? 'mur' : 'muret';
  if (solidAt(x, z, y)) return 'mur';
  if (carAt(x, z)) return 'voiture';
  return null;
}
// un obstacle entre le joueur et la direction (dx, dz), tout près (≤ 1,7 m) ?
function shieldToward(dx, dz) {
  const p = A.pl, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, y = p.y + .7;
  for (let d = .45; d <= 1.7; d += .25) { const k = obstacle(p.x + ux * d, p.z + uz * d, y); if (k) return k; }
  return null;
}
// multiplicateur de la chance d'être touché par un tireur placé en (sx, sz)
function mul(sx, sz) {
  if (!A || A.pl.car || A.pl.fly) return 1;
  const p = A.pl, k = shieldToward(sx - p.x, sz - p.z);
  const peeking = now() - lastFire < 1.1;
  let m = 1;
  if (k) {
    if (p.crouch && !peeking) m = k === 'mur' ? .05 : .1; // bien caché derrière le rebord
    else if (p.crouch || peeking) m = .45;                 // il sort la tête pour tirer
    else m = k === 'mur' ? .35 : .6;                      // debout derrière un obstacle bas : la tête dépasse
  } else if (p.crouch) m = .85;                           // accroupi à découvert : cible un peu plus petite
  lastProt = m; hudShow(m, k); STATS.hits++; if (m <= .12) STATS.safe++;
  return m;
}
function shot() {
  lastFire = now(); STATS.shots++;
  if (cov && A.pl.crouch) { A.pl.crouch = false; peek = 1.1; }
}

// ------------------------------------------------------------------ trouver l'abri le plus proche
function findCover() {
  const p = A.pl, y = p.y + .7; let best = null;
  for (let a = 0; a < 24; a++) {
    const ang = a / 24 * Math.PI * 2, ux = Math.sin(ang), uz = Math.cos(ang);
    for (let d = .4; d <= 4.2; d += .2) {
      const k = obstacle(p.x + ux * d, p.z + uz * d, y);
      if (k) { if (!best || d < best.d) best = { d, ux, uz, k, ang }; break; }
    }
  }
  if (!best) return null;
  const stand = Math.max(0, best.d - .55);
  return { x: p.x + best.ux * stand, z: p.z + best.uz * stand, nx: best.ux, nz: best.uz, kind: best.k, ang: best.ang };
}
function enter() {
  const c = findCover();
  if (!c) { A.toast('Aucun abri ici : approche-toi d’un mur, d’une voiture ou d’un muret'); return false; }
  cov = c; slide = { x: c.x, z: c.z, t: 0 }; wasCrouch = A.pl.crouch; A.pl.crouch = true;
  try { A.setYaw && A.setYaw(Math.atan2(-c.nx, -c.nz)); } catch (e) {} // la caméra regarde par-dessus l'abri
  return true;
}
function leave() { if (!cov) return; cov = null; slide = null; peek = 0; A.pl.crouch = false; }
function toggle() { if (S.state !== 'play' || !A || A.pl.car || A.pl.fly || A.dialogOpen()) return; if (cov) leave(); else enter(); }

// ------------------------------------------------------------------ interface
function css() {
  const st = document.createElement('style'); st.id = 'cov-css';
  st.textContent = `#cov-hud{position:fixed;z-index:12;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);padding:5px 12px;border-radius:999px;font:700 12.5px var(--body,system-ui);letter-spacing:.06em;pointer-events:none;transition:opacity .3s;white-space:nowrap;box-shadow:0 4px 18px #0008}
#cov-hud.off{opacity:0}#cov-hud.safe{background:#0f2a1ccc;border:1px solid #6ad88a;color:#bff5cc}#cov-hud.half{background:#2a240fcc;border:1px solid #ffd36a;color:#ffe9b0}#cov-hud.open{background:#2a100fcc;border:1px solid #ff6a5a;color:#ffc4bc}
#b-cover{right:calc(170px + var(--sr,0px));bottom:calc(100px + var(--sb,0px));width:54px;height:54px;font-size:9.5px;line-height:1.05;border-color:#6ad88a!important}
#b-cover.on{background:#1e5a34d0!important}#b-cover.can{box-shadow:0 0 0 3px #6ad88a66,0 0 14px #6ad88a}
body.cov-btn #b-lights{display:none!important}`;
  document.head.appendChild(st);
  hud = document.createElement('div'); hud.id = 'cov-hud'; hud.className = 'off'; document.body.appendChild(hud);
  const tb = document.getElementById('touch') || document.body;
  btn = document.createElement('div'); btn.className = 'tbtn'; btn.id = 'b-cover'; btn.innerHTML = '🛡<br>Couvert'; btn.style.display = 'none';
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toggle(); });
  tb.appendChild(btn);
}
let hudT = 0;
function hudShow(m, k) {
  if (!hud) return; hudT = 2.2;
  const what = k === 'voiture' ? 'voiture' : k === 'mur' ? 'mur' : 'rebord';
  if (m <= .12) { hud.className = 'safe'; hud.textContent = '🛡 À couvert derrière le ' + what + ' · les balles passent au-dessus'; }
  else if (m < .7) { hud.className = 'half'; hud.textContent = k ? (A.pl.crouch ? '⚠ Tu sors la tête : à moitié exposé' : '⚠ Debout : ta tête dépasse du ' + what + ' · accroupis-toi') : '⚠ À moitié exposé'; }
  else { hud.className = 'open'; hud.textContent = A.pl.crouch ? '⚠ À découvert : mets un obstacle entre toi et le tireur' : '⚠ EXPOSÉ · accroupis-toi derrière un rebord (🛡 Couvert)'; }
}
function tick(dt) {
  if (!A) return;
  const p = A.pl, play = S.state === 'play' && !p.car && !p.fly;
  if (hudT > 0) { hudT -= dt; if (hudT <= 0 || !play) hud.className = 'off'; }
  if (!play) { if (cov) leave(); btn.style.display = 'none'; document.body.classList.remove('cov-btn'); return; }
  // glissade vers l'abri
  if (slide) { slide.t += dt; const k = Math.min(1, dt * 10); p.x += (slide.x - p.x) * k; p.z += (slide.z - p.z) * k; if (slide.t > .35) slide = null; }
  if (cov) {
    if (peek > 0) { peek -= dt; if (peek <= 0 && now() - lastFire > 1) p.crouch = true; }
    if (!slide && Math.hypot(p.x - cov.x, p.z - cov.z) > 1.3) leave(); // il s'est éloigné : il quitte l'abri
    else if (!slide && !p.crouch && peek <= 0) cov = null;            // il s'est relevé (bouton Accroupi) : plus à couvert
  }
  // le bouton tactile apparaît à pied (à la place de PHARES, qui ne sert qu'en voiture)
  const touch = TOUCH || body('touch');
  if (touch) {
    btn.style.display = ''; document.body.classList.add('cov-btn'); btn.classList.toggle('on', !!cov);
    canT -= dt; if (canT <= 0) { canT = .4; can = !cov && !!findCoverQuick(); } btn.classList.toggle('can', can);
  }
}
let canT = 0, can = false;
function findCoverQuick() { const p = A.pl, y = p.y + .7; for (let a = 0; a < 12; a++) { const ang = a / 12 * Math.PI * 2; for (let d = .5; d <= 3; d += .5) if (obstacle(p.x + Math.sin(ang) * d, p.z + Math.cos(ang) * d, y)) return true; } return false; }

export function initCouvert(api) {
  A = api; css();
  // clavier : C (s'accroupir) tout près d'un abri colle Kaito à l'abri ; C à nouveau le relève et le fait sortir de l'abri
  addEventListener('keydown', e => { if (e.code !== 'KeyC' || e.repeat || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
    setTimeout(() => { if (S.state !== 'play' || A.pl.car || A.pl.fly || A.dialogOpen()) return; if (A.pl.crouch && !cov) { const c = findCover(); if (c && Math.hypot(c.x - A.pl.x, c.z - A.pl.z) < 2.2) enter(); } else if (!A.pl.crouch && cov) leave(); }, 0); });
  let last = 0; const loop = t => { requestAnimationFrame(loop); const dt = Math.min(.1, (t - (last || t)) / 1000); last = t; try { tick(dt); } catch (e) {} }; requestAnimationFrame(loop);
}
export const COVER = {
  STATS, mul, shot, toggle, enter, leave, add: b => { BOXES.push(b); return b; }, remove: b => { const i = BOXES.indexOf(b); if (i >= 0) BOXES.splice(i, 1); },
  get inCover() { return !!cov; }, get kind() { return cov && cov.kind; }, get lastProt() { return lastProt; }, shieldToward: (x, z) => A && shieldToward(x - A.pl.x, z - A.pl.z), findCover,
};
window.__COVER = COVER;
