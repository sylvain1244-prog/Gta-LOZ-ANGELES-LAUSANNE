// v23 « Mondes et mini-jeux » : un menu sur l'écran titre.
// Mondes : la ville transformée en Los Angeles (neige, 2088 néon, orage, sunset, 1925, LA 2100), plus le Monde Parallèle.
// v27 : chaque monde L.A. a ses palmiers, ses lettres géantes sur la colline et ses détails propres.
// Mini-jeux : jouables directement depuis le titre, sur un canvas 2D (records dans localStorage 'lzs-mini').
import { THREE, scene, camera, renderer, $ } from './core.js';
import { MAT } from './materials.js';
import { groundAt } from './world.js';
import { ENV, ENVX } from './env.js';
import { TRAFFIC_FX } from './npc.js';
import { S, addMoney, load } from './game.js';
import { supState } from './powers.js';
import { PARA_DBG } from './parallele.js';
import { initFutur, futurEnter, futurLeave, futurTick, futurTops, FY, FR, palmGeos } from './futur.js';

let A = null, pending = null, cur = null, delay = 0;
const C = h => new THREE.Color(h);
const rnd = (a, b) => a + Math.random() * (b - a);

// ------------------------------------------------------------------ définitions des mondes
const WORLDS = [
  { id: 'neige', ico: '❄️', name: 'Los Angeles sous la neige', txt: 'Miracle météo : palmiers enneigés, lettres givrées sur la colline, patinoire et bonshommes de neige. Trouve 12 flocons dorés.', grad: '#9fc4e8,#eef4fa', item: 'Flocons dorés', n: 12, col: 0xffd76a, gain: 150 },
  { id: 'neo', ico: '🌆', name: 'Los Angeles 2088', txt: 'Nuit violette éternelle, palmiers néon, voitures en lévitation, dirigeables publicitaires et hologrammes géants. 12 puces quantiques à voler.', grad: '#2a0a52,#ff3ad0', item: 'Puces quantiques', n: 12, col: 0x3affff, gain: 200 },
  { id: 'orage', ico: '⚡', name: 'Los Angeles · Tempête', txt: 'La foudre frappe sans arrêt, les palmiers plient sous le vent, les lettres de la colline grésillent. Ramasse les orbes des éclairs : énergie et CHF.', grad: '#101624,#6a8cff', item: 'Orbes de foudre', n: 0, col: 0x9cc8ff, gain: 100 },
  { id: 'sunset', ico: '🌅', name: 'Los Angeles Sunset', txt: 'Heure dorée sans fin : soleil géant sur l’horizon, allées de palmiers, lanternes célestes. 10 lanternes perdues.', grad: '#ff8a4a,#ffd27a', item: 'Lanternes perdues', n: 10, col: 0xff9a3a, gain: 150 },
  { id: 'film', ico: '🎞️', name: 'Los Angeles 1925', txt: 'L’âge d’or du cinéma muet : noir et blanc, grain, projecteurs d’avant-première qui balaient le ciel. Retrouve 10 bobines.', grad: '#222,#bbb', item: 'Bobines', n: 10, col: 0xffffff, gain: 150 },
  { id: 'futur', ico: '🏙️', name: 'Los Angeles 2100', txt: 'La mégapole flotte à 700 m : tours de lumière, lettres géantes, palmiers néon, ascenseur spatial, anneaux orbitaux, show de 600 drones. 15 cristaux temporels.', grad: '#062a3a,#2ff0ff', item: 'Cristaux temporels', n: 15, col: 0x9ff8ff, gain: 250 },
  { id: 'para', ico: '🌀', name: 'Faille · Monde Parallèle', txt: 'Direct dans l’archipel flottant au-dessus de la ville, sans attendre la nuit.', grad: '#3a0a6a,#d08cff' },
];
const GAMES = [
  { id: 'vol', ico: '🦸', name: 'Vol au-dessus du Léman', txt: 'Maintiens le doigt pour monter. Évite drones et nuages d’orage, attrape les jetons.' },
  { id: 'garde', ico: '⛪', name: 'Garde de la Cathédrale', txt: 'Les Reflets d’ombre marchent sur la Cathédrale. Touche-les pour les foudroyer.' },
  { id: 'memo', ico: '🃏', name: 'Mémoire des Jetons', txt: 'Retrouve les 9 paires le plus vite possible.' },
  { id: 'quiz', ico: '❓', name: 'Quiz de Lausanne', txt: '10 questions, 12 secondes chacune. Combien en sais-tu sur ta ville ?' },
];

// ------------------------------------------------------------------ records
const REC = (() => { try { return JSON.parse(localStorage.getItem('lzs-mini') || '{}'); } catch (e) { return {}; } })();
function setRec(id, v) { if (v > (REC[id] || 0)) { REC[id] = v; try { localStorage.setItem('lzs-mini', JSON.stringify(REC)); } catch (e) {} return true; } return false; }

// ------------------------------------------------------------------ menu
let menu = null, tab = 'mondes';
function buildMenu() {
  menu = document.createElement('div'); menu.id = 'mondes'; menu.className = 'screen hidden';
  menu.innerHTML = `<div class="mw"><div class="mh"><div class="mtabs"><button data-t="mondes">Époques & failles</button><button data-t="jeux">Mini-jeux</button></div><button class="mx" aria-label="Fermer">✕</button></div><div class="mgrid"></div></div>`;
  document.body.appendChild(menu);
  menu.querySelector('.mx').onclick = closeMenu;
  menu.querySelectorAll('.mtabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; render(); });
}
function render() {
  menu.querySelectorAll('.mtabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  const g = menu.querySelector('.mgrid'), list = tab === 'mondes' ? WORLDS : GAMES;
  g.innerHTML = list.map(w => `<button class="mcard" data-id="${w.id}" style="--g:linear-gradient(135deg,${w.grad || '#3a2a14,#d9b46a'})"><span class="mi">${w.ico}</span><b>${w.name}</b><small>${w.txt}</small>${tab === 'jeux' ? `<em>Record : ${REC[w.id] || 0}</em>` : ''}</button>`).join('');
  g.querySelectorAll('.mcard').forEach(b => b.onclick = () => tab === 'mondes' ? goWorld(b.dataset.id) : startGame(b.dataset.id));
}
function openMenu() { if (!menu) buildMenu(); render(); menu.classList.remove('hidden'); }
function closeMenu() { menu && menu.classList.add('hidden'); }

function goWorld(id) {
  closeMenu(); pending = id; delay = 1.2;
  if (cur) leaveWorld(true);
  if (S.state === 'play') return;
  const b = $('btn-continue');
  if (load() && b) b.click(); else $('btn-new').click();
}

// ------------------------------------------------------------------ objets communs : collectibles et puce HUD
let grp = null, items = [], got = 0, chip = null, fx = [];
function chipText() {
  const w = cur.def; const n = w.n ? ` · ${w.item} ${got}/${w.n}` : w.id === 'orage' ? ` · ${w.item} ${got}` : '';
  chip.innerHTML = `<span>${w.ico} ${w.name}${n}</span><button aria-label="Quitter le monde">✕</button>`;
  chip.querySelector('button').onclick = () => leaveWorld();
}
function orbMesh(col, kind) {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
  const geo = kind === 'flake' ? new THREE.OctahedronGeometry(.45, 0) : kind === 'chip' ? new THREE.BoxGeometry(.7, .12, .7) : kind === 'film' ? new THREE.CylinderGeometry(.45, .45, .14, 16) : new THREE.IcosahedronGeometry(.42, 1);
  const core = new THREE.Mesh(geo, m); if (kind === 'film') core.rotation.x = Math.PI / 2; g.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.scale.setScalar(2.6); g.add(halo);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 30, 6, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  beam.position.y = 15; g.add(beam);
  return g;
}
let _glow = null;
function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); _glow = new THREE.CanvasTexture(c); return _glow;
}
function spread(n, kind, col, hi) {
  const p = A.pl;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + rnd(-.3, .3), d = rnd(35, 230);
    const q = A.snapToWalk(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d);
    const y = groundAt(q.x, q.z, (q.y ?? 0) + 2) + 1.3 + (hi && i % 3 === 0 ? rnd(12, 30) : 0);
    addItem(q.x, y, q.z, kind, col);
  }
}
function addItem(x, y, z, kind, col, life) {
  const m = orbMesh(col, kind); m.position.set(x, y, z); grp.add(m);
  items.push({ m, x, y, z, ph: Math.random() * 6, life: life || 0 });
}

// ------------------------------------------------------------------ appliquer / quitter un monde
const SAVED = new Map();
function tintMat(m, emis, k) {
  if (!m) return; if (!SAVED.has(m)) SAVED.set(m, { e: m.emissive ? m.emissive.clone() : null, c: m.color.clone() });
  m.userData.snowK = k; m.userData.snowC = C(emis);
}
function restoreMats() { for (const [m, v] of SAVED) { if (v.e) m.emissive.copy(v.e); m.color.copy(v.c); delete m.userData.snowK; } SAVED.clear(); }

function applyWorld(id) {
  const def = WORLDS.find(w => w.id === id); if (!def) return;
  if (id === 'para') { A.pl.car && A.toast('Sors du véhicule…', true); PARA_DBG.enter(); A.toast('🌀 Bienvenue dans le Monde Parallèle'); return; }
  cur = { def, t: 0, strikeT: 2 }; got = 0; items = []; fx = [];
  grp = new THREE.Group(); grp.name = 'monde-' + id; scene.add(grp);
  if (!chip) { chip = document.createElement('div'); chip.id = 'mondechip'; document.body.appendChild(chip); }
  chip.classList.remove('hidden');
  if (id === 'neige') {
    Object.assign(ENVX, { fog: C(0xd6dee8), fogD: .0045, sky: C(0xbfcad6), skyK: .55, weather: 'clair' });
    for (const k of ['grass', 'sidewalk', 'trottoir', 'path', 'cobble']) tintMat(MAT[k], 0xc8d4e0, .75);
    for (const k of ['rooftile', 'slate', 'flatroof']) tintMat(MAT[k], 0xdfe8f0, .95);
    tintMat(MAT.asphalt, 0x8090a0, .25);
    grp.add(makeSnow()); snowmen(14); spread(def.n, 'flake', def.col);
    palms('snow'); hillSign('LOS ANGELES', '#e8f6ff', '#7fc8ff'); rink();
  } else if (id === 'neo') {
    Object.assign(ENVX, { hour: 23.2, fog: C(0x6a1aa0), fogD: .0055, sky: C(0x3a0a70), skyK: .92, weather: 'clair' });
    TRAFFIC_FX.hover = 1; holograms(); spread(def.n, 'chip', def.col, true);
    palms('neon'); hillSign('LOS ANGELES', '#ff6ad5', '#ff3ad0'); blimps(); searchlights([0xff3ad0, 0x3affff]);
  } else if (id === 'orage') {
    Object.assign(ENVX, { hour: 22.5, weather: 'orage', fog: C(0x1a2030), fogD: .005 });
    const L = new THREE.PointLight(0xbcd4ff, 0, 400, 1.4); grp.add(L); cur.flash = L;
    palms('storm'); hillSign('LOS ANGELES', '#dfe8ff', '#6a8cff'); cur.signFlicker = true;
  } else if (id === 'sunset') {
    Object.assign(ENVX, { hour: 19.25, fog: C(0xff9a5a), fogD: .0022, sky: C(0xff7a3a), skyK: .35, weather: 'clair' });
    lanterns(); spread(def.n, 'orb', def.col, true);
    palms('sunset'); hillSign('LOS ANGELES', '#fff2d0', '#ff8a3a'); bigSun();
  } else if (id === 'futur') {
    Object.assign(ENVX, { hour: 22.6, fog: C(0x0a1a30), fogD: .0011, sky: C(0x081430), skyK: .55, weather: 'clair' });
    const city = futurEnter(), T = futurTops();
    for (let i = 0; i < 7; i++) { const q = T[(i * 7 + 3) % T.length]; addItem(q[0], q[1] + 1.4, q[2], 'flake', def.col); }
    for (let i = 0; i < 8; i++) { let x = 0, z = 0; for (let k = 0; k < 30; k++) { const a = Math.random() * 6.28, d = 90 + Math.random() * (FR - 120); x = Math.cos(a) * d; z = Math.sin(a) * d; if (!city.solids.some(s => s.r ? Math.hypot(x - s.x, z - s.z) < s.r + 2 : Math.abs(x - s.x) < s.hw + 2 && Math.abs(z - s.z) < s.hd + 2)) break; } addItem(x, FY + 1.4, z, 'flake', def.col); }
  } else if (id === 'film') {
    Object.assign(ENVX, { hour: 15, weather: 'clair' });
    document.body.classList.add('film'); spread(def.n, 'film', def.col);
    palms('film'); hillSign('LOS ANGELES', '#ffffff', '#ffffff'); searchlights([0xffffff, 0xfff4d0], true);
  }
  chipText();
  A.toast(def.ico + ' ' + def.name + (def.n ? ' · trouve les ' + def.n + ' ' + def.item.toLowerCase() : ''));
}
function leaveWorld(silent) {
  if (!cur) return;
  for (const k in ENVX) ENVX[k] = k === 'skyK' ? .6 : null;
  if (cur.def.id === 'futur') futurLeave();
  TRAFFIC_FX.hover = 0; restoreMats(); document.body.classList.remove('film');
  if (grp) { scene.remove(grp); grp.traverse(o => { o.geometry && o.geometry.dispose(); }); }
  grp = null; items = []; fx = []; cur = null; chip && chip.classList.add('hidden');
  if (!silent) A.toast('Retour à Lausanne · histoire principale');
}

// ---- neige
function makeSnow() {
  const N = 5000, pos = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) pos[i] = Math.random();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: `uniform float uT; uniform vec3 uC; uniform float uPx;
      void main(){ vec3 B=vec3(90.,50.,90.); vec3 p=position;
        p.y=fract(p.y-uT*.045*(.7+p.x*.6)); p.x=fract(p.x+sin(uT*.6+p.z*30.)*.004-uC.x/B.x); p.z=fract(p.z-uC.z/B.z);
        vec3 w=uC+(p-.5)*B; w.x+= sin(uT+p.y*20.)*.4;
        vec4 mv=modelViewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*clamp(160./-mv.z,1.5,9.); }`,
    fragmentShader: `void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(1.,1.,1.,(1.-d*2.)*.9); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; cur.snow = m; return p;
}
function snowmen(n) {
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: .9 }), coal = new THREE.MeshStandardMaterial({ color: 0x111111 }), carrot = new THREE.MeshStandardMaterial({ color: 0xff7a1a }), scarf = new THREE.MeshStandardMaterial({ color: 0xc8202a });
  const p = A.pl;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28), d = rnd(12, 160), q = A.snapToWalk(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d), y = groundAt(q.x, q.z, (q.y ?? 0) + 2);
    const s = new THREE.Group();
    [[.75, .7], [.55, 1.75], [.38, 2.5]].forEach(([r, h]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), white); b.position.y = h; s.add(b); });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(.07, .4, 8), carrot); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.5, .5); s.add(nose);
    for (const sx of [-.13, .13]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.05, 6, 4), coal); e.position.set(sx, 2.62, .33); s.add(e); }
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.05, 6, 4), coal); b.position.set(0, 1.5 + k * .22, .54 - k * .02); s.add(b); }
    const sc = new THREE.Mesh(new THREE.TorusGeometry(.4, .09, 6, 16), scarf); sc.rotation.x = Math.PI / 2; sc.position.y = 2.2; s.add(sc);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .4, 12), coal); hat.position.y = 2.95; s.add(hat);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .05, 14), coal); brim.position.y = 2.77; s.add(brim);
    s.position.set(q.x + 1.5, y, q.z); s.rotation.y = rnd(0, 6.28); grp.add(s);
  }
}
// ---- 2099
const HOLO = ['LOS ANGELES 2088', 'NÉO-HOLLYWOOD', 'TACOS QUANTIQUES', 'MÉTRO ORBITAL', 'SURF ANTI-G', 'VENICE.EXE', 'DRONE-TAXI 24/7', 'CINÉ-RÊVE 3D'];
function holoTex(t, c1, c2) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.strokeStyle = c1; x.lineWidth = 6; x.strokeRect(6, 6, 500, 116);
  x.font = '800 58px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = 58; while (x.measureText(t).width > 470 && s > 20) { s -= 2; x.font = `800 ${s}px system-ui, sans-serif`; }
  x.shadowColor = c2; x.shadowBlur = 18; x.fillStyle = c1; x.fillText(t, 256, 66);
  x.globalAlpha = .18; x.fillStyle = c2; for (let y = 0; y < 128; y += 4) x.fillRect(0, y, 512, 1);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
function holograms() {
  const p = A.pl, cols = [['#3affff', '#0066ff'], ['#ff4ad8', '#8a00ff'], ['#c8ff3a', '#00a060'], ['#ffd23a', '#ff4a00']];
  cur.spin = [];
  for (let i = 0; i < 22; i++) {
    const a = rnd(0, 6.28), d = rnd(30, 220), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, y = groundAt(x, z) + rnd(22, 45);
    const [c1, c2] = cols[i % 4];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), new THREE.MeshBasicMaterial({ map: holoTex(HOLO[i % HOLO.length], c1, c2), transparent: true, opacity: .9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.position.set(x, y, z); grp.add(m); cur.spin.push({ o: m, s: rnd(.15, .4) * (i % 2 ? 1 : -1), y, ph: rnd(0, 6) });
    if (i % 2 === 0) { const r = new THREE.Mesh(new THREE.TorusGeometry(rnd(4, 7), .12, 6, 40), new THREE.MeshBasicMaterial({ color: c1, toneMapped: false })); r.position.set(x, y - 6, z); r.rotation.x = Math.PI / 2; grp.add(r); cur.spin.push({ o: r, s: .6, y: y - 6, ph: rnd(0, 6), ring: true }); }
    if (i % 3 === 0) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 200, 8, 1, true), new THREE.MeshBasicMaterial({ color: c1, transparent: true, opacity: .14, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); b.position.set(x + 8, groundAt(x + 8, z) + 100, z); grp.add(b); }
  }
}
// ---- crépuscule : lanternes célestes
function lanterns() {
  const N = 90, geo = new THREE.CylinderGeometry(.35, .25, .7, 6), mat = new THREE.MeshBasicMaterial({ color: 0xffb04a, toneMapped: false });
  const im = new THREE.InstancedMesh(geo, mat, N); im.frustumCulled = false; grp.add(im);
  cur.lan = { im, d: Array.from({ length: N }, () => ({ x: rnd(-120, 120), y: rnd(0, 120), z: rnd(-120, 120), v: rnd(1, 2.4), ph: rnd(0, 6) })) };
}
// ---- orage : éclairs
function bolt(x, z, near) {
  const y0 = groundAt(x, z), pts = []; let px = x, pz = z;
  for (let y = y0 + 140; y > y0; y -= 10) { pts.push(new THREE.Vector3(px, y, pz)); px += rnd(-4, 4); pz += rnd(-4, 4); }
  pts.push(new THREE.Vector3(x, y0, z));
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .1), 40, .7, 5, false);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xe0ecff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  grp.add(m); fx.push({ m, t: .35 });
  cur.flash.position.set(x, y0 + 40, z); cur.flash.intensity = near ? 14000 : 5000;
  A.shake && A.shake(near ? .5 : .15);
  if (near) { addItem(x, y0 + 1.3, z, 'orb', 0x9cc8ff, 40); }
}

// ------------------------------------------------------------------ v27 : décor « Los Angeles » commun aux mondes
// palmiers (instanciés, ils se balancent ; la tempête les plie), lettres géantes sur la colline,
// projecteurs qui balaient le ciel, dirigeables, soleil géant, patinoire.
const PALM = {
  snow: { tr: 0x6a5040, cr: [0x3a6a3a, 0xf2f6fa], basic: false, sway: .03 },
  neon: { tr: 0x1a1424, cr: [0xff3ad0, 0x3affff, 0xffd23a], basic: true, sway: .04 },
  storm: { tr: 0x4a3a2a, cr: [0x1f4a28, 0x2a5a30], basic: false, sway: .2 },
  sunset: { tr: 0x2a1a12, cr: [0x1a2a12, 0x24341a], basic: false, sway: .03 },
  film: { tr: 0x555555, cr: [0x333333, 0x444444], basic: false, sway: .03 },
};
function palms(style) {
  const P = PALM[style], { tr, cr } = palmGeos(10, 1.3), N = 80, p = A.pl, list = [];
  for (let i = 0; i < N * 3 && list.length < N; i++) {
    const a = rnd(0, 6.28), d = rnd(10, 200), q = A.snapToWalk(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d);
    const x = q.x + (i % 2 ? 1.8 : -1.8), z = q.z + (i % 3 ? .8 : -.8);
    if (list.some(o => Math.hypot(o.x - x, o.z - z) < 7)) continue;
    list.push({ x, z, y: groundAt(x, z, (q.y ?? 0) + 2), ry: rnd(0, 6.28), s: rnd(.85, 1.25), ph: rnd(0, 6) });
  }
  const trM = new THREE.InstancedMesh(tr, new THREE.MeshStandardMaterial({ color: P.tr, roughness: .9 }), list.length);
  const crM = new THREE.InstancedMesh(cr, P.basic ? new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8, side: THREE.DoubleSide }), list.length);
  const col = new THREE.Color(); list.forEach((o, i) => crM.setColorAt(i, col.set(P.cr[i % P.cr.length])));
  trM.frustumCulled = crM.frustumCulled = false; grp.add(trM, crM);
  cur.palms = { list, trM, crM, sway: P.sway }; palmPose(0);
}
const _M = new THREE.Matrix4(), _E = new THREE.Euler(), _Q = new THREE.Quaternion(), _V = new THREE.Vector3(), _S = new THREE.Vector3();
function palmPose(t) {
  const P = cur.palms; if (!P) return;
  P.list.forEach((o, i) => { const w = P.sway * (Math.sin(t * (P.sway > .1 ? 2.4 : .9) + o.ph) * .6 + (P.sway > .1 ? .8 : .2));
    _E.set(0, o.ry, w, 'YXZ'); _Q.setFromEuler(_E); _V.set(o.x, o.y, o.z); _S.setScalar(o.s); _M.compose(_V, _Q, _S); P.trM.setMatrixAt(i, _M); P.crM.setMatrixAt(i, _M); });
  P.trM.instanceMatrix.needsUpdate = P.crM.instanceMatrix.needsUpdate = true;
}
function letterTex(ch, c1, c2) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const x = c.getContext('2d');
  x.font = '900 150px system-ui, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = c2; x.shadowBlur = 20; x.fillStyle = c2; x.fillText(ch, 64, 86); x.shadowBlur = 0; x.fillStyle = c1; x.fillText(ch, 64, 86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function hillSign(word, c1, c2) {
  const p = A.pl, cx = p.x, cz = p.z - 260, sp = 23, x0 = cx - (word.length - 1) * sp / 2, mats = [];
  const leg = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: .8 });
  for (let i = 0; i < word.length; i++) { const ch = word[i]; if (ch === ' ') continue;
    const x = x0 + i * sp, z = cz + Math.sin(i * .9) * 3, gy = groundAt(x, z), y = gy + 48;
    const mat = new THREE.MeshBasicMaterial({ map: letterTex(ch, c1, c2), transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 26), mat); m.position.set(x, y, z); m.lookAt(cx, y, p.z); grp.add(m); mats.push(mat);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(.4, .5, y - 13 - gy, 5), leg); l.position.set(x, (gy + y - 13) / 2, z - .6); grp.add(l); }
  cur.sign = mats;
}
function searchlights(cols, premiere) {
  const p = A.pl; cur.beams = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.28 + .4, d = premiere ? 14 + (i % 2) * 4 : rnd(40, 140), q = A.snapToWalk(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d), y = groundAt(q.x, q.z, (q.y ?? 0) + 2);
    const m = new THREE.Mesh(new THREE.ConeGeometry(6, 300, 14, 1, true).translate(0, 150, 0), new THREE.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true, opacity: .11, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false }));
    m.position.set(q.x, y + 1, q.z); grp.add(m); cur.beams.push({ m, ph: i * 1.3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1, 1.2, 10), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: .7 })); base.position.set(q.x, y + .6, q.z); grp.add(base);
  }
  if (premiere) { const q = A.snapToWalk(p.x + 6, p.z - 6), y = groundAt(q.x, q.z, (q.y ?? 0) + 2);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(3, 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb01020, roughness: .9 })); c.position.set(q.x, y + .04, q.z); grp.add(c);
    const post = new THREE.MeshStandardMaterial({ color: 0xd9b46a, metalness: .9, roughness: .3 });
    for (let k = -12; k <= 12; k += 3) for (const sx of [-2, 2]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.06, .1, 1, 6), post); s.position.set(q.x + sx, y + .5, q.z + k); grp.add(s); } }
}
function blimps() {
  cur.blimps = []; const words = ['LA 2088', 'NÉO-HOLLYWOOD', 'SURF ANTI-G'];
  for (let i = 0; i < 3; i++) { const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshStandardMaterial({ color: 0x20202a, metalness: .6, roughness: .3 })); b.scale.set(6, 6, 20); g.add(b);
    for (const sx of [-1, 1]) { const sc = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.5), new THREE.MeshBasicMaterial({ map: holoTex(words[i], i % 2 ? '#3affff' : '#ff4ad8', '#8a00ff'), transparent: true, toneMapped: false, side: THREE.DoubleSide })); sc.position.x = sx * 6.1; sc.rotation.y = sx * Math.PI / 2; g.add(sc); }
    const fin = new THREE.Mesh(new THREE.BoxGeometry(.4, 6, 4), b.material); fin.position.z = -18; g.add(fin);
    grp.add(g); cur.blimps.push({ g, r: 90 + i * 50, a: i * 2.1, y: 70 + i * 14, v: .05 + i * .015, cx: A.pl.x, cz: A.pl.z }); }
}
function bigSun() {
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff6a2a, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  core.scale.setScalar(900); halo.scale.setScalar(2600); grp.add(core, halo); cur.sun = [core, halo];
}
function rink() {
  const p = A.pl, q = A.snapToWalk(p.x - 14, p.z + 10), y = groundAt(q.x, q.z, (q.y ?? 0) + 2) + .05;
  const ice = new THREE.Mesh(new THREE.CircleGeometry(9, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, roughness: .05, metalness: .3 })); ice.position.set(q.x, y, q.z); grp.add(ice);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(9.2, .12, 6, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8202a })); rail.position.set(q.x, y + .9, q.z); grp.add(rail);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false }), 32); const M = new THREE.Matrix4();
  for (let i = 0; i < 32; i++) { const a = i / 32 * 6.28; M.makeTranslation(q.x + Math.cos(a) * 9.2, y + 1.6 + Math.sin(i * 1.7) * .15, q.z + Math.sin(a) * 9.2); bulbs.setMatrixAt(i, M); }
  grp.add(bulbs);
}

// ------------------------------------------------------------------ boucle des mondes (en jeu)
export function mondesTick(dt) {
  futurTick(dt);
  if (pending && S.state === 'play') { delay -= dt; if (delay <= 0) { const id = pending; pending = null; applyWorld(id); } }
  if (!cur) return;
  cur.t += dt; const t = cur.t, p = A.pl;
  // matériaux enneigés : la « neige » éclaire selon la lumière du jour
  if (SAVED.size) { const day = ENV.hour > 6.5 && ENV.hour < 19 ? 1 : ENV.hour > 5.5 && ENV.hour < 20 ? .5 : .12; for (const [m] of SAVED) if (m.userData.snowK != null && m.emissive) m.emissive.copy(m.userData.snowC).multiplyScalar(m.userData.snowK * day * .55); }
  if (cur.snow) { cur.snow.uniforms.uT.value = t; cur.snow.uniforms.uC.value.copy(camera.position); }
  if (cur.palms) palmPose(t);
  if (cur.sign) cur.sign.forEach((m, i) => { m.opacity = cur.signFlicker ? (Math.random() < .08 ? .25 : 1) : .9 + Math.sin(t * 2 + i) * .1; });
  if (cur.beams) for (const b of cur.beams) b.m.rotation.set(Math.sin(t * .5 + b.ph) * .45, 0, Math.cos(t * .37 + b.ph) * .45);
  if (cur.blimps) for (const b of cur.blimps) { b.a += b.v * dt; b.g.position.set(b.cx + Math.cos(b.a) * b.r, groundAt(b.cx, b.cz) + b.y, b.cz + Math.sin(b.a) * b.r); b.g.rotation.y = -b.a; }
  if (cur.sun) { const [c, h] = cur.sun; c.position.set(camera.position.x - 2200, camera.position.y + 120, camera.position.z + 1400); h.position.copy(c.position); }
  if (cur.spin) for (const s of cur.spin) { if (s.ring) s.o.rotation.z += s.s * dt; else s.o.rotation.y += s.s * dt; s.o.position.y = s.y + Math.sin(t + s.ph) * 1.2; if (!s.ring) s.o.material.opacity = .75 + Math.sin(t * 7 + s.ph) * .08 + (Math.random() < .01 ? -.5 : 0); }
  if (cur.lan) { const M = new THREE.Matrix4(); cur.lan.d.forEach((l, i) => { l.y += l.v * dt; if (l.y > 140) { l.y = 0; l.x = rnd(-120, 120); l.z = rnd(-120, 120); } const gx = p.x + l.x, gz = p.z + l.z; M.makeTranslation(gx + Math.sin(t * .5 + l.ph) * 2, groundAt(gx, gz) + 6 + l.y, gz); cur.lan.im.setMatrixAt(i, M); }); cur.lan.im.instanceMatrix.needsUpdate = true; }
  if (cur.def.id === 'orage') {
    cur.strikeT -= dt; if (cur.strikeT <= 0) { cur.strikeT = rnd(1.2, 3.5); const near = Math.random() < .45, a = rnd(0, 6.28), d = near ? rnd(14, 40) : rnd(60, 180); const q = near ? A.snapToWalk(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d) : { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }; bolt(q.x, q.z, near); }
    cur.flash.intensity *= Math.max(0, 1 - dt * 9);
  }
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t -= dt; f.m.material.opacity = Math.max(0, f.t / .35) * (Math.random() < .5 ? 1 : .4); if (f.t <= 0) { grp.remove(f.m); f.m.geometry.dispose(); fx.splice(i, 1); } }
  // collectibles
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]; it.m.rotation.y += dt * 2; it.m.children[0].position.y = Math.sin(t * 2 + it.ph) * .25;
    if (it.life) { it.life -= dt; if (it.life <= 0) { grp.remove(it.m); items.splice(i, 1); continue; } }
    if (Math.hypot(p.x - it.x, p.z - it.z) < 2.4 && Math.abs((p.y + 1) - it.y) < 3) {
      grp.remove(it.m); items.splice(i, 1); got++;
      const d = cur.def; addMoney(d.gain, d.item);
      if (d.id === 'orage') { const s = supState(); s.energy = Math.min(100, (s.energy || 0) + 30); A.toast('⚡ +30 énergie · +' + d.gain + ' CHF'); }
      else if (got >= d.n) { addMoney(1500, d.name); A.toast('🏆 Tous les ' + d.item.toLowerCase() + ' trouvés ! +1500 CHF'); }
      else A.toast(d.item.slice(0, -1) + ' ' + got + '/' + d.n + ' · +' + d.gain + ' CHF');
      chipText();
    }
  }
}
export const mondesBlocking = () => !!game;
export const mondesActive = () => cur ? cur.def.id : null;

// ------------------------------------------------------------------ mini-jeux (canvas 2D plein écran)
let game = null, cv = null, cx = null, raf = 0, last = 0, ui = null;
function startGame(id) {
  closeMenu();
  if (!cv) {
    ui = document.createElement('div'); ui.id = 'mgame'; ui.innerHTML = '<canvas></canvas><button class="mq" aria-label="Quitter">✕</button>'; document.body.appendChild(ui);
    cv = ui.querySelector('canvas'); cx = cv.getContext('2d');
    ui.querySelector('.mq').onclick = stopGame;
    cv.addEventListener('pointerdown', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); game && game.down((e.clientX - r.left), (e.clientY - r.top)); });
    window.addEventListener('pointerup', () => game && game.up && game.up());
    window.addEventListener('pointercancel', () => game && game.up && game.up());
    window.addEventListener('keydown', e => { if (!game) return; if (e.code === 'Escape') stopGame(); else if (e.code === 'Space') { game.down(-1, -1); } });
    window.addEventListener('keyup', e => { if (game && e.code === 'Space' && game.up) game.up(); });
  }
  ui.classList.remove('hidden');
  const f = { vol: Vol, garde: Garde, memo: Memo, quiz: Quiz }[id];
  game = f(); game.id = id; game.over = null; resize(); game.init && game.init();
  last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
}
function stopGame() { game = null; cancelAnimationFrame(raf); ui && ui.classList.add('hidden'); openMenu(); tab = 'jeux'; render(); }
let Wd = 0, Ht = 0;
function resize() { const d = Math.min(2, devicePixelRatio || 1); Wd = innerWidth; Ht = innerHeight; cv.width = Wd * d; cv.height = Ht * d; cv.style.width = Wd + 'px'; cv.style.height = Ht + 'px'; cx.setTransform(d, 0, 0, d, 0, 0); }
window.addEventListener('resize', () => { if (game) { resize(); game.init && game.resized && game.init(); } });
function loop(now) {
  if (!game) return; raf = requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!game.over) game.update(dt);
  game.draw(cx);
  if (game.over) overScreen();
}
function finish(score, extra) { if (game.over) return; const rec = setRec(game.id, score); game.over = { score, rec, extra, t: performance.now() }; }
function overScreen() {
  const o = game.over, k = Math.min(1, (performance.now() - o.t) / 300);
  cx.fillStyle = `rgba(5,7,10,${.72 * k})`; cx.fillRect(0, 0, Wd, Ht);
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillStyle = '#d9b46a'; cx.font = `700 ${Math.min(44, Wd / 14)}px Georgia, serif`; cx.fillText('Partie terminée', Wd / 2, Ht * .3);
  cx.fillStyle = '#fff'; cx.font = `700 ${Math.min(34, Wd / 18)}px system-ui, sans-serif`; cx.fillText('Score : ' + o.score + (o.extra ? '  ·  ' + o.extra : ''), Wd / 2, Ht * .45);
  cx.fillStyle = o.rec ? '#7dffa0' : '#aab'; cx.font = `600 18px system-ui, sans-serif`; cx.fillText(o.rec ? '★ Nouveau record !' : 'Record : ' + (REC[game.id] || 0), Wd / 2, Ht * .56);
  btn(Wd / 2 - 150, Ht * .68, 140, 44, 'Rejouer', '#d9b46a', '#120d06'); btn(Wd / 2 + 10, Ht * .68, 140, 44, 'Menu', 'rgba(255,255,255,.12)', '#fff');
}
function btn(x, y, w, h, t, bg, fg) { cx.fillStyle = bg; rr(cx, x, y, w, h, 8); cx.fill(); cx.fillStyle = fg; cx.font = '700 16px system-ui, sans-serif'; cx.textAlign = 'center'; cx.fillText(t.toUpperCase(), x + w / 2, y + h / 2 + 1); }
function overClick(x, y) {
  const o = game.over; if (!o || performance.now() - o.t < 400) return false;
  if (y > Ht * .68 && y < Ht * .68 + 44) { if (x > Wd / 2 - 150 && x < Wd / 2 - 10) { startGame(game.id); return true; } if (x > Wd / 2 + 10 && x < Wd / 2 + 150) { stopGame(); return true; } }
  return true;
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function hud(c, l, r) { c.textBaseline = 'top'; c.font = '700 18px system-ui, sans-serif'; c.fillStyle = 'rgba(0,0,0,.45)'; rr(c, 10, 10, c.measureText(l).width + 24, 32, 6); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(l, 22, 17); if (r) { c.textAlign = 'right'; c.fillStyle = '#ffd76a'; c.fillText(r, Wd - 64, 17); } }

// ---- 1. Vol au-dessus du Léman
function Vol() {
  let y, vy, hold, obs, coins, spd, dist, jet, t, parts, started;
  const G = {
    init() { y = Ht * .45; vy = 0; hold = false; obs = []; coins = []; spd = 220; dist = 0; jet = 0; t = 0; parts = []; started = false; G.spawnT = 1; G.coinT = .5; },
    down(x, yy) { if (overClick(x, yy)) return; hold = true; started = true; }, up() { hold = false; },
    update(dt) {
      t += dt; if (!started) { y = Ht * .45 + Math.sin(t * 3) * 8; return; }
      vy += (hold ? -760 : 600) * dt; vy = Math.max(-330, Math.min(380, vy)); y += vy * dt;
      spd += dt * 6; dist += spd * dt;
      G.spawnT -= dt; if (G.spawnT <= 0) { G.spawnT = Math.max(.55, 1.5 - dist / 9000); const cloud = Math.random() < .35; obs.push({ x: Wd + 60, y: rnd(40, Ht - 60), r: cloud ? rnd(34, 52) : 18, cloud, ph: rnd(0, 6), vy: cloud ? 0 : rnd(-40, 40) }); }
      G.coinT -= dt; if (G.coinT <= 0) { G.coinT = rnd(.4, 1); const cy = rnd(50, Ht - 70); for (let k = 0; k < 4; k++) coins.push({ x: Wd + 40 + k * 34, y: cy + Math.sin(k) * 20 }); }
      const hx = Wd * .22;
      for (const o of obs) { o.x -= spd * dt * (o.cloud ? .8 : 1.15); o.y += o.vy * dt; if (o.y < 30 || o.y > Ht - 40) o.vy *= -1; if (Math.hypot(o.x - hx, o.y - y) < o.r + 14) end(); }
      for (const c of coins) { c.x -= spd * dt; if (!c.got && Math.hypot(c.x - hx, c.y - y) < 26) { c.got = true; jet++; for (let k = 0; k < 6; k++) parts.push({ x: c.x, y: c.y, vx: rnd(-90, 90), vy: rnd(-90, 90), t: .5 }); } }
      obs = obs.filter(o => o.x > -80); coins = coins.filter(c => c.x > -30 && !c.got);
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; } parts = parts.filter(p => p.t > 0);
      if (y < 0 || y > Ht - 24) end();
      function end() { finish(Math.floor(dist / 10) + jet * 25, jet + ' jetons'); }
    },
    draw(c) {
      const g = c.createLinearGradient(0, 0, 0, Ht); g.addColorStop(0, '#1a3a6a'); g.addColorStop(.55, '#f0a070'); g.addColorStop(.56, '#2a5a80'); g.addColorStop(1, '#0e2a40'); c.fillStyle = g; c.fillRect(0, 0, Wd, Ht);
      // Alpes
      const off = (dist * .05) % Wd; c.fillStyle = '#6a7aa0';
      for (let k = -1; k < 2; k++) { c.beginPath(); c.moveTo(k * Wd - off, Ht * .56); for (let i = 0; i <= 12; i++) c.lineTo(k * Wd - off + i * Wd / 12, Ht * (.56 - (.08 + ((i * 7919) % 13) / 100))); c.lineTo((k + 1) * Wd - off, Ht * .56); c.fill(); }
      c.fillStyle = '#eef'; // neige des sommets
      // reflets du lac
      c.fillStyle = 'rgba(255,200,150,.25)'; for (let i = 0; i < 14; i++) { const xx = (i * 97 - dist * .4) % Wd; c.fillRect((xx + Wd) % Wd, Ht * .6 + (i % 5) * Ht * .07, 40, 2); }
      // rive : silhouette de la ville et de la cathédrale
      const o2 = (dist * .25) % (Wd + 200); c.fillStyle = '#122030';
      for (let i = 0; i < 18; i++) { const bx = ((i * 83 - o2) % (Wd + 200) + Wd + 200) % (Wd + 200) - 100; const bh = 20 + ((i * 37) % 40); c.fillRect(bx, Ht - bh - 8, 60, bh + 8); if (i % 6 === 2) { c.fillRect(bx + 22, Ht - bh - 60, 16, 52); c.beginPath(); c.moveTo(bx + 18, Ht - bh - 60); c.lineTo(bx + 30, Ht - bh - 92); c.lineTo(bx + 42, Ht - bh - 60); c.fill(); } }
      for (const k of coins) { c.fillStyle = '#ffd76a'; c.beginPath(); c.arc(k.x, k.y, 10, 0, 7); c.fill(); c.fillStyle = '#b8862a'; c.font = '700 11px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('★', k.x, k.y + 1); }
      for (const o of obs) {
        if (o.cloud) { c.fillStyle = '#3a3f58'; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(o.x + (k - 1.5) * o.r * .5, o.y + Math.sin(k * 2) * 8, o.r * .6, 0, 7); c.fill(); } if (Math.sin(t * 9 + o.ph) > .93) { c.strokeStyle = '#fff6a0'; c.lineWidth = 3; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x - 8, o.y + 20); c.lineTo(o.x + 4, o.y + 24); c.lineTo(o.x - 4, o.y + 48); c.stroke(); } }
        else { c.fillStyle = '#222'; c.fillRect(o.x - 14, o.y - 4, 28, 8); c.fillStyle = '#ff3a3a'; c.beginPath(); c.arc(o.x, o.y, 5, 0, 7); c.fill(); c.strokeStyle = 'rgba(200,200,200,.8)'; c.lineWidth = 2; const s = Math.sin(t * 40) * 9; c.beginPath(); c.moveTo(o.x - 18 - s, o.y - 7); c.lineTo(o.x - 18 + s, o.y - 7); c.moveTo(o.x + 18 - s, o.y - 7); c.lineTo(o.x + 18 + s, o.y - 7); c.stroke(); }
      }
      for (const p of parts) { c.fillStyle = `rgba(255,215,106,${p.t * 2})`; c.fillRect(p.x, p.y, 3, 3); }
      // héros
      const hx = Wd * .22; c.save(); c.translate(hx, y); c.rotate(Math.max(-.5, Math.min(.5, vy / 700)));
      c.fillStyle = '#c8202a'; c.beginPath(); c.moveTo(-6, -6); c.quadraticCurveTo(-30, -4 + Math.sin(t * 18) * 6, -38, 8 + Math.sin(t * 14) * 5); c.lineTo(-4, 6); c.fill();
      c.fillStyle = '#1e3a8a'; rr(c, -12, -6, 28, 12, 6); c.fill(); c.fillStyle = '#f0c8a0'; c.beginPath(); c.arc(20, -1, 7, 0, 7); c.fill(); c.fillStyle = '#ffd76a'; c.fillRect(-2, -3, 8, 6);
      c.restore();
      hud(c, Math.floor(dist / 10) + ' m', '★ ' + jet);
      if (!started) { c.fillStyle = 'rgba(0,0,0,.5)'; rr(c, Wd / 2 - 170, Ht * .72, 340, 44, 8); c.fill(); c.fillStyle = '#fff'; c.font = '700 17px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Maintiens le doigt pour monter', Wd / 2, Ht * .72 + 22); }
    } };
  return G;
}

// ---- 2. Garde de la Cathédrale
function Garde() {
  let foes, zaps, t, lives, score, combo, spawnT, comboT;
  const G = {
    init() { foes = []; zaps = []; t = 0; lives = 3; score = 0; combo = 0; spawnT = 1; comboT = 0; },
    down(x, y) { if (overClick(x, y)) return; let hit = null, bd = 46; for (const f of foes) { const d = Math.hypot(f.x - x, f.y - 20 - y); if (d < bd) { bd = d; hit = f; } } zaps.push({ x, y, t: .25, hit: !!hit, fx: hit ? hit.x : x, fy: hit ? hit.y - 20 : y }); if (hit) { hit.hp--; if (hit.hp <= 0) { foes.splice(foes.indexOf(hit), 1); combo++; comboT = 1.5; score += 10 * Math.min(5, combo) * (hit.big ? 3 : 1); } } else combo = 0; },
    update(dt) {
      t += dt; comboT -= dt; if (comboT < 0) combo = 0;
      spawnT -= dt; if (spawnT <= 0) { spawnT = Math.max(.35, 1.4 - t / 60); const side = Math.random() < .5 ? -1 : 1, big = Math.random() < .12; foes.push({ x: side < 0 ? -20 : Wd + 20, y: rnd(Ht * .45, Ht * .95), s: rnd(40, 70) * (1 + t / 90) * (big ? .6 : 1), big, hp: big ? 3 : 1, ph: rnd(0, 6) }); }
      const cxx = Wd / 2, cyy = Ht * .62;
      for (const f of foes) { const dx = cxx - f.x, dy = cyy - f.y, d = Math.hypot(dx, dy); f.x += dx / d * f.s * dt; f.y += dy / d * f.s * dt; if (d < 60) { f.dead = true; lives--; } }
      foes = foes.filter(f => !f.dead); zaps.forEach(z => z.t -= dt); zaps = zaps.filter(z => z.t > 0);
      if (lives <= 0) finish(score, Math.floor(t) + ' s');
    },
    draw(c) {
      const g = c.createLinearGradient(0, 0, 0, Ht); g.addColorStop(0, '#0a0a24'); g.addColorStop(1, '#2a1a40'); c.fillStyle = g; c.fillRect(0, 0, Wd, Ht);
      c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(Wd * .82, Ht * .18, 26, 0, 7); c.fill();
      c.fillStyle = '#3a2f4a'; c.fillRect(0, Ht * .72, Wd, Ht * .28);
      // cathédrale
      const X = Wd / 2, Y = Ht * .7; c.fillStyle = '#5a5070';
      c.fillRect(X - 70, Y - 60, 140, 60); c.fillRect(X - 22, Y - 140, 44, 80); c.beginPath(); c.moveTo(X - 26, Y - 140); c.lineTo(X, Y - 190); c.lineTo(X + 26, Y - 140); c.fill();
      c.fillRect(X - 70, Y - 90, 28, 30); c.fillRect(X + 42, Y - 90, 28, 30);
      c.fillStyle = '#ffcf6a'; c.beginPath(); c.arc(X, Y - 110, 9, 0, 7); c.fill(); for (let i = -2; i <= 2; i++) c.fillRect(X + i * 22 - 4, Y - 46, 8, 16);
      // guet
      c.fillStyle = 'rgba(255,207,106,' + (.3 + Math.sin(t * 2) * .2) + ')'; c.beginPath(); c.arc(X, Y - 110, 24, 0, 7); c.fill();
      for (const f of foes) { const b = Math.sin(t * 8 + f.ph) * 3, s = f.big ? 1.6 : 1; c.fillStyle = 'rgba(20,0,40,.85)'; c.beginPath(); c.ellipse(f.x, f.y - 20 * s + b, 12 * s, 22 * s, 0, 0, 7); c.fill(); c.beginPath(); c.arc(f.x, f.y - 46 * s + b, 9 * s, 0, 7); c.fill(); c.fillStyle = '#d08cff'; c.fillRect(f.x - 5 * s, f.y - 48 * s + b, 3 * s, 3 * s); c.fillRect(f.x + 2 * s, f.y - 48 * s + b, 3 * s, 3 * s); if (f.big) { c.fillStyle = '#ff4a7a'; for (let k = 0; k < f.hp; k++) c.fillRect(f.x - 12 + k * 9, f.y - 72 * s, 7, 4); } }
      for (const z of zaps) { c.strokeStyle = z.hit ? `rgba(200,230,255,${z.t * 4})` : `rgba(255,255,255,${z.t * 2})`; c.lineWidth = 3; c.beginPath(); c.moveTo(z.fx, 0); let yy = 0, xx = z.fx; while (yy < z.fy) { yy += 18; xx += rnd(-10, 10); c.lineTo(xx, Math.min(yy, z.fy)); } c.stroke(); if (z.hit) { c.fillStyle = `rgba(200,230,255,${z.t * 3})`; c.beginPath(); c.arc(z.fx, z.fy, 26 * (1 - z.t * 2), 0, 7); c.fill(); } }
      hud(c, 'Score ' + score + (combo > 1 ? '  ×' + Math.min(5, combo) : ''), '❤'.repeat(Math.max(0, lives)));
    } };
  return G;
}

// ---- 3. Mémoire des Jetons
function Memo() {
  const SYM = ['🧀', '⛵', '🚇', '⛪', '🦢', '🍫', '⚡', '🦸', '🏔️'];
  let cards, open, t, moves, lock, pairs, L;
  const G = {
    init() { const d = [...SYM, ...SYM].sort(() => Math.random() - .5); cards = d.map((s, i) => ({ s, i, up: false, done: false, flip: 0 })); open = []; t = 0; moves = 0; lock = 0; pairs = 0; G.lay(); },
    lay() { const cols = Wd > Ht ? 6 : 3, rows = 18 / cols, top = 54, cw = Math.min((Wd - 24) / cols, (Ht - top - 10) / rows * .8) - 8, ch = cw * 1.25 > (Ht - top - 10) / rows - 8 ? (Ht - top - 10) / rows - 8 : cw * 1.25; L = { cols, cw, ch, x0: (Wd - cols * (cw + 8)) / 2 + 4, y0: top }; },
    pos(i) { return [L.x0 + (i % L.cols) * (L.cw + 8), L.y0 + Math.floor(i / L.cols) * (L.ch + 8)]; },
    down(x, y) { if (overClick(x, y)) return; if (lock > 0) return; for (const k of cards) { const [px, py] = G.pos(k.i); if (x > px && x < px + L.cw && y > py && y < py + L.ch && !k.up && !k.done) { k.up = true; open.push(k); if (open.length === 2) { moves++; if (open[0].s === open[1].s) { open.forEach(o => o.done = true); pairs++; open = []; if (pairs === 9) finish(Math.max(10, 1000 - Math.floor(t) * 8 - moves * 10), moves + ' coups · ' + Math.floor(t) + ' s'); } else lock = .8; } break; } } },
    update(dt) { t += dt; for (const k of cards) k.flip += ((k.up || k.done ? 1 : 0) - k.flip) * Math.min(1, dt * 14); if (lock > 0) { lock -= dt; if (lock <= 0) { open.forEach(o => o.up = false); open = []; } } },
    draw(c) {
      c.fillStyle = '#14202c'; c.fillRect(0, 0, Wd, Ht);
      for (const k of cards) {
        const [px, py] = G.pos(k.i), sx = Math.abs(Math.cos(k.flip * Math.PI)), face = k.flip > .5;
        c.save(); c.translate(px + L.cw / 2, py + L.ch / 2); c.scale(Math.max(.02, sx), 1);
        c.fillStyle = face ? (k.done ? '#2a5a3a' : '#efe6d6') : '#b8924c'; rr(c, -L.cw / 2, -L.ch / 2, L.cw, L.ch, 8); c.fill();
        if (face) { c.font = `${L.ch * .5}px system-ui, "Noto Color Emoji", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(k.s, 0, 2); }
        else { c.strokeStyle = '#e3c27e'; c.lineWidth = 2; rr(c, -L.cw / 2 + 5, -L.ch / 2 + 5, L.cw - 10, L.ch - 10, 6); c.stroke(); c.fillStyle = '#120d06'; c.font = `700 ${L.ch * .3}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('L', 0, 2); }
        c.restore();
      }
      hud(c, Math.floor(t) + ' s · ' + moves + ' coups', pairs + '/9');
    } };
  return G;
}

// ---- 4. Quiz de Lausanne
const QZ = [
  ['Quel lac borde Lausanne ?', 'Le Léman', 'Le lac de Neuchâtel', 'Le lac de Constance', 'Le lac Majeur'],
  ['Dans quel canton se trouve Lausanne ?', 'Vaud', 'Genève', 'Valais', 'Fribourg'],
  ['Quelle organisation sportive a son siège à Lausanne ?', 'Le Comité international olympique', 'La FIFA', 'L’UEFA', 'La NBA'],
  ['Comment s’appelle le port de Lausanne, au bord du lac ?', 'Ouchy', 'Vevey', 'Morges', 'Nyon'],
  ['Quel est le surnom de Lausanne ?', 'Capitale olympique', 'Ville lumière', 'Big Apple', 'Ville rose'],
  ['Que crie le guet de la Cathédrale chaque nuit ?', 'L’heure', 'La météo', 'Les résultats du foot', 'Le menu du jour'],
  ['Le métro m2 de Lausanne roule…', 'Sans conducteur', 'À vapeur', 'Sous le lac', 'Tiré par des chevaux'],
  ['Le Palais de Rumine se trouve sur la place…', 'de la Riponne', 'Saint-François', 'de la Palud', 'du Flon'],
  ['Le papet vaudois, c’est surtout…', 'Poireaux, pommes de terre et saucisse', 'Fondue au chocolat', 'Pizza aux röstis', 'Sushi de perche'],
  ['Quel pont enjambe la vallée du Flon au centre-ville ?', 'Le Grand-Pont', 'Le Golden Gate', 'Le pont du Gard', 'Le Pont-Neuf'],
  ['Le Musée olympique se trouve…', 'À Ouchy', 'Au sommet de la Cathédrale', 'Dans le métro', 'À Zurich'],
  ['Quelles montagnes voit-on en face, de l’autre côté du lac ?', 'Les Alpes', 'Les Pyrénées', 'Les Rocheuses', 'L’Himalaya'],
  ['Dans Mafia Hero Lausanne, combien coûte un ticket de métro ?', '3 CHF', '30 CHF', 'Gratuit', '1 jeton'],
  ['Dans Mafia Hero Lausanne, qui garde les Éclats du Monde Parallèle ?', 'Les Reflets', 'Les pigeons', 'Les contrôleurs TL', 'Le guet'],
  ['Le Flon était autrefois…', 'Un quartier d’entrepôts', 'Un aéroport', 'Une plage', 'Une mine d’or'],
  ['Quelle langue parle-t-on principalement à Lausanne ?', 'Le français', 'L’allemand', 'L’italien', 'Le romanche'],
];
function Quiz() {
  let qs, i, tl, score, pick, fb, ans, good;
  const G = {
    init() { qs = [...QZ].sort(() => Math.random() - .5).slice(0, 10); i = 0; score = 0; good = 0; G.next(true); },
    next(first) { if (!first) i++; if (i >= qs.length) { finish(score, good + '/10 justes'); return; } const q = qs[i]; ans = [1, 2, 3, 4].sort(() => Math.random() - .5).map(k => ({ t: q[k], ok: k === 1 })); tl = 12; pick = -1; fb = 0; },
    box(k) { const w = Math.min(380, (Wd - 48) / 2), h = Math.min(64, (Ht - 170) / 2 - 8); return [Wd / 2 - w - 6 + (k % 2) * (w + 12), Ht * .42 + Math.floor(k / 2) * (h + 12), w, h]; },
    down(x, y) { if (overClick(x, y)) return; if (pick >= 0) return; for (let k = 0; k < 4; k++) { const [bx, by, bw, bh] = G.box(k); if (x > bx && x < bx + bw && y > by && y < by + bh) { pick = k; fb = 1.3; if (ans[k].ok) { good++; score += 50 + Math.ceil(tl) * 10; } } } },
    update(dt) { if (pick >= 0) { fb -= dt; if (fb <= 0) G.next(); return; } tl -= dt; if (tl <= 0) { pick = 9; fb = 1.3; } },
    draw(c) {
      const g = c.createLinearGradient(0, 0, Wd, Ht); g.addColorStop(0, '#1a1430'); g.addColorStop(1, '#0e2a3a'); c.fillStyle = g; c.fillRect(0, 0, Wd, Ht);
      if (i >= qs.length) return; const q = qs[i];
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; let fs = 24; c.font = `700 ${fs}px system-ui, sans-serif`; while (c.measureText(q[0]).width > Wd - 60 && fs > 14) { fs--; c.font = `700 ${fs}px system-ui, sans-serif`; } c.fillText(q[0], Wd / 2, Ht * .27);
      c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(Wd * .2, Ht * .34, Wd * .6, 6); c.fillStyle = tl < 4 ? '#ff5a5a' : '#d9b46a'; c.fillRect(Wd * .2, Ht * .34, Wd * .6 * Math.max(0, tl / 12), 6);
      for (let k = 0; k < 4; k++) { const [bx, by, bw, bh] = G.box(k); const a = ans[k]; c.fillStyle = pick >= 0 ? (a.ok ? '#2a8a4a' : k === pick ? '#a83a3a' : 'rgba(255,255,255,.08)') : 'rgba(255,255,255,.12)'; rr(c, bx, by, bw, bh, 10); c.fill(); c.fillStyle = '#fff'; let f2 = 18; c.font = `600 ${f2}px system-ui, sans-serif`; while (c.measureText(a.t).width > bw - 20 && f2 > 11) { f2--; c.font = `600 ${f2}px system-ui, sans-serif`; } c.fillText(a.t, bx + bw / 2, by + bh / 2); }
      hud(c, 'Question ' + (i + 1) + '/10', score + ' pts');
    } };
  return G;
}

// ------------------------------------------------------------------ init
export function initMondes(api) {
  A = api; window.__MON = MONDES_DBG;
  api.goFutur = () => goWorld('futur'); initFutur(api, () => leaveWorld());
  const menuEl = document.querySelector('#title .menu'), nb = $('btn-new');
  if (menuEl && nb && !$('btn-mondes')) { const b = document.createElement('button'); b.className = 'btn mondes'; b.id = 'btn-mondes'; b.type = 'button'; b.textContent = 'Mondes L.A. · mini-jeux'; nb.after(b); b.onclick = openMenu; }
}
export const MONDES_DBG = { openMenu, goWorld, applyWorld, leaveWorld, startGame, stopGame, get cur() { return cur; }, get items() { return items; }, get game() { return game; }, WORLDS, GAMES };
