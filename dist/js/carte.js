// v56 : CARTE DÉTAILLÉE. Chaque point de la mini-carte et de la grande carte devient une icône lisible :
// « ? » jaunes = Mode Histoire, « ? » bleus = quêtes annexes, « ! » roses = événements, feuille verte = cannabis,
// poudre blanche = cocaïne, plus activités, lieux et transports. Légende avec filtres sur la grande carte,
// toucher une icône = GPS vers elle. Les modules existants ne sont pas modifiés : leurs fonctions « Mini »
// sont appelées avec un crayon qui note les points au lieu de les dessiner.
import { $ } from './core.js';
import { SCENE_MAP, trCur, trainsMini } from './trains.js';
import { storyMini } from './story.js';
import { activitiesMini } from './activities.js';
import { cityLifeMini } from './superevents.js';
import { glisseMini } from './glisse.js';
import { areneMini } from './arene.js';
import { arcadeMini } from './arcade.js';
import { paraMini } from './parallele.js';
import { chroniquesMini } from './chroniques.js';
import { sermentsMini } from './serments.js';
import { lieuxMini } from './lieux.js';
import { metroMini, METRO_DBG } from './metro.js';
import { vivantMini } from './vivant.js';
import { busMini } from './bus.js';
import { interiorsMini, INT } from './interiors.js';
import { souvMini } from './souvenirs.js';
import { salonsMini } from './salons.js';
import { annexesMini } from './annexes.js';
import { EVENTS } from './events.js';
import { POI_LEGEND } from './poi-ui.js'; // V56 : pictogrammes des lieux (kiosque, pizzeria, parking…)
import { initTrafic, traficTick, TRAFIC, KIND, traficGlyph, traficClosed } from './trafic.js';

let A = null;
// ------------------------------------------------------------------ catégories (légende et filtres)
export const CATS = {
  histoire: { name: 'Mode Histoire', col: '#ffd23a' },
  annexe: { name: 'Quêtes annexes', col: '#2f8bff' },
  evenement: { name: 'Événements', col: '#ff4ad8' },
  cannabis: { name: 'Cannabis', col: '#3ccf4e' },
  cocaine: { name: 'Cocaïne', col: '#f4f4f4' },
  activite: { name: 'Activités et défis', col: '#4ad8ff' },
  lieu: { name: 'Lieux et boutiques', col: '#ffb84a' },
  transport: { name: 'Métro, bus et trains', col: '#e2001a' },
};
const MAIN = { histoire: 1, annexe: 1, evenement: 1, cannabis: 1, cocaine: 1, objectif: 1 };
const KEY = 'lzs-carte-f';
let OFF = {}; try { OFF = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
const saveOff = () => { try { localStorage.setItem(KEY, JSON.stringify(OFF)); } catch (e) {} };
const shown = cat => !OFF[cat];

// ------------------------------------------------------------------ dessin d'une icône (dessins originaux)
function txt(c, t, col, size = 13) { c.fillStyle = col; c.font = `900 ${size}px "Barlow Condensed",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, 1); }
function star(c, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, l = i % 2 ? r * .45 : r; c.lineTo(Math.cos(a) * l, Math.sin(a) * l); } c.closePath(); c.fill(); }
// it = { g: glyphe, col: couleur de l'anneau } ; r = rayon en pixels du canevas
export function drawIcon(c, x, y, r, it, dim) {
  c.save(); c.translate(x, y); if (dim) c.globalAlpha = .45; c.lineJoin = c.lineCap = 'round';
  const g = it.g;
  if (g === 'jeton') { // losange doré
    c.fillStyle = '#1a1200'; c.beginPath(); c.moveTo(0, -r * 1.15); c.lineTo(r * .85, 0); c.lineTo(0, r * 1.15); c.lineTo(-r * .85, 0); c.closePath(); c.fill();
    c.fillStyle = '#ffd36a'; c.beginPath(); c.moveTo(0, -r * .85); c.lineTo(r * .6, 0); c.lineTo(0, r * .85); c.lineTo(-r * .6, 0); c.closePath(); c.fill(); c.restore(); return;
  }
  if (g === 'cible') { // objectif en cours : double anneau doré qui pulse
    const p = 1 + Math.sin(performance.now() * .008) * .12;
    c.strokeStyle = '#1a1200'; c.lineWidth = r * .5; c.beginPath(); c.arc(0, 0, r * .8 * p, 0, 7); c.stroke();
    c.strokeStyle = '#ffd36a'; c.lineWidth = r * .28; c.beginPath(); c.arc(0, 0, r * .8 * p, 0, 7); c.stroke();
    c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(0, 0, r * .25, 0, 7); c.fill(); c.restore(); return;
  }
  // pastille : fond plein pour « ? » et « ! », sinon fond sombre et anneau de couleur
  const solid = g === '?' || g === '!';
  c.fillStyle = solid ? it.col : '#10131a'; c.strokeStyle = solid ? '#0b0e13' : it.col; c.lineWidth = Math.max(1.2, r * .2);
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke();
  c.scale(r / 10, r / 10);
  if (g === '?') txt(c, '?', it.fg || '#10131a', 17);
  else if (g === '!') txt(c, '!', '#ffffff', 17);
  else if (g === 'cannabis' || g === 'cocaine') { c.translate(0, -.5); c.scale(.95, .95); traficGlyph(c, g); }
  else if (g === 'boss') { // crâne
    c.fillStyle = '#ff4a4a'; c.beginPath(); c.arc(0, -1.2, 5.2, 0, 7); c.fill(); c.fillRect(-3, 2, 6, 3.6);
    c.fillStyle = '#10131a'; c.beginPath(); c.arc(-2, -1.2, 1.4, 0, 7); c.arc(2, -1.2, 1.4, 0, 7); c.fill(); c.fillRect(-.5, 3, 1, 2.4);
  } else if (g === 'star') star(c, 6.5, it.col);
  else if (g === 'door') { // porte avec poignée
    c.fillStyle = it.col; c.fillRect(-3.6, -5.6, 7.2, 11); c.fillStyle = '#10131a'; c.fillRect(-2.3, -4.2, 4.6, 8.4); c.fillStyle = it.col; c.beginPath(); c.arc(1.2, .6, .9, 0, 7); c.fill();
  } else if (g === 'pin') { // lieu : pastille de sa couleur
    c.fillStyle = it.col; c.beginPath(); c.arc(0, -1.2, 4.2, 0, 7); c.fill(); c.beginPath(); c.moveTo(-3.2, 1); c.lineTo(0, 6); c.lineTo(3.2, 1); c.fill();
    c.fillStyle = '#10131a'; c.beginPath(); c.arc(0, -1.2, 1.6, 0, 7); c.fill();
  } else if (g === 'M') { c.fillStyle = '#e2001a'; c.fillRect(-6, -6, 12, 12); txt(c, 'm', '#ffffff', 14); }
  else if (g === 'bus') { c.fillStyle = '#2a7ae0'; c.fillRect(-5.5, -5, 11, 9); c.fillStyle = '#cfe4ff'; c.fillRect(-4, -3.6, 8, 3.2); c.fillStyle = '#10131a'; c.beginPath(); c.arc(-3, 4.6, 1.3, 0, 7); c.arc(3, 4.6, 1.3, 0, 7); c.fill(); }
  else if (g === 'train') { c.fillStyle = '#ffffff'; c.fillRect(-6.5, -3, 13, 6); c.fillStyle = '#c8102e'; c.fillRect(-6.5, -.6, 13, 1.4); c.fillStyle = '#ffffff'; c.fillRect(-3.2, -5.4, 6.4, 1.2); }
  else if (g === 'game') { c.fillStyle = it.col; c.beginPath(); c.roundRect ? c.roundRect(-6, -3.5, 12, 7.5, 3) : c.rect(-6, -3.5, 12, 7.5); c.fill(); c.fillStyle = '#10131a'; c.fillRect(-4.2, -.5, 3.4, 1); c.fillRect(-3, -1.7, 1, 3.4); c.beginPath(); c.arc(2.6, -.8, .9, 0, 7); c.arc(4, .8, .9, 0, 7); c.fill(); }
  c.restore();
}

// ------------------------------------------------------------------ inventaire des points (chaque image)
const ITEMS = [];
let ann = null; // habitants des quêtes annexes (pour leur nom)
function rec(fn, map) { try { fn((x, z, col, r, f) => { const it = map(col, r, f); if (it === 'skip') return; if (it) ITEMS.push({ x, z, ...it }); else ITEMS.push({ x, z, plain: [col, r] }); }); } catch (e) {} }
function near(list, x, z, d = 3) { return list.find(o => Math.abs(o.x - x) < d && Math.abs(o.z - z) < d); }
function collect() {
  ITEMS.length = 0;
  if (SCENE_MAP.active()) { rivCollect(); rec(sermentsMini, () => ({ cat: 'objectif', g: 'cible', name: 'Les Deux Serments : objectif' })); return ITEMS; }
  rec(storyMini, (col, r, f) => f ? { cat: 'histoire', g: 'jeton', name: 'Jeton du Léman' } : r === 7 ? { cat: 'histoire', g: 'boss', name: 'Boss de l’acte' } : { cat: 'histoire', g: '?', col: '#ffd23a', name: 'Héros à rencontrer (Mode Histoire)' });
  rec(chroniquesMini, (col, r) => r >= 6 ? { cat: 'objectif', g: 'cible', name: 'Chroniques du Léman : objectif' } : { cat: 'histoire', g: '?', col: '#ffd23a', name: 'Chroniques du Léman' });
  rec(sermentsMini, () => ({ cat: 'objectif', g: 'cible', name: 'Les Deux Serments : objectif' }));
  rec(salonsMini, () => ({ cat: 'histoire', g: '?', col: '#ffd23a', name: 'Contrat (Mode Histoire)' }));
  if (!ann && window.ANNEXES_DBG) ann = window.ANNEXES_DBG.NPCS;
  rec(annexesMini, (col, r) => col === '#1a1200' ? 'skip' : col === '#ffd36a' && r >= 5 ? { cat: 'annexe', g: '?', col: '#2f8bff', fg: '#ffffff', name: 'Quête annexe' } : null);
  rec(cityLifeMini, () => ({ cat: 'evenement', g: '!', col: '#ff4ad8', name: 'Événement en ville' }));
  rec(paraMini, () => ({ cat: 'evenement', g: '!', col: '#a05aff', name: 'La Faille (événement de nuit)' }));
  try { const e = EVENTS.cur; if (e) { const p = e.hm ? e.hm.g.position : e.m ? e.m.position : null; if (p) ITEMS.push({ x: p.x, z: p.z, cat: 'evenement', g: '!', col: '#ff4ad8', name: e.type === 'vol' ? 'Au voleur !' : 'Enveloppe perdue' }); if (e.kills) for (const h of e.kills) if (!h.dead) ITEMS.push({ x: h.x, z: h.z, plain: ['#ff5a5a', 3.5] }); } } catch (e) {}
  rec(activitiesMini, col => col === '#ffd36a' ? { cat: 'objectif', g: 'cible', name: 'Course : prochaine porte' } : { cat: 'activite', g: 'star', col: col, name: col === '#3aff9a' ? 'Borne à pirater' : 'Défi de super-pouvoir' });
  rec(glisseMini, () => ({ cat: 'activite', g: 'star', col: '#ffb03a', name: 'Rampe de glisse' }));
  rec(areneMini, col => ({ cat: 'activite', g: 'star', col, name: 'Arène' }));
  rec(arcadeMini, col => col === '#ff4ad8' ? { cat: 'activite', g: 'game', col, name: 'Salle d’arcade' } : null);
  rec(souvMini, () => ({ cat: 'activite', g: 'game', col: '#9fd8ff', name: 'Souvenir (mini-jeu)' }));
  rec(lieuxMini, col => ({ cat: 'lieu', g: 'pin', col, name: 'Lieu à visiter' }));
  rec(interiorsMini, () => ({ cat: 'lieu', g: 'door', col: '#ffc94a', name: 'Intérieur' }));
  rec(metroMini, () => ({ cat: 'transport', g: 'M', col: '#e2001a', name: 'Station du m2' }));
  rec(busMini, col => col === '#2a7ae0' ? { cat: 'transport', g: 'bus', col: '#2a7ae0', name: 'Arrêt de bus TL' } : null);
  rec(trainsMini, () => ({ cat: 'transport', g: 'train', col: '#c8102e', name: 'Gare CFF' }));
  rec(vivantMini, () => null);
  for (const p of TRAFIC) if (p.x !== undefined) ITEMS.push({ x: p.x, z: p.z, cat: p.kind, g: p.kind, col: KIND[p.kind].col, name: p.name + (traficClosed(p) ? ' (démantelé)' : ''), dim: traficClosed(p) });
  // noms : habitants, intérieurs, stations
  for (const it of ITEMS) {
    if (it.cat === 'annexe' && ann) { const n = near(ann, it.x, it.z); if (n) it.name = n.g.name.split(',')[0] + ' · quête annexe'; }
    else if (it.g === 'door') { const o = near(INT.list, it.x, it.z, 2); if (o) it.name = o.name; }
    else if (it.g === 'M') { const s = near(METRO_DBG.stations, it.x, it.z, 2); if (s && s.name) it.name = 'm2 · ' + s.name; }
  }
  return ITEMS;
}
// Riviera (Vevey, Montreux, Villeneuve) : « ? » jaunes pour l'histoire, bleus pour les quêtes annexes des habitants
function rivCollect() {
  const C = trCur() && trCur().riv; if (!C) return;
  for (const gv of C.givers || []) if (gv.ex && gv.ex.visible) { const story = gv.q && (gv.q.story || gv.q.war); ITEMS.push({ x: gv.x, z: gv.z, cat: story ? 'histoire' : 'annexe', g: '?', col: story ? '#ffd23a' : '#2f8bff', fg: story ? '#10131a' : '#ffffff', name: (gv.q && gv.q.title) || (story ? 'Mode Histoire' : 'Quête annexe') }); }
}

// ------------------------------------------------------------------ mini-carte
// c : contexte déjà centré sur le joueur et mis à l'échelle ; dot : le crayon d'origine ; edge : rayon visible (même échelle)
export function carteMini(c, dot, k, edge) {
  const pl = A.pl, L = collect(), P = (x, z) => [(x - pl.x) * A.MS, (z - pl.z) * A.MS];
  const sec = [], main = [];
  for (const it of L) {
    if (it.plain) { if (!SCENE_MAP.active()) dot(it.x, it.z, it.plain[0], it.plain[1]); continue; }
    if (it.cat !== 'objectif' && !shown(it.cat)) continue;
    (MAIN[it.cat] ? main : sec).push(it);
  }
  const s = 1 / k * 3; // ≈ 3 px d'écran du canevas par unité de rayon
  for (const it of sec) { const [x, y] = P(it.x, it.z); if (Math.hypot(x, y) < edge + 10) drawIcon(c, x, y, 3.2 * s, it, it.dim); }
  for (const it of main) {
    let [x, y] = P(it.x, it.z); const l = Math.hypot(x, y);
    if (l > edge) { if (it.cat !== 'histoire' && it.cat !== 'objectif') continue; x *= edge / l; y *= edge / l; } // GPS : l'histoire reste au bord
    drawIcon(c, x, y, 4.4 * s, it, it.dim);
  }
}

// ------------------------------------------------------------------ grande carte
let HITS = [], pick = null;
export function carteBig(c, P, s, z = 1.25) {
  const L = collect(); HITS = [];
  const rs = z < 1.8 ? 5.2 : Math.max(6.5, Math.min(11, 5 + z * 1.3)), rm = Math.max(9, Math.min(14, 8 + z * 1.6));
  const order = L.filter(it => !it.plain && (it.cat === 'objectif' || shown(it.cat))).sort((a, b) => (MAIN[a.cat] ? 1 : 0) - (MAIN[b.cat] ? 1 : 0));
  c.save();
  for (const it of order) {
    const [x, y] = P(it.x, it.z); if (x < -20 || y < -20 || x > s + 20 || y > s + 20) continue;
    const r = MAIN[it.cat] ? rm : rs; drawIcon(c, x, y, r, it, it.dim); HITS.push({ x, y, r, it });
    if (z >= 2.6 && (it.cat === 'annexe' || it.cat === 'cannabis' || it.cat === 'cocaine')) { c.font = '600 12px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top'; c.lineWidth = 3; c.strokeStyle = '#0b1014'; const n = it.name.split(' · ')[0]; c.strokeText(n, x, y + r + 2); c.fillStyle = '#f4f1ea'; c.fillText(n, x, y + r + 2); }
  }
  c.restore();
}
function hitAt(u, v) { let best = null, bd = 1e9; for (const h of HITS) { const d = Math.hypot(h.x - u, h.y - v); if (d < h.r + 7 && d < bd) { bd = d; best = h; } } return best; }
// toucher une icône : GPS vers elle (après le repère posé par la carte)
function bindTap() {
  const cv = $('bigc'); if (!cv) return; let down = null;
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, m: 0, n: (down && down.n) ? down.n + 1 : 1 }; });
  cv.addEventListener('pointermove', e => { if (down) down.m = Math.max(down.m, Math.hypot(e.clientX - down.x, e.clientY - down.y)); });
  cv.addEventListener('pointerup', e => {
    const d = down; down = null; if (!d || d.m > 8 || d.n > 1) return;
    const r = cv.getBoundingClientRect(), u = (e.clientX - r.left) / r.width * cv.width, v = (e.clientY - r.top) / r.height * cv.height, h = hitAt(u, v); if (!h) return;
    const it = h.it;
    if (SCENE_MAP.active()) SCENE_MAP.setPin(it.x, it.z); else A.setMarker(it.x, it.z, 0xffc94a);
    pick = { name: it.name, t: performance.now() };
    const info = $('bm-info'); if (info) info.textContent = 'GPS : ' + it.name;
    A.toast('GPS : ' + it.name);
  });
}

// ------------------------------------------------------------------ légende et filtres
function legendHTML() {
  const L = collect(), n = {}; for (const it of L) if (it.cat) n[it.cat] = (n[it.cat] || 0) + 1;
  return '<div class="cl-h"><b>Légende de la carte</b><button type="button" class="btn small" id="cl-x">OK</button></div><div class="cl-g">' +
    Object.entries(CATS).map(([k, C]) => `<button type="button" class="cl-r${shown(k) ? '' : ' off'}" data-k="${k}"><canvas width="44" height="44" data-i="${k}"></canvas><span>${C.name}</span><i>${n[k] || 0}</i></button>`).join('') +
    '</div><p class="cl-p">Touche une catégorie pour l’afficher ou la cacher. Sur la carte, touche une icône pour y mettre le GPS.</p>' +
    '<div class="cl-h cl-h2"><b>Lieux et services</b></div><div class="cl-e">' + POI_LEGEND.map(([g, n]) => `<span><em>${g}</em>${n}</span>`).join('') + '</div>';
}
const SAMPLE = { histoire: { g: '?', col: '#ffd23a' }, annexe: { g: '?', col: '#2f8bff', fg: '#ffffff' }, evenement: { g: '!', col: '#ff4ad8' }, cannabis: { g: 'cannabis', col: '#3ccf4e' }, cocaine: { g: 'cocaine', col: '#f4f4f4' }, activite: { g: 'star', col: '#4ad8ff' }, lieu: { g: 'door', col: '#ffc94a' }, transport: { g: 'M', col: '#e2001a' } };
function openLegend() {
  let p = $('cl-leg'); if (!p) { p = document.createElement('div'); p.id = 'cl-leg'; $('bigmap').appendChild(p); }
  p.innerHTML = legendHTML(); p.classList.remove('hidden');
  for (const cv of p.querySelectorAll('canvas[data-i]')) { const c = cv.getContext('2d'); drawIcon(c, 22, 22, 17, SAMPLE[cv.dataset.i]); }
  for (const b of p.querySelectorAll('.cl-r')) b.onclick = () => { const k = b.dataset.k; if (OFF[k]) delete OFF[k]; else OFF[k] = 1; saveOff(); b.classList.toggle('off', !!OFF[k]); try { A.redrawMap && A.redrawMap(); } catch (e) {} };
  $('cl-x').onclick = () => { p.classList.add('hidden'); try { A.redrawMap && A.redrawMap(); } catch (e) {} };
}
function css() {
  const s = document.createElement('style'); s.textContent = `
#cl-leg{position:absolute;inset:0;z-index:3;background:#0b0e13f4;display:flex;flex-direction:column;padding:calc(12px + var(--st,0px)) calc(14px + var(--sr,0px)) calc(10px + var(--sb,0px)) calc(14px + var(--sl,0px));overflow:auto;-webkit-overflow-scrolling:touch}
#cl-leg.hidden{display:none}
#cl-leg .cl-h{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}
#cl-leg .cl-h b{font:700 18px 'Barlow Condensed',sans-serif;letter-spacing:.08em;color:#ffd36a;text-transform:uppercase}
#cl-leg .cl-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px}
#cl-leg .cl-r{display:flex;align-items:center;gap:8px;background:#ffffff0d;border:1px solid #ffffff22;border-radius:10px;padding:4px 10px 4px 4px;color:#f4f1ea;font:600 15px 'Barlow Condensed',sans-serif;text-align:left;cursor:pointer;min-height:40px}
#cl-leg .cl-r canvas{width:32px;height:32px;flex:none}
#cl-leg .cl-r span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cl-leg .cl-r i{font-style:normal;color:#9aa7b0;font-size:13px;flex:none}
#cl-leg .cl-r.off{opacity:.38;border-style:dashed}
#cl-leg .cl-h2{margin:12px 0 6px}#cl-leg .cl-e{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:4px 10px;color:#e4ded2;font:600 14px 'Barlow Condensed',sans-serif}#cl-leg .cl-e span{display:flex;align-items:center;gap:6px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#cl-leg .cl-e em{font-style:normal;width:22px;text-align:center;flex:none}#poi-legend{display:none!important}
#cl-leg .cl-p{color:#9aa7b0;font:500 13px system-ui,sans-serif;margin:8px 2px 0;line-height:1.3}
@media (max-height:500px) and (orientation:landscape){#cl-leg .cl-g{grid-template-columns:repeat(3,minmax(0,1fr))}#cl-leg .cl-r{min-height:34px;font-size:13px}#cl-leg .cl-r canvas{width:26px;height:26px}#cl-leg .cl-h b{font-size:15px}#cl-leg .cl-p{font-size:11px;margin-top:5px}}
@media (max-width:420px){#cl-leg .cl-g{grid-template-columns:1fr}}
@media (orientation:landscape){html body.touch #style{top:calc(6px + var(--st))!important;right:auto!important;left:50%!important;transform:translateX(-50%)}}
@media (orientation:portrait){html body.touch #style{top:calc(14px + var(--st))!important;right:auto!important;left:calc(50% - 5px)!important;transform:translateX(-50%);max-width:calc(100% - 308px);padding:2px 6px!important;gap:5px!important}html body.touch #style>b{font-size:20px!important;min-width:0}html body.touch #style div{min-width:0!important}html body.touch #style span{font-size:11px!important;white-space:nowrap}html body.touch #style small{display:none}}`; // v67b : tout en haut, entre l'argent et le menu (Toledo : il ne doit plus gâcher la vue)
  document.head.appendChild(s);
}
function addLegendButton() {
  const bar = document.querySelector('#bigmap .bm-bar'), close = $('btn-closemap'); if (!bar || $('bm-leg')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'; b.id = 'bm-leg'; b.textContent = 'Légende';
  b.onclick = openLegend; bar.insertBefore(b, close || null);
}

// ------------------------------------------------------------------ init et boucle
export function initCarte(api) {
  A = api; css(); addLegendButton(); bindTap();
  try { initTrafic(api); } catch (e) { console.warn('trafic', e); }
  window.CARTE_DBG = { collect, CATS, OFF, openLegend, get HITS() { return HITS; } };
}
export function carteTick(dt) { traficTick(dt); }
