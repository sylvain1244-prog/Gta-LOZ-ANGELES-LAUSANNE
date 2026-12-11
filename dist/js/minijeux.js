// v54 : « Mini-jeux de l'histoire ». Dix petits jeux posés au cœur des missions du Mode Histoire,
// tous liés à un lieu de Lausanne ou de la Riviera :
//  Lausanne  · Le sceau du Notaire (Chapitre 1, Cathédrale) · La mélodie du Grand-Pont (Chronique I)
//            · Le chiffre du Comptable (Chronique II) · Le penalty du Foudre FC (Chronique III)
//            · Le relais de l'Architecte (Chronique IV)
//  Riviera   · Le cadenas du cabanon (Villeneuve, v4) · La barque dans la nuit (Villeneuve, v5)
//            · La dernière main (Montreux, m3b) · Vendanges éclair (Montreux, m4)
//            · L'interrogatoire (Vevey, ve3b) · Le coffre du château (Vevey, ve4)
// Une défaite ne bloque jamais l'histoire : on peut réessayer ou continuer sans le bonus.
// Tous les jeux se rejouent depuis le menu (Mini-jeux · « Mini-jeux de l'histoire »). Records : localStorage 'lzs-mj'.
// Points d'accroche : window.__MJ = { play, GAMES, openList }. Pour Riviera, les étapes { t: 'hook', fn: 'mj_…' }
// sont ajoutées au chargement dans rivQ (riviera.js n'est pas modifié). Pour la mission c1m1, la discussion avec le
// Notaire commence par le jeu. Pour les Chroniques, chroniques.js connaît l'étape { t: 'mini', game }.
import { S, addMoney } from './game.js';
import { MISSIONS } from './mission.js';
import { RIV_HOOKS, rivQ } from './riviera.js';

const KEY = 'lzs-mj';
let A = null, ov = null, cv = null, cx = null, run = null, actx = null, raf = 0;
function load() { try { return Object.assign({ rec: {}, won: [], seen: [] }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { rec: {}, won: [], seen: [] }; } }
const ST = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function beep(f, d = .06, v = .15, type = 'triangle') { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, actx.currentTime); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + d); o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + d + .02); } catch (e) {} }
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

// ------------------------------------------------------------------ outils de dessin
function fs(g, k = 1) { return Math.round(clamp(Math.min(g.W, g.H * 1.6) * .045 * k, 11, 26 * k)); }
function txt(c, s, x, y, size, col = '#eef1f4', align = 'center', weight = 700) { c.font = weight + ' ' + size + 'px system-ui, sans-serif'; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function bar(c, x, y, w, h, f, col, bg = '#2a2f36') { c.fillStyle = bg; rr(c, x, y, w, h, h / 2); c.fill(); if (f > 0) { c.fillStyle = col; rr(c, x, y, Math.max(h, w * clamp(f, 0, 1)), h, h / 2); c.fill(); } }
const inR = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
// boutons dessinés dans le canvas (grands, pour le pouce)
function btn(c, g, r, label, col = '#ffd36a', fg = '#1a1200', on = false) { c.fillStyle = on ? '#fff' : col; rr(c, r.x, r.y, r.w, r.h, Math.min(14, r.h / 3)); c.fill(); txt(c, label, r.x + r.w / 2, r.y + r.h / 2 + 1, Math.min(fs(g), r.h * .42), fg); }

// ------------------------------------------------------------------ 1. Le sceau du Notaire (mémoire, Cathédrale)
const SEALS = [['Cathédrale', '#c9a14a'], ['Léman', '#4aa8d8'], ['Clé', '#d86a4a'], ['Couronne', '#9a7ad8']];
function drawSeal(c, i, x, y, s, lit) {
  c.save(); c.translate(x, y); c.strokeStyle = lit ? '#fff' : 'rgba(255,255,255,.85)'; c.fillStyle = lit ? '#fff' : 'rgba(255,255,255,.85)'; c.lineWidth = Math.max(2, s * .07); c.lineJoin = 'round';
  if (i === 0) { c.beginPath(); c.moveTo(-s * .35, s * .35); c.lineTo(-s * .35, -s * .05); c.lineTo(-s * .15, -s * .05); c.lineTo(-s * .15, -s * .2); c.lineTo(0, -s * .45); c.lineTo(s * .15, -s * .2); c.lineTo(s * .15, -s * .05); c.lineTo(s * .35, -s * .05); c.lineTo(s * .35, s * .35); c.closePath(); c.stroke(); c.beginPath(); c.arc(0, s * .1, s * .08, 0, 7); c.stroke(); }
  if (i === 1) for (let k = 0; k < 3; k++) { c.beginPath(); for (let a = -1; a <= 1.001; a += .1) { const X = a * s * .4, Y = (k - 1) * s * .22 + Math.sin(a * 6) * s * .06; a === -1 ? c.moveTo(X, Y) : c.lineTo(X, Y); } c.stroke(); }
  if (i === 2) { c.beginPath(); c.arc(-s * .18, 0, s * .16, 0, 7); c.stroke(); c.beginPath(); c.moveTo(-s * .02, 0); c.lineTo(s * .4, 0); c.moveTo(s * .3, 0); c.lineTo(s * .3, s * .14); c.moveTo(s * .2, 0); c.lineTo(s * .2, s * .1); c.stroke(); }
  if (i === 3) { c.beginPath(); c.moveTo(-s * .38, s * .25); c.lineTo(-s * .38, -s * .2); c.lineTo(-s * .19, 0); c.lineTo(0, -s * .32); c.lineTo(s * .19, 0); c.lineTo(s * .38, -s * .2); c.lineTo(s * .38, s * .25); c.closePath(); c.stroke(); }
  c.restore();
}
const sceau = {
  id: 'sceau', ico: '🕯️', name: 'Le sceau du Notaire', where: 'Lausanne · Place de la Cathédrale', mission: 'Chapitre 1 · Le retour', bonus: 400,
  intro: 'Le Notaire ne reçoit que ceux qui reproduisent le sceau des familles. Regarde les symboles s’allumer, puis touche-les dans le même ordre.',
  how: 'Mémorise la suite, puis répète-la. 4 manches (3, 4, 5 puis 6 symboles). Deux erreurs permises.',
  init(g) { g.seq = []; for (let i = 0; i < 6; i++) g.seq.push(Math.random() * 4 | 0); g.round = 3; g.lives = 2; this.show(g); },
  show(g) { g.ph = 'show'; g.k = 0; g.tk = -.6; g.inp = 0; g.lit = -1; g.msg = 'Regarde bien…'; },
  hud: g => 'Manche ' + (g.round - 2) + '/4 · ' + '❤'.repeat(g.lives + 1),
  rects(g) { const land = g.W > g.H * 1.25, n = 4, gap = 10; let w, h; if (land) { w = Math.min((g.W - gap * 5) / 4, g.H * .8); h = w; } else { w = Math.min((g.W - gap * 3) / 2, (g.H - gap * 3) / 2); h = w; }
    const cols = land ? 4 : 2, rows = land ? 1 : 2, x0 = (g.W - (cols * w + (cols - 1) * gap)) / 2, y0 = (g.H - (rows * h + (rows - 1) * gap)) / 2; return Array.from({ length: n }, (_, i) => ({ x: x0 + (i % cols) * (w + gap), y: y0 + Math.floor(i / cols) * (h + gap), w, h })); },
  update(g, dt) {
    if (g.flash > 0) g.flash -= dt;
    if (g.ph === 'show') { g.tk += dt; const per = Math.max(.42, .7 - g.round * .04); const k = Math.floor(g.tk / per); if (g.tk >= 0) { if (k >= g.round) { g.ph = 'in'; g.lit = -1; g.msg = 'À toi : touche les symboles dans l’ordre.'; } else { const on = (g.tk % per) < per * .7; const li = on ? g.seq[k] : -1; if (li !== g.lit && li >= 0) beep(330 + g.seq[k] * 110, .25); g.lit = li; } } }
    if (g.ph === 'wait') { g.tk -= dt; if (g.tk <= 0) this.show(g); }
  },
  down(g, p) { if (g.ph !== 'in') return; const R = this.rects(g); const i = R.findIndex(r => inR(p, r)); if (i < 0) return; g.press = i; g.flash = .18;
    if (i === g.seq[g.inp]) { beep(330 + i * 110, .2); g.inp++; if (g.inp >= g.round) { g.score += g.round; if (g.round >= 6) return g.end(true); g.round++; g.ph = 'wait'; g.tk = .8; g.msg = 'Juste ! Suite plus longue…'; } }
    else { beep(120, .35, .2, 'sawtooth'); buzz(80); g.lives--; if (g.lives < 0) return g.end(false); g.ph = 'wait'; g.tk = 1; g.msg = 'Le Notaire fronce les sourcils. On reprend la manche.'; } },
  key(g, k) { const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(k); if (i >= 0) { const r = this.rects(g)[i]; this.down(g, { x: r.x + 2, y: r.y + 2 }); } },
  draw(g, c) { c.fillStyle = '#16110c'; c.fillRect(0, 0, g.W, g.H); const R = this.rects(g);
    R.forEach((r, i) => { const lit = g.lit === i || (g.press === i && g.flash > 0); c.fillStyle = lit ? SEALS[i][1] : '#2a2118'; rr(c, r.x, r.y, r.w, r.h, r.w * .5); c.fill(); c.strokeStyle = SEALS[i][1]; c.lineWidth = 3; c.stroke();
      drawSeal(c, i, r.x + r.w / 2, r.y + r.h * .44, r.w * .6, lit); txt(c, SEALS[i][0], r.x + r.w / 2, r.y + r.h * .82, Math.min(fs(g, .8), r.w * .13), lit ? '#1a1200' : '#e9dcc0'); }); },
};

// ------------------------------------------------------------------ 2. La mélodie du Grand-Pont (rythme)
const MELO = [0, 1, 2, 1, 0, 0, 1, 2, 2, 1, 0, 1, 2, 0, 2, 1, 1, 0, 2, 2, 1, 0, 1, 2, 0, 0, 1, 2];
const rythme = {
  id: 'rythme', ico: '🎻', name: 'La mélodie du Grand-Pont', where: 'Lausanne · sous le Grand-Pont', mission: 'Chronique I · Le Violon du Grand-Pont', bonus: 300,
  intro: 'L’étui est rendu, mais le violon a-t-il souffert ? Lina te demande de jouer sa mélodie sous les arches du Grand-Pont.',
  how: 'Touche la colonne quand la note arrive sur la ligne dorée (ou touches ← ↓ →). Réussis au moins 70 % des 28 notes.',
  init(g) { g.notes = MELO.map((l, i) => ({ l, t: 1.6 + i * .78 + (i % 4 === 3 ? .3 : 0), hit: 0 })); g.hits = 0; g.miss = 0; g.fx = []; g.msg = 'Joue au rythme des notes.'; },
  hud: g => g.hits + ' / ' + MELO.length + ' notes · ' + Math.round(100 * g.hits / MELO.length) + ' %',
  lane(g, l) { const w = Math.min(g.W / 3, g.H * .6); const x0 = (g.W - w * 3) / 2; return { x: x0 + l * w, w }; },
  update(g, dt) { const ly = g.H * .82, sp = g.H * .5;
    for (const n of g.notes) if (!n.hit && g.t - n.t > .18) { n.hit = -1; g.miss++; g.msg = 'Raté… concentre-toi sur la ligne.'; }
    g.fx = g.fx.filter(f => (f.a -= dt * 2) > 0); void ly; void sp;
    if (g.notes.every(n => n.hit)) g.end(g.hits >= Math.ceil(MELO.length * .7)); },
  hitLane(g, l) { const best = g.notes.filter(n => !n.hit && n.l === l && Math.abs(g.t - n.t) < .2).sort((a, b) => Math.abs(g.t - a.t) - Math.abs(g.t - b.t))[0];
    const L = this.lane(g, l); if (best) { best.hit = 1; g.hits++; g.score += Math.abs(g.t - best.t) < .07 ? 2 : 1; beep([392, 494, 587][l], .22, .14, 'sine'); g.fx.push({ x: L.x + L.w / 2, a: 1, ok: 1 }); g.msg = Math.abs(g.t - best.t) < .07 ? 'Parfait !' : 'Bien.'; } else { beep(150, .08, .08); g.fx.push({ x: L.x + L.w / 2, a: .6, ok: 0 }); } },
  down(g, p) { for (let l = 0; l < 3; l++) { const L = this.lane(g, l); if (p.x >= L.x && p.x <= L.x + L.w) return this.hitLane(g, l); } },
  key(g, k) { const l = { ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2, KeyA: 0, KeyS: 1, KeyD: 2 }[k]; if (l !== undefined) this.hitLane(g, l); },
  draw(g, c) { c.fillStyle = '#0d1220'; c.fillRect(0, 0, g.W, g.H);
    c.fillStyle = '#1b2236'; for (let k = 0; k < 4; k++) { const ax = g.W * (k + .5) / 4; c.beginPath(); c.arc(ax, g.H * .05, g.W / 9, Math.PI, 0); c.lineTo(ax + g.W / 9, -5); c.lineTo(ax - g.W / 9, -5); c.fill(); }
    const ly = g.H * .82, sp = g.H * .55, cols = ['#e9b44c', '#9fd8ff', '#f08a6a'];
    for (let l = 0; l < 3; l++) { const L = this.lane(g, l); c.fillStyle = l % 2 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.07)'; c.fillRect(L.x + 2, 0, L.w - 4, g.H); txt(c, ['←', '↓', '→'][l], L.x + L.w / 2, g.H * .93, fs(g, .8), 'rgba(255,255,255,.45)'); }
    c.fillStyle = '#ffd36a'; c.fillRect(this.lane(g, 0).x, ly - 2, this.lane(g, 0).w * 3, 4);
    for (const n of g.notes) { if (n.hit) continue; const y = ly - (n.t - g.t) * sp; if (y < -20 || y > g.H + 20) continue; const L = this.lane(g, n.l); c.fillStyle = cols[n.l]; c.beginPath(); c.ellipse(L.x + L.w / 2, y, L.w * .28, Math.min(14, L.w * .14), 0, 0, 7); c.fill(); c.fillStyle = '#0d1220'; c.beginPath(); c.arc(L.x + L.w / 2, y, 3, 0, 7); c.fill(); }
    for (const f of g.fx) { c.globalAlpha = f.a; c.strokeStyle = f.ok ? '#7aff8a' : '#ff6a5a'; c.lineWidth = 3; c.beginPath(); c.arc(f.x, ly, 30 * (1.6 - f.a), 0, 7); c.stroke(); c.globalAlpha = 1; } },
};

// ------------------------------------------------------------------ 3. Le chiffre du Comptable (rouleaux de lettres)
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', WORDS = ['FLON', 'GARE', 'LION', 'PONT', 'TOUR', 'QUAI', 'CITE', 'BISE'];
const chiffre = {
  id: 'chiffre', ico: '🔐', name: 'Le chiffre du Comptable', where: 'Lausanne · Riponne', mission: 'Chronique II · La Taupe de la Garde', bonus: 350,
  intro: 'Les enveloppes scellées sont codées. Le mot de passe du Comptable est un lieu de Lausanne : bloque chaque rouleau sur la bonne lettre.',
  how: 'Touche un rouleau quand la lettre demandée passe dans le cadre doré. Une erreur relance le rouleau. 35 secondes.',
  init(g) { g.word = WORDS[Math.random() * WORDS.length | 0]; g.dur = 35; g.r = [0, 1, 2, 3].map(i => ({ off: rnd(0, 26), sp: 3.2 + i * .7, lock: false, shake: 0 })); g.msg = 'Mot de passe : ' + g.word.split('').join(' · '); },
  hud: g => 'Mot : ' + g.word + ' · ' + Math.max(0, Math.ceil(g.dur - g.t)) + ' s',
  rect(g, i) { const w = Math.min((g.W - 50) / 4, g.H * .55), x0 = (g.W - (w * 4 + 30)) / 2; return { x: x0 + i * (w + 10), y: g.H * .15, w, h: g.H * .8 }; },
  update(g, dt) { for (const r of g.r) { if (!r.lock) r.off = (r.off + r.sp * dt) % 26; if (r.shake > 0) r.shake -= dt; } if (g.t >= g.dur) g.end(false); },
  pick(g, i) { const r = g.r[i]; if (!r || r.lock) return; const cur = Math.round(r.off) % 26, want = ABC.indexOf(g.word[i]); if (cur === want) { r.lock = true; r.off = want; beep(520 + i * 80, .15); g.score += 10; g.msg = 'Rouleau ' + (i + 1) + ' bloqué sur « ' + g.word[i] + ' ».'; if (g.r.every(x => x.lock)) { g.score += Math.round(g.dur - g.t); g.end(true); } } else { r.shake = .3; r.sp += .4; beep(140, .15, .12, 'square'); buzz(40); g.msg = '« ' + ABC[cur] + ' » : ce n’est pas la bonne lettre.'; } },
  down(g, p) { for (let i = 0; i < 4; i++) if (inR(p, this.rect(g, i))) return this.pick(g, i); },
  key(g, k) { const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(k); if (i >= 0) this.pick(g, i); else if (k === 'Space') this.pick(g, g.r.findIndex(r => !r.lock)); },
  draw(g, c) { c.fillStyle = '#101418'; c.fillRect(0, 0, g.W, g.H);
    for (let i = 0; i < 4; i++) { const R = this.rect(g, i), r = g.r[i], cy = R.y + R.h / 2, step = Math.min(R.h / 4.2, R.w * .8), sx = r.shake > 0 ? Math.sin(r.shake * 60) * 4 : 0;
      c.fillStyle = r.lock ? '#1e3a24' : '#1c2128'; rr(c, R.x + sx, R.y, R.w, R.h, 10); c.fill(); c.save(); rr(c, R.x + sx, R.y, R.w, R.h, 10); c.clip();
      for (let k = -3; k <= 3; k++) { const v = Math.floor(r.off) + k, fr = r.off - Math.floor(r.off), y = cy + (k - fr) * step, ch = ABC[((v % 26) + 26) % 26]; const a = 1 - Math.abs(y - cy) / (R.h * .6); c.globalAlpha = clamp(a, .1, 1); txt(c, ch, R.x + R.w / 2 + sx, y, Math.min(step * .7, R.w * .6), r.lock ? '#7aff8a' : '#e9eef4'); }
      c.globalAlpha = 1; c.restore(); c.strokeStyle = '#ffd36a'; c.lineWidth = 3; c.strokeRect(R.x + 3 + sx, cy - step / 2, R.w - 6, step);
      txt(c, g.word[i], R.x + R.w / 2, R.y / 2, Math.min(fs(g, .8), R.y * .8), '#ffd36a'); } },
};

// ------------------------------------------------------------------ 4. Le penalty du Foudre FC
const penalty = {
  id: 'penalty', ico: '⚽', name: 'Le penalty du Foudre FC', where: 'Lausanne · terrain de la Riponne', mission: 'Chronique III · Les Enfants du Foudre FC', bonus: 300,
  intro: 'Les gamins retrouvés ne rentreront qu’après une séance de tirs au but contre leur gardien, le petit Noah.',
  how: '1er toucher : fixe la direction quand le viseur passe où tu veux. 2e toucher : fixe la hauteur. Marque 3 buts sur 5.',
  init(g) { g.shot = 0; g.goals = 0; g.ph = 'aim'; g.ax = 0; g.ay = 0; g.k = 0; g.msg = 'Tir 1/5 : choisis la direction.'; },
  hud: g => 'Tir ' + Math.min(5, g.shot + 1) + '/5 · ' + g.goals + ' but' + (g.goals > 1 ? 's' : ''),
  goal(g) { const w = Math.min(g.W * .8, g.H * 2.1), h = w * .36; return { x: (g.W - w) / 2, y: g.H * .12, w, h }; },
  update(g, dt) { g.k += dt;
    if (g.ph === 'aim') g.ax = Math.sin(g.k * (2.2 + g.shot * .25)) * .5 + .5;
    if (g.ph === 'pow') g.ay = Math.abs(Math.sin(g.k * (2.6 + g.shot * .2)));
    if (g.ph === 'fly') { g.bt += dt * 1.8; g.kx += (g.kt - g.kx) * Math.min(1, dt * 5);
      if (g.bt >= 1) { const G = this.goal(g), bx = g.ax, by = g.ay, out = g.ay > .93 || g.ax < .03 || g.ax > .97, saved = !out && Math.abs(g.kx - bx) < .17 && (by < .75 || Math.abs(g.kx - bx) < .1); void G;
        if (!out && !saved) { g.goals++; g.score += 10; beep(660, .3); g.msg = 'BUT ! Les gamins hurlent de joie.'; } else { beep(160, .3, .15, 'square'); g.msg = out ? 'À côté… le ballon file vers le Flon.' : 'Arrêt de Noah ! Il fait la danse de la victoire.'; }
        g.ph = 'res'; g.k = 0; } }
    if (g.ph === 'res' && g.k > 1.2) { g.shot++; if (g.goals >= 3) return g.end(true); if (g.shot - g.goals > 2) return g.end(false); g.ph = 'aim'; g.k = 0; g.msg = 'Tir ' + (g.shot + 1) + '/5 : choisis la direction.'; } },
  down(g) { if (g.ph === 'aim') { g.ph = 'pow'; g.k = 0; g.msg = 'Maintenant la hauteur (trop haut = au-dessus).'; beep(440, .05); }
    else if (g.ph === 'pow') { g.ph = 'fly'; g.bt = 0; g.kx = .5; const r = Math.random(); g.kt = r < .3 ? g.ax + rnd(-.08, .08) : r < .65 ? rnd(.15, .45) : rnd(.55, .85); beep(300, .08, .2, 'square'); } },
  key(g, k) { if (k === 'Space' || k === 'Enter') this.down(g); },
  draw(g, c) { const G = this.goal(g); c.fillStyle = '#1f5a2a'; c.fillRect(0, 0, g.W, g.H); c.fillStyle = '#25692f'; for (let i = 0; i < 8; i++) if (i % 2) c.fillRect(0, g.H * i / 8, g.W, g.H / 8);
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; for (let k = 0; k < 9; k++) { c.beginPath(); c.moveTo(G.x + G.w * k / 8, G.y); c.lineTo(G.x + G.w * k / 8, G.y + G.h); c.stroke(); } for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(G.x, G.y + G.h * k / 3); c.lineTo(G.x + G.w, G.y + G.h * k / 3); c.stroke(); }
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(G.x, G.y + G.h); c.lineTo(G.x, G.y); c.lineTo(G.x + G.w, G.y); c.lineTo(G.x + G.w, G.y + G.h); c.stroke();
    const kx = g.ph === 'fly' || g.ph === 'res' ? g.kx : .5 + Math.sin(g.t * 1.7) * .05, kw = G.w * .12, kh = G.h * .8; c.fillStyle = '#ffd36a'; rr(c, G.x + kx * G.w - kw / 2, G.y + G.h - kh, kw, kh, kw * .3); c.fill(); c.fillStyle = '#f0c8a0'; c.beginPath(); c.arc(G.x + kx * G.w, G.y + G.h - kh - kw * .25, kw * .28, 0, 7); c.fill();
    const tx = G.x + g.ax * G.w, ty = G.y + G.h - g.ay * G.h * 1.08;
    if (g.ph === 'aim' || g.ph === 'pow') { c.strokeStyle = g.ph === 'aim' ? '#ff5a5a' : '#ffd36a'; c.lineWidth = 3; c.beginPath(); c.arc(tx, g.ph === 'aim' ? G.y + G.h / 2 : ty, 12, 0, 7); c.stroke(); if (g.ph === 'pow') { c.setLineDash([5, 5]); c.beginPath(); c.moveTo(tx, G.y + G.h); c.lineTo(tx, G.y - 10); c.stroke(); c.setLineDash([]); } }
    const sx = g.W / 2, sy = g.H * .88, b = g.ph === 'fly' ? g.bt : g.ph === 'res' ? 1 : 0, bx = sx + (tx - sx) * b, by = sy + (ty - sy) * b, br = Math.max(6, g.H * .04) * (1 - b * .5);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, br, 0, 7); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(bx, by, br * .35, 0, 7); c.fill(); },
};

// ------------------------------------------------------------------ 5. Le relais de l'Architecte (accorder une fréquence)
const relais = {
  id: 'relais', ico: '📡', name: 'Le relais de l’Architecte', where: 'Lausanne · toits de la Cité', mission: 'Chronique IV · Le Carnet de l’Architecte', bonus: 400,
  intro: 'Le relais de l’Architecte émet sur une fréquence qui saute sans arrêt. Suis-la assez longtemps pour enregistrer son message.',
  how: 'Glisse le doigt vers le haut ou le bas (ou ↑ ↓) pour garder ton curseur dans la bande verte. Remplis la barre en 30 s.',
  init(g) { g.dur = 30; g.cur = .5; g.tg = .5; g.prog = 0; g.hist = []; g.hold = 0; g.msg = 'Accroche le signal…'; },
  hud: g => 'Signal ' + Math.round(g.prog * 100) + ' % · ' + Math.max(0, Math.ceil(g.dur - g.t)) + ' s',
  update(g, dt) { const t = g.t; g.tg = .5 + Math.sin(t * .9) * .25 + Math.sin(t * 2.3 + 1) * .12 + Math.sin(t * .37) * .08; if (g.hold) g.cur = clamp(g.cur + g.hold * dt * .9, 0, 1);
    const band = .09, ok = Math.abs(g.cur - g.tg) < band; g.prog = clamp(g.prog + (ok ? dt / 13 : -dt / 30), 0, 1); g.ok = ok; g.hist.push(g.tg); if (g.hist.length > 160) g.hist.shift();
    g.msg = ok ? 'Message en cours d’enregistrement…' : 'Signal perdu : ' + (g.cur < g.tg ? 'monte' : 'descends') + ' !';
    if (ok && Math.random() < dt * 6) beep(800 + g.tg * 400, .03, .05, 'sine');
    if (g.prog >= 1) { g.score = Math.round((g.dur - g.t) * 10); g.end(true); } else if (g.t >= g.dur) g.end(false); },
  down(g, p) { g.drag = p.y; },
  move(g, p) { if (g.drag == null) return; g.cur = clamp(g.cur - (p.y - g.drag) / (g.H * .8), 0, 1); g.drag = p.y; },
  up(g) { g.drag = null; },
  key(g, k, on) { if (k === 'ArrowUp' || k === 'KeyW') g.hold = on ? 1 : 0; if (k === 'ArrowDown' || k === 'KeyS') g.hold = on ? -1 : 0; },
  draw(g, c) { c.fillStyle = '#07120e'; c.fillRect(0, 0, g.W, g.H); const top = g.H * .08, hh = g.H * .78, x1 = g.W * .82, Y = v => top + (1 - v) * hh;
    c.strokeStyle = 'rgba(120,255,160,.12)'; c.lineWidth = 1; for (let k = 0; k <= 10; k++) { c.beginPath(); c.moveTo(0, top + hh * k / 10); c.lineTo(g.W, top + hh * k / 10); c.stroke(); }
    c.fillStyle = 'rgba(122,255,138,.18)'; c.beginPath(); g.hist.forEach((v, i) => { const x = x1 - (g.hist.length - 1 - i) * (x1 / 160); i ? c.lineTo(x, Y(v + .09)) : c.moveTo(x, Y(v + .09)); }); for (let i = g.hist.length - 1; i >= 0; i--) { const x = x1 - (g.hist.length - 1 - i) * (x1 / 160); c.lineTo(x, Y(g.hist[i] - .09)); } c.fill();
    c.strokeStyle = '#7aff8a'; c.lineWidth = 2; c.beginPath(); g.hist.forEach((v, i) => { const x = x1 - (g.hist.length - 1 - i) * (x1 / 160); i ? c.lineTo(x, Y(v)) : c.moveTo(x, Y(v)); }); c.stroke();
    c.fillStyle = g.ok ? '#ffd36a' : '#ff6a5a'; c.beginPath(); c.moveTo(x1 + 4, Y(g.cur)); c.lineTo(x1 + 22, Y(g.cur) - 10); c.lineTo(x1 + 22, Y(g.cur) + 10); c.fill(); c.fillRect(x1 - 8, Y(g.cur) - 1.5, 14, 3);
    bar(c, g.W * .1, g.H * .92, g.W * .8, Math.max(6, g.H * .035), g.prog, '#7aff8a'); },
};

// ------------------------------------------------------------------ 6. Crochetage (cadenas / coffre)
function lockGame(id, name, ico, where, mission, intro, pins, bonus) { return {
  id, ico, name, where, mission, bonus, intro,
  how: 'Le crochet monte et descend : touche l’écran (ou Espace) quand il est dans la zone verte de la goupille. ' + pins + ' goupilles, 3 crochets.',
  init(g) { g.n = pins; g.pin = 0; g.picks = 3; g.ph = 0; g.zones = Array.from({ length: pins }, (_, i) => ({ c: rnd(.25, .75), w: .2 - i * .025, set: false })); g.sp = 1.6; g.msg = 'Goupille 1/' + pins + '.'; },
  hud: g => 'Goupille ' + Math.min(g.n, g.pin + 1) + '/' + g.n + ' · crochets ' + '🔧'.repeat(Math.max(0, g.picks)),
  update(g, dt) { g.ph += dt * (g.sp + g.pin * .45); if (g.snap > 0) g.snap -= dt; },
  pos: g => .5 + Math.sin(g.ph * 2.4) * .48,
  down(g) { if (g.snap > 0) return; const z = g.zones[g.pin], v = this.pos(g);
    if (Math.abs(v - z.c) < z.w / 2) { z.set = true; beep(700 + g.pin * 90, .08, .2, 'square'); g.score += 10; g.pin++; g.msg = g.pin < g.n ? 'Clic ! Goupille ' + (g.pin + 1) + '/' + g.n + '.' : 'Le cadenas cède !'; if (g.pin >= g.n) { g.score += g.picks * 10; g.end(true); } }
    else { g.picks--; g.snap = .5; buzz(120); beep(110, .25, .2, 'sawtooth'); if (g.pin > 0) { g.pin--; g.zones[g.pin].set = false; } g.msg = g.picks > 0 ? 'Crac… un crochet cassé, et une goupille retombe.' : 'Plus de crochets !'; if (g.picks <= 0) g.end(false); } },
  key(g, k) { if (k === 'Space' || k === 'Enter') this.down(g); },
  draw(g, c) { c.fillStyle = '#14100c'; c.fillRect(0, 0, g.W, g.H); const pw = Math.min(g.W / (g.n + 1.5), g.H * .32), x0 = (g.W - pw * g.n) / 2, top = g.H * .1, hh = g.H * .7;
    c.fillStyle = '#6a5a3a'; rr(c, x0 - 14, top - 10, pw * g.n + 28, hh + 20, 16); c.fill(); c.fillStyle = '#3a3020'; rr(c, x0 - 6, top - 2, pw * g.n + 12, hh + 4, 10); c.fill();
    g.zones.forEach((z, i) => { const x = x0 + i * pw + pw * .15, w = pw * .7; c.fillStyle = '#211a10'; c.fillRect(x, top, w, hh);
      const zy = top + (1 - z.c) * hh, zh = z.w * hh; c.fillStyle = i === g.pin ? 'rgba(122,255,138,.55)' : 'rgba(122,255,138,.15)'; c.fillRect(x, zy - zh / 2, w, zh);
      const py = z.set ? top + hh * .12 : top + hh * .62; c.fillStyle = z.set ? '#ffd36a' : '#b8a070'; rr(c, x + w * .15, py, w * .7, hh * .3, 6); c.fill();
      if (i === g.pin && g.pin < g.n) { const v = this.pos(g), y = top + (1 - v) * hh; c.fillStyle = g.snap > 0 ? '#ff6a5a' : '#e9eef4'; c.fillRect(x - 6, y - 2.5, w + 12, 5); c.beginPath(); c.moveTo(x + w + 6, y - 7); c.lineTo(x + w + 18, y); c.lineTo(x + w + 6, y + 7); c.fill(); } });
    txt(c, 'Touche quand le crochet est dans le vert', g.W / 2, g.H * .92, fs(g, .75), '#cfc6b0', 'center', 600); },
}; }
const crochet = lockGame('crochet', 'Le cadenas du cabanon', '🔒', 'Villeneuve · vignes au-dessus du bourg', 'Villeneuve · La caisse du Vigneron', 'La caisse du Syndicat est enchaînée au cabanon des vignes avec un vieux cadenas. Crochète-le avant que les Loups n’arrivent.', 3, 300);
const coffre = lockGame('coffre', 'Le coffre du château', '🗝️', 'Vevey · Château de l’Aile', 'Vevey · Le registre du Château de l’Aile', 'Le registre des Chapeliers dort dans un coffre du XIXe siècle, au Château de l’Aile. Quatre goupilles, et la gardienne fait le guet.', 4, 400);

// ------------------------------------------------------------------ 7. La dernière main (plus haut / plus bas, cartes de jass)
const VALS = ['6', '7', '8', '9', '10', 'V', 'D', 'R', 'A'], SUITS = [['♠', '#1a1a1a'], ['♥', '#c0282a'], ['♦', '#c0282a'], ['♣', '#1a1a1a']];
const cartes = {
  id: 'cartes', ico: '🃏', name: 'La dernière main', where: 'Montreux · derrière le Métropollle', mission: 'Montreux · La partie de cartes du Syndicat', bonus: 600,
  intro: 'Les gorilles sont à terre. Le croupier du Syndicat, imperturbable, propose une dernière main avec le jeu de jass : « Quitte ou double, Moretti ? »',
  how: 'Une carte est retournée : la suivante sera-t-elle plus haute ou plus basse ? (6 < … < 10 < Valet < Dame < Roi < As). 5 coups, gagne-en 3.',
  init(g) { g.deck = []; for (let v = 0; v < 9; v++) for (let s = 0; s < 4; s++) g.deck.push({ v, s }); g.deck.sort(() => Math.random() - .5); g.cur = g.deck.pop(); g.turn = 0; g.won = 0; g.ph = 'ask'; g.flip = 0; g.msg = 'Plus haut ou plus bas ?'; },
  hud: g => 'Coup ' + Math.min(5, g.turn + 1) + '/5 · gagnés ' + g.won,
  bt(g) { const land = g.W > g.H * 1.25, w = land ? g.W * .22 : g.W * .42, h = Math.min(56, g.H * .14); return land ? [{ x: g.W * .74, y: g.H * .28, w, h }, { x: g.W * .74, y: g.H * .58, w, h }] : [{ x: g.W * .05, y: g.H * .84, w, h }, { x: g.W * .53, y: g.H * .84, w, h }]; },
  update(g, dt) { if (g.ph === 'flip') { g.flip += dt * 2.5; if (g.flip >= 1) { g.ph = 'res'; g.k = 0; const up = g.nx.v > g.cur.v, eq = g.nx.v === g.cur.v; const ok = !eq && up === g.guess; if (eq) g.msg = 'Égalité : la main est rejouée.'; else if (ok) { g.won++; g.score += 10; g.msg = 'Gagné ! Le croupier pousse les jetons vers toi.'; beep(620, .2); } else { g.msg = 'Perdu. Le croupier esquisse un sourire.'; beep(180, .25, .15, 'square'); } if (!eq) g.turn++; } }
    if (g.ph === 'res') { g.k += dt; if (g.k > 1.1) { g.cur = g.nx; if (g.won >= 3) return g.end(true); if (g.turn - g.won >= 3) return g.end(false); if (!g.deck.length) return g.end(g.won >= 3); g.ph = 'ask'; g.msg = 'Plus haut ou plus bas ?'; } } },
  choose(g, up) { if (g.ph !== 'ask') return; g.guess = up; g.nx = g.deck.pop(); g.ph = 'flip'; g.flip = 0; beep(400, .05); },
  down(g, p) { const B = this.bt(g); if (inR(p, B[0])) this.choose(g, true); else if (inR(p, B[1])) this.choose(g, false); },
  key(g, k) { if (k === 'ArrowUp') this.choose(g, true); if (k === 'ArrowDown') this.choose(g, false); },
  card(c, g, cd, x, y, w, back) { const h = w * 1.45; c.fillStyle = back ? '#7a1f2a' : '#f6f1e4'; rr(c, x, y, w, h, w * .08); c.fill(); c.strokeStyle = '#d8c89a'; c.lineWidth = 2; c.stroke();
    if (back) { c.strokeStyle = 'rgba(255,211,106,.5)'; rr(c, x + w * .1, y + w * .1, w * .8, h - w * .2, w * .06); c.stroke(); txt(c, '✠', x + w / 2, y + h / 2, w * .4, '#ffd36a'); return; }
    const [sy, col] = SUITS[cd.s]; txt(c, VALS[cd.v], x + w * .2, y + w * .2, w * .22, col); txt(c, sy, x + w * .2, y + w * .42, w * .2, col); txt(c, sy, x + w / 2, y + h / 2 + w * .05, w * .55, col); txt(c, VALS[cd.v], x + w * .8, y + h - w * .2, w * .22, col); },
  draw(g, c) { c.fillStyle = '#0c3a24'; c.fillRect(0, 0, g.W, g.H); c.strokeStyle = 'rgba(255,211,106,.25)'; c.lineWidth = 2; rr(c, 8, 8, g.W - 16, g.H - 16, 30); c.stroke();
    const land = g.W > g.H * 1.25, cw = Math.min(land ? g.H * .5 : g.W * .3, 150), cy = land ? g.H * .14 : g.H * .14, cx1 = land ? g.W * .12 : g.W * .14, cx2 = cx1 + cw * 1.3;
    this.card(c, g, g.cur, cx1, cy, cw, false);
    if (g.ph === 'flip' || g.ph === 'res') { const f = Math.min(1, g.flip), sc = Math.abs(Math.cos(f * Math.PI)); c.save(); c.translate(cx2 + cw / 2, 0); c.scale(Math.max(.02, sc), 1); this.card(c, g, g.nx, -cw / 2, cy, cw, f < .5); c.restore(); } else this.card(c, g, null, cx2, cy, cw, true);
    const lo = g.cur.v, pu = Math.round(100 * (8 - lo) / 8), pd = 100 - pu; txt(c, 'Plus haut ≈ ' + pu + ' % · plus bas ≈ ' + pd + ' %', land ? cx1 + cw * 1.15 : g.W / 2, cy + cw * 1.45 + fs(g, .8) + 4, fs(g, .75), '#cfe8d8', 'center', 600);
    const B = this.bt(g); btn(c, g, B[0], '▲ Plus haut', '#ffd36a', '#1a1200', false); btn(c, g, B[1], '▼ Plus bas', '#9fd8ff', '#06121c', false);
    for (let i = 0; i < 5; i++) { c.fillStyle = i < g.won ? '#7aff8a' : i < g.turn ? '#a04040' : 'rgba(255,255,255,.15)'; c.beginPath(); c.arc(land ? g.W * .74 + i * 18 + 9 : g.W / 2 - 36 + i * 18, land ? g.H * .2 : g.H * .78, 6, 0, 7); c.fill(); } },
};

// ------------------------------------------------------------------ 8. Vendanges éclair (Lavaux / Montreux)
const vendanges = {
  id: 'vendanges', ico: '🍇', name: 'Vendanges éclair', where: 'Montreux · vignes au-dessus du lac', mission: 'Montreux · Les vignes de Montreux', bonus: 350,
  intro: 'Avant de faire sauter le dépôt du Syndicat, le vigneron te supplie : « Sauve au moins la récolte ! » Les grappes tombent des terrasses.',
  how: 'Glisse la hotte à gauche et à droite (doigt ou ← →). Attrape 20 grappes en 30 s. Évite les cailloux et les guêpes.',
  init(g) { g.dur = 30; g.x = .5; g.items = []; g.got = 0; g.sp = 0; g.msg = 'Attrape les grappes !'; },
  hud: g => '🍇 ' + g.got + '/20 · ' + Math.max(0, Math.ceil(g.dur - g.t)) + ' s',
  update(g, dt) { g.sp -= dt; if (g.sp <= 0) { g.sp = rnd(.28, .55) * (1 - g.t / g.dur * .35); const r = Math.random(); g.items.push({ x: rnd(.06, .94), y: -.05, v: rnd(.28, .42) + g.t / g.dur * .18, k: r < .74 ? (r < .5 ? 'r' : 'b') : r < .87 ? 's' : 'w', ph: rnd(0, 6) }); }
    if (g.hold) g.x = clamp(g.x + g.hold * dt * 1.2, .05, .95);
    for (const it of g.items) { it.y += it.v * dt; if (it.k === 'w') it.x = clamp(it.x + Math.sin(g.t * 5 + it.ph) * dt * .3, .03, .97);
      if (!it.done && it.y > .82 && it.y < .92 && Math.abs(it.x - g.x) < .09) { it.done = 1; if (it.k === 'r' || it.k === 'b') { g.got++; g.score += 5; beep(500 + g.got * 10, .06); } else { g.got = Math.max(0, g.got - 2); buzz(60); beep(130, .2, .15, 'sawtooth'); g.msg = it.k === 'w' ? 'Aïe, une guêpe ! −2 grappes.' : 'Un caillou dans la hotte ! −2 grappes.'; } } }
    g.items = g.items.filter(i => !i.done && i.y < 1.1);
    if (g.got >= 20) { g.score += Math.round(g.dur - g.t) * 3; g.end(true); } else if (g.t >= g.dur) g.end(false); },
  down(g, p) { g.drag = true; g.x = clamp(p.x / g.W, .05, .95); }, move(g, p) { if (g.drag) g.x = clamp(p.x / g.W, .05, .95); }, up(g) { g.drag = false; },
  key(g, k, on) { if (k === 'ArrowLeft' || k === 'KeyA') g.hold = on ? -1 : 0; if (k === 'ArrowRight' || k === 'KeyD') g.hold = on ? 1 : 0; },
  draw(g, c) { const sky = c.createLinearGradient(0, 0, 0, g.H); sky.addColorStop(0, '#8ec3e8'); sky.addColorStop(.45, '#cfe6f2'); sky.addColorStop(.46, '#3f78a8'); sky.addColorStop(.6, '#5a8cb8'); sky.addColorStop(.61, '#6a8a3a'); sky.addColorStop(1, '#4a6a2a'); c.fillStyle = sky; c.fillRect(0, 0, g.W, g.H);
    c.fillStyle = '#e8eef4'; c.beginPath(); c.moveTo(0, g.H * .45); c.lineTo(g.W * .2, g.H * .3); c.lineTo(g.W * .35, g.H * .4); c.lineTo(g.W * .55, g.H * .26); c.lineTo(g.W * .8, g.H * .42); c.lineTo(g.W, g.H * .34); c.lineTo(g.W, g.H * .46); c.lineTo(0, g.H * .46); c.fill();
    c.strokeStyle = 'rgba(40,60,20,.6)'; c.lineWidth = 2; for (let k = 0; k < 5; k++) { const y = g.H * (.64 + k * .08); c.beginPath(); c.moveTo(0, y); c.lineTo(g.W, y - 6); c.stroke(); }
    const R = Math.max(8, Math.min(g.W, g.H) * .035);
    for (const it of g.items) { const x = it.x * g.W, y = it.y * g.H;
      if (it.k === 'r' || it.k === 'b') { c.fillStyle = it.k === 'r' ? '#6a2a7a' : '#a8c84a'; for (const [dx, dy] of [[0, 0], [-.7, -.9], [.7, -.9], [-1.2, -1.8], [0, -1.8], [1.2, -1.8], [0, .9]]) { c.beginPath(); c.arc(x + dx * R * .55, y - dy * R * .5, R * .42, 0, 7); c.fill(); } c.fillStyle = '#4a6a2a'; c.fillRect(x - 1.5, y - R * 1.4, 3, R * .5); }
      else if (it.k === 's') { c.fillStyle = '#8a8478'; c.beginPath(); c.ellipse(x, y, R * .8, R * .6, .3, 0, 7); c.fill(); }
      else { c.fillStyle = '#ffd030'; c.beginPath(); c.ellipse(x, y, R * .6, R * .4, 0, 0, 7); c.fill(); c.fillStyle = '#222'; c.fillRect(x - R * .15, y - R * .4, R * .12, R * .8); c.fillRect(x + R * .15, y - R * .4, R * .12, R * .8); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(x, y - R * .5, R * .35, R * .2, .4, 0, 7); c.fill(); } }
    const hx = g.x * g.W, hy = g.H * .87, hw = g.W * .09; c.fillStyle = '#8a5a2a'; c.beginPath(); c.moveTo(hx - hw, hy - hw * .4); c.lineTo(hx + hw, hy - hw * .4); c.lineTo(hx + hw * .75, hy + hw * .55); c.lineTo(hx - hw * .75, hy + hw * .55); c.fill(); c.strokeStyle = '#5a3a1a'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(hx - hw * .9, hy - hw * .2 + k * hw * .25); c.lineTo(hx + hw * .9, hy - hw * .2 + k * hw * .25); c.stroke(); } },
};

// ------------------------------------------------------------------ 9. La barque dans la nuit (éviter les projecteurs, port de Villeneuve)
const barque = {
  id: 'barque', ico: '🚣', name: 'La barque dans la nuit', where: 'Villeneuve · port, bout du ponton', mission: 'Villeneuve · Le Capitaine et le Loup', bonus: 400,
  intro: 'Le bateau-entrepôt du Capitaine est gardé par des projecteurs. Le pêcheur te prête sa barque : rame dans l’ombre jusqu’à la coque.',
  how: 'Glisse le doigt (ou ← →) pour diriger la barque. Reste hors des faisceaux lumineux : 3 alertes et c’est raté. 25 s de traversée.',
  init(g) { g.dur = 25; g.x = .5; g.alert = 0; g.seen = 0; g.lights = [{ y: .25, ph: 0, sp: .9, w: .2 }, { y: .55, ph: 2, sp: 1.2, w: .17 }, { y: .8, ph: 4, sp: .7, w: .24 }]; g.msg = 'Rame doucement dans l’ombre…'; },
  hud: g => 'Alertes ' + '⚠'.repeat(g.alert) + '·'.repeat(3 - g.alert) + ' · ' + Math.round(clamp(g.t / g.dur, 0, 1) * 100) + ' % du trajet',
  beam(g, L) { return .5 + Math.sin(g.t * L.sp + L.ph) * .42; },
  update(g, dt) { if (g.hold) g.x = clamp(g.x + g.hold * dt * .9, .04, .96); const prog = g.t / g.dur, by = .9 - prog * .78;
    let lit = false; for (const L of g.lights) { const bx = this.beam(g, L); const ly = L.y; if (Math.abs(by - ly) < .09 + prog * 0 && Math.abs(g.x - bx) < L.w / 2) lit = true; }
    g.lit = lit; if (lit) { g.seen += dt; if (g.seen > .55) { g.alert++; g.seen = -1.2; beep(880, .3, .15, 'square'); buzz(150); g.msg = g.alert < 3 ? 'Un garde crie « Qui va là ? » Replonge dans l’ombre !' : 'Repéré !'; if (g.alert >= 3) g.end(false); } } else if (g.seen > 0) g.seen = Math.max(0, g.seen - dt); else g.seen = Math.min(0, g.seen + dt);
    if (g.t >= g.dur) { g.score = (3 - g.alert) * 50; g.end(true); } },
  down(g, p) { g.drag = true; g.x = clamp(p.x / g.W, .04, .96); }, move(g, p) { if (g.drag) g.x = clamp(p.x / g.W, .04, .96); }, up(g) { g.drag = false; },
  key(g, k, on) { if (k === 'ArrowLeft' || k === 'KeyA') g.hold = on ? -1 : 0; if (k === 'ArrowRight' || k === 'KeyD') g.hold = on ? 1 : 0; },
  draw(g, c) { c.fillStyle = '#06101c'; c.fillRect(0, 0, g.W, g.H); c.strokeStyle = 'rgba(120,170,220,.1)'; c.lineWidth = 1; for (let k = 0; k < 14; k++) { const y = ((k / 14 + g.t * .03) % 1) * g.H; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= g.W; x += 20) c.lineTo(x, y + Math.sin(x * .05 + k) * 2); c.stroke(); }
    const prog = g.t / g.dur; c.fillStyle = '#2a2a2e'; rr(c, g.W * .3, g.H * .02, g.W * .4, g.H * .09, 6); c.fill(); txt(c, 'Bateau-entrepôt', g.W / 2, g.H * .065, fs(g, .7), '#aab');
    for (const L of g.lights) { const bx = this.beam(g, L) * g.W, ly = L.y * g.H, hw = L.w * g.W / 2; const grd = c.createRadialGradient(bx, ly, 2, bx, ly, hw * 1.2); grd.addColorStop(0, 'rgba(255,240,180,.75)'); grd.addColorStop(1, 'rgba(255,240,180,0)'); c.fillStyle = grd; c.beginPath(); c.ellipse(bx, ly, hw, g.H * .09, 0, 0, 7); c.fill();
      c.fillStyle = '#c8b070'; c.fillRect(g.W - 14, ly - 4, 10, 8); }
    const by = (.9 - prog * .78) * g.H, bx = g.x * g.W, s = Math.max(10, Math.min(g.W, g.H) * .04); c.fillStyle = g.lit ? '#ffd36a' : '#8a6a4a'; c.beginPath(); c.ellipse(bx, by, s * .5, s * 1.1, 0, 0, 7); c.fill(); c.strokeStyle = '#3a2a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx - s * 1.2, by + Math.sin(g.t * 6) * s * .3); c.lineTo(bx + s * 1.2, by - Math.sin(g.t * 6) * s * .3); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.2)'; for (let k = 1; k < 4; k++) { c.beginPath(); c.arc(bx, by + s * 1.1 + k * 6, 2, 0, 7); c.fill(); } },
};

// ------------------------------------------------------------------ 10. L'interrogatoire (garder la pression juste)
const interro = {
  id: 'interro', ico: '🗣️', name: 'L’interrogatoire', where: 'Vevey · Rue du Lac', mission: 'Vevey · L’enlèvement de Lucien', bonus: 350,
  intro: 'Le ravisseur est à terre, mais il ne dira pas où est Lucien si tu le brusques… ni si tu es trop gentil. Trouve le ton juste.',
  how: 'Maintiens « Presser » ou « Rassurer » (ou ↑ ↓) pour garder l’aiguille dans la zone verte. Remplis la barre des aveux en 30 s.',
  init(g) { g.dur = 30; g.v = .3; g.drift = 0; g.conf = 0; g.hold = 0; g.msg = '« J’dirai rien, t’entends ? »'; g.lines = ['« Bon… il y avait une voiture grise. »', '« On l’a emmené vers le quai… »', '« Près de la Grenette, une cave… »', '« Lucien va bien, je le jure ! »']; g.li = 0; },
  hud: g => 'Aveux ' + Math.round(g.conf * 100) + ' % · ' + Math.max(0, Math.ceil(g.dur - g.t)) + ' s',
  bt(g) { const h = Math.min(60, g.H * .16), w = Math.min(g.W * .42, 240); return [{ x: g.W / 2 - w - 8, y: g.H - h - 6, w, h }, { x: g.W / 2 + 8, y: g.H - h - 6, w, h }]; },
  update(g, dt) { g.drift += (rnd(-1, 1) * 1.6 - g.drift) * dt * 1.4; const push = g.hold || (g.bh || 0); g.v = clamp(g.v + (g.drift * .22 + push * .5) * dt, 0, 1);
    const z0 = .45, z1 = .68, ok = g.v > z0 && g.v < z1; g.ok = ok;
    if (ok) g.conf = clamp(g.conf + dt / 14, 0, 1); else g.conf = clamp(g.conf - dt / (g.v >= z1 ? 18 : 40), 0, 1);
    const li = Math.floor(g.conf * 4.2); if (li > g.li && li <= 4) { g.li = li; g.msg = g.lines[li - 1]; beep(520, .1); }
    if (!ok && Math.random() < dt * .6) g.msg = g.v >= z1 ? '« Je dirai plus rien ! » (trop de pression)' : '« Tu crois que tu me fais peur ? » (presse-le un peu)';
    if (g.conf >= 1) { g.score = Math.round((g.dur - g.t) * 10); g.end(true); } else if (g.t >= g.dur) g.end(false); },
  down(g, p) { const B = this.bt(g); if (inR(p, B[0])) g.bh = 1; else if (inR(p, B[1])) g.bh = -1; }, up(g) { g.bh = 0; },
  key(g, k, on) { if (k === 'ArrowUp') g.hold = on ? 1 : 0; if (k === 'ArrowDown') g.hold = on ? -1 : 0; },
  draw(g, c) { c.fillStyle = '#16121a'; c.fillRect(0, 0, g.W, g.H); const B = this.bt(g), cx = g.W / 2, cy = Math.min(g.H * .62, B[0].y - 14), r = Math.min(g.W * .38, cy - g.H * .1);
    const seg = (a0, a1, col) => { c.strokeStyle = col; c.lineWidth = Math.max(10, r * .14); c.beginPath(); c.arc(cx, cy, r, Math.PI + a0 * Math.PI, Math.PI + a1 * Math.PI); c.stroke(); };
    seg(0, .45, '#4a6a9a'); seg(.45, .68, '#3ac26a'); seg(.68, 1, '#c04040');
    txt(c, 'calme', cx - r * .85, cy + fs(g, .7), fs(g, .65), '#9ab'); txt(c, 'il craque', cx + r * .85, cy + fs(g, .7), fs(g, .65), '#e99');
    const a = Math.PI + g.v * Math.PI; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r * .9, cy + Math.sin(a) * r * .9); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, 7, 0, 7); c.fill();
    bar(c, g.W * .1, g.H * .04, g.W * .8, Math.max(8, g.H * .035), g.conf, '#ffd36a');
    btn(c, g, B[0], '▲ Presser', '#f08a6a', '#1a0a06', g.bh === 1 || g.hold === 1); btn(c, g, B[1], '▼ Rassurer', '#9fd8ff', '#06121c', g.bh === -1 || g.hold === -1); },
};

export const GAMES = { sceau, rythme, chiffre, penalty, relais, crochet, coffre, cartes, vendanges, barque, interro };
const ORDER = ['sceau', 'rythme', 'chiffre', 'penalty', 'relais', 'crochet', 'barque', 'cartes', 'vendanges', 'interro', 'coffre'];

// ------------------------------------------------------------------ interface commune
const CSS = `#mj{position:fixed;inset:0;z-index:60;background:#05070a;color:#eef1f4;display:flex;flex-direction:column;font-family:var(--body,system-ui);padding:max(6px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));gap:4px}
#mj.hidden{display:none}#mj .mj-top{display:flex;align-items:center;gap:8px;min-height:30px}#mj .mj-ti{flex:1;min-width:0}#mj h3{margin:0;font-size:clamp(14px,2.6vw,20px);color:#ffd36a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mj .mj-wh{font-size:11px;color:#9aa6b2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#mj .mj-hud{font-size:13px;font-weight:700;color:#e9dfca;white-space:nowrap}
#mj button{font:inherit;font-weight:700;border-radius:10px;padding:7px 14px;border:0;background:#ffd36a;color:#1a1200;cursor:pointer;touch-action:manipulation}#mj .mj-x{background:#3a3f46;color:#eee;padding:6px 10px;font-size:13px;flex:none}
#mj .mj-st{position:relative;flex:1;min-height:0;border-radius:12px;overflow:hidden;background:#000}#mj canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}
#mj .mj-msg{font-size:13px;color:#e9dfca;text-align:center;min-height:18px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mj .mj-card{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(8,10,14,.88);padding:10px;overflow:auto}
#mj .mj-in{max-width:520px;width:100%;display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center;margin:auto}#mj .mj-in p{margin:0;font-size:14px;line-height:1.35;color:#d8dee6}#mj .mj-in .mj-how{font-size:13px;color:#ffd36a;background:rgba(255,211,106,.08);border:1px solid rgba(255,211,106,.25);border-radius:10px;padding:6px 10px}
#mj .mj-big{font-size:26px;font-weight:800}#mj .mj-row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}#mj .mj-sec{background:#3a3f46;color:#eee}
#mj .mj-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px;overflow:auto;padding:2px}#mj .mj-it{display:flex;gap:10px;align-items:center;background:#161b22;border:1px solid #2a313a;border-radius:12px;padding:8px 10px;text-align:left}
#mj .mj-it .ic{font-size:26px;flex:none}#mj .mj-it b{display:block;font-size:14px;color:#ffd36a}#mj .mj-it small{display:block;font-size:11px;color:#9aa6b2;line-height:1.25}#mj .mj-it .rc{font-size:11px;color:#7aff8a}#mj .mj-it button{margin-left:auto;flex:none}
@media (max-height:440px){#mj{gap:2px}#mj .mj-top{min-height:26px}#mj h3{font-size:14px}#mj .mj-wh{font-size:10px}#mj .mj-hud{font-size:12px}#mj .mj-msg{font-size:11.5px;min-height:15px}#mj .mj-in{gap:5px}#mj .mj-in p{font-size:12px;line-height:1.25}#mj .mj-in .mj-how{font-size:11.5px;padding:4px 8px}#mj .mj-big{font-size:20px}#mj button{padding:6px 12px}}
@media (max-width:520px){#mj .mj-hud{font-size:11.5px}#mj .mj-wh{display:none}}`;
function ensureUI() {
  if (ov) return; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  ov = document.createElement('div'); ov.id = 'mj'; ov.className = 'hidden'; document.body.appendChild(ov);
  addEventListener('keydown', e => { if (!run || !run.g || run.g.over) return; if (e.code === 'Escape') return; const G = run.G; if (G.key) { G.key(run.g, e.code, true); e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener('keyup', e => { if (!run || !run.g || run.g.over) return; const G = run.G; if (G.key && G.key.length > 2) G.key(run.g, e.code, false); }, true);
  addEventListener('resize', () => run && fit());
}
function fit() { if (!cv) return; const r = cv.parentElement.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(10, r.width * d); cv.height = Math.max(10, r.height * d); cx.setTransform(d, 0, 0, d, 0, 0); if (run && run.g) { run.g.W = r.width; run.g.H = r.height; } }
let prevState = null;
function openOv() { ensureUI(); ov.classList.remove('hidden'); if (S.state === 'play') { prevState = 'play'; S.state = 'mj'; } else prevState = null; document.exitPointerLock?.(); try { document.body.classList.add('mj-open'); } catch (e) {} }
function closeOv() { cancelAnimationFrame(raf); ov.classList.add('hidden'); ov.innerHTML = ''; cv = cx = null; if (S.state === 'mj') S.state = prevState || 'play'; prevState = null; document.body.classList.remove('mj-open'); }

// opts : { story: true (bonus + texte), title, onQuit } · done({ ok, score, skipped })
export function play(id, opts = {}, done = () => {}) {
  const G = GAMES[id]; if (!G) { done({ ok: true, skipped: true }); return; }
  openOv(); if (!ST.seen.includes(id)) { ST.seen.push(id); persist(); }
  ov.innerHTML = `<div class="mj-top"><div class="mj-ti"><h3>${G.ico} ${G.name}</h3><div class="mj-wh">${G.where}${opts.story ? ' · ' + G.mission : ' · entraînement'}</div></div><div class="mj-hud"></div><button class="mj-x">✕</button></div>
    <div class="mj-st"><canvas></canvas><div class="mj-card"></div></div><div class="mj-msg"></div>`;
  cv = ov.querySelector('canvas'); cx = cv.getContext('2d'); const card = ov.querySelector('.mj-card'), hud = ov.querySelector('.mj-hud'), msg = ov.querySelector('.mj-msg');
  run = { G, g: null, opts, done }; fit();
  const finish = res => { const r = run; run = null; closeOv(); r.done(res); };
  ov.querySelector('.mj-x').onclick = () => { if (run && run.g && !run.g.over) { run.g.over = true; } showResult(false, true); };
  function showIntro() {
    card.style.display = ''; card.innerHTML = `<div class="mj-in"><p>${G.intro}</p><div class="mj-how">${G.how}</div><div class="mj-row"><button class="mj-go">▶ Jouer</button>${opts.story ? '<button class="mj-sec mj-skip">Passer (sans bonus)</button>' : ''}</div></div>`;
    card.querySelector('.mj-go').onclick = start; const sk = card.querySelector('.mj-skip'); if (sk) sk.onclick = () => finish({ ok: false, skipped: true });
    drawIdle();
  }
  function drawIdle() { const r = cv.parentElement.getBoundingClientRect(); const g = { W: r.width, H: r.height, t: 0, score: 0, end() {} }; try { G.init(g); G.draw(g, cx); } catch (e) {} }
  function start() {
    card.style.display = 'none'; card.innerHTML = ''; msg.textContent = '';
    const r = cv.parentElement.getBoundingClientRect(); const g = { W: r.width, H: r.height, t: 0, score: 0, over: false, msg: '' };
    g.end = ok => { if (g.over) return; g.over = true; setTimeout(() => showResult(ok), 350); };
    run.g = g; G.init(g); let last = performance.now();
    const loop = now => { if (!run || run.g !== g) return; const dt = Math.min(.05, (now - last) / 1000); last = now; if (!g.over) { g.t += dt; G.update(g, dt); } cx.clearRect(0, 0, g.W, g.H); G.draw(g, cx); hud.textContent = G.hud ? G.hud(g) : ''; if (msg.textContent !== g.msg) msg.textContent = g.msg || ''; raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
  }
  const pt = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.onpointerdown = e => { if (!run || !run.g || run.g.over) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) {} G.down && G.down(run.g, pt(e)); };
  cv.onpointermove = e => { if (run && run.g && !run.g.over && G.move) G.move(run.g, pt(e)); };
  cv.onpointerup = cv.onpointercancel = e => { if (run && run.g && G.up) G.up(run.g, pt(e)); };
  function showResult(ok, quit) {
    if (!run) return; const g = run.g, score = g ? g.score : 0, best = ST.rec[id] || 0, rec = ok && score > best;
    if (ok) { if (rec) ST.rec[id] = score; if (!ST.won.includes(id)) ST.won.push(id); persist(); }
    const bonus = opts.story && ok ? G.bonus : 0;
    card.style.display = ''; card.innerHTML = `<div class="mj-in"><div class="mj-big" style="color:${ok ? '#7aff8a' : '#ff8a7a'}">${quit ? 'Partie interrompue' : ok ? '✔ Réussi !' : '✖ Raté'}</div>
      <p>${ok ? 'Score : <b>' + score + '</b>' + (rec ? ' · nouveau record !' : best ? ' · record : ' + best : '') + (bonus ? '<br>Bonus de mission : <b>+' + bonus + ' CHF</b>' : '') : opts.story ? 'L’histoire continue quand même : tu peux réessayer pour le bonus, ou continuer.' : 'Encore une fois ?'}</p>
      <div class="mj-row">${ok ? '' : '<button class="mj-re">↻ Réessayer</button>'}<button class="${ok ? '' : 'mj-sec '}mj-ok">${opts.story ? 'Continuer l’histoire ▶' : ok ? 'Retour' : 'Quitter'}</button>${ok && !opts.story ? '<button class="mj-sec mj-re">↻ Rejouer</button>' : ''}</div></div>`;
    const re = card.querySelector('.mj-re'); if (re) re.onclick = () => { if (run) run.g = null; showIntro(); start(); };
    card.querySelector('.mj-ok').onclick = () => { if (bonus) { try { addMoney(bonus, 'Mini-jeu : ' + G.name); } catch (e) {} A && A.toast && A.toast('🎮 ' + G.name + ' · +' + bonus + ' CHF'); } finish({ ok, score }); };
  }
  showIntro();
}

// ------------------------------------------------------------------ liste « Mini-jeux de l'histoire » (menu)
export function openList(back) {
  openOv(); const S0 = ST;
  ov.innerHTML = `<div class="mj-top"><div class="mj-ti"><h3>🎮 Mini-jeux de l’histoire</h3><div class="mj-wh">${S0.won.length}/${ORDER.length} réussis · chacun apparaît pendant une mission du Mode Histoire</div></div><button class="mj-x">✕</button></div>
    <div class="mj-list">${ORDER.map(k => { const G = GAMES[k]; return `<div class="mj-it"><span class="ic">${G.ico}</span><div><b>${G.name}</b><small>${G.mission}</small><small>${G.where}</small><span class="rc">${S0.won.includes(k) ? '✔ réussi · record ' + (S0.rec[k] || 0) : S0.seen.includes(k) ? 'rencontré' : 'à découvrir dans l’histoire'}</span></div><button data-k="${k}">Jouer</button></div>`; }).join('')}</div>`;
  ov.querySelector('.mj-x').onclick = () => { closeOv(); back && back(); };
  ov.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { closeOv(); play(b.dataset.k, {}, () => openList(back)); });
}

// ------------------------------------------------------------------ branchements dans les histoires
function hookRiviera() {
  // ids des quêtes, étape après laquelle on insère le mini-jeu (repérée par son type et un mot de l'objectif)
  const PLAN = [
    ['v4', s => s.t === 'collect', 'crochet', 'Crochète le cadenas de la caisse'],
    ['v5', s => s.t === 'talk' && !s.if && /Fais-le sauter/.test(JSON.stringify(s.lines)), 'barque', 'Approche le bateau-entrepôt en barque, hors des projecteurs'],
    ['m3b', s => s.t === 'fight', 'cartes', 'Joue la dernière main contre le croupier'],
    ['m4', s => s.t === 'talk', 'vendanges', 'Sauve la récolte du vigneron'],
    ['ve3b', s => s.t === 'chase', 'interro', 'Fais parler le ravisseur'],
    ['ve4', s => s.t === 'collect', 'coffre', 'Ouvre le coffre du registre'],
  ];
  for (const [qid, after, game, obj] of PLAN) {
    const q = Object.values(rivQ).flat().find(x => x && x.id === qid); if (!q || q.steps.some(s => s.fn === 'mj_' + game)) continue;
    const i = q.steps.findIndex(after); if (i < 0) continue;
    q.steps.splice(i + 1, 0, { t: 'hook', fn: 'mj_' + game, obj: '🎮 ' + obj });
    RIV_HOOKS['mj_' + game] = (C, cb) => setTimeout(() => play(game, { story: true }, () => cb && cb()), 300);
  }
}
function hookMission() {
  const M = MISSIONS.c1m1; if (!M) return; const st = M.steps.find(s => s.t === 'talk' && s.who === 'notaire'); if (!st || st.mj) return;
  const orig = st.run; st.mj = true; st.run = ctx => play('sceau', { story: true }, () => orig(ctx));
}

export function initMiniJeux(api) {
  A = api; ensureUI();
  try { hookRiviera(); } catch (e) { console.warn('mini-jeux riviera', e); }
  try { hookMission(); } catch (e) { console.warn('mini-jeux mission', e); }
  // carte dans la rangée « Mini-jeux » du menu principal
  const addCard = () => { const H = window.__HUB; if (!H || !H.MODES) return setTimeout(addCard, 1000); const row = H.MODES.mini; if (!row || row.some(m => m.mjStory)) return;
    row.splice(0, 0, { mjStory: true, ico: '🎮', name: 'Mini-jeux de l’histoire', d: ORDER.length + ' jeux des missions : sceau du Notaire, penalty, vendanges, barque de nuit, interrogatoire…', run: () => { const wasHub = H.hubOpen && H.hubOpen(); try { H.close(); } catch (e) {} openList(() => { if (wasHub) try { H.open(); } catch (e) {} }); } }); };
  addCard();
  window.__MJ = { play, GAMES, openList, ST, get run() { return run; } };
}
