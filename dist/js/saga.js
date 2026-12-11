import {OUCHY_EDGE} from './map-edge.js';
import { masonryFinish } from './architecture-finish.js';
import { ouchySignalPlan, renderRoadSignals } from './road-signals.js';
import { buildOuchyStreets, ouchyWalkSpans } from './ouchy-streets.js';
import {makeOuchyFront,ouchyFrontTick,animateOuchyFront} from './ouchy-front.js';
import {markCityWalk} from './walk-network.js';
import { makeOuchyDecor, updateOuchyDecor, OUCHY_WANDER } from './ouchy-decor.js';
// v33 « La Saga du Léman » : cinq ajouts autour de Montreux et Villeneuve.
// 1. Le bateau : débarcadère d'Ouchy (m2 depuis le Flon) et l'« Étoile du Léman », vapeur à roues sur lequel on se promène pendant la traversée.
// 2. Les choix d'Elio (Luna, Cédric, Anna, le Comte) et trois fins.
// 3. La grande guerre : la Coalition du Comte Noir à Villeneuve, à Montreux, puis la bataille finale sur le vapeur.
// 4. Les fêtes de la Riviera : Marché de Noël (chalets, sapin, traîneau, neige) et Festival du Lac (scène, foule, musique, jeu de rythme).
// 5. La Villa Moretti : le QG d'Elio à décorer (catalogue, trophées des boss, objets de l'Atelier 3D).
import { registerOuchyLife, ouchyQuest } from './ouchy-life.js';
import { THREE, scene } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S, addMoney } from './game.js';
import { makeHuman, animate } from './human.js';
import { ENV } from './env.js';
import { CAST, makeCast } from './heros.js';
import { addStyle } from './activities.js';
import { registerScene, goTo, leave, backdrop, label, alpsTex, TR_HOOKS, trCur } from './trains.js';
import { RIV_HOOKS, rivSt, rivSave, rivAct, startQuestId, spared, refreshGivers, rivQ, heroName } from './riviera.js';

// v38 : les dialogues parlent au héros choisi pour la ville (Elio par défaut)
const hsay = (lines, cb) => A.say(lines.map(l => ({ ...l, who: heroName(l.who, 'montreux'), txt: heroName(l.txt, 'montreux'), choices: l.choices && l.choices.map(c => ({ ...c, txt: heroName(c.txt, 'montreux') })) })), cb);
let A = null, ui = null;
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .7, metalness: o.m ?? 0, ...(o.x || {}) });
const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
function ctex(w, h, fn, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rx !== 1 || ry !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } t.anisotropy = 4; return t; }
function mk(geo, mat, x = 0, y = 0, z = 0, parent = null, shadow = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; if (parent) parent.add(m); return m; }
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const near = (p, x, z, r) => Math.hypot(p.x - x, p.z - z) < r;
const st = () => rivSt();
const heal = v => { S.hp = Math.min(100, S.hp + v); };
// géométries fusionnées par matériau : on accumule, puis une seule maille par matériau
function bucket() { const B = new Map(); return { add(mat, geo) { if (!B.has(mat)) B.set(mat, []); B.get(mat).push(geo); }, flush(parent, shadow = true) { const out = []; for (const [mat, gs] of B) { const m = new THREE.Mesh(mergeGeometries(gs.map(g => g.index ? g.toNonIndexed() : g)), mat); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); out.push(m); } B.clear(); return out; } }; }
const box = (w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
const cyl = (r1, r2, h, x, y, z, seg = 10) => new THREE.CylinderGeometry(r1, r2, h, seg).translate(x, y, z);
const sph = (r, x, y, z, seg = 10) => new THREE.SphereGeometry(r, seg, Math.max(6, seg * .6 | 0)).translate(x, y, z);

// ------------------------------------------------------------------ fêtes : automatique selon la date, ou choisie par le joueur
const FKEY = 'lzs-fete', FETES = ['auto', 'noel', 'festival', 'aucune'], FNAME = { noel: 'Marché de Noël', festival: 'Festival du Lac', aucune: 'aucune' };
const fetePref = () => { try { return localStorage.getItem(FKEY) || 'auto'; } catch (e) { return 'auto'; } };
export function fete() { const v = fetePref(); if (v !== 'auto') return v; const d = new Date(), m = d.getMonth(); return m === 11 || (m === 10 && d.getDate() >= 20) ? 'noel' : m >= 5 && m <= 7 ? 'festival' : 'aucune'; }
function cycleFete() { const v = FETES[(FETES.indexOf(fetePref()) + 1) % FETES.length]; try { localStorage.setItem(FKEY, v); } catch (e) {} for (const C of cities) applyFete(C); refreshGivers(); A.toast('🎉 Fêtes de la Riviera : ' + (v === 'auto' ? 'selon la date (' + FNAME[fete()] + ')' : FNAME[v])); }

// ------------------------------------------------------------------ textures
const woodTex = () => ctex(256, 256, (x, W, H) => { x.fillStyle = '#9a6a3e'; x.fillRect(0, 0, W, H); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#8e6038' : '#a6744a'; x.fillRect(0, i * 32, W, 30); x.fillStyle = '#5a3a20'; x.fillRect(0, i * 32 + 30, W, 2); x.fillRect((i * 97) % W, i * 32, 2, 30); } for (let k = 0; k < 400; k++) { x.fillStyle = 'rgba(60,30,10,.08)'; x.fillRect(Math.random() * W, Math.random() * H, 30, 1); } }, 1, 1);
const waterTex = () => ctex(256, 256, (x, W, H) => { x.fillStyle = '#2f6a8c'; x.fillRect(0, 0, W, H); for (let k = 0; k < 260; k++) { const y = Math.random() * H, X = Math.random() * W, l = 10 + Math.random() * 30; x.strokeStyle = `rgba(${200 + Math.random() * 55 | 0},230,255,${.08 + Math.random() * .18})`; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X, y); x.quadraticCurveTo(X + l / 2, y - 3, X + l, y); x.stroke(); } }, 1, 1);
const winTex = (wall, n = 6) => ctex(512, 128, (x, W, H) => { x.fillStyle = wall; x.fillRect(0, 0, W, H); for (let i = 0; i < n; i++) { const cx = (i + .5) * W / n, w = W / n * .55; x.fillStyle = '#2a3a4a'; x.beginPath(); x.moveTo(cx - w / 2, H * .82); x.lineTo(cx - w / 2, H * .32); x.arc(cx, H * .32, w / 2, Math.PI, 0); x.lineTo(cx + w / 2, H * .82); x.fill(); x.fillStyle = 'rgba(255,230,170,.35)'; x.fillRect(cx - w / 2 + 3, H * .5, w - 6, H * .3); x.strokeStyle = '#d8b45a'; x.lineWidth = 3; x.stroke(); } x.fillStyle = '#c8a860'; x.fillRect(0, H - 8, W, 4); });
const stoneTex = (base = '#b9ad94') => ctex(256, 256, (x, W, H) => { x.fillStyle = base; x.fillRect(0, 0, W, H); for (let r = 0; r < 8; r++) for (let c = 0; c < 5; c++) { const o = r % 2 ? 26 : 0; x.fillStyle = `hsl(40,${12 + Math.random() * 10}%,${58 + Math.random() * 14}%)`; x.fillRect(c * 52 + o + 2, r * 32 + 2, 48, 28); } }, 1, 1);

// ------------------------------------------------------------------ l'Étoile du Léman : vapeur Belle Époque à roues latérales (proue vers +x)
function hullPts(inset = 0) {
  const P = [], R = 4.5 - inset;
  for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 + i / 12 * Math.PI; P.push([-24 + Math.cos(a) * R, Math.sin(a) * R]); }
  for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([16 + (13 - inset * 1.6) * t, -R * (1 - t * t)]); }
  for (let i = 9; i >= 0; i--) { const t = i / 10; P.push([16 + (13 - inset * 1.6) * t, R * (1 - t * t)]); }
  return P;
}
let SHIP_MATS = null;
function shipMats() {
  if (SHIP_MATS) return SHIP_MATS;
  const wt = woodTex(); wt.repeat.set(.5, .5);
  return SHIP_MATS = { hull: std(0xf6f4ee, { r: .4 }), band: std(0x22343e, { r: .5 }), gold: std(0xd8b45a, { m: .8, r: .3 }), deck: new THREE.MeshStandardMaterial({ map: wt, roughness: .75 }),
    salon: [0, 1, 2, 3, 4, 5].map(i => i === 2 || i === 3 ? std(0xf2eee4) : new THREE.MeshStandardMaterial({ map: (() => { const t = winTex('#f2eee4', i < 2 ? 2 : 7); return t; })(), roughness: .6 })),
    roof: std(0xe8e2d4, { r: .6 }), funnel: std(0xe6d49a, { r: .45 }), black: std(0x1a1a1c, { r: .5 }), rail: std(0xf4f4f4, { r: .4, m: .2 }), glass: std(0x34485a, { r: .15, m: .4 }), bench: std(0x7a4e2c, { r: .7 }), red: std(0xc8102e, { r: .5 }) };
}
function sunFace() { return ctex(512, 256, (x, W, H) => { x.fillStyle = '#f6f4ee'; x.fillRect(0, 0, W, H); const cx = W / 2, cy = H; for (let i = 0; i < 18; i++) { const a = Math.PI + i / 17 * Math.PI; x.strokeStyle = i % 2 ? '#d8b45a' : '#1d4a6a'; x.lineWidth = 10; x.beginPath(); x.moveTo(cx + Math.cos(a) * 70, cy + Math.sin(a) * 70); x.lineTo(cx + Math.cos(a) * 240, cy + Math.sin(a) * 240); x.stroke(); } x.fillStyle = '#d8b45a'; x.beginPath(); x.arc(cx, cy, 70, Math.PI, 0); x.fill(); x.fillStyle = '#1d4a6a'; x.font = '800 30px Georgia,serif'; x.textAlign = 'center'; x.fillText('ÉTOILE DU LÉMAN', cx, H - 82); }); }
function flagTex(kind) { return ctex(128, 128, (x, W, H) => { if (kind === 'ch') { x.fillStyle = '#d52b1e'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.fillRect(W * .4, H * .2, W * .2, H * .6); x.fillRect(W * .2, H * .4, W * .6, H * .2); } else { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H / 2); x.fillStyle = '#1e8a3a'; x.fillRect(0, H / 2, W, H / 2); x.fillStyle = '#c8a040'; x.font = 'bold 13px serif'; x.textAlign = 'center'; x.fillText('LIBERTÉ', W / 2, 26); x.fillText('ET PATRIE', W / 2, 44); } }); }
// renvoie { g, deckPoly, solids (locaux), deckY }
function steamer(props = false) {
  const M = shipMats(), g = new THREE.Group(), b = bucket(), D = 2.4;
  const outline = hullPts(0), sh = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
  const hull = new THREE.ExtrudeGeometry(sh, { depth: 2.8, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -.4, 0); b.add(M.hull, hull);
  const low = new THREE.ExtrudeGeometry(new THREE.Shape(hullPts(-.03).map(([x, z]) => new THREE.Vector2(x, z))), { depth: .7, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -.5, 0); b.add(M.band, low);
  const deck = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2).translate(0, D + .02, 0); b.add(M.deck, deck);
  // bastingage : poteaux et main courante dorée
  const ins = hullPts(.15), curve = new THREE.CatmullRomCurve3(ins.map(([x, z]) => new THREE.Vector3(x, D + 1.05, z)), true);
  b.add(M.gold, new THREE.TubeGeometry(curve, 160, .045, 5, true)); b.add(M.rail, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ins.map(([x, z]) => new THREE.Vector3(x, D + .55, z)), true), 160, .025, 4, true));
  const L = curve.getLength(); for (let d = 0; d < L; d += 1.3) { const q = curve.getPointAt(d / L); b.add(M.rail, cyl(.03, .03, 1.05, q.x, D + .52, q.z, 5)); }
  b.add(M.gold, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hullPts(-.02).map(([x, z]) => new THREE.Vector3(x, D - .25, z)), true), 160, .06, 4, true));
  // salon, pont supérieur, timonerie, cheminée
  const salon = new THREE.Mesh(new THREE.BoxGeometry(23, 2.6, 5.6), M.salon); salon.position.set(-3.5, D + 1.3, 0); salon.castShadow = salon.receiveShadow = true; g.add(salon);
  b.add(M.roof, box(25, .22, 7.6, -3.5, D + 2.72, 0));
  for (const s of [-1, 1]) { b.add(M.rail, box(25, .05, .05, -3.5, D + 3.55, s * 3.75)); for (let x = -15.5; x <= 8.5; x += 1.5) b.add(M.rail, cyl(.025, .025, .8, x, D + 3.2, s * 3.75, 4)); }
  b.add(M.hull, box(3.2, 2, 5.4, 5.5, D + 3.8, 0)); b.add(M.glass, box(3.25, .7, 5.45, 5.5, D + 4.2, 0)); b.add(M.roof, box(3.6, .15, 5.8, 5.5, D + 4.85, 0));
  b.add(M.funnel, cyl(.85, .9, 4.8, -4, D + 5.2, 0, 16)); b.add(M.black, cyl(.88, .88, .7, -4, D + 7.3, 0, 16)); b.add(M.gold, new THREE.TorusGeometry(.9, .05, 5, 20).rotateX(Math.PI / 2).translate(-4, D + 6.6, 0));
  b.add(M.roof, cyl(.08, .08, 3.4, -8, D + 4.4, 1.2, 6)); // ventilation
  // tambours des roues à aubes, avec le soleil doré
  const sf = new THREE.MeshStandardMaterial({ map: sunFace(), roughness: .5 });
  for (const s of [-1, 1]) {
    const drum = new THREE.CylinderGeometry(3.1, 3.1, 2.2, 28, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 1.4, s * 5.6); b.add(M.hull, drum);
    b.add(M.hull, box(6.2, 1.9, 2.2, 0, .45, s * 5.6)); b.add(M.gold, new THREE.TorusGeometry(3.12, .06, 5, 28, Math.PI).translate(0, 1.4, s * 6.72));
    const face = new THREE.Mesh(new THREE.CircleGeometry(3.05, 28, 0, Math.PI), sf); face.position.set(0, 1.4, s * 6.73); if (s < 0) face.rotation.y = Math.PI; g.add(face);
  }
  // mâts et drapeaux (suisse à la poupe, vaudois à la proue)
  b.add(M.black, cyl(.05, .05, 4, -28, D + 2, 0, 5)); b.add(M.black, cyl(.05, .05, 5, 27.5, D + 2.5, 0, 5));
  const fCH = mk(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshStandardMaterial({ map: flagTex('ch'), side: THREE.DoubleSide }), -28.8, D + 3.3, 0, g, false); fCH.rotation.y = Math.PI / 2;
  const fVD = mk(new THREE.PlaneGeometry(1.4, 1.05), new THREE.MeshStandardMaterial({ map: flagTex('vd'), side: THREE.DoubleSide }), 26.8, D + 4.4, 0, g, false); fVD.rotation.y = Math.PI / 2;
  g.userData.flags = [fCH, fVD];
  // bouées
  for (const [x, z] of [[-12, 2.82], [3, 2.82], [-12, -2.82], [3, -2.82]]) { const t = new THREE.TorusGeometry(.32, .08, 6, 14); if (z < 0) t.rotateY(Math.PI); t.translate(x, D + 1.4, z + Math.sign(z) * .02); b.add(M.red, t); }
  const solids = [{ x: -3.5, z: 0, hw: 11.6, hd: 2.85 }];
  if (props) { // bancs, buvette, cordages
    for (const x of [11, 14.5, 18]) for (const s of [-1, 1]) { b.add(M.bench, box(2.2, .08, .5, x, D + .45, s * 3.2)); b.add(M.bench, box(2.2, .5, .08, x, D + .7, s * 3.5)); b.add(M.black, box(.08, .45, .4, x - 1, D + .22, s * 3.2)); b.add(M.black, box(.08, .45, .4, x + 1, D + .22, s * 3.2)); }
    b.add(M.bench, box(.9, 1.05, 3.4, -20.5, D + .52, 0)); b.add(M.gold, box(.95, .06, 3.45, -20.5, D + 1.07, 0)); solids.push({ x: -20.5, z: 0, hw: .5, hd: 1.75 });
    const bott = [0x2a6a3a, 0x8a1a1a, 0xd8c890, 0x3a2a1a]; for (let i = 0; i < 8; i++) b.add(std(bott[i % 4], { r: .2 }), cyl(.04, .04, .26, -20.6, D + 1.23, -1.4 + i * .4, 6));
    for (const x of [-24, -17]) for (const s of [-1, 1]) { b.add(M.bench, cyl(.4, .4, .05, x, D + .8, s * 2.2, 12)); b.add(M.black, cyl(.04, .04, .78, x, D + .4, s * 2.2, 5)); }
    b.add(M.band, new THREE.TorusGeometry(.5, .12, 6, 14).rotateX(Math.PI / 2).translate(24, D + .14, 0)); b.add(M.band, new THREE.TorusGeometry(.35, .12, 6, 14).rotateX(Math.PI / 2).translate(24, D + .38, 0));
  }
  b.flush(g);
  return { g, deckPoly: hullPts(.55), solids, deckY: D + .02 };
}

// ------------------------------------------------------------------ menus (bateau) et écrans (fin, jeu de rythme, déco)
function css() {
  const s = document.createElement('style');
  s.textContent = `#saga-m{position:fixed;z-index:47;left:50%;top:50%;transform:translate(-50%,-50%);width:min(480px,92vw);max-height:92vh;overflow:auto;background:rgba(10,18,26,.97);border:1px solid #d8b45a99;border-radius:16px;padding:10px 12px;color:#f4efe4;font-family:var(--body,system-ui);box-shadow:0 20px 60px #000c}
#saga-m.hidden,#saga-end.hidden,#saga-r.hidden,#qg-bar.hidden{display:none}
#saga-m .sg-h{display:flex;align-items:center;gap:8px;font-size:16px;font-weight:800;color:#ffd36a;margin-bottom:8px}#saga-m .sg-h button{margin-left:auto}
#saga-m button{font-family:inherit;border-radius:10px;border:1px solid #ffffff2a;background:#ffffff0e;color:#fff;padding:8px 10px;font-size:13px;font-weight:700;cursor:pointer}
#saga-m .sg-l{display:grid;gap:6px}#saga-m .sg-l button{display:flex;justify-content:space-between;align-items:center;text-align:left;gap:8px}#saga-m .sg-l span{font-weight:500;color:#cfc6b2;font-size:12px}
#saga-m .sg-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px}#saga-m .sg-g button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left}#saga-m .sg-g button[disabled]{opacity:.4}
#saga-m .sg-f{font-size:11px;color:#9a9284;margin-top:8px}#saga-m .sg-t{font-size:12px;color:#d8cfbd;margin:2px 0 8px}
#saga-end{position:fixed;inset:0;z-index:60;display:flex;padding:16px;font-family:Georgia,serif;color:#f6efe0;overflow:auto}
#saga-end .se-c{max-width:640px;width:100%;margin:auto;text-align:center;animation:seIn 1.6s ease}#saga-end h1{font-size:clamp(26px,6vw,44px);margin:4px 0 2px;color:#ffd36a;letter-spacing:.04em}#saga-end h2{font-size:13px;font-weight:400;letter-spacing:.3em;margin:0 0 14px;color:#d8c8a0;font-family:var(--body,system-ui)}
#saga-end p{font-size:clamp(13px,2.4vw,16px);line-height:1.45;margin:8px 0}#saga-end ul{list-style:none;padding:0;margin:12px 0;font-family:var(--body,system-ui);font-size:12px;color:#d8cfbd}#saga-end li{margin:2px 0}
#saga-end button{margin-top:10px;font-family:var(--body,system-ui);font-weight:800;border-radius:12px;border:0;background:#ffd36a;color:#1a1200;padding:10px 22px;font-size:14px}
@keyframes seIn{from{opacity:0;transform:translateY(14px)}}
#saga-r{position:fixed;inset:0;z-index:58;background:#05060acc;display:flex;align-items:center;justify-content:center;touch-action:none}#saga-r canvas{max-width:100vw;max-height:100vh;width:100%;height:100%;object-fit:contain}
#qg-bar{position:fixed;z-index:46;left:50%;bottom:calc(12px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:8px;background:rgba(10,10,14,.9);border:1px solid #d8b45a88;border-radius:14px;padding:6px 8px;font-family:var(--body,system-ui)}
#qg-bar button{font-family:inherit;font-weight:800;border-radius:10px;border:1px solid #ffffff33;background:#ffffff12;color:#fff;padding:8px 12px;font-size:13px}#qg-bar b{color:#ffd36a;font-size:12px;align-self:center;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media (max-height:340px){#saga-end{padding:10px 14px}#saga-end h1{font-size:26px}#saga-end h2{margin-bottom:6px}#saga-end p{font-size:12.5px;margin:5px 0}#saga-end ul{margin:6px 0;columns:2}#saga-m{padding:8px 10px}#saga-m .sg-g{grid-template-columns:repeat(auto-fill,minmax(118px,1fr))}#saga-m button{padding:6px 8px;font-size:12px}}`;
  document.head.appendChild(s);
}
function overlay(id, cls = 'hidden') { const d = document.createElement('div'); d.id = id; d.className = cls; document.body.appendChild(d); ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'click', 'wheel'].forEach(ev => d.addEventListener(ev, e => e.stopPropagation())); return d; }
function menu(html, bind) { ui.m.innerHTML = html; ui.m.classList.remove('hidden'); const x = ui.m.querySelector('.sg-x'); if (x) x.onclick = closeMenu; bind && bind(ui.m); }
function closeMenu() { ui.m.classList.add('hidden'); ui.m.innerHTML = ''; }
const menuOpen = () => ui && !ui.m.classList.contains('hidden');

// ------------------------------------------------------------------ 1. le bateau
const PORTS = { ouchy: 'Lausanne-Ouchy', vevey: 'Vevey-Marché', montreux: 'Montreux', villeneuve: 'Villeneuve' }, FARE = { ouchy: 16, vevey: 12, montreux: 16, villeneuve: 19 };
function boatMenu(here) {
  const rows = Object.keys(PORTS).filter(k => k !== here).map(k => `<button type="button" data-p="${k}"><b>🛳 ${PORTS[k]}</b><span>${k === 'villeneuve' && here !== 'montreux' ? '45' : '35'} min · ${FARE[k]} CHF</span></button>`).join('');
  menu(`<div class="sg-h">🛳 L'Étoile du Léman<button type="button" class="sg-x">Fermer</button></div><div class="sg-t">Vapeur Belle Époque à roues. Promène-toi sur le pont pendant la traversée, une buvette t'attend à la poupe.</div><div class="sg-l">${rows}</div><div class="sg-f">Départ du débarcadère de ${PORTS[here]}</div>`,
    m => m.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const to = b.dataset.p; if (S.money < FARE[to]) { A.toast('Il faut ' + FARE[to] + ' CHF pour le billet', true); return; } addMoney(-FARE[to], 'Bateau → ' + PORTS[to]); closeMenu(); goTo('vapeur', { x: -16.5, z: 3.4, mode: 'ride', from: here, dest: to }); }));
}
async function arrivePort(dest) {
  if (dest === 'ouchy') { await goTo('ouchy', { x: 0, z: 11 }); A.toast('🛳 Lausanne-Ouchy · bienvenue'); return; }
  const sc = await goTo(dest); if (!sc) { A.toast('Le débarcadère est fermé', true); return; }
  const q = sc.riv && (sc.riv.boatAt || sc.riv.P.debarcadere); if (q) { const p = A.pl; p.x = q[0]; p.z = q[1]; p.y = (sc.floor(q[0], q[1]) ?? sc.Y) + .3; p.vy = 0; if (p.hm) p.hm.g.position.set(p.x, p.y, p.z); }
  A.toast('🛳 ' + PORTS[dest] + ' · débarcadère');
}

// --- le vapeur : scène flottante où l'on marche pendant la traversée (et la bataille finale)
const VAP = { mode: 'ride', t: 0, dur: 38, dest: 'montreux', objT: 0, endT: 0, failT: 0, boats: [], pax: [], cap: null };
function buildVapeur(sc) {
  const Y = sc.Y, g = new THREE.Group(); g.name = 'vapeur'; scene.add(g);
  const sh = steamer(true); sh.g.position.y = Y; g.add(sh.g);
  const wt = waterTex(); wt.repeat.set(500, 500);
  const water = mk(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: wt, color: 0x9ac0d8, roughness: .18, metalness: .35 }), 0, Y + .05, 0, g, false);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(3200, 3200, 900, 64, 1, true), new THREE.MeshBasicMaterial({ map: alpsTex(13), transparent: true, side: THREE.BackSide, fog: false, depthWrite: false })); ring.position.y = Y + 330; g.add(ring);
  // rive nord : Lavaux, vignes en terrasses et villages, qui défile
  const lav = ctex(2048, 256, (x, W, H) => { x.clearRect(0, 0, W, H); x.fillStyle = '#4a6a34'; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 32) x.lineTo(i, 60 + Math.sin(i * .004) * 30 + Math.sin(i * .013) * 12); x.lineTo(W, H); x.fill(); x.strokeStyle = '#6a8a40'; x.lineWidth = 2; for (let y = 90; y < H; y += 9) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); } for (let i = 0; i < 40; i++) { const X = Math.random() * W, y = 120 + Math.random() * 100; x.fillStyle = ['#efe6d2', '#f2d8b0', '#e8e0d0'][i % 3]; x.fillRect(X, y, 14, 10); x.fillStyle = '#9a4a32'; x.fillRect(X - 2, y - 5, 18, 5); } }, 3, 1);
  const shore = mk(new THREE.PlaneGeometry(9000, 380), new THREE.MeshBasicMaterial({ map: lav, transparent: true, fog: false }), 0, Y + 150, -1600, g, false);
  // sillage et écume des roues
  const foamT = ctex(128, 128, (x, W, H) => { x.clearRect(0, 0, W, H); for (let k = 0; k < 160; k++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .5})`; x.beginPath(); x.arc(Math.random() * W, Math.random() * H, 1 + Math.random() * 4, 0, 7); x.fill(); } }, 1, 1);
  foamT.wrapS = foamT.wrapT = THREE.RepeatWrapping; foamT.repeat.set(6, 1);
  const wake = mk(new THREE.PlaneGeometry(90, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: foamT, transparent: true, depthWrite: false }), -70, Y + .09, 0, g, false);
  const sideF = []; for (const s of [-1, 1]) sideF.push(mk(new THREE.PlaneGeometry(40, 3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: foamT, transparent: true, depthWrite: false, opacity: .7 }), -16, Y + .1, s * 7.4, g, false));
  // voiliers qui croisent
  const sailM = std(0xffffff, { r: .6, x: { side: THREE.DoubleSide } }), hullM = std(0x1d3a5a);
  VAP.boats = []; for (let i = 0; i < 9; i++) { const b = new THREE.Group(); mk(box(5, .8, 1.6, 0, .3, 0), hullM, 0, 0, 0, b); const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 6); s.lineTo(3, 0); mk(new THREE.ShapeGeometry(s), sailM, -.5, .8, 0, b); b.position.set(-1500 + i * 360, Y, (i % 2 ? 1 : -1) * (60 + (i * 137) % 400)); g.add(b); VAP.boats.push(b); }
  // passagers et capitaine
  VAP.pax = []; const spots = [[12, -2.9, 'sit'], [15, 2.9, 'sit'], [18, -2.9, 'idle'], [-23, 1.6, 'idle'], [-17, -2.2, 'talk'], [-19.4, .8, 'idle'], [22, 1, 'idle']];
  spots.forEach(([x, z, a], i) => { const h = makeHuman({ skin: i % 6, hair: (i * 3) % 8, hairCol: i % 9, beard: i % 3 === 0 ? 1 : 0, build: i % 3, outfit: (i * 5 + 2) % 13, shoes: i % 3, watch: false, chain: false, body: i % 2, hat: 0, glasses: i % 4 === 0 ? 1 : 0, face: false }); h.g.position.set(x, Y + sh.deckY + (a === 'sit' ? .05 : 0), z); h.g.rotation.y = z > 0 ? Math.PI : 0; g.add(h.g); VAP.pax.push({ h, a }); });
  const barman = makeHuman({ skin: 2, hair: 1, hairCol: 0, beard: 1, build: 1, outfit: 3, shoes: 0, watch: false, chain: false, body: 0, hat: 0, glasses: 0, face: false }); barman.g.position.set(-21.6, Y + sh.deckY, 0); barman.g.rotation.y = Math.PI / 2; g.add(barman.g); VAP.pax.push({ h: barman, a: 'idle', keep: true });
  const cap = makeHuman({ skin: 0, hair: 1, hairCol: 7, beard: 2, build: 1, outfit: 3, shoes: 0, watch: true, chain: false, body: 0, hat: 0, glasses: 0, face: true });
  mk(cyl(.15, .15, .1, 0, .3, 0, 12), std(0x1a2a4a), 0, 0, 0, cap.head); mk(cyl(.17, .17, .02, 0, .26, .03, 12), std(0x111111), 0, 0, 0, cap.head);
  cap.g.position.set(9.5, Y + sh.deckY, 0); cap.g.rotation.y = Math.PI / 2; g.add(cap.g); VAP.cap = cap;
  const capL = label('Capitaine', '#ffd36a', 'rgba(10,14,22,.8)', 2.2); capL.position.set(9.5, Y + sh.deckY + 2.3, 0); g.add(capL);
  const barL = label('Buvette', '#ffd36a', 'rgba(60,20,10,.85)', 2.2); barL.position.set(-20.5, Y + sh.deckY + 2.2, 0); g.add(barL);
  g.add(new THREE.HemisphereLight(0xffffff, 0x446688, .35));
  const DY = Y + sh.deckY, poly = sh.deckPoly, solids = sh.solids.map(s => ({ ...s, y0: Y, top: Y + 14 }));
  const onDeck = (x, z) => x > -29 && x < 29 && Math.abs(z) < 4.6 && inPoly(poly, x, z);
  const free = (x, z) => onDeck(x, z) && !solids.some(s => Math.abs(x - s.x) < s.hw + .35 && Math.abs(z - s.z) < s.hd + .35);
  // un « mini-Riviera » pour réutiliser les quêtes, les ennemis et les alliés de riviera.js
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 80, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beam.visible = false; g.add(beam);
  const C = { sc, D: {}, g, Y, hz: () => sh.deckY, hAt: (x, z) => onDeck(x, z) ? sh.deckY : null, solids, free, onRoad: () => false, lite: true, extra: [], beam, givers: [], chefs: [], people: [], ru: [], items: [], foes: [], allies: [],
    P: { proue: [20, 0], pont: [12.5, 0], poupe: [-24, 0], gare: [-16, 3.4] } };
  sc.riv = C; sc.tag = "L'Étoile du Léman";
  g.visible = false;
  Object.assign(sc, { g, solids, spawn: { x: -16.5, z: 3.4 }, door: { x: -16.5, z: 3.4 }, floor: (x, z) => onDeck(x, z) ? DY : null, hAt: C.hAt, piers: [], water: wt, ring, shore: lav, wake: foamT, ship: sh.g });
  sc.onEnter = vapEnter; sc.onLeave = vapLeave; sc.onTick = vapTick;
  return sc;
}
function vapEnter(at) {
  const sc = trCur(); VAP.mode = at && at.mode || 'ride'; VAP.dest = at && at.dest || 'montreux'; VAP.t = 0; VAP.endT = 0; VAP.failT = 0; VAP.objT = 0;
  const war = VAP.mode === 'war'; for (const p of VAP.pax) p.h.g.visible = !war || p.keep;
  if (war) { A.toast('⚔ La Bataille du Léman'); setTimeout(() => { if (trCur() === sc && !st().done.includes('w3')) startQuestId('w3'); }, 1200); }
  else A.toast('🛳 À bord de l’Étoile du Léman · direction ' + PORTS[VAP.dest]);
}
function vapLeave() { if (A.timer) A.timer(null); }
function vapTick(dt) {
  const sc = trCur(), p = A.pl, t = performance.now() / 1000, war = VAP.mode === 'war';
  sc.water.offset.x += dt * .02 * (war ? .5 : 1); sc.wake.offset.x -= dt * .9; sc.ring.rotation.y += dt * .0015; sc.shore.offset.x += dt * .004;
  sc.ship.position.y = sc.Y + Math.sin(t * .7) * .05; sc.ship.rotation.z = Math.sin(t * .5) * .006; for (const f of sc.ship.userData.flags) f.rotation.x = Math.sin(t * 4 + f.position.x) * .12;
  for (const b of VAP.boats) { b.position.x -= dt * (war ? 2 : 5); if (b.position.x < -1700) b.position.x += 3300; b.rotation.z = Math.sin(t + b.position.z) * .05; }
  for (const q of VAP.pax) if (q.h.g.visible) animate(q.h, q.a, dt); animate(VAP.cap, 'idle', dt);
  if (A.busyUI() || menuOpen()) return true;
  // buvette
  if (near(p, -19.6, 0, 1.8)) { A.prompt('<b>E</b> Buvette · thé froid et sandwich · 6 CHF (+35 santé)', () => { if (S.money < 6) return A.toast('Pas assez d’argent', true); addMoney(-6, 'Buvette du vapeur'); heal(35); A.toast('🥪 Santé +35'); }); return true; }
  if (!war) {
    VAP.t += dt; VAP.objT -= dt; const left = Math.max(0, Math.ceil(VAP.dur - VAP.t));
    if (VAP.objT <= 0) { VAP.objT = .5; A.setObjective && A.setObjective('🛳 Traversée vers ' + PORTS[VAP.dest] + ' · arrivée dans ' + left + ' s', "L'Étoile du Léman"); }
    if (VAP.t >= VAP.dur) { arrivePort(VAP.dest); return true; }
    if (near(p, 9.5, 0, 2.6)) { A.prompt('<b>E</b> Capitaine · accoster tout de suite à ' + PORTS[VAP.dest], () => arrivePort(VAP.dest)); return true; }
    return true;
  }
  // bataille : en cas d'échec, on reprend ou on rentre ; après la victoire, on accoste à Ouchy
  const s = st();
  if (s.done.includes('w3')) { VAP.endT += dt; if (VAP.endT > 2 && VAP.endT < 2 + dt * 1.5) A.toast('🛳 L’Étoile du Léman accoste à Lausanne-Ouchy…'); if (VAP.endT > 6) { VAP.mode = 'ride'; arrivePort('ouchy'); } return true; }
  if (!rivAct()) { VAP.failT += dt; if (VAP.failT > 1.5 && !A.dialogOpen()) { VAP.failT = -999; S.hp = Math.max(S.hp, 70);
      hsay([{ who: 'Jürg Wyss', col: CAST.jurg.col, txt: 'Elio ! Relève-toi. Le Comte est encore à bord.', choices: [{ txt: 'Reprendre la bataille', fn: () => { VAP.failT = 0; startQuestId('w3'); } }, { txt: 'Rentrer à Montreux en canot', fn: () => { VAP.failT = 0; arrivePort('montreux'); } }] }]); } }
  return false;
}

// --- Ouchy : le débarcadère de Lausanne, au bout du m2
function buildOuchy(sc) {
  const Y = sc.Y, g = new THREE.Group(); g.name = 'ouchy'; scene.add(g);
  backdrop(g, Y - 1.1, true, 11);
  const b = bucket(), solids = [], palette = new Map();
  const paint=(c,o={})=>{const key=JSON.stringify([c,o]);if(!palette.has(key))palette.set(key,std(c,o));return palette.get(key);};
  sc.streets=buildOuchyStreets(THREE,{g,Y,b,ctex,std:paint,box});
  b.add(paint(0x8a8478, { r: .9 }), box(316, 1.6, 1, 0, Y - .8, .5)); // mur du quai
  for (let x = -150; x <= 150; x += 6) b.add(paint(0x2a2a2e, { m: .5 }), cyl(.12, .14, .6, x, Y + .3, -.4, 6));
  // débarcadère : jetée en bois, abri et panneau
  const wt = woodTex(); wt.repeat.set(2, 4);
  mk(box(8, .4, 15, 0, Y - .2, 7.5), new THREE.MeshStandardMaterial({ map: wt, roughness: .8 }), 0, 0, 0, g);
  for (const x of [-3.8, 3.8]) for (let z = 1; z <= 14; z += 3) b.add(paint(0x3a2a1a), cyl(.18, .18, 2.4, x, Y - 1, z, 6));
  b.add(paint(0xf2efe6), box(.1, 1, 14, -3.95, Y + .5, 7.5)); b.add(paint(0xf2efe6), box(.1, 1, 14, 3.95, Y + .5, 7.5));
  b.add(paint(0x2a3a4a, { m: .5 }), box(5, .15, 4, 0, Y + 3, 3)); for (const [x, z] of [[-2.3, 1.2], [2.3, 1.2], [-2.3, 4.8], [2.3, 4.8]]) b.add(paint(0x2a3a4a, { m: .5 }), cyl(.07, .07, 3, x, Y + 1.5, z, 6));
  const sg = label('Lausanne-Ouchy · Débarcadère', '#ffffff', '#1d4a6a', 6); sg.position.set(0, Y + 4.2, 1); g.add(sg);
  const big = label('OUCHY', '#ffd36a', 'rgba(10,14,22,.7)', 9); big.position.set(-20, Y + 9, -16); g.add(big);
  // le vapeur à quai
  const sh = steamer(false); sh.g.position.set(10, Y - 1.05, 19.2); g.add(sh.g);
  // château d'Ouchy : donjon crénelé, toit pointu, aile au toit de tuiles
  const stM = masonryFinish(new THREE.MeshStandardMaterial({color:0xbeb099,roughness:.94}),{base:Y,style:'stone'});
  mk(box(11, 26, 11, -72, Y + 13, -32), stM, 0, 0, 0, g); solids.push({ x: -72, z: -32, hw: 5.6, hd: 5.6, y0: Y, top: Y + 30 });
  for (let i = 0; i < 16; i++) { const s = i % 4, k = (i / 4 | 0) * 3 - 4.5 + 1.5; const [x, z] = s === 0 ? [k, -5.2] : s === 1 ? [k, 5.2] : s === 2 ? [-5.2, k] : [5.2, k]; b.add(paint(0xa8987c, { r: .9 }), box(1.4, 1.4, 1.4, -72 + x, Y + 26.7, -32 + z)); }
  b.add(paint(0x3a3f48, { r: .6 }), new THREE.ConeGeometry(7.4, 10, 4).rotateY(Math.PI / 4).translate(-72, Y + 32, -32));
  mk(box(24, 13, 12, -52, Y + 6.5, -33), stM, 0, 0, 0, g); solids.push({ x: -52, z: -33, hw: 12.2, hd: 6.2, y0: Y, top: Y + 20 });
  b.add(paint(0x9a4a32, { r: .8 }), new THREE.ConeGeometry(9.6, 6, 4).rotateY(Math.PI / 4).scale(1.5, 1, .78).translate(-52, Y + 16, -33));
  b.add(paint(0x3a2a1a), box(2.2, 3.4, .2, -52, Y + 1.7, -26.9));
  const cl = label("Château d'Ouchy", '#ffe9b0', 'rgba(20,20,20,.7)', 5); cl.position.set(-62, Y + 15, -25); g.add(cl);
  // grand hôtel Belle Époque et immeubles du quai
  const hw = masonryFinish(new THREE.MeshStandardMaterial({color:0xe5d8bc,roughness:.86}),{base:Y,style:'hotel'});
  mk(box(90, 24, 20, 50, Y + 12, -100), hw, 0, 0, 0, g); solids.push({ x: 50, z: -100, hw: 45.2, hd: 10.2, y0: Y, top: Y + 30 }); b.add(paint(0x4a5058, { r: .5, m: .3 }), box(92, 4, 21, 50, Y + 26, -100));
  const hl = label('Grand Hôtel du Lac', '#ffd36a', 'rgba(20,20,20,.75)', 8); hl.position.set(50, Y + 30, -89); g.add(hl);
  for(const [i,x] of [-134,-112,-30,-8].entries()){
    b.add(paint(i%2?0x785644:0x8a5040), box(18.6,.65,16.6,x,Y+16.29,-90));
    solids.push({x,z:-90,hw:9.2,hd:8.2,y0:Y,top:Y+18});
  }
  // m2 Ouchy-Olympique
  b.add(paint(0x8ab8c8, { r: .1, m: .3, x: { transparent: true, opacity: .55 } }), box(7, 3.4, 4.6, 22, Y + 1.7, -52)); b.add(paint(0xd8d8d8, { m: .6 }), box(7.4, .3, 5, 22, Y + 3.5, -52));
  const ml = label('Ⓜ m2 · Ouchy-Olympique', '#ffffff', '#c8102e', 4.4); ml.position.set(22, Y + 4.6, -49.5); g.add(ml); solids.push({ x: 22, z: -52, hw: 3.6, hd: 2.4, y0: Y, top: Y + 4 });
  // platanes, palmiers, réverbères, massifs de fleurs et bancs
  const trunk = paint(0x7a6a52), leaf = paint(0x3f7a32, { r: .9 }), palmT = paint(0x8a6a44), palmL = paint(0x2f7a3a, { r: .8, x: { side: THREE.DoubleSide } });
  for (let x = -140; x <= 140; x += 14) { if (Math.abs(x) < 8 || Math.abs(x - 22) < 6) continue; b.add(trunk, cyl(.3, .42, 5, x, Y + 2.5, -22, 7)); b.add(leaf, sph(3.3, x, Y + 6.5, -22)); b.add(leaf, sph(2.4, x + 1.6, Y + 5.4, -21)); solids.push({ x, z: -22, r: .5, y0: Y, top: Y + 6 }); }
  for (let x = -126; x <= 126; x += 21) { if (Math.abs(x) < 8) continue; b.add(paint(0x6a6058), box(1.3, .8, 1.3, x, Y + .4, -12)); b.add(palmT, cyl(.14, .22, 4, x, Y + 2.8, -12, 6)); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, l = new THREE.PlaneGeometry(.7, 2.6); l.translate(0, 1.3, 0); l.rotateX(1.05); l.rotateY(a); l.translate(x, Y + 4.7, -12); b.add(palmL, l); } solids.push({ x, z: -12, r: .8, y0: Y, top: Y + 3 }); }
  for (let x = -147; x <= 147; x += 15) { b.add(paint(0x1e2a24, { m: .6 }), cyl(.07, .1, 4.2, x, Y + 2.1, -2.5, 6)); b.add(basic(0xfff0c8), sph(.28, x, Y + 4.3, -2.5, 8)); }
  const flo = [0xe83a5a, 0xf2c22a, 0xf27a2a, 0xa04ad8, 0xffffff]; for (let i = 0; i < 9; i++) { const x = -120 + i * 30; if([-30,0].includes(x))continue; b.add(paint(0x5a4030), box(8, .35, 2.4, x, Y + .17, -16.5)); for (let k = 0; k < 26; k++) b.add(paint(flo[(i + k) % 5], { r: .8 }), sph(.18, x - 3.6 + (k % 13) * .6, Y + .45, -17.2 + (k / 13 | 0) * 1.2, 5)); solids.push({ x, z: -16.5, hw: 4, hd: 1.2, y0: Y, top: Y + .6 }); }
  for (let x = -133; x <= 133; x += 19) { b.add(paint(0x7a4e2c), box(2, .08, .5, x, Y + .45, -8.5)); b.add(paint(0x7a4e2c), box(2, .5, .08, x, Y + .7, -8.8)); }
  sc.decor = makeOuchyDecor(THREE,{g,Y,b,solids,std:paint,box,cyl,sph,label,ctex});
  sc.front=makeOuchyFront(THREE,{g,Y,b,solidList:solids,paint,box,cyl,sph,label,steamer:sh.g});
  b.flush(g);
  // Trois promeneurs espacés, à l'écart du m2 et du débarcadère ; Milo est conservé.
  sc.walkers=OUCHY_WANDER.map(({x,z,lo,hi,dir},i)=>{
    const h=makeHuman({skin:i%6,hair:i%8,hairCol:i%9,build:i%3,outfit:(i*7)%13,shoes:i%3,body:i%2});
    h.g.position.set(x,Y,z);g.add(h.g);
    return {h,x,z,x0:lo,x1:hi,d:dir,sp:1+i*.16};
  });
  g.add(new THREE.HemisphereLight(0xffffff, 0x556677, .35));
  const onLand = (x, z) => (Math.abs(x) <= 158 && z <= -.6 && z >= -128) || (Math.abs(x) <= 3.6 && z > -1 && z <= 14.6);
  g.visible = false;
  Object.assign(sc, { g, solids, mapEdge: OUCHY_EDGE, spawn: { x: 22, z: -47.5 }, door: { x: 0, z: 11 }, floor: (x, z) => onLand(x, z) ? Y : Math.hypot(x, z) < 3000 ? Y - 1 : null, hAt: (x, z) => onLand(x, z) ? 1 : Math.hypot(x, z) < 400 ? 0 : null, piers: [] });
  const milo=makeHuman({skin:2,hair:4,hairCol:1,build:1,outfit:2,shoes:1});
  milo.g.position.set(-135.5,Y,-81);g.add(milo.g);
  const name=label('Milo · La plaque du quai','#fff1ce','rgba(20,28,35,.83)',3.7);name.position.set(-135.5,Y+2.6,-81);g.add(name);
  const walkwayTexture=stoneTex('#c4b9a4');
  const paving=new THREE.MeshStandardMaterial({map:walkwayTexture,roughness:.91,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  registerOuchyLife(sc,A,{pave:roads=>{
    let runs=0;const pos=[],uv=[];
    for(const r of roads)for(let i=1;i<r.p.length;i++)for(const [x,z,u,v] of ouchyWalkSpans(...r.p[i-1],...r.p[i])){
      const l=Math.hypot(u-x,v-z);if(l<.1)continue;
      const hw=r.w/2, nx=-(v-z)/l*hw,nz=(u-x)/l*hw, y=Y+.022+((runs++)%5)*.002;
      const a=[x-nx,y,z-nz],bb=[x+nx,y,z+nz],c=[u-nx,y,v-nz],d=[u+nx,y,v+nz];
      for(const p of [a,bb,c,bb,d,c]){pos.push(...p);uv.push(p[0]/4,p[2]/4);}
    }
    const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geom.computeVertexNormals();
    walkwayTexture.wrapS=walkwayTexture.wrapT=THREE.RepeatWrapping; const m=new THREE.Mesh(geom,paving);m.receiveShadow=true;g.add(m);
  }});
  try {
    const clear=(x,z,d)=>sc.hAt(x,z)===1&&!solids.some(o=>o.r?Math.hypot(x-o.x,z-o.z)<o.r+d:Math.abs(x-o.x)<o.hw+d&&Math.abs(z-o.z)<o.hd+d);
    sc.signals=renderRoadSignals(THREE,g,ouchySignalPlan(Y+.03,clear),{floor:sc.floor,clear,merge:mergeGeometries});
  }catch(e){console.warn('signalisation Ouchy',e);}
  markCityWalk(THREE,g,sc.walk,sc.floor,(x,z)=>sc.hAt(x,z)===1&&!solids.some(o=>o.r?Math.hypot(x-o.x,z-o.z)<o.r+.35:Math.abs(x-o.x)<o.hw+.35&&Math.abs(z-o.z)<o.hd+.35),label);
  sc.onTick = ouchyTick; sc.onEnter = () => {
    sc.openServices();
    if (A.setObjective) A.setObjective('Ouchy · carnet au pavillon, bateaux au débarcadère','Lausanne-Ouchy');
    if(!sc.arrivalNote && !S.waterfront?.dock?.started && Math.hypot(A.pl.x-22,A.pl.z+47.5)<5){
      sc.arrivalNote=true;A.toast('Bienvenue à Ouchy · Carnet du quai au pavillon vert.');
    }
  };
  return sc;
}
export function ouchyTransportAt(p,level){
 if(p.fly||p.car||!p.ground||Math.abs(p.y-level)>1.1)return null;
 return near(p,22,-48.6,3.4)?'m2':near(p,0,12,3.2)?'boat':null;
}
function ouchyTick(dt) {
  const sc = trCur(), p = A.pl;
  updateOuchyDecor(sc,p,dt);
  animateOuchyFront(sc.front,performance.now()/1000,dt);
  for (const w of sc.walkers) {
    const d=Math.hypot(w.x-p.x,w.z-p.z);w.h.g.visible=d<85;if(d>65)continue;
    if(w.wait>0){w.wait-=dt;w.h.g.rotation.y+=Math.sin(w.wait*2)*dt*.6;animate(w.h,'idle',dt);continue;}
    w.x+=w.d*w.sp*dt;
    if(w.x>=w.x1||w.x<=w.x0){w.x=Math.min(w.x1,Math.max(w.x0,w.x));w.d*=-1;w.wait=2;}
    w.h.g.position.set(w.x,sc.Y,w.z);w.h.g.rotation.y=w.d>0?Math.PI/2:-Math.PI/2;animate(w.h,'walk',dt,w.sp/1.4);
  }
  if (p.fly || p.car || A.inside() || Math.abs(p.y-sc.Y)>2.2 || A.busyUI() || menuOpen()) return true;
  if (ouchyQuest(sc,A)) return true;
  if (ouchyFrontTick(sc,A,S,addMoney)) return true;
  if (near(p,53,-34,2.3)) { A.prompt('<b>E</b> Pousser les balançoires',()=>{sc.decor.kick=1;}); return true; }
  const transport=ouchyTransportAt(p,sc.Y);
  if(transport==='m2')A.prompt('<b>E</b> m2 · remonter au Flon',()=>{if(trCur()===sc&&ouchyTransportAt(p,sc.Y)==='m2')leave();});
  if(transport==='boat')A.prompt('<b>E</b> Embarquer · L’Étoile du Léman (Montreux, Villeneuve)',()=>{if(trCur()===sc&&ouchyTransportAt(p,sc.Y)==='boat')boatMenu('ouchy');});
  return true;
}

// ------------------------------------------------------------------ 4. les fêtes dans les villes (et le QG de Montreux)
const cities = [];
function spotSearch(C, anchor, fit, r0 = 6, r1 = 70) { if (!anchor) return null; for (let r = r0; r <= r1; r += 3) for (let a = 0; a < 6.28; a += 3 / Math.max(r, 3)) { const x = anchor[0] + Math.cos(a) * r, z = anchor[1] + Math.sin(a) * r; const q = fit(x, z); if (q) return q; } return null; }
function areaOk(C, x, z, hw, hd, ry = 0) { let lo = 1e9, hi = -1e9; const c = Math.cos(ry), s = Math.sin(ry); for (let i = -hw; i <= hw + .01; i += Math.max(1, hw / 2)) for (let k = -hd; k <= hd + .01; k += Math.max(1, hd / 2)) { const X = x + i * c + k * s, Z = z - i * s + k * c, h = C.hAt(X, Z); if (h === null || h < .3 || !C.free(X, Z)) return false; lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo < 1.2; }
const farFromSpots = (C, x, z, d = 4.5) => !Object.values(C.P).some(q => q && Math.hypot(q[0] - x, q[1] - z) < d);
function sagaBuild(C) {
  const id = C.sc.id, F = C.saga = { noel: new THREE.Group(), fest: new THREE.Group(), nsol: [], fsol: [], beads: null, sleigh: null, tree: null, crowd: [], beams: [], screen: null };
  C.g.add(F.noel, F.fest); cities.push(C);
  try { buildNoel(C, F); } catch (e) { console.warn('noël', e); }
  try { buildFest(C, F); } catch (e) { console.warn('festival', e); }
  if (id === 'montreux') try { buildVillaDoor(C); } catch (e) { console.warn('villa', e); }
  // arrêt du vapeur : au bout du débarcadère
  C.boatAt = C.P.debarcadere;
  applyFete(C);
}
function applyFete(C) { const F = C.saga; if (!F) return; const f = fete(); F.noel.visible = f === 'noel'; F.fest.visible = f === 'festival'; for (const s of F.nsol) s.top = f === 'noel' ? s.top0 : -1e9; for (const s of F.fsol) s.top = f === 'festival' ? s.top0 : -1e9; if (f !== 'festival') music(0); }
function solid(C, list, s) { s.top0 = s.top; C.solids.push(s); list.push(s); }
// --- Marché de Noël : chalets en bois autour d'un grand sapin, guirlandes, traîneau du Père Noël
function buildNoel(C, F) {
  const Y = C.Y, mont = C.sc.id !== 'villeneuve', anchor = mont ? (C.P.marche || C.P.debarcadere) : (C.P.grand_rue || C.P.gare);
  const tq = spotSearch(C, anchor, (x, z) => areaOk(C, x, z, 2.5, 2.5) && farFromSpots(C, x, z, 3.5) ? [x, z] : null, 3, 40); if (!tq) return;
  const [tx, tz] = tq, ty = Y + C.hz(tx, tz), b = bucket(), wood = std(0x8a5a32, { r: .85 }), dark = std(0x5a3a1e), snow = std(0xf8f8ff, { r: .9 }), warm = basic(0xffc870), fir = std(0x1f5a2e, { r: .9 });
  // sapin
  b.add(dark, cyl(.4, .5, 2, tx, ty + 1, tz, 8)); [[4.2, 5, 4.2], [3.4, 4.4, 7.2], [2.5, 3.8, 9.9], [1.5, 3, 12.3]].forEach(([r, h, y]) => { b.add(fir, new THREE.ConeGeometry(r, h, 12).translate(tx, ty + y, tz)); b.add(snow, new THREE.ConeGeometry(r * .5, h * .25, 12).translate(tx, ty + y + h * .36, tz)); });
  const star = mk(new THREE.OctahedronGeometry(.7), basic(0xffe070), tx, ty + 14.5, tz, F.noel, false); F.star = star;
  solid(C, F.nsol, { x: tx, z: tz, r: 2.2, y0: Y, top: Y + 400 });
  // guirlandes : perles colorées en spirale (une seule maille à couleurs par sommet)
  const beads = [], cols = [0xff3a3a, 0xffd23a, 0x3aa0ff, 0xffffff, 0x5aff8a].map(c => new THREE.Color(c));
  const addBead = (x, y, z, c) => { const g2 = new THREE.SphereGeometry(.11, 5, 4).translate(x, y, z).toNonIndexed(), n = g2.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g2.setAttribute('color', new THREE.BufferAttribute(a, 3)); beads.push(g2); };
  for (let i = 0; i < 140; i++) { const k = i / 140, y = 3 + k * 10.6, r = 4.1 * (1 - k * .82) + .1, a = k * Math.PI * 14; addBead(tx + Math.cos(a) * r, ty + y, tz + Math.sin(a) * r, cols[i % 5]); }
  // chalets
  const placed = [], want = mont ? 16 : 9, hw = 1.6, hd = 1.25;
  for (let r = 7; r < (mont ? 70 : 55) && placed.length < want; r += 4.5) for (let a = 0; a < 6.28 && placed.length < want; a += 5.2 / r) {
    const x = tx + Math.cos(a) * r, z = tz + Math.sin(a) * r, ry = Math.atan2(tx - x, tz - z);
    if (placed.some(q => Math.hypot(q[0] - x, q[1] - z) < 5.6) || !farFromSpots(C, x, z) || !areaOk(C, x, z, hw + .3, hd + .3, ry)) continue;
    placed.push([x, z]); const y = Y + C.hz(x, z), c = Math.cos(ry), s = Math.sin(ry), T = (gg, lx, ly, lz) => { gg.rotateY(ry); gg.translate(x + lx * c + lz * s, y + ly, z - lx * s + lz * c); return gg; };
    b.add(wood, T(new THREE.BoxGeometry(3.2, 2.3, 2.5), 0, 1.15, 0)); b.add(warm, T(new THREE.PlaneGeometry(2.6, 1), 0, 1.35, 1.26));
    b.add(dark, T(new THREE.BoxGeometry(3, .12, .6), 0, .95, 1.5)); b.add(dark, T(new THREE.BoxGeometry(3.4, .1, .4), 0, 2.05, 1.45));
    for (const sd of [-1, 1]) { const rf = new THREE.BoxGeometry(3.6, .14, 1.75); rf.rotateX(sd * .62); b.add(dark, T(rf, 0, 2.75, sd * .68)); const sn = new THREE.BoxGeometry(3.62, .08, 1.7); sn.rotateX(sd * .62); b.add(snow, T(sn, 0, 2.84, sd * .7)); }
    for (let k = 0; k < 14; k++) { const lx = -1.6 + k * .246, ly = 2.2 - Math.sin(k / 13 * Math.PI) * .25; const v = new THREE.Vector3(lx, ly, 1.52).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); addBead(x + v.x, y + v.y, z + v.z, cols[k % 5]); }
    solid(C, F.nsol, { x, z, r: 1.9, y0: Y, top: Y + 4 });
  }
  b.flush(F.noel);
  if (beads.length) { F.beads = new THREE.Mesh(mergeGeometries(beads), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); F.noel.add(F.beads); }
  const l1 = label(mont ? 'Marché de Noël de Montreux' : 'Noël à Villeneuve', '#ffd36a', 'rgba(120,10,20,.85)', 6); l1.position.set(tx, ty + 16.2, tz); F.noel.add(l1);
  F.tree = [tx, tz]; C.P.sapin = [tx + 3.4, tz];
  // traîneau volant
  if (mont) { const sl = new THREE.Group(), red = std(0xc8102e, { r: .4 }), gold = std(0xd8b45a, { m: .8, r: .3 }), brown = std(0x6a4a2a);
    mk(box(2.4, .9, 1.3, 0, .6, 0), red, 0, 0, 0, sl); mk(box(.9, 1.1, 1.3, -.9, 1.1, 0), red, 0, 0, 0, sl); for (const s of [-.6, .6]) mk(box(3, .08, .08, .1, .1, s), gold, 0, 0, 0, sl);
    mk(sph(.45, -.2, 1.4, 0), red, 0, 0, 0, sl); mk(sph(.25, -.2, 2.0, 0), std(0xf0c8a8), 0, 0, 0, sl); mk(sph(.32, -.05, 1.82, 0), std(0xffffff), 0, 0, 0, sl);
    for (let i = 0; i < 4; i++) { const rx = 3.2 + (i >> 1) * 2, rz = (i % 2 ? .55 : -.55); mk(box(1.3, .6, .45, rx, 1, rz), brown, 0, 0, 0, sl); mk(box(.4, .5, .3, rx + .8, 1.45, rz), brown, 0, 0, 0, sl); if (i === 3 || i === 2) mk(sph(.1, rx + 1.05, 1.5, rz), basic(i === 3 ? 0xff2020 : 0x3a2a1a), 0, 0, 0, sl); }
    F.noel.add(sl); F.sleigh = sl; }
  // neige qui tombe autour du joueur
  const N = 700, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 60; pos[i * 3 + 1] = Math.random() * 30; pos[i * 3 + 2] = (Math.random() - .5) * 60; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  F.snow = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffffff, size: .14, transparent: true, opacity: .85, depthWrite: false })); F.snow.frustumCulled = false; F.noel.add(F.snow);
}
// --- Festival du Lac : scène au bord de l'eau, foule, projecteurs, écran géant, musique
function buildFest(C, F) {
  const Y = C.Y, mont = C.sc.id === 'montreux', anchor = mont ? (C.D.landmarks && C.D.landmarks.freddie) || C.P.debarcadere : C.sc.id === 'vevey' ? C.P.quai || C.P.marche : C.P.port || C.P.debarcadere;
  const W2 = mont ? 7 : 5, D2 = mont ? 4.5 : 3.5; let pick = null;
  for (const relax of [false, true]) { pick = spotSearch(C, anchor, (x, z) => { for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const fx = Math.sin(ry), fz = Math.cos(ry); if (!areaOk(C, x, z, W2, D2, ry)) continue; if (!relax && !areaOk(C, x + fx * (D2 + 7), z + fz * (D2 + 7), 5, 4, ry)) continue; if (!relax && C.hAt(x - fx * (D2 + 10), z - fz * (D2 + 10)) !== null && C.hAt(x - fx * (D2 + 10), z - fz * (D2 + 10)) > .3 && C.hAt(x + fx * (D2 + 14), z + fz * (D2 + 14)) < .3) continue; return [x, z, ry]; } return null; }, 6, 90); if (pick) break; }
  if (!pick) return;
  const [x, z, ry] = pick, y = Y + C.hz(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; F.fest.add(g);
  const b = bucket(), metal = std(0x3a3e46, { m: .7, r: .35 }), black = std(0x111114, { r: .6 }), deck = std(0x24242a, { r: .8 });
  b.add(deck, box(W2 * 2, 1.2, D2 * 2, 0, .6, 0)); b.add(black, box(W2 * 2 + .2, .1, .3, 0, 1.2, D2));
  for (const [px, pz] of [[-W2, -D2], [W2, -D2], [-W2, D2], [W2, D2]]) b.add(metal, box(.35, 8, .35, px, 4.8, pz));
  b.add(metal, box(W2 * 2 + .4, .4, .4, 0, 8.6, -D2)); b.add(metal, box(W2 * 2 + .4, .4, .4, 0, 8.6, D2)); b.add(metal, box(.4, .4, D2 * 2, -W2, 8.6, 0)); b.add(metal, box(.4, .4, D2 * 2, W2, 8.6, 0));
  for (const s of [-1, 1]) { b.add(black, box(1.4, 4, 1.2, s * (W2 + 1.4), 2, D2 - .6)); for (let k = 0; k < 3; k++) b.add(metal, cyl(.35, .35, .05, s * (W2 + 1.4), 1 + k * 1.2, D2 + .02, 12).rotateX(Math.PI / 2).translate(0, 0, 0)); }
  b.add(metal, cyl(.02, .02, 1.5, 0, 1.95, D2 - 1.2, 4)); b.flush(g);
  const scr = ctex(512, 192, (q, W, H) => { const gr = q.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#2a0a4a'); gr.addColorStop(1, '#0a2a5a'); q.fillStyle = gr; q.fillRect(0, 0, W, H); q.fillStyle = '#ffd36a'; q.font = '800 54px system-ui'; q.textAlign = 'center'; q.fillText(mont ? 'FESTIVAL DU LAC' : 'BAL DU PORT', W / 2, 92); q.fillStyle = '#fff'; q.font = '600 26px system-ui'; q.fillText(mont ? 'Montreux · quai de la Riviera' : 'Villeneuve · port', W / 2, 140); });
  F.screen = mk(new THREE.PlaneGeometry(W2 * 1.6, W2 * .6), new THREE.MeshBasicMaterial({ map: scr, toneMapped: false }), 0, 4.8, -D2 + .2, g, false);
  // projecteurs colorés
  const beamG = new THREE.ConeGeometry(1.6, 9, 16, 1, true).translate(0, -4.5, 0); F.beams = [];
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: [0xff2a8a, 0x2a8aff, 0xffd23a, 0x8a2aff, 0x2affb0, 0xff6a2a][i], transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.set(-W2 + 1 + i * (W2 * 2 - 2) / 5, 8.4, 0); g.add(m); F.beams.push(m); }
  const band = [makeHuman({ skin: 1, hair: 6, hairCol: 4, beard: 0, build: 0, outfit: 6, shoes: 2, watch: false, chain: true, body: 1, hat: 0, glasses: 1, face: true }), makeHuman({ skin: 4, hair: 3, hairCol: 0, beard: 1, build: 1, outfit: 12, shoes: 0, watch: false, chain: false, body: 0, hat: 2, glasses: 0, face: false }), makeHuman({ skin: 0, hair: 4, hairCol: 2, beard: 0, build: 1, outfit: 1, shoes: 1, watch: false, chain: false, body: 0, hat: 0, glasses: 0, face: false })];
  band.forEach((h, i) => { h.g.position.set((i - 1) * 3.2, 1.2, D2 - 1.6 - (i === 1 ? 1.2 : 0)); g.add(h.g); }); F.band = band;
  F.lab = label(mont ? 'Festival du Lac' : 'Bal du port', '#ffd36a', 'rgba(40,10,60,.85)', 5); F.lab.position.set(0, 10, 0); g.add(F.lab);
  // foule devant la scène
  const fx = Math.sin(ry), fz = Math.cos(ry), cx = x + fx * (D2 + 6), cz = z + fz * (D2 + 6); F.crowd = [];
  for (let i = 0; i < (mont ? 14 : 9); i++) { const a = (i * 2.4) % 6.28, r = 1 + (i * 1.7) % 4.5, X = cx + Math.cos(a) * r * 1.4, Z = cz + Math.sin(a) * r; if (!C.free(X, Z) || (C.hAt(X, Z) ?? 0) < .3) continue;
    const h = makeHuman({ skin: i % 6, hair: (i * 3) % 8, hairCol: (i * 5) % 9, beard: i % 4 === 0 ? 1 : 0, build: i % 3, outfit: (i * 7 + 1) % 13, shoes: i % 3, watch: false, chain: i % 5 === 0, body: i % 2, hat: 0, glasses: 0, face: false }); h.g.position.set(X, Y + C.hz(X, Z), Z); h.g.rotation.y = ry + Math.PI; F.fest.add(h.g); F.crowd.push({ h, y: Y + C.hz(X, Z), k: i }); }
  solid(C, F.fsol, Math.abs(Math.sin(ry)) > .5 ? { x, z, hw: D2, hd: W2, y0: Y, top: Y + 10 } : { x, z, hw: W2, hd: D2, y0: Y, top: Y + 10 });
  C.P.scene = [cx, cz]; F.stageFront = [x + fx * (D2 + 1.6), z + fz * (D2 + 1.6)]; F.stageAt = [x, z];
}
// --- la porte de la Villa Moretti (QG), sur le quai de Montreux
function buildVillaDoor(C) {
  const ref = C.P.marche || C.P.debarcadere || C.P.gare; let best = null, bd = 1e9;
  for (const s of C.solids) { if (!s.poly || !s.bb) continue; const cx = (s.bb[0] + s.bb[1]) / 2, cz = (s.bb[2] + s.bb[3]) / 2, d = Math.hypot(cx - ref[0], cz - ref[1]), ar = (s.bb[1] - s.bb[0]) * (s.bb[3] - s.bb[2]); if (d < 12 || d > 220 || ar < 80 || ar > 6000) continue;
    for (const [x, z, ry] of [[cx, s.bb[3] + 1.4, 0], [cx, s.bb[2] - 1.4, Math.PI], [s.bb[1] + 1.4, cz, Math.PI / 2], [s.bb[0] - 1.4, cz, -Math.PI / 2]]) { if (!C.free(x, z) || (C.hAt(x, z) ?? 0) < .3 || !farFromSpots(C, x, z, 3)) continue; const dd = Math.hypot(x - ref[0], z - ref[1]); if (dd < bd) { bd = dd; best = [x, z, ry]; } } }
  if (!best) return; const [x, z, ry] = best, y = C.Y + C.hz(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; C.g.add(g);
  const gold = std(0xd8b45a, { m: .8, r: .3 }); mk(box(.25, 3.2, .3, -1.1, 1.6, -1.1), gold, 0, 0, 0, g); mk(box(.25, 3.2, .3, 1.1, 1.6, -1.1), gold, 0, 0, 0, g); mk(box(2.5, .3, .3, 0, 3.3, -1.1), gold, 0, 0, 0, g);
  mk(box(1.95, 3, .1, 0, 1.5, -1.25), std(0x2a1410, { r: .5 }), 0, 0, 0, g); mk(sph(.07, .6, 1.5, -1.18), gold, 0, 0, 0, g);
  const f = label('⚜ Villa Moretti · QG', '#ffd36a', 'rgba(40,20,50,.88)', 4); f.position.set(0, 4.1, -1); g.add(f);
  C.P.villa = [x, z]; C.villaRy = ry;
}
function cityPrompt(sc) {
  const C = sc.riv, p = A.pl; if (!C) return false; const F = C.saga, f = fete(), s = st();
  if (C.boatAt && near(p, C.boatAt[0], C.boatAt[1], 5.5)) { A.prompt('<b>E</b> Bateau · L’Étoile du Léman (' + Object.keys(PORTS).filter(k => k !== sc.id).map(k => PORTS[k]).join(', ') + ')', () => boatMenu(sc.id)); return true; }
  if (C.P.villa && near(p, C.P.villa[0], C.P.villa[1], 2.6)) { if (!s.done.includes('m1')) A.prompt('<b>E</b> Villa Moretti · fermée (termine « Le retour d’Elio »)', () => A.toast('Luciano te donnera les clés après « Le retour d’Elio »', true)); else A.prompt('<b>E</b> Entrer · Villa Moretti, ton QG', () => goTo('qg', { x: -9.4, z: 0, from: sc.id })); return true; }
  if (f === 'noel' && F && F.tree && near(p, F.tree[0], F.tree[1], 5)) { A.prompt('<b>E</b> Chalet · vin chaud et raclette · 5 CHF (+30 santé)', () => { if (S.money < 5) return A.toast('Pas assez d’argent', true); addMoney(-5, 'Marché de Noël'); heal(30); A.toast('🍷 Vin chaud · santé +30'); }); return true; }
  if (f === 'festival' && F && F.stageFront && near(p, F.stageFront[0], F.stageFront[1], 3.4)) { A.prompt('<b>E</b> Monter sur scène · jeu de rythme', rhythmStart); return true; }
  return false;
}
let musicVol = 0;
function citySagaTick(dt) {
  const sc = trCur(), C = sc && sc.riv; if (!C || !C.saga || C.lite) { music(0); return; }
  const F = C.saga, p = A.pl, t = performance.now() / 1000, night = ENV.hour !== undefined && (ENV.hour < 7.5 || ENV.hour > 18);
  if (F.noel.visible) {
    if (F.star) F.star.rotation.y += dt;
    if (F.beads) F.beads.material.color.setScalar(night ? 1 : .75 + Math.sin(t * 3) * .1);
    if (F.sleigh && F.tree) { const a = t * .18, R = 46; F.sleigh.position.set(F.tree[0] + Math.cos(a) * R, C.Y + 34 + Math.sin(t * .9) * 2, F.tree[1] + Math.sin(a) * R); F.sleigh.rotation.y = -a - Math.PI; F.sleigh.visible = night || Math.sin(t * .05) > -.2; }
    if (F.snow) { F.snow.position.set(p.x, p.y - 4, p.z); const a = F.snow.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * (1.2 + (i % 5) * .25); if (y < 0) y += 30; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * dt * .2); } a.needsUpdate = true; }
  }
  let vol = 0;
  if (F.fest.visible && F.stageAt) { const d = Math.hypot(p.x - F.stageAt[0], p.z - F.stageAt[1]); vol = d < 80 ? Math.min(1, (80 - d) / 50) : 0;
    if (d < 120) { for (const [i, m] of F.beams.entries()) { m.rotation.z = Math.sin(t * 1.3 + i) * .55; m.rotation.x = Math.cos(t * 1.1 + i * 2) * .35; m.material.opacity = (night ? .22 : .1) * (.6 + .4 * Math.sin(t * 6 + i)); }
      const beat = Math.abs(Math.sin(t * Math.PI * 118 / 60)); for (const c of F.crowd) { c.h.g.position.y = c.y + beat * (.12 + (c.k % 3) * .06); animate(c.h, c.k % 2 ? 'jump' : 'talk', dt, 1.6); c.h.g.rotation.z = Math.sin(t * 2 + c.k) * .06; }
      F.band.forEach((h, i) => animate(h, i === 0 ? 'talk' : 'idle', dt, 2)); } }
  music(rhythm ? 0 : vol);
}
RIV_HOOKS.build = sagaBuild; RIV_HOOKS.fete = fete; RIV_HOOKS.santa = () => makeCast('santa');

// --- musique du festival : petit séquenceur WebAudio (kick, charleston, basse, accords)
let AC = null, mGain = null, nextT = 0, stepN = 0;
function music(v) {
  musicVol += (v - musicVol) * .1; if (musicVol < .01 && !AC) return;
  try { if (!AC) { AC = window.__lzac || new (window.AudioContext || window.webkitAudioContext)(); window.__lzac = AC; mGain = AC.createGain(); mGain.gain.value = 0; mGain.connect(AC.destination); nextT = AC.currentTime + .1; }
    mGain.gain.value = musicVol * .35; if (musicVol < .02 || AC.state !== 'running') { nextT = AC.currentTime + .05; return; }
    const spb = 60 / 118 / 4, BASS = [41, 41, 48, 41, 46, 46, 44, 43], CH = [[65, 69, 72], [70, 74, 77], [68, 72, 75], [67, 70, 74]];
    while (nextT < AC.currentTime + .2) { const s = stepN % 32, bar = (stepN >> 4) % 4, f = n => 440 * Math.pow(2, (n - 69) / 12);
      const env = (o, t, a, d, g) => { const G = AC.createGain(); G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(g, t + a); G.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(G); G.connect(mGain); o.start(t); o.stop(t + d + .05); };
      if (s % 4 === 0) { const o = AC.createOscillator(); o.frequency.setValueAtTime(140, nextT); o.frequency.exponentialRampToValueAtTime(40, nextT + .15); env(o, nextT, .005, .25, .9); }
      if (s % 2 === 1) { const len = AC.sampleRate * .05 | 0, bf = AC.createBuffer(1, len, AC.sampleRate), dd = bf.getChannelData(0); for (let i = 0; i < len; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / len); const n = AC.createBufferSource(); n.buffer = bf; const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; n.connect(hp); env(hp, nextT, .001, .05, .25); n.start(nextT); }
      if (s % 2 === 0) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f(BASS[(s >> 2) % 8] - 12 + (bar === 2 ? 3 : 0)); const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; o.connect(lp); env(lp, nextT, .01, spb * 1.8, .35); o.start(nextT); o.stop(nextT + spb * 2); }
      if (s % 8 === 4) for (const n of CH[bar]) { const o = AC.createOscillator(); o.type = 'triangle'; o.frequency.value = f(n); env(o, nextT, .02, spb * 3, .08); }
      nextT += spb; stepN++; } } catch (e) { }
}

// --- jeu de rythme « Sur scène » : quatre couloirs, les notes descendent, on tape au bon moment
let rhythm = null;
function rhythmStart() {
  if (rhythm) return; const cv = document.createElement('canvas'); cv.width = 720; cv.height = 320; ui.r.innerHTML = ''; ui.r.appendChild(cv); ui.r.classList.remove('hidden');
  const notes = []; let t0 = 1.2; for (let i = 0; i < 64; i++) { t0 += [.25, .5, .5, .25, .75][i % 5] * 60 / 118 * 2; notes.push({ t: t0, l: (i * 7 + (i >> 2)) % 4, hit: 0 }); }
  rhythm = { cv, notes, t: 0, score: 0, combo: 0, best: 0, flash: [0, 0, 0, 0], msg: '', end: t0 + 1.5, last: performance.now() };
  const lane = l => { const r = rhythm; if (!r || r.t > r.end) return; r.flash[l] = .15; const n = r.notes.find(n => !n.hit && n.l === l && Math.abs(n.t - r.t) < .16); if (n) { n.hit = 1; r.combo++; r.best = Math.max(r.best, r.combo); r.score += 10 + Math.min(r.combo, 20); r.msg = Math.abs(n.t - r.t) < .06 ? 'PARFAIT' : 'BIEN'; } else { r.combo = 0; r.msg = 'RATÉ'; } };
  cv.onpointerdown = e => { const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 720; if (rhythm && rhythm.t > rhythm.end) return rhythmEnd(); lane(Math.max(0, Math.min(3, Math.floor((x - 120) / 120)))); };
  rhythm.key = e => { const k = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 }[e.code]; if (k !== undefined) { e.stopPropagation(); e.preventDefault(); lane(k); } if (e.code === 'Escape' || (e.code === 'Enter' && rhythm.t > rhythm.end)) { e.stopPropagation(); rhythmEnd(); } };
  addEventListener('keydown', rhythm.key, true);
  const loop = () => { const r = rhythm; if (!r) return; const now = performance.now(); r.t += Math.min(.05, (now - r.last) / 1000); r.last = now; music(1); drawRhythm(); requestAnimationFrame(loop); }; loop();
}
function drawRhythm() {
  const r = rhythm, x = r.cv.getContext('2d'), W = 720, H = 320, hitY = 262, cols = ['#ff3a8a', '#3aa0ff', '#ffd23a', '#5aff8a'];
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a0830'); g.addColorStop(1, '#081a30'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let l = 0; l < 4; l++) { const lx = 120 + l * 120; x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(lx + 4, 0, 112, H); if (r.flash[l] > 0) { x.fillStyle = cols[l] + '55'; x.fillRect(lx + 4, 0, 112, H); r.flash[l] -= 1 / 60; } x.strokeStyle = cols[l]; x.lineWidth = 4; x.strokeRect(lx + 14, hitY - 14, 92, 28); x.fillStyle = '#ffffffaa'; x.font = '700 14px system-ui'; x.textAlign = 'center'; x.fillText('DFJK'[l], lx + 60, H - 10); }
  for (const n of r.notes) { if (n.hit) continue; const y = hitY - (n.t - r.t) * 260; if (y < -20 || y > H + 20) continue; x.fillStyle = cols[n.l]; x.beginPath(); x.roundRect ? x.roundRect(120 + n.l * 120 + 18, y - 11, 84, 22, 8) : x.rect(120 + n.l * 120 + 18, y - 11, 84, 22); x.fill(); if (y > hitY + 30 && !n.miss) { n.miss = 1; r.combo = 0; } }
  x.textAlign = 'left'; x.fillStyle = '#ffd36a'; x.font = '800 22px system-ui'; x.fillText(r.score + ' pts', 12, 30); x.font = '600 14px system-ui'; x.fillStyle = '#fff'; x.fillText('combo ' + r.combo, 12, 52); x.fillText('Festival du Lac', 12, 74);
  x.textAlign = 'center'; if (r.msg) { x.fillStyle = r.msg === 'RATÉ' ? '#ff6a6a' : '#7aff9a'; x.font = '800 26px system-ui'; x.fillText(r.msg, W / 2, 140); }
  if (r.t < 1.2) { x.fillStyle = '#fff'; x.font = '800 30px system-ui'; x.fillText('Tape les couloirs quand les notes arrivent !', W / 2, 120); }
  if (r.t > r.end) { x.fillStyle = 'rgba(0,0,0,.7)'; x.fillRect(0, 0, W, H); x.fillStyle = '#ffd36a'; x.font = '800 34px system-ui'; x.fillText('Bravo ! ' + r.score + ' points', W / 2, 130); x.fillStyle = '#fff'; x.font = '600 18px system-ui'; x.fillText('Meilleur combo : ' + r.best + ' · cachet : ' + Math.min(900, r.score * 2) + ' CHF', W / 2, 170); x.fillText('Touche l’écran pour revenir', W / 2, 210); }
  x.fillStyle = '#ffffff22'; x.fillRect(120, H - 4, 480, 4); x.fillStyle = '#ffd36a'; x.fillRect(120, H - 4, 480 * Math.min(1, r.t / r.end), 4);
}
function rhythmEnd() { const r = rhythm; if (!r) return; rhythm = null; removeEventListener('keydown', r.key, true); ui.r.classList.add('hidden'); ui.r.innerHTML = ''; const pay = Math.min(900, r.score * 2); if (r.t > r.end && pay > 0) { addMoney(pay, 'Cachet du festival'); addStyle(Math.min(600, r.score), 'Concert au Festival du Lac'); A.toast('🎸 Cachet du concert · +' + pay + ' CHF'); } }

// ------------------------------------------------------------------ 5. la Villa Moretti : le QG à décorer
const QKEY = 'lzs-qg';
const qgSt = () => { if (!qgSt.v) { try { qgSt.v = JSON.parse(localStorage.getItem(QKEY)) || {}; } catch (e) { qgSt.v = {}; } } qgSt.v.items = qgSt.v.items || []; return qgSt.v; };
const qgSave = () => { try { localStorage.setItem(QKEY, JSON.stringify(qgSt())); } catch (e) {} };
const W0 = 11, D0 = 8; // demi-largeur, demi-profondeur du salon
// catalogue : constructeurs procéduraux (base au sol), rayon de collision et hauteur de plateau
const CAT = {
  canape: { n: 'Canapé chesterfield', p: 1200, r: 1.2, f: b => { const L = std(0x5a2a18, { r: .35 }); b.add(L, box(2.4, .45, 1, 0, .35, 0)); b.add(L, box(2.4, .7, .25, 0, .8, -.4)); for (const s of [-1, 1]) b.add(L, box(.25, .55, 1, s * 1.1, .6, 0)); for (let i = 0; i < 6; i++) b.add(std(0xd8b45a, { m: .9 }), sph(.03, -1 + i * .4, .95, -.27, 5)); } },
  fauteuil: { n: 'Fauteuil club', p: 600, r: .6, f: b => { const L = std(0x6a3a1e, { r: .4 }); b.add(L, box(.9, .45, .85, 0, .3, 0)); b.add(L, box(.9, .6, .22, 0, .75, -.32)); for (const s of [-1, 1]) b.add(L, box(.2, .5, .85, s * .42, .55, 0)); } },
  tablebasse: { n: 'Table basse en marbre', p: 500, r: .8, h: .45, f: b => { b.add(std(0xf2efe8, { r: .15 }), box(1.5, .08, .8, 0, .43, 0)); b.add(std(0xd8b45a, { m: .9, r: .25 }), box(1.3, .38, .06, 0, .2, 0)); } },
  tablehaute: { n: 'Table de salle à manger', p: 700, r: 1, h: .78, f: b => { const w = std(0x4a2a14, { r: .4 }); b.add(w, box(2, .06, 1, 0, .76, 0)); for (const [x, z] of [[-.9, -.4], [.9, -.4], [-.9, .4], [.9, .4]]) b.add(w, box(.07, .74, .07, x, .37, z)); } },
  tapis: { n: 'Tapis persan', p: 700, r: 0, f: b => { b.add(new THREE.MeshStandardMaterial({ map: ctex(256, 160, (x, W, H) => { x.fillStyle = '#7a1a1a'; x.fillRect(0, 0, W, H); x.strokeStyle = '#d8b45a'; x.lineWidth = 6; x.strokeRect(10, 10, W - 20, H - 20); x.strokeStyle = '#1a2a5a'; x.lineWidth = 4; x.strokeRect(24, 24, W - 48, H - 48); for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#d8b45a' : '#1a3a6a'; x.beginPath(); x.arc(W / 2, H / 2, 60 - i * 6, 0, 7); x.fill(); } }), roughness: .95 }), box(3, .02, 2, 0, .01, 0)); } },
  lampadaire: { n: 'Lampadaire doré', p: 350, r: .3, f: b => { const g = std(0xd8b45a, { m: .9, r: .25 }); b.add(g, cyl(.2, .25, .05, 0, .03, 0, 12)); b.add(g, cyl(.025, .025, 1.6, 0, .8, 0, 6)); b.add(basic(0xfff0c8), cyl(.18, .28, .35, 0, 1.75, 0, 12)); } },
  plante: { n: 'Palmier en pot', p: 250, r: .35, f: b => { b.add(std(0xd8d0c0, { r: .5 }), cyl(.3, .22, .5, 0, .25, 0, 12)); b.add(std(0x6a4a2a), cyl(.04, .06, 1.2, 0, 1, 0, 5)); const lf = std(0x2f7a3a, { r: .8, x: { side: THREE.DoubleSide } }); for (let k = 0; k < 7; k++) { const l = new THREE.PlaneGeometry(.3, 1); l.translate(0, .5, 0); l.rotateX(1.05); l.rotateY(k / 7 * 6.28); l.translate(0, 1.55, 0); b.add(lf, l); } } },
  chevalet: { n: 'Tableau « Le Léman »', p: 900, r: .5, f: b => { const w = std(0x5a3a1e); b.add(w, box(.06, 1.7, .06, -.35, .85, .1)); b.add(w, box(.06, 1.7, .06, .35, .85, .1)); b.add(w, box(.06, 1.6, .06, 0, .8, -.35)); b.add(new THREE.MeshStandardMaterial({ map: ctex(256, 192, (x, W, H) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f2c89a'); g.addColorStop(.5, '#8ab8d8'); g.addColorStop(1, '#2a5a7a'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#6a7a92'; x.beginPath(); x.moveTo(0, 100); x.lineTo(60, 50); x.lineTo(110, 90); x.lineTo(170, 40); x.lineTo(W, 95); x.lineTo(W, 110); x.lineTo(0, 110); x.fill(); x.fillStyle = '#fff'; x.fillRect(150, 130, 30, 8); x.fillStyle = '#d8b45a'; x.lineWidth = 10; x.strokeStyle = '#d8b45a'; x.strokeRect(0, 0, W, H); }) }), box(1.1, .82, .04, 0, 1.4, .14)); } },
  bar: { n: 'Bar à cocktails', p: 2500, r: 1.3, h: 1.1, f: b => { b.add(std(0x2a1a10, { r: .35 }), box(2.6, 1.05, .7, 0, .52, 0)); b.add(std(0xd8b45a, { m: .9, r: .2 }), box(2.7, .06, .8, 0, 1.08, 0)); const c = [0x2a6a3a, 0x8a1a1a, 0xd8c890, 0x5a2a6a, 0xc87a2a]; for (let i = 0; i < 9; i++) b.add(std(c[i % 5], { r: .15 }), cyl(.04, .045, .3, -1.1 + i * .27, 1.26, -.2, 6)); } },
  jukebox: { n: 'Juke-box', p: 1800, r: .5, f: b => { b.add(std(0x7a1a2a, { r: .3 }), box(.9, 1.3, .6, 0, .65, 0)); const t = new THREE.CylinderGeometry(.45, .45, .6, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 1.3, 0); b.add(std(0x7a1a2a, { r: .3 }), t); b.add(basic(0xffb84a), box(.7, .5, .02, 0, .95, .31)); b.add(basic(0x5ad8ff), box(.8, .05, .02, 0, .6, .31)); } },
  billard: { n: 'Billard', p: 3000, r: 1.5, h: .85, f: b => { b.add(std(0x3a1a0a, { r: .4 }), box(2.6, .2, 1.5, 0, .75, 0)); b.add(std(0x1a6a3a, { r: .9 }), box(2.3, .02, 1.2, 0, .86, 0)); for (const [x, z] of [[-1.1, -.6], [1.1, -.6], [-1.1, .6], [1.1, .6]]) b.add(std(0x3a1a0a), box(.15, .65, .15, x, .33, z)); const bc = [0xffffff, 0xffd23a, 0xc8102e, 0x1a3a9a, 0x111111]; bc.forEach((c, i) => b.add(std(c, { r: .2 }), sph(.03, -.3 + i * .15, .9, (i % 2) * .1, 8))); } },
  aquarium: { n: 'Aquarium du lac', p: 2200, r: .9, f: b => { b.add(std(0x1a1a1a), box(1.6, .7, .6, 0, .35, 0)); b.add(std(0x4ab8d8, { r: .05, x: { transparent: true, opacity: .45 } }), box(1.6, .8, .6, 0, 1.1, 0)); for (let i = 0; i < 5; i++) b.add(std([0xff8a2a, 0xffd23a, 0xd8d8e0][i % 3], { r: .3 }), sph(.05, -.5 + i * .25, .95 + (i % 3) * .15, (i % 2 ? .1 : -.1), 6)); } },
  lion: { n: 'Lion doré', p: 1500, r: .6, f: b => { const g = std(0xd8b45a, { m: .9, r: .25 }); b.add(std(0x3a3a3e), box(1, .5, .6, 0, .25, 0)); b.add(g, box(.8, .4, .35, 0, .7, 0)); b.add(g, sph(.25, .35, .95, 0)); b.add(g, sph(.18, .55, .92, 0)); b.add(g, box(.1, .35, .1, -.3, .55, .12)); } },
  coffre: { n: 'Coffre-fort', p: 1000, r: .5, f: b => { b.add(std(0x3a3e46, { m: .7, r: .35 }), box(.8, 1, .7, 0, .5, 0)); b.add(std(0xd8b45a, { m: .9 }), cyl(.12, .12, .05, 0, .6, .36, 16).rotateX(Math.PI / 2).translate(0, 0, 0)); } },
  piano: { n: 'Piano à queue', p: 4000, r: 1.3, f: b => { const k = std(0x0c0c0e, { r: .15, m: .2 }); b.add(k, box(1.5, .35, 1.9, 0, .85, 0)); b.add(k, cyl(.75, .75, .35, .1, .85, .6, 20)); for (const [x, z] of [[-.6, -.8], [.6, -.8], [0, 1.1]]) b.add(k, box(.1, .7, .1, x, .35, z)); b.add(std(0xf6f6f0), box(1.3, .05, .2, 0, .95, -1)); b.add(k, box(.6, .05, .3, 0, .5, -1.45)); } },
  sapin: { n: 'Sapin de Noël', p: 300, r: .7, f: b => { b.add(std(0x8a1a1a), cyl(.3, .3, .3, 0, .15, 0, 10)); [[.8, 1, .8], [.6, .9, 1.4], [.4, .7, 1.9]].forEach(([r, h, y]) => b.add(std(0x1f5a2e, { r: .9 }), new THREE.ConeGeometry(r, h, 10).translate(0, y, 0))); b.add(basic(0xffe070), new THREE.OctahedronGeometry(.14).translate(0, 2.4, 0)); for (let i = 0; i < 16; i++) { const a = i * 1.3, y = .7 + i * .09, r = .75 - i * .04; b.add(basic([0xff3a3a, 0xffd23a, 0x3aa0ff][i % 3]), sph(.05, Math.cos(a) * r, y, Math.sin(a) * r, 5)); } } },
};
// trophées des boss (posés sur l'étagère, débloqués par les quêtes)
const TROPHY = [
  ['m2', "Éventail de Luna Chen", b => { const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, .3, Math.PI * .15, Math.PI * .85, false); s.lineTo(0, 0); b.add(std(0x5a2478, { r: .4, x: { side: THREE.DoubleSide } }), new THREE.ShapeGeometry(s, 8)); b.add(std(0xd8b45a, { m: .9 }), cyl(.015, .015, .12, 0, .05, 0, 5)); }],
  ['m4', 'Gants de Cédric Dumont', b => { for (const s of [-1, 1]) { b.add(std(0x111111, { r: .4 }), box(.1, .04, .22, s * .07, .02, 0)); b.add(std(0x111111), box(.12, .05, .06, s * .07, .03, .12)); } }],
  ['m5', "Ancre d'Anna Vogel", b => { const m = std(0x4a5058, { m: .8, r: .35 }); b.add(m, box(.03, .3, .03, 0, .15, 0)); b.add(m, new THREE.TorusGeometry(.12, .02, 5, 12, Math.PI).rotateZ(Math.PI).translate(0, .1, 0)); b.add(m, new THREE.TorusGeometry(.05, .015, 5, 10).translate(0, .32, 0)); }],
  ['ms3', 'Poings américains de Max', b => { for (let i = 0; i < 4; i++) b.add(std(0xc8a04a, { m: .9, r: .2 }), new THREE.TorusGeometry(.035, .012, 5, 10).rotateX(Math.PI / 2).translate(-.11 + i * .074, .04, 0)); }],
  ['v3', 'Serpette du Vigneron', b => { b.add(std(0x6a4a2a), cyl(.02, .02, .16, 0, .08, 0, 5)); b.add(std(0xb8b8c0, { m: .9 }), new THREE.TorusGeometry(.08, .012, 4, 10, Math.PI * 1.2).translate(.05, .2, 0)); }],
  ['v5', 'Casquette du Capitaine', b => { b.add(std(0x1a2a4a), cyl(.12, .13, .1, 0, .05, 0, 12)); b.add(std(0x111111), box(.16, .015, .1, 0, .01, .12)); b.add(std(0xd8b45a, { m: .9 }), box(.06, .03, .01, 0, .07, .13)); }],
  ['w3', 'Masque du Comte Noir', b => { b.add(std(0xe8e8ec, { m: .6, r: .25 }), new THREE.SphereGeometry(.14, 12, 8, -Math.PI / 2, Math.PI, .3, 1.6).translate(0, .15, 0)); b.add(std(0x8a0a14), box(.3, .02, .02, 0, .2, .02)); }],
  ['mn1', 'Boule à neige du Père Noël', b => { b.add(std(0x6a3a1e), cyl(.08, .09, .05, 0, .025, 0, 12)); b.add(std(0xcfe8ff, { r: .05, x: { transparent: true, opacity: .5 } }), sph(.09, 0, .12, 0, 14)); b.add(std(0x1f5a2e), new THREE.ConeGeometry(.04, .08, 8).translate(0, .11, 0)); }],
];
let ATELIER = [];
function atelierGeo(p) { const k = p.k || {}, tp = k.taper ?? 1; switch (p.t) { case 'box': return new THREE.BoxGeometry(1, 1, 1); case 'cyl': return new THREE.CylinderGeometry(.5 * tp / Math.max(1, tp), .5 / Math.max(1, tp), 1, k.seg || 24); case 'sph': return new THREE.SphereGeometry(.5, 24, 16); case 'cone': return new THREE.ConeGeometry(.5, 1, k.seg || 24); case 'tor': return new THREE.TorusGeometry(.5, .5 * (k.tube ?? .25), 12, 32); case 'anse': return new THREE.TorusGeometry(.5, .5 * (k.tube ?? .25), 10, 24, Math.PI); case 'cap': return new THREE.CapsuleGeometry(.25, .5, 6, 12); case 'plan': return new THREE.BoxGeometry(1, .02, 1); } return new THREE.BoxGeometry(1, 1, 1); }
const AMAT = { mat: [.9, 0], satin: [.5, 0], brillant: [.15, 0], metal: [.3, 1], verre: [.05, 0], lum: [.6, 0] };
function atelierObj(o) { const g = new THREE.Group(); for (const p of o.parts || []) { const M = AMAT[p.m] || AMAT.satin, c = new THREE.Color(p.c || '#cccccc'); const mat = p.m === 'verre' ? new THREE.MeshStandardMaterial({ color: c, roughness: .05, transparent: true, opacity: .55 }) : new THREE.MeshStandardMaterial({ color: c, roughness: M[0], metalness: M[1], emissive: p.m === 'lum' ? c : 0x000000, emissiveIntensity: p.m === 'lum' ? 1.2 : 0 });
    const m = new THREE.Mesh(atelierGeo(p), mat); m.position.fromArray(p.p || [0, 0, 0]); m.rotation.set(...(p.r || [0, 0, 0]).map(d => d * Math.PI / 180)); m.scale.fromArray(p.s || [1, 1, 1]); m.castShadow = true; g.add(m); } return g; }
function itemDef(k) { if (k.startsWith('at:')) { const o = ATELIER[+k.slice(3)]; return o ? { n: '🛠 ' + o.nom, p: 0, r: 0, small: o.lieu === 'tables' || o.lieu === 'bars', at: o } : null; } return CAT[k]; }
function makeItem(k) { const d = itemDef(k); if (!d) return null; let g; if (d.at) g = atelierObj(d.at); else { g = new THREE.Group(); const b = bucket(); d.f(b); b.flush(g); } g.userData.k = k; return g; }
const QG = { sc: null, items: [], carry: null, npcs: [] };
function buildQG(sc) {
  const Y = sc.Y, g = new THREE.Group(); g.name = 'villa-moretti'; scene.add(g);
  backdrop(g, Y - 70, true, 5);
  const ft = woodTex(); ft.repeat.set(6, 4); const b = bucket();
  mk(new THREE.PlaneGeometry(W0 * 2, D0 * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ft, roughness: .55 }), 0, Y, 0, g, false);
  const wall = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (x, W, H) => { x.fillStyle = '#efe6d2'; x.fillRect(0, 0, W, H); x.fillStyle = '#e2d6bc'; for (let i = 0; i < W; i += 32) x.fillRect(i, 0, 2, H * .7); x.fillStyle = '#5a2a3a'; x.fillRect(0, H * .72, W, H * .28); x.fillStyle = '#d8b45a'; x.fillRect(0, H * .72, W, 4); }, 4, 1), roughness: .8 });
  const H0 = 4.6, Wm = (w, d, x, z, ry = 0) => { const m = mk(new THREE.PlaneGeometry(w, H0), wall, x, Y + H0 / 2, z, g, false); m.rotation.y = ry; return m; };
  Wm(W0 * 2, 0, 0, -D0, 0); Wm(D0 * 2, 0, -W0, 0, Math.PI / 2); Wm(D0 * 2, 0, W0, 0, -Math.PI / 2);
  // baie vitrée sur le lac (sud)
  b.add(std(0x5a2a3a), box(W0 * 2, .9, .3, 0, Y + .45, D0)); for (let x = -W0; x <= W0 + .01; x += 2.75) b.add(std(0xf2efe6), box(.14, H0 - .9, .2, x, Y + .9 + (H0 - .9) / 2, D0)); b.add(std(0xf2efe6), box(W0 * 2, .2, .25, 0, Y + H0 - .1, D0)); b.add(std(0xf2efe6), box(W0 * 2, .1, .2, 0, Y + 2.9, D0));
  mk(new THREE.PlaneGeometry(W0 * 2, H0 - .9), new THREE.MeshStandardMaterial({ color: 0xbfe0ff, transparent: true, opacity: .12, roughness: .05, depthWrite: false }), 0, Y + .9 + (H0 - .9) / 2, D0 - .02, g, false).rotation.y = Math.PI;
  mk(new THREE.PlaneGeometry(W0 * 2, D0 * 2).rotateX(Math.PI / 2), std(0xf6f0e2, { r: .9 }), 0, Y + H0, 0, g, false);
  b.add(std(0xd8b45a, { m: .8, r: .3 }), box(W0 * 2, .12, .12, 0, Y + H0 - .06, -D0 + .06));
  // cheminée, bannière ⚜, lustre, porte, étagère des trophées, bureau, pupitre de déco, tableau des choix
  b.add(std(0xe8e2d6, { r: .3 }), box(3, 1.6, .8, -2, Y + .8, -D0 + .4)); b.add(std(0x1a1210), box(1.8, 1, .1, -2, Y + .6, -D0 + .82)); b.add(std(0xe8e2d6, { r: .3 }), box(3.4, .12, 1, -2, Y + 1.66, -D0 + .45));
  const fire = mk(new THREE.PlaneGeometry(1.5, .7), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: .9, toneMapped: false }), -2, Y + .45, -D0 + .86, g, false); QG.fire = fire;
  mk(new THREE.PlaneGeometry(2.2, 3), new THREE.MeshStandardMaterial({ map: ctex(220, 300, (x, W, H) => { x.fillStyle = '#4a1a5a'; x.fillRect(0, 0, W, H); x.strokeStyle = '#d8b45a'; x.lineWidth = 8; x.strokeRect(8, 8, W - 16, H - 16); x.fillStyle = '#d8b45a'; x.font = '150px serif'; x.textAlign = 'center'; x.fillText('⚜', W / 2, 190); x.font = 'bold 24px Georgia'; x.fillText('MORETTI', W / 2, 260); }), side: THREE.DoubleSide }), -2, Y + 3.1, -D0 + .03, g, false);
  b.add(std(0xd8b45a, { m: .9, r: .25 }), cyl(.04, .04, .6, 0, Y + H0 - .3, 0, 5)); b.add(std(0xd8b45a, { m: .9, r: .25 }), new THREE.TorusGeometry(.6, .04, 6, 20).rotateX(Math.PI / 2).translate(0, Y + H0 - .65, 0)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; b.add(basic(0xfff2c8), sph(.08, Math.cos(a) * .6, Y + H0 - .52, Math.sin(a) * .6, 6)); }
  b.add(std(0x3a1a0e, { r: .5 }), box(.2, 2.6, 1.6, -W0 + .08, Y + 1.3, 0)); b.add(std(0xd8b45a, { m: .9 }), sph(.06, -W0 + .22, Y + 1.25, .55, 6));
  const ex = label('Sortie · Montreux', '#ffd36a', 'rgba(20,10,20,.85)', 2.4); ex.position.set(-W0 + .4, Y + 3, 0); g.add(ex);
  for (const y of [1, 1.7, 2.4]) b.add(std(0x3a1a0e, { r: .5 }), box(.4, .06, 6, W0 - .2, Y + y, 0));
  b.add(std(0x3a1a0e, { r: .45 }), box(1.8, .08, .9, 7, Y + .78, -6.6)); for (const [x, z] of [[6.2, -6.95], [7.8, -6.95], [6.2, -6.25], [7.8, -6.25]]) b.add(std(0x3a1a0e), box(.08, .76, .08, x, Y + .38, z)); b.add(std(0x6a3a1e, { r: .4 }), box(.7, .9, .7, 7, Y + .45, -5.6));
  b.add(std(0x3a1a0e), box(.5, 1.1, .4, -9.6, Y + .55, 5.6)); b.add(std(0x3a1a0e), box(.7, .06, .55, -9.6, Y + 1.12, 5.5)); const dl = label('Décorer le QG', '#ffd36a', 'rgba(20,10,20,.85)', 2.2); dl.position.set(-9.6, Y + 1.9, 5.6); g.add(dl);
  b.add(std(0xd8b45a, { m: .9, r: .3 }), box(1.5, 1.1, .06, 4, Y + 2.6, -D0 + .04));
  mk(new THREE.PlaneGeometry(1.3, .9), new THREE.MeshBasicMaterial({ map: ctex(260, 180, (x, W, H) => { x.fillStyle = '#2a2016'; x.fillRect(0, 0, W, H); x.fillStyle = '#e8d8b0'; x.font = 'bold 22px Georgia'; x.textAlign = 'center'; x.fillText('Les choix', W / 2, 60); x.fillText("d'Elio", W / 2, 90); x.font = '60px serif'; x.fillText('⚜', W / 2, 160); }) }), 4, Y + 2.6, -D0 + .08, g, false);
  b.flush(g);
  const pl = new THREE.PointLight(0xffe2b0, 3, 30, 1.2); pl.position.set(0, Y + 3.8, 0); g.add(pl); const pl2 = new THREE.PointLight(0xffb070, 1.4, 9, 1.5); pl2.position.set(-2, Y + 1, -D0 + 1.6); g.add(pl2); g.add(new THREE.HemisphereLight(0xfff4e0, 0x6a5040, 1.1));
  QG.trophyG = new THREE.Group(); g.add(QG.trophyG); QG.itemG = new THREE.Group(); g.add(QG.itemG);
  const solids = [{ x: 0, z: -D0 - .2, hw: W0, hd: .35 }, { x: 0, z: D0 + .2, hw: W0, hd: .35 }, { x: -W0 - .2, z: 0, hw: .35, hd: D0 }, { x: W0 + .2, z: 0, hw: .35, hd: D0 }, { x: -2, z: -D0 + .4, hw: 1.7, hd: .55 }, { x: 7, z: -6.5, hw: 1, hd: .6 }, { x: W0 - .2, z: 0, hw: .3, hd: 3 }, { x: -9.6, z: 5.6, hw: .35, hd: .3 }].map(s => ({ ...s, y0: Y, top: Y + 6, fixed: true }));
  const inRoom = (x, z) => Math.abs(x) < W0 - .25 && Math.abs(z) < D0 - .25;
  g.visible = false; QG.sc = sc;
  Object.assign(sc, { g, solids, spawn: { x: -9.4, z: 0 }, door: { x: -9.4, z: 0 }, floor: (x, z) => inRoom(x, z) ? Y : null, hAt: (x, z) => inRoom(x, z) ? 1 : null, piers: [] });
  sc.onEnter = qgEnter; sc.onLeave = qgLeave; sc.onTick = qgTick;
  return sc;
}
function qgRebuild() {
  const sc = QG.sc, Y = sc.Y; QG.itemG.clear(); QG.items = []; sc.solids.splice(0, sc.solids.length, ...sc.solids.filter(s => s.fixed));
  for (const it of qgSt().items) { const d = itemDef(it.k); if (!d) continue; const m = makeItem(it.k); m.position.set(it.x, Y + (it.y || 0), it.z); m.rotation.y = it.r || 0; QG.itemG.add(m); QG.items.push({ ...it, m, d }); if (d.r > .2) sc.solids.push({ x: it.x, z: it.z, r: d.r * .8, y0: Y, top: Y + 3 }); }
  // trophées
  QG.trophyG.clear(); const done = st().done; let i = 0; for (const [q, n, f] of TROPHY) { if (!done.includes(q)) continue; const g = new THREE.Group(), b = bucket(); f(b); b.flush(g); g.position.set(W0 - .25, Y + [1.03, 1.73, 2.43][i % 3], -2.2 + (i / 3 | 0) * 1.6); g.rotation.y = -Math.PI / 2; QG.trophyG.add(g); i++; }
  QG.trophies = i;
}
function qgEnter(at) {
  QG.from = at && at.from || 'montreux'; qgRebuild();
  for (const n of QG.npcs) QG.sc.g.remove(n.hm.g); QG.npcs = []; const s = st(), Y = QG.sc.Y;
  const add = (id, x, z, ry, pose = 'idle') => { const hm = makeCast(id); hm.g.position.set(x, Y, z); hm.g.rotation.y = ry; QG.sc.g.add(hm.g); QG.npcs.push({ id, hm, x, z, pose }); QG.sc.solids.push({ x, z, r: .45, y0: Y, top: Y + 2 }); };
  add('luciano', -4.2, -6.3, .4);
  if (s.done.includes('m2')) add('jurg', 7.6, -4.8, -2.2);
  if (s.done.includes('g1')) add('bujar', 8.5, 4, -2.4, 'talk');
  if (s.done.includes('m2') && spared('luna')) add('luna', -6.5, 3.6, 2.2);
  if (s.done.includes('m4') && spared('cedric')) add('cedric', -7.6, -3.6, 1.2);
  if (s.done.includes('m5') && spared('anna')) add('anna', 3.5, 5.6, 3.6, 'talk');
  if (A.setObjective) A.setObjective('Villa Moretti · décore ton QG (pupitre près de la porte), parle à Luciano', 'QG');
  const first = !qgSt().seen; if (first) { qgSt().seen = 1; qgSave(); hsay([{ who: 'Luciano Bianchi', col: CAST.luciano.col, txt: "Bienvenue à la Villa Moretti, Elio. La maison de ton père. Elle est à toi : meuble-la comme tu veux." }, { who: 'Luciano Bianchi', col: CAST.luciano.col, txt: "Le pupitre près de la porte sert à commander des meubles. Tes trophées iront sur l'étagère, et les objets de ton Atelier sont aussi au catalogue." }]); }
}
function qgLeave() { dropCarry(true); ui.bar.classList.add('hidden'); }
function qgTick(dt) {
  const sc = QG.sc, p = A.pl, t = performance.now() / 1000;
  QG.fire.material.opacity = .75 + Math.sin(t * 13) * .1 + Math.sin(t * 7.3) * .08; QG.fire.scale.y = 1 + Math.sin(t * 9) * .08;
  for (const n of QG.npcs) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < 4) n.hm.g.rotation.y = Math.atan2(p.x - n.x, p.z - n.z); animate(n.hm, d < 3 ? 'talk' : n.pose, dt); }
  for (const it of QG.items) if (it.k === 'jukebox' && QG.juke) it.m.rotation.z = Math.sin(t * 8) * .01;
  if (QG.carry) { const c = QG.carry, ry = p.hm ? p.hm.g.rotation.y : 0, d = c.d.r ? c.d.r + .9 : 1.1;
    let x = Math.round((p.x + Math.sin(ry) * d) * 4) / 4, z = Math.round((p.z + Math.cos(ry) * d) * 4) / 4; x = Math.max(-W0 + .4, Math.min(W0 - .4, x)); z = Math.max(-D0 + .4, Math.min(D0 - .4, z));
    let y = 0; if (c.d.small) for (const it of QG.items) if (it.d.h && Math.hypot(it.x - x, it.z - z) < (it.d.r || .8) + .2) y = Math.max(y, it.d.h);
    c.x = x; c.z = z; c.y = y; c.m.position.set(x, sc.Y + y + .02 + Math.sin(t * 5) * .02, z); c.m.rotation.y = c.r;
    if (!A.busyUI() && !menuOpen()) A.prompt('<b>E</b> Poser ici · ' + c.d.n, () => dropCarry(false));
    return true; }
  if (A.busyUI() || menuOpen()) return true;
  if (p.x < -W0 + 2.2 && Math.abs(p.z) < 1.4) { A.prompt('<b>E</b> Sortir · quai de Montreux', qgExit); return true; }
  if (near(p, -9.6, 5.2, 1.6)) { A.prompt('<b>E</b> Décorer le QG · catalogue', decoMenu); return true; }
  if (near(p, 4, -7, 1.6)) { A.prompt('<b>E</b> Tableau · les choix d’Elio', choicesBoard); return true; }
  for (const n of QG.npcs) if (near(p, n.x, n.z, 1.8)) { A.prompt('<b>E</b> Parler à ' + CAST[n.id].name, () => npcTalk(n.id)); return true; }
  const it = QG.items.find(it => near(p, it.x, it.z, Math.max(1.2, it.d.r + .5)));
  if (it) { if (it.k === 'jukebox') { A.prompt('<b>E</b> Juke-box · ' + (QG.juke ? 'arrêter' : 'mettre un disque') + ' · (approche-toi encore pour déplacer)', () => { QG.juke = !QG.juke; }); if (!near(p, it.x, it.z, .9)) return true; }
    if (it.k === 'bar' && near(p, it.x, it.z, it.d.r + .5) && !near(p, it.x, it.z, 1)) { A.prompt('<b>E</b> Bar · un cocktail de la maison (+40 santé)', () => { heal(40); A.toast('🍸 Santé +40'); }); return true; }
    A.prompt('<b>E</b> Déplacer · ' + it.d.n, () => pickUp(it)); return true; }
  music(QG.juke ? .7 : 0);
  return true;
}
function qgExit() { dropCarry(true); QG.juke = false; music(0); const to = QG.from === 'villeneuve' ? 'villeneuve' : 'montreux'; goTo(to).then(sc => { const C = sc && sc.riv, q = C && C.P.villa; if (q) { const p = A.pl, ry = C.villaRy || 0; p.x = q[0] + Math.sin(ry) * 1.6; p.z = q[1] + Math.cos(ry) * 1.6; p.y = (sc.floor(p.x, p.z) ?? sc.Y) + .3; p.vy = 0; } }); }
function decoMenu() {
  const s = qgSt(), keys = [...Object.keys(CAT).filter(k => k !== 'sapin' || fete() === 'noel' || st().done.includes('mn1')), ...ATELIER.map((_, i) => 'at:' + i)];
  const btn = k => { const d = itemDef(k), n = s.items.filter(i => i.k === k).length, free = k === 'sapin' && st().done.includes('mn1') && !s.giftSapin; return `<button type="button" data-k="${k}" ${!free && d.p > S.money ? 'disabled' : ''}><b>${d.n}</b><span>${free ? 'cadeau du Père Noël' : d.p ? d.p + ' CHF' : 'ta création'}${n ? ' · ' + n + ' posé' + (n > 1 ? 's' : '') : ''}</span></button>`; };
  menu(`<div class="sg-h">⚜ Décorer la Villa Moretti<button type="button" class="sg-x">Fermer</button></div><div class="sg-t">Choisis un objet, il apparaît devant toi : marche pour le placer, <b>E</b> pour le poser, ↻ pour le tourner. Approche-toi d’un objet posé pour le déplacer ou le vendre (moitié du prix).</div><div class="sg-g">${keys.map(btn).join('')}</div><div class="sg-f">${QG.trophies || 0} trophée(s) sur l’étagère · ${ATELIER.length} objet(s) de ton Atelier 3D</div>`,
    m => m.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k, d = itemDef(k), free = k === 'sapin' && st().done.includes('mn1') && !s.giftSapin; if (!free && d.p > S.money) return; if (free) { s.giftSapin = 1; qgSave(); } else if (d.p) addMoney(-d.p, 'Déco : ' + d.n); closeMenu(); startCarry({ k, x: 0, z: 0, r: 0, y: 0, paid: free ? 0 : d.p }); }));
}
function startCarry(it) { const d = itemDef(it.k), m = makeItem(it.k); QG.sc.g.add(m); QG.carry = { ...it, d, m }; ui.bar.innerHTML = `<b>${d.n}</b><button type="button" data-a="rot">↻ Tourner</button><button type="button" data-a="sell">${it.paid ? 'Vendre ' + Math.round(it.paid / 2) + ' CHF' : 'Ranger'}</button>`; ui.bar.classList.remove('hidden');
  ui.bar.querySelector('[data-a=rot]').onclick = () => { if (QG.carry) QG.carry.r = (QG.carry.r + Math.PI / 4) % (Math.PI * 2); };
  ui.bar.querySelector('[data-a=sell]').onclick = () => { const c = QG.carry; if (!c) return; if (c.paid) addMoney(Math.round(c.paid / 2), 'Vente : ' + c.d.n); QG.sc.g.remove(c.m); QG.carry = null; ui.bar.classList.add('hidden'); A.toast(c.paid ? 'Vendu' : 'Rangé'); }; }
function pickUp(it) { const s = qgSt(), i = s.items.findIndex(q => q.x === it.x && q.z === it.z && q.k === it.k); if (i >= 0) s.items.splice(i, 1); qgSave(); qgRebuild(); startCarry({ k: it.k, x: it.x, z: it.z, r: it.r || 0, y: it.y || 0, paid: it.paid ?? (it.d.p || 0) }); }
function dropCarry(cancel) { const c = QG.carry; if (!c) return; QG.sc.g.remove(c.m); QG.carry = null; ui.bar.classList.add('hidden'); qgSt().items.push({ k: c.k, x: c.x, z: c.z, r: c.r, y: c.y, paid: c.paid }); qgSave(); if (QG.sc.g.visible) qgRebuild(); if (!cancel) A.toast('✔ ' + c.d.n + ' posé'); }
// Luciano rattrape les choix manqués (quêtes finies avant la v33), et chacun a un mot selon la fin
function npcTalk(id) {
  const s = st(), c = s.choix || {}, col = CAST[id].col, who = CAST[id].name;
  if (id === 'luciano') { for (const [q, key] of [['m2', 'luna'], ['m4', 'cedric'], ['m5', 'anna']]) if (s.done.includes(q) && !c[key]) { const qq = rivQ.montreux.find(x => x.id === q), stp = qq && qq.steps.find(x => x.t === 'choice'); if (!stp) continue;
        hsay([{ who, col, txt: "Une chose, Elio. Je n'ai jamais su ce que tu avais décidé… " + stp.q, choices: stp.opts.map(o => ({ txt: o.txt, fn: () => { s.choix = s.choix || {}; s.choix[key] = o.v; rivSave(); A.toast('Choix noté : ' + o.txt); qgEnter({ from: QG.from }); } })) }]); return; }
    const L = { paix: "Le lac est calme, Elio. Ton père serait fier de toi.", don: "La chevalière te va bien. Porte-la avec honneur.", fer: "Je suis revenu prendre mes affaires. Ne t'inquiète pas, je ne reste pas." }[s.fin];
    return hsay([{ who, col, txt: L || (s.done.includes('g1') ? "Le Comte Noir a réuni toute la Coalition contre nous. Ne lâche rien." : s.done.includes('m5') ? "Montreux est à nous. Va voir Bujar à Villeneuve : on m'a parlé d'un certain Comte Noir…" : "Reprends Montreux, quartier par quartier. Jürg t'aidera.") }]); }
  const T = { jurg: "Les Artisans ont reconstruit trois étals du marché. Passe nous voir.", bujar: "Villeneuve dort tranquille grâce à toi. Le réseau te salue.", luna: "Tu m'as laissé la vie, Moretti. La Triade s'en souvient.", cedric: "J'ai mis de l'ordre dans tes comptes. Tu es plus riche que tu ne le crois.", anna: "Mes bateaux sont à toi. Il suffit de demander." };
  hsay([{ who, col, txt: T[id] || '…' }]);
}
function choicesBoard() {
  const s = st(), c = s.choix || {}, nm = { grace: 'épargnée', police: 'livrée à la police', recrue: 'recruté', exil: 'exilé', alliance: 'alliée', lac: 'flotte coulée', justice: 'livré à la justice' };
  const lines = [['Luna Chen', c.luna], ['Cédric Dumont', c.cedric], ['Anna Vogel', c.anna], ['Le Comte Noir', c.final === 'lac' ? 'laissé au lac' : c.final ? nm[c.final] : null]].map(([n, v]) => `<li>${n} : <b>${v ? (nm[v] || v) : 'pas encore décidé'}</b></li>`).join('');
  const F = s.fin ? ENDINGS[s.fin].title : null;
  menu(`<div class="sg-h">⚜ Les choix d’Elio<button type="button" class="sg-x">Fermer</button></div><ul style="margin:0 0 8px;padding-left:18px;font-size:13px;line-height:1.5">${lines}</ul><div class="sg-t">${F ? 'Fin obtenue : <b>' + F + '</b>. ' : ''}Épargner Luna, Cédric ou Anna leur fait rejoindre la guerre à tes côtés et change la fin. Il existe trois fins.</div><div class="sg-l">${s.fin ? '<button type="button" data-a="fin"><b>Revoir la fin</b><span>' + F + '</span></button>' : ''}${s.done.includes('g1') ? '<button type="button" data-a="re"><b>Rejouer la guerre</b><span>refaire les choix et la bataille</span></button>' : ''}</div>`,
    m => { const f = m.querySelector('[data-a=fin]'); if (f) f.onclick = () => { closeMenu(); showEnding(s.fin); }; const r = m.querySelector('[data-a=re]'); if (r) r.onclick = () => { closeMenu(); s.done = s.done.filter(q => !['g1', 'g2', 'g3', 'w3'].includes(q)); s.choix = {}; delete s.fin; rivSave(); A.toast('⚔ La guerre recommence : parle à Luciano pour refaire tes choix, puis va voir Bujar à Villeneuve.'); qgEnter({ from: QG.from }); }; });
}

// ------------------------------------------------------------------ 2. les trois fins
const ENDINGS = {
  paix: { title: 'La Paix du Léman', sub: 'FIN 1 SUR 3 · LE PROTECTEUR', bg: 'radial-gradient(ellipse at 50% 30%,#3a5a8a 0%,#14243a 60%,#080c14 100%)' },
  don: { title: 'Le Fils du Don', sub: 'FIN 2 SUR 3 · LA FAMILLE', bg: 'radial-gradient(ellipse at 50% 30%,#5a3a1a 0%,#2a1a10 60%,#0c0806 100%)' },
  fer: { title: 'Le Roi de Fer', sub: 'FIN 3 SUR 3 · LA PEUR', bg: 'radial-gradient(ellipse at 50% 30%,#5a1418 0%,#200a0c 60%,#060304 100%)' },
};
function endingOf() { const c = st().choix || {}, n = ['luna', 'cedric', 'anna'].filter(spared).length; return n >= 2 && c.final === 'justice' ? 'paix' : n <= 1 && c.final === 'lac' ? 'fer' : 'don'; }
function showEnding(key, cb) {
  const E = ENDINGS[key], c = st().choix || {}, sp = ['luna', 'cedric', 'anna'].filter(spared).map(i => CAST[i].name.split(' ')[0]);
  const P = key === 'paix' ? ["Le Comte Noir descend du vapeur à Ouchy, menottes aux poignets. Pour la première fois depuis vingt ans, personne ne tire sur les quais.", (sp.length ? sp.join(', ').replace(/, ([^,]*)$/, ' et $1') + ' signent' : 'Les gangs signent') + " la trêve dans le salon de la Villa Moretti. Chacun garde son quartier, plus personne ne rackette les marchés.", "Luciano pose la chevalière de ton père sur la table. « Tu n’es pas devenu un parrain, Elio. Tu es devenu un protecteur. »"]
    : key === 'fer' ? ["Le Comte Noir disparaît dans les eaux noires du Léman, comme ton père avant lui. Personne ne le cherchera.", "Tu as écrasé tous ceux qui se sont dressés devant toi. De Villeneuve à Lausanne, la Riviera t’obéit… par peur.", "Luciano ne te regarde plus dans les yeux. « Ton père combattait des hommes comme toi. » Il prend le dernier train pour Lausanne."]
    : [c.final === 'lac' ? 'Le Comte Noir ne remontera jamais du lac. Justice est faite, à la manière des Moretti.' : 'Le Comte Noir est livré à la police d’Ouchy. Il parlera, et le Cartel du Léman tombera avec lui.', 'La Famille Moretti renaît. ' + (sp.length ? sp.join(' et ') + (sp.length > 1 ? ' te doivent' : ' te doit') + ' la vie ; les autres ont appris à te craindre.' : 'Certains t’aiment, d’autres te craignent.') + ' C’est peut-être ça, être un Don.', "Luciano te passe la chevalière de ton père : « À toi de la porter, maintenant. »"];
  const nm = { grace: 'épargnée', police: 'livrée à la police', recrue: 'recruté', exil: 'exilé', alliance: 'alliée', lac: 'flotte coulée' };
  ui.end.style.background = E.bg; ui.end.innerHTML = `<div class="se-c"><h2>${E.sub}</h2><h1>${E.title}</h1>${P.map(t => '<p>' + t + '</p>').join('')}<ul><li>Luna Chen : ${nm[c.luna] || '—'}</li><li>Cédric Dumont : ${nm[c.cedric] || '—'}</li><li>Anna Vogel : ${nm[c.anna] || '—'}</li><li>Le Comte Noir : ${c.final === 'lac' ? 'laissé au lac' : c.final === 'justice' ? 'livré à la justice' : '—'}</li></ul><p style="font-size:12px;opacity:.8">Rejoue la guerre depuis le tableau de la Villa Moretti pour découvrir les autres fins.</p><button type="button">Continuer</button></div>`;
  ui.end.classList.remove('hidden'); ui.end.querySelector('button').onclick = () => { ui.end.classList.add('hidden'); cb && cb(); };
}
RIV_HOOKS.ending = (C, cb) => { const k = endingOf(), s = st(); s.fin = k; rivSave(); setTimeout(() => showEnding(k, cb), 600); };
RIV_HOOKS.board = () => goTo('vapeur', { x: 13, z: 0, mode: 'war' });
RIV_HOOKS.onDone = q => { if (q.id === 'm1') setTimeout(() => A.toast('🔑 Luciano te donne les clés de la Villa Moretti (porte dorée près du marché)'), 1500); if (q.id === 'm5' || q.id === 'v5') { const s = st(); if (s.done.includes('m5') && s.done.includes('v5') && !s.done.includes('g1')) setTimeout(() => hsay([{ who: 'Bujar Krasniqi', col: CAST.bujar.col, txt: "Elio, c'est Bujar. Les gangs de toute la Riviera se réunissent. Viens vite au port de Villeneuve." }]), 2500); } };

// ------------------------------------------------------------------ API
export function initSaga(api) {
  A = api; css(); ui = { m: overlay('saga-m'), end: overlay('saga-end'), r: overlay('saga-r'), bar: overlay('qg-bar') };
  addEventListener('keydown', e => { if (menuOpen()) { e.stopPropagation(); if (e.code === 'Escape') closeMenu(); } }, true);
  registerScene('ouchy', { name: 'Lausanne-Ouchy', Y: 2800, build: buildOuchy });
  registerScene('vapeur', { name: "L'Étoile du Léman", Y: 3200, build: buildVapeur });
  registerScene('qg', { name: 'Villa Moretti', Y: 3600, build: buildQG });
  TR_HOOKS.city = cityPrompt;
  TR_HOOKS.menu = (ov, here, reopen) => { const f = ov.querySelector('.mt-f'); if (!f) return; const d = document.createElement('div'); d.className = 'mt-l'; d.style.marginTop = '6px'; d.innerHTML = `<button type="button"><b>Fêtes : ${fetePref() === 'auto' ? 'selon la date · ' + FNAME[fete()] : FNAME[fetePref()]}</b><span>changer</span></button>`; f.before(d); d.querySelector('button').onclick = () => { cycleFete(); reopen(); }; };
  fetch('data/objets.json').then(r => r.ok ? r.json() : []).then(j => { ATELIER = Array.isArray(j) ? j : []; }).catch(() => {});
}
export function sagaTick(dt) { if (!A) return; try { citySagaTick(dt); } catch (e) { console.warn('saga', e); } }
export const SAGA_DBG = { VAP, QG, fete, cycleFete, showEnding, endingOf, boatMenu, rhythmStart, get rhythm() { return rhythm; }, decoMenu, startCarry, dropCarry, choicesBoard, arrivePort };
