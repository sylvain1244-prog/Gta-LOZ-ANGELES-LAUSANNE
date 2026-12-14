// v51 « L'Arrivée de Kaito » : l'éclair sur les quais d'Ouchy, la rencontre avec Inès, et le Carnet d'Inès,
// quatre chapitres qui ouvrent le lac pas à pas : Lausanne (le point d'ancrage), Vevey (les coulisses discrètes),
// Montreux (le prestige et les hauteurs), Villeneuve (le bout du lac).
// Idée et répliques de départ : Toledo. Module à part : rien de l'existant n'est retiré.
// - Nouvelle partie : après le prologue, Kaito tombe du ciel à Ouchy (scène 'ouchy' de saga.js), Inès le trouve,
//   les hommes du Velvet Syndicate arrivent, premier combat avec les pouvoirs, puis le m2 et la nuit chez Inès
//   (window.__APPART.sleepAtInes(), qui enchaîne sur le réveil dans l'appartement).
// - Ancienne partie (Inès déjà rencontrée) : Inès propose une fois de revivre « la nuit de ton arrivée » en souvenir.
// - Chapitres 2 à 4 : en arrivant dans la ville du chapitre en cours, Inès appelle ; le chapitre se termine avec
//   la première mission de la ville (ve1, m1, v1), qui existe déjà.
// État : S.sup.arr. Rien ne se passe près de Carroz-Derrière ni des tours d'Arvel (aucun ennemi ici).
import { THREE, scene } from './core.js';
import { S, save, dialogOpen, load } from './game.js';
import { makeHuman, animate } from './human.js';
import { ENV } from './env.js';
import { goTo, trCur } from './trains.js';
import { makeHostile, removeHostile } from './weapons.js';
import { supState, isOn, toggleMode, wave } from './powers.js';
import { rivSt } from './riviera.js';
import { WANTED } from './wanted.js';
import { mondesActive } from './mondes.js';
import { makeCar, engineAudio } from './vehicle.js';
import { playArrivalFilm, shouldPlayArrivalFilm } from './arrival-film.js';

let A = null;
const HERO = 'Kaito';
const KC = '#ffd36a', IC = '#ff9ac8', VC = '#c07af0';
const INES_LOOK = { skin: 1, body: 1, hair: 4, hairCol: 1, build: 0, outfit: 7, shoes: 1, glasses: 0, face: true, beard: 0, hat: 0, watch: false, chain: true };
const K = (txt, o) => ({ who: HERO, col: KC, txt, ...o });
const I = (txt, o) => ({ who: 'Inès', col: IC, txt, ...o });
const T = (txt, o) => ({ who: 'Inès · 📞', col: IC, txt, ...o });
const wait = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
function fade(on, ms = 450) { const f = document.getElementById('fade'); if (f) { f.style.transition = 'opacity ' + ms + 'ms'; f.style.opacity = on ? 1 : 0; } }
const st = () => { if (!S.sup) S.sup = {}; if (!S.sup.arr) S.sup.arr = { seen: false, offered: false, approach: null, ch: 1, done: [], arrived: [], called: [] }; return S.sup.arr; };
const keep = () => { try { save(A.pl); } catch (e) {} };
const met = () => !!(S.sup && S.sup.appart && S.sup.appart.met);
const rivDone = id => { try { return rivSt().done.includes(id); } catch (e) { return false; } };

// ------------------------------------------------------------------ les chapitres (Carnet d'Inès)
export const CHAPTERS = [
  { n: 1, city: 'lausanne', ico: '⚡', name: 'Lausanne', title: "L'Éclair d'Ouchy", mood: "Le point d'ancrage",
    pitch: "C'est là que tout commence : les ruelles animées, les factions qui s'affrontent, et les premiers repères d'Inès.",
    goals: [['Tomber du ciel sur les quais d’Ouchy', s => s.seen], ['Repousser les hommes du Velvet Syndicate', s => s.done.includes('velvet')], ['Monter sur la moto d’Inès, prendre le m2 et passer la nuit chez elle', s => s.done.includes(1)]] },
  { n: 2, city: 'vevey', ico: '🍇', name: 'Vevey', title: 'Les coulisses discrètes', mood: 'Les rives et les rencontres feutrées',
    pitch: "Une étape plus posée en apparence : on y échange des informations sur les quais, et les affaires se nouent loin du tumulte.",
    goals: [['Prendre le train ou le vapeur pour Vevey', s => s.arrived.includes('vevey')], ['Libérer le marché de la Grand-Place (mission « Le Boucher »)', () => rivDone('ve1')]], quest: 've1' },
  { n: 3, city: 'montreux', ico: '🎷', name: 'Montreux', title: 'Le prestige et les hauteurs', mood: 'Palaces, quais fleuris et points de vue',
    pitch: "Plus clinquante, plus escarpée : filatures, poursuites et alliances à haut risque entre les quais et les façades Belle Époque.",
    goals: [['Prendre le train ou le vapeur pour Montreux', s => s.arrived.includes('montreux')], ['Accueillir le filleul du Don à la gare et survivre à la Triade (mission « Le filleul »)', () => rivDone('m1')]], quest: 'm1' },
  { n: 4, city: 'villeneuve', ico: '⚓', name: 'Villeneuve', title: 'Le bout du lac', mood: 'Les passages sensibles',
    pitch: "À l'extrémité du Léman, la charnière vers les montagnes et les grands axes : opérations discrètes, embuscades, et moments qui comptent.",
    goals: [['Prendre le train ou le vapeur pour Villeneuve', s => s.arrived.includes('villeneuve')], ['Défendre l’épicerie Da Silva et fonder ton clan (mission « Le Bout-du-Lac »)', () => rivDone('v1')]], quest: 'v1' },
];
const chDone = (c, s = st()) => c.goals.every(([, f]) => f(s));
const curChapter = () => { const s = st(); return CHAPTERS.find(c => !chDone(c, s)) || null; };
export function arrState() {
  const s = st(), done = CHAPTERS.filter(c => chDone(c, s)).length, c = curChapter();
  return { done, n: CHAPTERS.length, next: c ? { title: 'Chapitre ' + c.n + ' · ' + c.title, city: c.city } : null, approach: s.approach };
}

// ------------------------------------------------------------------ éclairs (arrivée, aura de Kaito)
const FXL = [];
function jag(a, b, segs, jit) {
  const pts = []; for (let i = 0; i <= segs; i++) { const t = i / segs, k = i === 0 || i === segs ? 0 : jit * (1 - Math.abs(t - .5) * .8); pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t + rand(-k, k), a.y + (b.y - a.y) * t + rand(-k * .4, k * .4), a.z + (b.z - a.z) * t + rand(-k, k))); }
  return pts;
}
function line(pts, col, op = 1) { const m = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; scene.add(m); return m; }
function strike(x, y, z) {
  const top = new THREE.Vector3(x + rand(-12, 12), y + 140, z + rand(-12, 12)), bot = new THREE.Vector3(x, y + .2, z);
  const main = jag(top, bot, 26, 7);
  for (const [c, o] of [[0xffffff, 1], [0x6ab8ff, .9], [0xffd36a, .7]]) { const off = c === 0xffffff ? 0 : .35; FXL.push({ m: line(main.map(p => p.clone().add(new THREE.Vector3(rand(-off, off), 0, rand(-off, off)))), c, o), life: .9, max: .9 }); }
  for (let k = 0; k < 5; k++) { const i = 6 + (Math.random() * 16 | 0), a = main[i]; const b = a.clone().add(new THREE.Vector3(rand(-14, 14), rand(-18, -6), rand(-14, 14))); FXL.push({ m: line(jag(a, b, 8, 3), k % 2 ? 0xffd36a : 0x8ac8ff, .8), life: .6, max: .6 }); }
  const L = new THREE.PointLight(0xa8d8ff, 600, 120, 1.6); L.position.set(x, y + 6, z); scene.add(L); FXL.push({ light: L, life: .8, max: .8, i0: 600 });
  // anneau de choc au sol
  const ring = new THREE.Mesh(new THREE.RingGeometry(.4, .9, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9ad4ff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.position.set(x, y + .06, z); scene.add(ring); FXL.push({ ring, life: 1.1, max: 1.1 });
  const fl = document.createElement('div'); fl.style.cssText = 'position:fixed;inset:0;z-index:69;pointer-events:none;background:radial-gradient(circle at 50% 45%,#fff 0,#cfe8ff 35%,rgba(120,170,255,.6) 70%);opacity:1;transition:opacity .9s';
  document.body.appendChild(fl); requestAnimationFrame(() => requestAnimationFrame(() => { fl.style.opacity = 0; })); setTimeout(() => fl.remove(), 1000);
  A.shake && A.shake(.7); thunder();
}
let aura = 0, auraT = 0;
function auraTick(dt) {
  if (aura <= 0) return; aura -= dt; auraT -= dt; if (auraT > 0) return; auraT = .07;
  const p = A.pl, n = aura > 3 ? 4 : 2;
  for (let k = 0; k < n; k++) { const an = rand(0, 6.28), r = rand(.35, .7), y0 = p.y + rand(.2, 1.7); const a = new THREE.Vector3(p.x + Math.cos(an) * r, y0, p.z + Math.sin(an) * r), b = new THREE.Vector3(p.x + Math.cos(an + rand(.6, 1.4)) * r * rand(.8, 1.4), y0 + rand(-.6, .6), p.z + Math.sin(an + rand(.6, 1.4)) * r * rand(.8, 1.4));
    FXL.push({ m: line(jag(a, b, 5, .18), k % 2 ? 0xffd36a : 0x6ab8ff, .95), life: .12, max: .12 }); }
}
function fxTick(dt) {
  auraTick(dt);
  for (let i = FXL.length - 1; i >= 0; i--) { const f = FXL[i]; f.life -= dt; const k = Math.max(0, f.life / f.max);
    if (f.m) f.m.material.opacity = k * (Math.random() < .3 ? .4 : 1);
    if (f.light) f.light.intensity = f.i0 * k * k;
    if (f.ring) { const s = 1 + (1 - k) * 14; f.ring.scale.set(s, s, s); f.ring.material.opacity = k * .9; }
    if (f.life <= 0) { const o = f.m || f.light || f.ring; scene.remove(o); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); FXL.splice(i, 1); } }
}
function thunder() { // grondement synthétique (WebAudio), discret
  try { const C = thunder.c || (thunder.c = new (window.AudioContext || window.webkitAudioContext)()); const n = C.sampleRate * 2.2, b = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0); let v = 0;
    for (let i = 0; i < n; i++) { v = v * .985 + (Math.random() * 2 - 1) * .15; d[i] = v * Math.pow(1 - i / n, 2) * (i < 1200 ? 3 : 1); }
    const s = C.createBufferSource(); s.buffer = b; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = C.createGain(); g.gain.value = .55; s.connect(f); f.connect(g); g.connect(C.destination); s.start(); } catch (e) {}
}

// ------------------------------------------------------------------ la scène d'Ouchy
let run = null; // { phase, ines, foes, t, ... }
const OY = () => (trCur() && trCur().id === 'ouchy' ? trCur().Y : 2800);
const onQuay = (x, z) => Math.abs(x) <= 150 && z <= -1 && z >= -60;
function card(top, big, sub, ms = 2200) {
  const c = document.createElement('div'); c.className = 'arr-card';
  c.innerHTML = `<small>${top}</small><b>${big}</b><span>${sub}</span>`; document.body.appendChild(c);
  requestAnimationFrame(() => c.classList.add('on')); setTimeout(() => { c.classList.remove('on'); setTimeout(() => c.remove(), 700); }, ms);
}
function hold(v) { window.__APPART_HOLD = v; }
export async function startArrival(memory) {
  if (run) return false;
  const s = st(); hold(true);
  run = { phase: 'intro', t: 0, memory: !!memory, foes: [], ines: null, hour0: ENV.hour };
  const showFilm = shouldPlayArrivalFilm(resumedGame, memory, s.seen, met());
  const arrivalCard = () => card(memory ? 'SOUVENIR · LA NUIT DE TON ARRIVÉE' : 'CHAPITRE 1 · LAUSANNE', 'L’Éclair d’Ouchy', 'Quai d’Ouchy · 23 h 40', 2600);
  fade(true, 500); await wait(600);
  if (!showFilm) arrivalCard();
  const sc = await goTo('ouchy', { x: -6, z: -5 });
  if (!sc) { run = null; hold(false); fade(false); A.toast('Ouchy n’est pas disponible pour le moment', true); return false; }
  run.inScene = true; s.checkpoint = 'meet'; s.seen = true; keep(); ENV.hour = 23.6; if (A.setYaw) A.setYaw(Math.PI); // face au lac
  if (A.pl.fly) { try { (await import('./powers.js')).stopFly(false); } catch (e) {} }
  if (showFilm) {
    const previous = S.state;
    A.releaseRoomInput?.();
    S.state = 'arrival-film';
    try { await playArrivalFilm(); } catch (err) { console.warn('Vidéo facultative d’Ouchy', err); }
    finally {
      if (S.state === 'arrival-film') S.state = previous;
      A.releaseRoomInput?.();
    }
    arrivalCard();
  } else await wait(2000);
  fade(false, 300); await wait(250);
  const p = A.pl; strike(p.x, OY(), p.z); aura = 7;
  await wait(1400);
  A.say([
    K('… Où… où est-ce que je suis ?'),
    K('Ça sent le lac. Et l’électricité. Mes mains… elles crépitent encore.'),
  ], () => inesArrives());
  return true;
}
function spawnInes(x, z) {
  const hm = makeHuman({ ...INES_LOOK }); hm.g.position.set(x, OY(), z); scene.add(hm.g); return { hm, x, z, tx: x, tz: z, sp: 1.6 };
}
function inesArrives() {
  if (!run) return; const p = A.pl;
  run.ines = spawnInes(p.x - 16, p.z - 4); run.ines.tx = p.x - 1.8; run.ines.tz = p.z - 1.2; run.ines.sp = 2.2; run.phase = 'ines';
}
function inesTalk() {
  run.phase = 'talk'; aura = Math.max(aura, 2);
  A.say([
    I('Hé ! Doucement… Ne bouge pas trop vite. Tu fumes encore. Littéralement.'),
    I('Tu as l’air de débarquer d’un autre monde… et vu les éclairs qui te suivent, ce n’est peut-être pas qu’une impression.'),
    K('Il y a une seconde, j’étais ailleurs. Une autre ville, une autre vie… et puis cette lumière. Je m’appelle Kaito.'),
    I('Inès. Bienvenue à Lausanne, quai d’Ouchy. Le château, le lac, les palaces : la carte postale.'),
  ], () => { checkpoint('tuto'); tutoGate(inesBriefing); });
}
function checkpoint(phase) { if (!run?.memory) { st().checkpoint = phase; keep(); } }
function inesBriefing() {
  if (!run) return;
  checkpoint('brief');
  A.say([
    I('Mais ici, les costumes cachent souvent des rivalités bien plus tranchantes que ce que tu imagines.'),
    K('Je ne sais pas comment je suis arrivé là, mais je sens bien que ce coin n’a rien d’ordinaire. Qui tire les ficelles ?'),
    I('Pas une seule personne. Des familles, des territoires, et des affaires qui s’étendent le long du lac : de Vevey à Montreux, jusqu’à Villeneuve.'),
    I('Chaque quartier a ses maîtres. Le Flon la nuit, la Gare et ses trains, les hauteurs de la Cité, le bord du lac… Ici, à Ouchy, c’est le Velvet Syndicate de Madame Orsini.'),
    I('Et des types qui volent au-dessus de la cathédrale, on en a déjà vu. Mais un homme qui tombe du ciel dans un éclair ? Tout le monde va vouloir savoir qui tu es.', { onShow: () => { aura = 3; } }),
    I('… Trop tard. Regarde vers le métro. Costumes violets : les hommes d’Orsini. Ils ont vu l’éclair.', { onShow: () => spawnVelvet() }),
    { who: 'Homme du Velvet', col: VC, txt: 'La demoiselle et le type qui brille. Madame Orsini veut vous voir. Tout de suite. Et sans faire d’histoires.' },
    I('Kaito… Ils ne nous laisseront pas partir. Comment tu veux jouer ça ?', { choices: [
      { txt: 'Sang-froid : je les laisse venir et je frappe juste.', fn: () => { st().approach = 'calme'; } },
      { txt: 'Puissance : ils veulent voir l’éclair ? Ils vont le voir de près.', fn: () => { st().approach = 'eclair'; } },
    ] }),
  ], () => startFight());
}
// v53 : le grand tutoriel (tuto.js) se joue ici, sur le quai, avec Inès comme guide, avant l'arrivée des hommes d'Orsini.
// Déjà fait sur cet appareil : Inès propose de le refaire ou de passer. Souvenir (ancienne partie) : on passe.
function tutoGate(next) {
  const TU = window.__TUTO; if (!run || run.memory || !TU || !TU.startTuto) return next();
  const go = () => { if (!run) return; run.phase = 'tuto';
    TU.startTuto({ ctx: 'ouchy', onDone: skipped => { if (!run) return; run.phase = 'talk'; if (run.ines) { run.ines.tx = A.pl.x - 1.8; run.ines.tz = A.pl.z - 1.2; }
      A.say([I(skipped ? 'D’accord, tu apprendras en route. Reste près de moi.' : 'Pas mal du tout, pour un type tombé du ciel. Tu apprends vite.'), K('J’ai l’impression que ce corps se souvient de tout… sauf de comment il est arrivé là.')], next); } }); };
  let done = null; try { done = localStorage.getItem('lzs-tuto3'); } catch (e) {}
  const intro = [I('Attends. Tu tiens à peine debout, et tes mains crépitent encore.'), I('Si les hommes d’Orsini ont vu l’éclair, ils ne vont pas tarder. Avant, montre-moi ce que ce corps sait faire : marcher, se cacher, se battre. Je te guide.')];
  if (done === '1') A.say([intro[0], I('Tu as l’air de savoir te servir de ce corps. Je te montre quand même les bases ?', { choices: [
    { txt: 'Oui, montre-moi tout (grand tutoriel, environ 4 min)', fn: () => setTimeout(go, 300) },
    { txt: 'Non, je connais déjà', fn: () => setTimeout(next, 300) }] })]);
  else A.say(intro, go);
}
function spawnVelvet() {
  if (!run || run.foes.length) return; const p = A.pl, Y = OY();
  const looks = [{ skin: 0, hair: 1, hairCol: 0, beard: 0, build: 2, outfit: 5, shoes: 1, watch: true, chain: false, body: 0, hat: 0, glasses: 1, face: false },
    { skin: 3, hair: 3, hairCol: 0, beard: 1, build: 2, outfit: 5, shoes: 1, watch: false, chain: true, body: 0, hat: 0, glasses: 0, face: false },
    { skin: 2, hair: 0, hairCol: 2, beard: 2, build: 1, outfit: 5, shoes: 0, watch: true, chain: false, body: 0, hat: 0, glasses: 1, face: false }];
  for (let i = 0; i < 3; i++) {
    const x = p.x + 14 + i * 2.2, z = p.z - 10 - i * 1.6;
    const h = makeHostile(x, Y, z, 0x8a3ac0, { gang: 'velvet', hp: 80, look: looks[i], calm: () => !run || run.phase !== 'fight' });
    h.sp = 2.6 + i * .25; h.fireT = 99; h.hm.g.rotation.y = Math.atan2(p.x - x, p.z - z); run.foes.push(h);
  }
}
function startFight() {
  if (!run) return; const s = st(); run.phase = 'fight'; run.t = 0;
  if (!isOn()) { try { toggleMode(); } catch (e) {} }
  for (const h of run.foes) h.alert = true;
  A.setObjective && A.setObjective('Repousse les hommes du Velvet Syndicate · 3 restants', 'Chapitre 1 · Ouchy');
  if (s.approach === 'eclair' && !run.restored) {
    const p = A.pl; strike(p.x, OY(), p.z); aura = 4;
    try { wave(p.x, p.y, p.z, 12, .55, true); } catch (e) {}
    A.toast('⚡ L’éclair répond à ta colère. Finis-les : poing, laser, glace ou onde de choc (bulle ⚡ Pouvoirs)');
  } else if (!run.restored) A.toast('🧊 Tes pouvoirs s’éveillent : poing, laser, glace ou onde de choc (bulle ⚡ Pouvoirs)');
  s.checkpoint = 'fight'; keep();
}
function fightTick(dt) {
  const p = A.pl, Y = OY(); run.t += dt;
  let alive = 0;
  run.foes.forEach((h, i) => { if (h.dead) return; alive++; if (h.frozenT) return; h.fireT = 99;
    const ox = Math.cos(i * 2.1) * 1.3, oz = Math.sin(i * 2.1) * 1.3, dx = p.x + ox - h.x, dz = p.z + oz - h.z, l = Math.hypot(dx, dz);
    if (l > 1.8) { const nx = h.x + dx / l * h.sp * dt, nz = h.z + dz / l * h.sp * dt; if (onQuay(nx, nz)) { h.x = nx; h.z = nz; } }
    h.y = Y; h.hm.g.position.set(h.x, h.y, h.z); h.hm.g.rotation.y = Math.atan2(p.x - h.x, p.z - h.z); animate(h.hm, l > 1.8 ? 'run' : 'interact', dt, 1.3);
    if (l < 2.1) { h.mt = (h.mt || .6) - dt; if (h.mt <= 0) { h.mt = 1.4; A.hurt(7); } } });
  A.setObjective && A.setObjective('Repousse les hommes du Velvet Syndicate · ' + alive + ' restant' + (alive > 1 ? 's' : ''), 'Chapitre 1 · Ouchy');
  // Inès se met à l'abri derrière un banc
  if (run.ines) { run.ines.tx = -12; run.ines.tz = -8.2; }
  if (!alive) return endFight(true);
  if (S.hp <= 18 || run.t > 150) return endFight(false);
}
function endFight(won) {
  const s = st(); run.phase = 'after';
  for (const h of run.foes) if (!h.dead) { h.dead = true; h.flee = true; h.hm.g.visible = false; }
  if (!s.done.includes('velvet')) s.done.push('velvet');
  s.checkpoint = 'moto'; keep();
  if (S.hp < 40) S.hp = 40;
  A.setObjective && A.setObjective('Écoute Inès', 'Chapitre 1 · Ouchy');
  const calm = s.approach !== 'eclair';
  if (run.ines) { run.ines.tx = A.pl.x - 1.8; run.ines.tz = A.pl.z - 1.2; }
  setTimeout(() => { if (!run) return; A.say([
    won ? I(calm ? '… Propre. Rapide. Tu n’as même pas haussé le ton.' : '… Wow. Le quai sent le brûlé. Madame Orsini va en entendre parler, crois-moi.')
      : I('Ça suffit, ils s’enfuient ! Tu es encore sonné par ton arrivée, mais ils ont compris le message.'),
    I('D’accord. Tu n’es vraiment pas d’ici. Alors écoute-moi bien, parce que je ne le dirai qu’une fois.'),
    I('Lausanne, c’est le point d’ancrage. On y apprend les règles : qui tient quel quartier, qui on salue, qui on évite.'),
    I('Vevey, ce sont les coulisses. Des rencontres feutrées au bord de l’eau, des informations qui s’échangent à voix basse.'),
    I('Montreux, c’est le prestige et les hauteurs. Filatures, poursuites, et des alliances qui coûtent très cher.'),
    I('Et Villeneuve, le bout du lac. Le passage vers les montagnes et les grands axes. C’est là-bas que les choses sérieuses se décident.'),
    I(calm ? 'Avec ton sang-froid, tu iras loin. Avec tes éclairs, on ira plus vite. On commence maintenant… mais pas ce soir.' : 'Avec une entrée pareille, tout le lac saura bientôt ton nom. On commence maintenant… mais pas ce soir.'),
  ], () => { openCarnet(() => afterCarnet()); }); }, 900);
}
// v52 (demande de Toledo) : Inès prend sa moto et emmène Kaito jusqu'au m2, qui les ramène chez elle
const MOTO_AT = { x: -14, z: -9.6, h: Math.PI / 2 };
const RIDE = [[-14, -9.6], [-4, -8.6], [9, -8.2], [16.5, -10], [20.6, -15], [21, -24], [21, -34], [20.4, -41], [19.4, -45.2]];
function afterCarnet(resuming = false) {
  if (!run) return; run.phase = 'moto';
  for (const h of run.foes) removeHostile(h); run.foes = []; // les hommes d'Orsini ont filé
  const Y = OY(), m = makeCar('roadster', 0xc23a6a); m.g.position.set(MOTO_AT.x, Y, MOTO_AT.z); m.g.rotation.y = MOTO_AT.h; scene.add(m.g); run.moto = m;
  if (run.ines) { run.ines.tx = MOTO_AT.x + .9; run.ines.tz = MOTO_AT.z - .6; run.ines.sp = 1.8; }
  if (resuming) {
    A.setObjective?.('Monte derrière Inès sur sa moto', 'Chapitre 1 · Ouchy');
    beam(MOTO_AT.x, MOTO_AT.z);
    return;
  }
  A.say([I(met() && run.memory ? 'Viens, on rentre à la maison. Ma moto est garée là, au bout du quai : je t’emmène au m2.' : 'J’habite à la Rue du Petit-Chêne, juste au-dessus de la gare. Il y a une chambre d’amis… pour ce soir.'),
    K('Tu ferais ça pour un type tombé du ciel ?'),
    I('Pour un type qui vient de chasser le Velvet Syndicate de mon quai ? Oui.'),
    I('Ma moto est garée là, sous les platanes. Monte derrière moi : je nous emmène au m2, et le m2 nous ramène chez moi. Accroche-toi, hein !')], () => {
    if (!run) return;
    A.setObjective && A.setObjective('Monte derrière Inès sur sa moto', 'Chapitre 1 · Ouchy');
    beam(MOTO_AT.x, MOTO_AT.z);
  });
}
function startRide() {
  if (!run || run.phase !== 'moto') return; run.phase = 'ride'; beam(null);
  const pts = RIDE.map(([x, z]) => ({ x, z })); let L = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); seg.push(d); L += d; }
  run.ride = { pts, seg, L, d: 0, v: 0, h: MOTO_AT.h };
  A.setObjective && A.setObjective('En route vers le m2 · Ouchy-Olympique', 'Chapitre 1 · Ouchy');
  A.say([I('Tu es bien installé ? C’est parti !')]);
  try { A.pl.act = 'ride'; } catch (e) {}
}
function rideAt(R, d) { let i = 0; while (i < R.seg.length - 1 && d > R.seg[i]) { d -= R.seg[i]; i++; } const a = R.pts[i], b = R.pts[i + 1], k = Math.min(1, d / R.seg[i]); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, h: Math.atan2(b.x - a.x, b.z - a.z) }; }
function rideTick(dt) {
  const R = run.ride, m = run.moto, p = A.pl, Y = OY(); if (!R || !m) return;
  const left = R.L - R.d; R.v = Math.min(R.v + dt * 3.2, Math.max(1.2, Math.min(7.5, left * 1.1)));
  R.d = Math.min(R.L, R.d + R.v * dt);
  const q = rideAt(R, R.d); let dh = q.h - R.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); R.h += dh * Math.min(1, dt * 4);
  const roll = Math.max(-.35, Math.min(.35, -dh * 1.6));
  m.g.position.set(q.x, Y, q.z); m.g.rotation.set(0, R.h, 0); m.g.rotateZ(roll);
  for (const w of m.wheels) { if (w.children[0]) w.children[0].rotation.x += R.v * dt / .33; if (w.children[1]) w.children[1].rotation.x += R.v * dt / .33; }
  const sx = Math.sin(R.h), sz = Math.cos(R.h);
  // Inès au guidon, Kaito derrière elle
  if (run.ines) { const I0 = run.ines; I0.x = q.x - sx * .22; I0.z = q.z - sz * .22; I0.tx = I0.x; I0.tz = I0.z; I0.hm.g.position.set(I0.x, Y + .22, I0.z); I0.hm.g.rotation.set(0, R.h, 0); I0.hm.g.rotateZ(roll); animate(I0.hm, 'ride', dt); }
  p.x = q.x - sx * .78; p.z = q.z - sz * .78; p.y = Y; p.vy = 0; p.h = R.h; p.act = 'ride';
  if (p.hm) { p.hm.g.position.set(p.x, Y + .3, p.z); p.hm.g.rotation.set(0, R.h, 0); p.hm.g.rotateZ(roll); }
  if (A.setYaw) A.setYaw(R.h + Math.PI + (window.__ARR_CAMOFF || 0));
  try { engineAudio(true, R.v * 3, .5); } catch (e) {}
  if (R.d >= R.L - .05) endRide();
}
function endRide() {
  if (!run) return; run.phase = 'stop'; try { engineAudio(false, 0, 0); } catch (e) {}
  const p = A.pl; p.act = 0; const R = run.ride, sx = Math.sin(R.h), sz = Math.cos(R.h);
  p.x += -sz * .9; p.z += sx * .9; // Kaito descend sur le côté
  if (run.ines) { const I0 = run.ines; I0.x += sz * .8; I0.z -= sx * .8; I0.tx = I0.x; I0.tz = I0.z; I0.hm.g.rotation.set(0, R.h, 0); }
  checkpoint('m2');
  A.say([I('Terminus, tout le monde descend ! Pas mal, pour un premier tour du lac, hein ?'),
    K('Tu conduis comme si la Garde Lémanique te courait après.'),
    I('Parfois, elle me court après. Allez, le m2 nous ramène chez moi. Chez nous, peut-être, un jour…')], () => { if (!run) return; run.phase = 'm2'; takeM2(); });
}
let beamM = null;
function beam(x, z) {
  if (beamM) { scene.remove(beamM); beamM = null; } if (x === null) return;
  beamM = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beamM.position.set(x, OY() + 20, z); scene.add(beamM);
}
async function takeM2() {
  if (!run || run.phase !== 'm2') return; run.phase = 'leaving'; beam(null);
  const s = st(); if (!s.done.includes(1)) s.done.push(1);
  for (const c of CHAPTERS.slice(1)) if (chDone(c, s)) for (const k of [c.city, c.city + '_done']) if (!s.called.includes(k)) s.called.push(k); // déjà joué avant le Carnet : pas d'appels en rafale
  keep();
  fade(true, 500); await wait(600);
  const wasMet = met(); cleanup(); hold(false);
  card('LE m2 REMONTE VERS LE FLON', 'Lausanne', 'Inès te montre les lumières de la ville', 2300); await wait(900);
  if (!wasMet && window.__APPART && window.__APPART.sleepAtInes) { fade(false, 10); window.__APPART.sleepAtInes(); }
  else {
    try { const ap = await import('./appart.js'); const a = ap.APPART_DBG && ap.APPART_DBG.st && ap.APPART_DBG.st(); if (a) a.met = true; await ap.goHome(true); } catch (e) { console.warn('arrivee', e); }
    fade(false, 400);
    setTimeout(() => A.say([I('Chez nous. Repose-toi, Kaito. Demain, on ouvre le Carnet : Vevey nous attend.')], () => A.toast('📖 Chapitre 1 terminé · le Carnet d’Inès est dans le menu Histoire. Prochain chapitre : Vevey')), 900);
  }
  setTimeout(() => { if (A.setObjective) A.setObjective('Chapitre 2 · Prends le train ou le vapeur pour Vevey', 'Carnet d’Inès'); }, 9000);
}
function cleanup() {
  if (!run) return; for (const h of run.foes) removeHostile(h); run.foes = [];
  if (run.ines) scene.remove(run.ines.hm.g); run.ines = null; beam(null);
  if (run.moto) { scene.remove(run.moto.g); run.moto = null; } try { if (A.pl.act === 'ride') A.pl.act = 0; engineAudio(false, 0, 0); } catch (e) {}
  run = null;
}
function inesTick(dt) {
  const I0 = run && run.ines; if (!I0 || run.phase === 'ride') return; const p = A.pl;
  const dx = I0.tx - I0.x, dz = I0.tz - I0.z, l = Math.hypot(dx, dz);
  if (l > .25) { const k = Math.min(l, I0.sp * dt); I0.x += dx / l * k; I0.z += dz / l * k; I0.hm.g.rotation.y = Math.atan2(dx, dz); animate(I0.hm, 'walk', dt, I0.sp / 1.4); }
  else { I0.hm.g.rotation.y = Math.atan2(p.x - I0.x, p.z - I0.z); animate(I0.hm, dialogOpen() ? 'talk' : 'idle', dt); }
  I0.hm.g.position.set(I0.x, OY(), I0.z);
  if (run.phase === 'ines' && l < .3) inesTalk();
}
// branché devant le onTick de la scène d'Ouchy : tant que l'arrivée tourne, on garde la main (pas de m2 ni de vapeur)
function ouchyHook(dt) {
  if (!run) {
    const stage = arrivalCheckpoint();
    if (!stage || A.busyUI() || A.inside() || dialogOpen() || A.pl.fly || A.pl.car) return false;
    const at = stopFor(stage);
    if (Math.hypot(A.pl.x - at.x, A.pl.z - at.z) > 3.2) return false;
    A.prompt('<b>E</b> ' + (stage === 'm2' ? 'Prendre le m2 avec Inès' : stage === 'moto' ? 'Monter derrière Inès' : 'Reprendre avec Inès'), () => resumeOnQuay(stage));
    return true;
  }
  if (run.phase === 'fight') fightTick(dt);
  if (run.phase === 'moto' && !dialogOpen()) { const p = A.pl; if (Math.hypot(p.x - MOTO_AT.x, p.z - MOTO_AT.z) < 3.2) A.prompt('<b>E</b> Monter derrière Inès sur sa moto', startRide); }
  if (run.phase === 'ride') rideTick(dt);
  if (run.phase === 'm2' && !dialogOpen()) { const p = A.pl; if (Math.hypot(p.x - 22, p.z + 48.6) < 4) A.prompt('<b>E</b> Prendre le m2 avec Inès', takeM2); }
  return true;
}

// ------------------------------------------------------------------ le Carnet d'Inès (carte du lac + chapitres)
let carnet = null;
export function openCarnet(onClose) {
  closeCarnet(); const s = st(), cur = curChapter();
  const ov = document.createElement('div'); ov.id = 'arr-carnet';
  const stops = CHAPTERS.map(c => { const d = chDone(c, s), on = cur && cur.n === c.n, lock = !d && !on; return `<div class="ac-st ${d ? 'done' : on ? 'on' : 'lock'}" data-n="${c.n}"><i>${d ? '✔' : c.ico}</i><b>${c.name}</b><small>${c.mood}</small></div>`; }).join('<span class="ac-rail"></span>');
  const cards = CHAPTERS.map(c => { const d = chDone(c, s), on = cur && cur.n === c.n, lock = !d && !on;
    return `<div class="ac-c ${d ? 'done' : on ? 'on' : 'lock'}"><h4><em>Chapitre ${c.n}</em> ${c.ico} ${c.title}</h4><p>${lock ? 'Inès te le racontera quand tu auras fini le chapitre ' + (c.n - 1) + '.' : c.pitch}</p>${lock ? '' : '<ul>' + c.goals.map(([t, f]) => `<li class="${f(s) ? 'ok' : ''}">${f(s) ? '✔' : '○'} ${t}</li>`).join('') + '</ul>'}</div>`; }).join('');
  const ap = s.approach === 'eclair' ? '⚡ Puissance' : s.approach === 'calme' ? '🧊 Sang-froid' : '—';
  ov.innerHTML = `<div class="ac-box"><div class="ac-h"><div><small>LE CARNET D’INÈS</small><b>Les rives du Léman</b></div><span class="ac-ap">Ton style : ${ap}</span>${cur && !run ? '<button type="button" class="ac-play">▶ ' + (cur.n === 1 ? (s.seen ? 'Rejouer' : 'Jouer') + ' l’arrivée' : 'Partir pour ' + cur.name) + '</button>' : ''}<button type="button" class="ac-x">Fermer</button></div>
    <div class="ac-lake">${stops}</div><div class="ac-cards">${cards}</div>
    <p class="ac-f">${cur ? 'En cours : <b>Chapitre ' + cur.n + ' · ' + cur.title + '</b>. ' + (cur.n > 1 ? 'Trains à la gare de Lausanne, vapeur au débarcadère d’Ouchy.' : '') : 'Les quatre chapitres sont terminés. La suite : <b>la Bataille du Léman</b>, dans le Mode Histoire.'}</p></div>`;
  document.body.appendChild(ov); carnet = { ov, onClose };
  const x = ov.querySelector('.ac-x'); x.onclick = x.onpointerup = e => { e.preventDefault(); e.stopPropagation(); closeCarnet(); };
  const pb = ov.querySelector('.ac-play'); if (pb) pb.onclick = e => { e.preventDefault(); e.stopPropagation(); const c = cur; carnet.onClose = null; closeCarnet(); playChapter(c); };
  if (!cur || cur.n !== 1) { /* chapitre 1 fini : on peut aussi rejouer l'arrivée en souvenir */ }
  ov.addEventListener('pointerdown', e => e.stopPropagation()); ov.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
}
export function closeCarnet() { if (!carnet) return; const c = carnet; carnet = null; c.ov.remove(); c.onClose && c.onClose(); }
export const carnetOpen = () => !!carnet;

// ------------------------------------------------------------------ appels d'Inès dans les villes du lac
const CALLS = {
  vevey: s => [T('Alors, Vevey ? Ça a l’air calme, hein. Les quais, le marché, le château… Ne te fie pas aux apparences.'),
    T('Sur la Grand-Place, le Boucher et son clan rackettent les maraîchers. Margaux, de la Confrérie du Raisin d’Or, m’a tout raconté : c’est elle qui me renseigne, ici.'),
    T(s.approach === 'eclair' ? 'Et Kaito… ici, on règle les choses sans faire trembler les vitrines. Enfin, essaie.' : 'Règle le problème du marché. Ici, les gens échangent des secrets comme d’autres échangent des recettes : rends-leur service, et Vevey te parlera.')],
  vevey_done: () => [T('Margaux vient de m’appeler : le marché respire, et le Boucher ne vendra plus rien de sa vie. Bien joué.'), T('Prochaine étape : Montreux. Les palaces, les hauteurs… et un vieux Don qui attend quelqu’un à la gare. Mets une belle chemise.')],
  montreux: s => [T('Montreux. Les palmiers, les quais fleuris, les palaces… et les hauteurs d’où l’on voit tout venir.'),
    T('Le Don Luciano Bianchi attend son filleul à la gare. Une famille qui a tout perdu, et qui veut tout reprendre. La Triade du Lotus ne les laissera pas faire.'),
    T(s.approach === 'calme' ? 'Une alliance à Montreux vaut de l’or. Garde ton sang-froid, observe, et choisis bien tes amis.' : 'Une alliance à Montreux vaut de l’or. Montre-leur l’éclair s’il le faut… mais choisis bien tes amis.')],
  montreux_done: () => [T('On parle de toi jusqu’au Casino. Le Don te doit une faveur, et à Montreux, c’est une fortune.'), T('Il reste le bout du lac : Villeneuve. Après, ce sont les montagnes. Tout ce qui file vers le Valais passe par là.')],
  villeneuve: () => [T('Villeneuve, le bout du lac. Derrière, les montagnes et l’autoroute du Chablais. Tout ce qui passe vers le Valais passe par ici.'),
    T('Les Loups du Chablais tiennent la gare. Leurs hommes rackettent l’épicerie Da Silva, sur la Grand-Rue. Tiago a besoin d’aide… et toi, d’alliés.'),
    T('Un conseil : les quartiers d’habitation, eux, restent calmes. Les Loups chassent ailleurs.')],
  villeneuve_done: () => [T('Lausanne, Vevey, Montreux, Villeneuve… Tout le lac connaît ton nom maintenant, Kaito.'), T('Et le Comte Noir aussi. Quand tu seras prêt, la Bataille du Léman t’attend. Moi, je t’attends à la maison.')],
};
let idle = 0;
function cityTick(dt) {
  const s = st(), sc = trCur(), id = sc && sc.id;
  if (id && ['vevey', 'montreux', 'villeneuve'].includes(id) && !s.arrived.includes(id)) { s.arrived.push(id); keep(); }
  const cur = curChapter(); if (!s.done.includes(1)) return;
  const free = !dialogOpen() && !A.busyUI() && !A.pl.fly && !A.pl.car && WANTED.level === 0;
  // fin d'un chapitre de ville : appel de félicitations (une fois)
  for (const c of CHAPTERS.slice(1)) { const key = c.city + '_done'; if (chDone(c, s) && !s.called.includes(key)) { if (!free) return; idle += dt; if (idle < 2.5) return; idle = 0; s.called.push(key); keep(); A.say(CALLS[key](s), () => { const n = curChapter(); A.toast(n ? '📖 Chapitre ' + c.n + ' terminé · prochain : ' + n.name : '📖 Le Carnet d’Inès est complet !'); if (n && A.setObjective) A.setObjective('Chapitre ' + n.n + ' · Prends le train ou le vapeur pour ' + n.name, 'Carnet d’Inès'); }); return; } }
  // arrivée dans la ville du chapitre en cours : Inès appelle
  if (cur && cur.n > 1 && id === cur.city && !s.called.includes(cur.city)) { if (!free) { idle = 0; return; } idle += dt; if (idle < 2.5) return; idle = 0; s.called.push(cur.city); keep();
    A.say(CALLS[cur.city](s), () => { if (A.setObjective) A.setObjective('Chapitre ' + cur.n + ' · ' + cur.goals[1][0], 'Carnet d’Inès'); A.toast('📖 ' + cur.goals[1][0] + ' : le donneur de mission a un « ! » au-dessus de la tête'); }); }
}

// ------------------------------------------------------------------ déclenchement
let last = 0, waitT = 0, resumedGame = false;
const ARRIVE_AT = { x: -6, z: -5 }, M2_AT = { x: 20.1, z: -45.2 };
const stopFor = stage => stage === 'moto' ? MOTO_AT : stage === 'm2' ? M2_AT : ARRIVE_AT;
export function prepareArrivalResume(continuing) {
  resumedGame = continuing;
  waitT = 0; pendingPlay = false;
  if (!continuing) {
    if (S.sup) { delete S.sup.arr; delete S.sup.appart; }
    hold(false); return;
  }
  const s = st();
  // Migrer les anciens checkpoints sans toucher à la position ou aux missions.
  if (s.done.includes(1)) s.seen = true;
  if (s.checkpoint || s.done.includes('velvet')) s.seen = true;
  // Si la partie ne contient pas de checkpoint d'arrivée, ne pas bloquer la rencontre libre.
  hold(!met() && !s.done.includes(1) && s.seen);
}
export function arrivalResumeHint() {
  const stage = arrivalCheckpoint();
  return stage === 'm2' ? 'Retrouve Inès près de l’entrée du m2'
    : stage === 'moto' ? 'Retrouve Inès près de sa moto, sous les platanes'
    : stage ? 'Retrouve Inès sur le quai, face au lac' : null;
}
function arrivalCheckpoint() {
  if (!resumedGame || trCur()?.id !== 'ouchy' || met()) return null;
  const s = st();
  if (s.done.includes(1) || (!s.seen && !s.checkpoint && !s.done.includes('velvet'))) return null;
  if (s.checkpoint === 'm2') return 'm2';
  if (s.done.includes('velvet') || s.checkpoint === 'moto') return 'moto';
  if (s.checkpoint === 'fight' || s.approach) return 'fight';
  return ['tuto','brief'].includes(s.checkpoint) ? s.checkpoint : 'meet';
}
function resumeOnQuay(stage) {
  if (run || arrivalCheckpoint() !== stage) return;
  const s = st(), at = stopFor(stage);
  run = { phase: 'talk', t: 0, memory: false, restored: true, inScene: true, foes: [],
    ines: spawnInes(at.x + 1.1, at.z - .7), hour0: ENV.hour };
  s.seen = true; hold(true);
  if (stage === 'm2') { run.phase = 'm2'; takeM2(); }
  else if (stage === 'moto') { afterCarnet(true); startRide(); }
  else if (stage === 'fight') { spawnVelvet(); startFight(); }
  else if (stage === 'tuto') {
    A.setObjective?.('Termine la préparation avec Inès', 'Chapitre 1 · Ouchy');
    A.say([I('On reprend ton entraînement, ou tu veux continuer directement ?',{choices:[
      {txt:'Reprendre le tutoriel',fn:()=>setTimeout(()=>tutoGate(inesBriefing),300)},
      {txt:'Continuer l’histoire',fn:()=>setTimeout(inesBriefing,300)}
    ]})]);
  } else if (stage === 'brief') inesBriefing();
  else {
    A.setObjective?.('Parle à Inès', 'Chapitre 1 · Ouchy');
    A.say([I('Tu as repris tes esprits. Le Velvet nous surveille ; restons près du quai.')], inesBriefing);
  }
}
function canStartHere(allowLocal = false) {
  const p = A.pl; if (S.state !== 'play' || !S.sup || !S.sup.intro28) return false;
  if (dialogOpen() || A.busyUI() || A.inside() || (!allowLocal && trCur()) || p.car || p.fly || WANTED.level > 0) return false;
  try { if (mondesActive && mondesActive()) return false; } catch (e) {}
  if (document.body.classList.contains('prologue') || document.querySelector('#title:not(.hidden)') || document.querySelector('#editor:not(.hidden)') || document.querySelector('#arr-carnet')) return false;
  try { const H = window.__HUB; if (window.__HUB_BUSY || (H && ((H.hubOpen && H.hubOpen()) || H.ch))) return false; } catch (e) {}
  return true;
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - (last || now)) / 1000); last = now; if (!A) return;
  fxTick(dt); if (run) inesTick(dt);
  if (S.state !== 'play') { waitT = 0; return; }
  if (S.sup && !S.sup.intro28 && S.sup.arr && S.sup.arr.seen) S.sup.arr = undefined; // nouvelle partie : on recommence
  const s = st();
  if (run) { if (run.inScene && (!trCur() || trCur().id !== 'ouchy')) { cleanup(); hold(false); } return; }
  if (pendingPlay) { if (resumedGame && !met() && st().seen && !st().done.includes(1)) { pendingPlay = false; return; } if (canStartHere(true)) waitT += dt; else waitT = 0; if (waitT > .6) { waitT = 0; pendingPlay = false; startArrival(met()); } return; }
  // nouvelle partie : Kaito tombe à Ouchy juste après le prologue (la rencontre du Flon attend)
  if (!resumedGame && !s.seen && !met()) { hold(true); if (canStartHere()) waitT += dt; else waitT = 0; if (waitT > .8) { waitT = 0; startArrival(false); } return; }
  // ancienne partie : Inès propose une fois de revivre la nuit de l'arrivée
  if (!resumedGame && !s.seen && !s.offered && met()) { if (canStartHere()) waitT += dt; else waitT = 0; if (waitT > 6) { waitT = 0; s.offered = true; keep();
    A.say([T('Kaito ? C’est Inès. Tu te souviens de la nuit où tu es tombé du ciel, sur les quais d’Ouchy ?'), T('J’ai tout écrit dans un carnet : Lausanne, Vevey, Montreux, Villeneuve. On le reprend ensemble ?', { choices: [
      { txt: 'Revivre ce souvenir maintenant', fn: () => setTimeout(() => startArrival(true), 300) },
      { txt: 'Plus tard (menu Histoire › Arrivée)', fn: () => A.toast('📖 Le chapitre « L’Éclair d’Ouchy » t’attend dans le menu Histoire') }] })]); } return; }
  cityTick(dt);
}

// ------------------------------------------------------------------ style
function css() {
  if (document.getElementById('arr-css')) return; const st = document.createElement('style'); st.id = 'arr-css';
  st.textContent = `
.arr-card{position:fixed;inset:0;z-index:72;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#fff;font-family:'Barlow Condensed',sans-serif;text-align:center;pointer-events:none;opacity:0;transition:opacity .6s;text-shadow:0 2px 12px #000}
.arr-card.on{opacity:1}.arr-card small{letter-spacing:.3em;color:#8ac8ff;font-size:13px}.arr-card b{font-size:clamp(28px,7vw,52px);margin:6px 0;color:#ffd36a}.arr-card span{opacity:.85}
#arr-carnet{position:fixed;inset:0;z-index:60;background:rgba(4,8,16,.82);display:flex;align-items:center;justify-content:center;font-family:'Barlow Condensed',sans-serif;color:#eef2f8;pointer-events:auto}
#arr-carnet .ac-box{width:min(940px,96vw);max-height:94vh;overflow:auto;background:linear-gradient(160deg,#0f1c2e,#142a44 60%,#1c1a2e);border:1px solid rgba(255,211,106,.5);border-radius:14px;padding:12px 14px;box-shadow:0 10px 40px #000}
#arr-carnet .ac-h{display:flex;align-items:center;gap:10px}#arr-carnet .ac-h small{display:block;letter-spacing:.25em;color:#ff9ac8;font-size:11px}#arr-carnet .ac-h b{font-size:24px;color:#ffd36a}
#arr-carnet .ac-ap{margin-left:auto;font-size:13px;background:rgba(255,255,255,.08);padding:4px 8px;border-radius:8px}
#arr-carnet .ac-play{background:#2a6ad8;color:#fff;border:0;border-radius:8px;padding:8px 12px;font:700 14px 'Barlow Condensed',sans-serif;min-height:36px}
#arr-carnet .ac-x{background:#ffd36a;color:#141414;border:0;border-radius:8px;padding:8px 14px;font:700 14px 'Barlow Condensed',sans-serif;min-height:36px}
#arr-carnet .ac-lake{display:flex;align-items:center;margin:10px 0;padding:10px 8px;border-radius:12px;background:linear-gradient(180deg,#1d4a6a,#0e2a44);box-shadow:inset 0 -6px 18px rgba(0,0,0,.4)}
#arr-carnet .ac-rail{flex:1;height:3px;min-width:10px;background:repeating-linear-gradient(90deg,#ffd36a 0 8px,transparent 8px 14px);opacity:.6}
#arr-carnet .ac-st{text-align:center;min-width:86px}#arr-carnet .ac-st i{display:flex;align-items:center;justify-content:center;margin:0 auto 3px;width:34px;height:34px;border-radius:50%;font-style:normal;background:#26384e;border:2px solid #5a6a80;font-size:17px}
#arr-carnet .ac-st b{display:block;font-size:15px}#arr-carnet .ac-st small{display:block;font-size:11px;opacity:.75;line-height:1.1}
#arr-carnet .ac-st.on i{border-color:#ffd36a;box-shadow:0 0 12px #ffd36a;background:#3a3218}#arr-carnet .ac-st.done i{border-color:#6ad88a;background:#1e3a2a}#arr-carnet .ac-st.lock{opacity:.5}
#arr-carnet .ac-cards{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
#arr-carnet .ac-c{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px}#arr-carnet .ac-c.on{border-color:#ffd36a;background:rgba(255,211,106,.08)}#arr-carnet .ac-c.lock{opacity:.55}
#arr-carnet .ac-c h4{margin:0 0 4px;font-size:15px;color:#ffd36a}#arr-carnet .ac-c h4 em{display:block;font-style:normal;font-size:11px;letter-spacing:.15em;color:#ff9ac8}
#arr-carnet .ac-c p{margin:0 0 5px;font-size:13px;line-height:1.25;opacity:.9}#arr-carnet .ac-c ul{margin:0;padding:0;list-style:none;font-size:12.5px}#arr-carnet .ac-c li{margin:2px 0;opacity:.85}#arr-carnet .ac-c li.ok{color:#8ae0a0}
#arr-carnet .ac-f{margin:8px 0 0;font-size:13px;opacity:.85}
@media (max-width:760px),(max-height:420px){#arr-carnet .ac-box{padding:8px 10px}#arr-carnet .ac-h b{font-size:19px}#arr-carnet .ac-lake{margin:6px 0;padding:6px}#arr-carnet .ac-st{min-width:64px}#arr-carnet .ac-st i{width:26px;height:26px;font-size:13px}#arr-carnet .ac-st b{font-size:13px}#arr-carnet .ac-st small{display:none}
  #arr-carnet .ac-cards{grid-template-columns:repeat(2,1fr);gap:6px}#arr-carnet .ac-c p{font-size:12px}#arr-carnet .ac-c li{font-size:11.5px}}
`; document.head.appendChild(st);
}

// ------------------------------------------------------------------ menu principal (hub) et initialisation
let pendingPlay = false;
function playCh1() {
  if (S.state === 'play' || S.state === 'cine') { pendingPlay = true; return; }
  const t = document.getElementById('title'); if (t) t.classList.add('hidden');
  if (load()) { document.getElementById('btn-continue').click(); return; }
  document.getElementById('btn-new').click(); document.getElementById('btn-edgo').click(); // nouvelle partie : prologue puis l'éclair d'Ouchy
}
function playChapter(c) {
  if (!c || c.n === 1) return playCh1();
  const D = window.STORY_DBG; if (D && D.play) D.play(c.city, false); // le train vers la ville (Mode Histoire)
}
function hubChapter() {
  try { if (!window.__HUB || !window.__HUB.addChapter || hubChapter.done) return; hubChapter.done = true;
    // dans le menu, la station « Arrivée » compte les étapes du chapitre 1 ; Vevey, Montreux et Villeneuve
    // avancent ensuite avec leurs propres missions (et le Carnet d'Inès les suit)
    window.__HUB.addChapter({ id: 'arrivee', name: 'Arrivée', ico: '⚡', tag: 'Prologue · L’Éclair d’Ouchy, la rencontre avec Inès', before: 'lausanne',
      state: () => { const s = st(), g = CHAPTERS[0].goals, done = g.filter(([, f]) => f(s)).length; return { done, n: g.length, next: done < g.length ? { title: g[done][0] } : null }; },
      play() { playCh1(); },
      open() { openCarnet(); } });
  } catch (e) { console.warn('arrivee hub', e); }
}
export function initArrivee(api) {
  A = api; css();
  // on se branche devant le onTick de la scène d'Ouchy (comme appart.js le fait pour la gare)
  import('./trains.js').then(m => { const SC = m.TRAINS_DBG && m.TRAINS_DBG.SC; const o = SC && SC.ouchy; if (o) { const hookIt = () => { if (o.onTick && !o.onTick.__arr) { const prev = o.onTick; o.onTick = dt => ouchyHook(dt) || prev(dt); o.onTick.__arr = true; } }; hookIt(); setInterval(hookIt, 1000); } }).catch(() => {});
  hubChapter(); setTimeout(hubChapter, 1500); setTimeout(hubChapter, 5000);
  requestAnimationFrame(loop);
}
export const ARR_DBG = { st, startArrival, startRide, openCarnet, closeCarnet, arrState, CHAPTERS, get run() { return run; }, takeM2, strike, cleanup };
window.__ARR = ARR_DBG;
