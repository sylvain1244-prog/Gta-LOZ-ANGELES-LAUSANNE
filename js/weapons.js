// WeaponSystem : arsenal fictif et arcade. Sélection rapide, visée simplifiée, tir, rechargement, munitions achetables,
// cibles hostiles fictives (hommes de main des North Ghosts au Flon) et déclenchement de la recherche.
import { THREE, scene, camera, clamp, rand, TOUCH } from './core.js';
import { W, groundAt, solidAt, edgePoint, resolve } from './world.js';
import { makeHuman, bakeHuman, animate } from './human.js';
import { PEDS } from './npc.js';
import { audioCtx } from './vehicle.js';
import { MAT } from './materials.js';
import { S, addMoney, addRep } from './game.js';
import { addWanted, bumpWanted, WANTED } from './wanted.js';
import { PL } from './mission.js';

// arsenal fictif (noms inventés) ; dmg sur 100 PV, cad = tirs par seconde
export const WEAPONS = {
  poing:   { name: 'Poings', melee: true, dmg: 20, range: 1.8, cad: 2.2, price: 0, ammoPrice: 0, mag: 0 },
  matraque:{ name: 'Matraque télescopique', melee: true, dmg: 45, range: 2.2, cad: 1.6, price: 350, ammoPrice: 0, mag: 0 },
  vipere:  { name: 'Vipère 9 (pistolet de défense)', dmg: 34, range: 55, cad: 3, mag: 12, spread: .012, price: 2400, ammoPrice: 6, loud: 1 },
  murmure: { name: 'Murmure (pistolet silencieux)', dmg: 40, range: 45, cad: 2.2, mag: 10, spread: .01, price: 5200, ammoPrice: 9, loud: 0 },
  frelon:  { name: 'Frelon (pistolet-mitrailleur léger)', dmg: 18, range: 50, cad: 11, mag: 30, spread: .035, price: 9800, ammoPrice: 4, loud: 2, auto: true },
};
export const WORDER = ['poing', 'matraque', 'vipere', 'murmure', 'frelon'];
let A = null, reloadT = 0, cd = 0;
export const HOSTILES = [];
const tracers = [];

export function weapState() {
  if (!S.weap) S.weap = { owned: ['poing', 'vipere'], cur: 'poing', mag: { vipere: 12 }, ammo: { vipere: 24 } };
  return S.weap;
}
export function curWeapon() { return WEAPONS[weapState().cur] || WEAPONS.poing; }
export function initWeapons(api) { A = api; }
export function selectWeapon(id) {
  const w = weapState(); if (!w.owned.includes(id)) return;
  w.cur = id; reloadT = 0; A.toast(WEAPONS[id].name); renderWeapon(); A.onWeaponChange && A.onWeaponChange();
}
export function cycleWeapon(dir = 1) { const w = weapState(), own = WORDER.filter(k => w.owned.includes(k)); const i = own.indexOf(w.cur); selectWeapon(own[(i + dir + own.length) % own.length]); }
export function reload() {
  const w = weapState(), W0 = curWeapon(); if (W0.melee || reloadT > 0) return;
  const k = w.cur, need = W0.mag - (w.mag[k] || 0), have = w.ammo[k] || 0;
  if (need <= 0 || have <= 0) { if (have <= 0) A.toast('Plus de munitions · Téléphone > Armes', true); return; }
  reloadT = 1.3; setTimeout(() => { const n = Math.min(need, w.ammo[k] || 0); w.mag[k] = (w.mag[k] || 0) + n; w.ammo[k] -= n; reloadT = 0; renderWeapon(); }, 1300);
  renderWeapon();
}
export function renderWeapon() {
  const e = document.getElementById('weap'); if (!e) return;
  const w = weapState(), W0 = curWeapon();
  e.innerHTML = '<b>' + W0.name.split(' (')[0] + '</b>' + (W0.melee ? '<span>corps à corps</span>' : '<span>' + (reloadT > 0 ? 'rechargement…' : (w.mag[w.cur] || 0) + ' / ' + (w.ammo[w.cur] || 0)) + '</span>');
}

// ------------------------------------------------------------------ hostiles fictifs (planque des North Ghosts, bas du Flon)
let spawnT = 0;
// hostile générique (bandes de rue) : brassard à la couleur de la bande
export function makeHostile(x, y, z, col, o = {}) {
  const hm = bakeHuman(makeHuman(o.look || { skin: rand(0, 6) | 0, hair: 3, hairCol: 0, beard: 0, build: 2, outfit: 2, shoes: 0, watch: false, chain: true }));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, .06, 10), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .35 })); band.position.y = -.12; hm.R.el.add(band);
  hm.g.position.set(x, y, z); hm.g.rotation.y = rand(0, 6.28); scene.add(hm.g);
  const h = { hm, x, z, y, hp: 100, alert: false, fireT: rand(.5, 1.5), dead: false, deadT: 0, ...o }; delete h.look; HOSTILES.push(h); return h;
}
export function removeHostile(h) { const i = HOSTILES.indexOf(h); if (i >= 0) HOSTILES.splice(i, 1); scene.remove(h.hm.g); }
function spawnHostiles() {
  const f = PL.flon, G = W.walkGraph;
  for (let i = 0; i < 3; i++) {
    let best = null, bd = 1e9;
    for (const e of G.edges) for (let t = 0; t <= e.len; t += 5) { const q = edgePoint(e, t), d = Math.abs(Math.hypot(q.x - f.x + 60, q.z - f.z - 10) - 6 - i * 3); if (d < bd && !HOSTILES.some(h => Math.hypot(h.x - q.x, h.z - q.z) < 2.5)) { bd = d; best = q; } }
    if (!best) continue;
    const hm = bakeHuman(makeHuman({ skin: rand(0, 6) | 0, hair: 3, hairCol: 0, beard: i % 2, build: 2, outfit: 2, shoes: 0, watch: false, chain: true }));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, .06, 10), new THREE.MeshStandardMaterial({ color: 0x5bb8dc, emissive: 0x2a6a8a, emissiveIntensity: .6 })); band.position.y = -.12; hm.R.el.add(band);
    hm.g.position.set(best.x, best.y, best.z); scene.add(hm.g);
    HOSTILES.push({ hm, x: best.x, z: best.z, y: best.y, hp: 100, alert: false, fireT: rand(.5, 1.5), dead: false, deadT: 0 });
  }
}
export function updateHostiles(dt, focus) {
  const pl = A.pl;
  if (!HOSTILES.some(h => !h.gang)) { spawnT -= dt; if (spawnT <= 0 && Math.hypot(pl.x - PL.flon.x + 60, pl.z - PL.flon.z - 10) < 140) spawnHostiles(); }
  let alive = 0;
  for (const h of HOSTILES) {
    if (h.dead) { h.deadT += dt; continue; }
    alive++;
    const dx = pl.x - h.x, dz = pl.z - h.z, d = Math.hypot(dx, dz);
    h.hm.g.visible = d < 160;
    const calm = h.calm && h.calm();
    if ((!calm && d < 22) || (h.alert && d < 45)) {
      h.alert = true; h.hm.g.rotation.y = Math.atan2(dx, dz);
      // V18 : ils bougent : se rapprochent de loin, reculent de près, se décalent de côté de temps en temps
      h.moveT = (h.moveT ?? rand(1, 3)) - dt; if (h.moveT <= 0) { h.moveT = rand(1.5, 3.5); h.side = Math.random() < .5 ? -1 : 1; h.strafe = Math.random() < .45; }
      let mx = 0, mz = 0; const ux = dx / (d || 1), uz = dz / (d || 1);
      if (d > 20) { mx = ux; mz = uz; } else if (d < 7) { mx = -ux; mz = -uz; }
      if (h.strafe) { mx += -uz * h.side * .8; mz += ux * h.side * .8; }
      const ml = Math.hypot(mx, mz);
      if (ml > .1 && !W.inside) { const sp = 2.6 * dt / ml, p = { x: h.x + mx * sp, z: h.z + mz * sp }; resolve(p, .38, h.y + .5); h.x = p.x; h.z = p.z; h.y = groundAt(h.x, h.z, h.y + .6); h.hm.g.position.set(h.x, h.y, h.z); animate(h.hm, 'run', dt); }
      else animate(h.hm, 'point_down', dt);
      h.fireT -= dt;
      if (h.fireT <= 0 && d < 40 && !W.inside && clearLine(h.x, h.y + 1.4, h.z, pl.x, pl.y + 1.2, pl.z)) {
        h.fireT = rand(.9, 1.6); shotFx(h.x, h.y + 1.35, h.z, pl.x + rand(-.6, .6), pl.y + 1.1, pl.z + rand(-.6, .6), 0xff8a5a); bang(.5, d); A.shotAt && A.shotAt(h.x, h.z);
        if (Math.random() < ((pl.car ? .35 : .55) - (A.stealth ? A.stealth() * .1 : 0)) * (A.coverMul ? A.coverMul(h.x, h.z) : 1)) A.hurt(9);
      }
    } else if (h.alert && d < 200 && !W.inside && !h.hold) { // V20 : un groupe alerté fonce sur le joueur
      const sp = 3.4 * dt / (d || 1), p = { x: h.x + dx * sp, z: h.z + dz * sp }; resolve(p, .38, h.y + .5); h.x = p.x; h.z = p.z; h.y = groundAt(h.x, h.z, h.y + .6);
      h.hm.g.position.set(h.x, h.y, h.z); h.hm.g.rotation.y = Math.atan2(dx, dz); animate(h.hm, 'run', dt);
    } else animate(h.hm, Math.sin(h.hm.ph * .4) > .5 ? 'phone' : 'talk', dt);
  }
  const ng = HOSTILES.filter(h => !h.gang); if (ng.length && ng.every(h => h.dead && h.deadT > 25)) { ng.forEach(removeHostile); spawnT = 180; }
  for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.life -= dt; t.m.material.opacity = Math.max(0, t.life * 8); if (t.life <= 0) { scene.remove(t.m); tracers.splice(i, 1); } }
}

// ------------------------------------------------------------------ tir
function clearLine(x0, y0, z0, x1, y1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 1.5);
  for (let i = 1; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t; if (solidAt(x, z, y) || y < groundAt(x, z, y) - .2) return false; }
  return true;
}
function shotFx(x0, y0, z0, x1, y1, z1, col = 0xffe2a0) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)]);
  const m = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 1 })); scene.add(m); tracers.push({ m, life: .12 });
}
function bang(vol = 1, dist = 0) {
  try {
    const ac = audioCtx() || (window.__lzac = window.__lzac || new (window.AudioContext || window.webkitAudioContext)());
    const n = ac.createBufferSource(), len = ac.sampleRate * .12, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    n.buffer = buf; const g = ac.createGain(); g.gain.value = .25 * vol / (1 + dist * .04); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = vol < .5 ? 900 : 2600;
    n.connect(f); f.connect(g); g.connect(ac.destination); n.start();
  } catch (e) {}
}
// cibles possibles : hostiles, piétons ; retourne la plus proche le long du rayon
function targets() {
  const out = [];
  for (const h of HOSTILES) if (!h.dead && h.hm.g.visible) out.push({ kind: 'hostile', o: h, x: h.x, y: h.y, z: h.z });
  for (const p of PEDS) if (!p.down && p.hm.g.visible) out.push({ kind: p.role.id.startsWith('f_') ? 'faction' : 'civil', o: p, x: p.x, y: p.y, z: p.z });
  return out;
}
const rc = new THREE.Raycaster(), V2 = new THREE.Vector2();
export function aimRay() {
  rc.setFromCamera(V2.set(0, TOUCH ? 0 : .0), camera); return rc.ray;
}
// assistance de visée : sur téléphone, cible la plus proche dans un cône devant le joueur
function autoAim(range) {
  const pl = A.pl, fx = -Math.sin(A.yaw()), fz = -Math.cos(A.yaw()); let best = null, bs = -1;
  for (const t of targets()) {
    const dx = t.x - pl.x, dz = t.z - pl.z, d = Math.hypot(dx, dz); if (d > range || d < .5) continue;
    const c = (dx * fx + dz * fz) / d; const score = c - d / range * .3 + (t.kind === 'hostile' ? .4 : 0);
    if (c > (TOUCH ? .82 : .93) && score > bs && clearLine(pl.x, pl.y + 1.4, pl.z, t.x, t.y + 1.2, t.z)) { bs = score; best = t; }
  }
  return best;
}
// V18 : dispersion réduite quand la visée est stable (0,35 à 1), recul après chaque tir
const spreadMul = () => A.aimSpread ? A.aimSpread() : 1;
export function canFire() { return cd <= 0 && reloadT <= 0 && !A.pl.car; }
export function fire(aiming) {
  const pl = A.pl, w = weapState(), W0 = curWeapon(); if (!canFire()) return false;
  cd = 1 / W0.cad;
  if (W0.melee) {
    const t = autoAim(W0.range + .5); bang(.15, 0);
    if (t) hit(t, W0.dmg * (A.dmgMul ? A.dmgMul() : 1), W0, true);
    return true;
  }
  if ((w.mag[w.cur] || 0) <= 0) { reload(); return false; }
  w.mag[w.cur]--;
  // rayon : centre de l'écran (PC en visée) ou assistance (téléphone / tir à la hanche)
  let t = null, end, head = false;
  if (aiming && !TOUCH) {
    const r = aimRay(); let bt = null, bd = W0.range;
    const dir = r.direction.clone().add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(W0.spread * spreadMul()));
    for (const c of targets()) {
      // V18 : corps (cylindre) et tête (sphère) testés séparément
      const cpos = new THREE.Vector3(c.x, c.y + 1.1, c.z), along = cpos.clone().sub(r.origin).dot(dir);
      if (along < 0 || along > bd) continue;
      const closest = r.origin.clone().addScaledVector(dir, along), off = closest.distanceTo(cpos);
      const hpos = new THREE.Vector3(c.x, c.y + 1.66, c.z), ha = hpos.clone().sub(r.origin).dot(dir), hoff = r.origin.clone().addScaledVector(dir, ha).distanceTo(hpos);
      if ((off < .55 || hoff < .2) && clearLine(pl.x, pl.y + 1.4, pl.z, c.x, c.y + 1.2, c.z)) { bd = along; bt = c; head = hoff < .2; }
    }
    t = bt; end = r.origin.clone().addScaledVector(dir, bd);
  } else {
    t = autoAim(W0.range); if (t && Math.random() < W0.spread * 6 * spreadMul()) t = null;
    // V18 : visée stabilisée (téléphone ou PC) : chance de tir à la tête
    if (t && (aiming || TOUCH)) head = Math.random() < .08 + (1 - spreadMul()) * .3;
    end = t ? new THREE.Vector3(t.x, t.y + 1.1, t.z) : new THREE.Vector3(pl.x - Math.sin(A.yaw()) * 30, pl.y + 1.3, pl.z - Math.cos(A.yaw()) * 30);
  }
  const hx = pl.x - Math.sin(A.yaw()) * .5 + Math.cos(A.yaw()) * .25, hz = pl.z - Math.cos(A.yaw()) * .5 - Math.sin(A.yaw()) * .25;
  shotFx(hx, pl.y + 1.35, hz, end.x, end.y, end.z);
  bang(W0.loud ? 1 : .25, 0);
  if (t) hit(t, W0.dmg * (A.dmgMul ? A.dmgMul() : 1) * (head ? 2.4 : 1), W0, false, head);
  // bruit : les tirs non silencieux près de témoins déclenchent la recherche
  if (W0.loud && Math.random() < (W0.loud === 2 ? .5 : .35) * (1 - (A.stealth ? A.stealth() * .15 : 0))) addWanted(1, 'coups de feu signalés');
  scareCivilians(pl.x, pl.z, W0.loud ? 30 : 8);
  renderWeapon();
  if ((w.mag[w.cur] || 0) === 0) reload();
  return true;
}
function hit(t, dmg, W0, melee, head) {
  const o = t.o;
  if (t.kind === 'hostile') {
    o.hp -= dmg; o.alert = true; A.onHit && A.onHit(head, o.hp <= 0);
    if (o.hp <= 0 && !o.dead) {
      o.dead = true; o.hm.g.rotation.z = Math.PI / 2; o.hm.g.position.y = o.y + .25;
      if (o.onKill) o.onKill(o); else { addRep('ng', -3); addRep('bl', 1); addMoney(120, 'Butin sur un homme de main');
      A.toast('Homme de main des North Ghosts neutralisé · +120 CHF'); }
      for (const h of HOSTILES) if (h.gang === o.gang && Math.hypot(h.x - o.x, h.z - o.z) < 40) h.alert = true;
    }
    return;
  }
  // civils et membres de factions : le jeu réagit (fuite, recherche, réputation)
  if (!melee || dmg > 30) {
    o.down = true; o.state = 'stand'; o.hm.g.rotation.z = Math.PI / 2; o.hm.g.position.y = o.y + .25;
    setTimeout(() => { o.down = false; o.hm.g.rotation.z = 0; const e = W.walkGraph.edges[Math.random() * W.walkGraph.edges.length | 0]; o.e = e; o.t = 0; o.state = o.role.stand ? 'stand' : 'walk'; }, 20000);
  }
  if (t.kind === 'faction') addRep(o.role.id.slice(2), -8);
  bumpWanted(melee ? 'agression' : 'passant touché');
}
function scareCivilians(x, z, r) { for (const p of PEDS) if (!p.role.stand && !p.down && Math.hypot(p.x - x, p.z - z) < r) { p.state = 'run'; p.dir = -p.dir; } }

export function weaponTick(dt) { cd -= dt; }
// mesh de l'arme dans la main droite du joueur
const gunMeshes = {};
export function attachWeaponMesh(hm, id) {
  if (hm.gun) { hm.gun.parent && hm.gun.parent.remove(hm.gun); hm.gun = null; }
  const W0 = WEAPONS[id]; if (!W0 || id === 'poing') return;
  const g = new THREE.Group();
  if (id === 'matraque') { const m = new THREE.Mesh(new THREE.CylinderGeometry(.015, .02, .5, 6), MAT.darkMetal); m.rotation.x = Math.PI / 2; m.position.z = .22; g.add(m); }
  else {
    const len = id === 'frelon' ? .36 : id === 'murmure' ? .3 : .2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(.04, .07, len), MAT.darkMetal); b.position.z = len / 2 - .04; g.add(b);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(.035, .1, .045), MAT.rubber); grip.position.set(0, -.06, 0); g.add(grip);
    if (id === 'frelon') { const mg = new THREE.Mesh(new THREE.BoxGeometry(.03, .14, .04), MAT.darkMetal); mg.position.set(0, -.1, .1); g.add(mg); }
  }
  g.position.set(0, -.3, .04); g.rotation.x = Math.PI / 2; hm.R.el.add(g); hm.gun = g;
}
