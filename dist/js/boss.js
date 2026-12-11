// BossSystem : un super-vilain à vaincre à la fin de chaque acte de la saga.
// Le boss est un « hostile » du jeu : armes, poings et tous les pouvoirs le touchent déjà.
import { THREE, scene, clamp, rand } from './core.js';
import { groundAt } from './world.js';
import { HOSTILES, makeHostile } from './weapons.js';
import { makeHuman, animate } from './human.js';

let A = null, B = null, hud = null;
export const BOSSES = [
  { id: 'baron', name: 'Le Baron du Flon', title: 'Colosse des ponts', hp: 900, col: 0xb3121f, cape: 0x2a0a0a, outfit: 0, scale: 1.45, fly: false, speed: 3.8, attacks: ['slam', 'bolt'],
    intro: 'Tu crois que le Flon t’appartient ? Ici, c’est mon béton, mes ponts, mes règles. Je vais t’enterrer sous le Grand-Pont !',
    win: 'Le Baron s’effondre sur les pavés du Flon. Les hommes de main se dispersent dans la nuit.' },
  { id: 'vipere', name: 'La Vipère de Saint-François', title: 'Ombre éclair', hp: 1300, col: 0x52d681, cape: 0x0c2a14, outfit: 7, scale: 1.15, fly: false, speed: 6, attacks: ['blink', 'bolt', 'bolt'],
    intro: 'Les familles m’ont payée pour te faire disparaître. Tu ne me verras même pas arriver.',
    win: 'La Vipère lâche ses lames empoisonnées. Saint-François respire à nouveau.' },
  { id: 'corbeau', name: 'Le Corbeau de la Riponne', title: 'Seigneur des toits', hp: 1800, col: 0x5a5e66, cape: 0x111114, outfit: 2, scale: 1.25, fly: true, alt: 7, speed: 9, attacks: ['dive', 'bolt'],
    intro: 'Les autres héros te suivent ? Alors je vais te faire tomber devant eux, du haut du ciel.',
    win: 'Le Corbeau s’écrase sur la place de la Riponne, ailes brisées.' },
  { id: 'cendre', name: 'Le Roi de Cendre', title: 'Maître de l’éclipse', hp: 2600, col: 0xff6a1a, cape: 0x3a0b0b, outfit: 0, scale: 1.6, fly: true, alt: 9, speed: 7, attacks: ['bolt', 'summon', 'slam', 'dive'],
    intro: 'Le Léman brûlera sous mon éclipse. Qu’importe ton camp : il n’y aura qu’un seul souverain à Lausanne.',
    win: 'Le Roi de Cendre se dissout dans une pluie d’étincelles. Le soleil se lève sur la Cathédrale.' },
];

export function initBoss(api) {
  A = api;
  hud = document.createElement('div'); hud.id = 'bossbar'; hud.className = 'hidden';
  hud.innerHTML = '<div class="bn"><b></b><small></small></div><div class="bh"><i></i></div>';
  document.getElementById('hud').appendChild(hud);
}
export const bossActive = () => !!B;
export const bossDef = () => B && B.def;

// ------------------------------------------------------------------ projectiles et effets
const bolts = [], rings = [];
const boltG = new THREE.SphereGeometry(.35, 10, 8);
function boltAt(x, y, z, tx, ty, tz, col, sp = 22) {
  let b = bolts.find(o => !o.on);
  if (!b) { const m = new THREE.Mesh(boltG, new THREE.MeshBasicMaterial({ color: col })); const l = new THREE.PointLight(col, 4, 8, 2); m.add(l); scene.add(m); b = { m, l }; bolts.push(b); }
  b.on = true; b.life = 3; b.m.visible = true; b.m.material.color.setHex(col); b.l.color.setHex(col);
  b.m.position.set(x, y, z); const d = new THREE.Vector3(tx - x, ty - y, tz - z).normalize().multiplyScalar(sp); b.v = d;
}
function ringAt(x, y, z, r, col) {
  let o = rings.find(q => !q.on);
  if (!o) { const m = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, side: THREE.DoubleSide })); scene.add(m); o = { m }; rings.push(o); }
  o.on = true; o.t = 0; o.r = r; o.m.visible = true; o.m.material.color.setHex(col); o.m.position.set(x, y + .2, z);
}
function fxTick(dt) {
  const p = A.pl;
  for (const b of bolts) {
    if (!b.on) continue; b.life -= dt; b.m.position.addScaledVector(b.v, dt);
    const q = b.m.position;
    if (Math.hypot(q.x - p.x, q.z - p.z) < 1.3 && Math.abs(q.y - (p.y + 1)) < 1.6) { A.hurt(13); A.shake && A.shake(.25); b.life = 0; }
    if (q.y < groundAt(q.x, q.z, q.y + 1)) b.life = 0;
    if (b.life <= 0) { b.on = false; b.m.visible = false; }
  }
  for (const o of rings) {
    if (!o.on) continue; o.t += dt; const f = o.t / .6;
    o.m.scale.setScalar(.5 + f * o.r); o.m.material.opacity = Math.max(0, 1 - f);
    if (f >= 1) { o.on = false; o.m.visible = false; }
  }
}

// ------------------------------------------------------------------ apparition
export function startBoss(i, x, z, onWin) {
  const def = BOSSES[i]; if (!def || B) return;
  const y = groundAt(x, z, 600);
  const h = makeHostile(x, y, z, def.col, { gang: 'boss', hp: def.hp, alert: true, look: { skin: 1, hair: 3, hairCol: 0, beard: 1, build: 2, outfit: def.outfit, shoes: 0, watch: false, chain: true } });
  h.onKill = () => win();
  const hm = h.hm; hm.g.scale.setScalar(def.scale);
  const cg = new THREE.PlaneGeometry(.75, 1.35, 1, 6); cg.translate(0, -.65, 0);
  const cape = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: def.cape, roughness: .7, side: THREE.DoubleSide })); cape.position.set(0, .6, -.16); hm.torso.add(cape);
  const em = new THREE.Mesh(new THREE.CircleGeometry(.09, 3), new THREE.MeshStandardMaterial({ color: def.col, emissive: def.col, emissiveIntensity: 1.2 })); em.position.set(0, .4, .14); hm.torso.add(em);
  const aura = new THREE.PointLight(def.col, 6, 14, 2); aura.position.y = 1.4; hm.g.add(aura);
  B = { def, h, cape, x, z, homeX: x, homeZ: z, y, cd: 3, t: 0, dive: 0, onWin, max: def.hp, said: false };
  hud.querySelector('b').textContent = def.name; hud.querySelector('small').textContent = def.title;
  hud.classList.remove('hidden'); renderBar();
  A.say([{ who: def.name + ' · ' + def.title, col: '#' + def.col.toString(16).padStart(6, '0'), txt: '« ' + def.intro + ' »' }, { who: 'Combat de boss', col: '#ffd36a', txt: 'Abats sa barre de vie avec tes pouvoirs ou tes armes. Laser, glace, onde, foudre, poings : tout marche. La glace le fige quelques secondes.' }]);
  A.toast('BOSS : ' + def.name);
}
function win() {
  const b = B; if (!b) return; B = null; hud.classList.add('hidden');
  const g = b.h; g.y = groundAt(g.x, g.z, g.y); g.hm.g.position.y = g.y + .25; setTimeout(() => { const k = HOSTILES.indexOf(g); if (k >= 0) HOSTILES.splice(k, 1); scene.remove(g.hm.g); }, 15000);
  for (let i = 0; i < 3; i++) ringAt(g.x, g.y, g.z, 10 + i * 6, b.def.col);
  A.shake && A.shake(1);
  b.onWin && b.onWin(b.def);
}
function renderBar() { if (!B) return; hud.querySelector('i').style.width = clamp(B.h.hp / B.max * 100, 0, 100) + '%'; }

// ------------------------------------------------------------------ comportement
export function bossTick(dt) {
  fxTick(dt);
  if (!B || !A) return;
  const b = B, h = b.h, def = b.def, p = A.pl;
  if (h.dead) { win(); return; }
  b.t += dt; renderBar();
  const far = Math.hypot(p.x - b.homeX, p.z - b.homeZ) > 110 || A.inside();
  hud.classList.toggle('hidden', far);
  if (far) { h.hp = Math.min(b.max, h.hp + b.max * .05 * dt); return; } // si tu fuis, il se soigne
  const frozen = h.frozenT > 0;
  const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz) || 1;
  const gy = groundAt(h.x, h.z, (h.y || 0) + 3);
  if (!frozen) {
    if (b.dive > 0) { // piqué ou ruée vers le joueur
      b.dive -= dt; const sp = def.speed * 3.2;
      h.x += dx / d * sp * dt; h.z += dz / d * sp * dt; h.y += ((p.y + 1) - h.y) * Math.min(1, dt * 4);
      if (d < 2.2 && !b.hit) { b.hit = true; A.hurt(16); A.shake && A.shake(.6); ringAt(p.x, p.y, p.z, 4, def.col); }
    } else {
      const want = def.fly ? 11 : 6, orbit = def.fly ? .7 : .25;
      const tx = (d - want) / d, ox = -dz / d * orbit, oz = dx / d * orbit;
      h.x += (dx * tx * .9 + ox * def.speed) * dt * (def.fly ? 1 : .6); h.z += (dz * tx * .9 + oz * def.speed) * dt * (def.fly ? 1 : .6);
      const ty = def.fly ? Math.max(gy, p.y) + def.alt + Math.sin(b.t * 1.4) * 1.2 : gy;
      h.y += (ty - h.y) * Math.min(1, dt * 3);
    }
    h.hm.g.rotation.y = Math.atan2(dx, dz);
    b.cd -= dt;
    if (b.cd <= 0 && b.dive <= 0) { b.cd = rand(2.6, 4.2) * (h.hp < b.max * .35 ? .7 : 1); attack(b, d); }
  }
  if (!def.fly) h.y = Math.max(h.y, gy);
  h.hm.g.position.set(h.x, h.y, h.z);
  b.cape.rotation.x = .3 + Math.sin(b.t * 5) * .12 + (def.fly ? .5 : 0);
  if (!frozen) animate(h.hm, def.fly ? 'idle' : d > 7 ? 'walk' : 'point_down', dt);
  // phase 2 : sous 35 %, il enrage une fois
  if (!b.said && h.hp < b.max * .35) { b.said = true; A.toast(def.name + ' enrage !', true); ringAt(h.x, h.y, h.z, 8, def.col); }
}
function attack(b, d) {
  const h = b.h, def = b.def, p = A.pl, k = def.attacks[Math.random() * def.attacks.length | 0];
  const col = def.col;
  if (k === 'bolt' || (k === 'slam' && d > 9)) {
    const n = h.hp < b.max * .35 ? 3 : 1;
    for (let i = 0; i < n; i++) boltAt(h.x, h.y + 1.6 * def.scale, h.z, p.x + (i - (n - 1) / 2) * 1.5, p.y + 1, p.z, col);
  } else if (k === 'slam') {
    ringAt(h.x, h.y, h.z, 11, col); A.shake && A.shake(.7);
    if (d < 10 && p.y - groundAt(p.x, p.z, p.y + 1) < 2.5) { A.hurt(18); A.toast('Onde de choc du boss !', true); }
  } else if (k === 'blink') {
    const a = rand(0, 6.28); ringAt(h.x, h.y, h.z, 3, col);
    h.x = p.x + Math.cos(a) * 7; h.z = p.z + Math.sin(a) * 7; h.y = groundAt(h.x, h.z, p.y + 3);
    ringAt(h.x, h.y, h.z, 3, col);
    setTimeout(() => { if (B && !h.dead) boltAt(h.x, h.y + 1.6, h.z, A.pl.x, A.pl.y + 1, A.pl.z, col, 28); }, 400);
  } else if (k === 'dive') {
    b.dive = 1.1; b.hit = false; A.toast(def.name + ' fonce sur toi !', true);
  } else if (k === 'summon') {
    for (let i = 0; i < 2; i++) { const q = A.snapToWalk(h.x + rand(-6, 6), h.z + rand(-6, 6)); makeHostile(q.x, groundAt(q.x, q.z, (q.y ?? 0) + .5), q.z, col, { gang: 'boss', alert: true, onKill: o => { A.toast('Sbire du boss neutralisé'); setTimeout(() => { const j = HOSTILES.indexOf(o); if (j >= 0) HOSTILES.splice(j, 1); scene.remove(o.hm.g); }, 12000); } }); }
    A.toast(def.name + ' appelle ses sbires !', true);
  }
}
export function bossMini(dot) { if (B) dot(B.h.x, B.h.z, B.def.fly ? '#ff6aff' : '#ff3040', 7); }
