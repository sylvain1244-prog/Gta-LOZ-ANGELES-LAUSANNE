import { buildTransit, updateTransit } from './transit.js';
import { buildStorefronts, updateStorefronts } from './storefronts.js';
import { buildUrban, updateUrban } from './urban-detail.js';
import { SITES, freshImmersion, discover, purchase } from './immersion.js';
// LOZ'ANGELES · point d'entrée : PlayerController, CameraController, HUD, menus, boucle de jeu
import { THREE, scene, camera, renderer, $, clamp, lerp, TOUCH, QUALITIES, QKEY, setQuality, perf, perfTick } from './core.js';
import { buildMaterials, MAT_STATE, WORLD } from './materials.js';
import { W, loadGeo, buildWorld, groundAt, terrainH, resolve, solidAt, nearRoad, edgePoint } from './world.js';
import { buildEnv, updateEnv, ENV, clockText, setWeather } from './env.js';
import { makeHuman, animate, SKINS, HAIRS, BEARDS, BUILDS, OUTFITS, SHOES, HAIRCOL, DEFAULT_LOOK } from './human.js';
import { spawnCar, driveCar, placeCar, CARS, engineAudio, attachHeadlight, updateHeadlight } from './vehicle.js';
import { spawnPeds, updatePeds, spawnTraffic, updateTraffic, PEDS, TRAFFIC } from './npc.js';
import { S, FACTIONS, RANKS, SKILLS, save, load, wipe, apply, say, next, dialogOpen, pickChoice, skillUp, addMoney } from './game.js';
import { MISSIONS, PL, initPlaces, currentStep } from './mission.js';
import { Q } from './core.js';
import { initSide, sideTick, sideStart, questStatus, SQ } from './sidequest.js';
import { spawnFactionPeds, updateBarks } from './barks.js';
import { QUESTS } from './content.js';
import { initWanted, updateWanted, addWanted, clearWanted, WANTED } from './wanted.js';
import { initWeapons, weapState, curWeapon, selectWeapon, cycleWeapon, reload, fire, weaponTick, updateHostiles, renderWeapon, attachWeaponMesh, HOSTILES, WORDER } from './weapons.js';
import { eqState, applyToLook, dressHuman, protection, discretion, enduranceSave, hasJammer, hasTorch, updateTorch } from './equipment.js';
import { initPhone, phoneTick, togglePhone, closePhone, PHONE, flag, phoneState } from './phone.js';

const loadBar = $('loadbar'), loadTxt = $('loadtxt');
const prog = v => { loadBar.style.width = Math.round(v * 100) + '%'; };

// ---------------------------------------------------------------- état du joueur
const pl = { x: 0, z: 0, y: 0, vy: 0, h: 0, car: null, hm: null, ground: true, crouch: false, sprint: false, anim: 'idle', act: 0 };
let yaw = 0, pitch = -0.12, fp = false, carCamInside = false, T = 0;
const keys = {}, edge = {};
let missionCar = null, chaser = null, timer = null, marker = null, contacts = {}, objective = '';

// ---------------------------------------------------------------- démarrage
async function boot() {
  try {
    loadTxt.textContent = 'Chargement des données swisstopo…';
    await loadGeo(v => prog(v * 0.8));
    loadTxt.textContent = 'Construction de la ville…';
    buildMaterials();
    await new Promise(r => setTimeout(r, 30));
    buildWorld(v => prog(0.8 + v * 0.15));
    buildEnv();
    buildUrban();
    buildStorefronts();
    buildTransit();
    initPlaces(W.meta);
    spawnPeds(Q().npc); spawnTraffic(Q().traffic); spawnFactionPeds();
    initSide(API); initWanted(API); initWeapons(API); initPhone(API);
    prog(1);
    $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 600);
    showTitle();
    requestAnimationFrame(frame);
  } catch (e) {
    loadTxt.textContent = 'Erreur de chargement : ' + e.message; console.error(e);
  }
}

// ---------------------------------------------------------------- API partagée par les systèmes (quêtes, recherche, armes, téléphone)
const API = {
  pl, places: {}, toast, prompt, hint, dialogOpen, snapToWalk, snapToCarRoad, clock: () => clockText(),
  setMarker: (x, z, c) => setMarker(x, z, c), marker: () => marker && marker.userData,
  setObjective: (t, label) => { objective = t || 'Explore Loz’Angeles'; $('obj').querySelector('small').textContent = label || 'Objectif'; renderObjective(); },
  timer: v => { $('timer').classList.toggle('hidden', v === null); if (v !== null) $('timer').textContent = Math.max(0, Math.ceil(v)) + ' s'; },
  get mapCanvas() { return MAPC; }, MS: 1.6, yaw: () => yaw,
  rebuildPlayer, deliverCar, hurt, busted: () => busted(),
  protection, stealth: () => discretion(), loseRate: () => (1 + discretion() * .12) * (hasJammer() ? 1.6 : 1),
  onPhoneClose: () => { if (pl.act === 'phone') pl.act = 0; },
};
// apparence du joueur : look de l'éditeur + équipement porté + arme en main
function rebuildPlayer() {
  const old = pl.hm; pl.hm = makeHuman(applyToLook(S.look)); dressHuman(pl.hm); attachWeaponMesh(pl.hm, weapState().cur);
  if (old) { pl.hm.g.position.copy(old.g.position); pl.hm.g.rotation.copy(old.g.rotation); scene.remove(old.g); }
  scene.add(pl.hm.g);
}
let garageCar = null;
function deliverCar(kind) {
  if (garageCar && garageCar !== pl.car && CARS.includes(garageCar)) { scene.remove(garageCar.g); CARS.splice(CARS.indexOf(garageCar), 1); }
  const q = snapToCarRoad(pl.x + 5, pl.z + 5);
  garageCar = spawnCar(kind, q.x, q.z, q.h, { color: kind === 'valmont' ? 0x0b0c0f : 0x3a3f48, owner: 'player' }); attachHeadlight(garageCar);
  toast('Véhicule livré à proximité'); setMarker(q.x, q.z, 0x5bb8dc);
}
function hurt(d) { S.hp = Math.max(0, S.hp - d * (1 - protection())); shake = .25; $('hurt').classList.add('on'); setTimeout(() => $('hurt').classList.remove('on'), 160); if (S.hp <= 0) busted(); }
function busted() {
  if (S.state !== 'play') return;
  if (pl.car) exitCar();
  const arrested = WANTED.level > 0, fine = arrested ? Math.max(200, Math.round(S.money * .1)) : 500;
  addMoneyLocal(-Math.min(S.money, fine), arrested ? 'Amende de la Garde Lémanique' : 'Soins à l’hôpital');
  clearWanted(); S.hp = 100;
  const q = snapToWalk(arrested ? PL.riponne.x : PL.cath.x - 30, arrested ? PL.riponne.z : PL.cath.z + 20);
  pl.x = q.x; pl.z = q.z; pl.y = groundAt(q.x, q.z, q.y + .5); pl.vy = 0;
  toast(arrested ? 'Interpellé par la Garde Lémanique · amende ' + fine.toLocaleString('fr-CH') + ' CHF' : 'K.-O. · soigné à l’hôpital · −500 CHF', true);
  save(pl);
}
function addMoneyLocal(v, why) { S.money += v; S.ledger.push({ v, why, t: Date.now() }); }

// ---------------------------------------------------------------- écran titre et menus
let titleT = 0;
function showTitle() {
  S.state = 'title'; $('title').classList.remove('hidden');
  const s = load(); $('btn-continue').classList.toggle('hidden', !s);
  $('q-label').textContent = QUALITIES[QKEY].label;
}
$('btn-new').onclick = () => { $('title').classList.add('hidden'); openEditor(); };
$('btn-continue').onclick = () => { const s = load(); if (!s) return; apply(s); $('title').classList.add('hidden'); startGame(true); };
$('btn-q').onclick = () => { const ks = Object.keys(QUALITIES), i = (ks.indexOf(QKEY) + 1) % ks.length; setQuality(ks[i]); $('q-label').textContent = QUALITIES[ks[i]].label; $('q-note').textContent = 'Appliqué au prochain chargement de la page.'; };
$('btn-credits').onclick = () => $('credits').classList.remove('hidden');
$('btn-closecred').onclick = () => $('credits').classList.add('hidden');

// ---------------------------------------------------------------- éditeur de personnage
const EDIT = [
  ['Visage (teint)', 'skin', SKINS.length, i => ['Très clair', 'Clair', 'Mat', 'Hâlé', 'Foncé', 'Très foncé'][i]],
  ['Coiffure', 'hair', HAIRS.length, i => HAIRS[i]], ['Couleur', 'hairCol', HAIRCOL.length, i => ['Noir', 'Brun', 'Châtain', 'Blond', 'Gris'][i]],
  ['Barbe', 'beard', BEARDS.length, i => BEARDS[i]], ['Morphologie', 'build', BUILDS.length, i => BUILDS[i]],
  ['Tenue', 'outfit', OUTFITS.length, i => OUTFITS[i].name], ['Chaussures', 'shoes', SHOES.length, i => ['Noires', 'Cuir brun', 'Blanches'][i]],
  ['Montre', 'watch', 2, i => i ? 'Oui' : 'Non'], ['Chaîne', 'chain', 2, i => i ? 'Oui' : 'Non'],
];
let preview = null;
function refreshPreview() {
  if (preview) scene.remove(preview.g);
  preview = makeHuman(S.look); scene.add(preview.g);
  const p = PL.riponne; const y = groundAt(p.x, p.z);
  preview.g.position.set(p.x, y, p.z); preview.g.rotation.y = Math.PI * .1;
}
function openEditor() {
  S.state = 'editor'; S.look = { ...DEFAULT_LOOK };
  const box = $('ed-rows'); box.innerHTML = '';
  for (const [label, k, n, name] of EDIT) {
    const row = document.createElement('div'); row.className = 'edrow';
    const val = () => typeof S.look[k] === 'boolean' ? (S.look[k] ? 1 : 0) : S.look[k];
    const set = v => { S.look[k] = typeof DEFAULT_LOOK[k] === 'boolean' ? !!v : v; span.textContent = name(val()); refreshPreview(); };
    row.innerHTML = `<span class="edl">${label}</span>`;
    const a = document.createElement('button'), span = document.createElement('span'), b = document.createElement('button');
    a.textContent = '‹'; b.textContent = '›'; a.type = b.type = 'button'; span.className = 'edv'; span.textContent = name(val());
    a.onclick = () => set((val() + n - 1) % n); b.onclick = () => set((val() + 1) % n);
    row.append(a, span, b); box.appendChild(row);
  }
  $('editor').classList.remove('hidden'); refreshPreview();
}
$('btn-edgo').onclick = () => { $('editor').classList.add('hidden'); if (preview) { scene.remove(preview.g); preview = null; } S.mission = { id: 'c1m1', step: 0, done: [] }; S.money = 1500; S.rank = 0; for (const k in S.rep) S.rep[k] = 0; for (const k in S.skills) S.skills[k] = 0; S.immersion = freshImmersion(); S.pos = null; S.carDamage = 0; S.ledger = []; S.career = {distance:0,driven:0,repairs:0,milestones:[]}; S.side = { active: null, step: null, bonus: 0, done: [] }; S.eq = S.weap = S.phone = null; startGame(false); };

// ---------------------------------------------------------------- partie
function snapToWalk(x, z) {
  let best = null, bd = 1e9;
  for (const e of W.walkGraph.edges) for (let t = 0; t <= e.len; t += 3) { const q = edgePoint(e, t); const d = Math.hypot(q.x - x, q.z - z); if (d < bd && !solidAt(q.x, q.z, q.y + 1)) { bd = d; best = q; } }
  return best || { x, z, y: terrainH(x, z) };
}
function snapToCarRoad(x, z) {
  let best = null, bd = 1e9;
  for (const e of W.carGraph.edges) for (let t = 0; t <= e.len; t += 3) { const q = edgePoint(e, t); const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } }
  return best;
}
function startGame(cont) {
  if (pl.hm) scene.remove(pl.hm.g); pl.hm = null;
  eqState(); weapState(); phoneState(); rebuildPlayer(); renderWeapon(); clearWanted();
  const p = cont && S.pos ? S.pos : snapToWalk(PL.flon.x, PL.flon.z);
  pl.x = p.x; pl.z = p.z; pl.y = groundAt(pl.x, pl.z); pl.vy = 0; pl.car = null;
  yaw = Math.atan2(-(PL.riponne.x - pl.x), -(PL.riponne.z - pl.z)); pitch = -0.05;
  $('hud').classList.remove('hidden'); if (TOUCH) $('touch').classList.remove('hidden');
  S.state = 'play'; S.hp = 100; S.stamina = 100;
  sideStart();
  setupMission();
  save(pl);
}

// ---------------------------------------------------------------- MissionEngine : exécution
function beacon(color) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  m.position.y = 30; g.add(m);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .7, depthWrite: false }));
  ring.position.y = .15; g.add(ring); scene.add(g); return g;
}
function setMarker(x, z, color = 0xd9b46a) { if (marker) scene.remove(marker); marker = null; if (x === undefined) return; marker = beacon(color); marker.position.set(x, groundAt(x, z), z); marker.userData = { x, z }; }
const CONTACTS = {
  aurelio: { at: 'riponne', name: 'Aurelio Varenne', look: { skin: 2, hair: 1, hairCol: 0, beard: 1, build: 1, outfit: 0, shoes: 0, watch: true, chain: false } },
  orsini: { at: 'stf', name: 'Madame Orsini', look: { skin: 0, hair: 2, hairCol: 3, beard: 0, build: 0, outfit: 3, shoes: 2, watch: true, chain: true } },
  notaire: { at: 'cath', name: 'Le Notaire', look: { skin: 1, hair: 3, hairCol: 4, beard: 2, build: 2, outfit: 1, shoes: 1, watch: true, chain: false } },
};
function spawnContact(id) {
  if (contacts[id]) return contacts[id];
  const c = CONTACTS[id], q = snapToWalk(PL[c.at].x, PL[c.at].z), hm = makeHuman(c.look);
  hm.g.position.set(q.x, groundAt(q.x, q.z, q.y + .5), q.z); scene.add(hm.g);
  return contacts[id] = { hm, x: q.x, z: q.z, name: c.name };
}
function ctx() { return { advance, toast, finish: () => { setMarker(); objective = 'Chapitre 1 · suite dans la prochaine phase. Explore Loz’Angeles.'; S.mission.id = null; save(pl, pl.car); renderObjective(); } }; }
function setupMission() {
  // restaure le monde pour l'étape en cours
  const st = currentStep();
  if (S.mission.id && S.mission.step >= 4 && !missionCar) spawnMissionCar(true);
  runStep(st);
}
function spawnMissionCar(nearPlayer) {
  const q = snapToCarRoad(nearPlayer && S.mission.step > 4 ? pl.x : PL.riponne.x, nearPlayer && S.mission.step > 4 ? pl.z : PL.riponne.z);
  missionCar = spawnCar('valmont', q.x, q.z, q.h, { color: 0x0b0c0f, owner: 'player' });
  missionCar.damage = S.carDamage || 0; attachHeadlight(missionCar);
  missionCar.onCrash = imp => { if (pl.car === missionCar) { S.hp = Math.max(10, S.hp - imp * .4); shake = .4; } };
}
function advance() { S.mission.step++; save(pl, pl.car); runStep(currentStep()); }
function runStep(st) {
  setMarker(); timer = null;
  if (!st) { objective = 'Explore Loz’Angeles'; renderObjective(); return; }
  const M = MISSIONS[S.mission.id];
  objective = st.obj || objective;
  if (st.contact) spawnContact(st.contact);
  if (st.t === 'intro') {
    S.state = 'cine'; cineT = 0;
    $('cine').classList.remove('hidden'); $('cine-ch').textContent = M.chapter; $('cine-t').textContent = M.title;
    return;
  }
  if (st.t === 'phone') { pl.act = 'phone'; say(st.lines.map(t => ({ who: st.who + ' · téléphone', col: st.col, txt: t })), () => { pl.act = 0; advance(); }); }
  if (st.t === 'goto' || st.t === 'drive' || st.t === 'timed') { const p = contacts[st.contact] || PL[st.at]; setMarker(p.x, p.z); }
  if (st.t === 'timed') { timer = st.time; if (st.chase) spawnChaser(); }
  if (st.t === 'talk') { const c = contacts[st.who]; if (c) setMarker(c.x, c.z, 0xffffff); objective = 'Parle à ' + c.name; renderObjective(); }
  if (st.t === 'car') { if (!missionCar) spawnMissionCar(false); setMarker(missionCar.x, missionCar.z, 0x5bb8dc); }
  if (st.t === 'end') st.run(ctx());
  renderObjective();
}
function districtName() {
  const D = [['flon', 'Flon'], ['riponne', 'Riponne'], ['stf', 'Saint-François'], ['cath', 'Cité']];
  for (const b of W.bridges) for (const [p0, q] of b.segs) { const ex = q[0] - p0[0], ez = q[1] - p0[1], l2 = ex * ex + ez * ez || 1, t = clamp(((pl.x - p0[0]) * ex + (pl.z - p0[1]) * ez) / l2, 0, 1); if (Math.hypot(pl.x - p0[0] - ex * t, pl.z - p0[1] - ez * t) < 14) return b.name; }
  let best = 'Lausanne-Centre', bd = 140; for (const [k, n] of D) { const p = PL[k]; if (!p) continue; const d = Math.hypot(pl.x - p.x, pl.z - p.z); if (d < bd) { bd = d; best = n; } }
  return best;
}
function renderObjective() { $('objtxt').textContent = objective; $('obj').classList.toggle('hidden', !objective); }
function spawnChaser() {
  const q = snapToCarRoad(pl.x + 40, pl.z + 40);
  chaser = spawnCar('citadine', q.x, q.z, q.h, { color: 0x2a6a8a }); chaser.lights = true;
  toast('Une voiture des North Ghosts te suit !', true);
}
function updateChaser(dt) {
  if (!chaser) return;
  const tx = pl.x, tz = pl.z, dx = tx - chaser.x, dz = tz - chaser.z, d = Math.hypot(dx, dz);
  const want = Math.atan2(dx, dz); let dh = want - chaser.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  driveCar(chaser, { thr: d > 12 ? 0.85 : 0.2, steer: clamp(-dh * 2, -1, 1), hand: false }, dt);
  if (d < 5 && pl.car && Math.abs(pl.car.speed - chaser.speed) > 4) { S.hp = Math.max(5, S.hp - 8 * dt); }
}
function removeChaser() { if (!chaser) return; scene.remove(chaser.g); CARS.splice(CARS.indexOf(chaser), 1); chaser = null; }
function missionTick(dt) {
  const st = currentStep(); if (!st || S.state !== 'play') return;
  if (st.t === 'goto' || st.t === 'drive' || st.t === 'timed') {
    const p = contacts[st.contact] || PL[st.at], d = Math.hypot(pl.x - p.x, pl.z - p.z);
    const okCar = st.t === 'goto' || pl.car === missionCar;
    if (d < st.r + 4 && okCar && (!pl.car || Math.abs(pl.car.speed) < 4)) { removeChaser(); advance(); }
    else if (st.t !== 'goto' && !pl.car && d < st.r + 4) { hint('Arrive en voiture'); }
    if (timer !== null) {
      timer -= dt; $('timer').textContent = Math.max(0, Math.ceil(timer)) + ' s';
      if (timer <= 0) { toast('Trop tard. Le Notaire ne t’a pas attendu. Recommence.', true); removeChaser(); S.mission.step--; save(pl, pl.car); runStep(currentStep()); }
    }
  }
  if (st.t === 'car' && pl.car === missionCar) advance();
  if (st.t === 'talk') { const c = contacts[st.who]; if (c && Math.hypot(pl.x - c.x, pl.z - c.z) < 4 && !pl.car) prompt('<b>E</b> parler à ' + c.name, () => { pl.act = 'talk'; st.run(ctx()); }); }
  $('timer').classList.toggle('hidden', timer === null);
}

// ---------------------------------------------------------------- HUD
let toastT = 0;
function toast(t, bad) { const e = $('toast'); e.textContent = t; e.classList.toggle('bad', !!bad); e.classList.add('on'); toastT = 3.2; }
let promptFn = null;
function prompt(html, fn) { $('prompt').innerHTML = html; $('prompt').classList.remove('hidden'); promptFn = fn; }
function hint(t) { $('prompt').innerHTML = t; $('prompt').classList.remove('hidden'); promptFn = null; }

// mini-carte : routes et bâtiments réels pré-dessinés, carte orientée selon la caméra
const MAPC = document.createElement('canvas'), MS = 1.6; MAPC.width = MAPC.height = 1300;
function drawMapBase() {
  const c = MAPC.getContext('2d'), o = 650;
  c.fillStyle = '#0e1418'; c.fillRect(0, 0, 1300, 1300);
  c.fillStyle = '#232c31'; for (const f of W.foot) { c.beginPath(); f.p.forEach(([x, z], i) => i ? c.lineTo(o + x * MS, o + z * MS) : c.moveTo(o + x * MS, o + z * MS)); c.fill(); }
  c.lineCap = 'round';
  for (const r of W.roads) { c.strokeStyle = r.car ? '#c9b48a' : '#5a636a'; c.lineWidth = Math.max(1.2, r.w * MS * .8); c.beginPath(); r.p.forEach(([x, z], i) => i ? c.lineTo(o + x * MS, o + z * MS) : c.moveTo(o + x * MS, o + z * MS)); c.stroke(); }
  c.strokeStyle = 'rgba(217,180,106,.5)'; c.lineWidth = 2; c.strokeRect(o - W.play * MS, o - W.play * MS, W.play * 2 * MS, W.play * 2 * MS);
}
function drawMini() {
  const cv = $('mini'), c = cv.getContext('2d'), s = cv.width, R = s / 2;
  c.save(); c.clearRect(0, 0, s, s); c.beginPath(); c.arc(R, R, R - 2, 0, 7); c.clip();
  c.translate(R, R); c.rotate(-(pl.car ? camYaw() : yaw) + Math.PI); const k = s / 300 * 1.1;
  c.scale(k, k); c.drawImage(MAPC, -650 - pl.x * MS, -650 - pl.z * MS);
  const dot = (x, z, col, r) => { c.fillStyle = col; c.beginPath(); c.arc((x - pl.x) * MS, (z - pl.z) * MS, r, 0, 7); c.fill(); };
  for (const t of TRAFFIC) dot(t.x, t.z, '#7a8a96', 2.2);
  if (chaser) dot(chaser.x, chaser.z, '#5bb8dc', 4);
  for (const c of WANTED.cars) dot(c.x, c.z, T % .5 < .25 ? '#3a6aff' : '#ff3040', 4.5);
  for (const h of HOSTILES) if (!h.dead) dot(h.x, h.z, '#ff5a5a', 3.5);
  if (SQ.courier && SQ.courier.state === 'ride') dot(SQ.courier.x, SQ.courier.z, '#ff5a5a', 5);
  if (marker) { const m = marker.userData; dot(m.x, m.z, '#ffd36a', 6); }
  if (missionCar && !pl.car) dot(missionCar.x, missionCar.z, '#5bb8dc', 4);
  c.restore();
  // marqueur hors-champ
  c.save(); c.translate(R, R);
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 7); c.lineTo(0, 3); c.lineTo(-6, 7); c.fill(); c.restore();
  if (marker) {
    const m = marker.userData, a = Math.atan2(m.x - pl.x, m.z - pl.z) - (pl.car ? camYaw() : yaw) + Math.PI, d = Math.hypot(m.x - pl.x, m.z - pl.z) * MS * k;
    if (d > R - 10) { c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(R - Math.sin(a) * (R - 10), R - Math.cos(a) * (R - 10), 6, 0, 7); c.fill(); }
  }
}
function updateHUD(dt) {
  $('money').textContent = 'CHF ' + S.money.toLocaleString('fr-CH');
  $('rank').textContent = RANKS[S.rank];
  $('clock').textContent = clockText() + ' · ' + ENV.names[ENV.weather];
  $('hp').style.width = S.hp + '%'; $('st').style.width = S.stamina + '%';
  const sp = pl.car ? Math.abs(pl.car.speed) * 3.6 : 0;
  $('speed').classList.toggle('hidden', !pl.car); $('speed').firstChild.nodeValue = Math.round(sp);
  if (pl.car) { $('dmg').style.width = (100 - pl.car.damage) + '%'; $('drive-info').textContent = (pl.car.speed < -.5 ? 'R' : sp < 2 ? 'N' : 'D') + ' · '+Math.round(100-pl.car.damage)+'% état'+(pl.car.slide>2?' · DÉRAPAGE':''); }
  toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on');
  drawMini();
  if ($('perf')) $('perf').textContent = Math.round(perf.fps) + ' i/s · ' + perf.drawCalls + ' appels · ' + Math.round(perf.tris / 1000) + 'k tri · rés. ' + Math.round(perf.scale * 100) + '%';
}

// ---------------------------------------------------------------- entrées (clavier, souris, tactile)
const canvas = $('c');
let locked = false, runToggle = false;
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); keys[e.code] = true;
  if (S.state === 'title' || S.state === 'editor') return;
  if (S.state === 'cine') { if (k === 'enter' || k === ' ' || k === 'escape') endCine(); return; }
  if (e.key === 'Tab') { e.preventDefault(); if (S.state === 'play' && !dialogOpen()) { togglePhone(); if (PHONE.open) pl.act = 'phone'; } return; }
  if (PHONE.open) { if (k === 'escape') closePhone(); return; }
  if (dialogOpen()) { if (k === 'enter' || k === ' ' || k === 'e') { next(); e.preventDefault(); } if (k >= '1' && k <= '3') pickChoice(+k - 1); return; }
  if (S.state === 'pause') { if (k === 'escape' || k === 'p') closePause(); return; }
  if (S.state === 'map') { if (k === 'm' || k === 'escape') toggleMap(); return; }
  if (k === 'f') edge.car = true; if (k === 'e') edge.act = true; if (e.code === 'Space') { edge.jump = true; e.preventDefault(); }
  if (k === 'r') reload(); if (k === 'x') cycleWeapon(1); if (k >= '1' && k <= '5') { const id = WORDER[+k - 1]; if (weapState().owned.includes(id)) selectWeapon(id); }
  if (k === 'g') { if (hasTorch()) { eqState().torch = !eqState().torch; toast('Lampe ' + (eqState().torch ? 'allumée' : 'éteinte')); } else toast('Pas de lampe · Téléphone > Équipement'); }
  if (k === 't') { ENV.hour = (ENV.hour + 2) % 24; toast('Heure : ' + clockText()); }
  if (k === 'c') pl.crouch = !pl.crouch; if (k === 'v') toggleCam(); if (k === 'm') toggleMap(); if (k === 'l' && pl.car) pl.car.lights = !pl.car.lights;
  if (k === 'p' || k === 'escape') openPause();
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) setRun(!runToggle);
});
addEventListener('keyup', e => { keys[e.code] = false; });
let firing = false, aiming = false, fireEdge = false;
canvas.addEventListener('mousedown', e => { if (!locked || S.state !== 'play' || PHONE.open) return; if (e.button === 0) { firing = true; fireEdge = true; } if (e.button === 2) aiming = true; });
addEventListener('mouseup', e => { if (e.button === 0) firing = false; if (e.button === 2) aiming = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (S.state === 'play' && locked && !PHONE.open) cycleWeapon(e.deltaY > 0 ? 1 : -1); });
canvas.addEventListener('click', () => { if (S.state === 'play' && !TOUCH && !locked) canvas.requestPointerLock?.(); });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; });
addEventListener('mousemove', e => { if (!locked || S.state !== 'play') return; yaw -= e.movementX * 0.0024; pitch = clamp(pitch - e.movementY * 0.002, -1.1, 0.7); carLook = 0; });
function setRun(v) { runToggle = v; $('b-run').classList.toggle('on', v); $('b-run').textContent = v ? 'Sprint ON' : 'Sprint'; }
// tactile : joystick à gauche, regard à droite
const JOY = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, LOOK = { id: null, lx: 0, ly: 0 };
const tl = $('touch');
tl.addEventListener('pointerdown', e => {
  if (e.target.closest('.tbtn')) return;
  if (e.clientX < innerWidth * .45 && JOY.id === null) { JOY.id = e.pointerId; JOY.ox = e.clientX; JOY.oy = e.clientY; const j = $('joy'); j.style.display = 'block'; j.style.left = (e.clientX - 55) + 'px'; j.style.top = (e.clientY - 55) + 'px'; }
  else if (LOOK.id === null) { LOOK.id = e.pointerId; LOOK.lx = e.clientX; LOOK.ly = e.clientY; }
});
tl.addEventListener('pointermove', e => {
  if (e.pointerId === JOY.id) { const dx = e.clientX - JOY.ox, dy = e.clientY - JOY.oy, l = Math.hypot(dx, dy), m = Math.min(1, l / 50); JOY.x = l ? dx / l * m : 0; JOY.y = l ? -dy / l * m : 0; $('joy').firstElementChild.style.transform = `translate(${JOY.x * 32}px,${-JOY.y * 32}px)`; }
  else if (e.pointerId === LOOK.id) { yaw -= (e.clientX - LOOK.lx) * .006; pitch = clamp(pitch - (e.clientY - LOOK.ly) * .005, -1.1, .7); LOOK.lx = e.clientX; LOOK.ly = e.clientY; carLook = 0; }
});
const tEnd = e => { if (e.pointerId === JOY.id) { JOY.id = null; JOY.x = JOY.y = 0; $('joy').style.display = 'none'; } if (e.pointerId === LOOK.id) LOOK.id = null; };
tl.addEventListener('pointerup', tEnd); tl.addEventListener('pointercancel', tEnd);
const TB = {};
document.querySelectorAll('.tbtn').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); engineAudio(false, 0, 0);
    if (dialogOpen() && k === 'act') { next(); return; }
    if (k === 'run') { setRun(!runToggle); return; }
    if (k === 'crouch') { pl.crouch = !pl.crouch; b.classList.toggle('on', pl.crouch); return; }
    if (k === 'lights') { if (pl.car) pl.car.lights = !pl.car.lights; return; }
    if (k === 'phone') { if (S.state === 'play' && !dialogOpen()) { togglePhone(); if (PHONE.open) pl.act = 'phone'; } return; }
    if (k === 'weap') { cycleWeapon(1); return; }
    if (k === 'fire') fireEdge = true;
    TB[k] = true; b.classList.add('on'); if (k in edgeMap) edge[edgeMap[k]] = true;
  });
  const up = () => { TB[k] = false; if (k !== 'run' && k !== 'crouch') b.classList.remove('on'); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
});
function resetInputs() {
  for (const k of Object.keys(keys)) keys[k] = false;
  for (const k of Object.keys(edge)) edge[k] = false;
  for (const k of Object.keys(TB)) TB[k] = false;
  JOY.id = LOOK.id = null; JOY.x = JOY.y = 0; $('joy').style.display = 'none';
  firing = aiming = fireEdge = false;
  document.querySelectorAll('.tbtn:not([data-k=run]):not([data-k=crouch])').forEach(b => b.classList.remove('on'));
}
addEventListener('blur', resetInputs);
document.addEventListener('visibilitychange', () => { if (document.hidden) { resetInputs(); if (S.state === 'play') { save(pl, pl.car); openPause(); } } });
const edgeMap = { car: 'car', act: 'act', jump: 'jump' };
$('dialog').addEventListener('pointerdown', e => { if (!e.target.closest('.dch')) next(); });
$('btn-phone').onclick = () => { if (S.state === 'play' && !dialogOpen()) { togglePhone(); if (PHONE.open) pl.act = 'phone'; } };
$('btn-cam').onclick = () => toggleCam(); $('btn-map').onclick = () => toggleMap(); $('btn-menu').onclick = () => openPause();
function toggleCam() { if (pl.car) carCamInside = !carCamInside; else fp = !fp; }

// ---------------------------------------------------------------- pause / tableau de l'empire / carte
function openPause() {
  if (S.state !== 'play') return; resetInputs(); S.state = 'pause'; document.exitPointerLock?.();
  $('pause').classList.remove('hidden');
  $('emp-career').textContent = `Exploration : ${(S.career.distance/1000).toFixed(2)} km · conduite : ${(S.career.driven/1000).toFixed(2)} km · défis : ${S.career.milestones.length}/6 · réparations : ${S.career.repairs}`;
  $('btn-repair').disabled = !pl.car || pl.car.damage < 1 || S.money < Math.ceil(pl.car.damage*5);
  $('btn-repair').textContent = pl.car ? 'Réparer · CHF '+Math.ceil(pl.car.damage*5) : 'Réparation (en véhicule)';
  renderImmersion();
  $('emp-rank').textContent = RANKS[S.rank] + ' (' + (S.rank + 1) + '/10)';
  $('emp-money').textContent = 'CHF ' + S.money.toLocaleString('fr-CH');
  $('emp-fac').innerHTML = Object.entries(FACTIONS).map(([k, f]) => `<div class="fac"><i style="background:${f.col}"></i><b>${f.name}</b><span>${f.desc} · chef : ${f.chef} · territoire : ${f.turf}</span><em class="${S.rep[k] < 0 ? 'neg' : ''}">${S.rep[k] > 0 ? '+' : ''}${S.rep[k]}</em></div>`).join('');
  $('emp-skills').innerHTML = Object.entries(SKILLS).map(([k, n]) => `<div class="sk"><span>${n}</span><div class="bar"><i style="width:${S.skills[k] * 10}%"></i></div><b>${S.skills[k]}</b></div>`).join('');
  $('emp-ledger').innerHTML = S.ledger.length ? S.ledger.slice(-6).reverse().map(l => `<div>${l.v > 0 ? '+' : ''}${l.v.toLocaleString('fr-CH')} CHF · ${l.why}</div>`).join('') : '<div>Aucune opération pour l’instant.</div>';
  $('emp-side').innerHTML = Object.values(QUESTS).map(q => `<div class="sq"><b>${q.title}</b><span>${questStatus(q)}</span></div>`).join('');
  $('emp-mission').textContent = S.mission.id ? MISSIONS[S.mission.id].chapter + ' · ' + MISSIONS[S.mission.id].title : 'Chapitre 1 terminé';
}
function renderImmersion(){
 const root=$('emp-explore');root.replaceChildren();
 for(const [id,site] of Object.entries(SITES)){
 const row=document.createElement('div');row.className='sq';
 const label=document.createElement('span');label.textContent=PL[id].name+' · '+(S.immersion.visited.includes(id)?'Découvert':'À découvrir');row.append(label);
 if(site.price){const b=document.createElement('button');b.className='btn small';b.textContent=S.immersion.owned.includes(id)?'Acquis':'Acheter résidence · CHF '+site.price;b.disabled=S.immersion.owned.includes(id)||!S.immersion.visited.includes(id)||S.money<site.price;b.onclick=()=>{const price=purchase(S.immersion,id,S.money);if(price){addMoney(-price,'Résidence '+PL[id].name);save(pl,pl.car);$('emp-money').textContent='CHF '+S.money.toLocaleString('fr-CH');renderImmersion();}};row.append(b);}
 root.append(row);}
}
function closePause() { $('pause').classList.add('hidden'); S.state = 'play'; }
$('btn-resume').onclick = closePause;
$('btn-repair').onclick = () => {const c=pl.car;if(!c||c.damage<1)return;const price=Math.ceil(c.damage*5);if(S.money<price)return;addMoney(-price,'Réparation véhicule');c.damage=0;const g=c.shell.geometry;g.attributes.position.array.set(g.userData.orig);g.attributes.position.needsUpdate=true;g.computeVertexNormals();S.career.repairs++;save(pl,c);closePause();toast('Véhicule réparé');};
$('btn-export').onclick = () => { if (!save(pl, pl.car)) return toast('Sauvegarde impossible'); const data = load(); if (!data) return; const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'})); const a = document.createElement('a'); a.href = u; a.download = 'lozangeles-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
$('btn-save').onclick = () => { toast(save(pl, pl.car) ? 'Partie sauvegardée' : 'Sauvegarde impossible', false); };
$('btn-wipe').onclick = () => { if (confirm('Effacer définitivement la sauvegarde locale ?')) { wipe(); location.reload(); } };
$('btn-weather').onclick = () => { const w = ['clair', 'brouillard', 'pluie', 'orage'], i = (w.indexOf(ENV.weather) + 1) % w.length; setWeather(w[i]); $('btn-weather').textContent = 'Météo : ' + ENV.names[w[i]]; };
$('btn-time').onclick = () => { ENV.hour = (Math.floor(ENV.hour / 3) * 3 + 3) % 24; $('btn-time').textContent = 'Heure : ' + clockText(); };
function toggleMap() {
  if (S.state === 'play') { S.state = 'map'; $('bigmap').classList.remove('hidden'); document.exitPointerLock?.(); drawBig(); }
  else if (S.state === 'map') { S.state = 'play'; $('bigmap').classList.add('hidden'); }
}
$('btn-closemap').onclick = toggleMap;
function drawBig() {
  const cv = $('bigc'), c = cv.getContext('2d'), s = Math.min(innerWidth, innerHeight) - 40; cv.width = cv.height = s;
  c.drawImage(MAPC, 0, 0, 1300, 1300, 0, 0, s, s); const k = s / 1300;
  const P = (x, z) => [(650 + x * MS) * k, (650 + z * MS) * k];
  c.font = '600 13px Barlow Condensed, sans-serif'; c.textAlign = 'center';
  for (const key in PL) { const [x, y] = P(PL[key].x, PL[key].z); c.fillStyle = '#efe6d6'; c.fillText(PL[key].name, x, y - 8); c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
  for (const b of W.bridges) { const [x, y] = P((b.A[0] + b.B[0]) / 2, (b.A[1] + b.B[1]) / 2); c.fillStyle = '#9fe3ff'; c.fillText(b.name, x, y - 6); }
  if (marker) { const [x, y] = P(marker.userData.x, marker.userData.z); c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
  const [px, py] = P(pl.x, pl.z); c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, 6, 0, 7); c.fill();
}

// ---------------------------------------------------------------- cinématique d'introduction
let cineT = 0;
function endCine() { $('cine').classList.add('hidden'); S.state = 'play'; advance(); }
function cineCam(dt) {
  cineT += dt; const k = Math.min(1, cineT / 12), e = k * k * (3 - 2 * k);
  const a = 2.4 - e * 1.6, r = 260 - e * 200;
  camera.position.set(pl.x + Math.sin(a) * r, pl.y + 80 - e * 70, pl.z + Math.cos(a) * r);
  camera.lookAt(pl.x, pl.y + 2, pl.z);
  if (cineT > 12.5) endCine();
}

// ---------------------------------------------------------------- PlayerController
let carLook = 0, shake = 0, aimHold = 0;
function camYaw() { return pl.car.h + Math.PI + carLook; }
function nearestCar(r) { let best = null, bd = r; for (const c of CARS) { if (c === chaser || c.npc) continue; const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < bd) { bd = d; best = c; } } return best; }
function enterCar(c) {
  if (c.ai) { c.ai = null; toast('Tu prends ' + c.M.name); if (Math.random() < .6) addWanted(1, 'véhicule volé'); }
  pl.car = c; c.lights = WORLD.night.value > .3; attachHeadlight(c); carLook = 0; pl.enterT = .35;
}
function exitCar() {
  const c = pl.car; if (!c) return;
  const sx = c.x - Math.cos(c.h) * 2.2, sz = c.z + Math.sin(c.h) * 2.2;
  const p = { x: sx, z: sz }; resolve(p, .4, c.y + 1);
  pl.x = p.x; pl.z = p.z; pl.y = groundAt(pl.x, pl.z, c.y + .5); pl.car = null; yaw = c.h + Math.PI; c.speed = 0; c.vx = c.vz = 0; c.brake = false;
  engineAudio(false, 0, 0); pl.enterT = .3;
}
function updatePlayer(dt) {
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.KeyQ || keys.ArrowLeft ? 1 : 0);
  let my = (keys.KeyW || keys.KeyZ || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  if (JOY.id !== null) { mx = JOY.x; my = JOY.y; }
  if (PHONE.open) { mx = 0; my = 0; edge.car = edge.jump = false; }
  $('prompt').classList.add('hidden'); promptFn = null;
  if (pl.car) {
    const c = pl.car;
    driveCar(c, { thr: my, steer: mx, hand: keys.Space || TB.jump || PHONE.open }, dt);
    pl.x = c.x; pl.z = c.z; pl.y = c.y;
    pl.hm.g.visible = carCamInside ? false : false;
    engineAudio(true, c.speed, Math.max(0, my));
    if (Math.abs(c.speed) > 3) { S.xp.conduite += Math.abs(c.speed) * dt; if (S.xp.conduite > 3000 * (S.skills.conduite + 1)) { skillUp('conduite'); toast('Conduite +1'); } }
    carLook *= 1 - Math.min(1, dt * (JOY.id === null && LOOK.id === null && !locked ? 1.5 : .3));
    if (edge.car && Math.abs(c.speed) < 5) exitCar();
    return;
  }
  // à pied : marche, course, sprint (bascule), accroupi, saut, interactions
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  let dx = fx * my + rx * mx, dz = fz * my + rz * mx; const l = Math.hypot(dx, dz); if (l > 1) { dx /= l; dz /= l; }
  const moving = l > .08;
  const sprint = runToggle && moving && !pl.crouch && S.stamina > 2;
  const sp = pl.crouch ? 1.6 : sprint ? 7.6 : (l > .75 || TOUCH ? 4.4 : 1.9) * Math.min(1, l * 1.2);
  if (sprint) { S.stamina = Math.max(0, S.stamina - dt * (14 - S.skills.endurance) * (1 - enduranceSave())); S.xp.endurance += dt; if (S.xp.endurance > 40 * (S.skills.endurance + 1)) { skillUp('endurance'); toast('Endurance +1'); } }
  else S.stamina = Math.min(100, S.stamina + dt * 9);
  if (S.stamina < 3 && runToggle) setRun(false);
  const p = { x: pl.x + dx * sp * dt, z: pl.z + dz * sp * dt };
  resolve(p, .38, pl.y + .5);
  // pente trop raide : on glisse et on ralentit
  const ny = groundAt(p.x, p.z, pl.y + .6);
  if (pl.ground && ny - pl.y > .7) { p.x = pl.x; p.z = pl.z; }
  pl.x = p.x; pl.z = p.z;
  const aimNow = (aiming || aimHold > 0) && !curWeapon().melee && !PHONE.open;
  if (aimNow || aimHold > 0) pl.h = yaw + Math.PI; else if (moving) pl.h = Math.atan2(dx, dz);
  if (edge.jump && pl.ground && !pl.crouch) { pl.vy = 5.2; pl.ground = false; }
  pl.vy -= 16 * dt; pl.y += pl.vy * dt;
  const gnd = groundAt(pl.x, pl.z, pl.y + .6);
  if (pl.y <= gnd) { pl.y = gnd; pl.vy = 0; pl.ground = true; } else if (pl.y - gnd > .25) pl.ground = false;
  pl.hm.g.visible = !fp; pl.hm.g.position.set(pl.x, pl.y, pl.z);
  let d = pl.h - pl.hm.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); pl.hm.g.rotation.y += d * Math.min(1, dt * 12);
  const anim = !pl.ground ? 'jump' : pl.act ? pl.act : aimNow ? 'aim' : pl.crouch ? (moving ? 'crouchwalk' : 'crouch') : moving ? (sprint ? 'sprint' : sp > 3 ? 'run' : 'walk') : 'idle';
  animate(pl.hm, anim, dt, anim === 'walk' ? sp / 1.6 : 1);
  if (!dialogOpen() && pl.act === 'talk') pl.act = 0;
  // voiture proche
  const c = nearestCar(4);
  if (c && !promptFn) prompt('<b>F</b> monter dans ' + (c === missionCar ? 'la Valmont' : 'la voiture'), null);
  if (edge.car && c) enterCar(c);
}

// ---------------------------------------------------------------- CameraController
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), camOff = new THREE.Vector3(), carWant = new THREE.Vector3();
let followDist = 4.2;
function updateCamera(dt) {
  if (pl.car) {
    const c = pl.car;
    if (carCamInside) {
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      camera.position.set(c.x + fx * .1 + Math.cos(c.h) * -.4, c.y + 1.25, c.z + fz * .1 - Math.sin(c.h) * -.4);
      camera.fov = 75; camera.updateProjectionMatrix();
      camera.lookAt(c.x + Math.sin(c.h + carLook) * 20, c.y + 1.25 + pitch * 8, c.z + Math.cos(c.h + carLook) * 20);
      return;
    }
    const a = camYaw(), dist = 7.5 + Math.min(4, Math.abs(c.speed) * .06);
    camTgt.set(c.x, c.y + 1.4, c.z);
    const want = carWant.set(c.x + Math.sin(a) * dist, c.y + 2.8 - pitch * 3, c.z + Math.cos(a) * dist);
    want.y = Math.max(want.y, groundAt(want.x, want.z, want.y) + .8);
    for(let t=.1;t<=1;t+=.1){const x=lerp(camTgt.x,want.x,t), y=lerp(camTgt.y,want.y,t), z=lerp(camTgt.z,want.z,t);if(solidAt(x,z,y)){want.lerp(camTgt,1-Math.max(.12,t-.12));break;}}
    camPos.lerp(want, Math.min(1, dt * 6)); camera.position.copy(camPos);
    camera.fov = lerp(camera.fov, 62 + Math.min(14, Math.abs(c.speed) * .25), Math.min(1, dt * 3)); camera.updateProjectionMatrix();
  } else {
    if (!aiming && camera.fov !== 62) { camera.fov = lerp(camera.fov, 62, Math.min(1, dt * 4)); camera.updateProjectionMatrix(); }
    const head = pl.y + (pl.crouch ? 1.0 : 1.6);
    if (fp) { camera.position.set(pl.x, head, pl.z); camera.lookAt(pl.x - Math.sin(yaw) * Math.cos(pitch) * 10, head + Math.sin(pitch) * 10, pl.z - Math.cos(yaw) * Math.cos(pitch) * 10); return; }
    camTgt.set(pl.x, head, pl.z);
    const off = camOff.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) + .15, Math.cos(yaw) * Math.cos(pitch));
    const aimC = aiming && !curWeapon().melee && !PHONE.open; let dist = aimC ? 2.1 : 4.2;
    followDist = lerp(followDist, dist, 1-Math.exp(-dt*8)); dist = followDist;
    if (aimC !== (camera.fov < 60)) { camera.fov = aimC ? 50 : 62; camera.updateProjectionMatrix(); }
    for (let t = .5; t < dist; t += .25) { const x = camTgt.x + off.x * t, y = camTgt.y + off.y * t, z = camTgt.z + off.z * t; if (solidAt(x, z, y) || y < groundAt(x, z, y) + .2) { dist = Math.max(.6, t - .3); break; } }
    camPos.copy(camTgt).addScaledVector(off, dist); camera.position.lerp(camPos, dist < followDist ? 1 : 1-Math.exp(-dt*14));
    const sh = aimC ? .75 : .45; camTgt.x += Math.cos(yaw) * sh; camTgt.z -= Math.sin(yaw) * sh;
  }
  if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; }
  camera.lookAt(camTgt);
}

// ---------------------------------------------------------------- boucle
let last = performance.now(), autosave = 0, menuT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const previousFrame = last; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; T += dt;
  perfTick(Math.max(0.001, (now - previousFrame) / 1000));
  const focus = pl.hm && S.state !== 'title' && S.state !== 'editor' ? new THREE.Vector3(pl.x, pl.y, pl.z) : new THREE.Vector3(PL.riponne?.x || 0, 30, PL.riponne?.z || 0);
  if(S.state !== "pause" && S.state !== "map"){updateEnv(dt, focus); updateUrban(dt, focus); updateStorefronts(); updateTransit(dt); updatePeds(dt, focus, pl.car); updateTraffic(dt, focus);}
  if (S.state === 'title' || S.state === 'editor') {
    menuT += dt;
    if (S.state === 'editor' && preview) { const p = preview.g.position; camera.position.set(p.x + Math.sin(menuT * .3) * 3.2, p.y + 1.6, p.z + Math.cos(menuT * .3) * 3.2); camera.lookAt(p.x, p.y + 1.1, p.z); animate(preview, 'idle', dt); }
    else { const a = menuT * .04; camera.position.set(Math.sin(a) * 330, 120, Math.cos(a) * 330 + 40); camera.lookAt(0, 20, -20); }
    renderer.render(scene, camera); return;
  }
  if (S.state === 'cine') { cineCam(dt); if (pl.hm) { pl.hm.g.position.set(pl.x, pl.y, pl.z); animate(pl.hm, 'idle', dt); } renderer.render(scene, camera); return; }
  if (S.state === 'play') {
    if (pl.enterT > 0) pl.enterT -= dt;
    const oldX=pl.x, oldZ=pl.z, wasDriving=!!pl.car;
    updatePlayer(dt);
    const moved=Math.hypot(pl.x-oldX,pl.z-oldZ);
    if(moved<5){S.career.distance+=moved;if(wasDriving&&pl.car)S.career.driven+=moved;}
    for(const [id,key,goal,reward] of [["explorer","distance",1000,150],["driver","driven",2000,250],["veteran","distance",5000,500],["grand-tour","distance",12000,900],["road-master","driven",10000,750],["mechanic","repairs",3,350]]){if(S.career[key]>=goal&&!S.career.milestones.includes(id)){S.career.milestones.push(id);addMoney(reward,"Défi "+id);toast("Défi accompli + CHF "+reward);}}
    for(const hit of discover(S.immersion,PL,pl.x,pl.z)){addMoney(hit.reward,'Découverte '+PL[hit.id].name);toast('Lieu découvert : '+PL[hit.id].name+' · + CHF '+hit.reward);save(pl,pl.car);}
    missionTick(dt); updateChaser(dt); sideTick(dt, !!S.mission.id);
    weaponTick(dt); aimHold -= dt;
    const W0 = curWeapon(), trig = fireEdge || (firing && W0.auto) || (TB.fire && W0.auto);
    if (trig && !PHONE.open && !dialogOpen() && !pl.car) { if (fire(aiming)) { aimHold = W0.melee ? 0 : .6; if (W0.melee) pl.act = 0; if (!W0.melee && Math.hypot(pl.x - PL.flon.x, pl.z - PL.flon.z) < 130) flag('shotFlon'); } }
    fireEdge = false;
    updateWanted(dt); updateHostiles(dt); phoneTick(dt); updateTorch(pl, yaw);
    $('cross').classList.toggle('hidden', !(aiming && !curWeapon().melee) || PHONE.open || !!pl.car);
    $('district').textContent = districtName();
    if (edge.act && promptFn) promptFn();
    autosave += dt; if (autosave > 30) { autosave = 0; save(pl, pl.car); }
    if (S.hp < 100) S.hp = Math.min(100, S.hp + dt * 1.5);
  }
  if(S.state === "play") for (const c of CARS) if (!c.ai && !c.npc && c !== pl.car && c !== chaser && Math.abs(c.speed) > .1) driveCar(c, { thr: 0, steer: 0, hand: true }, dt);
  updateHeadlight(pl.car || null);
  if (S.state === 'play' || S.state === 'pause' || S.state === 'map') updateCamera(S.state === 'play' ? dt : 0);
  updateBarks(dt, pl, S.state !== 'play' || dialogOpen());
  updateHUD(dt);
  edge.car = edge.act = edge.jump = false;
  renderer.render(scene, camera);
}

boot().then(() => { drawMapBase(); });
window.__LZ = { SQ, WANTED, HOSTILES, PHONE, togglePhone, fire, selectWeapon, deliverCar, get aiming() { return aiming; }, set aiming(v) { aiming = v; }, setYaw: v => { yaw = v; }, S, pl, W, CARS, PEDS, TRAFFIC, ENV, camera, renderer, scene, groundAt, terrainH, solidAt, advance, get missionCar() { return missionCar; }, enterCar, MAT_STATE, perf, setWeather };
