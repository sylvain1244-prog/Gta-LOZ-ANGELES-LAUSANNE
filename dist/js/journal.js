// v54 : Journal de bord (application du téléphone) : ce qu'il faut faire maintenant, la suite de l'histoire,
// le Carnet de Leïla, les rencontres « ? », comment gagner de l'argent et l'historique des objectifs.
import { S, RANKS } from './game.js';
import { CHAPTERS } from './arrivee.js';
import { GENS, openJournal as openAnnexes } from './annexes.js';
import { openCarnet } from './arrivee.js';
import { rivAct } from './riviera.js';

const HKEY = 'lzs-journal';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
let A = null, hist = [], lastObj = '';
try { hist = JSON.parse(ls(HKEY) || '[]'); } catch (e) { hist = []; }
const saveHist = () => { try { localStorage.setItem(HKEY, JSON.stringify(hist.slice(-30))); } catch (e) {} };

function css() {
  if (document.getElementById('jr-css')) return;
  const e = document.createElement('style'); e.id = 'jr-css';
  e.textContent = `.jr-now{background:linear-gradient(135deg,#3a2a0e,#1a1408);border:1px solid #d9b46a88;border-radius:12px;padding:10px 11px;margin-bottom:9px}
.jr-now small,.jr-c small{display:block;font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;color:#e9c98a;margin-bottom:3px}
.jr-now b{display:block;font-size:15px;line-height:1.3}.jr-now span,.jr-c span{display:block;font-size:12.5px;opacity:.85;margin-top:3px;line-height:1.35}
.jr-c{background:#ffffff08;border:1px solid #ffffff14;border-radius:10px;padding:9px 10px;margin-bottom:7px}.jr-c b{display:block;font-size:13.5px}
.jr-c.hot{border-color:#7ad86a88;background:#7ad86a12}.jr-c .ph-ch{margin-top:7px}
.jr-h{font-size:11px;letter-spacing:.18em;text-transform:uppercase;opacity:.6;margin:12px 2px 6px}
.jr-bar{height:5px;border-radius:3px;background:#ffffff18;overflow:hidden;margin-top:5px}.jr-bar i{display:block;height:100%;background:#d9b46a}
.jr-st{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}.jr-st em{font-style:normal;font-size:11.5px;background:#ffffff10;border-radius:6px;padding:3px 6px}.jr-st em.ok{background:#7ad86a2a;color:#9be58c}.jr-st em.cur{background:#d9b46a33;color:#ffd98a}
.jr-ul{list-style:none;margin:4px 0 0;padding:0;font-size:12.5px}.jr-ul li{padding:3px 0;border-bottom:1px solid #ffffff0b;line-height:1.35}.jr-ul li small{opacity:.55;margin-right:6px;font-size:11px}
.jr-ul li.ok{color:#9be58c}.jr-ul li.nx{color:#ffd98a}`;
  document.head.appendChild(e);
}

// ------------------------------------------------------------------ données
function objective() {
  const o = document.getElementById('obj'), t = document.getElementById('objtxt');
  if (!o || !t || o.classList.contains('hidden')) return null;
  const lb = o.querySelector('small'); return { label: lb ? lb.textContent : 'Objectif', text: t.textContent.trim() };
}
function arrNext() {
  const s = S.sup && S.sup.arr; if (!s) return null;
  for (const c of CHAPTERS) { const g = c.goals.find(([, f]) => { try { return !f(s); } catch (e) { return false; } }); if (g) return { c, goal: g[0], done: c.goals.filter(([, f]) => { try { return f(s); } catch (e) { return false; } }).length }; }
  return null;
}
function line() {
  const H = window.__HUB; if (!H || !H.chapterState) return null;
  try { const st = H.chapterState(); return H.LINE.map(c => ({ c, s: st[c.id] || { done: 0, n: 0 } })); } catch (e) { return null; }
}
function annexes() {
  const D = window.ANNEXES_DBG; let tot = 0; for (const g of GENS) tot += g.quests.length;
  let done = 0, act = null; try { done = D ? D.st().done.length : 0; act = D && D.act ? D.act.q.title : null; } catch (e) {}
  return { done, tot, act };
}
function rivNow() { try { const a = rivAct(); return a && a.q ? a.q.title : null; } catch (e) { return null; } }

// ce qu'on conseille de faire ensuite, du plus urgent au plus tranquille
function advice() {
  const L = [], tuto = ls('lzs-tuto3'), ar = arrNext(), ln = line(), an = annexes();
  if (S.state === 'play' && S.hp < 35) L.push({ hot: true, h: 'Soigne-toi', t: 'Ta vie est basse : mets-toi à couvert, éloigne-toi des tirs et attends qu’elle remonte (ou dors chez toi).' });
  try { const W = window.__LZ && window.__LZ.WANTED ? window.__LZ.WANTED.level : 0; if (W) L.push({ hot: true, h: 'Sème la police', t: 'Des étoiles de recherche : sors du champ de vision des patrouilles et reste caché jusqu’à ce qu’elles disparaissent.' }); } catch (e) {}
  if (tuto !== '1') L.push({ h: 'Fais le grand tutoriel', t: 'Environ 6 minutes : les boutons, le couvert, les pouvoirs, les voitures, le téléphone et toute l’histoire.', btn: ['tuto', '🎓 Lancer le tutoriel'] });
  if (ar) L.push({ h: 'Carnet de Leïla · Chapitre ' + ar.c.n + ' · ' + ar.c.title, t: ar.goal + ' (' + ar.done + '/' + ar.c.goals.length + ' étapes).', btn: ['carnet', '📔 Ouvrir le Carnet'] });
  if (ln) { const nx = ln.find(x => x.s.n && x.s.done < x.s.n); if (nx) { const q = nx.s.next; L.push({ h: 'Histoire · ' + nx.c.name + ' (' + nx.s.done + '/' + nx.s.n + ')', t: q ? q.title + (q.brief ? ' : ' + q.brief : '') + (q.where ? ' · ' + q.where : '') : nx.c.tag || '', btn: ['hub', '▶ Continuer l’histoire'] }); } }
  if (an.done < an.tot) L.push({ h: 'Rencontres « ? » (' + an.done + '/' + an.tot + ')', t: an.act ? 'En cours : ' + an.act + '.' : 'Des habitants avec un « ? » doré attendent ton aide en ville : chaque quête rapporte de l’argent et des points.', btn: ['annexes', '❓ Voir les rencontres'] });
  L.push({ h: 'Gagner de l’argent', t: 'Missions « ! » et « ? », contrats reçus par Messages, ruelles prises aux bandes (drapeau), propriétés à acheter dans Banque & Empire (revenus chaque heure).', app: ['bank', '₣ Banque & Empire'] });
  return L;
}

// ------------------------------------------------------------------ rendu (appelé par phone.js)
export function journalHTML() {
  css(); const o = objective(), now = rivNow();
  let h = '<div class="jr-now"><small>📌 Maintenant</small><b>' + esc(o ? o.text : 'Explore Lausanne') + '</b>' +
    (o && o.label && o.label !== 'Objectif' ? '<span>' + esc(o.label) + '</span>' : '') + (now ? '<span>Mission en cours : ' + esc(now) + '</span>' : '') +
    '<div class="ph-ch"><button class="ph-btn" data-app="gps" type="button">⌖ Voir le GPS</button><button class="ph-btn" data-jr="map" type="button">🗺 Grande carte</button></div></div>';
  h += '<div class="jr-h">🧭 À faire ensuite</div>' + advice().map(a => '<div class="jr-c' + (a.hot ? ' hot' : '') + '"><b>' + esc(a.h) + '</b><span>' + esc(a.t) + '</span>' + (a.btn ? '<div class="ph-ch"><button class="ph-btn" data-jr="' + a.btn[0] + '" type="button">' + a.btn[1] + '</button></div>' : '') + (a.app ? '<div class="ph-ch"><button class="ph-btn" data-app="' + a.app[0] + '" type="button">' + a.app[1] + '</button></div>' : '') + '</div>').join('');
  const ln = line();
  if (ln) { const tot = ln.reduce((a, x) => a + x.s.done, 0), all = ln.reduce((a, x) => a + x.s.n, 0);
    h += '<div class="jr-h">📖 La Ligne du Léman</div><div class="jr-c"><b>' + tot + ' / ' + all + ' missions de l’histoire</b><div class="jr-bar"><i style="width:' + (all ? Math.round(tot / all * 100) : 0) + '%"></i></div><div class="jr-st">' +
      ln.map(x => '<em class="' + (x.s.n && x.s.done >= x.s.n ? 'ok' : x.s.done ? 'cur' : '') + '">' + x.c.ico + ' ' + esc(x.c.name) + ' ' + x.s.done + '/' + x.s.n + '</em>').join('') + '</div></div>'; }
  if (S.sup && S.sup.arr) { const s = S.sup.arr;
    h += '<div class="jr-h">📔 Carnet de Leïla</div><div class="jr-c"><ul class="jr-ul">' + CHAPTERS.map(c => { let n = 0; for (const [, f] of c.goals) { try { if (f(s)) n++; } catch (e) {} } const ok = n >= c.goals.length; return '<li class="' + (ok ? 'ok' : n ? 'nx' : '') + '">' + (ok ? '✔ ' : c.ico + ' ') + 'Chapitre ' + c.n + ' · ' + esc(c.title) + ' <small>' + n + '/' + c.goals.length + '</small></li>'; }).join('') + '</ul></div>'; }
  h += '<div class="jr-h">👤 Toi</div><div class="jr-c"><span>Rang : <b style="display:inline">' + esc(RANKS[S.rank] || '') + '</b> · ' + Math.round(S.money || 0).toLocaleString('fr-CH') + ' CHF</span>' +
    '<div class="ph-ch"><button class="ph-btn" data-jr="guide" type="button">📘 Comprendre le jeu</button><button class="ph-btn" data-jr="pause" type="button">💾 Sauvegarder (Empire)</button></div></div>';
  h += '<div class="jr-h">🗒 Historique</div><div class="jr-c">' + (hist.length ? '<ul class="jr-ul">' + hist.slice(-12).reverse().map(x => '<li><small>' + esc(x.t) + '</small>' + esc(x.o) + '</li>').join('') + '</ul>' : '<span>Tes objectifs s’inscriront ici au fil de la partie.</span>') + '</div>';
  return h;
}
export function journalBind(b, close) {
  b.querySelectorAll('[data-jr]').forEach(x => x.onclick = () => {
    const k = x.dataset.jr; close && close();
    setTimeout(() => {
      if (k === 'tuto') { const T = window.__TUTO; T && T.startTuto({ ctx: 'libre' }); }
      else if (k === 'carnet') openCarnet();
      else if (k === 'hub') { const H = window.__HUB; H && H.open && H.open(); }
      else if (k === 'annexes') openAnnexes();
      else if (k === 'guide') { const T = window.__TUTO; T && T.glossary(); }
      else if (k === 'pause') { const p = document.getElementById('btn-menu'); if (p) p.click(); }
      else if (k === 'map') { const L = window.__LZ; L && L.toggleMapX && L.toggleMapX(); }
    }, 120);
  });
}

// l'historique note chaque nouvel objectif (avec l'heure du jeu)
function poll() {
  if (S.state !== 'play') return; const o = objective(); if (!o || !o.text || o.text === lastObj) return;
  lastObj = o.text; if (/^Explore/i.test(o.text)) return;
  if (hist.length && hist[hist.length - 1].o === o.text) return;
  let t = ''; try { t = A && A.clock ? A.clock() : ''; } catch (e) {}
  hist.push({ o: o.text, t }); if (hist.length > 30) hist.shift(); saveHist();
}
export function initJournal(api) {
  A = api; css(); setInterval(poll, 1000);
  window.__JOURNAL = { html: journalHTML, bind: journalBind, get hist() { return hist; } };
}
