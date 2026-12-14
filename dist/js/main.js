import {activeMapEdge,limitMapEdge,makeEdgeView} from './map-edge.js';
import {createPublicNightGuides} from './public-night40.js';
import {createPetanque40} from './petanque40.js';
import {tickMontreuxQuais39,clearMontreuxQuais39} from './montreux-quais39.js';
import {installVeveyTerraces} from './vevey-terrasses.js';
import {initRacing,openRacing,racingActive,raceKey,frameRacing,raceClubTick} from './racing.js';
import {startProfile,syncProfile,profileView} from './profile-progress.js';
import {tickRivieraAction} from './riviera-action.js';
import {installRivieraAtelier} from './riviera-atelier.js';
import {initAviation,aviationPoi,tickAviationPortal,aviationKey,aviationActive,frameAviation} from './aviation.js';
import {installToledoHall,getToledoDoor} from './toledo-hall.js';
import {initToledoMarina,tickToledoMarina,toledoMarinaOpen,closeToledoMarina} from './toledo-marina.js';
import {tickToledoParking,claimParkingCar,parkingMap} from './toledo-parking.js';
import { tickRoadSignals } from './road-signals.js';
import {rivBusy,rivieraProgress} from './riviera.js';
import {tickPark,hideParkHUD} from './community-parks.js';
import {drawWalkOverlay} from './walk-network.js';
import {walkCue} from './cite-walk.js';
import {WALK_GARDENS,gardenReserve} from './urban-walk.js';
// LAUSANNE · point d'entrée : PlayerController, CameraController, HUD, menus, boucle de jeu
import { THREE, scene, camera, renderer, $, clamp, lerp, hash, TOUCH, QUALITIES, QKEY, setQuality, perf, perfTick } from './core.js';
import { buildMaterials, MAT_STATE, WORLD } from './materials.js';
import { W, loadGeo, buildWorld, groundAt, terrainH, resolve, solidAt, nearRoad, edgePoint, groundRing, addFoot, installHaltes43, installLausanneTrees45 } from './world.js';
import { buildEnv, updateEnv, ENV, clockText, setWeather } from './env.js';
import { makeHuman, animate, SKINS, HAIRS, BEARDS, BUILDS, OUTFITS, SHOES, HAIRCOL, HAIRCOL_NAMES, HATS, DEFAULT_LOOK } from './human.js';
import { HERO_STYLES, setHeroStyle, dressAngel } from './heros.js';
import { spawnCar, driveCar, placeCar, CARS, engineAudio, attachHeadlight, updateHeadlight } from './vehicle.js';
import { spawnPeds, updatePeds, spawnTraffic, updateTraffic, PEDS, TRAFFIC } from './npc.js';
import { S, FACTIONS, RANKS, SKILLS, save, load, wipe, apply, say, next, dialogOpen, pickChoice, skillUp, bindSavePosition } from './game.js';
import { MISSIONS, PL, initPlaces, currentStep } from './mission.js';
import { buildInteriors, updateInteriors, interiorsMini, addInterior, restoreOuchyInterior, requestInteriorExit, INT } from './interiors.js';
import { Q } from './core.js';
import { initSide, sideTick, sideStart, questStatus, SQ } from './sidequest.js';
import { spawnFactionPeds, updateBarks } from './barks.js';
import { QUESTS } from './content.js';
import { initWanted, updateWanted, addWanted, clearWanted, WANTED } from './wanted.js';
import { initWeapons, weapState, curWeapon, selectWeapon, cycleWeapon, reload, fire, weaponTick, updateHostiles, renderWeapon, attachWeaponMesh, HOSTILES, WORDER, reticleTarget } from './weapons.js';
import { eqState, applyToLook, dressHuman, protection, discretion, enduranceSave, hasJammer, hasTorch, updateTorch } from './equipment.js';
import { initPhone, phoneTick, togglePhone, openPhone, closePhone, PHONE, flag, phoneState } from './phone.js';
import { CHARS, charOf, perk } from './chars.js';
import { initCity, cityTick, DEALERS, GIVERS } from './city.js';
import { PAD, pollPad } from './gamepad.js';
import { initCareer, careerTick, careerState, SITES, MILESTONES, repairCost } from './career.js';
import { initEvents, eventTick, eventText, EVENTS } from './events.js';
import { initGangs, gangTick, RUELLES, GANGS, GIDS, myGang, gangCol, ownerName, turfText, ruIncome, nearRu, __gang } from './gangs.js';
import { sideActive } from './sidequest.js';
import { MODELS } from './vehicle.js';
import { initShowroom, openShowroom, SHOWROOM } from './showroom.js'; // v55 : hypercars, motos et salle d'exposition 3D
import './vehicules-garage.js'; // v63 : les anciens véhicules génériques prennent les modèles détaillés du garage
import { initGourmandises, gourmandisesTick } from './gourmandises.js'; // v66 : glaciers du lac, vitrines, supermarché, habitacles (Grab3D CC0)
import { initGarages, garagesTick, garagesMap, toledoOldTuningIcons, openToledoTuning, applyGarageTuning, blip } from './garages.js';
import { createJewelMinute } from './jewel-minute.js';
import { initBijoux, bijouxTick, ensureJeweler, jewelDoor } from './bijoux.js';
import { initPalaces, palacesTick, palacesMap } from './palaces.js';
import { buildRouteGraph, routeTick, drawRoute, ROUTE } from './route.js';
import { buildUrban, updateUrban } from './urban.js';
import { initGfx, GFX_DBG } from './graphisme.js'; // v53 : graphismes du monde ouvert
import { buildMobilier, updateMobilier } from './mobilier.js';
import { initSuper, superTick, superFly, superRun, superDash, superFov, superCamDist, superHurtMul, superMeleeMul, superLoseMul, superBusted, superPanel, superCharLine, switchAlign, supState, airborne, unlockPower, superTimeScale, owned, UNLOCKS, heroAnim, FX } from './powers.js';
import './confort.js';
import { initStory, storyTick, storyMini, storyPanel } from './story.js';
import { initActivities, activitiesTick, activitiesMini, activitiesPanel } from './activities.js';
import { initCityLife, cityLifeTick, cityLifeMini, cityLifePanel } from './superevents.js';
import { initGlisse, glisseTick, glisseMini, glissePanel } from './glisse.js';
import { initLife, lifeTick } from './life.js';
import { initProfesia, profesiaTick } from './profesia.js';
import { initArene, areneTick, areneMini, arenePanel } from './arene.js';
import { initArcade, arcadeTick, arcadeMini, arcadePanel } from './arcade.js';
import { initLieux, lieuxTick, lieuxMini, lieuxPanel } from './lieux.js';
import { initMetro, metroTick, metroMini, metroPanel } from './metro.js';
import { initDetails, detailsTick } from './details.js';
import { initMondes, mondesTick, mondesBlocking } from './mondes.js';
import { initVivant, vivantTick, vivantMini } from './vivant.js';
import { parksTick } from './parcs.js';
import { initSurvol, survolFly, survolTick, survolCamDist, survolActive } from './avions-ville.js';
import { initTrains, trainsTick, trainsMini, SCENE_MAP, trCur, flonTransportIcon, goTo, LOCAL_SAVE_SCENES, restoreScene, dryIn, label } from './trains.js';
import { initBus, busTick, busMini } from './bus.js';
import { communesLausanne, communesTick } from './communes.js';
import { buildRuelles, ruellesTick } from './ruelles.js';
import { buildFlon, flonTick, FLON_DBG, madCafeTerrace } from './flon.js';
import { initSouvenirs, souvTick, souvMini, souvPanel, SOUV_DBG } from './souvenirs.js';
import { LIEUX_DBG } from './lieux.js';
import { AR_DBG } from './arene.js';
import { METRO_DBG } from './metro.js';
import { initTuto, tutoTick } from './tuto.js';
import { initStoryMode } from './storymode.js';
import { initSaga, sagaTick } from './saga.js';
import { initFamille, FAMILLE_DBG } from './famille.js';
import { initSalons, salonsTick, salonsMini } from './salons.js';
import { initAnnexes, annexesTick, annexesMini } from './annexes.js';
import { initModeles3D, modeles3DTick } from './modeles3d.js';
import { initElectro } from './electronique.js'; // v65 : magasin d'électronique Volt du Léman (ordinateur de Chez nous, déco)
import { initGrab3DLausanne, g3Tick } from './grab3d-ville.js'; // v64 : modèles Grab3D (CC0) de Toledo et signalisation suisse
import { initImmeubles60, IMM60 } from './immeubles60.js'; // v60 : immeubles 3D de Toledo sur les terrains vides // v59 : modèles 3D de Toledo (promeneurs, animaux, banquier, épée)
import { initCarte, carteTick, carteMini, carteBig } from './carte.js'; // v56 Claude : icônes de carte (histoire, annexes, événements, cannabis, cocaïne) et points de trafic
 // v53 : habitants avec un « ? » et quêtes annexes
import { initArrivee, prepareArrivalResume, arrivalResumeHint } from './arrivee.js'; // v51 : l'arrivée de Kaito à Ouchy, Leïla et le Carnet des 4 chapitres
import { initPowers2, powers2Tick, firePower2, P2 } from './powers2.js';
import { initChroniques, chroniquesTick, chroniquesMini, chroniquesPanel } from './chroniques.js';
import { initSerments, sermentsTick, sermentsKO } from './serments.js'; // 12 déc. : campagne « Les Deux Serments »
import { initBateau, bateauDrive, bateauCamDist } from './bateau.js'; // 12 déc. : vedette pilotable
import { initIntro, prologueCam, prologueAbort } from './intro.js';
import { initParallele, paralleleTick, paraMini, paraPanel } from './parallele.js';

import {installLemanVenues,liveVenueIcons} from './leman-venues.js';
import {drawPoi,mainPoi,pickPoi,POI_LEGEND} from './poi-ui.js';
import {annexesIcons} from './annexes.js';
import { initCinema } from './cinema.js';
import { initVie, vieTick, viePrompt } from './vie-villes.js';

const loadBar = $('loadbar'), loadTxt = $('loadtxt');
const prog = v => { loadBar.style.width = Math.round(v * 100) + '%'; };

// ---------------------------------------------------------------- état du joueur
const pl = { x: 0, z: 0, y: 0, vy: 0, h: 0, car: null, hm: null, ground: true, crouch: false, sprint: false, anim: 'idle', act: 0 };
let yaw = 0, pitch = -0.12, fp = false, carCamInside = false, T = 0;
const keys = {}, edge = {};
let starting = false, resumeLocation = null;
bindSavePosition(p => {
  const sc = trCur();
  // Temporary transit/arena states do not overwrite the last valid street checkpoint.
  if (sc && !LOCAL_SAVE_SCENES.includes(sc.id)) return S.pos;
  if (p.saveAt && !p.saveAt.appart) return { ...p.saveAt, scene:sc?.id || 'lausanne', yaw };
  if (sc && (p.fly || !dryIn(sc,p.x,p.z))) return S.pos?.scene === sc.id ? S.pos : {x:sc.spawn.x,z:sc.spawn.z,scene:sc.id,yaw};
  return { x: p.x, z: p.z, y: p.y, h:p.h, yaw, scene: sc?.id || 'lausanne' };
});
let missionCar = null, chaser = null, timer = null, marker = null, contacts = {}, objective = '';

// ---------------------------------------------------------------- démarrage
function buildCentralTerraces(){
 const roadData=W.roads.filter(r=>!r.bridge).map(r=>({...r,k:r.car?'residential':r.k===8?'steps':'footway'}));
 const facade={id:'lausanne',g:scene,roadsD:roadData,signals:W.signals,streetBays:W.streetBays,solids:[],floor:terrainH,
   hAt:(x,z)=>Math.abs(x)<W.play+25&&Math.abs(z)<W.play+25?terrainH(x,z)+20:0,
   furnitureBlocked:(x,z,r)=>gardenReserve(x,z)||[[0,0],[-r,0],[r,0],[0,-r],[0,r]].some(([u,v])=>solidAt(x+u,z+v,terrainH(x+u,z+v)+.7)),
   extraFurnitureReserve:[[-29,-137,11],[-172,101,14],[-76,-158,13],...(W.streetPockets?.plan||[]).map(p=>[p.x,p.z,5.7])]};
 W.streetTerraces=installVeveyTerraces(THREE,facade,{label,makeHuman,animate});
 addFoot(facade.solids.map(s=>{const p=[];for(let i=0;i<8;i++){const t=i*Math.PI/4;p.push([s.x+Math.cos(t)*s.r,s.z+Math.sin(t)*s.r]);}return {p,y:s.y0,top:s.top};}));
}
async function boot() {
  try {
    loadTxt.textContent = 'Chargement des données swisstopo…';
    await loadGeo(v => prog(v * 0.8));
    loadTxt.textContent = 'Construction de la ville…';
    buildMaterials();
    await new Promise(r => setTimeout(r, 30));
    buildWorld(v => prog(0.8 + v * 0.15));
    try{buildCentralTerraces();}catch(e){console.warn('Terrasses Lausanne',e);}
    buildEnv();
    initPlaces(W.meta);
    spawnPeds(Q().npc); spawnTraffic(Q().traffic); spawnFactionPeds();
    initSide(API); initWanted(API); initWeapons(API); initPhone(API); try { initCinema(API); initVie(API); } catch (e) { console.warn('cinéma / vie des villes', e); } try { initSurvol(API); } catch (e) { console.warn('survol', e); } initGarages(API); initToledoMarina({...API,releaseAll}); initRacing({...API,prepare:()=>{releaseAll();engineAudio(false,0,0);save(pl,pl.car);}}); initAviation({...API,releaseAll},scene,PL.riponne); initBijoux({ pl, toast }); initPalaces({ pl }); initCity(API); initShowroom(API); initGangs(API); initCareer(API); initEvents(API); initSuper(API); initStory(API); initActivities(API); initCityLife(API); initGlisse(API); initLife(API); initProfesia(API); initArene(API); initArcade(API); initParallele(API); initIntro(API); initPowers2(API); initChroniques(API); try { initBateau(API); initSerments(API); } catch (e) { console.warn('serments', e); } initLieux(API); initMetro(API); initMondes(API); initVivant(API); initTrains(API); initSaga(API); try { initFamille(API); } catch (e) { console.warn('famille', e); } initStoryMode(API); initTuto(API); try { initDetails(); } catch (e) { console.warn('détails', e); } window.__INT = buildInteriors(API); ensureJeweler("lausanne"); installLemanVenues(API,"lausanne",null,PL); installToledoHall(API,"lausanne",null,PL); try { initAnnexes(API); } catch (e) { console.warn('annexes', e); } try { API.redrawMap = () => { if (S.state === 'map') drawBig(); }; initCarte(API); } catch (e) { console.warn('carte', e); } try { initModeles3D(API); } catch (e) { console.warn('modèles 3D', e); } try { initGourmandises({ ...API, camInside: () => carCamInside }); } catch (e) { console.warn('gourmandises', e); } try { initElectro(API); } catch (e) { console.warn('électronique', e); } try { initImmeubles60(API); } catch (e) { console.warn('immeubles60', e); } try { initGrab3DLausanne(API); } catch (e) { console.warn('grab3d', e); }
    prog(1);
    try { const IV = window.__INTROVID; if (IV && !IV.ended) { loadTxt.textContent = 'Ville prête'; IV.ready(); await IV.done(); } } catch (e) { console.warn('intro vidéo', e); } // v58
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
  commitPosition: () => save(pl, pl.car),
  currentCity: () => trCur()?.id || 'lausanne',
  releaseRoomInput: releaseAll,
  interiorDry: (x,z) => { const sc=trCur();return !sc?.hAt || dryIn(sc,x,z); },
  interiorSafePoint: () => {
    const sc=trCur(),p=sc?.spawn||PL.riponne;
    if(!p)return null;
    return {x:p.x,z:p.z,y:sc?sc.floor(p.x,p.z):groundAt(p.x,p.z)};
  },
  venueGPS: q => { if(trCur()) SCENE_MAP.setPin(q.x,q.z); else setMarker(q.x,q.z,0xffc94a); toast('GPS · Entrée du casino'); },
  setMarker: (x, z, c) => setMarker(x, z, c), marker: () => marker && marker.userData,
  setObjective: (t, label) => { objective = t || 'Explore Lausanne'; $('obj').querySelector('small').textContent = label || 'Objectif'; renderObjective(); },
  timer: v => { $('timer').classList.toggle('hidden', v === null); if (v !== null) $('timer').textContent = Math.max(0, Math.ceil(v)) + ' s'; },
  get mapCanvas() { return MAPC; }, MS: 1.6, yaw: () => yaw,
  rebuildPlayer, deliverCar, openRacing, openToledoTuning:R=>{releaseAll();openToledoTuning(R);}, hurt, busted: why => busted(why),
  protection: () => 1 - (1 - protection()) * perk('tough'), stealth: () => discretion(), loseRate: () => (1 + discretion() * .12) * (hasJammer() ? 1.6 : 1) * perk('heat') * superLoseMul(),
  dmgMul: () => perk('dmg') * superMeleeMul(curWeapon().melee && weapState().cur === 'poing'),
  // mode Super : accès du module des pouvoirs
  fp: () => fp, shake: v => { shake = Math.max(shake, v); }, airborne: () => airborne(), busyUI: () => PHONE.open || dialogOpen() || !!window.__CINE?.open,
  moveDir: () => { const mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.KeyQ || keys.ArrowLeft ? 1 : 0), my = (keys.KeyW || keys.KeyZ || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), X = JOY.id !== null ? JOY.x : mx, Y = JOY.id !== null ? JOY.y : my; if (Math.hypot(X, Y) < .2) return null; return { x: -Math.sin(yaw) * Y + Math.cos(yaw) * X, z: -Math.cos(yaw) * Y - Math.sin(yaw) * X }; }, say, openDealer: id => { releaseAll();if (!openShowroom(id)) openPhone('dealer', id); }, busy: () => sideActive() || !!phoneState().contract,
  onPhoneClose: () => { if (pl.act === 'phone') pl.act = 0; },
  carNear: (x, z, r) => CARS.some(c => !c.wreck && Math.hypot(c.x - x, c.z - z) < r),
  step: () => currentStep(), setYaw: v => { yaw = v; }, inside: () => !!W.inside, objective: () => objective, district: () => districtName(),
  // taxi : déplacement à pied jusqu'au point (hors voiture), caméra tournée vers la destination
  exitCar: () => { if (pl.car) exitCar(); },
  teleport: (x, z) => { if (W.inside) return; if (pl.car) exitCar(); const q = snapToWalk(x, z); pl.x = q.x; pl.z = q.z; pl.y = groundAt(q.x, q.z, q.y + .5); pl.vy = 0; if (pl.hm) pl.hm.g.position.set(pl.x, pl.y, pl.z); save(pl); },
  // photo : rendu immédiat puis capture du canvas (sans preserveDrawingBuffer)
  snapshot: () => { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', .82); },
};
// apparence du joueur : look de l'éditeur + équipement porté + arme en main
function rebuildPlayer() {
  const old = pl.hm; pl.hm = makeHuman(applyToLook(S.look)); pl.hm.heroPortrait=true; dressHuman(pl.hm); dressAngel(pl.hm); attachWeaponMesh(pl.hm, weapState().cur);
  if (old) { pl.hm.g.position.copy(old.g.position); pl.hm.g.rotation.copy(old.g.rotation); scene.remove(old.g); }
  scene.add(pl.hm.g);
}
let garageCar = null;
function deliverCar(kind, dealerId) {
  if (garageCar && garageCar !== pl.car && CARS.includes(garageCar)) { scene.remove(garageCar.g); CARS.splice(CARS.indexOf(garageCar), 1); }
  const D = dealerId && (getToledoDoor(dealerId)||DEALERS.find(d => d.id === dealerId)), q = D?.spawn ? D.spawn : snapToCarRoad(pl.x + 5, pl.z + 5);
  const col = phoneState().paint[kind] ?? MODELS[kind].col ?? (kind === 'valmont' ? 0x0b0c0f : 0x3a3f48);
  garageCar = spawnCar(kind, q.x, q.z, q.h, { color: col, owner: 'player' }); attachHeadlight(garageCar);
  applyGarageTuning(garageCar);
  toast(dealerId?.startsWith('toledo_')?'Véhicule livré devant Auto-Toledo':'Véhicule livré à proximité');
  if(trCur()?.map)SCENE_MAP.setPin(q.x,q.z);else setMarker(q.x,q.z,0x5bb8dc);
}
function hurt(d) { d *= superHurtMul(); S.hp = Math.max(0, S.hp - d * (1 - API.protection())); shake = .25; $('hurt').classList.add('on'); setTimeout(() => $('hurt').classList.remove('on'), 160); if (S.hp <= 0) busted('ko'); }
// why = 'arrest' (interpellation par une patrouille) ou 'ko' (santé à zéro → hôpital)
function busted(why) {
  if (S.state !== 'play') return;
  if (pl.car) exitCar(); superBusted();
  if (why === 'ko' && sermentsKO()) { clearWanted(); save(pl); return; } // campagne : reprise près de l'action
  const arrested = why === 'arrest' && WANTED.level > 0, fine = arrested ? Math.max(200, Math.round(S.money * .1)) : 500;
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
  if (s?.pos?.scene === 'ouchy') $('btn-continue').textContent='Continuer · Ouchy';
  $('q-label').textContent = QUALITIES[QKEY].label;
}
// paysage : plein écran + verrouillage de l'orientation (Chrome Android), lancé à chaque geste de démarrage sur téléphone
function goLandscape() {
  try {
    const d = document.documentElement, rq = d.requestFullscreen || d.webkitRequestFullscreen;
    const lock = () => { try { const o = screen.orientation; o && o.lock && o.lock('landscape').catch(() => {}); } catch (e) {} };
    if (!document.fullscreenElement && rq) { const p = rq.call(d, { navigationUI: 'hide' }); p && p.then ? p.then(lock, lock) : lock(); } else lock();
  } catch (e) {}
}
$('btn-fs').onclick = goLandscape; $('btn-fs2').onclick = goLandscape;
if (TOUCH) for (const id of ['btn-new', 'btn-continue']) $(id).addEventListener('click', goLandscape);
$('btn-new').onclick = () => { $('title').classList.add('hidden'); openEditor(); };
$('btn-continue').onclick = async () => {
  const s = load();
  if (!s || starting || S.state !== 'title') return;
  starting = true; $('btn-continue').disabled = true; resumeLocation = s.pos || null;
  apply(s); $('title').classList.add('hidden'); window.__HUB?.close?.();
  try { await startGame(true); }
  catch (err) { console.error(err); showTitle(); toast('Impossible de reprendre cette partie. Ta sauvegarde est conservée.', true); }
  finally { starting=false; $('btn-continue').disabled=false; }
};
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
  preview = makeHuman(S.look); preview.heroPortrait=true; dressAngel(preview); scene.add(preview.g);
  const p = PL.riponne; const y = groundAt(p.x, p.z);
  preview.g.position.set(p.x, y, p.z); preview.g.rotation.y = Math.PI * .1;
}
function charInfo() { $('ed-char').innerHTML = '<b>Kaito</b> · Héros du Léman<p>Tu gardes le même personnage et la même tenue en voyageant de ville en ville.</p>'; }
function openEditor() {
  S.state = 'editor'; S.ch = S.ch || CHARS[0].id; S.look = { ...DEFAULT_LOOK, ...charOf().look };
  const box = $('ed-rows'); box.innerHTML = '';
  { const row = document.createElement('div'); row.className = 'edrow edchar'; row.innerHTML = '<span class="edl">Alignement</span>';
    const a = document.createElement('button'), span = document.createElement('span'), b = document.createElement('button'), lab = () => supState().align === 'hero' ? 'Super-héros' : 'Super-vilain';
    a.textContent = '‹'; b.textContent = '›'; a.type = b.type = 'button'; span.className = 'edv'; span.textContent = lab();
    a.onclick = b.onclick = () => { supState().align = supState().align === 'hero' ? 'villain' : 'hero'; span.textContent = lab(); }; row.append(a, span, b); box.appendChild(row); }
  const info = document.createElement('div'); info.id = 'ed-char'; box.appendChild(info); charInfo();
  const rows = document.createElement('div'); rows.id = 'ed-look'; box.appendChild(rows);
  openEditorRows();
  $('editor').classList.remove('hidden'); refreshPreview();
}
function openEditorRows() {
  const box = $('ed-look'); box.innerHTML = '';
  for (const [label, k, n, name] of EDIT) {
    if (['hair','hairCol','beard','outfit','shoes'].includes(k)) continue;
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
$('btn-edgo').onclick = () => { $('editor').classList.add('hidden'); if (preview) { scene.remove(preview.g); preview = null; } S.mission = { id: 'c1m1', step: 2, done: [] }; S.money = 1500; /* 12 déc. : Toledo veut commencer à Ouchy avec Leïla, sans le prologue ni l’appel « dix ans plus tard » */ S.venues = null; S.rank = 0; for (const k in S.rep) S.rep[k] = 0; for (const k in S.skills) S.skills[k] = 0; S.pos = null; S.waterfront=null; S.carDamage = 0; S.ledger = []; S.side = { active: null, step: null, bonus: 0, done: [] }; S.eq = S.weap = S.phone = null; S.ru = S.gr = S.career = null; { const sp = supState(); Object.assign(sp, { introSeen: true, intro28: true, serm: undefined, arr: undefined, appart: undefined, on: true, energy: 100, heat: 0, karma: 0, kills: 0, saves: 0, wrecks: 0, unlocked: null, tokens: 0, progress: undefined }); } startGame(false); };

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
async function startGame(cont) {
  if (pl.hm) scene.remove(pl.hm.g); pl.hm = null;
  eqState(); weapState(); phoneState(); rebuildPlayer(); renderWeapon(); clearWanted();
  pl.car=null; pl.fly=false; pl.ground=false; pl.saveAt=null;
  const loc = cont ? resumeLocation : null, remote=loc?.scene && loc.scene!=='lausanne';
  const restored = remote ? await restoreScene(loc) : null;
  if (remote && !restored) throw new Error('Carte de sauvegarde indisponible : '+loc.scene);
  if (!restored) {
    const edge=activeMapEdge(null,W),valid=loc&&edge&&Number.isFinite(loc.x)&&Number.isFinite(loc.z)&&loc.x>=edge.x0&&loc.x<=edge.x1&&loc.z>=edge.z0&&loc.z<=edge.z1;
    const p = valid ? loc : snapToWalk(PL.flon.x, PL.flon.z);
    const y = groundAt(p.x,p.z,Number.isFinite(p.y) ? p.y+1 : undefined);
    const q = solidAt(p.x,p.z,y+.9) ? snapToWalk(p.x,p.z) : p;
    pl.x=q.x;pl.z=q.z;pl.y=groundAt(q.x,q.z,y+1);pl.vy=0;
  }
  yaw = Number.isFinite(loc?.yaw) ? loc.yaw : Math.atan2(-(PL.riponne.x - pl.x), -(PL.riponne.z - pl.z));
  pl.h=Number.isFinite(loc?.h) ? loc.h : yaw+Math.PI; pitch=-.05;
  pl.hm.g.position.set(pl.x,pl.y,pl.z);
  $('hud').classList.remove('hidden'); if (TOUCH) { $('touch').classList.remove('hidden'); document.body.classList.add('touch'); document.documentElement.classList.add('touch'); }
  S.state = 'play'; S.hp = 100; S.stamina = 100;
  if(loc?.interior) restoreOuchyInterior(loc.interior,restored?.sc.id || 'lausanne');
  sideStart();
  // Continuing a v1 save at the opening checkpoint skips the optional intro but keeps the same mission.
  if (cont) {
    const sp = supState(); sp.introSeen = sp.intro28 = true;
    if (currentStep()?.t === 'intro') S.mission.step++;
  }
  prepareArrivalResume(cont);
  startProfile(S,rivieraProgress(),cont);profileLast=null;profileTime=0;
  setupMission();
  const resumeHint = cont && arrivalResumeHint();
  if (resumeHint) API.setObjective(resumeHint, 'Chapitre 1 · Ouchy');
  if (restored && !restored.legal) toast('Reprise au point sûr de ' + restored.sc.name, true);
  if (!cont) setTimeout(() => { const v = charOf().sig; const q = snapToCarRoad(pl.x + 8, pl.z - 8); const c = spawnCar(v, q.x, q.z, q.h, { owner: 'player' }); attachHeadlight(c); toast('Ton véhicule signature t’attend : ' + MODELS[v].name); }, 6000);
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
function setMarker(x, z, color = 0xd9b46a) { if (marker) scene.remove(marker); marker = null; if (x === undefined) return; marker = beacon(color); const y = groundAt(x, z); marker.position.set(x, y, z); const r = marker.children[1]; r.geometry.dispose(); r.geometry = groundRing(2.4, 3, x, y, z, 32); r.position.y = 0; r.material.side = THREE.DoubleSide; marker.userData = { x, z }; }
const CONTACTS = {
  aurelio: { at: 'riponne', name: 'Aurelio Varenne', look: { skin: 2, hair: 1, hairCol: 0, beard: 1, build: 1, outfit: 0, shoes: 0, watch: true, chain: false } },
  orsini: { at: 'stf', name: 'Madame Orsini', look: { skin: 0, hair: 2, hairCol: 3, beard: 0, build: 0, outfit: 3, shoes: 2, watch: true, chain: true } },
  notaire: { at: 'cath', name: 'Le Notaire', look: { skin: 1, hair: 3, hairCol: 4, beard: 2, build: 2, outfit: 1, shoes: 1, watch: true, chain: false } },
};
function spawnContact(id) {
  if (contacts[id]) return contacts[id];
  const c = CONTACTS[id], q = snapToWalk(PL[c.at].x, PL[c.at].z), hm = makeHuman(c.look);
  hm.namedPortrait=true;hm.g.userData.realPriority=3;
  hm.g.position.set(q.x, groundAt(q.x, q.z, q.y + .5), q.z); scene.add(hm.g);
  return contacts[id] = { hm, x: q.x, z: q.z, name: c.name };
}
function ctx() { return { advance, toast, finish: () => { setMarker(); objective = 'Chapitre 1 · suite dans la prochaine phase. Explore Lausanne.'; S.mission.id = null; save(pl, pl.car); renderObjective(); } }; }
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
  if (!st) { objective = 'Explore Lausanne'; renderObjective(); return; }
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
  if (SCENE_MAP.active()) { const n = SCENE_MAP.district && SCENE_MAP.district(pl.x, pl.z); if (n) return n; } // v50 : à Vevey, Montreux, Villeneuve, le nom de la ville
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
  const c = MAPC.getContext('2d'), o = 650, X = x => o + x * MS;
  // relief ombré (lumière du nord-ouest) teinté selon l'altitude
  const im = c.createImageData(1300, 1300), D = im.data, st = 2;
  let hmin = 1e9, hmax = -1e9; for (let z = -400; z <= 400; z += 20) for (let x = -400; x <= 400; x += 20) { const h = terrainH(x, z); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
  for (let v = 0; v < 1300; v += st) for (let u = 0; u < 1300; u += st) {
    const x = (u - o) / MS, z = (v - o) / MS, h = terrainH(x, z), hx = terrainH(x + 2, z) - h, hz = terrainH(x, z + 2) - h;
    const sh = Math.max(0, Math.min(1, .62 + (-hx - hz) * .22)), e = (h - hmin) / (hmax - hmin || 1);
    const ny = 1 / Math.sqrt(1 + (hx / 2) ** 2 + (hz / 2) ** 2), grass = ny < .86 ? 1 : 0; // mêmes talus en herbe que le terrain 3D
    const L = .55 + sh * .7, r = (grass ? 26 : 14 + e * 16) * L, g = (grass ? 52 : 22 + e * 18) * L, bl = (grass ? 26 : 24 + e * 10) * L;
    for (let dv = 0; dv < st; dv++) for (let du = 0; du < st; du++) { const k = ((v + dv) * 1300 + u + du) * 4; D[k] = r; D[k + 1] = g; D[k + 2] = bl; D[k + 3] = 255; }
  }
  c.putImageData(im, 0, 0);
  // courbes de niveau tous les 10 m (légères)
  // bâtiments réels : toits vus du ciel (tuiles rouges, ardoise, toits plats), ombrés selon leur pente
  try {
    const dv = new DataView(W.bld), n = dv.getInt32(0, true), P = new Int16Array(W.bld, 4, n * 3), F = new Uint8Array(W.bld, 4 + n * 8, n), B = new Uint16Array(W.bld.slice(4 + n * 6, 4 + n * 8));
    c.fillStyle = 'rgba(0,0,0,.45)';
    const tris = [];
    for (let t = 0; t < n; t += 3) {
      if ((F[t] >> 2) & 1) continue;
      const ax = P[t * 3] / 20, ay = P[t * 3 + 1] / 20, az = P[t * 3 + 2] / 20, bx = P[t * 3 + 3] / 20, by = P[t * 3 + 4] / 20, bz = P[t * 3 + 5] / 20, cx = P[t * 3 + 6] / 20, cy = P[t * 3 + 7] / 20, cz = P[t * 3 + 8] / 20;
      if (Math.abs(ax) > 410 || Math.abs(az) > 410) continue;
      const ux = cx - bx, uy = cy - by, uz = cz - bz, wx = ax - bx, wy = ay - by, wz = az - bz;
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (Math.abs(ny) < .25) continue; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      tris.push([ax, az, bx, bz, cx, cz, nx, ny, nz, Math.abs(ny) > .96 ? 0 : hash(B[t] + .37) < .68 ? 1 : 2]);
    }
    // ombre portée décalée puis toits
    c.beginPath(); for (const T of tris) { c.moveTo(X(T[0]) + 2, X(T[1]) + 2); c.lineTo(X(T[2]) + 2, X(T[3]) + 2); c.lineTo(X(T[4]) + 2, X(T[5]) + 2); } c.fill();
    const BASE = [[58, 66, 72], [150, 70, 52], [70, 76, 86]];
    for (const T of tris) {
      const lit = Math.max(.55, Math.min(1.25, .9 + (-T[6] - T[8]) * .55)), b = BASE[T[9]];
      c.fillStyle = `rgb(${b[0] * lit | 0},${b[1] * lit | 0},${b[2] * lit | 0})`;
      c.beginPath(); c.moveTo(X(T[0]), X(T[1])); c.lineTo(X(T[2]), X(T[3])); c.lineTo(X(T[4]), X(T[5])); c.closePath(); c.fill(); c.strokeStyle = c.fillStyle; c.lineWidth = .6; c.stroke();
    }
  } catch (e) { c.fillStyle = '#2a333a'; for (const f of W.foot) { c.beginPath(); f.p.forEach(([x, z], i) => i ? c.lineTo(X(x), X(z)) : c.moveTo(X(x), X(z))); c.fill(); } }
  // arbres (couronnes vues du ciel)
  for (const t of W.trees || []) { const r = 2.6 * t.s * MS; c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(X(t.x) + 1.5, X(t.z) + 1.5, r, 0, 7); c.fill(); c.fillStyle = '#2f5a2a'; c.beginPath(); c.arc(X(t.x), X(t.z), r, 0, 7); c.fill(); c.fillStyle = '#4f7f3c'; c.beginPath(); c.arc(X(t.x) - r * .3, X(t.z) - r * .3, r * .5, 0, 7); c.fill(); }
  // routes : bordure sombre puis chaussée ; chemins piétons en pointillés
  c.lineCap = c.lineJoin = 'round';
  const path = r => { c.beginPath(); r.p.forEach(([x, z], i) => i ? c.lineTo(X(x), X(z)) : c.moveTo(X(x), X(z))); };
  for (const r of W.roads) if (!r.car) { path(r); c.setLineDash([3, 3]); c.strokeStyle = 'rgba(190,200,205,.55)'; c.lineWidth = Math.max(1.1, r.w * MS * .4); c.stroke(); }
  // v42 : escaliers piétons bien distincts des rues (marches dessinées en orange)
  c.setLineDash([]); for (const r of W.roads) if (/^Escaliers/.test(r.n || '')) { c.strokeStyle = '#e8a058'; c.lineWidth = 1.2; for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L, hw = Math.max(1.4, r.w * .45); for (let t = 0; t <= L; t += 1.6) { const x = ax + (bx - ax) * t / L, z = az + (bz - az) * t / L; c.beginPath(); c.moveTo(X(x - nx * hw), X(z - nz * hw)); c.lineTo(X(x + nx * hw), X(z + nz * hw)); c.stroke(); } } }
  c.setLineDash([]);
  for (const r of W.roads) if (r.car) { path(r); c.strokeStyle = '#0a0d10'; c.lineWidth = Math.max(2.5, r.w * MS * .8) + 2.5; c.stroke(); }
  for (const r of W.roads) if (r.car) { path(r); c.strokeStyle = r.w >= 9 ? '#f1e3c2' : '#d2c6ad'; c.lineWidth = Math.max(2.5, r.w * MS * .8); c.stroke(); }
  for (const b of W.bridges) { c.strokeStyle = '#9fe3ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(b.A[0]), X(b.A[1])); c.lineTo(X(b.B[0]), X(b.B[1])); c.stroke(); }
  c.strokeStyle = 'rgba(217,180,106,.6)'; c.lineWidth = 2; c.setLineDash([10, 6]); c.strokeRect(o - W.play * MS, o - W.play * MS, W.play * 2 * MS, W.play * 2 * MS); c.setLineDash([]);
  // noms de rues (une fois par nom, le long du plus long tronçon)
  const best = {}; for (const r of W.roads) { if (!r.n || !r.car && !/Escalier|Place/.test(r.n)) continue; let L = 0; for (let i = 1; i < r.p.length; i++) L += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]); if (L > 45 && (!best[r.n] || L > best[r.n].L)) best[r.n] = { r, L }; }
  STREETS.length = 0;
  for (const k in best) { const { r } = best[k], m = r.p.length >> 1, a = r.p[Math.max(0, m - 1)], b = r.p[Math.min(r.p.length - 1, m + 1)]; let ang = Math.atan2(b[1] - a[1], b[0] - a[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI; STREETS.push({ n: k, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, ang }); }
}
const STREETS = [];
const centreMapPois=()=>mainPoi(INT.list, [...liveVenueIcons('lausanne'),...toledoOldTuningIcons(),...aviationPoi(),...(W.cityPlaces39?.icons||[]),...(W.haltes43?.icons||[])],[]/* v56 Claude : « ? » bleus des annexes dessinés par carte.js */,GIVERS,flonTransportIcon());
let centrePoiName='';
function drawMini() {
  const cv = $('mini'), c = cv.getContext('2d'), s = cv.width, R = s / 2;
  c.save(); c.clearRect(0, 0, s, s); c.beginPath(); c.arc(R, R, R - 2, 0, 7); c.clip();
  // carte fixe, nord en haut ; seule la flèche tourne avec ta direction
  c.translate(R, R); const k = s / 300 * 1.1;
  c.scale(k, k);
  const dot = (x, z, col, r) => { c.fillStyle = col; c.beginPath(); c.arc((x - pl.x) * MS, (z - pl.z) * MS, r, 0, 7); c.fill(); };
  if (SCENE_MAP.active()) { // v39 : dans une ville de la Riviera, sa propre carte (et rien de Lausanne)
    if (SCENE_MAP.has()) { SCENE_MAP.mini(c, pl, MS); carteMini(c, dot, k, (R - 30) / k); } else { c.fillStyle = '#0b1014'; c.fillRect(-300, -300, 600, 600); }
  } else {
  c.drawImage(MAPC, -650 - pl.x * MS, -650 - pl.z * MS);
  drawRoute(c, (x, z) => [(x - pl.x) * MS, (z - pl.z) * MS], 5);
  for (const t of TRAFFIC) dot(t.x, t.z, '#7a8a96', 2.2);
  if (chaser) dot(chaser.x, chaser.z, '#5bb8dc', 4);
  for (const c of WANTED.cars) dot(c.x, c.z, T % .5 < .25 ? '#3a6aff' : '#ff3040', 4.5);
  for (const h of HOSTILES) if (!h.dead) dot(h.x, h.z, '#ff5a5a', 3.5);
  for (const d of DEALERS) if (d.x !== undefined) dot(d.x, d.z, '#ff9a5a', 4.5);
  for (const g of GIVERS) dot(g.x, g.z, '#e9b44c', 4);
  for (const r of RUELLES) { c.strokeStyle = '#000'; c.lineWidth = 1; dot(r.x, r.z, gangCol(S.ru?.[r.id]), 4); }
  if (SQ.courier && SQ.courier.state === 'ride') dot(SQ.courier.x, SQ.courier.z, '#ff5a5a', 5);
  carteMini(c, dot, k, (R - 30) / k); // v56 Claude : les points des modules deviennent des icônes (carte.js)
  for(const q of centreMapPois())if(Math.hypot(q.x-pl.x,q.z-pl.z)<160)drawPoi(c,q,(q.x-pl.x)*MS,(q.z-pl.z)*MS,10);
  if (marker) { const m = marker.userData; dot(m.x, m.z, '#ffd36a', 6); }
  if (missionCar && !pl.car) dot(missionCar.x, missionCar.z, '#5bb8dc', 4);
  }
  garagesMap(c, (x, z) => [(x - pl.x) * MS, (z - pl.z) * MS], 11, (R - 34) / k); parkingMap(c,(x,z)=>[(x-pl.x)*MS,(z-pl.z)*MS],8,(R-30)/k); palacesMap(c, (x, z) => [(x - pl.x) * MS, (z - pl.z) * MS], 11, blip);
  const walking=citeGuide?.walk;
  if(walking&&availableWalk()===walking){
    drawWalkOverlay(c,(x,z)=>[(x-pl.x)*MS,(z-pl.z)*MS],walking,citeGuide.step);
    const p=walking.stops[citeGuide.step],dx=(p.x-pl.x)*MS,dz=(p.z-pl.z)*MS,D=Math.hypot(dx,dz);
    if(D>R/k-32){const at=(R/k-32)/D;c.fillStyle='#abdbb4';c.beginPath();c.arc(dx*at,dz*at,7,0,7);c.fill();}
  }
  c.restore();
  // marqueur hors-champ (sur le bord, dans la bonne direction)
  if (marker && !SCENE_MAP.active()) {
    const m = marker.userData, a = Math.atan2(m.x - pl.x, -(m.z - pl.z)), d = Math.hypot(m.x - pl.x, m.z - pl.z) * MS * k;
    if (d > R - 44) { c.fillStyle = '#ffd36a'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.arc(R + Math.sin(a) * (R - 44), R - Math.cos(a) * (R - 44), 9, 0, 7); c.fill(); c.stroke(); }
  }
  // boussole : N E S O fixes sur le bord
  c.font = '700 34px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [t, ang] of [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['O', -Math.PI / 2]]) {
    const x = R + Math.sin(ang) * (R - 20), y = R - Math.cos(ang) * (R - 20);
    c.fillStyle = '#0b0e13d0'; c.beginPath(); c.arc(x, y, 18, 0, 7); c.fill();
    c.fillStyle = t === 'N' ? '#ff5a4a' : '#f4f1ea'; c.fillText(t, x, y + 1);
  }
  // flèche du joueur : la pointe indique où tu vas (caméra à pied, capot en voiture)
  const hd = heading();
  c.save(); c.translate(R, R); c.rotate(hd);
  c.fillStyle = '#ffffff'; c.strokeStyle = '#0b0e13'; c.lineWidth = 3; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(0, -24); c.lineTo(15, 15); c.lineTo(0, 7); c.lineTo(-15, 15); c.closePath(); c.stroke(); c.fill();
  c.fillStyle = '#ffd36a'; c.beginPath(); c.moveTo(0, -24); c.lineTo(6, -10); c.lineTo(-6, -10); c.closePath(); c.fill();
  c.restore();
}
// cap en radians, sens horaire depuis le nord (le nord = -z dans le monde)
function heading() {
  const fx = pl.car ? Math.sin(pl.car.h) : -Math.sin(yaw), fz = pl.car ? Math.cos(pl.car.h) : -Math.cos(yaw);
  return Math.atan2(fx, -fz);
}
const CAPS = ['NORD', 'NORD-EST', 'EST', 'SUD-EST', 'SUD', 'SUD-OUEST', 'OUEST', 'NORD-OUEST'];
function capName(h) { const i = Math.round(((h % (2 * Math.PI)) + 2 * Math.PI) / (Math.PI / 4)) % 8; return CAPS[i]; }
let profileTime=0,profileLast=null;
function updateProfileHUD(dt){
 if(S.state!=='play'||(profileTime-=dt)>0)return;
 profileTime=.42;
 if(syncProfile(S,rivieraProgress()).added>0)save(pl,pl.car);
 const v=profileView(S),el=$('hero-rank'),label=el.querySelector('span'),meter=el.querySelector('i');
 const title='Niv. '+v.level+' · '+v.rank;
 if(label.textContent!==title)label.textContent=title;
 if(el.dataset.pole!==v.pole)el.dataset.pole=v.pole;
 meter.style.width=v.percent+'%';
 el.title='XP '+v.xp+' · Karma '+(v.karma>0?'+':'')+v.karma+' · Téléphone → Profil';
 if(profileLast&&(v.level>profileLast.level||v.rank!==profileLast.rank)){
   el.classList.remove('profile-shift');void el.offsetWidth;el.classList.add('profile-shift');
 }
 profileLast=v;
}
let miniAccum = Infinity, miniRealm;
function updateHUD(dt) {
  updateProfileHUD(dt);
  $('money').textContent = 'CHF ' + S.money.toLocaleString('fr-CH');
  $('rank').textContent = RANKS[S.rank];
  $('clock').textContent = clockText() + ' · ' + ENV.names[ENV.weather];
  $('hp').style.width = S.hp + '%'; $('st').style.width = S.stamina + '%';
  const sp = pl.car ? Math.abs(pl.car.speed) * 3.6 : 0;
  $('speed').classList.toggle('hidden', !pl.car); $('speed').firstChild.nodeValue = Math.round(sp);
  if (pl.car) $('dmg').style.width = (100 - pl.car.damage) + '%';
  toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on');
  // La mini-carte redessine sa couche Canvas à 20 Hz sur mobile ; le jeu 3D ne change pas de cadence.
  const realm=trCur();
  miniAccum+=dt;
  if(!TOUCH || miniRealm!==realm || miniAccum>=.05-1e-6){
    drawMini();miniAccum=Number.isFinite(miniAccum)&&miniRealm===realm?Math.max(0,miniAccum-.05)%.05:0;miniRealm=realm;
  }
  if ($('perf')) $('perf').textContent = Math.round(perf.fps) + ' i/s · ' + perf.drawCalls + ' appels · ' + Math.round(perf.tris / 1000) + 'k tri · rés. ' + Math.round(perf.scale * 100) + '%';
}

// ---------------------------------------------------------------- entrées (clavier, souris, tactile)
const canvas = $('c');
let locked = false, runToggle = false;
addEventListener('keydown', e => {
  if(raceKey(e,true)||aviationKey(e,true))return;
  if(toledoMarinaOpen()){if(e.key==='Escape')closeToledoMarina();return;}
  if(S.state==='toledo-tune'||SHOWROOM.on)return;
  const k = e.key.toLowerCase(); keys[e.code] = true;
  if (S.state === 'title' || S.state === 'editor') return;
  if (S.state === 'cine') { if (k === 'enter' || k === ' ' || k === 'escape') endCine(); return; }
  if (e.key === 'Tab') { e.preventDefault(); if (S.state === 'play' && !dialogOpen()) { togglePhone(); if (PHONE.open) pl.act = 'phone'; } return; }
  if (PHONE.open) { if (k === 'escape') closePhone(); return; }
  if (dialogOpen()) { if (k === 'enter' || k === ' ' || k === 'e') { next(); e.preventDefault(); } if (k >= '1' && k <= '4') pickChoice(+k - 1); return; }
  if (S.state === 'pause') { if (k === 'escape' || k === 'p') closePause(); return; }
  if (S.state === 'map') { if (k === 'm' || k === 'escape') toggleMap(); return; }
  if (k === 'f') edge.car = true; if (k === 'e' && !e.repeat) edge.act = true; if (e.code === 'Space') { edge.jump = true; e.preventDefault(); }
  if (k === 'r') reload(); if (k === 'x') cycleWeapon(1); if (k >= '1' && k <= '5') { const id = WORDER[+k - 1]; if (weapState().owned.includes(id)) selectWeapon(id); }
  if (k === 'g') { if (hasTorch()) { eqState().torch = !eqState().torch; toast('Lampe ' + (eqState().torch ? 'allumée' : 'éteinte')); } else toast('Pas de lampe · Téléphone > Équipement'); }
  if (k === 't') { ENV.hour = (ENV.hour + 2) % 24; toast('Heure : ' + clockText()); }
  if (k === 'c') pl.crouch = !pl.crouch; if (k === 'v') toggleCam(); if (k === 'm') toggleMap(); if (k === 'l' && pl.car) pl.car.lights = !pl.car.lights;
  if (k === 'enter' && !TOUCH) { document.body.classList.toggle('pow-open'); if (document.body.classList.contains('pow-open')) document.exitPointerLock?.(); }
  if (k === 'p' || k === 'escape') { if (document.body.classList.contains('pow-open') && k === 'escape') { document.body.classList.remove('pow-open'); return; } openPause(); }
  { const PK = { Digit6: 'tele', Digit7: 'invis', Digit8: 'zap', Digit9: 'shield', Digit0: 'tk', KeyI: 'slow', KeyO: 'torn', KeyY: 'meteor', Backquote: 'grap', IntlBackslash: 'grap', Minus: 'net', Equal: 'rage' }; if (PK[e.code]) edge[PK[e.code]] = true; }
  if (k === 'b' && !e.repeat) queueFly(); if (k === 'n') edge.wave = true; if (k === 'u') edge.dash = true; if (k === 'h') edge.sup = true;
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) setRun(!runToggle);
});
addEventListener('keyup', e => { if(!raceKey(e,false)&&!aviationKey(e,false))keys[e.code] = false; });
// changement d'application ou d'onglet : on relâche toutes les commandes, on sauvegarde et on met en pause (repris de l'épisode 01 ChatGPT)
function releaseAll() { for (const k in keys) keys[k] = false; for (const k in edge) edge[k] = false; firing = aiming = false; for (const k in TB) TB[k] = false; JOY.id = LOOK.id = null; JOY.x = JOY.y = 0; const j = $('joy'); if (j) j.style.display = 'none'; }
addEventListener('blur', () => releaseAll());
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseAll(); if (S.state === 'play') { save(pl, pl.car); if (!PHONE.open && !dialogOpen()) openPause(); } } });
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
const edgeMap = { car: 'car', act: 'act', jump: 'jump', fly: 'fly', wave: 'wave', dash: 'dash', sup: 'sup', tele: 'tele', invis: 'invis', zap: 'zap', shield: 'shield', tk: 'tk', slow: 'slow', torn: 'torn', meteor: 'meteor', grap: 'grap', net: 'net', rage: 'rage', more: 'more' };
$('dialog').addEventListener('pointerdown', e => { if (!e.target.closest('.dch')) next(); });
$('btn-phone').onclick = () => { if (S.state === 'play' && !dialogOpen()) { togglePhone(); if (PHONE.open) pl.act = 'phone'; } };
$('btn-cam').onclick = () => toggleCam(); $('btn-map').onclick = () => toggleMap(); $('btn-menu').onclick = () => openPause();
function toggleCam() { if (pl.car) carCamInside = !carCamInside; else fp = !fp; }

// ---------------------------------------------------------------- pause / tableau de l'empire / carte
function openPause() { hideParkHUD();
  if (S.state !== 'play') return; S.state = 'pause'; document.exitPointerLock?.();
  $('pause').classList.remove('hidden');
  $('btn-room-exit').hidden=!INT.cur;
  $('emp-rank').textContent = 'Kaito · ' + RANKS[S.rank] + ' (' + (S.rank + 1) + '/10)';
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
  $('emp-sup').innerHTML = superPanel() + storyPanel() + activitiesPanel() + cityLifePanel() + glissePanel() + arenePanel() + arcadePanel() + paraPanel() + chroniquesPanel() + lieuxPanel() + metroPanel() + souvPanel(); $('btn-align').textContent = supState().align === 'hero' ? 'Passer Super-vilain' : 'Passer Super-héros';
  $('emp-mission').textContent = S.mission.id ? MISSIONS[S.mission.id].chapter + ' · ' + MISSIONS[S.mission.id].title : 'Chapitre 1 terminé';
}
function closePause() { $('pause').classList.add('hidden'); S.state = 'play'; }
$('btn-resume').onclick = closePause;
$('btn-room-exit').onclick = () => { if(INT.cur){closePause();requestInteriorExit();} };
$('btn-save').onclick = () => { toast(save(pl, pl.car) ? 'Partie sauvegardée' : 'Sauvegarde impossible', false); };
$('btn-wipe').onclick = () => { if (confirm('Effacer définitivement la sauvegarde locale ?')) { wipe(); location.reload(); } };
$('btn-repair').onclick = () => { const c = pl.car, pr = repairCost(c); if (!c || c.damage < 1 || S.money < pr) return; addMoneyLocal(-pr, 'Réparation véhicule'); c.damage = 0;
  const g = c.shell.geometry; if (g.userData.orig) { g.attributes.position.array.set(g.userData.orig); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
  careerState().repairs++; save(pl, c); closePause(); toast('Véhicule réparé'); };
$('btn-export').onclick = () => { if (!save(pl, pl.car)) return toast('Sauvegarde impossible', true); const data = load(); if (!data) return;
  const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = u; a.download = 'lausanne-sauvegarde.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); toast('Sauvegarde exportée'); };
$('btn-import').onclick = () => $('file-import').click();
const titleImport=document.createElement('button'); titleImport.type='button'; titleImport.className='btn'; titleImport.textContent='Importer une sauvegarde'; titleImport.onclick=()=>$('file-import').click(); $('btn-continue').after(titleImport);
$('file-import').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!d || d.v !== 1 || !Number.isFinite(d.money) || !d.mission || (d.mission.id!==null && typeof d.mission.id!=='string') || !Number.isInteger(d.mission.step) || d.mission.step<0 || !Array.isArray(d.mission.done) || (d.pos?.scene && d.pos.scene !== 'lausanne' && !LOCAL_SAVE_SCENES.includes(d.pos.scene))) throw 0; localStorage.setItem('loza-save-v1', JSON.stringify(d)); S.state='loading'; location.reload(); } catch (er) { toast('Fichier de sauvegarde invalide', true); } };
$('emp-sup').addEventListener('click', e => { const b = e.target.closest('[data-unlock]'); if (!b || b.disabled) return; if (unlockPower(b.dataset.unlock, b.dataset.how)) { $('emp-sup').innerHTML = superPanel() + storyPanel() + activitiesPanel() + cityLifePanel() + glissePanel() + arenePanel() + arcadePanel() + paraPanel() + chroniquesPanel() + lieuxPanel() + metroPanel() + souvPanel(); $('emp-money').textContent = 'CHF ' + S.money.toLocaleString('fr-CH'); } });
$('btn-align').onclick = () => { switchAlign(); $('emp-sup').innerHTML = superPanel() + storyPanel() + activitiesPanel() + cityLifePanel() + glissePanel() + arenePanel() + arcadePanel() + paraPanel() + chroniquesPanel() + lieuxPanel() + metroPanel() + souvPanel(); $('btn-align').textContent = supState().align === 'hero' ? 'Passer Super-vilain' : 'Passer Super-héros'; };
$('btn-weather').onclick = () => { const w = ['clair', 'brouillard', 'pluie', 'orage'], i = (w.indexOf(ENV.weather) + 1) % w.length; setWeather(w[i]); $('btn-weather').textContent = 'Météo : ' + ENV.names[w[i]]; };
$('btn-time').onclick = () => { ENV.hour = (Math.floor(ENV.hour / 3) * 3 + 3) % 24; $('btn-time').textContent = 'Heure : ' + clockText(); };
function toggleMap() { hideParkHUD();
  if (S.state === 'play') { S.state = 'map'; $('bigmap').classList.remove('hidden'); document.exitPointerLock?.(); BM.cx = pl.x; BM.cz = pl.z; drawBig(); }
  else if (S.state === 'map') { S.state = 'play'; $('bigmap').classList.add('hidden'); }
}
$('btn-closemap').onclick = toggleMap;
// grande carte : zoom, déplacement au doigt ou à la souris, toucher = poser un repère GPS
const BM = { z: 1.25, cx: 0, cz: 0, drag: null };
function bigSize() { const cv = $('bigc'), land = innerHeight < 500 && innerWidth > innerHeight, s = land ? Math.max(200, Math.min(innerWidth - 190, innerHeight - 18)) : Math.max(240, Math.min(innerWidth - 24, innerHeight - 110)); if (cv.width !== s) cv.width = cv.height = s; return s; }
let cityView = null, citeGuide = null;
const citeButton=$('bm-cite'), citeHUD=$('cite-cue');
const availableWalk=()=>SCENE_MAP.active()?SCENE_MAP.walk():W.citeWalk;
citeButton.onclick=()=>{
  const walk=availableWalk();if(!walk)return;
  if(citeGuide?.walk===walk){citeGuide=null;citeHUD.classList.add('hidden');}else{
    citeGuide={step:0,walk};
    const X=walk.points.map(a=>a[0]),Z=walk.points.map(a=>a[1]),lo=Math.min(...X),hi=Math.max(...X),top=Math.min(...Z),bottom=Math.max(...Z);
    BM.cx=(hi+lo)/2; BM.cz=(bottom+top)/2;
    BM.z=SCENE_MAP.active()?Math.max(.8,Math.min(5.8,(walk.mapSpan||1000)/(1.55*Math.max(50,hi-lo,bottom-top)))):2.25;
    toast('Balade · rejoins le point 1 : '+walk.stops[0].title);
  }
  drawBig();
};
function tickCiteGuide(){
 if(!citeGuide||W.inside||availableWalk()!==citeGuide.walk){citeHUD.classList.add('hidden');return;}
 const next=walkCue(citeGuide.walk,pl,citeGuide.step);
 citeGuide.step=next.step;
 if(next.done){citeGuide=null;citeHUD.classList.add('hidden');toast(next.text);return;}
 if(citeHUD.textContent!==next.text)citeHUD.textContent=next.text;
 citeHUD.classList.remove('hidden');
}
function drawBig() {
  const cv = $('bigc'), c = cv.getContext('2d'), s = bigSize();
  const walk=availableWalk(), activeWalk=!!walk&&citeGuide?.walk===walk;
  citeButton.classList.toggle('hidden',!walk);
  citeButton.setAttribute('aria-pressed',String(activeWalk));
  citeButton.textContent=activeWalk?'Arrêter la balade':SCENE_MAP.active()?'Balade locale':'Balade vers la Cité';
  if (SCENE_MAP.active()) {
    if (!SCENE_MAP.has()) { c.fillStyle = '#0b1014'; c.fillRect(0, 0, s, s); c.fillStyle = '#e9dfca'; c.font = '600 16px system-ui'; c.textAlign = 'center'; c.fillText('Pas de carte ici : ' + (SCENE_MAP.name() || ''), s / 2, s / 2); cityView = null; $('bm-info').textContent = ''; return; }
    cityView = SCENE_MAP.big(c, s, BM, pl, heading()); garagesMap(c, (x, z) => [s / 2 + (x - BM.cx) * cityView.ppm, s / 2 + (z - BM.cz) * cityView.ppm], 11); parkingMap(c,(x,z)=>[s/2+(x-BM.cx)*cityView.ppm,s/2+(z-BM.cz)*cityView.ppm],8); palacesMap(c, (x, z) => [s / 2 + (x - BM.cx) * cityView.ppm, s / 2 + (z - BM.cz) * cityView.ppm], 11, blip); carteBig(c, (x, z) => [s / 2 + (x - BM.cx) * cityView.ppm, s / 2 + (z - BM.cz) * cityView.ppm], s, BM.z); if(activeWalk)drawWalkOverlay(c,(x,z)=>[s / 2 + (x - BM.cx) * cityView.ppm,s / 2 + (z - BM.cz) * cityView.ppm],walk,citeGuide.step); $('bm-info').textContent = SCENE_MAP.name() + ' · ' + (activeWalk?walk.title:SCENE_MAP.info()); return;
  }
  cityView = null;
  const ppm = s / (W.play * 2.2) * BM.z; // pixels par mètre
  BM.cx = clamp(BM.cx, -380, 380); BM.cz = clamp(BM.cz, -380, 380);
  const P = (x, z) => [s / 2 + (x - BM.cx) * ppm, s / 2 + (z - BM.cz) * ppm];
  c.fillStyle = '#0b1014'; c.fillRect(0, 0, s, s);
  const k = ppm / MS; c.save(); c.translate(s / 2 - (650 + BM.cx * MS) * k, s / 2 - (650 + BM.cz * MS) * k); c.scale(k, k); c.drawImage(MAPC, 0, 0); c.restore();
  // noms de rues (selon le zoom)
  c.font = `600 ${Math.round(clamp(10 + BM.z * 1.2, 11, 15))}px Barlow Condensed, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  if (BM.z >= 1.5) for (const st of STREETS) { const [x, y] = P(st.x, st.z); if (x < -40 || y < -40 || x > s + 40 || y > s + 40) continue; c.save(); c.translate(x, y); c.rotate(st.ang); c.lineWidth = 3; c.strokeStyle = '#0b1014'; c.strokeText(st.n, 0, 0); c.fillStyle = '#e9dfca'; c.fillText(st.n, 0, 0); c.restore(); }
  drawRoute(c, P, Math.max(3, 3 * BM.z));
  if(activeWalk)drawWalkOverlay(c,P,walk,citeGuide.step);
  // quartiers et repères
  c.font = '700 16px Barlow Condensed, sans-serif';
  for (const key in PL) { const [x, y] = P(PL[key].x, PL[key].z); c.lineWidth = 4; c.strokeStyle = '#000'; c.strokeText(PL[key].name.toUpperCase(), x, y - 14); c.fillStyle = '#ffe9b8'; c.fillText(PL[key].name.toUpperCase(), x, y - 14); c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); }
  for(const p of WALK_GARDENS){
    const [x,y]=P(p.x,p.z);c.fillStyle='#426d45';c.strokeStyle='#182d20';c.lineWidth=2;
    c.beginPath();c.arc(x,y,8,0,7);c.fill();c.stroke();c.font='11px system-ui';c.fillStyle='white';c.fillText('🌳',x,y+.8);
    if(BM.z>=1.7){c.font='600 12px system-ui';c.strokeStyle='#0b1014';c.lineWidth=3;c.strokeText(p.name,x,y+17);c.fillStyle='#e4f0d9';c.fillText(p.name,x,y+17);}
  }
  c.font = '600 12px Barlow Condensed, sans-serif';
  for (const b of W.bridges) { const [x, y] = P((b.A[0] + b.B[0]) / 2, (b.A[1] + b.B[1]) / 2); c.lineWidth = 3; c.strokeStyle = '#000'; c.strokeText(b.name, x, y - 9); c.fillStyle = '#9fe3ff'; c.fillText(b.name, x, y - 9); }
  for (const d of DEALERS) if (d.x !== undefined) { const [x, y] = P(d.x, d.z); c.fillStyle = '#ff9a5a'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
  for (const g of GIVERS) { const [x, y] = P(g.x, g.z); c.fillStyle = '#e9b44c'; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); }
  for (const r of RUELLES) { const [x, y] = P(r.x, r.z); c.fillStyle = gangCol(S.ru?.[r.id]); c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); c.stroke(); c.lineWidth = 3; c.strokeText(r.id, x, y + 13); c.fillText(r.id, x, y + 13); }
  if (marker) { const [x, y] = P(marker.userData.x, marker.userData.z); c.fillStyle = '#ffc94a'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.arc(x, y - 16, 8, Math.PI * .8, Math.PI * 2.2); c.closePath(); c.fill(); c.stroke(); }
  garagesMap(c, P, 11); parkingMap(c,P,8); palacesMap(c, P, 11, blip);
  for(const q of centreMapPois()){const [x,y]=P(q.x,q.z);drawPoi(c,q,x,y,q.big?9:7,BM.z>=2.1);}
  carteBig(c, P, s, BM.z); // v56 Claude
  // joueur (flèche orientée)
  const [px, py] = P(pl.x, pl.z), h = pl.car ? camYaw() : yaw; c.save(); c.translate(px, py); c.rotate(heading()); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
  $('bm-info').textContent = ROUTE.pts ? 'Itinéraire : ' + (ROUTE.len >= 1000 ? (ROUTE.len / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(ROUTE.len / 10) * 10 + ' m') + (ROUTE.car ? ' en voiture' : ' à pied') : marker ? (centrePoiName?'GPS · '+centrePoiName:'Repère posé') : 'Touche la carte pour poser un repère GPS';
}
{
  const cv = $('bigc');
  const legend=$('poi-legend-list');
  legend.textContent=POI_LEGEND.map(([symbol,name])=>symbol+' '+name).join('  ·  ');
  $('mini').setAttribute('aria-label','Mini-carte : ouvrir la carte et sa légende');
  $('mini').addEventListener('click',()=>{if(S.state==='play'&&!PHONE.open&&!dialogOpen()&&!W.inside)toggleMap();});
  const toWorld = (ex, ey) => { const r = cv.getBoundingClientRect(), s = cv.width, ppm = s / (W.play * 2.2) * BM.z, u = (ex - r.left) / r.width * s, v = (ey - r.top) / r.height * s; return [BM.cx + (u - s / 2) / ppm, BM.cz + (v - s / 2) / ppm]; };
  const pts = new Map();
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); BM.drag = { x: e.clientX, y: e.clientY, moved: 0, d0: pts.size === 2 ? null : undefined }; });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !BM.drag) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (BM.drag.pd) BM.z = clamp(BM.z * d / BM.drag.pd, .8, 6); BM.drag.pd = d; BM.drag.moved = 99; drawBig(); return; }
    const r = cv.getBoundingClientRect(), ppm = (cityView ? cityView.ppm : cv.width / (W.play * 2.2) * BM.z) * r.width / cv.width;
    BM.cx -= (e.clientX - prev[0]) / ppm; BM.cz -= (e.clientY - prev[1]) / ppm; BM.drag.moved += Math.abs(e.clientX - prev[0]) + Math.abs(e.clientY - prev[1]); drawBig();
  });
  const up = e => { pts.delete(e.pointerId); if (BM.drag && BM.drag.moved < 8 && !pts.size && cityView) { const r = cv.getBoundingClientRect(), [x, z] = cityView.toWorld((e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height); const rr=12/cityView.ppm; const poi=SCENE_MAP.pickIcon(x,z,rr)||pickPoi(toledoOldTuningIcons(),x,z,rr); SCENE_MAP.setPin(poi?.x ?? x, poi?.z ?? z); toast(poi ? 'GPS · '+poi.name : 'Repère posé : le GPS te guide à pied par les rues'); setTimeout(drawBig, 900); drawBig(); } else if (BM.drag && BM.drag.moved < 8 && !pts.size) { const [x, z] = toWorld(e.clientX, e.clientY); if (Math.abs(x) < W.play + 30 && Math.abs(z) < W.play + 30) { const poi=pickPoi(centreMapPois(),x,z,12/(cv.width/(W.play*2.2)*BM.z)); const q = snapToCarRoad(x, z); const qq = poi || (Math.hypot(q.x - x, q.z - z) < 25 ? q : snapToWalk(x, z)); centrePoiName=poi?.name||'';setMarker(qq.x, qq.z, 0xffc94a); toast(poi?'GPS · '+poi.name:'Repère GPS posé'); routeTick(0, pl, marker.userData); drawBig(); } } if (!pts.size) BM.drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); BM.drag = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); BM.z = clamp(BM.z * (e.deltaY < 0 ? 1.2 : 1 / 1.2), .8, 6); drawBig(); }, { passive: false });
  $('bm-in').onclick = () => { BM.z = Math.min(6, BM.z * 1.4); drawBig(); }; $('bm-out').onclick = () => { BM.z = Math.max(.8, BM.z / 1.4); drawBig(); };
  $('bm-me').onclick = () => { BM.cx = pl.x; BM.cz = pl.z; drawBig(); };
  $('bm-clear').onclick = () => { if (SCENE_MAP.active()) SCENE_MAP.clearPin(); else { centrePoiName='';setMarker(); routeTick(0, pl, null); } drawBig(); };
}

// ---------------------------------------------------------------- cinématique d'introduction
let cineT = 0;
function endCine() { if (S.state !== 'cine') return; prologueAbort(); $('cine').classList.add('hidden'); S.state = 'play'; advance(); }
function cineCam(dt) {
  if (prologueCam(dt, camera, pl, endCine)) return;
  if (supState().intro28) { endCine(); return; }
  cineT += dt; const k = Math.min(1, cineT / 12), e = k * k * (3 - 2 * k);
  const a = 2.4 - e * 1.6, r = 260 - e * 200;
  camera.position.set(pl.x + Math.sin(a) * r, pl.y + 80 - e * 70, pl.z + Math.cos(a) * r);
  camera.lookAt(pl.x, pl.y + 2, pl.z);
  if (cineT > 12.5) endCine();
}

// ---------------------------------------------------------------- PlayerController
let carLook = 0, shake = 0, aimHold = 0, dotN = 0;
function camYaw() { return pl.car.h + Math.PI + carLook; }
function nearestCar(r) { let best = null, bd = r; for (const c of CARS) { if (c === chaser || c.npc || c.wreck || Math.abs((c.y??pl.y)-pl.y)>3) continue; const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < bd) { bd = d; best = c; } } return best; }
function enterCar(c) {
  if(claimParkingCar(c)){toast('Tu prends '+c.M.name);addWanted(1,'véhicule volé');}
  c.speedMul = perk('carMul');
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
  W.edgeBounds=activeMapEdge(trCur(),W);
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.KeyQ || keys.ArrowLeft ? 1 : 0);
  let my = (keys.KeyW || keys.KeyZ || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  if (JOY.id !== null) { mx = JOY.x; my = JOY.y; }
  if (PAD.on && (PAD.lx || PAD.ly || PAD.rt || PAD.lt)) { mx = PAD.lx; my = pl.car ? PAD.rt - PAD.lt : -PAD.ly; }
  if (PHONE.open) { mx = 0; my = 0; edge.car = edge.jump = false; }
  $('prompt').classList.add('hidden'); promptFn = null;
  if (pl.car) {
    pl.footSpeed = 0;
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
  // 12 déc. : vedette pilotable (campagne, chapitre IV)
  if (bateauDrive(dt, mx, my, { turbo: runToggle, act: edge.act })) { edge.act = false; pl.footSpeed = 0; return; }
  // v57 : vol panoramique en avion au-dessus de la ville (app Avion du téléphone)
  if (survolFly(dt, mx, my, { up: keys.Space || TB.jump || PAD.held.a, down: keys.KeyC || keys.ControlLeft || TB.car, turbo: runToggle, act: edge.act })) { edge.act = false; pl.footSpeed = 0; return; }
  // mode Super : le vol prend la main sur le déplacement à pied
  if (superFly(dt, mx, my, { up: keys.Space || TB.jump || PAD.held.a, down: keys.KeyC || keys.ControlLeft || TB.car, turbo: runToggle })) { pl.footSpeed = 0; if (!dialogOpen() && pl.act === 'talk') pl.act = 0; return; }
  // à pied : marche, course, sprint (bascule), accroupi, saut, interactions
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  // Radial dead zone and a single speed curve: thumb position is not squared.
  const l = Math.hypot(mx, my), trim = JOY.id !== null ? .13 : PAD.on ? .07 : 0;
  const travel = l > trim ? Math.min(1, (l - trim) / (1 - trim)) : 0;
  let dx = travel ? (fx * my + rx * mx) / l : 0, dz = travel ? (fz * my + rz * mx) / l : 0;
  const moving = travel > .015;
  const sprint = runToggle && travel > .32 && !pl.crouch && S.stamina > 2;
  const ss = sprint ? superRun(dt) : 0;
  const target = (pl.crouch ? 1.6 : sprint ? (ss || 7.6) : 4.4) * (ss ? travel : Math.pow(travel, 1.16));
  const prev = pl.footSpeed || 0, acceleration = (sprint ? 37 : 26) * dt;
  let sp = !moving ? 0 : ss ? target : prev + Math.max(-acceleration * 2, Math.min(acceleration, target - prev));
  pl.footSpeed = ss ? 0 : sp;
  const D = superDash(dt); if (D) { dx = D.x; dz = D.z; sp = D.sp; pl.footSpeed = 0; }
  if (sprint && !ss) { S.stamina = Math.max(0, S.stamina - dt * (14 - S.skills.endurance) * (1 - enduranceSave())); S.xp.endurance += dt; if (S.xp.endurance > 40 * (S.skills.endurance + 1)) { skillUp('endurance'); toast('Endurance +1'); } }
  else S.stamina = Math.min(100, S.stamina + dt * 9);
  if (S.stamina < 3 && runToggle) setRun(false);
  const x0 = pl.x, z0 = pl.z;
  const p = { x: x0 + dx * sp * dt, z: z0 + dz * sp * dt };
  resolve(p, .38, pl.y + .5);
  // pente trop raide : on glisse et on ralentit
  const ny = groundAt(p.x, p.z, pl.y + .6);
  if (pl.ground && ny - pl.y > .7) { p.x = pl.x; p.z = pl.z; }
  pl.x = p.x; pl.z = p.z;
  const pace = Math.max(0, Math.min(sp, Math.hypot(p.x - x0, p.z - z0) / Math.max(dt, .001)));
  const stepping = (moving || D) && pace > .10;
  const aimNow = (aiming || aimHold > 0) && !curWeapon().melee && !PHONE.open;
  if (aimNow || aimHold > 0) pl.h = yaw + Math.PI; else if (moving || D) pl.h = Math.atan2(dx, dz);
  if (edge.jump && pl.ground && !pl.crouch) { pl.vy = 5.2; pl.ground = false; }
  pl.vy -= 16 * dt; pl.y += pl.vy * dt;
  const gnd = groundAt(pl.x, pl.z, pl.y + .6);
  if (pl.y <= gnd) { pl.y = gnd; pl.vy = 0; pl.ground = true; } else if (pl.y - gnd > .25) pl.ground = false;
  pl.hm.g.visible = !fp; pl.hm.g.position.set(pl.x, pl.y, pl.z);
  let d = pl.h - pl.hm.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); pl.hm.g.rotation.y += d * Math.min(1, dt * 12);
  const anim = heroAnim(!pl.ground ? 'jump' : pl.act ? pl.act : aimNow ? 'aim' : pl.crouch ? (stepping ? 'crouchwalk' : 'crouch') : stepping ? (sprint && pace > 4.6 ? 'sprint' : pace > 2.55 ? 'run' : 'walk') : 'idle', ss); // v48 : poses de pouvoirs du héros
  const stride = anim === 'walk' ? pace / 1.85 : anim === 'run' ? pace / 4.2 : anim === 'crouchwalk' ? pace / 1.5 : 1;
  animate(pl.hm, anim, dt, Math.max(.45, Math.min(1.33, stride)));
  if (!dialogOpen() && pl.act === 'talk') pl.act = 0;
  // voiture proche
  const c = W.inside ? null : nearestCar(4);
  if (c && !promptFn) prompt('<b>F</b> monter dans ' + (c === missionCar ? 'la Valmont' : c.M.name), null);
  if (edge.car && c && !PHONE.open && !dialogOpen()) enterCar(c);
}

// ---------------------------------------------------------------- CameraController
let onceEdgeView=null;
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
function updateCamera(dt) {
  if (pl.car) {
    const c = pl.car;
    if (carCamInside) {
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      const sx = c.bike ? -.4 : .37; camera.position.set(c.x + fx * .1 + Math.cos(c.h) * sx, c.y + 1.25, c.z + fz * .1 - Math.sin(c.h) * sx); // v66 : place du conducteur (volant à gauche)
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
    { const tf = 62 + superFov(); if (!aiming && camera.fov !== tf) { camera.fov = lerp(camera.fov, tf, Math.min(1, dt * 4)); camera.updateProjectionMatrix(); } }
    const head = pl.y + (pl.crouch ? 1.0 : 1.6);
    if (fp) { camera.position.set(pl.x, head, pl.z); camera.lookAt(pl.x - Math.sin(yaw) * Math.cos(pitch) * 10, head + Math.sin(pitch) * 10, pl.z - Math.cos(yaw) * Math.cos(pitch) * 10); return; }
    camTgt.set(pl.x, head, pl.z);
    const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) + .15, Math.cos(yaw) * Math.cos(pitch));
    const aimC = aiming && !curWeapon().melee && !PHONE.open; let dist = aimC ? 2.1 : 4.2 + superCamDist() + survolCamDist() + bateauCamDist();
    const IN = W.inside, far = IN ? 90 : 16000; if (camera.far !== far) { camera.far = far; camera.updateProjectionMatrix(); } // v49 : en intérieur, la ville (40 m au-dessus) n'est plus dessinée
    if (IN) { dist = Math.min(dist, aimC ? 1.8 : 3.2); off.y = Math.min(off.y, .55); } // v49 : caméra plus proche dans les pièces
    if (aimC !== (camera.fov < 60) && (aimC || camera.fov < 60)) { camera.fov = aimC ? 50 : 62; camera.updateProjectionMatrix(); }
    for (let t = .5; t < dist; t += .25) { const x = camTgt.x + off.x * t, y = camTgt.y + off.y * t, z = camTgt.z + off.z * t; if (solidAt(x, z, y) || y < groundAt(x, z, y) + .2) { dist = Math.max(.6, t - .3); break; } }
    camPos.copy(camTgt).addScaledVector(off, dist);
    if (IN) { // v49 : la caméra reste dans la pièce (murs et plafond), même pendant le lissage
      const cx = (v, c, h) => Math.max(c - h, Math.min(c + h, v)), top = IN.y + (IN.H || 3.2) - .3;
      camPos.x = cx(camPos.x, IN.x, IN.hw - .4); camPos.z = cx(camPos.z, IN.z, IN.hd - .4); camPos.y = Math.max(IN.y + .4, Math.min(top, camPos.y));
      if (camTgt.y > top - .1) camTgt.y = top - .1;
      camera.position.lerp(camPos, Math.min(1, dt * 18));
      camera.position.x = cx(camera.position.x, IN.x, IN.hw - .3); camera.position.z = cx(camera.position.z, IN.z, IN.hd - .3); camera.position.y = Math.max(IN.y + .3, Math.min(top + .1, camera.position.y));
      if (pl.hm) { const near = camera.position.distanceTo(camTgt) < .75; if (near !== !!pl._camHid) { pl.hm.g.visible = !near; pl._camHid = near; } }
    } else { camera.position.lerp(camPos, Math.min(1, dt * 14)); if (pl._camHid) { pl._camHid = false; if (pl.hm) pl.hm.g.visible = true; } }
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
const jewelMinute=createJewelMinute({THREE,camera,S,makeHuman,animate,solidAt,
  commit:API.commitPosition,notify:toast,release:releaseAll,
  canAct:()=>S.state==='play'&&!API.busyUI()&&!W.inside&&!rivBusy(),
  karma:v=>{const s=supState();if(v!==undefined)s.karma=v;return s.karma||0;}
});
const petanque40=createPetanque40(THREE,S,API);
let lastMontreuxMusic=null;
const montreuxMusicApi={...API,busyUI:()=>!!promptFn||API.busyUI(),prompt:(line,fn)=>{if(!promptFn)prompt(line,fn);}};
function montreuxMusicTick(sc,dt){
 if(lastMontreuxMusic&&lastMontreuxMusic!==sc)
   clearMontreuxQuais39(lastMontreuxMusic);
 lastMontreuxMusic=sc?.id==='montreux'?sc:null;
 if(lastMontreuxMusic)tickMontreuxQuais39(lastMontreuxMusic,montreuxMusicApi,dt);
}
const nightActivityCache=new WeakMap();
let liveNightActivities=null;
function publicNightTick(sc,enabled=true){
 const key=sc||W,night=WORLD.night.value;
 if(!enabled||night<=.28||W.inside||PHONE.open||dialogOpen()){
  if(liveNightActivities)liveNightActivities.update({enabled:false});
  liveNightActivities=null;return;
 }
 let set=nightActivityCache.get(key);
 if(!set){
  const floor=sc?.floor||((x,z)=>groundAt(x,z,terrainH(x,z)+.5));
  const points=[];
  const put=(id,at,color,height)=>{
   if(!at||!at.slice(0,2).every(Number.isFinite))return;
   points.push({id,x:at[0],z:at[1],color,height});
  };
  if(sc?.park)put('football',sc.park.entry,0xabce9b,10);
  if(sc?.formalParkV40?.entry&&(!sc.park||Math.hypot(sc.formalParkV40.entry[0]-sc.park.entry[0],sc.formalParkV40.entry[1]-sc.park.entry[1])>22))put('jardin',sc.formalParkV40.entry,0xe3be91,9);
  const vevey=sc?.rivage?.sports?.modules;
  if(vevey?.basket)put('basket',vevey.basket.practice,0xedb586,9);
  if(vevey?.petanque)put('petanque',vevey.petanque.entry,0xeed091,8);
  if(sc?.montreuxQuais39?.music)put('rythme',sc.montreuxQuais39.music.place.entry,0xe9b4ab,12);
  if(!sc)for(const spot of W.cityPlaces39?.icons||[])put(spot.id,[spot.x,spot.z],0xe6cd9b,spot.id.endsWith('cite')?19:12);
  if(points.length)set=createPublicNightGuides(THREE,sc?.g||scene,points,{floor});
  if(set)nightActivityCache.set(key,set);
 }
 if(liveNightActivities&&liveNightActivities!==set)liveNightActivities.update({enabled:false});
 liveNightActivities=set||null;
 set?.update({night,player:pl,time:T});
}
let last = performance.now(), autosave = 0, menuT = 0, superPunchEdge = false;
function frame(now) {
  requestAnimationFrame(frame);
  if(document.hidden){last=now;return;}
  const raw = Math.min(1, (now - last) / 1000), dt = Math.min(.05, raw); last = now; T += dt;
  if(jewelMinute.cineActive() && jewelMinute.watch(raw)){publicNightTick(null,false);renderer.render(scene,camera);return;}
  if(S.state!=='play'){jewelMinute.hide();montreuxMusicTick(null,0);petanque40.reset();publicNightTick(null,false);}
  if(racingActive()){perfTick(raw);frameRacing(dt);return;}
  if(aviationActive()){perfTick(raw);frameAviation(dt);return;}
  if(toledoMarinaOpen())return;
  if(S.state==='toledo-tune'){renderer.render(scene,camera);return;}
  if(SHOWROOM.on){SHOWROOM.render(dt);return;}
  if(S.state==='play')perfTick(raw); padTick(dt); // images/s mesurées sur le temps réel
  const focus = pl.hm && S.state !== 'title' && S.state !== 'editor' ? new THREE.Vector3(pl.x, pl.y, pl.z) : new THREE.Vector3(PL.riponne?.x || 0, 30, PL.riponne?.z || 0);
  updateEnv(dt, focus);
  const wdt = S.state === 'play' ? dt * superTimeScale() : dt; // ralenti du temps (mode Super)
  if (W.signals && !trCur()) tickRoadSignals(W.signals,W.signals.time+wdt);
  updatePeds(wdt, focus, pl.car); updateTraffic(wdt, focus, pl.car);
  if (S.state === 'title' || S.state === 'editor') {
    if (mondesBlocking()) return; // mini-jeu plein écran : pas de rendu 3D derrière
    menuT += dt;
    if (S.state === 'editor' && preview) { const p = preview.g.position; camera.position.set(p.x + Math.sin(menuT * .3) * 3.2, p.y + 1.6, p.z + Math.cos(menuT * .3) * 3.2); camera.lookAt(p.x, p.y + 1.1, p.z); animate(preview, 'idle', dt); }
    else { const a = menuT * .04; camera.position.set(Math.sin(a) * 330, 120, Math.cos(a) * 330 + 40); camera.lookAt(0, 20, -20); }
    renderer.render(scene, camera); return;
  }
  if (S.state === 'cine') { cineCam(dt); if (pl.hm) { pl.hm.g.position.set(pl.x, pl.y, pl.z); animate(pl.hm, 'idle', dt); } renderer.render(scene, camera); return; }
  if (S.state === 'play') {
    if (pl.enterT > 0) pl.enterT -= dt;
    tickToledoParking(pl);
    updatePlayer(dt);
    missionTick(dt); updateChaser(dt); sideTick(dt, !!S.mission.id);
    weaponTick(dt); aimHold -= dt;
    const W0 = curWeapon(), trig = fireEdge || (firing && W0.auto) || (TB.fire && W0.auto);
    if (trig && !PHONE.open && !dialogOpen() && !pl.car && W0.melee && weapState().cur === 'poing') superPunchEdge = true;
    if (trig && !PHONE.open && !dialogOpen() && !pl.car) { if (fire(aiming)) { aimHold = W0.melee ? 0 : .6; if (W0.melee) pl.act = 0; if (!W0.melee && Math.hypot(pl.x - PL.flon.x, pl.z - PL.flon.z) < 130) flag('shotFlon'); } }
    fireEdge = false;
    routeTick(dt, pl, marker && marker.userData);
    tickCiteGuide();
    { const g = $('gpsd'), on = !!ROUTE.pts; g.classList.toggle('hidden', !on); if (on) { const d = Math.round(ROUTE.len / 10) * 10, t = 'GPS · ' + (d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d + ' m'); if (g.textContent !== t) g.textContent = t; } }
    updateWanted(wdt); updateHostiles(wdt); phoneTick(dt); cityTick(dt); gangTick(dt); careerTick(dt); eventTick(dt); updateTorch(pl, yaw);
    $('cross').classList.toggle('hidden', !(aiming && !curWeapon().melee) || PHONE.open || !!pl.car);
    { const d = $('dot'); if (d) { const show = !pl.car && !PHONE.open && !dialogOpen() && $('cross').classList.contains('hidden'); d.classList.toggle('hidden', !show); // v48 : point de visée
      if (show && (++dotN & 3) === 0) { const t = reticleTarget(curWeapon().melee ? 6 : (curWeapon().range || 40)); d.classList.toggle('tgt', !!t && t.kind !== 'civil'); d.classList.toggle('civ', !!t && t.kind === 'civil'); d.classList.toggle('act', !t && !!promptFn); } } }
    { const fists = weapState().cur === 'poing', busy = PHONE.open || dialogOpen();
      superTick(dt, { fly: edge.fly, wave: edge.wave, dash: edge.dash, toggle: edge.sup, tele: edge.tele, invis: edge.invis, zap: edge.zap, shield: edge.shield, tk: edge.tk, slow: edge.slow, torn: edge.torn, meteor: edge.meteor, grap: edge.grap, net: edge.net, rage: edge.rage, more: edge.more, laser: !busy && (keys.KeyJ || TB.laser || (aiming && fists)), ice: !busy && (keys.KeyK || TB.ice), punch: superPunchEdge, aimFists: aiming && fists && !busy }); superPunchEdge = false; storyTick(dt); activitiesTick(dt); cityLifeTick(dt); glisseTick(dt); lifeTick(dt); profesiaTick(dt); areneTick(dt); arcadeTick(dt); paralleleTick(dt); powers2Tick(dt); chroniquesTick(dt); lieuxTick(dt); metroTick(dt); detailsTick(); mondesTick(dt); }
    { const r = nearRu(pl.x, pl.z), t = '➤ ' + capName(heading()) + ' · ' + districtName() + (r ? ' · ' + r.id + ' ' + r.name + ' (' + ownerName(S.ru?.[r.id]) + ')' : ''); if ($('district').textContent !== t) $('district').textContent = t;
      const tt = turfText() || eventText(), te = $('turf'); te.classList.toggle('hidden', !tt); if (tt && te._t !== tt) { te._t = tt; te.querySelector('span').textContent = tt; te.querySelector('small').textContent = turfText() ? 'Ruelles' : 'Événement'; } }
    W.edgeBounds=activeMapEdge(trCur(),W);
    if(!W.inside&&limitMapEdge(pl,pl.car?1.6:.38,W.edgeBounds)) {
      if(pl.car){pl.car.x=pl.x;pl.car.z=pl.z;pl.car.g.position.set(pl.x,pl.y,pl.z);}
      else pl.hm?.g?.position.set(pl.x,pl.y,pl.z);
    }
    onceEdgeView??=makeEdgeView(THREE,scene);onceEdgeView(W.edgeBounds,pl,!!W.inside);
    vivantTick(dt); try { gourmandisesTick(dt); } catch (e) {} try { vieTick(dt); } catch (e) { if (!window.__vvErr) { window.__vvErr = String(e && e.stack || e); console.warn('vie des villes', e); } } try { parksTick(dt, pl); survolTick(dt); } catch (e) {} try { modeles3DTick(dt); } catch (e) { if (!window.__m3dErr) { window.__m3dErr = 1; console.warn("modèles 3D", e); } } try { IMM60.tick && IMM60.tick(pl.x, pl.z); } catch (e) {} try { g3Tick(pl.x, pl.z); } catch (e) {} trainsTick(dt); garagesTick(dt); bijouxTick(dt); palacesTick(); busTick(dt); communesTick(pl); ruellesTick(); flonTick(dt); souvTick(dt); sagaTick(dt); tutoTick(dt); salonsTick(dt); annexesTick(dt); carteTick(dt); try { sermentsTick(dt); } catch (e) { if (!window.__sermErr) { window.__sermErr = 1; console.warn('serments', e); } }
    tickPark(trCur(),API,S,dt,animate,addMoneyLocal,rivBusy());
    updateInteriors(dt);
    tickToledoMarina(trCur());
    const rivScene=trCur();
    if(S.state==='play'){
      tickRivieraAction(rivScene,API,S,dt);
      tickAviationPortal(rivScene);
      raceClubTick(rivScene);
      installRivieraAtelier(rivScene);
      const jewelPrompt=jewelMinute.tick(rivScene,jewelDoor('vevey'),pl,raw,!!W.inside);
      if(jewelPrompt)prompt(...jewelPrompt);
      montreuxMusicTick(rivScene,raw);
      petanque40.tick(rivScene,raw,{available:!promptFn});
      publicNightTick(rivScene);
      if(!rivScene&&!W.inside&&!promptFn&&!API.busyUI()) {
        const spot=W.haltes43?.interaction(pl)||W.cityPlaces39?.interaction(pl);
        if(spot)prompt('<b>E</b> '+spot.prompt,()=>say([{who:spot.title,txt:spot.read()}]));
      }
    }
    if (!promptFn) { const vp = viePrompt(); if (vp) prompt(...vp); } // v60 : habitués (vie-villes.js)
    if (edge.act && !edge.fly && (trCur()?.id !== 'ouchy' || !pl.fly) && promptFn) promptFn();
    autosave += dt; if (autosave > 30) { autosave = 0; save(pl, pl.car); }
    if (S.hp < 100) S.hp = Math.min(100, S.hp + dt * 1.5);
  }
  for (const c of CARS) if (!c.ai && !c.npc && c !== pl.car && c !== chaser && Math.abs(c.speed) > .1) driveCar(c, { thr: 0, steer: 0, hand: true }, dt);
  updateHeadlight(pl.car || null); updateUrban(dt, pl); updateMobilier(camera);
  if (S.state === 'play' || S.state === 'pause' || S.state === 'map') updateCamera(S.state === 'play' ? dt : 0);
  updateBarks(dt, pl, S.state !== 'play' || dialogOpen());
  updateHUD(dt);
  if (S.state === 'play') touchLabels();
  edge.car = edge.act = edge.jump = edge.fly = edge.wave = edge.dash = edge.sup = edge.tele = edge.invis = edge.zap = edge.shield = edge.tk = edge.slow = edge.torn = edge.meteor = edge.grap = edge.net = edge.rage = edge.more = false;
  if (SHOWROOM.on) SHOWROOM.render(dt); else renderer.render(scene, camera);
}


// ---------------------------------------------------------------- tactile v2 (téléphone) : deux gros boutons Action et Pouvoir, chacun avec son menu de choix
const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const ACTS = [['act', 'Interagir', 'E'], ['jump', 'Saut', '⤒'], ['run', 'Sprint', '»'], ['crouch', 'Accroupi', '▾'], ['car', 'Voiture', '🚗'], ['lights', 'Phares', '☀'], ['weap', 'Arme suiv.', '⟳'], ['reload', 'Recharger', 'R'], ['cam', 'Vue', '◎'], ['phone', 'Téléphone', '☏']];
const POWS = [['fly', 'Vol', 'vol'], ['laser', 'Laser', 'laser'], ['ice', 'Glace', 'glace'], ['wave', 'Onde', 'force'], ['speed', 'Super-vitesse', 'vitesse'], ['dash', 'Dash', 'vitesse'], ['tele', 'Téléport', 'tele'], ['invis', 'Invisible', 'invis'], ['zap', 'Foudre', 'zap'], ['shield', 'Bouclier', 'shield'], ['tk', 'Télékinésie', 'tk'],
  ['slow', 'Ralenti', 'slow'], ['torn', 'Tornade', 'torn'], ['meteor', 'Météore', 'meteor'], ['grap', 'Grappin', 'grap'], ['net', 'Filet', 'net'], ['rage', 'Rage', 'rage'], ['clone', 'Clones d’ombre', 'clone'], ['singul', 'Singularité', 'singul'], ['seisme', 'Frappe sismique', 'seisme'], ['aura', 'Aura de soin', 'aura'], ['eclair', 'Pas de l’éclair', 'eclair'], ['sup', 'Super ON/OFF', null]];
let actSel = lsGet('lzs-act', 'jump'), powSel = lsGet('lzs-pow', 'fly'), actHeld = null, powHeld = null;
if (!ACTS.some(a => a[0] === actSel)) actSel = 'jump'; if (!POWS.some(a => a[0] === powSel)) powSel = 'fly';
// ce que fait le bouton Action maintenant (contexte prioritaire : dialogue, véhicule, vol, interaction proposée)
function actNow() {
  if (dialogOpen()) return ['next', 'Suite'];
  if (pl.car) return Math.abs(pl.car.speed) < 5 ? ['exit', 'Sortir'] : ['brake', 'Frein'];
  if (pl.fly) return ['up', 'Monter'];
  const pr = $('prompt'); if (!pr.classList.contains('hidden') && pr.innerHTML.startsWith('<b>')) { const t = pr.textContent.replace(/^[EF]\s*/, ''); return [pr.innerHTML.startsWith('<b>F') ? 'car' : 'act', t.length > 14 ? t.slice(0, 13) + '…' : t]; }
  const a = ACTS.find(a => a[0] === actSel); return [a[0], a[1] + (a[0] === 'run' && runToggle ? ' ON' : a[0] === 'crouch' && pl.crouch ? ' ON' : '')];
}
function doAct(k, down) {
  if (!down) { if (k === 'jump' || k === 'brake' || k === 'up') TB.jump = false; return; }
  if (k === 'next') return next();
  if (k === 'jump' || k === 'brake' || k === 'up') { TB.jump = true; if (k === 'jump') edge.jump = true; return; }
  if (k === 'exit' || k === 'car') { edge.car = true; return; }
  if (k === 'act') { edge.act = true; return; }
  if (k === 'run') return setRun(!runToggle);
  if (k === 'crouch') { pl.crouch = !pl.crouch; return; }
  if (k === 'lights') { if (pl.car) pl.car.lights = !pl.car.lights; else toast('Phares : seulement en voiture'); return; }
  if (k === 'weap') return cycleWeapon(1);
  if (k === 'reload') return reload();
  if (k === 'cam') return toggleCam();
  if (k === 'phone') { if (S.state === 'play') { togglePhone(); if (PHONE.open) pl.act = 'phone'; } }
}
function queueFly() {
  if (S.state !== 'play' || W.inside || PHONE.open || dialogOpen()) return;
  if(['papa','maman'].includes(trCur()?.id)) {toast('Pas de vol dans les appartements',true);return;}
  const now = performance.now();
  if (pl._flightInput != null && now - pl._flightInput < 220) return;
  pl._flightInput = now;
  edge.fly = true; edge.act = false; edge.car = false;
}
function doPow(k, down) {
  if (k === 'laser' || k === 'ice') { TB[k] = down; return; }
  if (!down) return;
  if (k === 'speed') return setRun(!runToggle);
  if (k === 'fly') return queueFly();
  if (P2[k]) return firePower2(k);
  edge[k === 'sup' ? 'sup' : k] = true;
}
// barre de pouvoirs toujours visible (les 5 principaux) + « Plus » pour tous les autres
const PBAR = [['fly', '✈', 'VOL'], ['shield', '🛡', 'Bouclier'], // v48 : le Bouclier remplace le Turbo (demande de Toledo)
  ['wave', '◎', 'Onde'], ['laser', '☄', 'Laser'], ['ice', '❄', 'Glace'], ['more', '★', 'Plus']];
function powDown(k) {
  if (k === 'more') return openMenu('pow');
  if (!supState().on && k !== 'sup') { edge.sup = true; if (k==='fly') queueFly(); else toast('Pouvoirs activés'); return; }
  doPow(k, true);
}
let openMenu = () => {};
function buildTouch2() {
  const L = TOUCH ? $('touch') : $('hud'); // v46 : la bulle Pouvoirs existe aussi sur ordinateur
  const mk = (id, cls, html, parent = L) => { const d = document.createElement('div'); if (id) d.id = id; d.className = 'tbtn2 ' + cls; d.innerHTML = html; parent.appendChild(d); return d; };
  const bAct = mk('t-act', 'big', '<b>Action</b><small></small>');
  const sAct = mk('t-act-sel', 'sel', '☰');
  const hold = (el, fn) => {
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); engineAudio(false, 0, 0); if (S.state !== 'play') return; const k = fn(true); el.classList.add('press'); el._k = k; });
    const up = () => { el.classList.remove('press'); if (el._k) fn(false, el._k); el._k = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
  };
  hold(bAct, (down, k) => { if (down) { const a = actNow()[0]; doAct(a, true); return a; } doAct(k, false); });
  // barre de pouvoirs
  const bar = document.createElement('div'); bar.id = 'pbar'; L.appendChild(bar);
  const head = document.createElement('div'); head.id = 'pbar-h'; head.innerHTML = '<span>POUVOIRS</span><button type="button" id="pbar-onoff">ON</button>'; bar.appendChild(head);
  head.querySelector('button').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (S.state === 'play') edge.sup = true; });
  for (const [k, ic, n] of PBAR) {
    const b = mk('pb-' + k, 'pb', `<i>${ic}</i><span>${n}</span>`, bar);
    if (k === 'more') { b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('click', e => { e.stopPropagation(); if (S.state === 'play') openMenu('pow'); }); continue; }
    hold(b, (down, kk) => { if (down) { powDown(k); return k; } doPow(kk, false); });
  }
  // v25 : bouton « Pouvoirs » qui ouvre le panneau, et bouton ☰ pour Tél./Vue/Carte/Empire
  const tPow = document.createElement('div'); tPow.id = 't-pow'; tPow.innerHTML = '<i>⚡</i>POUVOIRS'; L.appendChild(tPow);
  tPow.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (S.state !== 'play') return; document.body.classList.remove('menu-open'); document.body.classList.toggle('pow-open'); });
  bar.addEventListener('pointerup', e => { const b = e.target.closest('.pb'); if (b && b.id !== 'pb-more') setTimeout(() => document.body.classList.remove('pow-open'), 220); });
  const tMenu = document.createElement('div'); tMenu.id = 't-menu'; tMenu.textContent = 'MENU'; $('hud').appendChild(tMenu);
  tMenu.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); document.body.classList.remove('pow-open'); document.body.classList.toggle('menu-open'); });
  $('topbtns').addEventListener('click', () => setTimeout(() => document.body.classList.remove('menu-open'), 50));
  const menu = document.createElement('div'); menu.id = 'tmenu'; menu.className = 'hidden'; document.body.appendChild(menu);
  openMenu = kind => {
    const list = kind === 'act' ? ACTS : POWS.filter(p => !['fly', 'shield', 'wave', 'laser', 'ice'].includes(p[0]) && (!p[2] || owned(p[2])));
    // v46 : ★ Plus = pouvoirs possédés + pouvoirs à débloquer (points de mission ou CHF), achetables directement ici
    const tok = supState().tokens || 0, shop = kind === 'pow' ? Object.entries(UNLOCKS).filter(([k]) => !owned(k)) : [];
    menu.innerHTML = `<div class="tm-h"><b>${kind === 'act' ? 'Choisis ton action' : 'Tous les pouvoirs'}</b><button type="button" class="tm-x">Fermer</button></div><div class="tm-g">` +
      list.map(([k, n]) => `<button type="button" data-k="${k}" class="${kind === 'act' && k === actSel ? 'cur' : ''}">${k === 'sup' ? (supState().on ? 'Couper les pouvoirs' : 'Activer les pouvoirs') : n}</button>`).join('') + '</div>' +
      (shop.length ? `<div class="tm-s"><b>★ À débloquer</b><span>${tok} point${tok > 1 ? 's' : ''} de pouvoir · CHF ${Math.round(S.money).toLocaleString('fr-CH')}</span></div><div class="tm-u">` +
        shop.map(([k, u]) => { const can = tok > 0 || S.money >= u.price; return `<button type="button" data-unlock="${k}" class="${can ? 'can' : 'lock'}"><b>${u.name}</b><small>${u.desc}</small><em>${tok > 0 ? 'Débloquer · 1 point' : 'CHF ' + u.price.toLocaleString('fr-CH')}</em></button>`; }).join('') + '</div>' : '') +
      (kind === 'pow' && pl.hm && pl.hm.angel ? `<div class="tm-s"><b>Tenue du héros</b><span>Kaito</span></div><div class="tm-g">` + HERO_STYLES.map((t, i) => `<button type="button" data-tenue="${i}" class="${pl.hm.angel.style === i ? 'cur' : ''}">${t.name}</button>`).join('') + '</div>' : '') +
      (kind === 'act' ? '<p>Le bouton Action s’adapte tout seul : Parler / Entrer quand c’est proposé, Frein ou Sortir en voiture, Monter en vol.</p>' : '<p>Touche un pouvoir pour le lancer. Les points de pouvoir se gagnent avec les promotions, les quêtes annexes et les missions.</p>');
    menu.classList.remove('hidden'); menu.dataset.kind = kind;
  };
  sAct.addEventListener('pointerdown', e => e.stopPropagation()); sAct.addEventListener('click', e => { e.stopPropagation(); if (S.state === 'play') openMenu('act'); });
  menu.addEventListener('pointerdown', e => { e.stopPropagation(); });
  menu.addEventListener('click', e => {
    if (e.target.closest('.tm-x')) { menu.classList.add('hidden'); return; }
    const te = e.target.closest('[data-tenue]'); if (te) { setHeroStyle(pl.hm, +te.dataset.tenue); toast('Tenue : ' + HERO_STYLES[+te.dataset.tenue].name); openMenu('pow'); return; }
    const u = e.target.closest('[data-unlock]'); if (u) { if (unlockPower(u.dataset.unlock, (supState().tokens || 0) > 0 ? 'token' : 'cash')) touchLabels(true); openMenu('pow'); return; }
    const b = e.target.closest('[data-k]'); if (!b) return;
    if (menu.dataset.kind === 'act') { actSel = b.dataset.k; lsSet('lzs-act', actSel); }
    else { const k = b.dataset.k; if (k === 'sup') edge.sup = true; else { powDown(k); setTimeout(() => doPow(k, false), 60); } }
    menu.classList.add('hidden'); document.body.classList.remove('pow-open'); touchLabels(true);
  });
  if (lsGet('lzs-tip', '') !== '3') setTimeout(() => { if (S.state === 'play') { toast('Tes super-pouvoirs : touche le bouton doré ⚡ POUVOIRS · ☰ en haut pour Tél., Carte, Empire'); lsSet('lzs-tip', '3'); } }, 9000);
}
let tlKey = '';
function touchLabels(force) {
  if (!$('t-pow')) return;
  const on = supState().on, a = actNow();
  const k = [a[1], runToggle, !!pl.fly, on, !!pl.car, ...PBAR.map(p => p[0] === 'more' || owned(({ fly: 'vol', shield: 'shield', wave: 'force', laser: 'laser', ice: 'glace' })[p[0]])), Math.ceil(FX.shield)].join('|');
  if (!force && k === tlKey) return; tlKey = k;
  $('t-act').querySelector('small').textContent = a[1];
  $('pbar').classList.toggle('off', !on); $('pbar-onoff').textContent = on ? 'ON' : 'OFF'; $('pbar-onoff').classList.toggle('off', !on);
  $('pb-fly').classList.toggle('on', !!pl.fly); $('pb-fly').querySelector('span').textContent = pl.fly ? 'ATTERRIR' : 'VOL';
  $('pb-shield').querySelector('span').textContent = FX.shield > 0 && on ? 'Bouclier ' + Math.ceil(FX.shield) + ' s' : 'Bouclier';
  $('pb-shield').classList.toggle('on', FX.shield > 0 && on);
  for (const [p, u] of [['fly', 'vol'], ['shield', 'shield'], ['wave', 'force'], ['laser', 'laser'], ['ice', 'glace']]) $('pb-' + p).classList.toggle('lock', !owned(u));
  // en vol : Saut = Monter, Auto = Descendre
  const fj = $('b-jump'), fc = $('b-car');
  if (fj) fj.innerHTML = pl.fly ? 'Monter' : pl.car ? 'Frein' : 'Saut';
  if (fc) fc.innerHTML = pl.fly ? 'Desc.' : pl.car ? 'Sortir' : 'Auto';
  $('pbar').classList.toggle('hidden', !!pl.car);
  const tp = $('t-pow'); if (tp) { tp.classList.toggle('fly', !!pl.fly); tp.style.display = pl.car ? 'none' : ''; }
}
buildTouch2();
// v25 : certaines vues (app Claude) peuvent retirer la classe « touch » du body : on la remet régulièrement
if (TOUCH) setInterval(() => { if (!document.body.classList.contains('touch')) document.body.classList.add('touch'); }, 1500);

boot().then(() => { try { // v41 : îlots du Flon, en évitant les lieux du jeu (bars, scène, arène, métro, places de mission, concessions)
    const av = []; for (const k in PL) av.push([PL[k].x, PL[k].z, 16]); for (const v of LIEUX_DBG.venues) av.push([v.x, v.z, (v.r || 4) + 10]);
    for (const p of AR_DBG.pads) av.push([p.x, p.z, 12]); for (const s of METRO_DBG.stations) av.push([s.x, s.z, 14]); for (const d of DEALERS) if (d.x != null) av.push([d.x, d.z, 16]);
    for (const o of INT.list) av.push([o.x, o.z, 9]); av.push([-186, 157, 10]);
    window.__FLON = buildFlon(av); } catch (e) { console.warn('flon', e); }
  // v42 : le MAD (porte sur la Rue de Genève) et le MAD Café (Place de l'Europe), avec leur intérieur
  try { addInterior('mad', FLON_DBG.madDoor); const c = addInterior('madcafe', null, { x: -186, z: 157 }, 28); if (c) madCafeTerrace(c); } catch (e) { console.warn('mad', e); }
  try { initArrivee(API); } catch (e) { console.warn('arrivee', e); } // v51
  try { initSalons(API); } catch (e) { console.warn('salons', e); } // v49 : QG du Capitaine, lounge du Flon, poste des tunnels, galerie d'Ouchy
  try { initSouvenirs(API); window.__SOUV = SOUV_DBG; } catch (e) { console.warn('souvenirs', e); }
  try { installHaltes43([...INT.list.map(t=>[t.x,t.z,5]),...METRO_DBG.stations.map(t=>[t.x,t.z,7]),
    ...LIEUX_DBG.venues.map(t=>[t.x,t.z,(t.r||4)+3])]); } catch(e) { console.warn('haltes Lausanne',e); }
  try { installLausanneTrees45([...INT.list.map(t=>[t.x,t.z,6]),...METRO_DBG.stations.map(t=>[t.x,t.z,9]),
    ...LIEUX_DBG.venues.map(t=>[t.x,t.z,(t.r||5)+6]),...Object.values(PL).map(t=>[t.x,t.z,7])]); } catch(e) { console.warn('bosquets Lausanne',e); }
  drawMapBase(); try { const c = MAPC.getContext('2d'), X = x => 650 + x * MS; c.fillStyle = '#5a5e64'; c.strokeStyle = 'rgba(0,0,0,.5)'; for (const [x, z, w, d] of FLON_DBG.blocks) { c.fillRect(X(x), X(z), w * MS, d * MS); c.strokeRect(X(x), X(z), w * MS, d * MS); } } catch (e) {} buildRouteGraph(); try { initBus(API); } catch (e) { console.warn('bus', e); } try { window.__COM = communesLausanne(API); } catch (e) { console.warn('communes', e); } try { window.__URB = buildUrban(); } catch (e) { console.warn('mobilier', e); } buildMobilier().catch(e => console.warn('mobilier réaliste', e)); try { initGfx(); window.__GFX = GFX_DBG; } catch (e) { console.warn('graphismes', e); } try { window.__RUE = buildRuelles(); } catch (e) { console.warn('ruelles', e); } });
window.__LZR = ROUTE; window.__FAM = FAMILLE_DBG;
window.__LZ = { snapWalk: (x, z) => snapToWalk(x, z), setMarkerXZ: (x, z) => { const q = snapToCarRoad(x, z); setMarker(q.x, q.z, 0xffc94a); }, toggleMapX: () => toggleMap(), EVENTS, careerState, SITES, PAD,  get marker() { return marker && marker.userData; }, DEALERS2: DEALERS, GIVERS, RUELLES, GANG: __gang, SQ, WANTED, HOSTILES, PHONE, togglePhone, fire, selectWeapon, deliverCar, get aiming() { return aiming; }, set aiming(v) { aiming = v; }, setYaw: v => { yaw = v; }, S, pl, W, CARS, PEDS, TRAFFIC, ENV, camera, renderer, scene, groundAt, terrainH, solidAt, advance, get missionCar() { return missionCar; }, enterCar, MAT_STATE, perf, setWeather };
