// V15 : transports publics de Loz'Angeles (exploitant fictif « TLZ · Transports Lozangelins »).
// Trolleybus bleu et blanc sur les vraies rues à lignes aériennes (swissTLM3D), arrêts abrités, trajets payants
// à bord (caméra qui suit le bus), métro M2 du lac à la Riponne (entrées réelles, trajet sur plan animé).
import { THREE, scene, $, QKEY, clamp, hash } from './core.js';
import { W, groundAt, terrainH, solidAt, inPlay } from './world.js';
import { pathBetween } from './route.js';
import { M2_STATIONS } from './lausanne.js';
import { S, addMoney, say, save } from './game.js';
import { ENV } from './env.js';
import { WORLD } from './materials.js';
import { CARS } from './vehicle.js';
import { WANTED } from './wanted.js';

let A = null;
export const TRANSIT = { lines: [], buses: [], stops: [], stations: [], ready: false };
export const RIDE = { on: false, kind: null, x: 0, y: 0, z: 0, h: 0, bus: null, to: null, t: 0 };
const BUS_FARE = 3, M2_FARE = 4; // billets arrondis au franc (l'argent du jeu reste entier)

// lignes (arrêts : nom, rue swissTLM3D d'accroche, point approximatif dans le repère local)
const LINES = [
  { id: '9', col: '#d1121b', name: 'Prélaz – Saint-François', stops: [['Prélaz', 'Rue de Genève', -1650, -470], ['Sébeillon', 'Rue de Genève', -1150, -300], ['Vigie', 'Rue de Genève', -620, -60],
    ['Bel-Air', 'Place Bel-Air', -254, -40], ['Grand-Pont', 'Rue du Grand-Pont', -130, 120], ['Saint-François', 'Place Saint-François', 40, 250]] },
  { id: '1', col: '#1d64c8', name: 'Malley – Gare', stops: [['Malley', 'Avenue de Morges', -1950, -450], ['Morges-Prélaz', 'Avenue de Morges', -1500, -520], ['Valency', 'Avenue de Morges', -900, -330],
    ['Chauderon', 'Place Chauderon', -440, -160], ['Montbenon', 'Avenue de Montbenon', -320, 218], ['Gare', 'Place de la Gare', -260, 495]] },
  { id: '2', col: '#0e9a5a', name: 'Gare – Ouchy', stops: [['Gare', 'Place de la Gare', -260, 495], ['Grancy', "Avenue d'Ouchy", -300, 770], ['Jordils', "Avenue d'Ouchy", -405, 1320],
    ['Ouchy-Navigation', 'Place de la Navigation', -560, 1600], ['Cour', 'Avenue de Cour', -600, 1000], ['Dapples', 'Avenue Edouard-Dapples', -574, 730]] },
  { id: '3', col: '#e08a00', name: 'Saint-François – Gare', stops: [['Saint-François', 'Place Saint-François', 40, 250], ['Georgette', 'Avenue du Théâtre', 160, 300], ['Gare Est', 'Avenue de la Gare', 100, 540],
    ['Gare', 'Place de la Gare', -260, 495], ['Petit-Chêne', 'Rue du Petit-Chêne', -160, 330], ['Grand-Chêne', 'Rue du Grand-Chêne', -130, 220]] },
];

// point le plus proche sur une rue nommée (repli : n'importe quelle route carrossable)
function onStreet(name, x, z) {
  let best = null, bd = Infinity;
  for (const pass of [true, false]) {
    for (const r of W.roads) {
      if (!r.car || (pass && r.n !== name)) continue;
      for (let i = 1; i < r.p.length; i++) {
        const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1), px = ax + dx * t, pz = az + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
        if (d < bd) { bd = d; best = { x: px, z: pz, w: r.w, h: Math.atan2(dx, dz) }; }
      }
    }
    if (best) return best;
  }
  return best;
}

// ------------------------------------------------------------------ géométrie (couleurs par sommet, un seul maillage)
function colored(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}
function mergeC(list) {
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) { let n = 0; list.forEach(g => n += g.attributes[k].array.length); const arr = new Float32Array(n); let o = 0; list.forEach(g => { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }); out.setAttribute(k, new THREE.BufferAttribute(arr, 3)); }
  out.computeBoundingSphere(); return out;
}
const box = (w, h, d, x, y, z, col) => colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col);
let BUS_GEO = null, BUS_MAT = null, STOP_GEO = null;
function busGeo() {
  if (BUS_GEO) return BUS_GEO;
  const L = 12, Wd = 2.5, P = [], blue = 0x0a4fa3, white = 0xf2f4f6, glass = 0x1a2630, dark = 0x15171a, grey = 0x9aa0a6;
  P.push(box(Wd, .9, L, 0, .75, 0, blue));                 // jupe bleue
  P.push(box(Wd + .02, .18, L + .02, 0, 1.25, 0, white));   // filet blanc
  P.push(box(Wd - .04, 1.15, L - .4, 0, 1.92, 0, glass));    // bandeau vitré
  P.push(box(Wd, .5, L, 0, 2.75, 0, white));                 // haut de caisse blanc
  P.push(box(Wd - .3, .25, L * .55, 0, 3.12, -.8, grey));    // équipements de toit
  P.push(box(Wd - .1, 1.25, .08, 0, 1.95, L / 2 - .02, glass)); // pare-brise
  P.push(box(Wd, .35, .1, 0, 2.75, L / 2 + .02, dark));      // bandeau girouette (texture à part)
  for (const s of [-1, 1]) { // montants de vitres
    for (let k = -2; k <= 2; k++) P.push(box(.06, 1.15, .12, s * (Wd / 2 - .005), 1.92, k * 2.2, white));
    P.push(box(.05, 1.6, 1.1, s * (Wd / 2 + .005), 1.4, L / 2 - 1.4, dark)); // portes avant
    P.push(box(.05, 1.6, 1.1, s * (Wd / 2 + .005), 1.4, -.6, dark));        // portes milieu
  }
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) P.push(colored(new THREE.CylinderGeometry(.52, .52, .32, 12).rotateZ(Math.PI / 2).translate(x * (Wd / 2 - .12), .52, z * (L / 2 - 2.4)), dark));
  // perches de trolleybus : deux tubes inclinés vers l'arrière jusqu'à la ligne aérienne (≈ 5,9 m)
  for (const s of [-.3, .3]) { const g = new THREE.CylinderGeometry(.035, .035, 6.2, 5); g.rotateX(-1.12); g.translate(s, 3.2 + Math.cos(1.12) * 3.1, -2 - Math.sin(1.12) * 3.1); P.push(colored(g, dark)); }
  BUS_GEO = mergeC(P); BUS_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .25 });
  return BUS_GEO;
}
function signTex(txt, bg, fg, w = 512, h = 64, font = 'bold 40px "Trebuchet MS", Arial') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  let f = font; while (g.measureText(txt).width > w - 16) { f = f.replace(/(\d+)px/, (m, n) => (n - 2) + 'px'); g.font = f; }
  g.fillText(txt, w / 2, h / 2 + 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeBus(line) {
  const g = new THREE.Group(), body = new THREE.Mesh(busGeo(), BUS_MAT); body.castShadow = QKEY !== 'low'; g.add(body);
  // girouette lumineuse : numéro de ligne + terminus
  const gm = new THREE.MeshBasicMaterial({ map: signTex(line.id + '  ' + line.name.split(' – ')[1], '#0b0d10', '#ffb020'), toneMapped: false });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .3), gm); front.position.set(0, 2.75, 6.08); g.add(front);
  const lights = new THREE.Mesh(new THREE.BoxGeometry(2.2, .14, .05), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 0 })); lights.position.set(0, .7, 6.03); g.add(lights);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(2.2, .14, .05), new THREE.MeshStandardMaterial({ color: 0x500000, emissive: 0xff2020, emissiveIntensity: .4 })); tail.position.set(0, .75, -6.03); g.add(tail);
  // bandeau latéral « TLZ »
  const side = new THREE.MeshBasicMaterial({ map: signTex('TLZ · Transports Lozangelins', '#0a4fa3', '#ffffff'), toneMapped: false });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.2, .5), side); p.position.set(s * 1.262, .75, 1.2); p.rotation.y = s * Math.PI / 2; g.add(p); }
  g.userData.keepFar = true; scene.add(g);
  return { g, lights: lights.material, tail: tail.material };
}
function stopGeo() {
  if (STOP_GEO) return STOP_GEO;
  const P = [], steel = 0x2b2f35, glass = 0x9fc3d6, blue = 0x0a4fa3;
  P.push(box(3.6, .08, 1.5, 0, 2.5, 0, steel));               // toit
  P.push(box(3.4, 1.9, .05, 0, 1.45, -.68, glass));           // paroi arrière vitrée
  P.push(box(.05, 1.9, 1.2, -1.72, 1.45, -.1, glass));        // paroi latérale
  for (const x of [-1.75, 1.75]) P.push(box(.08, 2.5, .08, x, 1.25, -.7, steel));
  P.push(box(2.2, .08, .4, .3, .48, -.45, 0x6b4a32));         // banc
  P.push(box(.07, 2.9, .07, 2.3, 1.45, .45, steel));          // mât du panneau
  P.push(box(.6, .45, .06, 2.3, 2.75, .45, blue));            // panneau d'arrêt
  STOP_GEO = mergeC(P); return STOP_GEO;
}
function makeStop(st) {
  const g = new THREE.Group(), m = new THREE.Mesh(stopGeo(), BUS_MAT || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .2 })); m.castShadow = QKEY !== 'low'; g.add(m);
  const t = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .26), new THREE.MeshBasicMaterial({ map: signTex(st.name, '#0a4fa3', '#ffffff'), toneMapped: false })); t.position.set(.3, 2.32, .76); g.add(t);
  const n = new THREE.Mesh(new THREE.PlaneGeometry(.5, .22), new THREE.MeshBasicMaterial({ map: signTex(st.lines.map(l => l.id).join(' '), '#ffffff', '#0a4fa3', 256, 96, 'bold 64px Arial'), toneMapped: false })); n.position.set(2.3, 2.75, .485); g.add(n);
  g.position.set(st.x, st.y, st.z); g.rotation.y = st.face; scene.add(g); st.g = g;
}
function makeStation(s) {
  const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x30343a, roughness: .4, metalness: .6 });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, .12, 4.2), new THREE.MeshStandardMaterial({ color: 0xb8d4e4, roughness: .1, metalness: .3, transparent: true, opacity: .55 })); canopy.position.y = 2.7; g.add(canopy);
  for (const [x, z] of [[-1.5, -2], [1.5, -2], [-1.5, 2], [1.5, 2]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.1, 2.7, .1), steel); p.position.set(x, 1.35, z); g.add(p); }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(3, .9, .15), new THREE.MeshStandardMaterial({ color: 0xc8bfa8, roughness: .8 })); wall.position.set(0, .45, -2); g.add(wall);
  const stair = new THREE.Mesh(new THREE.BoxGeometry(2.4, .06, 3.6), new THREE.MeshStandardMaterial({ color: 0x111316, roughness: .9 })); stair.position.set(0, .04, .1); g.add(stair);
  // totem : grand M blanc sur carré rouge, lumineux la nuit
  const totem = new THREE.Mesh(new THREE.BoxGeometry(.18, 3.4, .18), steel); totem.position.set(2.1, 1.7, 2.1); g.add(totem);
  const mm = new THREE.MeshStandardMaterial({ map: signTex('M', '#d1121b', '#ffffff', 128, 128, 'bold 104px Arial'), emissive: 0xffffff, emissiveIntensity: .1, roughness: .4 });
  mm.emissiveMap = mm.map; s.mm = mm;
  const sign = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .7), mm); sign.position.set(2.1, 3.6, 2.1); g.add(sign);
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .3), new THREE.MeshBasicMaterial({ map: signTex('M2 · ' + s.name, '#16181c', '#ffffff'), toneMapped: false })); nm.position.set(0, 2.45, 2.11); g.add(nm);
  g.position.set(s.x, s.y, s.z); g.rotation.y = s.face; scene.add(g); s.g = g;
}

// ------------------------------------------------------------------ construction des lignes
export function initTransit(api) {
  A = api; busGeo();
  const byName = new Map();
  for (const L of LINES) {
    const line = { ...L, stops: [] };
    for (const [name, street, x, z] of L.stops) {
      let st = byName.get(name);
      if (!st) {
        const q = onStreet(street, x, z); if (!q) continue;
        // abri sur le trottoir, côté droit de la chaussée
        let best = null;
        for (const side of [1, -1]) for (const extra of [1.6, 2.6, 3.6]) {
          const off = q.w / 2 + extra, sx = q.x - Math.cos(q.h) * off * side, sz = q.z + Math.sin(q.h) * off * side, gy = terrainH(sx, sz);
          if (!solidAt(sx, sz, gy + 1) && !solidAt(sx + Math.sin(q.h) * 1.8, sz + Math.cos(q.h) * 1.8, gy + 1)) { best = { sx, sz, gy, side }; break; }
          if (best) break;
        }
        if (!best) { const off = q.w / 2 + 1.6; best = { sx: q.x - Math.cos(q.h) * off, sz: q.z + Math.sin(q.h) * off, gy: terrainH(q.x, q.z), side: 1 }; }
        st = { name, x: best.sx, z: best.sz, y: best.gy, rx: q.x, rz: q.z, face: q.h - best.side * Math.PI / 2 + Math.PI, lines: [] };
        byName.set(name, st); TRANSIT.stops.push(st);
      }
      st.lines.push(line); line.stops.push(st);
    }
    // tracé : boucle sur les arrêts par le graphe routier
    const P = [], stopAt = [];
    for (let i = 0; i < line.stops.length; i++) {
      const a = line.stops[i], b = line.stops[(i + 1) % line.stops.length];
      const r = pathBetween(a.rx, a.rz, b.rx, b.rz, true); stopAt.push(P.length);
      if (r && r.pts.length > 1) { for (const p of (P.length ? r.pts.slice(1) : r.pts)) P.push(p); }
      else { P.push([a.rx, a.rz], [b.rx, b.rz]); }
    }
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    line.P = P; line.cum = cum; line.len = cum[cum.length - 1]; line.stopS = stopAt.map(i => cum[Math.min(i, cum.length - 1)]);
    if (line.len < 50) continue;
    TRANSIT.lines.push(line);
    const n = QKEY === 'low' ? 2 : 3;
    for (let k = 0; k < n; k++) { const b = makeBus(line); TRANSIT.buses.push(Object.assign(b, { line, s: line.len * k / n, v: 0, dwell: 0, next: 0, x: 0, z: 0, y: 0, h: 0 })); }
  }
  for (const st of TRANSIT.stops) makeStop(st);
  for (const m of M2_STATIONS) {
    const q = A.snapToWalk(m.x, m.z), s = { ...m, x: q.x, z: q.z, y: groundAt(q.x, q.z, q.y + .5), face: Math.atan2(m.x - q.x, m.z - q.z) || 0 };
    makeStation(s); TRANSIT.stations.push(s);
  }
  for (const b of TRANSIT.buses) placeBus(b, 0);
  TRANSIT.ready = true;
  injectUI();
  return { lines: TRANSIT.lines.length, stops: TRANSIT.stops.length, buses: TRANSIT.buses.length, stations: TRANSIT.stations.length, km: Math.round(TRANSIT.lines.reduce((a, l) => a + l.len, 0) / 100) / 10 };
}
function pointAt(line, s) {
  s = ((s % line.len) + line.len) % line.len;
  const c = line.cum; let lo = 0, hi = c.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
  const [ax, az] = line.P[lo], [bx, bz] = line.P[hi], L = c[hi] - c[lo] || 1, t = (s - c[lo]) / L;
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, h: Math.atan2(bx - ax, bz - az) };
}
function placeBus(b, dt) {
  const q = pointAt(b.line, b.s), q2 = pointAt(b.line, b.s + 6), h = Math.atan2(q2.x - q.x, q2.z - q.z) || q.h, lane = 1.7;
  const x = q.x - Math.cos(h) * lane, z = q.z + Math.sin(h) * lane;
  b.x = x; b.z = z; const y = groundAt(x, z, b.y + 1); b.y = dt ? b.y + (y - b.y) * Math.min(1, dt * 8) : y;
  let dh = h - b.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); b.h += dt ? dh * Math.min(1, dt * 3) : dh;
  // tangage selon la pente (lignes de Lausanne très raides)
  const yb = groundAt(x - Math.sin(b.h) * 5, z - Math.cos(b.h) * 5, b.y + 2), yf = groundAt(x + Math.sin(b.h) * 5, z + Math.cos(b.h) * 5, b.y + 2);
  b.g.position.set(b.x, b.y, b.z); b.g.rotation.set(0, b.h, 0); b.g.rotateX(-Math.atan2(yf - yb, 10));
}

// ------------------------------------------------------------------ simulation
export function transitTick(dt, pl, focus, active) {
  if (!TRANSIT.ready) return;
  const night = WORLD.night.value;
  for (const b of TRANSIT.buses) {
    const riding = RIDE.on && RIDE.bus === b, d = Math.hypot(b.x - focus.x, b.z - focus.z);
    // arrêt aux stations
    const L = b.line, ss = L.stopS; let nextS = Infinity, nextI = 0;
    for (let i = 0; i < ss.length; i++) { let ds = ss[i] - b.s; if (ds < -.5) ds += L.len; if (ds < nextS) { nextS = ds; nextI = i; } }
    let target = riding ? 24 : 9.5;
    if (b.dwell > 0) { b.dwell -= dt; target = 0; if (b.dwell <= 0) b.s += .8; }
    else if (!riding && nextS < 14) { target = Math.max(1.2, nextS * .7); if (nextS < .6) { b.dwell = 7; b.v = 0; } }
    if (riding && RIDE.to && L.stops[nextI] === RIDE.to && nextS < 30) { target = Math.max(2, nextS * .8); if (nextS < .8) { arrive(); } }
    // freine derrière une voiture ou le joueur
    if (!riding && b.dwell <= 0) {
      const fx = Math.sin(b.h), fz = Math.cos(b.h);
      for (const o of CARS) { const dx = o.x - b.x, dz = o.z - b.z, f = dx * fx + dz * fz; if (f > 6 && f < 15 && Math.abs(dx * fz - dz * fx) < 2.2) { target = 0; break; } }
      { const dx = pl.x - b.x, dz = pl.z - b.z, f = dx * fx + dz * fz; if (f > 5 && f < 13 && Math.abs(dx * fz - dz * fx) < 2) target = 0; }
    }
    b.v += clamp(target - b.v, -8 * dt, (riding ? 6 : 2.2) * dt);
    b.s = (b.s + b.v * dt) % L.len;
    const vis = d < 380 || riding; b.g.visible = vis;
    if (vis) { placeBus(b, dt); b.lights.emissiveIntensity = night > .3 ? 2.2 : .3; b.tail.emissiveIntensity = target < b.v - .5 ? 2.5 : .6; }
    else { const q = pointAt(L, b.s); b.x = q.x; b.z = q.z; }
    // collision avec le joueur à pied ou en voiture : repoussé hors de la caisse
    if (vis && !riding && d < 9 && !W.inside) pushOut(b, pl); // V20 : pas de bus dans les intérieurs
  }
  for (const s of TRANSIT.stations) if (s.mm) s.mm.emissiveIntensity = .1 + night * 1.6;
  if (!active) return;
  if (RIDE.on) { rideTick(dt); return; }
}
// propositions d'arrêt et de station (appelé dans la boucle de jeu avant la touche E)
export function transitPrompts(pl) {
  if (!TRANSIT.ready || RIDE.on || pl.car || W.inside || A.dialogOpen()) return;
  for (const st of TRANSIT.stops) if (Math.hypot(pl.x - st.x, pl.z - st.z) < 3.4) { A.prompt('<b>E</b> trolleybus ' + st.lines.map(l => l.id).join(', ') + ' · arrêt ' + st.name + ' · ' + fare(BUS_FARE), () => busMenu(st)); return; }
  for (const s of TRANSIT.stations) if (Math.hypot(pl.x - s.x, pl.z - s.z) < 3.4) { A.prompt('<b>E</b> métro M2 · ' + s.name + ' · ' + fare(M2_FARE), () => metroMenu(s)); return; }
}
const fare = v => v.toFixed(2).replace('.', ',') + ' CHF';
function pushOut(b, pl) {
  const o = pl.car || pl, fx = Math.sin(b.h), fz = Math.cos(b.h), dx = o.x - b.x, dz = o.z - b.z;
  const lf = dx * fx + dz * fz, lr = dx * fz - dz * fx, hl = 6.2 + (pl.car ? 1.6 : .4), hw = 1.3 + (pl.car ? .9 : .4);
  if (Math.abs(lf) > hl || Math.abs(lr) > hw) return;
  const pushR = hw - Math.abs(lr), pushF = hl - Math.abs(lf);
  if (pushR < pushF) { const s = Math.sign(lr) || 1, k = pushR * s; o.x += fz * k; o.z += -fx * k; }
  else { const s = Math.sign(lf) || 1, k = pushF * s; o.x += fx * k; o.z += fz * k; }
  if (pl.car) { pl.car.speed *= .5; pl.car.damage = Math.min(100, (pl.car.damage || 0) + 2); }
}

// ------------------------------------------------------------------ trajets
function pay(v, what) { if (S.money < v) { A.toast('Pas assez d’argent pour le billet (' + fare(v) + ')', true); return false; } addMoney(-v, what); return true; }
function busMenu(st) {
  if (WANTED.level >= 2) { say([{ who: 'Chauffeur TLZ', txt: 'Avec la Garde Lémanique aux trousses ? Non merci, mon gars. Les portes restent fermées.' }]); return; }
  const pickLine = line => {
    const i = line.stops.indexOf(st), dest = []; for (let k = 1; k < line.stops.length; k++) dest.push(line.stops[(i + k) % line.stops.length]);
    say([{ who: 'TLZ · ligne ' + line.id, col: line.col, txt: line.name + '. Où vas-tu ? Billet unique ' + fare(BUS_FARE) + '.', choices: [...dest.slice(0, 7).map(d => ({ txt: d.name, fn: () => board(line, st, d) })), { txt: 'Je reste ici' }] }]);
  };
  if (st.lines.length === 1) pickLine(st.lines[0]);
  else say([{ who: 'Arrêt ' + st.name, txt: 'Plusieurs lignes desservent cet arrêt.', choices: [...st.lines.map(l => ({ txt: 'Ligne ' + l.id + ' · ' + l.name, fn: () => setTimeout(() => pickLine(l), 30) })), { txt: 'Annuler' }] }]);
}
function board(line, from, to) {
  if (!pay(BUS_FARE, 'Billet TLZ ligne ' + line.id)) return;
  // le bus le plus proche en amont vient se placer à l'arrêt
  const i = line.stops.indexOf(from), s0 = line.stopS[i];
  let b = TRANSIT.buses.filter(x => x.line === line).sort((a, c) => ((s0 - a.s + line.len) % line.len) - ((s0 - c.s + line.len) % line.len))[0];
  b.s = (s0 - 1 + line.len) % line.len; b.v = 0; b.dwell = 0; placeBus(b, 0);
  Object.assign(RIDE, { on: true, kind: 'bus', bus: b, to, t: 0, from, line, yaw0: A.yaw(), x: b.x, y: b.y, z: b.z, h: b.h });
  A.onRide(true); A.toast('Ligne ' + line.id + ' → ' + to.name + ' · E pour descendre en route');
}
function rideTick(dt) {
  RIDE.t += dt; ENV.hour = (ENV.hour + dt * .006) % 24; // le temps file un peu plus vite à bord
  if (RIDE.kind === 'bus') {
    const b = RIDE.bus; Object.assign(RIDE, { x: b.x, y: b.y, z: b.z, h: b.h });
    A.hint('Trolleybus ' + RIDE.line.id + ' → ' + RIDE.to.name + ' · <b>E</b> descendre maintenant');
    if (A.edgeAct() && RIDE.t > .5) { // descente immédiate : au prochain trottoir
      RIDE.to = null; leave(b.x + Math.cos(b.h) * 3, b.z - Math.sin(b.h) * 3);
    }
    if (RIDE.t > 240) arrive();
  }
}
function arrive() {
  const to = RIDE.to; if (!to) return;
  A.toast('Terminus de ton trajet : ' + to.name); leave(to.x, to.z);
}
function leave(x, z) {
  Object.assign(RIDE, { on: false, kind: null, bus: null, to: null });
  A.onRide(false); A.teleport(x, z); save(A.pl);
}

// métro : plan de ligne animé (le métro le plus pentu du monde, 12 % de pente moyenne)
let M2UI = null, metroAudio = null;
function injectUI() {
  const st = document.createElement('style');
  st.textContent = `#m2ride{position:absolute;inset:0;z-index:28;display:none;align-items:center;justify-content:center;background:radial-gradient(ellipse at center,#14181d 0%,#050607 75%);color:#e8e4dc;font-family:inherit;flex-direction:column;gap:18px;touch-action:none}
#m2ride.on{display:flex}#m2ride h3{margin:0;font-size:clamp(16px,3.2vw,26px);letter-spacing:.12em}#m2ride .sub{color:#9aa0a6;font-size:clamp(11px,2vw,14px)}
#m2line{position:relative;width:min(88vw,760px);height:90px}#m2line .bar{position:absolute;left:0;right:0;top:40px;height:8px;border-radius:4px;background:#d1121b}
#m2line .st{position:absolute;top:30px;width:28px;height:28px;margin-left:-14px;border-radius:50%;background:#fff;border:5px solid #d1121b;box-sizing:border-box}
#m2line .st span{position:absolute;top:34px;left:50%;transform:translateX(-50%) rotate(28deg);transform-origin:left top;white-space:nowrap;font-size:clamp(9px,1.6vw,12px);color:#cfd3d8}
#m2line .tr{position:absolute;top:28px;width:34px;height:32px;margin-left:-17px;border-radius:7px;background:#f4f4f2;box-shadow:0 0 18px #ffb020;transition:left .1s linear}
#m2ride .lights{position:absolute;inset:auto 0 18% 0;height:4px;background:repeating-linear-gradient(90deg,#ffcf7a 0 18px,transparent 18px 140px);opacity:.5;animation:m2l .35s linear infinite}
@keyframes m2l{from{background-position:0 0}to{background-position:-140px 0}}#m2ride button{margin-top:8px}`;
  document.head.appendChild(st);
  M2UI = document.createElement('div'); M2UI.id = 'm2ride';
  M2UI.innerHTML = '<h3>M2 · MÉTRO LOZANGELIN</h3><div class="sub" id="m2next"></div><div id="m2line"><div class="bar"></div></div><div class="lights"></div><div class="sub">Le métro le plus pentu du monde · 12 % de pente moyenne</div><button class="btn" id="m2skip" type="button">Arriver</button>';
  document.body.appendChild(M2UI);
  const line = M2UI.querySelector('#m2line'), N = M2_STATIONS.length;
  M2_STATIONS.forEach((s, i) => { const d = document.createElement('div'); d.className = 'st'; d.style.left = (i / (N - 1) * 100) + '%'; d.innerHTML = '<span>' + s.name + '</span>'; line.appendChild(d); });
  const tr = document.createElement('div'); tr.className = 'tr'; tr.id = 'm2tr'; line.appendChild(tr);
  M2UI.querySelector('#m2skip').onclick = e => { e.stopPropagation(); RIDE.t = 1e9; };
}
function metroMenu(s) {
  const i = TRANSIT.stations.indexOf(s);
  say([{ who: 'Métro M2 · ' + s.name, col: '#d1121b', txt: 'Direction ' + (i === 0 ? 'Riponne' : i === TRANSIT.stations.length - 1 ? 'Ouchy' : 'Ouchy ou Riponne') + '. Billet ' + fare(M2_FARE) + '. Quelle station ?',
    choices: [...TRANSIT.stations.filter(x => x !== s).map(x => ({ txt: x.name, fn: () => metro(s, x) })), { txt: 'Je remonte' }] }]);
}
function metro(from, to) {
  if (!pay(M2_FARE, 'Billet M2')) return;
  const i0 = TRANSIT.stations.indexOf(from), i1 = TRANSIT.stations.indexOf(to), N = TRANSIT.stations.length, dur = 1.8 + Math.abs(i1 - i0) * 1.5;
  Object.assign(RIDE, { on: true, kind: 'metro', t: 0, to, x: A.pl.x, y: A.pl.y, z: A.pl.z, h: 0 });
  A.onRide(true); M2UI.classList.add('on');
  try { const ac = new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 55; f.type = 'lowpass'; f.frequency.value = 220; g.gain.value = .05; o.connect(f).connect(g).connect(ac.destination); o.start(); metroAudio = { ac, o, f }; } catch (e) {}
  const tr = M2UI.querySelector('#m2tr'), nx = M2UI.querySelector('#m2next'), t0 = performance.now();
  const step = () => {
    if (!RIDE.on || RIDE.kind !== 'metro') return;
    RIDE.t = Math.max(RIDE.t, (performance.now() - t0) / 1000); const k = clamp(RIDE.t / dur, 0, 1), e = k * k * (3 - 2 * k), pos = i0 + (i1 - i0) * e;
    tr.style.left = (pos / (N - 1) * 100) + '%'; nx.textContent = k < 1 ? 'Prochain arrêt : ' + TRANSIT.stations[Math.round(clamp(pos + Math.sign(i1 - i0) * .5, 0, N - 1))].name : 'Arrivée : ' + to.name;
    if (metroAudio) metroAudio.o.frequency.value = 45 + Math.sin(k * Math.PI) * 40;
    if (k >= 1) { setTimeout(() => { M2UI.classList.remove('on'); if (metroAudio) { try { metroAudio.o.stop(); metroAudio.ac.close(); } catch (er) {} metroAudio = null; }
      ENV.hour = (ENV.hour + Math.abs(i1 - i0) * .03) % 24; Object.assign(RIDE, { on: false, kind: null }); A.onRide(false); A.teleport(to.x + Math.sin(to.face) * 3, to.z + Math.cos(to.face) * 3); A.toast('Station ' + to.name); }, 500); return; }
    setTimeout(step, 50);
  };
  step();
}
export function nearestStop(x, z) { let b = null, bd = Infinity; for (const s of TRANSIT.stops) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b; }
