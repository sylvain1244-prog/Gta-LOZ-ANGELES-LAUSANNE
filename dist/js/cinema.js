// v60 : Cinéma du Léman (Flon). Accueil + salle de projection, programmation, lecteur HTML5.
// Lecteur : <video> natif avec sous-titres WebVTT, ou séance « dans le moteur » (canvas) quand il n'y a pas de vidéo.
// Rien n'est diffusé depuis un service externe : seulement des vidéos du jeu (originales de Toledo) et des scènes du jeu.
// D'autres modules (campagne, épilogues…) ajoutent leurs scènes revoyables avec window.__CINE.register({...}).
import { THREE } from './core.js';
import { S, addMoney } from './game.js';
import { IH } from './interiors.js';

let A = null;
const PRICE = 14;
const st = () => { const s = (S.sup ??= {}); return (s.cine ??= { seen: {}, ticket: null }); };
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ programmation
const BASE = [
  { id: 'ouverture', title: 'Loz’Angeles Super · le film d’ouverture', len: '0:38', tag: 'Vidéo originale de Toledo',
    desc: 'Kaito sur les quais d’Ouchy, la rencontre, la nuit au Flon, le casino. Sous-titres descriptifs.',
    video: 'assets/intro/intro.mp4', poster: 'assets/intro/poster.jpg', vtt: 'assets/cinema/ouverture.vtt' },
  { id: 'heros3', title: 'Le Héros du Léman III', len: '0:45', tag: 'Bande-annonce · dans le moteur',
    desc: 'La suite que personne n’a demandée. Un héros, un lac, beaucoup trop d’éclairs.', slides: () => HEROS3 },
  { id: 'ciel', title: 'Lausanne vue du ciel', len: '1:10', tag: 'Film en 3D · ville du jeu',
    desc: 'La Cathédrale, la Riponne, la Palud, Saint-François, le Grand-Pont et le Flon, filmés dans la ville du jeu.',
    engine: done => { const F = window.__FILM; if (!F?.play) return false; F.play(done); return true; } },
  { id: 'eclair', title: 'L’Éclair d’Ouchy · récapitulatif', len: '0:30', tag: 'Scène débloquée',
    desc: 'L’arrivée de Kaito au bord du lac et la rencontre avec Leïla, racontées en images.',
    unlocked: () => !!(S.sup?.arr?.seen || S.sup?.arr?.done?.length), slides: () => ECLAIR },
];
const EXTRA = [];
export function registerCinematic(def) {
  if (!def?.id || EXTRA.some(d => d.id === def.id) || BASE.some(d => d.id === def.id)) return false;
  EXTRA.push({ tag: 'Scène débloquée', len: '', ...def }); return true;
}
export function programme() { return [...BASE, ...EXTRA].map(d => ({ ...d, open: !d.unlocked || !!safe(d.unlocked) })); }
const safe = f => { try { return f(); } catch (e) { return false; } };

// ------------------------------------------------------------------ séances dans le moteur (canvas)
const HEROS3 = [
  { d: 4, fx: 'stars', title: 'TÊTARD PICTURES PRÉSENTE', sub: '' },
  { d: 5, fx: 'lake', sub: 'Lausanne. Une ville tranquille. Trop tranquille.' },
  { d: 5, fx: 'storm', sub: 'Jusqu’au jour où l’orage violet est revenu.' },
  { d: 5, fx: 'city', sub: 'Les familles se partagent le Flon. La Garde Lémanique compte les jours.' },
  { d: 5, fx: 'hero', sub: '« Je ne suis pas un héros. Je suis juste quelqu’un qui vole au-dessus du m2. »' },
  { d: 5, fx: 'storm', sub: 'Cet hiver, la fondue ne sera pas la seule chose à chauffer.' },
  { d: 6, fx: 'lake', title: 'LE HÉROS DU LÉMAN III', sub: 'Bientôt sur cet écran. Et seulement sur cet écran.' },
  { d: 4, fx: 'stars', title: 'FIN', sub: 'Aucun cygne n’a été blessé pendant le tournage.' },
];
const ECLAIR = [
  { d: 5, fx: 'storm', title: 'L’ÉCLAIR D’OUCHY', sub: 'Un soir d’orage, un éclair frappe les quais d’Ouchy.' },
  { d: 5, fx: 'hero', sub: 'Kaito se relève au milieu des pavés fendus. Il ne se souvient de presque rien.' },
  { d: 5, fx: 'lake', sub: 'Leïla l’aide à marcher jusqu’au bord du lac. Elle ne pose pas de questions.' },
  { d: 5, fx: 'city', sub: 'Plus haut, au Flon, Velvet sait déjà qu’un nouveau venu a des pouvoirs.' },
  { d: 5, fx: 'hero', sub: 'Le premier combat. La première fois que Lausanne le voit voler.' },
  { d: 5, fx: 'stars', sub: 'Ce soir-là, Kaito a trouvé une ville. Et quelqu’un qui l’attendait.' },
];
function drawSlide(g, w, h, s, t, T) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  const pal = { stars: ['#05060f', '#1b1530'], lake: ['#f2a65a', '#3b6ea8'], storm: ['#1a1030', '#4a2a6a'], city: ['#0b0d1d', '#3a1f4a'], hero: ['#123a6a', '#f0b070'] }[s.fx] || ['#000', '#222'];
  sky.addColorStop(0, pal[0]); sky.addColorStop(1, pal[1]); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const hz = h * .62;
  if (s.fx === 'stars' || s.fx === 'city' || s.fx === 'storm') { g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { const x = (i * 97.3) % w, y = (i * 53.1) % hz, a = .3 + .7 * Math.abs(Math.sin(T * 1.3 + i)); g.globalAlpha = a * (s.fx === 'storm' ? .35 : .8); g.fillRect(x, y, 2, 2); } g.globalAlpha = 1; }
  if (s.fx !== 'stars') { // Alpes et lac
    g.fillStyle = s.fx === 'lake' || s.fx === 'hero' ? '#6a7aa0' : '#1d1a33'; g.beginPath(); g.moveTo(0, hz);
    for (let x = 0; x <= w; x += w / 12) g.lineTo(x, hz - h * (.08 + .07 * Math.abs(Math.sin(x * .013 + 1.7)))); g.lineTo(w, hz); g.fill();
    const lk = g.createLinearGradient(0, hz, 0, h); lk.addColorStop(0, s.fx === 'lake' ? '#5b8fc0' : '#1c2a4a'); lk.addColorStop(1, '#0b1424'); g.fillStyle = lk; g.fillRect(0, hz, w, h - hz);
    g.strokeStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 9; i++) { const y = hz + 8 + i * (h - hz) / 9; g.beginPath(); for (let x = 0; x <= w; x += 12) g.lineTo(x, y + Math.sin(x * .05 + T * 2 + i) * 2); g.stroke(); }
  }
  if (s.fx === 'city') { for (let i = 0; i < 18; i++) { const bw = w / 18, bh = h * (.12 + .18 * Math.abs(Math.sin(i * 2.3))); g.fillStyle = '#0d0b18'; g.fillRect(i * bw, hz - bh, bw - 2, bh); g.fillStyle = i % 3 ? '#ffcf6a' : '#ff5ab0'; for (let k = 0; k < 4; k++) if ((i + k) % 2) g.fillRect(i * bw + 4 + k * 5, hz - bh + 8 + k * 9, 3, 4); } }
  if (s.fx === 'storm' && (Math.sin(T * 7) > .93 || t < .15)) { g.strokeStyle = '#d9b8ff'; g.lineWidth = 3; g.beginPath(); let x = w * (.3 + .4 * ((Math.floor(T) * 37) % 10) / 10), y = 0; g.moveTo(x, y); while (y < hz) { x += (Math.random() - .5) * 40; y += 18; g.lineTo(x, y); } g.stroke(); g.fillStyle = 'rgba(200,170,255,.18)'; g.fillRect(0, 0, w, h); }
  if (s.fx === 'hero') { const x = w * (.15 + .7 * (t / s.d)), y = h * .3 + Math.sin(T * 3) * 8; g.save(); g.translate(x, y); g.rotate(-.25); g.fillStyle = '#121a2a'; g.fillRect(-26, -6, 52, 12); g.beginPath(); g.arc(30, 0, 8, 0, 7); g.fill(); g.fillStyle = 'rgba(120,200,255,.5)'; g.fillRect(-60, -2, 34, 4); g.restore(); }
  if (s.title) { const a = Math.min(1, t / .8, (s.d - t) / .6); g.globalAlpha = Math.max(0, a); g.fillStyle = '#fff2d6'; g.textAlign = 'center'; g.font = '700 ' + Math.round(h * .085) + 'px Cinzel, Georgia, serif'; g.fillText(s.title, w / 2, h * .42); g.globalAlpha = 1; }
}

// ------------------------------------------------------------------ lecteur
const CINE = { open: false, cur: null };
let ov = null, raf = 0;
function ui() {
  if (ov) return ov;
  ov = document.createElement('div'); ov.id = 'cine-player';
  ov.innerHTML = `<style>#cine-player{position:fixed;inset:0;z-index:70;background:#000;display:flex;flex-direction:column;color:#f3ead8;font:600 14px system-ui;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)}
#cine-player.hidden{display:none}#cine-player header{display:flex;align-items:center;gap:8px;padding:6px 10px;background:#140b10}#cine-player header b{flex:1;font:700 15px system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cine-player .stage{flex:1;position:relative;min-height:0;display:flex;align-items:center;justify-content:center;background:#000}#cine-player video,#cine-player canvas{max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain;background:#000}
#cine-player .sub{position:absolute;left:6%;right:6%;bottom:6%;text-align:center;font:600 clamp(14px,3.4vmin,22px) system-ui;text-shadow:0 0 4px #000,0 2px 6px #000;pointer-events:none}#cine-player .sub span{background:#000a;padding:2px 8px;border-radius:4px;line-height:1.5}
#cine-player .msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:20px;background:#000c}#cine-player .msg.hidden,#cine-player .sub.hidden{display:none}
#cine-player footer{display:flex;align-items:center;gap:8px;padding:6px 10px 8px;background:#140b10}#cine-player button{min-width:44px;min-height:40px;border:1px solid #c79a5a;border-radius:9px;background:#2a1820;color:#fff1da;font:700 14px system-ui;padding:0 12px}
#cine-player button[aria-pressed=false]{opacity:.55}#cine-player .bar{flex:1;height:8px;border-radius:4px;background:#3a2a30;overflow:hidden}#cine-player .bar i{display:block;height:100%;width:0;background:#e7b45a}#cine-player .tm{min-width:74px;text-align:right;font:600 12px system-ui;opacity:.85}</style>
<header><b class="ttl"></b><button type="button" data-a="close">✕ Retour au jeu</button></header>
<div class="stage"><div class="sub"><span></span></div><div class="msg hidden"></div></div>
<footer><button type="button" data-a="play">⏸ Pause</button><button type="button" data-a="back">⟲ 10 s</button><button type="button" data-a="cc" aria-pressed="true">CC</button><div class="bar"><i></i></div><span class="tm"></span></footer>`;
  document.body.appendChild(ov);
  ov.addEventListener('pointerdown', e => e.stopPropagation());
  ov.addEventListener('click', e => { const a = e.target.closest('button')?.dataset.a; if (a) act(a); });
  addEventListener('keydown', e => { if (!CINE.open) return; if (e.code === 'Escape') { e.preventDefault(); close(); } else if (e.code === 'Space') { e.preventDefault(); act('play'); } e.stopPropagation(); }, true);
  return ov;
}
const $q = s => ov.querySelector(s);
function act(a) {
  const c = CINE.cur; if (!c) return;
  if (a === 'close') return close();
  if (a === 'play') { c.paused = !c.paused; if (c.video) { if (c.paused) c.video.pause(); else c.video.play().catch(() => {}); } syncButtons(); }
  if (a === 'back') { if (c.video) c.video.currentTime = Math.max(0, c.video.currentTime - 10); else c.t = Math.max(0, c.t - 10); }
  if (a === 'cc') { c.cc = !c.cc; if (c.video && c.video.textTracks[0]) c.video.textTracks[0].mode = c.cc ? 'showing' : 'hidden'; syncButtons(); }
}
function syncButtons() { const c = CINE.cur; if (!c) return; $q('[data-a=play]').textContent = c.paused ? '▶ Lecture' : '⏸ Pause'; $q('[data-a=cc]').setAttribute('aria-pressed', String(c.cc)); $q('.sub').classList.toggle('hidden', !c.cc || !!c.video); }
const fmtT = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function showMsg(t) { const m = $q('.msg'); m.innerHTML = t; m.classList.toggle('hidden', !t); }

export function playItem(item, onEnd) {
  if (CINE.open) return false;
  if (item.engine) { // film 3D du jeu : il a sa propre interface et rend la main à la fin
    A?.releaseRoomInput?.();
    if (!item.engine(() => { markSeen(item); onEnd?.(); })) { A?.toast('Ce film n’est pas disponible pour le moment.', true); return false; }
    return true;
  }
  ui(); ov.classList.remove('hidden'); CINE.open = true; document.exitPointerLock?.(); A?.releaseRoomInput?.();
  $q('.ttl').textContent = item.title;
  const stage = $q('.stage'); stage.querySelectorAll('video,canvas').forEach(n => n.remove()); showMsg('');
  const c = CINE.cur = { item, onEnd, paused: false, cc: true, t: 0 };
  if (item.video) {
    const v = c.video = document.createElement('video');
    v.setAttribute('playsinline', ''); v.preload = 'auto'; v.poster = item.poster || ''; v.crossOrigin = 'anonymous';
    v.src = item.video;
    if (item.vtt) { const tr = document.createElement('track'); tr.kind = 'subtitles'; tr.srclang = 'fr'; tr.label = 'Français'; tr.src = item.vtt; tr.default = true; v.appendChild(tr); }
    stage.prepend(v);
    v.addEventListener('ended', () => finish());
    v.addEventListener('error', () => fallback(c));
    v.addEventListener('loadedmetadata', () => { if (v.textTracks[0]) v.textTracks[0].mode = c.cc ? 'showing' : 'hidden'; });
    v.addEventListener('timeupdate', () => { $q('.bar i').style.width = (v.duration ? v.currentTime / v.duration * 100 : 0) + '%'; $q('.tm').textContent = fmtT(v.currentTime) + ' / ' + fmtT(v.duration || 0); });
    v.play().catch(() => { c.paused = true; syncButtons(); showMsg('Touche ▶ Lecture pour lancer la séance.'); setTimeout(() => showMsg(''), 2500); });
    c.watchdog = setTimeout(() => { if (CINE.cur === c && v.readyState < 2) fallback(c); }, 12000);
  } else runSlides(c, item.slides());
  syncButtons();
  return true;
}
function fallback(c) { // la vidéo ne charge pas : on ne bloque pas, on montre la version courte
  if (CINE.cur !== c || c.fell) return; c.fell = true; clearTimeout(c.watchdog);
  c.video?.remove(); c.video = null;
  showMsg('La vidéo ne se charge pas. Voici la version courte.'); setTimeout(() => showMsg(''), 2200);
  runSlides(c, [{ d: 4, fx: 'stars', title: c.item.title.toUpperCase(), sub: '' }, { d: 5, fx: 'lake', sub: c.item.desc || '' }]);
  syncButtons();
}
function runSlides(c, slides) {
  const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540; $q('.stage').prepend(cv);
  const g = cv.getContext('2d'), total = slides.reduce((a, s) => a + s.d, 0);
  let last = performance.now(), T = 0;
  const loop = now => {
    if (CINE.cur !== c) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!c.paused) { c.t += dt; T += dt; }
    if (c.t >= total) return finish();
    let acc = 0, s = slides[0]; for (const x of slides) { if (c.t < acc + x.d) { s = x; break; } acc += x.d; }
    drawSlide(g, cv.width, cv.height, s, c.t - acc, T);
    const sp = $q('.sub span'); if (sp.textContent !== s.sub) sp.textContent = s.sub || ''; sp.style.display = s.sub ? '' : 'none';
    $q('.bar i').style.width = (c.t / total * 100) + '%'; $q('.tm').textContent = fmtT(c.t) + ' / ' + fmtT(total);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}
function markSeen(item) { st().seen[item.id] = (st().seen[item.id] || 0) + 1; }
function finish() { const c = CINE.cur; if (!c) return; markSeen(c.item); close(true); }
export function close(ended = false) {
  const c = CINE.cur; if (!c) return;
  clearTimeout(c.watchdog); cancelAnimationFrame(raf);
  if (c.video) { c.video.pause(); c.video.removeAttribute('src'); c.video.load(); }
  CINE.cur = null; CINE.open = false; ov?.classList.add('hidden');
  ov?.querySelectorAll('.stage video,.stage canvas').forEach(n => n.remove());
  A?.releaseRoomInput?.();
  A?.toast(ended ? 'Fin de la séance · ' + c.item.title : 'Séance interrompue · tu peux la reprendre au fauteuil.');
  try { c.onEnd?.(ended); } catch (e) { console.warn('cinéma', e); }
}

// ------------------------------------------------------------------ la salle
function posterTex(item) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 224; const g = c.getContext('2d');
  drawSlide(g, 512, 224, { fx: item?.slides ? item.slides()[1]?.fx || 'lake' : 'city', d: 9 }, 2, 3);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 512, 224);
  g.fillStyle = '#fff4dc'; g.textAlign = 'center'; g.font = '700 30px Cinzel, Georgia, serif'; g.fillText((item?.title || 'CINÉMA DU LÉMAN').toUpperCase().slice(0, 30), 256, 112);
  g.font = '600 16px system-ui'; g.fillText(item ? 'SÉANCE PRÊTE · ' + (item.tag || '') : 'PROCHAINE SÉANCE BIENTÔT', 256, 150);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function boardTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 384; const g = c.getContext('2d');
  g.fillStyle = '#120a0e'; g.fillRect(0, 0, 512, 384); g.fillStyle = '#e7b45a'; g.fillRect(0, 0, 512, 8);
  g.fillStyle = '#fff1da'; g.font = '700 30px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.fillText('PROGRAMMATION', 256, 50);
  g.textAlign = 'left'; g.font = '600 19px system-ui';
  programme().slice(0, 6).forEach((p, i) => { g.fillStyle = p.open ? '#f3ead8' : '#7a6a6a'; g.fillText((p.open ? '● ' : '○ ') + p.title.slice(0, 34), 26, 100 + i * 44); g.fillStyle = '#c79a5a'; g.font = '500 14px system-ui'; g.fillText(p.open ? (p.len ? p.len + ' · ' : '') + p.tag : 'À débloquer dans l’histoire', 50, 120 + i * 44); g.font = '600 19px system-ui'; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// cloison accueil / salle : z = SPLIT ; accueil entre SPLIT et +hd (porte de sortie), salle entre -hd et SPLIT.
const SPLIT = 2.6;
export function cinemaRoom(R) {
  const { box, cyl, lamp, plant, npc, LK, signTex } = IH, { hw, hd, H } = R;
  // ---------- salle de projection
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(hw * 1.55, hw * .66), new THREE.MeshBasicMaterial({ map: posterTex(null), toneMapped: false }));
  scr.position.set(0, 2.45, -hd + .06); R.g.add(scr); R.screen = scr;
  box(R, hw * 1.7, .3, .3, 0x5a0a14, 0, H - .6, -hd + .1); box(R, hw * 1.7, .25, .2, 0x1a0608, 0, .2, -hd + .1);
  for (const sx of [-1, 1]) box(R, .9, H - .3, .25, 0x6a0c18, sx * (hw * .82), 0, -hd + .2); // rideaux
  box(R, hw * 2, .02, 3.2, 0x1c0a10, 0, 0, -hd + 1.6); // parterre devant l'écran
  for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) {
    if (i === 4) continue; // allée centrale
    const x = -3.6 + i * .9, z = -hd + 4 + r * 1.25, y = r * .1;
    box(R, .7, .45 + y, .6, 0x8a0a1a, x, 0, z, {}, true); box(R, .7, .6, .12, 0x8a0a1a, x, .45 + y, z + .3);
    if ((r * 9 + i) % 4 === 0) npc(R, LK({ body: (r + i) % 2, hair: (i % 7), hairCol: r, outfit: [5, 6, 2, 11, 7][(r + i) % 5], skin: (i + r) % 6 }), x, z - .05, Math.PI, 'sit');
  }
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) box(R, .1, .3, .1, 0xffc070, sx * (hw - .1), 2.5, -hd + 2 + i * 3, { e: 0xffc070, ei: 2.5, tm: false });
  box(R, .5, .12, .3, 0x2aff7a, -hw + .6, 2.3, SPLIT - .2, { e: 0x2aff7a, ei: 2, tm: false }); // « sortie »
  // ---------- cloison avec passage
  for (const s of [-1, 1]) { const w = hw - 1.5; box(R, w, H, .2, 0x3a0d14, s * (1.5 + w / 2), 0, SPLIT, { ei: .2 }, true); }
  box(R, 3, .7, .2, 0x3a0d14, 0, H - .7, SPLIT, { ei: .2 });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.8, .5), new THREE.MeshBasicMaterial({ map: signTex('SALLE 1'), toneMapped: false })); sg.position.set(0, H - .36, SPLIT + .11); R.g.add(sg);
  // ---------- accueil
  box(R, hw * 2 - .2, .02, hd - SPLIT - .2, 0x5a1a22, 0, 0, (SPLIT + hd) / 2 + .1); // moquette
  box(R, 2.8, 1.05, .7, 0x2a1a14, -4, 0, SPLIT + 2.2, {}, true); box(R, 2.95, .08, .8, 0xc79a5a, -4, 1.05, SPLIT + 2.2); // billetterie
  try { npc(R, LK({ body: 1, outfit: 6, hair: 5, hairCol: 3 }), -4, SPLIT + 1.6, 0, 'idle'); } catch {}
  box(R, 2.4, 1.0, .7, 0x3a2420, 4, 0, SPLIT + 2.2, {}, true); box(R, 2.5, .08, .8, 0xf0e2c0, 4, 1.0, SPLIT + 2.2); // confiserie
  for (let k = 0; k < 5; k++) cyl(R, .1, .28, [0xf5e6a0, 0xd83a3a, 0x3a7ad8, 0xf5e6a0, 0x7ad83a][k], 3.2 + k * .4, 1.08, SPLIT + 2.2, { e: 0xffffff, ei: .2 });
  try { npc(R, LK({ outfit: 4, hair: 1, skin: 2 }), 4, SPLIT + 1.6, 0, 'idle'); } catch {}
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), new THREE.MeshBasicMaterial({ map: boardTex(), toneMapped: false }));
  board.position.set(-hw + .06, 1.9, hd - 2.2); board.rotation.y = Math.PI / 2; R.g.add(board); R.board = board;
  for (const x of [-hw + 1, hw - 1]) plant(R, x, hd - .9, .75);
  lamp(R, -4, SPLIT + 2.2, H, 0xffe2b0); lamp(R, 4, SPLIT + 2.2, H, 0xffe2b0); lamp(R, 0, hd - 2, H, 0xffd9a0);
  R.onEnter = () => { R.board.material.map?.dispose(); R.board.material.map = boardTex(); const it = ticketItem(); R.screen.material.map?.dispose(); R.screen.material.map = posterTex(it); };
  R.actAt = null;
  R.acts = [
    { at: [-4, SPLIT + 2.95], txt: 'Billetterie · programmation', run: () => openBox(R) },
    { at: [-hw + 1.1, hd - 2.2], txt: 'Lire la programmation', run: () => readBoard() },
    { at: [4, SPLIT + 2.95], txt: 'Confiserie · popcorn 6 CHF', run: () => { if (S.money < 6) return 'Pas assez d’argent.'; addMoney(-6, 'Cinéma du Léman'); S.stamina = Math.min(100, (S.stamina || 0) + 20); return 'Un cornet de popcorn salé. Endurance +20.'; } },
    { at: [0, -hd + 5.2], txt: () => { const it = ticketItem(); return it ? 'S’asseoir · ' + it.title : 'Salle 1 · prends un billet à l’accueil'; }, run: () => seat(R) },
  ];
}
const ticketItem = () => programme().find(p => p.id === st().ticket && p.open) || null;
function say(txt, choices) { A.say([{ who: 'Cinéma du Léman', col: '#e7b45a', txt, choices }]); }
function readBoard() {
  const list = programme();
  say(list.map(p => (p.open ? '● ' : '○ ') + p.title + (p.open ? ' (' + p.tag + ')' : ' · à débloquer')).join(' / ') + '. Séances à toute heure : le projectionniste est du genre insomniaque.');
}
function openBox(R) {
  const list = programme().filter(p => p.open), t = ticketItem();
  say((t ? 'Ton billet : ' + t.title + '. ' : '') + 'Quel film ? Billet ' + PRICE + ' CHF de jeu ; les films déjà vus sont offerts.',
    list.slice(0, 5).map(p => ({ txt: p.title + (st().seen[p.id] ? ' · offert' : ''), fn: () => {
      if (!st().seen[p.id]) { if (S.money < PRICE) { A.toast('Pas assez d’argent', true); return; } addMoney(-PRICE, 'Cinéma du Léman · ' + p.title); }
      st().ticket = p.id; A.commitPosition?.(); R.onEnter?.();
      say(p.desc + ' Salle 1, tout droit. Installe-toi au fauteuil de l’allée centrale.');
    } })).concat([{ txt: 'Plus tard', fn: () => {} }]));
}
function seat(R) {
  const it = ticketItem(); if (!it) return 'Prends d’abord un billet à la billetterie.';
  playItem(it, () => { R.onEnter?.(); });
}

export function initCinema(api) {
  A = api;
  window.__CINE = { register: registerCinematic, programme, play: id => { const p = programme().find(x => x.id === id); return p ? playItem(p) : false; }, close, get open() { return CINE.open; }, st };
}
export const cineOpen = () => CINE.open;
