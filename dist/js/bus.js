import {stopLanding} from './street-grade.js';
// v40 « Trolleybus TL » : les lignes et les arrêts de bus repris de LOZ'ANGELES Édition Léman (fichier de l'utilisateur).
// Même principe : chaque arrêt est accroché à SA rue (par le nom de la rue), posé sur le trottoir, à côté de la chaussée,
// avec un abri vitré, un banc, le panneau bleu au nom de l'arrêt et le poteau avec les numéros de ligne.
// Les trolleybus circulent entre les arrêts de la ville ; on monte avec ACTION (3 CHF) et on choisit sa destination.
// Les arrêts du quartier de la gare (Gare, Gare Est, Petit-Chêne, Grancy) sont dans la scène « cff » de trains.js.
import { THREE, scene } from './core.js';
import { W, groundAt, solidAt, terrainH } from './world.js';
import { S, addMoney, say } from './game.js';
import { WANTED } from './wanted.js';
import { ROUTE_DBG } from './route.js';
import { goTo, trCur, toLausanne } from './trains.js';

// lignes, couleurs et arrêts : [nom, rue, x, z] (repère Lausanne : x = E − 2538150, z = −(N − 1152600))
const LINES = [
  { id: '9', col: '#d1121b', name: 'Prélaz – Saint-François', stops: [['Prélaz', 'Rue de Genève', -1650, -470], ['Sébeillon', 'Rue de Genève', -1150, -300], ['Vigie', 'Rue de Genève', -620, -60], ['Bel-Air', 'Place Bel-Air', -254, -40], ['Grand-Pont', 'Rue du Grand-Pont', -130, 120], ['Saint-François', 'Place Saint-François', 40, 250]] },
  { id: '1', col: '#1d64c8', name: 'Malley – Gare', stops: [['Malley', 'Avenue de Morges', -1950, -450], ['Morges-Prélaz', 'Avenue de Morges', -1500, -520], ['Valency', 'Avenue de Morges', -900, -330], ['Chauderon', 'Place Chauderon', -440, -160], ['Montbenon', 'Avenue de Montbenon', -320, 218], ['Gare', 'Place de la Gare', -260, 495]] },
  { id: '2', col: '#0e9a5a', name: 'Gare – Ouchy', stops: [['Gare', 'Place de la Gare', -260, 495], ['Grancy', "Avenue d'Ouchy", -300, 770], ['Jordils', "Avenue d'Ouchy", -405, 1320], ['Ouchy-Navigation', 'Place de la Navigation', -560, 1600], ['Cour', 'Avenue de Cour', -600, 1000], ['Dapples', 'Avenue Edouard-Dapples', -574, 730]] },
  { id: '3', col: '#e08a00', name: 'Saint-François – Gare', stops: [['Saint-François', 'Place Saint-François', 40, 250], ['Georgette', 'Avenue du Théâtre', 160, 300], ['Gare Est', 'Avenue de la Gare', 100, 540], ['Gare', 'Place de la Gare', -260, 495], ['Petit-Chêne', 'Rue du Petit-Chêne', -160, 330], ['Grand-Chêne', 'Rue du Grand-Chêne', -130, 220]] },
];
const FARE = 3, SNAP = 45;
let A = null, ready = false, ov = null, ride = null, cffDone = false;
const STOPS = [], BUSES = [], RUN = [];
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .6, metalness: o.m ?? 0, ...(o.x || {}) });
const chf = n => n.toFixed(2).replace('.', ',') + ' CHF';
function tex(txt, bg, fg, w = 512, h = 64, font = 'bold 40px "Trebuchet MS", Arial') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
  let f = font; while (x.measureText(txt).width > w - 16) { f = f.replace(/(\d+)px/, (m, n) => (n - 2) + 'px'); x.font = f; }
  x.fillText(txt, w / 2, h / 2 + 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const box = (w, h, d, x, y, z, col) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), n = g.attributes.position.count, c = new THREE.Color(col), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
function merge(list) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { let n = 0; list.forEach(a => n += a.attributes[k].array.length); const arr = new Float32Array(n); let o = 0; list.forEach(a => { arr.set(a.attributes[k].array, o); o += a.attributes[k].array.length; }); g.setAttribute(k, new THREE.BufferAttribute(arr, 3)); } g.computeBoundingSphere(); return g; }
let shelterGeo = null, busGeo = null; const vmat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .2 });
// abri : toit, vitre du fond, vitre de côté, poteaux, banc, poteau avec plaque des lignes
function shelterG() { if (shelterGeo) return shelterGeo; const d = 0x2b2f35, gl = 0x9fc3d6, blue = 0x0a4fa3, L = [];
  L.push(box(3.6, .08, 1.5, 0, 2.5, 0, d), box(3.4, 1.9, .05, 0, 1.45, -.68, gl), box(.05, 1.9, 1.2, -1.72, 1.45, -.1, gl));
  for (const r of [-1.75, 1.75]) L.push(box(.08, 2.5, .08, r, 1.25, -.7, d));
  L.push(box(2.2, .08, .4, .3, .48, -.45, 0x6b4a32), box(.07, 2.9, .07, 2.3, 1.45, .45, d), box(.6, .45, .06, 2.3, 2.75, .45, blue));
  return shelterGeo = merge(L); }
// trolleybus articulé simplifié (12 m), aux couleurs des TL
function busG() { if (busGeo) return busGeo; const n = 12, e = 2.5, L = [], low = 0x0a4fa3, white = 0xf2f4f6, glass = 0x1a2630, dark = 0x15191a, roof = 0x9aa0a6;
  L.push(box(e, .9, n, 0, .75, 0, low), box(e + .02, .18, n + .02, 0, 1.25, 0, white), box(e - .04, 1.15, n - .4, 0, 1.92, 0, glass), box(e, .5, n, 0, 2.75, 0, white), box(e - .3, .25, n * .55, 0, 3.12, -.8, roof));
  L.push(box(e - .1, 1.25, .08, 0, 1.95, n / 2 - .02, glass), box(e, .35, .1, 0, 2.75, n / 2 + .02, dark));
  for (const s of [-1, 1]) { for (let c = -2; c <= 2; c++) L.push(box(.06, 1.15, .12, s * (e / 2 - .005), 1.92, c * 2.2, white)); L.push(box(.05, 1.6, 1.1, s * (e / 2 + .005), 1.4, n / 2 - 1.4, dark), box(.05, 1.6, 1.1, s * (e / 2 + .005), 1.4, -.6, dark)); }
  for (const [s, c] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const w = new THREE.CylinderGeometry(.52, .52, .32, 12).rotateZ(Math.PI / 2).translate(s * (e / 2 - .12), .52, c * (n / 2 - 2.4)); const k = w.attributes.position.count, a = new Float32Array(k * 3).fill(.08); w.setAttribute('color', new THREE.BufferAttribute(a, 3)); w.deleteAttribute('uv'); L.push(w.toNonIndexed()); }
  for (const s of [-.3, .3]) { const p = new THREE.CylinderGeometry(.035, .035, 6.2, 5); p.rotateX(-1.12); p.translate(s, 3.2 + Math.cos(1.12) * 3.1, -2 - Math.sin(1.12) * 3.1); const k = p.attributes.position.count, a = new Float32Array(k * 3).fill(.1); p.setAttribute('color', new THREE.BufferAttribute(a, 3)); p.deleteAttribute('uv'); L.push(p.toNonIndexed()); }
  return busGeo = merge(L.map(g => g.index ? g.toNonIndexed() : g)); }

// point le plus proche sur une rue du même nom (sinon sur n'importe quelle route carrossable), dans les limites données
function snap(roads, name, x, z, ok) {
  let best = null, bd = Infinity;
  for (const same of [true, false]) {
    for (const r of roads) { if (!r.car || (same && r.n !== name) || !r.p) continue;
      for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * t, pz = az + dz * t; if (!ok(px, pz)) continue;
        const d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; best = { x: px, z: pz, w: r.w || 6, h: Math.atan2(dx, dz) }; } } }
    if (best && Math.sqrt(bd) <= SNAP) return best; best = null; bd = Infinity;
  }
  return null;
}
// côté trottoir libre, abri dos à la façade, face à la chaussée
function sidewalk(p, free, gy) {
  for (const side of [1, -1]) for (const m of [1.6, 2.6, 3.6]) { const o = p.w / 2 + m, x = p.x - Math.cos(p.h) * o * side, z = p.z + Math.sin(p.h) * o * side;
    if (free(x, z) && free(x + Math.sin(p.h) * 1.8, z + Math.cos(p.h) * 1.8)) return { x, z, y: gy(x, z), face: p.h - side * Math.PI / 2 + Math.PI }; }
  for (const side of [1, -1]) for (const m of [4.6, 5.6]) { const o = p.w / 2 + m, x = p.x - Math.cos(p.h) * o * side, z = p.z + Math.sin(p.h) * o * side; if (free(x, z)) return { x, z, y: gy(x, z), face: p.h - side * Math.PI / 2 + Math.PI }; }
  const o = p.w / 2 + 1.6, x = p.x - Math.cos(p.h) * o, z = p.z + Math.sin(p.h) * o; return { x, z, y: gy(x, z), face: p.h - Math.PI / 2 + Math.PI };
}
function shelter(st, parent) {
  const g = new THREE.Group(); g.add(new THREE.Mesh(shelterG(), vmat()));
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .26), new THREE.MeshBasicMaterial({ map: tex(st.name, '#0a4fa3', '#ffffff'), toneMapped: false })); nm.position.set(.3, 2.32, .76); g.add(nm);
  const ln = new THREE.Mesh(new THREE.PlaneGeometry(.5, .22), new THREE.MeshBasicMaterial({ map: tex(st.lines.map(l => l.id).join(' '), '#ffffff', '#0a4fa3', 256, 96, 'bold 64px Arial'), toneMapped: false })); ln.position.set(2.3, 2.75, .485); g.add(ln);
  g.position.set(st.x, st.apronY??st.y, st.z); g.rotation.y = st.face; parent.add(g); st.g = g;
}
const zoneOf = (x, z) => Math.abs(x) <= W.play + 75 && Math.abs(z) <= W.play + 55 ? 'lau' : x > -545 && x < 345 && z > 305 && z < 778 ? 'cff' : null;
const inLau = (x, z) => Math.abs(x) <= W.play + 28 && Math.abs(z) <= W.play + 28;

export function initBus(api) {
  A = api;
  const byName = new Map();
  // v42 : l'abri ne doit toucher ni un bâtiment ni une autre chaussée
  const onRd = (x, z) => W.roads.some(r => !r.bridge && r.car && r.p.some((q, i) => { if (!i) return false; const [ax, az] = r.p[i - 1], ex = q[0] - ax, ez = q[1] - az, l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)); return Math.hypot(x - ax - ex * t, z - az - ez * t) < r.w / 2 + .3; }));
  const lauFree = (x, z) => !solidAt(x, z, terrainH(x, z) + 1) && !onRd(x, z);
  for (const L of LINES) { L.st = [];
    for (const [name, street, x, z] of L.stops) {
      let st = byName.get(name);
      if (!st) { const zone = zoneOf(x, z); st = { name, street, ox: x, oz: z, zone, lines: [] }; byName.set(name, st); STOPS.push(st);
        if (zone === 'lau') { const p = snap(W.roads, street, x, z, inLau); if (p) { Object.assign(st, sidewalk(p, lauFree, (a, b) => groundAt(a, b, terrainH(a, b) + 2)), { rx: p.x, rz: p.z }); } else st.zone = null; } }
      st.lines.push(L); L.st.push(st);
    } }
  for(const st of STOPS)if(st.zone==='lau'){
    const floor=(x,z)=>groundAt(x,z,st.y+.9);
    st.apronY=stopLanding(THREE,{x:st.x,z:st.z,face:st.face,span:1.88,floor,free:lauFree,parent:scene});
    shelter(st,scene);
  }
  // trolleybus : aller-retour entre les arrêts de la ville sur les routes carrossables
  try { const { near, astar } = ROUTE_DBG;
    for (const L of LINES) { const s = L.st.filter(q => q.zone === 'lau' && q.rx != null); if (s.length < 2) continue;
      const P = [], stopAt = [];
      for (let i = 0; i < s.length - 1; i++) { const a = near(s[i].rx, s[i].rz, 30, true), b = a >= 0 ? near(s[i + 1].rx, s[i + 1].rz, 30, true, a) : -1, r = a >= 0 && b >= 0 ? astar(a, b, true) : null;
        stopAt.push(P.length); const pts = r && r.pts.length > 1 ? r.pts : [[s[i].rx, s[i].rz], [s[i + 1].rx, s[i + 1].rz]]; for (const q of P.length ? pts.slice(1) : pts) P.push(q); }
      stopAt.push(P.length - 1);
      const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const len = cum[cum.length - 1]; if (len < 60) continue;
      const run = { L, P, cum, len, stopS: stopAt.map(i => cum[Math.min(i, cum.length - 1)]) }; RUN.push(run);
      for (let k = 0; k < 2; k++) BUSES.push(makeBus(run, len * (k ? .55 : .05), k ? -1 : 1)); }
  } catch (e) { console.warn('bus lignes', e); }
  ov = document.createElement('div'); ov.id = 'busride'; ov.className = 'hidden'; document.body.appendChild(ov);
  const st = document.createElement('style'); st.textContent = `#busride{position:fixed;inset:0;z-index:46;background:radial-gradient(ellipse at center,#1a2128,#06080a 75%);color:#eef1f4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font-family:var(--body,system-ui);padding:12px}
#busride.hidden{display:none}#busride h3{margin:0;font-size:clamp(16px,3.4vw,24px);letter-spacing:.1em}#busride .sub{color:#aab3bb;font-size:13px}#busride .ln{position:relative;width:min(86vw,720px);height:80px}
#busride .bar{position:absolute;left:0;right:0;top:34px;height:8px;border-radius:4px}#busride .st{position:absolute;top:25px;width:26px;height:26px;margin-left:-13px;border-radius:50%;background:#fff;box-sizing:border-box;border:5px solid}
#busride .st span{position:absolute;top:30px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:11px;color:#d6dbe0}#busride .tr{position:absolute;top:20px;width:40px;height:30px;margin-left:-20px;border-radius:8px;background:#0a4fa3;border:2px solid #fff;box-shadow:0 0 16px #ffb020;font:800 12px system-ui;color:#fff;display:flex;align-items:center;justify-content:center}
#busride button{font:inherit;font-weight:700;border-radius:10px;padding:7px 16px;border:0;background:#ffd36a;color:#1a1200}`;
  document.head.appendChild(st);
  ['pointerdown', 'pointerup', 'touchstart', 'click'].forEach(e => ov.addEventListener(e, ev => ev.stopPropagation()));
  ready = true;
}
function makeBus(run, s, dir) {
  const g = new THREE.Group(), m = new THREE.Mesh(busG(), vmat()); g.add(m);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .3), new THREE.MeshBasicMaterial({ map: tex(run.L.id + '  ' + run.L.name.split(' – ')[1], '#0b0d10', '#ffb020'), toneMapped: false })); sign.position.set(0, 2.75, 6.08); g.add(sign);
  const side = new THREE.MeshBasicMaterial({ map: tex('TL · Transports lausannois · ' + run.L.id, '#0a4fa3', '#ffffff'), toneMapped: false });
  for (const k of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.2, .5), side); p.position.set(k * 1.262, .75, 1.2); p.rotation.y = k * Math.PI / 2; g.add(p); }
  scene.add(g); return { run, g, s, dir, v: 0, dwell: 0, x: 0, z: 0, y: 0, h: 0, init: false };
}
function at(run, s) { s = Math.max(0, Math.min(run.len, s)); const c = run.cum; let i = 0, j = c.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (c[m] <= s) i = m; else j = m; }
  const [ax, az] = run.P[i], [bx, bz] = run.P[j], u = (s - c[i]) / (c[j] - c[i] || 1); return { x: ax + (bx - ax) * u, z: az + (bz - az) * u }; }
function busTickOne(b, dt, pl) {
  const r = b.run; let want = 9;
  // prochain arrêt dans le sens de marche
  let dn = Infinity; for (const s of r.stopS) { const d = (s - b.s) * b.dir; if (d > -.3 && d < dn) dn = d; }
  if (b.dwell > 0) { b.dwell -= dt; want = 0; if (b.dwell <= 0) b.s += b.dir * .8; }
  else if (dn < 14) { want = Math.max(1.2, dn * .7); if (dn < .6) { b.dwell = 6; b.v = 0; } }
  if (b.s <= .5 && b.dir < 0 || b.s >= r.len - .5 && b.dir > 0) { b.dir *= -1; b.dwell = Math.max(b.dwell, 8); }
  // s'arrête devant le joueur
  const f = Math.sin(b.h), g = Math.cos(b.h), dx = (pl.car ? pl.car.x : pl.x) - b.x, dz = (pl.car ? pl.car.z : pl.z) - b.z, ahead = dx * f + dz * g;
  if (ahead > 5 && ahead < 14 && Math.abs(dx * g - dz * f) < 2.2) want = 0;
  b.v += Math.max(-8 * dt, Math.min(2.2 * dt, want - b.v)); b.s = Math.max(0, Math.min(r.len, b.s + b.v * b.dir * dt));
  const p = at(r, b.s), q = at(r, b.s + b.dir * 6), hh = Math.atan2(q.x - p.x, q.z - p.z) || b.h, off = 1.7, x = p.x - Math.cos(hh) * off, z = p.z + Math.sin(hh) * off;
  const y = groundAt(x, z, terrainH(x, z) + 2);
  if (!b.init) { b.h = hh; b.y = y; b.init = true; }
  let d = hh - b.h; d = Math.atan2(Math.sin(d), Math.cos(d)); b.h += d * Math.min(1, dt * 3); b.y += (y - b.y) * Math.min(1, dt * 8); b.x = x; b.z = z;
  b.g.position.set(b.x,b.y,b.z);
  const fx=Math.sin(b.h),fz=Math.cos(b.h),rise=groundAt(x+fx*3,z+fz*3,y+2)-groundAt(x-fx*3,z-fz*3,y+2);
  const targetPitch=-Math.atan2(Math.max(-3.1,Math.min(3.1,rise)),6);
  b.pitch=(b.pitch??targetPitch)+(targetPitch-(b.pitch??targetPitch))*Math.min(1,dt*5);
  b.g.rotation.set(b.pitch,b.h,0,'YXZ');

  // on ne traverse pas le bus
  const t = pl.car || pl, sx = t.x - b.x, sz = t.z - b.z, lo = sx * f + sz * g, la = sx * g - sz * f, L = 6.2 + (pl.car ? 1.6 : .4), Wd = 1.3 + (pl.car ? .9 : .4);
  if (Math.abs(lo) < L && Math.abs(la) < Wd && Math.abs(pl.y - b.y) < 4) { const pa = Wd - Math.abs(la), pb = L - Math.abs(lo); if (pa < pb) { const k = pa * (Math.sign(la) || 1); t.x += g * k; t.z += -f * k; } else { const k = pb * (Math.sign(lo) || 1); t.x += f * k; t.z += g * k; } if (pl.car) pl.car.speed *= .5; }
}
export function busTick(dt) {
  if (!ready || !A) return;
  const pl = A.pl, inCity = pl.y < 300;
  for (const b of BUSES) { b.g.visible = inCity && Math.hypot(b.x - pl.x, b.z - pl.z) < 400; if (inCity) busTickOne(b, Math.min(dt, .1), pl); }
  if (ride) return rideTick(dt);
  const c = trCur();
  if (c && c.id === 'cff' && !cffDone && c.data) buildCff(c);
  if (pl.car || A.busyUI() || !ov.classList.contains('hidden') || (A.inside && A.inside())) return;
  const here = c ? (c.id === 'cff' ? 'cff' : null) : 'lau'; if (!here) return;
  for (const st of STOPS) if (st.zone === here && st.x != null && Math.hypot(pl.x - st.x, pl.z - st.z) < 3.4) { A.prompt('<b>E</b> Bus TL ' + st.lines.map(l => l.id).join(', ') + ' · arrêt ' + st.name + ' · ' + chf(FARE), () => board(st)); return; }
}
// arrêts du quartier de la gare (scène cff), posés sur ses propres rues
function buildCff(c) {
  cffDone = true; const D = c.data, roads = (D.roads || []).map(r => ({ ...r, car: !/foot|pedestrian|path|steps|cycle/.test(r.k || '') }));
  const G = D.grid, inG = (x, z) => x > G.x0 + 6 && x < G.x0 + (G.nx - 1) * G.step - 6 && z > G.z0 + 8 && z < G.z0 + (G.nz - 1) * G.step - 6;
  const free = (x, z) => !c.solids.some(s => s.poly && x > s.bb[0] - .6 && x < s.bb[1] + .6 && z > s.bb[2] - .6 && z < s.bb[3] + .6 && inPoly(s.poly, x, z));
  for (const st of STOPS) { if (st.zone !== 'cff') continue; const p = snap(roads, st.street, st.ox, st.oz, inG); if (!p) { st.zone = null; continue; }
    Object.assign(st, sidewalk(p, free, (x, z) => c.floor(x, z) ?? c.Y), { rx: p.x, rz: p.z }); shelter(st, c.g); }
}
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const reach = st => st.zone === 'cff' || (st.zone === 'lau' && st.x != null);
function board(st) {
  if (WANTED.level >= 2) { say([{ who: 'Chauffeur TL', col: '#0a4fa3', txt: 'Avec la police aux trousses ? Non merci. Les portes restent fermées.' }]); return; }
  const pick = L => { const i = L.st.indexOf(st), list = []; for (let k = 1; k < L.st.length; k++) { const q = L.st[(i + k) % L.st.length]; if (reach(q) && q !== st && !list.includes(q)) list.push(q); }
    if (!list.length) { say([{ who: 'TL · ligne ' + L.id, col: L.col, txt: 'Les autres arrêts de cette ligne sont hors de la carte pour l’instant.' }]); return; }
    say([{ who: 'TL · ligne ' + L.id, col: L.col, txt: L.name + '. Où vas-tu ? Billet ' + chf(FARE) + '.', choices: [...list.slice(0, 6).map(q => ({ txt: q.name + (q.zone === 'cff' ? ' (gare)' : ''), fn: () => go(L, st, q) })), { txt: 'Je reste ici' }] }]); };
  if (st.lines.length === 1) pick(st.lines[0]);
  else say([{ who: 'Arrêt ' + st.name, col: '#0a4fa3', txt: 'Plusieurs lignes desservent cet arrêt.', choices: [...st.lines.map(L => ({ txt: 'Ligne ' + L.id + ' · ' + L.name, fn: () => setTimeout(() => pick(L), 30) })), { txt: 'Annuler' }] }]);
}
function go(L, from, to) {
  if (S.money < FARE) { A.toast('Pas assez d’argent pour le billet (' + chf(FARE) + ')', true); return; }
  addMoney(-FARE, 'Billet TL ligne ' + L.id);
  const seq = L.st.filter(reach), a = seq.indexOf(from), b = seq.indexOf(to), n = Math.abs(b - a) || 1;
  ride = { L, from, to, seq, a, b, t: 0, dur: 3 + n * 2.2 };
  ov.innerHTML = `<h3 style="color:${L.col}">TL · LIGNE ${L.id}</h3><div class="sub">${L.name}</div><div class="ln"><div class="bar" style="background:${L.col}"></div>${seq.map((q, i) => `<div class="st" style="left:${seq.length > 1 ? i / (seq.length - 1) * 100 : 50}%;border-color:${L.col}"><span>${q.name}</span></div>`).join('')}<div class="tr" id="br-tr">${L.id}</div></div><div class="sub" id="br-next"></div><button type="button" id="br-go">Arriver</button>`;
  ov.querySelector('#br-go').onclick = () => { if (ride) ride.t = ride.dur; };
  ov.classList.remove('hidden');
}
function rideTick(dt) {
  const r = ride, now = performance.now(); r.t += Math.min(.1, (now - (r.last || now)) / 1000); r.last = now; const u = Math.min(1, r.t / r.dur), e = u * u * (3 - 2 * u), pos = r.a + (r.b - r.a) * e, N = r.seq.length - 1 || 1;
  const tr = ov.querySelector('#br-tr'); if (tr) tr.style.left = pos / N * 100 + '%';
  const nx = ov.querySelector('#br-next'); if (nx) nx.textContent = u < 1 ? 'Prochain arrêt : ' + r.seq[Math.round(Math.max(0, Math.min(N, pos + Math.sign(r.b - r.a) * .5)))].name : 'Arrivée : ' + r.to.name;
  if (r.t < r.dur + .4) return;
  ride = null; ov.classList.add('hidden'); ov.innerHTML = '';
  const q = r.to, x = q.x + Math.sin(q.face) * 2.2, z = q.z + Math.cos(q.face) * 2.2, c = trCur();
  if (q.zone === 'cff') goTo('cff').then(sc => { if (!sc) return; if (!cffDone) buildCff(sc);
    if (q.x != null) { const p = A.pl, X = q.x + Math.sin(q.face) * 2.2, Z = q.z + Math.cos(q.face) * 2.2; p.x = X; p.z = Z; p.y = (sc.floor(X, Z) ?? sc.Y) + .3; p.vy = 0; }
    A.toast('🚌 Arrêt ' + q.name + ' · quartier de la Gare'); });
  else { if (c) toLausanne(x, z); else A.teleport(x, z); A.toast('🚌 Arrêt ' + q.name); }
}
export function busMini(dot) { if (!ready) return; for (const s of STOPS) if (s.zone === 'lau' && s.x != null) dot(s.x, s.z, '#2a7ae0', 3); for (const b of BUSES) if (b.g.visible) dot(b.x, b.z, '#ffb020', 3); }
export const BUS_DBG = { STOPS, BUSES, RUN, LINES, board, go, get ride() { return ride; } };
