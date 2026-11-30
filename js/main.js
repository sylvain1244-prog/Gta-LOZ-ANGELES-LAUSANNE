// LOZ'ANGELES · point d'entrée : PlayerController, CameraController, HUD, menus, boucle de jeu
import { THREE, scene, camera, renderer, $, clamp, lerp, hash, TOUCH, QUALITIES, QKEY, setQuality, perf, perfTick } from './core.js';
import { buildMaterials, MAT_STATE, WORLD } from './materials.js';
import { W, loadGeo, buildWorld, groundAt, terrainH, resolve, solidAt, nearRoad, edgePoint, groundRing, inPlay, inBounds, updateCells, splitInstances } from './world.js';
import { buildEnv, updateEnv, ENV, clockText, setWeather } from './env.js';
import { makeHuman, bakeHuman, animate, SKINS, HAIRS, BEARDS, BUILDS, OUTFITS, SHOES, HAIRCOL, HAIRCOL_NAMES, HATS, DEFAULT_LOOK } from './human.js';
import { spawnCar, driveCar, placeCar, CARS, engineAudio, attachHeadlight, updateHeadlight } from './vehicle.js';
import { spawnPeds, updatePeds, spawnTraffic, updateTraffic, PEDS, TRAFFIC } from './npc.js';
import { S, FACTIONS, RANKS, SKILLS, save, load, wipe, apply, say, next, dialogOpen, pickChoice, skillUp } from './game.js';
import { MISSIONS, PL, initPlaces, currentStep } from './mission.js';
import { buildInteriors, updateInteriors } from './interiors.js';
import { Q } from './core.js';
import { initSide, sideTick, sideStart, questStatus, SQ } from './sidequest.js';
import { spawnFactionPeds, updateBarks } from './barks.js';
import { QUESTS } from './content.js';
import { initWanted, updateWanted, addWanted, clearWanted, WANTED } from './wanted.js';
import { initWeapons, weapState, curWeapon, selectWeapon, cycleWeapon, reload, fire, weaponTick, updateHostiles, renderWeapon, attachWeaponMesh, HOSTILES, WORDER } from './weapons.js';
import { eqState, applyToLook, dressHuman, protection, discretion, enduranceSave, hasJammer, hasTorch, updateTorch } from './equipment.js';
import { initPhone, phoneTick, togglePhone, openPhone, closePhone, PHONE, flag, phoneState } from './phone.js';
import { CHARS, charOf, perk } from './chars.js';
import { initCity, cityTick, DEALERS, GIVERS } from './city.js';
import { PAD, pollPad } from './gamepad.js';
import { initCareer, careerTick, careerState, SITES, MILESTONES, repairCost } from './career.js';
import { initEvents, eventTick, eventText, EVENTS } from './events.js';
import { initAlerts, alertsTick, alertBanner, shotAt, ALERTS } from './alerts.js';
import { initGangs, gangTick, RUELLES, GANGS, GIDS, myGang, gangCol, ownerName, turfText, ruIncome, nearRu, __gang } from './gangs.js';
import { sideActive } from './sidequest.js';
import { MODELS, carLOD } from './vehicle.js';
import { buildRouteGraph, routeTick, drawRoute, ROUTE } from './route.js';
import { buildUrban, updateUrban } from './urban.js';
import { districtAt } from './lausanne.js';
import { initTransit, transitTick, transitPrompts, RIDE, TRANSIT } from './transit.js';
import { initPeople, peopleTick } from './people.js';
import { initStory, storyTick, storyBusy, abandonStory, storyProgress } from './story.js';
import { radioToggle, radioNext, radioTick, radioEnterCar, ambienceTick, RADIO } from './audio.js';
import { initEmpire, empireTick, empirePanel, empireBusted, launchAssault, EMPIRE } from './empire.js';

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
    initPlaces(W.meta);
    spawnPeds(Q().npc); spawnTraffic(Q().traffic); spawnFactionPeds();
    initSide(API); initWanted(API); initWeapons(API); initPhone(API); initCity(API); initGangs(API); initCareer(API); initEvents(API); initPeople(API); initStory(API); initAlerts(API); window.__INT = buildInteriors(API);
    prog(1);
    $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 600);
    showTitle();
    requestAnimationFrame(frame);
  } catch (e) {
    loadTxt.textContent = 'Erreur de chargement : ' + e.message; console.error(e);
  }
}

// ---------------------------------------------------------------- API partagée par les systèmes (quêtes, recherche, armes, téléphone)
const MAP_LAYERS = [], BUSTED_HOOKS = [];
let empireOn = false;
const API = {
  mapLayer: f => MAP_LAYERS.push(f), alert: (t, sub, k, d) => alertBanner(t, sub, k, d), shotAt: (x, z) => shotAt(x, z), night: () => WORLD.night.value,
  aimSpread: () => 1 - .65 * Math.min(1, aimSteady / .9),
  onHit: (head, kill) => { aimSteady *= .4; buzz(head ? 30 : 12); const c = $('cross'); c.classList.remove('hit', 'head'); void c.offsetWidth; c.classList.add(head ? 'head' : 'hit'); if (head) toast(kill ? 'Tir à la tête · neutralisé' : 'Tir à la tête'); },
  coverMul: (hx, hz) => coverAt(hx, hz), onRuelle: r => { if (empireOn) EMPIRE.influence(districtAt(r.x, r.z).code, 10); }, onBusted: f => BUSTED_HOOKS.push(f),
  pl, places: {}, toast, prompt, hint, dialogOpen, snapToWalk, snapToCarRoad, clock: () => clockText(),
  setMarker: (x, z, c) => setMarker(x, z, c), marker: () => marker && marker.userData,
  setObjective: (t, label) => { objective = t || 'Explore Loz’Angeles'; $('obj').querySelector('small').textContent = label || 'Objectif'; renderObjective(); },
  timer: v => { $('timer').classList.toggle('hidden', v === null); if (v !== null) $('timer').textContent = Math.max(0, Math.ceil(v)) + ' s'; },
  get mapCanvas() { return MAPC; }, get MS() { return MS; }, MAPO: () => MAPO, yaw: () => yaw,
  rebuildPlayer, deliverCar, hurt, busted: why => busted(why),
  edgeAct: () => edge.act, hasPrompt: () => !!promptFn, onRide: on => { if (pl.hm) pl.hm.g.visible = !on; if (on) { $('prompt').classList.add('hidden'); promptFn = null; } },
  protection: () => 1 - (1 - protection()) * perk('tough'), stealth: () => discretion(), loseRate: () => (1 + discretion() * .12) * (hasJammer() ? 1.6 : 1) * perk('heat'),
  dmgMul: () => perk('dmg'), say, openDealer: id => { openPhone('dealer', id); }, busy: () => sideActive() || !!phoneState().contract || storyBusy(),
  onPhoneClose: () => { if (pl.act === 'phone') pl.act = 0; },
  step: () => currentStep(), setYaw: v => { yaw = v; }, inside: () => !!W.inside, objective: () => objective, district: () => districtName(),
  // taxi : déplacement à pied jusqu'au point (hors voiture), caméra tournée vers la destination
  teleport: (x, z) => { if (W.inside) return; if (pl.car) exitCar(); const q = snapToWalk(x, z); pl.x = q.x; pl.z = q.z; pl.y = groundAt(q.x, q.z, q.y + .5); pl.vy = 0; if (pl.hm) pl.hm.g.position.set(pl.x, pl.y, pl.z); save(pl); },
  // photo : rendu immédiat puis capture du canvas (sans preserveDrawingBuffer)
  snapshot: () => { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', .82); },
};
// apparence du joueur : look de l'éditeur + équipement porté + arme en main
function rebuildPlayer() {
  const old = pl.hm; pl.hm = makeHuman(applyToLook(S.look)); dressHuman(pl.hm); attachWeaponMesh(pl.hm, weapState().cur);
  if (old) { pl.hm.g.position.copy(old.g.position); pl.hm.g.rotation.copy(old.g.rotation); scene.remove(old.g); }
  scene.add(pl.hm.g);
}
let garageCar = null;
function deliverCar(kind, dealerId) {
  if (garageCar && garageCar !== pl.car && CARS.includes(garageCar)) { scene.remove(garageCar.g); CARS.splice(CARS.indexOf(garageCar), 1); }
  const D = dealerId && DEALERS.find(d => d.id === dealerId), q = D ? D.spawn : snapToCarRoad(pl.x + 5, pl.z + 5);
  const col = phoneState().paint[kind] ?? MODELS[kind].col ?? (kind === 'valmont' ? 0x0b0c0f : 0x3a3f48);
  garageCar = spawnCar(kind, q.x, q.z, q.h, { color: col, owner: 'player' }); attachHeadlight(garageCar);
  toast('Véhicule livré à proximité'); setMarker(q.x, q.z, 0x5bb8dc);
}
function hurt(d) { S.hp = Math.max(0, S.hp - d * (1 - API.protection())); shake = .25; buzz(40); $('hurt').classList.add('on'); setTimeout(() => $('hurt').classList.remove('on'), 160); if (S.hp <= 0) busted('ko'); }
// why = 'arrest' (interpellation par une patrouille) ou 'ko' (santé à zéro → hôpital)
function busted(why) {
  if (S.state !== 'play') return;
  if (pl.car) exitCar();
  const arrested = why === 'arrest' && WANTED.level > 0, fine = arrested ? Math.max(200, Math.round(S.money * .1)) : 500;
  addMoneyLocal(-Math.min(S.money, fine), arrested ? 'Amende de la Garde Lémanique' : 'Soins à l’hôpital');
  clearWanted(); S.hp = 100; if (empireOn) empireBusted(); for (const f of BUSTED_HOOKS) try { f(why); } catch (e) { console.warn(e); }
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
  ['Coiffure', 'hair', HAIRS.length, i => HAIRS[i]], ['Couleur', 'hairCol', HAIRCOL.length, i => HAIRCOL_NAMES[i]],
  ['Barbe', 'beard', BEARDS.length, i => BEARDS[i]], ['Morphologie', 'build', BUILDS.length, i => BUILDS[i]],
  ['Tenue', 'outfit', OUTFITS.length, i => OUTFITS[i].name], ['Chaussures', 'shoes', SHOES.length, i => ['Noires', 'Cuir brun', 'Blanches'][i]],
  ['Couvre-chef', 'hat', HATS.length, i => HATS[i]], ['Lunettes', 'glasses', 2, i => ['Non', 'Oui'][i]],
  ['Montre', 'watch', 2, i => i ? 'Oui' : 'Non'], ['Chaîne', 'chain', 2, i => i ? 'Oui' : 'Non'],
];
let preview = null;
function refreshPreview() {
  if (preview) scene.remove(preview.g);
  preview = makeHuman(S.look); scene.add(preview.g);
  const p = PL.riponne; const y = groundAt(p.x, p.z);
  preview.g.position.set(p.x, y, p.z); preview.g.rotation.y = Math.PI * .1;
}
function charInfo() { const c = charOf(); $('ed-char').innerHTML = `<b>${c.name}</b>, ${c.age} ans · ${c.origin} · <i>${c.tag}</i><p>${c.bio}</p><em>${c.perk}</em><small>Véhicule signature : ${MODELS[c.sig].name} (300 km/h) · Bande : ${GANGS[myGang()].name}</small>`; }
function openEditor() {
  S.state = 'editor'; S.ch = S.ch || CHARS[0].id; S.look = { ...DEFAULT_LOOK, ...charOf().look };
  const box = $('ed-rows'); box.innerHTML = '';
  { const row = document.createElement('div'); row.className = 'edrow edchar'; row.innerHTML = '<span class="edl">Personnage</span>';
    const a = document.createElement('button'), span = document.createElement('span'), b = document.createElement('button');
    a.textContent = '‹'; b.textContent = '›'; a.type = b.type = 'button'; span.className = 'edv'; span.textContent = charOf().name;
    const setC = d => { const i = (CHARS.findIndex(c => c.id === S.ch) + d + CHARS.length) % CHARS.length; S.ch = CHARS[i].id; Object.assign(S.look, CHARS[i].look); span.textContent = CHARS[i].name; charInfo(); openEditorRows(); refreshPreview(); };
    a.onclick = () => setC(-1); b.onclick = () => setC(1); row.append(a, span, b); box.appendChild(row); }
  const info = document.createElement('div'); info.id = 'ed-char'; box.appendChild(info); charInfo();
  const rows = document.createElement('div'); rows.id = 'ed-look'; box.appendChild(rows);
  openEditorRows();
  $('editor').classList.remove('hidden'); refreshPreview();
}
function openEditorRows() {
  const box = $('ed-look'); box.innerHTML = '';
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
}
$('btn-edgo').onclick = () => { $('editor').classList.add('hidden'); if (preview) { scene.remove(preview.g); preview = null; } S.mission = { id: 'c1m1', step: 0, done: [] }; S.money = 1500; S.rank = 0; for (const k in S.rep) S.rep[k] = 0; for (const k in S.skills) S.skills[k] = 0; S.pos = null; S.carDamage = 0; S.ledger = []; S.side = { active: null, step: null, bonus: 0, done: [] }; S.eq = S.weap = S.phone = null; S.ru = S.gr = S.career = null; S.x = {}; startGame(false); };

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
  if (!cont) setTimeout(() => { const v = charOf().sig; const q = snapToCarRoad(pl.x + 8, pl.z - 8); const c = spawnCar(v, q.x, q.z, q.h, { owner: 'player' }); attachHeadlight(c); toast('Ton véhicule signature t’attend : ' + MODELS[v].name); }, 6000);
  save(pl);
}

// ---------------------------------------------------------------- MissionEngine : exécution
function beacon(color) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  m.position.y = 30; g.add(m);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .7, depthWrite: false }));
  ring.position.y = .15; g.add(ring); g.userData.keepFar = true; scene.add(g); return g;
}
function setMarker(x, z, color = 0xd9b46a) { if (marker) scene.remove(marker); marker = null; if (x === undefined) return; marker = beacon(color); const y = groundAt(x, z); marker.position.set(x, y, z); const r = marker.children[1]; r.geometry.dispose(); r.geometry = groundRing(2.4, 3, x, y, z, 32); r.position.y = 0; r.material.side = THREE.DoubleSide; marker.userData = { x, z }; }
const CONTACTS = {
  aurelio: { at: 'riponne', name: 'Aurelio Varenne', look: { skin: 2, hair: 1, hairCol: 0, beard: 1, build: 1, outfit: 0, shoes: 0, watch: true, chain: false } },
  orsini: { at: 'stf', name: 'Madame Orsini', look: { skin: 0, hair: 2, hairCol: 3, beard: 0, build: 0, outfit: 3, shoes: 2, watch: true, chain: true } },
  notaire: { at: 'cath', name: 'Le Notaire', look: { skin: 1, hair: 3, hairCol: 4, beard: 2, build: 2, outfit: 1, shoes: 1, watch: true, chain: false } },
};
function spawnContact(id) {
  if (contacts[id]) return contacts[id];
  const c = CONTACTS[id], q = snapToWalk(PL[c.at].x, PL[c.at].z), hm = bakeHuman(makeHuman(c.look));
  hm.g.position.set(q.x, groundAt(q.x, q.z, q.y + .5), q.z); scene.add(hm.g);
  return contacts[id] = { hm, x: q.x, z: q.z, name: c.name };
}
function ctx() { return { advance, toast, finish: () => { setMarker(); objective = 'Chapitre 2 disponible : rejoins Aurelio Varenne à la Riponne (colonne dorée sur la carte)'; S.mission.id = null; save(pl, pl.car); renderObjective(); } }; }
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
  // V11 : quartiers de la bible de Lausanne, calés sur les vraies rues ; repli sur le lieu le plus proche
  const dd = districtAt(pl.x, pl.z); if (dd.code) return dd.name;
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
// V12 : carte rectangulaire calée sur l'emprise des données (MAPO = décalage en pixels du point x = 0, z = 0)
const MAPC = document.createElement('canvas'), MAPO = { x: 650, z: 650 }; MAPC.width = MAPC.height = 1300;
// V14 : échelle de la carte adaptée à l'emprise (plafond d'environ 10 millions de pixels pour les téléphones)
let MS = 1.6;
function drawMapBase() {
  MS = Math.min(1.6, Math.sqrt(1e7 / ((W.x1 - W.x0) * (W.z1 - W.z0))));
  MAPC.width = Math.ceil((W.x1 - W.x0) * MS); MAPC.height = Math.ceil((W.z1 - W.z0) * MS); MAPO.x = -W.x0 * MS; MAPO.z = -W.z0 * MS;
  const CW = MAPC.width, CH = MAPC.height, c = MAPC.getContext('2d'), ox = MAPO.x, oz = MAPO.z, X = x => ox + x * MS, Y = z => oz + z * MS;
  // relief ombré (lumière du nord-ouest) teinté selon l'altitude
  const im = c.createImageData(CW, CH), D = im.data, st = 2;
  let hmin = 1e9, hmax = -1e9; for (let z = W.z0; z <= W.z1; z += 20) for (let x = W.x0; x <= W.x1; x += 20) { const h = terrainH(x, z); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
  for (let v = 0; v < CH; v += st) for (let u = 0; u < CW; u += st) {
    const x = (u - ox) / MS, z = (v - oz) / MS, h = terrainH(x, z), hx = terrainH(x + 2, z) - h, hz = terrainH(x, z + 2) - h;
    const sh = Math.max(0, Math.min(1, .62 + (-hx - hz) * .22)), e = (h - hmin) / (hmax - hmin || 1);
    const ny = 1 / Math.sqrt(1 + (hx / 2) ** 2 + (hz / 2) ** 2), grass = ny < .86 ? 1 : 0; // mêmes talus en herbe que le terrain 3D
    const L = .55 + sh * .7, lake = h < W.lakeY - 1;
    const r = lake ? 18 : (grass ? 26 : 14 + e * 16) * L, g = lake ? 52 : (grass ? 52 : 22 + e * 18) * L, bl = lake ? 82 : (grass ? 26 : 24 + e * 10) * L;
    for (let dv = 0; dv < st; dv++) for (let du = 0; du < st; du++) { if (v + dv >= CH || u + du >= CW) continue; const k = ((v + dv) * CW + u + du) * 4; D[k] = r; D[k + 1] = g; D[k + 2] = bl; D[k + 3] = 255; }
  }
  c.putImageData(im, 0, 0);
  // courbes de niveau tous les 10 m (légères)
  // bâtiments réels : toits vus du ciel (tuiles rouges, ardoise, toits plats), ombrés selon leur pente
  try {
    const { n, P, F, B, ox, oz } = W.bldD;
    c.fillStyle = 'rgba(0,0,0,.45)';
    const tris = [];
    for (let t = 0; t < n; t += 3) {
      if ((F[t] >> 2) & 1) continue;
      const ax = P[t * 3] / 20 + ox, ay = P[t * 3 + 1] / 20, az = P[t * 3 + 2] / 20 + oz, bx = P[t * 3 + 3] / 20 + ox, by = P[t * 3 + 4] / 20, bz = P[t * 3 + 5] / 20 + oz, cx = P[t * 3 + 6] / 20 + ox, cy = P[t * 3 + 7] / 20, cz = P[t * 3 + 8] / 20 + oz;
      if (!inBounds(ax, az, 10)) continue;
      const ux = cx - bx, uy = cy - by, uz = cz - bz, wx = ax - bx, wy = ay - by, wz = az - bz;
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (Math.abs(ny) < .25) continue; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      tris.push([ax, az, bx, bz, cx, cz, nx, ny, nz, Math.abs(ny) > .96 ? 0 : hash(B[t] + .37) < .68 ? 1 : 2]);
    }
    // ombre portée décalée puis toits
    c.beginPath(); for (const T of tris) { c.moveTo(X(T[0]) + 2, Y(T[1]) + 2); c.lineTo(X(T[2]) + 2, Y(T[3]) + 2); c.lineTo(X(T[4]) + 2, Y(T[5]) + 2); } c.fill();
    const BASE = [[58, 66, 72], [150, 70, 52], [70, 76, 86]];
    for (const T of tris) {
      const lit = Math.max(.55, Math.min(1.25, .9 + (-T[6] - T[8]) * .55)), b = BASE[T[9]];
      c.fillStyle = `rgb(${b[0] * lit | 0},${b[1] * lit | 0},${b[2] * lit | 0})`;
      c.beginPath(); c.moveTo(X(T[0]), Y(T[1])); c.lineTo(X(T[2]), Y(T[3])); c.lineTo(X(T[4]), Y(T[5])); c.closePath(); c.fill(); c.strokeStyle = c.fillStyle; c.lineWidth = .6; c.stroke();
    }
  } catch (e) { c.fillStyle = '#2a333a'; for (const f of W.foot) { c.beginPath(); f.p.forEach(([x, z], i) => i ? c.lineTo(X(x), Y(z)) : c.moveTo(X(x), Y(z))); c.fill(); } }
  // arbres (couronnes vues du ciel)
  for (const t of W.trees || []) { const r = 2.6 * t.s * MS; c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(X(t.x) + 1.5, Y(t.z) + 1.5, r, 0, 7); c.fill(); c.fillStyle = '#2f5a2a'; c.beginPath(); c.arc(X(t.x), Y(t.z), r, 0, 7); c.fill(); c.fillStyle = '#4f7f3c'; c.beginPath(); c.arc(X(t.x) - r * .3, Y(t.z) - r * .3, r * .5, 0, 7); c.fill(); }
  // routes : bordure sombre puis chaussée ; chemins piétons en pointillés
  c.lineCap = c.lineJoin = 'round';
  const path = r => { c.beginPath(); r.p.forEach(([x, z], i) => i ? c.lineTo(X(x), Y(z)) : c.moveTo(X(x), Y(z))); };
  for (const r of W.roads) if (!r.car) { path(r); c.setLineDash([3, 3]); c.strokeStyle = 'rgba(190,200,205,.55)'; c.lineWidth = Math.max(1.1, r.w * MS * .4); c.stroke(); }
  c.setLineDash([]);
  for (const r of W.roads) if (r.car) { path(r); c.strokeStyle = '#0a0d10'; c.lineWidth = Math.max(2.5, r.w * MS * .8) + 2.5; c.stroke(); }
  for (const r of W.roads) if (r.car) { path(r); c.strokeStyle = r.w >= 9 ? '#f1e3c2' : '#d2c6ad'; c.lineWidth = Math.max(2.5, r.w * MS * .8); c.stroke(); }
  for (const b of W.bridges) { c.strokeStyle = '#9fe3ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(b.A[0]), Y(b.A[1])); c.lineTo(X(b.B[0]), Y(b.B[1])); c.stroke(); }
  // V14 : hors des zones jouables, voile sombre ; contour des zones en pointillés dorés
  c.save(); c.beginPath(); c.rect(0, 0, CW, CH); for (const b of W.pboxes) c.rect(X(b[0] - 40), Y(b[2] - 40), (b[1] - b[0] + 80) * MS, (b[3] - b[2] + 80) * MS); c.fillStyle = 'rgba(5,8,12,.55)'; c.fill('evenodd'); c.restore();
  c.strokeStyle = 'rgba(217,180,106,.6)'; c.lineWidth = 2; c.setLineDash([10, 6]); for (const b of W.pboxes) c.strokeRect(X(b[0] - 40), Y(b[2] - 40), (b[1] - b[0] + 80) * MS, (b[3] - b[2] + 80) * MS); c.setLineDash([]);
  // noms de rues (une fois par nom, le long du plus long tronçon)
  const best = {}; for (const r of W.roads) { if (!r.n || !r.car && !/Escalier|Place/.test(r.n)) continue; let L = 0; for (let i = 1; i < r.p.length; i++) L += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]); if (L > 45 && (!best[r.n] || L > best[r.n].L)) best[r.n] = { r, L }; }
  STREETS.length = 0;
  for (const k in best) { const { r } = best[k], m = r.p.length >> 1, a = r.p[Math.max(0, m - 1)], b = r.p[Math.min(r.p.length - 1, m + 1)]; let ang = Math.atan2(b[1] - a[1], b[0] - a[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI; STREETS.push({ n: k, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, ang }); }
}
const STREETS = [];
function drawMini() {
  const cv = $('mini'), c = cv.getContext('2d'), s = cv.width, R = s / 2;
  c.save(); c.clearRect(0, 0, s, s); c.beginPath(); c.arc(R, R, R - 2, 0, 7); c.clip();
  c.translate(R, R); c.rotate(-(pl.car ? camYaw() : yaw) + Math.PI); const k = s / 300 * 1.1 * 1.6 / MS;
  c.scale(k, k); c.drawImage(MAPC, -MAPO.x - pl.x * MS, -MAPO.z - pl.z * MS);
  const dot = (x, z, col, r) => { c.fillStyle = col; c.beginPath(); c.arc((x - pl.x) * MS, (z - pl.z) * MS, r, 0, 7); c.fill(); };
  drawRoute(c, (x, z) => [(x - pl.x) * MS, (z - pl.z) * MS], 5);
  for (const t of TRAFFIC) dot(t.x, t.z, '#7a8a96', 2.2);
  if (chaser) dot(chaser.x, chaser.z, '#5bb8dc', 4);
  if (WANTED.level) { c.strokeStyle = WANTED.out ? '#3a6aff88' : '#ff304088'; c.lineWidth = 2.5 / k * 1.6; c.setLineDash([6, 5]); c.beginPath(); c.arc((WANTED.sx - pl.x) * MS, (WANTED.sz - pl.z) * MS, WANTED.sr * MS, 0, 7); c.stroke(); c.setLineDash([]); }
  for (const c of WANTED.cars) dot(c.x, c.z, T % .5 < .25 ? '#3a6aff' : '#ff3040', 4.5);
  for (const b of WANTED.blocks) dot(b.x, b.z, '#ff3040', 6);
  if (WANTED.heli) dot(WANTED.heli.x, WANTED.heli.z, '#ffffff', 5);
  for (const h of HOSTILES) if (!h.dead) dot(h.x, h.z, '#ff5a5a', 3.5);
  for (const d of DEALERS) if (d.x !== undefined) dot(d.x, d.z, '#ff9a5a', 4.5);
  for (const g of GIVERS) dot(g.x, g.z, '#e9b44c', 4);
  for (const r of RUELLES) { c.strokeStyle = '#000'; c.lineWidth = 1; dot(r.x, r.z, gangCol(S.ru?.[r.id]), 4); }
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
  if (pl.car) $('dmg').style.width = (100 - pl.car.damage) + '%';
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
  if (dialogOpen()) { if (k === 'enter' || k === ' ' || k === 'e') { next(); e.preventDefault(); } if (k >= '1' && k <= '9') pickChoice(+k - 1); return; }
  if (S.state === 'pause') { if (k === 'escape' || k === 'p') closePause(); return; }
  if (S.state === 'map') { if (k === 'm' || k === 'escape') toggleMap(); return; }
  if (k === 'f') edge.car = true; if (k === 'e') edge.act = true; if (e.code === 'Space') { edge.jump = true; e.preventDefault(); }
  if (k === 'r') reload(); if (k === 'x') cycleWeapon(1); if (k >= '1' && k <= '5') { const id = WORDER[+k - 1]; if (weapState().owned.includes(id)) selectWeapon(id); }
  if (k === 'g') { if (hasTorch()) { eqState().torch = !eqState().torch; toast('Lampe ' + (eqState().torch ? 'allumée' : 'éteinte')); } else toast('Pas de lampe · Téléphone > Équipement'); }
  if (k === 't') { ENV.hour = (ENV.hour + 2) % 24; toast('Heure : ' + clockText()); }
  if (k === 'n' && pl.car) radioNext();
  if (k === 'c') pl.crouch = !pl.crouch; if (k === 'v') toggleCam(); if (k === 'm') toggleMap(); if (k === 'l' && pl.car) pl.car.lights = !pl.car.lights;
  if (k === 'p' || k === 'escape') openPause();
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) setRun(!runToggle);
});
addEventListener('keyup', e => { keys[e.code] = false; });
// changement d'application ou d'onglet : on relâche toutes les commandes, on sauvegarde et on met en pause (repris de l'épisode 01 ChatGPT)
function releaseAll() { for (const k in keys) keys[k] = false; for (const k in edge) edge[k] = false; firing = aiming = false; for (const k in TB) TB[k] = false; JOY.id = LOOK.id = null; JOY.x = JOY.y = 0; const j = $('joy'); if (j) j.style.display = 'none'; }
addEventListener('blur', () => releaseAll());
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseAll(); if (S.state === 'play') { save(pl, pl.car); if (!PHONE.open && !dialogOpen()) openPause(); } } });
let firing = false, aiming = false, fireEdge = false;
// V18 : visée stable (dispersion réduite) et couverture (mur, voiture entre toi et le tireur)
let aimSteady = 0, prevYaw = 0, coverNow = 0;
function coverAt(hx, hz) {
  if (pl.car) return 1;
  const dx = hx - pl.x, dz = hz - pl.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, y = pl.y + (pl.crouch ? .7 : 1.25);
  for (const t of [.7, 1.2, 1.8]) { const x = pl.x + ux * t, z = pl.z + uz * t; if (solidAt(x, z, y)) return pl.crouch ? .12 : .4; for (const c of CARS) if (c !== pl.car && Math.hypot(c.x - x, c.z - z) < 1.6 && y < c.y + 1.4) return pl.crouch ? .15 : .55; }
  return pl.crouch ? .75 : 1;
}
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
// V19 : réglages tactiles (sensibilité du regard, taille des boutons, vibrations, axe vertical) gardés dans le navigateur
const OPT = { sens: 1, size: 1, vib: true, inv: false };
try { Object.assign(OPT, JSON.parse(localStorage.getItem('loza-touch') || '{}')); } catch (e) {}
function saveOpt() { try { localStorage.setItem('loza-touch', JSON.stringify(OPT)); } catch (e) {} applyOpt(); }
function applyOpt() {
  document.documentElement.style.setProperty('--tbs', OPT.size);
  const f = v => v.toFixed(2).replace(/0$/, '').replace('.', ',');
  if ($('opt-sens')) $('opt-sens').textContent = 'Sensibilité : ' + f(OPT.sens) + '×';
  if ($('opt-size')) $('opt-size').textContent = 'Boutons : ' + (OPT.size < 1 ? 'petits' : OPT.size > 1 ? 'grands' : 'normaux');
  if ($('opt-vib')) $('opt-vib').textContent = 'Vibrations : ' + (OPT.vib ? 'oui' : 'non');
  if ($('opt-inv')) $('opt-inv').textContent = 'Axe vertical : ' + (OPT.inv ? 'inversé' : 'normal');
}
function buzz(ms) { if (OPT.vib && TOUCH && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }
const tl = $('touch');
tl.addEventListener('pointerdown', e => {
  if (e.target.closest('.tbtn')) return;
  if (e.clientX < innerWidth * .45 && JOY.id === null) { JOY.id = e.pointerId; JOY.ox = e.clientX; JOY.oy = e.clientY; const j = $('joy'); j.style.display = 'block'; j.style.left = (e.clientX - 55) + 'px'; j.style.top = (e.clientY - 55) + 'px'; }
  else if (LOOK.id === null) { LOOK.id = e.pointerId; LOOK.lx = e.clientX; LOOK.ly = e.clientY; }
});
tl.addEventListener('pointermove', e => {
  if (e.pointerId === JOY.id) { const dx = e.clientX - JOY.ox, dy = e.clientY - JOY.oy, l = Math.hypot(dx, dy), m = Math.min(1, l / 50); JOY.x = l ? dx / l * m : 0; JOY.y = l ? -dy / l * m : 0; $('joy').firstElementChild.style.transform = `translate(${JOY.x * 32}px,${-JOY.y * 32}px)`; }
  else if (e.pointerId === LOOK.id) { yaw -= (e.clientX - LOOK.lx) * .006 * OPT.sens; pitch = clamp(pitch - (e.clientY - LOOK.ly) * .005 * OPT.sens * (OPT.inv ? -1 : 1), -1.1, .7); LOOK.lx = e.clientX; LOOK.ly = e.clientY; carLook = 0; }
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
    if (k === 'radio') { radioNext(); return; }
    if (k === 'lights') { if (pl.car) pl.car.lights = !pl.car.lights; return; }
    if (k === 'phone') { if (S.state === 'play' && !dialogOpen()) { togglePhone(); if (PHONE.open) pl.act = 'phone'; } return; }
    if (k === 'weap') { cycleWeapon(1); return; }
    if (k === 'fire') fireEdge = true;
    TB[k] = true; b.classList.add('on'); if (k in edgeMap) edge[edgeMap[k]] = true;
  });
  const up = () => { TB[k] = false; if (k !== 'run' && k !== 'crouch') b.classList.remove('on'); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
});
const edgeMap = { car: 'car', act: 'act', jump: 'jump' };
$('dialog').addEventListener('pointerdown', e => { if (!e.target.closest('.dch')) next(); });
$('btn-phone').onclick = () => { if (S.state === 'play' && !dialogOpen()) { togglePhone(); if (PHONE.open) pl.act = 'phone'; } };
$('btn-cam').onclick = () => toggleCam(); $('btn-map').onclick = () => toggleMap(); $('btn-menu').onclick = () => openPause();
function toggleCam() { if (pl.car) carCamInside = !carCamInside; else fp = !fp; }

// ---------------------------------------------------------------- pause / tableau de l'empire / carte
function openPause() {
  if (S.state !== 'play') return; S.state = 'pause'; document.exitPointerLock?.();
  $('pause').classList.remove('hidden');
  $('emp-rank').textContent = charOf().name + ' · ' + RANKS[S.rank] + ' (' + (S.rank + 1) + '/10)';
  $('emp-money').textContent = 'CHF ' + S.money.toLocaleString('fr-CH');
  $('emp-fac').innerHTML = Object.entries(FACTIONS).map(([k, f]) => `<div class="fac"><i style="background:${f.col}"></i><b>${f.name}</b><span>${f.desc} · chef : ${f.chef} · territoire : ${f.turf}</span><em class="${S.rep[k] < 0 ? 'neg' : ''}">${S.rep[k] > 0 ? '+' : ''}${S.rep[k]}</em></div>`).join('') +
    `<h4 class="emp-sub">Bandes de rue · ruelles tenues ${RUELLES.filter(r => S.ru?.[r.id] === 'me').length}/${RUELLES.length} (+${ruIncome().toLocaleString('fr-CH')} CHF/min)</h4>` +
    GIDS.map(g => { const G = GANGS[g], n = RUELLES.filter(r => S.ru?.[r.id] === g).length; return `<div class="fac"><i style="background:${G.col}"></i><b>${G.name}${g === myGang() ? ' (ta bande)' : ''}</b><span>${G.orig} · chef : ${G.boss} · ${n} ruelle${n > 1 ? 's' : ''}${G.ally ? ' · allié : ' + GANGS[G.ally].name : ''}</span><em class="${(S.gr?.[g] ?? 30) < 10 ? 'neg' : ''}">${Math.round(S.gr?.[g] ?? 30)}</em></div>`; }).join('');
  $('emp-skills').innerHTML = Object.entries(SKILLS).map(([k, n]) => `<div class="sk"><span>${n}</span><div class="bar"><i style="width:${S.skills[k] * 10}%"></i></div><b>${S.skills[k]}</b></div>`).join('');
  $('emp-ledger').innerHTML = S.ledger.length ? S.ledger.slice(-6).reverse().map(l => `<div>${l.v > 0 ? '+' : ''}${l.v.toLocaleString('fr-CH')} CHF · ${l.why}</div>`).join('') : '<div>Aucune opération pour l’instant.</div>';
  $('emp-side').innerHTML = Object.values(QUESTS).map(q => `<div class="sq"><b>${q.title}</b><span>${questStatus(q)}</span></div>`).join('');
  { const C = careerState(), car = pl.car, rc = repairCost(car);
    $('emp-career').innerHTML = `<div class="sq"><b>Distance</b><span>${(C.dist / 1000).toFixed(2)} km dont ${(C.driven / 1000).toFixed(2)} km au volant · réparations : ${C.repairs}</span></div>` +
      MILESTONES.map(m => `<div class="sq"><b>${m.name}</b><span>${C.ms.includes(m.id) ? 'Accompli' : 'En cours'} · +${m.reward} CHF</span></div>`).join('');
    $('emp-explore').innerHTML = `<div class="sq"><b>${C.found.length} / ${SITES.length} lieux découverts</b><span>+100 CHF par lieu</span></div>` + SITES.map(st => `<div class="sq"><b>${C.found.includes(st.id) ? st.name : '???'}</b><span>${C.found.includes(st.id) ? st.desc : 'Lieu à découvrir'}</span></div>`).join('');
    $('btn-repair').disabled = !car || car.damage < 1 || S.money < rc;
    $('btn-repair').textContent = car ? (car.damage < 1 ? 'Véhicule intact' : 'Réparer · CHF ' + rc) : 'Réparation (en véhicule)'; }
  { const sp = storyProgress(); $('emp-story').innerHTML = `<div class="sq"><b>${sp.done} / ${sp.total} missions d’histoire accomplies</b><span>Campagne : ${sp.main} / 8 · braquages : ${sp.heists} / 3 · colonnes or, bleues et rouges sur la carte</span></div>`; }
  if (empireOn) $('emp-biz').innerHTML = empirePanel();
  $('emp-mission').textContent = S.mission.id ? MISSIONS[S.mission.id].chapter + ' · ' + MISSIONS[S.mission.id].title : 'Chapitre 1 terminé';
}
function closePause() { $('pause').classList.add('hidden'); S.state = 'play'; }
$('btn-resume').onclick = closePause;
$('opt-sens').onclick = () => { const v = [.5, .75, 1, 1.25, 1.5, 2]; OPT.sens = v[(v.indexOf(OPT.sens) + 1) % v.length] ?? 1; saveOpt(); };
$('opt-size').onclick = () => { const v = [.85, 1, 1.2]; OPT.size = v[(v.indexOf(OPT.size) + 1) % v.length] ?? 1; saveOpt(); };
$('opt-vib').onclick = () => { OPT.vib = !OPT.vib; saveOpt(); buzz(30); };
$('opt-inv').onclick = () => { OPT.inv = !OPT.inv; saveOpt(); };
applyOpt();
$('emp-biz').addEventListener('click', e => { const b = e.target.closest('[data-assault]'); if (b && launchAssault(+b.dataset.assault)) closePause(); });
$('btn-save').onclick = () => { toast(save(pl, pl.car) ? 'Partie sauvegardée' : 'Sauvegarde impossible', false); };
$('btn-wipe').onclick = () => { if (confirm('Effacer définitivement la sauvegarde locale ?')) { wipe(); location.reload(); } };
$('btn-repair').onclick = () => { const c = pl.car, pr = repairCost(c); if (!c || c.damage < 1 || S.money < pr) return; addMoneyLocal(-pr, 'Réparation véhicule'); c.damage = 0;
  const g = c.shell.geometry; if (g.userData.orig) { g.attributes.position.array.set(g.userData.orig); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
  careerState().repairs++; save(pl, c); closePause(); toast('Véhicule réparé'); };
$('btn-export').onclick = () => { if (!save(pl, pl.car)) return toast('Sauvegarde impossible', true); const data = load(); if (!data) return;
  const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = u; a.download = 'lozangeles-sauvegarde.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); toast('Sauvegarde exportée'); };
$('btn-import').onclick = () => $('file-import').click();
$('file-import').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!d || d.v !== 1) throw 0; localStorage.setItem('loza-save-v1', JSON.stringify(d)); toast('Sauvegarde importée · rechargement'); setTimeout(() => location.reload(), 900); } catch (er) { toast('Fichier de sauvegarde invalide', true); } };
$('btn-weather').onclick = () => { const w = ['clair', 'brouillard', 'pluie', 'orage', 'neige'], i = (w.indexOf(ENV.weather) + 1) % w.length; setWeather(w[i]); $('btn-weather').textContent = 'Météo : ' + ENV.names[w[i]]; };
$('btn-time').onclick = () => { ENV.hour = (Math.floor(ENV.hour / 3) * 3 + 3) % 24; $('btn-time').textContent = 'Heure : ' + clockText(); };
function toggleMap() {
  if (S.state === 'play') { S.state = 'map'; $('bigmap').classList.remove('hidden'); document.exitPointerLock?.(); BM.cx = pl.x; BM.cz = pl.z; drawBig(); }
  else if (S.state === 'map') { S.state = 'play'; $('bigmap').classList.add('hidden'); }
}
$('btn-closemap').onclick = toggleMap;
// grande carte : zoom, déplacement au doigt ou à la souris, toucher = poser un repère GPS
const BM = { z: 3, cx: 0, cz: 0, drag: null };
const mapHalf = () => Math.max(W.pbox[1] - W.pbox[0], W.pbox[3] - W.pbox[2]) / 2;
function bigSize() { const cv = $('bigc'), s = Math.max(240, Math.min(innerWidth - 24, innerHeight - 110)); if (cv.width !== s) cv.width = cv.height = s; return s; }
function drawBig() {
  const cv = $('bigc'), c = cv.getContext('2d'), s = bigSize();
  const ppm = s / (mapHalf() * 2.2) * BM.z; // pixels par mètre
  BM.cx = clamp(BM.cx, W.pbox[0] - 30, W.pbox[1] + 30); BM.cz = clamp(BM.cz, W.pbox[2] - 30, W.pbox[3] + 30);
  const P = (x, z) => [s / 2 + (x - BM.cx) * ppm, s / 2 + (z - BM.cz) * ppm];
  c.fillStyle = '#0b1014'; c.fillRect(0, 0, s, s);
  const k = ppm / MS; c.save(); c.translate(s / 2 - (MAPO.x + BM.cx * MS) * k, s / 2 - (MAPO.z + BM.cz * MS) * k); c.scale(k, k); c.drawImage(MAPC, 0, 0); c.restore();
  // noms de rues (selon le zoom)
  c.font = `600 ${Math.round(clamp(10 + BM.z * .5, 11, 15))}px Barlow Condensed, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  if (BM.z >= 4) for (const st of STREETS) { const [x, y] = P(st.x, st.z); if (x < -40 || y < -40 || x > s + 40 || y > s + 40) continue; c.save(); c.translate(x, y); c.rotate(st.ang); c.lineWidth = 3; c.strokeStyle = '#0b1014'; c.strokeText(st.n, 0, 0); c.fillStyle = '#e9dfca'; c.fillText(st.n, 0, 0); c.restore(); }
  drawRoute(c, P, Math.max(3, 1.2 * BM.z));
  // quartiers et repères
  c.font = '700 16px Barlow Condensed, sans-serif';
  for (const key in PL) { const [x, y] = P(PL[key].x, PL[key].z); c.lineWidth = 4; c.strokeStyle = '#000'; c.strokeText(PL[key].name.toUpperCase(), x, y - 14); c.fillStyle = '#ffe9b8'; c.fillText(PL[key].name.toUpperCase(), x, y - 14); c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); }
  c.font = '600 12px Barlow Condensed, sans-serif';
  for (const b of W.bridges) { const [x, y] = P((b.A[0] + b.B[0]) / 2, (b.A[1] + b.B[1]) / 2); c.lineWidth = 3; c.strokeStyle = '#000'; c.strokeText(b.name, x, y - 9); c.fillStyle = '#9fe3ff'; c.fillText(b.name, x, y - 9); }
  // V15 : lignes de trolleybus, arrêts et stations M2 ; couches ajoutées par les autres systèmes (API.mapLayer)
  for (const L of TRANSIT.lines) { c.strokeStyle = L.col; c.globalAlpha = .55; c.lineWidth = Math.max(1.5, BM.z * .7); c.beginPath(); L.P.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); c.globalAlpha = 1; }
  for (const st of TRANSIT.stops) { const [x, y] = P(st.x, st.z); c.fillStyle = '#0a4fa3'; c.fillRect(x - 3.5, y - 3.5, 7, 7); c.strokeStyle = '#fff'; c.lineWidth = 1; c.strokeRect(x - 3.5, y - 3.5, 7, 7); if (BM.z >= 4) { c.lineWidth = 3; c.strokeStyle = '#000'; c.strokeText(st.name, x, y - 8); c.fillStyle = '#bcd6ff'; c.fillText(st.name, x, y - 8); } }
  for (const m of TRANSIT.stations) { const [x, y] = P(m.x, m.z); c.fillStyle = '#d1121b'; c.fillRect(x - 6, y - 6, 12, 12); c.fillStyle = '#fff'; c.fillText('M', x, y + 4); }
  for (const f of MAP_LAYERS) try { f(c, P, BM.z); } catch (e) {}
  for (const d of DEALERS) if (d.x !== undefined) { const [x, y] = P(d.x, d.z); c.fillStyle = '#ff9a5a'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
  for (const g of GIVERS) { const [x, y] = P(g.x, g.z); c.fillStyle = '#e9b44c'; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); }
  for (const r of RUELLES) { const [x, y] = P(r.x, r.z); c.fillStyle = gangCol(S.ru?.[r.id]); c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); c.stroke(); c.lineWidth = 3; c.strokeText(r.id, x, y + 13); c.fillText(r.id, x, y + 13); }
  if (marker) { const [x, y] = P(marker.userData.x, marker.userData.z); c.fillStyle = '#ffc94a'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.arc(x, y - 16, 8, Math.PI * .8, Math.PI * 2.2); c.closePath(); c.fill(); c.stroke(); }
  // joueur (flèche orientée)
  const [px, py] = P(pl.x, pl.z), h = pl.car ? camYaw() : yaw; c.save(); c.translate(px, py); c.rotate(-h + Math.PI); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
  $('bm-info').textContent = ROUTE.pts ? 'Itinéraire : ' + (ROUTE.len >= 1000 ? (ROUTE.len / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(ROUTE.len / 10) * 10 + ' m') + (ROUTE.car ? ' en voiture' : ' à pied') : marker ? 'Repère posé' : 'Touche la carte pour poser un repère GPS';
}
{
  const cv = $('bigc');
  const toWorld = (ex, ey) => { const r = cv.getBoundingClientRect(), s = cv.width, ppm = s / (mapHalf() * 2.2) * BM.z, u = (ex - r.left) / r.width * s, v = (ey - r.top) / r.height * s; return [BM.cx + (u - s / 2) / ppm, BM.cz + (v - s / 2) / ppm]; };
  const pts = new Map();
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); BM.drag = { x: e.clientX, y: e.clientY, moved: 0, d0: pts.size === 2 ? null : undefined }; });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !BM.drag) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (BM.drag.pd) BM.z = clamp(BM.z * d / BM.drag.pd, .8, 14); BM.drag.pd = d; BM.drag.moved = 99; drawBig(); return; }
    const r = cv.getBoundingClientRect(), ppm = cv.width / (mapHalf() * 2.2) * BM.z * r.width / cv.width;
    BM.cx -= (e.clientX - prev[0]) / ppm; BM.cz -= (e.clientY - prev[1]) / ppm; BM.drag.moved += Math.abs(e.clientX - prev[0]) + Math.abs(e.clientY - prev[1]); drawBig();
  });
  const up = e => { pts.delete(e.pointerId); if (BM.drag && BM.drag.moved < 8 && !pts.size) { const [x, z] = toWorld(e.clientX, e.clientY); if (inPlay(x, z, 30)) { const q = snapToCarRoad(x, z); const qq = Math.hypot(q.x - x, q.z - z) < 25 ? q : snapToWalk(x, z); setMarker(qq.x, qq.z, 0xffc94a); toast('Repère GPS posé'); routeTick(0, pl, marker.userData); drawBig(); } } if (!pts.size) BM.drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); BM.drag = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); BM.z = clamp(BM.z * (e.deltaY < 0 ? 1.2 : 1 / 1.2), .8, 14); drawBig(); }, { passive: false });
  $('bm-in').onclick = () => { BM.z = Math.min(14, BM.z * 1.4); drawBig(); }; $('bm-out').onclick = () => { BM.z = Math.max(.8, BM.z / 1.4); drawBig(); };
  $('bm-me').onclick = () => { BM.cx = pl.x; BM.cz = pl.z; drawBig(); };
  $('bm-clear').onclick = () => { setMarker(); routeTick(0, pl, null); drawBig(); };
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
  c.speedMul = perk('carMul');
  if (c.ai) { c.ai = null; toast('Tu prends ' + c.M.name); if (Math.random() < .6) addWanted(1, 'véhicule volé'); }
  pl.car = c; c.lights = WORLD.night.value > .3; attachHeadlight(c); carLook = 0; pl.enterT = .35; carLOD(c, true); radioEnterCar();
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
  if (PAD.on && (PAD.lx || PAD.ly || PAD.rt || PAD.lt)) { mx = PAD.lx; my = pl.car ? PAD.rt - PAD.lt : -PAD.ly; }
  if (PHONE.open) { mx = 0; my = 0; edge.car = edge.jump = false; }
  $('prompt').classList.add('hidden'); promptFn = null;
  if (pl.car) {
    const c = pl.car;
    driveCar(c, { thr: my, steer: mx, hand: keys.Space || TB.jump || PAD.held.a || PHONE.open }, dt);
    pl.x = c.x; pl.z = c.z; pl.y = c.y;
    if (c.bike) { pl.hm.g.visible = !carCamInside; pl.hm.g.position.set(c.x - Math.sin(c.h) * .25, c.y + .22, c.z - Math.cos(c.h) * .25); pl.hm.g.rotation.set(0, c.h, 0); pl.hm.g.rotateZ(c.roll || 0); animate(pl.hm, 'ride', dt); }
    else pl.hm.g.visible = false;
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
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
function updateCamera(dt) {
  if (RIDE.on && RIDE.kind === 'bus') { // V15 : à bord du trolleybus, caméra de poursuite orbitale
    const a = RIDE.h + Math.PI + (yaw - RIDE.yaw0 || 0), want = new THREE.Vector3(RIDE.x + Math.sin(a) * 17, RIDE.y + 6.5 - pitch * 4, RIDE.z + Math.cos(a) * 17);
    want.y = Math.max(want.y, groundAt(want.x, want.z, want.y) + 1); camPos.lerp(want, Math.min(1, dt * 3)); camera.position.copy(camPos);
    camera.lookAt(RIDE.x, RIDE.y + 2.5, RIDE.z); return;
  }
  if (pl.car) {
    const c = pl.car;
    if (carCamInside) {
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      camera.position.set(c.x + fx * .1 + Math.cos(c.h) * -.4, c.y + 1.25, c.z + fz * .1 - Math.sin(c.h) * -.4);
      camera.lookAt(c.x + fx * 20 + Math.sin(carLook) * 10, c.y + 1.1 + pitch * 4, c.z + fz * 20);
      return;
    }
    const a = camYaw(), dist = 7.5 + Math.min(4, Math.abs(c.speed) * .06);
    camTgt.set(c.x, c.y + 1.4, c.z);
    const want = new THREE.Vector3(c.x + Math.sin(a) * dist, c.y + 2.8 - pitch * 3, c.z + Math.cos(a) * dist);
    want.y = Math.max(want.y, groundAt(want.x, want.z, want.y) + .8);
    camPos.lerp(want, Math.min(1, dt * 6)); camera.position.copy(camPos);
    camera.fov = lerp(camera.fov, 62 + Math.min(14, Math.abs(c.speed) * .25), Math.min(1, dt * 3)); camera.updateProjectionMatrix();
  } else {
    if (!aiming && camera.fov !== 62) { camera.fov = lerp(camera.fov, 62, Math.min(1, dt * 4)); camera.updateProjectionMatrix(); }
    const head = pl.y + (pl.crouch ? 1.0 : 1.6);
    if (fp) { camera.position.set(pl.x, head, pl.z); camera.lookAt(pl.x - Math.sin(yaw) * Math.cos(pitch) * 10, head + Math.sin(pitch) * 10, pl.z - Math.cos(yaw) * Math.cos(pitch) * 10); return; }
    camTgt.set(pl.x, head, pl.z);
    const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) + .15, Math.cos(yaw) * Math.cos(pitch));
    const aimC = aiming && !curWeapon().melee && !PHONE.open; let dist = aimC ? 2.1 : 4.2;
    if (aimC !== (camera.fov < 60)) { camera.fov = aimC ? 50 : 62; camera.updateProjectionMatrix(); }
    for (let t = .5; t < dist; t += .25) { const x = camTgt.x + off.x * t, y = camTgt.y + off.y * t, z = camTgt.z + off.z * t; if (solidAt(x, z, y) || y < groundAt(x, z, y) + .2) { dist = Math.max(.6, t - .3); break; } }
    camPos.copy(camTgt).addScaledVector(off, dist); camera.position.lerp(camPos, Math.min(1, dt * 14));
    const sh = aimC ? .75 : .45; camTgt.x += Math.cos(yaw) * sh; camTgt.z -= Math.sin(yaw) * sh;
  }
  if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; }
  camera.lookAt(camTgt);
}

// ---------------------------------------------------------------- manette
let padSeen = false, padAimPrev = false, padFirePrev = false;
function padTick(dt) {
  const P = pollPad(); if (!P.on) return; const d = P.down;
  if (!padSeen) { padSeen = true; toast('Manette détectée · Start empire · Select téléphone'); }
  if (S.state === 'title') { if (d.a || d.start) { const b = $('btn-continue'); (b && !b.disabled && b.offsetParent ? b : $('btn-new')).click(); } return; }
  if (S.state === 'editor') { if (d.a || d.start) $('btn-edgo').click(); return; }
  if (S.state === 'cine') { if (d.a || d.start) endCine(); return; }
  if (S.state === 'pause') { if (d.start || d.b) closePause(); return; }
  if (S.state === 'map') { if (d.up || d.b || d.start) toggleMap(); return; }
  if (S.state !== 'play') return;
  if (PHONE.open) { if (d.back || d.b) closePhone(); return; }
  if (dialogOpen()) { if (d.a) next(); if (d.x) pickChoice(0); if (d.y) pickChoice(1); if (d.b) pickChoice(2); return; }
  if (d.start) { openPause(); return; } if (d.back) { togglePhone(); if (PHONE.open) pl.act = 'phone'; return; } if (d.up) { toggleMap(); return; }
  if (d.x) edge.act = true; if (d.y) edge.car = true; if (d.a) edge.jump = true; if (d.b) pl.crouch = !pl.crouch;
  if (d.l3) setRun(!runToggle); if (d.r3) toggleCam(); if (d.rb) cycleWeapon(1); if (d.lb) cycleWeapon(-1); if (d.down) reload();
  if (d.left && pl.car) pl.car.lights = !pl.car.lights;
  if (pl.car) carLook = clamp(carLook - P.rx * dt * 2.4, -2.6, 2.6);
  else { yaw -= P.rx * dt * 2.6; pitch = clamp(pitch - P.ry * dt * 1.8, -1.1, .7); }
  const am = !pl.car && P.lt > .4, fr = !pl.car && P.rt > .5;
  if (am !== padAimPrev) { aiming = am; padAimPrev = am; }
  if (fr !== padFirePrev) { firing = fr; if (fr) fireEdge = true; padFirePrev = fr; }
}

// ---------------------------------------------------------------- boucle
let last = performance.now(), autosave = 0, menuT = 0, cellT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min(1, (now - last) / 1000), dt = Math.min(.05, raw); last = now; T += dt;
  perfTick(raw); padTick(dt); // images/s mesurées sur le temps réel
  const focus = pl.hm && S.state !== 'title' && S.state !== 'editor' ? new THREE.Vector3(pl.x, pl.y, pl.z) : new THREE.Vector3(PL.riponne?.x || 0, 30, PL.riponne?.z || 0);
  updateEnv(dt, focus);
  updatePeds(dt, focus, pl.car); updateTraffic(dt, focus);
  if (S.state === 'title' || S.state === 'editor') {
    menuT += dt;
    if (S.state === 'editor' && preview) { const p = preview.g.position; camera.position.set(p.x + Math.sin(menuT * .3) * 3.2, p.y + 1.6, p.z + Math.cos(menuT * .3) * 3.2); camera.lookAt(p.x, p.y + 1.1, p.z); animate(preview, 'idle', dt); }
    else { const a = menuT * .04; camera.position.set(Math.sin(a) * 330, 120, Math.cos(a) * 330 + 40); camera.lookAt(0, 20, -20); }
    renderer.render(scene, camera); return;
  }
  if (S.state === 'cine') { cineCam(dt); if (pl.hm) { pl.hm.g.position.set(pl.x, pl.y, pl.z); animate(pl.hm, 'idle', dt); } renderer.render(scene, camera); return; }
  if (S.state === 'play') {
    if (pl.enterT > 0) pl.enterT -= dt;
    if (RIDE.on) { $('prompt').classList.add('hidden'); promptFn = null; pl.x = RIDE.x; pl.z = RIDE.z; pl.y = RIDE.y; if (pl.hm) pl.hm.g.visible = false; } else updatePlayer(dt);
    missionTick(dt); updateChaser(dt); sideTick(dt, !!S.mission.id);
    weaponTick(dt); aimHold -= dt;
    { const dy = Math.abs(Math.atan2(Math.sin(yaw - prevYaw), Math.cos(yaw - prevYaw))); prevYaw = yaw;
      const still = !pl.car && (aiming || aimHold > 0 || TOUCH) && dy < .015 && Math.hypot(pl.x - (pl.lx ?? pl.x), pl.z - (pl.lz ?? pl.z)) < .02; pl.lx = pl.x; pl.lz = pl.z;
      aimSteady = still ? aimSteady + dt : Math.max(0, aimSteady - dt * 3);
      const cr = $('cross'), sc = (1.25 - .65 * Math.min(1, aimSteady / .9)).toFixed(2); if (cr._sc !== sc) { cr._sc = sc; cr.style.transform = 'scale(' + sc + ')'; }
      // indicateur « à couvert » face au tireur alerté le plus proche
      let hb = null, hd = 60; for (const h of HOSTILES) if (!h.dead && h.alert) { const d = Math.hypot(h.x - pl.x, h.z - pl.z); if (d < hd) { hd = d; hb = h; } }
      coverNow = hb ? coverAt(hb.x, hb.z) : 1; const ce = $('cover'); if (ce) ce.classList.toggle('hidden', !(hb && coverNow < .6)); }
    const W0 = curWeapon(), trig = fireEdge || (firing && W0.auto) || (TB.fire && W0.auto);
    if (trig && !PHONE.open && !dialogOpen() && !pl.car) { if (fire(aiming)) { aimHold = W0.melee ? 0 : .6; if (W0.melee) pl.act = 0; if (!W0.melee && Math.hypot(pl.x - PL.flon.x, pl.z - PL.flon.z) < 130) flag('shotFlon'); } }
    fireEdge = false;
    routeTick(dt, pl, marker && marker.userData);
    { const g = $('gpsd'), on = !!ROUTE.pts; g.classList.toggle('hidden', !on); if (on) { const d = Math.round(ROUTE.len / 10) * 10, t = 'GPS · ' + (d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d + ' m'); if (g.textContent !== t) g.textContent = t; } }
    updateWanted(dt); updateHostiles(dt); phoneTick(dt); cityTick(dt); transitPrompts(pl); storyTick(dt); if (empireOn) empireTick(dt); peopleTick(dt, pl); gangTick(dt); careerTick(dt); eventTick(dt); alertsTick(dt, yaw); updateTorch(pl, yaw);
    $('cross').classList.toggle('hidden', !(aiming && !curWeapon().melee) || PHONE.open || !!pl.car);
    { const r = nearRu(pl.x, pl.z), t = districtName() + (r ? ' · ' + r.id + ' ' + r.name + ' (' + ownerName(S.ru?.[r.id]) + ')' : ''); if ($('district').textContent !== t) $('district').textContent = t;
      const tt = turfText() || eventText(), te = $('turf'); te.classList.toggle('hidden', !tt); if (tt && te._t !== tt) { te._t = tt; te.querySelector('span').textContent = tt; te.querySelector('small').textContent = turfText() ? 'Ruelles' : 'Événement'; } }
    updateInteriors(dt);
    if (edge.act && promptFn) promptFn();
    autosave += dt; if (autosave > 30) { autosave = 0; save(pl, pl.car); }
    if (S.hp < 100) S.hp = Math.min(100, S.hp + dt * 1.5);
  }
  for (const c of CARS) if (!c.ai && !c.npc && c !== pl.car && c !== chaser && Math.abs(c.speed) > .1) driveCar(c, { thr: 0, steer: 0, hand: true }, dt);
  transitTick(dt, pl, focus, S.state === 'play');
  radioTick(dt, !!pl.car && S.state !== 'title'); ambienceTick(dt, ENV.weather, !!W.inside, WORLD.night.value, pl.car ? Math.abs(pl.car.speed) : 0); document.body.classList.toggle('incar', !!pl.car);
  updateHeadlight(pl.car || null); updateUrban(dt, pl);
  cellT -= dt; if (cellT <= 0) { cellT = .25; updateCells(camera.position); }
  if (S.state === 'play' || S.state === 'pause' || S.state === 'map') updateCamera(S.state === 'play' ? dt : 0);
  updateBarks(dt, pl, S.state !== 'play' || dialogOpen());
  updateHUD(dt);
  edge.car = edge.act = edge.jump = false;
  renderer.render(scene, camera);
}

boot().then(() => { drawMapBase(); buildRouteGraph(); try { window.__URB = buildUrban(); } catch (e) { console.warn('mobilier', e); } try { window.__TR = initTransit(API); } catch (e) { console.warn('transports', e); } try { window.__EMP = initEmpire(API); empireOn = true; } catch (e) { console.warn('empire', e); } splitInstances(); });
window.__LZR = ROUTE;
window.__LZ = { snapWalk: (x, z) => snapToWalk(x, z), setMarkerXZ: (x, z) => { const q = snapToCarRoad(x, z); setMarker(q.x, q.z, 0xffc94a); }, toggleMapX: () => toggleMap(), EVENTS, careerState, SITES, PAD,  get marker() { return marker && marker.userData; }, DEALERS2: DEALERS, GIVERS, RUELLES, GANG: __gang, SQ, WANTED, HOSTILES, PHONE, togglePhone, fire, selectWeapon, deliverCar, get aiming() { return aiming; }, set aiming(v) { aiming = v; }, setYaw: v => { yaw = v; }, S, pl, W, CARS, PEDS, TRAFFIC, RIDE, TRANSIT, EMPIRE, ALERTS, ENV, camera, renderer, scene, groundAt, terrainH, solidAt, advance, get missionCar() { return missionCar; }, enterCar, MAT_STATE, perf, setWeather };
