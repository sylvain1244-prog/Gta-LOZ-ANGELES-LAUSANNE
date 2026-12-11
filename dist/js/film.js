// v54 : film d'ouverture « Lausanne vue du ciel » : survol en 3D des lieux phares (Cathédrale, Riponne et Rumine,
// Palud, Saint-François, Grand-Pont, Flon, MAD), avec titres, joué juste après l'écran de chargement.
// Se passe à tout moment ; se rejoue depuis le menu (Monde libre) et l'Empire.
import { THREE, renderer, camera, TOUCH } from './core.js';
import { S } from './game.js';
import { terrainH } from './world.js';
import { ENV, ENVX } from './env.js';

const KEY = 'lzs-film-auto';
const G = (x, z) => { try { return terrainH(x, z); } catch (e) { return 0; } };
const ease = u => u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let on = false, ov = null, shots = null, i = 0, t = 0, lastNow = 0, prev = null, endCb = null, startedAuto = false;

// ------------------------------------------------------------------ les plans (coordonnées du jeu : x = est, z = sud)
function dolly(p0, p1, l0, l1) { return u => ({ p: p0.clone().lerp(p1, u), l: l0.clone().lerp(l1 || l0, u) }); }
function orbit(cx, cz, r, h, a0, a1, ly) { return u => { const a = a0 + (a1 - a0) * u; return { p: V(cx + Math.sin(a) * r, h, cz + Math.cos(a) * r), l: V(cx, ly, cz) }; }; }
function build() {
  const gC = G(203, -85), gR = G(-44, -218), gP = G(38, -3), gF = G(62, 235), gB = G(-100, 145), gE = G(-193, 113), g0 = G(0, 0);
  const MP = { x: -268, z: 16.5, dx: .919, dz: .393 }, nx = -MP.dz, nz = MP.dx, o = 15.5, mc = { x: MP.x + nx * o, z: MP.z + nz * o }, gM = G(mc.x, mc.z);
  return [
    { hour: 8.6, k: 'Vaud · Suisse', h: 'Lausanne', s: 'Entre le Léman et les Alpes, la ville aux trois collines.', d: 7,
      cam: dolly(V(330, gC + 190, 560), V(250, gC + 105, 210), V(203, gC + 20, -85), V(203, gC + 30, -85)) },
    { hour: 9.6, k: 'La Cité · consacrée en 1275', h: 'La Cathédrale Notre-Dame', s: 'Chaque nuit, le guet crie encore les heures du haut de la tour, comme depuis 1405.', d: 7,
      cam: orbit(203, -85, 105, gC + 62, .55, 1.65, gC + 26) },
    { hour: 11.2, k: 'Le Centre · 1906', h: 'La Riponne et le Palais de Rumine', s: 'Le marché du mercredi et du samedi, les musées et la bibliothèque.', d: 6,
      cam: dolly(V(30, gR + 30, -120), V(-75, gR + 38, -118), V(-44, gR + 14, -218), V(-40, gR + 16, -218)) },
    { hour: 12.6, k: 'La vieille ville', h: 'La Palud', s: 'L’Hôtel de Ville, la fontaine de la Justice, les Escaliers du Marché et l’horloge à automates.', d: 6,
      cam: orbit(38, -3, 23, gP + 11, .45, 1.45, gP + 4) },
    { hour: 14.2, k: 'XIIIe siècle', h: 'Saint-François', s: 'L’église d’un ancien couvent franciscain, au milieu des banques et des boutiques.', d: 6,
      cam: orbit(62, 235, 70, gF + 40, -1.0, -.1, gF + 12) },
    { hour: 16.6, k: '1839 – 1844', h: 'Le Grand-Pont', s: 'Ses arches enjambent la vallée du Flon, entre Saint-François et Bel-Air.', d: 6,
      cam: dolly(V(-100 + .82 * 62, gB + 5, 145 - .57 * 62), V(-100 + .82 * 34 - 8, gB + 3, 145 - .57 * 34 - 6), V(-100, gB + 10, 145), V(-104, gB + 8, 140)) },
    { hour: 19.1, k: 'Entrepôts · bars · m2', h: 'Le Flon', s: 'L’ancienne vallée industrielle est devenue le quartier de la nuit.', d: 6,
      cam: dolly(V(-140, gE + 14, 165), V(-215, gE + 18, 160), V(-205, gE + 6, 95), V(-230, gE + 6, 100)) },
    { hour: 22.6, k: 'Route de Genève · club', h: 'Le MAD', s: 'Les lettres rouges géantes : ici, la nuit lausannoise ne s’arrête jamais.', d: 6,
      cam: dolly(V(mc.x - nx * 48 + 14, gM + 10, mc.z - nz * 48 + 6), V(mc.x - nx * 26 + 4, gM + 7, mc.z - nz * 26 + 2), V(mc.x, gM + 8, mc.z), V(mc.x, gM + 7, mc.z)) },
    { hour: 19.5, k: 'La Ligne du Léman', h: 'MAFIA HERO LAUSANNE', s: 'De Lausanne à Villeneuve : une ville, des familles, un héros.', d: 8, fin: true,
      cam: dolly(V(10, g0 + 70, -240), V(10, g0 + 260, -470), V(40, g0 + 10, 300), V(60, g0 - 40, 1400)) },
  ];
}

// ------------------------------------------------------------------ interface
function css() {
  if (document.getElementById('lzfilm-css')) return;
  const e = document.createElement('style'); e.id = 'lzfilm-css';
  e.textContent = `body.lzfilm-on>*:not(#c):not(#lzfilm):not(script):not(style){visibility:hidden!important}
#lzfilm{position:fixed;inset:0;z-index:95;pointer-events:auto;color:#f6f1e6;font-family:var(--body,system-ui),sans-serif;user-select:none;-webkit-user-select:none}
#lzfilm .bar{position:absolute;left:0;right:0;height:11vh;background:#000;transition:height .8s}#lzfilm .bar.t{top:0}#lzfilm .bar.b{bottom:0}
#lzfilm .blk{position:absolute;inset:0;background:#000;opacity:1;pointer-events:none}
#lzfilm .cap{position:absolute;left:calc(5vw + env(safe-area-inset-left));bottom:calc(11vh + 4vh);max-width:min(560px,70vw);opacity:0;transform:translateY(10px);transition:opacity .7s,transform .7s;text-shadow:0 2px 12px #000,0 0 3px #000}
#lzfilm .cap.on{opacity:1;transform:none}
#lzfilm .cap small{display:block;font-size:12px;letter-spacing:.3em;text-transform:uppercase;color:#e9c98a;margin-bottom:4px}
#lzfilm .cap b{display:block;font-family:var(--serif,Georgia,serif);font-size:clamp(24px,4.6vw,46px);line-height:1.05;letter-spacing:.02em}
#lzfilm .cap span{display:block;font-size:clamp(13px,1.7vw,17px);margin-top:6px;opacity:.92;line-height:1.35}
#lzfilm .cap.fin{left:0;right:0;max-width:none;text-align:center;bottom:auto;top:34%}
#lzfilm .cap.fin b{font-size:clamp(30px,6.4vw,70px);letter-spacing:.14em;color:#e2bf72}
#lzfilm .top{position:absolute;top:calc(env(safe-area-inset-top) + 1.2vh);right:calc(env(safe-area-inset-right) + 3vw);display:flex;gap:8px;align-items:center;z-index:2}
#lzfilm .top button{font:inherit;font-weight:700;font-size:13px;color:#fff;background:#ffffff1c;border:1px solid #ffffff44;border-radius:999px;padding:7px 14px;min-height:34px;cursor:pointer}
#lzfilm .top label{font-size:11.5px;opacity:.8;display:flex;gap:5px;align-items:center;cursor:pointer}
#lzfilm .lbl{position:absolute;top:calc(env(safe-area-inset-top) + 1.2vh);left:calc(env(safe-area-inset-left) + 4vw);font-size:11px;letter-spacing:.32em;color:#e9c98a;line-height:34px}
#lzfilm .prog{position:absolute;left:0;bottom:0;height:3px;background:#d9b46a;width:0}
@media (max-height:420px){#lzfilm .bar{height:9vh}#lzfilm .cap{bottom:calc(9vh + 3vh)}#lzfilm .cap small{font-size:10px}#lzfilm .top button{font-size:12px;padding:5px 11px;min-height:30px}#lzfilm .lbl{display:none}}
@media (orientation:portrait){#lzfilm .bar{height:16vh}#lzfilm .cap{bottom:calc(16vh + 3vh);max-width:88vw}#lzfilm .cap.fin{top:38%}}`;
  document.head.appendChild(e);
}
function ui() {
  css(); if (ov) ov.remove();
  ov = document.createElement('div'); ov.id = 'lzfilm';
  ov.innerHTML = '<div class="bar t"></div><div class="bar b"></div><div class="blk"></div><div class="lbl">LAUSANNE VUE DU CIEL</div>' +
    '<div class="cap"><small></small><b></b><span></span></div>' +
    `<div class="top"><label><input type="checkbox" ${auto() ? 'checked' : ''}> Au démarrage</label><button type="button" class="skip">Passer ›</button></div><div class="prog"></div>`;
  document.body.appendChild(ov);
  for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click', 'wheel']) ov.addEventListener(ev, e => e.stopPropagation());
  ov.querySelector('.skip').onclick = () => stop();
  const cb = ov.querySelector('input'); cb.onchange = () => { try { localStorage.setItem(KEY, cb.checked ? '1' : '0'); } catch (e) {} };
}
const auto = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } };
function onKey(e) { if (!on) return; if (['Escape', 'Enter', ' ', 'Spacebar'].includes(e.key)) { e.preventDefault(); stop(); } e.stopPropagation(); }

// ------------------------------------------------------------------ lecture
function setShot(k) {
  i = k; t = 0; const s = shots[i]; ENVX.hour = s.hour; ENVX.weather = 'clair';
  const c = ov.querySelector('.cap'); c.classList.remove('on'); c.classList.toggle('fin', !!s.fin);
  c.querySelector('small').textContent = s.k; c.querySelector('b').textContent = s.h; c.querySelector('span').textContent = s.s;
  setTimeout(() => { if (on && i === k) c.classList.add('on'); }, 650);
}
function step(cam) {
  const now = performance.now(), dt = Math.min(.25, (now - lastNow) / 1000 || 0); lastNow = now;
  t += dt; let s = shots[i];
  if (t >= s.d) { if (i + 1 >= shots.length) { stop(); return; } setShot(i + 1); s = shots[i]; }
  const u = ease(t / s.d), q = s.cam(u * .92 + .04);
  cam.position.copy(q.p); cam.lookAt(q.l);
  // fondu au noir entre les plans
  const blk = ov.querySelector('.blk'), f = Math.min(t / .7, (s.d - t) / .7, 1);
  blk.style.opacity = String(Math.max(0, 1 - f));
  const tot = shots.reduce((a, x) => a + x.d, 0), done = shots.slice(0, i).reduce((a, x) => a + x.d, 0) + t;
  ov.querySelector('.prog').style.width = (done / tot * 100).toFixed(2) + '%';
  if (s.fin && t > s.d - 1.2) ov.querySelector('.cap').classList.remove('on');
}
export function playFilm(cb) {
  if (on) return; on = true; endCb = cb || null;
  shots = build(); ui();
  prev = { fov: camera.fov, hour: ENVX.hour, weather: ENVX.weather, state: S.state, envHour: null };
  prev.envHour = ENV.hour;
  // en pleine partie : le jeu se met en pause pendant le film
  if (S.state === 'play') S.state = 'pause';
  camera.fov = TOUCH && innerHeight > innerWidth ? 62 : 50; camera.updateProjectionMatrix();
  document.body.classList.add('lzfilm-on');
  addEventListener('keydown', onKey, true);
  lastNow = performance.now(); setShot(0);
}
export function stop() {
  if (!on) return; on = false;
  removeEventListener('keydown', onKey, true);
  ENVX.hour = prev ? prev.hour : null; ENVX.weather = prev ? prev.weather : null; if (prev && prev.envHour != null) ENV.hour = prev.envHour;
  camera.fov = prev ? prev.fov : 62; camera.updateProjectionMatrix();
  if (prev && prev.state === 'play' && S.state === 'pause') S.state = 'play';
  document.body.classList.remove('lzfilm-on');
  if (ov) { const o = ov; o.style.transition = 'opacity .6s'; o.style.opacity = '0'; o.style.pointerEvents = 'none'; setTimeout(() => o.remove(), 650); ov = null; }
  const cb = endCb; endCb = null; if (cb) try { cb(); } catch (e) { console.warn(e); }
}
export const filmOn = () => on;

// ------------------------------------------------------------------ branchement
export function initFilm() {
  if (initFilm.done) return; initFilm.done = true;
  const _render = renderer.render.bind(renderer);
  renderer.render = function (sc, cam) { if (on && sc && sc.isScene && cam === camera) { try { step(cam); } catch (e) { console.warn('film', e); stop(); } } return _render(sc, cam); };
  // juste après l'écran de chargement : le film démarre (sauf si on l'a coupé)
  const iv = setInterval(() => {
    const L = document.getElementById('loading');
    if (L && !L.classList.contains('gone')) return;
    clearInterval(iv);
    if (!startedAuto && auto() && (S.state === 'title' || !S.state)) { startedAuto = true; playFilm(); }
  }, 100);
  const card = () => {
    const H = window.__HUB; if (!H || !H.MODES) return setTimeout(card, 1000);
    const row = H.MODES.libre; if (!row || row.some(m => m.film)) return;
    row.splice(Math.min(2, row.length), 0, { film: true, ico: '🎬', name: 'Lausanne vue du ciel', d: 'Le film d’ouverture : la Cathédrale, la Riponne, la Palud, Saint-François, le Grand-Pont, le Flon et le MAD.', run: () => { const open = H.hubOpen && H.hubOpen(); try { H.close(); } catch (e) {} playFilm(() => { if (open) try { H.open(); } catch (e) {} }); } });
  };
  card();
  window.__FILM = { play: playFilm, stop, get on() { return on; }, get i() { return i; }, get t() { return t; }, go: k => on && setShot(k) };
}
