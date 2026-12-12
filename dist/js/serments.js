// « Les Deux Serments » (12 déc. 2026) : la campagne en cinq chapitres de Loz’Angeles Super.
// Ouchy → Lausanne (Velvet Vice) → Vevey (le rival Ressac) → Montreux (le lac) → Villeneuve (les deux serments).
// Tout l'état est dans S.sup.serm (sauvegarde existante). Rien n'est retiré aux autres histoires.
// Voir CAMPAGNE-DEUX-SERMENTS.md à la racine du dépôt.
import { THREE, scene, clamp, rand } from './core.js';
import { S, addMoney, SAVE_KEY } from './game.js';
import { W, groundAt } from './world.js';
import { PL } from './mission.js';
import { HOSTILES, makeHostile, removeHostile } from './weapons.js';
import { makeHuman, animate } from './human.js';
import { supState, damageHostile, ring, emit } from './powers.js';
import { trCur, goTo, leave, dryIn } from './trains.js';
import { INT } from './interiors.js';
import { aviationActive, aviationPoi } from './aviation.js';
import { BATEAU } from './bateau.js';

let A = null, ready = false;
const GOLD = '#ffd36a', BLUE = '#7ac8f0', PURPLE = '#c07af0', LEILA = '#ff8fb8';
const CK = { veil: '#7ac8f0', pacte: '#c07af0', libre: '#ffd36a' };
const st = () => {
  const s = supState();
  if (!s.serm) s.serm = { v: 1, started: false, introSeen: false, ch: 0, step: 0, done: [], choice: {}, promises: [], rel: { veil: 0, pacte: 0, libre: 0 }, clues: [], paid: [], seen: [], ending: null, recon: false, runs: 0, active: false };
  const m = s.serm; m.rel = m.rel || { veil: 0, pacte: 0, libre: 0 }; m.choice = m.choice || {}; m.paid = m.paid || []; m.seen = m.seen || []; m.clues = m.clues || []; m.promises = m.promises || []; m.done = m.done || [];
  return m;
};
const ch = k => st().choice[k];
const rel = (k, v) => { const m = st(); m.rel[k] = clamp((m.rel[k] || 0) + v, -10, 10); };
const clue = (id, txt) => { const m = st(); if (!m.clues.some(c => c.id === id)) { m.clues.push({ id, txt }); A.toast('🔎 Indice : ' + txt); } };
const promise = (id, to, txt) => { const m = st(); if (!m.promises.some(p => p.id === id)) m.promises.push({ id, to, txt, kept: null }); };
const keep = (id, v = true) => { const p = st().promises.find(q => q.id === id); if (p && p.kept === null) { p.kept = v; rel(p.to, v ? 1 : -2); A.toast((v ? '🤝 Promesse tenue : ' : '💔 Promesse rompue : ') + p.txt); } };
const pay = (key, chf, why) => { const m = st(); if (m.paid.includes(key)) return false; m.paid.push(key); addMoney(chf, why); A.toast('+' + chf.toLocaleString('fr-CH') + ' CHF · ' + why); return true; };
const commit = () => { try { A.commitPosition && A.commitPosition(); } catch (e) {} };

// ================================================================== personnages
const LOOK = {
  noe: { skin: 1, hair: 0, hairCol: 4, beard: 2, build: 1, outfit: 5 },
  coureur: { skin: 2, hair: 3, hairCol: 0, beard: 0, build: 0, outfit: 2 },
  mira: { skin: 3, hair: 1, hairCol: 0, build: 0, outfit: 4 },
  vartan: { skin: 0, hair: 0, hairCol: 1, beard: 1, build: 1, outfit: 2 },
  helene: { skin: 0, hair: 1, hairCol: 3, build: 0, outfit: 1 },
  pittet: { skin: 0, hair: 2, hairCol: 5, build: 1, outfit: 6 },
  morel: { skin: 0, hair: 2, hairCol: 0, build: 0, outfit: 1 },
  luciano: { skin: 1, hair: 0, hairCol: 0, beard: 1, build: 1, outfit: 2 },
  nadia: { skin: 4, hair: 1, hairCol: 2, build: 0, outfit: 3 },
  orsini: { skin: 0, hair: 1, hairCol: 0, build: 0, outfit: 2 },
  boree: { skin: 0, hair: 3, hairCol: 0, build: 2, outfit: 1 },
  ressac: { skin: 2, hair: 0, hairCol: 0, beard: 0, build: 2, outfit: 0 },
  hs: { skin: 0, hair: 0, hairCol: 5, beard: 1, build: 1, outfit: 2 },
  marchand: { skin: 1, hair: 0, hairCol: 1, beard: 1, build: 2, outfit: 5 },
  passant: { skin: 2, hair: 1, hairCol: 2, build: 1, outfit: 6 },
  leila: { skin: 1, hair: 1, hairCol: 0, build: 0, outfit: 4 },
};
const WHO = {
  noe: ['Noé Chappuis', '#cfe3a0'], coureur: ['Le coureur', '#bbbbbb'], mira: ['Mira', '#ff9fd2'], vartan: ['Lucien Vartan', PURPLE],
  helene: ['Hélène, croupière', '#e6c27a'], pittet: ['Mme Pittet, kiosque', '#9fd3c7'], morel: ['Inspectrice Morel', BLUE], luciano: ['Luciano Bianchi', '#d8b45a'],
  nadia: ['Nadia la faussaire', '#ffb36a'], orsini: ['Madame Orsini', PURPLE], boree: ['Borée du Léman', '#67d8ff'], ressac: ['Ressac', '#3fb6ff'],
  hs: ['H.S.', '#e8e2d4'], marchand: ['Le marchand', '#f0c080'], passant: ['Une passante', '#dddddd'], leila: ['Leïla', LEILA], kaito: ['Kaito', GOLD],
  rec: ['Récit', '#f4ecdc'],
};
const L = (k, txt) => ({ who: WHO[k][0], col: WHO[k][1], txt });
const K = txt => L('kaito', txt);
const nextContact = () => ch('c2') === 'vartan' ? 'luciano' : ch('c2') === 'carnet' ? 'nadia' : 'morel';
const lender = () => ch('c2') === 'vartan' ? 'luciano' : ch('c2') === 'carnet' ? 'nadia' : 'morel';

// ================================================================== la révélation (bloc à part, à remplacer si « Plus que mille » est retrouvée)
export const REVELATION = {
  name: 'Henri Sauvain', alias: 'H.S., le Notaire',
  lines: [
    L('hs', 'Tu as lu mon nom au bas de chaque page. Henri Sauvain. Notaire. Celui qui contresigne les promesses des autres.'),
    L('hs', 'Les familles, la Garde, les commerçants : tout le monde jure, personne ne tient. Moi, je garde les preuves. Voilà tout mon pouvoir.'),
    L('hs', 'Avec le Registre complet, chaque alliance du Léman me devra quelque chose. Pas de guerre, pas de sang. Juste des signatures.'),
    K('Et Ressac ? Les quais ? Les gens sur le ponton ?'),
    L('hs', 'Des pertes. Notées en marge. Pose cette mallette, l’éclair, et je t’offre une ligne dans mon Registre.'),
  ],
};

// ================================================================== scènes (sous-titrées, passables, revoyables)
export const SCENES = {
  intro: { title: 'LOZ’ANGELES SUPER', sub: 'Les Deux Serments', lines: [
    L('rec', 'Autour du Léman, chaque famille a ses serments. Chaque pacte se signe la nuit, et s’oublie le matin.'),
    L('rec', 'Mais quelqu’un les garde tous. Quelqu’un qui écrit, recopie, archive. Et qui attend.'),
    L('rec', 'Ouchy, 23 h. Le dernier bateau est rentré. Sur ce quai, quelqu’un a vu ce qu’il ne fallait pas voir.'),
    K('Encore une nuit calme, qu’ils disaient. Allons voir ça.')] },
  ch1: { title: 'CHAPITRE I', sub: 'Le Dernier Quai · Ouchy', lines: [L('rec', 'Objectif : rejoins le débarcadère d’Ouchy.')] },
  ch2: { title: 'CHAPITRE II', sub: 'Deux versions · Lausanne', lines: [
    L('rec', 'Le Flon ne dort jamais. Sous les arches, les néons du Velvet Vice clignent comme un clin d’œil.'),
    K('Une informatrice, un émissaire, et deux histoires qui ne collent pas. Il va falloir choisir qui croire.')] },
  ch3: { title: 'CHAPITRE III', sub: 'Le Rival du Léman · Vevey', lines: [
    L('rec', 'Vevey, 21 h. Les réverbères de la gare clignotent en bleu. Ce n’est pas une panne.'),
    K('Le lac est trop agité pour une nuit sans vent.')] },
  ressac: { title: 'PREMIÈRE APPARITION', sub: 'Ressac', lines: [
    L('rec', 'L’eau du quai recule d’un coup. Puis une colonne se dresse, et un homme se tient dessus, les bras croisés.'),
    L('ressac', 'On m’a dit qu’un éclair était tombé à Ouchy. Je m’attendais à plus grand.'),
    L('ressac', 'Le Notaire paie bien. Et toi, tu es dans ses marges. Je vais t’effacer.'),
    K('Ressac, c’est ça ? Viens. Le quai est assez large pour deux.')] },
  ch4: { title: 'CHAPITRE IV', sub: 'Les feux de la Riviera · Montreux', lines: [
    L('rec', 'Au large de Montreux, une lueur orange danse sur l’eau. La « Sirène » brûle, et le Registre avec elle.'),
    K('Si la moitié de ces pages coule, on ne saura jamais qui a juré quoi.')] },
  ch5: { title: 'CHAPITRE V', sub: 'Les Deux Serments · Villeneuve', lines: [
    L('rec', 'Villeneuve, port. Le dépôt de la Chambre est éclairé comme en plein jour.'),
    K('Tout finit ici. Il est temps de savoir à qui je donne ma parole.')] },
  revelation: { title: 'LA CHAMBRE DES SERMENTS', sub: () => REVELATION.alias, lines: () => REVELATION.lines },
  fin_veil: { title: 'ÉPILOGUE', sub: 'Le Serment des Veilleurs', lines: [
    L('morel', 'Le Registre sera publié. Chaque famille saura ce qu’elle a promis, et à qui. Plus personne ne pourra les faire chanter.'),
    L('boree', 'Les quais d’Ouchy, Vevey, Montreux : les Veilleurs y seront chaque nuit. Tu es des nôtres, Kaito.'),
    K('Je jure de protéger les quartiers. Pas les puissants : les gens.')] },
  fin_pacte: { title: 'ÉPILOGUE', sub: 'Le Pacte des Ombres', lines: [
    L('orsini', 'Le Registre dort dans mon coffre. Personne ne le lira, et tout le monde le saura. C’est ça, l’influence.'),
    L('vartan', 'Le Pacte tient parole, Kaito : tes routes seront ouvertes, tes contacts répondront. Toujours.'),
    K('Je jure de tenir mes accords. Et de vous rappeler les vôtres.')] },
  fin_libre: { title: 'ÉPILOGUE', sub: 'Sans serment', lines: [
    L('leila', 'Tu as brûlé les pages qui menaçaient des gens, et tu as gardé le reste dans un carton chez nous. Typique.'),
    L('leila', 'Ni Veilleurs, ni Pacte. Juste toi, moi, Adès et Mitsukette, et une ville qui ne sait plus qui la tient.'),
    K('Je ne jure rien. Je regarde. Et quand il le faut, j’interviens.')] },
};

let cine = null, cineEl = null;
function cineUI() {
  if (cineEl) return cineEl;
  const css = document.createElement('style');
  css.textContent = `#serm-cine{position:fixed;inset:0;z-index:220;pointer-events:auto;font-family:var(--body,system-ui),sans-serif;color:#fff}
#serm-cine.hidden{display:none}body.serm-cine #hud,body.serm-cine #touch,body.serm-cine #serm-hud,body.serm-cine #serm-btns,body.serm-cine #serm-boss{visibility:hidden!important}#serm-cine .bar{position:absolute;left:0;right:0;height:12vh;background:#000}#serm-cine .bar.t{top:0}#serm-cine .bar.b{bottom:0}
#serm-cine .card{position:absolute;top:16vh;left:0;right:0;text-align:center;opacity:0;transition:opacity .6s}#serm-cine .card.on{opacity:1}
#serm-cine .card small{display:block;letter-spacing:.35em;font-size:12px;color:#e9c98a}#serm-cine .card b{display:block;font-family:var(--serif,serif);font-size:clamp(24px,5vw,44px);letter-spacing:.08em;color:#d9b46a;text-shadow:0 3px 18px #000}
#serm-cine .sub{position:absolute;left:8vw;right:8vw;bottom:calc(12vh + 10px);text-align:center;font-size:clamp(13px,2.1vw,18px);line-height:1.4;text-shadow:0 2px 6px #000,0 0 2px #000}
#serm-cine .sub i{display:block;font-style:normal;font-weight:800;font-size:.8em;letter-spacing:.08em}
#serm-cine .skip{position:absolute;right:calc(12px + env(safe-area-inset-right));top:calc(12vh + 8px);font:inherit;font-weight:700;font-size:13px;color:#fff;background:#0009;border:1px solid #fff5;border-radius:10px;padding:8px 14px;min-height:40px}
#serm-cine video{position:absolute;inset:12vh 0;width:100%;height:76vh;object-fit:contain;background:#000}`;
  document.head.appendChild(css);
  cineEl = document.createElement('div'); cineEl.id = 'serm-cine'; cineEl.className = 'hidden';
  cineEl.innerHTML = '<div class="bar t"></div><div class="bar b"></div><div class="card"><small></small><b></b></div><div class="sub"></div><button type="button" class="skip">Passer ⏭</button>';
  document.body.appendChild(cineEl);
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(ev => cineEl.addEventListener(ev, e => e.stopPropagation()));
  cineEl.querySelector('.skip').onclick = () => endCine(true);
  cineEl.addEventListener('click', e => { if (!e.target.closest('.skip') && cine) cine.t = cine.dur; });
  return cineEl;
}
const val = v => typeof v === 'function' ? v() : v;
export function playScene(id, done) {
  const D = SCENES[id]; if (!D) { done && done(); return; }
  cineUI(); if (cine) endCine(false);
  const lines = val(D.lines) || [];
  cine = { id, i: -1, t: 0, dur: 0, lines, done, yaw0: A.yaw ? A.yaw() : 0, spin: 0 };
  cineEl.classList.remove('hidden'); document.body.classList.add('serm-cine');
  const card = cineEl.querySelector('.card'); card.querySelector('small').textContent = val(D.title); card.querySelector('b').textContent = val(D.sub);
  card.classList.add('on'); setTimeout(() => card.classList.remove('on'), 2400);
  if (D.video) { // vidéo facultative : si elle ne charge pas, la scène continue dans le moteur
    const v = document.createElement('video'); v.src = D.video; v.muted = true; v.playsInline = true; v.autoplay = true;
    v.onerror = () => v.remove(); v.onended = () => v.remove(); cineEl.appendChild(v); setTimeout(() => { if (v.readyState < 2) v.remove(); }, 4000);
  }
  const m = st(); if (!m.seen.includes(id)) m.seen.push(id);
  nextLine();
}
function nextLine() {
  if (!cine) return; cine.i++; cine.t = 0;
  const l = cine.lines[cine.i];
  if (!l) { endCine(false); return; }
  cine.dur = 2.4 + l.txt.length * .045;
  cineEl.querySelector('.sub').innerHTML = `<i style="color:${l.col}">${esc(l.who)}</i>${esc(l.txt)}`;
}
function endCine(skipped) {
  if (!cine) return; const c = cine; cine = null;
  cineEl.classList.add('hidden'); document.body.classList.remove('serm-cine'); cineEl.querySelectorAll('video').forEach(v => v.remove());
  if (A.setYaw) A.setYaw(c.yaw0);
  c.done && c.done(skipped);
}
function cineTick(dt) {
  if (!cine) return;
  cine.t += dt; cine.spin += dt;
  if (A.setYaw) A.setYaw(cine.yaw0 + Math.sin(cine.spin * .25) * .6); // caméra qui tourne doucement autour de Kaito
  if (cine.t >= cine.dur) nextLine();
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ================================================================== appel LEMAN-OS (écran d'appel + dialogue)
function call(who, lines, choices, done) {
  const el = document.createElement('div'); el.className = 'serm-call';
  el.innerHTML = `<i>☏</i><div><small>LEMAN-OS · appel entrant</small><b>${esc(WHO[who][0])}</b></div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  setTimeout(() => {
    el.classList.remove('on'); setTimeout(() => el.remove(), 500);
    const ls = lines.slice();
    if (choices) ls.push({ who: WHO.kaito[0], col: GOLD, txt: 'Alors, que fais-tu ?', choices });
    A.say(ls, done);
  }, 1300);
}

// ================================================================== positions (Lausanne, Ouchy, villes de la Riviera, intérieurs)
const curId = () => { const c = trCur(); return c ? c.id : 'lausanne'; };
const CITY = { lausanne: 'Lausanne', ouchy: 'Ouchy', vevey: 'Vevey', montreux: 'Montreux', villeneuve: 'Villeneuve' };
const OUCHY = { quai: [-6, -5], debarcadere: [0, -2], ponton_est: [52, -10], ouest: [-95, -14], m2: [20, -44] };
function velvetRoom() { return INT.list.find(r => r.id === 'velours'); }
function inInterior(id) { const R = INT.cur; return !!R && (R.id === id || R.studioParent?.id === id); }
function freeInside(x, z) {
  const I = W.inside; if (!I) return { x, z };
  const ok = (a, b) => Math.abs(a - I.x) < I.hw - .45 && Math.abs(b - I.z) < I.hd - .45 && !I.solids.some(([p, q, r, s]) => a > p - .3 && a < q + .3 && b > r - .3 && b < s + .3);
  if (ok(x, z)) return { x, z };
  for (let r = .3; r < 4; r += .3) for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (ok(X, Z)) return { x: X, z: Z }; }
  return { x, z };
}
const inPoly = (p, x, z) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) k = !k; } return k; };
function sceneSolid(c, x, z, pad = .8) {
  const y = (c.floor(x, z) ?? c.Y) + .9;
  return (c.solids || []).some(o => { if (o.y0 != null && (y < o.y0 || y > o.top)) return false; if (o.poly) return inPoly(o.poly, x, z) || (pad > 0 && [[pad, 0], [-pad, 0], [0, pad], [0, -pad]].some(([a, b]) => inPoly(o.poly, x + a, z + b))); return o.r ? Math.hypot(x - o.x, z - o.z) < o.r + pad : Math.abs(x - o.x) < o.hw + pad && Math.abs(z - o.z) < o.hd + pad; });
}
function sceneSnap(c, x, z) {
  // loin des portes d'intérieurs : sinon la touche Action ouvre la porte au lieu de parler
  const doors = (INT.list || []).flatMap(o => [o, o.altEntry]).filter(d => d && Number.isFinite(d.x) && Math.abs((d.y ?? c.Y) - c.Y) < 200);
  const ok = (a, b) => c.floor(a, b) != null && dryIn(c, a, b) && !sceneSolid(c, a, b) && !doors.some(d => Math.hypot(d.x - a, d.z - b) < 5);
  if (ok(x, z)) return { x, z };
  for (let r = 1.5; r < 90; r += 1.5) for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (ok(X, Z)) return { x: X, z: Z }; }
  return { x, z };
}
// spec = { sc, at, dx, dz, air } ou { int: 'velours', at: [x, z] }
function where(spec) {
  if (!spec) return null;
  if (spec.int) {
    const R = INT.cur; if (!R) return null;
    const q = freeInside(R.x + spec.at[0], R.z + spec.at[1]);
    return { x: q.x, y: R.fy, z: q.z, g: R.fy };
  }
  const id = spec.sc || 'lausanne'; if (curId() !== id) return null;
  const dx = spec.dx || 0, dz = spec.dz || 0;
  if (id === 'lausanne') {
    let x, z;
    if (spec.at === 'velours') { const R = velvetRoom(); if (!R) return null; x = R.wx + R.nx * 3; z = R.wz + R.nz * 3; }
    else if (Array.isArray(spec.at)) { x = spec.at[0]; z = spec.at[1]; }
    else { const b = PL[spec.at] || PL.flon; x = b.x; z = b.z; }
    const q = A.snapToWalk(x + dx, z + dz), g = groundAt(q.x, q.z, (q.y ?? 0) + 3);
    return { x: q.x, y: g + (spec.air || 0), z: q.z, g };
  }
  const c = trCur();
  const base = Array.isArray(spec.at) ? spec.at : id === 'ouchy' ? (OUCHY[spec.at] || OUCHY.quai) : (c.landmarks?.[spec.at] || c.landmarks?.gare || [0, 0]);
  const q = sceneSnap(c, base[0] + dx, base[1] + dz), g = c.floor(q.x, q.z) ?? c.Y;
  return { x: q.x, y: g + (spec.air || 0), z: q.z, g };
}
const groundY = (x, z, y) => { const c = trCur(); if (c) { const f = c.floor(x, z); return f ?? c.Y; } return groundAt(x, z, y + 2); };

// voyage gratuit pendant la campagne (train, m2) avec un fondu
let travelling = false;
async function travelTo(id, spec) {
  if (travelling) return; travelling = true;
  try {
    if (A.inside()) { A.toast('Sors d’abord du bâtiment', true); return; }
    const f = document.getElementById('fade'); f && f.classList.add('on');
    await new Promise(r => setTimeout(r, 350));
    if (id === 'lausanne') {
      if (trCur()) leave();
      const p = where({ sc: 'lausanne', at: spec?.at || 'flon' }); if (p) A.teleport(p.x, p.z);
    } else {
      const sc = await goTo(id);
      if (sc && spec) { const p = where({ ...spec, sc: id }); if (p) { const pl = A.pl; pl.x = p.x; pl.z = p.z; pl.y = p.g + .3; pl.vy = 0; } }
    }
    A.toast((id === 'lausanne' ? '🚇 m2' : '🚆 Train') + ' gratuit · Les Deux Serments · ' + CITY[id]);
    setTimeout(() => f && f.classList.remove('on'), 120);
    commit();
  } finally { travelling = false; }
}

// ================================================================== les chapitres
// types d'étape : scene, goto, call, talk, fight, chase, collect, interior, velvet, boss, boat, choice, reward, travel, final
// if: fonction qui décide si l'étape s'applique. Toutes les récompenses passent par pay() (une seule fois).
const C1 = { n: 1, id: 'ouchy', city: 'ouchy', name: 'Le Dernier Quai', col: '#8fd0ff', steps: [
  { t: 'scene', id: 'intro', once: true },
  { t: 'scene', id: 'ch1' },
  { t: 'goto', at: { sc: 'ouchy', at: 'debarcadere' }, r: 6, obj: 'Rejoins le débarcadère d’Ouchy', tip: 'Joystick à gauche (ou ZQSD) pour marcher, SPRINT pour courir.' },
  { t: 'call', who: 'leila', obj: 'Réponds à Leïla', lines: [
    L('leila', 'Kaito ? Un pêcheur vient d’appeler la Garde, puis plus rien. Noé, sur le ponton est.'),
    L('leila', 'Il parlait d’hommes qui chargeaient des caisses avec un sceau… un cercle et deux mains.'),
    L('leila', 'Et un type file déjà vers l’ouest avec un sac. Tu ne peux pas être partout. Tu fais quoi ?')],
    choice: [
      { txt: 'Aider Noé, le témoin (« Je te protège »)', key: 'aide', fn: () => { rel('veil', 2); promise('noe', 'veil', 'Protéger Noé'); } },
      { txt: 'Poursuivre le coureur tout de suite', key: 'piste', fn: () => { rel('libre', 2); } }], ck: 'c1' },
  { t: 'fight', if: () => ch('c1') === 'aide', at: { sc: 'ouchy', at: 'ponton_est' }, n: 2, hp: 70, foe: 'Homme de la Chambre', obj: 'Protège Noé des deux hommes', tip: 'Utilise un pouvoir : ❄ GLACE fige un ennemi, ⚡ POUVOIRS ouvre la roue. Puis frappe.', protect: 'noe' },
  { t: 'talk', if: () => ch('c1') === 'aide', npc: 'noe', at: { sc: 'ouchy', at: 'ponton_est', dx: 2 }, obj: 'Parle à Noé (E ou ACTION)', lines: [
    L('noe', 'Merci… Ils m’auraient jeté à l’eau. Ils chargeaient la « Sirène », un vieux cargo de Montreux.'),
    L('noe', 'Un des deux a dit : « Le Notaire veut tout au Velvet Vice avant minuit. » Le Velvet Vice, au Flon.'),
    K('Rentre chez toi, Noé. Personne ne te touchera.')], after: () => { keep('noe'); clue('sirene', 'La « Sirène », un cargo de Montreux'); clue('velvet', 'Rendez-vous au Velvet Vice, au Flon'); } },
  { t: 'chase', if: () => ch('c1') === 'piste', at: { sc: 'ouchy', at: 'quai', dx: -10 }, to: { sc: 'ouchy', at: 'ouest' }, obj: 'Rattrape le coureur', tip: 'SPRINT, ou la super-vitesse (★ Plus), pour aller plus vite.' },
  { t: 'talk', if: () => ch('c1') === 'piste', npc: 'coureur', at: '@last', obj: 'Fouille le coureur', lines: [
    L('coureur', 'Lâche-moi ! Je suis juste le livreur ! On me paie pour porter, pas pour savoir.'),
    L('coureur', 'Le jeton ? On me l’a donné pour entrer au Velvet Vice. Gravé « VV ». C’est tout ce que j’ai.'),
    K('Le Velvet Vice. Merci pour la visite guidée.')], after: () => { clue('jeton', 'Un jeton gravé « VV » du Velvet Vice'); clue('velvet', 'Rendez-vous au Velvet Vice, au Flon'); } },
  { t: 'call', who: 'leila', obj: 'Fais le point avec Leïla', lines: () => [
    L('leila', ch('c1') === 'aide' ? 'La Garde a retrouvé Noé chez lui, sain et sauf. Il ne parle que de toi.' : 'Noé a été retrouvé par la Garde, secoué mais vivant. Il aurait aimé te remercier.'),
    L('leila', 'Le Velvet Vice, au Flon. Prends le m2, c’est pour moi ce soir. Et sois prudent.')] },
  { t: 'reward', key: 'c1', chf: 400, why: 'Chapitre I · Le Dernier Quai' },
] };

const C2 = { n: 2, id: 'lausanne', city: 'lausanne', name: 'Deux versions', col: '#ff9fd2', steps: [
  { t: 'scene', id: 'ch2' },
  { t: 'goto', at: { sc: 'lausanne', at: 'velours' }, r: 4, obj: 'Va jusqu’à la porte du Velvet Vice (Flon)' },
  { t: 'interior', id: 'velours', obj: 'Entre au Velvet Vice par sa porte' },
  { t: 'velvet', obj: 'Écoute Mira (au bar) et Vartan (dans l’alcôve), puis choisis qui croire' },
  { t: 'consequence', obj: 'Regarde la salle' },
  { t: 'call', who: 'leila', obj: 'Fais le point avec Leïla', lines: () => [
    L('leila', ch('c2') === 'mira' ? 'Mira dit vrai, j’ai vérifié : la Garde de Vevey surveille aussi la Chambre. L’inspectrice Morel t’attend à la gare de Vevey.'
      : ch('c2') === 'vartan' ? 'Tu as choisi le Pacte… Luciano Bianchi t’attend à la gare de Vevey. Méfie-toi des cadeaux d’Orsini.'
      : 'Le carnet de la loge parle d’une faussaire, Nadia. Elle fait des laissez-passer pour la Chambre. Elle sera à la gare de Vevey.'),
    L('leila', 'Le train est gratuit pour toi ce soir, j’ai un ami aux CFF. File.')] },
  { t: 'reward', key: 'c2', chf: 600, why: 'Chapitre II · Deux versions' },
] };

const C3 = { n: 3, id: 'vevey', city: 'vevey', name: 'Le Rival du Léman', col: '#3fb6ff', steps: [
  { t: 'scene', id: 'ch3' },
  { t: 'goto', at: { sc: 'vevey', at: 'gare', dz: 12 }, r: 8, obj: 'Retrouve ton contact devant la gare de Vevey' },
  { t: 'talk', npc: nextContact, at: { sc: 'vevey', at: 'gare', dz: 12, dx: 3 }, obj: () => 'Parle à ' + WHO[nextContact()][0], lines: () => ({
    morel: [L('morel', 'Kaito. Mira m’a prévenue. Depuis une heure, les réverbères clignotent et le lac monte. Quelqu’un s’amuse avec l’eau.'), L('morel', 'Il y a du grabuge à la Grande-Place. Je te suis à distance.')],
    luciano: [L('luciano', 'Orsini t’embrasse. Elle m’a dit de t’aider, alors je t’aide : la Chambre a un homme ici, un type qui commande à l’eau.'), L('luciano', 'Ça commence à la Grande-Place. Moi, je n’y vais pas. Toi, si.')],
    nadia: [L('nadia', 'C’est toi qui as fouillé la loge ? J’ai fait trois laissez-passer pour un certain Ressac. Trois. Il compte venir avec des amis.'), L('nadia', 'Ils sont à la Grande-Place. Je file avant que ça tourne mal.')],
  })[nextContact()], after: () => { rel(ch('c2') === 'vartan' ? 'pacte' : ch('c2') === 'carnet' ? 'libre' : 'veil', 1); } },
  { t: 'fight', at: { sc: 'vevey', at: 'grand_place' }, n: 3, hp: 90, foe: 'Homme de la Chambre', obj: 'Grande-Place : un étal renversé, trois hommes. Neutralise-les', flicker: true },
  { t: 'talk', npc: 'marchand', at: { sc: 'vevey', at: 'grand_place', dx: -10, dz: 14 }, obj: 'Parle au marchand', lines: [
    L('marchand', 'Ils cherchaient des caisses scellées, pas mes légumes ! Et l’eau… l’eau sortait des grilles d’égout !'),
    L('marchand', 'Ils sont partis vers le quai. Il y a des gens là-bas, va vite !')] },
  { t: 'goto', at: { sc: 'vevey', at: 'quai', dx: -40 }, r: 10, obj: 'Cours jusqu’au quai : l’eau monte', water: true },
  { t: 'scene', id: 'ressac', checkpoint: true },
  { t: 'boss', at: { sc: 'vevey', at: 'quai', dx: -40 }, obj: 'Affronte Ressac' },
  { t: 'choice', obj: 'Le ponton cède', lines: [
    L('rec', 'Ressac recule vers le lac. Derrière toi, le ponton craque : trois passants sont coincés au bout, l’eau monte.'),
    L('ressac', 'Choisis, l’éclair. Eux, ou moi.')],
    choice: [
      { txt: 'Sauver les passants (Ressac s’enfuit)', key: 'gens', fn: () => { rel('veil', 2); promise('appel', 'veil', 'Revenir quand Vevey appellera'); } },
      { txt: 'Poursuivre Ressac (la Garde s’occupe du ponton)', key: 'rival', fn: () => { rel('libre', 1); rel('pacte', 1); promise('ressac', 'libre', 'Laisser une chance à Ressac'); } }], ck: 'c3' },
  { t: 'collect', if: () => ch('c3') === 'gens', at: { sc: 'vevey', at: 'quai', dx: -40 }, spread: [[6, 4], [-8, 6], [2, -9]], label: 'un passant coincé', kid: true, obj: 'Mets les 3 passants à l’abri' },
  { t: 'talk', if: () => ch('c3') === 'gens', npc: 'passant', at: { sc: 'vevey', at: 'quai', dx: -36 }, obj: 'Parle aux passants', lines: [
    L('passant', 'Sans toi, on était au fond du lac. On s’appelle Lou, Malik et Rosa. Si tu as besoin de nous, appelle.'),
    L('morel', 'J’ai tout vu. La Garde n’oubliera pas. Ressac a filé vers Montreux, avec la « Sirène ».')], after: () => clue('montreux', 'La « Sirène » est partie vers Montreux') },
  { t: 'chase', if: () => ch('c3') === 'rival', at: { sc: 'vevey', at: 'quai', dx: -30 }, to: { sc: 'vevey', at: 'debarcadere' }, obj: 'Rattrape Ressac au débarcadère', npcLook: 'ressac', speed: 6.2 },
  { t: 'talk', if: () => ch('c3') === 'rival', npc: 'ressac', at: '@last', obj: 'Parle à Ressac', lines: [
    L('ressac', 'Tu aurais pu les sauver. Tu m’as choisi, moi. Je ne sais pas si c’est du courage ou de l’orgueil.'),
    L('ressac', 'La « Sirène » brûlera cette nuit au large de Montreux. Le Notaire veut effacer la moitié du Registre. Moi, je n’étais pas d’accord.'),
    L('ressac', 'Si un jour tu as besoin de quelqu’un qui commande à l’eau… appelle. Peut-être que je répondrai.')], after: () => clue('montreux', 'La « Sirène » va brûler au large de Montreux') },
  { t: 'reward', key: 'c3', chf: 900, why: 'Chapitre III · Le Rival du Léman' },
] };

const C4 = { n: 4, id: 'montreux', city: 'montreux', name: 'Les feux de la Riviera', col: '#ffa04a', steps: [
  { t: 'scene', id: 'ch4' },
  { t: 'goto', at: { sc: 'montreux', at: 'debarcadere' }, r: 9, obj: 'Rejoins le débarcadère de Montreux' },
  { t: 'talk', npc: lender, at: { sc: 'montreux', at: 'debarcadere', dx: 3 }, obj: () => 'Parle à ' + WHO[lender()][0], lines: () => [
    ({ morel: L('morel', 'La vedette de la Société de sauvetage est à toi pour la nuit. Ne l’abîme pas, c’est la seule.'),
      luciano: L('luciano', 'Le Pacte te prête une vedette. Gratuitement. Bon, presque : un jour, on te demandera un service.'),
      nadia: L('nadia', 'J’ai « emprunté » une vedette au port. Ne pose pas de questions et ramène-la entière.') })[lender()],
    L('rec', 'La « Sirène » brûle au large. Une camionnette de la Chambre file aussi sur la route du quai avec la mallette de secours.'),
    L('rec', 'Pour aller plus loin : l’aéro-club de Lausanne (La Blécherette) permet une reconnaissance aérienne facultative avant Villeneuve.')],
    choice: [
      { txt: 'Prendre la vedette (mission sur le lac)', key: 'lac', fn: () => {} },
      { txt: 'Suivre la camionnette par la route du quai', key: 'route', fn: () => {} }], ck: 'c4', after: () => { if (lender() === 'luciano') promise('service', 'pacte', 'Rendre un service au Pacte'); } },
  { t: 'boat', if: () => ch('c4') === 'lac', obj: 'Pilote la vedette jusqu’à la « Sirène » et éteins les 3 feux' },
  { t: 'route', if: () => ch('c4') === 'route', obj: 'Suis la camionnette : passe les balises dans l’ordre' },
  { t: 'fight', if: () => ch('c4') === 'route', at: { sc: 'montreux', at: 'marche' }, n: 3, hp: 100, foe: 'Convoyeur de la Chambre', obj: 'La camionnette s’arrête au marché : neutralise les convoyeurs' },
  { t: 'call', who: 'leila', obj: 'Ouvre la mallette', lines: [
    L('rec', 'Dans la mallette : la moitié du Registre, des pages de serments signées, et un cachet de cire : « H.S. ».'),
    L('leila', 'H.S. ? Comme le dossier « Notaire » du salon du Capitaine… Une page blanche signée H.S. Kaito, c’est lui.'),
    L('leila', 'L’autre moitié du Registre est au dépôt du port de Villeneuve. Le train y va, ou le bateau.')], after: () => clue('hs', 'Le cachet « H.S. » : le Notaire') },
  { t: 'reward', key: 'c4', chf: 1200, why: 'Chapitre IV · Les feux de la Riviera' },
] };

const C5 = { n: 5, id: 'villeneuve', city: 'villeneuve', name: 'Les Deux Serments', col: '#ff6a8a', steps: [
  { t: 'scene', id: 'ch5' },
  { t: 'goto', at: { sc: 'villeneuve', at: 'port', dx: 30 }, r: 10, obj: 'Approche du port de Villeneuve' },
  { t: 'call', who: 'leila', obj: 'Prépare l’assaut avec Leïla', lines: () => [
    L('leila', 'Le dépôt est plein d’hommes de la Chambre. Une seule porte, ou presque.'),
    L('leila', [ch('c2') === 'vartan' && 'Vartan dit qu’il y a une entrée discrète par le quai du Pacte.', st().recon && 'Ta reconnaissance en avion montre un accès par les toits.', (ch('c2') === 'carnet' || st().rel.libre >= 3) && 'Nadia peut couper le courant du dépôt.'].filter(Boolean).join(' ') || 'Pas de raccourci cette fois. On y va de front ?')],
    choice: () => [
      { txt: 'Assaut de face (2 vagues)', key: 'face', fn: () => {} },
      ...(ch('c2') === 'vartan' ? [{ txt: 'Entrée discrète du Pacte (1 vague)', key: 'pacte', fn: () => rel('pacte', 1) }] : []),
      ...(st().recon ? [{ txt: 'Par les toits, grâce à la reconnaissance (1 vague)', key: 'toits', fn: () => rel('libre', 1) }] : []),
      ...((ch('c2') === 'carnet' || st().rel.libre >= 3) ? [{ txt: 'Couper le courant avec Nadia (1 vague)', key: 'courant', fn: () => rel('libre', 1) }] : [])], ck: 'c5a' },
  { t: 'fight', at: { sc: 'villeneuve', at: 'port' }, n: 4, hp: 110, foe: 'Garde de la Chambre', waves: () => ch('c5a') === 'face' ? 2 : 1, obj: 'Prends le dépôt du port' },
  { t: 'call', who: 'leila', obj: 'Appelle à l’aide (ou pas)', lines: () => [
    L('leila', 'Il reste ses lieutenants, et lui. Tu veux que j’appelle quelqu’un ?'),
    L('leila', ch('c3') === 'gens' ? 'Morel et les passants de Vevey ont promis de répondre.' : 'Ressac a dit qu’il répondrait peut-être…')],
    choice: () => [
      { txt: ch('c3') === 'gens' ? 'Appeler Morel et les Veilleurs' : 'Appeler Ressac', key: 'aide', fn: () => { if (ch('c3') === 'gens') { keep('appel'); rel('veil', 1); } else { keep('ressac'); rel('libre', 1); } } },
      { txt: 'Finir seul', key: 'seul', fn: () => { rel('libre', 2); if (ch('c3') === 'gens') keep('appel', false); } }], ck: 'c5b' },
  { t: 'fight', at: { sc: 'villeneuve', at: 'port', dx: -14 }, n: 4, hp: 150, foe: 'Lieutenant de la Chambre', allies: () => ch('c5b') === 'aide' ? (ch('c3') === 'gens' ? 'veil' : 'ressac') : null, obj: 'Les lieutenants de H.S.', pre: () => { if (ch('c2') === 'mira') A.toast('Mira ouvre la porte du bureau : un lieutenant de moins'); } },
  { t: 'scene', id: 'revelation', checkpoint: true },
  { t: 'fight', at: { sc: 'villeneuve', at: 'port', dx: -20 }, n: 2, hp: 160, foe: 'Garde du Notaire', hs: true, obj: 'Affronte H.S. : ses gardes le protègent' },
  { t: 'final', obj: 'Décide à qui revient le Registre' },
] };

const CHAPTERS = [C1, C2, C3, C4, C5];
// activités de l'épilogue (répétables, payées une fois par sortie)
const SIDE = {
  veil: { n: 6, id: 'patrouille', name: 'Patrouille des Veilleurs', col: CK.veil, steps: [
    { t: 'goto', at: () => ({ sc: 'lausanne', at: pickAt() }), r: 8, obj: 'Patrouille : un appel au secours' },
    { t: 'fight', at: () => ({ sc: 'lausanne', at: sideAt }), n: 3, hp: 80, foe: 'Voyou', obj: 'Protège les habitants' },
    { t: 'reward', key: () => 'pat' + st().runs, chf: 300, why: 'Patrouille des Veilleurs' }] },
  pacte: { n: 6, id: 'contrat', name: 'Contrat du Pacte', col: CK.pacte, steps: [
    { t: 'goto', at: () => ({ sc: 'lausanne', at: 'flon', dx: 8 }), r: 6, obj: 'Contrat : récupère le paquet au Flon' },
    { t: 'goto', at: () => ({ sc: 'lausanne', at: pickAt() }), r: 8, obj: 'Livre le paquet sans traîner', timer: 120 },
    { t: 'reward', key: () => 'con' + st().runs, chf: 400, why: 'Contrat du Pacte' }] },
  libre: { n: 6, id: 'enquete', name: 'Enquête libre', col: CK.libre, steps: [
    { t: 'collect', at: () => ({ sc: 'lausanne', at: pickAt() }), spread: [[0, 0], [14, -10], [-12, 12]], label: 'un indice', obj: 'Enquête : trouve les 3 indices' },
    { t: 'reward', key: () => 'enq' + st().runs, chf: 350, why: 'Enquête libre' }] },
};
let sideAt = 'riponne';
const pickAt = () => { const L2 = ['riponne', 'stf', 'cath', 'flon'].filter(k => PL[k]); sideAt = L2[(Math.random() * L2.length) | 0]; return sideAt; };

// ================================================================== moteur
let cur = null, beacon = null, hudEl = null, side = null, lastAt = null;
const chapter = () => side || CHAPTERS[st().ch - 1];
const stepDef = () => { const c = chapter(); return c && c.steps[side ? side.step : st().step]; };
function applies(s) { return !s.if || s.if(); }
function setBeacon(p, col) {
  if (!beacon) { beacon = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 90, 10, 1, true).translate(0, 45, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })); scene.add(beacon); }
  beacon.visible = !!p; if (p) { beacon.position.set(p.x, (p.g ?? p.y) - 1, p.z); beacon.material.color.set(col || GOLD); }
}
function mkNpc(p, key, o = {}) {
  const hm = makeHuman({ skin: 0, hair: 0, hairCol: 0, beard: 0, build: 1, outfit: 0, shoes: 0, watch: false, chain: false, ...(LOOK[key] || {}) });
  hm.g.position.set(p.x, p.g ?? p.y, p.z); scene.add(hm.g);
  if (o.cape) { const cg = new THREE.PlaneGeometry(.7, 1.3, 1, 4); cg.translate(0, -.62, 0); const c = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: o.cape, side: THREE.DoubleSide })); c.position.set(0, .6, -.16); hm.torso.add(c); }
  const tag = new THREE.Mesh(new THREE.OctahedronGeometry(.2), new THREE.MeshBasicMaterial({ color: o.tag || GOLD, toneMapped: false })); tag.position.y = 2.4; tag.scale.y = 1.6; hm.g.add(tag); tag.visible = o.tagOn !== false;
  return { hm, x: p.x, y: p.g ?? p.y, z: p.z, tag, key, t: rand(0, 5) };
}
const dropNpc = n => { if (n) scene.remove(n.hm.g); };
function lines(s) { const v = val(s.lines); return v || []; }

export function startCampaign(fromHub) {
  const m = st();
  try { if (!localStorage.getItem('lzs-save-avant-serments')) { const old = localStorage.getItem(SAVE_KEY); if (old) localStorage.setItem('lzs-save-avant-serments', old); } } catch (e) {}
  if (side) stopSide();
  if (!m.started) { m.started = true; m.ch = 1; m.step = 0; }
  if (m.ending && m.ch > 5) { A.toast('Campagne terminée · l’épilogue continue (LEMAN-OS › Serments)'); return; }
  m.active = true; restoreStep(); commit();
}
export function pauseCampaign() { const m = st(); m.active = false; clearStep(); setBeacon(null); hud(); A.toast('Campagne en pause · reprends depuis LEMAN-OS › Serments ou le menu'); commit(); }

function restoreStep() {
  clearStep();
  let s = stepDef();
  // saute les étapes qui ne s'appliquent pas, et les scènes déjà vues à la reprise (on ne rejoue jamais l'intro)
  while (s && (!applies(s) || (s.t === 'scene' && s.once && st().seen.includes(s.id)))) { advanceIndex(); s = stepDef(); }
  if (!s) return finishChapter();
  enterStep(s);
}
function advanceIndex() { if (side) side.step++; else st().step++; }
function next() { advanceIndex(); restoreStep(); commit(); }

function enterStep(s) {
  cur = { s, o: {}, t: 0 };
  const o = cur.o;
  if (s.tip) setTimeout(() => cur && cur.s === s && A.toast('💡 ' + s.tip), 600);
  if (s.t === 'scene') { playScene(s.id, () => { if (cur && cur.s === s) next(); }); return; }
  if (s.t === 'call') { const me = cur; o.wait = 1; setTimeout(() => { if (cur !== me) return; call(s.who, lines(s), s.choice ? val(s.choice).map(c => ({ txt: c.txt, fn: () => { st().choice[s.ck] = c.key; c.fn && c.fn(); } })) : null, () => { if (cur !== me) return; s.after && s.after(); next(); }); }, 900); return; }
  if (s.t === 'choice') { const me = cur; setTimeout(() => { if (cur !== me) return; A.say([...lines(s), { who: WHO.kaito[0], col: GOLD, txt: 'Que fais-tu ?', choices: val(s.choice).map(c => ({ txt: c.txt, fn: () => { st().choice[s.ck] = c.key; c.fn && c.fn(); } })) }], () => { if (cur === me) next(); }); }, 500); return; }
  if (s.t === 'reward') { const key = val(s.key); pay(key, s.chf, s.why); return side ? finishSide() : next(); }
  if (s.t === 'final') { finalChoice(); return; }
  if (s.t === 'consequence') { consequence(); return; }
}
function clearStep() {
  if (!cur) return; const o = cur.o;
  dropNpc(o.npc); (o.npcs || []).forEach(dropNpc); if (o.orb) scene.remove(o.orb);
  (o.items || []).forEach(it => it.n ? dropNpc(it.n) : scene.remove(it.m));
  (o.foes || []).forEach(h => { if (h.dead) setTimeout(() => removeHostile(h), 6000); else removeHostile(h); });
  if (o.rival) { removeHostile(o.rival.h); o.rival.fx.forEach(m => scene.remove(m)); }
  (o.fx || []).forEach(m => scene.remove(m));
  if (o.boat) BATEAU.stop(false);
  dismissAllies(); lock(null);
  cur = null;
}
// ---------------------------------------------------------------- étapes « dans le monde » (préparées quand on est au bon endroit)
function stepScene(s) {
  const at = val(s.at);
  if (s.t === 'interior') return 'lausanne';
  if (s.t === 'velvet' || s.t === 'consequence') return 'lausanne';
  if (s.t === 'boat' || s.t === 'route') return 'montreux';
  if (at && at.int) return 'lausanne';
  if (at === '@last') return lastAt?.sc || curId();
  return at ? at.sc || 'lausanne' : null;
}
function prepare(s) {
  const o = cur.o; if (o.ready) return true;
  const sid = stepScene(s);
  if (sid && curId() !== sid) return false;
  let at = val(s.at); if (at === '@last') at = lastAt ? { sc: lastAt.sc, at: [lastAt.x, lastAt.z] } : null;
  if (s.t === 'goto') { o.p = where(at); if (!o.p) return false; o.orb = orb(o.p, chapter().col); }
  else if (s.t === 'talk') { const p = where(at); if (!p) return false; o.p = p; o.npc = mkNpc(p, val(s.npc)); }
  else if (s.t === 'fight') { if (!prepFight(s, at)) return false; }
  else if (s.t === 'chase') { const p = where(at), q = where(val(s.to)); if (!p || !q) return false; o.p = p; o.to = q; o.npc = mkNpc(p, s.npcLook || 'coureur', { tagOn: false }); o.npc.sp = s.speed || 5.2; o.dist = 0; }
  else if (s.t === 'collect') {
    const b = where(at); if (!b) return false; o.items = [];
    for (const sp of s.spread || [[0, 0]]) { const p = where({ ...at, dx: (at.dx || 0) + sp[0], dz: (at.dz || 0) + sp[1] }) || b; let it;
      if (s.kid) { const n = mkNpc(p, 'passant', { tag: chapter().col }); it = { n, p }; } else { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.4), new THREE.MeshBasicMaterial({ color: chapter().col, toneMapped: false })); m.position.set(p.x, p.g + 1.2, p.z); scene.add(m); it = { m, p }; }
      o.items.push(it); }
  }
  else if (s.t === 'boss') { const p = where(at); if (!p) return false; o.p = p; o.rival = makeRival(p); }
  else if (s.t === 'boat') { if (!prepBoat()) return false; }
  else if (s.t === 'route') { if (!prepRoute()) return false; }
  else if (s.t === 'interior') { const R = velvetRoom(); if (!R) return false; o.p = { x: R.wx + R.nx * 1.5, y: R.y, z: R.wz + R.nz * 1.5, g: R.y }; }
  else if (s.t === 'velvet') { if (!inInterior('velours')) return false; prepVelvet(); }
  if (s.timer) o.timer = s.timer;
  o.ready = true; return true;
}
function orb(p, col) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: col, wireframe: true, toneMapped: false })); m.position.set(p.x, p.g + 1.2, p.z); scene.add(m); return m; }

// ---------------------------------------------------------------- combats (alliés, soutien des camps, verrouillage, esquive, impacts)
function foeLook() { return { skin: rand(0, 6) | 0, hair: 3, hairCol: 0, beard: rand(0, 2) | 0, build: 2, outfit: 2, shoes: 0, watch: false, chain: true }; }
function spawnFoe(p, s, i, n, hp) {
  const a = i / n * 6.283 + rand(-.3, .3), r = 6 + rand(0, 3);
  let x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
  if (W.inside) { const q = freeInside(x, z); x = q.x; z = q.z; } else if (trCur()) { const q = sceneSnap(trCur(), x, z); x = q.x; z = q.z; } else { const q = A.snapToWalk(x, z); x = q.x; z = q.z; }
  const y = W.inside ? W.inside.y : groundY(x, z, p.y);
  const h = makeHostile(x, y, z, 0x2b2b33, { gang: 'serm', hp, look: foeLook(), room: W.inside ? W.inside.id : undefined, onKill: () => {} });
  h.sp = 3.4 + rand(0, .6); h.shooter = Math.random() < .3; h.maxHp = hp; h.lastHp = hp; return h;
}
function prepFight(s, at) {
  const o = cur.o; const p = at && at.int ? where(at) : where(at); if (!p) return false;
  o.p = p; o.wave = o.wave || 0; o.waves = val(s.waves) || 1; o.rescued = false;
  let n = s.n; if (s.allies && val(s.allies) && ch('c2') === 'mira' && s.pre) n = Math.max(1, n - 1);
  if (!s.allies && ch('c2') === 'mira' && s.pre) n = Math.max(1, n - 1);
  s.pre && !o.preDone && (o.preDone = true, s.pre());
  o.foes = []; for (let i = 0; i < n; i++) o.foes.push(spawnFoe(p, s, i, n, s.hp));
  if (s.hs) { o.boss = makeHostile(p.x, p.g, p.z - 3, 0xe8e2d4, { gang: 'serm', hp: 900, look: { ...LOOK.hs, shoes: 0, watch: true, chain: false } }); o.boss.maxHp = 900; o.boss.lastHp = 900; o.boss.sp = 2.2; o.boss.shooter = true; o.foes.push(o.boss); A.toast('🛡 H.S. est intouchable tant que ses gardes tiennent'); }
  if (s.protect) { const q = where({ ...at, dx: (at.dx || 0) + 2 }); o.npc = mkNpc(q || p, s.protect, { tagOn: false }); }
  const al = val(s.allies); if (al) spawnAllies(al);
  if (s.flicker) o.flick = 1;
  return true;
}
function fightTick(s, dt) {
  const o = cur.o, p = A.pl;
  if (o.npc) { animate(o.npc.hm, 'crouch', dt); }
  const alive = o.foes.filter(h => !h.dead);
  for (const h of alive) {
    const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz);
    if (l < 34) h.alert = true; if (!h.shooter) h.fireT = 9;
    if (h === o.boss && o.foes.some(f => f !== o.boss && !f.dead)) { h.hp = Math.max(h.hp, h.lastHp); if (!o.shield) { o.shield = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 10), new THREE.MeshBasicMaterial({ color: 0xe8e2d4, transparent: true, opacity: .22, toneMapped: false })); scene.add(o.shield); (o.fx = o.fx || []).push(o.shield); } o.shield.position.set(h.x, h.y + 1, h.z); }
    else if (h === o.boss && o.shield) { scene.remove(o.shield); o.shield = null; A.toast('H.S. n’a plus de gardes : frappe !'); }
    if (h.alert && !h.frozenT && l > 2.2) { h.x += dx / l * h.sp * dt; h.z += dz / l * h.sp * dt; h.y = W.inside ? W.inside.y : groundY(h.x, h.z, h.y); h.hm.g.position.set(h.x, h.y, h.z); }
    if (l < 2.3 && Math.abs(p.y - h.y) < 2 && !h.frozenT) { h.mt = (h.mt || 0) - dt; if (h.mt <= 0) { h.mt = 1.1; hurt(h === o.boss ? 12 : 7); } }
    impacts(h);
  }
  // soutien des Veilleurs : Borée relève Kaito une fois par combat
  if (!o.rescued && S.hp < 25 && (st().rel.veil >= 3 || st().ending === 'veil')) { o.rescued = true; rescue(); }
  if (o.flick) { o.flick += dt; }
  if (!alive.length) {
    o.wave++;
    if (o.wave < o.waves) { A.toast('Vague suivante !'); o.foes.forEach(h => setTimeout(() => removeHostile(h), 4000)); o.foes = []; const n = val(cur.s.n); for (let i = 0; i < n; i++) o.foes.push(spawnFoe(o.p, s, i, n, s.hp)); return; }
    if (o.npc && s.protect) { dropNpc(o.npc); o.npc = null; }
    next();
  }
}
function impacts(h) { // flash et secousse à chaque coup reçu : on sent l'impact
  if (h.lastHp == null) h.lastHp = h.hp;
  if (h.hp < h.lastHp - .5) {
    let dmg = h.lastHp - h.hp;
    if (h.frozenT && cur?.o?.rival?.h === h) { h.hp -= dmg; dmg *= 2; } // la glace ouvre une fenêtre : dégâts doublés sur le rival
    if (st().choice.c2 === 'carnet' || st().rel.libre >= 4) { if (cur?.o?.rival?.h === h || cur?.o?.boss === h) { h.hp -= dmg * .3; } } // renseignement de Leïla : point faible
    ring(h.x, h.y + 1, h.z, 1.2, 0xfff0c8, .25); A.shake && A.shake(.12);
    if (h.hp <= 0 && !h.dead) damageHostile(h, 1);
  }
  h.lastHp = h.hp;
}
let iframes = 0;
function hurt(d) { if (iframes > 0) return; A.hurt(d); }
function rescue() {
  const p = A.pl; A.toast('❄ Borée du Léman te relève !');
  ring(p.x, p.y + .2, p.z, 10, 0x67d8ff, .9); S.hp = Math.max(S.hp, 70);
  for (const h of HOSTILES) if (!h.dead && Math.hypot(h.x - p.x, h.z - p.z) < 14) h.frozenT = Math.max(h.frozenT || 0, 4);
}
let allies = [];
function spawnAllies(kind) {
  dismissAllies(); const p = A.pl;
  const defs = kind === 'veil' ? [['boree', 0x1d5fae], ['morel', null]] : kind === 'ressac' ? [['ressac', 0x0d3a6a]] : [];
  defs.forEach(([k, cape], i) => { const n = mkNpc({ x: p.x + Math.cos(i * 2.4) * 3, y: p.y, z: p.z + Math.sin(i * 2.4) * 3 }, k, { cape, tagOn: false }); n.hitT = rand(.3, .8); allies.push(n); });
  if (allies.length) A.toast((kind === 'veil' ? 'Borée et Morel' : 'Ressac') + ' répondent à ton appel !');
}
function dismissAllies() { for (const a of allies) { ring(a.x, a.y + .1, a.z, 2, 0x9fe3ff, .5); dropNpc(a); } allies = []; }
function alliesTick(dt) {
  const p = A.pl;
  allies.forEach((a, i) => {
    let tgt = null, bd = 26; for (const h of HOSTILES) if (!h.dead && h.gang === 'serm') { const d = Math.hypot(h.x - a.x, h.z - a.z); if (d < bd) { bd = d; tgt = h; } }
    const ang = i * 2.4 + performance.now() * .0003, hx = tgt ? tgt.x : p.x + Math.cos(ang) * 3, hz = tgt ? tgt.z : p.z + Math.sin(ang) * 3;
    const dx = hx - a.x, dz = hz - a.z, l = Math.hypot(dx, dz); let an = 'idle';
    if (Math.hypot(p.x - a.x, p.z - a.z) > 50) { a.x = p.x + Math.cos(ang) * 4; a.z = p.z + Math.sin(ang) * 4; }
    if (l > (tgt ? 5 : 1.2)) { const m = Math.min(l, 8 * dt); a.x += dx / l * m; a.z += dz / l * m; an = 'run'; }
    a.y = groundY(a.x, a.z, p.y); a.hm.g.position.set(a.x, a.y, a.z); if (l > .1) a.hm.g.rotation.y = Math.atan2(dx, dz);
    if (tgt && l < 9) { an = 'aim'; a.hitT -= dt; if (a.hitT <= 0) { a.hitT = .9; if (!(tgt === cur?.o?.boss && cur.o.shield)) damageHostile(tgt, 30); if (a.key === 'boree' || a.key === 'ressac') tgt.frozenT = Math.max(tgt.frozenT || 0, a.key === 'boree' ? 1.2 : 0); for (let k = 0; k < 5; k++) { const t = k / 5; emit(a.x + (tgt.x - a.x) * t, a.y + 1.3, a.z + (tgt.z - a.z) * t, 0, .3, 0, .3, a.key === 'morel' ? 0xffe2a0 : 0x67d8ff); } } }
    animate(a.hm, an, dt);
  });
}

// verrouillage de cible et esquive (boutons tactiles CIBLE et ESQUIVE pendant les combats de campagne)
let locked = null, lockRing = null, btns = null;
function lock(h) {
  locked = h;
  if (!lockRing) { lockRing = new THREE.Mesh(new THREE.TorusGeometry(.9, .06, 6, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a5a, toneMapped: false })); scene.add(lockRing); }
  lockRing.visible = !!h;
}
function cycleLock() {
  const p = A.pl, list = HOSTILES.filter(h => !h.dead && h.gang === 'serm' && Math.hypot(h.x - p.x, h.z - p.z) < 40).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  if (!list.length) { lock(null); return; }
  const i = locked ? list.indexOf(locked) : -1; lock(i + 1 < list.length ? list[i + 1] : (locked ? null : list[0]));
  if (locked) A.toast('🎯 Cible verrouillée');
}
let dodgeT = 0, dodgeDir = null;
function dodge() {
  if (dodgeT > 0) return; const p = A.pl; if (p.car) return;
  const yaw = A.yaw ? A.yaw() : 0, mv = A.moveDir && A.moveDir();
  let dx, dz; if (mv) { dx = mv.x; dz = mv.z; } else { dx = Math.cos(yaw); dz = -Math.sin(yaw); }
  const l = Math.hypot(dx, dz) || 1; dodgeDir = { x: dx / l, z: dz / l }; dodgeT = .22; iframes = .5;
  ring(p.x, p.y + .1, p.z, 1.4, 0xffffff, .3);
}
function combatTick(dt) {
  const p = A.pl;
  if (iframes > 0) iframes -= dt;
  if (dodgeT > 0) { dodgeT -= dt; const nx = p.x + dodgeDir.x * 20 * dt, nz = p.z + dodgeDir.z * 20 * dt; if (!trCur() || dryIn(trCur(), nx, nz)) { p.x = nx; p.z = nz; } }
  if (locked && (locked.dead || !HOSTILES.includes(locked))) lock(null);
  if (locked) {
    lockRing.position.set(locked.x, locked.y + .06, locked.z); lockRing.rotation.y += dt * 2;
    if (A.setYaw && !A.busyUI()) A.setYaw(Math.atan2(-(locked.x - p.x), -(locked.z - p.z)));
  }
}
function buttons(show) {
  if (!btns) {
    btns = document.createElement('div'); btns.id = 'serm-btns';
    btns.innerHTML = '<button type="button" data-k="lock">🎯<span>CIBLE</span></button><button type="button" data-k="dodge">💨<span>ESQUIVE</span></button>';
    document.body.appendChild(btns);
    btns.querySelectorAll('button').forEach(b => { const go = e => { e.preventDefault(); e.stopPropagation(); b.dataset.k === 'lock' ? cycleLock() : dodge(); }; b.addEventListener('pointerdown', go); b.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); });
  }
  btns.classList.toggle('hidden', !show);
}

// ---------------------------------------------------------------- le rival : Ressac (deux phases bien différentes)
function makeRival(p) {
  const h = makeHostile(p.x, p.g, p.z - 8, 0x3fb6ff, { gang: 'serm', hp: 1400, look: { ...LOOK.ressac, shoes: 0, watch: false, chain: false }, calm: () => true });
  h.maxHp = 1400; h.lastHp = 1400; h.fireT = 99;
  h.hm.g.traverse(m => { if (m.isMesh && m.material?.emissive) { m.material = m.material.clone(); m.material.emissive.setHex(0x0a3a6a); m.material.emissiveIntensity = .5; } });
  const tele = new THREE.Mesh(new THREE.RingGeometry(.9, 1.0, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3fb6ff, transparent: true, opacity: .8, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })); tele.visible = false; scene.add(tele);
  const aim = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1, 6).translate(0, .5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff4a4a, transparent: true, opacity: .8, toneMapped: false })); aim.visible = false; scene.add(aim);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 10), new THREE.MeshBasicMaterial({ color: 0x3fb6ff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); scene.add(glow);
  const bar = document.createElement('div'); bar.id = 'serm-boss'; bar.innerHTML = '<small>RESSAC · le Rival du Léman</small><div><i></i></div><span></span>'; document.body.appendChild(bar);
  return { h, phase: 1, st: 'idle', t: 1.5, fx: [tele, aim, glow], tele, aim, glow, bar, n: 0, home: { x: p.x, z: p.z, g: p.g }, hintC: 0, hintS: 0 };
}
function rivalTick(dt) {
  const o = cur.o, R = o.rival, h = R.h, p = A.pl;
  if (!R.bar.isConnected) document.body.appendChild(R.bar);
  R.bar.querySelector('i').style.width = Math.max(0, h.hp / h.maxHp * 100) + '%';
  impacts(h);
  if (h.dead || h.hp <= 0) { R.bar.remove(); A.toast('Ressac est à terre !'); R.fx.forEach(m => scene.remove(m)); next(); return; }
  if (!o.helped && S.hp < 25 && (st().rel.veil >= 3)) { o.helped = true; rescue(); }
  const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz);
  if (R.phase === 1 && h.hp < h.maxHp * .5) { // passage en phase 2 : il s'envole au-dessus de l'eau
    R.phase = 2; R.st = 'rise'; R.t = 1.6; R.tele.visible = false;
    A.say([L('ressac', 'Assez joué sur le béton. Viens me chercher là-haut, si tu sais voler.')]);
    R.bar.querySelector('span').textContent = 'Phase 2 · reprends de la hauteur, frappe quand il souffle';
  }
  R.t -= dt; const face = Math.atan2(dx, dz); h.hm.g.rotation.y = face;
  const frozen = h.frozenT > 0;
  R.glow.position.set(h.x, h.y + 1, h.z);
  if (frozen) { R.st = R.phase === 1 ? 'idle' : R.st === 'tired' ? 'tired' : 'hover'; R.t = Math.max(R.t, .5); R.tele.visible = false; R.aim.visible = false; R.glow.material.opacity = 0; animate(h.hm, 'idle', 0); return; }
  if (R.phase === 1) {
    R.bar.querySelector('span').textContent = R.bar.querySelector('span').textContent || 'Phase 1 · esquive sa charge, saute son onde, la ❄ glace le fige';
    if (R.st === 'idle') {
      // il tourne autour de Kaito à distance
      const want = 9, k = (d - want) * .6, sx = -dz / (d || 1), sz = dx / (d || 1);
      h.x += (dx / (d || 1) * k + sx * 2.2) * dt; h.z += (dz / (d || 1) * k + sz * 2.2) * dt; animate(h.hm, 'run', dt);
      if (R.t <= 0) { R.n++; R.st = R.n % 3 === 0 ? 'slamPrep' : 'chargePrep'; R.t = R.st === 'slamPrep' ? 1.15 : .95; R.dir = { x: dx / (d || 1), z: dz / (d || 1) };
        if (R.st === 'chargePrep' && R.hintC++ < 1) A.toast('💡 Il se ramasse et brille : il va charger ! ESQUIVE sur le côté.');
        if (R.st === 'slamPrep' && R.hintS++ < 1) A.toast('💡 Il lève les bras : onde de choc ! SAUTE ou décolle.'); }
    } else if (R.st === 'chargePrep') {
      animate(h.hm, 'crouch', dt); R.glow.material.opacity = .35 + Math.sin(performance.now() * .03) * .15; R.dir = { x: dx / (d || 1), z: dz / (d || 1) };
      if (R.t <= 0) { R.st = 'charge'; R.t = .8; R.glow.material.opacity = 0; R.hit = false; }
    } else if (R.st === 'charge') {
      h.x += R.dir.x * 26 * dt; h.z += R.dir.z * 26 * dt; animate(h.hm, 'run', dt);
      if (!R.hit && Math.hypot(p.x - h.x, p.z - h.z) < 1.7 && p.y - h.y < 2) { R.hit = true; hurt(22); A.shake && A.shake(.5); }
      if (R.t <= 0) { R.st = 'idle'; R.t = 1.4 + rand(0, .8); }
    } else if (R.st === 'slamPrep') {
      animate(h.hm, 'cheer', dt); R.tele.visible = true; const k = 1 - R.t / 1.15; R.tele.scale.setScalar(1 + k * 8); R.tele.position.set(h.x, h.y + .08, h.z);
      if (R.t <= 0) { R.tele.visible = false; ring(h.x, h.y + .2, h.z, 9, 0x3fb6ff, .7); A.shake && A.shake(.4);
        if (d < 9.5 && p.y - groundY(p.x, p.z, p.y) < 1.1) hurt(18);
        R.st = 'idle'; R.t = 1.8; }
    }
    h.y = groundY(h.x, h.z, h.y);
  } else {
    // phase 2 : au-dessus du bord du lac, lances d'eau visées et vagues
    const hoverY = R.home.g + 7;
    if (R.st === 'rise') { h.y += (hoverY - h.y) * Math.min(1, dt * 2); animate(h.hm, 'idle', dt); if (R.t <= 0) { R.st = 'hover'; R.t = 1.2; R.n = 0; } }
    else if (R.st === 'hover') {
      const sx = -dz / (d || 1), sz = dx / (d || 1); h.x += sx * 3 * dt + (dx / (d || 1)) * (d - 12) * .3 * dt; h.z += sz * 3 * dt + (dz / (d || 1)) * (d - 12) * .3 * dt; h.y += (hoverY - h.y) * dt;
      animate(h.hm, 'idle', dt);
      if (R.t <= 0) { R.n++; if (R.n > 3) { R.st = 'tired'; R.t = 2.8; R.n = 0; A.toast('Ressac reprend son souffle : c’est le moment !'); }
        else if (R.n % 2) { R.st = 'spearAim'; R.t = .85; R.tgt = { x: p.x, y: p.y + 1, z: p.z }; }
        else { R.st = 'wavePrep'; R.t = 1.2; R.tgt = { x: p.x, z: p.z }; } }
    } else if (R.st === 'spearAim') {
      R.aim.visible = true; R.tgt = { x: p.x, y: p.y + 1, z: p.z }; const v = new THREE.Vector3(R.tgt.x - h.x, R.tgt.y - h.y - 1.2, R.tgt.z - h.z), len = v.length();
      R.aim.position.set(h.x, h.y + 1.2, h.z); R.aim.scale.set(1, 1, len); R.aim.lookAt(R.tgt.x, R.tgt.y, R.tgt.z);
      if (R.t <= 0) { R.aim.visible = false; R.st = 'spear'; R.t = .35; R.lock = { ...R.tgt }; }
    } else if (R.st === 'spear') {
      for (let k = 0; k < 6; k++) { const t = 1 - R.t / .35; emit(h.x + (R.lock.x - h.x) * t, h.y + 1.2 + (R.lock.y - h.y - 1.2) * t, h.z + (R.lock.z - h.z) * t, rand(-.5, .5), rand(-.5, .5), rand(-.5, .5), .3, 0x9fe3ff); }
      if (R.t <= 0) { if (Math.hypot(p.x - R.lock.x, p.y + 1 - R.lock.y, p.z - R.lock.z) < 1.5) hurt(16); ring(R.lock.x, R.lock.y - 1, R.lock.z, 1.6, 0x9fe3ff, .4); R.st = 'hover'; R.t = 1.1; }
    } else if (R.st === 'wavePrep') {
      R.tele.visible = true; const k = 1 - R.t / 1.2; R.tele.scale.setScalar(2 + k * 6); R.tele.position.set(R.tgt.x, groundY(R.tgt.x, R.tgt.z, p.y) + .08, R.tgt.z);
      if (R.t <= 0) { R.tele.visible = false; ring(R.tgt.x, groundY(R.tgt.x, R.tgt.z, p.y) + .2, R.tgt.z, 8, 0x3fb6ff, .8);
        if (Math.hypot(p.x - R.tgt.x, p.z - R.tgt.z) < 8 && p.y - groundY(p.x, p.z, p.y) < 2.5) hurt(20);
        R.st = 'hover'; R.t = 1.2; }
    } else if (R.st === 'tired') {
      h.y += (R.home.g + 3 - h.y) * dt * 2; animate(h.hm, 'crouch', dt); R.glow.material.opacity = .15;
      if (R.t <= 0) { R.glow.material.opacity = 0; R.st = 'hover'; R.t = 1.2; }
    }
    if (R.st === 'tired' && h.hp < h.lastHp) h.hp -= (h.lastHp - h.hp) * .5; // vulnérable quand il souffle
  }
  h.hm.g.position.set(h.x, h.y, h.z);
}

// ---------------------------------------------------------------- chapitre II : Velvet Vice
const VV = { mira: [2.75, 3.5], vartan: [-4.1, -2.45], loge: [3.0, -3.0] };
function prepVelvet() {
  const o = cur.o; o.npcs = []; o.heard = o.heard || {};
  o.npcs.push(o.mira = mkNpc(where({ int: 'velours', at: VV.mira }), 'mira'));
  o.npcs.push(o.vartan = mkNpc(where({ int: 'velours', at: VV.vartan }), 'vartan', { tag: PURPLE }));
  const lp = where({ int: 'velours', at: VV.loge });
  o.loge = { ...lp }; const m = new THREE.Mesh(new THREE.OctahedronGeometry(.18), new THREE.MeshBasicMaterial({ color: 0xff6a6a, toneMapped: false })); m.position.set(lp.x, lp.y + 1.4, lp.z); scene.add(m); (o.fx = o.fx || []).push(m); o.logeM = m;
  o.p = o.mira;
}
const MIRA_1 = [L('mira', 'Toi, tu n’es pas un client. Les clients ne regardent pas les sorties en entrant.'),
  L('mira', 'La « Sirène » ? C’est le Pacte qui achète les alliances, une par une. Ils veulent tout le Léman sous contrat.'),
  L('mira', 'Vartan, là-bas dans l’alcôve, te sourira et te dira le contraire. Si tu veux une preuve : demande au casino d’où sortent les jetons « VV ».')];
const VARTAN_1 = [L('vartan', 'Kaito. Madame Orsini parle de vous avec… intérêt. Asseyez-vous.'),
  L('vartan', 'Le Pacte n’achète rien : il échange. Quelqu’un imite notre sceau pour nous faire porter ses crimes. Un notaire, dit-on.'),
  L('vartan', 'Mira travaille pour celui qui la paie le mieux. Moi, je vous offre un allié. Le kiosque du Flon vend leurs téléphones jetables : allez voir.')];
function velvetTick(dt) {
  const o = cur.o, p = A.pl, m = st();
  if (!inInterior('velours')) { leadTick(); return; }
  if (!o.npcs) prepVelvet();
  for (const n of o.npcs) { const d = Math.hypot(p.x - n.x, p.z - n.z); n.hm.g.rotation.y = Math.atan2(p.x - n.x, p.z - n.z); animate(n.hm, o.talking === n ? 'talk' : 'idle', dt); n.tag.rotation.y += dt * 2;
    if (!o.talking && d < 2.4 && !A.busyUI()) { const nm = WHO[n.key][0]; A.prompt('<b>E</b> Parler à ' + nm, () => talkVelvet(n)); return; } }
  o.logeM.rotation.y += dt * 3;
  if (!o.talking && !o.heard.loge && Math.hypot(p.x - o.loge.x, p.z - o.loge.z) < 1.8 && !A.busyUI()) A.prompt('<b>E</b> Fouiller la loge (risqué)', () => searchLoge());
  if (o.guards) { const alive = o.guards.filter(h => !h.dead); for (const h of alive) { const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz); h.alert = true; if (l > 1.8) { h.x += dx / l * 3 * dt; h.z += dz / l * 3 * dt; const q = freeInside(h.x, h.z); h.x = q.x; h.z = q.z; h.hm.g.position.set(h.x, h.y, h.z); } else { h.mt = (h.mt || 0) - dt; if (h.mt <= 0) { h.mt = 1.2; hurt(6); } } impacts(h); }
    if (!alive.length) { o.guards.forEach(h => setTimeout(() => removeHostile(h), 3000)); o.guards = null; carnetFound(); } }
}
function talkVelvet(n) {
  const o = cur.o, m = st(); o.talking = n;
  const end = () => { o.talking = null; };
  if (n === o.mira) {
    if (!o.heard.mira) { A.say(MIRA_1, () => { o.heard.mira = true; end(); clue('mira', 'Mira : le Pacte achèterait les alliances'); maybeChoice(); }); return; }
  } else if (!o.heard.vartan) { A.say(VARTAN_1, () => { o.heard.vartan = true; end(); clue('vartan', 'Vartan : quelqu’un imite le sceau du Pacte'); maybeChoice(); }); return; }
  maybeChoice(true, end);
}
function maybeChoice(force, end) {
  const o = cur.o;
  if (!(o.heard.mira && o.heard.vartan) && !force) return;
  if (!(o.heard.mira && o.heard.vartan)) { A.say([K('Je dois entendre les deux versions avant de choisir.')], end); return; }
  const leads = ['casino', 'kiosque'].filter(k => o.heard[k]).length;
  A.say([L('rec', 'Deux récits. Le casino' + (o.heard.casino ? ' (vu)' : '') + ' et le kiosque' + (o.heard.kiosque ? ' (vu)' : '') + ' offrent d’autres pistes' + (leads ? '.' : ', si tu veux vérifier avant de choisir.')),
    { who: WHO.kaito[0], col: GOLD, txt: 'Qui crois-tu ?', choices: [
      { txt: 'Croire Mira (la Garde de Vevey t’attend)', fn: () => setC2('mira') },
      { txt: 'Croire Vartan (« Je ramène le Registre au Pacte »)', fn: () => setC2('vartan') },
      { txt: 'Pas encore : aller vérifier une piste', fn: () => { A.toast('Pistes : Grand Casino du Flon (Hélène) et le kiosque de Lausanne (Mme Pittet)'); } }] }], () => { o.talking = null; if (st().choice.c2) next(); });
}
function setC2(k) { st().choice.c2 = k; if (k === 'mira') { rel('veil', 2); promise('mira', 'veil', 'Ne jamais livrer Mira'); } else if (k === 'vartan') { rel('pacte', 2); promise('vartan', 'pacte', 'Ramener le Registre au Pacte'); } else rel('libre', 2); }
function searchLoge() {
  const o = cur.o; o.heard.loge = true;
  A.say([K('Vartan regarde la scène. La loge est à moi.'), L('rec', 'Un carnet fermé par un code. Tu peux le forcer (mini-jeu facultatif) ou l’arracher, au risque d’être vu.'),
    { who: WHO.kaito[0], col: GOLD, txt: 'Comment faire ?', choices: [
      { txt: 'Déchiffrer le code (mini-jeu)', fn: () => { setTimeout(() => { if (window.__MJ) window.__MJ.play('chiffre', { story: true }, () => carnetFound()); else carnetFound(); }, 300); } },
      { txt: 'Arracher le carnet (combat)', fn: () => { const p = A.pl; o.guards = []; for (let i = 0; i < 3; i++) o.guards.push(spawnFoe(p, cur.s, i, 3, 60)); A.toast('Les videurs t’ont vu !'); } }] }]);
}
function carnetFound() {
  const o = cur.o; if (!o || o.carnet) return; o.carnet = true; if (o.logeM) o.logeM.visible = false;
  clue('carnet', 'Le carnet de la loge : une faussaire, Nadia, à Vevey');
  A.say([L('rec', 'Dans le carnet : des rendez-vous, des sommes, et un nom souligné deux fois : « Nadia, laissez-passer, Vevey ».'),
    { who: WHO.kaito[0], col: GOLD, txt: 'Suivre le carnet plutôt que l’un des deux ?', choices: [
      { txt: 'Suivre le carnet (aucun des deux)', fn: () => setC2('carnet') },
      { txt: 'Non, écouter encore Mira et Vartan', fn: () => {} }] }], () => { if (st().choice.c2) next(); });
}
// pistes du casino et du kiosque : les PNJ apparaissent dans ces intérieurs pendant le chapitre II
function leadTick() {
  const o = cur.o, p = A.pl, R = INT.cur; if (!R) { if (o.leadNpc) { dropNpc(o.leadNpc); o.leadNpc = null; } return; }
  const id = R.studioParent?.id || R.id, which = id === 'casino_lausanne' ? 'casino' : id === 'kiosk_lausanne' ? 'kiosque' : null;
  if (!which) return;
  if (!o.leadNpc || o.leadNpc.which !== which) { dropNpc(o.leadNpc); const q = where({ int: id, at: [0, 0] }); if (!q) return; o.leadNpc = mkNpc(q, which === 'casino' ? 'helene' : 'pittet'); o.leadNpc.which = which; }
  const n = o.leadNpc; animate(n.hm, 'idle', 1 / 60); n.hm.g.rotation.y = Math.atan2(p.x - n.x, p.z - n.z);
  if (!o.heard[which] && Math.hypot(p.x - n.x, p.z - n.z) < 2.4 && !A.busyUI()) A.prompt('<b>E</b> Parler à ' + WHO[n.key][0], () => {
    A.say(which === 'casino' ? [L('helene', 'Les jetons « VV » ? Une série réservée, numérotée à la main. Payée en liquide par un notaire, toujours le même. Il signe « H.S. ».'), K('Un notaire… ni Mira ni Vartan n’en parlent pareil.')]
      : [L('pittet', 'Des téléphones jetables, oui. Livrés chaque jeudi à Vevey, au nom d’une certaine Nadia. Le Pacte ? Jamais vu ici.'), K('Alors quelqu’un ment. Ou les deux.')], () => {
      o.heard[which] = true; clue(which, which === 'casino' ? 'Jetons « VV » payés par un notaire « H.S. »' : 'Téléphones jetables livrés à Vevey'); rel(which === 'casino' ? 'veil' : 'libre', 1); A.toast('Retourne au Velvet Vice pour choisir');
    });
  });
}
// conséquence visible : la salle a changé
function consequence() {
  const k = st().choice.c2;
  const t = k === 'mira' ? [L('mira', 'Un verre, sur la maison. « Le verre de Kaito », je l’appellerai comme ça. Vartan est parti sans finir le sien.')]
    : k === 'vartan' ? [L('vartan', 'Mira a pris sa soirée. J’ai pris sa place au bar, le temps de vous dire : Luciano Bianchi vous attend à Vevey.')]
    : [L('rec', 'La loge est sens dessus dessous. Un videur te suit des yeux jusqu’à la porte. Mira et Vartan font semblant de ne pas te voir.')];
  setTimeout(() => A.say(t, () => { if (cur && cur.s.t === 'consequence') next(); }), 600);
}

// ---------------------------------------------------------------- chapitre IV : la vedette sur le lac, ou la route du quai
function openWater(c, x, z, rMin, rMax, clear) {
  const wet = (X, Z) => c.hAt && (c.hAt(X, Z) ?? -1) < .25 && !dryIn(c, X, Z);
  for (let r = rMin; r <= rMax; r += 5) for (let k = 0; k < 36; k++) { const a = k / 36 * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r;
    if (!wet(X, Z)) continue; let ok = true; for (let j = 0; j < 12 && ok; j++) { const b = j / 12 * 6.283; ok = wet(X + Math.cos(b) * clear, Z + Math.sin(b) * clear); } if (ok) return { x: X, z: Z }; }
  return null;
}
function shoreNear(c, x, z) {
  for (let r = 1; r < 40; r += 1) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (dryIn(c, X, Z) && !sceneSolid(c, X, Z)) return { x: X, z: Z }; }
  return null;
}
function prepBoat() {
  const c = trCur(); if (!c || c.id !== 'montreux') return false;
  const o = cur.o, d = c.landmarks.debarcadere;
  // ponton de départ : de l'eau libre (4 m autour) près du débarcadère, mais hors de l'arrêt du bateau CGN
  const dock = openWater(c, d[0], d[1], 12, 70, 4); if (!dock) return false;
  const shore = shoreNear(c, dock.x, dock.z) || { x: d[0], z: d[1] };
  // la « Sirène » au large : eau libre sur 16 m autour (coque + 3 feux)
  const far = openWater(c, dock.x, dock.z, 60, 220, 32) || openWater(c, dock.x, dock.z, 45, 220, 24) || openWater(c, dock.x, dock.z, 30, 220, 16); if (!far) return false;
  const dx = far.x - dock.x, dz = far.z - dock.z;
  o.dock = dock; o.sirene = far; o.fires = []; o.shore = shore;
  const Y = c.Y + .1;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(5, 1.6, 16), new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: .8 })); hull.position.set(far.x, Y + .4, far.z); hull.rotation.y = Math.atan2(dx, dz); scene.add(hull);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 4), new THREE.MeshStandardMaterial({ color: 0xd8d0c0 })); cab.position.set(0, 1.9, -3); hull.add(cab);
  o.fx = [hull];
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + .4, X = far.x + Math.cos(a) * 11, Z = far.z + Math.sin(a) * 11;
    const f = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3, 8), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: .85, toneMapped: false })); f.position.set(X, Y + 1.6, Z); scene.add(f); o.fx.push(f);
    o.fires.push({ x: X, z: Z, m: f, hold: 0, out: false }); }
  o.phase = 'board'; o.p = { x: shore.x, y: Y, z: shore.z, g: c.floor(shore.x, shore.z) ?? Y };
  o.pier = where({ sc: 'montreux', at: 'debarcadere' });
  return true;
}
function boatTick(dt) {
  const o = cur.o, p = A.pl, c = trCur(); if (!c || c.id !== 'montreux') return;
  for (const f of o.fires) if (!f.out) { f.m.scale.y = 1 + Math.sin(performance.now() * .012 + f.x) * .2; if (Math.random() < .3) emit(f.x, f.m.position.y + 1.2, f.z, rand(-.3, .3), 1.8, rand(-.3, .3), .8, 0x555555); }
  if (o.phase === 'board') {
    setBeacon(o.p, '#ffa04a');
    if (!BATEAU.active() && Math.hypot(p.x - o.p.x, p.z - o.p.z) < 6 && !A.busyUI()) A.prompt('<b>E</b> Monter dans la vedette (prêtée, gratuite)', () => { if (BATEAU.start(o.dock.x, o.dock.z, Math.atan2(o.sirene.x - o.dock.x, o.sirene.z - o.dock.z))) { o.phase = 'fires'; o.boat = true; A.toast('🚤 Joystick : barrer et accélérer · ACTION près d’un quai : accoster'); } });
    return;
  }
  if (o.phase === 'fires') {
    if (!BATEAU.active()) { o.phase = 'board'; return; }
    const f = o.fires.find(q => !q.out); if (!f) { o.phase = 'case'; o.case = new THREE.Mesh(new THREE.BoxGeometry(.8, .5, .6), new THREE.MeshBasicMaterial({ color: 0xffd36a, toneMapped: false })); o.case.position.set(o.sirene.x + 4, c.Y + .5, o.sirene.z + 4); scene.add(o.case); o.fx.push(o.case); A.toast('Les feux sont éteints : récupère la mallette qui flotte'); return; }
    setBeacon({ x: f.x, z: f.z, g: c.Y }, '#ff7a2a');
    const b = BATEAU.pos(), d = Math.hypot(b.x - f.x, b.z - f.z);
    if (d < 7) { f.hold += dt; A.hint('🚒 Lance à eau de la vedette… ' + Math.min(100, Math.round(f.hold / 1.6 * 100)) + ' %'); for (let k = 0; k < 3; k++) emit(b.x, c.Y + 1.5, b.z, (f.x - b.x) * .5 + rand(-.3, .3), 2, (f.z - b.z) * .5 + rand(-.3, .3), .6, 0x9fe3ff, 4); if (f.hold > 1.6) { f.out = true; scene.remove(f.m); A.toast('🔥 Feu éteint (' + o.fires.filter(q => q.out).length + '/3)'); } }
    return;
  }
  if (o.phase === 'case') {
    o.case.rotation.y += dt * 2; setBeacon({ x: o.case.position.x, z: o.case.position.z, g: c.Y }, GOLD);
    const b = BATEAU.pos(); if (BATEAU.active() && Math.hypot(b.x - o.case.position.x, b.z - o.case.position.z) < 5) { scene.remove(o.case); o.phase = 'back'; A.toast('Mallette récupérée ! Ramène la vedette au débarcadère et accoste (ACTION)'); }
    return;
  }
  if (o.phase === 'back') {
    setBeacon(o.pier, '#ffa04a');
    if (!BATEAU.active()) { o.phase = 'walk'; o.boat = false; A.toast('À quai. Remonte le débarcadère à pied.'); }
    return;
  }
  if (o.phase === 'walk') { setBeacon(o.pier, '#ffa04a'); if (Math.hypot(p.x - o.pier.x, p.z - o.pier.z) < 10) next(); }
}
function prepRoute() {
  const c = trCur(); if (!c || c.id !== 'montreux') return false;
  const o = cur.o, pts = [['debarcadere', 0, 30], ['grand_rue', 0, 0], ['grand_rue', -30, 140], ['marche', 0, -40], ['marche', 0, 0]];
  o.balises = pts.map(([k, dx, dz]) => where({ sc: 'montreux', at: k, dx, dz })).filter(Boolean); o.bi = 0; o.timer = 150;
  if (!o.gift) { o.gift = true; try { A.deliverCar('scooter'); A.toast('🛵 Un scooter t’attend : prends-le, ou cours.'); } catch (e) {} }
  o.orb = orb(o.balises[0], '#ffa04a'); o.p = o.balises[0];
  return true;
}
function routeTick(dt) {
  const o = cur.o, p = A.pl, b = o.balises[o.bi];
  o.orb.rotation.y += dt;
  if (Math.hypot(p.x - b.x, p.z - b.z) < 9) {
    o.bi++; if (o.bi >= o.balises.length) { A.timer && A.timer(null); next(); return; }
    o.p = o.balises[o.bi]; o.orb.position.set(o.p.x, o.p.g + 1.2, o.p.z); A.toast('Balise ' + o.bi + '/' + (o.balises.length - 1)); o.timer += 20;
  }
  o.timer -= dt; A.timer && A.timer(o.timer);
  if (o.timer <= 0) { A.timer && A.timer(null); A.toast('La camionnette t’a semé… elle s’arrête quand même au marché. Rejoins-la.'); o.bi = o.balises.length - 1; o.p = o.balises[o.bi]; o.orb.position.set(o.p.x, o.p.g + 1.2, o.p.z); o.timer = 999; }
}

// ---------------------------------------------------------------- fin : le choix des deux serments, générique, épilogue
function finalChoice() {
  const m = st();
  const pm = m.promises.filter(p => p.kept === null).map(p => p.txt);
  setTimeout(() => A.say([
    L('hs', 'Tu as gagné. Le Registre est à tes pieds. Donne-le à qui tu veux : chacun t’en voudra.'),
    L('rec', 'Morel tend la main d’un côté. De l’autre, un message d’Orsini clignote sur LEMAN-OS. Leïla, elle, attend ta décision en silence.' + (pm.length ? ' Promesses encore ouvertes : ' + pm.join(', ') + '.' : '')),
    { who: WHO.kaito[0], col: GOLD, txt: 'Quel serment prêtes-tu ?', choices: [
      { txt: 'Serment des Veilleurs : le Registre à Morel, tout est publié', fn: () => ending('veil') },
      { txt: 'Pacte des Ombres : le Registre au coffre d’Orsini', fn: () => ending('pacte') },
      { txt: 'Sans serment : brûler ce qui menace les gens, garder le reste', fn: () => ending('libre') }] }]), 600);
}
function ending(k) {
  const m = st(); if (m.ending) return; m.ending = k; m.active = false; rel(k, 3);
  if (k === 'pacte') { keep('vartan'); keep('service'); keep('mira', false); } else { keep('vartan', false); keep('mira'); }
  keep('ressac', ch('c5b') === 'aide' && ch('c3') === 'rival');
  clearStep(); setBeacon(null);
  pay('fin', 5000, 'Les Deux Serments');
  commit(); playScene('fin_' + k, () => credits(k));
}
function credits(k) {
  const el = document.createElement('div'); el.id = 'serm-credits';
  const t = { veil: 'Le Serment des Veilleurs', pacte: 'Le Pacte des Ombres', libre: 'Sans serment' }[k];
  el.innerHTML = `<div class="roll"><small>LOZ’ANGELES SUPER</small><h1>Les Deux Serments</h1><h2>${t}</h2>
    <p>Kaito</p><p>Leïla · Mira · Lucien Vartan · Noé Chappuis</p><p>Inspectrice Morel · Borée du Léman · Madame Orsini · Luciano Bianchi · Nadia</p><p>Ressac, le Rival du Léman</p><p>Henri Sauvain, dit H.S., le Notaire</p>
    <p class="s">Ouchy · Lausanne · Vevey · Montreux · Villeneuve</p><p class="s">Intérieurs originaux : Leïla & Charlie, Têtard Studio</p><p class="s">Une histoire écrite pour Toledo</p></div><button type="button">Continuer à jouer</button>`;
  document.body.appendChild(el); ['pointerdown', 'touchstart', 'click'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));
  el.querySelector('button').onclick = () => { el.remove(); epilogue(k); };
  setTimeout(() => el.classList.add('on'), 50);
}
function epilogue(k) {
  const m = st(); m.ch = 6; m.step = 0; m.active = false; if (!m.done.includes(5)) m.done.push(5); cur = null; hud(); commit();
  A.toast('Épilogue · LEMAN-OS › Serments : ' + SIDE[k].name);
  setTimeout(() => A.say([L(k === 'libre' ? 'leila' : k === 'veil' ? 'morel' : 'vartan', k === 'veil' ? 'Les Veilleurs patrouillent dès ce soir. Quand quelqu’un appelle au secours, LEMAN-OS te préviendra.' : k === 'pacte' ? 'Le Pacte a des contrats pour vous. Des livraisons discrètes, rien de sale. Regardez LEMAN-OS.' : 'J’ai monté un tableau d’enquête à la maison. Des affaires à résoudre, quand tu veux. Regarde LEMAN-OS.')]), 900);
  placeReactions();
}
// le monde se souvient : un lieu et un PNJ réagissent à la fin choisie
let reactG = null;
function placeReactions() {
  const k = st().ending; if (!k) return;
  if (reactG) { reactG.removeFromParent(); reactG = null; }
  const c = trCur(); reactG = new THREE.Group(); scene.add(reactG);
  if (k === 'veil' && c && c.id === 'ouchy') { // bannières bleues des Veilleurs sur le quai d'Ouchy
    for (let i = 0; i < 5; i++) { const q = sceneSnap(c, -60 + i * 28, -8), y = c.floor(q.x, q.z) ?? c.Y; const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 4), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: .6 })); pole.position.set(q.x, y + 2, q.z); const fl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.6), new THREE.MeshStandardMaterial({ color: 0x1d5fae, side: THREE.DoubleSide, emissive: 0x0a2a5a, emissiveIntensity: .4 })); fl.position.set(q.x + .55, y + 3.1, q.z); reactG.add(pole, fl); }
  }
  if (k === 'libre' && !c && PL.palud) { // tableau d'enquête de Kaito, place de la Palud
    const q = A.snapToWalk(PL.palud.x + 6, PL.palud.z + 4), y = groundAt(q.x, q.z, (q.y ?? 0) + 3);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, .1), new THREE.MeshStandardMaterial({ color: 0x8a6a48 })); board.position.set(q.x, y + 1.5, q.z); reactG.add(board);
    for (let i = 0; i < 6; i++) { const n = new THREE.Mesh(new THREE.PlaneGeometry(.35, .3), new THREE.MeshBasicMaterial({ color: [0xfff3c8, 0xffd36a, 0xff8fb8][i % 3], toneMapped: false })); n.position.set(q.x - .8 + (i % 3) * .8, y + 1.7 - Math.floor(i / 3) * .5, q.z + .06); reactG.add(n); }
    reactG.userData.board = { x: q.x, z: q.z };
  }
}
let epiNpc = null;
function epilogueTick(dt) { // PNJ du Velvet Vice qui réagit à la fin choisie
  const k = st().ending; if (!k) return; const p = A.pl;
  if (inInterior('velours')) {
    if (!epiNpc) { const key = k === 'pacte' ? 'vartan' : 'mira'; epiNpc = mkNpc(where({ int: 'velours', at: VV.mira }), key, { tag: CK[k] }); }
    animate(epiNpc.hm, 'idle', dt); epiNpc.hm.g.rotation.y = Math.atan2(p.x - epiNpc.x, p.z - epiNpc.z);
    if (Math.hypot(p.x - epiNpc.x, p.z - epiNpc.z) < 2.4 && !A.busyUI()) A.prompt('<b>E</b> Parler à ' + WHO[epiNpc.key][0], () => A.say([
      k === 'veil' ? L('mira', 'Depuis que le Registre est publié, plus personne ne vient me faire peur. Ton verre est toujours offert, Veilleur.')
        : k === 'pacte' ? L('vartan', 'La table VIP est à vous, ce soir et les autres. Orsini dit que le Léman n’a jamais été aussi calme… et aussi à nous.')
        : L('mira', 'Ni Veilleurs ni Pacte ? Les deux te détestent un peu. Moi, ça me plaît. Le verre de Kaito, comme d’habitude ?')]));
  } else if (epiNpc) { dropNpc(epiNpc); epiNpc = null; }
  if (reactG?.userData.board && !trCur()) { const b = reactG.userData.board; if (Math.hypot(p.x - b.x, p.z - b.z) < 3 && !side && !A.busyUI()) A.prompt('<b>E</b> Tableau d’enquête · nouvelle affaire', () => startSide()); }
}
export function startSide() {
  const k = st().ending; if (!k || side) return; if (cur) clearStep();
  st().runs++; side = { def: SIDE[k], step: 0, ...SIDE[k] }; side.steps = SIDE[k].steps; side.col = SIDE[k].col; side.name = SIDE[k].name;
  if (trCur()) { travelTo('lausanne'); }
  A.toast('▶ ' + side.name); restoreStep();
}
function stopSide() { if (cur) clearStep(); side = null; setBeacon(null); hud(); }
function finishSide() { const n = side?.name; side = null; clearStep(); setBeacon(null); hud(); A.toast('✓ ' + n + ' terminée'); commit(); }
function finishChapter() {
  if (side) return finishSide();
  const m = st(), c = CHAPTERS[m.ch - 1];
  if (!c) return;
  if (!m.done.includes(c.n)) m.done.push(c.n);
  m.ch++; m.step = 0; cur = null; setBeacon(null); commit();
  const nx = CHAPTERS[m.ch - 1];
  if (nx) { A.toast('✓ Chapitre ' + c.n + ' terminé · ' + c.name); setTimeout(() => restoreStep(), 1200); }
}

// ---------------------------------------------------------------- K.-O. pendant la campagne : on reprend près de l'action
export function sermentsKO() {
  if (!ready || !cur || !st().active && !side) return false;
  const s = cur.s; if (!['fight', 'boss', 'boat', 'chase', 'route', 'velvet'].includes(s.t)) return false;
  const o = cur.o, p = A.pl;
  if (BATEAU.active()) BATEAU.stop(false);
  const back = o.p && !o.p.hm ? o.p : null;
  S.hp = 100; p.vy = 0;
  if (back) { const a = rand(0, 6.28); let x = back.x + Math.cos(a) * 10, z = back.z + Math.sin(a) * 10; if (trCur()) { const q = sceneSnap(trCur(), x, z); x = q.x; z = q.z; } else if (!W.inside) { const q = A.snapToWalk(x, z); x = q.x; z = q.z; } else { const q = freeInside(x, z); x = q.x; z = q.z; } p.x = x; p.z = z; p.y = W.inside ? W.inside.y : groundY(x, z, back.y) + .3; }
  // le combat repart (les vagues déjà gagnées restent gagnées), sans rejouer le dialogue
  if (s.t === 'fight') { const n = val(s.n); o.foes.forEach(h => removeHostile(h)); o.foes = []; for (let i = 0; i < n; i++) o.foes.push(spawnFoe(o.p, s, i, n, s.hp)); if (s.hs) { o.boss = null; const keepW = o.wave; o.ready = false; o.wave = keepW; prepFight(s, val(s.at)); } }
  if (s.t === 'boss' && o.rival) { o.rival.h.hp = Math.max(o.rival.h.hp, o.rival.phase === 2 ? o.rival.h.maxHp * .5 : o.rival.h.hp); }
  if (s.t === 'boat') { o.phase = o.phase === 'walk' ? 'walk' : 'board'; o.boat = false; }
  A.toast('K.-O. · tu reprends près de l’action, rien n’est perdu', true);
  return true;
}

// ================================================================== boucle et interface
function hud() {
  if (!hudEl) return;
  const m = st(), on = !!(cur && (m.active || side)) && !cine;
  hudEl.classList.toggle('hidden', !on); if (!on) return;
  const c = chapter(), s = cur.s;
  let txt = val(s.obj) || '';
  const sid = stepScene(s); if (sid && curId() !== sid) txt = A.inside() ? 'Sors du bâtiment, puis voyage gratuit vers ' + CITY[sid] : 'Va à ' + CITY[sid] + ' (voyage gratuit)';
  if (s.t === 'fight' && cur.o.foes) { const a = cur.o.foes.filter(h => !h.dead).length; txt += ' (' + a + ' restant' + (a > 1 ? 's' : '') + (cur.o.waves > 1 ? ' · vague ' + (cur.o.wave + 1) + '/' + cur.o.waves : '') + ')'; }
  if (s.t === 'collect' && cur.o.items) txt += ' (' + cur.o.items.filter(i => i.got).length + '/' + cur.o.items.length + ')';
  const go = sid && curId() !== sid && !A.inside() ? `<button type="button" data-go="${sid}">🚆 Y aller</button>` : '';
  const html = `<small style="color:${c.col}">${side ? side.name : 'Les Deux Serments · ' + ['I', 'II', 'III', 'IV', 'V'][c.n - 1] + '. ' + c.name}</small><span>${esc(txt)}</span>${go}`;
  if (hudEl._h !== html) { hudEl.innerHTML = html; hudEl._h = html; const b = hudEl.querySelector('[data-go]'); if (b) b.onclick = e => { e.stopPropagation(); const s2 = cur?.s; travelTo(b.dataset.go, s2 && val(s2.at) && val(s2.at).sc ? val(s2.at) : (b.dataset.go === 'lausanne' ? { at: s2?.t === 'goto' ? 'flon' : 'flon' } : null)); }; }
}
function stepTick(dt) {
  const s = cur.s, o = cur.o, p = A.pl;
  if (['scene', 'call', 'choice', 'reward', 'final', 'consequence'].includes(s.t)) return;
  if (!o.ready && !prepare(s)) { setBeacon(null); return; }
  cur.t += dt;
  if (s.t === 'goto') {
    o.orb.rotation.y += dt; o.orb.rotation.x += dt * .5;
    if (o.timer != null) { o.timer -= dt; A.timer && A.timer(o.timer); if (o.timer <= 0) { A.timer && A.timer(null); A.toast('Trop tard… le client est parti. Contrat raté.', true); return finishSide(); } }
    if (s.water) { if (Math.random() < .2) ring(o.p.x + rand(-6, 6), o.p.g + .1, o.p.z + rand(-6, 6), 2, 0x3fb6ff, .6); }
    if (Math.hypot(p.x - o.p.x, p.z - o.p.z) < (s.r || 5) && Math.abs(p.y - o.p.g) < 30) { if (o.timer != null) A.timer && A.timer(null); next(); }
  } else if (s.t === 'talk') {
    const n = o.npc; n.tag.rotation.y += dt * 2; const d = Math.hypot(p.x - n.x, p.z - n.z);
    n.hm.g.rotation.y = Math.atan2(p.x - n.x, p.z - n.z); animate(n.hm, o.talking ? 'talk' : 'idle', dt);
    if (!o.talking && d < 3.6 && !p.car && !A.busyUI()) A.prompt('<b>E</b> Parler à ' + WHO[n.key][0], () => {
      o.talking = true; const ls = lines(s).slice();
      const chs = val(s.choice); if (chs) ls.push({ who: WHO.kaito[0], col: GOLD, txt: 'Que fais-tu ?', choices: chs.map(c => ({ txt: c.txt, fn: () => { st().choice[s.ck] = c.key; c.fn && c.fn(); } })) });
      A.say(ls, () => { if (cur && cur.s === s) { s.after && s.after(); next(); } });
    });
  } else if (s.t === 'fight') fightTick(s, dt);
  else if (s.t === 'chase') {
    const n = o.npc, dx = o.to.x - n.x, dz = o.to.z - n.z, l = Math.hypot(dx, dz), dp = Math.hypot(p.x - n.x, p.z - n.z);
    const sp = dp > 30 ? n.sp * .5 : n.sp; // il ralentit si Kaito est loin : la course reste jouable
    if (l > 1) { n.x += dx / l * sp * dt; n.z += dz / l * sp * dt; } n.y = groundY(n.x, n.z, n.y); n.hm.g.position.set(n.x, n.y, n.z); n.hm.g.rotation.y = Math.atan2(dx, dz); animate(n.hm, l > 1 ? 'run' : 'idle', dt);
    o.p = { x: n.x, z: n.z, g: n.y, y: n.y, hm: true };
    if (dp < 2.4 || (l < 1 && dp < 6)) { lastAt = { sc: curId(), x: n.x, z: n.z }; A.toast('Rattrapé !'); next(); }
  } else if (s.t === 'collect') {
    for (const it of o.items) if (!it.got) {
      if (it.n) { animate(it.n.hm, 'crouch', dt); it.n.tag.rotation.y += dt * 2; } else { it.m.rotation.y += dt * 2; }
      if (Math.hypot(p.x - it.p.x, p.z - it.p.z) < 2.2) { it.got = true; it.n ? dropNpc(it.n) : scene.remove(it.m); A.toast('Trouvé : ' + s.label + ' (' + o.items.filter(i => i.got).length + '/' + o.items.length + ')'); }
    }
    const rest = o.items.find(i => !i.got); o.p = rest ? rest.p : null;
    if (!rest) next();
  } else if (s.t === 'interior') { if (inInterior(s.id)) next(); }
  else if (s.t === 'velvet') velvetTick(dt);
  else if (s.t === 'boss') rivalTick(dt);
  else if (s.t === 'boat') boatTick(dt);
  else if (s.t === 'route') routeTick(dt);
}
let reconSeen = false, lastScene = null;
export function sermentsTick(dt) {
  if (!ready || !A || S.state !== 'play') { if (cine) cineTick(dt); return; }
  const m = st();
  if (cine) { cineTick(dt); hud(); return; }
  // reconnaissance aérienne facultative (chapitre IV) : un vol depuis l'aéro-club de La Blécherette
  if (m.ch === 4 && !m.recon) { if (aviationActive()) reconSeen = true; else if (reconSeen) { reconSeen = false; m.recon = true; A.toast('✈ Reconnaissance faite : un accès par les toits au port de Villeneuve'); commit(); } }
  if ((m.active || side) && cur) { try { stepTick(dt); } catch (e) { console.warn('serments', e); } }
  else if (m.active && !cur && m.ch <= 5) restoreStep();
  else if (m.ending && m.ch <= 5 && !document.getElementById('serm-credits')) epilogue(m.ending); // partie quittée pendant le générique
  const fighting = !!(cur && ['fight', 'boss'].includes(cur.s.t) && cur.o.ready) || !!(cur?.s.t === 'velvet' && cur.o.guards);
  buttons(fighting && !A.busyUI()); combatTick(dt);
  if (allies.length) alliesTick(dt);
  if (cur && cur.o.ready && !['velvet'].includes(cur.s.t)) { const t = cur.o.p; setBeacon(t && cur.s.t !== 'boat' ? t : (cur.s.t === 'boat' ? beacon && beacon.visible ? { x: beacon.position.x, z: beacon.position.z, g: beacon.position.y + 1 } : null : null), chapter()?.col); }
  else if (!cur || cur.s.t === 'velvet') setBeacon(null);
  if (beacon && beacon.visible) beacon.material.opacity = .16 + Math.sin(performance.now() * .004) * .06;
  const sid = curId(); if (sid !== lastScene) { lastScene = sid; if (m.ending) placeReactions(); }
  epilogueTick(dt);
  hud();
}
export function sermentsMini(dot) {
  if (!cur || !cur.o.ready) return; const t = cur.o.p; if (t && t.x != null) dot(t.x, t.z, chapter()?.col || GOLD, 6);
}

// ---------------------------------------------------------------- LEMAN-OS : app « Serments »
export function sermentsPhone(esc2) {
  const m = st(), E = esc2 || esc;
  const chs = CHAPTERS.map(c => `<div class="ph-card"><div><b>${m.done.includes(c.n) ? '✓' : m.ch === c.n ? '▶' : '○'} ${['I', 'II', 'III', 'IV', 'V'][c.n - 1]}. ${E(c.name)}</b><span>${CITY[c.city]}</span></div></div>`).join('');
  const bar = (k, label, eff) => { const v = m.rel[k] || 0; return `<div class="ph-card"><div><b style="color:${CK[k]}">${label} · ${v > 0 ? '+' : ''}${v}</b><span>${E(eff)}</span><span class="serm-bar"><i style="width:${Math.round((v + 10) / 20 * 100)}%;background:${CK[k]}"></i></span></div></div>`; };
  const effV = m.rel.veil >= 3 ? 'Effet actif : Borée te relève une fois par combat' : 'À +3 : Borée vient te relever en combat';
  const effP = m.choice.c2 === 'vartan' ? 'Effet actif : entrée discrète au port de Villeneuve, vedette prêtée' : 'Un contact du Pacte ouvrirait une route';
  const effL = (m.choice.c2 === 'carnet' || m.rel.libre >= 4) ? 'Effet actif : point faible des chefs (+30 % de dégâts)' : 'À +4 : Leïla trouve les points faibles';
  const prom = m.promises.length ? m.promises.map(p => `<div class="ph-card"><div><b>${p.kept === null ? '…' : p.kept ? '🤝' : '💔'} ${E(p.txt)}</b><span>${p.kept === null ? 'En cours' : p.kept ? 'Tenue' : 'Rompue'}</span></div></div>`).join('') : '<div class="ph-card"><div><span>Aucune promesse pour l’instant.</span></div></div>';
  const clues = m.clues.length ? m.clues.map(c => `<div class="ph-card"><div><span>🔎 ${E(c.txt)}</span></div></div>`).join('') : '';
  const scenes = m.seen.length ? m.seen.filter(id => SCENES[id]).map(id => `<button class="ph-btn" type="button" data-serm-scene="${id}">▶ ${E(val(SCENES[id].sub))}</button>`).join(' ') : '<span>Les scènes vues apparaîtront ici.</span>';
  const s = cur && cur.s, obj = s ? val(s.obj) || '' : '';
  const main = m.ending
    ? `<div class="ph-card big"><small>ÉPILOGUE</small><b>${E({ veil: 'Le Serment des Veilleurs', pacte: 'Le Pacte des Ombres', libre: 'Sans serment' }[m.ending])}</b><span>La ville se souvient de ton choix.</span><button class="ph-btn" type="button" data-serm="side">${side ? 'En cours…' : '▶ ' + E(SIDE[m.ending].name)}</button></div>`
    : `<div class="ph-card big"><small>LES DEUX SERMENTS</small><b>${m.started ? 'Chapitre ' + ['I', 'II', 'III', 'IV', 'V'][m.ch - 1] : 'Nouvelle campagne'}</b><span>${E(m.active ? obj : m.started ? 'En pause' : 'Cinq chapitres, de Ouchy à Villeneuve.')}</span><button class="ph-btn" type="button" data-serm="${m.active ? 'pause' : 'go'}">${m.active ? 'Mettre en pause' : m.started ? '▶ Continuer' : '▶ Commencer'}</button></div>`;
  return main + '<h4 class="emp-sub">Chapitres</h4>' + chs + '<h4 class="emp-sub">Relations</h4>' + bar('veil', 'Confiance des Veilleurs', effV) + bar('pacte', 'Influence du Pacte', effP) + bar('libre', 'Liberté', effL)
    + '<h4 class="emp-sub">Promesses</h4>' + prom + (clues ? '<h4 class="emp-sub">Indices</h4>' + clues : '') + '<h4 class="emp-sub">Scènes</h4><div class="ph-card"><div>' + scenes + '</div></div>';
}
export function sermentsPhoneClick(t, close) {
  const b = t.closest('[data-serm],[data-serm-scene]'); if (!b) return false;
  if (b.dataset.sermScene) { close(); playScene(b.dataset.sermScene, null); return true; }
  const k = b.dataset.serm; close();
  if (k === 'go') startCampaign(); else if (k === 'pause') pauseCampaign(); else if (k === 'side') startSide();
  return true;
}
// carte du menu principal
export function sermentsHub() {
  const m = st();
  const t = m.ending ? 'Épilogue · ' + { veil: 'Veilleurs', pacte: 'Pacte', libre: 'Sans serment' }[m.ending] : m.started ? 'Chapitre ' + ['I', 'II', 'III', 'IV', 'V'][Math.min(5, m.ch) - 1] + ' · ' + CHAPTERS[Math.min(5, m.ch) - 1].name : 'Nouvelle campagne · 5 chapitres';
  return `<div class="hb-story serm-hub" style="margin-top:12px;background:linear-gradient(100deg,#05070af5 0%,#0a1428cc 50%,#1a0a2a88 100%),url(img/intro-montreux.jpg) center/cover,#0a1020"><div class="k">CAMPAGNE · ${m.done.filter(n => n <= 5).length}/5 CHAPITRES</div><h2>Les Deux Serments</h2><p>Un réseau veut tenir toutes les alliances du Léman. De Ouchy à Villeneuve, Kaito remonte jusqu’à lui, puis choisit : Veilleurs, Pacte des Ombres, ou aucun serment.</p><div class="hb-row"><button type="button" class="hb-go serm-go">▶ ${m.started ? 'Continuer la campagne' : 'Commencer la campagne'}<small>${t}</small></button></div></div>`;
}
export function sermentsHubBind(root, ensureGame) {
  const b = root.querySelector('.serm-go'); if (!b) return;
  b.onclick = () => ensureGame(() => startCampaign(true));
}

export function initSerments(api) {
  A = api; st();
  // Cinéma du Léman (autre fil, js/cinema.js) : les scènes déjà vues deviennent revoyables, si ce module est présent
  const cineReg = (n = 0) => { const C = window.__CINE; if (!C || !C.register) { if (n < 20) setTimeout(() => cineReg(n + 1), 1500); return; }
    for (const id of Object.keys(SCENES)) { const D = SCENES[id]; try { C.register({ id: 'serm-' + id, title: 'Les Deux Serments · ' + val(D.sub), desc: val(D.title), unlocked: () => st().seen.includes(id), engine: done => { playScene(id, done); return true; } }); } catch (e) {} } };
  setTimeout(() => cineReg(), 2000);
  const css = document.createElement('style');
  css.textContent = `#serm-hud{position:fixed;left:50%;transform:translateX(-50%);top:calc(56px + env(safe-area-inset-top));z-index:30;max-width:min(560px,70vw);background:#0a0d14e0;border:1px solid #ffffff2a;border-radius:12px;padding:6px 12px;color:#fff;font:600 12.5px var(--body,system-ui),sans-serif;display:flex;flex-direction:column;gap:2px;pointer-events:auto}
#serm-hud.hidden{display:none}#serm-hud small{font-size:10.5px;letter-spacing:.06em}#serm-hud button{align-self:flex-start;margin-top:3px;font:inherit;font-size:12px;color:#1a1206;background:#d9b46a;border:0;border-radius:8px;padding:6px 10px;min-height:32px}
body.talking #serm-hud,body.phoneon #serm-hud{display:none}
#serm-btns{position:fixed;right:calc(150px + env(safe-area-inset-right));bottom:calc(150px + env(safe-area-inset-bottom));z-index:29;display:flex;flex-direction:column;gap:8px}
#serm-btns.hidden{display:none}#serm-btns button{width:58px;height:58px;border-radius:50%;border:2px solid #ffffff55;background:#0a0d14b0;color:#fff;font:700 18px system-ui;display:flex;flex-direction:column;align-items:center;justify-content:center;touch-action:none}
#serm-btns button span{font-size:8.5px;letter-spacing:.04em}
#serm-boss{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));z-index:30;width:min(420px,60vw);text-align:center;color:#fff;font:700 11px system-ui;text-shadow:0 1px 3px #000}
#serm-boss div{height:8px;border-radius:4px;background:#ffffff22;overflow:hidden;margin:3px 0}#serm-boss i{display:block;height:100%;background:linear-gradient(90deg,#3fb6ff,#9fe3ff)}#serm-boss span{font-weight:600;font-size:10.5px;opacity:.9}
.serm-call{position:fixed;top:calc(10px + env(safe-area-inset-top));left:50%;transform:translate(-50%,-140%);z-index:57;display:flex;gap:10px;align-items:center;background:#101826f0;border:1px solid #ff8fb877;border-radius:16px;padding:8px 14px;color:#fff;font:600 13px system-ui;transition:transform .35s}
.serm-call.on{transform:translate(-50%,0)}.serm-call i{font-style:normal;font-size:20px;color:#7fe08a}.serm-call small{display:block;font-size:10px;opacity:.7}
#serm-credits{position:fixed;inset:0;z-index:221;background:#000;color:#f4ecdc;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;transition:opacity 1s;font-family:var(--serif,serif);text-align:center;overflow:hidden}
#serm-credits.on{opacity:1}#serm-credits .roll{animation:sermRoll 26s linear forwards}#serm-credits small{letter-spacing:.35em;color:#e9c98a;font-size:12px}#serm-credits h1{color:#d9b46a;margin:6px 0}#serm-credits h2{font-size:18px;margin:0 0 24px;color:#fff}
#serm-credits p{margin:10px 0;font-size:15px}#serm-credits p.s{font-size:12px;opacity:.7}#serm-credits button{position:absolute;bottom:calc(16px + env(safe-area-inset-bottom));font:600 14px system-ui;color:#1a1206;background:#d9b46a;border:0;border-radius:12px;padding:12px 18px;min-height:44px}
@keyframes sermRoll{from{transform:translateY(60vh)}to{transform:translateY(-110%)}}
.serm-bar{display:block;height:5px;border-radius:3px;background:#ffffff1c;margin-top:4px;overflow:hidden}.serm-bar i{display:block;height:100%}`;
  document.head.appendChild(css);
  hudEl = document.createElement('div'); hudEl.id = 'serm-hud'; hudEl.className = 'hidden';
  ['pointerdown', 'touchstart'].forEach(ev => hudEl.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
  document.body.appendChild(hudEl);
  addEventListener('keydown', e => { if (S.state !== 'play' || !btns || btns.classList.contains('hidden')) return; if (e.code === 'Digit1') cycleLock(); if (e.code === 'Digit2') dodge(); });
  ready = true;
  window.__SERM = { st, start: startCampaign, pause: pauseCampaign, playScene, get cur() { return cur; }, next, ending, startSide, CHAPTERS, SCENES, REVELATION, travelTo, where, ko: sermentsKO, hub: sermentsHub, get side() { return side; },
    jump: (chN, step = 0) => { const m = st(); clearStep(); m.started = true; m.ch = chN; m.step = step; m.active = true; restoreStep(); } };
}
