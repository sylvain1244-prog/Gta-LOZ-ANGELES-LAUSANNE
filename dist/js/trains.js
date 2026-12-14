import {installMaisonNacre} from './maison-nacre.js';
import {levelPocketGround,COURT_ANCHORS,roadClearance} from './clean-district.js';
import {cityEdge,shoreContact} from './map-edge.js';
import {streetGrade,stopLanding} from './street-grade.js';
import {standTrees45,plantWalks45,shoreline45} from './leman-realism45.js';
import {installMontreuxDebarcadere41} from './montreux-debarcadere41.js';
import {installFormalParkV40} from './community-parks.js';
import {installMontreuxQuais39} from './montreux-quais39.js';
import {installVeveyTerraces} from './vevey-terrasses.js';
import {installVeveyRivage} from './vevey-rivage.js';
import { arvelTexture, ARVEL_FOCUS } from './arvel-assets.js';
import {buildPocketUrbanism,tickPocketWalker} from './pocket-urbanism.js';
import {addRivieraBalises,rivieraBalisesTick} from './riviera-balises.js';
import {veveyPaving,planVeveyBays,drawVeveyBays} from './vevey-paves.js';
import {HOME_GARDEN_AREAS,HOME_GARDEN_PATHS,makeHomeGardens,homeGardenTick} from './chez-nous-gardens.js';
import {chenePlan,installSainteLuce,sainteLuceTick} from './sainte-luce.js';
import {veveyGareAreas,installVeveyGare,attachVeveyGare,veveyGareTick,detailedVeveyParking} from './vevey-gare.js';
import {regionalSurface,applyRegionalSurface,districtHeight} from './quarter-surfaces.js';
import {CFF_STAIRS,districtAreas,installPetitChene,petitCheneTick} from './petit-chene-quarter.js';
import {installToledoHall} from './toledo-hall.js';
import {planG3Replace,addG3Replaced,g3CityExtras,g3Taxis,g3AfterToledo} from './grab3d-ville.js';
import { planRoadSignals, renderRoadSignals, tickRoadSignals } from './road-signals.js';
import {installPark} from './community-parks.js';
import {attachRivieraShops} from './shops-riviera.js';
import {installLemanVenues,liveVenueIcons} from './leman-venues.js';
import {ensureJeweler} from './bijoux.js';
import {segmentKeys} from './road-audit.js';
import {makeCityWalk,markCityWalk} from './walk-network.js';
import {buildStairFinishes} from './street-finish.js';
import {gradeRoads,buildRoadDecks,rivieraRoads,bumpAudit,flattenAreas} from './routes-planes.js';
import {planRoadKit,buildRoadKit} from './routes-kit.js';
// v29 « Trains de la Riviera » : la gare de Lausanne (quais, marquises, train régional, tableau des départs),
// un trajet le long du Léman et des mini-villes construites depuis des données réelles
// (OpenStreetMap, swisstopo, registre des bâtiments GWR) : Montreux et Villeneuve.
// Chaque lieu est une scène « flottante » au-dessus de la carte (même principe que LA 2100) :
// sols via W.floats, collisions via W.xSolids (polygones des bâtiments réels).
import { THREE, scene, clamp, Q } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, groundAt, solidAt, terrainH } from './world.js';
import { smoothGrid, footprintFrozen } from './terrain-lisse.js';
import { PL } from './mission.js';
import { S, addMoney } from './game.js';
import { makeHuman, animate } from './human.js';
import { palmGeos } from './futur.js';
import { ENV } from './env.js';
import { MAT } from './materials.js';
import { rivMapDots, rivTarget } from './riviera.js';
import { buildCityMap, drawCityMini, drawCityBig } from './citymap.js';
import { communesCity } from './communes.js';
import { buildGare as buildGareCff, gareFilter, gareTick, GARE_AXIS, gareHasRailBed } from './gare.js';
import { buildRivBuildings } from './batiments.js';
import { brand, rivieraInit, rivieraBuild, rivieraEnter, rivieraLeave, rivieraTick, rivBusy } from './riviera.js';

let cffSign = null;
let A = null, ready = false, ov = null, ride = null, cur = null, totem = null, hooked = false, home = null;
const SC = {
  gare: { id: 'gare', name: 'Gare de Lausanne', Y: 1500 },
  montreux: { id: 'montreux', name: 'Montreux', Y: 2000, file: 'data/riviera/montreux.json', min: 21, price: 9, line: 'RE' },
  villeneuve: { id: 'villeneuve', name: 'Villeneuve', Y: 2400, file: 'data/riviera/villeneuve.json', min: 27, price: 10, line: 'R' },
  vevey: { id: 'vevey', name: 'Vevey', Y: 4000, file: 'data/riviera/vevey.json', min: 14, price: 8, line: 'RE' },
  // v39 : le vrai quartier de la gare CFF (même repère que Lausanne), on y descend à pied par le sud de la ville
  cff: { id: 'cff', name: 'Lausanne', Y: 4400, file: 'data/riviera/lausanne_gare.json', lift: 40, quartier: true },
};
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .7, metalness: o.m ?? 0, ...o.x });
function ctex(w, h, fn, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = 4; return t; }
export function label(txt, col = '#ffffff', bg = 'rgba(10,14,22,.82)', w = 8) {
  const t = ctex(512, 96, (x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.strokeStyle = col; x.lineWidth = 4; x.strokeRect(4, 4, W - 8, H - 8); let s = 54; x.font = `800 ${s}px system-ui,sans-serif`; while (x.measureText(txt).width > W - 30 && s > 18) { s -= 2; x.font = `800 ${s}px system-ui,sans-serif`; } x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, W / 2, H / 2 + 2); });
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); m.scale.set(w, w * 96 / 512, 1); return m;
}
function slice(g, grp) { // extrait un groupe (faces du toit ou murs) d'une géométrie non indexée
  const o = new THREE.BufferGeometry(), s = grp.start, n = grp.count;
  for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; o.setAttribute(k, new THREE.BufferAttribute(a.array.slice(s * a.itemSize, (s + n) * a.itemSize), a.itemSize)); }
  return o;
}
function paint(g, col) { const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const bbOf = p => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } return [a, b, c, d]; };

// ------------------------------------------------------------------ décor commun : lac, montagnes autour, ciel bas
export function alpsTex(seed) {
  return ctex(2048, 256, (x, W, H) => {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    let r = seed; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
    for (const [base, amp, col, snow] of [[150, 110, '#6d7f96', true], [190, 60, '#3d5a3a', false]]) {
      x.beginPath(); x.moveTo(0, H); let y = base; for (let i = 0; i <= W; i += 16) { y = clamp(y + (rnd() - .5) * 38, base - amp, H - 30); x.lineTo(i, y); } x.lineTo(W, H); x.closePath(); x.fillStyle = col; x.fill();
      if (snow) { x.save(); x.clip(); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(0, 0, W, base - amp * .45); x.restore(); }
    }
  });
}
export function backdrop(g, Y, lake, seed) {
  if (lake) { const w = new THREE.Mesh(new THREE.CircleGeometry(4200, 64).rotateX(-Math.PI / 2), std(0x2b5d7a, { r: .12, m: .25 })); w.position.y = Y + .1; g.add(w); }
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(3200, 3200, 900, 64, 1, true), new THREE.MeshBasicMaterial({ map: alpsTex(seed), transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  ring.position.y = Y + 330; g.add(ring);
}

// ------------------------------------------------------------------ la gare de Lausanne
function facadeTex() {
  return ctex(1024, 160, (x, W, H) => {
    x.fillStyle = '#d9cfb4'; x.fillRect(0, 0, W, H); x.fillStyle = '#c9bd9e'; for (let y = 0; y < H; y += 10) x.fillRect(0, y, W, 1);
    for (let i = 0; i < 22; i++) { const X = 20 + i * 45; x.fillStyle = '#2a3240'; x.beginPath(); x.moveTo(X, 130); x.lineTo(X, 70); x.arc(X + 14, 70, 14, Math.PI, 0); x.lineTo(X + 28, 130); x.fill(); x.fillStyle = '#ffd98a55'; x.fillRect(X + 3, 80, 22, 46); x.fillStyle = '#2a3240'; x.fillRect(X + 2, 20, 24, 30); }
    x.fillStyle = '#b8ab8a'; x.fillRect(0, 56, W, 6); x.fillRect(0, 134, W, 8);
  }, true);
}
function trainTex() {
  return ctex(512, 128, (x, W, H) => {
    x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, W, H); x.fillStyle = '#c8102e'; x.fillRect(0, 92, W, 36); x.fillRect(0, 0, W, 8);
    x.fillStyle = '#1a2230'; for (let i = 0; i < 9; i++) { x.fillRect(16 + i * 55, 20, 40, 24); x.fillRect(16 + i * 55, 56, 40, 24); }
    x.fillStyle = '#8a95a3'; for (const d of [60, 400]) x.fillRect(d, 16, 34, 74);
    x.fillStyle = '#fff'; x.font = '800 18px system-ui'; x.fillText('RÉGIO LÉMAN', 200, 116);
  });
}
function boardTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const draw = () => { const x = c.getContext('2d'); x.fillStyle = '#0a1f5c'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#fff'; x.font = '800 26px system-ui'; x.fillText('Départs · Departures', 16, 34);
    const h = ENV.hour || 12, fmt = m => { const t = (Math.floor(h * 60) + m) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
    const rows = [['RE', 'Montreux', 4, '1'], ['R', 'Villeneuve', 9, '1'], ['RE', 'Montreux', 19, '1'], ['R', 'Villeneuve', 24, '1']];
    x.font = '700 24px system-ui'; rows.forEach(([l, d, m, v], i) => { const y = 78 + i * 44; x.fillStyle = '#fff'; x.fillText(fmt(m), 16, y); x.fillStyle = '#c8102e'; x.fillRect(100, y - 22, 44, 28); x.fillStyle = '#fff'; x.fillText(l, 106, y); x.fillText(d, 160, y); x.fillText('voie ' + v, 410, y); });
    t.needsUpdate = true; };
  draw(); t.userData.draw = draw; return t;
}
function buildGare() {
  const sc = SC.gare, Y = sc.Y, g = new THREE.Group(); g.name = 'gare-lausanne'; scene.add(g);
  const solids = [], add = (m, x, y, z) => { m.position.set(x, Y + y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  backdrop(g, Y - 60, true, 7);
  // sol : parvis, quais et voies (tout de plain-pied pour marcher sans marche)
  const ground = add(new THREE.Mesh(new THREE.PlaneGeometry(700, 400).rotateX(-Math.PI / 2), std(0x5a5e66, { r: .9 })), 0, -.02, -20); ground.castShadow = false;
  const quai = std(0xb8b4aa, { r: .85 }), edge = std(0xf2d22a, { r: .6 });
  for (const [z, w] of [[-10, 8], [4, 8]]) { add(new THREE.Mesh(new THREE.BoxGeometry(220, .06, w), quai), 0, .01, z); for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(220, .07, .25), edge), 0, .02, z + s * (w / 2 - .5)); }
  const bed = std(0x5a4a3a, { r: 1 }), rail = std(0x9aa0a8, { m: .9, r: .3 }), sleeper = std(0x3a3430);
  for (const z of [-3, 11]) { add(new THREE.Mesh(new THREE.BoxGeometry(320, .04, 4), bed), 0, .005, z); for (const s of [-.72, .72]) add(new THREE.Mesh(new THREE.BoxGeometry(320, .14, .1), rail), 0, .09, z + s);
    const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(.25, .08, 2.6), sleeper, 400); const M = new THREE.Matrix4(); for (let i = 0; i < 400; i++) { M.makeTranslation(-160 + i * .8, Y + .05, z); sl.setMatrixAt(i, M); } g.add(sl); }
  // bâtiment voyageurs : longue façade beige à arcades, horloge et lettres LAUSANNE
  const ft = facadeTex(); ft.repeat.set(1, 1);
  const bm = [std(0xcfc4a6), std(0xcfc4a6), std(0x7a6a5a), std(0xcfc4a6), new THREE.MeshStandardMaterial({ map: ft, roughness: .8 }), std(0xcfc4a6)];
  const bld = add(new THREE.Mesh(new THREE.BoxGeometry(150, 16, 20), bm), 0, 8, -24); solids.push({ x: 0, z: -24, hw: 75, hd: 10, y0: Y, top: Y + 16 });
  const roof = add(new THREE.Mesh(new THREE.BoxGeometry(152, 1.2, 22), std(0x5a6470, { m: .4 })), 0, 16.6, -24);
  const sign = add(new THREE.Mesh(new THREE.PlaneGeometry(40, 4.4), new THREE.MeshBasicMaterial({ map: ctex(1024, 112, (x, W, H) => { x.fillStyle = '#1a1a1a'; x.font = '700 96px Georgia,serif'; x.textAlign = 'center'; x.fillText('LAUSANNE', W / 2, 92); }), transparent: true })), 0, 13.2, -13.9);
  const clock = add(new THREE.Mesh(new THREE.CircleGeometry(1.6, 40), new THREE.MeshBasicMaterial({ map: ctex(256, 256, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 10; x.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; x.fillStyle = '#111'; x.fillRect(128 + Math.sin(a) * 100 - 5, 128 - Math.cos(a) * 100 - 14, 10, 28); } }) })), 24, 11, -13.85);
  const hands = [new THREE.Mesh(new THREE.PlaneGeometry(.14, 1.1).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: 0x111111 })), new THREE.Mesh(new THREE.PlaneGeometry(.1, 1.45).translate(0, .68, 0), new THREE.MeshBasicMaterial({ color: 0x111111 })), new THREE.Mesh(new THREE.PlaneGeometry(.05, 1.4).translate(0, .6, 0), new THREE.MeshBasicMaterial({ color: 0xc8102e }))];
  hands.forEach((h, i) => { h.position.set(24, Y + 11, -13.8 + i * .01); g.add(h); });
  // marquises : colonnes et toit vitré au-dessus des quais
  const col = std(0x3a5a4a, { m: .5, r: .4 }), glass = new THREE.MeshStandardMaterial({ color: 0xa8c8d8, transparent: true, opacity: .45, roughness: .1, metalness: .2, depthWrite: false, side: THREE.DoubleSide });
  const cols = []; for (const z of [-10, 4]) for (let x = -96; x <= 96; x += 12) { const c = new THREE.CylinderGeometry(.18, .22, 6, 8); c.translate(x, Y + 3, z); cols.push(c); solids.push({ x, z, r: .3, y0: Y, top: Y + 6 }); }
  add(new THREE.Mesh(mergeGeometries(cols), col), 0, 0, 0).position.set(0, 0, 0);
  for (const z of [-10, 4]) { const r = add(new THREE.Mesh(new THREE.BoxGeometry(200, .12, 9), glass), 0, 6.1, z); r.rotation.x = .06; add(new THREE.Mesh(new THREE.BoxGeometry(200, .3, .3), col), 0, 6, z - 4.5); add(new THREE.Mesh(new THREE.BoxGeometry(200, .3, .3), col), 0, 6.3, z + 4.5); }
  // tableau des départs et panneaux de voie
  const bt = boardTex(); const board = add(new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ map: bt })), -8, 3.4, -13.8);
  for (const [v, z] of [['1', -6.4], ['2', 7.6]]) for (const x of [-60, 0, 60]) { const s = label('Voie ' + v, '#ffffff', '#0a1f5c', 2.6); s.position.set(x, Y + 4.6, z); g.add(s); }
  // le train régional à double étage, en voie 1
  const tm = [std(0xeeeeee, { r: .4 }), std(0xeeeeee, { r: .4 }), std(0x2a2a2a), std(0x2a2a2a), new THREE.MeshStandardMaterial({ map: trainTex(), roughness: .4 }), new THREE.MeshStandardMaterial({ map: trainTex(), roughness: .4 })];
  const train = new THREE.Group(); g.add(train);
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(25.5, 4.4, 2.9), [tm[0], tm[1], tm[2], tm[3], tm[4], tm[5]]); c.position.set(-39 + i * 26, Y + 2.5, -3); c.castShadow = true; train.add(c); solids.push({ x: -39 + i * 26, z: -3, hw: 12.9, hd: 1.5, y0: Y, top: Y + 4.7 }); }
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.2, 2.9), std(0xc8102e, { r: .35 })); nose.position.set(-53.2, Y + 2.4, -3); nose.rotation.z = .25; train.add(nose);
  // voyageurs qui attendent
  const riders = []; for (let i = 0; i < 10; i++) { const h = makeHuman({ skin: i % 6, hair: i % 8, hairCol: i % 9, beard: i % 3 === 0 ? 1 : 0, build: i % 3, outfit: (i * 5) % 13, shoes: i % 3, watch: false, chain: false, body: i % 2, hat: 0, glasses: 0, face: false });
    h.g.position.set(-70 + i * 15 + (i % 2) * 3, Y, i % 2 ? -9 : 4.5); h.g.rotation.y = i % 2 ? 0 : Math.PI; g.add(h.g); riders.push(h); }
  const light = new THREE.HemisphereLight(0xffffff, 0x445566, .4); g.add(light);
  const spot = { x: 0, z: -12.5 }, door = { x: -20, z: -6.2 }, exit = { x: 0, z: -13.2 };
  g.visible = false;
  return Object.assign(sc, { g, solids, riders, board: bt, hands, spawn: { x: 6, z: -8 }, door, exit, floor: (x, z) => Math.abs(x) < 340 && z > -220 && z < 180 ? Y : null });
}

// ------------------------------------------------------------------ mini-villes réelles (Montreux, Villeneuve)
function wallTex() {
  return ctex(128, 128, (x, W, H) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#c9c9c9'; x.fillRect(0, 118, W, 10);
    x.fillStyle = '#3a4656'; x.fillRect(38, 26, 52, 64); x.fillStyle = '#6f8396'; x.fillRect(42, 30, 20, 56); x.fillRect(66, 30, 20, 56);
    x.fillStyle = '#e8e8e8'; x.fillRect(34, 90, 60, 6);
    x.fillStyle = '#5a7a5a'; x.fillRect(22, 26, 14, 64); x.fillRect(92, 26, 14, 64);
  }, true);
}
// v33 : les tours de la Route d'Arvel d'après la photo de Toledo : bleu ciel, bandeaux blancs, stores rayés bleus
function towerTex() {
  return ctex(128, 128, (x, W, H) => {
    x.fillStyle = '#62b4e4'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#f2f6f8'; x.fillRect(0, 22, W, 14); x.fillRect(0, 98, W, 8);
    x.fillStyle = '#2c3c4c'; x.fillRect(14, 50, 40, 46); x.fillRect(74, 50, 40, 46); x.fillStyle = '#8aa8bc'; x.fillRect(18, 54, 15, 38); x.fillRect(58 - 20, 54, 14, 38); x.fillRect(78, 54, 15, 38); x.fillRect(96, 54, 14, 38);
    for (let i = 0; i < 10; i++) { x.fillStyle = i % 2 ? '#f2f6f8' : '#2a64b8'; x.fillRect(12 + i * 4.4, 36, 4.4, 12); x.fillRect(72 + i * 4.4, 36, 4.4, 12); }
    x.fillStyle = '#dde6ea'; x.fillRect(10, 96, 108, 3);
  }, true);
}
// façades de la Riviera : crème et ocre Belle Époque, roses et jaunes pastel, gris-bleu, vert d'eau, blanc cassé
const FACADE = [0xf2e6c8, 0xe9dcc0, 0xf4eee2, 0xead2b8, 0xe6d6a8, 0xf0e0d0, 0xdcd4c4, 0xf6f2ea, 0xe8c8a8, 0xf0d0c8, 0xf2e2a0, 0xd8e2e6, 0xd6e6d2, 0xe8d8e8, 0xf4c8a0, 0xc8d4dc];
const COLMAP = { white: 0xf4f2ec, beige: 0xe6d6b0, cream: 0xf2e6c8, yellow: 0xf0dc8a, orange: 0xf0b070, pink: 0xf0c8c8, red: 0xc86a5a, brown: 0x9a7a5a, grey: 0xb8b8b4, gray: 0xb8b8b4, blue: 0x5a86c8, lightblue: 0xb8d0e8, green: 0xa8c8a0, ochre: 0xd8a858, salmon: 0xf0a890 };
function buildCity(sc, D) {
  const Y = sc.Y, g = new THREE.Group(); g.name = 'ville-' + sc.id; scene.add(g);
  const G = {...D.grid,h:Float32Array.from(D.grid.h)}, step = G.step, nx = G.nx, nz = G.nz;
  try { const fz57 = footprintFrozen(G, D.buildings); sc.smooth57 = smoothGrid(G, (i, j) => fz57(i, j) || G.h[j * G.nx + i] < 1.2); } catch (e) { console.warn("lissage", sc.id, e); } // rive du lac gardée // v57 : plus de vagues de terrain entre les immeubles
  const hAt = (x, z) => { const fx = (x - G.x0) / step, fz = (z - G.z0) / step; if (fx < 0 || fz < 0 || fx > nx - 1 || fz > nz - 1) return null; const i = Math.min(nx - 2, fx | 0), j = Math.min(nz - 2, fz | 0), u = fx - i, v = fz - j, H = G.h;
    return (sc.quartier||['vevey','montreux','villeneuve'].includes(sc.id)) ? districtHeight(H[j*nx+i],H[j*nx+i+1],H[(j+1)*nx+i],H[(j+1)*nx+i+1],u,v) : (H[j*nx+i]*(1-u)+H[j*nx+i+1]*u)*(1-v)+(H[(j+1)*nx+i]*(1-u)+H[(j+1)*nx+i+1]*u)*v; };
  const hz = (x, z) => hAt(x, z) ?? 0;
  const originalRoads=D.roads||[];
  sc.mapEdge=cityEdge(sc.id,G);
  sc.roadGrade=streetGrade(G,originalRoads,hAt,{city:sc.id,rails:D.rail||[]});
  if(sc.quartier){
    const inFoot=(x,z)=>D.buildings.some(o=>o.p?.length>2&&inPoly(o.p,x,z));
    const p=(x,z)=>hAt(x,z);
    sc.cleanCourts=levelPocketGround(G,originalRoads,{floor:p,clear:(x,z,r)=>[[0,0],[-r,0],[r,0],[0,-r],[0,r]].every(([a,b])=>!inFoot(x+a,z+b)),
      anchors:COURT_ANCHORS.cff,blocked:[[-169,426,9],[-138,437,8],[-139,453,7]],bounds:[-189,-105,395,454],id:'cff'});
    if(sc.cleanCourts.length)sc.courtDecor=buildPocketUrbanism(THREE,g,'cff',{plan:sc.cleanCourts,floor:(x,z)=>Y+hz(x,z)});
  }
  // v67 : profils en long lissés, relief aplani sous les chaussées et trottoirs (routes-planes.js)
  try{
    const fzR=footprintFrozen(G,D.buildings||[]),list=rivieraRoads(originalRoads);
    const before=bumpAudit(list,hz);
    // places, parvis et parkings plans (devant Chez nous : le parvis du Petit-Chêne et les parkings du quartier)
    const flatAreas=[...(sc.quartier?districtAreas(GARE_AXIS).filter(a=>/court|parking/.test(a.kind)):[]),
      ...(D.parkings||[]).filter(k=>k.p?.length>2),...(D.areas||[]).filter(a=>/parking|school|marketplace|square/.test(a.kind||'')&&a.p?.length>2)];
    sc.flatAreas=flattenAreas(G,flatAreas,{frozen:(i,j)=>fzR(i,j)});
    sc.flatRoads=gradeRoads(G,list,{height:hAt,frozenCore:0,frozen:(i,j)=>fzR(i,j),skip:(x,z)=>!(hAt(x,z)>1.05)});
    if(sc.flatRoads)sc.flatRoads.audit={before,after:bumpAudit(list,hz)};
  }catch(e){console.warn('routes planes',sc.id,e);sc.flatRoads=null;}
  const stairsInput=originalRoads.filter(r=>/^foot|^path|^pedestrian|^steps/.test(r.k||''));
  if(sc.quartier)stairsInput.push(...CFF_STAIRS);
  const flights=buildStairFinishes(stairsInput,(x,z)=>Y+hz(x,z),g);
  const audited=segmentKeys(originalRoads.filter(r=>!flights.replaced.has(r)),r=>String(r.k)+':'+(r.surface||''));
  const street=sc.quartier?chenePlan(D,{hAt,inPoly}):null;
  const paving=veveyPaving(audited.roads,sc.id);
  const areas=street?[...districtAreas(GARE_AXIS),...street.areas,...HOME_GARDEN_AREAS,...paving.areas]:sc.id==='vevey'?[...veveyGareAreas(D),...paving.areas]:paving.areas;
  const extraRoads=street?[...street.ways,...HOME_GARDEN_PATHS]:[];
  const districtData=street?{...D,roads:[...originalRoads,...extraRoads],buildings:[...(D.buildings||[]),...street.homes]}:D;
  const baseSurface=regionalSurface(THREE,G,[...(paving?.roads||audited.roads),...extraRoads],{areas,max:2048,urban:!!street,pavers:!!paving});
  if(sc.id==='villeneuve')baseSurface.arvel={asphalt:arvelTexture(THREE,'asphalt.jpg'),pavers:arvelTexture(THREE,'pavers.jpg')};
  sc.surfaceAudit=audited.duplicate;
  sc.districtPaint={roads:baseSurface.drawn,stairs:flights.steps,flights:flights.flights};
  backdrop(g, Y, true, sc.id === 'montreux' ? 11 : sc.id === 'vevey' ? 47 : 29);
  // relief : herbe sur les pentes, enrobé sur le plat, galets au bord de l'eau
  // v29 : les surfaces (vignes, prés, cimetière, cours d'école, parkings, rivières) teintent directement le relief
  const AB = {}, ACS = 40; for (const a of D.areas || []) { if (!a.p || a.p.length < 3 || a.kind === 'pier') continue; a.bb = bbOf(a.p); for (let i = Math.floor(a.bb[0] / ACS); i <= Math.floor(a.bb[1] / ACS); i++) for (let j = Math.floor(a.bb[2] / ACS); j <= Math.floor(a.bb[3] / ACS); j++) (AB[i + ',' + j] = AB[i + ',' + j] || []).push(a); }
  const areaAt = (x, z) => { const l = AB[Math.floor(x / ACS) + ',' + Math.floor(z / ACS)]; if (l) for (const a of l) if (x >= a.bb[0] && x <= a.bb[1] && z >= a.bb[2] && z <= a.bb[3] && inPoly(a.p, x, z)) return a.kind; return null; };
  const ACOL = { vineyard: 0x6a7a34, grass: 0x5f8a44, orchard: 0x6a9a4a, camping: 0x6a9a4a, park: 0x5f8a44, garden: 0x5f8a44, cemetery: 0x55783e, school: 0xc0aa82, parking: 0x5a5c60, river: 0x3a6a8a, water: 0x2f6688, pool: 0x4aa8d8 };
  // sol : pavés autour des bâtiments, jardins et pelouses ailleurs
  const paved = new Uint8Array(nx * nz); for (const b of D.buildings || []) { if (!b.p) continue; const bb = bbOf(b.p); for (let i = Math.max(0, Math.floor((bb[0] - 3 - G.x0) / step)); i <= Math.min(nx - 1, Math.ceil((bb[1] + 3 - G.x0) / step)); i++) for (let j = Math.max(0, Math.floor((bb[2] - 3 - G.z0) / step)); j <= Math.min(nz - 1, Math.ceil((bb[3] + 3 - G.z0) / step)); j++) paved[j * nx + i] = 1; }
  // v39 : chaussées, places piétonnes et parkings en surface : sol en enrobé (avant : de l'herbe, p. ex. sur la Grande Place de Vevey)
  { const mark = (x, z, r) => { for (let a = Math.max(0, Math.floor((x - r - G.x0) / step)); a <= Math.min(nx - 1, Math.ceil((x + r - G.x0) / step)); a++) for (let b = Math.max(0, Math.floor((z - r - G.z0) / step)); b <= Math.min(nz - 1, Math.ceil((z + r - G.z0) / step)); b++) if (Math.hypot(G.x0 + a * step - x, G.z0 + b * step - z) <= r) paved[b * nx + a] = 1; };
    for (const r of D.roads || []) { if (!r.p || r.p.length < 2) continue; const rr = (r.w || 5) / 2 + (r.k === 'pedestrian' ? 4 : Math.max(step,1.5)); for (let k = 1; k < r.p.length; k++) { const [ax, az] = r.p[k - 1], [bx, bz] = r.p[k], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3); for (let t = 0; t <= n; t++) mark(ax + (bx - ax) * t / n, az + (bz - az) * t / n, rr); } }
    for (const pk of D.parkings || []) { if (pk.p && pk.p.length > 2) { const bb = bbOf(pk.p); for (let x = bb[0]; x <= bb[1]; x += 2) for (let z = bb[2]; z <= bb[3]; z += 2) if (inPoly(pk.p, x, z)) mark(x, z, 2); } else if (/surface/i.test(pk.name || '') || pk.type === 'surface') mark(pk.x, pk.z, 40); }
    const gp = D.landmarks && D.landmarks.grand_place; if (sc.id === 'vevey' && gp) mark(gp[0], gp[1], 62); }
  { const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), idx = [], c = new THREE.Color();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, h = G.h[k]; pos.set([G.x0 + i * step, Y + (h < .25 ? -1.6 : h), G.z0 + j * step], k * 3);
      const sl = Math.abs((G.h[k + 1] ?? h) - h) + Math.abs((G.h[k + nx] ?? h) - h); const ak = areaAt(G.x0 + i * step, G.z0 + j * step); c.set(h < .25 ? 0x24506a : ['river','water','pool'].includes(ak) ? ACOL[ak] : paved[k] ? 0x9d978b : ak && ACOL[ak] ? ACOL[ak] : h < .55 ? 0xa89c84 : sc.quartier ? (sl>1.8?0x938a7a:0xaaa08d) : sl > 1.4 ? 0x8d897e : ((i * 31 + j * 17) % 7 < 2 ? 0x6a8a48 : 0x64864a)); c.offsetHSL(0, 0, (((i * 7 + j * 13) % 5) - 2) * .01); col.set([c.r, c.g, c.b], k * 3);
      if (i < nx - 1 && j < nz - 1) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
    // v29 : comme à Lausanne, les pentes fortes deviennent des jardins et vignes en terrasses (murets de molasse)
    const flat = [], steep = [], P3 = (k, o) => pos[k * 3 + o];
    for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c2 = idx[t + 2];
      const ux = P3(b, 0) - P3(a, 0), uy = P3(b, 1) - P3(a, 1), uz = P3(b, 2) - P3(a, 2), vx = P3(c2, 0) - P3(a, 0), vy = P3(c2, 1) - P3(a, 1), vz = P3(c2, 2) - P3(a, 2);
      const nX = uy * vz - uz * vy, nY = uz * vx - ux * vz, nZ = ux * vy - uy * vx, ny = Math.abs(nY) / (Math.hypot(nX, nY, nZ) || 1);
      (ny < .86 && Math.min(P3(a, 1), P3(b, 1), P3(c2, 1)) > Y + .2 && MAT.rock && !paved[a] && !paved[b] && !paved[c2] ? steep : flat).push(a, b, c2); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(col, 3)); tg.setIndex([...flat, ...steep]); tg.computeVertexNormals();
    tg.addGroup(0, flat.length, 0); if (steep.length) tg.addGroup(flat.length, steep.length, 1);
    const tm = new THREE.Mesh(tg, [applyRegionalSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }),baseSurface),applyRegionalSurface(MAT.rock?.clone()||new THREE.MeshStandardMaterial({color:0x989187}),baseSurface)]); tm.name='Sol unique · routes et trottoirs'; tm.receiveShadow = true; g.add(tm);
    // pentes au-delà de la zone : la montagne monte derrière la ville, le lac reste devant
    const ring = [], rc = [], ri = [], NA = 72, NR = 10, cx = G.x0 + (nx - 1) * step / 2, cz = G.z0 + (nz - 1) * step / 2, hw = (nx - 1) * step / 2, hd = (nz - 1) * step / 2;
    for (let a = 0; a < NA; a++) { const an = a / NA * Math.PI * 2, dx = Math.cos(an), dz = Math.sin(an), t = Math.min(hw / Math.abs(dx || 1e-6), hd / Math.abs(dz || 1e-6)) - .5, ex = cx + dx * t, ez = cz + dz * t, h0 = hz(ex, ez);
      // v39 : crêtes irrégulières, forêt sombre, prés et rochers (avant : une pente lisse et pâle qui faisait un mur)
      const ridge = 360 + 170 * Math.sin(a * .55 + 1.3) * Math.sin(a * .23 + .4) + 60 * Math.sin(a * 1.7);
      for (let r = 0; r < NR; r++) { const s = r / (NR - 1), d = t + s * 1400, bump = r > 1 ? 18 * Math.sin(a * 2.3 + r * 1.9) : 0, hh = h0 < 1.2 ? (r ? -3 : h0) : h0 + Math.pow(s, 1.7) * ridge + bump; ring.push(cx + dx * d, Y + hh, cz + dz * d);
        c.set(hh < 1 ? 0x2b5d7a : hh > 430 ? 0x9aa4ae : hh > 300 ? 0x5a6a4a : r === 1 ? 0x4a6a2e : (a + r) % 3 ? 0x24401e : 0x30502a); c.offsetHSL(0, 0, ((a * 7 + r * 13) % 5 - 2) * .012); rc.push(c.r, c.g, c.b);
        if (r < NR - 1) { const k = a * NR + r, k2 = ((a + 1) % NA) * NR + r; ri.push(k, k2, k + 1, k + 1, k2, k2 + 1); } } }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(ring, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3)); rg.setIndex(ri); rg.computeVertexNormals();
    g.add(new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, flatShading: true }))); }
  // routes, trottoirs et voies ferrées : rubans posés sur le relief
  // v40 : uv (écart à l'axe, distance le long) et genre de rue (rd) pour le dessin des rues partagé avec Lausanne
  const ribbon = (p, w, lift, ty = -1) => { const pos = [], idx = [], uv = [], rd = []; let al = 0; for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx2 = -dz / l * w / 2, nz2 = dx / l * w / 2, [x, z] = p[i];
      if (i) al += Math.hypot(x - p[i - 1][0], z - p[i - 1][1]);
      const cuts=ty>=1.5?[1,.5,0,-.5,-1]:[1,-1],n=cuts.length;
      for(const j of cuts){const xx=x+nx2*j,zz=z+nz2*j;pos.push(xx,Y+hz(xx,zz)+lift,zz);uv.push(w/2*j,al);rd.push(w/2,ty);}
      if(i){const v=(i-1)*n;for(let j=0;j<n-1;j++)idx.push(v+j,v+j+n,v+j+1,v+j+n,v+j+n+1,v+j+1);} } // v40 : faces tournées vers le haut (avant : rubans vus de dessous, donc invisibles)
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setAttribute('rd', new THREE.Float32BufferAttribute(rd, 2)); gg.setIndex(idx); gg.computeVertexNormals(); return gg; };
  const dens = (p, s = 4) => { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / s); for (let k = 1; k <= n; k++) o.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); } return o; };
  // Les voies restent à leur emplacement. Dans le faisceau de la gare les rails 3D
  // existants prennent le relais; pas un deuxième ballast à la même altitude.
  {
    const rails=[];
    for(const r of D.rail||[]) {
      if(r.p?.length<2)continue;
      const run=[]; const flush=()=>{if(run.length>1)rails.push(ribbon(run,3.2,.08));run.length=0;};
      for(const p of dens(r.p,1.8)){if(sc.quartier&&gareHasRailBed(...p))flush();else run.push(p);} flush();
    }
    if(rails.length)g.add(new THREE.Mesh(mergeGeometries(rails),new THREE.MeshStandardMaterial({color:0x5a4a3a,roughness:1,polygonOffset:true,polygonOffsetFactor:-4})));
  }
  // v67 : vraie chaussée (asphalte, bordures, trottoirs, ligne centrale) au-dessus du relief aplani
  if(sc.flatRoads){try{sc.roadDecks=buildRoadDecks(THREE,g,sc.flatRoads,{Y,lift:.05,name:sc.id,mats:{asphalt:MAT.asphalt,trottoir:MAT.trottoir,path:MAT.cobble}});}catch(e){console.warn('chaussée',sc.id,e);}}
  if(sc.roadDecks){try{const FR=sc.flatRoads,surf=(x,z)=>{const r=FR.roadAt(x,z);return r==null?null:Y+r+.05;};
    sc.roadKit=planRoadKit({roads:FR.roads.map(r=>({p:r.road.p,w:r.road.w,drive:r.road.drive,motorway:/motorway/.test(r.road.src?.k||'')})),surf,ground:(x,z)=>Y+hz(x,z),low:Q().pr<1});
    buildRoadKit(g,sc.roadKit,sc.id);}catch(e){console.warn('kit route',sc.id,e);}}
  // zones : cimetière (pelouse et tombes), parcs, quais et débarcadère en bois
  const piers = [];
  { const grass = [], deck = [], graves = [];
    for (const a of D.areas || []) { if (!a.p || a.p.length < 3 || !/pier|cemetery/.test(a.kind)) continue; const sh = new THREE.Shape(a.p.map(([x, z]) => new THREE.Vector2(x, -z)));
      const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2); const P = geo.attributes.position;
      const pier = a.kind === 'pier';
      for (let i = 0; i < P.count; i++) P.setY(i, Y + (pier ? Math.max(.9, hz(P.getX(i), P.getZ(i)) + .1) : hz(P.getX(i), P.getZ(i)) + .09));
      geo.computeVertexNormals();
      if (pier) { deck.push(geo); piers.push({ p: a.p, bb: bbOf(a.p) }); }
      else if (/cemetery/.test(a.kind)) { if (a.kind === 'cemetery') { const [x0, x1, z0, z1] = bbOf(a.p); for (let x = x0 + 1.5; x < x1; x += 2.2) for (let z = z0 + 1.5; z < z1; z += 3) if (inPoly(a.p, x, z) && (Math.floor(x * 7 + z * 3) % 5)) graves.push([x, Y + hz(x, z), z]); } }
    }
    if (grass.length) g.add(new THREE.Mesh(mergeGeometries(grass), new THREE.MeshStandardMaterial({ color: 0x5f8a44, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 })));
    if (deck.length) g.add(new THREE.Mesh(mergeGeometries(deck), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: .9, side: THREE.DoubleSide })));
    if (graves.length) { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.6, .9, .14).translate(0, .45, 0), std(0x9a9a98, { r: .8 }), graves.length), M = new THREE.Matrix4(); graves.forEach(([x, y, z], i) => { M.makeTranslation(x, y, z); im.setMatrixAt(i, M); }); im.castShadow = true; g.add(im); } }
  // v43 : bâtiments refaits d'après les données réelles (batiments.js) : îlots redécoupés en immeubles mitoyens,
  // vraies hauteurs de corniche, toits en croupe ou à deux pans, façades vaudoises ; ancien rendu gardé en secours
  let solids = [], named = []; let rivB = null;
  let g3r = null; try { g3r = planG3Replace(sc, districtData, { Y, hz }); } catch (e) { console.warn('grab3d remplacements', e); g3r = null; } // v64
  try { rivB = buildRivBuildings(sc, g3r ? { ...districtData, buildings: g3r.keep } : districtData, { g, Y, hz, inPoly, bbOf }); solids = rivB.solids; if (g3r) { solids.push(...g3r.solids); addG3Replaced(g, g3r.list); } named = rivB.named.map(([x, y, z, n, k]) => [x, y, z, brand(n), k]); sc.bat43 = rivB.stats; }
  catch (e) { console.warn('bâtiments v43', e); rivB = null; solids = []; named = []; }
  if (!rivB) {
  // bâtiments réels : murs extrudés aux étages du registre, toits plats ou à deux pans
  const walls = [], caps = [], roofs = [], blue = [];
  const TB = (D.landmarks && D.landmarks.tours_bleues) || [];
  for (const b of D.buildings || []) {
    let p = b.p; if (!p || p.length < 3) continue; if (p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p = p.slice(0, -1); if (p.length < 3) continue;
    const base = typeof b.base === 'number' ? Math.min(b.base, ...p.map(([x, z]) => hz(x, z))) : Math.min(...p.map(([x, z]) => hz(x, z))), h = Math.max(3, (b.h || 9) + (typeof b.base === 'number' ? b.base - base : 0));
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: h, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2); geo.translate(0, Y + base - .3, 0);
    const gr = geo.groups, gC = gr.find(q => q.materialIndex === 0), gS = gr.find(q => q.materialIndex === 1);
    const isBlue = TB.some(t => t && inPoly(p, t[0], t[1])) || /blue|bleu|#3|#4|#2/.test(b.colour || '') && /blue|bleu/.test(b.colour || '');
    const colr = isBlue ? 0xdde4e8 : b.colour && /^#?[0-9a-f]{6}$/i.test(b.colour) ? parseInt(b.colour.replace('#', ''), 16) : b.colour && COLMAP[b.colour.toLowerCase().replace(/[^a-z]/g, '')] ? COLMAP[b.colour.toLowerCase().replace(/[^a-z]/g, '')] : b.kind === 'church' ? 0xcfc6b0 : FACADE[(Math.abs(Math.round(p[0][0] * 13 + p[0][1] * 7))) % FACADE.length];
    if (gS) { const s = paint(slice(geo, gS), colr); (isBlue ? blue : walls).push(isBlue ? paint(slice(geo, gS), 0xffffff) : s); }
    if (gC) caps.push(paint(slice(geo, gC), b.roof === 'flat' || h > 18 ? 0x6a6e74 : 0x8a4a3a));
    // toit à deux pans sur les maisons basses (axe principal de l'emprise)
    if (b.roof !== 'flat' && h <= 26) { let ang = 0, best = 0; for (let i = 0; i < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], l = Math.hypot(bx - ax, bz - az); if (l > best) { best = l; ang = Math.atan2(bz - az, bx - ax); } }
      const ca = Math.cos(-ang), sa = Math.sin(-ang); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, z] of p) { const u = x * ca - z * sa, v = x * sa + z * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const L = u1 - u0, Wd = v1 - v0; if (L * Wd < 3600 && Wd < 42) { const rh = Math.min(5, Wd * .4), rp = new THREE.BufferGeometry(), y0 = Y + base - .3 + h;
        const q = [[u0 - .4, v0 - .4, 0], [u1 + .4, v0 - .4, 0], [u1 + .4, v1 + .4, 0], [u0 - .4, v1 + .4, 0], [u0 - .4, (v0 + v1) / 2, rh], [u1 + .4, (v0 + v1) / 2, rh]].map(([u, v, hh]) => [u * ca + v * sa, y0 + hh, -u * sa + v * ca]);
        const tri = [[0, 1, 5], [0, 5, 4], [2, 3, 4], [2, 4, 5], [1, 2, 5], [3, 0, 4]], arr = []; for (const t of tri) for (const k of t) arr.push(...q[k]);
        rp.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); rp.computeVertexNormals(); roofs.push(paint(rp, [0x9a4a32, 0x8a3a2a, 0x6a5a52, 0xa85a3a][Math.abs(Math.round(L * 3)) % 4])); } }
    if (b.name && named.length < 80) { let cx = 0, cz = 0; for (const q of p) { cx += q[0]; cz += q[1]; } named.push([cx / p.length, Y + base + h + 3, cz / p.length, brand(b.name), b.kind]); }
    const bb = bbOf(p); solids.push({ poly: p, bb, y0: Y + base - .3, top: Y + base + h + (b.roof !== 'flat' && h <= 26 ? 4 : 0) });
  }
  const wt = wallTex(); wt.repeat.set(1 / 3.2, 1 / 3.1);
  const wallM = new THREE.MeshStandardMaterial({ map: wt, vertexColors: true, roughness: .85 });
  const chunk = (arr, m) => { for (let i = 0; i < arr.length; i += 300) { const mm = new THREE.Mesh(mergeGeometries(arr.slice(i, i + 300)), m); mm.castShadow = mm.receiveShadow = true; g.add(mm); } };
  if (walls.length) chunk(walls, wallM);
  if (blue.length) { const tt = towerTex(); tt.repeat.copy(wt.repeat); chunk(blue, new THREE.MeshStandardMaterial({ map: tt, vertexColors: true, roughness: .65, metalness: 0 })); }
  if (caps.length) chunk(caps, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }));
  if (roofs.length) chunk(roofs, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }));
  }
  for (const [x, y, z, n, k] of named) { const big = /Métropollle|hôtel|hotel|église|temple|casino|château/i.test(n) || /church|hotel|civic|public/.test(k || ''); const l = label(n, big ? '#ffd36a' : '#ffe9b0', 'rgba(20,16,10,.78)', big ? 8 : 5); l.position.set(x, y, z); g.add(l); }
  // arbres (palmiers au bord du lac à Montreux), points d'intérêt et enseignes
  { const pts = (D.pois || []).filter(q => q.kind === 'tree'), N = Math.min(600, pts.length);
    if (N) { const palm = sc.id === 'montreux' ? palmGeos(7, .8) : null, tr = new THREE.CylinderGeometry(.15, .25, 3, 6).translate(0, 1.5, 0), cr = new THREE.IcosahedronGeometry(2.2, 1).translate(0, 4.2, 0);
      const lake = pts.filter(q => palm && hz(q.x, q.z) < 4), land = pts.filter(q => !(palm && hz(q.x, q.z) < 4)), M = new THREE.Matrix4();
      const plant = (list, tg, cg, cc) => { if (!list.length) return; const a = new THREE.InstancedMesh(tg, std(0x5a4030), list.length), b = new THREE.InstancedMesh(cg, std(cc, { r: .9, x: { side: THREE.DoubleSide } }), list.length); list.forEach((q, i) => { M.makeTranslation(q.x, Y + hz(q.x, q.z), q.z); a.setMatrixAt(i, M); b.setMatrixAt(i, M); }); a.castShadow = b.castShadow = true; g.add(a, b); };
      plant(land.slice(0, N), tr, cr, 0x3f6a2e); if (palm) plant(lake.slice(0, 200), palm.tr, palm.cr, 0x3f7a2e); } }
  // v29b : vraies adresses trouvées sur le web (annuaires) : Épicerie Da Silva = Rue des Narcisses 3 ; Le Métropole = Grand-Rue 55-57 ;
  // McDonald's (Place du Marché 6b) et Subway (Place du Marché 6), au centre commercial Forum
  { const L0 = D.landmarks = D.landmarks || {}, B = D.buildings || [];
    const front = b => { const p = b.p, [cx, cz] = [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length]; let best = null, bd = 1e9;
      for (const r of D.roads || []) if (r.p && !/foot/.test(r.k || '')) for (const q of dens(r.p, 3)) { const d = Math.hypot(q[0] - cx, q[1] - cz); if (d < bd) { bd = d; best = q; } }
      if (!best) return [cx, cz]; const bb = bbOf(p), dx = best[0] - cx, dz = best[1] - cz, l = Math.hypot(dx, dz) || 1; let t = 0; while (t < 60 && inPoly(p, cx + dx / l * t, cz + dz / l * t)) t += .5; return [cx + dx / l * (t + 2), cz + dz / l * (t + 2)]; };
    const byAddr = re => B.find(b => re.test(b.addr || ''));
    if (sc.id === 'villeneuve') { const b = byAddr(/^Rue des Narcisses 3$/); if (b) { L0.epicerie = front(b); L0.epicerie_approx = false; } }
    if (sc.id === 'montreux') { const b = byAddr(/^Grand-Rue 5[57]/); if (b) L0.metropole = front(b);
      const m = L0.marche; if (m) { let fb = null, fa = 0; for (const b2 of B) { if (!b2.p) continue; const bb = bbOf(b2.p), cx = (bb[0] + bb[1]) / 2, cz = (bb[2] + bb[3]) / 2, ar = (bb[1] - bb[0]) * (bb[3] - bb[2]); if (Math.hypot(cx - m[0], cz - m[1]) < 90 && ar > fa && !/Marché couvert/i.test(b2.name || '')) { fa = ar; fb = b2; } }
        if (fb) { const f = front(fb); L0.mcdo = f; L0.subway = [f[0] + 9, f[1] + 3]; } } } }
  if (sc.id === 'villeneuve' && D.landmarks && !D.landmarks.epicerie) { // adresse inconnue : petite épicerie au rez d'un immeuble entre la gare, l'école et le cimetière
    const L0 = D.landmarks, pts = [L0.gare, L0.ecole, L0.cimetiere].filter(Boolean), mx = pts.reduce((a, q) => a + q[0], 0) / pts.length, mz = pts.reduce((a, q) => a + q[1], 0) / pts.length; let best = null, bd = 1e9;
    for (const s of solids) { if (!s.poly) continue; const cx = (s.bb[0] + s.bb[1]) / 2, cz = (s.bb[2] + s.bb[3]) / 2, d = Math.hypot(cx - mx, cz - mz), sz = (s.bb[1] - s.bb[0]) * (s.bb[3] - s.bb[2]); if (sz > 80 && sz < 700 && d < bd) { bd = d; best = s; } }
    if (best) { const cx = (best.bb[0] + best.bb[1]) / 2, cz = (best.bb[2] + best.bb[3]) / 2; let q = [cx, best.bb[3] + 2.5]; for (const [ax, az] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const x = ax ? (ax > 0 ? best.bb[1] + 2.5 : best.bb[0] - 2.5) : cx, z = az ? (az > 0 ? best.bb[3] + 2.5 : best.bb[2] - 2.5) : cz; if (Math.hypot(x - mx, z - mz) < Math.hypot(q[0] - mx, q[1] - mz)) q = [x, z]; } L0.epicerie = q; L0.epicerie_approx = true; } }
  const L = D.landmarks || {}, NAMES = { gare: 'Gare de ' + sc.name, debarcadere: 'Débarcadère', marche: 'Place du Marché', cimetiere: 'Cimetière', ecole: 'École', college: 'Collège', epicerie: 'Épicerie Da Silva', arvel18: "Route d'Arvel 18", carroz13: 'Carroz 13' };
  for (const k in NAMES) { if((sc.id==='vevey'&&k==='gare')||(sc.id==='montreux'&&k==='debarcadere'))continue; const q = L[k]; if (!q) continue; const s = label(NAMES[k], k === 'epicerie' ? '#ffd36a' : '#ffffff', 'rgba(10,14,22,.8)', k === 'gare' ? 12 : 7); s.position.set(q[0], Y + hz(q[0], q[1]) + (k === 'gare' ? 14 : 9), q[1]); g.add(s); }
  if (L.epicerie) { // étal de fruits et légumes devant l'épicerie
    const [ex, ez] = L.epicerie, y = Y + hz(ex, ez), crate = new THREE.BoxGeometry(.8, .35, .5), cols = [0xe84a2a, 0xf2c22a, 0x6ac83a, 0xff8a2a];
    cols.forEach((c, i) => { const m = new THREE.Mesh(crate, std(0x8a6a48)); m.position.set(ex + (i - 1.5) * .9, y + .6, ez + 1.6); g.add(m); const f = new THREE.Mesh(new THREE.BoxGeometry(.7, .14, .42), std(c, { r: .6 })); f.position.set(ex + (i - 1.5) * .9, y + .84, ez + 1.6); g.add(f); });
    const aw = new THREE.Mesh(new THREE.BoxGeometry(4.2, .08, 1.6), std(0x2a7a3a)); aw.position.set(ex, y + 2.6, ez + 1.4); aw.rotation.x = -.25; g.add(aw); }
  for (const q of D.pois || []) if (q.name && q.kind !== 'tree' && /hotel|museum|theatre|place_of_worship|townhall|cinema|casino|attraction|viewpoint|church|police|post_office/.test(q.kind)) { if(sc.id==='vevey'&&/astra/i.test(q.name))continue; const nm = brand(q.name), s = label(nm, /Métropollle/.test(nm) ? '#ffd36a' : '#ffe9b0', 'rgba(20,20,20,.7)', /Métropollle/.test(nm) ? 7 : 4.5); s.position.set(q.x, Y + hz(q.x, q.z) + 4.2, q.z); g.add(s); }
  g.add(new THREE.HemisphereLight(0xffffff, 0x556677, .35));
  // départ : devant la gare, sur un point libre
  const g0 = L.gare || [0, 0]; let sp = { x: g0[0], z: g0[1] + 6 };
  for (let r = 4; r < 40; r += 3) { let ok = null; for (let a = 0; a < 6.28 && !ok; a += .5) { const x = g0[0] + Math.cos(a) * r, z = g0[1] + Math.sin(a) * r; if (hAt(x, z) !== null && !solids.some(s => x > s.bb[0] - 1 && x < s.bb[1] + 1 && z > s.bb[2] - 1 && z < s.bb[3] + 1 && inPoly(s.poly, x, z))) ok = { x, z }; } if (ok) { sp = ok; break; } }
  const floor = (x, z) => { if (sc.extraFloor) { const ef = sc.extraFloor(x, z); if (ef != null) return ef; } for (const pr of piers) if (x > pr.bb[0] && x < pr.bb[1] && z > pr.bb[2] && z < pr.bb[3] && inPoly(pr.p, x, z)) return pr.floor?.(x,z) ?? Y + Math.max(.9, hz(x, z) + .1); const h = hAt(x, z), tread=flights.at(x,z); if(h===null) return (Math.abs(x - g0[0]) < 2500 && Math.abs(z - g0[1]) < 2500 ? Y - .6 : null); const deck=sc.roadDecks?sc.flatRoads.roadAt(x,z,true):null; return Math.max(tread??-Infinity,Y + Math.max(-.6, h), deck!=null&&deck>h-.4&&deck<h+.6?Y+deck+.05:-Infinity); };
  const att = label(D.attribution || '© swisstopo · GWR OFS', '#cccccc', 'rgba(0,0,0,.5)', 6); att.position.set(sp.x, Y + hz(sp.x, sp.z) + 6, sp.z - 8); g.add(att);
  // v29 : index spatial des bâtiments et des routes, puis la vie de la ville (riviera.js)
  const cell = {}, CS = 24; solids.forEach((s, i) => { if (!s.bb) return; for (let a = Math.floor(s.bb[0] / CS); a <= Math.floor(s.bb[1] / CS); a++) for (let b = Math.floor(s.bb[2] / CS); b <= Math.floor(s.bb[3] / CS); b++) (cell[a + ',' + b] = cell[a + ',' + b] || []).push(s); });
  const free = (x, z) => { const l = cell[Math.floor(x / CS) + ',' + Math.floor(z / CS)]; if (!l) return true; for (const s of l) if (x > s.bb[0] - .8 && x < s.bb[1] + .8 && z > s.bb[2] - .8 && z < s.bb[3] + .8 && inPoly(s.poly, x, z)) return false; return true; };
  const road = new Set(); for (const r of D.roads || []) { if (!r.p || r.p.length < 2) continue; const w = (r.w || 5) / 2 + .5; for (const [x, z] of dens(r.p, 1.5)) for (let a = -w; a <= w; a += 1.5) for (let b = -w; b <= w; b += 1.5) road.add(Math.round((x + a) / 1.5) + ',' + Math.round((z + b) / 1.5)); }
  const onRoad = (x, z) => road.has(Math.round(x / 1.5) + ',' + Math.round(z / 1.5));
  // point le plus proche sur une route carrossable : [x, z, demi-largeur, normale x, normale z]
  const nearSeg = (x, z) => { let best = null, bd = 30; for (const r of D.roads || []) { if (!r.p || /foot|path|steps|pedestrian|cycle/.test(r.k || '')) continue; for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)), qx = ax + ex * t, qz = az + ez * t, d = Math.hypot(x - qx, z - qz); if (d < bd) { const l = Math.sqrt(l2); bd = d; best = [qx, qz, (r.w || 5) / 2 + .5, -ez / l, ex / l]; } } } return best; };
  // v39 : parkings (panneau P, places peintes) et arrêts de bus (abri, panneau jaune avec le nom), d'après l'OFT et swissNAMES3D
  { const stripes = [], pmat = std(0x2a5ad8, { r: .5 }), pole = std(0x5a5e64, { m: .6, r: .4 }), glass = new THREE.MeshStandardMaterial({ color: 0xbfd8e8, transparent: true, opacity: .35, roughness: .1 }), roofM = std(0x3a3e44, { m: .4 });
    const sign = (x, z, txt, col, bg) => { const y = Y + hz(x, z), m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.6, 6), pole); m.position.set(x, y + 1.3, z); g.add(m); const l = label(txt, col, bg, 2.4); l.position.set(x, y + 2.9, z); g.add(l); };
    for (const pk of D.parkings || []) {
      if(sc.id==='vevey'&&detailedVeveyParking(pk))continue;
      if (/garage|sous-sol|souterrain/i.test(pk.name || '') && !pk.places) continue;
      if (pk.p && pk.p.length > 2) { const bb = bbOf(pk.p); for (let x = bb[0] + 2; x < bb[1] - 1; x += 2.6) for (let z = bb[2] + 2; z < bb[3] - 2; z += 6) if (inPoly(pk.p, x, z) && inPoly(pk.p, x, z + 5)) stripes.push(new THREE.PlaneGeometry(.12, 4.8).rotateX(-Math.PI / 2).translate(x, Y + hz(x, z + 2.5) + .1, z + 2.5)); }
      let [x, z] = [pk.x, pk.z]; if (!free(x, z)) { for (let r = 3; r < 30; r += 3) { const a = [0, 1.6, 3.1, 4.7].map(t => [pk.x + Math.cos(t) * r, pk.z + Math.sin(t) * r]).find(([a, b]) => free(a, b) && (hAt(a, b) ?? 0) > .3); if (a) { [x, z] = a; break; } } }
      for (let r = 2; onRoad(x, z) && r < 14; r += 1.5) { const a = [0, 1.6, 3.1, 4.7, .8, 2.4, 3.9, 5.5].map(t => [x + Math.cos(t) * r, z + Math.sin(t) * r]).find(([a, b]) => !onRoad(a, b) && free(a, b)); if (a) { [x, z] = a; break; } }
      sign(x, z, 'P ' + (pk.places ? pk.places + ' pl.' : 'Parking'), '#ffffff', 'rgba(30,80,200,.92)'); }
    if (stripes.length) g.add(new THREE.Mesh(mergeGeometries(stripes), new THREE.MeshBasicMaterial({ color: 0xe8e8e0 })));
    for (const st of D.bus_stops || []) for (const [x0, z0] of (st.platforms && st.platforms.length ? st.platforms.slice(0, 2) : [[st.x, st.z]])) {
      // v42 : l'abri va sur le trottoir (jamais sur la chaussée), face à la route la plus proche
      const ns = nearSeg(x0, z0); let x = x0, z = z0;
      if (ns) { const [qx, qz, hw] = ns, dx = x0 - qx, dz = z0 - qz, dl = Math.hypot(dx, dz), ux = dl > .2 ? dx / dl : ns[3], uz = dl > .2 ? dz / dl : ns[4];
        let ok = false; for (const side of [1, -1]) { for (let o = hw + 1.4; o < hw + 6; o += .5) { const a = qx + ux * side * o, b = qz + uz * side * o; if (!onRoad(a, b) && free(a, b) && free(a - ux * side * 1.2, b - uz * side * 1.2)) { x = a; z = b; ok = true; break; } } if (ok) break; }
        if (!ok) continue; }
      else if (!free(x, z)) continue;
      const face=ns?Math.atan2(ns[0]-x,ns[1]-z):0;
      const y = stopLanding(THREE,{x,z,face,floor:(a,b)=>Y+hz(a,b),free:(a,b)=>free(a,b)&&!onRoad(a,b),parent:g,span:1.79})??Y+hz(x,z);
      const sh = new THREE.Group();
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, .06), glass); back.position.set(0, 1.2, -.7); sh.add(back);
      const rf = new THREE.Mesh(new THREE.BoxGeometry(3.4, .12, 1.6), roofM); rf.position.set(0, 2.35, 0); sh.add(rf);
      for (const sx of [-1.6, 1.6]) { const p2 = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.3, .08), pole); p2.position.set(sx, 1.15, -.7); sh.add(p2); }
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, .1, .4), std(0x8a6a48)); bench.position.set(0, .5, -.4); sh.add(bench);
      // l'abri tourne le dos à la route la plus proche
      sh.position.set(x, y, z); sh.rotation.y=face; g.add(sh);
      const nm = st.name.replace(/^[^,]+,\s*/, ''); const l = label('🚌 ' + nm + (st.lines && st.lines.length ? ' · ' + st.lines.join(' ') : ''), '#1a1a1a', 'rgba(255,205,40,.95)', 3.2); l.position.set(x, y + 3.2, z); g.add(l);
      solids.push({ x, z, r: .5, y0: Y - 2, top: y + 2.4 }); }
  }
  if(sc.id==='vevey')try{
    sc.veveyGare=installVeveyGare(THREE,D,{g,Y,hz,free,solids,label,merge:mergeGeometries});
    const door=sc.veveyGare.doors.station;
    const at=[door.x+door.nx*4.5,door.z+door.nz*4.5];
    if(free(...at))sp={x:at[0],z:at[1]};
  }catch(e){console.warn('Vevey · place de la Gare',e);}
  sc.roadsD = D.roads || []; sc.landmarks=L;
  sc.pocketParking=(D.parkings||[]).flatMap(o=>o.p?.length>2?[o.p]:[]);
  if(sc.id==='montreux')try{sc.debarcadere41=installMontreuxDebarcadere41(THREE,mergeGeometries,sc,{g,Y,hz,hAt,onRoad,free,piers,solids}); sc.shore45=shoreline45(THREE,g,{Y,hAt,piers});}catch(e){console.warn('Décor du débarcadère',e);}
  if (sc.quartier) { try { gareDecor(sc, D, { g, Y, hz, free }); try { sc.gare41 = buildGareCff(sc, D, { g, Y, hz, solids }); } catch (e) { console.warn('gare 41', e); } } catch (e) { console.warn('gare cff', e); } }
  else try { rivieraBuild(sc, D, { g, Y, hz, hAt, solids, free, onRoad }); } catch (e) { console.warn('riviera', e); }
  if(sc.quartier){
    const opts={g,Y,hz,free,solids,label,merge:mergeGeometries,offRoad:roadClearance(originalRoads)};
    sc.petitChene=installPetitChene(THREE,opts);
    sc.sainteLuce=installSainteLuce(THREE,street,opts);
    sc.homeGardens=makeHomeGardens(THREE,{...opts,makeHuman});
  }
  try { communesCity(sc, D, { g, Y, hz, hAt, free }); } catch (e) { console.warn('communes', e); }
  try { sc.map = buildCityMap(sc, districtData, { hz, free });
    const props=solids.filter(b=>!b.poly);
    const safe=(x,z)=>hz(x,z)>.25 && [[0,0],[-.46,0],[.46,0],[0,-.46],[0,.46]].every(([a,b])=>free(x+a,z+b)) && !props.some(b=>b.r?Math.hypot(x-b.x,z-b.z)<b.r+.46:Math.abs(x-b.x)<b.hw+.46&&Math.abs(z-b.z)<b.hd+.46);
    sc.walk = makeCityWalk(sc.id,L,sc.map,floor,safe);
    markCityWalk(THREE,g,sc.walk,floor,safe,label);
    if(sc.veveyGare){
      sc.map.icons=sc.map.icons.filter(i=>!(i.t==='🚆'&&i.name==='Vevey')&&!/^P\+Rail Vevey|^Parking Gare Centre/.test(i.name));
      for(const d of sc.veveyGare.places)sc.map.icons.push({id:d.id,x:d.x,z:d.z,t:d.t,name:d.name,col:d.col,big:true});
      sc.map.labels.push({n:'Place de la Gare',x:sp.x,z:sp.z},{n:'Bosquets',x:sc.veveyGare.north.x,z:sc.veveyGare.north.z});
    }
    for(const d of sc.homeGardens?.places||[])sc.map.icons.push({...d,big:true});
    for(const d of sc.sainteLuce?.places||[])sc.map.icons.push({...d,big:true});
    for(const d of sc.petitChene?.places||[])sc.map.icons.push({id:d.id,x:d.x,z:d.z,t:d.t,name:d.name,col:d.kind==='park'?'#376345':d.kind==='service'?'#246564':'#244d7b',big:true});
  } catch (e) { console.warn('carte', sc.id, e); }
  if(['vevey','montreux','villeneuve','cff'].includes(sc.id)) try {
    const surface=(x,z)=>(hAt(x,z)??0)>.3?Y+hz(x,z):null;
    const clear=(x,z,d)=>[[0,0],[-d,0],[d,0],[0,-d],[0,d]].every(([a,b])=>free(x+a,z+b))
       && !solids.some(o=>!o.poly&&(o.r?Math.hypot(o.x-x,o.z-z)<o.r+d:Math.abs(o.x-x)<o.hw+d&&Math.abs(o.z-z)<o.hd+d));
    const anchors=[L.place_gare||L.gare,L.petit_chene||L.marche||L.grand_rue,L.debarcadere||L.port,L.ecole||L.hotel_de_ville,...(sc.petitChene?.places.filter(d=>d.kind!=='park').map(d=>[d.x,d.z])||[])].filter(p=>Array.isArray(p)&&Number.isFinite(p[0]));
    const plan=planRoadSignals(D.roads||[],{anchors,floor:surface,clear,lights:4,plain:6});
    sc.signals=renderRoadSignals(THREE,g,plan,{floor:surface,clear,mark:true,merge:mergeGeometries});
  } catch(e){console.warn('signalisation',sc.id,e);}
  if(['vevey','montreux','villeneuve','cff'].includes(sc.id)) try { sc.g3=g3CityExtras(sc,D,{g,Y,hz,hAt,free,onRoad,solids}); } catch(e){console.warn('grab3d ville',sc.id,e);} // v64 : panneaux suisses, barrières, arceaux, scène, capite
  if(paving)try{
    const verts=solids.filter(o=>!o.poly);
    const clear=(x,z)=>free(x,z)&&!verts.some(o=>o.r?Math.hypot(o.x-x,o.z-z)<o.r+.27:Math.abs(o.x-x)<o.hw+.27&&Math.abs(o.z-z)<o.hd+.27);
    const grade=(x,z)=>(hAt(x,z)??0)>.3?Y+hz(x,z):null;
    const blockers=(sc.signals?.plan||[]).map(q=>({p:[q.x,q.z],r:5.5}));
    sc.streetBays=planVeveyBays(D,{floor:grade,clear,blocked:blockers,id:sc.id});
    baseSurface.paintAreas(sc.streetBays.map(b=>({kind:'parking',p:b.box})));
    drawVeveyBays(THREE,g,sc.streetBays,(x,z)=>Y+hz(x,z),sc.name||sc.id);
    try{g3Taxis(g,sc.streetBays,L.gare||L.place_gare,(x,z)=>Y+hz(x,z),sc.id);}catch(e){console.warn('taxis',e);} // v64
    sc.streetPavingMeters=Math.round(paving.pavingLength);
    if(sc.id==='vevey'){sc.veveyBays=sc.streetBays;sc.veveyPavingMeters=sc.streetPavingMeters;}
    const busy=[...sc.streetBays.map(a=>[...a.center,3.7]),...blockers.map(o=>[...o.p,o.r]),...(sc.trainPts||[]).map(o=>[o[0],o[1],o[2]+2]),...(sc.petitChene?.places||[]).map(p=>[p.x,p.z,7]),...((sc.riv?.givers||[]).map(p=>[p.x,p.z,4]))];
    sc.balises=addRivieraBalises(THREE,sc,{g,floor:grade,clear,onRoad,exclude:busy,label});
  }catch(e){console.warn('Pavés et places de Vevey',e);}
  g.visible = false;
  return Object.assign(sc, { g, solids, spawn: sp, door: sp, floor, hAt, piers, data: sc.quartier ? D : null });
}

// ------------------------------------------------------------------ entrer, sortir, voyager
// v33 : scènes ajoutées par saga.js (Ouchy, le vapeur, la Villa Moretti) et crochets
export const TR_HOOKS = { city: null, menu: null };
export function registerScene(id, def) { SC[id] = { id, ...def }; return SC[id]; }
export async function goTo(id, at) { const sc = await ensure(id); if (!sc) return null; place(sc, at); return sc; }
export const LOCAL_SAVE_SCENES = ['ouchy','cff','gare','vevey','montreux','villeneuve','appart','papa','maman'];
export function dryIn(sc, x, z) {
  if (sc.floor(x,z) == null) return false;
  if (!sc.hAt || (sc.hAt(x,z) ?? -1) >= .25) return true;
  return !!sc.piers?.some(pr => x > pr.bb[0] && x < pr.bb[1] && z > pr.bb[2] && z < pr.bb[3] && inPoly(pr.p,x,z));
}
export async function restoreScene(pos) {
  if (!LOCAL_SAVE_SCENES.includes(pos.scene)) return null;
  const sc = await ensure(pos.scene); if (!sc) return null;
  const legal = Number.isFinite(pos.x) && Number.isFinite(pos.z) && dryIn(sc,pos.x,pos.z)
    && !(sc.solids || []).some(s => {
      const y = sc.floor(pos.x,pos.z) + .9;
      if (y < s.y0 || y > s.top) return false;
      if (s.poly) return inPoly(s.poly,pos.x,pos.z);
      return s.r ? Math.hypot(pos.x-s.x,pos.z-s.z) < s.r+.30 : Math.abs(pos.x-s.x)<s.hw+.30 && Math.abs(pos.z-s.z)<s.hd+.30;
    });
  place(sc, legal ? pos : sc.spawn);
  return {sc, legal};
}
export const trCur = () => cur;
window.__TRCUR = () => cur ? cur.id : null; // v61 : lu par powers.js (scènes d'intérieur)
export const flonTransportIcon=()=>totem&&({x:totem.x,z:totem.z,t:'🚆',name:'m2 · Flon',col:'#b33242'});
// v39 : carte et GPS de la ville où l'on se trouve (Montreux, Villeneuve, Vevey) ; null à Lausanne
let pin = null, rT = 0, rPts = null, rLen = 0;
const target = () => pin || (cur && cur.riv && rivTarget(cur.riv));
function syncOuchyIcons(){if(!cur?.map)return;for(const v of liveVenueIcons(cur.id)){const it=cur.map.icons.find(i=>i.id===v.id);if(it)it.t=v.t;}if(!cur.map.ouchy)return;const home=cur.map.icons.find(i=>i.id==='ouchy_home');if(home){home.t=S.waterfront?.owned?'🏠':'🔑';home.name=S.waterfront?.owned?'Les Volets du Lac · Chez toi':'Les Volets du Lac · À vendre';}}
function cityRoute(dt) { if (!cur || !cur.map) { rPts = null; return; } rT -= dt; if (rT > 0) return; rT = .8; const t = target(), p = A.pl; if (!t || Math.hypot(t[0] - p.x, t[1] - p.z) < 10) { rPts = null; return; } const r = cur.map.graph.route(p.x, p.z, t[0], t[1]); rPts = r ? r.pts : null; rLen = r ? r.len : 0; }
export const SCENE_MAP = {
  pickIcon(x,z,r) { let hit=null; for (const ic of cur?.map?.icons||[]) {const d=Math.hypot(ic.x-x,ic.z-z);if(d<r){r=d;hit=ic;}}return hit; },
  walk: () => cur?.walk||null,
  active: () => !!cur, has: () => !!(cur && cur.map), name: () => cur && cur.name,
  mini(c, pl, MS) { syncOuchyIcons(); drawCityMini(c, cur.map, pl, MS, dot => { if (cur.riv) rivMapDots(cur.riv, dot); if (pin) dot(pin[0], pin[1], '#ffd36a', 6); }, rPts); },
  big(c, s, V, pl, head) { syncOuchyIcons(); const M = cur.map; V.cx = Math.max(M.x0, Math.min(M.x0 + M.w, V.cx)); V.cz = Math.max(M.z0, Math.min(M.z0 + M.h, V.cz)); return drawCityBig(c, s, M, V, pl, head, dot => { if (cur.riv) rivMapDots(cur.riv, dot); if (pin) dot(pin[0], pin[1], '#ffd36a', 6); }, rPts); },
  info: () => rPts ? 'Itinéraire à pied : ' + Math.round(rLen / 10) * 10 + ' m' : pin ? 'Repère posé' : 'Touche la carte pour poser un repère',
  setPin(x, z) { pin = x === null ? null : [x, z]; rT = 0; cityRoute(1); }, clearPin() { pin = null; rPts = null; },
  get route() { return rPts; },
  // v50 : nom du lieu dans la ville où l'on est (Vevey, Montreux, Villeneuve…), jamais un quartier de Lausanne
  district(x, z) { if (!cur) return null; const M = cur.map; let best = null, bd = 170; if (M && M.labels) for (const l of M.labels) { const d = Math.hypot(l.x - x, l.z - z); if (d < bd) { bd = d; best = l.n; } } return best ? cur.name + ' · ' + best : cur.name; },
};
async function ensure(id) {
  const sc = SC[id]; if (!sc) return null; if (sc.g) return sc;
  if (id === 'gare') return buildGare();
  if (sc.build) { try { return await sc.build(sc); } catch (e) { console.warn('scène', id, e); return null; } }
  try { const r = await fetch(sc.file); if (!r.ok) throw new Error(r.status); const D = await r.json(); if (sc.lift) { D.grid.h = D.grid.h.map(v => v + sc.lift); for (const b of D.buildings || []) if (b.base != null) b.base += sc.lift; } if (sc.id === 'cff') try { gareFilter(D); } catch (e) { console.warn('gare', e); } return buildCity(sc, D); }
  catch (e) { console.warn('riviera', id, e); return null; }
}
function hook() {
  if (hooked) return; hooked = true; if (!W.floats) W.floats = [];
  W.floats.push((x, z) => cur && cur.floor ? cur.floor(x, z) : null);
}
function place(sc, at) {
  const p = A.pl; if (p.car && A.exitCar) A.exitCar();
  for (const k in SC) if (SC[k].g) SC[k].g.visible = SC[k] === sc;
  if (cur && cur !== sc && cur.riv) rivieraLeave(cur.riv);
  if(cur&&cur!==sc&&cur.balises)cur.balises.session=null;
  if (cur && cur !== sc && cur.onLeave) cur.onLeave();
  cur = sc; lastDry = null; pin = rPts = null; rT = 0; if (sc.riv) rivieraEnter(sc.riv); W.xSolids = sc.solids; hook();
  const q = at || sc.spawn; p.x = q.x; p.z = q.z; p.y = (sc.floor(q.x, q.z) ?? sc.Y) + .3; p.vy = 0; p.fly = false; p.ground = false; p.crouch = false; if (p.hm) p.hm.g.position.set(p.x, p.y, p.z);
  if (sc.onEnter) sc.onEnter(at);
  try{attachVeveyGare(THREE,sc,A,openMenu,SCENE_MAP.setPin);}catch(e){console.warn('Intérieurs de la gare de Vevey',e);}
  try{attachRivieraShops(sc,A,sc.landmarks);}catch(e){console.warn('commerces',sc.id,e);}
  try{
    ensureJeweler(sc.id);
    installLemanVenues(A,sc.id,sc,sc.landmarks);
    if(sc.map){
      for(const ic of sc.map.icons){
        if(ic.t==='🚆'&&sc.riv&&sc.door&&!ic.id){ic.x=sc.door.x;ic.z=sc.door.z;}
        if(ic.t==='⚓'&&sc.riv?.boatAt){[ic.x,ic.z]=sc.riv.boatAt;}
      }
    }
    if(sc.riv&&sc.map&&!sc.questIcons){
      sc.questIcons=true;
      for(const it of sc.riv.givers||[])sc.map.icons.push({x:it.x,z:it.z,t:'❗',col:'#a66b1b',name:it.q.title||'Quête locale'});
    }
  }catch(e){console.warn('lieux du Léman',sc.id,e);}
  try{const th=installToledoHall(A,sc.id,sc,sc.landmarks);try{g3AfterToledo(sc,th);}catch(e){console.warn('grab3d v64b',sc.id,e);}}catch(e){console.warn('Auto-Toledo',sc.id,e);}
  try{installMaisonNacre(sc,A);}catch(e){console.warn('Restaurant de Montreux',e);}
  if(sc.id==='ouchy'&&dryIn(sc,p.x,p.z))lastDry={x:p.x,z:p.z};
  try{installPark(sc,{THREE,label,makeHuman});}catch(e){console.warn('parc sportif',sc.id,e);}
  if(sc.id==='vevey')try{installVeveyRivage(THREE,sc,A,label);}catch(e){console.warn('Jardin du Rivage',e);}
  if(['vevey','cff','ouchy','montreux','villeneuve'].includes(sc.id))try{
    if(!sc.roadsD&&sc.pocketRoads)sc.roadsD=sc.pocketRoads;
    sc.extraFurnitureReserve=[...(sc.pocketReserve||[]).map(p=>[p.x,p.z,p.r]),...({ouchy:[[45,-66,13],[-63,-35,8]],vevey:[[40,-54,14]],montreux:[[89,-51,14]],villeneuve:[[-11,-65,15]],cff:[[-215,495,12]]}[sc.id]||[])];
    if(sc.park?.p)sc.extraFurnitureReserve.push([sc.park.p[0],sc.park.p[1],20]);
    installVeveyTerraces(THREE,sc,{label,makeHuman,animate});
  }catch(e){console.warn('Terrasses du Léman',e);}
  if(!sc.streetPockets&&['cff','ouchy','vevey','montreux','villeneuve'].includes(sc.id))try{
    const id=sc.id, block=(sc.map?.icons||[]).map(t=>[t.x,t.z,6]);
    block.push(...(sc.signals?.plan||[]).map(t=>[t.x,t.z,8]),...(sc.streetBays||[]).map(t=>[...t.center,3.7]));
    if(sc.park?.p)block.push([sc.park.p[0],sc.park.p[1],23]);
    if(id==='ouchy')block.push([45,-66,13],[23,-48,11],[-58,-21,13],[106,-20,13],[90,-72,12]);
    if(id==='vevey')block.push([40,-54,14]);
    if(id==='montreux')block.push([89,-51,14]);
    if(id==='villeneuve')block.push([-11,-65,15]);
    if(sc.rivage?.reserve)block.push(...sc.rivage.reserve);
    if(sc.terraces?.reserve)block.push(...sc.terraces.reserve);
    if(sc.veveyGare?.places)block.push(...sc.veveyGare.places.map(o=>[o.x,o.z,9]));
    const refs={cff:['place_gare','gare','petit_chene','grancy'],vevey:['gare','marche','quai','debarcadere'],montreux:['gare','marche','grand_rue','port'],villeneuve:['port','grand_rue','gare','hotel_de_ville','tours_bleues']};
    const anchors=id==='ouchy'?[[-121,-105],[-37,-66],[51,-31],[136,-69]]:(refs[id]||[]).map(k=>sc.landmarks?.[k]).filter(q=>Array.isArray(q)&&q.slice(0,2).every(Number.isFinite)).map(q=>q.slice(0,2));
    if(id==='villeneuve')anchors.push([525,265]); // keep the existing garden distribution; focus separately stages extra detail
    if(!anchors.length&&sc.spawn)anchors.push([sc.spawn.x,sc.spawn.z]);
    const floor=(x,z)=>(sc.hAt?.(x,z)??0)>.3?sc.floor(x,z):null;
    const pklimits=(sc.pocketParking||[]).map(p=>({p,bb:bbOf(p)}));
    const open=(x,z,r)=>[[0,0],[-r,0],[r,0],[0,-r],[0,r]].every(([a,b])=>!solidAt(x+a,z+b,(floor(x+a,z+b)??sc.Y)+.65));
    const clear=(x,z,r)=>open(x,z,r)&&!pklimits.some(({p,bb})=>x>=bb[0]-.45&&x<=bb[1]+.45&&z>=bb[2]-.45&&z<=bb[3]+.45&&inPoly(p,x,z));
    sc.streetPockets=buildPocketUrbanism(THREE,sc.g,id,{roads:sc.roadsD||sc.pocketRoads||[],floor,clear,blocked:block,anchors,focus:id==='villeneuve'?ARVEL_FOCUS:null});
    if(sc.streetPockets){
      sc.pocketReserve=sc.streetPockets.plan.flatMap(q=>[{x:q.x,z:q.z,r:4.9},{x:q.at[0],z:q.at[1],r:2.1}]);
    }
  }catch(e){console.warn('jardins de rue',sc.id,e);}

  if(sc.id==='montreux')try{installMontreuxQuais39(THREE,sc,{label});}catch(e){console.warn('Scène des Rives',e);}
  if(['ouchy','cff','montreux'].includes(sc.id))try{installFormalParkV40(THREE,sc,{label});}catch(e){console.warn('Jardin des parcs',e);}
  if(!sc.trees45&&['cff','ouchy','vevey','montreux','villeneuve'].includes(sc.id))try{
    const locs=sc.landmarks||{};
    const refs={cff:['petit_chene','place_gare'],vevey:['quai','quais','st_martin'],
      montreux:['debarcadere','port','marche'],villeneuve:['ecole','cimetiere','port']};
    const anchors=sc.id==='ouchy'?[[128,-84],[89,-80],[37,-61],[-105,-96]]:refs[sc.id].map(k=>locs[k]).filter(q=>Array.isArray(q)&&q.slice(0,2).every(Number.isFinite));
    if(!anchors.length&&sc.spawn)anchors.push([sc.spawn.x,sc.spawn.z]);
    const cross=(points)=>points.map(q=>[q.x,q.z,5]);
    const park=sc.park?.p, reserved=[...(sc.map?.icons||[]).map(q=>[q.x,q.z,5.5]),
      ...cross(sc.streetPockets?.plan||[]),...(sc.streetBays||[]).map(q=>[...q.center,3.5]),
      ...(sc.terraces?.reserve||[]),...(sc.rivage?.reserve||[]),
      ...(sc.debarcadere41?.flowers||[]).map(p=>[...p,3.5]),...(sc.debarcadere41?.trees||[]).map(p=>[...p,4.5])];
    if(park)reserved.push([park[0],park[1],20]);
    if(sc.id==='ouchy')reserved.push([140,-83,10],[45,-66,13],[23,-48,11]);
    const floor=(x,z)=>(sc.hAt?.(x,z)??0)>(sc.id==='ouchy'?.5:1)?sc.floor(x,z):null;
    const track=(x,z)=>sc.id==='cff'&&gareHasRailBed(x,z);
    const clear=(x,z,r)=>!track(x,z)&&[[0,0],[r,0],[-r,0],[0,r],[0,-r]].every(([a,b])=>{
      const h=floor(x+a,z+b);return h!=null&&!track(x+a,z+b)&&!solidAt(x+a,z+b,h+.55)&&!solidAt(x+a,z+b,h+3);
    })&&!(sc.pocketParking||[]).some(p=>inPoly(p,x,z));
    sc.trees45=plantWalks45({anchors,roads:sc.roadsD||sc.pocketRoads||[],floor,clear,reserve:reserved,limit:sc.id==='cff'?10:18,spread:38,track});
    const root=new THREE.Group();root.name='Riviera · Bosquets et arbres d’alignement';sc.g.add(root);
    standTrees45(THREE,mergeGeometries,root,sc.trees45);
    for(const p of sc.trees45)sc.solids.push({x:p.x,z:p.z,r:.24,y0:p.y-.3,top:p.y+2.2});
  }catch(e){console.warn('arbres du Léman',sc.id,e);}
  if (A.commitPosition && S.state === 'play' && LOCAL_SAVE_SCENES.includes(sc.id)) A.commitPosition();
}
export function leave() {
  if (!cur) return; if(cur.balises)cur.balises.session=null; if (cur.riv) rivieraLeave(cur.riv); if (cur.onLeave) cur.onLeave(); cur.g.visible = false; cur = null; W.xSolids = null;
  const t = home || { x: PL.flon.x, z: PL.flon.z }; A.teleport(t.x, t.z);
  A.toast('Retour à Lausanne-Flon par le m2');
}
async function toGare() {
  if (S.money < 3) { A.toast('Il faut 3 CHF pour le m2 jusqu’à la gare', true); return; }
  addMoney(-3, 'm2 Flon → Gare');
  const c = await ensure('cff'); if (c) { place(c, c.m2); A.say && A.say([{ who: 'Gare de Lausanne', col: '#ffd36a', txt: 'Tu sors du m2 sur la place de la Gare. Les trains pour Vevey, Montreux et Villeneuve partent des quais, derrière le bâtiment de la gare : approche-toi et touche ACTION.' }]); return; }
  const sc = await ensure('gare'); place(sc);
  A.say && A.say([{ who: 'Gare de Lausanne', col: '#ffd36a', txt: 'Le train régional pour la Riviera attend en voie 1. Approche-toi de la porte du train pour monter : Montreux ou Villeneuve.' }]);
}
function openMenu() {
  if (ride) return; ov.classList.remove('hidden');
  const here = !cur || cur.id === 'cff' ? 'gare' : cur.id, dests = ['gare', 'vevey', 'montreux', 'villeneuve'].filter(k => k !== here);
  const rows = dests.map(k => { const d = SC[k], nm = k === 'gare' ? 'Lausanne' : d.name, min = k === 'gare' ? (SC[here].min || 20) : d.min, pr = k === 'gare' ? (SC[here].price || 9) : d.price;
    return `<button type="button" data-to="${k}"><b>${d.line || 'RE'} · ${nm}</b><span>${min} min · ${pr} CHF</span></button>`; }).join('');
  ov.innerHTML = `<div class="mt-h"><span class="mt-logo">🚆</span><b>${SC[here].name}</b><button type="button" class="mt-x">Fermer</button></div><div class="mt-l">${rows}</div><div class="mt-f">Trajet le long du Léman, par Lavaux et Vevey</div>`;
  ov.querySelector('.mt-x').onclick = close;
  ov.querySelectorAll('[data-to]').forEach(b => b.onclick = () => depart(b.dataset.to));
  if (TR_HOOKS.menu) TR_HOOKS.menu(ov, here, openMenu);
}
function close() { ov.classList.add('hidden'); ov.classList.remove('mt-full'); ov.innerHTML = ''; }
async function depart(to) {
  const here = !cur || cur.id === 'cff' ? 'gare' : cur.id, pr = to === 'gare' ? (SC[here].price || 9) : SC[to].price;
  if (S.money < pr) { A.toast('Il faut ' + pr + ' CHF pour le billet', true); return; }
  ov.innerHTML = '<canvas class="mt-c" width="640" height="300"></canvas>'; ov.classList.add('mt-full');
  ov.classList.remove('hidden');
  ride = { from: here, to, t: 0, dur: 11, sc: null, pr };
  (to === 'gare' ? ensure('cff').then(sc => sc || ensure('gare')) : ensure(to)).then(sc => { if (ride) ride.sc = sc || 'none'; });
}
function arrive() {
  const r = ride; ride = null; close();
  if (r.sc === 'none' || !r.sc) { A.toast(SC[r.to].name + ' : la ville est encore en construction, les cartes arrivent bientôt. Retour en gare.', true); return; }
  addMoney(-r.pr, 'Billet de train ' + (r.to === 'gare' ? 'Lausanne' : SC[r.to].name));
  place(r.sc, r.sc.id === 'cff' ? r.sc.quai : r.to === 'gare' ? r.sc.door : null);
  A.toast('🚆 ' + (r.to === 'gare' ? 'Lausanne, gare' : SC[r.to].name) + ' · bienvenue');
}
function drawRide() {
  const now = performance.now(); ride.t += Math.min(.1, (now - (ride.last || now)) / 1000); ride.last = now;
  const c = ov.querySelector('canvas'); if (!c) return; const x = c.getContext('2d'), Wd = 640, H = 300, t = ride.t, k = Math.min(1, t / 1.2, (ride.dur - t) / 1.2), sp = Math.max(.1, k);
  const s = ride.sx = (ride.sx || 0) + sp * 1.6 * (ride.last2 ? (now - ride.last2) / 16 : 1); ride.last2 = now;
  const sky = x.createLinearGradient(0, 0, 0, H * .5); sky.addColorStop(0, '#7fb2e0'); sky.addColorStop(1, '#d8e8f2'); x.fillStyle = sky; x.fillRect(0, 0, Wd, H);
  // Alpes (lointaines, lentes) puis lac et voiliers
  x.fillStyle = '#7d8ea8'; x.beginPath(); x.moveTo(0, 130); for (let i = 0; i <= Wd; i += 10) { const u = (i + s * .05) * .02; x.lineTo(i, 110 - Math.abs(Math.sin(u) * 40 + Math.sin(u * 2.7) * 18)); } x.lineTo(Wd, 140); x.lineTo(0, 140); x.fill();
  x.fillStyle = '#ffffffcc'; x.beginPath(); for (let i = 0; i <= Wd; i += 10) { const u = (i + s * .05) * .02, y = 110 - Math.abs(Math.sin(u) * 40 + Math.sin(u * 2.7) * 18); if (y < 85) { x.moveTo(i, y); x.lineTo(i + 10, y + 6); x.lineTo(i - 4, y + 8); } } x.fill();
  x.fillStyle = '#3a78a8'; x.fillRect(0, 138, Wd, 60);
  for (let i = 0; i < 4; i++) { const bx = ((i * 190 - s * .25) % 760 + 760) % 760 - 60; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(bx, 160); x.lineTo(bx + 12, 140); x.lineTo(bx + 14, 160); x.fill(); x.fillStyle = '#20384a'; x.fillRect(bx - 4, 160, 22, 3); }
  // vignes de Lavaux en terrasses (rapides)
  for (let r = 0; r < 4; r++) { x.fillStyle = r % 2 ? '#5f8a3a' : '#4a7230'; const y = 196 + r * 18; x.fillRect(0, y, Wd, 18); x.fillStyle = '#c8b890'; x.fillRect(0, y + 15, Wd, 3);
    x.fillStyle = '#3a5a22'; for (let i = 0; i < 30; i++) { const vx = ((i * 26 - s * (.8 + r * .3)) % 780 + 780) % 780 - 40; x.fillRect(vx, y + 4, 10, 10); } }
  // poteaux caténaire qui défilent, cadre de fenêtre
  for (let i = 0; i < 3; i++) { const px = ((i * 260 - s * 3.2) % 780 + 780) % 780 - 60; x.fillStyle = '#555'; x.fillRect(px, 40, 6, 230); x.fillRect(px - 20, 50, 46, 4); }
  x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, Wd, 26); x.fillRect(0, H - 34, Wd, 34); x.fillRect(0, 0, 26, H); x.fillRect(Wd - 26, 0, 26, H); x.fillRect(Wd / 2 - 6, 0, 12, H);
  const dest = ride.to === 'gare' ? 'Lausanne' : SC[ride.to].name, stops = ride.to === 'gare' ? ['Vevey', 'Cully', 'Lausanne'] : ride.to === 'vevey' ? ['Pully', 'Cully', 'Vevey'] : ride.to === 'montreux' ? ['Cully', 'Vevey', 'Montreux'] : ['Vevey', 'Montreux', 'Villeneuve'];
  const si = Math.min(stops.length - 1, Math.floor(t / ride.dur * stops.length));
  x.fillStyle = '#c8102e'; x.fillRect(36, 6, 30, 16); x.fillStyle = '#fff'; x.font = 'bold 12px sans-serif'; x.fillText('RE', 41, 19);
  x.fillStyle = '#1a1a1a'; x.font = 'bold 15px sans-serif'; x.fillText((t < ride.dur - 1.5 ? 'Prochain arrêt : ' + stops[si] : 'Terminus : ' + dest) + ' · direction ' + dest, 74, 19);
  const p = Math.min(1, t / ride.dur); x.fillStyle = '#00000022'; x.fillRect(36, H - 18, Wd - 72, 5); x.fillStyle = '#c8102e'; x.fillRect(36, H - 18, (Wd - 72) * p, 5);
  if (t < .5 || t > ride.dur - .5) { x.fillStyle = `rgba(0,0,0,${t < .5 ? 1 - t / .5 : (t - ride.dur + .5) / .5})`; x.fillRect(0, 0, Wd, H); }
  if (t >= ride.dur && ride.sc) arrive();
}

// ------------------------------------------------------------------ API
export function initTrains(api) {
  A = api; rivieraInit(api);
  ov = document.createElement('div'); ov.id = 'train'; ov.className = 'hidden'; document.body.appendChild(ov);
  ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'click'].forEach(ev => ov.addEventListener(ev, e => e.stopPropagation()));
  addEventListener('keydown', e => { if (ov.classList.contains('hidden')) return; e.stopPropagation(); if (e.code === 'Escape' && !ride) close(); }, true);
  try { // totem « Gare · Trains Riviera » à côté du Flon
    const f = PL.flon, q = A.snapToWalk(f.x + 12, f.z + 16), y = groundAt(q.x, q.z, (q.y ?? 0) + 2); home = { x: q.x, z: q.z };
    const g = new THREE.Group(); g.position.set(q.x + 1.2, y, q.z); scene.add(g);
    const post = new THREE.Mesh(new THREE.BoxGeometry(.5, 4.2, .5), std(0x2a2d33, { m: .6 })); post.position.y = 2.1; g.add(post);
    const s = label('GARE · Trains Riviera', '#ffffff', '#c8102e', 3.4); s.position.y = 4.6; g.add(s);
    const s2 = label('Montreux · Villeneuve', '#ffd36a', 'rgba(10,14,22,.85)', 2.6); s2.position.y = 3.9; g.add(s2);
    totem = { x: q.x, z: q.z, g };
  } catch (e) { console.warn('trains', e); }
  try { // v39 : panneau au sud de la ville, vers la vraie gare CFF (on y descend à pied)
    const q = A.snapToWalk(-200, W.play + 18), y = groundAt(q.x, q.z, (q.y ?? 0) + 2), g = new THREE.Group(); g.position.set(q.x, y, q.z); scene.add(g);
    const post = new THREE.Mesh(new THREE.BoxGeometry(.5, 4.2, .5), std(0x2a2d33, { m: .6 })); post.position.y = 2.1; g.add(post);
    const s = label('↓ Gare CFF · Trains', '#ffffff', '#c8102e', 3.4); s.position.y = 4.6; g.add(s);
    const s2 = label('ACTION · rejoindre la gare', '#ffd36a', 'rgba(10,14,22,.85)', 2.6); s2.position.y = 3.9; g.add(s2);
    cffSign = { x: q.x, z: q.z };
  } catch (e) { console.warn('panneau gare', e); }
  ready = true;
  try { if (!localStorage.getItem('lzs-trains-hint')) setTimeout(() => { if (cur) return; localStorage.setItem('lzs-trains-hint', '1'); A.toast('🚆 Trains pour la Riviera : descends à pied vers la gare CFF (sud de la ville) ou prends le m2 au Flon'); }, 45000); } catch (e) {}
}
let boardT = 0, lastDry = null, walkT = 0;
// v39 : passage à pied entre Lausanne (sud de la carte) et le quartier de la gare
async function walkTo(id, x) {
  const f = document.getElementById('fade'); if (f) { f.style.transition = 'opacity .35s'; f.style.opacity = 1; }
  const sc = await ensure(id); walkT = 2.5; if (A.pl.fly || S.state !== 'play') { if (f) f.style.opacity = 0; return; }
  if (!sc) { if (f) f.style.opacity = 0; A.toast('Le quartier de la gare est en travaux', true); return; }
  place(sc, sc.entry(x)); A.toast('🚉 Quartier de la Gare · les trains partent des quais');
  setTimeout(() => { if (f) f.style.opacity = 0; }, 250);
}
function backNorth(x) { toLausanne(clamp(x, -W.play + 5, W.play + 25), W.play + 12, 'Lausanne centre'); }
// v40 : retour dans Lausanne à un point donné (à pied depuis la gare, ou en bus TL)
export function toLausanne(x, z, msg) {
  const f = document.getElementById('fade'); if (f) { f.style.transition = 'opacity .35s'; f.style.opacity = 1; }
  if (cur && cur.riv) rivieraLeave(cur.riv); if (cur && cur.onLeave) cur.onLeave();
  const sc = cur; if(sc?.balises)sc.balises.session=null; if (sc && sc.g) sc.g.visible = false; cur = null; W.xSolids = null; walkT = 4;
  A.teleport(x, z); if (!solidAt(x, z, terrainH(x, z) + 1)) { const p = A.pl; p.x = x; p.z = z; p.y = groundAt(x, z, terrainH(x, z) + 2); p.vy = 0; }
  if (A.pl.z > W.play + 24) { A.pl.z = W.play + 14; A.pl.y = groundAt(A.pl.x, A.pl.z, A.pl.y + 2); }
  A.commitPosition?.();
  if (msg) A.toast(msg);
  setTimeout(() => { if (f) f.style.opacity = 0; }, 250);
}
function cffTick(p,dt) {
  if (walkT > 0) walkT -= 1 / 60;
  if (!p.fly && !p.car && cur.exitNorth && Math.hypot(p.x-cur.exitNorth.x,p.z-cur.exitNorth.z)<3 && !A.busyUI()) { A.prompt('<b>E</b> Rejoindre Lausanne centre',()=>backNorth(p.x)); return true; }
  if (A.busyUI() || !ov.classList.contains('hidden')) return true;
  if (Math.hypot(p.x - cur.m2.x, p.z - cur.m2.z) < 5) { A.prompt('<b>E</b> m2 · retour au Flon', () => leave()); return true; }
  const near = cur.trainPts.some(q => Math.hypot(p.x - q[0], p.z - q[1]) < q[2]);
  if (near) { A.prompt('<b>E</b> Prendre le train · Vevey, Montreux, Villeneuve', openMenu); return true; }
  if(homeGardenTick(cur,S,A,dt,animate,SCENE_MAP.setPin))return true;
  if(petitCheneTick(cur,S,A,SCENE_MAP.setPin))return true;
  if(sainteLuceTick(cur,S,A,SCENE_MAP.setPin))return true;
  return true;
}
function gareDecor(sc, D, { g, Y, hz, free }) {
  const L = D.landmarks || {}, spot = (x, z) => { for (let r = 0; r < 30; r += 1.5) for (let a = 0; a < 6.28; a += .5) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (free(X, Z)) return { x: X, z: Z }; } return { x, z }; };
  const totemAt = (q, t1, t2, col) => { const y = Y + hz(q.x, q.z), m = new THREE.Mesh(new THREE.BoxGeometry(.5, 4.2, .5), std(0x2a2d33, { m: .6 })); m.position.set(q.x, y + 2.1, q.z); g.add(m);
    const a = label(t1, '#ffffff', col, 3.6); a.position.set(q.x, y + 4.7, q.z); g.add(a); if (t2) { const b = label(t2, '#ffd36a', 'rgba(10,14,22,.85)', 3.2); b.position.set(q.x, y + 3.9, q.z); g.add(b); } };
  const pg = L.place_gare || L.gare, qa = L.quais || L.gare, m2 = L.m2_gare || pg;
  sc.m2 = spot(m2[0], m2[1]); totemAt(sc.m2, 'Ⓜ m2 · Lausanne-Gare', 'Flon · Ouchy', '#d1121b');
  const tp = spot(pg[0], pg[1]); totemAt(tp, '🚆 Trains · Riviera', 'Vevey · Montreux · Villeneuve', '#c8102e');
  sc.quai = spot(qa[0], qa[1] - 4);
  totemAt(sc.quai, '🚆 Quais · Voie 1', 'RE Vevey · Montreux · Villeneuve', '#c8102e');
  sc.trainPts = [[tp.x, tp.z, 5], [sc.quai.x, sc.quai.z, 6], [L.gare[0], L.gare[1], 12]];
  sc.north = D.grid.z0 + 5;
  const pc = L.petit_chene || [-126, 368], nq = spot(pc[0], D.grid.z0 + 14); totemAt(nq, '↑ Lausanne centre', 'Petit-Chêne · Saint-François', '#1d64c8');
  sc.exitNorth=nq;
  sc.entry = x => { const X = clamp(x, D.grid.x0 + 20, D.grid.x0 + (D.grid.nx - 1) * D.grid.step - 20); return spot(X, D.grid.z0 + 16); };
  for (const k of ['place_gare', 'petit_chene']) { const q = L[k]; if (!q) continue; const s = label(k === 'place_gare' ? 'Place de la Gare' : 'Rue du Petit-Chêne', '#ffffff', 'rgba(10,14,22,.8)', 6); s.position.set(q[0], Y + hz(q[0], q[1]) + 8, q[1]); g.add(s); }
}
export function trainsTick(dt) {
  cityRoute(dt);
  if (!ready || !A) return;
  if (ride) { drawRide(); return; }
  const p = A.pl;
  if(!A.inside())tickPocketWalker(cur?cur.streetPockets:W.streetPockets,p,dt,makeHuman,animate);
  if(!cur&&!A.inside())W.streetTerraces?.tick(p,dt);
  if (cur) {
    if(cur.rivage?.sports && !A.inside())cur.rivage.sports.tick(dt,A);
    if(cur.terraces&&!A.inside())cur.terraces.tick(p,dt);
    if(cur.signals)tickRoadSignals(cur.signals,cur.signals.time+dt);
    if (A.inside()) return;
    if (p.y < cur.Y - 40) {
      // Rétablir le dernier point praticable de cette carte, pas le quai de départ après chaque anomalie.
      const safe = lastDry || cur.spawn, y = cur.floor(safe.x,safe.z) ?? cur.Y;
      p.x=safe.x; p.z=safe.z; p.y=y+.3; p.vy=0; p.fly=false; p.ground=false;
      if (p.hm) p.hm.g.position.set(p.x,p.y,p.z);
      A.toast('Retour au dernier point sûr de ' + cur.name);
      A.commitPosition?.();
    }
    if (cur.hAt && p.y < (cur.floor(p.x,p.z) ?? cur.Y) + 2.5 && !p.fly) { // pas de baignade : le lac et le bord de la carte arrêtent le joueur (sauf sur les jetées)
      const h = cur.hAt(p.x, p.z), pier = cur.piers.some(pr => p.x > pr.bb[0] && p.x < pr.bb[1] && p.z > pr.bb[2] && p.z < pr.bb[3] && inPoly(pr.p, p.x, p.z));
      if ((h === null || h < .25) && !pier) {
        const close=lastDry&&Math.hypot(p.x-lastDry.x,p.z-lastDry.z)<5;
        const q=close?shoreContact(lastDry,p,(x,z)=>dryIn(cur,x,z)):null;
        if(q){p.x=q.x;p.z=q.z;p.y=cur.floor(q.x,q.z)??p.y;p.vy=0;
          if(p.car){p.car.x=q.x;p.car.z=q.z;p.car.vx=p.car.vz=p.car.speed=0;p.car.y=p.y;p.car.g?.position.set(q.x,p.y,q.z);}
          p.hm?.g?.position.set(q.x,p.y,q.z);
        }else if(!cur.mapEdge&&lastDry){p.x=lastDry.x;p.z=lastDry.z;}
      } else lastDry = { x: p.x, z: p.z }; }
    if (cur.riv && rivieraTick(dt, cur.riv)) return;
    if (cur.onTick && cur.onTick(dt)) return;
    if (cur.id === 'gare') { boardT -= dt; if (boardT < 0) { boardT = 20; cur.board.userData.draw(); }
      const h = ENV.hour || 12, mm = (h % 1) * 60; cur.hands[0].rotation.z = -(h % 12) / 12 * Math.PI * 2; cur.hands[1].rotation.z = -mm / 60 * Math.PI * 2; cur.hands[2].rotation.z = -(performance.now() / 1000 % 60) / 60 * Math.PI * 2;
      for (const r of cur.riders) animate(r, 'idle', dt); }
    if (cur.id === 'cff') gareTick(cur);
    if (A.busyUI() || !ov.classList.contains('hidden')) return;
    if(cur.balises&&(Math.abs(p.y-cur.Y)<160)&&rivieraBalisesTick(cur,S,A,dt,SCENE_MAP.setPin))return;
    if (cur.id === 'cff') { if (cffTick(p,dt)) return; return; }
    if(cur.veveyGare&&veveyGareTick(cur,A,openMenu,SCENE_MAP.setPin))return;
    if (cur.id === 'gare') {
      if (Math.abs(p.x - cur.exit.x) < 4 && Math.abs(p.z - cur.exit.z) < 2.5) { A.prompt('<b>E</b> Sortir de la gare · m2 vers le Flon', leave); return; }
      if (Math.abs(p.z - cur.door.z) < 2.6 && p.x > -54 && p.x < 54) { A.prompt('<b>E</b> Monter dans le train · Montreux, Villeneuve', openMenu); return; }
    } else if (cur.riv && !cur.riv.lite && !rivBusy() && TR_HOOKS.city && TR_HOOKS.city(cur)) { return;
    } else if (!cur.veveyGare&&!p.fly&&!p.car&&cur.riv && !cur.riv.lite && !rivBusy() && Math.hypot(p.x - cur.door.x, p.z - cur.door.z) < 6) { A.prompt('<b>E</b> Train · Lausanne et la Riviera', openMenu); return; }
    return;
  }
  // v39 : au sud de la ville, on descend à pied vers la vraie gare CFF
  if (walkT > 0) walkT -= dt;
  if (!p.fly && !p.car && cffSign && !A.inside() && p.y < 180 && Math.hypot(p.x-cffSign.x,p.z-cffSign.z)<3 && !A.busyUI() && walkT <= 0) { A.prompt('<b>E</b> Rejoindre le quartier de la Gare',()=>{walkT=3;walkTo('cff',p.x);}); return; }
  if (totem && !p.car && !A.inside() && !A.busyUI() && ov.classList.contains('hidden') && Math.hypot(p.x - totem.x, p.z - totem.z) < 3) A.prompt('<b>E</b> m2 · Gare (trains) ou Ouchy (bateaux) · 3 CHF', m2Menu);
}
// v33 : le totem du Flon mène à la gare (trains) ou à Ouchy (bateaux)
function m2Menu() {
  ov.classList.remove('hidden');
  ov.innerHTML = `<div class="mt-h"><span class="mt-logo">Ⓜ</span><b>m2 · Lausanne-Flon</b><button type="button" class="mt-x">Fermer</button></div><div class="mt-l"><button type="button" data-m="gare"><b>Lausanne-Gare · Trains</b><span>Montreux, Villeneuve · 3 CHF</span></button><button type="button" data-m="ouchy"><b>Ouchy-Olympique · Bateaux</b><span>Vapeur pour Montreux, Villeneuve · 3 CHF</span></button></div><div class="mt-f">Le m2 descend de la ville jusqu’au lac</div>`;
  ov.querySelector('.mt-x').onclick = close;
  ov.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => { close(); if (b.dataset.m === 'gare') return toGare(); if (S.money < 3) { A.toast('Il faut 3 CHF pour le m2', true); return; } addMoney(-3, 'm2 Flon → Ouchy'); const sc = await goTo('ouchy'); if (!sc) A.toast('Ouchy est en travaux', true); });
}
export function trainsMini(dot) { if (totem && !cur) dot(totem.x, totem.z, '#c8102e', 4); if (cffSign && !cur) dot(cffSign.x, cffSign.z, '#c8102e', 4); }
export const TRAINS_DBG = { SC, toGare, goTo, m2Menu, depart, ensure, place, get cur() { return cur; }, get totem() { return totem; } };
