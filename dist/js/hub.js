// v50 : MENU PRINCIPAL. Il remplace l'écran « Mode Histoire · Choisis ta ville » au lancement.
// Un seul menu qu'on fait défiler, avec le MODE HISTOIRE en tête : la Ligne du Léman (Lausanne → Vevey → Montreux →
// Villeneuve → la Bataille du Léman), qu'on parcourt en train. En dessous, des rangées de cartes : Monde libre,
// Création d'aventure, Courses, Action, Police, Mini-jeux, Super-héros, Vie à Lausanne. Les modes réutilisent ce qui
// existe déjà dans le jeu (arène, stand de tir, courses d'anneaux, événements, arcade, mini-jeux, mondes), plus un petit
// moteur de défis (points de passage, combats, Garde Lémanique, chrono) qui sert aussi au créateur d'aventures.
import { openJeux } from './jeux.js';
import { $, THREE } from './core.js';
import { S, load, addMoney } from './game.js';
import { W } from './world.js';
import { WANTED, addWanted, clearWanted } from './wanted.js';
import { makeHostile, removeHostile } from './weapons.js';
import { spawnCar, attachHeadlight } from './vehicle.js';
import { supState } from './powers.js';
import { trCur, leave, goTo, TRAINS_DBG } from './trains.js';
import { rivSt } from './riviera.js';
import { AR_DBG } from './arene.js';
import { ARC_DBG } from './arcade.js';
import { ACT_DBG } from './activities.js';
import { EV_DBG } from './superevents.js';
import { PARA_DBG } from './parallele.js';
import { MONDES_DBG } from './mondes.js';
import { SOUV_DBG } from './souvenirs.js';
import { CHRON_DBG } from './chroniques.js';
import { sermentsHub, sermentsHubBind } from './serments.js';

let A = null, ov = null, ch = null, chUI = null, pendingRun = null;
const LS = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const LSset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ------------------------------------------------------------------ lieux réels du centre (centre des rues de roads.json)
const SPOTS = {
  europe: ['Place de l’Europe (Flon)', -193, 113], riponne: ['Place de la Riponne', -11, -188], stf: ['Place Saint-François', 49, 243],
  cath: ['Place de la Cathédrale', 211, -72], palud: ['Place de la Palud', 38, -3], belair: ['Place Bel-Air', -254, -42],
  marche: ['Escaliers du Marché', 117, -54], bessieres: ['Pont Charles-Bessières', 292, 74], chateau: ['Place du Château', 263, -303],
  centrale: ['Place Centrale', -64, 107], pepinet: ['Place Pépinet', -15, 76], luce: ['Avenue Sainte-Luce (gare)', -185, 390],
  montbenon: ['Esplanade de Montbenon', -396, 205], tunnel: ['Place du Tunnel', 158, -403], bourg: ['Promenade Derrière-Bourg', 270, 332],
};
const spot = k => { const s = SPOTS[k]; return s ? { x: s[1], z: s[2], name: s[0] } : null; };

// ------------------------------------------------------------------ moteur de défis
// def = { id, name, ico, start: spotKey, car: bool, stars: n, time: s, reward: CHF, steps: [{ t: 'goto'|'fight'|'escape'|'hold', at, n, r, dur }] }
function recs() { return LS('lzs-hub-rec') || {}; }
function stepText(s) {
  if (s.t === 'goto') return (ch && ch.def.car ? 'Fonce jusqu’à ' : 'Cours jusqu’à ') + spot(s.at).name;
  if (s.t === 'fight') return 'Neutralise les ' + (s.n || 3) + ' voyous · ' + spot(s.at).name;
  if (s.t === 'escape') return 'Sème la Garde Lémanique (plus aucune étoile)';
  if (s.t === 'hold') return 'Tiens bon ' + s.dur + ' s avec la Garde aux trousses';
  return '';
}
function chHud() {
  if (!chUI) {
    chUI = document.createElement('div'); chUI.id = 'hub-ch';
    chUI.innerHTML = '<b></b><span></span><button type="button">Abandonner</button>';
    chUI.querySelector('button').onclick = e => { e.stopPropagation(); endCh(false, 'Défi abandonné'); };
    ['pointerdown', 'touchstart'].forEach(ev => chUI.addEventListener(ev, e => e.stopPropagation()));
    document.body.appendChild(chUI);
  }
  chUI.classList.toggle('hidden', !ch || !!(A.dialogOpen && A.dialogOpen())); if (!ch) return;
  { const su = $('sup'), b = su && su.offsetParent ? su.getBoundingClientRect() : null; chUI.style.top = b && b.bottom > 0 && b.left < innerWidth / 2 + 60 && b.right > innerWidth / 2 - 60 ? Math.round(b.bottom + 6) + 'px' : ''; } // jamais par-dessus le panneau du héros
  chUI.querySelector('b').textContent = ch.def.ico + ' ' + ch.def.name;
  chUI.querySelector('span').textContent = 'Étape ' + Math.min(ch.i + 1, ch.def.steps.length) + '/' + ch.def.steps.length + (ch.def.time ? ' · ' + Math.max(0, Math.ceil(ch.left)) + ' s' : ' · ' + Math.floor(ch.t) + ' s');
}
function runStep() {
  const s = ch.def.steps[ch.i]; ch.sT = 0; for (const h of ch.foes) if (!h.dead) removeHostile(h); ch.foes = [];
  if (!s) return endCh(true);
  A.setObjective(stepText(s), ch.def.name);
  if (s.t === 'goto' || s.t === 'fight') { const p = spot(s.at); const q = A.snapToWalk(p.x, p.z); A.setMarker(q.x, q.z, s.t === 'fight' ? 0xff4a4a : 0xffc94a); s._q = q; }
  else A.setMarker();
  if (s.t === 'fight') s._spawned = false;
  if ((s.t === 'escape' || s.t === 'hold') && WANTED.level < (s.stars || 2)) addWanted(s.stars || 2, ch.def.name);
}
function spawnFoes(s) {
  const q = s._q, n = s.n || 3;
  for (let i = 0; i < n; i++) { const a = i / n * 6.28, r = 4 + (i % 2) * 2.5; const w = A.snapToWalk(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r);
    const y = (w.y ?? A.pl.y); const h = makeHostile(w.x, y, w.z, 0xff3a3a, { hp: 70 + (ch.def.hard ? 40 : 0), gang: 'defi', noCount: true }); h.alert = true; ch.foes.push(h); }
  s._spawned = true; A.toast('🥊 ' + n + ' voyous t’attendent !');
}
function tickCh(dt) {
  if (!ch || S.state !== 'play') return;
  ch.t += dt; if (ch.def.time) { ch.left -= dt; A.timer(ch.left); if (ch.left <= 0) return endCh(false, 'Temps écoulé !'); }
  if (S.hp <= 0 || A.pl.dead) return endCh(false, 'K.O. · le défi est perdu');
  const s = ch.def.steps[ch.i], p = A.pl; ch.sT += dt;
  if (!s) return;
  if (s.t === 'goto') { if (Math.hypot(p.x - s._q.x, p.z - s._q.z) < (s.r || (ch.def.car ? 10 : 6))) { A.toast('✓ ' + spot(s.at).name); ch.i++; runStep(); } }
  else if (s.t === 'fight') {
    if (!s._spawned && Math.hypot(p.x - s._q.x, p.z - s._q.z) < 45) spawnFoes(s);
    if (s._spawned && ch.foes.every(h => h.dead)) { A.toast('✓ Voyous neutralisés'); ch.i++; runStep(); }
  } else if (s.t === 'escape') { if (WANTED.level === 0 && ch.sT > 2) { A.toast('✓ Tu as semé la Garde'); ch.i++; runStep(); } }
  else if (s.t === 'hold') { if (ch.sT >= s.dur) { clearWanted(); A.toast('✓ Tu as tenu ' + s.dur + ' s'); ch.i++; runStep(); } else if (WANTED.level === 0) addWanted(s.stars || 2, ch.def.name); }
  chHud();
}
function endCh(win, why) {
  const c = ch; if (!c) return; ch = null; window.__HUB_BUSY = false;
  for (const h of c.foes) if (!h.dead) removeHostile(h); setTimeout(() => { for (const h of c.foes) removeHostile(h); }, 4000);
  A.timer(null); A.setMarker(); chHud();
  A.setObjective(c.prevObj || 'Explore Lausanne', 'Objectif');
  if (!win) { A.toast('✗ ' + (why || 'Défi raté') + ' · réessaie depuis le menu Modes', true); return; }
  const R = recs(), t = Math.round(c.t * 10) / 10, best = !R[c.def.id] || t < R[c.def.id]; if (best) { R[c.def.id] = t; LSset('lzs-hub-rec', R); }
  const gain = c.def.reward || 300; addMoney(gain, 'Défi : ' + c.def.name);
  A.toast('🏆 ' + c.def.name + ' réussi en ' + t + ' s' + (best ? ' · NOUVEAU RECORD' : '') + ' · +' + gain + ' CHF');
}
function startCh(def) {
  if (ch) endCh(false, 'Défi précédent annulé');
  const p0 = spot(def.start || (def.steps[0] && def.steps[0].at) || 'europe');
  if (A.pl.car && A.exitCar) A.exitCar();
  A.teleport(p0.x, p0.z);
  ch = { def, i: 0, t: 0, left: def.time || 0, foes: [], sT: 0, prevObj: A.objective && A.objective() }; window.__HUB_BUSY = true;
  if (!def.stars) clearWanted();
  if (def.car) { const q = A.snapToCarRoad(A.pl.x + 3, A.pl.z + 3); const c = spawnCar(def.carKind || 'p_nicolas', q.x, q.z, q.h, { owner: 'player' }); try { attachHeadlight(c); } catch (e) {} A.toast('🚗 Ta voiture est là : monte (F ou AUTO) et fonce !'); }
  if (def.stars) addWanted(def.stars, def.name);
  S.hp = 100; runStep(); chHud();
  A.toast(def.ico + ' ' + def.name + ' · c’est parti !' + (def.time ? ' (' + def.time + ' s)' : ''));
}

// ------------------------------------------------------------------ défis prêts à jouer
const DEFIS = {
  sprint: { id: 'sprint', ico: '🏃', name: 'Sprint du Flon à la Cathédrale', start: 'europe', time: 120, reward: 350, steps: [{ t: 'goto', at: 'pepinet' }, { t: 'goto', at: 'palud' }, { t: 'goto', at: 'marche' }, { t: 'goto', at: 'cath' }] },
  rallye: { id: 'rallye', ico: '🏎️', name: 'Rallye de la Cité', start: 'belair', car: true, time: 150, reward: 600, steps: [{ t: 'goto', at: 'riponne' }, { t: 'goto', at: 'tunnel' }, { t: 'goto', at: 'bessieres' }, { t: 'goto', at: 'stf' }, { t: 'goto', at: 'luce' }] },
  descente: { id: 'descente', ico: '🚘', name: 'Descente vers la gare', start: 'chateau', car: true, time: 90, reward: 450, steps: [{ t: 'goto', at: 'cath' }, { t: 'goto', at: 'stf' }, { t: 'goto', at: 'luce' }] },
  reglement: { id: 'reglement', ico: '🥊', name: 'Règlement de comptes', start: 'centrale', reward: 700, steps: [{ t: 'fight', at: 'centrale', n: 3 }, { t: 'fight', at: 'palud', n: 4 }, { t: 'fight', at: 'riponne', n: 5 }] },
  evasion: { id: 'evasion', ico: '🚨', name: 'Échappe à la Garde Lémanique', start: 'europe', stars: 3, time: 180, reward: 650, steps: [{ t: 'escape' }] },
  poursuite: { id: 'poursuite', ico: '🚓', name: 'Course-poursuite jusqu’à la gare', start: 'riponne', car: true, stars: 2, time: 100, reward: 700, steps: [{ t: 'goto', at: 'stf' }, { t: 'goto', at: 'luce' }, { t: 'escape' }] },
  patrouille: { id: 'patrouille', ico: '👮', name: 'Patrouille avec la Garde', start: 'stf', reward: 800, steps: [{ t: 'fight', at: 'stf', n: 3 }, { t: 'fight', at: 'belair', n: 3 }, { t: 'fight', at: 'riponne', n: 4 }] },
  siege: { id: 'siege', ico: '🛡️', name: 'Tiens la Palud', start: 'palud', stars: 3, reward: 600, steps: [{ t: 'hold', dur: 60, stars: 3 }] },
};

// ------------------------------------------------------------------ lancer un mode (en jeu, à Lausanne)
function ensureGame(run, opts = {}) {
  close();
  const go = () => { pendingRun = { run, lausanne: opts.lausanne !== false, t: 0 }; };
  if (S.state === 'play' || S.state === 'cine') return go();
  $('title').classList.add('hidden');
  if (load()) { $('btn-continue').click(); return go(); }
  // pas encore de partie : personnage par défaut, sans le prologue
  $('btn-new').click(); $('btn-edgo').click(); try { const sp = supState(); sp.introSeen = sp.intro28 = true; } catch (e) {}
  go();
}
function pendingTick(dt) {
  if (!pendingRun) return; const r = pendingRun;
  if (S.state !== 'play' || document.body.classList.contains('prologue') || A.dialogOpen()) return;
  if (r.lausanne && trCur()) { if (!r.left) { r.left = true; leave(); } return; }
  if (A.inside && A.inside()) { if (!r.warned) { r.warned = true; A.toast('Sors d’abord du bâtiment pour lancer ce mode', true); } return; }
  r.t += dt; if (r.t < .6) return;
  pendingRun = null; try { r.run(); } catch (e) { console.warn('hub', e); A.toast('Ce mode ne démarre pas ici', true); }
}
const near = (x, z) => { if (A.pl.car && A.exitCar) A.exitCar(); A.teleport(x, z); };
const MODES = {
  libre: [
    { ico: '🏙️', name: 'Lausanne', d: 'La ville entière, du Flon à la Cathédrale, sans mission imposée.', run: () => ensureGame(() => { A.setMarker(); A.toast('🏙️ Monde libre · Lausanne est à toi'); }) },
    { ico: '🚆', name: 'Riviera en train', d: 'Vevey, Montreux, Villeneuve : choisis ta destination sur le quai.', run: () => ensureGame(async () => { const sc = await TRAINS_DBG.ensure('cff'); if (sc) { TRAINS_DBG.place(sc, sc.quai); A.toast('🚆 Quais de la gare · approche-toi du train et touche ACTION'); } }) },
    { ico: '🏠', name: 'Chez nous', d: 'L’appartement du Petit-Chêne, avec Leïla.', run: () => ensureGame(() => { const H = window.__APPART; if (H && H.st().met) H.goHome(); else A.toast('Rencontre d’abord Leïla dans le Mode Histoire', true); }, { lausanne: false }) },
    { ico: '🌀', name: 'Monde parallèle', d: 'L’archipel flottant au-dessus de la ville et ses Reflets.', run: () => ensureGame(() => PARA_DBG.enter()) },
    { ico: '🌆', name: 'Époques de Los Angeles', d: 'Neige, 2088, tempête, sunset, 1925, 2100.', run: () => ensureGame(() => MONDES_DBG.openMenu()) },
  ],
  courses: [
    { ico: '🏃', name: DEFIS.sprint.name, d: 'À pied, 4 points de passage, 120 s.', rec: 'sprint', run: () => ensureGame(() => startCh(DEFIS.sprint)) },
    { ico: '🏎️', name: DEFIS.rallye.name, d: 'En voiture, 5 points de passage, 150 s.', rec: 'rallye', run: () => ensureGame(() => startCh(DEFIS.rallye)) },
    { ico: '🚘', name: DEFIS.descente.name, d: 'Du Château à l’Avenue Sainte-Luce, 90 s.', rec: 'descente', run: () => ensureGame(() => startCh(DEFIS.descente)) },
    ...['Circuit de la Riponne', 'Plongeon de Saint-François', 'Tour de la Cité'].map((n, i) => ({ ico: '◎', name: n, d: 'Course d’anneaux dans le ciel (pouvoir de vol).', run: () => ensureGame(() => { const pd = ACT_DBG.pads()[i]; if (!pd) return A.toast('Course indisponible', true); near(pd.x + 1.5, pd.z); A.toast('◎ ' + n + ' · touche ACTION sur le cercle bleu pour partir'); }) })),
  ],
  action: [
    { ico: '🏟️', name: 'Arène de survie', d: 'Des vagues d’ennemis, un mini-boss toutes les 5 vagues.', run: () => ensureGame(() => { const p = AR_DBG.pads && AR_DBG.pads[0]; if (p) near(p.x, p.z); setTimeout(() => AR_DBG.startArena(A.pl), 300); }) },
    { ico: '🎯', name: 'Stand de tir', d: 'Cibles surprises, 45 secondes, bats ton record.', run: () => ensureGame(() => { const p = AR_DBG.pads && AR_DBG.pads[1]; if (p) near(p.x, p.z); setTimeout(() => AR_DBG.startTir(A.pl), 300); }) },
    { ico: '🥊', name: DEFIS.reglement.name, d: '3 bandes de voyous à nettoyer dans le centre.', rec: 'reglement', run: () => ensureGame(() => startCh(DEFIS.reglement)) },
    { ico: '🚚', name: 'Fourgon blindé', d: 'Un fourgon attaqué en pleine ville.', run: () => ensureGame(() => EV_DBG.start('fourgon')) },
    { ico: '⚡', name: 'Rival super-puissant', d: 'Un autre surhomme défie ta réputation.', run: () => ensureGame(() => EV_DBG.start('rival')) },
  ],
  police: [
    { ico: '🚨', name: DEFIS.evasion.name, d: '3 étoiles, 180 s pour les semer.', rec: 'evasion', run: () => ensureGame(() => startCh(DEFIS.evasion)) },
    { ico: '🚓', name: DEFIS.poursuite.name, d: 'En voiture avec 2 étoiles, puis disparais.', rec: 'poursuite', run: () => ensureGame(() => startCh(DEFIS.poursuite)) },
    { ico: '👮', name: DEFIS.patrouille.name, d: 'Côté héros : aide la Garde contre 3 bandes.', rec: 'patrouille', run: () => ensureGame(() => startCh(DEFIS.patrouille)) },
    { ico: '🛡️', name: DEFIS.siege.name, d: 'Tiens 60 s sur la Palud face à la Garde.', rec: 'siege', run: () => ensureGame(() => startCh(DEFIS.siege)) },
  ],
  mini: [
    { ico: '📺', name: 'Mes jeux', d: 'Foudre FC Match 3D, Profesia, Monde parallèle : les jeux de la télé de l’appart.', run: () => { close(); openJeux(() => { if (S.state === 'title') open(); }); } },
    ...[['vol', '🦸', 'Vol au-dessus du Léman'], ['garde', '⛪', 'Garde de la Cathédrale'], ['memo', '🃏', 'Mémoire des Jetons'], ['quiz', '❓', 'Quiz de Lausanne']].map(([id, ico, n]) => ({ ico, name: n, d: 'Mini-jeu en plein écran.', run: () => { close(); MONDES_DBG.startGame(id); watchMondes(); } })),
    ...[{ id: 'run', name: 'Foudre Run', col: '#ffd36a', hint: 'Touche l’écran ou Espace pour sauter les obstacles' }, { id: 'met', name: 'Pluie de météores', col: '#ff6a4a', hint: 'Garde le doigt à gauche ou à droite (ou ← →) pour esquiver' }, { id: 'ref', name: 'Réflexe Éclair', col: '#5ad8ff', hint: 'Touche les cases qui s’allument, le plus vite possible' }]
      .map(gm => ({ ico: '🕹️', name: gm.name, d: 'Borne d’arcade · 10 CHF la partie.', run: () => ensureGame(() => ARC_DBG.startGame(gm), { lausanne: false }) })),
    { ico: '⌚', name: 'La montre de l’horloger', d: 'Synchronise deux battements à l’oreille.', run: () => ensureGame(() => SOUV_DBG.watchGame(ok => ok && SOUV_DBG.reward('w')), { lausanne: false }) },
    { ico: '🎫', name: 'Les billets du Flon', d: 'Trouve le trajet impossible.', run: () => ensureGame(() => SOUV_DBG.ticketGame(ok => ok && SOUV_DBG.reward('t')), { lausanne: false }) },
    { ico: '🚌', name: 'Le dernier bus', d: 'Conduis le trolleybus en douceur sous la pluie.', run: () => ensureGame(() => SOUV_DBG.busGame(ok => ok && SOUV_DBG.reward('b')), { lausanne: false }) },
  ],
  hero: [
    { ico: '🆘', name: 'Sauvetage', d: 'Quelqu’un tombe dans le vide : vole à son secours.', run: () => ensureGame(() => EV_DBG.start('chute')) },
    { ico: '📜', name: 'Chroniques du Léman', d: 'Quatre aventures à étapes, puis la vraie fin du jeu.', run: () => ensureGame(() => A.toast('📜 Les Chroniques commencent aux « ! » violets sur la carte')) },
  ],
};
let mondesW = 0;
function watchMondes() { mondesW = 1; }

// ------------------------------------------------------------------ créateur d'aventures
const TYPES = { pied: ['🏃 Course à pied', 'goto'], voiture: ['🏎️ Course en voiture', 'goto'], combat: ['🥊 Combat', 'fight'], police: ['🚨 Évasion', 'goto'] };
function advs() { return LS('lzs-aventures') || []; }
function advDef(a) {
  const steps = a.pts.slice(1).map(k => ({ t: TYPES[a.type][1], at: k, n: a.foes || 3 }));
  if (a.type === 'combat') steps.unshift({ t: 'fight', at: a.pts[0], n: a.foes || 3 });
  if (a.type === 'police') steps.push({ t: 'escape' });
  return { id: 'adv-' + a.id, ico: TYPES[a.type][0].split(' ')[0], name: a.name, start: a.pts[0], car: a.type === 'voiture' || (a.type === 'police' && a.car), stars: a.type === 'police' ? a.stars || 2 : 0, time: a.time || 0, reward: 150 + steps.length * 120 + (a.time ? 100 : 0) + (a.type === 'combat' ? (a.foes || 3) * 60 : 0), steps };
}
let draft = null;
function showCreator() {
  const L = advs(), R = recs();
  ov.querySelector('.hb-scroll').innerHTML = `<div class="hb-sec"><div class="hb-st"><button type="button" class="hb-back">‹ Menu</button><h3>✏️ Création d’aventure</h3></div>
  <p class="hb-p">Invente ton propre défi dans Lausanne : choisis le type, les lieux dans l’ordre, le chrono et la difficulté. Tes aventures sont gardées sur ce téléphone et se rejouent quand tu veux.</p>
  <button type="button" class="hb-go hb-new">＋ Nouvelle aventure</button>
  <div class="hb-list">${L.length ? L.map(a => `<div class="hb-adv"><b>${esc(TYPES[a.type][0])} · ${esc(a.name)}</b><span>${a.pts.map(k => esc(SPOTS[k][0])).join(' → ')}${a.time ? ' · ' + a.time + ' s' : ''}${R['adv-' + a.id] ? ' · record ' + R['adv-' + a.id] + ' s' : ''}</span><div><button type="button" data-play="${a.id}">▶ Jouer</button><button type="button" data-edit="${a.id}">Modifier</button><button type="button" data-del="${a.id}">Supprimer</button></div></div>`).join('') : '<p class="hb-p" style="opacity:.6">Aucune aventure pour l’instant.</p>'}</div></div>`;
  const sc = ov.querySelector('.hb-scroll'); sc.scrollTop = 0;
  sc.querySelector('.hb-back').onclick = () => render();
  sc.querySelector('.hb-new').onclick = () => { draft = { id: Date.now().toString(36), name: 'Mon aventure', type: 'pied', pts: ['europe', 'palud', 'cath'], time: 90, foes: 3, stars: 2 }; showEditor(); };
  sc.querySelectorAll('[data-play]').forEach(b => b.onclick = () => { const a = advs().find(x => x.id === b.dataset.play); if (a) ensureGame(() => startCh(advDef(a))); });
  sc.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { draft = { ...advs().find(x => x.id === b.dataset.edit) }; showEditor(); });
  sc.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (!confirm('Supprimer cette aventure ?')) return; LSset('lzs-aventures', advs().filter(x => x.id !== b.dataset.del)); showCreator(); });
}
function showEditor() {
  const d = draft, sc = ov.querySelector('.hb-scroll');
  const chip = (k, on, attr) => `<button type="button" class="hb-chip${on ? ' on' : ''}" ${attr}="${k}">`;
  sc.innerHTML = `<div class="hb-sec"><div class="hb-st"><button type="button" class="hb-back">‹ Mes aventures</button><h3>✏️ ${esc(d.name)}</h3></div>
  <label class="hb-l">Nom<input class="hb-in" maxlength="40" value="${esc(d.name)}"></label>
  <div class="hb-l">Type</div><div class="hb-chips">${Object.entries(TYPES).map(([k, v]) => chip(k, d.type === k, 'data-type') + v[0] + '</button>').join('')}</div>
  <div class="hb-l">Lieux, dans l’ordre (${d.pts.length}/6) : <b>${d.pts.map(k => esc(SPOTS[k][0])).join(' → ') || '—'}</b> <button type="button" class="hb-mini hb-clear">Effacer</button></div>
  <div class="hb-chips">${Object.entries(SPOTS).map(([k, v]) => chip(k, d.pts.includes(k), 'data-pt') + esc(v[0]) + '</button>').join('')}</div>
  <div class="hb-l">Chrono</div><div class="hb-chips">${[0, 60, 90, 120, 180, 240].map(t => chip(t, d.time === t, 'data-time') + (t ? t + ' s' : 'Sans chrono') + '</button>').join('')}</div>
  ${d.type === 'combat' ? `<div class="hb-l">Voyous par lieu</div><div class="hb-chips">${[2, 3, 4, 5, 6].map(n => chip(n, d.foes === n, 'data-foes') + n + '</button>').join('')}</div>` : ''}
  ${d.type === 'police' ? `<div class="hb-l">Étoiles de recherche au départ</div><div class="hb-chips">${[1, 2, 3, 4, 5].map(n => chip(n, d.stars === n, 'data-stars') + '★'.repeat(n) + '</button>').join('')}</div><div class="hb-chips">${chip('car', !!d.car, 'data-car')}🚗 Avec une voiture</button></div>` : ''}
  <div class="hb-row"><button type="button" class="hb-go hb-save">💾 Enregistrer</button><button type="button" class="hb-go alt hb-test">▶ Enregistrer et jouer</button></div></div>`;
  sc.scrollTop = 0;
  const re = () => showEditor();
  sc.querySelector('.hb-back').onclick = () => showCreator();
  sc.querySelector('.hb-in').oninput = e => { d.name = e.target.value || 'Mon aventure'; };
  sc.querySelectorAll('[data-type]').forEach(b => b.onclick = () => { d.type = b.dataset.type; re(); });
  sc.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { const k = b.dataset.pt, i = d.pts.indexOf(k); if (i >= 0) d.pts.splice(i, 1); else if (d.pts.length < 6) d.pts.push(k); re(); });
  sc.querySelector('.hb-clear').onclick = () => { d.pts = []; re(); };
  sc.querySelectorAll('[data-time]').forEach(b => b.onclick = () => { d.time = +b.dataset.time; re(); });
  sc.querySelectorAll('[data-foes]').forEach(b => b.onclick = () => { d.foes = +b.dataset.foes; re(); });
  sc.querySelectorAll('[data-stars]').forEach(b => b.onclick = () => { d.stars = +b.dataset.stars; re(); });
  sc.querySelectorAll('[data-car]').forEach(b => b.onclick = () => { d.car = !d.car; re(); });
  const saveIt = () => { if (d.pts.length < (d.type === 'combat' || d.type === 'police' ? 1 : 2)) { alert('Choisis au moins ' + (d.type === 'combat' || d.type === 'police' ? 'un lieu' : 'deux lieux') + '.'); return false; } const L = advs().filter(x => x.id !== d.id); L.unshift({ ...d }); LSset('lzs-aventures', L.slice(0, 30)); return true; };
  sc.querySelector('.hb-save').onclick = () => { if (saveIt()) showCreator(); };
  sc.querySelector('.hb-test').onclick = () => { if (saveIt()) ensureGame(() => startCh(advDef(d))); };
}

// ------------------------------------------------------------------ la Ligne du Léman (Mode Histoire)
const LINE = [
  { id: 'lausanne', name: 'Lausanne', ico: '🏙️', tag: 'Chapitre 1 · Le retour au Flon' },
  { id: 'vevey', name: 'Vevey', ico: '🍇', tag: 'Chapitre 2 · La Grand-Place et le Chapelier' },
  { id: 'montreux', name: 'Montreux', ico: '🎷', tag: 'Chapitre 3 · Le filleul du Don' },
  { id: 'villeneuve', name: 'Villeneuve', ico: '⚓', tag: 'Chapitre 4 · Le Loup du Chablais' },
  { id: 'bataille', name: 'Bataille du Léman', ico: '⚔️', tag: 'Finale · à bord de « L’Étoile du Léman »' },
];
// v50 : un autre module peut ajouter son chapitre à la ligne (ex. { id, name, ico, tag, before: 'lausanne', state: () => ({ done, n, next: { title } }), play() {}, open() {} })
function addChapter(def) { const i = LINE.findIndex(c => c.id === def.id); if (i >= 0) LINE.splice(i, 1); const b = def.before ? LINE.findIndex(c => c.id === def.before) : -1; if (b >= 0) LINE.splice(b, 0, def); else LINE.push(def); if (hubOpen()) render(); }
function chapterState() {
  const D = window.STORY_DBG; const out = {};
  for (const c of LINE) {
    let J = [];
    try { if (c.id === 'lausanne') J = D.lauJournal().filter(q => q.kind === 'Histoire' || q.kind === 'Saga'); else if (c.id === 'bataille') J = D.rivJournal('montreux').filter(q => q.kind === 'Guerre'); else J = D.rivJournal(c.id).filter(q => q.kind === 'Histoire'); } catch (e) {}
    if (c.state) { try { out[c.id] = { done: 0, n: 0, ...c.state() }; } catch (e) { out[c.id] = { done: 0, n: 0 }; } continue; }
    const done = J.filter(q => q.state === 'done').length; out[c.id] = { done, n: J.length, open: J.some(q => q.state === 'open'), next: J.find(q => q.state === 'open') };
  }
  return out;
}
function nextChapter(st) { for (const c of LINE) { const s = st[c.id]; if (s.n && s.done < s.n) return c; } return LINE[0]; }
function playChapter(id) { const X = LINE.find(c => c.id === id); if (X && X.play) { close(); return X.play(); } const D = window.STORY_DBG; if (!D) return; close(); D.play(id === 'bataille' ? 'montreux' : id, false); }
function openChapter(id) { const X = LINE.find(c => c.id === id); if (X && (X.open || X.play)) { close(); return (X.open || X.play)(); } const D = window.STORY_DBG; if (!D) return; close(); D.open('cities'); D.showCity(id === 'bataille' ? 'montreux' : id); }

// ------------------------------------------------------------------ rendu du menu
const CSS = `
#hub{position:fixed;inset:0;z-index:45;color:#f4f1ea;font-family:var(--body,system-ui),sans-serif;background:radial-gradient(120% 80% at 10% 0%,#1c2a44 0%,#0a0d14 55%,#05070a 100%);display:flex;flex-direction:column}
#hub.hidden{display:none}
#hub .hb-top{display:flex;align-items:center;gap:10px;padding:calc(8px + env(safe-area-inset-top)) calc(14px + env(safe-area-inset-right)) 8px calc(14px + env(safe-area-inset-left));border-bottom:1px solid #ffffff14;background:#05070acc;backdrop-filter:blur(6px);flex:none}
#hub .hb-logo{flex:1;min-width:0;line-height:1}#hub .hb-logo small{display:block;font-size:10px;letter-spacing:.32em;color:var(--gold2,#e9c98a)}#hub .hb-logo b{font-family:var(--serif,serif);font-size:clamp(18px,3.4vw,26px);letter-spacing:.12em;color:var(--gold,#d9b46a)}
#hub .hb-top button{font:inherit;font-weight:700;font-size:12px;color:#fff;background:#ffffff10;border:1px solid #ffffff22;border-radius:10px;padding:8px 11px;min-height:36px;cursor:pointer;white-space:nowrap}
#hub .hb-scroll{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px calc(14px + env(safe-area-inset-right)) 24px calc(14px + env(safe-area-inset-left));scroll-behavior:smooth}
#hub .hb-story{position:relative;border-radius:18px;overflow:hidden;border:1px solid #d9b46a66;background:linear-gradient(100deg,#05070af5 0%,#05070acc 45%,#05070a55 80%),url(img/intro-lausanne.jpg) center/cover,#1a1008;padding:16px 18px 14px;box-shadow:0 14px 40px #0009}
#hub .hb-story .k{font-size:11px;letter-spacing:.3em;color:var(--gold2,#e9c98a);font-weight:700}
#hub .hb-story h2{font-family:var(--serif,serif);color:var(--gold,#d9b46a);font-size:clamp(24px,5vw,40px);margin:2px 0 2px;letter-spacing:.08em}
#hub .hb-story p{margin:0 0 10px;max-width:640px;font-size:clamp(12.5px,1.8vw,15px);line-height:1.4;color:#f4f1eadd}
#hub .hb-line{display:flex;align-items:flex-start;gap:0;margin:8px 0 12px;overflow-x:auto;padding:4px 2px 6px}
#hub .hb-stn{flex:1 0 92px;display:flex;flex-direction:column;align-items:center;text-align:center;position:relative;cursor:pointer;font:inherit;color:inherit;background:none;border:0;padding:0 4px}
#hub .hb-stn:before{content:'';position:absolute;top:15px;left:-50%;width:100%;height:4px;background:#ffffff26;z-index:0}#hub .hb-stn:first-child:before{display:none}
#hub .hb-stn.done:before,#hub .hb-stn.cur:before{background:linear-gradient(90deg,#d9b46a,#e9c98a)}
#hub .hb-stn i{position:relative;z-index:1;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:16px;background:#151a24;border:2px solid #ffffff33}
#hub .hb-stn.done i{background:#d9b46a;border-color:#f1d9a0}#hub .hb-stn.cur i{border-color:#ffd36a;box-shadow:0 0 0 4px #ffd36a33,0 0 18px #ffd36a88;animation:hbP 1.6s infinite}
#hub .hb-stn b{margin-top:5px;font-size:12.5px;letter-spacing:.04em}#hub .hb-stn small{font-size:10.5px;color:#f4f1ea99}
@keyframes hbP{50%{box-shadow:0 0 0 8px #ffd36a11,0 0 24px #ffd36aaa}}
#hub .hb-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#hub .hb-go{font:inherit;font-weight:800;font-size:15px;letter-spacing:.04em;color:#1a1206;background:linear-gradient(180deg,#f1d08a,#c59a46);border:1px solid #f6e2b0;border-radius:12px;padding:11px 18px;min-height:44px;cursor:pointer;box-shadow:0 6px 18px #c59a4644}
#hub .hb-go.alt{color:#fff;background:#ffffff12;border-color:#ffffff33;box-shadow:none;font-weight:700;font-size:13.5px}
#hub .hb-go small{display:block;font-weight:600;font-size:11px;opacity:.75;letter-spacing:0}
#hub .hb-sec{margin-top:18px}
#hub .hb-st{display:flex;align-items:baseline;gap:10px;margin:0 2px 8px}#hub .hb-st h3{margin:0;font-family:var(--serif,serif);color:var(--gold,#d9b46a);font-size:15px;letter-spacing:.16em;text-transform:uppercase}#hub .hb-st span{font-size:11.5px;color:#f4f1ea88}
#hub .hb-st .hb-back{font:inherit;font-weight:700;font-size:12px;color:#fff;background:#ffffff10;border:1px solid #ffffff22;border-radius:9px;padding:6px 10px;cursor:pointer}
#hub .hb-cards{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(168px,23%);gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding:2px 2px 8px}
@media (max-width:560px){#hub .hb-cards{grid-auto-columns:62%}#hub .hb-stn{flex:1 0 62px;padding:0 1px}#hub .hb-stn b{font-size:10.5px;letter-spacing:0}#hub .hb-stn i{width:30px;height:30px;font-size:14px}#hub .hb-stn:before{top:13px}}
#hub .hb-card{scroll-snap-align:start;text-align:left;font:inherit;color:inherit;cursor:pointer;border-radius:14px;padding:11px 12px;min-height:112px;display:flex;flex-direction:column;gap:3px;border:1px solid #ffffff1c;background:linear-gradient(160deg,var(--c1,#1d2638),var(--c2,#0d1119));transition:transform .12s,border-color .12s;position:relative}
#hub .hb-card:hover,#hub .hb-card:focus-visible{border-color:#d9b46a;transform:translateY(-2px)}#hub .hb-card:active{transform:scale(.97)}
#hub .hb-card .ic{font-size:26px;line-height:1.1}#hub .hb-card b{font-size:14.5px;line-height:1.2}#hub .hb-card span{font-size:11.5px;line-height:1.35;color:#f4f1eaaa}
#hub .hb-card em{position:absolute;top:9px;right:10px;font-style:normal;font-size:10px;font-weight:700;color:#1a1206;background:#d9b46a;border-radius:6px;padding:2px 6px}
#hub .hb-chap .hb-card{min-height:96px}#hub .hb-chap .hb-card .bar{height:4px;border-radius:2px;background:#ffffff1c;margin-top:auto;overflow:hidden}#hub .hb-chap .hb-card .bar i{display:block;height:100%;background:#d9b46a}
#hub .hb-p{font-size:13px;line-height:1.45;color:#f4f1eacc;margin:0 2px 10px;max-width:760px}
#hub .hb-list{display:flex;flex-direction:column;gap:8px;margin-top:12px}
#hub .hb-adv{border:1px solid #ffffff1c;border-radius:12px;padding:9px 11px;background:#ffffff08;display:flex;flex-direction:column;gap:3px}#hub .hb-adv span{font-size:12px;color:#f4f1ea99}
#hub .hb-adv div{display:flex;gap:6px;margin-top:4px;flex-wrap:wrap}#hub .hb-adv button,#hub .hb-mini{font:inherit;font-size:12px;font-weight:700;color:#fff;background:#ffffff12;border:1px solid #ffffff2a;border-radius:8px;padding:6px 10px;cursor:pointer}
#hub .hb-l{display:block;font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--gold2,#e9c98a);margin:12px 2px 6px}#hub .hb-l b{color:#fff;font-weight:600;letter-spacing:0}
#hub .hb-in{display:block;width:100%;max-width:420px;margin-top:5px;font:inherit;font-size:15px;color:#fff;background:#0b0f17;border:1px solid #ffffff33;border-radius:10px;padding:9px 11px}
#hub .hb-chips{display:flex;flex-wrap:wrap;gap:6px}
#hub .hb-chip{font:inherit;font-size:12.5px;color:#fff;background:#ffffff0d;border:1px solid #ffffff26;border-radius:20px;padding:7px 11px;cursor:pointer;min-height:34px}#hub .hb-chip.on{background:#d9b46a;color:#1a1206;border-color:#f1d9a0;font-weight:700}
#hub .hb-foot{margin-top:22px;font-size:11px;color:#f4f1ea66;text-align:center}
#hub-ch{position:fixed;top:calc(6px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:31;display:flex;align-items:center;gap:8px;background:#0a0d14e6;border:1px solid #d9b46a88;border-radius:12px;padding:6px 8px 6px 12px;color:#fff;font:600 12.5px var(--body,system-ui),sans-serif;max-width:90vw}
#hub-ch.hidden{display:none}#hub-ch b{color:#ffd36a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:42vw}#hub-ch span{opacity:.85;white-space:nowrap}#hub-ch button{font:inherit;font-size:11px;color:#fff;background:#c8102e;border:0;border-radius:8px;padding:5px 8px;cursor:pointer}
`;
function card(m, i, sec) { const R = recs(); return `<button type="button" class="hb-card" data-sec="${sec}" data-i="${i}" style="--c1:${m.c1 || ''};--c2:${m.c2 || ''}">${m.rec && R[m.rec] ? `<em>record ${R[m.rec]} s</em>` : ''}<span class="ic">${m.ico}</span><b>${esc(m.name)}</b><span>${esc(m.d)}</span></button>`; }
const SECS = [
  ['libre', '🌍 Monde libre', 'Explore sans contrainte', '#1d3a2e', '#0b1712'],
  ['creer', '✏️ Création d’aventure', 'Invente tes propres défis', '#3a2a14', '#140e06'],
  ['courses', '🏁 Courses', 'Chrono, voitures et anneaux dans le ciel', '#1a2a48', '#080e1c'],
  ['action', '💥 Action', 'Combats, arène et coups durs', '#4a1a1a', '#1a0808'],
  ['police', '🚨 Police', 'La Garde Lémanique, d’un côté ou de l’autre', '#14284a', '#060c1a'],
  ['mini', '🎮 Mini-jeux', 'Des parties rapides', '#2e1a48', '#0e0818'],
  ['hero', '🦸 Super-héros', 'Sauvetages et grandes aventures', '#3a3414', '#141206'],
];
function render() {
  if (!ov) return; const st = chapterState(), nx = nextChapter(st), save = load(), inGame = S.state === 'play' || S.state === 'cine';
  const tot = LINE.reduce((a, c) => a + st[c.id].done, 0), all = LINE.reduce((a, c) => a + st[c.id].n, 0);
  const stations = LINE.map(c => { const s = st[c.id], cls = s.n && s.done >= s.n ? 'done' : c.id === nx.id ? 'cur' : ''; return `<button type="button" class="hb-stn ${cls}" data-chap="${c.id}"><i>${cls === 'done' ? '✓' : c.ico}</i><b>${c.name}</b><small>${s.done}/${s.n}</small></button>`; }).join('');
  const nextQ = st[nx.id].next;
  const chapCards = LINE.map(c => { const s = st[c.id]; return `<button type="button" class="hb-card" data-chapcard="${c.id}" style="--c1:#2a2010;--c2:#0c0905"><span class="ic">${c.ico}</span><b>${c.name}</b><span>${c.tag}</span><div class="bar"><i style="width:${s.n ? Math.round(s.done / s.n * 100) : 0}%"></i></div></button>`; }).join('');
  const secs = SECS.map(([k, t, sub, c1, c2]) => {
    let cards;
    if (k === 'creer') { const L = advs(); cards = `<button type="button" class="hb-card" data-creer="1" style="--c1:${c1};--c2:${c2}"><span class="ic">＋</span><b>Créer une aventure</b><span>Lieux, chrono, voyous, étoiles de police : à toi de jouer.</span></button>` + L.slice(0, 8).map(a => `<button type="button" class="hb-card" data-adv="${a.id}" style="--c1:${c1};--c2:${c2}"><span class="ic">${TYPES[a.type][0].split(' ')[0]}</span><b>${esc(a.name)}</b><span>${a.pts.map(k => esc(SPOTS[k][0])).join(' → ')}</span></button>`).join('') + (L.length ? `<button type="button" class="hb-card" data-creer="1" style="--c1:${c1};--c2:${c2}"><span class="ic">📂</span><b>Mes aventures</b><span>Modifier, supprimer, rejouer.</span></button>` : ''); }
    else cards = MODES[k].map((m, i) => card({ ...m, c1, c2 }, i, k)).join('');
    return `<div class="hb-sec"><div class="hb-st"><h3>${t}</h3><span>${sub}</span></div><div class="hb-cards">${cards}</div></div>`;
  }).join('');
  ov.querySelector('.hb-scroll').innerHTML = `
  <div class="hb-story"><div class="k">MODE HISTOIRE · ${tot}/${all} MISSIONS</div><h2>La Ligne du Léman</h2>
  <p>Une seule histoire, de Lausanne à Villeneuve. Tu reprends le Flon, puis tu prends le train vers Vevey, Montreux et Villeneuve pour faire tomber les gangs de la Riviera, jusqu’à la grande bataille sur le lac.</p>
  <div class="hb-line">${stations}</div>
  <div class="hb-row"><button type="button" class="hb-go hb-cont">▶ ${save || inGame ? 'Continuer l’histoire' : 'Commencer l’histoire'}<small>${nx.tag}${nextQ && !nx.tag.includes(nextQ.title) ? ' · ' + esc(nextQ.title) : ''}</small></button>
  ${!inGame ? '<button type="button" class="hb-go alt hb-newg">Nouvelle partie</button>' : ''}<button type="button" class="hb-go alt hb-intro">Revoir l’intro</button></div></div>
  ${sermentsHub()}
  <div class="hb-sec hb-chap"><div class="hb-st"><h3>📖 Chapitres</h3><span>Choisis ton personnage et rejoue un chapitre</span></div><div class="hb-cards">${chapCards}</div></div>
  ${secs}
  <div class="hb-foot">Mafia Hero Lausanne · fais défiler pour voir tous les modes</div>`;
  const sc = ov.querySelector('.hb-scroll');
  sc.querySelector('.hb-cont').onclick = () => {
    if (!save && !inGame) return playChapter(nx.id);
    close();
    if (!inGame) $('btn-continue').click();
  };
  const ng = sc.querySelector('.hb-newg'); if (ng) ng.onclick = () => { if (save && !confirm('Commencer une nouvelle partie ? L’ancienne sauvegarde sera remplacée quand tu sauvegardes.')) return; close(); $('title').classList.add('hidden'); $('btn-new').click(); };
  try { sermentsHubBind(sc, ensureGame); } catch (e) { console.warn('serments', e); }
  sc.querySelector('.hb-intro').onclick = () => { close(); window.STORY_DBG && window.STORY_DBG.open('intro'); };
  sc.querySelectorAll('[data-chap]').forEach(b => b.onclick = () => openChapter(b.dataset.chap));
  sc.querySelectorAll('[data-chapcard]').forEach(b => b.onclick = () => openChapter(b.dataset.chapcard));
  sc.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => MODES[b.dataset.sec][+b.dataset.i].run());
  sc.querySelectorAll('[data-creer]').forEach(b => b.onclick = () => showCreator());
  sc.querySelectorAll('[data-adv]').forEach(b => b.onclick = () => { const a = advs().find(x => x.id === b.dataset.adv); if (a) ensureGame(() => startCh(advDef(a))); });
  const top = ov.querySelector('.hb-top'); top.querySelector('.hb-x').style.display = inGame ? '' : 'none';
}
function build() {
  const st = document.createElement('style'); st.textContent = CSS; document.body.appendChild(st);
  ov = document.createElement('div'); ov.id = 'hub'; ov.className = 'hidden';
  ov.innerHTML = `<div class="hb-top"><div class="hb-logo"><small>MAFIA HERO</small><b>LAUSANNE</b></div><button type="button" class="hb-fs">Plein écran</button><button type="button" class="hb-opt">Options</button><button type="button" class="hb-x">✕ Reprendre</button></div><div class="hb-scroll"></div>`;
  document.body.appendChild(ov);
  ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(ev => ov.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
  ov.querySelector('.hb-fs').onclick = () => $('btn-fs') && $('btn-fs').click();
  ov.querySelector('.hb-opt').onclick = () => { if (S.state === 'play' || S.state === 'cine') { close(); A.toast('Options : MENU › Empire (graphismes, sauvegarde)'); return; } close(true); };
  ov.querySelector('.hb-x').onclick = () => close();
  // bouton « Modes » dans le menu du haut, et « MENU PRINCIPAL » sur l'écran titre classique
  const tb = $('topbtns'); if (tb && !$('btn-modes')) { const b = document.createElement('button'); b.className = 'tb'; b.id = 'btn-modes'; b.type = 'button'; b.textContent = 'Modes'; b.onclick = e => { e.stopPropagation(); open(); }; tb.prepend(b); }
  const menu = document.querySelector('#title .menu'); if (menu && !$('btn-hub')) { const b = document.createElement('button'); b.className = 'btn primary'; b.id = 'btn-hub'; b.type = 'button'; b.textContent = 'MENU PRINCIPAL'; b.onclick = () => open(); menu.prepend(b); }
}
export function open() { if (!ov) return; render(); ov.classList.remove('hidden'); ov.querySelector('.hb-scroll').scrollTop = 0; }
// toTitle : montre l'écran titre classique (options, crédits) au lieu de rien
function close(toTitle) { if (!ov) return; ov.classList.add('hidden'); if (toTitle) $('title').classList.remove('hidden'); }
export const hubOpen = () => !!(ov && !ov.classList.contains('hidden'));
let last = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (now - (last || now)) / 1000); last = now; if (!A) return;
  pendingTick(dt); tickCh(dt);
  if (mondesW && MONDES_DBG.game) mondesW = 2; else if (mondesW === 2 && !MONDES_DBG.game) { mondesW = 0; const m = $('mondes'); if (m) m.classList.add('hidden'); if (S.state === 'title') open(); }
}
export function initHub(api) {
  A = api; build(); requestAnimationFrame(loop);
  window.__HUB = { addChapter, LINE, open, close, hubOpen, startCh, DEFIS, MODES, advs, advDef, chapterState, get ch() { return ch; }, showCreator };
}
