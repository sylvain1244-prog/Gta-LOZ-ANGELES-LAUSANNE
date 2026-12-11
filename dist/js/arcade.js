// Phase 4 (fin) : salle d'arcade « Arcade Foudre » près de Saint-François (3 bornes rétro jouables au doigt)
// et Atelier Gadgets (trousse, fumigène, impulsion IEM, drone éclaireur, ressort de saut).
// État dans S.sup.arc { rec: {}, plays, inv: {}, sel }.
import { THREE, scene, rand } from './core.js';
import { S, addMoney } from './game.js';
import { PL } from './mission.js';
import { HOSTILES } from './weapons.js';
import { WANTED, lowerWanted } from './wanted.js';
import { supState } from './powers.js';
import { addStyle } from './activities.js';
import { findSpot, LIFE_DBG } from './life.js';
import { PROF_DBG } from './profesia.js';

let A = null, ready = false;
const st = () => { const s = supState(); if (!s.arc) s.arc = { rec: {}, plays: 0, inv: {}, sel: 'trousse' }; return s.arc; };
const ctex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const spots = [];

// ================================================================== bâtiment
const GAMES = [
  { id: 'run', name: 'Foudre Run', col: '#ffd36a', hint: 'Touche l’écran ou Espace pour sauter les obstacles' },
  { id: 'met', name: 'Pluie de météores', col: '#ff6a4a', hint: 'Garde le doigt à gauche ou à droite (ou ← →) pour esquiver' },
  { id: 'ref', name: 'Réflexe Éclair', col: '#5ad8ff', hint: 'Touche les cases qui s’allument, le plus vite possible' },
];
function sign(txt, col, w = 512, h = 96) {
  return ctex(w, h, (c, W, H) => { c.fillStyle = '#0b0f1a'; c.fillRect(0, 0, W, H); c.strokeStyle = col; c.lineWidth = 6; c.strokeRect(6, 6, W - 12, H - 12);
    c.fillStyle = col; c.font = 'bold ' + Math.round(H * .5) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = col; c.shadowBlur = 18; c.fillText(txt, W / 2, H / 2 + 2); });
}
function screenTex(g) {
  return ctex(128, 96, (c, W, H) => { c.fillStyle = '#05070d'; c.fillRect(0, 0, W, H); c.fillStyle = g.col; c.font = 'bold 15px monospace'; c.textAlign = 'center'; c.fillText(g.name.toUpperCase(), W / 2, 24);
    c.fillText('▶ ' + (st().rec[g.id] || 0), W / 2, 60); c.font = '11px monospace'; c.fillText('INSERT 10 CHF', W / 2, 84); });
}
const glowMats = [];
function build() {
  // emplacement libre, loin des terrasses, du kiosque, des arbres et des fontaines déjà posés
  const busy = [];
  for (const k in LIFE_DBG.inst) for (const q of LIFE_DBG.inst[k].list) busy.push(q);
  for (const q of LIFE_DBG.people) busy.push(q);
  for (const q of PROF_DBG.trees) busy.push(q);
  for (const f of PROF_DBG.fountains) busy.push({ x: f.g.position.x, z: f.g.position.z });
  if (PROF_DBG.pitch) busy.push({ x: PROF_DBG.pitch.g.position.x, z: PROF_DBG.pitch.g.position.z, r: 20 });
  const clear = q => busy.every(b => Math.hypot(b.x - q.x, b.z - q.z) > (b.r || 9));
  let sp = null;
  for (let d = 22; d <= 90 && !sp; d += 8) for (let a = 0; a < 6.28 && !sp; a += .5) { const q = findSpot(PL.stf.x + Math.cos(a) * d, PL.stf.z + Math.sin(a) * d, 7, 4); if (q && clear(q)) sp = q; }
  if (!sp) return;
  const g = new THREE.Group(); g.position.set(sp.x, sp.y, sp.z);
  // la façade regarde la place Saint-François
  g.rotation.y = Math.atan2(PL.stf.x - sp.x, PL.stf.z - sp.z);
  const wallM = new THREE.MeshStandardMaterial({ color: 0x1c1f2e, roughness: .8 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(11, 4.6, .4), wallM); back.position.set(0, 2.3, -3); g.add(back);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(11.4, .3, 6.6), wallM); roof.position.set(0, 4.6, -.1); g.add(roof);
  for (const x of [-5.5, 5.5]) { const s = new THREE.Mesh(new THREE.BoxGeometry(.4, 4.6, 6.4), wallM); s.position.set(x, 2.3, -.1); g.add(s); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(11, 6.2), new THREE.MeshStandardMaterial({ map: ctex(64, 64, (c) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#1b1b2a' : '#2c2350'; c.fillRect(i * 8, j * 8, 8, 8); } }) }));
  floor.material.map.wrapS = floor.material.map.wrapT = THREE.RepeatWrapping; floor.material.map.repeat.set(4, 2); floor.rotation.x = -Math.PI / 2; floor.position.set(0, .03, -.1); g.add(floor);
  const neon = new THREE.MeshBasicMaterial({ map: sign('ARCADE ⚡ FOUDRE', '#ff4ad8'), toneMapped: false });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.3), neon); sg.position.set(0, 5.5, 3.1); g.add(sg);
  const sgb = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.5, .2), wallM); sgb.position.set(0, 5.5, 3); g.add(sgb);
  const light = new THREE.PointLight(0xff4ad8, 18, 16, 1.5); light.position.set(0, 3.6, 1); g.add(light);
  // trois bornes
  GAMES.forEach((gm, i) => {
    const cab = new THREE.Group(), x = -3.4 + i * 2.4;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2, .9), new THREE.MeshStandardMaterial({ color: new THREE.Color(gm.col).multiplyScalar(.45), roughness: .5 })); body.position.y = 1; cab.add(body);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(.9, .68), new THREE.MeshBasicMaterial({ map: screenTex(gm), toneMapped: false })); scr.position.set(0, 1.45, .46); scr.rotation.x = -.15; cab.add(scr);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.1, .12, .45), new THREE.MeshStandardMaterial({ color: 0x111111 })); panel.position.set(0, 1.02, .6); cab.add(panel);
    for (const bx of [-.25, 0, .25]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .05, 10), new THREE.MeshBasicMaterial({ color: gm.col })); b.position.set(bx, 1.1, .65); cab.add(b); }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(1, .3), new THREE.MeshBasicMaterial({ map: sign(gm.name, gm.col, 256, 64), toneMapped: false })); top.position.set(0, 2.05, .46); cab.add(top);
    cab.position.set(x, 0, -2.2); g.add(cab); gm.scr = scr;
    spots.push({ kind: 'game', gm, local: new THREE.Vector3(x, 0, -1.1) });
  });
  // comptoir de l'Atelier Gadgets
  const ctr = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, .8), new THREE.MeshStandardMaterial({ color: 0x2a3550, roughness: .5 })); ctr.position.set(3.9, .55, .6); ctr.rotation.y = -Math.PI / 2; g.add(ctr);
  const gs = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .5), new THREE.MeshBasicMaterial({ map: sign('GADGETS', '#5ad8ff', 256, 64), toneMapped: false })); gs.position.set(3.45, 1.5, .6); gs.rotation.y = -Math.PI / 2; g.add(gs);
  spots.push({ kind: 'shop', local: new THREE.Vector3(2.7, 0, .6) });
  scene.add(g); g.updateMatrixWorld(true);
  for (const s of spots) { s.w = s.local.clone().applyMatrix4(g.matrixWorld); }
  build.g = g; build.light = light;
}

// ================================================================== overlay commun
let ov = null, cv = null, cx = null, game = null, keyL = false, keyR = false, touchSide = 0;
function openOverlay(html) {
  ov.innerHTML = html; ov.classList.remove('hidden');
}
function closeOverlay() { ov.classList.add('hidden'); game = null; }
export const arcadeBusy = () => !!(ov && !ov.classList.contains('hidden'));

// ------------------------------------------------------------------ mini-jeux (canvas 640x300)
function startGame(gm) {
  if (WANTED.level > 0) { A.toast('Pas le temps de jouer : la Garde te cherche', true); return; }
  if (S.money < 10) { A.toast('Il faut 10 CHF pour jouer', true); return; }
  addMoney(-10, 'Arcade : ' + gm.name);
  openOverlay(`<div class="ar-h"><b style="color:${gm.col}">${gm.name}</b><span class="ar-s">0</span><button type="button" class="ar-x">Quitter</button></div><canvas width="640" height="300"></canvas><div class="ar-f">${gm.hint}</div>`);
  cv = ov.querySelector('canvas'); cx = cv.getContext('2d');
  ov.querySelector('.ar-x').addEventListener('click', e => { e.stopPropagation(); endGame(); });
  const pd = e => { e.preventDefault(); e.stopPropagation(); const r = cv.getBoundingClientRect(); press((e.clientX - r.left) / r.width * 640, (e.clientY - r.top) / r.height * 300); touchSide = (e.clientX - r.left) < r.width / 2 ? -1 : 1; };
  cv.addEventListener('pointerdown', pd); cv.addEventListener('pointerup', () => touchSide = 0); cv.addEventListener('pointerleave', () => touchSide = 0);
  game = { gm, t: 0, score: 0, over: false, overT: 0 };
  if (gm.id === 'run') Object.assign(game, { y: 0, vy: 0, obs: [], next: 1, sp: 260 });
  if (gm.id === 'met') Object.assign(game, { x: 320, rocks: [], next: .4 });
  if (gm.id === 'ref') Object.assign(game, { cells: Array(9).fill(0), next: .5, life: 3, left: 30 });
}
function press(x, y) {
  const g = game; if (!g || g.over) return;
  if (g.gm.id === 'run' && g.y <= 0) g.vy = 620;
  if (g.gm.id === 'ref') {
    const i = Math.floor((x - 170) / 100), j = Math.floor((y - 0) / 100);
    if (i < 0 || i > 2 || j < 0 || j > 2) return; const k = j * 3 + i;
    if (g.cells[k] > 0) { g.score += 10 + Math.round(g.cells[k] * 20); g.cells[k] = 0; } else { g.life--; g.flash = .2; if (g.life <= 0) over(); }
  }
}
function over() { game.over = true; game.overT = 2.2; }
function endGame() {
  const g = game; if (!g) return closeOverlay();
  const s = st(), id = g.gm.id, best = g.score > (s.rec[id] || 0); if (best) s.rec[id] = g.score; s.plays++;
  const v = Math.min(400, Math.round(g.score / 10) * 2);
  if (v > 0) addMoney(v, 'Arcade : ' + g.gm.name);
  addStyle(Math.min(300, g.score / 2), 'Arcade');
  g.gm.scr.material.map = screenTex(g.gm);
  closeOverlay();
  A.toast(g.gm.name + ' · ' + g.score + ' pts' + (best ? ' · nouveau record !' : '') + (v ? ' · +' + v + ' CHF' : ''));
}
function gameTick(dt) {
  const g = game; if (!g) return;
  dt = Math.min(dt, .05);
  const c = cx; c.fillStyle = '#05070d'; c.fillRect(0, 0, 640, 300);
  if (g.over) { g.overT -= dt; drawOver(); if (g.overT <= 0) endGame(); return; }
  g.t += dt;
  if (g.gm.id === 'run') runTick(g, dt); else if (g.gm.id === 'met') metTick(g, dt); else refTick(g, dt);
  ov.querySelector('.ar-s').textContent = g.score;
}
function drawOver() { const c = cx; c.fillStyle = '#ffffffdd'; c.font = 'bold 40px monospace'; c.textAlign = 'center'; c.fillText('PARTIE TERMINÉE', 320, 140); c.font = '22px monospace'; c.fillText(game.score + ' pts', 320, 180); }
function runTick(g, dt) {
  const c = cx, GY = 240; g.sp += dt * 9;
  g.vy -= 1700 * dt; g.y = Math.max(0, g.y + g.vy * dt); if (g.y === 0) g.vy = 0;
  g.next -= dt; if (g.next <= 0) { const tall = Math.random() < .3; g.obs.push({ x: 660, w: rand(18, 30), h: tall ? 58 : rand(24, 40), fly: Math.random() < .15 }); g.next = rand(.75, 1.5) * 280 / g.sp; }
  // décor : skyline
  c.fillStyle = '#141a33'; for (let i = 0; i < 12; i++) { const x = ((i * 70 - g.t * 40) % 840 + 840) % 840 - 100; c.fillRect(x, 120 + (i * 37) % 70, 50, 200); }
  c.fillStyle = '#2c2350'; c.fillRect(0, GY, 640, 60); c.fillStyle = '#ffd36a'; for (let i = 0; i < 20; i++) c.fillRect(((i * 40 - g.t * g.sp) % 800 + 800) % 800 - 80, GY + 4, 20, 3);
  // héros (silhouette avec cape)
  const px = 90, py = GY - 40 - g.y; c.fillStyle = '#e63946'; c.beginPath(); c.moveTo(px - 4, py + 8); c.lineTo(px - 18 - Math.sin(g.t * 20) * 4, py + 34); c.lineTo(px + 2, py + 30); c.fill();
  c.fillStyle = '#e8e2d4'; c.fillRect(px - 8, py, 16, 34); c.fillStyle = '#ffd36a'; c.fillRect(px - 6, py - 12, 12, 12);
  for (const o of g.obs) {
    o.x -= g.sp * dt; const oy = o.fly ? GY - 70 : GY - o.h;
    c.fillStyle = o.fly ? '#5ad8ff' : '#ff6a4a'; c.fillRect(o.x, oy, o.w, o.fly ? 18 : o.h);
    const hitY = o.fly ? oy < py + 34 && oy + 18 > py - 12 : py + 34 > GY - o.h;
    if (o.x < px + 8 && o.x + o.w > px - 8 && hitY) { over(); return; }
    if (!o.done && o.x + o.w < px - 8) { o.done = true; g.score += 10; }
  }
  g.obs = g.obs.filter(o => o.x > -60);
  g.score += Math.round(dt * 20) || 0;
}
function metTick(g, dt) {
  const c = cx, dir = (keyL ? -1 : 0) + (keyR ? 1 : 0) || touchSide;
  g.x = Math.max(20, Math.min(620, g.x + dir * 380 * dt));
  g.next -= dt; if (g.next <= 0) { g.rocks.push({ x: rand(10, 630), y: -20, r: rand(8, 18), v: rand(140, 220) + g.t * 6 }); g.next = Math.max(.12, .5 - g.t * .012); }
  c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) c.fillRect((i * 97) % 640, (i * 53 + g.t * 30) % 300, 2, 2);
  c.fillStyle = '#5ad8ff'; c.beginPath(); c.moveTo(g.x, 250); c.lineTo(g.x - 16, 285); c.lineTo(g.x + 16, 285); c.fill();
  for (const r of g.rocks) {
    r.y += r.v * dt; c.fillStyle = '#ff6a4a'; c.beginPath(); c.arc(r.x, r.y, r.r, 0, 6.29); c.fill(); c.fillStyle = '#ffd36a55'; c.fillRect(r.x - r.r / 2, r.y - r.r * 3, r.r, r.r * 2);
    if (Math.hypot(r.x - g.x, r.y - 272) < r.r + 12) { over(); return; }
  }
  const before = g.rocks.length; g.rocks = g.rocks.filter(r => r.y < 330); g.score += (before - g.rocks.length) * 5;
}
function refTick(g, dt) {
  const c = cx; g.left -= dt; g.next -= dt;
  if (g.next <= 0) { const free = g.cells.map((v, i) => v <= 0 ? i : -1).filter(i => i >= 0); if (free.length) g.cells[free[Math.random() * free.length | 0]] = Math.max(.55, 1.3 - g.t * .03); g.next = Math.max(.28, .8 - g.t * .02); }
  for (let k = 0; k < 9; k++) {
    if (g.cells[k] > 0) { g.cells[k] -= dt; if (g.cells[k] <= 0) { g.cells[k] = 0; g.life--; if (g.life <= 0) { over(); return; } } }
    const x = 170 + (k % 3) * 100, y = Math.floor(k / 3) * 100;
    c.fillStyle = g.cells[k] > 0 ? '#5ad8ff' : '#141a33'; c.fillRect(x + 6, y + 6, 88, 88);
    if (g.cells[k] > 0) { c.fillStyle = '#05070d'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('⚡', x + 50, y + 65); }
  }
  if (g.flash > 0) { g.flash -= dt; c.fillStyle = '#ff000033'; c.fillRect(0, 0, 640, 300); }
  c.fillStyle = '#ffd36a'; c.font = 'bold 18px monospace'; c.textAlign = 'left'; c.fillText('♥'.repeat(Math.max(0, g.life)), 20, 30); c.fillText(Math.max(0, g.left).toFixed(0) + ' s', 20, 56);
  if (g.left <= 0) over();
}

// ================================================================== gadgets
const GADGETS = {
  trousse: { name: 'Trousse de soins', icon: '✚', price: 150, desc: '+60 santé' },
  fumi: { name: 'Fumigène', icon: '☁', price: 250, desc: 'Baisse la recherche de 2 crans et fait perdre ta trace aux ennemis' },
  iem: { name: 'Impulsion IEM', icon: '⚡', price: 350, desc: 'Paralyse 5 s les ennemis à moins de 18 m' },
  drone: { name: 'Drone éclaireur', icon: '✈', price: 300, desc: 'Montre tous les ennemis sur la mini-carte pendant 40 s' },
  ressort: { name: 'Ressort de saut', icon: '⤒', price: 100, desc: 'Te propulse à 15 m de haut' },
};
const GORDER = Object.keys(GADGETS);
let gBtn = null, droneT = 0, drone = null, fx = [];
function openShop() {
  const inv = st().inv;
  openOverlay(`<div class="ar-h"><b style="color:#5ad8ff">Atelier Gadgets</b><span class="ar-s">${S.money} CHF</span><button type="button" class="ar-x">Fermer</button></div><div class="gd-list">` +
    GORDER.map(k => { const G = GADGETS[k]; return `<div class="gd"><i>${G.icon}</i><div><b>${G.name}</b><small>${G.desc}</small></div><em>×${inv[k] || 0}</em><button type="button" data-buy="${k}">${G.price} CHF</button></div>`; }).join('') +
    `</div><div class="ar-f">Utiliser : bouton GADGET (toucher) ou touche « . » · changer : appui long ou « , »</div>`);
  ov.querySelector('.ar-x').addEventListener('click', e => { e.stopPropagation(); closeOverlay(); });
  ov.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); buy(b.dataset.buy); }));
}
function buy(k) {
  const G = GADGETS[k]; if (S.money < G.price) { A.toast('Pas assez d’argent', true); return; }
  addMoney(-G.price, 'Gadget : ' + G.name); const s = st(); s.inv[k] = (s.inv[k] || 0) + 1; s.sel = k; openShop(); renderBtn();
}
function owned() { const inv = st().inv; return GORDER.filter(k => inv[k] > 0); }
function cycle() { const o = owned(); if (!o.length) return; const s = st(); s.sel = o[(o.indexOf(s.sel) + 1) % o.length]; renderBtn(); A.toast('Gadget : ' + GADGETS[s.sel].name); }
function ringFx(x, y, z, col, r) { const m = new THREE.Mesh(new THREE.RingGeometry(.5, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, y + .2, z); scene.add(m); fx.push({ m, t: 0, r }); }
function useGadget() {
  const s = st(); let k = s.sel; if (!(s.inv[k] > 0)) { const o = owned(); if (!o.length) { A.toast('Aucun gadget · Atelier Gadgets à l’arcade de Saint-François', true); return; } k = s.sel = o[0]; }
  const p = A.pl;
  if (k === 'trousse') { if (S.hp >= 100) { A.toast('Santé déjà pleine'); return; } S.hp = Math.min(100, S.hp + 60); ringFx(p.x, p.y, p.z, 0x6fd08c, 3); }
  if (k === 'fumi') { lowerWanted(); lowerWanted(); for (const h of HOSTILES) if (Math.hypot(h.x - p.x, h.z - p.z) < 30) { h.alert = false; h.fireT = Math.max(h.fireT, 3); } smoke(p); }
  if (k === 'iem') { let n = 0; for (const h of HOSTILES) if (!h.dead && Math.hypot(h.x - p.x, h.z - p.z) < 18) { h.frozenT = Math.max(h.frozenT || 0, 5); h.fireT = Math.max(h.fireT, 5); n++; } ringFx(p.x, p.y, p.z, 0x5ad8ff, 18); A.shake && A.shake(.2); if (n) addStyle(60 * n, 'IEM'); }
  if (k === 'drone') { droneT = 40; if (!drone) { drone = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .15, .5), new THREE.MeshStandardMaterial({ color: 0x222831, metalness: .6 })); drone.add(b); for (const [x, z] of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .02, 12), new THREE.MeshBasicMaterial({ color: 0x5ad8ff, transparent: true, opacity: .5 })); r.position.set(x, .1, z); drone.add(r); } const l = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a3a })); l.position.y = -.1; drone.add(l); scene.add(drone); } drone.visible = true; }
  if (k === 'ressort') { if (p.car) { A.toast('Sors du véhicule d’abord', true); return; } p.vy = 17; p.ground = false; p.y += .3; ringFx(p.x, p.y, p.z, 0xffd36a, 2.5); }
  s.inv[k]--; A.toast(GADGETS[k].icon + ' ' + GADGETS[k].name + (s.inv[k] ? ' · reste ' + s.inv[k] : ' · plus en stock')); renderBtn();
}
function smoke(p) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xbfc4cc, transparent: true, opacity: .55, depthWrite: false });
  for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(rand(1.2, 2.2), 8, 6), m); s.position.set(rand(-3, 3), rand(.5, 3), rand(-3, 3)); g.add(s); }
  g.position.set(p.x, p.y, p.z); scene.add(g); fx.push({ smoke: g, m, t: 0 });
}
function fxTick(dt) {
  for (const f of fx) { f.t += dt;
    if (f.m && f.smoke) { f.smoke.scale.setScalar(1 + f.t * .25); f.m.opacity = Math.max(0, .55 - f.t * .06); }
    else { const s = 1 + f.t * f.r * 2.5; f.m.scale.setScalar(s); f.m.material.opacity = Math.max(0, .9 - f.t * 1.6); } }
  for (const f of fx.filter(f => (f.smoke ? f.t > 9 : f.t > .6))) { scene.remove(f.smoke || f.m); fx.splice(fx.indexOf(f), 1); }
  if (droneT > 0) { droneT -= dt; const p = A.pl, t = performance.now() * .001; drone.position.set(p.x + Math.cos(t) * 2, p.y + 3.2 + Math.sin(t * 2) * .2, p.z + Math.sin(t) * 2); drone.rotation.y = t * 2; if (droneT <= 0) { drone.visible = false; A.toast('Drone éclaireur rentré'); } }
}
function renderBtn() {
  if (!gBtn) return; const o = owned(), s = st();
  gBtn.classList.toggle('hidden', !o.length); if (!o.length) return;
  if (!(s.inv[s.sel] > 0)) s.sel = o[0];
  gBtn.innerHTML = `<i>${GADGETS[s.sel].icon}</i><span>${GADGETS[s.sel].name.split(' ')[0]} ×${s.inv[s.sel]}</span>`;
}

// ================================================================== init, boucle
export function initArcade(api) {
  A = api; st();
  ov = document.createElement('div'); ov.id = 'arcade'; ov.className = 'hidden'; document.body.appendChild(ov);
  ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'click'].forEach(ev => ov.addEventListener(ev, e => e.stopPropagation()));
  addEventListener('keydown', e => {
    if (arcadeBusy()) {
      e.stopPropagation(); if (e.code !== 'F11') e.preventDefault();
      if (e.code === 'Escape') { game ? endGame() : closeOverlay(); return; }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ') keyL = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keyR = true;
      if ((e.code === 'Space' || e.code === 'ArrowUp') && !e.repeat) press(0, 0);
      if (game && game.gm.id === 'ref' && /^Digit[1-9]$/.test(e.code)) { const k = +e.code.slice(5) - 1; press(170 + (k % 3) * 100 + 50, Math.floor(k / 3) * 100 + 50); }
      return;
    }
    if (S.state !== 'play') return;
    if (e.code === 'Period' && !e.repeat) useGadget(); if (e.code === 'Comma' && !e.repeat) cycle();
  }, true);
  addEventListener('keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ') keyL = false; if (e.code === 'ArrowRight' || e.code === 'KeyD') keyR = false; }, true);
  gBtn = document.createElement('div'); gBtn.id = 'b-gadget'; gBtn.className = 'hidden'; document.getElementById('hud').appendChild(gBtn);
  let hold = null, held = false;
  gBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); held = false; hold = setTimeout(() => { held = true; cycle(); }, 480); });
  gBtn.addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); clearTimeout(hold); if (!held) useGadget(); });
  gBtn.addEventListener('pointercancel', () => clearTimeout(hold));
  try { build(); } catch (e) { console.warn('arcade', e); }
  renderBtn(); ready = true;
}
export function arcadeTick(dt) {
  if (!ready || !A) return;
  gameTick(dt); fxTick(dt);
  if (build.light) { const p = A.pl, n = (performance.now() * .003) % 6.28; build.light.intensity = 14 + Math.sin(n * 3) * 4; }
  if (arcadeBusy()) return;
  const p = A.pl; if (p.car || A.inside()) return;
  for (const s of spots) if (s.w && Math.hypot(p.x - s.w.x, p.z - s.w.z) < 1.3) {
    if (s.kind === 'game') A.prompt('<b>E</b> Jouer à ' + s.gm.name + ' (10 CHF' + (st().rec[s.gm.id] ? ' · record ' + st().rec[s.gm.id] : '') + ')', () => startGame(s.gm));
    else A.prompt('<b>E</b> Atelier Gadgets', openShop);
  }
}
export function arcadeMini(dot) { if (spots[0] && spots[0].w) dot(spots[0].w.x, spots[0].w.z, '#ff4ad8', 4.5); if (droneT > 0) for (const h of HOSTILES) if (!h.dead) dot(h.x, h.z, '#ff3a3a', 3.5); }
export function arcadePanel() {
  const s = st(), r = s.rec;
  return `<h4 class="emp-sub">Arcade et gadgets</h4><p style="color:var(--muted);margin:2px 0 6px">Arcade Foudre (rose, près de Saint-François) · records : Foudre Run ${r.run || 0}, Météores ${r.met || 0}, Réflexe ${r.ref || 0}. Gadgets en stock : ${GORDER.map(k => (s.inv[k] || 0) + ' ' + GADGETS[k].name.toLowerCase()).join(', ')}.</p>`;
}
export const ARC_DBG = { spots, startGame, openShop, buy, useGadget, get game() { return game; }, st };
