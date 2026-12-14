// v55 : la vie à la maison avec Leïla (façon Sims), nos deux chats, le garage du Petit-Chêne et notre voiture.
// Module ajouté par-dessus appart.js (aucune modification de la pièce elle-même) :
// - Leïla a une petite IA : besoins (faim, énergie, social, envie de s'amuser), une routine selon l'heure
//   (cuisine, canapé, bureau, plantes, fenêtre, chats, salle de bain, lit) et elle vient parfois te proposer quelque chose.
// - Menu d'interactions à la Sims quand tu es près d'elle : discuter, blague, compliment, câlin, bisou, s'asseoir
//   ensemble sur le canapé et regarder la télé, cuisiner, danser, console, jouer avec les chats, improviser une sortie,
//   partir en voiture, demande en mariage, aller dormir.
// - Deux chats qui vivent dans l'appartement (arbre à chat, gamelles, canapé, lit, rebord de la baie).
// - Garage souterrain « Parking du Petit-Chêne » au pied de l'immeuble, avec notre voiture (modèle et couleur réglables).
// - Sorties : Leïla t'accompagne dehors (à pied ou en voiture, assise à côté de toi) jusqu'au lieu choisi.
import { THREE, scene } from './core.js';
import { S, save, say, dialogOpen, addMoney } from './game.js';
import { makeHuman, animate } from './human.js';
import { ENV } from './env.js';
import { W, groundAt } from './world.js';
import { registerScene, goTo, label, trCur, toLausanne, TRAINS_DBG, backdrop } from './trains.js';
import { MODELS, SHAPES, PAINTS, makeCar, spawnCar, placeCar, CARS, attachHeadlight } from './vehicle.js';
import { phoneState } from './phone.js';
import { PL } from './mission.js';
import { WANTED } from './wanted.js';
import { arrState } from './arrivee.js'; // v63 : souvenirs du bureau selon les chapitres du Carnet de Leïla
import { placeModel, kitsunePoster } from './modeles3d.js'; // v59 : kitsune à la maison (poster + arbre à chat)

let A = null;
const AY = 6400, GY = 7600; // appartement (appart.js) et garage
const INES = { who: 'Leïla', col: '#ff9ac8', look: { skin: 1, body: 1, hair: 4, hairCol: 1, build: 0, outfit: 7, shoes: 1, glasses: 0, face: true, beard: 0, hat: 0, watch: false, chain: true } };
// notre voiture : réglable dans le garage ; « Notre voiture » par défaut en attendant le vrai modèle
export const CAR_DEFAULT = { base: 'break', col: 0x3d4248, name: 'Notre voiture' };
// nos chats (noms donnés par Toledo le 9 déc.) : Adès, « la tornade noir et blanc », et Mitsukette « la croquette », siamoise
const CAT_DEFAULT = [{ name: 'Adès', pat: 'tux', fur: 0x16161a, stripe: 0x16161a, belly: 0xf4f2ee, eye: 0xd8c040 }, { name: 'Mitsukette', pat: 'siam', fur: 0xeee2cc, stripe: 0x4a3226, belly: 0xf6eee0, eye: 0x4a9ae8 }];
const OLD_CATS = { Moka: 'Adès', Caramel: 'Mitsukette' };
const st = () => {
  if (!S.sup) S.sup = {}; let m = S.sup.maison;
  if (!m) m = S.sup.maison = { amour: married() ? 85 : 62, faim: 70, energie: 80, social: 60, fun: 60, sorties: 0, souv: [], car: { ...CAR_DEFAULT }, cats: CAT_DEFAULT.map(c => ({ name: c.name, faim: 70 })), with: false, dest: null };
  if (!m.car) m.car = { ...CAR_DEFAULT }; if (!m.cats) m.cats = CAT_DEFAULT.map(c => ({ name: c.name, faim: 70 })); for (const c of m.cats) if (OLD_CATS[c.name]) c.name = OLD_CATS[c.name]; if (!m.souv) m.souv = [];
  return m;
};
const ap = () => window.__APPART;
const married = () => { try { return !!ap().st().married; } catch (e) { return false; } };
const hero = () => 'Kaito';
const keep = () => { try { save(A.pl); } catch (e) {} };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = L => L[Math.floor(Math.random() * L.length)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .75, metalness: o.m ?? 0, ...(o.e !== undefined ? { emissive: o.e, emissiveIntensity: o.ei ?? 1 } : {}) });
function fade(on) { const f = document.getElementById('fade'); if (f) { f.style.transition = 'opacity .45s'; f.style.opacity = on ? 1 : 0; } }
const I_ = txt => ({ who: INES.who, col: INES.col, txt });
const ME = txt => ({ who: hero(), col: '#ffd36a', txt });
function bump(k, v) { const m = st(); m[k] = clamp((m[k] ?? 50) + v, 0, 100); }
function love(v) { const m = st(); const before = m.amour; m.amour = clamp(m.amour + v, 0, 100); if (v > 0) hearts(); if (Math.floor(before / 20) !== Math.floor(m.amour / 20) && v > 0) A.toast('💗 Votre relation grandit : ' + loveName()); }
function loveName() { const a = st().amour; return married() ? (a > 80 ? 'âmes sœurs' : 'jeunes mariés') : a > 80 ? 'fous amoureux' : a > 60 ? 'amoureux' : a > 40 ? 'complices' : 'en froid'; }
function mood() { const m = st(), v = (m.faim + m.energie + m.social + m.fun) / 4 + (m.amour - 50) * .2; return v > 72 ? ['😄', 'Rayonnante', 0x4ade80] : v > 55 ? ['🙂', 'De bonne humeur', 0x9ae66e] : v > 38 ? ['😐', 'Bof', 0xf0c040] : ['😟', 'Un peu triste', 0xf07a3a]; }

// ------------------------------------------------------------------ petits effets : cœurs, bulles, sons
function emojiSprite(e, s = .35) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = '48px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 32, 36); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); m.scale.set(s, s, 1); return m; }
const FX = [];
function puff(e, x, y, z, n = 5) { for (let i = 0; i < n; i++) { const s = emojiSprite(e, rnd(.18, .3)); s.position.set(x + rnd(-.3, .3), y + rnd(0, .3), z + rnd(-.3, .3)); scene.add(s); FX.push({ s, t: 0, life: rnd(1.2, 2), vy: rnd(.35, .6) }); } }
function hearts() { const I = H.hm; if (I) { const p = I.g.getWorldPosition(new THREE.Vector3()); puff('💗', p.x, p.y + 1.9, p.z, 5); } }
function fxTick(dt) { for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t += dt; f.s.position.y += f.vy * dt; f.s.material.opacity = 1 - f.t / f.life; if (f.t > f.life) { scene.remove(f.s); f.s.material.map.dispose(); FX.splice(i, 1); } } }
let AC = null;
function ac() { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; } return AC; }
function meow(pitch = 1) {
  const C = ac(); if (!C) return; const t = C.currentTime, o = C.createOscillator(), o2 = C.createOscillator(), g = C.createGain(), f = C.createBiquadFilter();
  o.type = 'sawtooth'; o2.type = 'sine'; f.type = 'bandpass'; f.Q.value = 3;
  o.frequency.setValueAtTime(520 * pitch, t); o.frequency.linearRampToValueAtTime(860 * pitch, t + .16); o.frequency.linearRampToValueAtTime(560 * pitch, t + .5);
  o2.frequency.setValueAtTime(1040 * pitch, t); o2.frequency.linearRampToValueAtTime(1500 * pitch, t + .18); o2.frequency.linearRampToValueAtTime(980 * pitch, t + .5);
  f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1700, t + .2); f.frequency.linearRampToValueAtTime(1000, t + .5);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + .05); g.gain.linearRampToValueAtTime(.12, t + .35); g.gain.exponentialRampToValueAtTime(.001, t + .55);
  o.connect(f); o2.connect(f); f.connect(g); g.connect(C.destination); o.start(t); o2.start(t); o.stop(t + .6); o2.stop(t + .6);
}
function purr(sec = 2.5) {
  const C = ac(); if (!C) return; const t = C.currentTime, n = C.createBufferSource(), b = C.createBuffer(1, C.sampleRate * sec, C.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) { const k = i / C.sampleRate; d[i] = (Math.random() * 2 - 1) * (.5 + .5 * Math.sin(k * 2 * Math.PI * 24)) * Math.min(1, k * 4, (sec - k) * 3); }
  const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; const g = C.createGain(); g.gain.value = .5;
  n.buffer = b; n.connect(f); f.connect(g); g.connect(C.destination); n.start(t);
}

// ------------------------------------------------------------------ grille de déplacement dans l'appartement (A*)
const GX0 = -7.7, GZ0 = -4.7, CS = .35, NX = Math.round(15.4 / CS) + 1, NZ = Math.round(9.4 / CS) + 1;
let GRID = null;
function buildGrid(sc, skip) {
  GRID = new Uint8Array(NX * NZ);
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const x = GX0 + i * CS, z = GZ0 + j * CS; let b = 0;
    for (const s of sc.solids) { if (skip.includes(s)) continue; const r = .26;
      if (s.hw !== undefined) { if (Math.abs(x - s.x) < s.hw - .1 + r && Math.abs(z - s.z) < s.hd - .1 + r) { b = 1; break; } }
      else if (s.r !== undefined && Math.hypot(x - s.x, z - s.z) < s.r + r - .1) { b = 1; break; } }
    GRID[i + j * NX] = b;
  }
}
const cell = (x, z) => [clamp(Math.round((x - GX0) / CS), 0, NX - 1), clamp(Math.round((z - GZ0) / CS), 0, NZ - 1)];
const free = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && !GRID[i + j * NX];
function nearFree(i, j) { if (free(i, j)) return [i, j]; for (let r = 1; r < 8; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) if (free(i + di, j + dj)) return [i + di, j + dj]; return [i, j]; }
function los(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / (CS * .5)); for (let k = 1; k < n; k++) { const [i, j] = cell(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n); if (!free(i, j)) return false; } return true; }
function path(from, to) {
  if (!GRID) return [to];
  const [si, sj] = nearFree(...cell(from.x, from.z)), [ti, tj] = nearFree(...cell(to.x, to.z));
  const N = NX * NZ, g = new Float32Array(N).fill(1e9), par = new Int32Array(N).fill(-1), done = new Uint8Array(N), open = [];
  const s = si + sj * NX, t = ti + tj * NX; g[s] = 0; open.push([Math.hypot(ti - si, tj - sj), s]);
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
    const [, c] = open.splice(bi, 1)[0]; if (done[c]) continue; done[c] = 1; if (c === t) break;
    const ci = c % NX, cj = (c / NX) | 0;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (!free(ni, nj)) continue; if (di && dj && (!free(ci + di, cj) || !free(ci, cj + dj))) continue;
      const n = ni + nj * NX, ng = g[c] + (di && dj ? 1.414 : 1); if (ng < g[n]) { g[n] = ng; par[n] = c; open.push([ng + Math.hypot(ti - ni, tj - nj), n]); } }
  }
  if (par[t] < 0 && t !== s) return [to];
  const pts = []; for (let c = t; c !== s && c >= 0; c = par[c]) pts.push({ x: GX0 + (c % NX) * CS, z: GZ0 + ((c / NX) | 0) * CS }); pts.reverse(); pts.push(to);
  const out = []; let cur = from; for (let k = 0; k < pts.length; k++) { const nx = pts[k + 1]; if (nx && los(cur, nx)) continue; out.push(pts[k]); cur = pts[k]; }
  return out.length ? out : [to];
}

// ------------------------------------------------------------------ Leïla : routine, besoins, déplacements
// endroits de l'appartement (coordonnées de la pièce d'appart.js) ; ry : direction du regard ; a : animation
const SPOTS = {
  cuisine: { x: -5.4, z: -3.85, ry: Math.PI, a: 'interact', need: 'faim', ico: '🍳', txt: 'cuisine' },
  table: { x: -5.1, z: -.55, ry: Math.PI, a: 'sit', need: 'faim', ico: '🍽️', txt: 'mange à table' },
  canape: { x: 1.25, z: -1.1, ry: Math.PI, a: 'sit', need: 'fun', ico: '📖', txt: 'lit sur le canapé' },
  fenetre: { x: 3.6, z: 4.25, ry: 0, a: 'idle', need: 'fun', ico: '🌅', txt: 'regarde le lac' },
  plantes: { x: -5.6, z: 3.7, ry: 0, a: 'interact', need: 'fun', ico: '🌿', txt: 'arrose les plantes' },
  bureau: { x: -2.6, z: 3.3, ry: 0, a: 'sit', need: 'fun', ico: '💻', txt: 'travaille à l’ordinateur' },
  bain: { x: 7.0, z: 1.5, ry: Math.PI / 2, a: 'interact', need: 'energie', ico: '🪥', txt: 'se prépare dans la salle de bain' },
  chats: { x: 0, z: 0, ry: 0, a: 'interact', need: 'social', ico: '🐈', txt: 'câline les chats' },
  lit: { x: 5.55, z: -2.75, ry: 0, a: 'lie', need: 'energie', ico: '💤', txt: 'dort' },
  toi: { x: 0, z: 0, ry: 0, a: 'talk', need: 'social', ico: '💬', txt: 'vient te parler' },
};
const H = { hm: null, x: -4.2, z: -3.4, ry: 0, act: 'cuisine', pts: [], t: 30, anim: 'idle', lockT: 0, propT: 40, sit: false, bubble: null, bob: null };
let R = null, SCA = null, inst = false, dummy = null;
function install() {
  const P = ap(); if (!P || !P.R || inst) return; R = P.R; SCA = P.SC; inst = true;
  // on reprend la main sur Leïla : appart.js anime désormais un double invisible
  const real = R.ines; H.hm = real.hm; H.x = real.x; H.z = real.z;
  dummy = makeHuman({ ...INES.look }); R.ines = { hm: dummy, x: 1e4, z: 1e4, spot: 'ia' };
  buildGrid(SCA, [R.inesSolid]);
  wallsForCamera(SCA.solids, AY, 2.8);
  // plumbob (losange) et bulle d'activité au-dessus de Leïla
  const bob = new THREE.Mesh(new THREE.OctahedronGeometry(.11, 0), new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x2a9a50, emissiveIntensity: .7, roughness: .3 })); bob.scale.y = 1.7; R.g.add(bob); H.bob = bob;
  decor(R.g);
  cats = CAT_DEFAULT.map((c, i) => makeCat(R.g, c, i));
  // nouvelles interactions dans la pièce
  R.items.push({ x: -7.25, z: 4.35, r: .9, t: () => 'descendre au garage · ' + nv(fleetIds().length), f: () => goGarage() });
  // la scène : notre logique passe après celle d'appart.js (elle peut remplacer l'invite)
  const prev = SCA.onTick; SCA.onTick = dt => { const r = prev ? prev(dt) : false; return homeTick(dt) || r; };
  const pe = SCA.onEnter; SCA.onEnter = at => { if (pe) pe(at); onEnterHome(); };
  const pl = SCA.onLeave; SCA.onLeave = () => { standUp(); if (VIN.on) stopVinyl(); if (pl) pl(); };
  onEnterHome();
}
// les murs arrêtent aussi la caméra (solidAt ne tient compte que des solides qui ont une hauteur)
function wallsForCamera(L, y, h) { for (const s of L) if (s.hw !== undefined && s.y0 === undefined && (s.hw >= 4 || s.hd >= 4)) { s.y0 = y; s.top = y + h + 4; } }
function decor(g) {
  // arbre à chat près de la baie, gamelles, bac à litière, panier
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, AY + y, z); g.add(o); return o; };
  // v59 : arbre à chat « kitsune » (souhait de Toledo) : moquette blanche, poteaux rouge et or, le kitsune assis au pied
  const sisal = std(0xb8402e, { r: 1 }), moq = std(0xf2ede6, { r: 1 }), wood = std(0xd8c0a0, { r: .8 });
  add(new THREE.BoxGeometry(.7, .06, .7), moq, .4, .03, 4.3); add(new THREE.CylinderGeometry(.07, .07, 1.3, 10), sisal, .25, .65, 4.2); add(new THREE.CylinderGeometry(.07, .07, .75, 10), sisal, .6, .4, 4.45);
  add(new THREE.BoxGeometry(.5, .05, .45), moq, .55, .78, 4.4); add(new THREE.CylinderGeometry(.28, .28, .06, 16), moq, .3, 1.32, 4.25);
  const nid = add(new THREE.TorusGeometry(.2, .06, 8, 18), moq, .3, 1.38, 4.25); nid.rotation.x = Math.PI / 2;
  const pom = add(new THREE.SphereGeometry(.05, 8, 6), std(0xff5a8a), .5, .6, 4.1);
  SCA.solids.push({ x: .4, z: 4.3, hw: .45, hd: .45, fixed: true });
  for (const [dx, c] of [[0, 0x2a8ad8], [.32, 0xd84a6a]]) { add(new THREE.CylinderGeometry(.13, .1, .06, 14), std(c, { r: .4 }), -7.4 + dx, .03, .4); add(new THREE.CylinderGeometry(.1, .1, .02, 14), std(dx ? 0x6a4a2a : 0xbfe4ff), -7.4 + dx, .06, .4); }
  R.bowl = add(new THREE.CylinderGeometry(.095, .095, .02, 12), std(0x7a5232, { r: 1 }), -7.08, .065, .4);
  add(new THREE.BoxGeometry(.6, .16, .45), std(0x5a6a7a, { r: .5 }), 4.45, .08, 4.55); add(new THREE.BoxGeometry(.52, .02, .37), std(0xd8ccb0, { r: 1 }), 4.45, .17, 4.55);
  const pan = add(new THREE.CylinderGeometry(.32, .26, .14, 18), wood, 2.3, .07, -.3); add(new THREE.CylinderGeometry(.27, .27, .02, 18), std(0xe8d8f0, { r: 1 }), 2.3, .15, -.3);
  R.toy = pom;
  try {
    placeModel('kitsune-fox', g, { x: .78, y: AY + .06, z: 4.12, h: .55, rotY: -2.3 });
    for (const [x, y, z] of [[.25, 1.32, 4.2], [.6, .78, 4.45]]) add(new THREE.TorusGeometry(.075, .012, 6, 18), std(0xd9b46a, { m: .7, r: .3 }), x, y - .55 * (y > 1 ? .5 : .4), z).rotation.x = Math.PI / 2;
    kitsunePoster(g, { x: 8 - .03, y: AY + 1.55, z: -1.6, rotY: -Math.PI / 2 });
  } catch (e) { console.warn('kitsune maison', e); }
  try { kitsunePeluche(g); } catch (e) { console.warn('peluche kitsune', e); }
  try { chezNous(g); } catch (e) { console.warn('chez nous', e); }
  try { decoQuotidien(g); } catch (e) { console.warn('déco quotidien', e); }
  try { cloisons(g); } catch (e) { console.warn('cloisons', e); }
}
// v63 : peluche kitsune (~30 cm) sur un tabouret bas à côté du lit, tournée vers la porte, dans la lumière de la lampe de chevet
// (souhait de Toledo, 13 déc.). Modèles originaux faits pour le jeu : assets/modeles3d/kitsune-peluche et tabouret-bas (GLB).
const PLU = { x: 7.5, z: -.62, ry: -1.31, g: null, t: 0 };
function kitsunePeluche(parent) {
  const st = placeModel('tabouret-bas', parent, { x: PLU.x, y: AY, z: PLU.z, rotY: PLU.ry + .4 });
  PLU.g = placeModel('kitsune-peluche', parent, { x: PLU.x, y: AY + .355, z: PLU.z, rotY: PLU.ry });
  // on contourne le tabouret ; Leïla et les chats aussi (grille de déplacement)
  const sol = { x: PLU.x, z: PLU.z, r: .24, y0: AY, top: AY + 1.3 }; SCA.solids.push(sol);
  if (GRID) for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) if (Math.hypot(GX0 + i * CS - sol.x, GZ0 + j * CS - sol.z) < sol.r + .12) GRID[i + j * NX] = 1;
  R.items.push({ x: PLU.x - .75, z: PLU.z + .1, r: .6, t: () => 'câliner le kitsune en peluche', f: hugPlush });
  return st;
}
function hugPlush() {
  PLU.t = 1.1;
  const lines = ['🦊 Tu serres le petit kitsune. Il est tout doux et un peu tassé, à force de câlins.', '🦊 Ses trois queues retombent sur ton bras. L’éclair doré brille sous sa patte.', '🦊 Tu le reposes sur son tabouret, bien tourné vers la porte : il garde la maison.'];
  A.toast(lines[(Math.random() * lines.length) | 0]);
}
function plushTick(dt) { if (!PLU.g || PLU.t <= 0) return; PLU.t = Math.max(0, PLU.t - dt); const k = Math.sin((1.1 - PLU.t) * 10) * PLU.t * .08; PLU.g.scale.set(1 + k, 1 - k, 1 + k); }
function onEnterHome() {
  const m = st(); standUp();
  if (m.with) { m.with = false; m.dest = null; endCompanion(); H.x = -6.6; H.z = 3.0; H.pts = []; H.act = 'toi'; H.t = 4; }
  else chooseActivity(true);
  for (const c of cats) placeCat(c, true);
}
function spotPos(k) {
  const s = SPOTS[k];
  if (k === 'chats') { const c = cats[Math.floor(Math.random() * cats.length)]; return { ...s, x: c.x + .55, z: c.z + .2, ry: Math.atan2(c.x - (c.x + .55), c.z - (c.z + .2)), cat: c }; }
  if (k === 'toi') { const p = A.pl; const a = Math.atan2(H.x - p.x, H.z - p.z); return { ...s, x: p.x + Math.sin(a) * 1.1, z: p.z + Math.cos(a) * 1.1 }; }
  return s;
}
function chooseActivity(snap) {
  const m = st(), h = ENV.hour, night = h >= 23 || h < 6.5;
  let best = 'canape', bs = -1e9;
  for (const k of Object.keys(SPOTS)) {
    if (k === 'lit' && !night) continue; if (k === 'toi' && (snap || !A || !inHome())) continue;
    let sc = (100 - (m[SPOTS[k].need] ?? 50)) + rnd(0, 35);
    if (night) sc = k === 'lit' ? 999 : sc - 60;
    if (k === H.act) sc -= 40; if (k === 'table' && h > 11 && h < 14 || k === 'table' && h > 18.5 && h < 21) sc += 40;
    if (k === 'cuisine' && (h > 11 && h < 13 || h > 18 && h < 20)) sc += 35; if (k === 'canape' && R && R.tv.ch >= 0) sc += 45; if (k === 'bain' && h > 6.5 && h < 9) sc += 40;
    if (sc > bs) { bs = sc; best = k; }
  }
  setActivity(best, snap);
}
function setActivity(k, snap, dur) {
  H.act = k; const s = spotPos(k); H.target = s; H.t = dur || rnd(22, 45); H.sit = false;
  if (snap) { H.x = s.x; H.z = s.z; H.ry = s.ry; H.pts = []; } else H.pts = path({ x: H.x, z: H.z }, { x: s.x, z: s.z });
}
const inHome = () => { const c = trCur(); return !!(c && c.id === 'appart'); };
function inesTick(dt) {
  const m = st(), p = A.pl, I = H.hm; if (!I) return;
  // besoins (1 heure de jeu = 1 minute réelle)
  const gh = dt * (ENV.speed || 1 / 60);
  m.faim = clamp(m.faim - gh * 4, 0, 100); m.energie = clamp(m.energie - gh * (H.act === 'lit' ? -14 : 3), 0, 100); m.social = clamp(m.social - gh * 4, 0, 100); m.fun = clamp(m.fun - gh * 3.5, 0, 100);
  const sp = H.target;
  if (H.pts.length && !H.lockT) {
    const q = H.pts[0], dx = q.x - H.x, dz = q.z - H.z, d = Math.hypot(dx, dz), v = 1.25;
    if (d < .08) H.pts.shift(); else { const s = Math.min(d, v * dt); H.x += dx / d * s; H.z += dz / d * s; const a = Math.atan2(dx, dz); let da = a - H.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); H.ry += da * Math.min(1, dt * 10); }
    H.anim = 'walk';
  } else if (!H.lockT) {
    // arrivée : activité en cours
    if (sp) { let da = sp.ry - H.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); H.ry += da * Math.min(1, dt * 6); }
    H.anim = sp ? sp.a : 'idle';
    if (sp && sp.need) bump(sp.need, gh * 22);
    if (H.act === 'toi') { const a = Math.atan2(p.x - H.x, p.z - H.z); H.ry = a; H.anim = dialogOpen() ? 'talk' : 'idle'; }
    if (H.act === 'chats' && sp.cat) { sp.cat.mood = 4; }
    if (H.act === 'plantes' && Math.random() < dt * .02) { try { const s = ap().st(); s.plants = Math.min(6, (s.plants || 0) + 1); } catch (e) {} }
    H.t -= dt; if (H.t <= 0 && !H.sitWith) chooseActivity(false);
  }
  if (H.lockT) { H.lockT = Math.max(0, H.lockT - dt); if (!H.lockT && H.after) { const f = H.after; H.after = null; f(); } }
  // vient te proposer quelque chose de temps en temps
  H.propT -= dt; if (H.propT < 0 && !H.sitWith && !dialogOpen() && !A.busyUI() && !menuOpen() && H.act !== 'lit') { H.propT = rnd(70, 130); if (Math.random() < .7) setActivity('toi', false, 14); }
  if (H.act === 'toi' && !H.pts.length && Math.hypot(p.x - H.x, p.z - H.z) < 1.9 && !H.asked && !dialogOpen() && !menuOpen()) { H.asked = true; propose(); }
  if (H.act !== 'toi') H.asked = false;
  // pose
  const lie = H.anim === 'lie';
  I.g.rotation.set(0, 0, 0);
  if (lie) { I.g.position.set(H.x, AY + .62, H.z); I.g.rotateY(-Math.PI / 2); I.g.rotateX(-Math.PI / 2); animate(I, 'idle', dt * .3); }
  else { I.g.position.set(H.x, AY, H.z); I.g.rotation.y = H.ry; animate(I, H.anim, dt, H.anim === 'walk' ? 1.25 / 1.6 : 1); }
  if (R.inesSolid) { R.inesSolid.x = lie ? 99 : H.x; R.inesSolid.z = lie ? 99 : H.z; }
  // losange et bulle
  const mo = mood(); H.bob.material.color.setHex(mo[2]); H.bob.material.emissive.setHex(mo[2]); H.bob.material.emissiveIntensity = .45;
  H.bob.position.set(lie ? H.x + 1.2 : H.x, AY + (lie ? 1.3 : H.anim === 'sit' ? 1.75 : 2.15), H.z); H.bob.rotation.y += dt * 1.6;
  const ico = H.pts.length ? null : sp && sp.ico; if (ico !== H.ico) { H.ico = ico; if (H.bubble) { R.g.remove(H.bubble); H.bubble = null; } if (ico) { H.bubble = emojiSprite(ico, .32); R.g.add(H.bubble); } }
  if (H.bubble) { H.bubble.position.set(H.bob.position.x + .32, H.bob.position.y + .05 + Math.sin(performance.now() / 400) * .03, H.bob.position.z); H.bubble.visible = Math.hypot(p.x - H.x, p.z - H.z) < 9; }
}
// elle vient te voir et te propose une activité
function propose() {
  const m = st(), h = ENV.hour, A0 = [];
  if (m.fun < 60 || Math.random() < .5) A0.push(['On se pose sur le canapé et on regarde la télé ensemble ?', 'Allez, viens !', () => watchTogether()]);
  if (h > 9 && h < 22) A0.push(['J’ai envie de sortir… on improvise quelque chose, toi et moi ?', 'Bonne idée, on sort !', () => sortieMenu()]);
  if (h > 8 && h < 21) A0.push(['Tu m’emmènes faire un tour en voiture ? Juste nous deux, fenêtres ouvertes.', 'En voiture !', () => driveTogether()]);
  if (m.faim < 55) A0.push(['J’ai faim… on cuisine un truc ensemble ?', 'On cuisine !', () => cookTogether()]);
  A0.push(['Adès fait sa tornade et Mitsukette lui court après, viens voir !', 'J’arrive', () => playCats()]);
  const [q, yes, f] = pick(A0);
  say([{ ...I_(q), choices: [{ txt: yes, fn: () => { love(2); bump('social', 15); setTimeout(f, 50); } }, { txt: 'Pas maintenant, ma belle', fn: () => { bump('social', 5); setTimeout(() => say([I_(pick(['D’accord… plus tard alors 😘', 'Ok, ok. Je ne bouge pas !', 'Tant pis, je garde l’idée pour ce soir.']))]), 50); H.t = 2; } }] }]);
}

// ------------------------------------------------------------------ s'asseoir sur le canapé, regarder la télé
const SEAT_ME = { x: -.05, z: -1.12 }, SEAT_IN = { x: 1.25, z: -1.12 };
let seated = false, seatT = 0, tvT = 0;
function sitDown() {
  const p = A.pl; seated = true; seatT = 0; p.act = 'sit'; if (A.setYaw) A.setYaw(0);
  A.toast('🛋️ Tu t’installes sur le canapé. Bouge pour te lever.');
}
function standUp() { if (!seated) return; seated = false; const p = A.pl; if (p.act === 'sit') p.act = 0; p.x = SEAT_ME.x; p.z = SEAT_ME.z - .75; if (H.sitWith) { H.sitWith = false; H.t = rnd(2, 6); } }
function seatTick(dt) {
  const p = A.pl; seatT += dt;
  if (seatT > .4 && A.moveDir && A.moveDir()) { standUp(); return; }
  p.x = SEAT_ME.x; p.z = SEAT_ME.z; p.y = AY; p.vy = 0; p.act = 'sit'; if (p.hm) { p.hm.g.position.set(p.x, p.y, p.z); p.hm.g.rotation.y = Math.PI; p.h = Math.PI; }
  if (R.tv.ch >= 0) {
    tvT += dt; bump('fun', dt * .3); if (H.sitWith && !H.pts.length) { if (tvT > 6) { tvT = 0; love(1); bump('social', 3); if (Math.random() < .55) A.toast('Leïla : ' + tvLine()); } }
  }
}
const CHN = () => { try { return R.tv.ch; } catch (e) { return -1; } };
function tvLine() { const c = CHN(); return pick([['Le présentateur de Léman TV a encore sa cravate jaune 😂', 'Il pleut à Vevey et soleil ici. Classique.'], ['Ce dessin animé, je le regardais petite !', 'Encore un épisode, s’il te plaît…'], ['Allez les Lions ! Tu as vu ce but ?', 'L’arbitre est aveugle, non ?!'], ['Ce film est trop romantique… viens plus près.', 'Chut ! C’est le moment où il lui dit je t’aime.'], ['La recette du papet vaudois, on la fait ce week-end ?', 'Regarde ces Alpes… on y va cet hiver ?']][Math.max(0, Math.min(4, c))] || ['On est bien, là.', 'J’adore ces soirées avec toi.']); }
function watchTogether() {
  if (R.tv.ch < 0) { try { ap().tvNext(); } catch (e) {} }
  H.sitWith = true; H.act = 'canape'; H.target = { ...SPOTS.canape, ico: '📺' }; H.pts = path({ x: H.x, z: H.z }, SEAT_IN); H.t = 999;
  if (!seated) { const p = A.pl; p.x = SEAT_ME.x; p.z = SEAT_ME.z; sitDown(); }
  setTimeout(() => say([I_(married() ? 'Viens là, mon mari. Ma tête sur ton épaule, et on ne bouge plus.' : 'Pousse-toi un peu… voilà. On est bien, non ?')]), 900);
}

// ------------------------------------------------------------------ menu d'interactions (façon Sims)
let menuEl = null;
const menuOpen = () => !!menuEl;
function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } document.body.classList.remove('maison-open'); }
// pendant le menu, l'interface du jeu (HUD, boutons tactiles, aides) est masquée : aucun texte superposé
function css() { if (document.getElementById('maison-css')) return; const s = document.createElement('style'); s.id = 'maison-css'; s.textContent = 'body.maison-open #hud,body.maison-open #touch,body.maison-open #tu-help,body.maison-open #ltray,body.maison-open #prompt,body.maison-open #rotate{visibility:hidden!important}#maison-menu button{cursor:pointer}#maison-menu button:active{filter:brightness(1.25)}'; document.body.appendChild(s); }
function overlay(title, sub) {
  closeMenu(); css(); document.body.classList.add('maison-open'); const ov = document.createElement('div'); ov.id = 'maison-menu';
  ov.style.cssText = 'position:fixed;inset:0;z-index:66;background:rgba(6,4,10,.6);display:flex;align-items:center;justify-content:center;font-family:"Barlow Condensed",system-ui,sans-serif';
  const box = document.createElement('div');
  box.style.cssText = 'width:min(560px,94vw);max-height:calc(100% - 16px);overflow:auto;background:linear-gradient(180deg,#1c1420,#120e16);border:2px solid #ff9ac8;border-radius:14px;padding:10px 12px;color:#f6eef4;font-size:16px;touch-action:pan-y;box-sizing:border-box';
  ov.appendChild(box); document.body.appendChild(ov); document.exitPointerLock?.();
  ['pointerdown', 'touchstart', 'click', 'keydown', 'wheel'].forEach(ev => ov.addEventListener(ev, e => e.stopPropagation()));
  ov.addEventListener('pointerdown', e => { if (e.target === ov) closeMenu(); });
  const h = document.createElement('div'); h.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap'; h.innerHTML = `<b style="font-size:21px;color:#ff9ac8;letter-spacing:.03em">${title}</b>` + (sub ? `<span style="opacity:.8;font-size:15px">${sub}</span>` : '');
  const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Fermer'; x.style.cssText = 'margin-left:auto;padding:6px 12px;border:0;border-radius:8px;background:#ff9ac8;color:#1a0e16;font:inherit;font-weight:700'; x.onclick = closeMenu; h.appendChild(x);
  box.appendChild(h); menuEl = ov; return box;
}
function grid(box) { const g = document.createElement('div'); g.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin-top:8px'; box.appendChild(g); return g; }
function btn(parent, ico, txt, sub, fn, dis) {
  const b = document.createElement('button'); b.type = 'button';
  b.style.cssText = 'display:flex;align-items:center;gap:8px;text-align:left;padding:8px 9px;border-radius:10px;border:1px solid #ff9ac855;background:#2a1e2c;color:#fff;font:inherit;font-size:16px;line-height:1.1;min-height:46px' + (dis ? ';opacity:.45' : '');
  b.innerHTML = `<span style="font-size:22px;flex:none">${ico}</span><span><b style="font-weight:700">${txt}</b>${sub ? `<br><small style="opacity:.75;font-size:13px">${sub}</small>` : ''}</span>`;
  b.onclick = () => { if (dis) { A.toast(dis, true); return; } closeMenu(); fn(); }; parent.appendChild(b); return b;
}
function bar(parent, name, v, col) { const r = document.createElement('div'); r.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:14px;min-width:0'; r.innerHTML = `<span style="width:58px;flex:none;opacity:.85">${name}</span><span style="flex:1;height:8px;border-radius:5px;background:#ffffff22;overflow:hidden"><i style="display:block;height:100%;width:${Math.round(v)}%;background:${col}"></i></span>`; parent.appendChild(r); }
function inesMenu() {
  const m = st(), mo = mood(), mar = married(), a = m.amour, h = ENV.hour, night = h >= 22 || h < 6;
  const box = overlay('💗 Leïla', mo[0] + ' ' + mo[1] + ' · ' + loveName());
  const bars = document.createElement('div'); bars.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;margin-top:6px'; box.appendChild(bars);
  bar(bars, 'Amour', a, '#ff5a9a'); bar(bars, 'Social', m.social, '#6ab8ff'); bar(bars, 'Faim', m.faim, '#ffb84a'); bar(bars, 'Énergie', m.energie, '#8ae06a'); bar(bars, 'Envie', m.fun, '#c88aff');
  const sec = t => { const d = document.createElement('div'); d.style.cssText = 'margin-top:8px;font-weight:700;color:#ffd0e6;letter-spacing:.04em;font-size:15px'; d.textContent = t; box.appendChild(d); return grid(box); };
  let g = sec('PARLER');
  btn(g, '💬', 'Discuter', 'de tout et de rien', talk);
  btn(g, '😂', 'Raconter une blague', 'si elle est d’humeur', joke);
  btn(g, '🌹', 'Faire un compliment', '', compliment);
  btn(g, '🤗', 'Câlin', '', () => hug(), a < 20 && !mar ? 'Encore un peu tôt pour un câlin' : null);
  btn(g, '💋', 'Bisou', '', () => kiss(), a < 40 && !mar ? 'Votre relation doit grandir un peu (amour 40)' : null);
  if (!mar) { let t = 0; try { t = ap().st().talks || 0; } catch (e) {} btn(g, '💍', 'Demander en mariage', 'bague : 2 000 CHF', () => { try { ap().propose(); love(10); } catch (e) {} }, a < 60 && t < 3 ? 'Il faut être amoureux (amour 60) avant de faire ta demande' : S.money < 2000 ? 'Il te faut 2 000 CHF pour la bague' : null); }
  g = sec('À LA MAISON');
  btn(g, '🛋️', 'Canapé et télé ensemble', 'vous vous posez tous les deux', watchTogether);
  btn(g, '🍝', 'Cuisiner ensemble', 'un vrai repas vaudois', cookTogether);
  btn(g, '💃', 'Danser', 'avec la radio', danceTogether);
  btn(g, '🎮', 'Partie de console', 'Foudre FC à deux', consoleTogether);
  btn(g, '🐈', 'Jouer avec les chats', CAT_DEFAULT.map((c, i) => m.cats[i].name).join(' et '), playCats);
  btn(g, '😴', night ? 'Aller se coucher' : 'Faire une sieste', 'ensemble', () => bedTogether());
  g = sec('SORTIR ENSEMBLE');
  btn(g, '✨', 'Improviser une sortie', 'Cathédrale, Flon, Ouchy…', sortieMenu, WANTED.level > 0 ? 'La Garde Lémanique te cherche : pas de sortie pour l’instant' : null);
  btn(g, '🚗', 'Partir en voiture', fleetIds().length + ' véhicules au garage', driveTogether, WANTED.level > 0 ? 'La Garde Lémanique te cherche : pas de balade pour l’instant' : null);
  if (m.souv.length) { const s = document.createElement('div'); s.style.cssText = 'margin-top:8px;font-size:14px;opacity:.85'; s.textContent = '📸 Nos souvenirs : ' + m.souv.slice(-4).join(' · ') + (m.souv.length > 4 ? ' · …' : ''); box.appendChild(s); }
}
function face() { const p = A.pl; H.pts = []; H.ry = Math.atan2(p.x - H.x, p.z - H.z); if (A.setYaw) A.setYaw(Math.atan2(-(H.x - p.x), -(H.z - p.z))); if (p.hm) p.h = Math.atan2(H.x - p.x, H.z - p.z); }
const TALK = {
  base: ['Tu sais ce qui me ferait plaisir ? Un dimanche à Ouchy, une glace, et rien d’autre.', 'Ma collègue m’a demandé si mon copain était vraiment celui qui vole au-dessus du Flon. J’ai dit non… hihi.', 'Tu crois qu’on pourrait adopter un troisième chat ? Je rigole ! …quoique.', 'J’ai réservé un brunch à la Cité samedi. Tu viens ?', 'Adès a encore dormi sur tes habits. Il t’aime bien, tu vois.', 'Mitsukette a réclamé ses croquettes à 5 h du matin. Une vraie siamoise.', 'La vue sur le lac ce matin… les Alpes étaient toutes roses.', 'Raconte-moi ta journée. Et pas de « rien de spécial », hein !', 'On devrait aller voir ma tante à Vevey un de ces jours.'],
  love: ['Tu sais que tu es la meilleure chose qui me soit arrivée ?', 'Quand tu pars en mission, je regarde la fenêtre jusqu’à ce que tu reviennes.', 'Je t’aime. Voilà, c’est dit.'],
  wed: ['Mon mari… j’adore dire ça. Mon mari !', 'On pourrait refaire la fête de mariage chaque année à Ouchy, non ?'],
};
function talk() {
  face(); const m = st(); const L = [...TALK.base, ...(m.amour > 55 ? TALK.love : []), ...(married() ? TALK.wed : [])];
  const t = pick(L); H.lockT = 3; bump('social', 25); love(3); try { const s = ap().st(); s.talks = (s.talks || 0) + 1; } catch (e) {}
  say([I_(t), { ...ME('…'), choices: [{ txt: 'Moi aussi, j’adore ces moments avec toi.', fn: () => { love(2); } }, { txt: 'Tu as raison, on le fait !', fn: () => { bump('fun', 10); } }, { txt: 'Hmm… si tu le dis.', fn: () => { love(-1); } }] }]); keep();
}
function joke() {
  face(); const m = st(), ok = Math.random() < .35 + m.fun / 200 + m.amour / 300;
  const J = ['Pourquoi les Vaudois ne se pressent jamais ? Parce que « y a pas le feu au lac » !', 'Tu sais pourquoi le m2 est si pentu ? Pour que les Lausannois aient l’impression de faire du sport.', 'C’est un Vaudois à qui on demande s’il est indécis. Il répond : « Peut-être bien que oui, peut-être bien que non. »', 'Comment on appelle un chat qui vole au-dessus de Lausanne ? Un super-minou !'];
  H.lockT = 2.5; say([ME(pick(J)), I_(ok ? pick(['HAHAHA ! Arrête, j’ai mal au ventre !', 'Pfff… elle est nulle. Mais je ris quand même 😂', 'Mdr. Tu es bête. Je t’adore.']) : pick(['… Celle-là, tu l’as déjà faite trois fois.', 'Hmm. Pas ce soir, chéri.']))]);
  if (ok) { bump('fun', 20); love(3); } else { bump('fun', -3); love(-1); } keep();
}
function compliment() {
  face(); H.lockT = 2.5; const C = ['Tu es magnifique aujourd’hui.', 'J’adore ton rire, tu sais.', 'Tu as les plus beaux yeux de tout Lausanne.', 'Sans toi, cet appart ne serait qu’un appart. Avec toi, c’est chez nous.'];
  say([ME(pick(C)), I_(pick(['Oh… arrête, je rougis !', 'C’est gentil… viens là que je t’embrasse.', 'Toi aussi, tu n’es pas mal du tout, super-héros.']))]); love(4); bump('social', 12); keep();
}
function hug() { face(); H.lockT = 3; const p = A.pl; H.x = p.x + Math.sin(H.ry + Math.PI) * -.55; H.z = p.z + Math.cos(H.ry + Math.PI) * -.55; say([I_(pick(['Mmmh… reste encore un peu.', 'Tu sens bon le lac et la ville.', 'Le meilleur endroit au monde, c’est dans tes bras.']))]); love(5); bump('social', 20); purrHearts(); keep(); }
function kiss() { face(); H.lockT = 3; say([I_(pick(['😘 … encore ?', 'Tu embrasses comme dans les films, toi.', 'Ne le dis pas aux chats, ils seraient jaloux.']))]); love(6); bump('social', 22); purrHearts(); keep(); }
function purrHearts() { hearts(); setTimeout(hearts, 500); }
async function cookTogether() {
  H.pts = path({ x: H.x, z: H.z }, SPOTS.cuisine); H.act = 'cuisine'; H.target = SPOTS.cuisine; H.t = 30;
  await wait(400); fade(true); await wait(700);
  const plat = pick(['un papet vaudois', 'des filets de perche du lac', 'une fondue moitié-moitié', 'une salée au sucre', 'des malakoffs']);
  ENV.hour = (ENV.hour + 1) % 24; H.x = SPOTS.table.x; H.z = SPOTS.table.z; H.pts = []; H.act = 'table'; H.target = SPOTS.table; H.t = 25;
  const p = A.pl; p.x = -5.1; p.z = -2.1; if (A.setYaw) A.setYaw(Math.PI); await wait(300); fade(false);
  st().faim = 100; S.hp = 100; love(5); bump('social', 15);
  say([I_('Et voilà ' + plat + ' maison ! Tu as coupé les oignons comme un chef.'), ME('C’est toi la cheffe. Je n’ai fait que goûter.')], () => A.toast('🍝 ' + plat + ' : santé au maximum, Leïla est ravie'));
  keep();
}
let radioOn = false, danceT = 0;
function danceTogether() {
  face(); H.lockT = 9; H.anim = 'dance'; danceT = 9; const p = A.pl; p.act = 'dance';
  if (!radioOn) { radioOn = true; try { const it = R.items.find(i => /radio/.test(i.t())); if (it && /allumer/.test(it.t())) it.f(); } catch (e) {} }
  A.toast('💃 Vous dansez dans le salon !'); love(4); bump('fun', 25); keep();
}
async function consoleTogether() {
  H.sitWith = true; H.act = 'canape'; H.target = { ...SPOTS.canape, ico: '🎮' }; H.pts = path({ x: H.x, z: H.z }, SEAT_IN); H.t = 999;
  const p = A.pl; p.x = SEAT_ME.x; p.z = SEAT_ME.z; sitDown();
  await wait(1500); fade(true); await wait(700); ENV.hour = (ENV.hour + .75) % 24; fade(false);
  const a = Math.floor(rnd(0, 5)), b = Math.floor(rnd(0, 5)), win = a > b;
  say([I_('Foudre FC, Lausanne contre Servette… prépare-toi à perdre !'), I_(win ? 'Quoi ?! ' + a + '-' + b + ' pour toi ? Revanche, tout de suite !' : a === b ? a + '-' + b + '. Égalité. On dira que c’est moi qui ai gagné.' : 'Ha ! ' + b + '-' + a + ' pour moi ! Qui est le champion maintenant ?')]);
  love(3); bump('fun', 30); keep();
}
function playCats() {
  const p = A.pl; H.act = 'chats'; const c = cats[0]; H.pts = path({ x: H.x, z: H.z }, { x: c.x + .6, z: c.z }); H.target = { ...SPOTS.chats, x: c.x + .6, z: c.z, cat: c }; H.t = 25;
  for (const k of cats) { k.mode = 'play'; k.t = 10; k.tx = p.x + rnd(-1.2, 1.2); k.tz = p.z + rnd(-1.2, 1.2); }
  meow(1.1); setTimeout(() => meow(.85), 450);
  A.toast('🪶 Tu agites le plumeau : ' + st().cats.map(c => c.name).join(' et ') + ' bondissent partout !'); love(2); bump('fun', 20); keep();
}
async function bedTogether() {
  H.pts = path({ x: H.x, z: H.z }, { x: 5.2, z: -2.9 }); H.act = 'lit'; H.target = SPOTS.lit;
  await wait(1600); try { await ap().sleep(); } catch (e) {}
  H.x = SPOTS.cuisine.x; H.z = SPOTS.cuisine.z; H.pts = []; chooseActivity(true); st().energie = 100; love(2); keep();
}

// ------------------------------------------------------------------ sorties improvisées
const DESTS = () => [
  { id: 'cath', ico: '⛪', n: 'Coucher de soleil à la Cathédrale', where: () => PL.cath, cost: 0, line: 'La vue sur le lac depuis l’esplanade… tu m’embrasses ici, tout de suite.', act: 'Vous regardez le soleil se coucher sur le Léman, assis sur le muret.' },
  { id: 'flon', ico: '🍹', n: 'Un verre au Flon', where: () => PL.flon, cost: 40, line: 'Deux cocktails, une terrasse, et toi. Parfait.', act: 'Deux cocktails en terrasse au Flon, vous refaites le monde.' },
  { id: 'stf', ico: '🛍️', n: 'Shopping à Saint-François', where: () => PL.stf, cost: 120, line: 'Cette robe ou celle-là ? … Les deux ? Tu es fou !', act: 'Leïla essaie dix robes. Tu en portes trois sacs.' },
  { id: 'riponne', ico: '🧀', n: 'Marché de la Riponne', where: () => PL.riponne, cost: 25, line: 'Du gruyère, du pain, des fraises… pique-nique ce soir !', act: 'Vous remplissez un panier au marché : gruyère, pain, fraises.' },
  { id: 'ouchy', ico: '🍦', n: 'Glace au bord du lac à Ouchy', scene: 'ouchy', cost: 12, line: 'Fraise-vanille pour moi. Et tu me laisses goûter la tienne.', act: 'Une glace sur les quais d’Ouchy, les pieds au-dessus de l’eau.' },
];
function sortieMenu() {
  const box = overlay('✨ Improviser une sortie', 'avec Leïla'), g = grid(box);
  const L = DESTS(); btn(g, '🎲', 'Surprise !', 'Leïla choisit', () => { const d = pick(L); say([I_('Laisse-moi choisir… ' + d.n + ' ! Allez, viens.')], () => howGo(d)); });
  for (const d of L) btn(g, d.ico, d.n, d.cost ? d.cost + ' CHF' : 'gratuit', () => howGo(d));
}
function howGo(d) {
  const box = overlay(d.ico + ' ' + d.n, 'comment y aller ?'), g = grid(box);
  if (d.scene) { btn(g, 'Ⓜ', 'En m2, main dans la main', '', () => goOut(d, 'm2')); }
  else { btn(g, '🚇', 'En m2, main dans la main', 'vous y êtes en quelques minutes', () => goOut(d, 'm2')); btn(g, '🚗', 'En voiture', 'au garage · elle monte avec toi', () => goOut(d, 'car')); }
}
async function goOut(d, how) {
  const m = st(); standUp(); m.with = true; m.dest = d.id; keep();
  if (how === 'car') { await goGarage(true); say([I_('Elle est là, ' + m.car.name + ' ! Monte, je mets le GPS sur « ' + d.n + ' ».')]); return; }
  fade(true); await wait(500);
  if (d.scene) { const sc = await goTo(d.scene); if (!sc) { fade(false); A.toast('Ouchy est en travaux, essaie une autre sortie', true); m.with = false; return; } }
  else { const q = d.where(); if (!q) { fade(false); m.with = false; return; } toLausanne(q.x + 6, q.z + 6, null); }
  startCompanion(); await wait(300); fade(false);
  A.toast('🚇 Vous voilà sortis ensemble : ' + d.n);
  if (d.scene) setTimeout(() => arrive(d), 1200);
}
function arrive(d) {
  const m = st(); m.dest = null; if (comp) comp.arrived = true;
  say([I_(d.line), { ...ME('…'), choices: [{ txt: 'Profiter du moment ensemble (' + (d.cost ? d.cost + ' CHF' : 'gratuit') + ')', fn: () => setTimeout(() => date(d), 50) }, { txt: 'Continuer la balade', fn: () => { love(1); } }] }]);
}
async function date(d) {
  const m = st(); if (d.cost && S.money < d.cost) { say([I_('Oups, on n’a plus assez de sous… pas grave, une balade c’est gratuit !')]); love(1); return; }
  fade(true); await wait(600); if (d.cost) addMoney(-d.cost, 'Sortie avec Leïla'); ENV.hour = (ENV.hour + 1.5) % 24; await wait(600); fade(false);
  m.sorties++; m.souv.push(d.n); if (m.souv.length > 20) m.souv.shift(); love(8); m.fun = 100; m.social = 100; keep();
  say([I_(d.act), I_(pick(['C’était parfait. On rentre, ou on traîne encore un peu ?', 'Je m’en souviendrai longtemps de celle-là.', 'Merci pour ce moment. Je t’aime, tu sais.']))], () => A.toast('📸 Nouveau souvenir avec Leïla : ' + d.n + ' · touche Maison pour rentrer ensemble'));
}

// ------------------------------------------------------------------ Leïla dehors (compagne qui te suit, passagère en voiture)
let comp = null;
function startCompanion() {
  endCompanion(); const p = A.pl; const hm = makeHuman({ ...INES.look }); scene.add(hm.g);
  comp = { hm, x: p.x + 1.2, z: p.z + 1.2, y: p.y, ry: 0, inCar: null, talkT: rnd(25, 40), stopT: 0 }; hm.g.position.set(comp.x, comp.y, comp.z);
}
function endCompanion() { if (!comp) return; if (comp.hm.g.parent) comp.hm.g.parent.remove(comp.hm.g); comp = null; }
const DRIVE_L = ['Mets la radio ! Non, pas celle-là… voilà, celle-là !', 'Attention au bus TL, il ne te laissera pas passer.', 'Tu conduis comme un pilote. Un peu trop, même.', 'Regarde, la cathédrale toute illuminée…', 'On s’arrête prendre un café quelque part ?', 'J’adore quand on roule comme ça, sans but.'];
function compTick(dt) {
  const m = st(); if (!comp) { if (m.with && !inHome() && S.state === 'play') startCompanion(); return; }
  if (!m.with || inHome()) { endCompanion(); return; }
  const p = A.pl, hm = comp.hm, car = p.car;
  if (car) {
    if (comp.inCar !== car) { comp.inCar = car; car.g.add(hm.g); if (car.bike) hm.g.position.set(0, .62, -.66); else hm.g.position.set(-.42, .28, -.12); hm.g.rotation.set(0, 0, 0); if (car === myCar && m.dest) gps(); }
    animate(hm, 'sit', dt);
    comp.talkT -= dt; if (comp.talkT < 0 && Math.abs(car.speed) > 3) { comp.talkT = rnd(30, 55); A.toast('Leïla : ' + pick(DRIVE_L)); bump('fun', 5); }
    // arrivée en voiture : on s'arrête près du lieu choisi
    const d = m.dest && DESTS().find(x => x.id === m.dest), q = d && d.where && d.where();
    if (q && Math.hypot(car.x - q.x, car.z - q.z) < 45 && Math.abs(car.speed) < 1.5) { comp.stopT += dt; if (comp.stopT > 1 && !dialogOpen()) { comp.stopT = 0; A.exitCar && A.exitCar(); arrive(d); } } else comp.stopT = 0;
    return;
  }
  if (comp.inCar) { const c = comp.inCar; comp.inCar = null; scene.add(hm.g); comp.x = c.x - Math.cos(c.h) * -2.2; comp.z = c.z + Math.sin(c.h) * -2.2; comp.y = groundAt(comp.x, comp.z, c.y + 1); }
  // à pied : elle te suit à un mètre et demi
  const dx = p.x - comp.x, dz = p.z - comp.z, d = Math.hypot(dx, dz);
  if (d > 30 || Math.abs(p.y - comp.y) > 8 && !p.fly) { comp.x = p.x - Math.sin(p.h || 0) * 1.4; comp.z = p.z - Math.cos(p.h || 0) * 1.4; comp.y = p.y; }
  let anim = 'idle';
  if (d > 1.8 && !p.fly) { const v = Math.min(d > 6 ? 6.5 : d > 3.5 ? 4.6 : 1.6, (d - 1.5) * 3), s = Math.min(d - 1.5, v * dt); comp.x += dx / d * s; comp.z += dz / d * s; comp.ry = Math.atan2(dx, dz); anim = v > 4 ? 'run' : 'walk'; }
  else if (d < 4) comp.ry += (Math.atan2(dx, dz) - comp.ry) * Math.min(1, dt * 3);
  comp.y += (groundAt(comp.x, comp.z, comp.y + 1) - comp.y) * Math.min(1, dt * 12);
  hm.g.position.set(comp.x, comp.y, comp.z); hm.g.rotation.set(0, comp.ry, 0); animate(hm, dialogOpen() && d < 4 ? 'talk' : anim, dt, anim === 'walk' ? 1.1 : 1);
  // arrivée à pied
  const de = m.dest && DESTS().find(x => x.id === m.dest), q = de && de.where && de.where();
  if (q && Math.hypot(p.x - q.x, p.z - q.z) < 22 && !dialogOpen() && !A.busyUI()) arrive(de);
}

// ------------------------------------------------------------------ nos deux chats
let cats = [];
function catTex(fur, stripe, belly, pat) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  const hx = n => '#' + n.toString(16).padStart(6, '0');
  x.fillStyle = hx(fur); x.fillRect(0, 0, 128, 64); x.fillStyle = hx(stripe);
  if (pat === 'siam') { const gr = x.createLinearGradient(0, 0, 0, 40); gr.addColorStop(0, 'rgba(120,90,70,.35)'); gr.addColorStop(1, 'rgba(120,90,70,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 40); }
  if (pat === 'tux') { x.fillStyle = hx(belly); x.beginPath(); x.ellipse(64, 64, 70, 26, 0, 0, 7); x.fill(); }
  if (!pat) for (let i = 0; i < 9; i++) { const X = 6 + i * 14; x.beginPath(); x.moveTo(X, 0); x.quadraticCurveTo(X + 6, 18, X - 2, 30); x.lineTo(X + 3, 30); x.quadraticCurveTo(X + 10, 18, X + 6, 0); x.fill(); }
  x.fillStyle = hx(belly); x.fillRect(0, 46, 128, 18);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeCat(g, C, i) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); g.add(root);
  const fur = new THREE.MeshStandardMaterial({ map: catTex(C.fur, C.stripe, C.belly, C.pat), roughness: .95 }), plain = std(C.fur, { r: .95 }), bel = std(C.belly, { r: .95 }), pink = std(0xf0a0b0, { r: .6 });
  const siam = C.pat === 'siam', pt = std(C.stripe, { r: .95 }), ext = siam ? pt : plain; // siamoise : oreilles, masque, pattes et queue foncés
  const torso = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), fur); torso.scale.set(1, .95, 1.9); torso.position.set(0, .2, 0); body.add(torso);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 10), bel); chest.position.set(0, .2, .17); body.add(chest);
  const head = new THREE.Group(); head.position.set(0, .31, .25); body.add(head);
  const sk = new THREE.Mesh(new THREE.SphereGeometry(.085, 16, 12), plain); sk.scale.set(1.08, .95, 1); head.add(sk);
  const muz = new THREE.Mesh(new THREE.SphereGeometry(.042, 10, 8), siam ? pt : bel); muz.scale.set(1.2, .8, 1); muz.position.set(0, -.025, .065); head.add(muz);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.012, 6, 5), pink); nose.position.set(0, -.008, .105); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.035, .07, 4), ext); ear.position.set(s * .05, .075, -.005); ear.rotation.set(-.1, 0, -s * .3); head.add(ear);
    const ein = new THREE.Mesh(new THREE.ConeGeometry(.02, .045, 4), pink); ein.position.set(s * .05, .07, .006); ein.rotation.set(-.1, 0, -s * .3); head.add(ein);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.016, 8, 6), new THREE.MeshStandardMaterial({ color: C.eye, emissive: C.eye, emissiveIntensity: .25, roughness: .2 })); eye.position.set(s * .033, .015, .074); head.add(eye);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(.008, 6, 5), std(0x111111)); pup.scale.set(.5, 1.2, .5); pup.position.set(s * .034, .015, .088); head.add(pup);
    for (const k of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.0015, .0015, .09, 3), std(0xffffff)); w.rotation.z = Math.PI / 2 + k * .15; w.position.set(s * .07, -.02 + k * .008, .09); head.add(w); }
  }
  const legs = [];
  for (const [x, z] of [[-.06, .16], [.06, .16], [-.06, -.15], [.06, -.15]]) { const l = new THREE.Group(); l.position.set(x, .17, z); const m = new THREE.Mesh(new THREE.CylinderGeometry(.022, .018, .17, 8), ext); m.position.y = -.085; l.add(m); const paw = new THREE.Mesh(new THREE.SphereGeometry(.024, 8, 6), siam ? pt : bel); paw.position.set(0, -.165, .01); l.add(paw); body.add(l); legs.push(l); }
  const tail = []; let par = body, tx = 0, ty = .24, tz = -.24;
  for (let k = 0; k < 6; k++) { const seg = new THREE.Group(); seg.position.set(tx, ty, tz); par.add(seg); const m = new THREE.Mesh(new THREE.CylinderGeometry(.02 - k * .0015, .022 - k * .0015, .07, 6), siam || k > 3 && !C.pat ? pt : C.pat === 'tux' && k > 4 ? bel : plain); m.position.y = .035; seg.add(m); tail.push(seg); par = seg; tx = 0; ty = .07; tz = 0; }
  tail[0].rotation.x = -.9;
  const c = { i, C, root, body, head, legs, tail, x: 0, z: 0, y: AY, ry: 0, mode: 'idle', t: rnd(2, 6), pts: [], ph: rnd(0, 6), h: 0, mood: 0, s: i ? 1.05 : .95 };
  root.scale.setScalar(c.s); return c;
}
// endroits préférés des chats : h = hauteur (saut)
const CSP = [
  { x: .3, z: 4.25, h: 1.36, k: 'arbre', sleep: true }, { x: .55, z: 4.4, h: .82, k: 'arbre' }, { x: 2.3, z: -.3, h: .15, k: 'panier', sleep: true },
  { x: -.1, z: -1.0, h: .46, k: 'canape', sleep: true }, { x: 1.4, z: -.9, h: .46, k: 'canape', sleep: true }, { x: 6.6, z: -1.8, h: .58, k: 'lit', sleep: true },
  { x: -7.08, z: .7, h: 0, k: 'gamelle' }, { x: -1.0, z: 2.6, h: 0, k: 'soleil', sleep: true }, { x: 3.0, z: 3.9, h: 0, k: 'baie' }, { x: -4.2, z: 2.2, h: 0, k: 'tapis' },
];
function placeCat(c, snap) { const s = pick(CSP); c.spot = s; if (snap) { c.x = s.x + rnd(-.1, .1); c.z = s.z + rnd(-.1, .1); c.h = s.h; c.pts = []; c.mode = s.sleep && Math.random() < .5 ? 'sleep' : 'sit'; c.t = rnd(8, 20); } }
function catTick(c, dt) {
  const p = A.pl; c.ph += dt; c.t -= dt;
  if (c.mode === 'walk' || c.mode === 'play') {
    if (c.mode === 'play' && c.t > 0 && !c.pts.length) { c.tx = (R.toy && Math.random() < .3) ? .5 : p.x + rnd(-1.5, 1.5); c.tz = p.z + rnd(-1.5, 1.5); c.pts = path({ x: c.x, z: c.z }, { x: c.tx, z: c.tz }); }
    if (c.h > 0) { c.h = Math.max(0, c.h - dt * 2.4); }
    const q = c.pts[0];
    if (q) { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz), v = c.mode === 'play' ? 2.6 : .9; if (d < .06) c.pts.shift(); else { const s = Math.min(d, v * dt); c.x += dx / d * s; c.z += dz / d * s; let da = Math.atan2(dx, dz) - c.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); c.ry += da * Math.min(1, dt * 8); } c.gait = v; }
    else if (c.mode === 'walk') { c.mode = 'jump'; c.jt = 0; }
    else if (c.t <= 0) { c.mode = 'walk'; c.spot = pick(CSP); c.pts = path({ x: c.x, z: c.z }, c.spot); }
  } else if (c.mode === 'jump') { c.jt += dt * 2.2; c.h = c.spot.h * Math.min(1, c.jt) + Math.sin(Math.min(1, c.jt) * Math.PI) * .25; c.x += (c.spot.x - c.x) * Math.min(1, dt * 5); c.z += (c.spot.z - c.z) * Math.min(1, dt * 5); if (c.jt >= 1) { c.h = c.spot.h; c.mode = c.spot.sleep && Math.random() < .6 ? 'sleep' : c.spot.k === 'gamelle' ? 'eat' : 'sit'; c.t = c.mode === 'sleep' ? rnd(25, 60) : rnd(6, 16); if (c.mode === 'eat') { const ss = st().cats[c.i]; ss.faim = 100; } } }
  else if (c.t <= 0) {
    const s = st().cats[c.i]; c.mode = 'walk';
    if (c.C.pat === 'tux' && Math.random() < .3) { c.mode = 'play'; c.t = rnd(4, 7); c.pts = []; return; } // Adès, la tornade noir et blanc
    if (c.C.pat === 'siam' && s.faim < 65 && R.bowl.visible && Math.random() < .6) { c.spot = CSP.find(q => q.k === 'gamelle'); c.pts = path({ x: c.x, z: c.z }, c.spot); return; } // Mitsukette la croquette
    c.spot = s.faim < 40 && R.bowl.visible ? CSP.find(q => q.k === 'gamelle') : Math.random() < .25 && inHome() ? { x: p.x + rnd(-.6, .6), z: p.z + rnd(-.6, .6), h: 0, k: 'toi' } : pick(CSP);
    c.pts = path({ x: c.x, z: c.z }, c.spot);
  }
  if (c.mood > 0) c.mood -= dt;
  st().cats[c.i].faim = clamp(st().cats[c.i].faim - dt * (ENV.speed || 1 / 60) * 3, 0, 100);
  // pose
  const walking = (c.mode === 'walk' || c.mode === 'play') && c.pts.length, sitting = c.mode === 'sit' || c.mode === 'eat', sleeping = c.mode === 'sleep';
  const g = (c.gait || 1) * 9, ph = c.ph * g;
  c.root.position.set(c.x, AY + c.h, c.z); c.root.rotation.y = c.ry;
  c.legs.forEach((l, k) => { l.rotation.x = walking ? Math.sin(ph + (k === 0 || k === 3 ? 0 : Math.PI)) * .55 : sitting && k < 2 ? 0 : sitting ? -1.2 : sleeping ? -1.4 : 0; l.visible = !sleeping || k < 2; });
  c.body.position.y = sleeping ? -.12 : sitting ? -.02 : walking ? Math.abs(Math.sin(ph)) * .01 : 0;
  c.body.rotation.x = sitting ? -.5 : 0; c.body.rotation.z = sleeping ? .5 : 0;
  c.head.rotation.x = c.mode === 'eat' ? .7 + Math.sin(c.ph * 9) * .08 : sleeping ? .25 : sitting ? .45 : 0;
  if (!sleeping && !walking && Math.hypot(p.x - c.x, p.z - c.z) < 4) { const a = Math.atan2(p.x - c.x, p.z - c.z) - c.ry; c.head.rotation.y = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -.9, .9); } else c.head.rotation.y *= .9;
  c.tail.forEach((t, k) => { t.rotation.z = Math.sin(c.ph * (c.mood > 0 ? 6 : 2) + k * .6) * (sleeping ? .05 : .22); if (k) t.rotation.x = sleeping ? -.25 : walking ? .12 : .18 + (c.mood > 0 ? -.1 : 0); });
  c.tail[0].rotation.x = sleeping ? -1.6 : sitting ? -2.2 : c.mood > 0 ? -.2 : -.9;
  // petits miaulements
  if (!sleeping && Math.random() < dt * .012 && Math.hypot(p.x - c.x, p.z - c.z) < 6) meow(c.i ? .82 : 1.12);
}
function nearestCat(r) { const p = A.pl; let b = null, bd = r; for (const c of cats) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < bd && c.h < .9) { bd = d; b = c; } } return b; }
function petCat(c) { const n = st().cats[c.i].name; c.mode = c.mode === 'sleep' ? 'sleep' : 'sit'; c.t = 8; c.mood = 6; purr(2.5); puff('💗', c.x, AY + c.h + .5, c.z, 3); A.toast(pick(['🐈 ' + n + ' ronronne comme un petit moteur', '🐈 ' + n + ' te donne un coup de tête affectueux', '🐈 ' + n + ' s’étire et te regarde avec amour', '🐈 ' + n + ' se roule sur le dos. Piège ou câlin ?'])); bump('fun', 3); }
function feedCats() { for (const c of st().cats) c.faim = 100; R.bowl.visible = true; meow(1); setTimeout(() => meow(.85), 300); A.toast('🥫 Croquettes servies ! ' + st().cats.map(c => c.name).join(' et ') + ' arrivent en courant'); for (const c of cats) { c.mode = 'walk'; c.spot = CSP.find(q => q.k === 'gamelle'); c.pts = path({ x: c.x, z: c.z }, { x: c.spot.x + (c.i ? .3 : -.1), z: c.spot.z }); } }

// ------------------------------------------------------------------ tick de l'appartement (après celui d'appart.js)
function homeTick(dt) {
  if (!R || !inst) return false;
  const p = A.pl; inesTick(dt); for (const c of cats) catTick(c, dt); fxTick(dt); plushTick(dt); chezNousTick(dt);
  if (danceT > 0) { danceT -= dt; H.anim = 'dance'; if (danceT <= 0 && p.act === 'dance') p.act = 0; }
  if (seated) seatTick(dt);
  if (A.busyUI() || menuOpen() || document.getElementById('appart-console')) return true;
  const dI = Math.hypot(p.x - H.x, p.z - H.z);
  if (seated) { A.prompt('<b>E</b> ' + (H.sitWith ? '💗 Leïla · interagir' : R.tv.ch < 0 ? 'allumer la télé' : 'chaîne suivante'), H.sitWith ? inesMenu : () => ap().tvNext()); return true; }
  if (dI < 1.9 && H.anim !== 'lie') { A.prompt('<b>E</b> 💗 Leïla · interagir', inesMenu); return true; }
  if (dI < 2.2 && H.anim === 'lie') { A.prompt('<b>E</b> 💤 Leïla dort · lui faire un bisou sur le front', () => { love(2); hearts(); A.toast('Leïla sourit dans son sommeil'); }); return true; }
  const c = nearestCat(1.2); if (c) { const n = st().cats[c.i].name; A.prompt('<b>E</b> 🐈 caresser ' + n + (c.mode === 'sleep' ? ' (il dort)' : ''), () => petCat(c)); return true; }
  if (Math.hypot(p.x + 7.1, p.z - .4) < 1) { A.prompt('<b>E</b> 🥫 donner des croquettes aux chats', feedCats); return true; }
  if (Math.hypot(p.x - .55, p.z - 3.7) < .9) { A.prompt('<b>E</b> 🪶 jouer avec les chats (plumeau)', playCats); return true; }
  if (Math.hypot(p.x - SEAT_ME.x, p.z - (SEAT_ME.z - .75)) < .8 || Math.hypot(p.x - .6, p.z - 1.85 + 3.7) < .35) { A.prompt('<b>E</b> 🛋️ s’asseoir sur le canapé', sitDown); return true; }
  return false;
}

// ------------------------------------------------------------------ le garage du Petit-Chêne : toutes nos voitures et nos motos
// Toledo (9 déc.) : « toutes » les voitures sont à nous. Le garage range donc chaque véhicule ajouté au jeu après la v55
// (supercars, motos du fil « Intégrer les supercars et la moto ») sans rien régler : un id de MODELS absent de BASE_IDS
// est à nous. On peut aussi y ajouter ou retirer n'importe quel modèle depuis le tableau des clés.
const nv = n => n + ' véhicule' + (n > 1 ? 's' : '');
const BASE_IDS = new Set(['valmont', 'taxi', 'citadine', 'fourgon', 'break', 'pickup', 'berline', 'suv', 'coupe', 'sport', 'limo', 'scooter', 'roadster', 'trail', 'sportbike', 'chopper', 'volta', 'ruelle', 'ouchy', 'minibus', 'camion', 'bulle', 'familia', 'alpin', 'classique', 'voltpick', 'eclair', 'notre']);
let GSC = null, myCar = null, gate = undefined, gateRing = null, GL = null, gSig = '';
const fleetSt = () => { const m = st(); if (!m.fleet) m.fleet = { add: m.car && m.car.base && m.car.base !== CAR_DEFAULT.base ? [m.car.base] : [], hide: [], cols: {}, names: {} }; return m.fleet; };
const isOurs = k => k !== 'notre' && !k.startsWith('p_') && MODELS[k] && MODELS[k].name && !MODELS[k].npc && !MODELS[k].noGarage;
function fleetIds() {
  const F = fleetSt(), auto = Object.keys(MODELS).filter(k => !BASE_IDS.has(k) && isOurs(k));
  let ids = [...new Set([...auto, ...F.add])].filter(k => MODELS[k] && !F.hide.includes(k));
  if (!ids.length) { const b = MODELS[st().car.base] ? st().car.base : CAR_DEFAULT.base; ids = [b]; }
  return ids.filter(k => !MODELS[k].bike).concat(ids.filter(k => MODELS[k].bike)); // voitures d'abord, motos ensuite
}
const carCol = k => { const F = fleetSt(); return F.cols[k] ?? (k === st().car.base && st().car.col != null ? st().car.col : null) ?? MODELS[k].col ?? 0x3d4248; };
const carName = k => { const F = fleetSt(); return F.names[k] || (MODELS[k] ? MODELS[k].name : 'Notre voiture'); };
const carIco = k => MODELS[k] && MODELS[k].bike ? '🏍️' : '🏎️';
function selectCar(k) { const m = st(); m.car = { base: k, col: carCol(k), name: carName(k) }; carModel(); }
function carModel() { // « notre » reste défini (anciennes sauvegardes, téléphone) ; chaque véhicule du garage est aussi à nous dans le téléphone
  const m = st(), base = MODELS[m.car.base] ? m.car.base : CAR_DEFAULT.base;
  MODELS.notre = { ...MODELS[base], name: m.car.name, price: 0, dealer: null, col: m.car.col };
  try { const ps = phoneState(); for (const k of ['notre', ...fleetIds()]) { if (!ps.garage.includes(k)) ps.garage.push(k); ps.paint[k] = k === 'notre' ? m.car.col : carCol(k); } } catch (e) {}
  return base;
}
// plan du garage : 2 rangées de places de 3 m face à l'allée centrale ; 2 motos par place ; le garage s'élargit s'il le faut
function layout() {
  const narrow = k => MODELS[k].bike && (MODELS[k].wid || .7) < 1, ids = fleetIds(), cars = ids.filter(k => !narrow(k)), bikes = ids.filter(narrow); // le side-car (large) prend une place entière
  const need = cars.length + Math.ceil(bikes.length / 2), cols = Math.max(8, Math.ceil((need + 2) / 2)) + (Math.max(8, Math.ceil((need + 2) / 2)) % 2), SP = 3.1;
  const WX = cols * SP / 2 + 1.6, DZ = 9.5, slots = [];
  for (let i = 0; i < cols; i++) slots.push({ x: (i - (cols - 1) / 2) * SP, z: -DZ + 2.9, ry: 0 });
  for (let i = 0; i < cols; i++) { const x = (i - (cols - 1) / 2) * SP; if (Math.abs(x) > 3) slots.push({ x, z: DZ - 2.9, ry: Math.PI }); }
  const spots = []; let s = 0;
  for (const k of cars) if (slots[s]) spots.push({ k, ...slots[s++] });
  for (let b = 0; b < bikes.length; b += 2) { const sl = slots[s++]; if (!sl) break; for (let j = 0; j < 2 && bikes[b + j]; j++) spots.push({ k: bikes[b + j], x: sl.x + (bikes[b + 1] ? (j ? .7 : -.7) : 0), z: sl.z, ry: sl.ry, bike: true }); }
  return { ids, WX, DZ, HH: 3.2, SP, slots, spots, cols, door: { x: -WX + 1.2, z: 0 } };
}
function buildGarage(sc) {
  const g = new THREE.Group(); g.name = 'garage-petit-chene'; scene.add(g); g.visible = false;
  Object.assign(sc, { g, solids: [], piers: [] });
  layoutGarage(sc);
  sc.onTick = dt => garageTick(sc, dt);
  sc.onEnter = () => { if (sig() !== gSig) layoutGarage(sc); if (A.setObjective) A.setObjective('Garage · ' + nv(GL.spots.length), 'À la maison'); };
  sc.onLeave = () => { if (A.setObjective) A.setObjective('Explore Lausanne', 'Objectif'); };
  return sc;
}
const sig = () => { const F = fleetSt(); return fleetIds().map(k => k + ':' + carCol(k)).join(',') + '|' + Object.keys(F.names).length; };
function disposeTree(o) { if (o.userData.car) return; o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.isSprite && c.material.map) c.material.map.dispose(); }); }
function layoutGarage(sc) {
  const g = sc.g; for (const c of [...g.children]) { g.remove(c); disposeTree(c); }
  const solids = sc.solids; solids.length = 0;
  const L = GL = layout(); gSig = sig(); const { WX, DZ, HH } = L;
  const box = (w, h, d, c, x, y, z, solid) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c.isMaterial ? c : std(c)); m.position.set(x, GY + y + h / 2, z); g.add(m); if (solid) solids.push({ x, z, hw: w / 2 + .1, hd: d / 2 + .1, fixed: true }); return m; };
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#6e7074'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = 96 + Math.random() * 40 | 0; x.fillStyle = `rgba(${v},${v},${v + 4},.35)`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const ft = new THREE.CanvasTexture(cv); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(WX / 2, DZ / 2); ft.colorSpace = THREE.SRGBColorSpace;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(WX * 2, DZ * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ft, roughness: .55, metalness: .1 })); fl.position.y = GY; g.add(fl); // sol époxy un peu brillant
  const wall = std(0xdedad2, { r: .95 });
  for (const [w, px, pz, ry] of [[WX * 2, 0, -DZ, 0], [DZ * 2, -WX, 0, Math.PI / 2], [DZ * 2, WX, 0, -Math.PI / 2], [WX * 2, 0, DZ, Math.PI]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, HH), wall); p.position.set(px, GY + HH / 2, pz); p.rotation.y = ry; g.add(p); }
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(WX * 2, DZ * 2).rotateX(Math.PI / 2), std(0x9a9a9c)); ce.position.y = GY + HH; g.add(ce);
  box(WX * 2, .9, .05, 0x1a1a1e, 0, 0, -DZ + .03); box(WX * 2, .9, .05, 0x1a1a1e, 0, 0, DZ - .03); box(WX * 2, .08, .06, 0xff9ac8, 0, .9, -DZ + .04); box(WX * 2, .08, .06, 0xff9ac8, 0, .9, DZ - .04); // soubassement noir et filet rose
  solids.push({ x: 0, z: -DZ - .2, hw: WX, hd: .35, fixed: true }, { x: 0, z: DZ + .2, hw: WX, hd: .35, fixed: true }, { x: -WX - .2, z: 0, hw: .35, hd: DZ, fixed: true }, { x: WX + .2, z: 0, hw: .35, hd: DZ, fixed: true });
  // places marquées et numérotées, piliers entre les places, rampes de néons
  L.slots.forEach((s, i) => { for (const dx of [-L.SP / 2, L.SP / 2]) box(.1, .01, 5, 0xf4f4f4, s.x + dx, 0, s.z); const n = new THREE.Mesh(new THREE.PlaneGeometry(.7, .7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: numTex(i + 1), transparent: true })); n.position.set(s.x, GY + .012, s.z + (s.ry ? -2.9 : 2.9)); n.rotation.y = s.ry; g.add(n); });
  for (let i = 0; i <= L.cols; i += 2) { const px = (i - L.cols / 2) * L.SP; if (Math.abs(px) < WX - 1) for (const pz of [-DZ + 5.6, DZ - 5.6]) box(.42, HH, .42, 0xbdbab2, px, 0, pz, true); }
  const emi = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f4ff, emissiveIntensity: 1.3 });
  for (const s of L.slots) box(1.6, .04, .1, emi, s.x, HH - .1, s.z);
  for (let px = -WX + 4; px < WX - 2; px += 8) { const l = new THREE.PointLight(0xe8f4ff, 1.5, 16, 1.2); l.position.set(px, GY + HH - .3, 0); g.add(l); if (g.children.filter(c => c.isPointLight).length >= 4) break; }
  g.add(new THREE.HemisphereLight(0xf4f6ff, 0x50504c, 1.0));
  // nos véhicules
  sc.cars = [];
  for (const s of L.spots) {
    try { const c = makeCar(s.k, carCol(s.k)); c.g.userData.car = true; c.g.position.set(s.x, GY, s.z); c.g.rotation.y = s.ry; g.add(c.g); sc.cars.push({ ...s, mesh: c }); solids.push({ x: s.x, z: s.z, hw: s.bike ? .4 : MODELS[s.k].bike ? .9 : Math.min(1.2, (MODELS[s.k].wid || 1.9) / 2 + .05), hd: s.bike || MODELS[s.k].bike ? 1.1 : Math.min(2.7, (MODELS[s.k].len || 4.6) / 2 + .05), fixed: true }); }
    catch (e) { console.warn('garage véhicule', s.k, e); }
  }
  // tableau des clés, établi, pneus
  box(.06, 1.1, 1.6, 0x3a2a22, -WX + .04, 1.0, -2.6); for (let i = 0; i < Math.min(14, L.spots.length); i++) box(.05, .09, .05, i % 3 ? 0xd8d8d8 : 0xff9ac8, -WX + .1, 1.75 - Math.floor(i / 7) * .35, -3.2 + (i % 7) * .2);
  const lk = label('🔑 Tableau des clés', '#ffd36a', 'rgba(20,10,20,.85)', 2.2); lk.position.set(-WX + .4, GY + 2.45, -2.6); g.add(lk);
  box(2.2, .9, .6, 0x5a4a3a, WX - 1.6, 0, -.8, true); box(.05, 1.2, 2.2, 0x8a8a8a, WX - .04, 1.1, -.8); for (let k = 0; k < 6; k++) box(.05, .25, .05, 0x2a2a2a, WX - .1, 1.5, -1.7 + k * .35);
  for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(.32, .12, 8, 18), std(0x1a1a1a, { r: .9 })); t.rotation.x = Math.PI / 2; t.position.set(WX - .6, GY + .12 + k * .24, 2.2); g.add(t); }
  solids.push({ x: WX - .6, z: 2.2, r: .5, y0: GY, top: GY + 1 });
  // portes : escalier (vers l'appartement) et portail (vers la rue)
  box(.12, 2.2, 1.1, 0x3a6a4a, -WX + .06, 0, 1.6); const l1 = label('Escalier · Chez nous', '#ff9ac8', 'rgba(10,14,22,.85)', 2.6); l1.position.set(-WX + .4, GY + 2.6, 1.6); g.add(l1);
  box(4.2, 2.6, .12, 0x6a6e74, 0, 0, DZ - .06); for (let k = 0; k < 10; k++) box(4.2, .03, .14, 0x4a4e54, 0, .2 + k * .25, DZ - .07);
  const l2 = label('Sortie · Rue du Petit-Chêne', '#ffd36a', 'rgba(20,10,20,.85)', 2.8); l2.position.set(0, GY + 2.95, DZ - .4); g.add(l2);
  const l3 = label('Notre garage · Petit-Chêne 17', '#ffffff', 'rgba(20,40,90,.9)', 3.6); l3.position.set(0, GY + 2.75, -DZ + .3); g.add(l3);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.05, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff9ac8, transparent: true, opacity: .5, depthWrite: false })); ring.visible = false; ring.position.y = GY + .02; g.add(ring); sc.ring = ring;
  const inRoom = (px, pz) => Math.abs(px) < WX - .2 && Math.abs(pz) < DZ - .2;
  wallsForCamera(solids, GY, HH);
  Object.assign(sc, { spawn: { ...L.door }, door: { ...L.door }, floor: (px, pz) => inRoom(px, pz) ? GY : null, hAt: (px, pz) => inRoom(px, pz) ? 1 : null });
}
function numTex(n) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#f4f4f4'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 32, 34); return new THREE.CanvasTexture(c); }
function nearCar(sc) { const p = A.pl; let b = null, bd = 1e9; for (const c of sc.cars || []) { const d = Math.hypot(p.x - c.x, p.z - c.z), r = c.bike ? 1.7 : 3.1; if (d < r && d < bd) { bd = d; b = c; } } return b; }
function garageTick(sc, dt) {
  compTick(dt); fxTick(dt);
  const p = A.pl, L = GL; if (!L) return true;
  const c = nearCar(sc);
  if (sc.ring) { sc.ring.visible = !!c; if (c) { sc.ring.position.x = c.x; sc.ring.position.z = c.z; const r = c.bike ? .6 : 1; sc.ring.scale.set(r, 1, r * 1.35); sc.ring.material.opacity = .3 + Math.abs(Math.sin(performance.now() / 600)) * .35; } }
  if (A.busyUI() || menuOpen()) return true;
  if (Math.hypot(p.x - (-L.WX + .9), p.z - 1.6) < 1.4) { A.prompt('<b>E</b> monter à l’appartement · Chez nous', () => goHomeFrom()); return true; }
  if (Math.abs(p.x) < 2.2 && p.z > L.DZ - 1.5) { A.prompt('<b>E</b> sortir à pied · Rue du Petit-Chêne', () => toStreet()); return true; }
  if (Math.hypot(p.x - (-L.WX + .9), p.z + 2.6) < 1.5) { A.prompt('<b>E</b> 🔑 Tableau des clés · ' + nv(L.spots.length), keysMenu); return true; }
  if (c) { A.prompt('<b>E</b> ' + carIco(c.k) + ' ' + carName(c.k) + (st().with ? ' · partir avec Leïla' : ' · la prendre'), () => carMenu(c.k)); return true; }
  return true;
}
function keysMenu() {
  const m = st(), ids = fleetIds(), box = overlay('🔑 Nos véhicules', ids.length + ' au garage du Petit-Chêne'), g = grid(box);
  for (const k of ids) btn(g, carIco(k), carName(k), (k === m.car.base ? '✅ la dernière prise · ' : '') + (MODELS[k].maxV ? Math.round(MODELS[k].maxV * 3.6) + ' km/h' : ''), () => carMenu(k));
  const t = document.createElement('div'); t.style.cssText = 'margin-top:10px;font-weight:700;color:#ffd0e6'; t.textContent = 'GÉRER'; box.appendChild(t); const g2 = grid(box);
  btn(g2, '➕', 'Ajouter un véhicule', 'n’importe quel modèle du jeu', fleetPicker);
  if (!m.with) btn(g2, '💗', 'Appeler Leïla', 'elle descend te rejoindre', inesComes);
}
function inesComes() { const m = st(); m.with = true; startCompanion(); comp.x = A.pl.x - 1.5; comp.z = A.pl.z + .8; comp.y = GY; say([I_(pick(['J’arrive ! … Voilà. On prend laquelle aujourd’hui ?', 'Me voilà ! Laisse-moi choisir… non, choisis, toi.']))]); love(2); keep(); }
function carMenu(k) {
  const m = st(), box = overlay(carIco(k) + ' ' + carName(k), MODELS[k].name + ' · notre garage'), g = grid(box);
  btn(g, '🛣️', m.with ? 'Partir avec Leïla' : 'Sortir avec', 'vers le centre de Lausanne', () => driveOut(k));
  if (!m.with) btn(g, '💗', 'Proposer à Leïla de venir', 'elle descend te rejoindre', inesComes);
  btn(g, '🎨', 'Couleur et nom', 'à notre goût', () => paintMenu(k));
  if (fleetIds().length > 1) btn(g, '📦', 'Ranger ailleurs', 'il quitte notre garage', () => { const F = fleetSt(); if (!F.hide.includes(k)) F.hide.push(k); F.add = F.add.filter(x => x !== k); keep(); if (GSC && GSC.g) layoutGarage(GSC); A.toast('📦 ' + carName(k) + ' rangé ailleurs (retour possible : Tableau des clés)'); closeMenu(); });
  btn(g, '🔑', 'Tableau des clés', 'tous nos véhicules', keysMenu);
}
function paintMenu(k) {
  const F = fleetSt(), box = overlay('🎨 ' + carName(k), MODELS[k].name);
  const t = document.createElement('div'); t.style.cssText = 'margin-top:6px;font-weight:700;color:#ffd0e6'; t.textContent = 'COULEUR'; box.appendChild(t);
  const row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-top:6px'; box.appendChild(row);
  const base = MODELS[k].col, cur = carCol(k);
  for (const [n, col] of [...(base != null ? [['D’origine', base]] : []), ...PAINTS, ['Gris anthracite', 0x3d4248], ['Bleu nuit', 0x1a2440], ['Bordeaux', 0x5a1420], ['Beige', 0xc8b890], ['Vert d’eau', 0x8ac0b0]]) {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', n); b.title = n;
    b.style.cssText = `width:40px;height:40px;border-radius:50%;border:${col === cur ? '3px solid #ff9ac8' : '2px solid #fff6'};background:#${col.toString(16).padStart(6, '0')}`;
    b.onclick = () => { F.cols[k] = col; if (st().car.base === k) selectCar(k); carModel(); if (GSC && GSC.g) layoutGarage(GSC); keep(); A.toast('🎨 ' + n); paintMenu(k); }; row.appendChild(b);
  }
  const nm = document.createElement('div'); nm.style.cssText = 'display:flex;gap:6px;margin-top:10px'; box.appendChild(nm);
  const inp = document.createElement('input'); inp.value = carName(k); inp.maxLength = 28; inp.setAttribute('aria-label', 'Nom du véhicule'); inp.style.cssText = 'flex:1;min-width:0;padding:8px;border-radius:8px;border:1px solid #ff9ac8;background:#2a1e2c;color:#fff;font:inherit'; nm.appendChild(inp);
  const ok = document.createElement('button'); ok.type = 'button'; ok.textContent = 'Nommer'; ok.style.cssText = 'padding:8px 12px;border:0;border-radius:8px;background:#ff9ac8;color:#1a0e16;font:inherit;font-weight:700'; nm.appendChild(ok);
  ok.onclick = () => { const v = (inp.value || '').trim().slice(0, 28); if (v && v !== MODELS[k].name) F.names[k] = v; else delete F.names[k]; if (st().car.base === k) selectCar(k); keep(); A.toast(carIco(k) + ' ' + carName(k)); paintMenu(k); };
  const g = grid(box); btn(g, '↩️', 'Retour', carName(k), () => carMenu(k));
}
function fleetPicker() {
  const F = fleetSt(), have = new Set(fleetIds()), box = overlay('➕ Ajouter au garage', 'tous les modèles du jeu'), g = grid(box);
  const L = Object.entries(MODELS).filter(([k]) => isOurs(k)).sort((a, b) => (!!a[1].bike - !!b[1].bike) || ((b[1].maxV || 0) - (a[1].maxV || 0)));
  for (const [k, M] of L) btn(g, have.has(k) ? '✅' : M.bike ? '🏍️' : '🚘', M.name, have.has(k) ? 'déjà chez nous' : 'l’ajouter', () => {
    if (have.has(k)) { carMenu(k); return; }
    F.hide = F.hide.filter(x => x !== k); if (!F.add.includes(k)) F.add.push(k); carModel(); keep(); if (GSC && GSC.g) layoutGarage(GSC); A.toast((M.bike ? '🏍️ ' : '🚘 ') + M.name + ' rejoint notre garage'); fleetPicker();
  });
}
const carPicker = () => keysMenu(); // ancien nom (debug, v55)
export async function goGarage(withInes) {
  if (WANTED.level > 0) { A.toast('La Garde Lémanique te suit : sème-la avant de descendre au garage', true); return; }
  const m = st(); if (withInes) m.with = true; standUp();
  fade(true); await wait(450);
  if (GSC && GSC.g && sig() !== gSig) layoutGarage(GSC);
  const L = layout(), sc = await goTo('garage', { x: L.door.x, z: L.door.z }); if (A.setYaw) A.setYaw(-Math.PI / 2);
  if (m.with) { startCompanion(); comp.x = L.door.x + .6; comp.z = L.door.z - 1.2; comp.y = GY; }
  setTimeout(() => fade(false), 300); return sc;
}
async function goHomeFrom() { const m = st(); const w = m.with; try { await ap().goHome(); } catch (e) {} if (w) { m.with = false; H.x = -6.6; H.z = 3.0; H.pts = []; } }
async function toStreet() {
  fade(true); await wait(450);
  try { const sc = await TRAINS_DBG.ensure('cff'); const d = ap().door; if (sc) { setupGate(sc); const q = gate ? { x: gate.x + gate.nx * 1.2, z: gate.z + gate.nz * 1.2 } : d ? { x: d.x + d.nx, z: d.z + d.nz } : sc.m2; TRAINS_DBG.place(sc, q); if (gate && A.setYaw) A.setYaw(Math.atan2(-gate.nx, -gate.nz)); for (const ms of [300, 900, 1800]) setTimeout(() => { const c = trCur(); if (!c || c.id !== 'cff') return; setupGate(sc); const d2 = ap().door, q2 = gate ? { x: gate.x + gate.nx * 1.2, z: gate.z + gate.nz * 1.2 } : d2 ? { x: d2.x + d2.nx, z: d2.z + d2.nz } : null, p = A.pl; if (q2 && Math.hypot(p.x - q2.x, p.z - q2.z) > 6) { TRAINS_DBG.place(sc, q2); if (gate && A.setYaw) A.setYaw(Math.atan2(-gate.nx, -gate.nz)); } }, ms); } } catch (e) { console.warn('garage rue', e); toLausanne(-200, W.play + 12, 'Lausanne · près de la gare'); }
  setTimeout(() => fade(false), 250);
}
async function driveOut(k) {
  const m = st(); k = k && MODELS[k] ? k : (MODELS[m.car.base] ? m.car.base : fleetIds()[0]); selectCar(k); closeMenu(); fade(true); await wait(500);
  toLausanne(-170, W.play - 6, null);
  let q = null; try { q = A.snapToCarRoad(-170, W.play - 12); } catch (e) {}
  if (!q) q = { x: A.pl.x, z: A.pl.z };
  if (myCar && CARS.includes(myCar) && myCar !== A.pl.car) { scene.remove(myCar.g); CARS.splice(CARS.indexOf(myCar), 1); }
  myCar = spawnCar(k, q.x, q.z, Math.PI, { color: carCol(k), owner: 'player' }); myCar.y = groundAt(q.x, q.z, (q.y ?? A.pl.y) + 2); placeCar(myCar, 0); try { attachHeadlight(myCar); } catch (e) {}
  try { window.__LZ.enterCar(myCar); } catch (e) { console.warn('voiture', e); }
  if (m.with) { startCompanion(); }
  await wait(300); fade(false);
  if (m.with) { if (m.dest) gps(); else say([I_(pick(MODELS[k].bike ? ['Accroche-toi… non, c’est moi qui m’accroche à toi !', 'Casque, blouson… et on file le long du lac !'] : ['On roule où le vent nous porte ? J’adore.', 'Direction… n’importe où, tant que c’est avec toi.', 'Fenêtres ouvertes, musique à fond. C’est parti !']))]); }
  A.toast(carIco(k) + ' ' + carName(k) + ' · sortie du garage du Petit-Chêne');
}
function gps() { const d = DESTS().find(x => x.id === st().dest); const q = d && d.where && d.where(); if (q && A.setMarker) { A.setMarker(q.x, q.z, 0xff9ac8); A.toast('📍 GPS : ' + d.n); } }
async function driveTogether() { const m = st(); m.with = true; m.dest = null; keep(); await goGarage(true); say([I_('Tout le garage est à nous… Tu prends laquelle ? Moi, je choisis la musique !')]); }

// portail du garage au pied de l'immeuble (quartier de la gare, à côté de la porte « Chez nous »)
function setupGate(sc) {
  if (gate !== undefined) return gate; const d = ap() && ap().door; if (!d) return null; gate = null;
  try {
    const tx = d.nz, tz = -d.nx; let best = null;
    for (const off of [6, -6, 8, -8, 4.5, -4.5]) { const x = d.x + tx * off, z = d.z + tz * off; const h = sc.hAt ? sc.hAt(x, z) : 1; if (h !== null && h >= .25 && !(sc.solids || []).some(s => s.poly && x > s.bb[0] && x < s.bb[1] && z > s.bb[2] && z < s.bb[3])) { best = { x, z, wx: d.wx + tx * off, wz: d.wz + tz * off, nx: d.nx, nz: d.nz }; break; } }
    if (!best) best = { x: d.x + tx * 6, z: d.z + tz * 6, wx: d.wx + tx * 6, wz: d.wz + tz * 6, nx: d.nx, nz: d.nz };
    const y = (sc.floor && sc.floor(best.x, best.z)) ?? d.y, ang = Math.atan2(best.nx, best.nz), g = new THREE.Group(); g.name = 'portail-garage';
    const fr = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.7, .18), std(0x2a2e34, { m: .5, r: .4 })); fr.position.set(best.wx, y + 1.35, best.wz); fr.rotation.y = ang; g.add(fr);
    const lf = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.4, .06), std(0x8a8e94, { m: .4, r: .5 })); lf.position.set(best.wx + best.nx * .08, y + 1.2, best.wz + best.nz * .08); lf.rotation.y = ang; g.add(lf);
    for (let k = 0; k < 8; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(2.9, .03, .08), std(0x6a6e74)); s.position.set(best.wx + best.nx * .11, y + .25 + k * .28, best.wz + best.nz * .11); s.rotation.y = ang; g.add(s); }
    const P = new THREE.Mesh(new THREE.CircleGeometry(.28, 20), new THREE.MeshBasicMaterial({ map: pTex() })); P.position.set(best.wx + best.nx * .2 + tx * 1.9, y + 2.2, best.wz + best.nz * .2 + tz * 1.9); P.rotation.y = ang; g.add(P);
    gateRing = new THREE.Mesh(new THREE.RingGeometry(.8, 1.05, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide })); gateRing.position.set(best.x, y + .06, best.z); g.add(gateRing);
    sc.g.add(g); gate = { ...best, y };
  } catch (e) { console.warn('portail garage', e); }
  return gate;
}
function pTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#1a5ab8'; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P', 32, 35); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function cffHook(sc) {
  compTick(1 / 60);
  const g = setupGate(sc); if (!g) return false; const p = A.pl;
  if (gateRing) gateRing.material.opacity = .35 + Math.abs(Math.sin(performance.now() / 600)) * .4;
  if (A.busyUI() || p.car || p.fly) return false;
  if (Math.hypot(p.x - g.x, p.z - g.z) < 1.7) { A.prompt('<b>E</b> 🚗 Garage · ' + fleetIds().length + ' véhicules (Petit-Chêne)', () => goGarage(false)); return true; }
  return false;
}

// ------------------------------------------------------------------ boucle
let last = 0, hooked = false;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
  if (!A || S.state !== 'play') return;
  if (!inst) install();
  if (!hooked) { try { const c = TRAINS_DBG.SC.cff; if (c && c.onTick) { hooked = true; const prev = c.onTick; c.onTick = dt => cffHook(c) || prev(dt); } } catch (e) {} }
  const cur = trCur();
  if (!cur || (cur.id !== 'cff' && cur.id !== 'garage' && cur.id !== 'appart')) compTick(dt);
  if (!inHome()) { fxTick(dt); if (seated) standUp(); if (menuEl && !(cur && cur.id === 'garage')) closeMenu(); }
}
export function initMaison(api) {
  try { const s = document.createElement('style'); s.id = 'maison-phone-css'; s.textContent = 'body.phoneon #prompt,body.phoneon #cov-hud{visibility:hidden!important}'; document.head.appendChild(s); } catch (e) {} // rien sous le téléphone ouvert
  A = api;
  GSC = registerScene('garage', { name: 'Parking du Petit-Chêne', Y: GY, build: sc => buildGarage(sc) });
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------ téléphone : app Maison et voyages instantanés (phone.js appelle ces fonctions)
function TRV() {
  const c = st().cats.map(x => x.name).join(' et ');
  return [
    { id: 'home', ico: '🏠', n: 'Chez nous', sub: 'Leïla, ' + c + ' · Petit-Chêne 17', go: () => ap().goHome() },
    { id: 'garage', ico: '🚗', n: 'Notre garage', sub: nv(fleetIds().length) + ' · en bas de chez nous', go: () => goGarage(false) },
    { id: 'gate', ico: '🚉', n: 'Devant chez nous', sub: 'Rue du Petit-Chêne, à deux pas de la gare', go: () => toStreet() },
    { id: 'ouchy', ico: '⛵', n: 'Quais d’Ouchy', sub: 'le lac et les bateaux', go: () => goTo('ouchy') },
  ];
}
const atHome = () => { const c = trCur(); return c && c.id === 'appart'; };
function travelHtml(bl, esc) {
  return TRV().map(p => `<div class="ph-card"><div><b>${p.ico} ${esc(p.n)}</b><span>${esc(p.sub)}</span></div><button class="ph-btn" data-mgo="${p.id}" ${bl || (p.id === 'home' && atHome()) ? 'disabled' : ''} type="button">Y aller</button></div>`).join('');
}
function phoneHtml(bl, esc) {
  const m = st(), [e, md] = mood(), where = atHome() ? 'Elle est à la maison avec toi.' : m.with ? 'Elle est avec toi.' : 'Elle t’attend à la maison.';
  return `<div class="ph-card big"><small>Leïla · ${esc(loveName())}</small><span>${e} ${esc(md)}. ${esc(where)}</span></div>` +
    `<div class="ph-card big"><small>Nos chats</small><span>🐈‍⬛ ${esc(m.cats[0].name)}, la tornade noir et blanc · 🐈 ${esc(m.cats[1].name)}, la croquette siamoise</span></div>` +
    (bl ? `<div class="ph-card big"><span class="neg">${esc(bl)}</span></div>` : '') + travelHtml(bl, esc);
}
async function travelGo(id) { const p = TRV().find(q => q.id === id); if (!p || WANTED.level > 0) return; closeMenu(); standUp(); try { await p.go(); A.toast('Voyage instantané : ' + p.n); } catch (e) { console.warn('voyage', e); } }
function travelTo(x, z) { closeMenu(); standUp(); if (trCur()) toLausanne(x, z, null); else A.teleport(x, z); }

// ------------------------------------------------------------------ icône « Chez nous » sur la mini-carte et la grande carte
function homeIcon(c, P, r, edge, id) {
  let q = null; const d = ap() && ap().door;
  if (id === 'cff' && d) q = { x: d.x, z: d.z }; else if (id === 'lausanne') q = { x: -170, z: W.play - 6 }; else return;
  let [x, y] = P(q.x, q.z), out = false; if (edge) { const l = Math.hypot(x, y); if (l > edge) { x *= edge / l; y *= edge / l; out = true; } }
  const R = r * 1.15; c.save(); c.translate(x, y); c.globalAlpha = out ? .85 : 1;
  c.fillStyle = '#ff9ac8'; c.strokeStyle = '#1a0e16'; c.lineWidth = R * .18; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#1a0e16'; c.beginPath(); c.moveTo(0, -R * .62); c.lineTo(R * .62, -R * .02); c.lineTo(R * .42, -R * .02); c.lineTo(R * .42, R * .55); c.lineTo(-R * .42, R * .55); c.lineTo(-R * .42, -R * .02); c.lineTo(-R * .62, -R * .02); c.closePath(); c.fill();
  c.fillStyle = '#ff9ac8'; c.fillRect(-R * .12, R * .14, R * .24, R * .41);
  c.restore();
}
(window.__MAPX = window.__MAPX || []).push(homeIcon);
export const MAISON_DBG = { phoneHtml, travelHtml, travelGo, travelTo, st, H, get cats() { return cats; }, inesMenu, watchTogether, sortieMenu, goOut, DESTS, driveTogether, goGarage, driveOut, carPicker, keysMenu, carMenu, fleetIds, fleetPicker, get layout() { return GL; }, get garage() { return GSC; }, feedCats, playCats, petCat, get comp() { return comp; }, get myCar() { return myCar; }, get gate() { return gate; }, path, closeMenu, propose, standUp, sitDown, get seated() { return seated; } };
window.__MAISON = MAISON_DBG;
// v63 « Chez nous » : coin vinyle au salon et Carnet de Leïla au bureau (cahier de Toledo, 13 déc.). Modèles GLB originaux
// (assets/modeles3d/vinyle-*, casque-audio, carnet-leila, souvenir-*) ; aucune lumière ajoutée, la lumière de la pièce suffit.
const VIN = { on: false, plat: null, g: null, next: 0, bar: 0 };
const SOUV = { onde: null, photo: null, t: 0 };
function chezNous(parent) {
  // salon : platine et pochettes sur le meuble télé, casque posé sur l'accoudoir de la méridienne
  VIN.g = placeModel('vinyle-platine', parent, { x: 1.64, y: AY + .5, z: -4.7, rotY: 0 });
  placeModel('vinyle-pochettes', parent, { x: .85, y: AY + .5, z: -4.66, rotY: 0 });
  const cq = placeModel('casque-audio', parent, { x: CASQUE.x, y: AY + CASQUE.y, z: CASQUE.z }); cq.rotation.set(-Math.PI / 2, 0, CASQUE.ry, 'YXZ'); // posé à plat au bout de la méridienne
  R.items.push({ x: 1.64, z: -3.95, r: .65, t: () => VIN.on ? 'arrêter le vinyle' : 'mettre le vinyle · Quai d’Ouchy, 3 h du matin', f: toggleVinyl });
  // bureau : carnet ouvert à côté de l'ordinateur, billet du m2 entre les pages ; souvenirs selon l'histoire
  placeModel('carnet-leila', parent, { x: -2.13, y: AY + .79, z: 3.84, rotY: Math.PI - .22 });
  SOUV.onde = placeModel('souvenir-onde-noire', parent, { x: -3.08, y: AY + .79, z: 4.02, rotY: Math.PI + .12 });
  SOUV.photo = placeModel('souvenir-photo-leman', parent, { x: -3.15, y: AY + .79, z: 3.72, rotY: Math.PI - .2 });
  souvenirs();
}
const CASQUE = { x: 1.52, y: .53, z: -1.0, ry: .5 };
// les souvenirs suivent l'histoire déjà jouée (Carnet de Leïla : chapitres terminés ; ou Les Deux Serments), sans rien écrire dans la sauvegarde
function storyStep() {
  let n = 0;
  try { n = Math.max(n, arrState().done || 0); } catch (e) {}
  try { const sv = S.sup && S.sup.serm; if (sv && sv.ch) n = Math.max(n, sv.ch - 1); } catch (e) {}
  return n;
}
function souvenirs() { const n = storyStep(); if (SOUV.onde) SOUV.onde.visible = n >= 2; if (SOUV.photo) SOUV.photo.visible = n >= 3; }
// boucle instrumentale originale (lo-fi, 80 bpm, 4 mesures) jouée avec WebAudio ; jamais automatique
const CH = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], BASS = [41, 40, 38, 36];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function vNote(C, out, t, f, d, type, vol, cut) { const o = C.createOscillator(), g = C.createGain(), fl = C.createBiquadFilter(); o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .04); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(fl); fl.connect(g); g.connect(out); o.start(t); o.stop(t + d + .05); }
function vNoise(C, out, t, d, vol, f, type = 'highpass') { const b = C.createBuffer(1, Math.ceil(C.sampleRate * d), C.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3); const s = C.createBufferSource(), fl = C.createBiquadFilter(), g = C.createGain(); s.buffer = b; fl.type = type; fl.frequency.value = f; g.gain.value = vol; s.connect(fl); fl.connect(g); g.connect(out); s.start(t); }
function vKick(C, out, t) { const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + .12); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g); g.connect(out); o.start(t); o.stop(t + .32); }
function vBar(C, out, t, k) {
  const beat = 60 / 80, c = CH[k % 4];
  c.forEach((m, i) => vNote(C, out, t + i * .025, hz(m), beat * 3.6, 'triangle', .05, 1400));
  vNote(C, out, t + beat * 2.5, hz(c[3] + 12), beat * 1.2, 'sine', .035, 2400);
  vNote(C, out, t, hz(BASS[k % 4]), beat * 1.6, 'sine', .16, 400); vNote(C, out, t + beat * 2, hz(BASS[k % 4] + 7), beat * 1.4, 'sine', .12, 400);
  for (let b = 0; b < 4; b++) { if (b % 2 === 0) vKick(C, out, t + b * beat); else vNoise(C, out, t + b * beat, .18, .12, 1800, 'bandpass'); vNoise(C, out, t + b * beat + beat / 2, .05, .05, 7000); }
}
function vinylTick(dt) {
  if (VIN.g && !VIN.plat) VIN.plat = VIN.g.getObjectByName('plateau');
  if (VIN.plat && VIN.on) VIN.plat.rotation.y -= dt * 3.49; // 33⅓ tours/min
  if (!VIN.on) return; const C = ac(); if (!C || !VIN.out) return;
  while (VIN.next < C.currentTime + .6) { vBar(C, VIN.out, VIN.next, VIN.bar++); VIN.next += 4 * 60 / 80; }
}
function toggleVinyl() {
  const C = ac(); if (!C) { A.toast('🎵 Le son n’est pas disponible sur cet appareil.'); return; }
  if (VIN.on) { stopVinyl(); A.toast('🎵 Tu relèves le bras de la platine.'); return; }
  VIN.on = true; VIN.out = C.createGain(); VIN.out.gain.value = .55; VIN.out.connect(C.destination);
  // craquement du vinyle en fond
  const b = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() < .0009 ? (Math.random() - .5) * .9 : (Math.random() - .5) * .015;
  const cr = C.createBufferSource(); cr.buffer = b; cr.loop = true; const cg = C.createGain(); cg.gain.value = .5; cr.connect(cg); cg.connect(VIN.out); cr.start(); VIN.crackle = cr;
  VIN.next = C.currentTime + .25; VIN.bar = 0; A.toast('🎵 « Quai d’Ouchy, 3 h du matin » · Les Lucioles du Flon');
}
function stopVinyl() { VIN.on = false; try { if (VIN.out) { const C = ac(); VIN.out.gain.setTargetAtTime(0, C.currentTime, .08); const o = VIN.out; setTimeout(() => o.disconnect(), 500); } } catch (e) {} try { VIN.crackle && VIN.crackle.stop(); } catch (e) {} VIN.out = null; VIN.crackle = null; }
window.__CHEZNOUS = { VIN, SOUV, storyStep, PLU };
function chezNousTick(dt) { vinylTick(dt); SOUV.t -= (dt || .016); if (!(SOUV.t > 0)) { SOUV.t = 2; souvenirs(); } }
// v63 : objets du quotidien (modèles CC0 de Grab3D, envoyés par Toledo le 13 déc., allégés et regroupés en 2 paquets)
// salle de bain : tapis, serviettes, brosses à dents, dentifrice, savon, parfum, shampoing dans la douche… ; cuisine : bocaux, tarte, brioches.
// Les meubles de Leïla (Têtard Studio) ne bougent pas ; ces objets sont posés dessus, mesurés en jeu (hauteurs relevées par rayon).
const PACKS = {};
function pack(name) {
  return PACKS[name] ??= (async () => {
    const res = await fetch('assets/modeles3d/' + name + '.glb.b64.txt'); if (!res.ok) throw new Error(name + ' HTTP ' + res.status);
    const raw = atob((await res.text()).trim()), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const g = await new GLTFLoader().parseAsync(b.buffer, 'assets/modeles3d/'); g.scene.updateMatrixWorld(true); return g.scene;
  })().catch(e => { console.warn('paquet 3D', name, e); delete PACKS[name]; throw e; });
}
// pose l'objet « part » du paquet : bas de l'objet à y, centré en x/z
function packPart(pk, part, parent, x, y, z, ry = 0, s = 1) {
  const grp = new THREE.Group(); grp.position.set(x, AY + y, z); grp.rotation.y = ry; grp.scale.setScalar(s); parent.add(grp);
  pack(pk).then(sc => { const src = sc.getObjectByName(part); if (!src) return; const o = src.clone(true); o.position.set(0, 0, 0);
    const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()); o.position.set(-c.x, -b.min.y, -c.z); grp.add(o);
    o.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } }); }).catch(() => {});
  return grp;
}
function decoQuotidien(parent) {
  const S_ = 'sdb-pack', C_ = 'cuisine-pack', W = -Math.PI / 2;
  // salle de bain : plan de la vasque (h .86, x 7.5-7.95, z 1.1-1.9)
  packPart(S_, 'toothbrush-holder', parent, 7.83, .86, 1.18, W);
  packPart(S_, 'toothpaste', parent, 7.62, .86, 1.2, W + .4);
  packPart(S_, 'razor', parent, 7.87, .86, 1.36, W);
  packPart(S_, 'soap-bar', parent, 7.86, .86, 1.66, W);
  packPart(S_, 'soap-dispenser', parent, 7.84, .86, 1.83, W);
  packPart(S_, 'perfume-bottle', parent, 7.62, .86, 1.84, W - .3);
  // douche (fond à .09) : shampoing et gel dans le coin
  packPart(S_, 'shampoo-bottle', parent, 7.74, .09, 4.12, W);
  packPart(S_, 'pump-bottle', parent, 7.6, .09, 4.14, W + .5);
  // tapis devant la douche, pèse-personne contre le mur
  packPart(S_, 'bath-mat', parent, 6.42, .004, 3.8, Math.PI / 2);
  packPart(S_, 'bathroom-scale', parent, 7.7, 0, .72, W);
  // réservoir des toilettes (h .79) : pot de crème et brosse ; étagère en bois au-dessus avec les serviettes et le sèche-cheveux
  packPart(S_, 'cosmetic-jar', parent, 5.48, .79, 4.76, Math.PI);
  packPart(S_, 'hairbrush', parent, 5.72, .79, 4.75, Math.PI + .4);
  const wood = std(0xb08a5e, { r: .6 }), shelf = new THREE.Mesh(new THREE.BoxGeometry(.7, .03, .26), wood); shelf.position.set(5.6, AY + 1.45, 4.86); parent.add(shelf);
  for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.BoxGeometry(.025, .12, .2), wood); k.position.set(5.6 + s * .3, AY + 1.375, 4.88); parent.add(k); }
  packPart(S_, 'bath-towel', parent, 5.5, 1.465, 4.85, Math.PI);
  packPart(S_, 'hair-dryer', parent, 5.83, 1.465, 4.86, Math.PI + .3, .8);
  // cuisine : bocaux sur la commode (h .875), muffin près de la machine à café ; tarte et brioche sur la table (h .73)
  packPart(C_, 'cookie-jar', parent, -6.42, .875, -4.62, .3);
  packPart(C_, 'candy-jar', parent, -6.12, .875, -4.72, -.2);
  packPart(C_, 'muffin', parent, -6.6, .875, -4.42, 0);
  packPart(C_, 'cherry-pie', parent, -5.24, .73, -1.48, .2);
  packPart(C_, 'cinnamon-roll', parent, -5.25, .73, -1.08, 0);
  // chambre et salon : réveil et liseuse sur les tables de nuit, robot aspirateur à sa base près du meuble télé
  packPart('electro-pack', 'digital-alarm-clock', parent, 7.62, .62, -3.28, -Math.PI / 2 - .3);
  packPart('electro-pack', 'e-reader', parent, 7.64, .62, -.96, -Math.PI / 2 + .2);
  packPart('electro-pack', 'robot-vacuum', parent, 2.3, 0, -4.72, .2);
  // courses : sac posé près du frigo, boîte d'œufs sur le plan de l'évier, paquet de papier toilette à côté des WC
  packPart('courses-pack', 'grocery-bag', parent, -7.25, 0, -3.75, .5);
  packPart('courses-pack', 'egg-carton', parent, -4.05, .82, -4.62, .1);
  packPart('courses-pack', 'toilet-paper-pack', parent, 5.12, 0, 4.72, .3);
}
// v63 : l'appartement devient un vrai logement à pièces (demande de Toledo, 14 déc.) : entrée fermée, cuisine-séjour,
// salon, bureau en alcôve, chambre et salle de bain séparées par des cloisons avec encadrements et une vraie porte.
// Les meubles de Leïla ne bougent pas : les cloisons passent entre eux. Les chemins de Leïla et des chats sont recalculés.
const CLOISONS = [
  [3.8, -5, 3.8, -1.3],      // chambre / salon (derrière les commodes)
  [3.8, .15, 5.6, .15],      // chambre / salle de bain, à gauche de la porte
  [6.6, .15, 8, .15],        // … et à droite
  [4.6, .15, 4.6, 5],        // salle de bain / salon
  [-8, 1.2, -4.6, 1.2],      // entrée / salle à manger
  [-4.6, 2.6, -4.6, 5],      // entrée / bureau
  [-.55, 2.4, -.55, 5],      // bureau / salon
];
function cloisons(parent) {
  const T = .12, H = 2.8, wall = std(0xefe6d2, { r: .92 }), plinthe = std(0x3a2a1e, { r: .6 }), gold = std(0xc8a24a, { m: .5, r: .35 }), bois = std(0x5a3a24, { r: .55 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, AY + y, z); parent.add(o); return o; };
  for (const [x1, z1, x2, z2] of CLOISONS) {
    const along = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = Math.hypot(x2 - x1, z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const [w, d] = along ? [L, T] : [T, L], [wp, dp] = along ? [L, T + .03] : [T + .03, L];
    box(w, H, d, wall, cx, H / 2, cz); box(wp, .1, dp, plinthe, cx, .05, cz);
    for (const y of [.1, 2.45]) box(along ? L : T + .02, .03, along ? T + .02 : L, gold, cx, y, cz);
    SCA.solids.push({ x: cx, z: cz, hw: w / 2 + .1, hd: d / 2 + .1, fixed: true, y0: AY, top: AY + H + 4 });
  }
  // linteaux et encadrements des passages (bois foncé), imposte au-dessus de la porte de la salle de bain
  const cadre = (x1, z1, x2, z2, hD) => { const along = Math.abs(x2 - x1) > .01, L = Math.hypot(x2 - x1, z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    box(along ? L : T, H - hD, along ? T : L, wall, cx, hD + (H - hD) / 2, cz);
    box(along ? L + .16 : T + .05, .08, along ? T + .05 : L + .16, bois, cx, hD + .04, cz);
    for (const s of [-1, 1]) box(along ? .08 : T + .05, hD, along ? T + .05 : .08, bois, along ? cx + s * (L / 2 + .04) : cx, hD / 2, along ? cz : cz + s * (L / 2 + .04)); };
  cadre(5.6, .15, 6.6, .15, 2.1);     // porte de la salle de bain
  cadre(3.8, -1.3, 3.8, .15, 2.25);   // passage vers la chambre
  cadre(-4.6, 1.2, -4.6, 2.6, 2.25);  // passage de l'entrée
  // la porte de la salle de bain, ouverte contre le mur (charnière côté est)
  const porte = box(.04, 2.05, .86, std(0xf4f0e8, { r: .5 }), 6.6 - .03, 1.025, .15 + .06 + .43);
  box(.03, .03, .14, gold, 6.6 - .07, 1.0, .15 + .06 + .78);
  SCA.solids.push({ x: 6.55, z: .64, hw: .08, hd: .45, fixed: true, y0: AY, top: AY + 2.1 });
  // le tapis de l'entrée et une console avec un miroir pour l'entrée fermée
  box(.9, .78, .32, bois, -5.15, .39, 1.38); const mir = box(.7, .9, .03, std(0xcfe0ea, { m: .9, r: .08 }), -5.15, 1.55, 1.28); box(.78, .98, .02, gold, -5.15, 1.55, 1.265);
  SCA.solids.push({ x: -5.15, z: 1.38, hw: .55, hd: .3, fixed: true });
  packPart('electro-pack', 'digital-alarm-clock', parent, -5.35, .78, 1.38, 0, .9);
  // les chemins de Leïla et des chats tiennent compte des nouvelles cloisons
  buildGrid(SCA, [R.inesSolid]);
}
