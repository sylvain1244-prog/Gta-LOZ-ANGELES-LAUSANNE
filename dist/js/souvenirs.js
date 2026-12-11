// v42 : « Souvenirs de Lausanne ». Trois mini-jeux posés dans la ville, des PNJ qui se souviennent,
// et une courte aventure (« Le dernier arrêt ») qui se débloque quand les trois sont réussis.
//  - Horlogerie (Saint-François) : tourner la couronne d'une montre jusqu'à synchroniser deux battements, à l'oreille.
//  - Guichet du Flon : examiner quatre billets et trouver le trajet impossible grâce aux horaires.
//  - Riponne : conduire le dernier bus sous la pluie, en freinant en douceur pour les passagers.
// Chaque réussite débloque un souvenir (une réplique et un objet exposé dans ta planque). Tout est sauvegardé.
import { THREE, scene, $ } from './core.js';
import { groundAt, terrainH, groundRing } from './world.js';
import { makeHuman, animate } from './human.js';
import { S, say, addMoney } from './game.js';
import { PL } from './mission.js';
import { ENV } from './env.js';
import { INT } from './interiors.js';

const KEY = 'lzs-souv';
let A = null, ST = load(), ov = null, game = null, spots = [], ready = false, actx = null;
function load() { try { return Object.assign({ w: 0, t: 0, b: 0, story: 0, mg: [], keep: '', seen: {} }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { w: 0, t: 0, b: 0, story: 0, mg: [], keep: '', seen: {} }; } }
function persist() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }
const LK = o => Object.assign({ skin: 1, hair: 0, hairCol: 0, beard: 0, build: 1, outfit: 0, shoes: 0, watch: false, chain: false, body: 0, hat: 0, glasses: 0, face: true }, o);
const C1 = '#e9b44c', C2 = '#9fd8ff', C3 = '#f08a6a', ME = '#ffffff';

export const SOUVENIRS = {
  w: { name: 'La montre réglée', obj: 'une montre de poche sur un socle', line: '« Une montre juste, c’est une promesse qu’on tient à chaque seconde. » (M. Vautier, horloger)' },
  t: { name: 'Le billet impossible', obj: 'un billet encadré', line: '« Personne ne fait Flon–Ouchy en trois minutes. Pas même toi. » (Leïla, guichetière)' },
  b: { name: 'Le dernier bus', obj: 'une maquette de trolleybus', line: '« Tu freines comme ma grand-mère conduisait : avec respect. » (Nadia, conductrice)' },
};

// ------------------------------------------------------------------ lieux et PNJ
function spot(id, ref, dx, dz, look, name, col) {
  const q = A.snapToWalk(ref.x + dx, ref.z + dz), y = groundAt(q.x, q.z, terrainH(q.x, q.z) + 2);
  const hm = makeHuman(LK(look)); hm.g.position.set(q.x + 1.2, y, q.z); hm.g.rotation.y = -Math.PI / 2; scene.add(hm.g);
  const ring = new THREE.Mesh(groundRing(.8, 1.05, q.x, y, q.z, 28), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: .6, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); ring.position.set(q.x, y, q.z); scene.add(ring);
  const s = { id, x: q.x, z: q.z, y, hm, ring, name, col, anim: 'idle', extra: [] }; spots.push(s); return s;
}
function addProp(s, mesh, ox, oy, oz) { mesh.position.set(s.x + ox, s.y + oy, s.z + oz); scene.add(mesh); s.extra.push(mesh); }

// ------------------------------------------------------------------ interface commune
function openOv(title, sub) {
  ov.innerHTML = `<div class="sv-c"><h3>${title}</h3><div class="sv-sub">${sub}</div><div class="sv-body"></div><button class="sv-x">✕ Quitter</button></div>`;
  ov.classList.remove('hidden'); S.state = 'souv'; document.exitPointerLock?.();
  ov.querySelector('.sv-x').onclick = () => closeOv(false);
  return ov.querySelector('.sv-body');
}
function closeOv(ok) { const g = game; game = null; ov.classList.add('hidden'); ov.innerHTML = ''; if (S.state === 'souv') S.state = 'play'; if (g && g.end) g.end(ok); }
function beep(f, d = .05, v = .2) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.type = 'square'; g.gain.setValueAtTime(v, actx.currentTime); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + d); o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + d + .02); } catch (e) {} }
function reward(k, cb) {
  const first = !ST[k]; ST[k] = 1; persist(); const sv = SOUVENIRS[k];
  if (first) { addMoney(150, 'Souvenir'); A.toast('Souvenir débloqué : ' + sv.name + ' · exposé dans ta planque'); placeTrophies(); }
  if (ST.story === 1 && !ST.mg.includes(k)) { ST.mg.push(k); persist(); if (ST.mg.length >= 2) { ST.story = 2; persist(); A.toast('Tu as assez d’indices. Retourne voir Mme Rochat à la Riponne.'); } else A.toast('Un indice de plus. Encore un mini-jeu au choix.'); }
  cb && cb();
}

// ------------------------------------------------------------------ 1. la montre (deux battements à synchroniser)
function watchGame(done) {
  const b = openOv('La couronne de la montre', 'Écoute : l’horloge de l’atelier bat la seconde (son grave). Tourne la couronne (glisse le doigt, ou ← →) jusqu’à ce que la montre (son aigu) batte avec elle.');
  b.innerHTML = `<canvas width="560" height="220" class="sv-cv"></canvas><div class="sv-row"><button data-d="-1">◀ Ralentir</button><button data-d="1">Accélérer ▶</button></div><div class="sv-msg"></div>`;
  const cv = b.querySelector('canvas'), c = cv.getContext('2d'), msg = b.querySelector('.sv-msg');
  let rate = Math.random() < .5 ? .62 + Math.random() * .18 : 1.25 + Math.random() * .25, ph1 = 0, ph2 = .37, ok = 0, crown = 0, t0 = performance.now(), hold = 0, last = performance.now(), drag = null;
  const turn = d => { rate = Math.max(.4, Math.min(1.8, rate + d * .006)); crown += d * .1; };
  b.querySelectorAll('[data-d]').forEach(bt => { const d = +bt.dataset.d; bt.onpointerdown = e => { e.preventDefault(); hold = d; }; bt.onpointerup = bt.onpointerleave = () => { hold = 0; }; });
  cv.onpointerdown = e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (drag === null) return; turn((e.clientX - drag) * .25); drag = e.clientX; }; cv.onpointerup = () => { drag = null; };
  const key = e => { if (e.code === 'ArrowLeft') turn(-3); if (e.code === 'ArrowRight') turn(3); }; addEventListener('keydown', key);
  game = { end: k => { removeEventListener('keydown', key); done(k); } };
  const loop = () => { if (!game) return; const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; if (hold) turn(hold * 60 * dt);
    const p1 = ph1, p2 = ph2; ph1 += dt; ph2 += dt * rate;
    if (Math.floor(ph1) > Math.floor(p1)) beep(330, .06, .25); if (Math.floor(ph2) > Math.floor(p2)) beep(990, .04, .15);
    const diff = Math.abs(rate - 1), phd = Math.abs(((ph2 - ph1) % 1 + 1.5) % 1 - .5);
    if (diff < .02) { ph2 += (ph1 - ph2) * Math.min(1, dt * .8); ok += dt; } else ok = Math.max(0, ok - dt * 2);
    c.fillStyle = '#100d0a'; c.fillRect(0, 0, 560, 220);
    const dial = (x, ph, col, lab) => { c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(x, 105, 70, 0, 7); c.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; c.beginPath(); c.moveTo(x + Math.sin(a) * 60, 105 - Math.cos(a) * 60); c.lineTo(x + Math.sin(a) * 68, 105 - Math.cos(a) * 68); c.stroke(); }
      const a = Math.floor(ph) / 60 * 6.283; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 105); c.lineTo(x + Math.sin(a) * 58, 105 - Math.cos(a) * 58); c.stroke();
      const pulse = 1 - (ph % 1); c.fillStyle = col; c.globalAlpha = pulse; c.beginPath(); c.arc(x, 105, 10 + pulse * 8, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = '#d8cfbd'; c.font = '600 14px system-ui'; c.textAlign = 'center'; c.fillText(lab, x, 200); };
    dial(140, ph1, '#e9b44c', 'Horloge de l’atelier'); dial(420, ph2, '#9fd8ff', 'Ta montre');
    c.save(); c.translate(510, 105); c.rotate(crown); c.fillStyle = '#c8b070'; for (let k = 0; k < 10; k++) { c.rotate(.628); c.fillRect(-3, -16, 6, 6); } c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); c.restore();
    c.fillStyle = '#2a241c'; c.fillRect(180, 12, 200, 10); c.fillStyle = ok > 0 ? '#7aff8a' : '#555'; c.fillRect(180, 12, Math.min(1, ok / 3) * 200, 10);
    msg.textContent = diff < .02 ? (phd < .08 ? 'Les deux battements se confondent… tiens bon.' : 'Presque : laisse-les se rejoindre.') : diff < .08 ? 'Tout près : ' + (rate < 1 ? 'accélère' : 'ralentis') + ' à peine.' : rate < 1 ? 'Ta montre retarde : accélère.' : 'Ta montre avance : ralentis.';
    if (ok >= 3) { beep(660, .2, .2); return closeOv(true); }
    requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------ 2. les billets (trouver le trajet impossible)
const LEGS = [['Flon', 'Ouchy', 7, 'm2'], ['Flon', 'Gare', 2, 'm2'], ['Riponne', 'Ouchy', 9, 'm2'], ['Flon', 'Renens', 11, 'm1'], ['Saint-François', 'Gare', 6, 'bus 3'], ['Chauderon', 'Gare', 8, 'bus 1'], ['Gare', 'Ouchy', 5, 'm2'], ['Riponne', 'Flon', 3, 'm2']];
function ticketGame(done) {
  const b = openOv('Les billets d’Allan', 'Un passager prétend avoir voyagé ce soir. Compare ses quatre billets aux durées officielles : un des trajets est impossible. Touche-le.');
  const pick = LEGS.slice().sort(() => Math.random() - .5).slice(0, 4), bad = Math.floor(Math.random() * 4);
  const tk = pick.map((l, i) => { const dep = 22 * 60 + 5 + i * 13 + Math.floor(Math.random() * 6), dur = i === bad ? Math.max(1, l[2] - 3 - Math.floor(Math.random() * 2)) : l[2] + Math.floor(Math.random() * 3); return { l, dep, arr: dep + dur }; });
  const hm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  b.innerHTML = `<div class="sv-tt"><b>Horaire officiel · temps de parcours minimum</b>${pick.map(l => `<span>${l[0]} → ${l[1]} (${l[3]}) : ${l[2]} min</span>`).join('')}</div>
    <div class="sv-tks">${tk.map((t, i) => `<button class="sv-tk" data-i="${i}"><small>BILLET · ${t.l[3]}</small><b>${t.l[0]} → ${t.l[1]}</b><span>validé ${hm(t.dep)} · sorti ${hm(t.arr)}</span></button>`).join('')}</div><div class="sv-msg">Indice : temps du billet = sortie − validation.</div>`;
  let miss = 0; game = { end: done };
  b.querySelectorAll('.sv-tk').forEach(bt => bt.onclick = () => { const i = +bt.dataset.i;
    if (i === bad) { bt.classList.add('ok'); beep(880, .15); setTimeout(() => closeOv(true), 700); }
    else { miss++; bt.classList.add('no'); beep(180, .2); b.querySelector('.sv-msg').textContent = `${tk[i].l[0]} → ${tk[i].l[1]} en ${tk[i].arr - tk[i].dep} min : c’est possible (minimum ${tk[i].l[2]} min). Cherche encore.` + (miss >= 2 ? ' Regarde le trajet le plus court sur le billet.' : ''); } });
}

// ------------------------------------------------------------------ 3. le dernier bus sous la pluie (freinages en douceur)
function busGame(done) {
  const b = openOv('Le dernier bus · ligne 9', 'Il pleut. Trois arrêts à desservir. Arrête la porte avant dans la zone jaune, sans à-coups : les passagers notent ta douceur.');
  b.innerHTML = `<canvas width="560" height="200" class="sv-cv"></canvas><div class="sv-row"><button class="sv-big" data-k="brake">Frein</button><button class="sv-big" data-k="gas">Accélérer</button></div><div class="sv-msg"></div>`;
  const cv = b.querySelector('canvas'), c = cv.getContext('2d'), msg = b.querySelector('.sv-msg');
  const stops = [120, 260, 410], names = ['Vigie', 'Bel-Air', 'Riponne'], ctl = { gas: 0, brake: 0 };
  b.querySelectorAll('[data-k]').forEach(bt => { const k = bt.dataset.k; bt.onpointerdown = e => { e.preventDefault(); ctl[k] = 1; }; bt.onpointerup = bt.onpointerleave = bt.onpointercancel = () => { ctl[k] = 0; }; });
  const kd = e => { if (e.code === 'ArrowUp' || e.code === 'KeyW') ctl.gas = 1; if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') ctl.brake = 1; }, ku = e => { if (e.code === 'ArrowUp' || e.code === 'KeyW') ctl.gas = 0; if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') ctl.brake = 0; };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  // frein progressif : plus on appuie longtemps, plus on freine fort ; les petits appuis sont doux
  let hb = 0, x = 0, v = 0, acc = 0, comfort = 100, si = 0, dwell = 0, last = performance.now(), drops = [], spilled = 0;
  for (let i = 0; i < 70; i++) drops.push([Math.random() * 560, Math.random() * 200]);
  game = { end: k => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); done(k); }, dbg: () => ({ x, v, si, dwell, comfort, stop: stops[si] }), ctl };
  const loop = () => { if (!game) return; const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    hb = ctl.brake ? hb + dt : 0; const want = ctl.brake ? -Math.min(4, 1.1 + hb * 1.3) : ctl.gas ? 1.6 : -.25, na = acc + Math.max(-4 * dt, Math.min(4 * dt, want - acc)); // la pédale ne s'enfonce pas instantanément
    const jerk = Math.abs(na - acc) / dt; acc = na; if (dwell <= 0) { v = Math.max(0, Math.min(14, v + acc * dt)); x += v * dt; } else { v = 0; dwell -= dt; if (dwell <= 0) { si++; if (si >= stops.length) return finish(); } }
    if (v > 0 && acc < -2.6) { comfort -= 9 * dt; spilled = .4; } if (jerk > 9 && v > 1) comfort -= .6 * dt * (jerk - 9) / 4;
    const s = stops[si]; if (s !== undefined && dwell <= 0) { if (v === 0 && Math.abs(x - s) < 3) { dwell = 2.2; beep(520, .25, .12); msg.textContent = 'Arrêt ' + names[si] + ' : portes ouvertes.'; } else if (x > s + 3) { comfort -= 12; msg.textContent = 'Arrêt ' + names[si] + ' manqué ! Les passagers râlent.'; si++; if (si >= stops.length) return finish(); } }
    comfort = Math.max(0, comfort); spilled = Math.max(0, spilled - dt);
    // dessin : rue mouillée, arrêt, bus vu de côté, pluie
    c.fillStyle = '#141a22'; c.fillRect(0, 0, 560, 200); c.fillStyle = '#20262e'; for (let k = 0; k < 8; k++) { const bx = ((k * 90 - x * 2) % 720 + 720) % 720 - 80; c.fillRect(bx, 30, 60, 100); c.fillStyle = 'rgba(255,210,140,.25)'; c.fillRect(bx + 10, 50, 14, 16); c.fillRect(bx + 34, 80, 14, 16); c.fillStyle = '#20262e'; }
    c.fillStyle = '#2a2f36'; c.fillRect(0, 140, 560, 60); c.fillStyle = 'rgba(160,190,220,.15)'; c.fillRect(0, 142, 560, 4);
    for (const [k, st] of stops.entries()) { const sx = 160 + (st - x) * 4; if (sx < -60 || sx > 620) continue; c.fillStyle = k < si ? 'rgba(120,255,140,.35)' : 'rgba(255,210,40,.45)'; c.fillRect(sx - 12, 140, 24, 8); c.fillStyle = '#0a4fa3'; c.fillRect(sx + 18, 70, 4, 70); c.fillStyle = '#ffd23a'; c.fillRect(sx + 10, 62, 20, 14); c.fillStyle = '#e9dfca'; c.font = '600 12px system-ui'; c.textAlign = 'center'; c.fillText(names[k], sx + 20, 56); }
    c.save(); c.translate(160, 140); c.rotate(-acc * .006); c.fillStyle = '#d1121b'; c.fillRect(-150, -60, 170, 52); c.fillStyle = '#9fc3d6'; for (let k = 0; k < 6; k++) c.fillRect(-140 + k * 26, -52, 20, 20); c.fillStyle = '#111'; c.beginPath(); c.arc(-120, -6, 10, 0, 7); c.arc(-10, -6, 10, 0, 7); c.fill(); c.fillStyle = '#222'; c.fillRect(4, -50, 12, 38); c.fillStyle = '#333'; c.fillRect(-100, -82, 2, 22); c.fillRect(-60, -82, 2, 22); c.restore();
    c.strokeStyle = 'rgba(180,200,230,.5)'; c.lineWidth = 1; c.beginPath(); for (const d of drops) { d[0] -= (2 + v * .3); d[1] += 9; if (d[1] > 200) { d[1] = 0; d[0] = Math.random() * 600; } if (d[0] < 0) d[0] += 560; c.moveTo(d[0], d[1]); c.lineTo(d[0] - 2 - v * .2, d[1] + 8); } c.stroke();
    c.fillStyle = '#e9dfca'; c.font = '600 13px system-ui'; c.textAlign = 'left'; c.fillText(`${Math.round(v * 3.6)} km/h · confort ${Math.round(comfort)} %`, 12, 20); if (spilled) { c.fillStyle = '#f08a6a'; c.fillText('Un passager renverse son café !', 12, 38); }
    requestAnimationFrame(loop); };
  const finish = () => { const ok = comfort >= 60; msg.textContent = ok ? 'Terminus. Confort ' + Math.round(comfort) + ' %.' : 'Confort ' + Math.round(comfort) + ' % : trop d’à-coups. Réessaie.'; setTimeout(() => closeOv(ok), 900); };
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------ objets exposés dans la planque
let trophies = null;
function placeTrophies() {
  const R = INT.list.find(o => o.id === 'planque'); if (!R) return;
  if (trophies) R.g.remove(trophies); trophies = new THREE.Group(); R.g.add(trophies);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.2, .08, .5), new THREE.MeshStandardMaterial({ color: 0x6a4a30 })); shelf.position.set(1.4, 1.3, -R.hd + .3); trophies.add(shelf);
  const glow = c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .35, metalness: .5, roughness: .3 });
  if (ST.w) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .04, 20), glow(0xd8b45a)); w.rotation.x = Math.PI / 2; w.position.set(.4, 1.5, -R.hd + .3); trophies.add(w); }
  if (ST.t) { const f = new THREE.Mesh(new THREE.BoxGeometry(.5, .32, .03), glow(0xe8e0c8)); f.position.set(1.4, 1.52, -R.hd + .12); trophies.add(f); }
  if (ST.b) { const bu = new THREE.Mesh(new THREE.BoxGeometry(.7, .2, .2), glow(0xd1121b)); bu.position.set(2.4, 1.44, -R.hd + .3); trophies.add(bu); }
  if (ST.keep === 'planque') { const l = new THREE.Mesh(new THREE.BoxGeometry(.4, .5, .03), glow(0xffe2a0)); l.position.set(-1.5, 1.6, -R.hd + .06); trophies.add(l); }
}
// témoignage conservé : une plaque lumineuse près de la porte choisie
let keepMark = null;
function placeKeep() {
  if (keepMark) { scene.remove(keepMark); keepMark = null; } if (!ST.keep) return;
  const R = INT.list.find(o => o.id === ST.keep); if (!R) return; const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#1a140e'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#e9b44c'; x.lineWidth = 6; x.strokeRect(6, 6, 244, 116); x.fillStyle = '#ffe2a0'; x.font = '600 22px system-ui'; x.textAlign = 'center'; x.fillText('Ici repose le témoignage', 128, 54); x.fillText('de Mme Rochat · 00:41', 128, 86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .55), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); const ang = Math.atan2(R.nx, R.nz), tx = Math.cos(ang), tz = -Math.sin(ang);
  p.position.set(R.wx + R.nx * .1 + tx * 1.4, R.y + 1.6, R.wz + R.nz * .1 + tz * 1.4); p.rotation.y = ang; g.add(p);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a0 })); lamp.position.set(p.position.x, R.y + 2.05, p.position.z); g.add(lamp);
  scene.add(g); keepMark = g;
}

// ------------------------------------------------------------------ dialogues (les PNJ se souviennent)
function talkWatch() {
  if (!ST.w) return say([{ who: 'M. Vautier, horloger', col: C1, txt: 'Cette montre a appartenu à quelqu’un qui attendait toujours le dernier bus. Elle retarde depuis des années. Tu veux essayer de la régler ?' }, { who: 'M. Vautier, horloger', col: C1, txt: 'Pas avec les yeux. Avec l’oreille.' }], () => watchGame(ok => ok ? reward('w', () => say([{ who: 'M. Vautier, horloger', col: C1, txt: 'Tu entends ? Elles respirent ensemble. ' + SOUVENIRS.w.line.split('»')[0].replace('« ', '') }])) : A.toast('La montre retarde encore. Reviens quand tu veux.')));
  const lines = ST.story >= 3 ? ['Mme Rochat est passée. Elle m’a dit que tu avais gardé son témoignage. Merci.'] : ST.story ? ['On parle de ta montre jusqu’à la Riponne. Tu veux encore écouter la couronne ? Ça aide à se souvenir.'] : ['Elle tourne rond, ta montre ? Passe la faire écouter quand tu veux.'];
  say([{ who: 'M. Vautier, horloger', col: C1, txt: lines[0], choices: [{ txt: 'Écouter la couronne', fn: () => watchGame(ok => ok && reward('w')) }, { txt: 'Juste passer dire bonjour', fn: () => {} }] }]);
}
function talkTicket() {
  if (!ST.t) return say([{ who: 'Leïla, guichetière', col: C2, txt: 'Un certain Allan a déposé une réclamation avec quatre billets. Un de ses trajets ne tient pas debout. Tu as l’œil ?' }], () => ticketGame(ok => ok ? reward('t', () => say([{ who: 'Leïla, guichetière', col: C2, txt: 'Bien vu. Allan mentait sur au moins un trajet. Je garde ça pour moi… pour l’instant.' }])) : A.toast('Les billets sont toujours sur le comptoir.')));
  say([{ who: 'Leïla, guichetière', col: C2, txt: ST.story === 1 ? 'Tu cherches à reconstituer une soirée ? Les billets ne mentent pas. Enfin, presque jamais.' : 'Allan n’est jamais revenu chercher ses billets. Tu veux revoir les horaires ?', choices: [{ txt: 'Examiner des billets', fn: () => ticketGame(ok => ok && reward('t')) }, { txt: 'Plus tard', fn: () => {} }] }]);
}
function rainy() { return ENV.weather === 'pluie' || ENV.weather === 'orage'; }
function talkBus() {
  if (!ST.b) return say([{ who: 'Nadia, conductrice', col: C3, txt: 'Mon collègue est malade et le dernier 9 doit partir. Tu sais conduire en douceur ? Sous la pluie, les passagers renversent tout.' }], () => busGame(ok => ok ? reward('b', () => say([{ who: 'Nadia, conductrice', col: C3, txt: 'Personne n’a renversé son café. Tu reviens quand tu veux, la cabine est à toi.' }])) : A.toast('Nadia : « On réessaie quand tu veux. »')));
  const l = rainy() ? 'Il pleut : j’ouvre les portes à tout le monde, même sans billet. Monte, il y a une place côté fenêtre pour toi.' : 'La ville est calme ce soir. Tu veux reprendre le volant du 9 ?';
  say([{ who: 'Nadia, conductrice', col: C3, txt: l, choices: [{ txt: 'Conduire le dernier bus', fn: () => busGame(ok => ok && reward('b')) }, { txt: 'Merci, Nadia', fn: () => {} }] }]);
}
const KEEPS = [['planque', 'Dans ta planque, à l’abri'], ['musee', 'Au Musée de l’Orage, pour tout le monde'], ['cafe', 'Au Café des Escaliers, où elle prend son thé']];
function talkRochat() {
  const R = '#d8b0ff', W = 'Mme Rochat, ancienne passagère';
  if (ST.story === 0) { ST.story = 1; ST.mg = []; persist();
    return say([{ who: W, col: R, txt: 'Cette montre… c’est celle que M. Vautier a réparée ! Je l’ai vue au poignet d’un homme, le soir du dernier 9, il y a des années.' },
      { who: W, col: R, txt: 'Le bus est parti à 00:41. J’en suis sûre : j’ai couru. Mais l’horaire officiel dit 00:37.' },
      { who: 'Toi', col: ME, txt: 'Quatre minutes. Quelqu’un a menti, ou quelqu’un a attendu.' },
      { who: W, col: R, txt: 'Aide-moi à reconstituer la soirée. Refais deux des épreuves au choix : la montre, les billets ou le bus.' }], () => A.toast('Le dernier arrêt : réussis deux mini-jeux au choix (horloger, guichet du Flon, bus de la Riponne)'));
  }
  if (ST.story === 1) return say([{ who: W, col: R, txt: `Il te faut encore ${2 - ST.mg.length} indice${2 - ST.mg.length > 1 ? 's' : ''}. La montre, les billets, ou le bus.` }]);
  if (ST.story === 2) return say([{ who: W, col: R, txt: 'Alors ?' },
    { who: 'Toi', col: ME, txt: ST.mg.includes('t') ? 'Un billet prouve qu’Allan était au Flon à 00:35. Le bus a attendu quelqu’un quatre minutes.' : 'La montre retardait de quatre minutes. Le chauffeur l’a attendu.' },
    { who: W, col: R, txt: 'Alors je ne suis pas folle. Garde mon témoignage. Où veux-tu le mettre ?', choices: KEEPS.map(([id, txt]) => ({ txt, fn: () => { ST.keep = id; ST.story = 3; persist(); placeKeep(); placeTrophies(); addMoney(300, 'Le dernier arrêt'); say([{ who: W, col: R, txt: id === 'musee' ? 'Que tout Lausanne puisse le lire. Merci.' : id === 'cafe' ? 'Je le relirai avec mon thé, chaque jeudi.' : 'Personne ne le trouvera. Sauf toi.' }]); A.toast('Le dernier arrêt terminé · une plaque marque l’endroit choisi'); } })) }]);
  return say([{ who: W, col: R, txt: { planque: 'Tu l’as bien caché, j’espère ?', musee: 'Des touristes lisent mon histoire au musée. C’est étrange et doux.', cafe: 'Je le relis chaque jeudi au Café des Escaliers.' }[ST.keep] || 'Merci encore.' }]);
}

// ------------------------------------------------------------------ init, boucle, panneau
export function initSouvenirs(api) {
  A = api; if (!PL.stf || !PL.flon || !PL.riponne) return;
  ov = document.createElement('div'); ov.id = 'souv'; ov.className = 'hidden'; document.body.appendChild(ov);
  const st = document.createElement('style'); st.textContent = `#souv{position:fixed;inset:0;z-index:47;background:rgba(6,8,10,.92);color:#eef1f4;display:flex;align-items:center;justify-content:center;font-family:var(--body,system-ui);padding:8px;overflow:auto}#souv.hidden{display:none}
#souv .sv-c{width:min(96vw,620px);display:flex;flex-direction:column;gap:6px;align-items:center}#souv h3{margin:0;font-size:clamp(15px,3vw,22px);color:#ffd36a;letter-spacing:.05em}#souv .sv-sub{font-size:12px;color:#b8c0c8;text-align:center;max-width:560px}
#souv .sv-cv{width:min(94vw,560px,calc((100vh - 140px) * 2.55));height:auto;border-radius:10px;touch-action:none;background:#000}#souv .sv-row{display:flex;gap:10px;justify-content:center}#souv button{font:inherit;font-weight:700;border-radius:10px;padding:7px 16px;border:0;background:#ffd36a;color:#1a1200;touch-action:none;user-select:none}
#souv .sv-x{background:#3a3f46;color:#eee;position:fixed;top:8px;right:8px;padding:6px 12px;font-size:13px}#souv .sv-c{position:relative}#souv .sv-big{padding:12px 28px;font-size:16px}#souv .sv-msg{font-size:13px;color:#e9dfca;min-height:18px;text-align:center}
#souv .sv-tt{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:#cfd6dc;justify-content:center;max-width:580px}#souv .sv-tt b{width:100%;text-align:center;color:#9fd8ff}
#souv .sv-tks{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;width:100%}#souv .sv-tk{background:#f2ead8;color:#1a1410;display:flex;flex-direction:column;gap:2px;padding:8px 6px;border-left:6px dashed #c03a3a}#souv .sv-tk small{font-size:10px;color:#7a5a3a}#souv .sv-tk span{font-size:11px;font-weight:500}
#souv .sv-tk.ok{background:#b8f0c0}#souv .sv-tk.no{background:#f0c0b8;opacity:.7}@media (max-width:560px){#souv .sv-tks{grid-template-columns:repeat(2,1fr)}}@media (max-height:440px){#souv{align-items:flex-start;padding:4px 70px 4px 8px}#souv .sv-c{gap:3px}#souv h3{font-size:15px}#souv .sv-sub{font-size:10.5px;line-height:1.2}#souv button{padding:5px 12px}#souv .sv-big{padding:8px 22px;font-size:14px}#souv .sv-msg{font-size:11.5px;min-height:14px}#souv .sv-tt{font-size:10.5px;gap:1px 10px}#souv .sv-tk{padding:4px}}`;
  document.head.appendChild(st);
  ['pointerdown', 'pointerup', 'touchstart', 'click', 'keydown'].forEach(e => ov.addEventListener(e, ev => ev.stopPropagation()));
  const w = spot('w', PL.stf, 16, -14, { outfit: 1, hair: 5, hairCol: 7, glasses: 1, skin: 1 }, 'Horlogerie Vautier', C1);
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, .08, 24), new THREE.MeshStandardMaterial({ color: 0xf2ead8, emissive: 0xffe2a0, emissiveIntensity: .3 })); clock.rotation.z = Math.PI / 2; addProp(w, clock, 1.2, 3, -.9);
  spot('t', PL.flon, -6, 10, { body: 1, hair: 4, hairCol: 1, outfit: 3, skin: 3 }, 'Guichet du Flon', C2);
  spot('b', PL.riponne, 10, 12, { body: 1, hair: 4, hairCol: 5, outfit: 2, skin: 2 }, 'Nadia, conductrice TL', C3);
  const r = spot('r', PL.riponne, -10, 14, { body: 1, hair: 5, hairCol: 7, outfit: 5, skin: 1, glasses: 1 }, 'Mme Rochat', '#d8b0ff');
  r.hm.g.visible = r.ring.visible = false;
  placeTrophies(); placeKeep(); ready = true;
}
const TALK = { w: talkWatch, t: talkTicket, b: talkBus, r: talkRochat };
export function souvTick(dt) {
  if (!ready || S.state !== 'play') return;
  const p = A.pl, all = ST.w && ST.t && ST.b;
  for (const s of spots) {
    if (s.id === 'r') { const vis = all || ST.story > 0; s.hm.g.visible = s.ring.visible = vis; if (!vis) continue; }
    const d = Math.hypot(p.x - s.x, p.z - s.z); if (d > 60) continue;
    // geste : le PNJ se tourne vers le joueur, salue s'il se souvient de lui
    const near = d < 8, known = s.id === 'r' ? ST.story > 0 : ST[s.id];
    s.hm.g.rotation.y += (Math.atan2(p.x - s.hm.g.position.x, p.z - s.hm.g.position.z) - s.hm.g.rotation.y) * (near ? .08 : 0);
    animate(s.hm, near && known ? 'talk' : s.id === 'b' && rainy() && ST.b ? 'interact' : 'idle', dt);
    s.ring.material.opacity = .35 + Math.abs(Math.sin(performance.now() / 600)) * .4;
    if (near && known && !ST.seen[s.id + ENV.weather] && d < 5) { ST.seen[s.id + ENV.weather] = 1; persist(); A.toast(s.id === 'b' && rainy() ? 'Nadia : « Il pleut ! Montez, montez, tout le monde ! »' : s.name + ' te fait signe : il se souvient de toi.'); }
    if (!p.car && !A.inside() && d < 1.6 && !A.busyUI()) { A.prompt('<b>E</b> parler · ' + s.name, () => TALK[s.id]()); return; }
  }
}
export function souvMini(dot) { if (!ready) return; for (const s of spots) if (s.id !== 'r' || (ST.w && ST.t && ST.b) || ST.story) dot(s.x, s.z, '#9fd8ff', 3); }
export function souvPanel() {
  const got = ['w', 't', 'b'].filter(k => ST[k]);
  return `<h4 style="margin:10px 0 4px">Souvenirs de Lausanne · ${got.length} / 3</h4>` + ['w', 't', 'b'].map(k => `<div class="sq"><b>${ST[k] ? SOUVENIRS[k].name : '???'}</b><span>${ST[k] ? SOUVENIRS[k].line + ' · ' + SOUVENIRS[k].obj + ' dans ta planque' : { w: 'Horlogerie Vautier, près de Saint-François', t: 'Guichet du Flon', b: 'Nadia, conductrice, à la Riponne' }[k]}</span></div>`).join('')
    + `<div class="sq"><b>Le dernier arrêt</b><span>${ST.story >= 3 ? 'Terminé · témoignage gardé : ' + KEEPS.find(k => k[0] === ST.keep)?.[1] : ST.story ? 'En cours · indices ' + ST.mg.length + ' / 2' : got.length === 3 ? 'Une ancienne passagère t’attend à la Riponne' : 'Réussis les trois souvenirs'}</span></div>`;
}
export const SOUV_DBG = { ST, spots, watchGame, ticketGame, busGame, reward, closeOv, get game() { return game; }, talkRochat, KEEPS };
