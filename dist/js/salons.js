import {prepareMobiverse} from './mobiverse.js';
// v49 : intérieurs de prestige. Quatre lieux qui s'ajoutent aux 14 intérieurs existants (interiors.js) :
//  · QG du Capitaine (Palud) : salon cuir, bureau de direction, coffre-fort, cheminée, tableau des opérations, sauvegarde et personnalisation
//  · Le Velours, lounge du Flon : bar, tabourets, néons, tables des familles (missions et échanges selon Héros ou Vilain)
//  · Poste de contrôle des tunnels du m2 (sous le Flon) : consoles, écrans, archives, tunnel ; infiltration ou affrontement
//  · Galerie du Quai, à Ouchy : baies vitrées sur le lac, œuvres encadrées, sculptures ; achat d'œuvres pour le QG, enquête ou vol
// Les trois premiers utilisent le moteur d'interiors.js (salle sous la porte, W.inside) ; la galerie est une petite scène (trains.js),
// comme les appartements de famille. Tous les lieux sont fictifs. Aucun gang n'est placé près des maisons de famille.
import { THREE, scene, $, clamp, rand } from './core.js';
import { W } from './world.js';
import { S, addMoney, addRep, save, FACTIONS } from './game.js';
import { PL } from './mission.js';
import { addInteriorDef, addInterior, INT, IH } from './interiors.js';
import { makeHuman, animate } from './human.js';
import { makeHostile, removeHostile } from './weapons.js';
import { supState, FX } from './powers.js';
import { addWanted } from './wanted.js';
import { ENV } from './env.js';
import { METRO_DBG } from './metro.js';
import { registerScene, goTo, backdrop, label, trCur } from './trains.js';

let A = null;
const ST = (() => { try { return Object.assign({ style: 0, art: [], dos: [], contrat: 0, wins: 0 }, JSON.parse(localStorage.getItem('lzs-salons') || '{}')); } catch (e) { return { style: 0, art: [], dos: [], contrat: 0, wins: 0 }; } })();
const keep = () => { try { localStorage.setItem('lzs-salons', JSON.stringify(ST)); } catch (e) {} };
const hourId = () => Math.floor(Date.now() / 36e5);
const align = () => (supState().align === 'villain' ? 'villain' : 'hero');
const karma = v => { const s = supState(); s.karma = clamp((s.karma || 0) + v, -100, 100); };
const { mat, box, cyl, npc, LK, table, plant } = IH;

// ------------------------------------------------------------------ textures (canvas, mises en cache)
const TX = new Map();
function ctex(key, w, h, draw, rep) {
  let t = TX.get(key);
  if (!t) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TX.set(key, t); }
  if (!rep) return t;
  const k = key + '@' + rep.join('x'); let r = TX.get(k);
  if (!r) { r = t.clone(); r.wrapS = r.wrapT = THREE.RepeatWrapping; r.repeat.set(rep[0], rep[1]); r.needsUpdate = true; TX.set(k, r); }
  return r;
}
const noise = (x, w, h, a = .06, n = 1400) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } };
const parquet = (a, b) => ctex('parq' + a, 256, 256, (x, w, h) => { // chevrons
  x.fillStyle = a; x.fillRect(0, 0, w, h);
  for (let j = -2; j < 10; j++) for (let i = 0; i < 9; i++) { const ox = i * 32, oy = j * 32 + (i % 2) * 16; x.save(); x.translate(ox, oy); x.rotate(i % 2 ? -Math.PI / 4 : Math.PI / 4); x.fillStyle = i * 7 + j * 3 & 1 ? a : b; x.fillRect(0, 0, 44, 14); x.strokeStyle = 'rgba(0,0,0,.35)'; x.strokeRect(0, 0, 44, 14); x.restore(); }
  noise(x, w, h, .05);
});
const leather = c => ctex('cuir' + c, 128, 128, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const cx = i * 32 + (j % 2) * 16, cy = j * 32 + 16, g = x.createRadialGradient(cx, cy, 1, cx, cy, 18); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.25, 'rgba(0,0,0,.1)'); g.addColorStop(1, 'rgba(255,255,255,.08)'); x.fillStyle = g; x.fillRect(cx - 18, cy - 18, 36, 36); } noise(x, w, h, .08, 600); });
const panel = c => ctex('lambris' + c, 256, 128, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 4; x.strokeRect(i * 64 + 8, 10, 48, h - 20); x.strokeStyle = 'rgba(255,230,190,.18)'; x.lineWidth = 2; x.strokeRect(i * 64 + 12, 14, 40, h - 28); } for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(0, Math.random() * h, w, 1); } });
const STYLES = [ // personnalisation du QG : papier peint, lambris, cuir
  { name: 'Salon vert du Capitaine', wall: '#2c4a3a', orn: 'rgba(214,184,120,.22)', wood: '#4a2e1c', cuir: '#5a2e18', glow: 0xffc890 },
  { name: 'Nuit bleue du Léman', wall: '#1e2c4a', orn: 'rgba(170,200,255,.18)', wood: '#2a2420', cuir: '#2a2a30', glow: 0x9fc8ff },
  { name: 'Bordeaux et or de la Famille', wall: '#4a1a22', orn: 'rgba(240,200,110,.28)', wood: '#3a1e14', cuir: '#3a1410', glow: 0xffb070 },
];
const damask = st => ctex('damas' + st.wall, 128, 128, (x, w, h) => {
  x.fillStyle = st.wall; x.fillRect(0, 0, w, h); x.fillStyle = st.orn;
  for (const [cx, cy] of [[32, 32], [96, 96], [96, 32 - 64], [32, 96 + 0]]) { x.save(); x.translate(cx, cy); for (let k = 0; k < 6; k++) { x.rotate(Math.PI / 3); x.beginPath(); x.ellipse(0, 10, 4, 11, 0, 0, 7); x.fill(); } x.beginPath(); x.arc(0, 0, 4, 0, 7); x.fill(); x.restore(); }
  x.fillRect(0, 0, w, 1); noise(x, w, h, .05, 500);
});
const brick = () => ctex('brique', 256, 256, (x, w, h) => { x.fillStyle = '#3a2420'; x.fillRect(0, 0, w, h); for (let j = 0; j < 16; j++) for (let i = -1; i < 5; i++) { const l = 28 + Math.random() * 18; x.fillStyle = `hsl(${10 + Math.random() * 12},${35 + Math.random() * 20}%,${22 + Math.random() * 12}%)`; x.fillRect(i * 64 + (j % 2) * 32 + 2, j * 16 + 2, 60, 12); } noise(x, w, h, .1, 2400); });
const concrete = (c = '#7a7c78') => ctex('beton' + c, 256, 256, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); noise(x, w, h, .09, 5000); for (let i = 0; i < 10; i++) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,30,20,.18)'); x.fillStyle = g; x.fillRect(Math.random() * w, 0, 6 + Math.random() * 20, h); } x.strokeStyle = 'rgba(0,0,0,.25)'; x.strokeRect(0, 0, w, h); });
const grating = () => ctex('caillebotis', 128, 128, (x, w, h) => { x.fillStyle = '#2a2c2e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#4a4e52'; x.lineWidth = 3; for (let i = 0; i < 128; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } noise(x, w, h, .12, 600); });
const marble = () => ctex('marbre', 256, 256, (x, w, h) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = (i + j) % 2 ? '#e2ddd2' : '#5a5856'; x.fillRect(i * 64, j * 64, 64, 64); } x.strokeStyle = 'rgba(160,150,140,.35)'; for (let k = 0; k < 30; k++) { x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let s = 0; s < 6; s++) { px += rand(-20, 20); py += rand(-20, 20); x.lineTo(px, py); } x.stroke(); } x.strokeStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } });
const stripes = () => ctex('rayures', 128, 32, (x, w, h) => { x.fillStyle = '#f2c018'; x.fillRect(0, 0, w, h); x.fillStyle = '#1a1a1a'; for (let i = -32; i < w; i += 32) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + 16, h); x.lineTo(i + 32, 0); x.lineTo(i + 16, 0); x.fill(); } });
const glow = () => ctex('halo', 128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
function neonTex(txt, col, font = 64) { return ctex('neon' + txt + col, 512, 128, (x, w, h) => { x.font = `700 ${font}px Barlow Condensed, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = col; x.shadowBlur = 26; x.fillStyle = col; for (let i = 0; i < 3; i++) x.fillText(txt, w / 2, h / 2); x.shadowBlur = 0; x.fillStyle = '#ffffff'; x.globalAlpha = .75; x.fillText(txt, w / 2, h / 2); }); }
// œuvres d'art (toutes inventées, peintes au pinceau de canvas)
const ART = {
  leman: { name: 'Le Léman au crépuscule', price: 900, draw: (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h * .55); g.addColorStop(0, '#2a2a5a'); g.addColorStop(.6, '#e8784a'); g.addColorStop(1, '#f2c27a'); x.fillStyle = g; x.fillRect(0, 0, w, h * .55); x.fillStyle = '#5a6a8a'; x.beginPath(); x.moveTo(0, h * .5); for (let i = 0; i <= 12; i++) x.lineTo(i * w / 12, h * (.3 + Math.abs(Math.sin(i * 1.7)) * .2)); x.lineTo(w, h * .55); x.lineTo(0, h * .55); x.fill(); x.fillStyle = '#eef2f8'; for (let i = 2; i < 6; i++) { x.beginPath(); x.moveTo(i * w / 8, h * .34); x.lineTo(i * w / 8 + 9, h * .3 - (i % 2) * 6); x.lineTo(i * w / 8 + 18, h * .36); x.fill(); } const s = x.createLinearGradient(0, h * .55, 0, h); s.addColorStop(0, '#d8885a'); s.addColorStop(1, '#1a2a4a'); x.fillStyle = s; x.fillRect(0, h * .55, w, h * .45); x.fillStyle = 'rgba(255,220,160,.6)'; for (let i = 0; i < 14; i++) x.fillRect(w * .45 + rand(-14, 14), h * .58 + i * 5, rand(6, 22), 2); } },
  orage: { name: 'Orage sur la Cathédrale', price: 1200, draw: (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a0e2a'); g.addColorStop(1, '#4a2a6a'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#120c18'; x.fillRect(w * .3, h * .45, w * .4, h * .55); x.beginPath(); x.moveTo(w * .42, h * .45); x.lineTo(w * .46, h * .12); x.lineTo(w * .5, h * .45); x.fill(); x.fillRect(w * .58, h * .3, w * .08, h * .2); x.beginPath(); x.moveTo(w * .57, h * .3); x.lineTo(w * .62, h * .16); x.lineTo(w * .67, h * .3); x.fill(); x.strokeStyle = '#d8b0ff'; x.lineWidth = 3; x.shadowColor = '#b080ff'; x.shadowBlur = 12; x.beginPath(); x.moveTo(w * .8, 0); x.lineTo(w * .7, h * .15); x.lineTo(w * .76, h * .2); x.lineTo(w * .47, h * .12); x.stroke(); x.shadowBlur = 0; x.fillStyle = '#ffd36a'; for (let i = 0; i < 6; i++) x.fillRect(w * .33 + i * w * .055, h * .7, 5, 8); } },
  vigne: { name: 'Vignes de Lavaux', price: 700, draw: (x, w, h) => { x.fillStyle = '#9fc8ee'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a6ab0'; x.fillRect(0, h * .62, w, h * .38); for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#6a9a3a' : '#7aaa44'; x.beginPath(); x.moveTo(0, h * (.15 + i * .055)); x.lineTo(w, h * (.05 + i * .06)); x.lineTo(w, h * (.1 + i * .06)); x.lineTo(0, h * (.2 + i * .055)); x.fill(); } x.fillStyle = '#e8dcc8'; x.fillRect(w * .62, h * .3, 18, 12); x.fillStyle = '#a04a2a'; x.beginPath(); x.moveTo(w * .62 - 2, h * .3); x.lineTo(w * .62 + 9, h * .24); x.lineTo(w * .62 + 20, h * .3); x.fill(); } },
  portrait: { name: 'Portrait de la Signora', price: 0, draw: (x, w, h) => { x.fillStyle = '#2a1a14'; x.fillRect(0, 0, w, h); const g = x.createRadialGradient(w / 2, h * .4, 4, w / 2, h * .4, w * .5); g.addColorStop(0, 'rgba(200,140,80,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#0e0a08'; x.beginPath(); x.ellipse(w / 2, h * .36, w * .13, h * .17, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(w * .2, h); x.quadraticCurveTo(w / 2, h * .45, w * .8, h); x.fill(); x.fillStyle = '#c8a040'; x.beginPath(); x.arc(w / 2, h * .62, 4, 0, 7); x.fill(); } },
  abstrait: { name: 'Composition n° 7', price: 0, draw: (x, w, h) => { x.fillStyle = '#f2ede2'; x.fillRect(0, 0, w, h); x.lineWidth = 6; x.strokeStyle = '#111'; for (const v of [.3, .62]) { x.beginPath(); x.moveTo(w * v, 0); x.lineTo(w * v, h); x.stroke(); } x.beginPath(); x.moveTo(0, h * .55); x.lineTo(w, h * .55); x.stroke(); x.fillStyle = '#d82a2a'; x.fillRect(0, 0, w * .3 - 3, h * .55 - 3); x.fillStyle = '#2a4ad8'; x.fillRect(w * .62 + 3, h * .55 + 3, w, h); x.fillStyle = '#f2c018'; x.fillRect(w * .3 + 3, h * .55 + 3, w * .32 - 6, h * .2); } },
  voilier: { name: 'Régate devant Ouchy', price: 0, draw: (x, w, h) => { x.fillStyle = '#cfe4f2'; x.fillRect(0, 0, w, h * .6); x.fillStyle = '#2a6aa0'; x.fillRect(0, h * .6, w, h * .4); for (let i = 0; i < 4; i++) { const cx = w * (.18 + i * .22), cy = h * (.6 + (i % 2) * .05); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx, cy - 36 + i * 3); x.lineTo(cx + 20, cy); x.fill(); x.fillStyle = '#5a3a24'; x.fillRect(cx - 8, cy, 30, 5); } x.fillStyle = '#9aa8b8'; x.beginPath(); x.moveTo(0, h * .6); x.lineTo(w * .3, h * .38); x.lineTo(w * .55, h * .6); x.fill(); } },
};
const artTex = (id, fake) => ctex('art' + id + (fake ? 'f' : ''), 160, 120, (x, w, h) => { ART[id].draw(x, w, h); if (fake) { x.fillStyle = 'rgba(80,255,120,.0)'; x.fillRect(0, 0, w, h); } noise(x, w, h, .05, 500); });
const rpt = (fn, key, r) => { fn(); return ctex(key, 0, 0, null, r); }; // texture répétée
const damR = st => rpt(() => damask(st), 'damas' + st.wall, [7, 1.5]), panR = c => rpt(() => panel(c), 'lambris' + c, [8, 1]), cuirR = c => rpt(() => leather(c), 'cuir' + c, [2, 2]);
const tmat = (map, o = {}) => new THREE.MeshStandardMaterial({ map, color: o.col ?? 0xffffff, roughness: o.r ?? .7, metalness: o.m ?? 0, emissive: o.e ?? 0xffffff, emissiveMap: o.e === undefined ? map : null, emissiveIntensity: o.ei ?? .3 });
const addMat = (col, op = 1) => new THREE.MeshBasicMaterial({ map: glow(), color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
function plane(R, w, h, m, x, y, z, ry = 0, rx = 0) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0, 'YXZ'); R.g.add(p); return p; }
function slab(R, w, h, d, m, x, y, z, ry = 0, solid = false) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y + h / 2, z); b.rotation.y = ry; R.g.add(b); if (solid) { const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2; R.solids.push([x - hw - .25, x + hw + .25, z - hd - .25, z + hd + .25]); } return b; }
const pool = (R, x, y, z, s, col, op = .35, ry = 0, rx = -Math.PI / 2) => plane(R, s, s, addMat(col, op), x, y, z, ry, rx);
// habillage des murs (bas + haut), sol, plafond ; la porte de sortie reste au centre du mur +z
function dress(R, { lower, upper, split = 1.1, floor, ceil, front = true }) {
  const { hw, hd, H } = R, e = .025;
  if (floor) plane(R, hw * 2, hd * 2, floor, 0, .012, 0, 0, -Math.PI / 2);
  if (ceil) plane(R, hw * 2, hd * 2, ceil, 0, H - .012, 0, 0, Math.PI / 2);
  const wall = (w, x, z, ry) => { if (lower) plane(R, w, split, lower, x, split / 2, z, ry); if (upper) plane(R, w, H - split, upper, x, split + (H - split) / 2, z, ry); };
  wall(hw * 2, 0, -hd + e, 0); wall(hd * 2, -hw + e, 0, Math.PI / 2); wall(hd * 2, hw - e, 0, -Math.PI / 2);
  if (front) { const sw = hw - .75; for (const s of [-1, 1]) wall(sw, s * (.75 + sw / 2), hd - e, Math.PI); if (upper) plane(R, 1.5, H - 2.5, upper, 0, 2.5 + (H - 2.5) / 2, hd - e, Math.PI); }
}
function frame(R, id, x, y, z, w, h, ry, o = {}) { // tableau encadré + halo de la lampe de galerie
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; R.g.add(g);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(w + .16, h + .16, .06), mat(o.frame ?? 0xb08a3a, { m: .7, r: .3, ei: .3 })); fr.position.z = .03; g.add(fr);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tmat(artTex(id, o.fake), { r: .5, ei: .45 })); pic.position.z = .065; g.add(pic);
  if (o.lamp !== false) { const l = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .12), mat(0x1a1a1a, { m: .6 })); l.position.set(0, h / 2 + .22, .14); g.add(l); const hl = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, h * 1.5), addMat(0xffe8c0, .18)); hl.position.z = .07; g.add(hl); }
  return g;
}
function bulb(R, x, y, z, col, s = .12) { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); m.position.set(x, y, z); R.g.add(m); const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: col, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); h.scale.setScalar(s * 9); h.position.copy(m.position); R.g.add(h); return h; }
function chair(R, x, z, ry, c = 0x3a2418, cuir = null) { const m = cuir || mat(c, { r: .5 }); slab(R, .5, .08, .5, m, x, .42, z, ry); const b = slab(R, .5, .6, .08, m, x - Math.sin(ry) * .22, .5, z - Math.cos(ry) * .22, ry); for (const [a, b2] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) box(R, .04, .42, .04, 0x1a1a1a, x + a, 0, z + b2); return b; }
// petits objets répétés (livres, bouteilles, cartons) : une seule instance par groupe pour ménager le téléphone
const UBOX = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), UCYL = new THREE.CylinderGeometry(.42, .5, 1, 8).translate(0, .5, 0);
function inst(R, geo, m, items, k = .62) { const im = new THREE.InstancedMesh(geo, m, items.length), o = new THREE.Object3D(), c = new THREE.Color(); items.forEach((it, i) => { o.position.set(it[0], it[1], it[2]); o.scale.set(it[3], it[4], it[5]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHex(it[6]).multiplyScalar(k)); }); im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; R.g.add(im); return im; }
const say = (who, col, lines, choices) => { const L = lines.map(t => ({ who, col, txt: t })); if (choices) L[L.length - 1].choices = choices; A.say(L); };

// ------------------------------------------------------------------ 1. QG du Capitaine
let QG = null;
function buildQG(R) {
  const { hw, hd, H } = R, st = STYLES[ST.style % 3];
  R.mUp = tmat(damR(st), { r: .85, ei: .32 }); R.mLow = tmat(panR(st.wood), { r: .6 });
  R.mCuir = tmat(cuirR(st.cuir), { r: .45, ei: .3 });
  dress(R, { lower: R.mLow, upper: R.mUp, split: 1.15, floor: tmat(rpt(() => parquet('#7a4e2c', '#5e3a20'), 'parq#7a4e2c', [6, 4.5]), { r: .45, ei: .26 }), ceil: tmat(panR('#3a2418'), { ei: .2 }) });
  for (let x = -hw + 1.5; x < hw; x += 3) box(R, .22, .22, hd * 2, 0x2a1a10, x, H - .22, 0); // poutres
  box(R, hw * 2, .08, .06, 0x8a6a3a, 0, 1.15, -hd + .05, { m: .6 }); // cimaise dorée
  // bureau de direction, fauteuil, lampe de banquier, globe
  slab(R, 2.6, .76, 1, mat(0x4a2414, { r: .35, ei: .3 }), 0, 0, -hd + 1.9, 0, true);
  slab(R, 2.2, .02, .7, R.mCuir, 0, .76, -hd + 1.9);
  const ch = slab(R, .8, .55, .75, R.mCuir, 0, 0, -hd + .95); slab(R, .8, 1.1, .18, R.mCuir, 0, .5, -hd + .62);
  box(R, .05, .3, .05, 0xb08a3a, -.8, .78, -hd + 1.9, { m: .8 }); const shade = new THREE.Mesh(new THREE.CylinderGeometry(.08, .2, .14, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a6a3a, emissive: 0x2aff8a, emissiveIntensity: .5, side: THREE.DoubleSide })); shade.position.set(-.8, 1.12, -hd + 1.9); R.g.add(shade);
  pool(R, -.8, .79, -hd + 1.9, 1.2, 0xffe2a0, .35);
  cyl(R, .04, .9, 0x8a6a3a, 2.2, 0, -hd + 1.3, { m: .6 }); const gl = new THREE.Mesh(new THREE.SphereGeometry(.32, 18, 12), new THREE.MeshStandardMaterial({ map: ART.voilier && ctex('globe', 128, 64, (x, w, h) => { x.fillStyle = '#c8b88a'; x.fillRect(0, 0, w, h); x.fillStyle = '#6a8a4a'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(rand(0, w), rand(10, h - 10), rand(6, 18), rand(4, 12), 0, 0, 7); x.fill(); } }), roughness: .5, emissive: 0x332a1a, emissiveIntensity: .4 })); gl.position.set(2.2, 1.2, -hd + 1.3); R.g.add(gl); R.globe = gl;
  // grand tableau derrière le bureau + emplacements des œuvres achetées à Ouchy
  frame(R, 'portrait', 0, 2.25, -hd + .03, 1.3, 1, 0, { frame: 0x8a6a2a });
  R.slots = [[-3.4, 2.25, -hd + .03, 0], [3.6, 2.25, -hd + .03, 0], [hw - .03, 2.3, -3.6, -Math.PI / 2]]; R.slotG = [];
  // coffre-fort (coin arrière gauche)
  slab(R, 1, 1.3, .8, mat(0x3a3e44, { m: .75, r: .35, ei: .2 }), -hw + .8, 0, -hd + .7, 0, true);
  const dial = cyl(R, .12, .05, 0xc8c8c8, -hw + .8, .75, -hd + 1.11, { m: .9, r: .2 }); dial.rotation.x = Math.PI / 2; box(R, .35, .05, .05, 0xd8d8d8, -hw + .8, .45, -hd + 1.12, { m: .9 });
  // tableau des opérations (mur gauche) : carte de Lausanne, punaises, fils rouges
  const ops = ctex('ops', 256, 160, (x, w, h) => { x.fillStyle = '#b8925a'; x.fillRect(0, 0, w, h); noise(x, w, h, .15, 1200); x.fillStyle = '#e8e0cc'; x.fillRect(20, 14, 150, 120); x.strokeStyle = '#7a8a9a'; x.lineWidth = 2; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(20 + rand(0, 150), 14); x.lineTo(20 + rand(0, 150), 134); x.stroke(); } x.fillStyle = '#5a8ac8'; x.fillRect(20, 110, 150, 24); x.font = 'bold 13px sans-serif'; x.fillStyle = '#2a2a2a'; x.fillText('LAUSANNE', 64, 30); const P = [[60, 60], [120, 50], [90, 90], [150, 80], [40, 100]]; x.strokeStyle = '#c81a1a'; x.lineWidth = 2; x.beginPath(); P.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); for (const [a, b] of P) { x.fillStyle = '#e82a2a'; x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); } for (let i = 0; i < 4; i++) { x.fillStyle = '#f2f0e8'; x.fillRect(180, 14 + i * 34, 62, 28); x.fillStyle = '#555'; x.fillRect(186, 22 + i * 34, 40, 3); x.fillRect(186, 30 + i * 34, 30, 3); } });
  plane(R, 2.4, 1.5, tmat(ops, { ei: .35 }), -hw + .04, 1.95, 1, Math.PI / 2);
  // salon : cheminée (mur droit), canapé chesterfield, fauteuils, table basse, tapis
  slab(R, .6, 1.25, 2.2, mat(0xd8cfc0, { r: .9 }), hw - .3, 0, 0, 0, true); slab(R, .8, .1, 2.5, mat(0xe8e0d0, { r: .8 }), hw - .4, 1.25, 0);
  slab(R, .2, .7, 1.2, mat(0x0e0806, { ei: .05 }), hw - .52, .12, 0);
  R.fire = []; for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.12 + (i % 2) * .05, .5, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb040 : 0xff6a1a, transparent: true, opacity: .9, toneMapped: false })); f.position.set(hw - .55, .38, -.36 + i * .24); R.g.add(f); R.fire.push(f); }
  R.firePool = pool(R, hw - 1.6, .015, 0, 3.2, 0xff8a3a, .32); R.fireWall = pool(R, hw - .05, 1.6, 0, 3, 0xff9a4a, .18, -Math.PI / 2, 0);
  const rug = plane(R, 3.4, 2.6, tmat(ctex('tapis', 128, 96, (x, w, h) => { x.fillStyle = '#6a1a1a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d8b060'; x.lineWidth = 4; x.strokeRect(8, 8, w - 16, h - 16); x.strokeStyle = '#1a2a4a'; x.lineWidth = 3; x.strokeRect(18, 18, w - 36, h - 36); x.fillStyle = '#d8b060'; x.beginPath(); x.ellipse(w / 2, h / 2, 20, 12, 0, 0, 7); x.fill(); noise(x, w, h, .1, 600); }), { r: 1, ei: .25 }), hw - 2.9, .02, 0, Math.PI / 2, -Math.PI / 2);
  const sx = hw - 4.6; slab(R, .95, .45, 2.4, R.mCuir, sx, 0, 0, 0, true); slab(R, .28, .55, 2.4, R.mCuir, sx - .38, .45, 0); for (const s of [-1, 1]) slab(R, 1, .65, .25, R.mCuir, sx, 0, s * 1.2);
  slab(R, .7, .38, 1.2, mat(0x3a2010, { r: .3, ei: .3 }), hw - 2.9, 0, 0, 0, true); const book = slab(R, .25, .05, .32, mat(0x8a1a1a), hw - 2.9, .38, -.2); book.rotation.y = .4;
  for (const s of [-1, 1]) { const ax = hw - 2.6, az = s * 2.1; slab(R, .85, .42, .8, R.mCuir, ax, 0, az, 0, true); slab(R, .85, .55, .18, R.mCuir, ax, .42, az + s * .32); }
  // bar d'angle (avant gauche) : carafes, verres
  slab(R, 1.8, .95, .55, mat(0x3a2010, { r: .35 }), -hw + 1.3, 0, hd - 1.6, 0, true);
  for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, .26, 10), new THREE.MeshStandardMaterial({ color: [0xc87a2a, 0x8a4a1a, 0xe8c87a, 0x6a2a1a][i], transparent: true, opacity: .8, roughness: .1, emissive: 0x3a1a08, emissiveIntensity: .5 })); d.position.set(-hw + .7 + i * .38, 1.08, hd - 1.6); R.g.add(d); }
  // bibliothèque (mur gauche, au fond)
  slab(R, .4, 2.3, 2.2, mat(0x3a2010, { r: .5 }), -hw + .22, 0, -2.6, 0, true);
  { const B = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) B.push([-hw + .32, .12 + r * .55, -3.5 + i * .22, .22, .34 + (i % 3) * .04, .19, [0xa83a3a, 0x3a6a9a, 0x5a8a4a, 0xc8a04a, 0x6a5a4a][(i + r) % 5]]); inst(R, UBOX, new THREE.MeshBasicMaterial(), B); }
  plant(R, hw - .7, hd - .8, 1.1); plant(R, -hw + .7, 1.5 + 1.3, .9);
  // lustre et appliques
  const lu = new THREE.Mesh(new THREE.TorusGeometry(.55, .04, 8, 24), mat(0xb08a3a, { m: .8, r: .3 })); lu.rotation.x = Math.PI / 2; lu.position.set(0, H - .7, 0); R.g.add(lu); box(R, .03, .55, .03, 0x8a6a3a, 0, H - .58, 0);
  R.bulbs = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; R.bulbs.push(bulb(R, Math.cos(a) * .55, H - .62, Math.sin(a) * .55, st.glow, .06)); }
  R.mainPool = pool(R, 0, .02, 0, 6.5, st.glow, .16);
  for (const [x, z, ry] of [[-hw + .06, -1.5, Math.PI / 2], [hw - .06, -3.5, -Math.PI / 2]]) { pool(R, x, 2.9, z, 1.6, st.glow, .16, ry, 0); }
  // portes de sortie déjà posées par interiors.js ; points d'action
  R.acts = [
    { at: [sx + .55, 0], txt: 'te reposer sur le canapé · sauvegarder', run: () => { S.hp = 100; S.stamina = 100; ENV.hour = (ENV.hour + 2) % 24; try { save(A.pl); } catch (e) {} return 'Deux heures au coin du feu. Santé et endurance au maximum. Partie sauvegardée.'; } },
    { at: [0, -hd + 2.75], txt: 's’asseoir au bureau · personnaliser le QG', run: () => { styleMenu(R); } },
    { at: [-hw + .8, -hd + 1.6], txt: () => align() === 'hero' ? 'ouvrir le coffre-fort · preuves et réserve' : 'ouvrir le coffre-fort · la recette', run: () => coffre() },
    { at: [-hw + .9, 1], txt: 'consulter le tableau des opérations', run: () => { opsBoard(); } },
    { at: [-hw + 1.3, hd - 2.3], txt: 'se servir un verre au bar', run: () => { S.stamina = 100; const s = supState(); s.energy = Math.min(100, (s.energy || 0) + 20); return 'Un vieux whisky du Capitaine. Endurance au maximum, énergie +20.'; } },
  ];
  R.tick = dt => { const t = performance.now() * .001; R.fire.forEach((f, i) => { f.scale.y = .8 + Math.sin(t * 9 + i * 2) * .25 + Math.random() * .1; f.material.opacity = .75 + Math.random() * .2; }); R.firePool.material.opacity = .26 + Math.sin(t * 7) * .04 + Math.random() * .03; R.globe.rotation.y += dt * .2; };
  QG = R; hangArt();
}
function hangArt() { if (!QG) return; for (const g of QG.slotG) QG.g.remove(g); QG.slotG = []; ST.art.slice(0, 3).forEach((id, i) => { const [x, y, z, ry] = QG.slots[i]; QG.slotG.push(frame(QG, id, x, y, z, 1.4, 1.05, ry)); }); }
function setStyle(i) {
  ST.style = i; keep(); if (!QG) return; const st = STYLES[i];
  QG.mUp.map = QG.mUp.emissiveMap = damR(st); QG.mLow.map = QG.mLow.emissiveMap = panR(st.wood); QG.mCuir.map = QG.mCuir.emissiveMap = cuirR(st.cuir);
  for (const m of [QG.mUp, QG.mLow, QG.mCuir]) m.needsUpdate = true; for (const b of QG.bulbs) b.material.color.setHex(st.glow); QG.mainPool.material.color.setHex(st.glow);
}
function styleMenu() { say('QG du Capitaine', '#e9b44c', ['Quelle ambiance pour ton QG ? (Les œuvres achetées à la Galerie du Quai, à Ouchy, s’accrochent ici automatiquement.)'], STYLES.map((s, i) => ({ txt: s.name + (ST.style === i ? ' ✓' : ''), fn: () => { setStyle(i); A.toast('Ambiance : ' + s.name); } }))); }
function coffre() {
  const h = hourId(), s = supState();
  if (align() === 'hero' && ST.dos.length && ST.deposed !== ST.dos.length) { const n = ST.dos.length - (ST.deposed || 0); ST.deposed = ST.dos.length; keep(); karma(3 * n); addMoney(150 * n, 'Preuves remises à la justice'); return n + ' dossier' + (n > 1 ? 's' : '') + ' des archives mis à l’abri. La juge Delessert les recevra demain. +' + 150 * n + ' CHF, réputation de héros en hausse.'; }
  if (ST.coffreT === h) return 'Le coffre est vide pour l’instant. Repasse dans une heure.';
  ST.coffreT = h; keep(); const v = 200 + (S.rank || 0) * 60;
  addMoney(v, 'Coffre du QG');
  return align() === 'hero' ? 'Les dons des Lausannois pour le QG : +' + v + ' CHF.' : 'La recette des ruelles, bien rangée en liasses : +' + v + ' CHF.';
}
function opsBoard() {
  const s = supState(), reps = Object.keys(FACTIONS).map(k => [FACTIONS[k].name, Math.round(S.rep[k] || 0)]).sort((a, b) => b[1] - a[1]);
  const c = ST.contrat === 1 ? 'Contrat en cours : le poste de contrôle des tunnels du m2, sous le Flon.' : ST.wins ? 'Poste des tunnels repris ' + ST.wins + ' fois.' : 'Aucun contrat : passe au Velours, le lounge du Flon, pour écouter les familles.';
  say('Tableau des opérations', '#e9b44c', [
    (s.align === 'villain' ? 'Super-vilain' : 'Super-héros') + ' · karma ' + Math.round(s.karma || 0) + ' · ' + S.money + ' CHF en poche.',
    'Familles qui te respectent le plus : ' + reps.slice(0, 3).map(r => r[0] + ' (' + r[1] + ')').join(', ') + '. Les plus hostiles : ' + reps.slice(-2).map(r => r[0] + ' (' + r[1] + ')').join(', ') + '.',
    c + ' Dossiers trouvés dans les archives : ' + ST.dos.length + '/5. Œuvres au QG : ' + ST.art.length + '.',
  ]);
}

// ------------------------------------------------------------------ 2. Le Velours, lounge du Flon
const TABLES = [
  { f: 'nc', who: 'Malo Ferrand', look: { outfit: 8, hair: 6, hairCol: 5, skin: 2 }, at: [-6.2, -1.6] },
  { f: 'bl', who: 'Claire Dumont-Sauge', look: { body: 1, hair: 4, hairCol: 1, outfit: 6, glasses: 1 }, at: [-6.2, 2.6] },
  { f: 'vs', who: 'Un émissaire du Velvet', look: { outfit: 2, hair: 1, beard: 1, skin: 4 }, at: [5.8, 3.4] },
];
function buildVelours(R) {
  const { hw, hd, H } = R;
  dress(R, { lower: tmat(rpt(brick, 'brique', [4, 1]), { ei: .28 }), upper: tmat(rpt(brick, 'brique', [4, 2]), { ei: .28 }), split: 1, floor: tmat(rpt(() => concrete('#2a2a2e'), 'beton#2a2a2e', [4, 3]), { r: .25, m: .2, ei: .2 }), ceil: tmat(concrete('#141418'), { ei: .12 }) });
  for (let x = -hw + 1; x < hw; x += 2.5) { const d = cyl(R, .18, hd * 2, 0x5a5e62, x, H - .35, -hd, { m: .7, r: .35, ei: .18 }); d.rotation.x = Math.PI / 2; d.position.set(x, H - .35, 0); } // gaines
  // bar du fond, étagères rétro-éclairées, tabourets
  slab(R, 8, 1.1, .7, mat(0x1a1218, { r: .3, ei: .2 }), 0, 0, -hd + 1.6, 0, true); slab(R, 8.2, .06, .85, mat(0x8a6a3a, { m: .6, r: .25 }), 0, 1.1, -hd + 1.6);
  R.barStrip = plane(R, 8, .06, new THREE.MeshBasicMaterial({ color: 0xff3ab0, toneMapped: false }), 0, .1, -hd + 1.24);
  plane(R, 8, 1.6, addMat(0xff5ac8, .22), 0, 2.1, -hd + .05);
  { const B = []; for (let r = 0; r < 3; r++) { slab(R, 7.6, .05, .32, mat(0x3a3a40, { m: .6 }), 0, 1.5 + r * .5, -hd + .2); for (let i = 0; i < 22; i++) B.push([-3.6 + i * .34, 1.55 + r * .5, -hd + .22, .11, .3 + (i % 3) * .04, .11, [0x5ad85a, 0xff9a3a, 0xf2ead8, 0xd83a6a, 0x4a8aff][(i + r) % 5]]); }
    inst(R, UCYL, new THREE.MeshBasicMaterial({ transparent: true, opacity: .8 }), B, .55); }
  for (let i = 0; i < 6; i++) { const x = -3.2 + i * 1.28, z = -hd + 2.35; cyl(R, .2, .05, 0xb02a6a, x, .72, z, { ei: .4 }); cyl(R, .04, .72, 0x9a9aa0, x, 0, z, { m: .8 }); }
  npc(R, LK({ outfit: 1, hair: 2, hairCol: 0, beard: 1 }), 0, -hd + .95, 0, 'idle');
  // néons
  plane(R, 4.2, 1.05, new THREE.MeshBasicMaterial({ map: neonTex('LE VELOURS', '#ff4ac8'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 3.35, -hd + .04);
  plane(R, 2.6, .65, new THREE.MeshBasicMaterial({ map: neonTex('FLON · NUIT', '#3ae8ff'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), -hw + .04, 2.9, 0, Math.PI / 2);
  plane(R, 2.6, .65, new THREE.MeshBasicMaterial({ map: neonTex('LOZ’ANGELES', '#ffd23a'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), hw - .04, 3, 2.2, -Math.PI / 2);
  R.tubes = []; for (const [w, x, z, ry] of [[hw * 2 - .4, 0, -hd + .1, 0], [hd * 2 - .4, -hw + .1, 0, Math.PI / 2], [hd * 2 - .4, hw - .1, 0, Math.PI / 2]]) { const m = new THREE.MeshBasicMaterial({ color: 0xb04aff, toneMapped: false }); const t = new THREE.Mesh(new THREE.BoxGeometry(w, .05, .05), m); t.position.set(x, H - .12, z); t.rotation.y = ry; R.g.add(t); R.tubes.push(m); }
  R.wash = [pool(R, -hw + .06, 2, 0, 5, 0xb04aff, .14, Math.PI / 2, 0), pool(R, hw - .06, 2, 0, 5, 0x3ae8ff, .14, -Math.PI / 2, 0)];
  // banquettes de velours et tables des familles
  const vel = tmat(ctex('velours', 64, 64, (x, w, h) => { x.fillStyle = '#4a1a5a'; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 8) { x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(i, 0, 2, h); } noise(x, w, h, .1, 300); }), { r: .9, ei: .35 });
  for (const T of TABLES) {
    const [x, z] = T.at, s = Math.sign(x);
    slab(R, .7, .45, 2.4, vel, x + s * 1.3, 0, z, 0, true); slab(R, .2, .7, 2.4, vel, x + s * 1.62, .45, z);
    cyl(R, .5, .05, 0x1a1a1a, x, .7, z, { m: .5, r: .2 }); cyl(R, .06, .7, 0x8a8a90, x, 0, z, { m: .8 }, true);
    const cand = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .1, 8), new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false })); cand.position.set(x, .8, z); R.g.add(cand); pool(R, x, .76, z, .9, 0xffb050, .4);
    const col = parseInt(FACTIONS[T.f].col.slice(1), 16);
    const flag = plane(R, .9, .5, new THREE.MeshBasicMaterial({ map: neonTex(FACTIONS[T.f].name.toUpperCase(), FACTIONS[T.f].col, 52), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), x + s * (hw - Math.abs(x) - .05), 2.2, z, -s * Math.PI / 2); flag.scale.set(2, 1, 1);
    npc(R, LK(T.look), x + s * .95, z + .5, -s * Math.PI / 2, 'talk'); npc(R, LK({ outfit: 2 + (T.f.length % 3), hair: 3, build: 2 }), x + s * .95, z - .55, -s * Math.PI / 2, 'idle');
    T.col = col;
  }
  prepareMobiverse(R,'pouf_loge_bordeaux',-hw+1.2,0,hd-2.05,0,{foot:[.38,.38]});
  prepareMobiverse(R,'fauteuil_coquille_bordeaux',hw-2,0,hd-1.35,Math.PI,{foot:[.65,.55]});
  prepareMobiverse(R,'lampe_cabaret',-2.7,1.16,-hd+1.6);
  prepareMobiverse(R,'lampe_cabaret',2.7,1.16,-hd+1.6);
  // piste de danse et cabine du DJ
  R.tiles = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const m = new THREE.MeshBasicMaterial({ color: 0x220a2a, toneMapped: false }); const t = new THREE.Mesh(new THREE.PlaneGeometry(.92, .92).rotateX(-Math.PI / 2), m); t.position.set(2.2 + i * .95, .02, -2.4 + j * .95); R.g.add(t); R.tiles.push(m); }
  slab(R, 1.6, 1.05, .7, mat(0x111114, { r: .3 }), hw - .8, 0, -1.4, Math.PI / 2, true); for (const dz of [-.35, .35]) { const pl = cyl(R, .2, .04, 0x2a2a2a, hw - .8, 1.05, -1.4 + dz, { m: .5 }); pl.userData.spin = 1; }
  npc(R, LK({ outfit: 7, hair: 5, hairCol: 3, glasses: 1 }), hw - .25, -1.4, -Math.PI / 2, 'dance'); npc(R, LK({ body: 1, hair: 4, hairCol: 7, outfit: 9 }), 3.2, -1.6, 2, 'dance'); npc(R, LK({ outfit: 5, hair: 2, skin: 3 }), 4.1, -.8, -2.4, 'dance');
  plant(R, -hw + .6, hd - .7, 1); plant(R, hw - .6, hd - .7, 1);
  R.acts = [
    { at: [-1.5, -hd + 2.6], txt: 'commander un cocktail · 15 CHF', cost: 15, run: () => { S.stamina = 100; const s = supState(); s.energy = Math.min(100, (s.energy || 0) + 30); return 'Un « Brume du Flon », gin et sirop de sureau. Endurance au maximum, énergie +30.'; } },
    { at: [1.6, -hd + 2.6], txt: 'parler au barman', run: () => { barman(); } },
    ...TABLES.map(T => ({ at: [T.at[0] + Math.sign(T.at[0]) * -.1, T.at[1] - 1.35], txt: () => 'rejoindre la table · ' + FACTIONS[T.f].name, run: () => { tableTalk(T); } })),
    { at: [hw - 1.7, -1.4], txt: 'demander un morceau au DJ', run: () => { ENV.hour = (ENV.hour + 1) % 24; S.stamina = 100; R.party = 6; return 'Le DJ lance « Lausanne by Night ». La piste s’allume. Endurance au maximum.'; } },
  ];
  R.tick = dt => {
    const t = performance.now() * .001, hue = (t * .05) % 1, c = new THREE.Color().setHSL(hue, .9, .55), c2 = new THREE.Color().setHSL((hue + .5) % 1, .9, .55);
    for (const m of R.tubes) m.color.copy(c); R.barStrip.material.color.copy(c2); R.wash[0].material.color.copy(c); R.wash[1].material.color.copy(c2);
    R.party = Math.max(0, (R.party || 0) - dt); const k = R.party > 0 ? 1 : .45;
    R.tiles.forEach((m, i) => { const on = Math.sin(t * 4 + i * 1.7) > .2; m.color.setHSL((hue + i * .08) % 1, .9, on ? .45 * k : .08); });
    R.g.children.forEach(o => { if (o.userData.spin) o.rotation.y += dt * 4; });
  };
  R.onEnter = () => { if (ST.contrat === 0) setTimeout(() => A.toast('Les familles se retrouvent ici. Rejoins une table pour écouter, négocier… ou racketter.'), 900); };
}
function barman() {
  const lines = ['Ici, les familles boivent à la même table. Tant que personne ne sort une arme.', 'On dit que les Iron Wolves descendent dans les tunnels du m2 par une porte de service, côté Flon.', 'Madame Orsini ne vient jamais. Elle envoie quelqu’un. Toujours quelqu’un d’élégant.'];
  say('Le barman', '#ff7ad8', [lines[Math.floor(Math.random() * lines.length)]]);
}
function tableTalk(T) {
  const F = FACTIONS[T.f], h = hourId(), hero = align() === 'hero', col = F.col;
  const done = (ST.tab || {})[T.f] === h;
  const intro = T.f === 'nc' ? 'Les Iron Wolves ont pris le poste de contrôle des tunnels du m2, sous le Flon. Ils écoutent tout le réseau.' : T.f === 'bl' ? 'Les Varenne ont des yeux partout dans la Cité. Ce qui se dit ici reste ici.' : 'Madame Orsini achète des tableaux à Ouchy. Certains ne sont pas ce qu’ils prétendent être.';
  const mark = () => { ST.tab = ST.tab || {}; ST.tab[T.f] = h; keep(); };
  const ch = [];
  if (T.f === 'nc' && ST.contrat !== 1) ch.push({ txt: hero ? 'Je vais libérer ce poste (contrat)' : 'Je prends ce poste pour moi (contrat)', fn: () => { ST.contrat = 1; keep(); markPoste(); A.toast('Contrat : le poste de contrôle des tunnels du m2 · repère posé sur la carte'); } });
  if (hero) {
    ch.push({ txt: 'Écouter discrètement (enquête)', fn: () => { if (done) { A.toast('Ils se méfient. Reviens plus tard.', true); return; } mark(); karma(2); addMoney(120, 'Renseignements'); A.toast('Tu notes noms et adresses. +120 CHF, karma +2'); } });
    ch.push({ txt: 'Les mettre en garde : pas de violence en ville', fn: () => { addRep(T.f, -4); karma(3); A.toast(F.name + ' n’aime pas qu’on lui fasse la morale. Karma +3'); } });
  } else {
    ch.push({ txt: 'Racketter la table', fn: () => { if (done) { A.toast('Ils ont déjà payé cette heure-ci.', true); return; } mark(); const v = 250 + Math.round(Math.random() * 150); addMoney(v, 'Racket au Velours'); addRep(T.f, -10); karma(-3); A.toast('Ils paient sans un mot. +' + v + ' CHF. ' + F.name + ' s’en souviendra.'); } });
    ch.push({ txt: 'Proposer une alliance', fn: () => { if (done) { A.toast('Ils réfléchissent encore. Reviens plus tard.', true); return; } mark(); addRep(T.f, 8); A.toast('Poignée de main. Respect de ' + F.name + ' +8'); } });
  }
  ch.push({ txt: 'Partir', fn: () => {} });
  say(T.who + ' · ' + F.name, col, [intro], ch);
}

// ------------------------------------------------------------------ 3. Poste de contrôle des tunnels du m2
let POSTE = null; const SQ = { on: false, alarm: false, sus: 0, guards: [], done: false, siren: 0 };
function buildPoste(R) {
  const { hw, hd, H } = R;
  const wallM = tmat(rpt(() => concrete('#8a8a84'), 'beton#8a8a84', [5, 1]), { ei: .26 }); R.wallM = wallM;
  dress(R, { lower: tmat(rpt(stripes, 'rayures', [8, 1]), { ei: .3 }), upper: wallM, split: .3, floor: tmat(rpt(grating, 'caillebotis', [10, 6]), { r: .5, m: .5, ei: .2 }), ceil: tmat(concrete('#5a5c5a'), { ei: .18 }) });
  for (let i = 0; i < 3; i++) { const p = cyl(R, .1 + i * .03, hw * 2, [0x8a2a1a, 0x3a5a7a, 0x9a9a9a][i], -hw, H - .3 - i * .28, -hd + .3, { m: .6, r: .4, ei: .2 }); p.rotation.z = Math.PI / 2; p.position.set(0, H - .3 - i * .28, -hd + .3 + i * .05); }
  slab(R, hw * 2, .05, .4, mat(0x4a4e52, { m: .6 }), 0, H - .5, hd - .4); // chemin de câbles
  R.tubes = []; for (let x = -hw + 2; x < hw; x += 3.5) for (const z of [-2, 2]) { const m = new THREE.MeshBasicMaterial({ color: 0xe8f4ff, toneMapped: false }); const t = new THREE.Mesh(new THREE.BoxGeometry(1.3, .05, .12), m); t.position.set(x, H - .04, z); R.g.add(t); R.tubes.push(m); }
  R.floorPool = [pool(R, -3, .02, 0, 7, 0xd8eaff, .1), pool(R, 4, .02, 0, 7, 0xd8eaff, .1)];
  // mur d'écrans (fond) et console
  const scr = ctex('m2plan', 256, 128, (x, w, h) => { x.fillStyle = '#06141e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e2001a'; x.lineWidth = 5; x.beginPath(); x.moveTo(20, 100); x.lineTo(80, 80); x.lineTo(130, 60); x.lineTo(180, 40); x.lineTo(236, 22); x.stroke(); const n = ['Ouchy', 'Grancy', 'Gare', 'Flon', 'Riponne', 'Croisettes']; n.forEach((s, i) => { const px = 20 + i * 43, py = 100 - i * 15.6; x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 5, 0, 7); x.fill(); x.font = '10px sans-serif'; x.fillStyle = '#9fd8ff'; x.fillText(s, px - 12, py + 16); }); x.fillStyle = '#ffd23a'; x.fillRect(118, 54, 10, 10); x.font = 'bold 12px sans-serif'; x.fillStyle = '#3ae87a'; x.fillText('RÉSEAU m2 · EN SERVICE', 8, 16); });
  const cctv = i => ctex('cctv' + i, 128, 96, (x, w, h) => { x.fillStyle = '#1a2a22'; x.fillRect(0, 0, w, h); x.strokeStyle = '#4a6a5a'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, h); x.lineTo(w * .4, h * .45); x.lineTo(w * .6, h * .45); x.lineTo(w, h); x.stroke(); x.strokeRect(w * .4, h * .2, w * .2, h * .25); noise(x, w, h, .3, 1800); x.fillStyle = '#e8ffe8'; x.font = '10px monospace'; x.fillText('CAM ' + (i + 1) + ' · QUAI', 4, 12); x.fillStyle = '#ff3a3a'; x.beginPath(); x.arc(w - 10, 9, 4, 0, 7); x.fill(); });
  R.screens = [];
  plane(R, 3.2, 1.5, tmat(scr, { ei: .9 }), 0, 2.2, -hd + .04);
  for (let i = 0; i < 4; i++) { const m = tmat(cctv(i), { ei: .85 }); R.screens.push(m); plane(R, 1.2, .85, m, (i < 2 ? -2.5 : 2.5) + (i % 2 ? .65 : -.65), 2.35, -hd + .04); }
  slab(R, 5, .05, 2.1, mat(0x101418, { ei: .1 }), 0, 1.4, -hd + .03); // cadre du mur d'écrans (derrière)
  slab(R, 5.2, .8, .9, mat(0x2a2e34, { r: .4, m: .3 }), 0, 0, -hd + 1.9, 0, true);
  for (let i = 0; i < 5; i++) { const k = plane(R, .7, .35, new THREE.MeshBasicMaterial({ color: [0x3ae87a, 0x3ab8ff, 0xffb83a][i % 3], toneMapped: false, transparent: true, opacity: .8 }), -2 + i, .83, -hd + 1.85, 0, -Math.PI / 2.6); }
  chair(R, -1, -hd + 2.8, Math.PI, 0x1a1a1a); chair(R, 1, -hd + 2.8, Math.PI, 0x1a1a1a);
  // archives (gauche) : étagères métalliques et cartons
  for (let r = 0; r < 2; r++) { const x = -hw + 1.2 + r * 2.2; slab(R, .55, 2.3, 4, mat(0x5a5e62, { m: .6, r: .4 }), x, 0, .4, 0, true); const B = []; for (let s = 0; s < 4; s++) for (let i = 0; i < 7; i++) if ((i + s + r) % 4) B.push([x, .08 + s * .56, -1.2 + i * .53, .45, .32, .5, [0xd8b88a, 0xc8a87a, 0xe8ca9a][(i + s) % 3]]); inst(R, UBOX, new THREE.MeshBasicMaterial(), B, .7); }
  // tunnel (mur droit) : arche, rails qui s'enfoncent, lampes de tunnel
  const tun = ctex('tunnel', 256, 192, (x, w, h) => { const g = x.createRadialGradient(w / 2, h * .6, 6, w / 2, h * .6, w * .7); g.addColorStop(0, '#000'); g.addColorStop(.5, '#14161a'); g.addColorStop(1, '#2a2c30'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 1; i < 9; i++) { const k = 1 / i; x.fillStyle = `rgba(255,${200 - i * 10},120,${.9 * k})`; x.fillRect(w / 2 + w * .34 * k, h * .6 - h * .3 * k, 5 * k + 1, 3 * k + 1); x.fillRect(w / 2 - w * .34 * k, h * .6 - h * .3 * k, 5 * k + 1, 3 * k + 1); } x.strokeStyle = '#6a6a6a'; x.lineWidth = 3; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(w / 2 + s * 60, h); x.lineTo(w / 2 + s * 4, h * .62); x.stroke(); } });
  plane(R, 3.2, 2.7, new THREE.MeshBasicMaterial({ map: tun, toneMapped: false }), hw - .03, 1.35, 1.8, -Math.PI / 2);
  slab(R, .3, 2.9, .4, tmat(stripes(), { ei: .3 }), hw - .2, 0, .05); slab(R, .3, 2.9, .4, tmat(stripes(), { ei: .3 }), hw - .2, 0, 3.55); slab(R, .3, .4, 3.9, mat(0x3a3a3a), hw - .2, 2.75, 1.8);
  for (const dz of [-.55, .55]) box(R, 3.4, .08, .08, 0x8a8a8a, hw - 1.7, 0, 1.8 + dz, { m: .8 });
  for (let i = 0; i < 5; i++) box(R, .25, .05, 1.5, 0x3a2a1a, hw - .4 - i * .7, 0, 1.8);
  slab(R, .08, 1, 3, mat(0xd8a020, { m: .4 }), hw - 1.6, 0, 1.8, 0, true); // barrière
  plane(R, 1.6, .4, new THREE.MeshBasicMaterial({ map: ctex('danger', 256, 64, (x, w, h) => { x.fillStyle = '#e2001a'; x.fillRect(0, 0, w, h); x.font = 'bold 30px sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText('VOIE m2 · DANGER', w / 2, 43); }), toneMapped: false }), hw - 1.55, 1.25, 1.8, -Math.PI / 2);
  // casiers, armoire électrique, gyrophares
  for (let i = 0; i < 4; i++) slab(R, .5, 1.9, .45, mat([0x3a5a7a, 0x3a5a7a, 0x4a6a8a, 0x3a5a7a][i], { m: .5, r: .4 }), -hw + .5 + i * .52, 0, hd - .35, 0, i === 0);
  slab(R, 1.2, 2, .4, mat(0x6a6e72, { m: .5 }), 4, 0, hd - .3, 0, true); plane(R, .25, .25, new THREE.MeshBasicMaterial({ map: ctex('haute', 64, 64, (x) => { x.fillStyle = '#f2c018'; x.beginPath(); x.moveTo(32, 4); x.lineTo(60, 58); x.lineTo(4, 58); x.fill(); x.fillStyle = '#111'; x.font = 'bold 36px sans-serif'; x.fillText('⚡', 18, 52); }), transparent: true }), 4, 1.5, hd - .51, Math.PI);
  R.beacons = []; for (const [x, z] of [[-hw + .3, -hd + .3], [hw - .3, -hd + .3], [hw - .3, hd - .3], [-hw + .3, hd - .3]]) { const m = new THREE.MeshBasicMaterial({ color: 0x3a0808, toneMapped: false }); const b = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .2, 10), m); b.position.set(x, H - .2, z); R.g.add(b); R.beacons.push(m); }
  R.redWash = [pool(R, 0, 1.8, -hd + .06, 8, 0xff1a1a, 0, 0, 0), pool(R, 0, .03, 0, 12, 0xff1a1a, 0)];
  R.acts = [
    { at: [0, -hd + 2.75], txt: () => SQ.on && !SQ.done ? (SQ.alarm ? 'console verrouillée · alarme !' : 'pirater la console en silence') : align() === 'hero' ? 'surveiller le réseau m2' : 'pirater la billetterie du m2', run: () => console_() },
    { at: [-hw + 2.3, 2.9], txt: 'fouiller les archives', run: () => archives() },
    { at: [hw - 2.4, 1.8], txt: 'regarder dans le tunnel', run: () => 'Le courant d’air sent la poussière de frein. Au loin, la rame vers Ouchy passe sans s’arrêter.' },
  ];
  R.tick = dt => posteTick(R, dt); R.onEnter = () => posteEnter(R); R.onLeave = () => posteLeave(R);
  POSTE = R;
}
const GUARD = [[2.6, -2.2, Math.PI], [-5.6, -.9, Math.PI / 2], [6.6, 3.6, -Math.PI / 2]];
function posteEnter(R) {
  const recent = ST.posteT && Date.now() - ST.posteT < 6e5;
  SQ.on = ST.contrat === 1 || (!recent && Math.random() < .35); SQ.alarm = false; SQ.sus = 0; SQ.done = false; SQ.guards = []; SQ.heat = supState().heat || 0;
  if (!SQ.on) { setAlarm(R, false); setTimeout(() => A.toast('Le poste est calme. Les techniciens du m2 sont en pause.'), 700); return; }
  for (const [x, z, h] of GUARD) { const g = makeHostile(R.x + x, R.fy, R.z + z, 0x8a9098, { room: R.id, gang: 'int', look: { skin: Math.random() * 6 | 0, hair: 3, hairCol: 0, beard: 1, build: 2, outfit: 4, shoes: 0, watch: false, chain: true }, calm: () => !SQ.alarm }); g.hm.g.rotation.y = h; g.hp = 120; SQ.guards.push(g); }
  setTimeout(() => say('Poste de contrôle', '#ff8a5a', ['Trois Iron Wolves surveillent les écrans. Ils ne t’ont pas encore vu.', 'Accroupis-toi (C) ou deviens invisible pour approcher la console sans te faire repérer… ou fonce, pouvoirs en avant.']), 500);
}
function posteLeave() { for (const g of SQ.guards) removeHostile(g); SQ.guards = []; if (SQ.on) ST.posteT = Date.now(); SQ.on = false; keep(); }
function setAlarm(R, on) { SQ.alarm = on; if (!on) { R.beacons.forEach(m => m.color.setHex(0x3a0808)); R.redWash.forEach(p => p.material.opacity = 0); R.tubes.forEach(m => m.color.setHex(0xe8f4ff)); } }
function posteTick(R, dt) {
  const t = performance.now() * .001;
  R.screens.forEach((m, i) => { m.emissiveIntensity = .75 + Math.sin(t * 13 + i * 3) * .08 + (Math.random() < .02 ? .5 : 0); });
  if (!SQ.on) return;
  const p = A.pl, alive = SQ.guards.filter(g => !g.dead);
  if (!SQ.alarm) {
    if (A.busyUI()) return; // pas de détection pendant un dialogue
    const hidden = FX.invis > 0, crouch = !!p.crouch, heat = supState().heat || 0; let near = 99; for (const g of alive) near = Math.min(near, Math.hypot(p.x - g.x, p.z - g.z));
    let rate = hidden ? 0 : crouch ? (near < 1.8 ? .8 : 0) : near < 3.5 ? 1.2 : near < 7 ? .25 : 0;
    if (heat > (SQ.heat || 0) + .01) rate += 2.5; SQ.heat = heat; // un rayon laser ou un souffle glacé ne passe pas inaperçu
    SQ.sus = Math.max(0, SQ.sus + (rate ? rate * dt : -dt * .3));
    if (SQ.guards.some(g => g.hp < 120 || g.dead)) SQ.sus = 1;
    if (SQ.sus >= 1) { setAlarm(R, true); A.toast('Repéré ! Les Iron Wolves ouvrent le feu', true); }
  } else {
    const k = (Math.sin(t * 6) + 1) / 2; R.beacons.forEach(m => m.color.setRGB(1, .1 * k, .05 * k)); R.redWash[0].material.opacity = .18 * k; R.redWash[1].material.opacity = .12 * k; R.tubes.forEach(m => m.color.setRGB(.6 + .4 * k, .25, .2));
    SQ.siren -= dt; if (SQ.siren <= 0) { SQ.siren = .9; beep(); }
  }
  if (!SQ.done && !alive.length) finishPoste(R, 'combat');
}
function beep() { try { const ac = window.__lzac || (window.__lzac = new (window.AudioContext || window.webkitAudioContext)()); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = 820; g.gain.value = .03; o.connect(g); g.connect(ac.destination); o.start(); o.frequency.linearRampToValueAtTime(560, ac.currentTime + .4); o.stop(ac.currentTime + .45); } catch (e) {} }
function finishPoste(R, how) {
  SQ.done = true; setAlarm(R, false); ST.wins = (ST.wins || 0) + 1; if (ST.contrat === 1) ST.contrat = 2; keep(); markPoste(true);
  const hero = align() === 'hero', stealth = how === 'infiltration';
  if (stealth) { for (const g of SQ.guards) if (!g.dead) { g.dead = true; g.hm.g.visible = false; } }
  addRep('iw', -8); addRep('nc', 6);
  if (hero) { karma(stealth ? 8 : 5); const v = stealth ? 650 : 450; addMoney(v, 'Poste du m2 libéré'); say('Poste de contrôle', '#7fd08a', [stealth ? 'Tu coupes leur écoute et tu préviens la Garde. Les Iron Wolves se rendent sans un coup de feu.' : 'Le poste est libéré. Le réseau m2 refonctionne normalement.', 'La société des transports te remercie : +' + v + ' CHF. Karma en hausse.']); }
  else { karma(stealth ? -4 : -6); const v = stealth ? 900 : 700; addMoney(v, 'Poste du m2 contrôlé'); say('Poste de contrôle', '#ff8a5a', [stealth ? 'Tu reprogrammes la console : les Iron Wolves écoutent désormais du vide, et toi, tout le reste.' : 'Le poste est à toi. Les caméras du m2 tournent pour ta famille.', '+' + v + ' CHF. Les Iron Wolves n’oublieront pas.']); }
}
function console_() {
  if (SQ.on && !SQ.done) { if (SQ.alarm) return 'La console est verrouillée tant que l’alarme sonne. Neutralise les gardes !'; finishPoste(POSTE, 'infiltration'); return null; }
  const h = hourId(); if (ST.consT === h) return 'Rien de nouveau sur le réseau pour le moment.';
  ST.consT = h; keep();
  if (align() === 'hero') { karma(2); addMoney(150, 'Surveillance du m2'); return 'Tu repères un pickpocket sur la caméra 3 et préviens la Garde. +150 CHF, karma +2.'; }
  addMoney(300, 'Billetterie m2'); addWanted(1, 'piratage du m2'); karma(-2); return 'Quelques tickets « offerts » à des amis de la famille. +300 CHF… et la Garde enquête.';
}
const DOS = ['Dossier « Varenne » : des terrains achetés au bord du lac sous des prête-noms.', 'Dossier « Cendre » : un rapport sur un incendie jamais élucidé, rue Centrale.', 'Dossier « Velvet » : des factures de tableaux payées trois fois leur prix.', 'Dossier « Wolves » : plans des tunnels techniques entre le Flon et la gare.', 'Dossier « Notaire » : une seule page, presque blanche, signée H.S.'];
function archives() {
  const n = ST.dos.length; if (n >= DOS.length) return 'Tu as déjà tout lu. Les archives n’ont plus de secrets pour toi.';
  if (ST.dosT === hourId()) return 'Rien d’autre d’intéressant pour l’instant. Reviens plus tard.';
  ST.dos.push(n); ST.dosT = hourId(); keep(); addMoney(50, 'Archives');
  say('Archives du m2', '#d8c8a0', [DOS[n], 'Dossier ' + (n + 1) + '/5. ' + (align() === 'hero' ? 'Range-le dans le coffre de ton QG : il servira de preuve.' : 'De quoi faire chanter quelqu’un, un jour.')]); return null;
}
function markPoste(clear) { try { if (clear) return; const R = INT.list.find(o => o.id === 'poste'); if (R && window.__LZ && window.__LZ.setMarkerXZ) window.__LZ.setMarkerXZ(R.x, R.z); } catch (e) {} }

// ------------------------------------------------------------------ 4. Galerie du Quai (Ouchy) : petite scène
const GW = 10, GD = 6.5, GH = 4.4, GY = 6800, GDOOR = { x: -30, z: -80.7 };
let GAL = null, galDoor = null, inGal = false;
function buildGalerie(sc) {
  const Y = sc.Y, g = new THREE.Group(); g.name = 'galerie'; scene.add(g); const solids = [];
  const R = { g, solids: [], hw: GW, hd: GD, H: GH }; // même interface que les salles pour les aides
  const G2 = new THREE.Group(); G2.position.y = Y; g.add(G2); R.g = G2;
  backdrop(g, Y - 9, true, 13);
  // sol en marbre, murs blancs à moulures, plafond à caissons ; mur +z = baies vitrées sur le lac
  plane(R, GW * 2, GD * 2, tmat(rpt(marble, 'marbre', [5, 3]), { r: .15, m: .1, ei: .16 }), 0, .01, 0, 0, -Math.PI / 2);
  const wm = mat(0xe8e2d6, { r: .9, ei: .16 });
  for (const [w, x, z, ry] of [[GW * 2, 0, -GD, 0], [GD * 2, -GW, 0, Math.PI / 2], [GD * 2, GW, 0, -Math.PI / 2]]) { plane(R, w, GH, wm, x, GH / 2, z, ry); }
  plane(R, GW * 2, GD * 2, mat(0xf0ece4, { r: .95, ei: .14 }), 0, GH, 0, 0, Math.PI / 2);
  for (let x = -GW + 2.5; x < GW; x += 5) box(R, .3, .3, GD * 2, 0xe8e4dc, x, GH - .3, 0);
  for (const [w, x, z, ry] of [[GW * 2, 0, -GD + .04, 0], [GD * 2, -GW + .04, 0, Math.PI / 2], [GD * 2, GW - .04, 0, Math.PI / 2]]) { box(R, ry ? .06 : w, .12, ry ? w : .06, 0xd8d0c0, x, .0, z); box(R, ry ? .06 : w, .06, ry ? w : .06, 0xc8b88a, x, 3.1, z, { m: .5 }); }
  // baies vitrées
  box(R, GW * 2, .5, .25, 0xe8e4dc, 0, 0, GD); box(R, GW * 2, .3, .25, 0xe8e4dc, 0, GH - .3, GD);
  for (let x = -GW; x <= GW + .01; x += 2.5) box(R, .1, GH - .8, .16, 0x2a2a2e, x, .5, GD, { m: .6 });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(GW * 2, GH - .8), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: .1, roughness: .05, depthWrite: false })); glass.position.set(0, .5 + (GH - .8) / 2, GD - .02); glass.rotation.y = Math.PI; G2.add(glass);
  // œuvres : 3 à vendre, 3 de la collection (dont, peut-être, un faux)
  const fakeIdx = hourId() % 3; R.works = [];
  [['leman', -6, -GD + .05, 0], ['orage', 0, -GD + .05, 0], ['vigne', 6, -GD + .05, 0], ['abstrait', -GW + .05, -2, Math.PI / 2], ['voilier', -GW + .05, 2.4, Math.PI / 2], ['portrait', GW - .05, -1.2, -Math.PI / 2]].forEach(([id, x, z, ry], i) => {
    const big = i < 3, fake = i >= 3 && i - 3 === fakeIdx; const f = frame(R, id, x, 2.15, z, big ? 2.2 : 1.6, big ? 1.6 : 1.2, ry, { fake });
    pool(R, x + Math.sin(ry) * .6, .02, z + Math.cos(ry) * .6, 1.6, 0xffe8c0, .2);
    R.works.push({ id, x: x + Math.sin(ry) * 1.2, z: z + Math.cos(ry) * 1.2, g: f, fake, sale: big });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(.34, .19), new THREE.MeshBasicMaterial({ map: ctex('cartel' + id, 160, 90, (c, w, h) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; c.font = 'bold 15px serif'; c.fillText(ART[id].name.length > 20 ? ART[id].name.slice(0, 19) + '…' : ART[id].name, 8, 30); c.font = '14px serif'; c.fillText(ART[id].price ? ART[id].price + ' CHF' : 'Collection privée', 8, 60); }) }));
    card.position.set((big ? 1.1 : .8) + .3, -.75, .02); f.add(card);
  });
  // sculptures sur socles, bancs de velours, lustre
  const brz = new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: .85, roughness: .3, emissive: 0x3a2a10, emissiveIntensity: .5 });
  for (const [x, z, geo] of [[-3.5, 1, new THREE.TorusKnotGeometry(.32, .1, 64, 10)], [3.5, 1, new THREE.IcosahedronGeometry(.42, 0)]]) { box(R, .7, 1, .7, 0xf2efe8, x, 0, z, { ei: .35 }); R.solids.push([x - .6, x + .6, z - .6, z + .6]); const s = new THREE.Mesh(geo, brz); s.position.set(x, 1.5, z); G2.add(s); (R.spin = R.spin || []).push(s); pool(R, x, 1.02, z, 1.4, 0xffe8c0, .25); }
  const vel = mat(0x1a4a4a, { r: .9, ei: .3 });
  for (const x of [-1.4, 1.4]) { box(R, 1.8, .42, .6, 0x1a4a4a, x, 0, 3.2, { ei: .3 }); R.solids.push([x - 1.1, x + 1.1, 2.7, 3.7]); }
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; bulb(R, Math.cos(a) * .7, GH - .9 - (i % 2) * .15, Math.sin(a) * .7, 0xfff2d8, .05); }
  box(R, .03, .6, .03, 0xb08a3a, 0, GH - .6, 0);
  // accueil et galeriste, visiteurs
  box(R, .7, 1, 2, 0xe8e4dc, -GW + 2.2, 0, -4.4, { ei: .35 }); R.solids.push([-GW + 1.6, -GW + 2.8, -5.6, -3.2]);
  const gal = makeHuman(LK({ body: 1, hair: 4, hairCol: 1, outfit: 6, glasses: 1 })); gal.g.position.set(-GW + 1.4, 0, -4.4); gal.g.rotation.y = Math.PI / 2; G2.add(gal.g);
  const vis = [makeHuman(LK({ outfit: 3, hair: 2, hairCol: 3 })), makeHuman(LK({ body: 1, hair: 5, hairCol: 6, outfit: 8 }))]; vis[0].g.position.set(-6, 0, -3.6); vis[0].g.rotation.y = Math.PI; vis[1].g.position.set(5.2, 0, -3.4); vis[1].g.rotation.y = Math.PI; vis.forEach(v => G2.add(v.g));
  const ex = label('Sortie · Quai d’Ouchy', '#ffd36a', 'rgba(20,10,20,.85)', 2.6); ex.position.set(-GW + .5, Y + 2.6, 0); g.add(ex);
  box(R, .1, 2.3, 1.2, 0x2a2a2e, -GW + .06, 0, 0, { m: .5 }); box(R, .06, .16, .5, 0x2aff7a, -GW + .1, 2.45, 0, { e: 0x2aff7a, ei: 2, tm: false });
  g.add(new THREE.HemisphereLight(0xfff8ee, 0x8a8478, .9)); const L1 = new THREE.PointLight(0xfff0dc, 1.5, 24, 1.3); L1.position.set(0, Y + GH - .6, 0); g.add(L1);
  // collisions (scène : boîtes {x,z,hw,hd,y0,top})
  for (const [x, z, hw, hd] of [[0, -GD - .3, GW + .5, .35], [0, GD + .3, GW + .5, .35], [-GW - .3, 0, .35, GD + .5], [GW + .3, 0, .35, GD + .5]]) solids.push({ x, z, hw, hd, y0: Y, top: Y + GH + .5 });
  solids.push({ x: 0, z: 0, hw: GW + 1, hd: GD + 1, y0: Y + GH + 3.05, top: Y + GH + 30 }); // plafond (pour la caméra)
  for (const [a, b, c, d] of R.solids) solids.push({ x: (a + b) / 2, z: (c + d) / 2, hw: (b - a) / 2 - .1, hd: (d - c) / 2 - .1, y0: Y, top: Y + 1.2 });
  const inRoom = (x, z) => Math.abs(x) < GW - .3 && Math.abs(z) < GD - .3;
  g.visible = false;
  Object.assign(sc, { g, solids, spawn: { x: -GW + 1.2, z: 0 }, door: { x: -GW + 1.2, z: 0 }, floor: (x, z) => inRoom(x, z) ? Y : null, hAt: (x, z) => inRoom(x, z) ? 1 : null, piers: [] });
  sc.onTick = dt => galTick(sc, dt); sc.onEnter = () => { inGal = true; if (A.setYaw) A.setYaw(-Math.PI / 2); A.setObjective && A.setObjective('Galerie du Quai · œuvres à vendre pour ton QG', 'Ouchy'); A.toast('Galerie du Quai · Ouchy'); };
  sc.onLeave = () => { inGal = false; };
  GAL = { sc, R, gal, vis };
  return sc;
}
function galTick(sc, dt) {
  const p = A.pl, R = GAL.R, t = performance.now() * .001;
  for (const s of R.spin) s.rotation.y += dt * .4;
  animate(GAL.gal, Math.hypot(p.x - GAL.gal.g.position.x, p.z - GAL.gal.g.position.z) < 3 ? 'talk' : 'idle', dt); GAL.vis.forEach((v, i) => { animate(v, i ? 'idle' : 'talk', dt); v.g.rotation.y = Math.PI + Math.sin(t * .3 + i) * .4; });
  if (A.busyUI()) return true;
  if (Math.hypot(p.x - sc.spawn.x, p.z - sc.spawn.z) < 1.2) { A.prompt('<b>E</b> sortir · Quai d’Ouchy', () => goTo('ouchy', { x: GDOOR.x, z: GDOOR.z + 1.2 }).then(() => { inGal = false; A.setYaw && A.setYaw(Math.PI); })); return true; }
  if (Math.hypot(p.x - (-GW + 2.2 + .9), p.z + 4.4) < 1.5) { A.prompt('<b>E</b> parler à la galeriste', galeriste); return true; }
  if (Math.hypot(p.x, p.z - 3.2) < 1.8) { A.prompt('<b>E</b> s’asseoir face au lac', () => { S.stamina = 100; S.hp = Math.min(100, S.hp + 20); ENV.hour = (ENV.hour + 1) % 24; A.toast('Une heure à regarder les voiliers. Santé +20, endurance au maximum.'); }); return true; }
  for (const w of R.works) if (Math.hypot(p.x - w.x, p.z - w.z) < 1.3 && w.g.visible) {
    const hero = align() === 'hero';
    if (w.sale) { if (!hero) { A.prompt('<b>E</b> décrocher « ' + ART[w.id].name + ' » (vol)', () => steal(w)); return true; } A.prompt('<b>E</b> admirer « ' + ART[w.id].name + ' » · ' + ART[w.id].price + ' CHF', () => A.toast('« ' + ART[w.id].name + ' ». La galeriste te la vend si tu lui parles.')); return true; }
    A.prompt('<b>E</b> examiner « ' + ART[w.id].name + ' »' + (hero ? ' (enquête)' : ''), () => examine(w)); return true;
  }
  return true;
}
function galeriste() {
  const forSale = ['leman', 'orage', 'vigne'].filter(id => !ST.art.includes(id));
  const ch = forSale.map(id => ({ txt: 'Acheter « ' + ART[id].name + ' » · ' + ART[id].price + ' CHF', fn: () => { if (S.money < ART[id].price) { A.toast('Pas assez d’argent', true); return; } addMoney(-ART[id].price, 'Galerie du Quai'); ST.art.push(id); keep(); hangArt(); A.toast('« ' + ART[id].name + ' » sera accrochée dans ton QG du Capitaine.'); } }));
  ch.push({ txt: 'Simplement regarder', fn: () => {} });
  say('Mme Vautier, galeriste', '#c8e0ff', [forSale.length ? 'Bienvenue à la Galerie du Quai. Les trois grandes toiles du fond sont à vendre. Je les fais livrer où vous voulez… même dans un QG.' : 'Vous avez déjà toutes nos grandes toiles. Revenez pour la prochaine exposition !', align() === 'hero' ? 'Entre nous… le Velvet Syndicate a fait accrocher une pièce de sa « collection » ici. Je doute qu’elle soit authentique.' : 'Les tableaux de la collection ne sont pas à vendre. Ni à emporter, cela va de soi.'], ch);
}
function examine(w) {
  if (align() !== 'hero') { A.toast('« ' + ART[w.id].name + ' ». Joli. Mais ça ne se revend pas facilement.'); return; }
  const h = hourId(); if (ST.fakeT === h) { A.toast('Tu as déjà démasqué le faux de cette exposition.'); return; }
  if (!w.fake) { A.toast('La signature, le craquelé, la toile : tout est authentique.'); return; }
  ST.fakeT = h; keep(); karma(5); addRep('vs', -6); addMoney(600, 'Faux démasqué');
  say('Galerie du Quai', '#c8e0ff', ['La peinture est encore fraîche sous le vernis : c’est un faux !', 'La galeriste prévient la Garde. Le Velvet Syndicate perd un réseau de blanchiment. +600 CHF, karma +5.']);
}
function steal(w) {
  const h = hourId(); if (ST.galT === h) { A.toast('Les gardiens sont sur leurs gardes. Reviens plus tard.', true); return; }
  ST.galT = h; keep(); w.g.visible = false; setTimeout(() => { w.g.visible = true; }, 6e5); addMoney(1500, 'Vol à la Galerie du Quai'); addWanted(2, 'vol à la Galerie du Quai'); karma(-6); addRep('vs', 4);
  A.toast('« ' + ART[w.id].name + ' » disparaît sous ton manteau. +1500 CHF… l’alarme retentit !', true);
}
function galDoorTick() {
  const sc = trCur(); if (!sc || sc.id !== 'ouchy' || !sc.g) return;
  if (!galDoor) { // façade côté lac de l'immeuble x = -30 du quai d'Ouchy
    const Y = sc.Y, g = new THREE.Group(); g.name = 'porte-galerie';
    const fr = new THREE.Mesh(new THREE.BoxGeometry(2, 2.8, .2), new THREE.MeshStandardMaterial({ color: 0x1a1a1e, metalness: .6, roughness: .3 })); fr.position.set(GDOOR.x, Y + 1.4, -81.95); g.add(fr);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.5, .05), new THREE.MeshStandardMaterial({ color: 0xbfe0f8, transparent: true, opacity: .5, roughness: .05, emissive: 0xffe8c0, emissiveIntensity: .35 })); gl.position.set(GDOOR.x, Y + 1.3, -81.84); g.add(gl);
    const lb = label('🖼 Galerie du Quai', '#ffe9b0', 'rgba(20,16,10,.85)', 3.6); lb.position.set(GDOOR.x, Y + 3.5, -81.7); g.add(lb);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1.05, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide })); ring.position.set(GDOOR.x, Y + .06, GDOOR.z); g.add(ring);
    sc.g.add(g); galDoor = { g, ring };
  }
  const p = A.pl; galDoor.ring.material.opacity = .35 + Math.abs(Math.sin(performance.now() / 600)) * .4;
  if (!p.car && !A.busyUI() && Math.hypot(p.x - GDOOR.x, p.z - GDOOR.z) < 1.5) A.prompt('<b>E</b> entrer · Galerie du Quai', () => goTo('galerie'));
}

// ------------------------------------------------------------------ HUD : pastille « intérieur » (nom, sortie, pouvoirs, discrétion)
let chip = null, chipKey = '', chipRoom = '', chipT = 0;
function chipTick() {
  if (!chip) { chip = document.createElement('div'); chip.id = 'inchip'; document.body.appendChild(chip); const st = document.createElement('style'); st.textContent = '#inchip{position:fixed;left:50%;bottom:calc(48px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;pointer-events:none;background:rgba(10,8,14,.72);border:1px solid rgba(255,201,74,.45);border-radius:9px;padding:4px 10px;font:600 12px/1.25 Barlow Condensed,system-ui,sans-serif;color:#efe6d6;text-align:center;max-width:min(520px,60vw);display:none}#inchip b{color:#ffc94a}#inchip i{font-style:normal;color:#9fd8ff}#inchip .sus{display:inline-block;width:60px;height:5px;background:#333;border-radius:3px;vertical-align:middle;margin-left:4px;overflow:hidden}#inchip .sus span{display:block;height:100%;background:#ff4a3a}body.talking #inchip,body.pow-open #inchip{display:none!important}body.touch #inchip{bottom:auto;top:calc(4px + env(safe-area-inset-top));font-size:11px;max-width:40vw;padding:2px 8px}body.touch #inchip i,body.touch #inchip br{display:none}'; document.head.appendChild(st); }
  const R = INT.cur, gal = inGal && trCur() && trCur().id === 'galerie';
  if (!(R || gal) || S.state !== 'play') { if (chipKey) { chip.style.display = 'none'; chipKey = ''; } chipRoom = ''; return; }
  let h = '<b>🏠 ' + (R ? R.name : 'Galerie du Quai') + '</b> · sortie : porte verte';
  if (R && R.id === 'poste' && SQ.on && !SQ.done) h = '<b>⚠ ' + R.name + '</b> · ' + (SQ.alarm ? '<i style="color:#ff6a5a">ALARME</i> · ' + SQ.guards.filter(g => !g.dead).length + ' gardes' : 'discrétion <span class="sus"><span style="width:' + Math.round(Math.min(1, SQ.sus) * 100) + '%"></span></span>');
  else h += '<br><i>Pouvoirs adaptés à la pièce : laser, glace, onde, foudre, bouclier, téléport courte</i>';
  const t = performance.now(), room = R ? R.id : 'galerie'; if (room !== chipRoom) { chipRoom = room; chipT = t; }
  const show = (R && R.id === 'poste' && SQ.on && !SQ.done) || t - chipT < 7000; // la pastille s'efface après 7 s (sauf pendant l'infiltration)
  if (!show) h = ''; if (h !== chipKey) { chip.innerHTML = h; chip.style.display = h ? 'block' : 'none'; chipKey = h; }
}

// ------------------------------------------------------------------ branchement
export function initSalons(api) {
  A = api;
  // la galerie est « un intérieur » pour les autres modules (pas de vol, pas de taxi, pas d'événements de rue)
  const baseInside = A.inside; A.inside = () => baseInside() || (inGal && !!trCur() && trCur().id === 'galerie');
  addInteriorDef({ id: 'capitaine', name: 'QG du Capitaine', hw: 8, hd: 6, H: 3.6, wall: 0x2c3a30, floor: 0x5a3a22, ceil: 0x2a1a10, build: buildQG });
  addInteriorDef({ id: 'velours', name: 'Le Velours · cabaret du Flon', poi: '♫', recall: true, storefront: {top:'LE VELOURS',sub:'CABARET · LAUSANNE FLON',accent:0xa83d78}, hw: 9, hd: 7, H: 4.2, wall: 0x2a1a20, floor: 0x1a1a1e, ceil: 0x0e0e12, build: buildVelours });
  addInteriorDef({ id: 'poste', name: 'Poste de contrôle · tunnels du m2', hw: 10, hd: 6, H: 3.6, wall: 0x6a6a66, floor: 0x2a2c2e, ceil: 0x4a4c4a, build: buildPoste });
  const placed = [];
  const at = (k, dx, dz) => PL[k] ? { x: PL[k].x + dx, z: PL[k].z + dz } : null;
  const m2 = (METRO_DBG.stations || []).find(s => s.id === 'flon');
  const tries = [['capitaine', [at('stf', -30, -70), at('riponne', 40, 60), at('cath', -80, 40)]], ['velours', [at('flon', 30, -40), at('flon', 60, 10), at('flon', -10, -60)]], ['poste', [m2 ? { x: m2.x, z: m2.z } : null, at('flon', 20, 30), at('flon', -40, -30)]]];
  for (const [id, refs] of tries) for (const ref of refs) { if (!ref) continue; try { const R = addInterior(id, null, ref, 55); if (R) { placed.push(id); break; } } catch (e) { console.warn('salons', id, e); } }
  registerScene('galerie', { name: 'Galerie du Quai', Y: GY, build: buildGalerie });
  if (ST.contrat === 1) markPoste();
  window.__SAL = { ST, SQ, placed, get GAL() { return GAL; }, get QG() { return QG; }, setStyle, finishPoste: () => finishPoste(POSTE, 'test'), hangArt, goGal: () => goTo('galerie') };
  return placed;
}
export function salonsTick(dt) {
  if (!A) return;
  try { galDoorTick(); chipTick(); } catch (e) { console.warn('salons', e); }
}
export function salonsMini(dot) { if (INT.cur) return; if (ST.contrat === 1) { const R = INT.list.find(o => o.id === 'poste'); if (R) dot(R.x, R.z, '#ff4a3a', 4.2); } }
