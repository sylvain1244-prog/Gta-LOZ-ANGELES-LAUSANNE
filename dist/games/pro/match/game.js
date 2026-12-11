/* Foudre FC v2 — règles, IA, techniques, caméra, interface */
import * as GX from './engine.js';
const { PORT, CUT, SPIRIT, SPIRIT_ID, BICON } = window.ASSETS;
const ART = { kick: 'img/kaito-frappe.jpg', dual: 'img/kaito-dual.jpg', idle: 'img/kaito-garde.gif', ball: 'img/kaito-ballon.gif' }; CUT['kaito:shot'] = ART.kick; CUT['kaito:ange'] = 'img/kaito-ange-vol.jpg'; CUT['kaito:demon'] = 'img/kaito-demon.jpg'; CUT['kaito:ult'] = 'img/kaito-ultime.gif'; CUT['kaito:duel'] = 'img/kaito-tir-duel.jpg'; CUT['kaito:dragon'] = 'img/kaito-dragon.jpg'; CUT['kaito:retourne'] = 'img/kaito-retourne.jpg';
const formFace = p => p.d.id === 'kaito' ? ({ ange: 'img/kaito-ange.png', demon: 'img/kaito-demon.jpg', ultime: 'img/kaito-ultime.gif' }[p.form] || ART.idle) : (PORT[p.d.id] || '');
const TK = (p, lvl) => { const f = p.d.formTech && p.d.formTech[p.form]; return (f && f[lvl ? 'tech2' : 'tech']) || (lvl ? p.d.tech2 : p.d.tech); };
const face = id => id === 'kaito' ? ART.idle : (PORT[id] || ''); // portrait animé pour Kaito
const { spark, burst, bolt, SC } = GX;
const $ = s => document.querySelector(s);
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), RS = () => Math.random() * 2 - 1, hyp = Math.hypot;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============ sauvegarde ============ */
let save = { xp: 0, w: 0, l: 0, d: 0, badges: {}, tour: 0 };
try { const s = JSON.parse(localStorage.getItem('foudre3d') || 'null'); if (s) save = Object.assign(save, s); } catch (e) { }
if (!save.badges || typeof save.badges !== 'object') save.badges = {};
const persist = () => { try { localStorage.setItem('foudre3d', JSON.stringify(save)); } catch (e) { } };
const level = () => Math.min(20, 1 + Math.floor(save.xp / 200));
const POOL = TEAMS[0].concat(BENCH);
function lineup() { const l = save.lineup; if (!Array.isArray(l) || l.length !== 11 || l[0] !== 'bastien' || new Set(l).size !== 11 || l.some(id => !POOL.includes(id))) save.lineup = TEAMS[0].slice(); return save.lineup; }
const stadOpen = t => !t.lock || (t.id === 'celeste' && save.badges.tour) || save.w >= t.lock;

/* ============ état ============ */
const DIFFS = [{ n: 'Détente', sp: .86, tk: -.12, ps: .25, sv: -.12, st: -2 }, { n: 'Classique', sp: .96, tk: 0, ps: .5, sv: 0, st: 0 }, { n: 'Légende', sp: 1.05, tk: .1, ps: .75, sv: .1, st: 2 }];
let HALF = 90; const KAW = { sh: '#f4f4ff', sh2: null, so: '#1a3fa8', so2: null, sk: '#f4f4ff', sk2: null, tr: '#ffd23a' }; // tenue extérieure
const S = { mode: 'title', ph: 'kick', t: 0, clock: 0, half: 1, score: [0, 0], en: [60, 60], av: [0, 0], user: false, cine: null, slow: 0, diff: 1, stad: 0, cap: 9, auto: false, speed: 1, form: 0, golden: false, stats: null, time: 0, shake: 0, exc: 0, tour: false, zm: 1 };
let P = [], ctrl = null, passT = null, th = TH[0], DU = null;
const ball = { x: 0, y: .4, z: 0, vx: 0, vy: 0, vz: 0, owner: null, noP: null, noT: 0, passTo: null, shot: null, sup: null, last: null, rx: 0, hop: 0 };
const props = [], rings = [], joy = { x: 0, z: 0 }, jr = { x: 0, y: 0 }, key = {}, btn = { shoot: false, charge: 0 };
const MID = () => NP === 11 ? 6 : NP === 5 ? 2 : 1; const FORMD = { l: [0, 3], p: [[-FL + 1.3, 0], [8, 0]] }; S.duel = false; S.fmt = save.fmt === 5 ? 5 : 11; S.offside = !!save.offside; S.camMode = save.cam || 0; S.capI = 9;
const U2 = { on: false, c: null, jr: { x: 0, y: 0 }, joy: { x: 0, z: 0 }, shoot: false, charge: 0, max: false, sid: null }; // joueur 2
const manual = () => S.user && !S.auto;
const gkOf = t => P[t * NP];
const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
const gain = (t, n) => { S.en[t] = Math.min(200, S.en[t] + n); S.av[t] = Math.min(100, S.av[t] + n * .9); };

function mkTeams() {
  for (const p of P) for (const k in p.rigs) GX.freeRig(p.rigs[k]); P = []; const lv = level(); /* cartons remis à zéro avec les nouvelles équipes */ let pick = [...Array(11).keys()]; if (S.fmt === 5) { pick = [0, 3, 6, 8, 9]; if (!pick.includes(S.cap)) pick[3] = S.cap; } NP = pick.length; S.capI = Math.max(0, pick.indexOf(S.cap)); const L0 = lineup(), ids = [pick.map(i => L0[i]), (S.fmt === 5 ? [0, 3, 6, 8, 9] : pick).map(i => (S.rival && S.rival.ids || TEAMS[1])[i])]; if (S.duel) { NP = 2; S.capI = 1; ids[0] = ['bastien', 'kaito']; ids[1] = ['kaelen', 'zero']; }
    if (S.tuto) { NP = 3; S.capI = 1; ids[0] = ['bastien', 'kaito', 'mira']; ids[1] = ['kaelen', 'orrin', 'zero']; }
  for (let t = 0; t < 2; t++) ids[t].forEach((id, i) => {
    const d = CH[id], b = t ? DIFFS[S.diff].st + (S.tour ? save.tour * .7 : 0) + (S.rival ? S.rival.st : 0) : (lv - 1) * .3, st = {}; for (const k in d.st) st[k] = d.st[k] + (d.st[k] ? b : 0);
    const F = S.tuto ? FORMT : S.duel ? FORMD : S.fmt === 5 ? FORM5 : FORMS[t ? 0 : S.form], gk = i === 0; if (gk && !st.gk) st.gk = 22;
    const p = { d, team: t, i, line: F.l[i], home: F.p[i], gk, x: 0, z: 0, y: 0, vy: 0, vx: 0, vz: 0, fx: t ? -1 : 1, fz: 0, ph: R(6), run: 0, stun: 0, kick: 0, dashT: 0, dashCd: 0, tack: 0, think: R(.4), hold: 0, dive: 0, diveT: 0, cele: 0, chg: 0, tx: 0, tz: 0, rush: false, st, avT: -1, outT: -1, max: (5.4 + st.spd * .34) * (t ? DIFFS[S.diff].sp * (S.rival && S.rival.style === 'contre' ? 1.04 : 1) : 1), form: 'dual', formT: 0 };
    const kit = f => Object.assign({}, t ? KB : (S.rival && S.rival.away ? KAW : homeKit()), d.kit || {}, t && S.rival ? S.rival.kit : {}, f && f.kit || {}), o = { gk, num: i + 1 };
    p.rigs = { dual: GX.buildRig(d, kit(), o) }; if (d.forms) for (const f in d.forms) { p.rigs[f] = GX.buildRig(Object.assign({}, d, d.forms[f]), kit(d.forms[f]), o); p.rigs[f].root.visible = false; }
    p.rig = p.rigs.dual; p.bench = (S.duel && t === 1 && i === 1) || (S.tuto && t === 1 && i > 0); P.push(p);
  });
}
function setForm(p, f, dur) {
  if (!p.rigs[f]) return; if (p.form === f) { p.formT = dur || 0; return; } p.form = f; p.formT = dur || 0; if (p.d.id === 'kaito' && p.team === 0 && (f === 'ange' || f === 'demon')) { S.kspF = f === 'ange' ? 2.1 : 2.4; S.kspFk = f === 'ange' ? 'angel' : 'demon'; } p.rig.root.visible = false; p.rig = p.rigs[f]; p.rig.root.visible = true;
  const c = f === 'ultime' ? [[1, .85, .35], [.65, .25, 1]] : f === 'ange' ? [[1, .9, .5], [1, 1, 1]] : f === 'demon' ? [[.7, .25, 1], [.3, .1, .5]] : [[1, .9, .5], [.7, .25, 1]]; burst(p.x, 1.8, p.z, 46, 9, c, { life: .7, size: .45 }); rings.push({ x: p.x, z: p.z, r: .8, v: 14, l: .6, m: .6, c: c[0] });
  if (f !== 'dual' && S.user && p.team === 0) pop(p.x, 5, p.z, f === 'ange' ? 'Forme Ange' : f === 'demon' ? 'Forme Démon' : 'Forme Ultime', f === 'demon' ? '#d08aff' : '#ffe9a0'); hudWho = null;
}
function kickoff(team) {
  if (S.duel) return duelReset();
  if (S.tuto) return tutoReset();
  for (const p of P) { const d = p.team ? -1 : 1, f = p.home; p.x = f[0] * d; p.z = f[1] * d; if (p.line === 3) p.x = -2.5 * d * (p.team === team ? 1 : 3.4); else if (p.line === 2) p.x = Math.min(f[0], -7) * d; if (p.i === MID()) p.x = (p.team === team ? -.9 : -9) * d; p.vx = p.vz = 0; p.y = 0; p.vy = 0; p.stun = 0; p.fx = d; p.fz = 0; p.cele = 0; p.dive = 0; p.hold = 0; p.dashT = 0; p.tx = p.x; p.tz = p.z; }
  const k = (S.user && team === 0 && S.capI > 0) ? P[S.capI] : P[team * NP + MID()]; k.x = (team ? 1 : -1) * .9; k.z = 0; k.tx = k.x; k.tz = 0;
  Object.assign(ball, { x: k.x + (team ? -1 : 1) * .9, y: .4, z: 0, vx: 0, vy: 0, vz: 0, owner: k, noP: null, noT: 0, passTo: null, shot: null, sup: null, last: k });
  if (S.user && team === 0) ctrl = k; else if (S.user && (!ctrl || ctrl.gk)) ctrl = P[MID()]; S.ph = 'kick'; S.t = 1.4; S.cine = null;
}
/* duel de tirs : Kaito repart face au but, le gardien revient au centre de sa cage */
function duelReset() {
  const k = P[1], gk = gkOf(1), z = RS() * 8; for (const p of P) Object.assign(p, { vx: 0, vz: 0, vy: 0, y: 0, stun: 0, cele: 0, dive: 0, chg: 0, dashT: 0, tack: 0, kick: 0 });
  Object.assign(P[0], { x: -FL + 1.3, z: 0, tx: -FL + 1.3, tz: 0 }); Object.assign(P[3], { x: -FL + 3, z: FW - 1, tx: -FL + 3, tz: FW - 1 });
  Object.assign(k, { x: FL - 18, z, fx: 1, fz: 0, tx: FL - 18, tz: z, think: 1.2 }); Object.assign(gk, { x: FL - 1.3, z: 0, tx: FL - 1.3, tz: 0, fx: -1, fz: 0, hold: 0 });
  Object.assign(ball, { x: k.x + 1.15, y: .42, z, vx: 0, vy: 0, vz: 0, owner: k, noP: null, noT: 0, passTo: null, shot: null, sup: null, off: null, last: k });
  ctrl = k; S.ph = 'kick'; S.t = .9; S.cine = null; S.duelT = 0;
}
function duelMiss(label) { S.score[1]++; hudScore(); if (S.user) { pop(ball.x, 3.4, ball.z, label, '#c8a8ff'); sfx.save(); } duelReset(); }
/* enregistre l'action à 30 images/s (6 s glissantes) pour le ralenti des buts */
const REC = { f: [], acc: 0 };
function recordFrame(dt) {
  REC.acc += dt; if (REC.acc < 1 / 30) return; REC.acc = 0;
  REC.f.push({ p: P.map(p => [p.x, p.y, p.z, p.fx, p.fz, p.run, p.ph, p.kick, p.cele, p.stun, p.tack, p.dive, p.chg, p.airT || 0, p.airK || '']), b: [ball.x, ball.y, ball.z, ball.rx], c: ball.sup ? ball.sup.c[0] : null });
  if (REC.f.length > 180) REC.f.shift();
}
function startReplay() {
  const g = S.rpGoal, n = REC.f.length; if (!S.user || S.duel || S.tuto || g == null || n < 40) return false;
  const a = Math.max(0, g - 105), b = Math.min(n, g + 18); S.rp = { f: REC.f.slice(a, b), t: 0, team: S.gTeam }; S.ph = 'replay'; ball.sup = null; ball.owner = null;
  $('#app').classList.add('replay'); $('#rpTag').hidden = false; $('#big').hidden = true; hideBanner(); return true;
}
function endReplay() { if (S.ph !== 'replay') return; S.rp = null; ball.rpc = null; $('#app').classList.remove('replay'); $('#rpTag').hidden = true; REC.f.length = 0; kickoff(1 - S.gTeam); }
function replayTick(dt) {
  const R0 = S.rp; R0.t += dt * .55; const k = R0.t * 30, i = Math.floor(k), u = k - i, F = R0.f; if (i >= F.length - 1) return endReplay();
  const A = F[i], B = F[i + 1], L = (a, b) => a + (b - a) * u;
  P.forEach((p, j) => { const a = A.p[j], b = B.p[j]; if (!a || !b) return; p.x = L(a[0], b[0]); p.y = L(a[1], b[1]); p.z = L(a[2], b[2]); p.fx = a[3]; p.fz = a[4]; p.run = a[5]; p.ph = L(a[6], b[6]); p.kick = a[7]; p.cele = a[8]; p.stun = a[9]; p.tack = a[10]; p.dive = a[11]; p.chg = a[12]; p.airT = a[13]; p.airK = a[14]; p.diveT = .3; });
  ball.x = L(A.b[0], B.b[0]); ball.y = L(A.b[1], B.b[1]); ball.z = L(A.b[2], B.b[2]); ball.rx = L(A.b[3], B.b[3]); ball.rpc = A.c;
  if (A.c && Math.random() < .8) spark(ball.x, ball.y, ball.z, 0, 0, 0, .35, .8, A.c, { gs: -1.5 });
  const sp = hyp(B.b[0] - A.b[0], B.b[2] - A.b[2]) * 30; if (sp > 18 && Math.random() < .7) spark(ball.x, ball.y, ball.z, 0, 0, 0, .3, .3, [1, 1, .85]);
}
function newMatch(user) { S.user = user; S.golden = false; S.score = [0, 0]; S.en = [60, 60]; S.av = [0, 0]; S.clock = 0; S.half = 1; S.stats = { shots: 0, duels: 0, tech: 0, pass: 0, sh: [0, 0], sv: [0, 0], poss: [0, 0] }; S.goalsLog = []; S.subsLeft = 3; S.zone = [0, 0]; S.zoneT = [0, 0]; S.slow = 0; props.length = 0; rings.length = 0; closeDuel(); mkTeams(); ctrl = user ? P[S.capI] : null; U2.c = null; U2.shoot = false; U2.charge = 0; kickoff(0); GX.scoreboard(0, 0, th.n, oppName()); }

/* ============ son (synthèse WebAudio) ============ */
let AC = null, MG = null, crowdG = null, muted = !!save.mute, musT = 0, musI = 0;
function audio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); MG = AC.createGain(); MG.gain.value = muted ? 0 : .6; const cp = AC.createDynamicsCompressor(); MG.connect(cp); cp.connect(AC.destination);
    const b = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AC.nb = b;
    const s = AC.createBufferSource(); s.buffer = b; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .4; crowdG = AC.createGain(); crowdG.gain.value = 0; s.connect(f); f.connect(crowdG); crowdG.connect(MG); s.start(); } catch (e) { AC = null; }
}
function tone(f, d, ty, v, f2, t0) { if (!AC) return; const t = AC.currentTime + (t0 || 0), o = AC.createOscillator(), g = AC.createGain(); o.type = ty || 'square'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v || .12, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(MG); o.start(t); o.stop(t + d + .02); }
function noise(d, v, fq, t0) { if (!AC) return; const t = AC.currentTime + (t0 || 0), s = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter(); s.buffer = AC.nb; f.type = 'lowpass'; f.frequency.value = fq || 1200; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f); f.connect(g); g.connect(MG); s.start(t, R(1)); s.stop(t + d + .02); }
const sfx = {
  kick() { tone(170, .12, 'sine', .35, 60); noise(.06, .2, 2500); }, pass() { tone(240, .08, 'sine', .22, 110); noise(.04, .1, 3000); },
  whistle(n) { for (let i = 0; i < (n || 1); i++) { tone(2100, .28, 'sine', .12, 2050, i * .36); tone(2350, .28, 'sine', .08, 2300, i * .36); } },
  duel() { noise(.14, .3, 900); tone(120, .15, 'sawtooth', .14, 50); }, charge() { tone(110, 1.6, 'sawtooth', .1, 880); tone(220, 1.6, 'square', .05, 1760); noise(1.6, .08, 3000); },
  boom() { noise(.7, .5, 500); tone(90, .6, 'sine', .4, 30); }, thunder() { noise(.9, .5, 2400); noise(1.4, .4, 300, .05); tone(60, .9, 'sine', .35, 28); },
  goal() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, 'square', .1, 0, i * .11)); tone(1047, .7, 'triangle', .14, 0, .44); }, ui() { tone(660, .06, 'square', .06, 880); },
  shout(f0, v) { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), F = v === 'o' ? [500, 900] : v === 'e' ? [530, 1850] : [800, 1200]; o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 1.25, t + .12); o.frequency.exponentialRampToValueAtTime(f0 * .8, t + .55); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.32, t + .04); g.gain.exponentialRampToValueAtTime(.001, t + .6); for (const f of F) { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 6; o.connect(b); b.connect(g); } g.connect(MG); o.start(t); o.stop(t + .65); },
  save() { noise(.2, .3, 1600); tone(300, .2, 'triangle', .2, 150); }, ooh() { noise(1.3, .22, 520, .05); noise(.9, .12, 900, .15); }, dash() { noise(.12, .12, 4000); }, spirit() { [196, 294, 392, 587].forEach((f, i) => tone(f, .9, 'sawtooth', .07, f * 2, i * .05)); noise(1, .2, 800); }
};
function music() {
  if (!AC || muted) return; const now = AC.currentTime; if (musT < now) musT = now + .05; const step = 60 / 132 / 4, ch = [[110, 165, 220, 262], [87.3, 131, 175, 220], [131, 196, 262, 330], [98, 147, 196, 247]];
  while (musT < now + .25) { const i = musI % 64, c = ch[(i >> 4) & 3], t = musT - now; if (i % 4 === 0) tone(c[0] / 2, .2, 'triangle', .11, 0, t); if (i % 2 === 0) tone(c[1 + ((i >> 1) % 3)] * 2, .09, 'square', .022, 0, t); if (i % 8 === 4) noise(.05, .05, 6000, t); if (i % 16 === 0 || i % 16 === 6 || i % 16 === 10) tone(60, .1, 'sine', .16, 35, t); musT += step; musI++; }
}
const haptic = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } };

/* ============ habillage à l'écran ============ */
const popEls = [];
function pop(x, y, z, txt, col) { const el = document.createElement('div'); el.className = 'pop'; el.textContent = txt; el.style.color = col || '#fff'; $('#pops').appendChild(el); popEls.push({ el, x, y, z, t: 0 }); if (popEls.length > 6) { popEls[0].el.remove(); popEls.shift(); } }
function flash(col, a) { if (reduced) return; const f = $('#flash'); f.style.background = col; f.style.opacity = a; f.style.transition = 'none'; void f.offsetWidth; f.style.transition = 'opacity .45s ease-out'; f.style.opacity = 0; }
/* image d'impact : une fraction de seconde en noir et blanc inversé, comme une planche d'anime */
function impact() { if (reduced || !S.user) return; const c = $('#gl'); c.classList.add('impact'); setTimeout(() => c.classList.remove('impact'), 110); }
const KSPR = { on: false }, KIMG = {};
for (const [k, f] of [['charge', 'kaito-charge.webp'], ['kick', 'kaito-kick.webp'], ['dribble', 'kaito-dribble.webp'], ['control', 'kaito-control.webp'], ['angel', 'kaito-ange-full.webp'], ['demon', 'kaito-demon-full.webp']]) { KIMG[k] = new Image(); KIMG[k].src = 'img/' + f; }
const KGRID = { charge: [4, 2, 0, 1], kick: [4, 2, .18, .68], dribble: [3, 2, 0, 1], control: [3, 2, 0, 1], angel: [1, 1, 0, 1], demon: [1, 1, 0, 1] }; // colonnes, lignes, décalage et hauteur utile
/* choisit l'animation 2D de Kaito à montrer : [planche, image] ou rien */
function kaitoAnim(dt) {
  S.kspT = Math.max(0, (S.kspT || 0) - dt); S.kspF = Math.max(0, (S.kspF || 0) - dt); S.kspC = Math.max(0, (S.kspC || 0) - dt);
  if (!S.user || S.mode !== 'play') return null; const c = S.cine, k = P.find(p => p.d.id === 'kaito' && p.team === 0); if (!k) return null;
  if (c && c.p === k && c.kind === 'shot') return ['charge', Math.floor(c.t * 10) % 8];
  if (c && c.p === k && c.kind === 'def') return ['demon', 0];
  if (S.kspT > 0) return ['kick', Math.min(7, Math.floor((.75 - S.kspT) / .75 * 8))];
  if (S.kspF > 0) return [S.kspFk, 0];
  if (DU && (DU.car === k || DU.df === k)) return [DU.car === k ? 'dribble' : 'control', Math.floor(S.time * 8) % 6];
  if (S.kspC > 0) return ['control', Math.min(5, Math.floor((.7 - S.kspC) / .7 * 6))];
  if (ball.owner === k && k.dashT > 0) return ['dribble', Math.floor(S.time * 10) % 6];
  if (S.duel && S.ph === 'kick') return ['control', Math.floor(S.time * 7) % 6];
  return null;
}
function drawKspr(dt) {
  const cv = $('#kspr'), a = kaitoAnim(dt), im = a && KIMG[a[0]], on = !!(im && im.complete && im.naturalWidth); if (on !== KSPR.on) { KSPR.on = on; cv.hidden = !on; } if (!on) return;
  const [cols, rows, oy, sh] = KGRID[a[0]], fw = im.naturalWidth / cols, fh = im.naturalHeight / rows, col = a[1] % cols, row = Math.floor(a[1] / cols) % rows, x = cv.getContext('2d'), shh = fh * sh, sc = Math.min(cv.width / fw, cv.height / shh), dw = fw * sc, dh = shh * sc;
  x.clearRect(0, 0, cv.width, cv.height); x.drawImage(im, col * fw, row * fh + fh * oy, fw, shh, (cv.width - dw) / 2, cv.height - dh, dw, dh);
}
function hideBanner() { $('#banner').hidden = true; $('#cut').hidden = true; }
function banner(p, title, sub, kind) {
  const b = $('#banner'), ct = $('#cut'), art = CUT[p.d.id + ':' + kind]; if (art) { ct.src = art; ct.classList.toggle('sm', /kaito-(ange|demon|ultime|tir-duel|retourne)/.test(art)); ct.hidden = false; ct.classList.remove('in'); void ct.offsetWidth; ct.classList.add('in'); } else ct.hidden = true;
  b.hidden = false; b.className = p.team ? 'opp' : ''; $('#bnI').src = PORT[p.d.id] || ''; $('#bnT').textContent = title; $('#bnS').textContent = sub; b.style.setProperty('--ec', EL[p.d.el].c); void b.offsetWidth; b.classList.add('in');
}
function big(t, s, team) { const b = $('#big'); b.hidden = false; b.className = team === 1 ? 'opp' : team === 0 ? 'me' : ''; $('#bigT').textContent = t; $('#bigS').textContent = s || ''; void b.offsetWidth; b.classList.add('in'); clearTimeout(big.h); big.h = setTimeout(() => b.hidden = true, 2400); }
const COMM = { save: ['Quel arrêt du gardien !', 'Le gardien sort le grand jeu !', 'Il a tout vu venir !'], block: ['Superbe intervention de la défense !', 'Le tir est contré !'], steal: ['Interception parfaite !', 'Il a lu le jeu !', 'Le ballon change de camp !'], pass: ['Belle passe, le jeu s’accélère !', 'Quelle vision du jeu !'], half: ['C’est la mi-temps, on souffle un peu.'], end: ['Coup de sifflet final !'], gold: ['Égalité ! Le prochain but décide de tout.'], goldEnd: ['BUT EN OR ! Le match est fini !'], goalA: ['Foudre FC fait trembler les filets !', 'Le stade explose !'], goalB: ['Le Clan frappe… il faut réagir !'], tens: ['Énergie au max : technique prête !'], zero: ['Kaito Zéro : « Tu me regardes comme dans un miroir. »'], spirit: ['Un Esprit s’éveille sur la pelouse !'], ultime: ['Kaito s’éveille : Forme Ultime Ange-Démon !'], out: ['Le ballon sort, remise en jeu.'], foul: ['Faute ! Coup franc.', 'L’arbitre siffle une faute par derrière.'], red: ['Deuxième jaune : carton rouge !'], ult: ['Maintiens Technique : ultime prête !'], combo: ['Coéquipier proche : maintiens Technique pour le combo !'] };
let commT = 0;
function comment(k, force) { if (!S.user || (!force && commT > 0)) return; const L = COMM[k], el = $('#comm'); el.textContent = L[(Math.random() * L.length) | 0]; el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); commT = 2.6; }

/* ============ actions ============ */
function release(vx, vy, vz, by) { ball.off = null; ball.air = false; ball.curve = 0; ball.owner = null; ball.vx = vx; ball.vy = vy; ball.vz = vz; ball.noP = by; ball.noT = .35; ball.last = by; ball.y = Math.max(ball.y, .4); by.kick = .3; }
function bestPass(p, dx, dz) {
  let b = null, bs = -.25; for (const m of P) { if (m.team !== p.team || m === p || m.gk || m.stun > 0) continue; const ex = m.x - p.x, ez = m.z - p.z, d = hyp(ex, ez); if (d < 2.5) continue; let s = (ex * dx + ez * dz) / d - Math.abs(d - 12) * .03;
    for (const o of P) { if (o.team === p.team) continue; const t = clamp(((o.x - p.x) * ex + (o.z - p.z) * ez) / (d * d), 0, 1); if (hyp(p.x + ex * t - o.x, p.z + ez * t - o.z) < 1.6) s -= .55; } if (s > bs) { bs = s; b = m; } } return b;
}
function doPass(p, m) {
  const d = dist(p, m), sp = clamp(11 + d * .75, 14, 25), t = d / sp, tx = m.x + m.vx * t * .8, tz = m.z + m.vz * t * .8, ex = tx - p.x, ez = tz - p.z, l = hyp(ex, ez) || 1, lob = d > 17 || p.gk;
  release(ex / l * sp * (lob ? .8 : 1), lob ? 7 * Math.sqrt(th.grav) + d * .12 : 1.6, ez / l * sp * (lob ? .8 : 1), p); ball.passTo = m; ball.shot = null; ball.off = S.offside && isOff(p, m) ? m : null; ball.air = lob; p.fx = ex / l; p.fz = ez / l; sfx.pass(); if (S.user && p.team === 0 && !m.gk) { if (p === ctrl) S.stats.pass++; ctrl = m; }
}
function doShoot(p, ch, aim, curve, perf) {
  const d = p.team ? -1 : 1, gx = d * FL, dg = hyp(gx - p.x, p.z), err = (1.4 + dg * .11) * (1.25 - p.st.shot * .06) * (.5 + ch * .5) * (perf ? .3 : 1); const tz = clamp(aim, -GW * .92, GW * .92) + RS() * err, cv = curve === undefined ? RS() * 7 : curve, ex = gx - p.x, ez = tz - p.z - cv * Math.pow(hyp(gx - p.x, tz - p.z) / 32, 2) / 2, l = hyp(ex, ez) || 1, sp = 22 + 12 * ch + p.st.shot * .5 + (p.avT > S.time ? 4 : 0) + (perf ? 5 : 0);
  release(ex / l * sp, (1.5 + ch * 5.5 * R(.5, 1)) * Math.sqrt(th.grav), ez / l * sp, p); ball.shot = { team: p.team, by: p, j: false, perf: !!perf }; ball.curve = cv; if (perf) perfFx(p); ball.passTo = null; p.fx = ex / l; p.fz = ez / l; sfx.kick(); burst(ball.x, .5, ball.z, 10, 5, [1, 1, .8], { life: .3, size: .25 }); gain(p.team, 4); S.stats.sh[p.team]++; if (S.user && p.team === 0) S.stats.shots++;
}
/* --- duels : automatiques entre IA, à commande (gauche / technique / droite) pour le joueur --- */
function duelPower(df, car, dash) { let pw = .5 + (df.st.def - car.st.dri) * .035 + (elemMul(df.d.el, car.d.el) - 1) * .7 + (dash ? .22 : 0) - (car.dashT > 0 ? .32 : 0) + (df.form === 'demon' || df.form === 'ultime' ? .18 : 0) - (car.form === 'ange' ? .1 : 0) + (df.avT > S.time ? .2 : 0) - (car.avT > S.time ? .2 : 0); if (df.team === 1) pw += DIFFS[S.diff].tk; if (sty(1) === 'physique') pw += df.team === 1 ? .06 : car.team === 1 ? -.06 : 0; else if (S.user && df !== ctrl) pw -= .08; return clamp(pw, .08, .92); }
function duel(df, car, dash) {
  if (car.immT > S.time) return; // porteur intouchable après un dribble réussi
  if (car.gk || S.cine || DU) return; df.tack = .8;
  if (manual() && !U2.on && S.ph === 'live' && (df === ctrl || car === ctrl)) return openDuel(df, car, dash);
  duelApply(df, car, Math.random() < duelPower(df, car, dash));
}
/* faute : tacle gagné par derrière, coup franc pour l'équipe du porteur, carton jaune de temps en temps (deux = expulsion) */
function foul(df, car) {
  sfx.whistle(1); df.stun = .6; const yel = Math.random() < .3; if (yel) df.yc = (df.yc || 0) + 1; const red = df.yc >= 2;
  if (S.user) { pop(df.x, 4, df.z, red ? 'Carton rouge !' : yel ? 'Carton jaune !' : 'Faute !', red ? '#ff4a4a' : yel ? '#ffd23a' : '#fff'); comment(red ? 'red' : 'foul', 1); if (red) big('Expulsé', df.d.n, df.team); }
  if (red) { df.bench = true; df.x = -FL + 2; df.z = df.team ? -FW + 1 : FW - 1; if (ctrl === df) ctrl = P.find(p => p.team === 0 && !p.gk && !p.bench) || ctrl; }
  const x = clamp(car.x, -FL + 1.5, FL - 1.5), z = clamp(car.z, -FW + 1, FW - 1); restart(car.team, 'Coup franc', x, z); const k = ball.owner; if (k) { k.fk = true; k.think = 1.5; }
  const d = car.team ? -1 : 1, gx = d * FL, dg = hyp(gx - x, z); if (dg < 28 && dg > 6) { // mur de trois défenseurs face au tireur
    const ux = (gx - x) / dg, uz = -z / dg, wall = P.filter(p => p.team !== car.team && !p.gk && !p.bench).sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z)).slice(0, 3);
    wall.forEach((p, i) => Object.assign(p, { x: x + ux * 4.6 - uz * (i - 1) * .95, z: z + uz * 4.6 + ux * (i - 1) * .95, fx: -ux, fz: -uz, vx: 0, vz: 0 }, { tx: x + ux * 4.6 - uz * (i - 1) * .95, tz: z + uz * 4.6 + ux * (i - 1) * .95 })); }
}
function duelApply(df, car, win) {
  if (win && S.ph === 'live' && !S.duel && !car.gk) { const bx = df.x - car.x, bz = df.z - car.z, l = hyp(bx, bz) || 1; if ((car.fx * bx + car.fz * bz) / l < -.35 && Math.random() < .4) return foul(df, car); }
  const c = hex(EL[(win ? df : car).d.el].c); burst((df.x + car.x) / 2, 1.2, (df.z + car.z) / 2, 18, 7, c, { life: .4, size: .3 }); sfx.duel(); S.shake = Math.max(S.shake, .25);
  if (win) { zoneAdd(df.team, 25); zoneLose(car.team); car.stun = .85; const ex = df.x - car.x, ez = df.z - car.z, l = hyp(ex, ez) || 1; if (ball.owner === car) { release(ex / l * 5, 2, ez / l * 5, car); car.kick = 0; ball.noT = .9; ball.passTo = df; ball.shot = null; } gain(df.team, 12); df.dw = (df.dw || 0) + 1; if (S.user && df.team === 0) sfx.shout(230, 'o'); if (S.user && df.team === 0) { S.stats.duels++; pop(df.x, 3.4, df.z, 'Ballon gagné !', '#ffd23a'); haptic(30); } comment('steal'); }
  else { car.spinT = .45; zoneAdd(car.team, 25); zoneLose(df.team); dribbleWave(car); df.stun = 1.5; df.tack = 1.5; df.outT = S.time + 1.5; pop(df.x, 3.6, df.z, 'Dribblé !', '#c9cfe4'); gain(car.team, 8); car.dw = (car.dw || 0) + 1; if (car.dashT > 0 || car.d.id === 'kaito') { ball.hop = .55; if (S.user) pop(car.x, 4.2, car.z, 'Sombrero !', car.team ? '#c8a8ff' : '#ffd23a'); } }
}
/* onde de choc du dribble : étourdit les adversaires à moins de 6 m et rend le porteur intouchable 1,45 s */
function dribbleWave(car) {
  const c = hex(EL[car.d.el].c), R0 = 4.5; car.immT = S.time + 1.45; let n = 0;
  for (const p of P) { if (p.team === car.team || p.gk || p.bench) continue; const dx = p.x - car.x, dz = p.z - car.z, d = hyp(dx, dz); if (d > R0) continue;
    p.stun = Math.max(p.stun, .8); p.outT = S.time + .8; p.tack = .8; const k = (R0 - d) / R0 * 9 + 2, l = d || 1; p.vx = dx / l * k; p.vz = dz / l * k; p.vy = 4; n++;
    burst(p.x, 1.4, p.z, 10, 5, c, { life: .4, size: .3 }); }
  for (let i = 0; i < 3; i++) rings.push({ x: car.x, z: car.z, r: .6 + i * .5, v: 16 + i * 4, l: .6, m: .6, c: i % 2 ? [1, 1, 1] : c });
  burst(car.x, 1, car.z, 36, 10, [c, [1, 1, 1]], { life: .5, size: .4 }); sfx.boom(); S.shake = Math.max(S.shake, .5);
  if (S.user) pop(car.x, 4.6, car.z, n ? 'Onde de choc ×' + n : 'Onde de choc', car.team ? '#c8a8ff' : '#7ae0ff');
}
function duelResolve(df, car, a, d) { const sd = (df.st.def - car.st.dri) * .03 + (elemMul(df.d.el, car.d.el) - 1) * .6 + (df.avT > S.time ? .15 : 0) - (car.avT > S.time ? .15 : 0); if (a === 'T' && d !== 'T') return Math.random() < clamp(.22 + sd, .08, .45); if (d === 'T' && a !== 'T') return Math.random() < clamp(.78 + sd, .55, .92); if (a === 'T' && d === 'T') return Math.random() < clamp(.5 + sd, .15, .85); return a === d ? Math.random() < .85 : Math.random() < .15; }
function openDuel(df, car, dash) {
  const att = car.team === 0, me = att ? car : df, foe = att ? df : car, canT = S.en[0] >= 50, k = elemMul(me.d.el, foe.d.el), box = $('#duel');
  const pl = (p, r) => `<div class="du-p${r ? ' r' : ''}"><img alt="" src="${PORT[p.d.id] || ''}"><span><b>${p.d.n}</b><small>${EL[p.d.el].g} ${EL[p.d.el].n}</small></span></div>`;
  box.innerHTML = `<div class="du-top">${pl(car, 0)}<div class="du-vs">VS</div>${pl(df, 1)}</div><div class="du-q">${att ? 'Dribble : de quel côté passes-tu ?' : 'Tacle : de quel côté vas-tu ?'}</div>
  <div class="du-el ${k > 1 ? 'up' : k < 1 ? 'dn' : ''}">${k > 1 ? '▲ Avantage élémentaire' : k < 1 ? '▼ Désavantage élémentaire' : 'Éléments neutres'}</div>
  <div class="du-b"><button data-c="L">◀ Gauche</button><button class="t" data-c="T" ${canT ? '' : 'disabled'}>${att ? DRIB_T[me.d.el] : DEF_T[me.d.el]}<small>${canT ? 'énergie −50' : 'énergie insuffisante'}</small></button><button data-c="R">Droite ▶</button></div><div class="du-r"></div><div class="du-t"><i></i></div>`;
  box.className = ''; box.hidden = false; box.querySelectorAll('button').forEach(b => b.onclick = () => duelPick(b.dataset.c)); DU = { df, car, att, t: 3.5, done: false, canT }; S.slow = 0; sfx.duel();
}
function duelPick(c) {
  if (!DU || DU.done) return; if (c === 'T' && !DU.canT) return; DU.done = true; const { df, car, att } = DU, foe = att ? df : car, oc = S.en[foe.team] >= 50 && Math.random() < .35 ? 'T' : Math.random() < .5 ? 'L' : 'R', a = att ? c : oc, d = att ? oc : c;
  if (a === 'T') S.en[car.team] -= 50; if (d === 'T') S.en[df.team] -= 50; const defWins = duelResolve(df, car, a, d), myWin = att ? !defWins : defWins, side = x => x === 'L' ? 'à gauche' : x === 'R' ? 'à droite' : 'en technique';
  if (a === 'T') banner(car, DRIB_T[car.d.el], car.d.n + ' · dribble', 'shot'); else if (d === 'T') banner(df, DEF_T[df.d.el], df.d.n + ' · défense', 'def');
  const box = $('#duel'), r = box.querySelector('.du-r'); box.classList.add('res', myWin ? 'win' : 'lose'); r.textContent = (att ? `Tu passes ${side(a)}, il tacle ${side(d)}. ` : `Tu tacles ${side(d)}, il passe ${side(a)}. `) + (myWin ? (att ? 'Dribble réussi !' : 'Ballon récupéré !') : (att ? 'Ballon perdu…' : 'Il t’a eu…'));
  DU.res = defWins; DU.rt = a === 'T' || d === 'T' ? 1.15 : .8;
}
function closeDuel() { DU = null; const b = $('#duel'); if (b) b.hidden = true; }

/* --- techniques --- */
const COST = [100, 160, 200];
function comboMate(p) { let b = null, bd = 9; for (const m of P) { if (m.team !== p.team || m === p || m.gk || m.stun > 0) continue; const d = dist(m, p); if (d < bd) { bd = d; b = m; } } return b; }
function comboTech(p, m) { const T1 = p.d.tech2 || p.d.tech, T2m = m.d.tech2 || m.d.tech; return { n: COMBO_N[[p.d.el, m.d.el].sort().join('+')] || 'Frappe Jumelle', pow: T1.pow + 14, fx: T1.fx, fx2: T2m.fx, c: [T1.c[0], T2m.c[0], '#ffffff'] }; }
/* meilleure technique disponible : 2 = combinée, 1 = ultime, 0 = normale, -1 = énergie insuffisante */
function bestKind(p) { const e = S.en[p.team]; if (e >= 200 && comboMate(p)) return 2; if (e >= 160 && TK(p, 1)) return 1; return e >= 100 ? 0 : -1; }
function startTech(p, kind) {
  if (S.cine || DU || S.ph !== 'live') return; kind = kind || 0; let mate = null, T = TK(p, 0);
  if (kind === 2) { mate = comboMate(p); if (mate) T = comboTech(p, mate); else kind = 1; } if (kind === 1) { const t2 = TK(p, 1); if (t2) T = t2; else kind = 0; } if (S.en[p.team] < COST[kind]) return;
  S.en[p.team] -= COST[kind]; S.cine = { p, T, car: mate, lvl: kind, t: 0, dur: [1.9, 2.3, 2.5][kind], kind: 'shot', sd: Math.random() < .5 ? -1 : 1 }; if (p.d.id === 'zero') comment('zero', 1); p.chg = 1;
  if (mate) { mate.chg = 1; const ex = p.x - mate.x, ez = p.z - mate.z, l = hyp(ex, ez) || 1; mate.fx = ex / l; mate.fz = ez / l; mate.vx = mate.vz = 0; }
  banner(p, T.n, kind === 2 ? p.d.n + ' + ' + mate.d.n + ' · technique combinée' : kind === 1 ? p.d.n + ' · technique ultime' : p.d.n + ' · ' + EL[p.d.el].g + ' ' + EL[p.d.el].n, p.d.id === 'kaito' ? (p.form === 'ange' || p.form === 'demon' ? p.form : p.form === 'dual' && !kind ? 'duel' : p.form === 'ultime' ? (kind ? 'retourne' : 'dragon') : 'shot') : 'shot'); sfx.charge(); if (kind) sfx.spirit(); if (S.user && p.team === 0) S.stats.tech++;
}
function startDef(p, car) { if (S.cine || DU || S.ph !== 'live') return; S.en[p.team] -= 60; if (p.form !== 'ultime') setForm(p, 'demon', 14); S.cine = { p, t: 0, dur: 1.1, kind: 'def', car, sd: Math.random() < .5 ? -1 : 1 }; p.chg = 1; banner(p, p.d.def || DEF_T[p.d.el], p.d.n + ' · défense', 'def'); sfx.charge(); }
/* éclat propre à chaque famille de technique au moment de la frappe */
function techBurst(fx, x, y, z, c, d) {
  if (fx === 'bolt' || fx === 'dual') { for (let i = 0; i < (fx === 'dual' ? 3 : 5); i++) bolt(x + RS() * 5, 34, z + RS() * 5, x, y, z, c[i % 2], .42); sfx.thunder(); flash('#fff', .6); }
  if (fx === 'flame') { for (let i = 0; i < 70; i++) { const a = R(TAU), r = R(2.4); spark(x + Math.cos(a) * r, R(.3), z + Math.sin(a) * r, RS(), R(6, 16), RS(), R(.5, 1.1), R(.5, .9), c[i % c.length], { gs: -.6 }); } flash(EL.feu.c, .35); }
  if (fx === 'spiral') { for (let i = 0; i < 3; i++) rings.push({ x, z, r: .6 + i * .5, v: 12 + i * 5, l: .7, m: .7, c: c[i % c.length] }); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU * 3, r = .5 + i * .05; spark(x + Math.cos(a) * r, y + i * .05 - 1, z + Math.sin(a) * r, -Math.sin(a) * 9, 2, Math.cos(a) * 9, .7, .45, c[i % c.length], { dr: 1.5 }); } }
  if (fx === 'rock') { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; props.push({ x: x + Math.cos(a) * 2.6, z: z + Math.sin(a) * 2.6, h: R(2, 4.2), w: R(1, 1.7), t: 0, l: 1.3, c: c[i % 2], m: 'cone' }); } burst(x, .4, z, 50, 9, [.6, .5, .4], { life: .8, size: .5, solid: true, g: 12, up: 5 }); S.shake = 1; }
  if (fx === 'dragon') { burst(x, y, z, 70, 12, [c[0], [1, 1, 1]], { life: .8, size: .5 }); for (let i = 0; i < 3; i++) rings.push({ x, z, r: .6 + i, v: 15, l: .7, m: .7, c: c[i % 2] }); sfx.thunder(); flash('#fff', .5); S.shake = 1.1; }
  if (fx === 'ice') { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; props.push({ x: x + Math.cos(a) * 2.8, z: z + Math.sin(a) * 2.8, h: R(1.6, 3.6), w: R(.6, 1), t: 0, l: 1.4, c: [.75, .92, 1], e: .7, m: 'cone' }); } burst(x, y, z, 70, 10, [[1, 1, 1], c[0]], { life: .8, size: .4 }); flash('#bfe8ff', .4); }
  if (fx === 'beam') { for (let i = 0; i < 46; i++) spark(x + d * i * .85, y + RS() * .15, z + RS() * .15, d * 4, 0, 0, .3 + i * .008, 1.15 - i * .012, c[i % 2], { gs: -1.6 }); for (let i = 0; i < 3; i++) rings.push({ x: x + d * i * 2, z, r: .4, v: 9, l: .5, m: .5, c: c[0] }); sfx.thunder(); flash('#fff', .65); }
  if (fx === 'meteor') { for (let i = 0; i < 46; i++) spark(x - d * i * .12, y + i * .5, z + RS() * .5, RS(), -R(4, 9), RS(), R(.4, .8), R(.6, 1), c[i % c.length], { gs: -.7 }); burst(x, .4, z, 40, 9, [.25, .18, .16], { life: .9, size: .6, solid: true, up: 4, g: 6 }); flash(EL.feu.c, .4); S.shake = 1.1; }
  if (fx === 'shadow') { burst(x, y, z, 60, 8, [.12, .05, .2], { life: .9, size: .7, solid: true, dr: 1.5 }); for (let i = 0; i < 3; i++) rings.push({ x, z, r: .6 + i * .8, v: 13, l: .7, m: .7, c: c[0] }); burst(x, y, z, 36, 12, c[0], { life: .5, size: .35 }); flash('#3a1a6a', .5); }
  if (fx === 'dual') { for (let i = 0; i < 80; i++) { const s = i % 2 ? 1 : -1; spark(x, y, z, d * R(-3, 3), R(-2, 9), s * R(2, 13), R(.5, 1.1), R(.35, .7), s > 0 ? [1, .85, .4] : [.65, .25, 1], { dr: 1.2 }); } flash('#fff', .7); }
}
function launchSup(p, T, lvl, mate) {
  T = T || p.d.tech; const d = p.team ? -1 : 1, gk = gkOf(1 - p.team); const aim = (manual() && p.team === 0 && Math.abs(joy.z) > .3) ? joy.z * GW * .8 : (gk.z > 0 ? -1 : 1) * GW * R(.3, .75), sx = p.x + d * 1.2, sy = p.y * SC + 1.4, ex = d * FL - sx, ez = aim - p.z, l = hyp(ex, ez), dg = hyp(d * FL - p.x, p.z);
  Object.assign(ball, { owner: null, x: sx, y: sy, z: p.z, vx: ex / l * 34, vz: ez / l * 34, vy: 0, noP: p, noT: 1, last: p, passTo: null, shot: { team: p.team, by: p, j: true } });
  ball.sup = { pow: (T.pow + p.st.shot * 2.2 + (p.form === 'ange' ? 6 : p.form === 'ultime' ? 10 : 0) + (p.avT > S.time ? 10 : 0) + (mate ? mate.st.shot * 1.2 : 0)) * elemMul(p.d.el, gk.d.el) - Math.max(0, dg - 21) * 1.4, team: p.team, by: p, fx: T.fx, fx2: T.fx2, lvl: lvl || 0, c: T.c.map(hex), d, done: false, hit: new Set(), bt: 0 }; if (T.fx === 'meteor' || T.fx2 === 'meteor') ball.y = sy + 8;
  p.kick = .4; p.chg = 0; p.fx = d; p.fz = 0; if (S.user) sfx.shout(p.d.id === 'kaito' ? 250 : 190 + (p.i % 5) * 22, 'a'); if (p.d.id === 'kaito' && S.user) S.kspT = .75; if (p.form !== 'ultime') setForm(p, 'ange', 14); S.stats.sh[p.team]++; sfx.boom(); impact(); S.shake = .8; haptic(60); burst(sx, sy, p.z, 50, 13, ball.sup.c, { life: .6, size: .5 }); rings.push({ x: p.x, z: p.z, r: 1, v: 18, l: .6, m: .6, c: ball.sup.c[0] }); techBurst(T.fx, sx, sy, p.z, ball.sup.c, d); if (T.fx2 && T.fx2 !== T.fx) techBurst(T.fx2, sx, sy, p.z, [ball.sup.c[1], ball.sup.c[0]], d);
  if (T.fx === 'dragon' || T.fx2 === 'dragon') ball.sup.drag = GX.spawnFx('dragon', { x: sx, y: sy + 1, z: p.z, ang: d > 0 ? 0 : Math.PI, c1: T.c[0], c2: T.c[1], life: 4, scale: .9 });
  if (lvl) { for (let i = 0; i < 3; i++) rings.push({ x: p.x, z: p.z, r: 1 + i * 1.2, v: 20 + i * 4, l: .8, m: .8, c: ball.sup.c[i % 2] }); S.shake = 1.2; flash('#fff', .5); } if (mate) { mate.kick = .4; burst(mate.x, 1.6, mate.z, 40, 10, ball.sup.c[1], { life: .6, size: .45 }); }
}
function pickSave(gk) {
  gk.cd = gk.cd || {}; const L = (GKSV[gk.d.id] || []).map(k => Object.assign({ k }, SAVE_T[k]));
  if (gk.d.tech) L.push({ k: 'own', n: gk.d.tech.n, cost: 50, pow: 22, cd: 12, fx: gk.d.tech.fx === 'wall' ? 'wall' : 'hand', c: gk.d.tech.c });
  return L.filter(o => S.en[gk.team] >= o.cost && (gk.cd[o.k] || 0) <= S.time).sort((a, b) => b.pow - a.pow)[0] || null;
}
function resolveSup() {
  const s = ball.sup, gk = gkOf(1 - s.team); s.done = true; let gp = gk.st.gk + 47 + R(14) + (gk.team === 1 ? DIFFS[S.diff].sv * 40 : 0) - (S.duel ? 4 : 0); const sv = gk.stun <= 0 ? pickSave(gk) : null;
  if (sv) { gp += sv.pow; S.en[gk.team] -= sv.cost; gk.cd[sv.k] = S.time + sv.cd; }
  s.margin = s.pow - gp; s.win = s.margin > 0; s.dev = Math.abs(s.margin) < 7;
  gk.x = clamp(gk.x, -FL + 1, FL - 1); gk.z = clamp(ball.z, -GW + .6, GW - .6);
  if (sv) { const dd = gk.team ? -1 : 1, ang = dd > 0 ? 0 : Math.PI, at = { hand: [1.9, 2.6, ball.z], shield: [1.5, 2.2, gk.z], dragon: [-2.2, 3.6, gk.z], eclipse: [1.6, 2.3, gk.z] }[sv.fx];
    S.cine = { p: gk, t: 0, dur: 1.1, kind: 'save', sd: Math.random() < .5 ? -1 : 1, T: { c: sv.c } }; banner(gk, sv.n, gk.d.n + ' · arrêt spécial · −' + sv.cost + ' énergie', 'def'); sfx.charge();
    if (sv.fx === 'wall') for (let i = -2; i <= 2; i++) props.push({ x: gk.x + dd * 1.6, z: gk.z + i * 1.5, h: 4.2, w: .45, d: 1.42, t: 0, l: 2, c: hex(sv.c[0]), e: .7, m: 'box' });
    else s.svFx = GX.spawnFx(sv.fx, { x: gk.x + dd * at[0], y: at[1], z: at[2], ang, c1: sv.c[0], c2: sv.c[1], life: 2.2, scale: sv.fx === 'dragon' ? 1.1 : 1 });
  } else endSave();
}
function endSave() {
  const s = ball.sup; if (!s) return; const gk = gkOf(1 - s.team), c = s.c; if (s.drag) s.drag.end(); if (s.svFx) s.svFx.end();
  if (s.win) { gk.stun = 1.4; gk.vy = 8; gk.vx = s.d * 7; ball.sup = null; ball.vx = s.d * 30; ball.vy = 2; ball.noP = gk; ball.noT = 2; burst(gk.x, 1.5, gk.z, 60, 14, c, { life: .7, size: .5 }); sfx.boom(); S.shake = 1; flash('#fff', .45); }
  else if (s.dev) { ball.sup = null; ball.shot = null; ball.last = gk; ball.vx = s.d * 6; ball.vz = (ball.z >= 0 ? 1 : -1) * 16; ball.vy = 9; ball.noP = gk; ball.noT = .8; burst(gk.x, 2, gk.z, 40, 10, [1, 1, 1], { life: .5, size: .4 }); sfx.save(); pop(gk.x, 4, gk.z, 'Dévié !', gk.team ? '#c8a8ff' : '#ffd23a'); S.stats.sv[gk.team]++; gk.saves = (gk.saves || 0) + 1; gain(gk.team, 6); S.shake = .6; }
  else { ball.sup = null; ball.owner = gk; gk.hold = 1.3; ball.shot = null; burst(gk.x, 1.6, gk.z, 40, 10, [1, 1, 1], { life: .5, size: .4 }); sfx.save(); pop(gk.x, 4, gk.z, 'Arrêt !', gk.team ? '#c8a8ff' : '#ffd23a'); comment('save', 1); gain(gk.team, 10); S.stats.sv[gk.team]++; gk.saves = (gk.saves || 0) + 1; S.shake = .4; }
}
/* --- esprit : invocation de 15 s qui renforce vitesse, tir et duels --- */
function awaken(p) { const t = p.team; if (S.av[t] < 100 || S.cine || DU || S.ph !== 'live') return; S.av[t] = 0; S.cine = { p, t: 0, dur: 1.8, kind: 'trans', sd: Math.random() < .5 ? -1 : 1 }; p.chg = 1; banner(p, 'Forme Ultime', 'Kaito · Ange et Démon · 22 s', 'ult'); const o = $('#spirit'); $('#spI').src = 'img/esprit-ange-demon.jpg'; $('#spT').textContent = 'Esprit Ange-Démon'; $('#spS').textContent = 'Sa puissance est totale'; o.style.setProperty('--ec', '#ffd65a'); o.className = ''; o.hidden = false; void o.offsetWidth; o.classList.add('in'); clearTimeout(spiritUse.h); spiritUse.h = setTimeout(() => o.hidden = true, 1900); sfx.spirit(); sfx.charge(); comment('ultime', 1); }
function spiritUse(p) {
  if (p.d.id === 'kaito' && p.rigs.ultime && p.form !== 'ultime') return awaken(p);
  const t = p.team; if (S.av[t] < 100 || p.avT > S.time) return; S.av[t] = 0; p.avT = S.time + 15; const k = SPIRIT_ID[p.d.id] || p.d.el, c = hex(EL[p.d.el].c);
  burst(p.x, 2, p.z, 70, 11, [c, [1, 1, 1]], { life: .9, size: .55 }); for (let i = 0; i < 3; i++) rings.push({ x: p.x, z: p.z, r: .5 + i, v: 14, l: .9, m: .9, c }); sfx.spirit(); S.shake = .5;
  if (S.user) { const o = $('#spirit'); $('#spI').src = p.d.id === 'kaito' ? 'img/esprit-ange-demon.jpg' : (SPIRIT[k] || SPIRIT.foudre); $('#spT').textContent = p.d.id === 'kaito' ? 'Seigneur de la Foudre' : AVN[k]; $('#spS').textContent = p.d.n + ' · Esprit · 15 s'; o.style.setProperty('--ec', EL[p.d.el].c); o.className = p.team ? 'opp' : ''; o.hidden = false; void o.offsetWidth; o.classList.add('in'); clearTimeout(spiritUse.h); spiritUse.h = setTimeout(() => o.hidden = true, 1900); comment('spirit', 1); S.slow = .9; }
}
function goal(team) {
  S.gTeam = team; S.rpGoal = REC.f.length; S.score[team]++; S.ph = 'goal'; S.t = 3.8; S.slow = 1.3; S.exc = 2; const sc = ball.last && ball.last.team === team ? ball.last : null; S.scorer = sc; if (sc) { sc.goals = (sc.goals || 0) + 1; const a = sc.assistFrom; if (a && a.team === team && a !== sc) a.assists = (a.assists || 0) + 1; } S.goalsLog.push({ p: sc, team, min: Math.min(90, Math.floor(Math.min(S.clock, HALF * 2) / (HALF * 2) * 90) + 1) + (S.golden ? '+' : '') + '′' }); for (const p of P) if (p.team === team) p.cele = 3.6; gain(1 - team, 25);
  sfx.goal(); noise(2.5, .5, 900); if (S.user) { sfx.shout(team ? 180 : 270, 'e'); setTimeout(() => sfx.shout(team ? 200 : 300, 'o'), 280); } for (let i = 0; i < 4; i++) bolt(ball.x + RS() * 2, 24, ball.z + RS() * 3, ball.x + RS(), .3, ball.z + RS() * 2, team ? [.7, .4, 1] : [1, .85, .3], .4); S.shake = .9; haptic(120); flash(team ? '#a06aff' : '#ffd23a', .4); const cols = team ? [[.62, .4, 1], [.9, .8, .4], [1, 1, 1]] : [[1, .82, .23], [.2, .45, 1], [1, 1, 1]];
  for (let i = 0; i < 150; i++) spark(ball.x + RS() * 4, 2 + R(6), ball.z + RS() * 8, RS() * 7, R(4, 12), RS() * 7, R(1.5, 3.2), R(.16, .28), cols[i % 3], { g: 9, solid: true, dr: .8 });
  big(S.golden ? 'BUT EN OR !' : team === 0 ? 'BUT !' : 'But du Clan…', sc ? sc.d.n : '', team); comment(S.golden ? 'goldEnd' : team ? 'goalB' : 'goalA', 1); hudScore();
}

/* ============ IA ============ */
const chaser = [null, null], chaser2 = [null, null];
function pickChasers() { for (let t = 0; t < 2; t++) { let b = null, b2 = null, bd = 1e9, bd2 = 1e9; const tx = ball.x + ball.vx * .25, tz = ball.z + ball.vz * .25; for (const p of P) { if (p.team !== t || p.gk || p.bench || p.stun > 0 || (manual() && p === ctrl) || (U2.on && p === U2.c)) continue; const d = hyp(p.x - tx, p.z - tz) - (ball.passTo === p ? 6 : 0); if (d < bd) { b2 = b; bd2 = bd; bd = d; b = p; } else if (d < bd2) { bd2 = d; b2 = p; } } chaser[t] = b; chaser2[t] = b2; } }
/* marquage : chaque défenseur prend l'attaquant libre le plus proche dans sa moitié */
function markTarget(p, d) {
  let best = null, bd = 12; for (const o of P) { if (o.team === p.team || o.gk || o.bench || o === ball.owner || o.x * d > 8) continue; if (o._mkBy && o._mkBy !== p && S.time - o._mkT < .25) continue; const dd = dist(o, p); if (dd < bd) { bd = dd; best = o; } }
  if (best) { best._mkBy = p; best._mkT = S.time; } return best;
}
function ai(p, dt) {
  if (p.bench) { p.tx = p.x; p.tz = p.z; return; }
  const d = p.team ? -1 : 1, own = ball.owner; p.rush = false; if (p.gk) return gkAI(p, dt, d); if (own === p) return carrierAI(p, dt, d);
  const att = own && own.team === p.team, def = own && own.team !== p.team, f = p.home; let hx = f[0] * d + ball.x * .5 + (att ? 7 : def ? -4 : 0) * d, hz = f[1] * d + (ball.z - f[1] * d) * .28;
  if (att && p.line === 3) { hx = Math.max(hx * d, (own.x * d) + 4) * d; hz += Math.sin(S.time * .7 + p.i) * 2.5; } if (att && p.line === 2) hz += Math.sin(S.time * .5 + p.i * 2) * 1.8;
  hx = clamp(hx, -FL + 3, FL - 3); hz = clamp(hz, -FW + 1.5, FW - 1.5); if (p.line === 1 && !att) hx = d > 0 ? Math.min(hx, ball.x + 2, -4) : Math.max(hx, ball.x - 2, 4);
  if (ball.passTo === p && !own) { p.tx = ball.x + ball.vx * .2; p.tz = ball.z + ball.vz * .2; return; }
  if (p === chaser[p.team]) {
    if (!own && !ball.sup) { const uc = manual() && p.team === 0 && ctrl ? dist(ctrl, ball) : 99; if (uc > dist(p, ball) - 1 || ball.passTo !== ctrl) { p.tx = ball.x + ball.vx * .3; p.tz = ball.z + ball.vz * .3; return; } }
    else if (def && !own.gk) { p.tx = own.x + own.vx * .25; p.tz = own.z + own.vz * .25; const dd = dist(p, own); if (dd < 1.5 && p.tack <= 0 && p.stun <= 0) duel(p, own, false); else if (((p.team === 1 && !U2.on) || !manual()) && p.stun <= 0 && dd < 5.5 && S.en[p.team] >= 170 && Math.random() < dt * .5) startDef(p, own); return; }
  }
  if (def && p.line <= 2 && !own.gk) { const dd = dist(p, own); if (dd < (p.line === 2 ? 5.5 : 8.5) && own.x * d < 6) { p.tx = own.x - d * 1.2; p.tz = own.z; if (dd < 1.5 && p.tack <= 0 && p.stun <= 0) duel(p, own, false); return; } }
  if (def && !own.gk) { const pr = [6, 8, 11][p.team ? S.diff : 1] + (sty(p.team) === 'pressing' ? 4 : 0), dd = dist(p, own); if (p === chaser2[p.team] && dd < pr && own.x * d < 14) { p.tx = own.x + own.vx * .3 - d * .8; p.tz = own.z + own.vz * .3; if (dd < 1.5 && p.tack <= 0 && p.stun <= 0) duel(p, own, false); return; } }
  if (def && p.line <= 2) { const m = markTarget(p, d); if (m) { const gx = -d * FL, ux = gx - m.x, uz = -m.z, l = hyp(ux, uz) || 1; p.tx = m.x + ux / l * 1.7; p.tz = m.z + uz / l * 1.7; return; } }
  p.tx = hx; p.tz = hz;
}
function carrierAI(p, dt, d) {
  const gx = d * FL; let ex = gx - p.x, ez = -p.z * .6, l = hyp(ex, ez) || 1; ex /= l; ez /= l; let thr = null, td = 99; for (const o of P) { if (o.team === p.team || o.gk || o.stun > 0) continue; const dd = dist(o, p); if (dd < td) { td = dd; thr = o; } }
  if (thr && td < 5) { const qx = -ez, qz = ex, sd = (qx * (p.x - thr.x) + qz * (p.z - thr.z)) > 0 ? 1 : -1, k = .95 * (1 - td / 5); ex += qx * sd * k; ez += qz * sd * k; l = hyp(ex, ez) || 1; ex /= l; ez /= l; }
  p.tx = p.x + ex * 4; p.tz = clamp(p.z + ez * 4, -FW + 1, FW - 1); p.think -= dt; if (p.think > 0) return; p.think = .3 + R(.2); const dg = hyp(gx - p.x, p.z), D = DIFFS[p.team ? S.diff : 1];
  if (p.fk) { p.fk = false; if (dg < 28) return doShoot(p, R(.65, 1), (gkOf(1 - p.team).z > 0 ? -1 : 1) * GW * R(.4, .85), RS() * 9); }
  if (dg < 30 && S.av[p.team] >= 100 && Math.random() < .4) spiritUse(p);
  if (dg < 25 && S.en[p.team] >= 100 && Math.random() < .3) return startTech(p, Math.random() < .6 ? bestKind(p) : 0);
  { const m = crossTarget(p); if (m && Math.random() < .6) return doCross(p, m); }
  if (dg < 24 && dg > 9 && Math.abs(gkOf(1 - p.team).x) < FL - 3 && Math.random() < .15) return doLob(p);
  if (dg < 11 + R(5) + (sty(p.team) === 'tir' ? 6 : 0) && Math.abs(p.z) < 13) return doShoot(p, R(.35, .95), (gkOf(1 - p.team).z > 0 ? -1 : 1) * GW * R(.2, .85));
  const sy = sty(p.team); if (td < 3.2 && Math.random() < D.ps + (sy === 'possession' ? .25 : 0) || Math.random() < (sy === 'possession' ? .14 : .06)) { const m = bestPass(p, ex, ez); if (m && (m.x - p.x) * d > -6) ((m.x - p.x) * d > 4 && m.x * d < FL - 10 && Math.random() < (sy === 'contre' ? .8 : .45) ? doThrough : doPass)(p, m); }
}
function gkAI(p, dt, d) {
  const gx = -d * (FL - 1.3);
  if (ball.owner === p) { p.tx = gx; p.tz = p.z; p.hold -= dt; if (p.hold <= 0) { const c = P.filter(m => m.team === p.team && !m.gk && m.stun <= 0).sort((a, b) => { const f = m => { let n = 99; for (const o of P) if (o.team !== p.team) n = Math.min(n, dist(o, m)); return n; }; return f(b) - f(a); }); doPass(p, c[0] || P[p.team * NP + MID()]); } return; }
  const bd = Math.max(1, hyp(ball.x - gx, ball.z)); let tz = clamp(ball.z * clamp(4.2 / bd, .14, .55), -GW + .6, GW - .6), tx = gx + d * clamp((26 - bd) * .05, 0, .9); const toward = ball.vx * -d;
  if (!ball.owner && toward > 9) { const t = (gx - ball.x) / ball.vx; if (t > 0 && t < 1.3) { tz = clamp(ball.z + ball.vz * t, -GW - .6, GW + .6); p.rush = true; if (t < .45 && Math.abs(tz - p.z) > .8 && p.diveT <= 0) { p.dive = tz > p.z ? 1 : -1; p.diveT = .7; p.vz = p.dive * (8 + p.st.gk * .12); } } }
  else if (!ball.owner && !ball.sup && hyp(ball.x - gx, ball.z) < 6 && hyp(ball.vx, ball.vz) < 9) { tx = ball.x; tz = ball.z; p.rush = true; }
  p.tx = tx; p.tz = tz;
}
/* ---------- tir parfait, lob et Zone ---------- */
function perfFx(p) { const c = hex(EL[p.d.el].c); pop(p.x, 4.2, p.z, 'Tir parfait !', '#ffe14a'); flash('#fff6c8', .18); S.shake = Math.max(S.shake, .4); for (let i = 0; i < 3; i++) rings.push({ x: p.x, z: p.z, r: .6 + i * .5, v: 14 + i * 5, l: .5, m: .5, c: i % 2 ? [1, 1, 1] : [1, .85, .3] }); burst(ball.x, ball.y, ball.z, 30, 9, [[1, .9, .4], c], { life: .45, size: .35 }); tone(1568, .18, 'square', .06, 2093); haptic(40); zoneAdd(p.team, 30); }
const lobOk = p => { const d = p.team ? -1 : 1, dx = (d * FL - p.x) * d, g = gkOf(1 - p.team); return dx > 6 && hyp(dx, p.z) < 30 && FL - Math.abs(g.x) > 3; };
function doLob(p) {
  const d = p.team ? -1 : 1, gk = gkOf(1 - p.team), gx = d * (FL + .6), tz = (gk.z > 0 ? -1 : 1) * GW * R(.25, .55), ex = gx - p.x, ez = tz - p.z, D = hyp(ex, ez) || 1, vh = clamp(D * .9, 12, 20), T = D / vh, g = 22 * th.grav, vy = (2.3 + g * T * T / 2) / T;
  release(ex / D * vh, vy, ez / D * vh, p); ball.shot = { team: p.team, by: p, j: false, lob: true }; ball.passTo = null; p.fx = ex / D; p.fz = ez / D; p.kick = .3; sfx.pass(); tone(520, .2, 'triangle', .08, 900);
  if (S.user) pop(p.x, 3.8, p.z, 'Lob !', p.team ? '#c8a8ff' : '#7ae0ff'); S.stats.sh[p.team]++; if (S.user && p.team === 0) S.stats.shots++;
}
function zoneAdd(t, n) {
  if (S.duel || S.tuto || !S.zone || S.zoneT[t] > 0) return; S.zone[t] = Math.min(100, S.zone[t] + n); if (S.zone[t] < 100) return;
  S.zone[t] = 0; S.zoneT[t] = 9; const c = t ? [.7, .4, 1] : [1, .85, .3];
  if (S.user) { big(t ? 'Zone Ombre' : 'Zone Éclair', (t ? oppName() : 'Foudre FC') + ' passe à la vitesse supérieure'); flash(t ? '#a06aff' : '#ffd23a', .3); sfx.spirit(); haptic(60); }
  for (const p of P) if (p.team === t && !p.bench) burst(p.x, 1, p.z, 14, 6, [c, [1, 1, 1]], { life: .5, size: .35 });
}
function zoneLose(t) { if (S.zone && S.zoneT[t] <= 0) S.zone[t] = Math.max(0, S.zone[t] - 35); }
/* ============ contrôle du joueur ============ */
/* charge du tir : étincelles qui montent, éclairs au-delà de 55 %, signal à pleine charge */
function chargeFx(p, dt, B = btn) {
  const c = hex(EL[p.d.el].c), k = B.charge;
  if (Math.random() < dt * (10 + k * 40)) { const a = R(TAU), r = 1.6 - k * .8; spark(p.x + Math.cos(a) * r, R(.1, .5), p.z + Math.sin(a) * r, -Math.cos(a) * 2, R(2, 5) * (.5 + k), -Math.sin(a) * 2, .45, .22 + k * .2, c, { gs: -.3 }); }
  if (k > .55 && Math.random() < dt * 8 * k) bolt(p.x + RS() * 1.2, 2.6 + k, p.z + RS() * 1.2, p.x + RS() * .6, .1, p.z + RS() * .6, c, .16 + k * .1);
  if (k >= .72 && !B.cue) { B.cue = true; pop(p.x, 3.6, p.z, 'Relâche !', '#ffe14a'); rings.push({ x: p.x, z: p.z, r: .5, v: 8, l: .35, m: .35, c: [1, .9, .4] }); tone(1320, .09, 'square', .05, 1760); } if (k < .72) B.cue = false;
  if (k >= .72 && k < .97 && Math.random() < dt * 30) spark(p.x + RS() * .9, .2, p.z + RS() * .9, 0, R(3, 6), 0, .35, .3, [1, .9, .35]);
  if (k >= 1 && !B.max) { B.max = true; rings.push({ x: p.x, z: p.z, r: .6, v: 10, l: .4, m: .4, c }); pop(p.x, 3.8, p.z, 'Charge max !', EL[p.d.el].c); tone(880, .12, 'square', .05, 1320); }
  if (k < 1) B.max = false;
}
/* éclair lointain pendant l'orage */
function skyBolt() { const a = R(TAU), d = R(90, 150), x = Math.cos(a) * d, z = Math.sin(a) * d; bolt(x, 85, z, x + RS() * 14, 0, z + RS() * 14, [.82, .88, 1], 2.6); flash('#cfe0ff', .2); setTimeout(() => { if (S.mode === 'play') sfx.thunder(); }, 300 + R(600)); }
function userCtl(p, dt) {
  const m = hyp(joy.x, joy.z); if (m > .15) { p.tx = p.x + joy.x * 4; p.tz = p.z + joy.z * 4; } else { p.tx = p.x; p.tz = p.z; }
  const own = ball.owner; passT = null; if (own === p) { const dx = m > .15 ? joy.x / m : p.fx, dz = m > .15 ? joy.z / m : p.fz; passT = bestPass(p, dx, dz); if (btn.shoot) { btn.charge = Math.min(1, btn.charge + dt * 1.25); chargeFx(p, dt); } }
  else if (own && own.team === 1 && !own.gk && dist(p, own) < 1.55 && p.tack <= 0 && p.stun <= 0) duel(p, own, p.dashT > 0);
}
const canAct = () => !S.auto && S.mode === 'play' && S.ph === 'live' && !S.cine && !DU && ctrl;
function actPass() { if (!canAct()) return; if (ball.owner === ctrl) { const cm = crossTarget(ctrl); if (cm && (!passT || passT === cm || Math.abs(passT.z) < 9)) doCross(ctrl, cm); else if (passT) (throughOk(ctrl, passT) ? doThrough : doPass)(ctrl, passT); } else { let b = null, bd = 1e9; for (const p of P) { if (p.team || p.gk || p === ctrl || p.stun > 0) continue; const d = dist(p, ball); if (d < bd) { bd = d; b = p; } } if (b) { ctrl = b; sfx.ui(); } } }
function actShootDown() { if (S.auto || S.mode !== 'play' || !ctrl || DU) return; if (ball.owner === ctrl) { btn.shoot = true; btn.charge = 0; } else actTackle(); }
function actTackle() { if (!canAct() || ctrl.stun > 0 || ctrl.tack > 0) return; ctrl.tack = .8; ctrl.vx += ctrl.fx * 8; ctrl.vz += ctrl.fz * 8; sfx.dash(); burst(ctrl.x, .3, ctrl.z, 10, 3, [.75, .85, .6], { life: .4, size: .3, solid: true }); const own = ball.owner; if (own && own.team === 1 && !own.gk && !(own.immT > S.time) && dist(ctrl, own) < 2.7) { ctrl.tack = 0; duel(ctrl, own, true); ctrl.tack = .8; } else if (!own && !ball.sup && dist(ctrl, ball) < 2.4 && ball.y < 1.6) { ball.owner = ctrl; ball.passTo = null; ball.shot = null; ball.off = null; ball.last = ctrl; pop(ctrl.x, 3.4, ctrl.z, 'Interception !', '#ffd23a'); } }
function actShootUp() { if (!btn.shoot) return; btn.shoot = false; if (!canAct() || ball.owner !== ctrl) return; const k = btn.charge; btn.charge = 0; if (k < .16 && lobOk(ctrl)) return doLob(ctrl); const aim = Math.abs(joy.z) > .25 ? joy.z * GW * .9 : (gkOf(1).z > 0 ? -1 : 1) * GW * .6; doShoot(ctrl, Math.max(.25, k), aim, Math.abs(joy.z) > .25 ? -Math.sign(joy.z) * 7 : 0, k >= .72 && k < .97); }
function actDash() { if (!canAct() || ctrl.dashCd > 0 || ctrl.stun > 0) return; ctrl.dashT = .45; ctrl.dashCd = .9; sfx.dash(); burst(ctrl.x, .4, ctrl.z, 12, 3, [1, 1, 1], { life: .35, size: .3, solid: th.id !== 'zerog' }); }
function actTech(hold) {
  if (!canAct() || ctrl.stun > 0) return; const own = ball.owner;
  if (own === ctrl) { if (S.en[0] >= 100) startTech(ctrl, hold ? bestKind(ctrl) : 0); else pop(ctrl.x, 3.6, ctrl.z, 'Énergie insuffisante', '#c9cfe4'); }
  else if (own && own.team === 1 && !own.gk && S.en[0] >= 60 && dist(ctrl, own) < 8) startDef(ctrl, own); else if (own && own.team === 1) pop(ctrl.x, 3.6, ctrl.z, S.en[0] < 60 ? 'Énergie insuffisante' : 'Trop loin', '#c9cfe4');
}
function actSpirit() { if (!canAct() || ctrl.stun > 0) return; if (S.av[0] >= 100) spiritUse(ctrl); else pop(ctrl.x, 3.6, ctrl.z, 'Esprit pas encore prêt', '#c9cfe4'); }

/* ============ mode 2 joueurs : le joueur 2 dirige l'équipe adverse ============ */
function p2Sync() {
  const o = ball.owner; if (o && o.team === 1 && !o.gk) { U2.c = o; return; } if (!o && ball.passTo && ball.passTo.team === 1 && !ball.passTo.gk) { U2.c = ball.passTo; return; }
  let n = null, nd = 1e9; for (const p of P) { if (p.team !== 1 || p.gk || p.bench) continue; const d = dist(p, ball); if (d < nd) { nd = d; n = p; } }
  if (!U2.c || U2.c.gk || U2.c.bench || (n && n !== U2.c && dist(U2.c, ball) > nd + 10)) U2.c = n;
}
function p2Ctl(p, dt) {
  const j = U2.joy, m = hyp(j.x, j.z); if (m > .15) { p.tx = p.x + j.x * 4; p.tz = p.z + j.z * 4; } else { p.tx = p.x; p.tz = p.z; }
  const own = ball.owner; if (own === p) { if (U2.shoot) { U2.charge = Math.min(1, U2.charge + dt * 1.25); chargeFx(p, dt, U2); } }
  else if (own && own.team === 0 && !own.gk && dist(p, own) < 1.55 && p.tack <= 0 && p.stun <= 0) duel(p, own, p.dashT > 0);
}
const can2 = () => U2.on && S.mode === 'play' && S.ph === 'live' && !S.cine && U2.c;
function p2Dir() { const j = U2.joy, m = hyp(j.x, j.z); return m > .15 ? [j.x / m, j.z / m] : [U2.c.fx, U2.c.fz]; }
function p2Pass() { if (!can2()) return; const c = U2.c; if (ball.owner === c) { const [dx, dz] = p2Dir(), t = bestPass(c, dx, dz), cm = crossTarget(c); if (cm && (!t || t === cm || Math.abs(t.z) < 9)) doCross(c, cm); else if (t) doPass(c, t); } else { let b = null, bd = 1e9; for (const p of P) { if (p.team !== 1 || p.gk || p.bench || p === c || p.stun > 0) continue; const d = dist(p, ball); if (d < bd) { bd = d; b = p; } } if (b) { U2.c = b; sfx.ui(); } } }
function p2ShootDown() { if (!U2.on || S.mode !== 'play' || !U2.c) return; if (ball.owner === U2.c) { U2.shoot = true; U2.charge = 0; } else p2Tackle(); }
function p2ShootUp() { if (!U2.shoot) return; U2.shoot = false; const c = U2.c; if (!can2() || ball.owner !== c) return; const j = U2.joy, aim = Math.abs(j.z) > .25 ? j.z * GW * .9 : (gkOf(0).z > 0 ? -1 : 1) * GW * .6; const k = U2.charge; U2.charge = 0; if (k < .16 && lobOk(c)) return doLob(c); doShoot(c, Math.max(.25, k), aim, Math.abs(j.z) > .25 ? Math.sign(j.z) * 7 : 0, k >= .72 && k < .97); }
function p2Tackle() { const c = U2.c; if (!can2() || c.stun > 0 || c.tack > 0) return; c.tack = .8; c.vx += c.fx * 8; c.vz += c.fz * 8; sfx.dash(); burst(c.x, .3, c.z, 10, 3, [.75, .85, .6], { life: .4, size: .3, solid: true }); const own = ball.owner; if (own && own.team === 0 && !own.gk && !(own.immT > S.time) && dist(c, own) < 2.7) { c.tack = 0; duel(c, own, true); c.tack = .8; } else if (!own && !ball.sup && dist(c, ball) < 2.4 && ball.y < 1.6) { ball.owner = c; ball.passTo = null; ball.shot = null; ball.off = null; ball.last = c; pop(c.x, 3.4, c.z, 'Interception !', '#c8a8ff'); } }
function p2Dash() { const c = U2.c; if (!can2() || c.dashCd > 0 || c.stun > 0) return; c.dashT = .45; c.dashCd = .9; sfx.dash(); burst(c.x, .4, c.z, 12, 3, [1, 1, 1], { life: .35, size: .3, solid: th.id !== 'zerog' }); }
function p2Tech() { const c = U2.c; if (!can2() || c.stun > 0) return; const own = ball.owner; if (own === c) { if (S.en[1] >= 100) startTech(c, bestKind(c)); else pop(c.x, 3.6, c.z, 'Énergie insuffisante', '#c9cfe4'); } else if (own && own.team === 0 && !own.gk && S.en[1] >= 60 && dist(c, own) < 8) startDef(c, own); else if (own && own.team === 0) pop(c.x, 3.6, c.z, S.en[1] < 60 ? 'Énergie insuffisante' : 'Trop loin', '#c9cfe4'); }
function p2Spirit() { const c = U2.c; if (!can2() || c.stun > 0) return; if (S.av[1] >= 100) spiritUse(c); else pop(c.x, 3.6, c.z, 'Esprit pas encore prêt', '#c9cfe4'); }
function hud2() { const c = U2.c, has = !!c && ball.owner === c; $('#c2P').firstChild.textContent = has ? 'Passe' : 'Changer'; $('#c2S').firstChild.textContent = has ? 'Tir' : 'Tacle'; $('#c2T').classList.toggle('rdy', has ? S.en[1] >= 100 : S.en[1] >= 60 && !!ball.owner && ball.owner.team === 0); $('#c2T').firstChild.textContent = has ? 'Technique' : 'Défense'; $('#c2D').classList.toggle('cd', !!c && c.dashCd > 0); const a = $('#c2A'); a.classList.toggle('rdy', S.av[1] >= 100); a.style.setProperty('--f', S.av[1] + '%'); }
function go2P() { goSetup(false); U2.on = true; $('#suH').textContent = 'Match à deux'; $('#suP').textContent = 'Joueur 1 dirige Foudre FC avec la moitié gauche de l’écran. Joueur 2 dirige ' + oppName() + ' avec la moitié droite. Le niveau choisi règle les coéquipiers du joueur 2.'; }
function keys2P(c) { if (c === 'KeyF') actPass(); else if (c === 'KeyG') actShootDown(); else if (c === 'KeyR') actTech(true); else if (c === 'KeyQ') actDash(); else if (c === 'KeyE') actSpirit(); else if (c === 'KeyK') p2Pass(); else if (c === 'KeyL') p2ShootDown(); else if (c === 'KeyI') p2Tech(); else if (c === 'KeyO') p2Dash(); else if (c === 'KeyU') p2Spirit(); else if (c === 'Escape' || c === 'KeyP') pause(true); }
const GP2 = { prev: [], had: false };
function pad2(gp) { const dz = v => Math.abs(v) < .2 ? 0 : v, x = dz(gp.axes[0] || 0), y = dz(gp.axes[1] || 0); if (U2.sid === null && (x || y || GP2.had)) { U2.jr.x = x; U2.jr.y = -y; GP2.had = !!(x || y); } const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), dn = i => b(i) && !GP2.prev[i], up = i => !b(i) && GP2.prev[i]; if (S.mode === 'play') { if (dn(0)) p2Pass(); if (dn(2)) p2ShootDown(); if (up(2)) p2ShootUp(); if (dn(1)) p2Dash(); if (dn(3)) p2Tech(); if (dn(5)) p2Spirit(); if (dn(4)) p2Tackle(); } GP2.prev = gp.buttons.map(o => o.pressed); }

/* ============ simulation ============ */
function movePlayer(p, dt) {
  if (p.stun > 0) { p.stun -= dt; const k = Math.exp(-4 * dt); p.vx *= k; p.vz *= k; }
  else { const dx = p.tx - p.x, dz = p.tz - p.z, d = hyp(dx, dz); const sp = p.max * (p.form === 'ange' || p.form === 'ultime' ? 1.12 : 1) * (p.avT > S.time ? 1.1 : 1) * (ball.owner === p ? .92 : 1) * (p.dashT > 0 ? 2.5 : 1) * (S.zoneT && S.zoneT[p.team] > 0 ? 1.12 : 1) * (p.rush ? (p.diveT > 0 ? 2.3 : 1.65) : 1); let wx = 0, wz = 0; if (d > .12) { const k = Math.min(1, d / 1.1); wx = dx / d * sp * k; wz = dz / d * sp * k; } const a = 1 - Math.exp(-th.grip * dt); p.vx += (wx - p.vx) * a; p.vz += (wz - p.vz) * a; }
  p.x = clamp(p.x + p.vx * dt, -FL + .4, FL - .4); p.z = clamp(p.z + p.vz * dt, -FW + .4, FW - .4); p.y += p.vy * dt; p.vy -= 30 * th.grav * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; }
  const v = hyp(p.vx, p.vz); if (v > .8 && p.stun <= 0 && p.kick <= 0) { const a = 1 - Math.exp(-14 * dt); p.fx += (p.vx / v - p.fx) * a; p.fz += (p.vz / v - p.fz) * a; } else if (p.gk && ball.owner !== p) { const ex = ball.x - p.x, ez = ball.z - p.z, l = hyp(ex, ez) || 1; p.fx += (ex / l - p.fx) * .2; p.fz += (ez / l - p.fz) * .2; }
  const fl = hyp(p.fx, p.fz) || 1; p.fx /= fl; p.fz /= fl; p.run = Math.min(1.3, v / p.max); p.ph += v * dt * 1.55;
  if (p.formT > 0) { p.formT -= dt; if (p.formT <= 0) setForm(p, 'dual'); else if (Math.random() < dt * 14) spark(p.x + RS() * .8, R(.4, 3), p.z + RS() * .8, 0, R(1, 3), 0, .6, .3, p.form === 'ange' ? [1, .9, .5] : [.7, .25, 1]); }
  if (p.avT > S.time && Math.random() < dt * 30) { const a = R(TAU); spark(p.x + Math.cos(a) * 1.1, R(.2, 3.4), p.z + Math.sin(a) * 1.1, 0, R(2, 5), 0, .5, .34, hex(EL[p.d.el].c), { gs: -.4 }); }
  if (p.form === 'ultime') { const sx = -p.fz, sz = p.fx; for (const s of [-1, 1]) { const a = S.time * 9 * s, hx = p.x + sx * s * .75 + Math.cos(a) * .35, hz = p.z + sz * s * .75 + Math.sin(a) * .35; spark(hx, 1.4 + p.y * SC + Math.sin(a) * .35, hz, 0, .4, 0, .25, .28, s < 0 ? [1, .85, .35] : [.7, .3, 1]); } }
  if (p.immT > S.time && Math.random() < dt * 40) { const a = R(TAU); spark(p.x + Math.cos(a) * 1.3, R(.2, 2.6), p.z + Math.sin(a) * 1.3, 0, R(.5, 2), 0, .35, .3, hex(EL[p.d.el].c)); }
  if (ball.owner === p && S.en[p.team] >= 100 && !S.cine && Math.random() < dt * 2.5) bolt(p.x + RS() * 1.2, 2.4, p.z + RS() * 1.2, p.x + RS() * .7, .1, p.z + RS() * .7, hex(EL[p.d.el].c), .13);
  p.airT = (p.airT || 0) - dt;
  if (p.spinT > 0) p.spinT -= dt; if (p.tack > .55 && p.stun <= 0 && !p.gk && Math.random() < .7) spark(p.x + RS() * .4, .15, p.z + RS() * .4, RS() * 1.5, R(1, 2.5), RS() * 1.5, .45, .32, [.72, .8, .58], { solid: th.id !== 'zerog' }); p.kick -= dt; p.dashT -= dt; p.dashCd -= dt; p.tack -= dt; p.cele -= dt; p.diveT -= dt; if (p.diveT <= 0) p.dive = 0; if (p.dashT > 0 && Math.random() < .5) spark(p.x, R(.3, 2), p.z, 0, 0, 0, .25, .35, hex(EL[p.d.el].c));
  if (v > 5 && p.y === 0 && Math.random() < dt * 6 && th.id !== 'zerog') spark(p.x - p.fx * .4, .1, p.z - p.fz * .4, RS() * .6, R(.5, 1.4), RS() * .6, .4, .22, th.deco === 'west' ? [.8, .62, .4] : th.deco === 'ice' ? [.95, .97, 1] : [.75, .85, .6], { solid: true, gs: .5 });
}
function stepBall(dt) {
  const B = ball; B.noT -= dt;
  if (B.owner) { const o = B.owner; if (o.stun > 0) { release(RS() * 3, 2, RS() * 3, o); return; } B.x = clamp(o.x + o.fx * 1.15, -FL + .35, FL - .35); B.z = clamp(o.z + o.fz * 1.15, -FW + .35, FW - .35); B.hop -= dt; B.y = .42 + o.y * SC + (B.hop > 0 ? Math.sin((1 - B.hop / .55) * Math.PI) * 2.8 : 0); if (o.gk && !o.dive) { B.x = o.x + o.fx * .78; B.z = o.z + o.fz * .78; B.y = 1.5 + o.y * SC; } B.vx = o.vx; B.vz = o.vz; B.vy = 0; B.rx += hyp(o.vx, o.vz) * dt * 2; return; }
  if (B.sup) { const s = B.sup; B.x += B.vx * dt; B.z += B.vz * dt; B.y += (1.5 - B.y) * Math.min(1, dt * 4); B.rx += dt * 30; supTrail(s, dt); if (s.drag) s.drag.at(B.x - s.d * 2.4, B.y + 1.2, B.z, s.d > 0 ? 0 : Math.PI);
    for (const p of P) { if (p.team === s.team || p.gk || s.hit.has(p)) continue; if (hyp(p.x - B.x, p.z - B.z) < 1.5) { s.hit.add(p); p.stun = 1.1; p.vy = 7; p.vx = s.d * 6; p.vz = RS() * 5; s.pow -= 5; comment('block'); pop(p.x, 3.6, p.z, 'Bloc −5', p.team ? '#c8a8ff' : '#ffd23a'); burst(p.x, 1.4, p.z, 14, 7, s.c[0], { life: .4 }); } }
    if (!s.done && s.d * B.x > FL - 2.8) resolveSup(); return; }
  if (B.curve && B.shot) B.vz += B.curve * dt; B.vy -= 22 * th.grav * dt; B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt; const sp = hyp(B.vx, B.vz); B.rx += sp * dt * 2;
  if (B.y < .4) { B.y = .4; if (B.vy < -2) { B.vy *= -.52; if (B.vy > 3) sfx.pass(); } else B.vy = 0; const k = Math.exp(-th.fr * .85 * dt); B.vx *= k; B.vz *= k; } else { const k = Math.exp(-.12 * dt); B.vx *= k; B.vz *= k; }
  if (Math.abs(B.z) > FW - .3 && Math.abs(B.x) < FL) { if (S.ph === 'live' && Math.abs(B.z) > FW + .25) return outOfPlay('touche', Math.sign(B.z)); if (S.ph !== 'live') { B.z = Math.sign(B.z) * (FW - .3); B.vz *= -.6; } }
  if (Math.abs(B.x) > FL - .3) { const inG = Math.abs(B.z) < GW - .2 && B.y < GH - .2;
    if (inG) { if (Math.abs(B.x) > FL + .45 && S.ph === 'live') goal(B.x > 0 ? 0 : 1); if (Math.abs(B.x) > FL + 2.1) { B.x = Math.sign(B.x) * (FL + 2.1); B.vx *= -.15; B.vz *= .4; } if (Math.abs(B.x) > FL + .3 && Math.abs(B.z) > GW - .5) { B.z = Math.sign(B.z) * (GW - .5); B.vz *= -.3; } }
    else if (Math.abs(B.z) > GW - .5 && Math.abs(B.z) < GW + .45 && Math.abs(B.x) < FL + .3 && B.y < GH + .3 && B.vx * Math.sign(B.x) > 0) { B.vx *= -.55; if (sp > 12) { sfx.duel(); sfx.ooh(); S.exc = Math.max(S.exc, 1.6); pop(B.x, GH, B.z, 'Poteau !', '#fff'); } }
    else if (S.ph === 'live' && Math.abs(B.x) > FL + .25) return outOfPlay('fond', Math.sign(B.x));
    else if (S.ph !== 'live' && Math.abs(B.x) < FL + .6) { B.x = Math.sign(B.x) * (FL - .3); B.vx *= -.55; } }
  if (sp > 21 && Math.random() < .7) spark(B.x, B.y, B.z, 0, 0, 0, .3, .3, [1, 1, .85]);
  if (S.ph !== 'live' && S.ph !== 'kick') return;
  if (B.shot && !B.shot.j) { const gk = gkOf(1 - B.shot.team), dd = hyp(gk.x - B.x, gk.z - B.z);
    if (dd < (gk.dive ? 3.3 : 2.2) && B.y < 3.4) { B.shot.j = true; const ps = clamp(.62 + gk.st.gk * .012 - Math.max(0, sp - 24) * .017 - dd * .06 - (B.shot.perf ? .32 : 0) + (gk.team ? DIFFS[S.diff].sv - (S.duel ? .08 : 0) : 0), .1, .95);
      if (Math.random() < ps) { gain(gk.team, 5); S.stats.sv[gk.team]++; gk.saves = (gk.saves || 0) + 1; burst(B.x, B.y, B.z, 14, 6, [1, 1, 1], { life: .35 }); sfx.save(); if (sp < 29) { B.owner = gk; gk.hold = 1; B.shot = null; B.passTo = null; } else { B.vx *= -.45; B.vz = RS() * 9; B.vy = 5; B.noP = gk; B.noT = .5; B.shot = null; } pop(gk.x, 4, gk.z, 'Arrêt !', gk.team ? '#c8a8ff' : '#ffd23a'); comment('save'); sfx.ooh(); S.exc = Math.max(S.exc, 1.4); return; } else { B.noP = gk; B.noT = 1.2; } } }
  if (B.y > 1.15 && B.y < 3.4 && aerial(B)) return;
  let best = null, bd = 1e9; for (const p of P) { if (p.stun > 0 || p.bench || (B.noP === p && B.noT > 0)) continue; const d = hyp(p.x - B.x, p.z - B.z), r = (B.passTo === p ? 1.7 : 1.25) + (p.gk ? .3 : 0); if (d < r && B.y < 2.4 + p.y && d < bd) { bd = d; best = p; } }
  if (best) { if (B.shot && !B.shot.j && best.gk && best.team !== B.shot.team) return; if (B.off) { const o = B.off; B.off = null; if (o === best) { sfx.whistle(2); big('Hors-jeu', o.d.n); return restart(1 - o.team, 'Hors-jeu', o.x, o.z); } } const lk = B.last; best.assistFrom = lk && lk.team === best.team && lk !== best ? lk : null; B.owner = best; B.passTo = null; B.shot = null; if (lk && lk.team !== best.team && !lk.gk) zoneLose(lk.team); if (lk && lk.team === best.team && lk !== best) { gain(best.team, 6); zoneAdd(best.team, 10); if (Math.random() < .2) comment('pass'); } if (best.gk) best.hold = .9; else if (S.user && best.team === 0) ctrl = best; if (best.d.id === 'kaito' && best.team === 0 && S.user && lk !== best) S.kspC = .7; best.think = .25 + R(.3); }
}
function isOff(p, m) { const d = p.team ? -1 : 1, mx = m.x * d; if (mx <= 0 || mx <= p.x * d) return false; const df = P.filter(o => o.team !== p.team).map(o => o.x * d).sort((a, b) => b - a); return mx > (df[1] ?? 99) + .3; }
function outOfPlay(kind, s) {
  const lt = ball.last ? ball.last.team : 0, B = ball; comment('out');
  if (kind === 'touche') return restart(1 - lt, 'Touche', clamp(B.x, -FL + 1, FL - 1), s * (FW - .5));
  const defT = s > 0 ? 1 : 0; // l'équipe qui défend ce but
  if (lt === defT) restart(1 - defT, 'Corner', s * (FL - .6), (B.z >= 0 ? 1 : -1) * (FW - .6)); else restart(defT, 'Six mètres', s * (FL - 3.6), 0, true);
}
function restart(team, label, x, z, gkTake) {
  if (S.duel) return duelMiss('Raté !');
  if (S.tuto) return tutoReset();
  Object.assign(ball, { sup: null, shot: null, passTo: null, off: null }); let k = null, bd = 1e9;
  if (gkTake) k = gkOf(team); else for (const p of P) { if (p.team !== team || p.gk) continue; const d = hyp(p.x - x, p.z - z); if (d < bd) { bd = d; k = p; } }
  const tx = (team ? -1 : 1) * FL * .3 - x, tz = -z * .6, l = hyp(tx, tz) || 1; Object.assign(k, { x, z, vx: 0, vz: 0, tx: x, tz: z, fx: tx / l, fz: tz / l, hold: 1.4, think: 1.6, stun: 0 });
  for (const p of P) { if (p === k) continue; if (p.team !== team) { const dx = p.x - x, dz = p.z - z, d = hyp(dx, dz) || 1; if (d < 4.5) { p.x = clamp(x + dx / d * 4.5, -FL + .4, FL - .4); p.z = clamp(z + dz / d * 4.5, -FW + .4, FW - .4); } } else if (label === 'Corner' && p.line === 3) { p.x = Math.sign(x) * (FL - 5 - R(4)); p.z = RS() * 5; } p.tx = p.x; p.tz = p.z; }
  Object.assign(ball, { owner: k, x: clamp(x + k.fx * 1.15, -FL + .35, FL - .35), z: clamp(z + k.fz * 1.15, -FW + .35, FW - .35), y: .42, vx: 0, vy: 0, vz: 0, noP: null, noT: 0, last: k });
  S.ph = 'kick'; S.t = 1.2; if (S.user) pop(x, 3.6, z, label, '#fff'); if (S.user && team === 0 && !k.gk) ctrl = k;
}
/* ballon en l'air dans une surface : tête, reprise de volée ou retourné vers le but, ou dégagement de la tête en défense */
function aerial(B) {
  if (!B.last || !B.air) return false; const atk = B.last.team;
  for (const p of P) {
    if (p.gk || p.bench || p.stun > 0 || (p.airT || 0) > 0 || (B.noP === p && B.noT > 0)) continue; if (hyp(p.x - B.x, p.z - B.z) > 1.7) continue;
    const d = p.team ? -1 : 1, toGoal = hyp(d * FL - p.x, p.z), ownGoal = hyp(-d * FL - p.x, p.z);
    if (p.team === atk && toGoal < 22) {
      const kind = B.y > 2.55 ? 'bike' : B.y > 1.85 ? 'head' : 'volley', gk = gkOf(1 - p.team), aim = (gk.z > 0 ? -1 : 1) * GW * R(.25, .8), ex = d * FL - B.x, ez = aim - B.z, l = hyp(ex, ez) || 1, sp = (kind === 'head' ? 21 : 27) + p.st.shot * .6;
      Object.assign(B, { owner: null, vx: ex / l * sp, vz: ez / l * sp, vy: kind === 'head' ? -1.5 : 1.2, noP: p, noT: .35, last: p, passTo: null, off: null, air: false, shot: { team: p.team, by: p, j: false } });
      p.airK = kind; p.airT = .55; p.fx = ex / l; p.fz = ez / l; if (kind === 'bike') p.vy = 6; else if (kind === 'head') p.vy = 4;
      sfx.kick(); burst(B.x, B.y, B.z, 14, 6, hex(EL[p.d.el].c), { life: .4, size: .3 }); S.stats.sh[p.team]++; gain(p.team, 8); S.exc = 1.6;
      if (S.user) pop(p.x, 4.2, p.z, kind === 'head' ? 'Tête !' : kind === 'bike' ? 'Retourné !' : 'Reprise de volée !', p.team ? '#c8a8ff' : '#ffd23a');
      if (p.team === 0) S.stats.air = (S.stats.air || 0) + 1; if (S.user && p.team === 0 && p.d.id === 'kaito') S.kspT = .75; return true;
    }
    if (p.team !== atk && ownGoal < 20 && B.y > 1.6) {
      const ex = d, ez = (p.z >= 0 ? 1 : -1) * .7, l = hyp(ex, ez);
      Object.assign(B, { owner: null, vx: ex / l * 16, vz: ez / l * 16, vy: 7, noP: p, noT: .4, last: p, passTo: null, off: null, air: false, shot: null });
      p.airK = 'head'; p.airT = .5; p.vy = 4; sfx.pass(); if (S.user) pop(p.x, 4, p.z, 'Dégagement de la tête', '#fff'); return true;
    }
  }
  return false;
}
/* centre aérien depuis l'aile : le ballon arrive vers 2,2 m de haut sur le coéquipier dans la surface */
function doCross(p, m) {
  const sp = 17, ex = m.x - p.x, ez = m.z - p.z, d = hyp(ex, ez) || 1, t = d / sp, vy = (1.8 + 11 * th.grav * t * t) / t;
  release(ex / d * sp, vy, ez / d * sp, p); ball.passTo = m; ball.air = true; ball.shot = null; p.fx = ex / d; p.fz = ez / d; sfx.pass(); if (S.user) pop(p.x, 3.6, p.z, 'Centre !', '#fff'); if (S.user && p.team === 0 && !m.gk) { if (p === ctrl) S.stats.pass++; ctrl = m; }
}
function crossTarget(p) { const d = p.team ? -1 : 1; if (Math.abs(p.z) < 9 || p.x * d < FL - 14) return null; let b = null, bd = 1e9; for (const m of P) { if (m.team !== p.team || m === p || m.gk || m.bench || m.stun > 0) continue; if (m.x * d < FL - 17 || Math.abs(m.z) > 9) continue; const dd = hyp(m.x - p.x, m.z - p.z); if (dd < bd) { bd = dd; b = m; } } return b; }
function throughOk(p, m) { const d = p.team ? -1 : 1; return joy.x * d > .5 && m.x * d > p.x * d + 3 && m.x * d < FL - 8; }
function doThrough(p, m) {
  const d = p.team ? -1 : 1, tx = clamp(m.x + d * 7, -FL + 3, FL - 3), tz = m.z * .85, ex = tx - p.x, ez = tz - p.z, l = hyp(ex, ez) || 1, sp = clamp(12 + l * .6, 15, 24);
  release(ex / l * sp, 1.2, ez / l * sp, p); ball.passTo = m; ball.shot = null; ball.off = S.offside && isOff(p, m) ? m : null; p.fx = ex / l; p.fz = ez / l; m.dashT = .5; sfx.pass();
  if (S.user) pop(p.x, 3.6, p.z, 'Passe en profondeur !', '#7ae0ff'); if (S.user && p.team === 0) { if (p === ctrl) S.stats.pass++; ctrl = m; }
}
function supTrail(s, dt) { trailFx(s, s.fx, dt); if (s.fx2 && s.fx2 !== s.fx) trailFx(s, s.fx2, dt); if (s.lvl && Math.random() < dt * 12) rings.push({ x: ball.x, z: ball.z, r: .5, v: 8, l: .45, m: .45, c: s.c[Math.random() < .5 ? 0 : 1] }); }
function trailFx(s, fx, dt) {
  const B = ball, c = s.c;
  if (fx === 'dragon') { for (let i = 0; i < 5; i++) { const a = S.time * 18 + i * 1.26; spark(B.x - s.d * i * .3, B.y + Math.cos(a) * .9, B.z + Math.sin(a) * .9, -B.vx * .1, 0, 0, .5, .5, c[i % 2], { gs: -.6 }); } }
  else if (fx === 'ice') { for (let i = 0; i < 4; i++) spark(B.x + RS() * .8, B.y + RS() * .8, B.z + RS() * .8, -B.vx * .05, RS(), RS() * 2, .6, .4, i % 2 ? [1, 1, 1] : c[0], { gs: -.4 }); if (Math.random() < dt * 26) props.push({ x: B.x, z: B.z + RS() * 1.8, h: R(1, 2.6), w: R(.5, .9), t: 0, l: 1.1, c: [.75, .92, 1], e: .6, m: 'cone' }); }
  else if (fx === 'beam') { for (let i = 0; i < 9; i++) { const u = i / 9; spark(B.x - B.vx * u * .1, B.y, B.z - B.vz * u * .1, 0, 0, 0, .45, .85 - u * .3, c[i % 2], { gs: -1.3 }); } }
  else if (fx === 'meteor') { for (let i = 0; i < 6; i++) spark(B.x + RS() * .5, B.y + RS() * .5, B.z + RS() * .5, -B.vx * .2, R(2, 5), RS() * 3, .8, .85, c[i % c.length], { gs: -.9 }); spark(B.x, B.y + .4, B.z, -B.vx * .1, R(1, 3), RS(), 1.1, .7, [.22, .16, .15], { solid: true, gs: .8 }); }
  else if (fx === 'shadow') { for (let i = 0; i < 5; i++) spark(B.x + RS() * .9, B.y + RS() * .9, B.z + RS() * .9, -B.vx * .08, RS() * 2, RS() * 2, .7, .6, [.12, .05, .2], { solid: true, gs: .5 }); for (let i = 0; i < 2; i++) { const a = S.time * 20 + i * Math.PI; spark(B.x, B.y + Math.cos(a) * 1.4, B.z + Math.sin(a) * 1.4, 0, 0, 0, .4, .4, c[0]); } }
  else if (fx === 'spiral') { for (let i = 0; i < 5; i++) { const a = S.time * 26 + i * TAU / 5, r = 1.3; spark(B.x, B.y + Math.cos(a) * r, B.z + Math.sin(a) * r, -B.vx * .08, Math.cos(a) * 2, Math.sin(a) * 2, .5, .42, c[i % c.length], { gs: -.5 }); } }
  else if (fx === 'flame') { for (let i = 0; i < 6; i++) spark(B.x + RS() * .6, B.y + RS() * .6, B.z + RS() * .6, -B.vx * .1, R(1, 4), RS() * 2, .55, .65, c[i % c.length], { gs: -.8 }); }
  else if (fx === 'rock') { for (let i = 0; i < 3; i++) spark(B.x + RS(), R(.4), B.z + RS(), RS() * 3, R(3, 7), RS() * 3, .7, .4, c[i % 2], { g: 14, solid: true }); if (Math.random() < dt * 22) props.push({ x: B.x, z: B.z + RS() * 1.6, h: R(1.2, 2.8), w: R(.8, 1.4), t: 0, l: 1.2, c: c[1], m: 'cone' }); }
  else if (fx === 'dual') { for (let i = 0; i < 6; i++) { const a = S.time * 24 * (i % 2 ? 1 : -1) + i * TAU / 6, r = i % 2 ? 1.5 : 1; spark(B.x, B.y + Math.cos(a) * r, B.z + Math.sin(a) * r, -B.vx * .06, Math.cos(a) * 2.5, Math.sin(a) * 2.5, .55, i % 2 ? .45 : .5, c[i % 2], { gs: -.5 }); } spark(B.x, B.y, B.z, RS(), RS(), RS(), .3, 1.1, c[2], { gs: -2 }); if (Math.random() < dt * 14) rings.push({ x: B.x, z: B.z, r: .6, v: 9, l: .5, m: .5, c: c[Math.random() < .5 ? 0 : 1] }); }
  else { for (let i = 0; i < 4; i++) spark(B.x + RS() * 1.2, B.y + RS() * 1.2, B.z + RS() * 1.2, RS() * 4, RS() * 4, RS() * 4, .18, .36, c[i % c.length]); }
  if (fx === 'bolt' || fx === 'dual') { s.bt -= dt; if (s.bt <= 0) { s.bt = .07; bolt(B.x, B.y, B.z, B.x - s.d * R(2, 5), R(0, 4.5), B.z + RS() * 3.5, c[0], .22); } }
  spark(B.x, B.y, B.z, 0, 0, 0, .35, .95, c[0], { gs: -2 });
}
function step(dt) {
  if (U2.on) p2Sync(); pickChasers(); for (const p of P) { if (manual() && p === ctrl && !p.gk) userCtl(p, dt); else if (U2.on && p === U2.c && !p.gk) p2Ctl(p, dt); else ai(p, dt); }
  if (S.ph !== 'live') { for (const p of P) { p.tx = p.x; p.tz = p.z; } }
  for (const p of P) if (!p.bench) movePlayer(p, dt);
  if (S.duel && S.ph === 'live') { if (ball.owner === gkOf(1)) { S.duelT += dt; if (S.duelT > .6) return duelMiss('Arrêté !'); } else S.duelT = 0; }
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j], dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz); if (d < 1.05 && d > .001) { const k = (1.05 - d) / d * .5; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
  stepBall(dt); if (ball.owner) S.stats.poss[ball.owner.team] += dt; recordFrame(dt);
  for (let t = 0; t < 2; t++) { const e0 = S.en[t]; S.en[t] = Math.min(200, e0 + dt * (S.duel || S.tuto ? 9 : 2.5) * (S.zoneT && S.zoneT[t] > 0 ? 2 : 1)); if (S.zoneT && S.zoneT[t] > 0) { S.zoneT[t] -= dt; for (const p of P) if (p.team === t && !p.bench && Math.random() < dt * 6) spark(p.x + RS() * .5, .15, p.z + RS() * .5, 0, R(2, 4), 0, .4, .22, t ? [.7, .4, 1] : [1, .85, .3]); } S.av[t] = Math.min(100, S.av[t] + dt * 1.1); if (!t && e0 < 100 && S.en[0] >= 100) comment('tens'); }
  if (S.ph === 'live' && !ball.sup && !S.tuto) { S.clock += dt;
    if (S.half === 1 && S.clock >= HALF) { S.ph = 'half'; S.t = 2.6; sfx.whistle(2); big('Mi-temps', S.score[0] + ' – ' + S.score[1]); comment('half', 1); }
    else if (S.half === 2 && S.clock >= HALF * 2) { if (S.user && !S.duel && !S.golden && S.score[0] === S.score[1]) { S.golden = true; S.gT = 60; sfx.whistle(2); big('But en or', 'Le prochain but gagne'); comment('gold', 1); } else if (!S.golden || (S.gT -= dt) <= 0) { S.ph = 'over'; S.t = 2; sfx.whistle(3); big('Coup de sifflet final', ''); comment('end', 1); } } }
}
function mapJoy() { if (S.auto) { joy.x = joy.z = 0; return; } let fx = camC[0] - camE[0], fz = camC[2] - camE[2]; const l = hyp(fx, fz) || 1; fx /= l; fz /= l; joy.x = fx * jr.y - fz * jr.x; joy.z = fz * jr.y + fx * jr.x; U2.joy.x = fx * U2.jr.y - fz * U2.jr.x; U2.joy.z = fz * U2.jr.y + fx * U2.jr.x; }
function tick(dt) {
  mapJoy(); S.time += dt; if (commT > 0) { commT -= dt; if (commT <= 0) $('#comm').hidden = true; }
  if (DU) { if (!DU.done) { DU.t -= dt; const b = $('#duel .du-t i'); if (b) b.style.width = Math.max(0, DU.t / 3.5 * 100) + '%'; if (DU.t <= 0) duelPick(Math.random() < .5 ? 'L' : 'R'); } else { DU.rt -= dt; if (DU.rt <= 0) { const { df, car, res } = DU; hideBanner(); closeDuel(); duelApply(df, car, res); } } }
  else if (S.cine) { const c = S.cine, p = c.p; c.t += dt; const k = c.t / c.dur;
    if (p.d.id === 'kaito') { for (const s of [-1, 1]) { const hx = p.x - p.fz * s * 1.5, hz = p.z + p.fx * s * 1.5, hy = p.y * SC + 1.5; spark(hx, hy, hz, RS(), RS(), RS(), .25, .9 + k * .6, s > 0 ? [1, .85, .35] : [.65, .25, 1], { gs: -2 }); for (let i = 0; i < 2; i++) { const a = S.time * 14 * s + i * 3.1; spark(hx + Math.cos(a) * 1.1, hy + Math.sin(a) * 1.1, hz, 0, 0, 0, .3, .3, s > 0 ? [1, .95, .6] : [.85, .45, 1]); } } }
    if (c.kind === 'shot') { p.y = Math.sin(Math.min(1, k * 1.15) * Math.PI / 2) * 2.1; ball.x = p.x + (p.team ? -1 : 1) * 1.2; ball.y = p.y * SC + 1.4; ball.z = p.z; const cc = c.T.c.map(hex);
      for (let i = 0; i < 4 + c.lvl * 3; i++) { const a = R(TAU), b = RS(), r = 4.5 * (1 - k * .5); spark(ball.x + Math.cos(a) * Math.cos(b) * r, ball.y + Math.sin(b) * r, ball.z + Math.sin(a) * Math.cos(b) * r, -Math.cos(a) * Math.cos(b) * r * 2.4, -Math.sin(b) * r * 2.4, -Math.sin(a) * Math.cos(b) * r * 2.4, .4, .35, cc[i % cc.length]); }
      if ((c.T.fx === 'bolt' || c.T.fx2 === 'bolt') && Math.random() < dt * 9) bolt(p.x + RS() * 4, 30, p.z + RS() * 4, p.x + RS(), .1, p.z + RS(), cc[0], .26);
      if (c.car && Math.random() < dt * 20) bolt(c.car.x, 2.2, c.car.z, p.x, p.y * SC + 2, p.z, cc[1], .2);
      if ((c.T.fx === 'rock' || c.T.fx === 'ice') && Math.random() < dt * 14) props.push({ x: p.x + RS() * 3.4, z: p.z + RS() * 3.4, h: R(.8, 2.2), w: R(.6, 1), t: 0, l: .9, c: cc[1], m: 'cone' }); }
    else { const cc = hex(EL[p.d.el].c); for (let i = 0; i < 3; i++) { const a = R(TAU); spark(p.x + Math.cos(a) * 1.5, .2, p.z + Math.sin(a) * 1.5, 0, R(4, 9), 0, .5, .35, cc); } }
    if (c.t >= c.dur) { S.cine = null; hideBanner(); p.chg = 0;
      if (c.kind === 'shot') { if (c.car) c.car.chg = 0; launchSup(p, c.T, c.lvl, c.car); } else if (c.kind === 'save') endSave();
      else if (c.kind === 'trans') { setForm(p, 'ultime', 22); p.avT = S.time + 22; flash('#fff', .7); impact(); S.shake = 1; for (let i = 0; i < 3; i++) rings.push({ x: p.x, z: p.z, r: 1 + i, v: 16, l: .8, m: .8, c: i % 2 ? [.65, .25, 1] : [1, .85, .35] }); }
      else { const car = c.car, cc = hex(EL[p.d.el].c); rings.push({ x: p.x, z: p.z, r: 1, v: 22, l: .7, m: .7, c: cc }); sfx.boom(); S.shake = .6; techBurst(p.d.el === 'foudre' ? 'bolt' : p.d.el === 'feu' ? 'flame' : p.d.el === 'terre' ? 'rock' : 'spiral', car.x, 1.4, car.z, [cc, [1, 1, 1]], p.team ? -1 : 1);
        if (ball.owner === car && dist(p, car) < 11) { car.stun = 1.4; car.vy = 7; burst(car.x, 1.2, car.z, 36, 10, cc, { life: .6, size: .45 }); const ex = p.x - car.x, ez = p.z - car.z, l = hyp(ex, ez) || 1; release(ex / l * 12, 4, ez / l * 12, car); ball.noT = 1.6; ball.passTo = p; if (S.user && p.team === 0) S.stats.duels++; } } } }
  else if (S.mode !== 'pause' && S.mode !== 'end') { if (S.ph === 'replay') { replayTick(dt); return; } let g = dt; if (S.slow > 0) { S.slow -= dt; g *= .3; } step(g);
    if (S.ph === 'kick') { S.t -= dt; if (S.t <= 0) { S.ph = 'live'; sfx.whistle(1); rings.push({ x: ball.x, z: ball.z, r: 1, v: 18, l: .6, m: .6, c: [1, .85, .3] }); } }
    else if (S.ph === 'goal') { S.t -= dt; if (S.t <= 0) { if (S.golden) { S.ph = 'over'; S.t = .4; } else if (!startReplay()) kickoff(1 - S.gTeam); } }
    else if (S.ph === 'half') { S.t -= dt; if (S.t <= 0) { S.half = 2; S.clock = HALF; kickoff(1); } }
    else if (S.ph === 'over') { S.t -= dt; if (S.t <= 0) { if (S.user) endMatch(); else newMatch(false); } } }
  for (let i = props.length - 1; i >= 0; i--) { props[i].t += dt; if (props[i].t > props[i].l) props.splice(i, 1); } for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.l -= dt; r.r += r.v * dt; if (r.l <= 0) rings.splice(i, 1); }
  S.shake = Math.max(0, S.shake - dt * 1.6); S.exc = Math.max(.25, S.exc - dt * .5);
  if (Math.random() < dt * 7 * S.exc) { const s = Math.random() < .5 ? -1 : 1; spark(RS() * (FL + 5), R(1.5, 9), s * (FW + 5 + R(13)), 0, 0, 0, .1, .55, [1, 1, 1]); }
  if (th.storm && S.mode === 'play' && Math.random() < dt * .1) skyBolt();
  if (th.bubbles && Math.random() < dt * 30) spark(camC[0] + RS() * 34, R(0, 3), camC[2] + RS() * 28, RS() * .3, R(1.5, 3), RS() * .3, 5, .14, [.7, .95, 1], { gs: .02 });
  if (th.snow && Math.random() < dt * 50) spark(camC[0] + RS() * 34, 20, camC[2] + RS() * 28, RS(), -R(3, 5), RS(), 5, .13, [1, 1, 1], { solid: true });
  if (crowdG && AC) crowdG.gain.value = S.mode === 'play' ? .03 + S.exc * .07 + Math.max(0, 1 - (FL - Math.abs(ball.x)) / 18) * .06 : 0; if (S.mode === 'play' && S.ph !== 'over') music();
}

/* ============ caméra ============ */
const camF = { x: 0, z: 0 }, camE = [0, 20, -30], camC = [0, 0, 0]; let orbit = 0, camFov = .9;
function setCam(dt) {
  const asp = GX.E.w / Math.max(1, GX.E.h), k = clamp((1.35 - asp) / .85, 0, 1); let e, c, rate = 5, fov;
  if (S.mode === 'walk' && WK.cam) { e = WK.cam.e; c = WK.cam.c; fov = WK.cam.f; rate = WK.cam.r; }
  else if (S.cine) { const p = S.cine.p, d = p.team ? -1 : 1, sv = S.cine.kind === 'save', q = S.cine.t / S.cine.dur, a = sv ? (d > 0 ? 0 : Math.PI) + S.cine.sd * (.85 - q * .75) : (d > 0 ? 0 : Math.PI) + S.cine.sd * (.95 + q * 1.5), r = lerp(8.5, 13, k) + (sv ? 3 : 0) - q * 1.6; e = [p.x + Math.cos(a) * r, p.y * SC + lerp(2.6, 5, k) + q * 1.2, p.z + Math.sin(a) * r]; c = [p.x + d * (sv ? 0 : 1.5), p.y * SC + 2.2, p.z]; rate = 10; fov = lerp(.8, 1.1, k); }
  else if (S.mode !== 'play' && S.mode !== 'pause') { const q = Math.max(0, S.introT || 0) / 3.4; S.introT = Math.max(0, (S.introT || 0) - dt); orbit += dt * (.1 + q * 1.1); const r = lerp(46, 60, k) * (1 + q * 1.4); e = [Math.cos(orbit) * r, lerp(15, 26, k) + q * 50, Math.sin(orbit) * r * .8]; c = [ball.x * .3, 2, ball.z * .3]; fov = lerp(.8, 1.1, k); rate = 3; }
  else if (S.ph === 'replay' && S.rp) { const d = S.rp.team ? -1 : 1, a = S.rp.t * .35; e = [ball.x - d * 7 + Math.sin(a) * 3, 2.6 + S.rp.t * .25, ball.z + 7.5 * Math.cos(a)]; c = [ball.x + d * 1.5, 1.2, ball.z]; fov = lerp(.75, 1.05, k); rate = 4; }
  else if (S.ph === 'goal' && S.scorer && S.t < 2.8) { const p = S.scorer, d = p.team ? 1 : -1; e = [p.x + d * -7.5, 3.2, p.z + 5 + Math.sin(S.time * .8) * 2]; c = [p.x, 2.3, p.z]; fov = lerp(.72, 1, k); rate = 3; }
  else { camF.x += (clamp(ball.x, -FL + 3, FL - 3) - camF.x) * (1 - Math.exp(-4 * dt)); camF.z += (ball.z - camF.z) * (1 - Math.exp(-4 * dt)); const zt = DU || (ball.owner && Math.abs(ball.x) > FL * .42) ? .72 : .94; S.zm += (zt - S.zm) * (1 - Math.exp(-1.6 * dt)); const cmm = U2.on ? 1 : S.camMode, back = lerp(19, 23, k) * S.zm, hgt = lerp(12, 21, k) * S.zm; if (cmm === 1) { e = [camF.x * .82, 9 + 4 * S.zm, FW + 6 + 5 * S.zm]; c = [camF.x, 0, camF.z * .4 - 1]; fov = lerp(.82, 1.2, k); } else if (cmm === 2) { e = [camF.x - 11, 8, camF.z * .85]; c = [camF.x + 3.5, 1, camF.z]; fov = lerp(.9, 1.15, k); } else { fov = lerp(.85, 1.24, k); e = [camF.x - back, hgt, camF.z * .72]; c = [camF.x + lerp(4, 1.5, k), .6, camF.z * .86]; } }
  if (S.mode === 'play' && !S.cine && ctrl && ctrl.dashT > 0) fov += .08;
  const a = 1 - Math.exp(-rate * dt); for (let i = 0; i < 3; i++) { camE[i] += (e[i] - camE[i]) * a; camC[i] += (c[i] - camC[i]) * a; } camFov += (fov - camFov) * a;
  const sh = S.shake * (reduced ? .2 : 1); GX.setCamera([camE[0] + RS() * sh * .5, Math.max(1.2, camE[1] + RS() * sh * .5), camE[2] + RS() * sh * .5], camC, camFov);
}
function syncScene(dt) {
  GX.resize(); setCam(dt); const ci = S.cine, T = S.time, sadTeam = S.ph === 'goal' && S.scorer ? 1 - S.scorer.team : -1;
  for (const p of P) { p.rig.root.visible = !p.bench && !(ci && p !== ci.p && p !== ci.car && (hyp(p.x - camE[0], p.z - camE[2]) < 8 || hyp(p.x - ci.p.x, p.z - ci.p.z) < 2.4)); GX.pose(p, { T, hasB: ball.owner === p, bx: ball.x, bz: ball.z, sad: p.team === sadTeam, wind: p === ctrl && btn.shoot ? btn.charge : U2.on && p === U2.c && U2.shoot ? U2.charge : 0 }); }
  GX.setBall(ball, ball.sup ? ball.sup.c[0] : ball.rpc || null);
  let aura = null; if (ci) { const cc = ci.kind === 'shot' || ci.kind === 'save' ? (ci.T || ci.p.d.tech).c.map(hex) : [hex(EL[ci.p.d.el].c)]; aura = { x: ci.p.x, z: ci.p.z, c: cc[0], c2: cc[1], k: Math.min(1, ci.t / ci.dur) }; }
  const showC = S.user && ctrl && S.mode === 'play';
  GX.drawMarks({ T, ctrl: showC ? ctrl : null, pass: showC && passT && ball.owner === ctrl ? passT : null, charge: showC && btn.shoot && ball.owner === ctrl ? btn.charge + .01 : 0, rings: U2.on && U2.c && S.mode === 'play' ? [{ x: U2.c.x, z: U2.c.z, r: 1.25 + Math.sin(T * 6) * .08, c: [.78, .5, 1], l: .95, m: 1 }].concat(rings) : rings, props, aura });
  const sp = []; for (const p of P) if (p.avT > T) { const rem = p.avT - T, key = p.d.id === 'kaito' ? 'dual' : (SPIRIT_ID[p.d.id] || p.d.el); sp.push({ id: key + p.team, key, x: p.x - p.fx * 1.9, y: p.y * SC + 2.1, z: p.z - p.fz * 1.9, ang: Math.atan2(-p.fz, p.fx), k: clamp(Math.min((15 - rem) * 2.2, rem * 2), 0, 1), strike: clamp(p.kick / .4, 0, 1), chg: p.chg }); }
  GX.updateSpirits(sp, T);
  GX.updParts(dt); GX.render(T, S.exc); drawKspr(dt);
  const fxOn = !!ci && S.mode === 'play'; if (fxOn !== syncScene.fx) { syncScene.fx = fxOn; if (fxOn) $('#app').style.setProperty('--ec', (ci.T || ci.p.d.tech).c[0]); $('#app').classList.toggle('cine', fxOn); }
  const cw = GX.E.w, chh = GX.E.h; for (let i = popEls.length - 1; i >= 0; i--) { const o = popEls[i]; o.t += dt; const s = GX.project(o.x, o.y + o.t * 1.5, o.z); if (o.t > 1.1 || !s) { o.el.remove(); popEls.splice(i, 1); continue; } o.el.style.transform = `translate(-50%,-50%) translate(${s[0] * cw}px,${s[1] * chh}px)`; o.el.style.opacity = Math.min(1, (1.1 - o.t) * 3); }
}

/* ============ HUD ============ */
function hudScore() { $('#sA').textContent = S.score[0]; $('#sB').textContent = S.score[1]; GX.scoreboard(S.score[0], S.score[1], S.golden ? 'But en or' : th.n, oppName()); }
let hudWho = null, hudT = 0; const radar = $('#radar'), rx = radar.getContext('2d');
function hud(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = .1; const c = Math.min(HALF * 2, S.clock), m = Math.floor(c / 60), s = Math.floor(c % 60); $('#clock').textContent = S.golden ? 'But en or' : (S.half === 1 ? '1re' : '2e') + ' · ' + m + ':' + String(s).padStart(2, '0');
  $('#enA').style.width = S.en[0] / 2 + '%'; $('#enB').style.width = S.en[1] / 2 + '%'; $('#enA').parentNode.classList.toggle('full', S.en[0] >= 100); if (S.zone) for (let t = 0; t < 2; t++) { const el = $(t ? '#znB' : '#znA'); el.style.width = (S.zoneT[t] > 0 ? S.zoneT[t] / 9 * 100 : S.zone[t]) + '%'; el.parentNode.classList.toggle('on', S.zoneT[t] > 0); }
  if (ctrl && ctrl !== hudWho) { hudWho = ctrl; $('#whoI').src = formFace(ctrl); $('#whoN').textContent = ctrl.d.n + (ctrl.form === 'ange' ? ' · Ange' : ctrl.form === 'demon' ? ' · Démon' : ''); $('#whoE').textContent = EL[ctrl.d.el].g + ' ' + EL[ctrl.d.el].n + ' · ' + ctrl.d.tech.n + (ctrl.d.tech2 ? ' / ' + ctrl.d.tech2.n : ''); }
  const has = ctrl && ball.owner === ctrl; $('#bP').firstChild.textContent = has ? 'Passe' : 'Changer'; $('#bS').firstChild.textContent = has ? 'Tir' : 'Tacle'; $('#bA').firstChild.textContent = ctrl && ctrl.d.id === 'kaito' && ctrl.form !== 'ultime' ? 'Éveil' : 'Esprit'; $('#bT').classList.toggle('rdy', has ? S.en[0] >= 100 : S.en[0] >= 60 && !!ball.owner && ball.owner.team === 1); const bk = has && !S.auto ? bestKind(ctrl) : -1; $('#bT').firstChild.textContent = has ? (bk === 2 ? 'Combo' : bk === 1 ? 'Ultime' : 'Technique') : 'Défense'; $('#bT').classList.toggle('ult', bk > 0); if (bk > hud.bk && bk > 0) comment(bk === 2 ? 'combo' : 'ult', 1); hud.bk = bk;
  if (U2.on) hud2(); $('#bD').classList.toggle('cd', !!ctrl && ctrl.dashCd > 0); const bA = $('#bA'); bA.classList.toggle('rdy', S.av[0] >= 100); bA.style.setProperty('--f', S.av[0] + '%');
  const W = radar.width, H = radar.height, X = v => (v + FL) / (2 * FL) * W, Z = v => (v + FW) / (2 * FW) * H; rx.clearRect(0, 0, W, H); rx.strokeStyle = 'rgba(255,255,255,.5)'; rx.lineWidth = 1; rx.strokeRect(.5, .5, W - 1, H - 1); rx.beginPath(); rx.moveTo(W / 2, 0); rx.lineTo(W / 2, H); rx.stroke(); rx.beginPath(); rx.arc(W / 2, H / 2, H * .13, 0, 7); rx.stroke();
  for (const p of P) { if (p.bench) continue; rx.fillStyle = p === ctrl || p === U2.c ? '#fff' : p.team ? '#b48aff' : '#ffd23a'; rx.beginPath(); rx.arc(X(p.x), Z(p.z), p === ctrl ? 3.6 : 2.6, 0, 7); rx.fill(); } rx.fillStyle = '#fff'; rx.fillRect(X(ball.x) - 1.5, Z(ball.z) - 1.5, 3, 3);
}

/* ============ écrans ============ */
const scr = ['title', 'setup', 'squad', 'badges', 'pause', 'end', 'season', 'subs', 'editor', 'shop'];
function show(id) { for (const s of scr) $('#' + s).hidden = s !== id; $('#hud').hidden = id !== null; }
const DAILY = [
  ['Marque 3 buts dans un match', () => S.score[0] >= 3], ['Gagne un match sans encaisser de but', () => S.score[0] > S.score[1] && S.score[1] === 0],
  ['Gagne 6 duels dans un match', () => S.stats.duels >= 6], ['Réussis une tête, une volée ou un retourné', () => (S.stats.air || 0) >= 1],
  ['Lance 3 techniques dans un match', () => S.stats.tech >= 3], ['Gagne un match en niveau Légende', () => S.diff === 2 && S.score[0] > S.score[1]],
  ['Réussis 15 passes dans un match', () => S.stats.pass >= 15]];
const today = () => new Date().toLocaleDateString('fr-CA');
const dailyIdx = () => { let h = 7; for (const ch of today()) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % DAILY.length; };
const dailyDone = () => !!(save.daily && save.daily.d === today());
function dailyCheck() { if (dailyDone() || !DAILY[dailyIdx()][1]()) return false; save.daily = { d: today() }; save.xp += 100; save.coins = (save.coins || 0) + 50; persist(); return true; }
function dailyShow() { const el = $('#daily'); if (!el) return; const ok = dailyDone(); el.className = ok ? 'ok' : ''; el.innerHTML = `<b>Défi du jour</b><span>${DAILY[dailyIdx()][0]}</span><em>${ok ? 'Réussi ✓' : '+100 XP'}</em>`; }
function goTitle() { U2.on = false; $('#hud').classList.remove('p2'); dailyShow(); S.duel = false; S.tuto = false; $('#tuto').hidden = true; S.season = false; S.rival = null; $('#comm').hidden = true; hideBanner(); closeDuel(); S.mode = 'title'; S.tour = false; newMatch(false); show('title'); const n = Object.keys(BADGES).filter(k => save.badges[k]).length; $('#lvl').textContent = `Niveau ${level()} · ${save.w} V · ${save.d} N · ${save.l} D · ${n}/${Object.keys(BADGES).length} succès · ${save.coins || 0} pièces`; $('#squadB small').textContent = POOL.length + ' joueurs, ' + (POOL.length - 11) + ' remplaçants'; $('#tourB small').textContent = save.tour ? TOUR[save.tour][0] + ' à jouer' : '4 tours vers le trophée'; $('#tLv').style.setProperty('--xp', (level() >= 20 ? 100 : (save.xp % 200) / 2) + '%'); $('#tLv').title = (save.xp % 200) + ' / 200 XP'; $('#tLvN').textContent = level(); $('#tRec').textContent = 'Niveau ' + level() + ' · ' + save.w + ' V · ' + save.d + ' N · ' + save.l + ' D · ' + n + '/' + Object.keys(BADGES).length + ' succès'; $('#tCoin').textContent = save.coins || 0; }
function goSetup(tour) { audio(); sfx.ui(); U2.on = false; S.duel = false; S.season = false; S.oppI = Math.min(RIVALS.length - 1, save.opp || 0); S.rival = !tour && S.oppI ? RIVALS[S.oppI] : null; refreshRivals(); S.tour = !!tour; S.mode = 'setup'; if (tour) { const t = TOUR[save.tour]; S.diff = t[1]; S.stad = t[2]; useStadium(S.stad); } $('#setup').classList.toggle('tour', S.tour); $('#suH').textContent = tour ? 'Tournoi · ' + TOUR[save.tour][0] : 'Avant le coup d’envoi'; $('#suP').textContent = tour ? `${TH[S.stad].n}, niveau ${DIFFS[S.diff].n}. Les Élus se renforcent à chaque tour.` : 'Deux mi-temps de 90 secondes. Remplis la jauge d’énergie pour déclencher une technique.'; buildRoster(); updSetup(); show('setup'); }
function useStadium(i) { if (th === TH[i] && GX.E.th === th) return; th = TH[i]; GX.buildStadium(th); GX.clearParts(); }
/* ---------- entrée des joueurs dans le stade ---------- */
const WK = { t: 0, shot: -1, list: [], cam: null, fwT: 0, txt: '' };
function wkText(t, s) { const el = $('#wk'); if (WK.txt === t + s) return; WK.txt = t + s; $('#wkT').textContent = t; $('#wkS').textContent = s; $('#wkS').hidden = !s; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
function anthem() { if (!AC) return; const N = [[392, 0, .3], [523, .3, .3], [659, .6, .3], [784, .9, .7], [659, 1.6, .25], [784, 1.85, .25], [880, 2.1, .5], [784, 2.6, .9], [659, 3.6, .3], [784, 3.9, .3], [1047, 4.2, 1.4]];
  for (const [f, d, l] of N) { tone(f, l, 'sawtooth', .045, 0, d); tone(f / 2, l, 'square', .03, 0, d); tone(f * 1.5, l, 'triangle', .02, 0, d); } noise(.9, .35, 260); noise(.9, .3, 260, 4.2); }
function walkIntro() {
  const side = t => P.filter(p => p.team === t && !p.bench).sort((a, b) => a.i - b.i), A = side(0), B = side(1), cap = A.find(p => p.i === S.capI) || A[0], oA = [cap, ...A.filter(p => p !== cap)], n = Math.max(A.length, B.length), v = 5.6, zl = 2.2, z0 = FW - .4;
  WK.t = 0; WK.shot = -1; WK.list = []; WK.fwT = 0; WK.txt = ''; WK.n = n;
  for (let k = 0; k < n; k++) for (const [t, arr] of [[0, oA], [1, B]]) { const p = arr[k]; if (!p) continue; const sx = t ? .75 : -.75, x = (t ? 1 : -1) * (1.3 + (n - 1 - k) * 1.45); WK.list.push({ p, k, t, sx, x, zl, v, a: z0 - zl, b: Math.abs(x - sx), t0: .6 + k * .4, out: false }); }
  ball.owner = null; Object.assign(ball, { x: 0, y: .4, z: 0, vx: 0, vy: 0, vz: 0, passTo: null, shot: null, sup: null });
  for (const p of P) { p.y = -8; p.run = 0; p.cele = 0; p.stun = 0; p.kick = 0; }
  S.mode = 'walk'; $('#hud').hidden = true; $('#wk').hidden = false; wkText('Entrée des joueurs', th.n); anthem(); sfx.whistle(1);
}
function walkEnd() { if (S.mode !== 'walk') return; $('#wk').hidden = true; $('#hud').hidden = false; for (const p of P) { p.cele = 0; p.run = 0; } kickoff(0); vsIntro(); }
function walkTick(dt) {
  WK.t += dt; S.time += dt; const t = WK.t, gold = [1, .84, .3], vio = [.7, .4, 1];
  for (const w of WK.list) { const p = w.p, u = t - w.t0;
    if (u < 0) { p.y = -8; continue; }
    if (!w.out) { w.out = true; p.y = 0; burst(w.sx, .8, FW - .6, 26, 3.2, [[.82, .84, .92], [.55, .58, .7]], { life: 1.3, size: .9, solid: true }); burst(w.sx, 1.2, FW - .6, 14, 6, w.t ? vio : gold, { life: .5, size: .3 });
      if (w.k === 0 && !w.t) { wkText(p.d.n, 'Capitaine · Foudre FC'); for (let i = 0; i < 3; i++) bolt(w.sx + RS() * 3, 30, FW - 2 + RS() * 3, w.sx, .2, FW - .8, gold, .3); flash('#fff6c8', .25); sfx.thunder(); S.shake = .35; }
      if (w.k === 0 && w.t) wkText(p.d.n, 'Capitaine · ' + oppName()); }
    const d = u * w.v; let x, z, fx = 0, fz = 1, mv = true;
    if (d < w.a) { x = w.sx; z = FW - .4 - d; fz = -1; } else if (d < w.a + w.b) { const q = d - w.a, s = Math.sign(w.x - w.sx); x = w.sx + s * q; z = w.zl; fx = s; fz = 0; } else { x = w.x; z = w.zl; mv = false; }
    p.x = x; p.z = z; p.fx = fx; p.fz = fz; p.vx = p.vz = 0; p.run = mv ? .64 : Math.max(0, p.run - dt * 4); if (mv) p.ph += w.v * dt * 1.55;
    p.cele = !mv && t > 8.6 + (w.k % 4) * .15 && t < 9.9 ? 1 : 0; }
  // jets d'étincelles de part et d'autre du tunnel, puis feu d'artifice derrière l'alignement
  if (t < 6.8) for (const s of [-1, 1]) if (Math.random() < dt * 40) spark(s * 3.4 + RS() * .2, .2, FW - .9, RS() * .6, R(9, 14), RS() * .6, .9, .32, s < 0 ? gold : vio, { gs: 1 });
  if (t > 6.6) { WK.fwT -= dt; if (WK.fwT <= 0) { WK.fwT = R(.18, .38); const fx = RS() * 26, fy = R(13, 21), fz = -(FW + R(3, 9)), c = Math.random() < .5 ? gold : vio; burst(fx, fy, fz, 110, 13, [c, [1, 1, 1]], { life: 1.6, size: .95 }); burst(fx, fy, fz, 30, 4, [1, 1, .9], { life: .5, size: 1.4 }); if (Math.random() < .35) noise(.35, .12, 900); } }
  if (t > 6.6 && t < 7.4) for (const s of [-1, 1]) if (Math.random() < dt * 60) spark(s * (2 + WK.n * 1.45) + RS() * .3, .2, 3.8, RS(), R(10, 16), RS(), .8, .38, s < 0 ? gold : vio, { gs: 1 });
  if (crowdG && AC) crowdG.gain.value = .05 + Math.min(1, t / 7) * .12;
  // plans de caméra
  const sh = t < 3.6 ? 0 : t < 6.6 ? 1 : 2, first = sh !== WK.shot; if (first) { WK.shot = sh; WK.st = t; if (sh === 2) { wkText('Foudre FC – ' + oppName(), th.n + (S.tour ? ' · ' + TOUR[save.tour][0] : S.season ? ' · Saison' : '')); sfx.boom(); flash('#fff', .25); } }
  const q = (t - WK.st) / (sh === 0 ? 3.6 : 3), W = 2 + WK.n * 1.45;
  if (sh === 0) WK.cam = { e: [3.2 - q * 1.2, 1.35 + q * .35, FW - 7.5 + q * 1.2], c: [0, 1.7, FW - 1.2], f: .95 };
  else if (sh === 1) WK.cam = { e: [9 - q * 3, 4.2 + q * .8, 13 - q * 3], c: [-3 - q * 4, 1.1, 2.5], f: .9 };
  else { const u = t - WK.st; if (u < 2.6) { const xx = -W * .48 + u / 2.6 * W * .96; WK.cam = { e: [xx, 2.1, 8.4], c: [xx * .9, 1.55, 2], f: .82 }; } else { const v = Math.min(1, (u - 2.6) / 1.4); WK.cam = { e: [0, 3.2 + v * 3.4, 9 + W * .55], c: [0, 1.8 + v * 2.6, 0], f: 1 }; } }
  WK.cam.r = first ? 80 : 4;
  if (t > 10.6) walkEnd();
}
/* présentation des équipes façon planche de manga, avant le coup d'envoi */
function vsIntro() {
  const o = $('#vs'), row = (t, cap) => { const L = P.filter(p => p.team === t), c = L.find(p => p.i === cap) || L[0], rest = L.filter(p => p !== c).sort((x, y) => y.line - x.line || x.i - y.i).slice(0, 6), order = [...rest.slice(0, 3), c, ...rest.slice(3)];
    return order.map((p, i) => `<div class="pn${p === c ? ' big' : ''}" style="--c:${i % 2 ? (t ? '#3a1f6a' : '#1a3fa8') : (t ? '#1a1030' : '#f08a1a')};--e:${EL[p.d.el].c}"><img alt="" src="${PORT[p.d.id] || ''}"><b>${p.d.n}</b></div>`).join(''); };
  o.innerHTML = `<div class="vsrow a">${row(0, S.capI)}<i class="crest"><svg viewBox="0 0 100 116" aria-hidden="true"><path d="M50 4 94 18v38c0 28-20 46-44 56C26 102 6 84 6 56V18Z" fill="#1a3fa8" stroke="#ffd23a" stroke-width="6"/><path d="M58 18 30 64h18l-8 34 32-50H54l10-30Z" fill="#ffd23a" stroke="#0a0d28" stroke-width="3" stroke-linejoin="round"/></svg></i></div><div class="vsmid"><span>Foudre FC</span><em>VS</em><span>${oppName()}</span><small>${th.n}${S.tour ? ' · ' + TOUR[save.tour][0] : ''}</small></div><div class="vsrow b">${row(1, 9)}<i class="crest"><svg viewBox="0 0 100 116" aria-hidden="true"><path d="M50 4 92 28v60L50 112 8 88V28Z" fill="#2a1450" stroke="#c9a24a" stroke-width="6"/><path d="M18 58c10-16 22-24 32-24s22 8 32 24c-10 16-22 24-32 24S28 74 18 58Z" fill="#0a0614" stroke="#c86aff" stroke-width="4"/><circle cx="50" cy="58" r="11" fill="#c86aff"/><circle cx="50" cy="58" r="4" fill="#0a0614"/><path d="M30 20l8 10 12-14 12 14 8-10" fill="none" stroke="#c9a24a" stroke-width="5" stroke-linejoin="round"/></svg></i></div>`;
  o.hidden = false; S.mode = 'vs'; sfx.charge(); const end = () => { if (S.mode !== 'vs') return; o.hidden = true; S.mode = 'play'; sfx.whistle(1); }; o.onclick = end; clearTimeout(vsIntro.h); vsIntro.h = setTimeout(end, reduced ? 1200 : 2900);
}
function startMatch() { HALF = S.duel ? 90 : (save.half || 90); audio(); useStadium(S.stad); S.mode = 'play'; newMatch(true); if (S.duel) { S.half = 2; S.clock = HALF; S.en = [200, 0]; } $('.sb .tn.a').textContent = S.duel ? 'Kaito · buts' : 'Foudre FC'; $('.sb .tn.b').textContent = S.duel ? 'Arrêts' : oppName(); hudWho = null; hudScore(); show(null); $('#hud').classList.toggle('p2', U2.on); if (U2.on) setAuto(false); if (!S.duel && !S.tuto) { if (reduced) vsIntro(); else walkIntro(); } else sfx.whistle(1); GX.clearParts(); if (S.auto) big('Mode automatique', 'Touche Auto pour reprendre la main'); else if (U2.on) big('Match à deux', 'Joueur 1 à gauche · Joueur 2 à droite'); else if (!save.seen) { save.seen = 1; persist(); big('À toi de jouer', 'Manette à gauche, actions à droite'); } }
function pause(on) { if (on && S.mode === 'play') { S.mode = 'pause'; show('pause'); } else if (!on && S.mode === 'pause') { S.mode = 'play'; show(null); audio(); } }
/* ---------- Saison : 6 clubs, chacun affronte les autres une fois ---------- */
let tourMsgS = '';
const oppName = () => S.rival ? S.rival.n : 'Les Élus';
const sty = t => t === 1 && S.rival && S.rival.style || '';
const oppIds = () => S.rival && S.rival.ids || TEAMS[1];
const seasonClubs = s => ['Foudre FC', ...(s && s.cl ? s.cl : RIVALS.slice(0, 5).map(r => r.n))];
function newSeason() { const others = RIVALS.map((r, i) => i).slice(1).sort(() => Math.random() - .5).slice(0, 4), order = [0, ...others].sort(() => Math.random() - .5), cl = order.map(i => RIVALS[i].n), tb = {}; for (const n of ['Foudre FC', ...cl]) tb[n] = { j: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, pts: 0 }; save.season = { round: 0, order, cl, tb, done: false }; persist(); }
function simScore(sa, sb) { const g = s => { let n = 0; for (let i = 0; i < 6; i++) if (Math.random() < .2 + s * .05) n++; return n; }; return [g(sa), g(sb)]; }
function addRes(tb, A, B, ga, gb) { const a = tb[A], b = tb[B]; a.j++; b.j++; a.bp += ga; a.bc += gb; b.bp += gb; b.bc += ga; if (ga > gb) { a.g++; b.p++; a.pts += 3; } else if (ga < gb) { b.g++; a.p++; b.pts += 3; } else { a.n++; b.n++; a.pts++; b.pts++; } }
function standings() { const tb = save.season.tb; return seasonClubs(save.season).sort((x, y) => tb[y].pts - tb[x].pts || (tb[y].bp - tb[y].bc) - (tb[x].bp - tb[x].bc) || tb[y].bp - tb[x].bp); }
function seasonResult(a, b) {
  const s = save.season; if (!s || s.done) return ''; const me = RIVALS[s.order[s.round]]; addRes(s.tb, 'Foudre FC', me.n, a, b);
  const inS = seasonClubs(s), rest = RIVALS.filter(r => r !== me && inS.includes(r.n)).sort(() => Math.random() - .5); for (let i = 0; i + 1 < rest.length; i += 2) { const [x, y] = simScore(rest[i].st + rest[i].diff, rest[i + 1].st + rest[i + 1].diff); addRes(s.tb, rest[i].n, rest[i + 1].n, x, y); }
  s.round++; let msg = 'Journée ' + s.round + '/5';
  s.sc = s.sc || {}; for (const g of S.goalsLog) if (g.p) { const k = g.p.d.n + '|' + (g.team ? oppName() : 'Foudre FC'); s.sc[k] = (s.sc[k] || 0) + 1; }
  if (s.round >= 5) { s.done = true; const first = standings()[0]; if (first === 'Foudre FC') { S.champion = true; if (!save.badges.saison) { save.badges.saison = 1; S.newBadge = 'saison'; } save.xp += 150; msg = 'Champion de la saison ! +150 XP'; } else msg = 'Saison terminée : ' + (standings().indexOf('Foudre FC') + 1) + 'e'; }
  persist(); return msg;
}
function goSeason() {
  audio(); sfx.ui(); if (!save.season || (save.season.done && S.mode !== 'end')) newSeason(); const s = save.season; S.rival = null; S.duel = false; S.tour = false; newMatch(false); S.mode = 'season'; S.season = true;
  const st = standings(), tb = s.tb, next = s.done ? null : RIVALS[s.order[s.round]]; if (next && next.ids) portNeed(next.ids);
  $('#seH').textContent = s.done ? (st[0] === 'Foudre FC' ? 'Champions de la saison !' : 'Saison terminée') : 'Saison · journée ' + (s.round + 1) + ' sur 5';
  $('#seN').innerHTML = next ? `Prochain adversaire : <b>${next.n}</b> · ${TH.find(t => t.id === next.stad).n} · niveau ${DIFFS[next.diff].n}` : (st[0] === 'Foudre FC' ? 'Le trophée est à Foudre FC. Une nouvelle saison commence quand tu reviens ici.' : 'Retente ta chance : une nouvelle saison commence quand tu reviens ici.');
  $('#seT').innerHTML = '<tr><th>#</th><th>Club</th><th>J</th><th>G</th><th>N</th><th>P</th><th>Diff</th><th>Pts</th></tr>' + st.map((n, i) => { const r = tb[n], df = r.bp - r.bc; return `<tr class="${n === 'Foudre FC' ? 'me' : ''}"><td>${i + 1}</td><td>${n}</td><td>${r.j}</td><td>${r.g}</td><td>${r.n}</td><td>${r.p}</td><td>${df > 0 ? '+' : ''}${df}</td><td><b>${r.pts}</b></td></tr>`; }).join('');
  const sc = Object.entries(s.sc || {}).sort((x, y) => y[1] - x[1]).slice(0, 5); $('#seS').innerHTML = sc.length ? sc.map(([k, g], i) => { const [n, c] = k.split('|'); return `<li class="${c === 'Foudre FC' ? 'me' : ''}"><b>${i + 1}.</b> ${n} <small>${c}</small><em>${g} but${g > 1 ? 's' : ''}</em></li>`; }).join('') : '<li>Aucun but pour l’instant.</li>';
  $('#seGo').hidden = !next; show('season');
}
function playSeason() { const s = save.season, rv = RIVALS[s.order[s.round]]; S.rival = rv.n === 'Les Élus' ? null : rv; S.season = true; S.stad = Math.max(0, TH.findIndex(t => t.id === rv.stad)); S.diff = rv.diff; startMatch(); S.season = true; }
/* ---------- remplacements : 3 par match depuis la pause ---------- */
let subSel = null;
function subPlayer(p, id) {
  const d = CH[id], b = (level() - 1) * .3, st = {}; for (const k in d.st) st[k] = d.st[k] + (d.st[k] ? b : 0); for (const k in p.rigs) GX.freeRig(p.rigs[k]);
  const kit = f => Object.assign({}, homeKit(), d.kit || {}, f && f.kit || {}), o = { gk: false, num: p.i + 1 }; p.rigs = { dual: GX.buildRig(d, kit(), o) };
  if (d.forms) for (const f in d.forms) { p.rigs[f] = GX.buildRig(Object.assign({}, d, d.forms[f]), kit(d.forms[f]), o); p.rigs[f].root.visible = false; }
  Object.assign(p, { d, st, max: 5.4 + st.spd * .34, rig: p.rigs.dual, form: 'dual', formT: 0, avT: -1, yc: 0, goals: 0, assists: 0, dw: 0 }); hudWho = null; S.subsLeft--;
}
function subsPanel() {
  const on = P.filter(p => p.team === 0 && !p.gk && !p.bench), bench = POOL.filter(id => id !== 'bastien' && !P.some(p => p.team === 0 && p.d.id === id));
  const chip = (d, key, sel, sub) => `<button class="chip${sel ? ' sel' : ''}" data-k="${key}" style="--ec:${EL[d.el].c}" ${S.subsLeft <= 0 ? 'disabled' : ''}><img alt="" src="${PORT[d.id] || ''}"><b>${d.n}</b><small>${sub}</small><small>VIT ${d.st.spd} · TIR ${d.st.shot} · DEF ${d.st.def}</small></button>`;
  $('#suL').textContent = S.subsLeft > 0 ? S.subsLeft + ' changement' + (S.subsLeft > 1 ? 's' : '') + ' restant' + (S.subsLeft > 1 ? 's' : '') + ' : touche un joueur sur le terrain, puis un remplaçant.' : 'Plus de changement possible pour ce match.';
  $('#suF').innerHTML = on.map(p => chip(p.d, 'f' + P.indexOf(p), subSel === p, (p.goals ? p.goals + ' but · ' : '') + EL[p.d.el].g + ' ' + EL[p.d.el].n)).join('');
  $('#suB').innerHTML = bench.map(id => chip(CH[id], 'b' + id, false, CH[id].role + ' · ' + EL[CH[id].el].g)).join('');
  document.querySelectorAll('#subs .chip').forEach(b => b.onclick = () => { const k = b.dataset.k; sfx.ui(); if (k[0] === 'f') subSel = P[+k.slice(1)]; else if (subSel) { const old = subSel.d.n; subPlayer(subSel, k.slice(1)); pop(subSel.x, 3.6, subSel.z, old + ' ➜ ' + subSel.d.n, '#7ae0ff'); subSel = null; } subsPanel(); });
}
BICON.saison = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="#ffd23a"/><stop offset="1" stop-color="#c98a10"/></linearGradient></defs><path d="M34 14h52v24c0 18-11 32-26 34-15-2-26-16-26-34Z" fill="url(#g)" stroke="#6a4a08" stroke-width="3"/><path d="M34 22H18c0 16 8 24 18 26M86 22h16c0 16-8 24-18 26" fill="none" stroke="#ffd23a" stroke-width="6"/><rect x="54" y="72" width="12" height="16" fill="#c98a10"/><rect x="36" y="88" width="48" height="12" rx="2" fill="#2456d8" stroke="#ffd23a" stroke-width="3"/><path d="M64 26 52 46h9l-4 16 14-22h-9l5-14Z" fill="#fff"/></svg>`);
/* écran du trophée : coupe, confettis, nouveau succès */
function trophyShow() {
  const o = $('#trophy'); $('#trI').src = BICON.saison; o.hidden = false; o.classList.remove('in'); void o.offsetWidth; o.classList.add('in'); sfx.goal(); flash('#ffd23a', .5);
  for (let i = 0; i < 160; i++) spark(RS() * 20, 6 + R(10), RS() * 12, RS() * 5, R(2, 8), RS() * 5, R(2, 3.5), R(.16, .3), [[1, .82, .23], [.2, .45, 1], [1, 1, 1]][i % 3], { g: 6, solid: true, dr: .6 });
  o.onclick = () => { o.hidden = true; };
}
/* ---------- éditeur de joueur ---------- */
const ELT = { feu: ['flame', ['#ff6a2a', '#ffd23a']], terre: ['rock', ['#d09a4a', '#7a5230']], vent: ['spiral', ['#4fe0d0', '#e8fffb']], foudre: ['bolt', ['#ffd23a', '#fff6c8']], ombre: ['shadow', ['#a06aff', '#1a1030']], lumiere: ['beam', ['#fff0b8', '#ffd23a']] };
const STY = { buteur: ['Buteur', 'FW', { spd: 8, shot: 10, dri: 8, def: 4 }], dribbleur: ['Dribbleur', 'MF', { spd: 9, shot: 7, dri: 10, def: 5 }], defenseur: ['Défenseur', 'DF', { spd: 7, shot: 6, dri: 6, def: 10 }], equilibre: ['Équilibré', 'MF', { spd: 8, shot: 8, dri: 8, def: 7 }] };
const HS = { spiky: 'Piquante', short: 'Courte', long: 'Longue', bob: 'Carré', wild: 'Sauvage', twin: 'Couettes', dual: 'Bicolore' };
const HCOL = ['#16161c', '#4a2f1e', '#8b5a2b', '#e8c050', '#f4f4ff', '#ff6a1a', '#d83a3a', '#f07aa8', '#7a5ad8', '#3a7ad8', '#3fae5a', '#4fe0d0'];
const SKIN = ['#f6d2b4', '#f1c9a5', '#e0b08a', '#c89a78', '#a87450', '#7a5038'];
const EYES = ['#3b5db0', '#3aa8ff', '#3fae5a', '#ffd23a', '#ff6a1a', '#d83a3a', '#c85aff', '#8a5a34'];
/* accessoires : libellé affiché et valeur transmise au modèle 3D */
const ACC = { band: { none: null, rouge: '#d83a3a', blanc: '#f4f4ff', bleu: '#2456d8', noir: '#16161c' }, gl: { none: null, noires: '#16161c', dorees: '#e8b63a' }, sc: { none: null, orange: '#ff7a1a', bleue: '#3a7ad8', violette: '#7a3ad0' }, wg: { none: undefined, angel: 'angel', demon: 'demon', dark: 'dark' } };
const ACCN = { band: { none: 'Sans', rouge: 'Rouge', blanc: 'Blanc', bleu: 'Bleu', noir: 'Noir' }, gl: { none: 'Sans', noires: 'Noires', dorees: 'Dorées' }, sc: { none: 'Sans', orange: 'Orange', bleue: 'Bleue', violette: 'Violette' }, wg: { none: 'Sans', angel: 'Ange', demon: 'Démon', dark: 'Nuit' } };
const defaultPerso = () => ({ n: 'Mon joueur', hs: 'spiky', hc: '#ff6a1a', sk: '#f1c9a5', ey: '#3aa8ff', el: 'foudre', style: 'buteur', tn: '' });
function buildPerso(o) {
  const [fx, c] = ELT[o.el], s = STY[o.style], n = (o.n || 'Mon joueur').trim().slice(0, 14) || 'Mon joueur', tn = (o.tn || '').trim().slice(0, 24) || 'Frappe de ' + n;
  return { id: 'perso', n, role: s[1], el: o.el, skin: o.sk, hair: { s: o.hs, c: o.hc, c2: o.hs === 'dual' ? '#eef0fa' : o.hc }, eyeL: o.ey, eyeR: o.ey, band: ACC.band[o.band || 'none'], glasses: ACC.gl[o.gl || 'none'], scarf: ACC.sc[o.sc || 'none'], wingL: ACC.wg[o.wg || 'none'], wingR: ACC.wg[o.wg || 'none'], st: Object.assign({ gk: 0 }, s[2]), tech: { n: tn, pow: 72, fx, c }, tech2: { n: tn + ' Ultime', pow: 84, fx, fx2: 'bolt', c } };
}
if (save.perso) { CH.perso = buildPerso(save.perso); PORT.perso = save.persoPort || ''; if (!POOL.includes('perso')) POOL.push('perso'); }
const EDS = { o: null, rig: null, t: 0, p: null };
function edRebuild() { if (EDS.rig) GX.freeRig(EDS.rig); const d = buildPerso(EDS.o); EDS.rig = GX.buildRig(d, Object.assign({}, KA), { num: 10 }); EDS.p = { d, rig: EDS.rig, x: 0, y: 0, z: 0, fx: 1, fz: 0, run: 0, ph: 0, kick: 0, cele: 0, stun: 0, tack: 0, chg: 0, dive: 0, diveT: 0, dashT: 0, airT: 0, avT: -1, outT: -1, i: 3, team: 0 }; edForm(); }
function edForm() {
  const o = EDS.o, sw = (id, list, key) => { $(id).innerHTML = list.map(c => `<button class="sw${o[key] === c ? ' on' : ''}" style="--c:${c}" data-v="${c}" aria-label="${c}"></button>`).join(''); $(id).querySelectorAll('button').forEach(b => b.onclick = () => { o[key] = b.dataset.v; sfx.ui(); edRebuild(); }); };
  const seg = (id, map, key) => { $(id).innerHTML = Object.entries(map).map(([k, v]) => `<button aria-pressed="${o[key] === k}" data-v="${k}">${Array.isArray(v) ? v[0] : typeof v === 'object' ? v.g + ' ' + v.n : v}</button>`).join(''); $(id).querySelectorAll('button').forEach(b => b.onclick = () => { o[key] = b.dataset.v; sfx.ui(); edRebuild(); }); };
  seg('#edHs', HS, 'hs'); sw('#edHc', HCOL, 'hc'); sw('#edSk', SKIN, 'sk'); sw('#edEy', EYES, 'ey'); seg('#edEl', EL, 'el'); seg('#edSt', STY, 'style'); for (const k of ['band', 'gl', 'sc', 'wg']) { if (!o[k]) o[k] = 'none'; seg('#ed_' + k, ACCN[k], k); }
  const s = STY[o.style][2]; $('#edStats').textContent = `Vitesse ${s.spd} · Tir ${s.shot} · Dribble ${s.dri} · Défense ${s.def}`;
}
function goEditor() {
  audio(); sfx.ui(); EDS.o = Object.assign(defaultPerso(), save.perso || {}); $('#edName').value = EDS.o.n; $('#edTech').value = EDS.o.tn; S.mode = 'editor'; show('editor');
  for (const p of P) p.rig.root.visible = false; GX.setBall({ x: -80, y: -5, z: 0, rx: 0 }, null); edRebuild();
}
function editorRender(dt) {
  EDS.t += dt; const p = EDS.p; if (!p) return; GX.resize(); const a = EDS.t * .6; p.fx = Math.cos(a); p.fz = Math.sin(a); p.cele = (EDS.t % 6) > 4.6 ? 1 : 0;
  GX.pose(p, { T: EDS.t, hasB: false, bx: 5, bz: 0, sad: false }); const wide = GX.E.w > GX.E.h * 1.1;
  GX.setCamera(wide ? [9.5, 2.3, 0] : [7.5, 2.4, 0], wide ? [0, 1.45, -2.3] : [0, .35, 0], wide ? .56 : .8); GX.updParts(dt); GX.render(EDS.t, .3);
}
function edSave() {
  const o = EDS.o; o.n = $('#edName').value; o.tn = $('#edTech').value; save.perso = o; CH.perso = buildPerso(o); edRebuild();
  // portrait : gros plan de face rendu dans la page
  const p = EDS.p; p.fx = 1; p.fz = 0; p.cele = 0; GX.pose(p, { T: 1, hasB: false, bx: 5, bz: 0, sad: false }); GX.setCamera([2.7, 2.42, 0], [0, 2.3, 0], .42); GX.render(EDS.t, .3);
  const src = GX.E.renderer.domElement, c = document.createElement('canvas'), sz = Math.min(src.width, src.height) * .78; c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#1a1f4a'; x.fillRect(0, 0, 128, 128); x.drawImage(src, (src.width - sz) / 2, (src.height - sz) / 2, sz, sz, 0, 0, 128, 128);
  try { PORT.perso = save.persoPort = c.toDataURL('image/jpeg', .85); } catch (e) { }
  if (!POOL.includes('perso')) POOL.push('perso'); persist(); sfx.goal();
  $('#edMsg').textContent = lineup().includes('perso') ? CH.perso.n + ' est enregistré dans ton équipe.' : CH.perso.n + ' est enregistré : fais-le entrer dans Effectif, ou en Changements pendant un match.';
}
/* ---------- portraits 3D : un gros plan rendu par image tant que l'accueil est affiché, puis mis en cache ---------- */
const PKEY = 'foudre3d-ports', pver = () => 'p8-' + (save.equip && save.equip.kit || 'classique') + '-' + (save.perso ? JSON.stringify(save.perso).length : 0);
let portQ = null; const portNew = {};
function portraitShot(d, team) {
  const ck = d.club ? (RIVALS.find(r => r.n === d.club) || {}).kit || {} : {}, kit = Object.assign({}, team ? KB : homeKit(), d.kit || {}, ck), r = GX.buildRig(d, kit, { num: 10, gk: d.role === 'GK' }), Y = 220;
  const sl = Math.hypot(th.sun[0], th.sun[2]) || 1, ux = th.sun[0] / sl, uz = th.sun[2] / sl; // le joueur regarde vers le soleil : visage éclairé
  const p = { d, rig: r, x: 0, y: Y / SC, z: 0, fx: ux, fz: uz, run: 0, ph: 0, kick: 0, cele: 0, stun: 0, tack: 0, chg: 0, dive: 0, diveT: 0, dashT: 0, airT: 0, avT: -1, outT: -1, i: 2, team, _bn: 1e9, gk: false };
  GX.pose(p, { T: 1, hasB: false, bx: ux * 9, bz: uz * 9, sad: false }); const hy = Y + 2.2, cx = ux * 3.3 - uz * 1.3, cz = uz * 3.3 + ux * 1.3; GX.setCamera([cx, hy + .1, cz], [0, hy - .06, 0], .55); GX.setPortraitLight(true, cx, hy, cz, 0, hy, 0); GX.render(S.time, .3);
  const src = GX.E.renderer.domElement, c = document.createElement('canvas'), sz = Math.min(src.width, src.height) * .8; c.width = c.height = 160;
  c.getContext('2d').drawImage(src, (src.width - sz) / 2, (src.height - sz) / 2, sz, sz, 0, 0, 160, 160); GX.freeRig(r); GX.setPortraitLight(false); return c.toDataURL('image/jpeg', .86);
}
let portCache = {};
function portInit() {
  let cache = null; try { cache = JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch (e) { }
  portCache = cache && cache.v === pver() ? cache.p : {}; Object.assign(PORT, portCache);
  const miss = Object.keys(CH).filter(id => !CH[id].club && (id !== 'perso' || save.perso) && !portCache[id]); portQ = miss.length ? miss : null; refreshRivals();
}
/* portraits des clubs : rendus seulement quand on choisit ou affronte le club, puis gardés en cache */
function portNeed(ids) { const miss = ids.filter(id => CH[id] && !portCache[id] && !(portQ && portQ.includes(id))); if (miss.length) portQ = miss.concat(portQ || []); }
function portStep() {
  const id = portQ.shift(), d = CH[id]; try { portCache[id] = PORT[id] = portraitShot(d, TEAMS[1].includes(id) || d.club ? 1 : 0); } catch (e) { }
  if (!portQ.length) { portQ = null; if (portCache.perso) save.persoPort = portCache.perso; try { localStorage.setItem(PKEY, JSON.stringify({ v: pver(), p: portCache })); } catch (e) { } refreshRivals(); }
}
function refreshRivals() { if (typeof portNeed === 'function' && portCache) portNeed(oppIds()); const ol = $('#rivals'); if (!ol) return; ol.innerHTML = ''; oppIds().forEach(id => { const d = CH[id], e = document.createElement('span'); e.innerHTML = '<img alt="" src="' + (PORT[id] || '') + '">' + d.n + ' ' + EL[d.el].g; ol.appendChild(e); }); }
/* ---------- sauvegarde exportable ---------- */
function saveCode() { return btoa(unescape(encodeURIComponent(JSON.stringify(save)))); }
function loadCode(code) { const o = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); if (!o || typeof o !== 'object' || typeof o.xp !== 'number') throw new Error('code'); localStorage.setItem('foudre3d', JSON.stringify(o)); localStorage.removeItem(PKEY); location.reload(); }
/* ---------- boutique ---------- */
const SHOPK = { classique: ['Classique', 0, null], feu: ['Brasier', 150, { sh: '#d8401a', so: '#2a0a08', sk: '#d8401a', tr: '#ffd23a' }], eclair: ['Éclair noir', 150, { sh: '#16161c', so: '#16161c', sk: '#ffd23a', tr: '#ffd23a' }], glace: ['Glacier', 150, { sh: '#cfeaff', so: '#2456d8', sk: '#cfeaff', tr: '#2456d8' }], legende: ['Légende dorée', 300, { sh: '#e8b63a', so: '#f4f4ff', sk: '#e8b63a', tr: '#f4f4ff' }] };
const SHOPB = { classique: ['Classique', 0, ['#f6f6f8', '#16161c']], dore: ['Ballon d’or', 100, ['#ffd23a', '#7a4a08', '#3a2a00']], nuit: ['Nuit néon', 100, ['#16163a', '#4affea', '#0a3a3a']], feu: ['Boule de feu', 150, ['#ff6a1a', '#5a1008', '#5a1a00']], cristal: ['Cristal', 150, ['#e8f6ff', '#7ac8f0', '#203a50']] };
const shopEq = () => (save.equip = save.equip || { kit: 'classique', ball: 'classique' });
function homeKit() { const k = SHOPK[shopEq().kit]; return k && k[2] ? Object.assign({}, KA, k[2]) : KA; }
function applyBall() { const b = SHOPB[shopEq().ball] || SHOPB.classique; GX.setBallSkin(b[2][0], b[2][1], b[2][2]); }
function goShop() {
  audio(); sfx.ui(); S.mode = 'shop'; const own = save.owned = save.owned || {}, eq = shopEq();
  const card = (type, id, it) => { const ok = it[1] === 0 || own[type + id], on = eq[type] === id, col = type === 'kit' ? (it[2] ? [it[2].sh, it[2].so, it[2].tr] : [KA.sh, KA.so, KA.tr]) : it[2];
    return `<button class="shopc${on ? ' on' : ''}" data-t="${type}" data-i="${id}" ${!ok && (save.coins || 0) < it[1] ? 'disabled' : ''}><i class="${type}" style="--a:${col[0]};--b:${col[1]};--c:${col[2] || col[1]}"></i><b>${it[0]}</b><small>${on ? 'Équipé' : ok ? 'Équiper' : it[1] + ' pièces'}</small></button>`; };
  $('#shCoins').textContent = (save.coins || 0) + ' pièces'; $('#shK').innerHTML = Object.entries(SHOPK).map(([i, it]) => card('kit', i, it)).join(''); $('#shB').innerHTML = Object.entries(SHOPB).map(([i, it]) => card('ball', i, it)).join('');
  document.querySelectorAll('#shop .shopc').forEach(b => b.onclick = () => { const t = b.dataset.t, i = b.dataset.i, it = (t === 'kit' ? SHOPK : SHOPB)[i];
    if (!(it[1] === 0 || own[t + i])) { if ((save.coins || 0) < it[1]) return; save.coins -= it[1]; own[t + i] = 1; sfx.goal(); } else sfx.ui();
    eq[t] = i; persist(); if (t === 'ball') applyBall(); goShop(); });
  show('shop');
}
/* introduction : survol du stade, éclairs et logo, un tap la passe */
function intro() {
  if (reduced) return; const o = $('#intro'); $('#title').hidden = true; o.hidden = false; S.introT = 3.4;
  [500, 1300, 2100].forEach(t => setTimeout(() => { if (!o.hidden) { bolt(RS() * 30, 60, RS() * 30, RS() * 6, 0, RS() * 6, [1, .9, .5], 1.6); flash('#fff6c8', .35); } }, t));
  const end = () => { if (o.hidden) return; o.hidden = true; S.introT = 0; if (S.mode === 'title') $('#title').hidden = false; }; o.onclick = end; setTimeout(end, 3600);
}
/* ---------- entraînement guidé ---------- */
const FORMT = { l: [0, 3, 3], p: [[-FL + 1.3, 0], [0, 0], [10, 8]] };
const TUTO = [
  ['Déplace-toi', 'Glisse ton pouce sur la moitié gauche de l’écran (ou ZQSD / flèches) pour courir avec Kaito.'],
  ['Sprinte', 'Appuie sur le bouton Sprint (ou L) : une accélération courte, parfaite pour passer un défenseur.'],
  ['Fais une passe', 'Appuie sur Passe (ou J) : le ballon part vers Mira, entourée d’un cercle bleu.'],
  ['Tire au but', 'Maintiens Tir (ou K) pour charger. Relâche quand « Relâche ! » apparaît : c’est un tir parfait. Un appui très bref fait un lob si le gardien est sorti.'],
  ['Lance une technique', 'Ta jauge d’énergie est pleine : appuie sur Technique (ou I) quand tu as le ballon. Maintiens-la pour l’ultime.']];
function tutoReset() {
  const k = P[1], m = P[2], gk = gkOf(1); for (const p of P) Object.assign(p, { vx: 0, vz: 0, vy: 0, y: 0, stun: 0, cele: 0, dive: 0, chg: 0, dashT: 0, tack: 0, kick: 0 });
  Object.assign(P[0], { x: -FL + 1.3, z: 0, tx: -FL + 1.3, tz: 0 }); P.filter(p => p.bench).forEach((p, i) => Object.assign(p, { x: -FL + 3 + i * 2, z: FW - 1, tx: -FL + 3 + i * 2, tz: FW - 1 }));
  Object.assign(k, { x: 2, z: 0, fx: 1, fz: 0, tx: 2, tz: 0 }); Object.assign(m, { x: 12, z: 7, tx: 12, tz: 7 }); Object.assign(gk, { x: FL - 1.3, z: 0, tx: FL - 1.3, tz: 0, fx: -1, fz: 0 });
  Object.assign(ball, { x: 3.15, y: .42, z: 0, vx: 0, vy: 0, vz: 0, owner: k, noP: null, noT: 0, passTo: null, shot: null, sup: null, off: null, last: k });
  ctrl = k; S.ph = 'kick'; S.t = .5; S.cine = null; S.tuX = k.x; S.tuZ = k.z;
}
function tutoStep(i) {
  S.tutoI = i; S.tuDone = 0; const o = $('#tuto');
  if (i >= TUTO.length) { o.hidden = true; big('Entraînement réussi !', 'Tu connais toutes les commandes'); sfx.goal(); setTimeout(() => { if (S.tuto) goTitle(); }, 2600); return; }
  if (i === 4) S.en[0] = 200; $('#tuT').textContent = (i + 1) + '/' + TUTO.length + ' · ' + TUTO[i][0]; $('#tuP').textContent = TUTO[i][1];
  $('#tuD').innerHTML = TUTO.map((_, j) => `<i class="${j < i ? 'ok' : j === i ? 'on' : ''}"></i>`).join(''); o.hidden = false; o.classList.remove('in'); void o.offsetWidth; o.classList.add('in');
}
function tutoTick(dt) {
  const i = S.tutoI; if (i == null || i >= TUTO.length) return; if (S.tuDone) { S.tuDone -= dt; if (S.tuDone <= 0) { tutoReset(); tutoStep(i + 1); } return; }
  const k = P[1]; let ok = false;
  if (i === 0) ok = hyp(ctrl.x - S.tuX, ctrl.z - S.tuZ) > 6; else if (i === 1) ok = !!ctrl && ctrl.dashT > 0;
  else if (i === 2) ok = !!ball.passTo && ball.passTo.d.id === 'mira'; else if (i === 3) ok = !!ball.shot && ball.shot.team === 0 && !ball.sup;
  else if (i === 4) ok = !!S.cine && S.cine.kind === 'shot' && S.cine.p.team === 0;
  if (i === 4 && !S.cine && ball.owner !== k && !ball.sup && S.ph === 'live' && ball.owner && ball.owner.team === 1) tutoReset();
  if (ok) { S.tuDone = i === 4 ? 3.2 : 1.2; sfx.ui(); tone(1047, .25, 'triangle', .1, 0, .08); pop(ctrl.x, 4, ctrl.z, 'Bien joué !', '#7dffa0'); $('#tuD').children[i].className = 'ok'; }
}
function endMatch() {
  const snap2 = U2.on ? JSON.stringify(save) : null; tourMsgS = ''; S.champion = false; S.newBadge = null;
  $('#comm').hidden = true; S.mode = 'end'; $('#big').hidden = true; hideBanner(); closeDuel(); const a = S.score[0], b = S.score[1], r = a > b ? 'w' : a < b ? 'l' : 'd', lv0 = level(), gainXp = (r === 'w' ? 100 : r === 'd' ? 50 : 25) + a * 12 + [0, 10, 30][S.diff] + (S.tour ? 40 : 0); const coinG = (S.duel || S.tuto) ? 5 + a * 3 : (r === 'w' ? 30 : r === 'd' ? 15 : 8) + a * 5; save.coins = (save.coins || 0) + coinG; if (!S.duel) save[r]++; save.xp += gainXp; if (S.season) tourMsgS = seasonResult(a, b); if (!S.duel && !S.tuto && dailyCheck()) tourMsgS = (tourMsgS ? tourMsgS + ' · ' : '') + 'Défi du jour réussi ! +100 XP et +50 pièces';
  const nb = [], give = k => { if (!save.badges[k]) { save.badges[k] = 1; nb.push(k); } }; if (r === 'w' && !S.duel) { give('win1'); if (save.w >= 10) give('win10'); if (b === 0) give('clean'); if (S.diff === 2) give('legend'); } if (a >= 5 && !S.duel) give('goals5');
  let tourMsg = ''; if (S.tour) { if (r === 'w') { save.tour++; if (save.tour >= TOUR.length) { save.tour = 0; give('tour'); tourMsg = 'Tournoi remporté : l’Arène Céleste est ouverte.'; } else tourMsg = 'Qualifié : ' + TOUR[save.tour][0] + ' au prochain match.'; } else tourMsg = 'Éliminé de ce tour. Tu peux le retenter.'; } persist();
  $('#endT').textContent = S.duel ? (r === 'w' ? 'Duel gagné' : r === 'l' ? 'Le gardien l’emporte' : 'Égalité') : r === 'w' ? 'Victoire' : r === 'l' ? 'Défaite' : 'Match nul'; $('#endS').textContent = a + ' – ' + b; $('#endX').textContent = (tourMsgS ? tourMsgS + ' · ' : '') + '+' + gainXp + ' XP · +' + coinG + ' pièces' + (level() > lv0 ? ' · Niveau ' + level() + ' atteint, toute l’équipe progresse' : ' · Niveau ' + level()) + (tourMsg ? ' · ' + tourMsg : '');
  { const ex = $('#endX'), parts = ex.textContent.split(' · ').filter(Boolean); ex.textContent = ''; for (const t of parts) { const s = document.createElement('span'); s.textContent = t; if (/XP|pièces/.test(t)) s.className = 'k'; else if (/réussi|Niveau \d+ atteint|Qualifié|remporté|Champion/.test(t)) s.className = 'ok'; ex.appendChild(s); } }
  $('#endD').innerHTML = ''; const po = S.stats.poss, pp = Math.round(po[0] / Math.max(.001, po[0] + po[1]) * 100); for (const [k, v] of [['Possession', pp + ' %'], ['Tirs', S.stats.sh[0] + ' – ' + S.stats.sh[1]], ['Arrêts', S.stats.sv[0] + ' – ' + S.stats.sv[1]], ['Passes', S.stats.pass], ['Duels gagnés', S.stats.duels], ['Techniques', S.stats.tech]]) { const li = document.createElement('li'); li.innerHTML = '<b>' + v + '</b> ' + k; $('#endD').appendChild(li); }
  { // homme du match et buteurs
    let mvp = null, ms = -1; for (const p of P) { const s = (p.goals || 0) * 4 + (p.assists || 0) * 2.5 + (p.dw || 0) * .6 + (p.saves || 0) * .8 + (p.team === (a >= b ? 0 : 1) ? .5 : 0); if (s > ms) { ms = s; mvp = p; } }
    const parts = mvp ? [mvp.goals && mvp.goals + ' but' + (mvp.goals > 1 ? 's' : ''), mvp.assists && mvp.assists + ' passe' + (mvp.assists > 1 ? 's' : '') + ' décisive' + (mvp.assists > 1 ? 's' : ''), mvp.saves && mvp.saves + ' arrêt' + (mvp.saves > 1 ? 's' : ''), mvp.dw && mvp.dw + ' duel' + (mvp.dw > 1 ? 's' : '') + ' gagné' + (mvp.dw > 1 ? 's' : '')].filter(Boolean) : [];
    $('#endM').innerHTML = mvp ? `<img alt="" src="${formFace(mvp)}"><span><small>Homme du match</small><b>${mvp.d.n}</b><em>${mvp.team ? oppName() : 'Foudre FC'}${parts.length ? ' · ' + parts.join(' · ') : ''}</em></span>` : '';
    $('#endG').innerHTML = S.goalsLog.map(g => `<span class="${g.team ? 'b' : 'a'}">⚽ ${g.p ? g.p.d.n : 'But contre son camp'} ${g.min}</span>`).join(''); }
  $('#endB').innerHTML = nb.map(k => `<span><img alt="" src="${BICON[BADGES[k][1]]}">${BADGES[k][0]}</span>`).join(''); $('#again').textContent = S.season ? 'Voir le classement' : S.tour && r === 'w' && save.tour ? 'Tour suivant' : 'Rejouer'; $('#xpB').style.width = (save.xp % 200) / 2 + '%'; show('end'); if (snap2) { for (const k of Object.keys(save)) delete save[k]; Object.assign(save, JSON.parse(snap2)); persist(); $('#endT').textContent = a > b ? 'Joueur 1 gagne !' : a < b ? 'Joueur 2 gagne !' : 'Match nul'; $('#endX').textContent = 'Match à deux · Foudre FC (joueur 1) contre ' + oppName() + ' (joueur 2)'; $('#endB').innerHTML = ''; $('#again').textContent = 'Revanche'; S.champion = false; } if (S.champion) trophyShow(); if (r === 'w' || snap2) sfx.goal();
}
/* --- préparation du match --- */
function buildRoster() { const rl = $('#roster'); rl.innerHTML = ''; lineup().forEach((id, i) => { const d = CH[id], b = document.createElement('button'); b.className = 'card'; b.disabled = i === 0; b.style.setProperty('--ec', EL[d.el].c); b.innerHTML = `<img alt="" src="${face(id)}"><b>${d.n}</b><small>${i === 0 ? 'GK' : ['', 'DF', 'MF', 'FW'][FORMS[S.form].l[i]]} · ${EL[d.el].g} ${EL[d.el].n}</small><small class="tk">${d.tech.n}${d.tech2 ? ' · ' + d.tech2.n : ''}</small>`; b.onclick = () => { S.cap = i; sfx.ui(); updSetup(); }; rl.appendChild(b); }); }
function buildSetup() {
  const sl = $('#stads'); TH.forEach((t, i) => { const b = document.createElement('button'); b.className = 'opt'; b.style.setProperty('--a', t.sky[1]); b.style.setProperty('--b', t.p[0]); b.innerHTML = '<i></i><span><b>' + t.n + '</b><small></small></span>'; b.onclick = () => { S.stad = i; sfx.ui(); useStadium(i); updSetup(); }; sl.appendChild(b); });
  const fl = $('#forms'); FORMS.forEach((f, i) => { const b = document.createElement('button'); b.innerHTML = f.n + '<small>' + f.d + '</small>'; b.onclick = () => { S.form = i; sfx.ui(); buildRoster(); updSetup(); }; fl.appendChild(b); });
  const ql = $('#opps'); RIVALS.forEach((r, i) => { const b = document.createElement('button'); b.className = 'opt'; b.style.setProperty('--a', r.kit.sh || '#2a1450'); b.style.setProperty('--b', r.kit.sk || '#c86aff'); b.innerHTML = '<i></i><span><b>' + r.n + '</b><small>' + (r.style ? STYLES[r.style] : 'Le Clan de Kaito Zéro') + ' · ' + TH.find(t => t.id === r.stad).n + '</small></span>'; b.onclick = () => { S.oppI = i; save.opp = i; persist(); sfx.ui(); S.rival = i ? r : null; refreshRivals(); updSetup(); }; ql.appendChild(b); });
  const dl = $('#diffs'); DIFFS.forEach((d, i) => { const b = document.createElement('button'); b.textContent = d.n; b.onclick = () => { S.diff = i; sfx.ui(); updSetup(); }; dl.appendChild(b); });
  const ol = $('#rivals'); oppIds().forEach(id => { const d = CH[id], e = document.createElement('span'); e.innerHTML = '<img alt="" src="' + (PORT[id] || '') + '">' + d.n + ' ' + EL[d.el].g; ol.appendChild(e); });
}
function updSetup() { const press = (sel, v) => [...$(sel).children].forEach((b, i) => b.setAttribute('aria-pressed', i === v)); press('#forms', S.form); press('#stads', S.stad); press('#diffs', S.diff); press('#opps', S.oppI || 0); press('#roster', S.cap); press('#durs', [60, 90, 120].indexOf(save.half || 90)); press('#fmt', S.fmt === 5 ? 1 : 0); press('#offs', S.offside ? 1 : 0);
  [...$('#stads').children].forEach((b, i) => { const t = TH[i], ok = stadOpen(t); b.disabled = !ok; b.querySelector('small').textContent = ok ? t.d : t.id === 'celeste' ? `Gagne le tournoi ou ${t.lock} matchs (${save.w}/${t.lock}).` : `Se débloque à ${t.lock} victoires (${save.w}/${t.lock}).`; }); }
/* --- effectif : échange titulaires et remplaçants --- */
let sqSel = null;
function squadPanel() { const L = lineup(), bench = POOL.filter(id => !L.includes(id)), chip = (id, i, on) => { const d = CH[id]; return `<button class="chip${sqSel === id ? ' sel' : ''}" data-id="${id}" ${i === 0 && on ? 'disabled' : ''} style="--ec:${EL[d.el].c}"><img alt="" src="${PORT[id] || ''}"><b>${d.n}</b><small>${on ? (i === 0 ? 'GK' : ['', 'DF', 'MF', 'FW'][FORMS[S.form].l[i]]) : d.role} · ${EL[d.el].g}</small><small>VIT ${d.st.spd} · TIR ${d.st.shot} · DRI ${d.st.dri} · DEF ${d.st.def}</small></button>`; };
  $('#sqField').innerHTML = L.map((id, i) => chip(id, i, true)).join(''); $('#sqBench').innerHTML = bench.map(id => chip(id, 0, false)).join('');
  document.querySelectorAll('#squad .chip').forEach(b => b.onclick = () => { const id = b.dataset.id; sfx.ui(); if (!sqSel) sqSel = id; else if (sqSel === id) sqSel = null; else { const a = L.indexOf(sqSel), c = L.indexOf(id); if (a >= 0 && c >= 0) { L[a] = id; L[c] = sqSel; } else if (a >= 0) L[a] = id; else if (c >= 0) L[c] = sqSel; sqSel = null; persist(); } squadPanel(); }); }
function badgesPanel() { $('#bdList').innerHTML = Object.keys(BADGES).map(k => `<li class="${save.badges[k] ? 'on' : ''}"><img alt="" src="${BICON[BADGES[k][1]]}"><b>${BADGES[k][0]}</b><small>${save.badges[k] ? 'Obtenu' : 'À décrocher'}</small></li>`).join(''); }

/* ============ entrées ============ */
const stick = $('#stick'), nub = stick.firstElementChild; let sid = null, sx0 = 0, sy0 = 0;
const pz = $('#padzone'); pz.addEventListener('pointerdown', e => { if (sid !== null) return; sid = e.pointerId; sx0 = e.clientX; sy0 = e.clientY; pz.setPointerCapture(sid); const r = $('#app').getBoundingClientRect(); stick.style.left = (sx0 - r.left) + 'px'; stick.style.top = (sy0 - r.top) + 'px'; stick.classList.add('on'); audio(); });
pz.addEventListener('pointermove', e => { if (e.pointerId !== sid) return; let dx = e.clientX - sx0, dy = e.clientY - sy0; const l = hyp(dx, dy), m = 52; if (l > m) { dx *= m / l; dy *= m / l; } nub.style.transform = `translate(${dx}px,${dy}px)`; if (!S.auto) { jr.y = -dy / m; jr.x = dx / m; } });
const sEnd = e => { if (e.pointerId !== sid) return; sid = null; jr.x = jr.y = 0; nub.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; }; pz.addEventListener('pointerup', sEnd); pz.addEventListener('pointercancel', sEnd);
function bind(id, down, up) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); audio(); b.classList.add('dn'); down(); }); const u = () => { b.classList.remove('dn'); if (up) up(); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('pointerleave', u); b.addEventListener('contextmenu', e => e.preventDefault()); }
function setSpeed(n) { S.speed = n; $('#bSpd').textContent = '×' + n; $('#bSpd').setAttribute('aria-pressed', n > 1); }
function setAuto(v) { S.auto = v; setSpeed(1); $('#bSpd').hidden = !v; $('#bAuto').setAttribute('aria-pressed', v); $('#hud').classList.toggle('auto', v); $('#mAuto').setAttribute('aria-pressed', v); $('#mMan').setAttribute('aria-pressed', !v); joy.x = joy.z = jr.x = jr.y = 0; btn.shoot = false; if (v && DU && !DU.done) duelPick(Math.random() < .5 ? 'L' : 'R'); }
$('#bSpd').onclick = () => { sfx.ui(); setSpeed(S.speed === 1 ? 2 : S.speed === 2 ? 5 : 1); }; $('#bAuto').onclick = () => { audio(); sfx.ui(); setAuto(!S.auto); }; $('#mAuto').onclick = () => { sfx.ui(); setAuto(true); }; $('#mMan').onclick = () => { sfx.ui(); setAuto(false); };
bind('#bP', actPass); bind('#bS', actShootDown, actShootUp); bind('#bD', actDash); bind('#bT', () => { btn.tT = performance.now(); }, () => { if (!btn.tT) return; const h = performance.now() - btn.tT > 320; btn.tT = 0; actTech(h); }); bind('#bA', actSpirit);
bind('#c2P', p2Pass); bind('#c2S', p2ShootDown, p2ShootUp); bind('#c2D', p2Dash); bind('#c2T', p2Tech); bind('#c2A', p2Spirit);
{ const st2 = $('#stick2'), nub2 = st2.firstElementChild, pz2 = $('#padzone2'); let sx2 = 0, sy2 = 0;
  pz2.addEventListener('pointerdown', e => { if (U2.sid !== null) return; U2.sid = e.pointerId; sx2 = e.clientX; sy2 = e.clientY; pz2.setPointerCapture(U2.sid); const r = $('#app').getBoundingClientRect(); st2.style.left = (sx2 - r.left) + 'px'; st2.style.top = (sy2 - r.top) + 'px'; st2.classList.add('on'); audio(); });
  pz2.addEventListener('pointermove', e => { if (e.pointerId !== U2.sid) return; let dx = e.clientX - sx2, dy = e.clientY - sy2; const l = hyp(dx, dy), m = 52; if (l > m) { dx *= m / l; dy *= m / l; } nub2.style.transform = `translate(${dx}px,${dy}px)`; U2.jr.y = -dy / m; U2.jr.x = dx / m; });
  const e2 = e => { if (e.pointerId !== U2.sid) return; U2.sid = null; U2.jr.x = U2.jr.y = 0; nub2.style.transform = ''; st2.classList.remove('on'); st2.style.left = st2.style.top = ''; }; pz2.addEventListener('pointerup', e2); pz2.addEventListener('pointercancel', e2); }
$('#duo').onclick = () => go2P();
function kjoy() { if (U2.on) { const v = (u, d, r, lf) => { const x = (key[u] ? 1 : 0) - (key[d] ? 1 : 0), z = (key[r] ? 1 : 0) - (key[lf] ? 1 : 0), l = hyp(x, z) || 1; return [x / l, z / l]; }; if (sid === null) { const a = v('KeyW', 'KeyS', 'KeyD', 'KeyA'); jr.y = a[0]; jr.x = a[1]; } if (U2.sid === null) { const b = v('ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft'); U2.jr.y = b[0]; U2.jr.x = b[1]; } return; } if (sid !== null || S.auto) return; const x = (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0), z = (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), l = hyp(x, z) || 1; jr.y = x / l; jr.x = z / l; }
addEventListener('keydown', e => {
  if (S.mode === 'walk') { walkEnd(); e.preventDefault(); return; }
  if (S.ph === 'replay' && S.mode === 'play') { endReplay(); e.preventDefault(); return; }
  if (DU && S.mode === 'play') { if (e.code === 'ArrowLeft' || e.code === 'KeyA') duelPick('L'); else if (e.code === 'ArrowRight' || e.code === 'KeyD') duelPick('R'); else if (e.code === 'ArrowUp' || e.code === 'Space' || e.code === 'KeyI') duelPick('T'); e.preventDefault(); return; }
  if (e.repeat) { if (S.mode === 'play') e.preventDefault(); return; } key[e.code] = 1;
  if (S.mode === 'play' && U2.on) { audio(); keys2P(e.code); if (/Arrow|Space/.test(e.code)) e.preventDefault(); kjoy(); }
  else if (S.mode === 'play') { audio(); if (e.code === 'KeyJ' || e.code === 'Space') actPass(); else if (e.code === 'KeyK') actShootDown(); else if (e.code === 'KeyL' || e.code === 'ShiftLeft') actDash(); else if (e.code === 'KeyI') actTech(false); else if (e.code === 'KeyY') actTech(true); else if (e.code === 'KeyE') actSpirit(); else if (e.code === 'KeyH') actTackle(); else if (e.code === 'KeyC') cycleCam(); else if (e.code === 'KeyO') setAuto(!S.auto); else if (e.code === 'KeyU' && S.auto) setSpeed(S.speed === 1 ? 2 : S.speed === 2 ? 5 : 1); else if (e.code === 'Escape' || e.code === 'KeyP') pause(true); if (/Arrow|Space/.test(e.code)) e.preventDefault(); kjoy(); }
  else if (S.mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) pause(false);
});
addEventListener('pointerdown', () => { if (S.ph === 'replay' && S.mode === 'play') endReplay(); }, true);
addEventListener('keyup', e => { key[e.code] = 0; if (U2.on) { if (e.code === 'KeyG') actShootUp(); if (e.code === 'KeyL') p2ShootUp(); } else if (e.code === 'KeyK') actShootUp(); kjoy(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { walkEnd(); pause(true); } });
$('#wk').addEventListener('pointerdown', e => { e.preventDefault(); walkEnd(); });
$('#bPause').onclick = () => pause(true); $('#play').onclick = () => goSetup(false); $('#tourB').onclick = () => goSetup(true); $('#seasonB').onclick = () => goSeason(); $('#seGo').onclick = () => playSeason(); $('#seBack').onclick = () => { sfx.ui(); goTitle(); };
$('#subB').onclick = () => { if (S.duel) return; sfx.ui(); subSel = null; subsPanel(); show('subs'); }; $('#suBack').onclick = () => { sfx.ui(); show('pause'); };
$('#editB').onclick = () => goEditor(); $('#edSave').onclick = () => edSave(); $('#edBack').onclick = () => { sfx.ui(); if (EDS.rig) { GX.freeRig(EDS.rig); EDS.rig = null; EDS.p = null; } $('#edMsg').textContent = ''; goTitle(); };
$('#shopB').onclick = () => goShop(); $('#shBack').onclick = () => { sfx.ui(); goTitle(); };
$('#tutoB').onclick = () => { audio(); sfx.ui(); S.tuto = true; S.duel = false; S.tour = false; S.season = false; S.rival = null; setAuto(false); startMatch(); tutoStep(0); };
$('#tuSkip').onclick = () => { sfx.ui(); tutoStep((S.tutoI || 0) + 1); };
$('#duelB').onclick = () => { audio(); sfx.ui(); S.duel = true; S.tuto = false; S.tour = false; startMatch(); if (!save.seenDuel) { save.seenDuel = 1; persist(); big('Duel de tirs', '90 secondes pour marquer un maximum de buts'); } }; $('#go').onclick = () => { if (!S.tour && !S.season) S.rival = S.oppI ? RIVALS[S.oppI] : null; startMatch(); }; $('#back').onclick = () => { sfx.ui(); goTitle(); }; $('#resume').onclick = () => pause(false); $('#quit').onclick = () => goTitle(); $('#menu').onclick = () => goTitle();
$('#again').onclick = () => { if (S.season) goSeason(); else if (S.tour) goSetup(true); else startMatch(); };
$('#squadB').onclick = () => { audio(); sfx.ui(); S.mode = 'squad'; sqSel = null; squadPanel(); show('squad'); }; $('#sqBack').onclick = () => { sfx.ui(); goTitle(); };
$('#svCopy').onclick = () => { const t = $('#svOut'); t.value = saveCode(); t.hidden = false; t.select(); const ok = () => { $('#svMsg').textContent = 'Code copié. Garde-le dans tes notes pour retrouver ta progression.'; }; try { navigator.clipboard.writeText(t.value).then(ok, () => { $('#svMsg').textContent = 'Sélectionne le code ci-dessous et copie-le.'; }); } catch (e) { $('#svMsg').textContent = 'Sélectionne le code ci-dessous et copie-le.'; } };
$('#svLoad').onclick = () => { try { loadCode($('#svIn').value); } catch (e) { $('#svMsg').textContent = 'Ce code ne fonctionne pas : vérifie qu’il est complet.'; } };
$('#badgeB').onclick = () => { audio(); sfx.ui(); S.mode = 'badges'; badgesPanel(); show('badges'); }; $('#bdBack').onclick = () => { sfx.ui(); goTitle(); };
$('#snd').onclick = function () { muted = !muted; save.mute = muted ? 1 : 0; persist(); if (MG) MG.gain.value = muted ? 0 : .6; this.textContent = 'Son : ' + (muted ? 'coupé' : 'activé'); }; $('#snd').textContent = 'Son : ' + (muted ? 'coupé' : 'activé');
const QN = ['fluide', 'équilibrée', 'maximale']; let quality = save.q === undefined ? 1 : save.q, qFixed = save.q !== undefined;
function setQ(q) { quality = q; GX.setQuality(q); $('#qual').textContent = 'Image : ' + QN[q]; }
$('#qual').onclick = () => { setQ((quality + 1) % 3); qFixed = true; save.q = quality; persist(); };

/* ============ démarrage et boucle ============ */
$('#hero').src = ART.dual; $('#pauseArt').src = ART.idle; GX.init($('#gl')); setQ(quality);
[...$('#durs').children].forEach((b, i) => b.onclick = () => { save.half = [60, 90, 120][i]; persist(); sfx.ui(); updSetup(); });
[...$('#fmt').children].forEach((b, i) => b.onclick = () => { S.fmt = i ? 5 : 11; save.fmt = S.fmt; persist(); sfx.ui(); updSetup(); });
[...$('#offs').children].forEach((b, i) => b.onclick = () => { S.offside = !!i; save.offside = i; persist(); sfx.ui(); updSetup(); });
const CAMN = ['derrière le joueur', 'retransmission', 'rapprochée']; function cycleCam() { S.camMode = (S.camMode + 1) % 3; save.cam = S.camMode; persist(); $('#camB').textContent = 'Caméra : ' + CAMN[S.camMode]; if (S.mode === 'play') pop(ball.x, 3, ball.z, 'Caméra ' + CAMN[S.camMode], '#fff'); }
$('#camB').textContent = 'Caméra : ' + CAMN[S.camMode]; $('#camB').onclick = cycleCam;
/* manette (API Gamepad) : A passe, X tir, B sprint, Y technique, RB esprit, LB tacle, Select auto, Start pause */
const GP = { prev: [], had: false };
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null, gp2 = null; for (const g of pads) if (g && g.connected) { if (!gp) gp = g; else if (!gp2) gp2 = g; } if (gp2 && U2.on) pad2(gp2); if (!gp) return;
  const dz = v => Math.abs(v) < .2 ? 0 : v, x = dz(gp.axes[0] || 0), y = dz(gp.axes[1] || 0); if (sid === null && !S.auto && (x || y || GP.had)) { jr.x = x; jr.y = -y; GP.had = !!(x || y); }
  const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), dn = i => b(i) && !GP.prev[i], up = i => !b(i) && GP.prev[i];
  if (S.mode === 'play') { if (DU) { if (dn(14)) duelPick('L'); if (dn(15)) duelPick('R'); if (dn(3) || dn(12)) duelPick('T'); }
    else { if (dn(0)) actPass(); if (dn(2)) actShootDown(); if (up(2)) actShootUp(); if (dn(1)) actDash(); if (dn(4)) actTackle(); if (dn(5)) actSpirit(); if (dn(8)) setAuto(!S.auto);
      if (dn(3)) btn.tT = performance.now(); if (up(3) && btn.tT) { const h = performance.now() - btn.tT > 320; btn.tT = 0; actTech(h); } }
    if (dn(9)) pause(true); } else if (S.mode === 'pause' && dn(9)) pause(false);
  GP.prev = gp.buttons.map(o => o.pressed);
} GX.buildStadium(th); buildSetup(); setAuto(false); goTitle(); applyBall(); intro(); portInit();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { GX.buildStadium(th); hudScore(); });
let last = performance.now(), slowT = 0;
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; pollPad(); if (portQ && portQ.length && (S.mode === 'title' || S.mode === 'setup' || S.mode === 'season')) portStep();
  if (S.mode !== 'pause' && S.mode !== 'end' && S.mode !== 'vs' && S.mode !== 'editor' && S.mode !== 'walk') { const n = S.mode === 'play' && S.auto && !DU ? S.speed : 1; for (let i = 0; i < n; i++) tick(dt); }
  if (S.mode === 'editor') editorRender(dt); else if (S.mode !== 'vs') { if (S.mode === 'walk') walkTick(dt); } if (S.mode !== 'editor' && S.mode !== 'vs') syncScene(S.mode === 'pause' ? 0 : dt); if (S.mode === 'play') { hud(dt); if (S.tuto) tutoTick(raw); }
  if (!qFixed && quality > 0 && S.mode === 'play' && !document.hidden && raw < .5) { slowT = raw > 1 / 22 ? slowT + raw : Math.max(0, slowT - raw * 2); if (slowT > 5) { slowT = 0; setQ(quality - 1); } } // qualité auto-adaptative
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame); $('#boot').hidden = true;
window.__S = S; window.__dbg = { doLob, zoneAdd, actShootUp, get btn() { return btn; }, walkTick, walkEnd, get WK() { return WK; }, U2, go2P, p2Pass, p2ShootDown, p2ShootUp, get P() { return P; }, ball, tick, syncScene, isOff, restart, doPass, duelApply, duel, foul, doThrough, goSeason, playSeason, portStep, get portQ() { return portQ; }, startMatch, goSetup, startTech, spiritUse, endMatch, GX, get ctrl() { return ctrl; } };
