// Itinéraire GPS : graphe fin construit sur tous les sommets des vraies routes (swissTLM3D),
// recherche A* (en voiture : routes carrossables seulement, à pied : tout le réseau),
// tracé sur la mini-carte, la grande carte et au sol devant la voiture.
import { THREE, scene } from './core.js';
import { W, groundAt, terrainH, solidAt } from './world.js';

const N = [], C = 3; // nœuds { x, z, car, adj: [[j, len, car]] }
let grid = null;
function key(x, z) { return Math.floor(x / C) + ',' + Math.floor(z / C); }
function nodeAt(x, z, car) {
  const gx = Math.floor(x / C), gz = Math.floor(z / C);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const L = grid.get((gx + dx) + ',' + (gz + dz)); if (!L) continue;
    for (const i of L) if (Math.hypot(N[i].x - x, N[i].z - z) < 2.6) { N[i].car = N[i].car || car; return i; }
  }
  const i = N.length; N.push({ x, z, car, adj: [] }); const k = key(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); return i;
}
function link(a, b, car) { if (a === b) return; const l = Math.hypot(N[a].x - N[b].x, N[a].z - N[b].z); if (N[a].adj.some(e => e[0] === b)) return; N[a].adj.push([b, l, car]); N[b].adj.push([a, l, car]); }
// v38 : seulement des routes praticables (dans la zone jouable, hors bâtiments, reliées au réseau principal)
let MAIN = { car: null, walk: null };
const LIM = () => W.play + 34;
const inPlay = (x, z) => Math.abs(x) <= LIM() && Math.abs(z) <= LIM();
function onBridge(x, z) { for (const b of W.bridges || []) for (const [p0, q] of b.segs) { const ex = q[0] - p0[0], ez = q[1] - p0[1], l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - p0[0]) * ex + (z - p0[1]) * ez) / l2)); if (Math.hypot(x - p0[0] - ex * t, z - p0[1] - ez * t) < 9) return true; } return false; }
const blocked = (x, z) => !inPlay(x, z) || (solidAt(x, z, terrainH(x, z) + 1) && !onBridge(x, z));
function edgeOk(a, b) { const A = N[a], B = N[b], l = Math.hypot(B.x - A.x, B.z - A.z), n = Math.max(1, Math.ceil(l / 2.5)); for (let k = 0; k <= n; k++) if (blocked(A.x + (B.x - A.x) * k / n, A.z + (B.z - A.z) * k / n)) return false; return true; }
function comps(car) {
  const comp = new Int32Array(N.length).fill(-1); let id = 0;
  for (let i = 0; i < N.length; i++) { if (comp[i] >= 0 || N[i].bad || (car && !N[i].car) || !N[i].adj.length) continue;
    const st = [i]; comp[i] = id; while (st.length) { const k = st.pop(); for (const [j, , c] of N[k].adj) if (comp[j] < 0 && (!car || c)) { comp[j] = id; st.push(j); } } id++; }
  return comp;
}
// cible : seulement un nœud du même morceau de réseau que le départ (sinon le trajet sortirait de la carte)
function near(x, z, r, carOnly, sameAs = -1) {
  let best = -1, bd = r * r; const M = carOnly ? MAIN.car : MAIN.walk, want = sameAs >= 0 ? M[sameAs] : -1;
  const gx = Math.floor(x / C), gz = Math.floor(z / C), R = Math.ceil(r / C);
  for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
    const L = grid.get((gx + dx) + ',' + (gz + dz)); if (!L) continue;
    for (const i of L) { if (carOnly && !N[i].car) continue; if (M && (M[i] < 0 || (want >= 0 && M[i] !== want))) continue; const d = (N[i].x - x) ** 2 + (N[i].z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  }
  return best;
}
function closestIn(x, z, car, sameAs) { const M = car ? MAIN.car : MAIN.walk, want = M[sameAs]; let best = -1, bd = Infinity; for (let i = 0; i < N.length; i++) { if (M[i] !== want) continue; const d = (N[i].x - x) ** 2 + (N[i].z - z) ** 2; if (d < bd) { bd = d; best = i; } } return best; }
export function buildRouteGraph() {
  grid = new Map(); N.length = 0;
  for (const r of W.roads) {
    let prev = -1;
    // sommets + points intermédiaires tous les 12 m (pour raccrocher les jonctions en T)
    for (let k = 0; k < r.p.length; k++) {
      const [x, z] = r.p[k];
      if (k) { const [ax, az] = r.p[k - 1], l = Math.hypot(x - ax, z - az), n = Math.floor(l / 12);
        for (let s = 1; s <= n; s++) { const t = s / (n + 1), i = nodeAt(ax + (x - ax) * t, az + (z - az) * t, r.car); link(prev, i, r.car); prev = i; } }
      const i = nodeAt(x, z, r.car); if (prev >= 0) link(prev, i, r.car); prev = i;
    }
  }
  // bouts de route isolés : raccord au nœud le plus proche (jusqu'à 7 m)
  for (let i = 0; i < N.length; i++) if (N[i].adj.length === 1) {
    const n = N[i], gx = Math.floor(n.x / C), gz = Math.floor(n.z / C); let best = -1, bd = 49;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { const L = grid.get((gx + dx) + ',' + (gz + dz)); if (!L) continue;
      for (const j of L) { if (j === i || j === n.adj[0][0] || N[n.adj[0][0]].adj.some(e => e[0] === j)) continue; const d = (N[j].x - n.x) ** 2 + (N[j].z - n.z) ** 2; if (d < bd) { bd = d; best = j; } } }
    if (best >= 0) link(i, best, n.car && N[best].car);
  }
  // nettoyage : nœuds hors carte ou dans un bâtiment, tronçons qui traversent un mur
  for (const n of N) n.bad = blocked(n.x, n.z);
  for (let i = 0; i < N.length; i++) { const n = N[i]; n.adj = n.bad ? [] : n.adj.filter(([j]) => !N[j].bad && (j < i ? N[j].adj.some(e => e[0] === i) : edgeOk(i, j))); }
  for (let i = 0; i < N.length; i++) N[i].adj = N[i].adj.filter(([j]) => N[j].adj.some(e => e[0] === i));
  MAIN = { car: comps(true), walk: comps(false) };
  return N.length;
}

// A* avec tas binaire
function astar(s, t, car) {
  const g = new Float64Array(N.length).fill(Infinity), from = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length);
  const H = [], push = (i, f) => { H.push([f, i]); let k = H.length - 1; while (k) { const p = (k - 1) >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } };
  const pop = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < H.length && H[a][0] < H[m][0]) m = a; if (b < H.length && H[b][0] < H[m][0]) m = b; if (m === k) break; [H[m], H[k]] = [H[k], H[m]]; k = m; } } return top; };
  const T = N[t]; g[s] = 0; push(s, 0);
  while (H.length) {
    const [, i] = pop(); if (done[i]) continue; done[i] = 1; if (i === t) break;
    for (const [j, l, c] of N[i].adj) {
      if (car && !c) continue;
      const v = g[i] + l; if (v < g[j]) { g[j] = v; from[j] = i; push(j, v + Math.hypot(N[j].x - T.x, N[j].z - T.z)); }
    }
  }
  if (!isFinite(g[t])) return null;
  const P = []; for (let i = t; i >= 0; i = from[i]) P.push([N[i].x, N[i].z]); P.reverse();
  return { pts: P, len: g[t] };
}

export const ROUTE = { pts: null, len: 0, car: false, tx: null, tz: null };
let t0 = 0, ribbon = null;
function chevrons() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = 'rgba(255,201,74,.28)'; x.fillRect(0, 0, 64, 128);
  x.strokeStyle = '#ffd36a'; x.lineWidth = 14; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(10, 84); x.lineTo(32, 44); x.lineTo(54, 84); x.stroke(); // pointe vers le haut du canevas = sens du trajet (flipY)
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const rMat = new THREE.MeshBasicMaterial({ map: chevrons(), transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
// à appeler chaque image : recalcule au plus toutes les 0,8 s
export function routeTick(dt, pl, target) {
  if (!grid) return;
  if (pl.y > 300) target = null; // scènes de la Riviera, gare, bateau : pas de GPS de Lausanne
  if (!target) { if (ROUTE.pts) { ROUTE.pts = null; setRibbon(null); } return; }
  t0 -= dt; const car = !!pl.car;
  const moved = ROUTE.tx !== target.x || ROUTE.tz !== target.z || ROUTE.car !== car;
  if (rMat.map) rMat.map.offset.y -= dt * (car ? 1.4 : .6);
  if (t0 > 0 && !moved) { trimFront(pl); return; }
  t0 = .8; ROUTE.tx = target.x; ROUTE.tz = target.z; ROUTE.car = car;
  const d = Math.hypot(target.x - pl.x, target.z - pl.z);
  if (d < 12) { ROUTE.pts = null; setRibbon(null); return; }
  const s = near(pl.x, pl.z, 40, car), t = s >= 0 ? near(target.x, target.z, 90, car, s) : -1;
  let r = s >= 0 && t >= 0 ? astar(s, t, car) : null;
  let driveN = r ? r.pts.length : 0;
  // en voiture, si la cible n'est pas sur le même réseau carrossable : on roule jusqu'au point le plus proche, puis on finit à pied
  if (!r && car && s >= 0) { const m = closestIn(target.x, target.z, true, s), rc = m >= 0 ? astar(s, m, true) : null;
    if (rc) { const w0 = near(N[m].x, N[m].z, 12, false), w1 = w0 >= 0 ? near(target.x, target.z, 90, false, w0) : -1, rw = w1 >= 0 ? astar(w0, w1, false) : null;
      driveN = rc.pts.length; r = { pts: rc.pts.concat(rw ? rw.pts : []), len: rc.len + (rw ? rw.len : 0) }; } }
  if (!r) { const s2 = near(pl.x, pl.z, 40, false), t2 = s2 >= 0 ? near(target.x, target.z, 90, false, s2) : -1; r = s2 >= 0 && t2 >= 0 ? astar(s2, t2, false) : null; driveN = 0; }
  if (!r) { ROUTE.pts = null; setRibbon(null); return; }
  r.pts.unshift([pl.x, pl.z]); r.pts.push([target.x, target.z]);
  ROUTE.pts = r.pts; ROUTE.len = r.len; setRibbon(car && driveN ? r.pts.slice(0, driveN + 1) : null);
}
export const ROUTE_DBG = { N, get MAIN() { return MAIN; }, near, astar, blocked, closestIn };
export function routeNow() { t0 = 0; ROUTE.tx = null; }
function trimFront(pl) { const P = ROUTE.pts; if (P && P.length > 2) P[0] = [pl.x, pl.z]; }
// ruban lumineux au sol (voiture seulement), sur les 260 premiers mètres
function setRibbon(P) {
  if (ribbon) { scene.remove(ribbon); ribbon.geometry.dispose(); ribbon = null; }
  if (!P) return;
  const pos = [], idx = [], uv = []; let acc = 0, prevY = null, run = 0;
  const pts = []; for (let i = 0; i < P.length && acc < 260; i++) { if (i) acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); pts.push(P[i]); }
  // rééchantillonnage tous les 2 m pour suivre le relief
  const S = []; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 2)); for (let k = i === 1 ? 0 : 1; k <= n; k++) S.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); }
  if (S.length < 2) return;
  const w = .6;
  for (let i = 0; i < S.length; i++) {
    const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w;
    let y = groundAt(S[i][0], S[i][1], (prevY ?? 600) + 3); if (prevY !== null && Math.abs(y - prevY) > 3) y = groundAt(S[i][0], S[i][1], prevY + 1.5); prevY = y;
    if (i) run += Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]);
    pos.push(S[i][0] + nx, y + .12, S[i][1] + nz, S[i][0] - nx, y + .12, S[i][1] - nz); uv.push(0, run / 2.6, 1, run / 2.6);
    if (i) { const o = (i - 1) * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  ribbon = new THREE.Mesh(g, rMat); ribbon.renderOrder = 2; ribbon.frustumCulled = false; scene.add(ribbon);
}
// tracé 2D (mini-carte et grande carte) : P(x, z) → [u, v]
export function drawRoute(c, P, width) {
  const R = ROUTE.pts; if (!R) return;
  c.save(); c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = 'rgba(20,12,0,.75)'; c.lineWidth = width + 3; c.beginPath(); R.forEach((p, i) => { const [u, v] = P(p[0], p[1]); i ? c.lineTo(u, v) : c.moveTo(u, v); }); c.stroke();
  c.strokeStyle = '#ffc94a'; c.lineWidth = width; c.stroke(); c.restore();
}
