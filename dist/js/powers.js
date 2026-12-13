// SuperSystem : mode Super-héros / Super-vilain posé par-dessus LAUSANNE, sans rien retirer du jeu mafia.
// Pouvoirs : vol, super-vitesse et impulsion, vision laser, souffle glacé, super-force (onde de choc, coup de poing),
// invulnérabilité partielle. Jauge d'énergie solaire, surchauffe, jauge Héros / Vilain, cape et emblème sur le joueur.
import { dressAngel, angelTick } from './heros.js';
import { THREE, scene, camera, clamp, lerp, rand, $ } from './core.js';
import { W, groundAt, solidAt, resolve } from './world.js';
import { S, addMoney } from './game.js';
import { CARS, placeCar, audioCtx } from './vehicle.js';
import { PEDS } from './npc.js';
import { HOSTILES, hitTarget } from './weapons.js';
import { addWanted, bumpWanted, WANTED } from './wanted.js';
import { charOf } from './chars.js';
import { ENV } from './env.js';
import { animate } from './human.js';
// v61 : l'appartement, le garage et les autres scènes d'intérieur comptent comme « dedans » pour le vol, la super-vitesse et l'impulsion
// (sinon Kaito file à 24-38 m/s dans 30 m², rebondit sur les murs et semble courir à l'envers)
const HOME_SCENES = ['appart', 'garage', 'qg', 'galerie', 'papa', 'maman', 'vapeur'];
const indoor = () => A.inside() || (typeof window.__TRCUR === 'function' && HOME_SCENES.includes(window.__TRCUR()));

let A = null;
const pl = () => A.pl;

// ------------------------------------------------------------------ personnages : pouvoir signature et noms de code
export const SUPER = {
  alanovic: { sig: 'force', sigName: 'Super-force', hero: 'Le Bouclier', villain: 'Le Bélier', col: 0xb3121f, vcol: 0x2a2a30,
    txt: 'Onde de choc deux fois plus large, encaisse 85 % des coups' },
  giuseppe: { sig: 'glace', sigName: 'Souffle glacé', hero: 'Givre', villain: 'Blizzard', col: 0x1d5fae, vcol: 0x0c2a3a,
    txt: 'Souffle glacé plus large, gel plus long, coûte moitié moins' },
  nicolas: { sig: 'vitesse', sigName: 'Super-vitesse', hero: 'L’Éclair Vaudois', villain: 'La Bise Noire', col: 0xd8a21a, vcol: 0x1b1b1f,
    txt: 'Court à 140 km/h, vole plus vite, impulsions gratuites' },
  pedro: { sig: 'laser', sigName: 'Vision laser', hero: 'Soleil', villain: 'Brasier', col: 0xd2541a, vcol: 0x3a0b0b,
    txt: 'Laser 60 % plus fort, chauffe deux fois moins' },
};
export const POWERS = [
  ['B', 'Vol', 'décoller / atterrir · Espace monte, C descend, Maj turbo'],
  ['Maj', 'Super-vitesse', 'le sprint devient une course éclair'],
  ['U', 'Impulsion', 'esquive rapide vers l’avant'],
  ['J', 'Vision laser', 'maintenir (ou clic droit poings en main)'],
  ['K', 'Souffle glacé', 'maintenir : gèle gens et véhicules'],
  ['N', 'Onde de choc', 'super-force : renverse tout autour'],
  ['Clic', 'Super-poing', 'poings en main : 4× plus fort, envoie valser les voitures'],
  ['6', 'Téléportation', 'saut éclair jusqu’au point visé (30 m)'],
  ['7', 'Invisibilité', '8 s : les gangs ne te voient plus, la Garde perd ta trace'],
  ['8', 'Foudre', 'éclair en chaîne sur 5 cibles autour de toi'],
  ['9', 'Bouclier de force', '6 s : aucun dégât reçu'],
  ['0', 'Télékinésie', 'soulève la voiture visée et la projette'],
  ['I', 'Ralenti (magasin)', '6 s : le monde tourne au ralenti, pas toi'],
  ['O', 'Tornade (magasin)', '5 s : un cyclone autour de toi emporte tout'],
  ['Y', 'Météore (magasin)', 'fait tomber un météore sur le point visé'],
  ['² / `', 'Grappin (magasin)', 'te hisse jusqu’au point visé'],
  [') / -', 'Filet collant (magasin)', 'colle la cible visée sur place'],
  ['=', 'Rage colossale (magasin)', 'tu deviens géant et enragé 10 s'],
  ['—', 'Régénération (magasin)', 'passif : la santé se recharge bien plus vite'],
  ['H', 'Mode', 'pouvoirs ON / mafia classique'],
];
const sup = () => SUPER[S.ch] || SUPER.alanovic;
export function supState() {
  if (!S.sup) S.sup = { on: true, align: 'hero', energy: 100, heat: 0, karma: 0, kills: 0, saves: 0, wrecks: 0 };
  return S.sup;
}
export const isOn = () => !!(S.sup && S.sup.on);
const sig = k => isOn() && sup().sig === k;
// ------------------------------------------------------------------ déblocage des pouvoirs : au cash ou grâce aux missions
// 10 pouvoirs débloqués dès le départ pour tout le monde ; le magasin propose les pouvoirs en plus
export const BASE = {
  vol: 'Vol (B)', vitesse: 'Super-vitesse et impulsion (Maj, U)', laser: 'Vision laser (J)', glace: 'Souffle cryogénique (K)', force: 'Super-force et invulnérabilité (N, poings)',
  tele: 'Téléportation (6)', invis: 'Invisibilité (7)', zap: 'Foudre en chaîne (8)', shield: 'Bouclier de force (9)', tk: 'Télékinésie (0)',
  clone: 'Clones d’ombre ([)', singul: 'Singularité (])', seisme: 'Frappe sismique (;)', aura: 'Aura de soin (\')', eclair: 'Pas de l’éclair (Alt)',
};
export const UNLOCKS = {
  regen: { name: 'Régénération', price: 5000, keys: 'passif', desc: 'santé ×4 en continu' },
  slow: { name: 'Ralenti du temps', price: 8000, keys: 'I', desc: '6 s où le monde tourne au ralenti' },
  torn: { name: 'Tornade', price: 10000, keys: 'O', desc: 'cyclone de 5 s qui emporte gens et voitures' },
  meteor: { name: 'Météore', price: 15000, keys: 'Y', desc: 'un météore s’écrase sur le point visé' },
  grap: { name: 'Grappin de justicier', price: 4000, keys: '² / `', desc: 'gadget de justicier masqué : te tire jusqu’au toit ou au mur visé' },
  net: { name: 'Filet collant', price: 6000, keys: ') / -', desc: 'toile qui colle la cible visée sur place 12 s' },
  rage: { name: 'Rage colossale', price: 12000, keys: '= ', desc: 'géant vert de colère : 10 s, taille ×1,6, coups ×3, presque intouchable' },
};
function unl() {
  const s = supState();
  if (!s.unlocked) s.unlocked = [];
  for (const k in BASE) if (!s.unlocked.includes(k)) s.unlocked.push(k);
  return s.unlocked;
}
export const has = k => isOn() && unl().includes(k);
export const owned = k => unl().includes(k);
let lockToastT = 0;
function gate(k) {
  if (has(k)) return true;
  if (isOn() && lockToastT <= 0) { lockToastT = 2.5; const s = supState(); A.toast(UNLOCKS[k].name + ' verrouillé · Empire > Pouvoirs' + (s.tokens ? ' (' + s.tokens + ' point' + (s.tokens > 1 ? 's' : '') + ' de mission dispo)' : ' · CHF ' + UNLOCKS[k].price.toLocaleString('fr-CH') + ' ou missions'), true); }
  return false;
}
export function unlockPower(k, how) {
  const s = supState(), u = UNLOCKS[k]; if (!u || unl().includes(k)) return false;
  if (how === 'token') { if (!(s.tokens > 0)) return false; s.tokens--; }
  else { if (S.money < u.price) { A.toast('Il te manque ' + (u.price - S.money).toLocaleString('fr-CH') + ' CHF', true); return false; } addMoney(-u.price, 'Pouvoir débloqué : ' + u.name); }
  unl().push(k); A.toast('Nouveau pouvoir : ' + u.name + ' (' + u.keys + ')'); renderHUD(true); return true;
}
// progression : 1 point par promotion de rang, par quête annexe terminée et toutes les 2 étapes de mission
function progressPoints() {
  const s = supState();
  const score = (S.rank || 0) + (S.side?.done?.length || 0) + Math.floor(((S.mission?.done?.length || 0) * 6 + (S.mission?.step || 0)) / 2);
  if (s.progress === undefined) { s.progress = score; s.tokens = s.tokens || 0; return; }
  if (score > s.progress) { const n = score - s.progress; s.progress = score; s.tokens = (s.tokens || 0) + n; if (Object.keys(UNLOCKS).some(k => !unl().includes(k))) A.toast('+' + n + ' point' + (n > 1 ? 's' : '') + ' de pouvoir · Empire > Pouvoirs pour débloquer'); renderHUD(true); }
}
export const codeName = () => supState().align === 'hero' ? sup().hero : sup().villain;
export function karmaTitle(k = supState().karma) {
  return k >= 60 ? 'Protecteur du Léman' : k >= 20 ? 'Justicier' : k > -20 ? 'Masqué inconnu' : k > -60 ? 'Menace publique' : 'Fléau de Lausanne';
}
function karma(v) { const s = supState(); s.karma = clamp(s.karma + v, -100, 100); }

// ------------------------------------------------------------------ effets partagés : particules, faisceaux, anneaux, lumières
const NP = 900;
const pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3);
const PV = new Float32Array(NP * 13); // x y z vx vy vz life max r g b grav drag
let pi = 0, points = null;
function dotTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
function emit(x, y, z, vx, vy, vz, life, col, grav = 0, drag = 0) {
  const o = pi * 13; pi = (pi + 1) % NP;
  PV[o] = x; PV[o + 1] = y; PV[o + 2] = z; PV[o + 3] = vx; PV[o + 4] = vy; PV[o + 5] = vz; PV[o + 6] = life; PV[o + 7] = life;
  PV[o + 8] = (col >> 16 & 255) / 255; PV[o + 9] = (col >> 8 & 255) / 255; PV[o + 10] = (col & 255) / 255; PV[o + 11] = grav; PV[o + 12] = drag;
}
function updateParticles(dt) {
  const I = W.inside, iy0 = I ? I.y - .5 : 0, iy1 = I ? I.y + (I.H || 3.2) - .05 : 0; // v49 : en intérieur, les particules s'écrasent sur les murs
  for (let i = 0; i < NP; i++) {
    const o = i * 13;
    if (PV[o + 6] <= 0) { pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0; pPos[i * 3 + 1] = -1e4; continue; }
    PV[o + 6] -= dt; const k = 1 - PV[o + 12] * dt;
    PV[o + 3] *= k; PV[o + 5] *= k; PV[o + 4] = PV[o + 4] * k - PV[o + 11] * dt;
    PV[o] += PV[o + 3] * dt; PV[o + 1] += PV[o + 4] * dt; PV[o + 2] += PV[o + 5] * dt;
    if (I && PV[o + 1] > iy0 - 6 && PV[o + 1] < iy1 + 6) {
      const hx = I.hw - .06, hz = I.hd - .06;
      if (Math.abs(PV[o] - I.x) > hx) { PV[o] = I.x + Math.sign(PV[o] - I.x) * hx; PV[o + 3] *= -.15; PV[o + 6] = Math.min(PV[o + 6], .25); }
      if (Math.abs(PV[o + 2] - I.z) > hz) { PV[o + 2] = I.z + Math.sign(PV[o + 2] - I.z) * hz; PV[o + 5] *= -.15; PV[o + 6] = Math.min(PV[o + 6], .25); }
      if (PV[o + 1] > iy1) { PV[o + 1] = iy1; PV[o + 4] *= -.2; } else if (PV[o + 1] < iy0 + .52) { PV[o + 1] = iy0 + .52; PV[o + 4] *= -.3; }
    }
    const f = Math.max(0, PV[o + 6] / PV[o + 7]);
    pPos[i * 3] = PV[o]; pPos[i * 3 + 1] = PV[o + 1]; pPos[i * 3 + 2] = PV[o + 2];
    pCol[i * 3] = PV[o + 8] * f; pCol[i * 3 + 1] = PV[o + 9] * f; pCol[i * 3 + 2] = PV[o + 10] * f;
  }
  points.geometry.attributes.position.needsUpdate = true; points.geometry.attributes.color.needsUpdate = true;
}
const add = (col, op) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
let beamCore = [], beamGlow = null, hitLight = null, boomLight = null, boomT = 0;
const rings = [], scorches = []; let scorchI = 0;
const ICE = new THREE.MeshStandardMaterial({ color: 0xcdeeff, roughness: .08, metalness: .1, transparent: true, opacity: .55, emissive: 0x2f6f9a, emissiveIntensity: .35, depthWrite: false });
const iceHuman = new THREE.CapsuleGeometry(.42, 1.15, 4, 10), iceCar = new THREE.BoxGeometry(2.3, 1.7, 4.8);
const WRECK = new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 1, metalness: .2 });

export function initSuper(api) {
  A = api; supState();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); g.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  points = new THREE.Points(g, new THREE.PointsMaterial({ size: .45, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false; scene.add(points);
  const bg = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); bg.translate(0, .5, 0);
  for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(bg, add(0xff3a22, .95)); m.scale.set(.022, 1, .022); m.visible = false; m.frustumCulled = false; scene.add(m); beamCore.push(m); }
  beamGlow = new THREE.Mesh(bg, add(0xff1a0a, .28)); beamGlow.scale.set(.13, 1, .13); beamGlow.visible = false; beamGlow.frustumCulled = false; scene.add(beamGlow);
  hitLight = new THREE.PointLight(0xff4020, 0, 14, 2); scene.add(hitLight);
  boomLight = new THREE.PointLight(0xffa040, 0, 40, 2); scene.add(boomLight);
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 48).rotateX(-Math.PI / 2), add(0xfff0c8, 0)); r.visible = false; scene.add(r); rings.push({ m: r, t: 0, max: 1, r: 1 }); }
  const sg = new THREE.CircleGeometry(.4, 12);
  for (let i = 0; i < 50; i++) { const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x0b0806, transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.visible = false; scene.add(m); scorches.push(m); }
  renderHUD(true);
}
function ring(x, y, z, r, col = 0xfff0c8, life = .6) {
  if (W.inside) r = Math.min(r, Math.max(1.2, Math.min(W.inside.hw, W.inside.hd) - .3)); // v49 : l'onde reste dans la pièce
  const R = rings.find(o => o.t <= 0) || rings[0]; R.t = R.max = life; R.r = r; R.m.position.set(x, y + .15, z); R.m.material.color.setHex(col); R.m.visible = true;
}
function updateRings(dt) {
  for (const R of rings) { if (R.t <= 0) continue; R.t -= dt; const f = 1 - Math.max(0, R.t) / R.max; R.m.scale.setScalar(.5 + f * R.r); R.m.material.opacity = (1 - f) * .85; if (R.t <= 0) R.m.visible = false; }
  if (boomT > 0) { boomT -= dt; boomLight.intensity = Math.max(0, boomT) * 60; }
}
function scorch(p, n) {
  const m = scorches[scorchI++ % scorches.length]; m.visible = true; m.position.copy(p).addScaledVector(n, -.05); m.lookAt(p.x - n.x, p.y - n.y, p.z - n.z); m.rotation.z = rand(0, 6);
}

// ------------------------------------------------------------------ sons (Web Audio, très légers)
let hum = null;
function ac() { try { return audioCtx() || (window.__lzac = window.__lzac || new (window.AudioContext || window.webkitAudioContext)()); } catch (e) { return null; } }
function humSet(kind, on) {
  const c = ac(); if (!c) return;
  if (!hum) {
    hum = {};
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 160; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3; const g = c.createGain(); g.gain.value = 0; o.connect(f); f.connect(g); g.connect(c.destination); o.start(); hum.laser = { g, o };
    const len = c.sampleRate, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const n = c.createBufferSource(); n.buffer = buf; n.loop = true; const f2 = c.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = 2400; const g2 = c.createGain(); g2.gain.value = 0; n.connect(f2); f2.connect(g2); g2.connect(c.destination); n.start(); hum.ice = { g: g2 };
    const n3 = c.createBufferSource(); n3.buffer = buf; n3.loop = true; const f3 = c.createBiquadFilter(); f3.type = 'lowpass'; f3.frequency.value = 500; const g3 = c.createGain(); g3.gain.value = 0; n3.connect(f3); f3.connect(g3); g3.connect(c.destination); n3.start(); hum.wind = { g: g3 };
  }
  const t = c.currentTime, v = typeof on === 'number' ? on : on ? (kind === 'laser' ? .07 : .06) : 0;
  hum[kind].g.gain.setTargetAtTime(v, t, .05);
  if (kind === 'laser' && on) hum.laser.o.frequency.setTargetAtTime(150 + Math.random() * 30, t, .05);
}
function boomSound(vol = 1) {
  const c = ac(); if (!c) return;
  try {
    const len = c.sampleRate * .9, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
    const n = c.createBufferSource(); n.buffer = buf; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = c.createGain(); g.gain.value = .55 * vol;
    n.connect(f); f.connect(g); g.connect(c.destination); n.start();
  } catch (e) {}
}

// ------------------------------------------------------------------ cape et emblème
let capeOf = null;
function dressSuper(hm) {
  if (!hm || hm.noSuper) return;
  if (capeOf !== hm) {
    capeOf = hm;
    const g = new THREE.PlaneGeometry(.62, 1.2, 1, 6); g.translate(0, -.6, 0);
    const cape = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xb3121f, roughness: .7, side: THREE.DoubleSide }));
    cape.position.set(0, .6, -.15); cape.castShadow = true; hm.torso.add(cape); hm.cape = cape;
    const em = new THREE.Mesh(new THREE.CircleGeometry(.075, 6), new THREE.MeshStandardMaterial({ color: 0xffd36a, emissive: 0xffd36a, emissiveIntensity: .5, metalness: .6, roughness: .3 }));
    em.position.set(0, .4, .135); hm.torso.add(em); hm.emblem = em;
  }
  const on = isOn(), hero = supState().align === 'hero';
  dressAngel(hm);
  hm.cape.visible = hm.emblem.visible = false; // v28 : les ailes du Réincarné remplacent la cape
  hm.cape.material.color.setHex(hero ? sup().col : sup().vcol);
  hm.emblem.material.color.setHex(hero ? 0xffd36a : 0x9a2bff); hm.emblem.material.emissive.setHex(hero ? 0xffd36a : 0x7a1bdf);
}

// ------------------------------------------------------------------ énergie, surchauffe
let overheat = 0;
// v53 (demande de Toledo) : pouvoirs ILLIMITÉS, plus de jauge d'énergie ni de surchauffe. s.spent compte l'usage (style, événements).
function spend(v) { const s = supState(); s.spent = (s.spent || 0) + v; s.energy = 100; return true; }
function drain(v, dt) { const s = supState(); s.spent = (s.spent || 0) + v * dt; s.energy = 100; return true; }
const day = () => ENV.hour >= 7 && ENV.hour < 19;

// ------------------------------------------------------------------ vol
const vel = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector3();
let lean = 0;
export const flying = () => !!(A && A.pl.fly);
export const airborne = () => (flying() && A.pl.y - groundAt(A.pl.x, A.pl.z, A.pl.y) > 4) || FX.invis > 0;
function takeOff() {
  const p = pl();
  if (!isOn() || p.car || indoor() || !gate('vol')) return;
  if (supState().energy < 8) { A.toast('Pas assez d’énergie pour décoller', true); return; }
  p.fly = true; p.crouch = false; vel.set(0, 11, 0); p.ground = false;
  for (let i = 0; i < 24; i++) { const a = rand(0, 6.28); emit(p.x + Math.cos(a) * .4, p.y + .1, p.z + Math.sin(a) * .4, Math.cos(a) * 7, rand(.5, 2), Math.sin(a) * 7, .6, 0xd8d0c0, 0, 3); }
  ring(p.x, p.y, p.z, 5, 0xe8e0d0, .5);
  A.toast(codeName() + ' s’envole !');
}
function stopFly(fall) {
  const p = pl(); if (!p.fly) return;
  p.fly = false; p.vy = fall ? Math.min(vel.y, 0) : 0; p.ground = false;
  if (p.hm) { p.hm.g.rotation.x = 0; p.hm.g.rotation.z = 0; }
  lean = 0; humSet('wind', 0);
}
// appelé chaque image à pied ; renvoie true si le vol a pris la main sur le déplacement
export function superFly(dt, mx, my, inp) {
  const p = pl(); p._vy = p.vy; p._g = p.ground;
  if (!p.fly) return false;
  if (!isOn() || indoor()) { stopFly(true); return false; }
  const s = supState(); p.crouch = false;
  const turbo = inp.turbo && s.energy > 1;
  const speed = turbo ? (sig('vitesse') ? 75 : 55) : (sig('vitesse') ? 26 : 19);
  camera.getWorldDirection(dir);
  if (Math.abs(dir.y) < .22) dir.y = 0; else dir.y = (dir.y - Math.sign(dir.y) * .22) * 1.4;
  const yaw = A.yaw(), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  tmp.set(dir.x * my + rx * mx, dir.y * my, dir.z * my + rz * mx);
  if (tmp.length() > 1) tmp.normalize();
  tmp.multiplyScalar(speed);
  if (inp.up) tmp.y += speed * .6; if (inp.down) tmp.y -= speed * .6;
  vel.lerp(tmp, Math.min(1, dt * (turbo ? 2.2 : 3.2)));
  drain(turbo ? (sig('vitesse') ? 5 : 9) : 1.2, dt);
  if (s.energy <= 0) { stopFly(true); A.toast('Plus d’énergie : chute libre !', true); return false; }
  // déplacement horizontal (les bâtiments arrêtent le héros sous leur toit), plafond à 380 m
  const n = Math.max(1, Math.ceil(vel.length() * dt / .8));
  let roof = false;
  for (let i = 0; i < n; i++) {
    const q = { x: p.x + vel.x * dt / n, z: p.z + vel.z * dt / n };
    if (resolve(q, .45, p.y + .5)) { if(q.edgeXZ){if(q.edgeXZ.x)vel.x=0;if(q.edgeXZ.z)vel.z=0;}else{vel.x*=.4;vel.z*=.4;} }
    const lim = p.y > 300 ? Math.max(W.ring - 30, 1500) : W.ring - 30;
    q.x = clamp(q.x, -lim, lim); q.z = clamp(q.z, -lim, lim);
    p.x = q.x; p.z = q.z;
    let ny = p.y + vel.y * dt / n;
    if (solidAt(p.x, p.z, ny) && !solidAt(p.x, p.z, p.y + .05)) { ny = p.y; if (vel.y < 0) vel.y = 0; roof = true; } // posé sur un toit
    p.y = ny;
  }
  const gnd = groundAt(p.x, p.z, p.y + .6);
  p.y = Math.min(p.y, gnd + 380);
  if (p.y <= gnd) {
    if (vel.y < -3) { const hard = vel.y < -15; p.y = gnd; stopFly(false); p.ground = true; p.vy = 0; if (hard) superLanding(); else A.toast('Atterrissage'); return true; }
    p.y = gnd + .02; if (vel.y < 0) vel.y = 0;
  }
  // corps : pose « bras en avant » qui s'incline avec la vitesse
  const hs = Math.hypot(vel.x, vel.z);
  if (hs > 1.5) p.h = Math.atan2(vel.x, vel.z);
  const hm = p.hm; hm.g.visible = !A.fp(); hm.g.rotation.order = 'YXZ';
  let d = p.h - hm.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); hm.g.rotation.y += d * Math.min(1, dt * 8);
  lean = lerp(lean, roof && hs < 2 ? 0 : clamp(hs / 18, 0, 1) * 1.35 - clamp(vel.y / 30, -.3, .5), Math.min(1, dt * 4));
  hm.g.rotation.x = lean; hm.g.rotation.z = clamp(-d * .6, -.5, .5);
  hm.g.position.set(p.x, p.y + Math.sin(lean) * .9, p.z);
  if (hs < 2 && Math.abs(vel.y) < 2) {
    animate(hm, roof ? 'idle' : 'jump', dt);
    if (!roof) { hm.L.sh.rotation.x = -.25; hm.R.sh.rotation.x = -.25; hm.L.hip.rotation.x = .1; hm.R.hip.rotation.x = -.15; hm.L.kn.rotation.x = .35; hm.R.kn.rotation.x = .5; hm.root.position.y = .98 + Math.sin(performance.now() * .003) * .05; }
  } else {
    // v48 : pose de vol de la fiche de Toledo (poing droit tendu, bras gauche replié, jambe pliée)
    animate(hm, turbo ? 'h_flyT' : 'h_fly', dt); hm.head.rotation.x = -lean * .55;
  }
  // traînée de vent et son
  if (hs > 25 && Math.random() < .7) emit(p.x + rand(-.4, .4), p.y + rand(.6, 1.4), p.z + rand(-.4, .4), -vel.x * .1, -vel.y * .1, -vel.z * .1, .35, turbo ? 0xffe6a0 : 0x9fb8cc);
  humSet('wind', clamp(hs / 60, 0, 1) * .12);
  return true;
}
// v48 : poses de la fiche du héros pendant les pouvoirs (lues par main.js via heroAnim)
let actK = null, actT = 0;
function heroAct(k, d) { actK = k; actT = d; const p = pl(); if (p && p.hm && p.hm.angel) p.hm.angel.auraT = Math.max(p.hm.angel.auraT, d); }
export function heroAnim(base, ss) {
  if (!A || !isOn()) return base; const p = pl(); if (!p || p.car || p.fly || !p.hm || !p.hm.angel) return base;
  if (actT > 0) return 'h_' + actK;
  if (laserOn || iceOn) { p.hm.angel.auraT = Math.max(p.hm.angel.auraT, .15); return 'h_beam'; }
  if (base === 'jump') return 'h_leap';
  if (base === 'sprint' && ss) return 'h_sprint';
  return base;
}
// atterrissage en super-héros : onde de choc gratuite
function superLanding() {
  const p = pl(); heroAct('slam', .9);
  A.toast('Atterrissage en force !');
  wave(p.x, p.y, p.z, sig('force') ? 14 : 9, 1, true);
}

// ------------------------------------------------------------------ super-vitesse et impulsion (à pied)
let dashT = 0, dashDX = 0, dashDZ = 0;
// vitesse de course en super-vitesse (0 = sprint normal)
export function superRun(dt) {
  if (!isOn() || indoor() || !has('vitesse')) return 0;
  if (!drain(sig('vitesse') ? 4 : 8, dt)) return 0;
  const p = pl(); if (p.hm && p.hm.angel) p.hm.angel.auraT = Math.max(p.hm.angel.auraT, .15); if (Math.random() < .6) emit(p.x + rand(-.3, .3), p.y + rand(.2, 1.6), p.z + rand(-.3, .3), 0, 0, 0, .5, sig('vitesse') ? 0xffd36a : 0x9fd0ff);
  return sig('vitesse') ? 38 : 24;
}
// impulsion : renvoie { x, z, sp } pendant 0,22 s
export function superDash(dt) {
  if (dashT <= 0) return null; dashT -= dt;
  const p = pl(); emit(p.x, p.y + rand(.3, 1.5), p.z, 0, 0, 0, .4, 0xbfe4ff);
  return { x: dashDX, z: dashDZ, sp: 36 };
}
function startDash() {
  const p = pl(); if (!isOn() || p.car || p.fly || indoor() || !gate('vitesse')) return;
  if (!sig('vitesse') && !spend(12)) { A.toast('Pas assez d’énergie', true); return; }
  const mv = A.moveDir(); const a = mv ? Math.atan2(mv.x, mv.z) : p.h;
  dashDX = Math.sin(a); dashDZ = Math.cos(a); dashT = .22; p.h = a;
  ring(p.x, p.y, p.z, 3, 0xbfe4ff, .35);
}
export const superFov = () => { const p = A && A.pl; if (!p || !isOn()) return 0; if (dashT > 0) return 14; if (p.fly) return clamp(vel.length() / 4, 0, 16); return p._sp > 12 ? clamp(p._sp / 3, 0, 14) : 0; };
export const superCamDist = () => flying() ? 2.4 : 0;

// ------------------------------------------------------------------ dégâts : laser, glace, onde de choc, explosions
const kinds = new Map(); // cible -> dégâts cumulés (piétons)
function rewardKill(o) {
  const s = supState(); s.kills++;
  if (s.align === 'hero') { karma(4); const v = 150; addMoney(v, 'Prime de la Ville : justicier'); A.toast(codeName() + ' neutralise un homme de main · prime +' + v + ' CHF'); }
  else { karma(-1); addMoney(90, 'Racket d’un rival'); A.toast(codeName() + ' écrase un rival · +90 CHF'); }
}
function damageHostile(h, dmg) {
  if (h.dead) return; const was = h.dead;
  hitTarget({ kind: 'hostile', o: h, x: h.x, y: h.y, z: h.z }, dmg, {}, false);
  if (!was && h.dead) rewardKill(h);
}
function harmCivil(p, how) {
  // un passant touché : il tombe ; la Garde est alertée ; la jauge penche vers le vilain
  const t = { kind: p.role.id.startsWith('f_') ? 'faction' : 'civil', o: p, x: p.x, y: p.y, z: p.z };
  hitTarget(t, 50, {}, how === 'shove');
  karma(supState().align === 'hero' ? -8 : -3);
}
function knock(p) {
  if (p.down) return; p.down = true; p.state = 'stand'; p.hm.g.rotation.z = Math.PI / 2; p.hm.g.position.y = p.y + .25;
  setTimeout(() => { p.down = false; p.hm.g.rotation.z = 0; p.state = p.role.stand ? 'stand' : 'walk'; }, 7000);
  karma(-1);
}
function carDamage(c, v, why) {
  if (c === pl().car || c.wreck) return;
  c.damage = Math.min(100, c.damage + v);
  if (c.damage >= 100) queueBoom(c, why);
}
const booms = [];
function queueBoom(c, why) { if (c.wreck || c.boomQ) return; c.boomQ = true; booms.push({ c, t: booms.length ? .25 : 0, why }); }
function explode(c) {
  c.wreck = true; c.boomQ = false; c.damage = 100;
  if (c.ai) { c._ai = c.ai; c.ai = null; }
  const wi = WANTED.cars.indexOf(c); if (wi >= 0) WANTED.cars.splice(wi, 1);
  c.speed = 0; c.vx = c.vz = 0; c.wreckT = 0;
  c.g.traverse(m => { if (m.isMesh && m !== c.smoke && !m.userData.ice) { m.userData.mat0 = m.material; m.material = WRECK; } });
  c.air = { h: 0, vy: 9, vx: rand(-2, 2), vz: rand(-2, 2), rx: rand(-3, 3), rz: rand(-4, 4), ax: 0, az: 0 };
  for (let i = 0; i < 90; i++) { const a = rand(0, 6.28), u = rand(.2, 1), s = rand(4, 14); emit(c.x, c.y + 1, c.z, Math.cos(a) * s * u, rand(3, 13), Math.sin(a) * s * u, rand(.5, 1.3), i % 3 ? 0xff8a2a : 0xffd36a, 9, 1.5); }
  for (let i = 0; i < 30; i++) emit(c.x + rand(-1, 1), c.y + 1.5, c.z + rand(-1, 1), rand(-1, 1), rand(2, 5), rand(-1, 1), rand(1.5, 3), 0x3a2a20, -1, .5);
  boomLight.position.set(c.x, c.y + 3, c.z); boomT = .6; boomSound(1);
  ring(c.x, c.y, c.z, 9, 0xffb050, .7);
  const d = Math.hypot(pl().x - c.x, pl().z - c.z); A.shake(clamp(1.2 - d / 40, 0, 1));
  const police = !!c.police, s = supState(); s.wrecks++;
  if (police) { karma(-8); bumpWanted('patrouille détruite'); }
  else { karma(s.align === 'hero' ? -4 : -2); if (Math.random() < .5) addWanted(Math.max(1, WANTED.level), 'explosion signalée'); }
  if (s.align === 'villain') { addMoney(100, 'Rançon de la peur'); A.toast('Chaos au centre-ville · +100 CHF', false); }
  // réaction en chaîne contrôlée : souffle sur les voisins, sans relancer d'explosion dans la même image
  wave(c.x, c.y, c.z, 8, .55, true, c);
  if (d < 6) A.hurt(20);
}
function updateCars(dt) {
  if (booms.length) { booms[0].t -= dt; if (booms[0].t <= 0) { const b = booms.shift(); if (CARS.includes(b.c)) explode(b.c); } }
  const p = pl();
  for (const c of [...CARS]) {
    if (c === p.car) { if (c.frozen) thawCar(c); continue; }
    if (c.frozen) {
      c.frozen.t -= dt;
      c.x = c.frozen.x; c.z = c.frozen.z; c.h = c.frozen.h; c.speed = 0; c.vx = c.vz = 0; placeCar(c, 0);
      if (c.frozen.t <= 0) thawCar(c);
    }
    if (c.air) {
      const a = c.air; a.vy -= 22 * dt; a.h += a.vy * dt; a.ax += a.rx * dt; a.az += a.rz * dt;
      if (a.vx || a.vz) { const q = { x: c.x + a.vx * dt, z: c.z + a.vz * dt }; if (resolve(q, 1.6, c.y + .8)) { a.vx *= -.3; a.vz *= -.3; carDamage(c, 25, 'mur'); } c.x = q.x; c.z = q.z; a.vx *= 1 - dt * .6; a.vz *= 1 - dt * .6; }
      c.speed = 0; c.vx = c.vz = 0;
      if (a.h <= 0 && a.vy < 0) {
        a.h = 0; if (a.vy < -6) { a.vy *= -.25; a.rx *= .4; a.rz *= .4; ring(c.x, c.y, c.z, 3, 0xd8d0c0, .4); } else { a.vy = 0; a.rx = a.rz = 0; a.vx = a.vz = 0; }
        if (!a.vy && !a.vx) { if (!c.wreck) { a.ax = 0; a.az = 0; } c.air = c.wreck ? { ...a, rest: true } : null; if (!c.wreck && c._ai) { c.ai = c._ai; c._ai = null; } }
      }
      if (c.air && c.air.rest) { placeCar(c, 0); c.g.rotateX(c.air.ax); c.g.rotateZ(c.air.az); }
      else if (c.air) { placeCar(c, 0); c.g.position.y += a.h; c.g.rotateX(a.ax); c.g.rotateZ(a.az); }
      else placeCar(c, 0);
    }
    if (c.wreck) {
      c.wreckT = (c.wreckT || 0) + dt; c.speed = 0; c.vx = c.vz = 0;
      if (c.wreckT > 3 && Math.random() < dt * 8) emit(c.x + rand(-1, 1), c.y + 1.2, c.z + rand(-1, 1), rand(-.5, .5), rand(1.5, 3), rand(-.5, .5), 2.2, c.wreckT < 20 ? 0xff7a20 : 0x2a2420, -.5, .3);
      // l'épave est remorquée (et réparée pour le trafic) quand le joueur s'éloigne
      if (c.wreckT > 45 && Math.hypot(c.x - p.x, c.z - p.z) > 110) repairWreck(c);
    }
  }
}
function repairWreck(c) {
  c.g.traverse(m => { if (m.isMesh && m.userData.mat0) { m.material = m.userData.mat0; delete m.userData.mat0; } });
  c.wreck = false; c.air = null; c.damage = 0;
  if (c.police) { scene.remove(c.g); const i = CARS.indexOf(c); if (i >= 0) CARS.splice(i, 1); return; }
  if (c._ai) { c.ai = c._ai; c._ai = null; }
  placeCar(c, 0);
}
function freezeCar(c, dur, mat = ICE) {
  if (c === pl().car || c.wreck) return;
  if (!c.frozen) {
    const shell = new THREE.Mesh(iceCar, mat); shell.userData.ice = true; shell.position.y = .85; c.g.add(shell);
    c.frozen = { t: dur, x: c.x, z: c.z, h: c.h, shell };
    if (c.ai) { c._ai = c.ai; c.ai = null; }
  } else c.frozen.t = Math.max(c.frozen.t, dur);
}
function thawCar(c) { c.g.remove(c.frozen.shell); c.frozen = null; if (c._ai && !c.wreck && !c.air) { c.ai = c._ai; c._ai = null; } }
function freezeHuman(o, dur, mat = ICE) {
  if (!o.frozenT) { const sh = new THREE.Mesh(iceHuman, mat); sh.position.y = .95; o.hm.g.add(sh); o.iceShell = sh; }
  o.frozenT = Math.max(o.frozenT || 0, dur);
}
function updateFrozenHumans(dt) {
  for (const h of HOSTILES) if (h.frozenT) { h.frozenT -= dt; h.fireT = Math.max(h.fireT, .6); h.alert = true; if (h.frozenT <= 0 || h.dead) { h.hm.g.remove(h.iceShell); h.frozenT = 0; } }
  for (const p of PEDS) if (p.frozenT) { p.frozenT -= dt; p.state = 'stand'; if (p.frozenT <= 0) { p.hm.g.remove(p.iceShell); p.frozenT = 0; p.state = p.role.stand ? 'stand' : 'walk'; } }
}

// onde de choc (super-force) : renverse les gens, projette les voitures
export function wave(x, y, z, r, power = 1, free = false, src = null, quiet = false) {
  if (!free && !gate('force')) return;
  if (!free && !spend(sig('force') ? 18 : 30)) { A.toast('Pas assez d’énergie', true); return; }
  if (!src && !quiet) { ring(x, y, z, r, 0xfff0c8, .6); ring(x, y, z, r * .6, 0xffd36a, .45); A.shake(.5); boomSound(.6); for (let i = 0; i < 50; i++) { const a = rand(0, 6.28); emit(x, y + .2, z, Math.cos(a) * r * 1.6, rand(.5, 3), Math.sin(a) * r * 1.6, .7, 0xd8c8a8, 2, 2.5); } }
  const IN = A.inside();
  for (const h of HOSTILES) { if (h.dead || (IN && Math.abs(h.y - y) > 4)) continue; const d = Math.hypot(h.x - x, h.z - z); if (d < r) damageHostile(h, 115 * power * (1 - d / r * .5)); }
  for (const p of PEDS) { if (p.down) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < r * .8 && Math.abs(p.y - y) < 5) knock(p); }
  for (const c of CARS) {
    if (c === pl().car || c === src || c.wreck || IN) continue;
    const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz); if (d > r || d < .01) continue;
    const f = (1 - d / r) * power;
    carDamage(c, 40 * f, 'onde');
    if (c.wreck || c.boomQ) continue;
    if (c.ai) { c._ai = c.ai; c.ai = null; }
    c.air = { h: c.air ? c.air.h : 0, vy: 4 + 8 * f, vx: dx / d * 14 * f, vz: dz / d * 14 * f, rx: rand(-2, 2) * f, rz: rand(-3, 3) * f, ax: 0, az: 0 };
  }
  const s = supState(); if (s.align === 'villain' && !free) karma(-1);
}

// super-poing : envoie valser la voiture devant le joueur (en plus du coup normal sur les gens)
export function superPunch() {
  if (!has('force')) return false;
  const p = pl(), fx = Math.sin(p.h), fz = Math.cos(p.h);
  let best = null, bd = 4.2;
  for (const c of CARS) { if (c === p.car || c.wreck || Math.abs(c.y - p.y) > 3) continue; const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (d < bd && (dx * fx + dz * fz) / (d || 1) > .3) { bd = d; best = c; } }
  if (!best) return false;
  if (!spend(sig('force') ? 5 : 10)) { A.toast('Pas assez d’énergie', true); return false; }
  const c = best; if (c.ai) { c._ai = c.ai; c.ai = null; }
  c.air = { h: 0, vy: sig('force') ? 12 : 9, vx: fx * (sig('force') ? 30 : 22), vz: fz * (sig('force') ? 30 : 22), rx: rand(2, 5), rz: rand(-4, 4), ax: 0, az: 0 };
  carDamage(c, sig('force') ? 55 : 35, 'poing');
  ring(c.x, c.y, c.z, 3, 0xffd36a, .35); boomSound(.5); A.shake(.35); heroAct('punch', .4);
  if (c.police) bumpWanted('patrouille frappée');
  return true;
}

// vision laser : faisceau depuis les yeux vers le centre de l'écran
const rayO = new THREE.Vector3(), rayD = new THREE.Vector3(), eye = new THREE.Vector3(), end = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
let laserOn = false, iceOn = false, scorchT = 0;
function setBeam(on, from, to) {
  for (const m of beamCore) m.visible = on; beamGlow.visible = on;
  if (!on) { hitLight.intensity = 0; return; }
  tmp.copy(to).sub(from); const L = tmp.length(); tmp.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(Y, tmp), side = new THREE.Vector3(Math.cos(A.yaw()), 0, -Math.sin(A.yaw())).multiplyScalar(.035);
  beamCore.forEach((m, i) => { m.position.copy(from).addScaledVector(side, i ? 1 : -1); m.quaternion.copy(q); m.scale.y = L; });
  beamGlow.position.copy(from); beamGlow.quaternion.copy(q); beamGlow.scale.y = L; beamGlow.scale.x = beamGlow.scale.z = .1 + Math.random() * .05;
  hitLight.position.copy(to).addScaledVector(tmp, -.4); hitLight.intensity = 6 + Math.random() * 4;
}
function castRay(maxD) {
  // départ : la caméra ; on ignore ce qui se trouve entre la caméra et le joueur
  const p = pl();
  camera.getWorldDirection(rayD); rayO.copy(camera.position);
  const t0 = Math.max(0, tmp.set(p.x, p.y + 1.6, p.z).sub(rayO).dot(rayD));
  let tw = maxD, wall = false;
  for (let t = t0; t < maxD; t += .7) { const x = rayO.x + rayD.x * t, y = rayO.y + rayD.y * t, z = rayO.z + rayD.z * t; if (solidAt(x, z, y) || y < groundAt(x, z, y)) { tw = t; wall = true; break; } }
  if (wall) for (let k = 0; k < 7; k++) { const t = tw - .1, x = rayO.x + rayD.x * t, y = rayO.y + rayD.y * t, z = rayO.z + rayD.z * t; if (t <= t0 || solidAt(x, z, y) || y < groundAt(x, z, y)) tw = t; else break; } // v49 : impact collé au mur
  let best = null, bt = tw;
  const test = (kind, o, x, y, z, rad) => { tmp.set(x, y, z).sub(rayO); const al = tmp.dot(rayD); if (al < t0 || al > bt) return; const off = tmp.addScaledVector(rayD, -al).length(); if (off < rad) { bt = al; best = { kind, o }; } };
  for (const h of HOSTILES) if (!h.dead && h.hm.g.visible) test('hostile', h, h.x, h.y + 1.1, h.z, .7);
  for (const q of PEDS) if (!q.down && q.hm.g.visible) test('ped', q, q.x, q.y + 1.0, q.z, .6);
  for (const c of CARS) if (c !== p.car && c.g.visible) test('car', c, c.x, c.y + .8, c.z, 1.9);
  end.copy(rayO).addScaledVector(rayD, bt);
  return { best, wall: wall && !best, t: bt };
}
function laserTick(dt) {
  const p = pl(), s = supState();
  const dmgMul = sig('laser') ? 1.6 : 1;
  if (!drain(sig('laser') ? 14 : 22, dt)) { stopLaser(); A.toast('Plus d’énergie', true); return; }
  s.heat = 0; // v53 : plus de surchauffe
  const r = castRay(140);
  eye.set(p.x, p.y + 1.72, p.z); if (p.hm) { p.hm.head.getWorldPosition(eye); eye.y += .14; eye.x += Math.sin(p.h) * .1; eye.z += Math.cos(p.h) * .1; }
  setBeam(true, eye, end);
  p.h = A.yaw() + Math.PI; // le joueur regarde où il tire
  for (let i = 0; i < 3; i++) emit(end.x, end.y, end.z, rand(-4, 4), rand(1, 6), rand(-4, 4), rand(.2, .5), i ? 0xffa040 : 0xffe080, 12, 1);
  if (r.wall) { scorchT -= dt; if (scorchT <= 0) { scorchT = .12; nrm.copy(rayD).negate(); scorch(end, nrm); } }
  if (!r.best) return;
  const o = r.best.o;
  if (r.best.kind === 'hostile') damageHostile(o, 160 * dmgMul * dt);
  else if (r.best.kind === 'ped') { const v = (kinds.get(o) || 0) + dt; kinds.set(o, v); if (v > .25) { kinds.delete(o); harmCivil(o, 'laser'); } }
  else if (r.best.kind === 'car') { carDamage(o, 70 * dmgMul * dt, 'laser'); if (o.police && !o._lz) { o._lz = 1; bumpWanted('patrouille attaquée'); } }
}
function stopLaser() { if (laserOn) { laserOn = false; setBeam(false); humSet('laser', false); } }
function iceTick(dt) {
  const p = pl(), s = supState(), big = sig('glace');
  if (!drain(big ? 9 : 18, dt)) { stopIce(); A.toast('Plus d’énergie', true); return; }
  s.heat = 0; // v53 : plus de surchauffe
  camera.getWorldDirection(rayD);
  eye.set(p.x, p.y + 1.62, p.z); if (p.hm) { p.hm.head.getWorldPosition(eye); eye.y += .07; }
  p.h = A.yaw() + Math.PI;
  const len = A.inside() ? (big ? 8 : 6) : big ? 17 : 12, cone = big ? .82 : .88;
  for (let i = 0; i < 9; i++) {
    const sp = rand(14, 22); tmp.copy(rayD).add(new THREE.Vector3(rand(-.18, .18), rand(-.12, .12), rand(-.18, .18))).normalize();
    emit(eye.x + rayD.x * .3, eye.y + rayD.y * .3, eye.z + rayD.z * .3, tmp.x * sp, tmp.y * sp, tmp.z * sp, len / 18, i % 3 ? 0x9fd8ff : 0xe8f8ff, 0, .8);
  }
  const dur = big ? 10 : 6;
  const inCone = (x, y, z) => { tmp.set(x, y, z).sub(eye); const d = tmp.length(); if (d > len || d < .3) return false; return tmp.dot(rayD) / d > cone; };
  for (const h of HOSTILES) if (!h.dead && inCone(h.x, h.y + 1, h.z)) { if (!h.frozenT && supState().align === 'hero') karma(1); freezeHuman(h, dur); }
  for (const q of PEDS) if (!q.down && inCone(q.x, q.y + 1, q.z)) { if (!q.frozenT) karma(-1); freezeHuman(q, dur * .6); }
  for (const c of CARS) if (c !== p.car && inCone(c.x, c.y + .8, c.z)) { freezeCar(c, dur); if (c.police && !c._fz) { c._fz = 1; if (supState().align === 'villain') karma(-2); } }
}
function stopIce() { if (iceOn) { iceOn = false; humSet('ice', false); } }

// ------------------------------------------------------------------ boucle
let lx = 0, lz = 0, passiveT = 60, lastHm = null;
export function superTick(dt, inp) {
  if (!A) return;
  const p = pl(), s = supState();
  if (p.hm) dressSuper(p.hm);
  actT = Math.max(0, actT - dt);
  if (inp.toggle) toggleMode();
  // v49 : en intérieur, les pouvoirs « de pièce » restent utilisables (à l'échelle de la salle) ; ceux qui demandent de l'espace sont refusés
  const IN = A.inside(), can = isOn() && !p.car && !A.busyUI(), out = can && !IN;
  if (can && IN) { const big = inp.fly ? 'Vol' : inp.dash ? 'Dash' : inp.tk ? 'Télékinésie' : inp.grap ? 'Grappin' : inp.torn ? 'Tornade' : inp.meteor ? 'Météore' : null;
    if (big) A.toast(big + ' : pas assez de place ici. Sors dans la rue.', true); }
  if (out && inp.fly) { if (p.fly) { stopFly(true); A.toast('Tu coupes le vol'); } else takeOff(); }
  else if (inp.fly && !isOn()) A.toast('Pouvoirs coupés · H pour les activer', true);
  if (out && inp.dash) startDash();
  if (can && inp.wave && !p.fly && p.ground) heroAct('slam', .6);
  if (can && inp.wave) wave(p.x, p.y, p.z, IN ? (sig('force') ? 6 : 4.5) : sig('force') ? 15 : 9, sig('force') ? 1.4 : 1);
  if (inp.punch && can) superPunch();
  if (can) { if (inp.tele) teleport(); if (inp.invis) startTimed('invis', 30, 8, 'Invisible'); if (inp.zap) zap(); if (inp.shield) startTimed('shield', 30, 6, 'Bouclier de force'); if (inp.tk && !IN) telekinesis();
    if (inp.grap && !IN && gate('grap')) grapple(); if (inp.net && gate('net')) netShot(); if (inp.rage && gate('rage')) startTimed('rage', 40, 10, 'RAGE COLOSSALE');
    if (inp.slow && gate('slow')) startTimed('slow', 40, 6, 'Ralenti du temps'); if (inp.torn && !IN && gate('torn')) startTimed('torn', 45, 5, 'Tornade'); if (inp.meteor && !IN && gate('meteor')) meteor(); }
  if (inp.more) { const m = document.getElementById('pmenu'); if (m) m.classList.toggle('hidden'); }
  extraTick(dt); comicsTick(dt);
  if ((p.car || !isOn()) && p.fly) stopFly(true);
  // vitesse réelle (pour la caméra et la régénération)
  const sp = dt > 0 ? Math.hypot(p.x - lx, p.z - lz) / dt : 0; lx = p.x; lz = p.z; p._sp = sp;
  // surchauffe
  if (overheat > 0) { overheat -= dt; if (overheat <= 0) A.toast('Pouvoirs refroidis'); }
  lockToastT -= dt; progressPoints();
  const wantL = can && inp.laser && overheat <= 0 && gate('laser'), wantI = can && inp.ice && overheat <= 0 && !wantL && gate('glace');
  if (wantL) { if (!laserOn) { laserOn = true; humSet('laser', true); } laserTick(dt); } else stopLaser();
  if (wantI) { if (!iceOn) { iceOn = true; humSet('ice', true); } iceTick(dt); } else stopIce();
  if (!wantL && !wantI) s.heat = Math.max(0, s.heat - dt * 22);
  if (s.heat >= 100) { s.heat = 100; overheat = 4; stopLaser(); stopIce(); A.toast('Surchauffe ! Pouvoirs bloqués 4 s', true); }
  if (overheat > 0) s.heat = Math.max(0, s.heat - dt * 25);
  // énergie solaire : plus vite le jour, en hauteur, ou immobile
  if (!wantL && !wantI && !(p.fly && sp > 25) && !(p._sp > 10 && !p.fly && !p.car)) {
    const alt = p.y - groundAt(p.x, p.z, p.y);
    const rate = 5 * (has('regen') ? 1.6 : 1) * (day() ? 1.4 : 1) * (sp < .5 ? 1.6 : 1) * (alt > 40 ? 1.5 : 1);
    s.energy = Math.min(100, s.energy + rate * dt);
  }
  s.energy = 100; s.heat = 0; overheat = 0; // v53 : illimité
  // jauge Héros / Vilain : petit revenu passif quand la réputation est marquée
  passiveT -= dt;
  if (passiveT <= 0) {
    passiveT = 60;
    if (isOn() && s.align === 'hero' && s.karma >= 40) { addMoney(150, 'Dons des Lausannois'); A.toast('Les Lausannois remercient ' + codeName() + ' · +150 CHF'); }
    if (isOn() && s.align === 'villain' && s.karma <= -40) { addMoney(200, 'Tribut de la peur'); A.toast('Les commerçants paient le tribut · +200 CHF'); }
  }
  // atterrissage « super-héros » après une chute libre
  if (!p.fly && !p.car && isOn() && p._g === false && p.ground && p._vy < -17) superLanding();
  // cape qui flotte
  if (p.hm && p.hm.cape && p.hm.cape.visible) {
    const v = p.fly ? vel.length() : sp, t = performance.now() * .001;
    const target = p.fly ? clamp(.25 + v / 25, 0, 1.45) - lean * .55 : clamp(.12 + v / 14, .12, 1.2);
    p.hm.cape.rotation.x = lerp(p.hm.cape.rotation.x, target + Math.sin(t * (6 + v * .3)) * (.04 + v * .004), Math.min(1, dt * 6));
  }
  if (p.hm) angelTick(p.hm, dt, isOn() && !p.car, !!p.fly, p.fly ? vel.length() : sp);
  updateFrozenHumans(dt); updateCars(dt); updateParticles(dt); updateRings(dt);
  const showCross = laserOn || iceOn || (inp.aimFists && isOn());
  if (showCross) $('cross').classList.remove('hidden');
  renderHUD();
}
export function superBusted() { stopFly(false); stopLaser(); stopIce(); for (const k in FX) FX[k] = 0; }
export function toggleMode() {
  const s = supState(); s.on = !s.on;
  if (!s.on) superBusted();
  A.toast(s.on ? 'Mode Super : ' + codeName() + ' (' + (s.align === 'hero' ? 'Super-héros' : 'Super-vilain') + ')' : 'Mode mafia classique : pouvoirs coupés');
  renderHUD(true);
}
export function switchAlign() {
  const s = supState(); s.align = s.align === 'hero' ? 'villain' : 'hero';
  A.toast(s.align === 'hero' ? 'Tu deviens ' + codeName() + ', Super-héros' : 'Tu deviens ' + codeName() + ', Super-vilain', s.align !== 'hero');
  if (A.pl.hm) dressSuper(A.pl.hm); renderHUD(true);
}
// dégâts reçus (invulnérabilité partielle) et coup de poing renforcé
export const superHurtMul = () => FX.shield > 0 ? 0 : FX.rage > 0 ? .1 : has('force') ? (sig('force') ? .15 : .35) : 1;
export const superMeleeMul = melee => (FX.rage > 0 && melee ? 3 : 1) * (has('force') && melee ? (sig('force') ? 6 : 4) : 1);
// la Garde Lémanique perd plus vite la trace d'un héros apprécié
export const superLoseMul = () => isOn() ? (supState().align === 'hero' && supState().karma >= 40 ? 1.8 : 1) * (airborne() ? 1.6 : 1) * (FX.invis > 0 ? 3 : 1) : 1;

// ------------------------------------------------------------------ HUD
let hudKey = '';
function renderHUD(force) {
  const e = $('sup'); if (!e) return;
  const s = supState(), on = isOn();
  const key = [on, s.align, S.ch, s.tokens, unl().length, Math.ceil(FX.invis), Math.ceil(FX.shield), Math.ceil(FX.slow), Math.ceil(FX.torn), Math.round(s.energy), Math.round(s.heat), Math.round(s.karma), overheat > 0, flying()].join('|');
  if (!force && key === hudKey) return; hudKey = key;
  e.classList.toggle('off', !on); e.classList.toggle('villain', s.align === 'villain');
  $('sup-name').textContent = on ? codeName() : 'Pouvoirs coupés';
  $('sup-al').textContent = on ? (s.align === 'hero' ? 'Super-héros' : 'Super-vilain') + (flying() ? ' · en vol' : '') : 'H pour activer';
  { const fx = document.getElementById('sup-fx'); if (fx) fx.textContent = on ? activeTxt().replace(/^ · /, '') : ''; }
  $('sup-en').style.width = s.energy + '%'; $('sup-en').classList.toggle('low', s.energy < 20);
  $('sup-heat').style.width = s.heat + '%'; $('sup-heat').classList.toggle('hot', overheat > 0 || s.heat > 75);
  $('sup-k').style.left = (50 + s.karma / 2) + '%';
  $('sup-kt').textContent = karmaTitle(s.karma);
  const b = document.getElementById('b-sup'); if (b) { b.classList.toggle('on', on); b.textContent = on ? 'Super ON' : 'Super OFF'; }
  const f = document.getElementById('b-fly'); if (f) f.classList.toggle('on', flying());
  for (const [id, k] of [['b-fly', 'vol'], ['b-laser', 'laser'], ['b-ice', 'glace'], ['b-wave', 'force'], ['b-dash', 'vitesse'], ['b-slow', 'slow'], ['b-torn', 'torn'], ['b-meteor', 'meteor'], ['b-grap', 'grap'], ['b-net', 'net'], ['b-rage', 'rage']]) { const el = document.getElementById(id); if (el) el.classList.toggle('lock', !unl().includes(k)); }
  const tk = document.getElementById('sup-tok'); if (tk) { tk.textContent = s.tokens ? '★ ' + s.tokens + ' point' + (s.tokens > 1 ? 's' : '') + ' de pouvoir' : ''; }
}
// textes pour l'éditeur et le tableau « Empire »
export function superCharLine(ch) {
  const c = SUPER[ch] || SUPER.alanovic;
  return `Pouvoir signature : <b>${c.sigName}</b> · ${c.txt}. Nom de code : ${c.hero} (héros) / ${c.villain} (vilain)`;
}
export function superPanel() {
  const s = supState();
  return `<div class="kv"><div>Nom de code<b>${codeName()}</b></div><div>Alignement<b>${s.align === 'hero' ? 'Super-héros' : 'Super-vilain'}</b></div><div>Réputation<b>${karmaTitle()} (${s.karma > 0 ? '+' : ''}${Math.round(s.karma)})</b></div><div>Pouvoirs<b>${isOn() ? 'actifs' : 'coupés'}</b></div></div>`
    + `<p style="color:var(--muted);margin:6px 0">${superCharLine(S.ch)}. Rivaux neutralisés : ${s.kills} · véhicules détruits : ${s.wrecks}.</p>`
    + `<h4 class="emp-sub">Tes 10 pouvoirs de départ</h4><p style="color:var(--muted);margin:2px 0 6px">${Object.values(BASE).join(' · ')}</p>`
    + `<h4 class="emp-sub">Magasin de pouvoirs · ${s.tokens || 0} point(s) de mission</h4><p style="color:var(--muted);margin:2px 0 6px">À acheter en CHF, ou avec des points : 1 point par promotion, par quête annexe et toutes les 2 étapes de mission.</p>`
    + Object.entries(UNLOCKS).map(([k, u]) => { const own = unl().includes(k); return `<div class="sq up"><b>${u.name} <small style="color:var(--muted)">(${u.keys}) · ${u.desc}</small></b><span>${own ? '<em class="ok">Débloqué</em>' : `<button class="btn small" type="button" data-unlock="${k}" data-how="cash"${S.money < u.price ? ' disabled' : ''}>CHF ${u.price.toLocaleString('fr-CH')}</button> <button class="btn small" type="button" data-unlock="${k}" data-how="token"${s.tokens > 0 ? '' : ' disabled'}>1 point</button>`}</span></div>`; }).join('')
    + `<h4 class="emp-sub">Commandes</h4>`
    + POWERS.map(([k, n, d]) => `<div class="sk"><span><b style="color:var(--gold)">${k}</b> ${n}</span><span style="color:var(--muted)">${d}</span><span></span></div>`).join('');
}

// ------------------------------------------------------------------ pouvoirs supplémentaires
export const FX = { invis: 0, shield: 0, slow: 0, torn: 0, rage: 0 };
let shieldMesh = null, tornT = 0;
const bolts = [], meteors = [];
const nameOf = { invis: 'Invisibilité', shield: 'Bouclier', slow: 'Ralenti', torn: 'Tornade', rage: 'Rage' };
function activeTxt() { const a = Object.keys(FX).filter(k => FX[k] > 0).map(k => nameOf[k] + ' ' + Math.ceil(FX[k]) + ' s'); return a.length ? ' · ' + a.join(' · ') : ''; }
// facteur de temps du monde (ralenti) : appliqué aux piétons, au trafic, aux gangs et à la police
export const superTimeScale = () => FX.slow > 0 ? .3 : 1;
function startTimed(k, cost, dur, label) {
  if (FX[k] > 0) return;
  if (!spend(cost)) { A.toast('Pas assez d’énergie', true); return; }
  FX[k] = dur; A.toast(label + ' · ' + dur + ' s');
  const p = pl(); ring(p.x, p.y, p.z, 4, k === 'invis' ? 0x9fd8ff : k === 'shield' ? 0x5bb8ff : k === 'slow' ? 0xc79bff : 0xd8d0c0, .5);
  if (k === 'invis') for (const h of HOSTILES) h.alert = false;
  if (k === 'slow') document.body.classList.add('slowmo');
}
function teleport() {
  const p = pl(); if (!spend(20)) { A.toast('Pas assez d’énergie', true); return; }
  const r = castRay(A.inside() ? 12 : 30); end.addScaledVector(rayD, -1.2);
  const fx = (x, y, z) => { for (let i = 0; i < 30; i++) emit(x + rand(-.4, .4), y + rand(0, 1.8), z + rand(-.4, .4), rand(-2, 2), rand(-1, 3), rand(-2, 2), .6, 0xb48aff, 0, 2); };
  fx(p.x, p.y, p.z);
  const q = { x: end.x, z: end.z }; resolve(q, .45, (p.fly ? end.y : p.y) + .5);
  const g = groundAt(q.x, q.z, end.y + .6);
  if (solidAt(q.x, q.z, (p.fly ? Math.max(end.y, g) : g) + 1)) { A.toast('Impossible de se téléporter dans un mur', true); supState().energy += 20; return; }
  p.x = q.x; p.z = q.z; p.y = p.fly ? Math.max(end.y, g + .1) : g; p.vy = 0;
  if (p.hm) p.hm.g.position.set(p.x, p.y, p.z);
  fx(p.x, p.y, p.z); ring(p.x, p.y, p.z, 3, 0xb48aff, .4);
}
function boltLine(a, b) {
  const pts = [a.clone()], n = 8;
  for (let i = 1; i < n; i++) { const t = i / n; pts.push(new THREE.Vector3(lerp(a.x, b.x, t) + rand(-.5, .5), lerp(a.y, b.y, t) + rand(-.5, .5), lerp(a.z, b.z, t) + rand(-.5, .5))); }
  pts.push(b.clone());
  const m = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending }));
  scene.add(m); bolts.push({ m, t: .3 });
}
function zap() {
  const p = pl(); if (!spend(25)) { A.toast('Pas assez d’énergie', true); return; }
  heroAct('zap', .8);
  const list = [], IN = A.inside(), R = IN ? 14 : 28;
  for (const h of HOSTILES) if (!h.dead && Math.abs(h.y - p.y) < 5 && Math.hypot(h.x - p.x, h.z - p.z) < R) list.push({ k: 'h', o: h, x: h.x, y: h.y + 1.1, z: h.z, d: Math.hypot(h.x - p.x, h.z - p.z) });
  if (!IN) for (const c of CARS) if (c !== p.car && !c.wreck && Math.hypot(c.x - p.x, c.z - p.z) < 28 && (c.police || supState().align === 'villain' || list.length < 2)) list.push({ k: 'c', o: c, x: c.x, y: c.y + 1, z: c.z, d: Math.hypot(c.x - p.x, c.z - p.z) + (c.police ? 0 : 10) });
  list.sort((a, b) => a.d - b.d);
  let from = new THREE.Vector3(p.x, p.y + 1.6, p.z);
  if (!list.length) { boltLine(from, IN ? new THREE.Vector3(p.x + rand(-2, 2), p.y + 2.9, p.z + rand(-2, 2)) : new THREE.Vector3(p.x + rand(-6, 6), p.y + 12, p.z + rand(-6, 6))); A.toast('La foudre ne trouve aucune cible'); }
  for (const t of list.slice(0, 5)) {
    const to = new THREE.Vector3(t.x, t.y, t.z); boltLine(from, to); from = to;
    for (let i = 0; i < 12; i++) emit(t.x, t.y, t.z, rand(-5, 5), rand(0, 5), rand(-5, 5), .4, 0xbfe8ff, 8, 1);
    if (t.k === 'h') damageHostile(t.o, 75); else { carDamage(t.o, 45, 'foudre'); if (t.o.police && !t.o._zp) { t.o._zp = 1; bumpWanted('patrouille foudroyée'); } }
  }
  boomLight.position.set(p.x, p.y + 4, p.z); boomLight.color.setHex(0x9fd8ff); boomT = .3; setTimeout(() => boomLight.color.setHex(0xffa040), 350);
  boomSound(.4); A.shake(.25);
}
function telekinesis() {
  const p = pl(); camera.getWorldDirection(rayD); heroAct('zap', .6);
  let best = null, bs = 0;
  for (const c of CARS) { if (c === p.car || c.wreck) continue; tmp.set(c.x - p.x, 0, c.z - p.z); const d = tmp.length(); if (d > 35 || d < 1) continue; const dot = (tmp.x * rayD.x + tmp.z * rayD.z) / d / (Math.hypot(rayD.x, rayD.z) || 1); const sc = dot - d / 80; if (dot > .85 && sc > bs) { bs = sc; best = c; } }
  if (!best) { A.toast('Vise une voiture (35 m max)', true); return; }
  if (!spend(20)) { A.toast('Pas assez d’énergie', true); return; }
  const c = best; if (c.ai) { c._ai = c.ai; c.ai = null; }
  const h = Math.hypot(rayD.x, rayD.z) || 1;
  c.air = { h: c.air ? c.air.h : 0, vy: 11, vx: rayD.x / h * 32, vz: rayD.z / h * 32, rx: rand(-3, 3), rz: rand(-3, 3), ax: 0, az: 0 };
  carDamage(c, 30, 'télékinésie'); if (c.police) bumpWanted('patrouille projetée');
  for (let i = 0; i < 30; i++) emit(c.x + rand(-1.5, 1.5), c.y + rand(0, 1.5), c.z + rand(-1.5, 1.5), 0, rand(1, 4), 0, .7, 0xc79bff, 0, 1);
}
function meteor() {
  const p = pl(); if (!spend(50)) { A.toast('Pas assez d’énergie (50)', true); return; }
  castRay(160); const at = end.clone();
  meteors.push({ at, t: 1.4 }); ring(at.x, groundAt(at.x, at.z, at.y + 2), at.z, 6, 0xff5a2a, 1.4);
  A.toast('Météore en approche !');
}
function extraTick(dt) {
  const p = pl();
  for (const k in FX) if (FX[k] > 0) { FX[k] -= dt; if (FX[k] <= 0) { FX[k] = 0; if (k === 'slow') document.body.classList.remove('slowmo'); A.toast(nameOf[k] + ' terminé'); } }
  if (!isOn()) for (const k in FX) FX[k] = 0;
  if (has('regen') && S.hp < 100) S.hp = Math.min(100, S.hp + dt * 6);
  // invisibilité : silhouette brouillée, les gangs ne tirent plus
  if (p.hm) { if (FX.invis > 0) { p.hm.g.visible = !A.fp() && Math.random() < .25; for (const h of HOSTILES) { h.fireT = Math.max(h.fireT, .6); } } }
  // bouclier
  if (!shieldMesh) { shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 14), add(0x5bb8ff, .22)); scene.add(shieldMesh); }
  shieldMesh.visible = FX.shield > 0;
  if (FX.shield > 0) { shieldMesh.position.set(p.x, p.y + 1, p.z); shieldMesh.material.opacity = .15 + Math.sin(performance.now() * .01) * .06 + (FX.shield < 1.5 ? Math.random() * .1 : 0); }
  // tornade : souffle répété et tourbillon de débris
  if (FX.torn > 0) {
    tornT -= dt; if (tornT <= 0) { tornT = .45; wave(p.x, p.y, p.z, 12, .45, true, null, true); }
    for (let i = 0; i < 8; i++) { const a = rand(0, 6.28), r = rand(1.5, 9); emit(p.x + Math.cos(a) * r, p.y + rand(0, 10), p.z + Math.sin(a) * r, -Math.sin(a) * 14, rand(2, 6), Math.cos(a) * 14, .6, 0xcfc4b0, 0, .5); }
    humSet('wind', .15);
  }
  // éclairs
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t -= dt; b.m.material.opacity = Math.max(0, b.t / .3); if (b.t <= 0) { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); bolts.splice(i, 1); } }
  // météores
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i]; m.t -= dt;
    const h = Math.max(0, m.t) * 70, x = m.at.x + h * .35, y = m.at.y + h, z = m.at.z + h * .2;
    for (let k = 0; k < 6; k++) emit(x + rand(-.6, .6), y + rand(-.6, .6), z + rand(-.6, .6), rand(-1, 1), rand(1, 3), rand(-1, 1), .6, k % 2 ? 0xff7a20 : 0xffe080, 0, .5);
    if (m.t <= 0) {
      meteors.splice(i, 1);
      boomLight.position.set(m.at.x, m.at.y + 4, m.at.z); boomT = 1; boomSound(1.4); A.shake(1);
      for (let k = 0; k < 120; k++) { const a = rand(0, 6.28), s2 = rand(4, 20); emit(m.at.x, m.at.y + .5, m.at.z, Math.cos(a) * s2, rand(4, 16), Math.sin(a) * s2, rand(.6, 1.5), k % 3 ? 0xff8a2a : 0xffd36a, 10, 1.2); }
      nrm.set(0, 1, 0); scorch(m.at, nrm);
      wave(m.at.x, m.at.y, m.at.z, 15, 1.7, true, null, true);
      if (Math.hypot(p.x - m.at.x, p.z - m.at.z) < 8) A.hurt(25);
      if (supState().align === 'hero') karma(-2); else karma(-3);
    }
  }
}

// ------------------------------------------------------------------ pouvoirs inspirés des comics (magasin)
const WEB = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: .9, transparent: true, opacity: .7, depthWrite: false, wireframe: true });
let rope = null, ropeT = 0, rageScale = 1;
function grapple() {
  const p = pl(); if (p.car) return;
  const r = castRay(70);
  if (!r.wall) { A.toast('Vise un mur ou un toit (70 m max)', true); return; }
  if (!spend(10)) { A.toast('Pas assez d’énergie', true); return; }
  const at = end.clone();
  if (!rope) { rope = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x1a1a1a })); rope.frustumCulled = false; scene.add(rope); }
  rope.userData.at = at; ropeT = 1.2;
  // le grappin réutilise le moteur de vol : tirage vers le point puis accroché au toit
  p.fly = true; p.crouch = false; p.ground = false;
  vel.copy(at).sub(tmp.set(p.x, p.y + 1, p.z)).normalize().multiplyScalar(34); vel.y += 6;
  A.toast('Grappin !');
}
function netShot() {
  const p = pl(); const r = castRay(45);
  if (!r.best) { A.toast('Vise une personne ou un véhicule (45 m)', true); return; }
  if (!spend(15)) { A.toast('Pas assez d’énergie', true); return; }
  const o = r.best.o;
  for (let i = 0; i < 20; i++) { const t = i / 20; emit(lerp(p.x, end.x, t), lerp(p.y + 1.5, end.y, t), lerp(p.z, end.z, t), 0, 0, 0, .4, 0xf2f0ea); }
  if (r.best.kind === 'car') freezeCar(o, 12, WEB); else freezeHuman(o, 12, WEB);
  if (r.best.kind === 'hostile' && supState().align === 'hero') karma(1);
}
function comicsTick(dt) {
  const p = pl();
  if (ropeT > 0) {
    ropeT -= dt; const at = rope.userData.at, pos = rope.geometry.attributes.position;
    pos.setXYZ(0, p.x, p.y + 1.4, p.z); pos.setXYZ(1, at.x, at.y, at.z); pos.needsUpdate = true; rope.visible = true;
    if (p.fly && ropeT > .2) { tmp.copy(at).sub(new THREE.Vector3(p.x, p.y + 1, p.z)); if (tmp.length() > 2) vel.copy(tmp.normalize().multiplyScalar(34)); else ropeT = 0; }
    if (ropeT <= 0) rope.visible = false;
  }
  // rage : le héros grandit, la peau verdit légèrement, chaque pas fait trembler l'écran
  const want = FX.rage > 0 ? (A.inside() ? 1.2 : 1.6) : 1; rageScale = lerp(rageScale, want, Math.min(1, dt * 4));
  if (p.hm) { p.hm.g.scale.setScalar(rageScale); if (FX.rage > 0 && p._sp > 3 && Math.random() < dt * 4) A.shake(.12); }
  if (FX.rage > 0 && Math.random() < .3) emit(p.x + rand(-.6, .6), p.y + rand(.5, 2.5), p.z + rand(-.6, .6), 0, 1.5, 0, .5, 0x6ad84a);
}

export { stopFly, ring, emit, damageHostile, spend, boomSound, knock };
