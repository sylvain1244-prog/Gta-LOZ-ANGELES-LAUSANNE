// « Les Deux Serments » (12 déc. 2026) : la campagne en dix chapitres de Loz’Angeles Super.
// Ouchy → Lausanne (Velvet Vice, la photo impossible) → Vevey (Ressac) → Montreux (le lac) → Villeneuve (le dépôt)
// → la Cité (les deux serments) → Vevey (Ressac) → Flon (la trahison du m2) → Villeneuve (les onze traces) → Ouchy (le Régent des Heures).
// Le mystère : ce n'est pas la première fois que Kaito tombe à Ouchy, c'est la première fois qu'il découvre qu'il est déjà tombé.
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
const CK = { veil: '#7ac8f0', pacte: '#c07af0', libre: '#ffd36a', vilain: '#ff5a5a' };
const st = () => {
  const s = supState();
  if (!s.serm) s.serm = { v: 2, started: false, introSeen: false, ch: 0, step: 0, done: [], choice: {}, promises: [], rel: { veil: 0, pacte: 0, libre: 0 }, clues: [], paid: [], seen: [], ending: null, recon: false, runs: 0, active: false };
  const m = s.serm; m.rel = m.rel || { veil: 0, pacte: 0, libre: 0 }; m.choice = m.choice || {}; m.paid = m.paid || []; m.seen = m.seen || []; m.clues = m.clues || []; m.promises = m.promises || []; m.done = m.done || [];
  if ((m.v || 1) < 2 && A) migrate(m); // sauvegarde chargée après le démarrage : migration au premier passage
  return m;
};
const ch = k => st().choice[k];
const rel = (k, v) => { const m = st(); m.rel[k] = clamp((m.rel[k] || 0) + v, -10, 10); };
const clue = (id, txt) => { const m = st(); if (!m.clues.some(c => c.id === id)) { m.clues.push({ id, txt }); A.toast('🔎 Indice : ' + txt); } };
const promise = (id, to, txt) => { const m = st(); if (!m.promises.some(p => p.id === id)) m.promises.push({ id, to, txt, kept: null }); };
const keep = (id, v = true) => { const p = st().promises.find(q => q.id === id); if (p && p.kept === null) { p.kept = v; rel(p.to, v ? 1 : -2); A.toast((v ? '🤝 Promesse tenue : ' : '💔 Promesse rompue : ') + p.txt); } };
const pay = (key, chf, why) => { const m = st(); if (m.paid.includes(key)) return false; m.paid.push(key); addMoney(chf, why); A.toast('+' + chf.toLocaleString('fr-CH') + ' CHF · ' + why); return true; };
const carnet = (city, txt) => { const m = st(); m.carnet = m.carnet || []; if (!m.carnet.some(c => c.txt === txt)) { m.carnet.push({ city, txt, n: m.carnet.length + 1 }); A.toast('📓 Leïla date une page du Carnet'); } };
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
  parrain: { skin: 1, hair: 2, hairCol: 5, beard: 1, build: 2, outfit: 2 },
  regent: { skin: 0, hair: 0, hairCol: 5, beard: 0, build: 1, outfit: 2 },
};
const WHO = {
  noe: ['Noé Chappuis', '#cfe3a0'], coureur: ['Le coureur', '#bbbbbb'], mira: ['Mira', '#ff9fd2'], vartan: ['Lucien Vartan', PURPLE],
  helene: ['Hélène, croupière', '#e6c27a'], pittet: ['Mme Pittet, kiosque', '#9fd3c7'], morel: ['Inspectrice Morel', BLUE], luciano: ['Luciano Bianchi', '#d8b45a'],
  nadia: ['Nadia la faussaire', '#ffb36a'], orsini: ['Madame Orsini', PURPLE], boree: ['Borée du Léman', '#67d8ff'], ressac: ['Ressac', '#3fb6ff'],
  hs: ['H.S.', '#e8e2d4'], marchand: ['Le marchand', '#f0c080'], passant: ['Une passante', '#dddddd'], leila: ['Leïla', LEILA], kaito: ['Kaito', GOLD], parrain: ['Le Parrain', '#c8a070'], regent: ['Le Régent des Heures', '#b9a6ff'],
  rec: ['Récit', '#f4ecdc'],
};
const L = (k, txt) => ({ who: WHO[k][0], col: WHO[k][1], txt });
const K = txt => L('kaito', txt);
const nextContact = () => ch('c2') === 'vartan' ? 'luciano' : ch('c2') === 'carnet' ? 'nadia' : 'morel';
const lender = () => ch('c2') === 'vartan' ? 'luciano' : ch('c2') === 'carnet' ? 'nadia' : 'morel';

// ================================================================== la trahison du Notaire (chapitre VIII)
export const REVELATION = {
  name: 'Henri Sauvain', alias: 'H.S., le Notaire',
  lines: [
    L('rec', 'Le dernier homme du Parrain tombe. Sur le quai du m2, quelqu’un applaudit lentement.'),
    L('hs', 'Bravo, Kaito. Lorenzi a fait exactement ce que j’attendais de lui : du bruit.'),
    K('C’est vous qui lui avez donné mon heure de passage.'),
    L('hs', 'Je t’ai livré. Comme les onze autres fois. Je ne suis ni arbitre, ni homme de loi. Je sers le Régent des Heures.'),
    L('hs', 'Un exilé d’un autre monde. Il t’a enfermé dans cette nuit, et chaque guerre des familles cachait ce qui se répétait. Qui remarque une nuit de plus, quand tout le monde se bat ?'),
    L('hs', 'Vingt ans que j’attends que la prophétie s’accomplisse : l’éclair tombe, l’éclair oublie, l’éclair recommence.'),
    L('rec', 'Les gouttes de pluie s’arrêtent en l’air, autour de Kaito. Quand elles retombent, le Notaire a disparu.'),
    K('Pas cette fois.')],
};

// ================================================================== scènes (sous-titrées, passables, revoyables)
export const SCENES = {
  intro: { title: 'LOZ’ANGELES SUPER', sub: 'Les Deux Serments', lines: [
    L('rec', 'Autour du Léman, chaque famille a ses serments. Chaque pacte se signe la nuit, et s’oublie le matin.'),
    L('rec', 'Mais quelqu’un les garde tous. Quelqu’un qui écrit, recopie, archive. Et qui attend.'),
    L('rec', 'Ouchy, 23 h. Le dernier bateau est rentré. Sur ce quai, quelqu’un a vu ce qu’il ne fallait pas voir.'),
    K('Encore une nuit calme, qu’ils disaient. Allons voir ça.')] },
  ch1: { title: 'CHAPITRE I', sub: 'Le Dernier Quai · Ouchy', lines: [L('rec', 'Objectif : rejoins le débarcadère d’Ouchy.')] },
  ch2: { title: 'CHAPITRE II', sub: 'La photo impossible · Lausanne', lines: [
    L('rec', 'Le Flon ne dort jamais. Sous les arches, les néons du Velvet Vice clignent comme un clin d’œil.'),
    K('Une informatrice, un émissaire, et deux histoires qui ne collent pas. Il va falloir choisir qui croire.')] },
  ch3: { title: 'CHAPITRE III', sub: 'Le Rival du Léman · Vevey', lines: [
    L('rec', 'Vevey, 21 h. Les réverbères de la gare clignotent en bleu. Ce n’est pas une panne.'),
    K('Le lac est trop agité pour une nuit sans vent.')] },
  ressac: { title: 'PREMIÈRE APPARITION', sub: 'Ressac', lines: [
    L('rec', 'L’eau du quai recule d’un coup. Puis une colonne se dresse, et un homme se tient dessus, les bras croisés.'),
    L('ressac', 'On m’a dit qu’un éclair était tombé à Ouchy. Je m’attendais à plus grand.'),
    L('ressac', 'On me paie bien pour que la Sirène arrive à bon port. Et toi, tu es dans les marges de mon client. Je vais t’effacer.'),
    K('Ressac, c’est ça ? Viens. Le quai est assez large pour deux.')] },
  ch4: { title: 'CHAPITRE IV', sub: 'Les feux de la Riviera · Montreux', lines: [
    L('rec', 'Au large de Montreux, une lueur orange danse sur l’eau. La « Sirène » brûle, et le Registre avec elle.'),
    K('Si la moitié de ces pages coule, on ne saura jamais qui a juré quoi.')] },
  ch5: { title: 'CHAPITRE V', sub: 'Le dépôt du port · Villeneuve', lines: [
    L('rec', 'Villeneuve, port. Le dépôt des voleurs est éclairé comme en plein jour.'),
    K('La deuxième moitié du Registre est là-dedans. Et peut-être quelques réponses.')] },
  ch6: { title: 'CHAPITRE VI', sub: 'Les Deux Serments · la Cité', lines: [
    L('rec', 'Lausanne, la Cité. Sur le parvis de la Cathédrale, trois familles et un notaire attendent un éclair.'),
    K('J’ai l’impression d’avoir déjà monté ces marches. Beaucoup de fois.')] },
  ch7: { title: 'CHAPITRE VII', sub: 'Le Ressac · Vevey', lines: [
    L('rec', 'Vevey, le quai. Le lac est plat comme un miroir. Ressac attend, sans ses vagues.'),
    K('Seul, il a dit. Ça sent le piège ou la confession.')] },
  ressac2: { title: 'LA REVANCHE', sub: 'Ressac', lines: [
    L('ressac', 'Tu as choisi les passants, l’autre nuit. J’ai eu le temps de réfléchir à ça, au fond du lac.'),
    L('ressac', 'Avant de parler, on termine. Si je perds, je te dis tout.')] },
  ch8: { title: 'CHAPITRE VIII', sub: 'La trahison du m2 · Flon', lines: [
    L('rec', 'Lausanne-Flon, minuit moins le quart. Le dernier m2 attend à quai, portes ouvertes. Personne sur le quai.'),
    K('Le Notaire a dit minuit. Il est en avance, ou c’est moi.')] },
  revelation: { title: 'LE MASQUE TOMBE', sub: () => REVELATION.alias, lines: () => REVELATION.lines },
  ch9: { title: 'CHAPITRE IX', sub: 'Les onze traces · Villeneuve', lines: [
    L('rec', 'Villeneuve, au petit matin. Le lac est gris, la Grand-Rue encore vide.'),
    L('leila', 'Si tu t’es laissé des messages, Kaito, c’est que tu savais que tu oublierais. Et que tu savais que je serais là.')] },
  traces: { title: 'LA ONZIÈME TRACE', sub: 'Pourquoi tu es là', lines: [
    L('rec', 'La dernière trace est écrite d’une main tremblante, mais c’est la même main. La sienne.'),
    K('« On m’a envoyé ici pour libérer les mondes que le Régent tient sous son emprise. Pour rendre à chaque monde son propre temps. »'),
    K('Je ne suis pas tombé à Ouchy par hasard. Je suis tombé ici parce que c’est ici qu’il se cache.')] },
  depart: { title: 'AVANT LE DÉPART', sub: 'Leïla', lines: [
    L('leila', 'Dans ton carnet, tu as écrit onze fois que tu allais le battre. Cette fois, écris aussi pourquoi tu veux revenir.'),
    K('… Pour toi. Pour Adès et Mitsukette. Pour le canapé, et le café trop fort du matin.'),
    L('leila', 'Voilà. Maintenant c’est écrit. Va.')] },
  ch10: { title: 'CHAPITRE X', sub: 'La dernière minute · Ouchy', lines: () => [
    L('rec', 'Ouchy, 23 h 59. La pluie tombe sur le quai où tout a commencé. Aux portes de la ville, les alliés tiennent les passages ouverts.'),
    L(st().choice.oath === 'pacte' ? 'vartan' : st().choice.oath === 'libre' ? 'nadia' : 'morel', st().choice.oath === 'pacte' ? 'Les routes du Pacte sont fermées à tout ce qui n’est pas toi. Personne n’entrera.' : st().choice.oath === 'libre' ? 'Ressac tient le lac, moi les ruelles. On ne viendra pas t’aider : c’est ton duel.' : 'Borée gèle le m2, la Garde tient la gare. Personne ne viendra te voler ce combat.'),
    K('Personne ne vient. C’est bien. C’est à moi de le finir.')] },
  regent: { title: 'LE RÉGENT DES HEURES', sub: 'La dernière minute', lines: [
    L('rec', 'La pluie s’arrête en l’air. Chaque goutte reste suspendue, comme une horloge qui retient son souffle.'),
    L('regent', 'Douze fois tu es tombé ici. Onze fois tu as oublié. Tu crois vraiment que la douzième sera différente ?'),
    K('Oui. Parce que cette fois, j’ai écrit pourquoi je reviens.'),
    L('regent', 'Alors viens, petit éclair. Je t’apprendrai encore une fois à perdre.')] },
  victoire: { title: 'LA DERNIÈRE MINUTE', sub: 'Le temps reprend', lines: [
    L('rec', 'Le Régent se fige à son tour. Puis il se brise, comme une vitre, en milliers de minutes.'),
    L('rec', 'Très loin, dans d’autres mondes, des horloges repartent. Chacun retrouve son propre temps.'),
    L('rec', 'Mais Lausanne n’est pas rembobinée. Les habitants, les familles, Leïla : tout le monde garde la mémoire de tes décisions.'),
    L('leila', 'Il est minuit une. Tu es toujours là. Tu te souviens de moi ?'),
    K('De tout. Même de la question du quai.')] },
  fin_veil: { title: 'FIN · HÉROS', sub: 'Le Serment des Veilleurs', lines: [
    L('morel', 'Le Registre sera publié. Chaque famille saura ce qu’elle a promis, et à qui. Plus personne ne pourra les faire chanter.'),
    L('boree', 'Les quais d’Ouchy, Vevey, Montreux : les Veilleurs y seront chaque nuit. Tu es des nôtres, Kaito.'),
    K('Je jure de protéger les quartiers. Pas les puissants : les gens.')] },
  fin_pacte: { title: 'FIN · MAFIA', sub: 'Le Pacte des Ombres', lines: [
    L('orsini', 'Le Registre dort dans mon coffre. Personne ne le lira, et tout le monde le saura. C’est ça, l’influence.'),
    L('vartan', 'Le Pacte tient parole, Kaito : tes routes seront ouvertes, tes contacts répondront. Toujours.'),
    K('Je jure de tenir mes accords. Et de vous rappeler les vôtres.')] },
  fin_libre: { title: 'FIN · SANS SERMENT', sub: 'Sans serment', lines: [
    L('leila', 'Tu as brûlé les pages qui menaçaient des gens, et tu as gardé le reste dans un carton chez nous. Typique.'),
    L('leila', 'Ni Veilleurs, ni Pacte. Juste toi, moi, Adès et Mitsukette, et une ville qui ne sait plus qui la tient.'),
    K('Je ne jure rien. Je regarde. Et quand il le faut, j’interviens.')] },
  fin_vilain: { title: 'FIN · VILAIN', sub: 'Le Nouveau Notaire', lines: [
    L('rec', 'Les autres mondes ont retrouvé leur temps. Lausanne, elle, a trouvé un nouveau maître.'),
    L('orsini', 'Toutes les familles signent chez toi, maintenant. Même moi. Tu as pris la place du Notaire, en mieux habillé.'),
    L('leila', 'Tu as gagné, Kaito. Je ne sais juste plus très bien contre qui.'),
    K('Personne ne m’enfermera plus jamais. C’est moi qui tiens les serments, désormais.')] },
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
// un menu de bateau ou de train resté ouvert (autre module) bloquerait la touche Action dans la ville suivante
function closeMenus() { for (const [id, x] of [['saga-m', '.sg-x'], ['train', '.mt-x']]) { const e = document.getElementById(id); if (e && !e.classList.contains('hidden')) { const b = e.querySelector(x); b ? b.click() : e.classList.add('hidden'); } } }
async function travelTo(id, spec) {
  if (travelling) return; travelling = true;
  try {
    if (A.inside()) { A.toast('Sors d’abord du bâtiment', true); return; }
    closeMenus();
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

const QUESTION = 'Leïla… sur le quai, quand tu m’as vu tomber du ciel, pourquoi tu n’as pas eu peur ?';
const C2 = { n: 2, id: 'lausanne', city: 'lausanne', name: 'La photo impossible', col: '#ff9fd2', steps: [
  { t: 'scene', id: 'ch2' },
  { t: 'goto', at: { sc: 'lausanne', at: 'velours' }, r: 4, obj: 'Va jusqu’à la porte du Velvet Vice (Flon)' },
  { t: 'interior', id: 'velours', obj: 'Entre au Velvet Vice par sa porte' },
  { t: 'velvet', obj: 'Écoute Mira (au bar) et Vartan (dans l’alcôve), puis choisis qui croire' },
  { t: 'consequence', obj: 'Regarde la salle' },
  { t: 'call', who: 'leila', obj: 'Appelle Leïla', lines: [
    L('leila', 'Kaito, un homme a laissé une carte pour toi au vestiaire du Velvet : « Henri Sauvain, notaire. Parvis de la Cathédrale. Ce soir. »'),
    L('leila', 'On l’appelle H.S. Les familles lui confient leurs serments, comme à un arbitre. Tu le connais ?'),
    K('Jamais entendu parler. ' + QUESTION),
    L('leila', 'Je te le dirai quand tu rentreras. Va voir ton notaire, et reviens-moi entier.')] },
  { t: 'goto', at: { sc: 'lausanne', at: 'cath', dx: 6 }, r: 8, obj: 'Rejoins le Notaire sur le parvis de la Cathédrale' },
  { t: 'talk', npc: 'hs', at: { sc: 'lausanne', at: 'cath', dx: 8, dz: 3 }, obj: 'Parle au Notaire', lines: [
    L('hs', 'Kaito. Henri Sauvain, notaire. Ni Veilleurs, ni Pacte : je garde les serments des familles, et le Registre où ils sont écrits.'),
    L('hs', 'On me l’a volé. Il est parti sur la « Sirène », en deux moitiés. Rapporte-le-moi et chaque famille te devra une faveur.'),
    K('Pourquoi moi ? Je suis arrivé hier soir.'),
    L('hs', 'Bien sûr. C’est toujours hier soir. Regarde plutôt ceci.')],
    after: () => { clue('photo', 'Une photo de toi au Flon, datée de novembre 2006'); photo('Lausanne-Flon · 14.11.2006', 'Toi. Sous les arches du Flon. Avec la cicatrice.', [
      L('hs', 'Prise sous les arches du Flon, il y a vingt ans. Vingt ans que j’attends que la prophétie s’accomplisse : un éclair tombe à Ouchy, et il sauve le Léman.'),
      K('C’est un montage. J’avais quoi, sept ans, en 2006 ?'),
      L('hs', 'Tu avais exactement le même âge qu’aujourd’hui. Va. Le Registre d’abord, les questions ensuite.')]); } },
  { t: 'call', who: 'leila', obj: 'Fais le point avec Leïla', lines: () => [
    L('leila', 'Une photo de toi en 2006 ? Kaito, en 2006 tu n’étais pas ici. Personne ne te connaissait. Moi la première.'),
    L('leila', ch('c2') === 'mira' ? 'Et Mira dit vrai, j’ai vérifié : la Garde de Vevey surveille aussi la Sirène. L’inspectrice Morel t’attend à la gare de Vevey.'
      : ch('c2') === 'vartan' ? 'Et tu as choisi le Pacte… Luciano Bianchi t’attend à la gare de Vevey. Méfie-toi des cadeaux d’Orsini.'
      : 'Et le carnet de la loge parle d’une faussaire, Nadia. Elle fait des laissez-passer pour les voleurs du Registre. Elle sera à la gare de Vevey.'),
    L('leila', 'Le train est gratuit pour toi ce soir, j’ai un ami aux CFF. File.')] },
  { t: 'reward', key: 'c2', chf: 600, why: 'Chapitre II · La photo impossible' },
] };

const C3 = { n: 3, id: 'vevey', city: 'vevey', name: 'Le Rival du Léman', col: '#3fb6ff', steps: [
  { t: 'scene', id: 'ch3' },
  { t: 'gap', city: 'Vevey', txt: 'le trajet en train depuis Lausanne', page: 'Kaito descend du train sans se souvenir d’y être monté.' },
  { t: 'goto', at: { sc: 'vevey', at: 'gare', dz: 12 }, r: 8, obj: 'Retrouve ton contact devant la gare de Vevey' },
  { t: 'talk', npc: nextContact, at: { sc: 'vevey', at: 'gare', dz: 12, dx: 3 }, obj: () => 'Parle à ' + WHO[nextContact()][0], lines: () => ({
    morel: [L('morel', 'Kaito. Mira m’a prévenue. Depuis une heure, les réverbères clignotent et le lac monte. Quelqu’un s’amuse avec l’eau.'), L('morel', 'Il y a du grabuge à la Grande-Place. Je te suis à distance.')],
    luciano: [L('luciano', 'Orsini t’embrasse. Elle m’a dit de t’aider, alors je t’aide : les voleurs du Registre ont un homme ici, un type qui commande à l’eau.'), L('luciano', 'Ça commence à la Grande-Place. Moi, je n’y vais pas. Toi, si.')],
    nadia: [L('nadia', 'C’est toi qui as fouillé la loge ? J’ai fait trois laissez-passer pour un certain Ressac. Trois. Il compte venir avec des amis.'), L('nadia', 'Ils sont à la Grande-Place. Je file avant que ça tourne mal.')],
  })[nextContact()], after: () => { rel(ch('c2') === 'vartan' ? 'pacte' : ch('c2') === 'carnet' ? 'libre' : 'veil', 1); } },
  { t: 'call', who: 'leila', obj: 'Leïla t’appelle', lines: [
    L('leila', 'Tu es bien arrivé à Vevey ? Tu as une drôle de voix.'),
    K(QUESTION),
    L('leila', '… Kaito. Tu m’as posé exactement cette question au Flon. Mot pour mot. La même pause avant « du ciel ».'),
    K('Non. Je… je ne m’en souviens pas.'),
    L('leila', 'D’accord. À partir de ce soir, je date chaque page du Carnet : l’heure, la ville, ce que tu dis. Si quelque chose t’efface, moi, je garde.')],
    after: () => carnet('Vevey', 'Kaito m’a reposé mot pour mot la question du Flon. Il ne s’en souvient pas. Ses pouvoirs, eux, sont intacts.') },
  { t: 'fight', at: { sc: 'vevey', at: 'grand_place' }, n: 3, hp: 90, foe: 'Voleur du Registre', obj: 'Grande-Place : un étal renversé, trois hommes. Neutralise-les', flicker: true },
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
  { t: 'chase', if: () => ch('c3') === 'rival', at: { sc: 'vevey', at: 'quai', dx: -30 }, to: { sc: 'vevey', at: 'debarcadere', dx: 10, dz: -6 }, obj: 'Rattrape Ressac au débarcadère', npcLook: 'ressac', speed: 6.2 },
  { t: 'talk', if: () => ch('c3') === 'rival', npc: 'ressac', at: '@last', obj: 'Parle à Ressac', lines: [
    L('ressac', 'Tu aurais pu les sauver. Tu m’as choisi, moi. Je ne sais pas si c’est du courage ou de l’orgueil.'),
    L('ressac', 'La « Sirène » brûlera cette nuit au large de Montreux. Celui qui me paie veut effacer la moitié du Registre. Moi, je n’étais pas d’accord.'),
    L('ressac', 'Si un jour tu as besoin de quelqu’un qui commande à l’eau… appelle. Peut-être que je répondrai.')], after: () => clue('montreux', 'La « Sirène » va brûler au large de Montreux') },
  { t: 'reward', key: 'c3', chf: 900, why: 'Chapitre III · Le Rival du Léman' },
] };

const C4 = { n: 4, id: 'montreux', city: 'montreux', name: 'Les feux de la Riviera', col: '#ffa04a', steps: [
  { t: 'scene', id: 'ch4' },
  { t: 'gap', city: 'Montreux', txt: 'le visage de Noé, le pêcheur d’Ouchy', page: 'Kaito m’a demandé « Noé ? Qui c’est ? ». Il l’a sauvé (ou cherché) il y a deux jours.' },
  { t: 'goto', at: { sc: 'montreux', at: 'debarcadere' }, r: 9, obj: 'Rejoins le débarcadère de Montreux' },
  { t: 'talk', npc: lender, at: { sc: 'montreux', at: 'debarcadere', dx: 10, dz: -6 }, obj: () => 'Parle à ' + WHO[lender()][0], lines: () => [
    ({ morel: L('morel', 'La vedette de la Société de sauvetage est à toi pour la nuit. Ne l’abîme pas, c’est la seule.'),
      luciano: L('luciano', 'Le Pacte te prête une vedette. Gratuitement. Bon, presque : un jour, on te demandera un service.'),
      nadia: L('nadia', 'J’ai « emprunté » une vedette au port. Ne pose pas de questions et ramène-la entière.') })[lender()],
    L('rec', 'La « Sirène » brûle au large. Une camionnette file aussi sur la route du quai avec la mallette de secours.'),
    L('rec', 'Pour aller plus loin : l’aéro-club de Lausanne (La Blécherette) permet une reconnaissance aérienne facultative avant Villeneuve.')],
    choice: [
      { txt: 'Prendre la vedette (mission sur le lac)', key: 'lac', fn: () => {} },
      { txt: 'Suivre la camionnette par la route du quai', key: 'route', fn: () => {} }], ck: 'c4', after: () => { if (lender() === 'luciano') promise('service', 'pacte', 'Rendre un service au Pacte'); } },
  { t: 'boat', if: () => ch('c4') === 'lac', obj: 'Pilote la vedette jusqu’à la « Sirène » et éteins les 3 feux' },
  { t: 'route', if: () => ch('c4') === 'route', obj: 'Suis la camionnette : passe les balises dans l’ordre' },
  { t: 'fight', if: () => ch('c4') === 'route', at: { sc: 'montreux', at: 'marche' }, n: 3, hp: 100, foe: 'Convoyeur', obj: 'La camionnette s’arrête au marché : neutralise les convoyeurs' },
  { t: 'call', who: 'leila', obj: 'Ouvre la mallette', lines: [
    L('rec', 'Dans la mallette : la moitié du Registre, des pages de serments signées, le cachet de cire « H.S. »… et une photo glissée entre deux pages.'),
    L('rec', 'Kaito, sur le débarcadère de Montreux. Même veste, même cicatrice. Au dos, une date : « 03.08.2014 ».'),
    L('leila', 'Deux photos, à huit ans d’écart, et tu n’as pas pris une ride. Je colle celle-ci dans le Carnet, avec la date du jour à côté.'),
    L('leila', 'L’autre moitié du Registre est au dépôt du port de Villeneuve. Le train y va, ou le bateau.')], after: () => { clue('hs', 'Le cachet « H.S. » : le Registre du Notaire'); clue('photo2', 'Une 2e photo de toi, à Montreux, datée de 2014'); carnet('Montreux', 'Deuxième photo : Montreux, 2014. Même visage qu’aujourd’hui.'); } },
  { t: 'reward', key: 'c4', chf: 1200, why: 'Chapitre IV · Les feux de la Riviera' },
] };

const C5 = { n: 5, id: 'villeneuve', city: 'villeneuve', name: 'Le dépôt du port', col: '#ff6a8a', steps: [
  { t: 'scene', id: 'ch5' },
  { t: 'gap', city: 'Villeneuve', txt: 'le nom de la petite siamoise', page: 'Kaito a dit « le chat siamois ». Il a oublié son nom : Mitsukette. Je le lui ai redit deux fois.' },
  { t: 'goto', at: { sc: 'villeneuve', at: 'port', dx: 30 }, r: 10, obj: 'Approche du port de Villeneuve' },
  { t: 'call', who: 'leila', obj: 'Prépare l’assaut avec Leïla', lines: () => [
    L('leila', 'Le dépôt est plein d’hommes armés. Une seule porte, ou presque.'),
    L('leila', [ch('c2') === 'vartan' && 'Vartan dit qu’il y a une entrée discrète par le quai du Pacte.', st().recon && 'Ta reconnaissance en avion montre un accès par les toits.', (ch('c2') === 'carnet' || st().rel.libre >= 3) && 'Nadia peut couper le courant du dépôt.'].filter(Boolean).join(' ') || 'Pas de raccourci cette fois. On y va de front ?')],
    choice: () => [
      { txt: 'Assaut de face (2 vagues)', key: 'face', fn: () => {} },
      ...(ch('c2') === 'vartan' ? [{ txt: 'Entrée discrète du Pacte (1 vague)', key: 'pacte', fn: () => rel('pacte', 1) }] : []),
      ...(st().recon ? [{ txt: 'Par les toits, grâce à la reconnaissance (1 vague)', key: 'toits', fn: () => rel('libre', 1) }] : []),
      ...((ch('c2') === 'carnet' || st().rel.libre >= 3) ? [{ txt: 'Couper le courant avec Nadia (1 vague)', key: 'courant', fn: () => rel('libre', 1) }] : [])], ck: 'c5a' },
  { t: 'fight', at: { sc: 'villeneuve', at: 'port' }, n: 4, hp: 110, foe: 'Garde du dépôt', waves: () => ch('c5a') === 'face' ? 2 : 1, obj: 'Prends le dépôt du port' },
  { t: 'call', who: 'leila', obj: 'Appelle à l’aide (ou pas)', lines: () => [
    L('leila', 'Il reste leurs chefs, autour de la deuxième moitié du Registre. Tu veux que j’appelle quelqu’un ?'),
    L('leila', ch('c3') === 'gens' ? 'Morel et les passants de Vevey ont promis de répondre.' : 'Ressac a dit qu’il répondrait peut-être…')],
    choice: () => [
      { txt: ch('c3') === 'gens' ? 'Appeler Morel et les Veilleurs' : 'Appeler Ressac', key: 'aide', fn: () => { if (ch('c3') === 'gens') { keep('appel'); rel('veil', 1); } else { keep('ressac'); rel('libre', 1); } } },
      { txt: 'Finir seul', key: 'seul', fn: () => { rel('libre', 2); if (ch('c3') === 'gens') keep('appel', false); } }], ck: 'c5b' },
  { t: 'fight', at: { sc: 'villeneuve', at: 'port', dx: -14 }, n: 4, hp: 150, foe: 'Chef des voleurs', allies: () => ch('c5b') === 'aide' ? (ch('c3') === 'gens' ? 'veil' : 'ressac') : null, obj: 'Les chefs des voleurs du Registre', pre: () => { if (ch('c2') === 'mira') A.toast('Mira ouvre la porte du bureau : un chef de moins'); } },
  { t: 'call', who: 'leila', obj: 'Ramasse le Registre', lines: [
    L('rec', 'Sur la table du bureau : la deuxième moitié du Registre. Et, gravées dans le bois, onze petites encoches, comme un prisonnier compte ses jours.'),
    L('leila', 'Le Notaire vient d’appeler. Il réunit les trois familles demain soir sur le parvis de la Cathédrale, pour lire le Registre complet.'),
    L('leila', 'Il veut que tu prêtes serment devant elles. Kaito… onze encoches. Tu as vu le chiffre, toi aussi ?')], after: () => clue('encoches', 'Onze encoches gravées dans le bureau du dépôt') },
  { t: 'reward', key: 'c5', chf: 1500, why: 'Chapitre V · Le dépôt du port' },
] };

const C6 = { n: 6, id: 'serments', city: 'lausanne', name: 'Les Deux Serments', col: '#d9b46a', steps: [
  { t: 'scene', id: 'ch6' },
  { t: 'gap', city: 'Lausanne · Cité', txt: 'ta première montée vers la Cathédrale', page: 'Étrange : Kaito connaît le nombre exact de marches de la Cité, mais ne se souvient pas d’y être monté.' },
  { t: 'goto', at: { sc: 'lausanne', at: 'cath', dx: 6 }, r: 9, obj: 'Rejoins le conseil des familles, parvis de la Cathédrale' },
  { t: 'talk', npc: 'hs', at: { sc: 'lausanne', at: 'cath', dx: 8, dz: 3 }, obj: 'Remets le Registre au Notaire', lines: () => [
    L('hs', 'Le Registre, complet. Bravo. Voici les trois familles du Léman : l’inspectrice Morel pour la Garde, Madame Orsini pour le Pacte, et Cesare Lorenzi, le Parrain de la Riviera.'),
    L('parrain', 'Un éclair qui tombe du ciel et qui rapporte nos secrets. Je n’aime pas les miracles, notaire.'),
    L('hs', 'Les serments ne se discutent pas, Lorenzi : ils se prêtent. Kaito, devant elles, à qui donnes-tu ta parole ?'),
    L('rec', 'Morel tend la main. Orsini sourit. Leïla, au bout de la place, attend en silence.' + (st().promises.some(p => p.kept === null) ? ' Promesses encore ouvertes : ' + st().promises.filter(p => p.kept === null).map(p => p.txt).join(', ') + '.' : ''))],
    choice: [
      { txt: 'Serment des Veilleurs : protéger les gens, pas les puissants', key: 'veil', fn: () => { rel('veil', 3); promise('serment', 'veil', 'Tenir le serment des Veilleurs'); } },
      { txt: 'Pacte des Ombres : tenir mes accords, et rappeler les leurs', key: 'pacte', fn: () => { rel('pacte', 3); promise('serment', 'pacte', 'Tenir le serment du Pacte'); } },
      { txt: 'Aucun serment : je regarde, et j’interviens quand il faut', key: 'libre', fn: () => { rel('libre', 3); promise('serment', 'libre', 'Rester libre'); } }], ck: 'oath' },
  { t: 'fight', at: { sc: 'lausanne', at: 'cath', dx: -4 }, n: 4, hp: 120, foe: 'Homme du Parrain', obj: 'Le Parrain refuse le serment : ses hommes attaquent le parvis', pre: () => A.toast('Lorenzi : « Les miracles, ça se casse. »') },
  { t: 'call', who: 'leila', obj: 'Leïla t’attend au bas des marches', lines: () => [
    L('leila', 'Le Parrain s’est enfui vers la Riviera. Le Notaire, lui, n’a pas bougé pendant tout le combat. Pas un pli sur sa veste.'),
    L('leila', ({ veil: 'Tu as juré pour les gens. Morel a les larmes aux yeux, ne lui dis pas que je te l’ai dit.', pacte: 'Tu as juré pour le Pacte. Orsini t’a regardé comme on regarde un placement.', libre: 'Aucun serment. Ils te détestent tous un peu. Moi, ça me rassure.' })[ch('oath')]),
    L('leila', 'Et Ressac a laissé un message au port de Vevey. Il veut te voir. Seul.')] },
  { t: 'reward', key: 'c6', chf: 1500, why: 'Chapitre VI · Les Deux Serments' },
] };

const C7 = { n: 7, id: 'ressac2', city: 'vevey', name: 'Le Ressac', col: '#3fb6ff', steps: [
  { t: 'scene', id: 'ch7' },
  { t: 'gap', city: 'Vevey', txt: 'la voix de Ressac', page: 'Kaito a demandé qui était « l’homme de l’eau ». Ils se sont battus il y a trois jours.' },
  { t: 'goto', at: { sc: 'vevey', at: 'quai', dx: -40 }, r: 10, obj: 'Rejoins Ressac sur le quai de Vevey' },
  { t: 'scene', id: 'ressac2', if: () => ch('c3') === 'gens' },
  { t: 'boss', if: () => ch('c3') === 'gens', at: { sc: 'vevey', at: 'quai', dx: -40 }, obj: 'Ressac veut sa revanche' },
  { t: 'fight', if: () => ch('c3') === 'rival', at: { sc: 'vevey', at: 'quai', dx: -36 }, n: 4, hp: 130, foe: 'Homme du Parrain', allies: () => 'ressac', obj: 'Avec Ressac, repousse les hommes du Parrain' },
  { t: 'talk', npc: 'ressac', at: { sc: 'vevey', at: 'quai', dx: -38 }, obj: 'Parle à Ressac', lines: () => [
    ch('c3') === 'gens' ? L('ressac', 'Deux fois. Tu m’as battu deux fois. Alors écoute-moi, pour une fois.') : L('ressac', 'Je t’avais dit que je répondrais peut-être. Voilà. Maintenant, écoute.'),
    L('ressac', 'Celui qui m’a payé pour la Sirène, c’était le Notaire. Il m’a montré une photo de toi. Vevey, il y a douze ans. Sur ce quai.'),
    L('ressac', 'Et demain soir, le Parrain t’attend dans le m2 au Flon. Quelqu’un lui a donné ton heure de passage. Quelqu’un qui savait où tu serais, avant toi.'),
    K('Le Notaire veut que je vienne signer le Registre au Flon, demain soir.'),
    L('ressac', 'Alors réfléchis bien à qui tient ton agenda, l’éclair.')], after: () => { clue('photo3', 'Une 3e photo : Vevey, il y a douze ans'); keep('ressac', true); carnet('Vevey', 'Ressac a vu une 3e photo de Kaito. Le Notaire collectionne ses visages.'); } },
  { t: 'reward', key: 'c7', chf: 1800, why: 'Chapitre VII · Le Ressac' },
] };

const C8 = { n: 8, id: 'm2', city: 'lausanne', name: 'La trahison du m2', col: '#ff4a6a', steps: [
  { t: 'scene', id: 'ch8' },
  { t: 'goto', at: { sc: 'lausanne', at: 'flon', dx: 4 }, r: 8, obj: 'Rendez-vous du Notaire : station du m2, au Flon' },
  { t: 'fight', at: { sc: 'lausanne', at: 'flon', dx: 6 }, n: 4, hp: 130, foe: 'Homme du Parrain', waves: 2, chief: { key: 'parrain', name: 'le Parrain', hp: 1000 }, obj: 'Embuscade au m2 : le Parrain et ses hommes' },
  { t: 'scene', id: 'revelation', checkpoint: true },
  { t: 'call', who: 'leila', obj: 'Leïla te retrouve', lines: [
    L('leila', 'Kaito ! Tu étais allongé sur le quai du m2, les yeux ouverts. La pluie ne tombait plus autour de toi.'),
    K('Le Notaire sert un certain Régent des Heures. Il m’a enfermé dans cette nuit. Onze fois, peut-être.'),
    L('leila', 'Onze. Les encoches de Villeneuve. Et, Kaito… il y a des pages dans le Carnet que je n’ai pas écrites. Ton écriture. Elles parlent de Villeneuve.')], after: () => carnet('Lausanne · Flon', 'Trahison du Notaire au m2. Il sert le Régent des Heures. Kaito se souvient de TOUT cette fois.') },
  { t: 'reward', key: 'c8', chf: 2000, why: 'Chapitre VIII · La trahison du m2' },
] };

const TRACES = [
  'Quand tu m’entendras, tu penseras que c’est la première fois.',
  'Ne crois pas les photos sur la date. Elles disent vrai, mais pas quand.',
  'Le Notaire n’a pas vieilli. Regarde ses mains : pas une ride en vingt ans.',
  'Leïla sourit toujours avant de t’aider. Laisse-la t’aider. Ne lui cache rien.',
  'Les familles ne sont pas le problème. Leur guerre cache la boucle : qui remarque une nuit de plus, quand tout le monde se bat ?',
  'Il fige la pluie juste avant de frapper. Regarde la pluie, pas lui.',
  'Trop tôt, il te suit du regard. Trop tard, tu prends le coup. Esquive à la dernière goutte.',
  'Après une esquive parfaite : CONTRER. Laser s’il vise de loin, onde s’il frappe le sol, riposte en l’air s’il plonge.',
  'À la fin, il se bat avec nos gestes. Ceux des Kaito d’avant. Tu les connais : ce sont les tiens.',
  'J’ai perdu Lausanne trois fois. Jamais les gens, toujours les moments. Écris-les.',
  'On m’a envoyé ici pour libérer les mondes que le Régent tient sous son emprise. Pas pour régner sur une ville : pour rendre à chaque monde son propre temps.',
];
const C9 = { n: 9, id: 'traces', city: 'villeneuve', name: 'Les onze traces', col: '#ffd36a', steps: [
  { t: 'scene', id: 'ch9' },
  { t: 'goto', at: { sc: 'villeneuve', at: 'college', dx: 4 }, r: 10, obj: 'Retrouve Leïla devant le collège de Villeneuve' },
  { t: 'talk', npc: 'leila', at: { sc: 'villeneuve', at: 'college', dx: 7, dz: 2 }, obj: 'Parle à Leïla', lines: [
    L('leila', 'Les pages que je n’ai pas écrites disent : « Villeneuve. Onze fois. Une trace à chaque fois. » Tu les as cachées toi-même, Kaito. Avant.'),
    L('leila', 'La Grand-Rue, l’église, le port, les quais, l’Hôtel de Ville, la gare… Je les vois briller dans le Carnet. Va les chercher, je te suis.')] },
  { t: 'collect', at: { sc: 'villeneuve', at: 'hotel_de_ville' }, spread: [{ at: 'hotel_de_ville', dx: -8, dz: 6 }, { at: 'grand_rue', dx: 0, dz: 0 }, { at: 'grand_rue', dx: 22, dz: -30 }, { at: 'eglise', dx: 4, dz: -6 }, { at: 'port', dx: 14, dz: 4 }, { at: 'port', dx: 40, dz: -10 }, { at: 'quais', dx: -40, dz: -60 }, { at: 'college', dx: 6, dz: 6 }, { at: 'gare', dx: -10, dz: 10 }, { at: 'gare', dx: 30, dz: -12 }, { at: 'hotel_de_ville', dx: 30, dz: 20 }],
    label: 'une trace', obj: 'Retrouve les onze traces laissées par les anciens Kaito', onGet: n => A.say([L('kaito', 'Trace ' + n + '/11 : « ' + TRACES[n - 1] + ' »')]), keepOrder: true },
  { t: 'scene', id: 'traces' },
  { t: 'scene', id: 'depart' },
  { t: 'reward', key: 'c9', chf: 2000, why: 'Chapitre IX · Les onze traces' },
] };

const C10 = { n: 10, id: 'derniere', city: 'ouchy', name: 'La dernière minute', col: '#ffe6a0', steps: [
  { t: 'scene', id: 'ch10' },
  { t: 'goto', at: { sc: 'ouchy', at: 'quai', dx: -10 }, r: 9, obj: 'Retourne là où tout a commencé : le quai d’Ouchy' },
  { t: 'scene', id: 'regent', checkpoint: true },
  { t: 'duel', at: { sc: 'ouchy', at: 'quai', dx: -10 }, obj: 'Duel contre le Régent des Heures : ESQUIVER au dernier moment, puis CONTRER' },
  { t: 'scene', id: 'victoire' },
  { t: 'final', obj: 'Décide de ce que devient Lausanne' },
] };

const CHAPTERS = [C1, C2, C3, C4, C5, C6, C7, C8, C9, C10];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

// activités de l'épilogue (répétables, payées une fois par sortie)
const SIDE = {
  veil: { n: 11, id: 'patrouille', name: 'Patrouille des Veilleurs', col: CK.veil, steps: [
    { t: 'goto', at: () => ({ sc: 'lausanne', at: pickAt() }), r: 8, obj: 'Patrouille : un appel au secours' },
    { t: 'fight', at: () => ({ sc: 'lausanne', at: sideAt }), n: 3, hp: 80, foe: 'Voyou', obj: 'Protège les habitants' },
    { t: 'reward', key: () => 'pat' + st().runs, chf: 300, why: 'Patrouille des Veilleurs' }] },
  pacte: { n: 11, id: 'contrat', name: 'Contrat du Pacte', col: CK.pacte, steps: [
    { t: 'goto', at: () => ({ sc: 'lausanne', at: 'flon', dx: 8 }), r: 6, obj: 'Contrat : récupère le paquet au Flon' },
    { t: 'goto', at: () => ({ sc: 'lausanne', at: pickAt() }), r: 8, obj: 'Livre le paquet sans traîner', timer: 120 },
    { t: 'reward', key: () => 'con' + st().runs, chf: 400, why: 'Contrat du Pacte' }] },
  vilain: { n: 11, id: 'dime', name: 'La dîme du Registre', col: CK.vilain, steps: [
    { t: 'goto', at: () => ({ sc: 'lausanne', at: pickAt() }), r: 8, obj: 'Dîme : passe chez une famille qui a signé' },
    { t: 'fight', at: () => ({ sc: 'lausanne', at: sideAt }), n: 2, hp: 80, foe: 'Récalcitrant', obj: 'Une famille refuse de payer' },
    { t: 'reward', key: () => 'dime' + st().runs, chf: 450, why: 'La dîme du Registre' }] },
  libre: { n: 11, id: 'enquete', name: 'Enquête libre', col: CK.libre, steps: [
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
  if (m.ending && m.ch > CHAPTERS.length) { A.toast('Campagne terminée · l’épilogue continue (LEMAN-OS › Serments)'); return; }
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

// ---------------------------------------------------------------- la photo impossible et les trous de mémoire
function photo(date, legend, after) {
  const el = document.createElement('div'); el.id = 'serm-photo';
  el.innerHTML = `<div class="pol"><svg viewBox="0 0 200 150" aria-hidden="true"><rect width="200" height="150" fill="#3a2e22"/><g fill="#5a4a38">${[0, 1, 2, 3].map(i => `<path d="M${i * 52 - 6} 150V62a26 26 0 0 1 52 0v88h-8V64a18 18 0 0 0-36 0v86z"/>`).join('')}</g><rect y="132" width="200" height="18" fill="#2a2018"/><g transform="translate(100 74)" fill="#17110c"><circle cy="0" r="9"/><path d="M-14 12h28l5 46h-11l-4 30h-8l-1-28h-2l-1 28h-8l-4-30h-11z"/></g><path d="M96 70l6 6" stroke="#e8c88a" stroke-width="1.5"/><path d="M60 20l-8 18 7 1-6 16" stroke="#ffe9a0" stroke-width="2" fill="none" opacity=".7"/></svg><b>${esc(date)}</b><small>${esc(legend)}</small></div><button type="button">Continuer</button>`;
  document.body.appendChild(el); ['pointerdown', 'touchstart', 'click'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));
  setTimeout(() => el.classList.add('on'), 30);
  const close = () => { el.remove(); after && after.length && A.say(after); };
  el.querySelector('button').onclick = close; setTimeout(() => { if (el.isConnected && window.__SERM_AUTO) close(); }, 300);
}
function gap(s, done) {
  const m = st(); m.gaps = m.gaps || []; if (!m.gaps.includes(s.city + s.txt)) m.gaps.push(s.city + s.txt);
  const el = document.createElement('div'); el.id = 'serm-gap'; el.innerHTML = `<div><small>TROU DE MÉMOIRE · ${esc(s.city)}</small><b>Un moment s’efface…</b><span>${esc(s.txt)}</span><em>Tes pouvoirs et ta progression sont intacts.</em></div>`;
  document.body.appendChild(el); setTimeout(() => el.classList.add('on'), 30);
  A.shake && A.shake(.25);
  setTimeout(() => { el.classList.add('off'); setTimeout(() => el.remove(), 700); if (m.ch >= 3) carnet(s.city, s.page); done(); }, 3200);
}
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
  if (o.D) duelClean();
  dismissAllies(); lock(null);
  cur = null;
}
// ---------------------------------------------------------------- étapes « dans le monde » (préparées quand on est au bon endroit)
function stepScene(s) {
  const at = val(s.at);
  if (s.t === 'gap') return chapter().city;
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
    for (const sp of s.spread || [[0, 0]]) { const p = (Array.isArray(sp) ? where({ ...at, dx: (at.dx || 0) + sp[0], dz: (at.dz || 0) + sp[1] }) : where({ sc: at.sc, ...sp })) || b; let it;
      if (s.kid) { const n = mkNpc(p, 'passant', { tag: chapter().col }); it = { n, p }; } else { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.4), new THREE.MeshBasicMaterial({ color: chapter().col, toneMapped: false })); m.position.set(p.x, p.g + 1.2, p.z); scene.add(m); it = { m, p }; }
      o.items.push(it); }
  }
  else if (s.t === 'boss') { const p = where(at); if (!p) return false; o.p = p; o.rival = makeRival(p); }
  else if (s.t === 'boat') { if (!prepBoat()) return false; }
  else if (s.t === 'route') { if (!prepRoute()) return false; }
  else if (s.t === 'duel') { if (!prepDuel(s)) return false; }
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
  if (s.chief && o.wave >= o.waves - 1) spawnChief(s, p);
  if (s.protect) { const q = where({ ...at, dx: (at.dx || 0) + 2 }); o.npc = mkNpc(q || p, s.protect, { tagOn: false }); }
  const al = val(s.allies); if (al) spawnAllies(al);
  if (s.flicker) o.flick = 1;
  return true;
}
function spawnChief(s, p) {
  const o = cur.o, cf = s.chief; o.boss = makeHostile(p.x, p.g, p.z - 3, 0xe8e2d4, { gang: 'serm', hp: cf.hp, look: { ...LOOK[cf.key], shoes: 0, watch: true, chain: true } }); o.boss.maxHp = cf.hp; o.boss.lastHp = cf.hp; o.boss.sp = 2.2; o.boss.shooter = true; o.foes.push(o.boss); A.toast('🛡 ' + cf.name[0].toUpperCase() + cf.name.slice(1) + ' est intouchable tant que ses hommes tiennent');
}
function fightTick(s, dt) {
  const o = cur.o, p = A.pl;
  if (o.npc) { animate(o.npc.hm, 'crouch', dt); }
  const alive = o.foes.filter(h => !h.dead);
  for (const h of alive) {
    const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz);
    if (l < 34) h.alert = true; if (!h.shooter) h.fireT = 9;
    if (h === o.boss && o.foes.some(f => f !== o.boss && !f.dead)) { h.hp = Math.max(h.hp, h.lastHp); if (!o.shield) { o.shield = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 10), new THREE.MeshBasicMaterial({ color: 0xe8e2d4, transparent: true, opacity: .22, toneMapped: false })); scene.add(o.shield); (o.fx = o.fx || []).push(o.shield); } o.shield.position.set(h.x, h.y + 1, h.z); }
    else if (h === o.boss && o.shield) { scene.remove(o.shield); o.shield = null; A.toast((s.chief ? s.chief.name[0].toUpperCase() + s.chief.name.slice(1) : 'Le chef') + ' n’a plus de gardes : frappe !'); }
    if (h.alert && !h.frozenT && l > 2.2) { h.x += dx / l * h.sp * dt; h.z += dz / l * h.sp * dt; h.y = W.inside ? W.inside.y : groundY(h.x, h.z, h.y); h.hm.g.position.set(h.x, h.y, h.z); }
    if (l < 2.3 && Math.abs(p.y - h.y) < 2 && !h.frozenT) { h.mt = (h.mt || 0) - dt; if (h.mt <= 0) { h.mt = 1.1; hurt(h === o.boss ? 12 : 7); } }
    impacts(h);
  }
  // soutien des Veilleurs : Borée relève Kaito une fois par combat
  if (!o.rescued && S.hp < 25 && (st().rel.veil >= 3 || st().ending === 'veil')) { o.rescued = true; rescue(); }
  if (o.flick) { o.flick += dt; }
  if (!alive.length) {
    o.wave++;
    if (o.wave < o.waves) { A.toast('Vague suivante !'); o.foes.forEach(h => setTimeout(() => removeHostile(h), 4000)); o.foes = []; const n = val(cur.s.n); for (let i = 0; i < n; i++) o.foes.push(spawnFoe(o.p, s, i, n, s.hp)); if (s.chief && o.wave >= o.waves - 1) spawnChief(s, o.p); return; }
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

// ---------------------------------------------------------------- chapitre X : le duel contre le Régent des Heures
// Il fige la pluie juste avant chaque attaque. Esquive à la dernière goutte (fenêtre parfaite), puis CONTRER :
// laser à distance contre ses tirs, onde de choc contre ses frappes au sol, riposte aérienne contre ses plongées.
// Trop tôt : il te suit du regard (touché). Trop tard : touché. Phase 3 : il reprend les gestes des anciens Kaito.
// Une défaite fait reprendre au début de la phase atteinte, jamais à Ouchy au début du jeu.
const DUEL = { perPhase: 4, tele: [1.25, 1.05, .9], win: [.42, .38, .34], open: [1.9, 1.7, 1.5], dmg: [14, 18, 22], idle: [[1.6, 2.4], [1.2, 1.9], [.9, 1.5]] };
const KINDS = { tir: { pose: 'aim', name: 'tir', counter: 'Laser à distance' }, sol: { pose: 'cheer', name: 'frappe au sol', counter: 'Onde de choc au sol' }, ciel: { pose: 'crouch', name: 'plongée', counter: 'Riposte aérienne' } };
let duelBtns = null;
function duelButtons(show) {
  if (!duelBtns) {
    duelBtns = document.createElement('div'); duelBtns.id = 'serm-duel';
    duelBtns.innerHTML = '<button type="button" data-k="contrer">⚡<span>CONTRER</span></button><button type="button" data-k="esquiver">💨<span>ESQUIVER</span></button>';
    document.body.appendChild(duelBtns);
    duelBtns.querySelectorAll('button').forEach(b => { const go = e => { e.preventDefault(); e.stopPropagation(); duelInput(b.dataset.k); }; b.addEventListener('pointerdown', go); b.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); });
  }
  duelBtns.classList.toggle('hidden', !show); document.body.classList.toggle('serm-duel-on', !!show);
}
function makeRain(c) {
  const N = 650, g = new THREE.BoxGeometry(.025, .8, .025), mat = new THREE.MeshBasicMaterial({ color: 0x9fc8ff, transparent: true, opacity: .45, toneMapped: false, depthWrite: false });
  const im = new THREE.InstancedMesh(g, mat, N); im.frustumCulled = false; scene.add(im);
  const d = []; for (let i = 0; i < N; i++) { const a = rand(0, 6.283), r = Math.sqrt(Math.random()) * 30; d.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, y: c.g + rand(0, 24) }); }
  return { im, d, mat, base: c.g, m4: new THREE.Matrix4() };
}
function rainTick(Rn, dt, frozen) {
  Rn.mat.color.setHex(frozen ? 0xffd36a : 0x9fc8ff); Rn.mat.opacity = frozen ? .85 : .45;
  for (let i = 0; i < Rn.d.length; i++) { const q = Rn.d[i]; if (!frozen) { q.y -= 26 * dt; if (q.y < Rn.base) q.y += 24; } Rn.m4.makeTranslation(q.x, q.y, q.z); Rn.im.setMatrixAt(i, Rn.m4); }
  Rn.im.instanceMatrix.needsUpdate = true;
}
function clockHalo() {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xd9c7ff, toneMapped: false });
  g.add(new THREE.Mesh(new THREE.TorusGeometry(.55, .03, 6, 40), mat));
  for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(.03, .12, .02), mat); const a = i / 12 * 6.283; t.position.set(Math.sin(a) * .46, Math.cos(a) * .46, 0); t.rotation.z = -a; g.add(t); }
  const hand = new THREE.Mesh(new THREE.BoxGeometry(.025, .4, .02).translate(0, .2, 0), mat); g.add(hand); g.userData.hand = hand;
  g.position.set(0, 1.75, -.25); return g;
}
function prepDuel(s) {
  const o = cur.o, at = val(s.at), p = where(at); if (!p) return false;
  o.p = p; o.arena = p;
  const m = st(); m.duel = m.duel || { phase: 1 };
  const ph = clamp(m.duel.phase || 1, 1, 3);
  const n = mkNpc({ x: p.x, y: p.g, z: p.z - 9, g: p.g }, 'regent', { cape: 0x1c1036, tagOn: false });
  n.hm.g.traverse(q => { if (q.isMesh && q.material && q.material.emissive) { q.material = q.material.clone(); q.material.emissive.setHex(0x2a1a55); q.material.emissiveIntensity = .45; } });
  const halo = clockHalo(); n.hm.g.add(halo);
  const tele = new THREE.Mesh(new THREE.RingGeometry(.9, 1.0, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: .85, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })); tele.visible = false; scene.add(tele);
  const aim = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 6).translate(0, .5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: .85, toneMapped: false })); aim.visible = false; scene.add(aim);
  const bar = document.createElement('div'); bar.id = 'serm-boss'; bar.className = 'duel'; bar.innerHTML = '<small>LE RÉGENT DES HEURES</small><div><i></i></div><span></span>'; document.body.appendChild(bar);
  const cue = document.createElement('div'); cue.id = 'serm-cue'; document.body.appendChild(cue);
  o.D = { n, halo, tele, aim, bar, cue, rain: makeRain(p), phase: ph, hits: (ph - 1) * DUEL.perPhase, st: 'idle', t: 2.2, kind: null, src: null, echoes: [], cd: 0, early: false, perfect: false, nAtk: 0, slow: 0 };
  o.fx = [tele, aim, o.D.rain.im];
  duelBar(); A.toast(ph > 1 ? 'Tu reprends le duel à la phase ' + ph : '💡 Regarde la pluie : quand elle se fige en or, il va frapper.');
  return true;
}
function duelBar() {
  const D = cur.o.D, tot = DUEL.perPhase * 3;
  D.bar.querySelector('i').style.width = Math.max(0, (tot - D.hits) / tot * 100) + '%';
  D.bar.querySelector('span').textContent = ['Phase 1 · lis sa pose, esquive à la dernière goutte', 'Phase 2 · il frappe plus vite', 'Phase 3 · il se bat avec les gestes des anciens Kaito'][D.phase - 1];
}
function cue(txt, cls) { const D = cur?.o?.D; if (!D) return; D.cue.textContent = txt; D.cue.className = 'on ' + (cls || ''); clearTimeout(D.cueT); D.cueT = setTimeout(() => { if (D.cue) D.cue.className = ''; }, 900); }
function makeEcho(p, i) {
  const hm = makeHuman({ skin: 0, hair: 3, hairCol: 0, beard: 0, build: 1, outfit: 0, shoes: 0, watch: false, chain: false });
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: .35, toneMapped: false, depthWrite: false });
  hm.g.traverse(q => { if (q.isMesh) q.material = mat; });
  const a = i * 2.1 + rand(-.3, .3); const x = p.x + Math.cos(a) * 7, z = p.z + Math.sin(a) * 7;
  hm.g.position.set(x, groundY(x, z, p.y), z); scene.add(hm.g);
  return { hm, x, z, y: hm.g.position.y, mat };
}
function duelInput(k) {
  const o = cur?.o, D = o?.D; if (!D || A.busyUI() || cine) return;
  const p = A.pl;
  if (k === 'esquiver') {
    if (D.cd > 0) return;
    dodge(); D.cd = .55;
    if (D.st === 'tele') {
      if (D.t <= DUEL.win[D.phase - 1] && !D.early) { D.perfect = true; D.slow = .5; cue('ESQUIVE PARFAITE · CONTRE !', 'gold'); ring(p.x, p.y + .2, p.z, 3, 0xffd36a, .5); }
      else if (!D.perfect) { D.early = true; D.cd = 9; cue('Trop tôt : il te suit du regard', 'red'); }
    }
  } else if (k === 'contrer') {
    if (D.st !== 'open') { cue('Pas d’ouverture : attends l’esquive parfaite'); return; }
    counter(D.kind);
  }
}
function counter(kind) {
  const o = cur.o, D = o.D, p = A.pl, t = D.src || D.n;
  const tx = t.x ?? t.hm.g.position.x, tz = t.z ?? t.hm.g.position.z, ty = (t.y ?? t.hm.g.position.y);
  if (kind === 'tir') { for (let k = 0; k < 18; k++) { const f = k / 18; emit(p.x + (tx - p.x) * f, p.y + 1.4 + (ty + 1.2 - p.y - 1.4) * f, p.z + (tz - p.z) * f, 0, .2, 0, .35, 0xffe9a0); } }
  else if (kind === 'sol') { ring(p.x, p.y + .15, p.z, 11, 0xffd36a, .8); A.shake && A.shake(.4); }
  else { p.vy = 13; setTimeout(() => { for (let k = 0; k < 14; k++) emit(tx, ty + k * .9, tz, rand(-.3, .3), -1, rand(-.3, .3), .4, 0xfff3b0); ring(tx, ty + .2, tz, 4, 0xfff3b0, .7); }, 450); }
  ring(tx, ty + 1, tz, 1.6, 0xffffff, .4); cue(KINDS[kind].counter.toUpperCase() + ' !', 'gold');
  if (D.src && D.src !== D.n) { const e = D.src; scene.remove(e.hm.g); D.echoes = D.echoes.filter(q => q !== e); }
  D.hits++; D.st = 'idle'; D.t = 1.4; D.perfect = false; D.src = null; duelBar();
  const tot = DUEL.perPhase * 3;
  if (D.hits >= tot) return duelWon();
  if (D.hits >= D.phase * DUEL.perPhase) duelPhase(D.phase + 1);
}
function duelPhase(ph) {
  const o = cur.o, D = o.D; D.phase = ph; st().duel = { phase: ph }; commit(); duelBar();
  D.st = 'idle'; D.t = 2.5;
  A.say(ph === 2 ? [L('regent', 'Tu lis mes gestes ? Alors lis plus vite.')] : [L('regent', 'Regarde-les, petit éclair. Onze Kaito. Onze défaites. Ils se battent pour moi, maintenant.'), K('Ce sont mes gestes. Je les connais par cœur.')]);
  if (ph === 3) { for (let i = 0; i < 3; i++) D.echoes.push(makeEcho(A.pl, i)); }
}
function duelWon() {
  const o = cur.o, D = o.D; D.st = 'won';
  for (let k = 0; k < 40; k++) emit(D.n.x, D.n.y + 1 + rand(0, 1.5), D.n.z, rand(-3, 3), rand(0, 3), rand(-3, 3), .8, k % 2 ? 0xd9c7ff : 0xffd36a);
  ring(D.n.x, D.n.y + .2, D.n.z, 12, 0xffd36a, 1); A.shake && A.shake(.6);
  st().duel = { phase: 1, won: true }; duelClean(); next();
}
function duelClean() {
  const D = cur?.o?.D; if (!D) return;
  D.bar.remove(); D.cue.remove(); D.echoes.forEach(e => scene.remove(e.hm.g)); D.echoes = []; dropNpc(D.n); duelButtons(false);
}
function duelTick(dt) {
  const o = cur.o, D = o.D, p = A.pl; if (!D || D.st === 'won') return;
  if (!D.bar.isConnected) document.body.appendChild(D.bar);
  duelButtons(!A.busyUI());
  dt = Math.min(dt, .06); if (A.busyUI()) { rainTick(D.rain, 0, true); return; }
  if (D.slow > 0) { D.slow -= dt; dt *= .4; }
  if (D.cd > 0 && D.cd < 5) D.cd -= dt;
  const n = D.n, src = D.src || n;
  D.halo.userData.hand.rotation.z -= dt * (D.st === 'tele' ? 0 : 2.5);
  // le Régent garde ses distances et se téléporte s'il est trop loin
  const dx = p.x - n.x, dz = p.z - n.z, d = Math.hypot(dx, dz) || 1;
  if (d > 30) { const a = rand(0, 6.28); n.x = p.x + Math.cos(a) * 10; n.z = p.z + Math.sin(a) * 10; ring(n.x, n.y + 1, n.z, 2, 0xd9c7ff, .5); }
  n.hm.g.rotation.y = Math.atan2(dx, dz);
  { const f = D.src && D.src.hm ? D.src : n; if (A.setYaw) A.setYaw(Math.atan2(-(f.x - p.x), -(f.z - p.z))); } // caméra tournée vers celui qui attaque : on lit sa pose
  D.echoes.forEach(e => { e.hm.g.rotation.y = Math.atan2(p.x - e.x, p.z - e.z); if (e !== D.src) animate(e.hm, 'idle', dt); });
  D.t -= dt;
  rainTick(D.rain, dt, D.st === 'tele');
  if (D.st === 'idle') {
    const want = 9, k = (d - want) * .5; n.x += (dx / d * k + (-dz / d) * 1.6) * dt; n.z += (dz / d * k + (dx / d) * 1.6) * dt; animate(n.hm, 'run', dt * .6);
    n.y = groundY(n.x, n.z, n.y); n.hm.g.position.set(n.x, n.y + (D.kind === 'ciel' && D.air ? D.air : 0), n.z);
    if (D.t <= 0) {
      D.nAtk++; const ks = ['tir', 'sol', 'ciel']; D.kind = ks[(D.nAtk + (D.phase === 1 ? 0 : (Math.random() * 3) | 0)) % 3];
      D.src = D.phase === 3 && D.echoes.length ? D.echoes[(D.nAtk) % D.echoes.length] : n;
      D.st = 'tele'; D.t = DUEL.tele[D.phase - 1]; D.early = false; D.perfect = false; if (D.cd > 5) D.cd = 0;
      D.tgt = { x: p.x, y: p.y, z: p.z };
      if (D.nAtk <= 3 && D.phase === 1) A.toast('💡 ' + { tir: 'Bras tendu : il va tirer. Esquive au dernier moment, puis LASER.', sol: 'Bras levés : il va frapper le sol. Esquive au dernier moment, puis ONDE.', ciel: 'Il s’élève : il va plonger. Esquive au dernier moment, puis RIPOSTE en l’air.' }[D.kind]);
    }
  } else if (D.st === 'tele') {
    const s2 = src.hm ? src : n, sx = s2.x, sz = s2.z, sy = s2.y;
    animate(s2.hm, KINDS[D.kind].pose, dt);
    if (!D.early) D.tgt = { x: p.x, y: p.y, z: p.z }; // trop tôt : il te suit du regard
    else D.tgt = { x: p.x, y: p.y, z: p.z };
    if (D.kind === 'tir') { D.aim.visible = true; const v = new THREE.Vector3(D.tgt.x - sx, D.tgt.y + 1 - sy - 1.3, D.tgt.z - sz); D.aim.position.set(sx, sy + 1.3, sz); D.aim.scale.set(1, 1, v.length()); D.aim.lookAt(D.tgt.x, D.tgt.y + 1, D.tgt.z); }
    else if (D.kind === 'sol') { D.tele.visible = true; const k = 1 - D.t / DUEL.tele[D.phase - 1]; D.tele.scale.setScalar(1 + k * 5); D.tele.position.set(D.tgt.x, groundY(D.tgt.x, D.tgt.z, D.tgt.y) + .08, D.tgt.z); }
    else { s2.hm.g.position.y = sy + Math.min(6, (1 - D.t / DUEL.tele[D.phase - 1]) * 6); D.tele.visible = true; D.tele.scale.setScalar(2); D.tele.position.set(D.tgt.x, groundY(D.tgt.x, D.tgt.z, D.tgt.y) + .08, D.tgt.z); }
    if (D.t <= 0) {
      D.aim.visible = false; D.tele.visible = false; s2.hm.g.position.y = sy;
      if (D.kind === 'tir') for (let k = 0; k < 10; k++) { const f = k / 10; emit(sx + (D.tgt.x - sx) * f, sy + 1.3 + (D.tgt.y + 1 - sy - 1.3) * f, sz + (D.tgt.z - sz) * f, 0, 0, 0, .3, 0xd9c7ff); }
      else if (D.kind === 'sol') ring(D.tgt.x, groundY(D.tgt.x, D.tgt.z, D.tgt.y) + .15, D.tgt.z, 6, 0xd9c7ff, .7);
      else { ring(D.tgt.x, groundY(D.tgt.x, D.tgt.z, D.tgt.y) + .15, D.tgt.z, 4, 0xd9c7ff, .7); if (s2 === n) { n.x = D.tgt.x + rand(-2, 2); n.z = D.tgt.z + rand(-2, 2); } }
      if (D.perfect) { D.st = 'open'; D.t = DUEL.open[D.phase - 1]; animate(s2.hm, 'crouch', 0); cue('CONTRER !', 'gold pulse'); }
      else { S.hp = Math.max(0, S.hp - DUEL.dmg[D.phase - 1]); A.hurt(.001); A.shake && A.shake(.35); if (!D.early) cue('Trop tard', 'red'); D.st = 'idle'; D.t = rand(...DUEL.idle[D.phase - 1]); D.src = null; if (D.cd > 5) D.cd = .3; }
    }
  } else if (D.st === 'open') {
    animate((src.hm ? src : n).hm, 'crouch', dt);
    if (D.t <= 0) { cue('Fenêtre manquée'); D.st = 'idle'; D.t = rand(...DUEL.idle[D.phase - 1]); D.perfect = false; D.src = null; }
  }
}

// ---------------------------------------------------------------- fin : le choix des deux serments, générique, épilogue
const ENDNAME = { veil: 'Héros · Le Serment des Veilleurs', pacte: 'Mafia · Le Pacte des Ombres', libre: 'Sans serment', vilain: 'Vilain · Le Nouveau Notaire' };
function finalChoice() {
  const m = st(), oath = m.choice.oath;
  const pm = m.promises.filter(p => p.kept === null).map(p => p.txt);
  setTimeout(() => A.say([
    L('rec', 'Le Registre complet est resté dans la mallette, au bord du quai. Le Notaire a disparu avec son maître. Personne ne garde plus les serments du Léman.'),
    L('rec', 'Morel tend la main. Un message d’Orsini clignote sur LEMAN-OS. Leïla, elle, attend ta décision en silence.' + (oath ? ' À la Cathédrale, tu avais juré : ' + { veil: 'les Veilleurs', pacte: 'le Pacte', libre: 'aucun serment' }[oath] + '.' : '') + (pm.length ? ' Promesses encore ouvertes : ' + pm.join(', ') + '.' : '')),
    { who: WHO.kaito[0], col: GOLD, txt: 'Que devient Lausanne ?', choices: [
      { txt: 'Héros : le Registre à Morel, tout est publié', fn: () => ending('veil') },
      { txt: 'Mafia : le Registre au coffre d’Orsini', fn: () => ending('pacte') },
      { txt: 'Vilain : garder le Registre, et tenir toutes les familles', fn: () => ending('vilain') },
      { txt: 'Sans serment : brûler ce qui menace les gens', fn: () => ending('libre') }] }]), 600);
}
function ending(k) {
  const m = st(); if (m.ending) return; m.ending = k; m.active = false; if (k !== 'vilain') rel(k, 3); else { rel('veil', -4); rel('pacte', 1); }
  if (k === 'pacte') { keep('vartan'); keep('service'); keep('mira', false); } else if (k === 'veil' || k === 'libre') { keep('vartan', false); keep('mira'); } else { keep('vartan', false); keep('mira', false); }
  keep('serment', m.choice.oath ? m.choice.oath === k : true);
  clearStep(); setBeacon(null);
  pay('fin10', 8000, 'Les Deux Serments · fin');
  commit(); playScene('fin_' + k, () => credits(k));
}
function credits(k) {
  const el = document.createElement('div'); el.id = 'serm-credits';
  const t = ENDNAME[k];
  el.innerHTML = `<div class="roll"><small>LOZ’ANGELES SUPER</small><h1>Les Deux Serments</h1><h2>${t}</h2>
    <p>Kaito</p><p>Leïla · Mira · Lucien Vartan · Noé Chappuis</p><p>Inspectrice Morel · Borée du Léman · Madame Orsini · Luciano Bianchi · Nadia</p><p>Ressac, le Rival du Léman · Cesare Lorenzi, le Parrain</p><p>Henri Sauvain, dit H.S., le Notaire</p><p>Le Régent des Heures</p><p class="s">et les onze Kaito d’avant</p>
    <p class="s">Ouchy · Lausanne · Vevey · Montreux · Villeneuve</p><p class="s">Intérieurs originaux : Leïla & Charlie, Têtard Studio</p><p class="s">Une histoire écrite pour Toledo</p></div><button type="button">Continuer à jouer</button>`;
  document.body.appendChild(el); ['pointerdown', 'touchstart', 'click'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));
  el.querySelector('button').onclick = () => { el.remove(); epilogue(k); };
  setTimeout(() => el.classList.add('on'), 50);
}
function epilogue(k) {
  const m = st(); m.ch = CHAPTERS.length + 1; m.step = 0; m.active = false; if (!m.done.includes(CHAPTERS.length)) m.done.push(CHAPTERS.length); cur = null; hud(); commit();
  A.toast('Épilogue · LEMAN-OS › Serments : ' + SIDE[k].name);
  setTimeout(() => A.say([L(k === 'libre' ? 'leila' : k === 'veil' ? 'morel' : k === 'vilain' ? 'orsini' : 'vartan', k === 'vilain' ? 'Les familles paient leur dîme chaque semaine. Passe la ramasser quand tu veux, LEMAN-OS te dira où.' : k === 'veil' ? 'Les Veilleurs patrouillent dès ce soir. Quand quelqu’un appelle au secours, LEMAN-OS te préviendra.' : k === 'pacte' ? 'Le Pacte a des contrats pour vous. Des livraisons discrètes, rien de sale. Regardez LEMAN-OS.' : 'J’ai monté un tableau d’enquête à la maison. Des affaires à résoudre, quand tu veux. Regarde LEMAN-OS.')]), 900);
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
        : k === 'vilain' ? L('mira', 'C’est toi qui tiens le Registre, maintenant ? … Ton verre est offert. Comme tout le reste, j’imagine.')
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
  const s = cur.s; if (!['fight', 'boss', 'boat', 'chase', 'route', 'velvet', 'duel'].includes(s.t)) return false;
  const o = cur.o, p = A.pl;
  if (BATEAU.active()) BATEAU.stop(false);
  const back = o.p && !o.p.hm ? o.p : null;
  S.hp = 100; p.vy = 0;
  if (back) { const a = rand(0, 6.28); let x = back.x + Math.cos(a) * 10, z = back.z + Math.sin(a) * 10; if (trCur()) { const q = sceneSnap(trCur(), x, z); x = q.x; z = q.z; } else if (!W.inside) { const q = A.snapToWalk(x, z); x = q.x; z = q.z; } else { const q = freeInside(x, z); x = q.x; z = q.z; } p.x = x; p.z = z; p.y = W.inside ? W.inside.y : groundY(x, z, back.y) + .3; }
  // le combat repart (les vagues déjà gagnées restent gagnées), sans rejouer le dialogue
  if (s.t === 'fight') { const n = val(s.n); o.foes.forEach(h => removeHostile(h)); o.foes = []; for (let i = 0; i < n; i++) o.foes.push(spawnFoe(o.p, s, i, n, s.hp)); if (s.chief) { o.boss = null; const keepW = o.wave; o.ready = false; o.wave = keepW; prepFight(s, val(s.at)); } }
  if (s.t === 'boss' && o.rival) { o.rival.h.hp = Math.max(o.rival.h.hp, o.rival.phase === 2 ? o.rival.h.maxHp * .5 : o.rival.h.hp); }
  if (s.t === 'boat') { o.phase = o.phase === 'walk' ? 'walk' : 'board'; o.boat = false; }
  if (s.t === 'duel' && o.D) { const D = o.D; D.hits = (D.phase - 1) * DUEL.perPhase; D.st = 'idle'; D.t = 2.5; D.src = null; D.perfect = false; D.early = false; D.cd = 0; D.aim.visible = D.tele.visible = false; D.echoes.forEach(e => scene.remove(e.hm.g)); D.echoes = []; if (D.phase === 3) for (let i = 0; i < 3; i++) D.echoes.push(makeEcho(A.pl, i)); duelBar(); A.toast('Tu reprends au duel · phase ' + D.phase + ' (jamais au début du jeu)', true); return true; }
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
  const html = `<small style="color:${c.col}">${side ? side.name : 'Les Deux Serments · ' + ROMAN[c.n - 1] + '. ' + c.name}</small><span>${esc(txt)}</span>${go}`;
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
      if (Math.hypot(p.x - it.p.x, p.z - it.p.z) < 2.6 && !A.busyUI()) { it.got = true; it.n ? dropNpc(it.n) : scene.remove(it.m); const k = o.items.filter(i => i.got).length; A.toast('Trouvé : ' + s.label + ' (' + k + '/' + o.items.length + ')'); s.onGet && s.onGet(k); if (s.onGet) break; }
    }
    const rest = o.items.find(i => !i.got); o.p = rest ? rest.p : null;
    if (!rest && !A.busyUI()) next();
  } else if (s.t === 'interior') { if (inInterior(s.id)) next(); }
  else if (s.t === 'velvet') velvetTick(dt);
  else if (s.t === 'boss') rivalTick(dt);
  else if (s.t === 'boat') boatTick(dt);
  else if (s.t === 'route') routeTick(dt);
  else if (s.t === 'duel') duelTick(dt);
  else if (s.t === 'gap') { if (!o.go && !A.busyUI() && !A.inside()) { o.go = 1; const me = cur; gap(s, () => { if (cur === me) next(); }); } }
}
let reconSeen = false, lastScene = null;
export function sermentsTick(dt) {
  if (!ready || !A || S.state !== 'play') { if (cine) cineTick(dt); return; }
  const m = st();
  if (cine) { cineTick(dt); hud(); return; }
  // reconnaissance aérienne facultative (chapitre IV) : un vol depuis l'aéro-club de La Blécherette
  if (m.ch === 4 && !m.recon) { if (aviationActive()) reconSeen = true; else if (reconSeen) { reconSeen = false; m.recon = true; A.toast('✈ Reconnaissance faite : un accès par les toits au port de Villeneuve'); commit(); } }
  if ((m.active || side) && cur) { try { stepTick(dt); } catch (e) { console.warn('serments', e); } }
  else if (m.active && !cur && m.ch <= CHAPTERS.length) restoreStep();
  else if (m.ending && m.ch <= CHAPTERS.length && !document.getElementById('serm-credits')) epilogue(m.ending); // partie quittée pendant le générique
  const fighting = !!(cur && ['fight', 'boss'].includes(cur.s.t) && cur.o.ready) || !!(cur?.s.t === 'velvet' && cur.o.guards);
  buttons(fighting && !A.busyUI()); combatTick(dt);
  if (allies.length) alliesTick(dt);
  if (cur && cur.o.ready && !['velvet', 'duel'].includes(cur.s.t)) { const t = cur.o.p; setBeacon(t && cur.s.t !== 'boat' ? t : (cur.s.t === 'boat' ? beacon && beacon.visible ? { x: beacon.position.x, z: beacon.position.z, g: beacon.position.y + 1 } : null : null), chapter()?.col); }
  else if (!cur || cur.s.t === 'velvet' || cur.s.t === 'duel') setBeacon(null);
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
  const chs = CHAPTERS.map(c => `<div class="ph-card"><div><b>${m.done.includes(c.n) ? '✓' : m.ch === c.n ? '▶' : '○'} ${ROMAN[c.n - 1]}. ${E(c.name)}</b><span>${CITY[c.city]}</span></div></div>`).join('');
  const bar = (k, label, eff) => { const v = m.rel[k] || 0; return `<div class="ph-card"><div><b style="color:${CK[k]}">${label} · ${v > 0 ? '+' : ''}${v}</b><span>${E(eff)}</span><span class="serm-bar"><i style="width:${Math.round((v + 10) / 20 * 100)}%;background:${CK[k]}"></i></span></div></div>`; };
  const effV = m.rel.veil >= 3 ? 'Effet actif : Borée te relève une fois par combat' : 'À +3 : Borée vient te relever en combat';
  const effP = m.choice.c2 === 'vartan' ? 'Effet actif : entrée discrète au port de Villeneuve, vedette prêtée' : 'Un contact du Pacte ouvrirait une route';
  const effL = (m.choice.c2 === 'carnet' || m.rel.libre >= 4) ? 'Effet actif : point faible des chefs (+30 % de dégâts)' : 'À +4 : Leïla trouve les points faibles';
  const prom = m.promises.length ? m.promises.map(p => `<div class="ph-card"><div><b>${p.kept === null ? '…' : p.kept ? '🤝' : '💔'} ${E(p.txt)}</b><span>${p.kept === null ? 'En cours' : p.kept ? 'Tenue' : 'Rompue'}</span></div></div>`).join('') : '<div class="ph-card"><div><span>Aucune promesse pour l’instant.</span></div></div>';
  const clues = m.clues.length ? m.clues.map(c => `<div class="ph-card"><div><span>🔎 ${E(c.txt)}</span></div></div>`).join('') : '';
  const scenes = m.seen.length ? m.seen.filter(id => SCENES[id]).map(id => `<button class="ph-btn" type="button" data-serm-scene="${id}">▶ ${E(val(SCENES[id].sub))}</button>`).join(' ') : '<span>Les scènes vues apparaîtront ici.</span>';
  const s = cur && cur.s, obj = s ? val(s.obj) || '' : '';
  const carn = (m.carnet || []).length ? (m.carnet || []).map(c => `<div class="ph-card"><div><b>📓 Page ${c.n} · ${E(c.city)}</b><span>${E(c.txt)}</span></div></div>`).join('') : '';
  const main = m.ending
    ? `<div class="ph-card big"><small>ÉPILOGUE</small><b>${E(ENDNAME[m.ending])}</b><span>La ville se souvient de ton choix.</span><button class="ph-btn" type="button" data-serm="side">${side ? 'En cours…' : '▶ ' + E(SIDE[m.ending].name)}</button></div>`
    : `<div class="ph-card big"><small>LES DEUX SERMENTS</small><b>${m.started ? 'Chapitre ' + ROMAN[Math.min(m.ch, 10) - 1] : 'Nouvelle campagne'}</b><span>${E(m.active ? obj : m.started ? 'En pause' : 'Dix chapitres, de Ouchy à Villeneuve, et retour.')}</span><button class="ph-btn" type="button" data-serm="${m.active ? 'pause' : 'go'}">${m.active ? 'Mettre en pause' : m.started ? '▶ Continuer' : '▶ Commencer'}</button></div>`;
  return main + '<h4 class="emp-sub">Chapitres</h4>' + chs + '<h4 class="emp-sub">Relations</h4>' + bar('veil', 'Confiance des Veilleurs', effV) + bar('pacte', 'Influence du Pacte', effP) + bar('libre', 'Liberté', effL)
    + '<h4 class="emp-sub">Promesses</h4>' + prom + (carn ? '<h4 class="emp-sub">Carnet de Leïla (pages datées)</h4>' + carn : '') + (clues ? '<h4 class="emp-sub">Indices</h4>' + clues : '') + '<h4 class="emp-sub">Scènes</h4><div class="ph-card"><div>' + scenes + '</div></div>';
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
  const t = m.ending ? 'Épilogue · ' + ENDNAME[m.ending] : m.started ? 'Chapitre ' + ROMAN[Math.min(10, m.ch) - 1] + ' · ' + CHAPTERS[Math.min(10, m.ch) - 1].name : 'Nouvelle campagne · 10 chapitres';
  return `<div class="hb-story serm-hub" style="margin-top:12px;background:linear-gradient(100deg,#05070af5 0%,#0a1428cc 50%,#1a0a2a88 100%),url(img/intro-montreux.jpg) center/cover,#0a1020"><div class="k">CAMPAGNE · ${m.done.filter(n => n <= 10).length}/10 CHAPITRES</div><h2>Les Deux Serments</h2><p>Ce n’est pas la première fois que Kaito tombe à Ouchy. C’est la première fois qu’il découvre qu’il est déjà tombé. Une photo impossible, des trous de mémoire, onze traces, et le Régent des Heures.</p><div class="hb-row"><button type="button" class="hb-go serm-go">▶ ${m.started ? 'Continuer la campagne' : 'Commencer la campagne'}<small>${t}</small></button></div></div>`;
}
export function sermentsHubBind(root, ensureGame) {
  const b = root.querySelector('.serm-go'); if (!b) return;
  b.onclick = () => ensureGame(() => startCampaign(true));
}

// sauvegardes d'avant la boucle (5 chapitres) : on garde les choix, on reprend au début du chapitre en cours,
// et une campagne déjà finie continue au chapitre VI. Copie de l'ancienne sauvegarde : 'lzs-save-avant-boucle'.
function migrate(m) {
  if ((m.v || 1) >= 2) return; m.v = 2;
  if (m.started) { try { if (!localStorage.getItem('lzs-save-avant-boucle')) { const old = localStorage.getItem(SAVE_KEY); if (old) localStorage.setItem('lzs-save-avant-boucle', old); } } catch (e) {} }
  if (m.started) {
    if (m.ending) { m.oldEnding = m.ending; m.ending = null; m.ch = 6; m.step = 0; m.active = false; if (!m.done.includes(5)) m.done.push(5); m.newLoop = true; }
    else if (m.ch >= 2 && m.ch <= 5) m.step = 0;
  }
  m.v = 2; m.carnet = m.carnet || []; m.gaps = m.gaps || [];
  if (m.newLoop) setTimeout(() => A.toast('Nouveau : la suite des Deux Serments, chapitres VI à X (LEMAN-OS › Serments)'), 4000);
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
#serm-duel{position:fixed;right:calc(14px + env(safe-area-inset-right));bottom:calc(34px + env(safe-area-inset-bottom));z-index:31;display:flex;flex-direction:column;gap:14px}
#serm-duel.hidden{display:none}#serm-duel button{width:84px;height:84px;border-radius:50%;border:3px solid #ffd36aaa;background:#120c22d0;color:#fff;font:800 24px system-ui;display:flex;flex-direction:column;align-items:center;justify-content:center;touch-action:none}
#serm-duel button[data-k=esquiver]{border-color:#9fc8ffaa}#serm-duel button span{font-size:10px;letter-spacing:.05em}
body.serm-duel-on #serm-btns,body.serm-duel-on #b-act,body.serm-duel-on #b-car,body.serm-duel-on #b-crouch,body.serm-duel-on #b-fire,body.serm-duel-on #b-weap,body.serm-duel-on #b-cover,body.serm-duel-on #b-phone,body.serm-duel-on #t-pow,body.serm-duel-on #b-lights{display:none!important}
#serm-boss.duel i{background:linear-gradient(90deg,#b9a6ff,#ffd36a)}
#serm-cue{position:fixed;left:50%;top:32%;transform:translate(-50%,-50%) scale(.9);z-index:31;font:900 clamp(16px,3.4vw,30px) system-ui;color:#fff;text-shadow:0 2px 10px #000;opacity:0;transition:opacity .15s,transform .15s;pointer-events:none;white-space:nowrap}
#serm-cue.on{opacity:1;transform:translate(-50%,-50%) scale(1)}#serm-cue.gold{color:#ffd36a}#serm-cue.red{color:#ff7a7a}#serm-cue.pulse{animation:sermPulse .4s infinite alternate}
@keyframes sermPulse{to{transform:translate(-50%,-50%) scale(1.12)}}
#serm-gap{position:fixed;inset:0;z-index:215;display:flex;align-items:center;justify-content:center;pointer-events:none;background:radial-gradient(circle,#ffffff00 20%,#e9e4ff55 70%,#fff 120%);opacity:0;transition:opacity .5s;backdrop-filter:blur(3px) grayscale(.6);-webkit-backdrop-filter:blur(3px) grayscale(.6)}
#serm-gap.on{opacity:1;animation:sermFlick 3.2s steps(1) 1}#serm-gap.off{opacity:0}
#serm-gap div{text-align:center;color:#1a1430;background:#ffffffd8;border-radius:14px;padding:12px 18px;max-width:min(520px,80vw);font:600 13px system-ui}
#serm-gap small{display:block;letter-spacing:.2em;font-size:10px;color:#6a5aa0}#serm-gap b{display:block;font-size:20px;margin:4px 0}#serm-gap span{display:block;text-decoration:line-through;opacity:.75}#serm-gap em{display:block;font-size:11px;margin-top:6px;opacity:.7}
@keyframes sermFlick{0%,12%,24%{filter:none}6%,18%{filter:invert(1)}}
#serm-photo{position:fixed;inset:0;z-index:216;background:#000c;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;opacity:0;transition:opacity .4s}
#serm-photo.on{opacity:1}#serm-photo .pol{background:#f4ecdc;padding:10px 10px 14px;border-radius:3px;box-shadow:0 10px 40px #000;transform:rotate(-3deg);width:min(300px,60vw);text-align:center;font-family:var(--serif,serif);color:#2a2018}
#serm-photo svg{display:block;width:100%;filter:sepia(.8) contrast(1.1)}#serm-photo b{display:block;margin-top:8px;font-size:15px}#serm-photo small{display:block;font-size:12px;opacity:.75}
#serm-photo button{font:600 14px system-ui;color:#1a1206;background:#d9b46a;border:0;border-radius:12px;padding:12px 18px;min-height:44px}
.serm-bar{display:block;height:5px;border-radius:3px;background:#ffffff1c;margin-top:4px;overflow:hidden}.serm-bar i{display:block;height:100%}`;
  document.head.appendChild(css);
  hudEl = document.createElement('div'); hudEl.id = 'serm-hud'; hudEl.className = 'hidden';
  ['pointerdown', 'touchstart'].forEach(ev => hudEl.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
  document.body.appendChild(hudEl);
  addEventListener('keydown', e => { if (S.state !== 'play') return; if (duelBtns && !duelBtns.classList.contains('hidden')) { if (e.code === 'Digit2' || e.code === 'KeyX') duelInput('esquiver'); if (e.code === 'Digit3' || e.code === 'KeyV') duelInput('contrer'); return; } if (!btns || btns.classList.contains('hidden')) return; if (e.code === 'Digit1') cycleLock(); if (e.code === 'Digit2') dodge(); });
  ready = true;
  window.__SERM = { st, start: startCampaign, pause: pauseCampaign, playScene, get cur() { return cur; }, next, ending, startSide, CHAPTERS, SCENES, REVELATION, travelTo, where, ko: sermentsKO, hub: sermentsHub, get side() { return side; },
    duelInput, get duel() { return cur?.o?.D; }, get api() { return A; },
    jump: (chN, step = 0) => { const m = st(); clearStep(); m.started = true; m.ch = chN; m.step = step; m.active = true; restoreStep(); } };
}
