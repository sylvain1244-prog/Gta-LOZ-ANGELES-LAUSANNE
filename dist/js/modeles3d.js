// v59 : MODÈLES 3D DE TOLEDO (GLB qu'il a fournis le 12 déc., allégés pour le téléphone avec glTF-Transform :
// ~40 000 sommets et textures 1024 px au lieu de 160 000 à 530 000 sommets et 4K ; voir tools/modeles3d.sh).
//  - personnages animés (marche) : kunoichi, androïde, vampire (la nuit) → promeneurs des parcs ; l'alien n'apparaît qu'à certains moments
//  - homme d'affaires : banquier de la place Saint-François (on peut lui parler)
//  - animaux : chat et chaton, chiot bouvier bernois, loup, kitsune à neuf queues (esprit gardien près de la Cathédrale)
//  - épée : « Épée kitsune », sur un socle près du Palais de Rumine ; on la prend avec E, puis elle est dans les armes
// Fichiers : assets/modeles3d/NOM.glb.b64.txt (l'hébergement de l'artefact refuse les .glb). Chaque modèle n'est chargé
// que quand le joueur approche d'un endroit où il apparaît. Debug : window.__M3D.
import { THREE, scene } from './core.js';
import { W, groundAt } from './world.js';
import { S, addMoney, save } from './game.js';
import { PL } from './mission.js';
import { PARKS57 } from './parcs.js';
import { ENV } from './env.js';
import { weapState, selectWeapon, renderWeapon } from './weapons.js';
import { VIV } from './vivant.js';
import { PEDS } from './npc.js';

let A = null, loaderP = null, cloneP = null;
const models = {}, things = [], walkers = [];
const LOAD_R = 230, SHOW_R = 110;
const st = () => { S.sup = S.sup || {}; return S.sup.m3d = S.sup.m3d || {}; };

function loader() {
  return loaderP ??= import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader());
}
function skel() { return cloneP ??= import('three/addons/utils/SkeletonUtils.js'); }
function model(name) {
  return models[name] ??= (async () => {
    const res = await fetch('assets/modeles3d/' + name + '.glb.b64.txt');
    if (!res.ok) throw new Error(name + ' HTTP ' + res.status);
    const raw = atob((await res.text()).trim()), b = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const g = await (await loader()).parseAsync(b.buffer, 'assets/modeles3d/');
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = !o.isSkinnedMesh; } });
    return g;
  })().catch(e => { console.warn('modèle 3D', name, e); delete models[name]; throw e; });
}
// pose le bas du modèle à y = 0 et règle sa hauteur (h en mètres ; 0 = taille d'origine)
function fit(obj, h) {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj, true), s = h ? h / Math.max(.01, b.max.y - b.min.y) : 1;
  const wrap = new THREE.Group(); obj.scale.multiplyScalar(s); obj.position.y -= b.min.y * s; wrap.add(obj); return wrap;
}
const here = () => A && A.currentCity() === 'lausanne' && !W.inside && A.pl.y < 300;
const night = () => ENV.hour >= 19 || ENV.hour < 6;
function spot(x, z) { try { const q = A.snapToWalk(x, z); if (q && Number.isFinite(q.x)) { x = q.x; z = q.z; } } catch (e) {} return offRoad(x, z); }
// jamais sur une chaussée : on cherche en spirale le point piéton le plus proche
function offRoad(x, z) {
  const bad = (a, b) => { try { return VIV.onCarRoad(a, b); } catch (e) { return false; } };
  if (!bad(x, z)) return { x, z };
  for (let r = 1.5; r <= 14; r += 1.5) for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!bad(px, pz) && !bad(px + .8, pz) && !bad(px - .8, pz)) return { x: px, z: pz }; }
  return { x, z };
}

// ------------------------------------------------------------------ objets fixes (animaux, banquier, épée)
function addThing(o) { o.root = new THREE.Group(); o.root.visible = false; scene.add(o.root); things.push(o); return o; }
async function build(o) {
  o.state = 'loading';
  try {
    const g = await model(o.name), m = fit(o.rigged ? (await skel()).clone(g.scene) : g.scene.clone(true), o.h);
    if (o.rotY) m.rotation.y = o.rotY;
    o.root.add(m); o.mesh = m;
    if (o.extra) o.extra(o, m, g);
    o.state = 'ready';
  } catch (e) { o.state = 'error'; }
}
function placeStatic(name, x, z, opt = {}) {
  // la place exacte (hors chaussée) est calculée au premier passage dans Lausanne (onCarRoad n'y répond qu'à ce moment)
  return addThing({ name, x, z, placed: !!opt.exact, when: opt.when, h: opt.h || 0, rotY: opt.rotY ?? Math.random() * 6.28, extra: opt.extra, act: opt.act, label: opt.label, night: opt.night, breathe: opt.breathe ?? .015, phase: Math.random() * 6 });
}

// ------------------------------------------------------------------ promeneurs animés des parcs
function parkCell(p) { const k = p.cells[(Math.random() * p.cells.length) | 0].split(',').map(Number), C = PARKS57.CELL; return { x: (k[0] + .5) * C, z: (k[1] + .5) * C }; }
function addWalker(name, park, opt = {}) {
  const p0 = parkCell(park);
  const w = { name, park, x: p0.x, z: p0.z, h: opt.h || 0, yaw: Math.random() * 6.28, tx: p0.x, tz: p0.z, wait: Math.random() * 3, night: opt.night, speed: opt.speed || 1.25, root: new THREE.Group(), state: 'idle', mixer: null };
  w.root.visible = false; scene.add(w.root); walkers.push(w); return w;
}
async function buildWalker(w) {
  w.state = 'loading';
  try {
    const g = await model(w.name), { clone } = await skel(), obj = clone(g.scene);
    const m = fit(obj, w.h); w.root.add(m);
    w.mixer = new THREE.AnimationMixer(obj);
    const clip = n => g.animations.find(a => a.name === n) || g.animations[0];
    w.walk = w.mixer.clipAction(clip('walk')); w.walk.play();
    w.walk.time = Math.random() * w.walk.getClip().duration;
    w.state = 'ready';
  } catch (e) { w.state = 'error'; }
}
function walkerTick(w, dt, pl) {
  const d = Math.hypot(pl.x - w.x, pl.z - w.z), hide = (w.night && !night()) || (w.when && !w.when());
  if (w.state === 'idle' && d < LOAD_R && !hide) buildWalker(w);
  w.root.visible = w.state === 'ready' && d < SHOW_R && !hide;
  if (!w.root.visible) return;
  if (w.wait > 0) { w.wait -= dt; w.walk.timeScale = 0; }
  else {
    const dx = w.tx - w.x, dz = w.tz - w.z, L = Math.hypot(dx, dz);
    if (L < .6) { const c = parkCell(w.park); w.tx = c.x; w.tz = c.z; w.wait = Math.random() < .35 ? 1 + Math.random() * 4 : 0; }
    else {
      const want = Math.atan2(dx, dz); let da = want - w.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
      w.yaw += da * Math.min(1, dt * 3);
      const step = w.speed * dt * Math.max(0, Math.cos(da)), nx = w.x + Math.sin(w.yaw) * step, nz = w.z + Math.cos(w.yaw) * step;
      if (PARKS57.cells.has(Math.floor(nx / PARKS57.CELL) + ',' + Math.floor(nz / PARKS57.CELL))) { w.x = nx; w.z = nz; }
      else { const c = parkCell(w.park); w.tx = c.x; w.tz = c.z; }
      w.walk.timeScale = w.speed / 1.25;
    }
  }
  if (d < 70) w.mixer.update(dt);
  w.root.position.set(w.x, groundAt(w.x, w.z), w.z); w.root.rotation.y = w.yaw;
}

// ------------------------------------------------------------------ épée dans la main du héros
const swordWaiters = [];
function swordMesh() {
  return model('fantasy-sword').then(g => {
    const s = g.scene.clone(true), grp = new THREE.Group();
    // modèle : lame vers -z, poignée vers +z (garde à z≈+0,2) ; on met la poignée dans la main et la lame devant
    s.rotation.y = Math.PI; s.position.z = .4; s.scale.setScalar(.95); grp.add(s); return grp;
  });
}
export function attachSword(g) { swordMesh().then(m => { if (g.parent) g.add(m); }).catch(() => {}); }

// ------------------------------------------------------------------ installation
export function initModeles3D(api) {
  A = api;
  const P = PARKS57.list || [];
  // promeneurs : deux de chaque, répartis dans les plus grands parcs (le vampire la nuit seulement)
  const kinds = [['kunoichi-rigged', {}], ['android-rigged', {}], ['guitarist-rigged', { speed: 1 }], ['vampire-rigged', { night: true, speed: 1.1 }]];
  if (P.length) kinds.forEach(([n, o], i) => { for (let k = 0; k < 2; k++) addWalker(n, P[(i * 2 + k) % Math.min(P.length, 8)], o); });
  // alien (souhait de Toledo) : jamais dans la rue, seulement à certains moments : la nuit entre 23 h et 4 h,
  // une nuit sur deux du jeu, au fond du plus grand parc, avec une lueur verte
  if (P.length) { const a = addWalker('alien-rigged', P[0], { speed: .8 }); a.when = () => (ENV.hour >= 23 || ENV.hour < 4) && (Math.floor((Date.now() / 1000 + 3600) / 1440) % 2 === 0);
    const gl = new THREE.PointLight(0x66ff99, 1.4, 7); gl.position.y = 1.2; a.root.add(gl);
    // vortex et space marine : arrivent avec l'alien, au même endroit du parc
    const c = parkCell(P[0]);
    placeStatic('wormhole', c.x, c.z, { exact: true, h: 0, rotY: 0, breathe: 0, when: a.when, extra: (o, m) => { m.scale.multiplyScalar(6); m.position.y = 1.4; o.spin2 = m; const l = new THREE.PointLight(0x8a5cff, 3, 14); l.position.y = 2; o.root.add(l); } });
    placeStatic('space-marine', c.x + 3.2, c.z + 1.5, { exact: true, h: 1.95, rotY: Math.PI * .75, breathe: .004, when: a.when }); }
  // animaux dans les parcs
  const park = i => P[i % Math.max(1, P.length)];
  const inPark = (i, dx = 0, dz = 0) => { const p = park(i); if (!p) return null; const c = parkCell(p); return { x: c.x + dx, z: c.z + dz }; };
  let q;
  if ((q = inPark(8))) { placeStatic('cat', q.x, q.z, { exact: true, h: .42 }); placeStatic('kitten', q.x + 1.1, q.z + .6, { exact: true, h: .24 }); }
  if ((q = inPark(1))) placeStatic('puppy', q.x, q.z, { exact: true, h: .42 });
  if ((q = inPark(0))) placeStatic('wolf', q.x, q.z, { exact: true, h: .95, label: 'Loup' });
  // kitsune : esprit gardien à la Cathédrale (bénédiction une fois par partie)
  if (PL.cath) placeStatic('kitsune-fox', PL.cath.x + 14, PL.cath.z + 9, { h: 1.2, rotY: 2.4, breathe: .02,
    extra: (o, m) => { const l = new THREE.PointLight(0xffb070, 2.2, 9); l.position.y = 1.4; o.root.add(l); o.light = l;
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.35, 40), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = .03; o.root.add(ring); o.ring = ring; },
    act: o => st().kitsune ? null : ['Recevoir la bénédiction du kitsune', () => { st().kitsune = Date.now(); addMoney(2000); A.toast('Le kitsune du Léman te bénit : +2 000 CHF. Ses neuf queues brillent un instant.'); save(); }] });
  // banquier : place Saint-François
  if (PL.stf) placeStatic('businessman', PL.stf.x - 9, PL.stf.z + 6, { h: 1.8, rotY: .6, breathe: .006,
    act: () => ['Parler au banquier', () => { const tips = ['« Les trafics du Rôtillon rapportent gros. Mais la Garde surveille. »', '« Un héros riche, c’est un héros qui achète des voitures. Le garage du Petit-Chêne t’attend. »', '« Le kitsune de la Cathédrale porte bonheur. Allez le voir, il ne mord pas. »', '« L’Épée kitsune dort près du Palais de Rumine. Personne n’a encore osé la prendre. »']; A.toast(tips[(Math.random() * tips.length) | 0]); }] });
  // épée sur un socle, près du Palais de Rumine (Riponne)
  if (PL.riponne) placeStatic('fantasy-sword', PL.riponne.x + 18, PL.riponne.z - 16, { h: 0, rotY: 0, breathe: 0,
    extra: (o, m) => { const ped = new THREE.Mesh(new THREE.CylinderGeometry(.42, .5, .9, 16), new THREE.MeshStandardMaterial({ color: 0x8d8a83, roughness: .85 })); ped.position.y = .45; ped.castShadow = true; o.root.add(ped);
      m.rotation.set(Math.PI / 2, 0, 0); m.position.y = 1.55; o.spin = m; const l = new THREE.PointLight(0x7fb4ff, 1.6, 6); l.position.y = 1.6; o.root.add(l); o.light = l; },
    act: o => st().sword ? null : ['Prendre l’Épée kitsune', () => { const w = weapState(); if (!w.owned.includes('epee')) w.owned.push('epee'); st().sword = Date.now(); selectWeapon('epee'); renderWeapon(); A.toast('Épée kitsune ajoutée à tes armes (corps à corps, très puissante).'); save(); }] });

  window.__M3D = { things, walkers, models, load: model, st, pool, get peds() { return PEDS.filter(p => p.m3d).length; }, get pedStat() { return { total: PEDS.length, marked: PEDS.filter(p => p.m3d).length, on: PEDS.filter(p => p.m3dOn).length, bodies: PEDS.filter(p => p.body && p.body.root.visible).map(p => [p.x | 0, p.z | 0, p.m3d]) }; } };
}

// ------------------------------------------------------------------ passants : une partie des anciens PNJ dessinés (human.js)
// prend un corps GLB de Toledo. Les PNJ réalistes (realhuman.js) et Kaito ne sont pas touchés : realhuman ignore les corps cachés.
const PED_SHARE = .7, POOL = 14, PED_R = 105;
const PED_KINDS = ['kunoichi-rigged', 'android-rigged', 'guitarist-rigged', 'kunoichi-rigged', 'android-rigged', 'guitarist-rigged', 'vampire-rigged'];
const pool = {}; let pedsInit = false;
function initPeds() {
  pedsInit = true;
  PEDS.forEach((p, i) => { if (p.role && p.role.stand) return; const u = p.hm && p.hm.g && p.hm.g.userData; if (u && (u.realPriority || p.hm.namedPortrait || p.hm.heroPortrait)) return; if (((i * 0.6180339) % 1) < PED_SHARE) p.m3d = PED_KINDS[i % PED_KINDS.length]; });
}
function takeBody(kind) {
  const L = pool[kind] ??= { free: [], all: 0, g: null };
  if (L.free.length) return L.free.pop();
  if (!L.g || L.all >= POOL) return null;
  const obj = L.clone(L.g.scene), root = fit(obj, kind === 'vampire-rigged' ? 1.82 : 0); scene.add(root);
  const mixer = new THREE.AnimationMixer(obj), clip = n => L.g.animations.find(a => a.name === n) || L.g.animations[0];
  const b = { root, mixer, walk: mixer.clipAction(clip('walk')), run: mixer.clipAction(clip('run')) }; b.walk.play(); L.all++; return b;
}
function giveBack(kind, b) { b.root.visible = false; pool[kind].free.push(b); }
function pedsTick(dt, pl) {
  if (!pedsInit) { if (PEDS.length) initPeds(); else return; }
  const near = [];
  for (const p of PEDS) {
    if (!p.m3d) continue;
    const off = p.m3d === 'vampire-rigged' && !night();
    const d = Math.hypot(p.x - pl.x, p.z - pl.z);
    if (!off && d < PED_R) near.push([d, p]); else { if (p.body) { giveBack(p.m3d, p.body); p.body = null; } p.m3dOn = off; } // vampire de jour : caché ; loin : ancien corps (de toute façon hors LOD)
  }
  near.sort((a, b) => a[0] - b[0]);
  near.forEach(([d, p], k) => {
    const L = pool[p.m3d] ??= { free: [], all: 0, g: null };
    if (!L.g && !L.loading) { L.loading = true; Promise.all([model(p.m3d), skel()]).then(([g, S]) => { L.g = g; L.clone = S.clone; }).catch(() => {}); }
    if (k >= POOL * 2) { if (p.body) { giveBack(p.m3d, p.body); p.body = null; } p.m3dOn = false; return; }
    if (!p.body) p.body = takeBody(p.m3d);
    const b = p.body; p.m3dOn = !!b; if (!b) return; // tant que le GLB n'est pas prêt, l'ancien corps reste visible
    b.root.visible = true; b.root.position.set(p.x, p.y, p.z); b.root.rotation.y = p.h;
    const run = p.state === 'run';
    if (run !== b.isRun) { b.isRun = run; (run ? b.run : b.walk).reset().play(); (run ? b.walk : b.run).stop(); }
    const ts = p.state === 'stand' ? 0 : run ? 1 : (p.speed || 1.3) / 1.25; (run ? b.run : b.walk).timeScale = ts;
    if (d < 55) b.mixer.update(dt);
  });
}
function hideAllPeds() { for (const p of PEDS) { if (p.body) { giveBack(p.m3d, p.body); p.body = null; } p.m3dOn = false; } }

export function modeles3DTick(dt) {
  if (!A || !here()) { for (const o of things) o.root.visible = false; for (const w of walkers) w.root.visible = false; hideAllPeds(); return; }
  try { pedsTick(dt, A.pl); } catch (e) { if (!window.__m3dPedErr) { window.__m3dPedErr = 1; console.warn('passants GLB', e); } }
  const pl = A.pl, t = performance.now() / 1000;
  for (const w of walkers) walkerTick(w, dt, pl);
  for (const o of things) {
    if (!o.placed) { const q = spot(o.x, o.z); o.x = q.x; o.z = q.z; o.placed = true; }
    const d = Math.hypot(pl.x - o.x, pl.z - o.z);
    if (o.name === 'fantasy-sword' && st().sword) { o.root.visible = false; continue; }
    if (!o.state && d < LOAD_R) build(o);
    o.root.visible = o.state === 'ready' && d < SHOW_R && !(o.when && !o.when());
    if (!o.root.visible) continue;
    o.root.position.set(o.x, groundAt(o.x, o.z), o.z);
    if (o.mesh && o.breathe) o.mesh.scale.y = 1 + Math.sin(t * 1.6 + o.phase) * o.breathe;
    if (o.spin2) o.spin2.rotation.y = t * .6;
    if (o.spin) { o.spin.rotation.z = t * .8; o.spin.position.y = 1.55 + Math.sin(t * 1.4) * .06; }
    if (o.ring) o.ring.material.opacity = .3 + Math.sin(t * 2) * .15;
    if (o.act && d < 3.6 && !pl.car && !A.dialogOpen()) { const a = o.act(o); if (a) A.prompt('<b>E</b> ' + a[0], a[1]); }
  }
}

// ------------------------------------------------------------------ kitsune à la maison (souhait de Toledo, 12 déc.)
// statuette posée dans un décor (arbre à chat)
export function placeModel(name, parent, { x = 0, y = 0, z = 0, h = 0, rotY = 0 } = {}) {
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = rotY; parent.add(grp);
  model(name).then(g => { const m = fit(g.scene.clone(true), h); grp.add(m); }).catch(() => {});
  return grp;
}
// poster : le kitsune est rendu une fois dans une image, avec un titre, puis collé sur un cadre
export function kitsunePoster(parent, { x = 0, y = 0, z = 0, rotY = 0, w = .8, hgt = 1.15 } = {}) {
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = rotY; parent.add(grp);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + .08, hgt + .08, .03), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .5 })); grp.add(frame);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7 }); mat.color.set(0x7a1520);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), mat); pic.position.z = .017; grp.add(pic);
  model('kitsune-fox').then(g => {
    const R = window.__LZ && window.__LZ.renderer; if (!R) return;
    const PW = 384, PH = Math.round(PW * hgt / w), rt = new THREE.WebGLRenderTarget(PW, PH, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x5a0f18);
    sc.add(new THREE.HemisphereLight(0xffe0c0, 0x301018, 2.4)); const dl = new THREE.DirectionalLight(0xffffff, 2.6); dl.position.set(2, 3, 3); sc.add(dl);
    const m = fit(g.scene.clone(true), 1.2); sc.add(m);
    const cam = new THREE.PerspectiveCamera(32, PW / PH, .05, 50); cam.position.set(1.7, 1.1, 2.6); cam.lookAt(0, .62, 0);
    const prev = R.getRenderTarget(); R.setRenderTarget(rt); R.render(sc, cam); R.setRenderTarget(prev);
    const px = new Uint8Array(PW * PH * 4); R.readRenderTargetPixels(rt, 0, 0, PW, PH, px); rt.dispose();
    const c = document.createElement('canvas'); c.width = PW; c.height = PH; const x2 = c.getContext('2d'), im = x2.createImageData(PW, PH);
    for (let j = 0; j < PH; j++) im.data.set(px.subarray((PH - 1 - j) * PW * 4, (PH - j) * PW * 4), j * PW * 4);
    x2.putImageData(im, 0, 0);
    const gr = x2.createLinearGradient(0, PH * .72, 0, PH); gr.addColorStop(0, 'rgba(20,0,5,0)'); gr.addColorStop(1, 'rgba(20,0,5,.85)'); x2.fillStyle = gr; x2.fillRect(0, PH * .72, PW, PH * .28);
    x2.fillStyle = '#ffd38a'; x2.textAlign = 'center'; x2.font = 'bold 34px serif'; x2.fillText('KITSUNE', PW / 2, PH - 52); x2.font = '18px serif'; x2.fillStyle = '#f3e3d0'; x2.fillText('L’esprit aux neuf queues du Léman', PW / 2, PH - 22);
    x2.strokeStyle = '#d9b46a'; x2.lineWidth = 3; x2.strokeRect(10, 10, PW - 20, PH - 20);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true;
  }).catch(() => {});
  return grp;
}
