// « Le Monde Parallèle » (inspiré de l'artefact Foudre FC : le Monde Parallèle) : une Faille s'ouvre la nuit
// sur l'esplanade de la Cathédrale. De l'autre côté : un archipel d'îles flottantes à 430 m au-dessus de
// Lausanne, des morceaux de ville à l'envers, une gravité plus faible, des Reflets (doubles d'ombre) qui
// gardent 5 Éclats. Les 5 Éclats réveillent le Reflet du Bouclier, ton double. Bats-le pour rentrer.
// État dans S.sup.para { runs, done, best }.
import { THREE, scene, rand } from './core.js';
import { W, groundAt, solidAt } from './world.js';
import { S, addMoney } from './game.js';
import { PL } from './mission.js';
import { HOSTILES, makeHostile, removeHostile } from './weapons.js';
import { ENV } from './env.js';
import { supState } from './powers.js';
import { addStyle } from './activities.js';
import { findSpot } from './life.js';

let A = null, ready = false, hudEl = null;
const st = () => { const s = supState(); if (!s.para) s.para = { runs: 0, done: 0, best: 0 }; return s.para; };
const Y0 = 430, C = { x: 0, z: 0 };
const isNight = () => ENV.hour >= 20 || ENV.hour < 6;
let rift = null, world = null, run = null;
const islands = [], stones = [], vents = [], shards = [], decor = [];

// ------------------------------------------------------------------ la Faille (portail dans la ville)
const swirlTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, '#ffffff'); g.addColorStop(.25, '#d08cff'); g.addColorStop(.6, '#5a1aa8'); g.addColorStop(1, 'rgba(20,0,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; for (let k = 0; k < 6; k++) { x.beginPath(); for (let t = 0; t < 1; t += .02) { const a = k * 1.047 + t * 5, r = t * 120; x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function portal(col = 0xb46cff) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, .18, 10, 48), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); g.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2, 40), new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })); g.add(disc);
  const lt = new THREE.PointLight(col, 10, 14, 1.6); g.add(lt);
  g.userData = { disc, ring, lt }; return g;
}
function buildRift() {
  // un endroit vraiment dégagé (aucun mur à 7 m, même en hauteur)
  const ok = q => { for (let a = 0; a < 6.28; a += .5) for (let d = 1; d <= 7; d += 1.5) for (const h of [1, 3, 5]) if (solidAt(q.x + Math.cos(a) * d, q.z + Math.sin(a) * d, q.y + h)) return false; return true; };
  let sp = null;
  for (let d = 0; d <= 60 && !sp; d += 6) for (let a = 0; a < 6.28 && !sp; a += .7) { const q = findSpot(PL.cath.x + 14 + Math.cos(a) * d, PL.cath.z + 10 + Math.sin(a) * d, 4, 3); if (q && ok(q)) sp = q; }
  if (!sp) sp = findSpot(PL.cath.x + 14, PL.cath.z + 10, 3, 40); if (!sp) return;
  rift = portal(); rift.position.set(sp.x, sp.y + 2.4, sp.z); rift.rotation.y = Math.atan2(PL.cath.x - sp.x, PL.cath.z - sp.z); scene.add(rift);
  rift.userData.home = { x: sp.x, y: sp.y, z: sp.z };
}

// ------------------------------------------------------------------ l'archipel
// textures (freegameassets) : si un fichier manque, le matériau garde sa couleur de base
const paraTex = (name, rep) => { const t = new THREE.TextureLoader().load('assets/tex/' + name + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; return t; };
const rockM = new THREE.MeshStandardMaterial({ map: paraTex('para_rock', 3), color: 0xcdb4f0, roughness: .95, flatShading: true });
const grassM = new THREE.MeshStandardMaterial({ map: paraTex('para_grass', 3), color: 0xc8ffe0, roughness: .8, emissive: 0x0a3a2a, emissiveIntensity: .4 });
const stoneM = new THREE.MeshStandardMaterial({ map: paraTex('para_stone', 1), color: 0xc0a8f0, roughness: .6, emissive: 0x3a1a70, emissiveIntensity: .6 });
function island(dx, dz, r, dy) {
  const x = C.x + dx, z = C.z + dz, y = Y0 + dy, g = new THREE.Group(); g.position.set(x, y, z);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .92, 1.2, 18), grassM); top.position.y = -.6; g.add(top);
  const under = new THREE.Mesh(new THREE.ConeGeometry(r * .95, r * 1.6, 9), rockM); under.rotation.x = Math.PI; under.position.y = -1.2 - r * .8; g.add(under);
  // cristaux sur le bord
  for (let k = 0; k < 5; k++) { const a = rand(0, 6.28), c = new THREE.Mesh(new THREE.OctahedronGeometry(rand(.4, .9)), stoneM); c.position.set(Math.cos(a) * r * .8, rand(0, .6), Math.sin(a) * r * .8); c.scale.y = 2; g.add(c); }
  scene.add(g); decor.push(g);
  const I = { x, y, z, r }; islands.push(I); return I;
}
function walkway(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
  const x0 = a.x + ux * (a.r - .8), z0 = a.z + uz * (a.r - .8), x1 = b.x - ux * (b.r - .8), z1 = b.z - uz * (b.r - .8);
  const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.ceil(Math.max(l / 2.1, Math.abs(b.y - a.y) / .45)));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = a.y + (b.y - a.y) * t;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.2, .35, 8), stoneM); m.position.set(x, y - .175, z); m.rotation.y = rand(0, 3); scene.add(m); decor.push(m);
    stones.push({ x, y, z, r: 1.45 });
  }
}
function vent(I, h) {
  const g = new THREE.Group(); g.position.set(I.x + I.r * .45, I.y + .05, I.z);
  g.add(new THREE.Mesh(new THREE.RingGeometry(.6, 1.1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6affd8, transparent: true, opacity: .9, toneMapped: false })));
  const col = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, h, 16, 1, true).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ color: 0x6affd8, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  g.add(col); scene.add(g); decor.push(g); vents.push({ x: g.position.x, y: g.position.y, z: g.position.z, h });
}
// morceaux de ville à l'envers qui flottent autour
function invertedCity() {
  const winT = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#2a2040'; x.fillRect(0, 0, 64, 128); for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) { x.fillStyle = Math.random() < .4 ? '#ffcf7a' : '#3e3360'; x.fillRect(6 + i * 15, 6 + j * 12, 9, 7); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const bm = new THREE.MeshStandardMaterial({ map: winT, emissive: 0xffffff, emissiveMap: winT, emissiveIntensity: .5, roughness: .8 });
  const roofM = new THREE.MeshStandardMaterial({ color: 0x8a3a3a, flatShading: true });
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * 6.28 + rand(-.2, .2), d = rand(70, 120), w = rand(6, 12), h = rand(14, 30), g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bm); g.add(b);
    const r = new THREE.Mesh(new THREE.ConeGeometry(w * .75, w * .7, 4), roofM); r.rotation.set(Math.PI, Math.PI / 4, 0); r.position.y = -h / 2 - w * .35; g.add(r);
    g.position.set(C.x + Math.cos(a) * d, Y0 + rand(-25, 35), C.z + Math.sin(a) * d); g.rotation.set(Math.PI + rand(-.3, .3), rand(0, 6), rand(-.3, .3));
    g.userData.spin = rand(-.05, .05); scene.add(g); decor.push(g);
  }
  // une flèche de cathédrale géante, à l'envers, au-dessus de l'île centrale
  const sp = new THREE.Mesh(new THREE.ConeGeometry(6, 40, 8), new THREE.MeshStandardMaterial({ color: 0x5a4a70, flatShading: true, emissive: 0x1a0a30 }));
  sp.position.set(C.x, Y0 + 52, C.z); decor.push(sp); scene.add(sp); sp.userData.spin = .03;
}
function buildWorld() {
  world = { built: true };
  const hub = island(0, 0, 13, 0);
  const ring = [[36, 0, 8, 4], [18, 32, 7, -5], [-20, 30, 8, 8], [-38, -2, 7, 2], [-16, -33, 8, -6], [20, -32, 7, 10]].map(q => island(...q));
  ring.forEach(I => walkway(hub, I));
  walkway(ring[0], ring[1]); walkway(ring[3], ring[4]);
  const sky = island(-8, 6, 5, 34); // perchoir, atteint par le vent ascendant
  vent(hub, 34);
  W.floats = [(x, z) => { let best = null; for (const I of islands) if (Math.hypot(x - I.x, z - I.z) < I.r) best = Math.max(best ?? -1e9, I.y); for (const q of stones) if (Math.hypot(x - q.x, z - q.z) < q.r) best = Math.max(best ?? -1e9, q.y); return best; }];
  // Éclats : un sur 4 îles extérieures, un en haut du perchoir
  for (const I of [ring[1], ring[2], ring[4], ring[5], sky]) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(.6), new THREE.MeshBasicMaterial({ color: 0xff7ae8, toneMapped: false }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff7ae8, transparent: true, opacity: .18, depthWrite: false, blending: THREE.AdditiveBlending })); m.add(halo);
    m.position.set(I.x, I.y + 1.4, I.z); m.visible = false; scene.add(m); shards.push({ m, I, got: false });
  }
  world.exit = portal(0x6affd8); world.exit.position.set(hub.x, hub.y + 2.6, hub.z - 8); world.exit.visible = false; scene.add(world.exit);
  world.hub = hub; world.ring = ring;
  // ciel violet du Monde Parallèle : sphère autour de l'archipel
  world.dome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 16), new THREE.MeshBasicMaterial({ color: 0x1a0830, side: THREE.BackSide, fog: false, transparent: true, opacity: .85, depthWrite: false }));
  world.dome.position.set(C.x, Y0, C.z); world.dome.renderOrder = -5; scene.add(world.dome);
  setVisible(false);
}
function setVisible(v) { for (const d of decor) d.visible = v; world.dome.visible = v; for (const s of shards) s.m.visible = v && !s.got; if (!v) world.exit.visible = false; }

// ------------------------------------------------------------------ entrée, sortie
const SHADOW = () => ({ skin: 5, hair: 3, hairCol: 0, beard: 0, build: 2, outfit: 2, shoes: 0, watch: false, chain: false });
function enter() {
  const p = A.pl; if (p.car) { A.toast('Sors du véhicule pour traverser la Faille', true); return; }
  if (!world) buildWorld();
  setVisible(true); shards.forEach(s => { s.got = false; s.m.visible = true; });
  run = { t: 0, got: 0, foes: [], boss: null, phase: 'shards', spawnT: 2 };
  p.x = world.hub.x; p.z = world.hub.z + 6; p.y = world.hub.y + .5; p.vy = 0; p.fly = false;
  A.setYaw && A.setYaw(0);
  // Reflets gardiens sur les îles extérieures
  for (const I of world.ring) for (let k = 0; k < 2; k++) spawnReflet(I);
  st().runs++;
  A.say([{ who: 'Le Monde Parallèle', col: '#d08cff', txt: 'La ville flotte, la gravité ment. Trouve les 5 Éclats du Reflet. Ne tombe pas : la Faille te recracherait en bas.' }]);
}
function spawnReflet(I, big) {
  const a = rand(0, 6.28), d = big ? 0 : rand(0, I.r * .6), x = I.x + Math.cos(a) * d, z = I.z + Math.sin(a) * d;
  const h = makeHostile(x, I.y, z, 0xb46cff, { gang: big ? 'reflet-boss' : 'reflet', hp: big ? 1100 : 140, alert: false, look: SHADOW(), onKill: () => { addStyle(big ? 800 : 150, big ? 'Reflet vaincu' : 'Reflet dissipé'); if (big) winRun(); } });
  // silhouette d'ombre : matériaux sombres et lueur violette
  h.hm.g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color && o.material.color.multiplyScalar(.15); if (o.material.emissive) { o.material.emissive.setHex(0x5a1aa8); o.material.emissiveIntensity = .7; } } });
  if (big) { h.hm.g.scale.setScalar(1.6); const cape = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.4), new THREE.MeshBasicMaterial({ color: 0x5a1aa8, side: THREE.DoubleSide })); cape.position.set(0, 1, -.25); h.hm.g.add(cape); }
  h.home = I; h.sp = big ? 4.2 : 3.4; h.shooter = big || Math.random() < .4; h.noCount = false;
  run.foes.push(h); return h;
}
function leave(why) {
  const r = run; run = null;
  for (const h of r.foes) removeHostile(h);
  setVisible(false); hud(null);
  const home = rift.userData.home, p = A.pl;
  if (why !== 'fall') { p.x = home.x + 3; p.z = home.z + 3; p.y = groundAt(p.x, p.z, home.y + 2); p.vy = 0; }
  if (why === 'fall') A.toast('Tu es tombé du Monde Parallèle… la Faille t’a recraché', true);
  if (why === 'quit') A.toast('Tu repasses la Faille. Les Éclats se dispersent.');
}
function winRun() {
  run.phase = 'exit'; world.exit.visible = true;
  const s = st(), first = !s.done; s.done++;
  const v = first ? 3000 : 1200; addMoney(v, 'Monde Parallèle');
  const sup = supState(); if (first) sup.tokens = (sup.tokens || 0) + 1;
  A.say([{ who: 'Reflet du Bouclier', col: '#d08cff', txt: 'Tu m’as battu… avec mes propres pouvoirs. La sortie est ouverte.' }, { who: 'Le Monde Parallèle', col: '#6affd8', txt: '+' + v + ' CHF' + (first ? ' · +1 point de pouvoir (Empire > Pouvoirs)' : '') + '. Passe le portail vert pour rentrer.' }]);
}

// ------------------------------------------------------------------ boucle
function hud(t, v) { if (!t) return hudEl.classList.add('hidden'); hudEl.classList.remove('hidden'); hudEl.querySelector('b').textContent = t; hudEl.querySelector('span').textContent = v; }
function runTick(dt) {
  const r = run, p = A.pl, now = performance.now() * .001; r.t += dt;
  // gravité plus faible
  if (!p.ground && !p.fly) p.vy += 7 * dt;
  // ambiance : brouillard violet dense qui cache la ville en bas
  scene.fog.color.setHex(0x1a0830); scene.fog.density = .0075;
  if (p.y < Y0 - 60) { leave('fall'); return; }
  // vents ascendants
  for (const v of vents) if (Math.hypot(p.x - v.x, p.z - v.z) < 1.1 && p.y < v.y + 2) { p.vy = 25; p.ground = false; p.y += .3; A.shake && A.shake(.1); }
  // Éclats
  for (const s of shards) if (!s.got) {
    s.m.rotation.y += dt * 2; s.m.position.y = s.I.y + 1.4 + Math.sin(now * 2 + s.I.x) * .25;
    if (Math.hypot(p.x - s.m.position.x, p.y + 1 - s.m.position.y, p.z - s.m.position.z) < 1.8) {
      s.got = true; s.m.visible = false; r.got++; addStyle(200, 'Éclat'); A.shake && A.shake(.15);
      A.toast('Éclat du Reflet ' + r.got + '/5');
      if (r.got === 5) { r.phase = 'boss'; r.boss = spawnReflet(world.hub, true); r.boss.alert = true; A.say([{ who: 'Reflet du Bouclier', col: '#d08cff', txt: 'Cinq Éclats… tu m’as réveillé. Je suis toi, en mieux.' }]); }
    }
  }
  // Reflets : patrouillent leur île, chassent le joueur s'il y met les pieds (ou partout pour le boss)
  for (const h of r.foes) {
    if (h.dead) continue; if (!h.shooter) h.fireT = 9;
    const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz), I = h.home, onMine = Math.hypot(p.x - I.x, p.z - I.z) < I.r + 4 && Math.abs(p.y - I.y) < 6;
    if (h.gang === 'reflet-boss' || onMine) { h.alert = true; if (!h.frozenT && l > 2) { h.x += dx / l * h.sp * dt; h.z += dz / l * h.sp * dt; } }
    const cx = h.x - I.x, cz = h.z - I.z, cl = Math.hypot(cx, cz), lim = h.gang === 'reflet-boss' ? I.r - 1 : I.r - .8; if (cl > lim) { h.x = I.x + cx / cl * lim; h.z = I.z + cz / cl * lim; }
    h.y = I.y; h.hm.g.position.set(h.x, h.y, h.z);
    if (l < 2.3 && Math.abs(p.y - h.y) < 2) { h.mt = (h.mt || 0) - dt; if (h.mt <= 0) { h.mt = 1; A.hurt(h.gang === 'reflet-boss' ? 16 : 7); } }
  }
  // le boss téléporte de temps en temps derrière le joueur
  if (r.boss && !r.boss.dead) { r.bt = (r.bt || 6) - dt; if (r.bt <= 0) { r.bt = rand(5, 8); const b = r.boss, a = A.yaw ? A.yaw() : 0; b.x = p.x + Math.sin(a) * 3; b.z = p.z + Math.cos(a) * 3; A.toast('Le Reflet surgit derrière toi !'); } }
  // sortie
  world.exit.userData.disc.rotation.z -= dt * 1.5;
  if (r.phase === 'exit') { const e = world.exit.position; if (Math.hypot(p.x - e.x, p.z - e.z) < 2.2 && Math.abs(p.y + 1 - e.y) < 3) { leave('win'); return; } }
  if (S.hp <= 0) { leave('ko'); return; }
  hud('Monde Parallèle', r.phase === 'shards' ? 'Éclats ' + r.got + '/5' : r.phase === 'boss' ? 'Reflet ' + Math.max(0, Math.round(r.boss.hp / 11)) + ' %' : 'Portail vert ouvert');
  for (const d of decor) if (d.userData.spin) d.rotation.y += d.userData.spin * dt;
}
export function initParallele(api) {
  A = api; st();
  hudEl = document.createElement('div'); hudEl.id = 'para'; hudEl.className = 'hidden'; hudEl.innerHTML = '<b></b><span></span>'; document.getElementById('hud').appendChild(hudEl);
  try { buildRift(); } catch (e) { console.warn('parallele', e); }
  ready = true;
}
export function paralleleTick(dt) {
  if (!ready || !A || !rift) return;
  const p = A.pl, open = isNight(), u = rift.userData;
  u.disc.rotation.z += dt * (open ? 1.6 : .3); u.disc.material.opacity = open ? 1 : .25; u.lt.intensity = open ? 10 + Math.sin(performance.now() * .005) * 3 : 1.5;
  rift.scale.setScalar(open ? 1 : .55);
  if (run) { runTick(dt); return; }
  const h = u.home;
  if (!p.car && !A.inside() && Math.hypot(p.x - h.x, p.z - h.z) < 3.2) {
    if (open) A.prompt('<b>E</b> Traverser la Faille vers le Monde Parallèle' + (st().done ? ' (vaincu ' + st().done + '×)' : ''), enter);
    else A.prompt('La Faille est scellée · elle s’ouvre la nuit (20 h à 6 h)', () => A.toast('Reviens après 20 h, ou avance l’heure avec T'));
  }
}
export const paraBusy = () => !!run;
export function paraMini(dot) { if (rift && !run) dot(rift.userData.home.x, rift.userData.home.z, isNight() ? '#d08cff' : '#6a4a8a', 4.5); }
export function paraPanel() { const s = st(); return `<h4 class="emp-sub">Le Monde Parallèle</h4><p style="color:var(--muted);margin:2px 0 6px">Une Faille violette s’ouvre la nuit près de la Cathédrale. Traversées : ${s.runs} · Reflet du Bouclier vaincu : ${s.done}×. La première victoire rapporte 3000 CHF et 1 point de pouvoir.</p>`; }
export const PARA_DBG = { enter, leave, get run() { return run; }, shards, islands, vents, get rift() { return rift; }, get world() { return world; } };
