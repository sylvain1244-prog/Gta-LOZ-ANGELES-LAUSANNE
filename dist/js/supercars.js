// v55 : hypercars, Mustang large, motos sportives et side-car d'après les références de Toledo.
// Tout est modelé ici, sans fichier externe : carrosserie lissée (sections superposées), vitrages,
// optiques et prises d'air projetés sur la caisse, jantes dessinées, ailerons. Noms d'emprunt, aucun logo.
import { THREE, scene, clamp, lerp } from './core.js';
import { MAT, carPaint, refl, ENVTEX } from './materials.js';
import { MODELS, CARS, spawnCar, placeCar } from './vehicle.js';
import { DEALERS } from './city.js';
import { groundAt } from './world.js';
import { TRAFFIC_KINDS } from './npc.js';

// ================================================================ outils
function curve(pts) { // Hermite monotone sur [[t, v], ...]
  if (typeof pts === 'number') return () => pts;
  const n = pts.length, T = pts.map(p => p[0]), V = pts.map(p => p[1]);
  if (n === 1) return () => V[0];
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((V[i + 1] - V[i]) / (T[i + 1] - T[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; } }
  return t => {
    if (t <= T[0]) return V[0]; if (t >= T[n - 1]) return V[n - 1];
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], s = (t - T[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * V[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * V[i + 1] + (s3 - s2) * h * m[i + 1];
  };
}
const cr = (p0, p1, p2, p3, s) => { const s2 = s * s, s3 = s2 * s; return .5 * (2 * p1 + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s2 + (-p0 + 3 * p1 - 3 * p2 + p3) * s3); };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// géométrie : fusion simple (position, normal, uv)
function merge(list) {
  list = list.filter(Boolean); if (!list.length) return null;
  let nv = 0, ni = 0; for (const g of list) { const gi = g.index ? g : g; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of list) {
    const p = g.attributes.position, n = g.attributes.normal || (g.computeVertexNormals(), g.attributes.normal), u = g.attributes.uv;
    P.set(p.array, ov * 3); N.set(n.array, ov * 3); if (u) U.set(u.array, ov * 2);
    if (g.index) { const a = g.index.array; for (let k = 0; k < a.length; k++) I[oi + k] = a[k] + ov; oi += a.length; }
    else { for (let k = 0; k < p.count; k++) I[oi + k] = k + ov; oi += p.count; }
    ov += p.count;
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  o.setIndex(new THREE.BufferAttribute(I, 1)); o.computeBoundingSphere(); return o;
}
// place une géométrie (copie) avec position / rotation / échelle
function xf(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  const o = (g.index ? g : g).clone(); o.applyMatrix4(m); if (!o.attributes.uv) o.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count * 2), 2)); return o;
}
function mirrorX(g) { // copie miroir gauche/droite, ordre des faces inversé
  const o = g.clone(), p = o.attributes.position, n = o.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); if (n) n.setX(i, -n.getX(i)); }
  if (o.index) { const a = o.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
  return o;
}

// ================================================================ textures procédurales (partagées)
function ctex(w, h, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let SM = null; // matériaux partagés
function shared() {
  if (SM) return SM;
  const carbonT = ctex(128, 128, (x, w, h) => { // sergé 2x2
    x.fillStyle = '#121416'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const on = ((i + j) >> 1) % 2 === 0; const g = x.createLinearGradient(i * 8, j * 8, i * 8 + 8, j * 8 + 8); g.addColorStop(0, on ? '#2a2e33' : '#16181b'); g.addColorStop(1, on ? '#1a1d20' : '#24282c'); x.fillStyle = g; x.fillRect(i * 8 + .5, j * 8 + .5, 7, 7); }
  }, 6);
  const meshT = ctex(64, 64, (x, w, h) => { x.fillStyle = '#050506'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a3d42'; x.lineWidth = 3; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const cx = i * 16 + (j % 2) * 8, cy = j * 14; x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; x.lineTo(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7); } x.closePath(); x.stroke(); } }, 10);
  const lampT = ctex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 34); g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#c9d4de'); g.addColorStop(1, '#5d6670'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, 1);
  SM = {
    carbon: refl(new THREE.MeshPhysicalMaterial({ map: carbonT, color: 0xffffff, roughness: .35, metalness: .3, clearcoat: 1, clearcoatRoughness: .1 }), .7),
    black: new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: .55, metalness: .2 }),
    gloss: refl(new THREE.MeshPhysicalMaterial({ color: 0x08090a, roughness: .2, metalness: .3, clearcoat: 1, clearcoatRoughness: .05 }), .8),
    grille: new THREE.MeshStandardMaterial({ map: meshT, color: 0xffffff, roughness: .6, metalness: .4 }),
    lens: refl(new THREE.MeshPhysicalMaterial({ color: 0x3a434c, roughness: .05, metalness: .6, clearcoat: 1 }), 1.1),
    lamp: refl(new THREE.MeshStandardMaterial({ map: lampT, color: 0xffffff, roughness: .15, metalness: .8 }), 1),
    drl: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: 1.6, roughness: .3 }),
    redLens: refl(new THREE.MeshPhysicalMaterial({ color: 0x5a0a0c, roughness: .1, metalness: .3, clearcoat: 1 }), .8),
    amber: new THREE.MeshStandardMaterial({ color: 0xc86a10, emissive: 0x803000, emissiveIntensity: .4, roughness: .3 }),
    chrome: MAT.chrome, glass: MAT.glass, rubber: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .92 }),
    tread: new THREE.MeshStandardMaterial({ color: 0x0e0e0e, roughness: 1 }),
    disc: new THREE.MeshStandardMaterial({ color: 0x6d7074, roughness: .45, metalness: .9 }),
    steel: refl(new THREE.MeshStandardMaterial({ color: 0xa7abb0, roughness: .3, metalness: 1 }), .8),
    alu: refl(new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: .22, metalness: 1 }), .9),
    leather: new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: .7 }),
    engine: new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: .5, metalness: .8 }),
  };
  for (const k of ['black', 'grille', 'redLens', 'lens', 'lamp', 'drl', 'amber', 'carbon', 'gloss']) { SM[k].polygonOffset = true; SM[k].polygonOffsetFactor = -2; SM[k].polygonOffsetUnits = -2; }
  return SM;
}
const solid = new Map(); // matériaux de couleur unie (jantes, étriers, 2e teinte)
function colMat(hex, kind = 'metal') {
  const k = hex + kind; if (solid.has(k)) return solid.get(k);
  const m = kind === 'paint' ? carPaint(hex) : kind === 'matte' ? new THREE.MeshStandardMaterial({ color: hex, roughness: .6, metalness: .3 })
    : refl(new THREE.MeshStandardMaterial({ color: hex, roughness: .28, metalness: .95 }), .9);
  if (kind === 'paint') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; }
  solid.set(k, m); return m;
}

// ================================================================ carrosserie : sections lissées
const NS = 76, NR = 72; // stations le long de la caisse, points par tour
const SEG = 4; // échantillons par segment de contour (9 segments par demi-section)
function makeBody(sp) {
  const L = sp.L, z0 = -L / 2, P = {};
  const zt = a => Array.isArray(a) && sp.Pz ? a.map(([z, v]) => [(z + L / 2) / L, v]) : a; // clés en z (m) si Pz
  for (const k of ['yb', 'hw', 'ysh', 'yt', 'fe', 'cab', 'cw']) P[k] = curve(zt(sp.P[k] ?? (k === 'fe' || k === 'cab' ? 0 : k === 'cw' ? .62 : 0)));
  const rf = sp.rf ?? .22, rr = sp.rr ?? .2, rvF = sp.rvF ?? .75, rvR = sp.rvR ?? .7;
  const ctrl = t => {
    const yb = P.yb(t), hw = P.hw(t), ysh = P.ysh(t), yt = P.yt(t), fe = P.fe(t), cab = Math.max(0, P.cab(t)), cw = P.cw(t), k = clamp(cab / .2, 0, 1), top = yt + fe;
    return [[0, yb], [hw * .8, yb], [hw * .975, lerp(yb, ysh, .5)], [hw, ysh], [hw * .975, lerp(ysh, top, .7)], [hw * .87, top],
      [hw * lerp(.67, .72, k), yt + fe * .35 + cab * .02], [hw * lerp(.46, cw, k), yt + fe * .12 * (1 - k) + cab * .5], [hw * lerp(.23, cw * .74, k), yt + cab * .93], [0, yt + cab]];
  };
  const S = (t, v) => { // point de surface ; v de 0 (dessous, droite) à 9 (dessus) puis 18 (dessous, gauche)
    const side = v > 9 ? -1 : 1, vv = v > 9 ? 18 - v : v, C = ctrl(t);
    const g = k => k < 0 ? [-C[-k][0], C[-k][1]] : k > 9 ? [-C[18 - k][0], C[18 - k][1]] : C[k];
    const i = Math.min(8, Math.floor(vv)), s = vv - i, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    let x = cr(a[0], b[0], c[0], d[0], s), y = cr(a[1], b[1], c[1], d[1], s);
    const df = L * (1 - t), dr = L * t; let r = 1, rv = 1;
    if (df < rf) { r = Math.sqrt(Math.max(0, 1 - (1 - df / rf) ** 2)); rv = rvF; } else if (dr < rr) { r = Math.sqrt(Math.max(0, 1 - (1 - dr / rr) ** 2)); rv = rvR; }
    if (r < 1) { const cy = (C[0][1] + C[9][1]) * .5 * .9 + C[3][1] * .1; x *= r; y = cy + (y - cy) * lerp(1, r, rv); }
    return [x * side, y, z0 + t * L];
  };
  const tAt = i => { const s = i / (NS - 1); return .55 * (1 - Math.cos(Math.PI * s)) / 2 + .45 * s; };
  const pos = new Float32Array(NS * NR * 3), uv = new Float32Array(NS * NR * 2);
  for (let i = 0; i < NS; i++) { const t = tAt(i); for (let j = 0; j < NR; j++) { const p = S(t, j / NR * 18); pos.set(p, (i * NR + j) * 3); uv[(i * NR + j) * 2] = p[2] * .5; uv[(i * NR + j) * 2 + 1] = p[1] * .5; } }
  // passages de roues : l'intérieur est plaqué sur un cylindre (puits), bord net sur le cercle
  const A = sp.axles, Ra = sp.wr + (sp.arch ?? .05), xin = sp.W / 2 - sp.tw - .1, cut = new Uint8Array(NS * NR);
  for (let k = 0, vi = 0; k < pos.length; k += 3, vi++) {
    const x = pos[k], y = pos[k + 1], z = pos[k + 2], jj = vi % NR, vv = jj <= NR / 2 ? jj * 18 / NR : 18 - jj * 18 / NR; if (Math.abs(x) < xin - .01 || vv > 4.7) continue;
    for (const za of A) {
      const dz = z - za, dy = y - sp.wr, d = Math.hypot(dz, dy) || 1e-6;
      if (d < Ra) { pos[k] = Math.sign(x) * xin; pos[k + 2] = za + dz / d * Ra; pos[k + 1] = sp.wr + dy / d * Ra; cut[vi] = 2; }
      else if (d < Ra + .08 && dy > -sp.wr * .8) { pos[k + 2] = za + dz / d * Ra; pos[k + 1] = sp.wr + dy / d * Ra; cut[vi] = 1; }
    }
  }
  const idx = [], wall = [];
  for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NR; j++) { const a = i * NR + j, b = i * NR + (j + 1) % NR, c = a + NR, d = b + NR;
    for (const T of [[a, b, c], [b, d, c]]) { const w = cut[T[0]] && cut[T[1]] && cut[T[2]] && (cut[T[0]] === 2 || cut[T[1]] === 2 || cut[T[2]] === 2); (w ? wall : idx).push(...T); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(pos.slice(), 3)); wg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); wg.setIndex(wall); wg.computeVertexNormals();
  return { g, S, ctrl, P, Ra, xin, wall: wg };
}
// zone (t, v) de la surface lissée : quadrilatère, décalé vers l'extérieur
function uvPatch(S, q, off = .006, nt = 14, nv = 10) {
  const [A, B, C, D] = q; // A-B bas, D-C haut (t, v)
  const pos = [], nor = [], uv = [], idx = [];
  const N = (t, v) => { const e = 1e-3, p = S(t, v), pt = S(Math.min(1, t + e), v), pm = S(Math.max(0, t - e), v), pv = S(t, v + e), pw = S(t, v - e);
    const a = new THREE.Vector3(pt[0] - pm[0], pt[1] - pm[1], pt[2] - pm[2]), b = new THREE.Vector3(pv[0] - pw[0], pv[1] - pw[1], pv[2] - pw[2]); return [p, b.cross(a).normalize()]; };
  for (let i = 0; i <= nt; i++) for (let j = 0; j <= nv; j++) {
    const a = i / nt, b = j / nv, t = lerp(lerp(A[0], B[0], a), lerp(D[0], C[0], a), b), v = lerp(lerp(A[1], B[1], a), lerp(D[1], C[1], a), b);
    const [p, n] = N(t, v); pos.push(p[0] + n.x * off, p[1] + n.y * off, p[2] + n.z * off); nor.push(n.x, n.y, n.z); uv.push(p[2] * 2, p[1] * 2);
  }
  for (let i = 0; i < nt; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // faces dans le sens de la normale (toujours sortante)
  { const P = g.attributes.position, Nn = g.attributes.normal, I = g.index.array; let sgn = 0;
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2];
      const ux = P.getX(b) - P.getX(a), uy = P.getY(b) - P.getY(a), uz = P.getZ(b) - P.getZ(a), vx = P.getX(c) - P.getX(a), vy = P.getY(c) - P.getY(a), vz = P.getZ(c) - P.getZ(a);
      sgn += (uy * vz - uz * vy) * Nn.getX(a) + (uz * vx - ux * vz) * Nn.getY(a) + (ux * vy - uy * vx) * Nn.getZ(a); }
    if (sgn < 0) for (let t = 0; t < I.length; t += 3) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; } }
  return g;
}

// ---------------------------------------------------------------- projection de motifs sur la caisse (phares, prises d'air...)
const BASES = {
  S: { d: [-1, 0, 0], r: [0, 0, 1], u: [0, 1, 0] }, // côté droit : a = z, b = y
  F: { d: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0] }, // face avant : a = x, b = y
  B: { d: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] }, // arrière : a = x, b = y
  T: { d: [0, -1, 0], r: [1, 0, 0], u: [0, 0, 1] }, // dessus : a = x, b = z
};
function basis(p, pitch = 0) {
  const B = BASES[p], d = new THREE.Vector3(...B.d), r = new THREE.Vector3(...B.r), u = new THREE.Vector3(...B.u);
  if (pitch) { const q = new THREE.Quaternion().setFromAxisAngle(r, p === 'B' ? pitch : -pitch); d.applyQuaternion(q); u.applyQuaternion(q); }
  return { d, r, u };
}
function projector(geo, bs) {
  const p = geo.attributes.position, n = geo.attributes.normal, I = geo.index.array, nt = I.length / 3;
  const A = new Float32Array(p.count), Bv = new Float32Array(p.count), D = new Float32Array(p.count);
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); A[i] = x * bs.r.x + y * bs.r.y + z * bs.r.z; Bv[i] = x * bs.u.x + y * bs.u.y + z * bs.u.z; D[i] = x * bs.d.x + y * bs.d.y + z * bs.d.z; a0 = Math.min(a0, A[i]); a1 = Math.max(a1, A[i]); b0 = Math.min(b0, Bv[i]); b1 = Math.max(b1, Bv[i]); }
  const G = 48, ca = (a1 - a0) / G + 1e-6, cb = (b1 - b0) / G + 1e-6, bins = Array.from({ length: G * G }, () => []);
  for (let t = 0; t < nt; t++) { const i = I[t * 3], j = I[t * 3 + 1], k = I[t * 3 + 2];
    const ia = Math.floor((Math.min(A[i], A[j], A[k]) - a0) / ca), ib = Math.floor((Math.max(A[i], A[j], A[k]) - a0) / ca), ja = Math.floor((Math.min(Bv[i], Bv[j], Bv[k]) - b0) / cb), jb = Math.floor((Math.max(Bv[i], Bv[j], Bv[k]) - b0) / cb);
    for (let x = Math.max(0, ia); x <= Math.min(G - 1, ib); x++) for (let y = Math.max(0, ja); y <= Math.min(G - 1, jb); y++) bins[y * G + x].push(t); }
  return (a, b) => { // premier impact du rayon (a, b) : position et normale lissée
    const bx = Math.floor((a - a0) / ca), by = Math.floor((b - b0) / cb); if (bx < 0 || by < 0 || bx >= G || by >= G) return null;
    let best = null, bd = 1e9;
    for (const t of bins[by * G + bx]) { const i = I[t * 3], j = I[t * 3 + 1], k = I[t * 3 + 2];
      const x1 = A[j] - A[i], y1 = Bv[j] - Bv[i], x2 = A[k] - A[i], y2 = Bv[k] - Bv[i], den = x1 * y2 - x2 * y1; if (Math.abs(den) < 1e-12) continue;
      const px = a - A[i], py = b - Bv[i], u = (px * y2 - x2 * py) / den, v = (x1 * py - px * y1) / den; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const dd = D[i] + u * (D[j] - D[i]) + v * (D[k] - D[i]); if (dd < bd) { bd = dd; best = [i, j, k, u, v]; } }
    if (!best) return null;
    const [i, j, k, u, v] = best, w = 1 - u - v, P = new THREE.Vector3(), Nn = new THREE.Vector3();
    for (const [q, f] of [[i, w], [j, u], [k, v]]) { P.x += p.getX(q) * f; P.y += p.getY(q) * f; P.z += p.getZ(q) * f; Nn.x += n.getX(q) * f; Nn.y += n.getY(q) * f; Nn.z += n.getZ(q) * f; }
    return [P, Nn.normalize()];
  };
}
// contour (étoilé autour de son centre) -> maillage en anneaux projeté sur la caisse
function smoothPoly(pts, it = 2) { let p = pts; for (let k = 0; k < it; k++) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } p = o; } return p; }
function ellPoly(a, b, ra, rb, n = 2, rot = 0, k = 40) { const o = []; for (let i = 0; i < k; i++) { const t = i / k * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); const x = Math.sign(c) * Math.abs(c) ** (2 / n) * ra, y = Math.sign(s) * Math.abs(s) ** (2 / n) * rb; o.push([a + x * Math.cos(rot) - y * Math.sin(rot), b + x * Math.sin(rot) + y * Math.cos(rot)]); } return o; }
function decalGeo(proj, bs, poly, off = .004, rings = 4) {
  let ar = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar < 0) poly = poly.slice().reverse();
  const K = poly.length; let ca = 0, cb = 0; for (const p of poly) { ca += p[0]; cb += p[1]; } ca /= K; cb /= K;
  const pos = [], nor = [], uv = [], idx = [];
  const put = (a, b) => { const h = proj(a, b); if (!h) { pos.push(0, -50, 0); nor.push(0, 1, 0); uv.push(a, b); return false; } const [P, N] = h; pos.push(P.x + N.x * off, P.y + N.y * off, P.z + N.z * off); nor.push(N.x, N.y, N.z); uv.push(a * 3, b * 3); return true; };
  put(ca, cb);
  for (let r = 1; r <= rings; r++) { const f = r / rings; for (const p of poly) put(ca + (p[0] - ca) * f, cb + (p[1] - cb) * f); }
  for (let i = 0; i < K; i++) { const j = (i + 1) % K; idx.push(0, 1 + i, 1 + j); }
  for (let r = 1; r < rings; r++) for (let i = 0; i < K; i++) { const j = (i + 1) % K, a = 1 + (r - 1) * K + i, b = 1 + (r - 1) * K + j, c = 1 + r * K + i, d = 1 + r * K + j; idx.push(a, c, b, b, c, d); }
  // faces orientées vers l'observateur (contre la direction de projection)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const cr2 = new THREE.Vector3().crossVectors(bs.r, bs.u).dot(bs.d); if (cr2 > 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
  // triangles touchés par un rayon perdu : écartés
  const ok = []; const P = g.attributes.position, A = g.index.array; for (let i = 0; i < A.length; i += 3) if (P.getY(A[i]) > -40 && P.getY(A[i + 1]) > -40 && P.getY(A[i + 2]) > -40) ok.push(A[i], A[i + 1], A[i + 2]);
  g.setIndex(ok); return g;
}
// trait (ligne de porte, filet) projeté
function strokeGeo(proj, bs, pts, w = .012, off = .004) {
  const pos = [], nor = [], idx = [], uv = [];
  const dense = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .04)); for (let k = 0; k < n; k++) dense.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); } dense.push(pts[pts.length - 1]);
  for (let i = 0; i < dense.length; i++) { const a = dense[Math.max(0, i - 1)], b = dense[Math.min(dense.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
    for (const s of [-1, 1]) { const h = proj(dense[i][0] + nx * s, dense[i][1] + ny * s); if (!h) { pos.push(0, -50, 0); nor.push(0, 1, 0); } else { const [P, N] = h; pos.push(P.x + N.x * off, P.y + N.y * off, P.z + N.z * off); nor.push(N.x, N.y, N.z); } uv.push(0, 0); } }
  for (let i = 0; i < dense.length - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const cr2 = new THREE.Vector3().crossVectors(bs.r, bs.u).dot(bs.d); if (cr2 > 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const ok = []; for (let i = 0; i < idx.length; i += 3) if (pos[idx[i] * 3 + 1] > -40 && pos[idx[i + 1] * 3 + 1] > -40 && pos[idx[i + 2] * 3 + 1] > -40) ok.push(idx[i], idx[i + 1], idx[i + 2]);
  g.setIndex(ok); return g;
}

// ================================================================ roues et jantes
const WG = new Map();
function tyreGeo(r, w, kr = .12) {
  const k = `t${r}${w}${kr}`; if (WG.has(k)) return WG.get(k);
  const ri = r * .7, pts = [], n = 10; // profil : flanc bombé, bande de roulement plate
  pts.push(new THREE.Vector2(ri, -w / 2 * .92));
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI, y = Math.sin(a) * w / 2, x = r - (1 - Math.cos(a)) * w * kr; pts.push(new THREE.Vector2(i === 0 || i === n ? r - w * .14 : x, y)); }
  pts.push(new THREE.Vector2(ri, w / 2 * .92));
  const g = new THREE.LatheGeometry(pts, 36).rotateZ(Math.PI / 2); WG.set(k, g); return g;
}
// jante : disque ajouré (rayons / boucles / turbine / rayons fils)
function rimGeo(style, r, w) {
  const k = `r${style}${r}${w}`; if (WG.has(k)) return WG.get(k);
  const R = r * .74, sh = new THREE.Shape(); sh.absarc(0, 0, R, 0, Math.PI * 2, false);
  const [kind, n0, p1, p2] = style.split(':'), n = +n0 || 5;
  const hole = pts => { const h = new THREE.Path(); pts.forEach((p, i) => i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1])); h.closePath(); sh.holes.push(h); };
  const hub = R * .24, lip = R * .9;
  if (kind === 'spoke' || kind === 'twin' || kind === 'y') { // n rayons droits (twin : rayons doubles, y : rayons en Y)
    const sw = (+p1 || .22) * (kind === 'twin' ? .55 : 1), twist = +p2 || 0;
    const m = kind === 'twin' ? n * 2 : n;
    for (let i = 0; i < m; i++) {
      let a0 = i / m * Math.PI * 2, a1 = (i + 1) / m * Math.PI * 2; if (kind === 'twin' && i % 2 === 0) { a1 = a0 + (a1 - a0) * .35; }
      else if (kind === 'twin') { a0 = a0 - (a1 - a0) * .0; }
      const g0 = Math.asin(Math.min(.9, sw * R * .5 / lip)), gi = Math.asin(Math.min(.9, sw * R * .5 / (hub * 1.25)));
      const pts = []; const st = 8;
      for (let s = 0; s <= st; s++) { const a = lerp(a0 + g0, a1 - g0, s / st) + twist * .5; pts.push([Math.cos(a) * lip, Math.sin(a) * lip]); }
      for (let s = st; s >= 0; s--) { const a = lerp(a0 + gi, a1 - gi, s / st) - twist * .2; pts.push([Math.cos(a) * hub * 1.35, Math.sin(a) * hub * 1.35]); }
      if (kind === 'y') { // ajoute une branche : on coupe le trou en deux
        const am = (a0 + a1) / 2, cut = sw * R * .22;
        const A = pts.slice(0, st / 2 + 1), B2 = pts.slice(st / 2, st + 1);
        hole([...A.map(p => p), [Math.cos(am - .03) * R * .55, Math.sin(am - .03) * R * .55], ...pts.slice(st + 1 + st / 2)]);
        hole([...B2, ...pts.slice(st + 1, st + 2 + st / 2), [Math.cos(am + .03) * R * .55, Math.sin(am + .03) * R * .55]]);
        continue;
      }
      hole(pts);
    }
  } else if (kind === 'loop') { // boucles (jantes « fantôme » rondes)
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = R * .58, rr = R * (+p1 || .3); const h = new THREE.Path(); h.absarc(Math.cos(a) * c, Math.sin(a) * c, rr, 0, Math.PI * 2, true); sh.holes.push(h); }
  } else if (kind === 'turbine') { // pales courbes
    for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, pts = []; const st = 8;
      for (let s = 0; s <= st; s++) { const f = s / st, a = a0 + f * .35, rr = lerp(hub * 1.4, lip, f); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
      for (let s = st; s >= 0; s--) { const f = s / st, a = a0 + Math.PI * 2 / n * .55 + f * .35, rr = lerp(hub * 1.4, lip, f); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
      hole(pts); }
  } else if (kind === 'wire') { // roue à rayons fils (side-car)
    const h = new THREE.Path(); h.absarc(0, 0, lip, 0, Math.PI * 2, true); sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: w * .14, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelSegments: 2, curveSegments: 40 });
  g.rotateY(Math.PI / 2); g.translate(w * .2, 0, 0);
  const parts = [g];
  // jante extérieure (barillet) + moyeu
  parts.push(new THREE.CylinderGeometry(R * 1.02, R * 1.02, w * .9, 40, 1, true).rotateZ(Math.PI / 2).translate(-w * .05, 0, 0));
  parts.push(new THREE.CylinderGeometry(hub * .7, hub * .85, w * .12, 20).rotateZ(Math.PI / 2).translate(w * .36, 0, 0));
  if (kind === 'wire') for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; const sp = new THREE.CylinderGeometry(.004, .004, lip - hub, 4); sp.translate(0, hub + (lip - hub) / 2, 0); sp.rotateX(a); sp.translate((i % 2 ? .02 : -.02), 0, 0); parts.push(sp); }
  const out = merge(parts.map(p => { if (!p.attributes.uv) p.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count * 2), 2)); return p.index ? p : p; }));
  WG.set(k, out); return out;
}
function makeWheel(r, w, style, rimMat, calMat, side, opts = {}) {
  const sm = shared(), grp = new THREE.Group();
  const ty = new THREE.Mesh(tyreGeo(r, w, opts.kr ?? .12), sm.rubber); ty.castShadow = true; grp.add(ty);
  const rim = new THREE.Group(); grp.add(rim);
  const rm = new THREE.Mesh(rimGeo(style, r, w), rimMat); rim.add(rm);
  if (!opts.noDisc) { const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * .6, r * .6, .03, 24).rotateZ(Math.PI / 2), sm.disc); disc.position.x = w * .02; rim.add(disc); }
  if (calMat) { const cal = new THREE.Mesh(new THREE.BoxGeometry(.07, r * .34, r * .22), calMat); cal.position.set(w * .12, r * .42, -r * .18); cal.rotation.x = -.45; grp.add(cal); }
  else grp.add(new THREE.Object3D());
  if (side < 0) grp.scale.x = -1;
  return grp;
}

// ================================================================ pièces rapportées
function airfoil(chord, thick = .1) { // profil d'aile (2D, en y/z)
  const s = new THREE.Shape(); const n = 14;
  for (let i = 0; i <= n; i++) { const x = i / n, y = 5 * thick * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1015 * x ** 4); const P = [(.5 - x) * chord, y * chord]; i ? s.lineTo(...P) : s.moveTo(...P); }
  for (let i = n - 1; i >= 1; i--) { const x = i / n, y = 5 * thick * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1015 * x ** 4); s.lineTo((.5 - x) * chord, -y * chord * .45); }
  s.closePath(); return s;
}
// aile : envergure, corde, position, incidence, cambrure en boomerang (bend), dérives
function wingGeo({ span, chord, y, z, ang = .12, bend = 0, sweep = 0, thick = .12, plates = true, plateH = .16 }) {
  const n = 12, sh = airfoil(chord, thick), parts = [];
  for (let i = 0; i < n; i++) { // tronçons pour suivre la courbe (boomerang)
    const x0 = -span / 2 + i / n * span, x1 = x0 + span / n, xm = (x0 + x1) / 2, f = Math.abs(xm) / (span / 2);
    const g = new THREE.ExtrudeGeometry(sh, { depth: span / n + .002, bevelEnabled: false });
    g.rotateY(Math.PI / 2); g.rotateX(ang); g.translate(x0, y + bend * f * f, z - sweep * f);
    parts.push(g);
  }
  if (plates) for (const s of [-1, 1]) { const p = new THREE.BoxGeometry(.012, plateH, chord * 1.25); p.translate(s * span / 2, y + bend + plateH * .25, z - sweep); parts.push(p); }
  return merge(parts);
}
function box(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { return xf(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
function cyl(r0, r1, h, x, y, z, rx = 0, ry = 0, rz = 0, seg = 16) { return xf(new THREE.CylinderGeometry(r0, r1, h, seg), x, y, z, rx, ry, rz); }
function ell(rx_, ry_, rz_, x, y, z, seg = 14) { return xf(new THREE.SphereGeometry(1, seg, Math.max(6, seg >> 1)), x, y, z, 0, 0, 0, rx_, ry_, rz_); }
// lame avant : plaque qui suit le contour du nez
function splitterGeo(proj, sp, { y, ext = .06, th = .025, z1, w = .96 }) {
  const pts = [], hw = sp.W / 2 * w;
  for (let i = 0; i <= 16; i++) { const x = -hw + i / 16 * hw * 2, h = proj(x, y + .03); pts.push([x, h ? h[0].z + ext : sp.L / 2 - .25 + ext]); }
  const s = new THREE.Shape(); s.moveTo(-hw, z1); pts.forEach(p => s.lineTo(p[0], p[1])); s.lineTo(hw, z1); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, y + th, 0); return g;
}

// ================================================================ assemblage d'une voiture
const CACHE = new Map();
function buildKit(sp) { // tout ce qui est partagé entre les exemplaires d'un même modèle
  if (CACHE.has(sp.id)) return CACHE.get(sp.id);
  const sm = shared(), L = sp.L;
  sp.axles = [L / 2 - sp.ff, L / 2 - sp.ff - sp.wb];
  const B = makeBody(sp), groups = {}; // matériau -> liste de géométries
  const add = (m, g) => { if (!g) return; (groups[m] || (groups[m] = [])).push(g); };
  const projs = {}; const P = (p, pitch = 0) => { const k = p + pitch; if (!projs[k]) { const bs = basis(p, pitch); projs[k] = { bs, f: projector(B.g, bs) }; } return projs[k]; };
  const K = { // boîte à outils passée aux recettes
    sp, S: B.S, L, W: sp.W, ax: sp.axles, wr: sp.wr,
    uv: (m, q, o = {}) => { add(m, uvPatch(B.S, q, o.off ?? .006, o.nt, o.nv)); if (o.mir !== false) add(m, uvPatch(B.S, q.map(([t, v]) => [t, 18 - v]), o.off ?? .006, o.nt, o.nv)); },
    dec: (m, p, poly, o = {}) => { const { bs, f } = P(p, o.pitch); const sm2 = o.sharp ? poly : smoothPoly(poly, o.round ?? 2); const g = decalGeo(f, bs, sm2, o.off ?? .004, o.rings ?? 4); add(m, g); if (o.mir !== false && p !== 'S') { if (!o.center) add(m, mirrorX(g)); } else if (o.mir !== false && p === 'S') add(m, mirrorX(g)); },
    ell: (m, p, a, b, ra, rb, o = {}) => K.dec(m, p, ellPoly(a, b, ra, rb, o.n ?? 2, o.rot ?? 0, o.k ?? 36), { ...o, sharp: true }),
    line: (m, p, pts, o = {}) => { const { bs, f } = P(p, o.pitch); const g = strokeGeo(f, bs, pts, o.w ?? .012, o.off ?? .005); add(m, g); if (o.mir !== false) add(m, mirrorX(g)); },
    t: z => (z + L / 2) / L,
    ab: (p, pitch, x, y, z) => { const bs = basis(p, pitch); return [x * bs.r.x + y * bs.r.y + z * bs.r.z, x * bs.u.x + y * bs.u.y + z * bs.u.z]; },
    ellAt: (m, p, pitch, xyz, ra, rb, o = {}) => { const [a, b] = K.ab(p, pitch, ...xyz); K.ell(m, p, a, b, ra, rb, { ...o, pitch }); },
    polyAt: (m, p, pitch, pts, o = {}) => K.dec(m, p, pts.map(q => K.ab(p, pitch, ...q)), { ...o, pitch }),
    hit: (p, a, b, pitch) => { const r = P(p, pitch).f(a, b); return r ? r[0] : null; },
    geo: (m, g, mir) => { add(m, g); if (mir) add(m, mirrorX(g)); },
    wing: (m, o) => add(m, wingGeo(o)),
    splitter: (m, o) => add(m, splitterGeo(P('F').f, sp, o)),
    box, cyl, sph: ell, xf,
  };
  // puits de roues sombres : paroi découpée + fond
  add('well', B.wall);
  for (const za of sp.axles) for (const s of [-1, 1]) { const g = new THREE.CircleGeometry(B.Ra, 24).rotateY(s * Math.PI / 2); g.translate(s * B.xin, sp.wr, za); add('well', g); }
  sp.recipe(K);
  const kit = { B, groups: {}, sp };
  const wellM = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 1, side: THREE.DoubleSide });
  for (const [m, list] of Object.entries(groups)) {
    const geo = merge(list);
    if(geo?.index){
      const p=geo.attributes.position, used=new Uint8Array(p.count);
      let containsSentinel=false;
      for(let i=0;i<p.count;i++)if(p.getY(i)<-3){containsSentinel=true;break;}
      if(containsSentinel){
        const out=[];const remap=new Int32Array(p.count).fill(-1), ix=[];
        for(const index of geo.index.array){if(remap[index]<0){remap[index]=out.length;out.push(index);}ix.push(remap[index]);}
        for(const [name,a] of Object.entries(geo.attributes)){
          const current=new a.array.constructor(out.length*a.itemSize);
          for(let i=0;i<out.length;i++)for(let k=0;k<a.itemSize;k++)current[i*a.itemSize+k]=a.array[out[i]*a.itemSize+k];
          geo.setAttribute(name,new THREE.BufferAttribute(current,a.itemSize,a.normalized));
        }
        geo.setIndex(ix);geo.computeBoundingBox();geo.computeBoundingSphere();
      }
    }
    if(geo)kit.groups[m]=geo;
  }
  kit.dbg = Object.fromEntries(Object.entries(kit.groups).map(([k, g]) => [k, g ? g.index.count / 3 : 0]));
  kit.wellM = wellM;
  CACHE.set(sp.id, kit); return kit;
}
function matFor(name, inst, kit) {
  const sm = shared(), sp = kit.sp;
  if (name === 'paint') return inst.paint; if (name === 'head') return inst.headM; if (name === 'tail') return inst.tailM; if (name === 'well') return kit.wellM;
  if (name === 'paint2') return colMat(sp.col2 ?? 0x111111, 'paint');
  if (name === 'accent') return colMat(sp.accent ?? 0xd0a020, 'paint');
  if (name === 'rim') return colMat(sp.rimCol ?? 0xb8bcc2, sp.rimKind ?? 'metal');
  if (name.startsWith('#')) return colMat(parseInt(name.slice(1), 16), 'paint');
  return sm[name] || sm.black;
}
function buildCar(sp, color) {
  const kit = buildKit(sp), sm = shared();
  const g = new THREE.Group(), chassis = new THREE.Group(); g.add(chassis);
  const paint = carPaint(color);
  const headM = new THREE.MeshStandardMaterial({ color: 0xb8c2cc, emissive: 0xfff4e0, emissiveIntensity: 0, roughness: .12, metalness: .85, envMap: ENVTEX.tex || null, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const tailM = new THREE.MeshStandardMaterial({ color: 0x7a0a0a, emissive: 0xff1a1a, emissiveIntensity: .3, roughness: .25, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const inst = { paint, headM, tailM };
  const shellGeo = kit.B.g.clone(); shellGeo.userData.orig = shellGeo.attributes.position.array.slice();
  const shell = new THREE.Mesh(shellGeo, kit.sp.paint2Body ? matFor('paint2', inst, kit) : paint); shell.castShadow = true; shell.receiveShadow = false; chassis.add(shell);
  for (const [m, geo] of Object.entries(kit.groups)) { const o = new THREE.Mesh(geo, matFor(m, inst, kit)); o.castShadow = m === 'paint' || m === 'carbon' || m === 'black'; chassis.add(o); }
  // roues
  const wheels = [], rimM = matFor('rim', inst, kit), calM = sp.calCol ? colMat(sp.calCol, 'paint') : null;
  for (const [ax, z] of [[0, sp.axles[0]], [0, sp.axles[0]], [1, sp.axles[1]], [1, sp.axles[1]]].map((a, i) => [i, a[1]])) {
    const s = ax % 2 === 0 ? -1 : 1, rr = ax >= 2 ? (sp.wrR ?? sp.wr) : sp.wr, tw = ax >= 2 ? (sp.twR ?? sp.tw) : sp.tw;
    const w = makeWheel(rr, tw, sp.rim || 'spoke:5', rimM, calM, s);
    w.position.set(s * (sp.W / 2 - tw / 2 - (sp.inset ?? .045)), rr, z); g.add(w); wheels.push(w);
  }
  const smoke = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0, depthWrite: false })); smoke.position.set(0, 1.0, sp.L / 2 - .6); chassis.add(smoke);
  return { g, chassis, shell, wheels, headM, tailM, smoke, paint, M: MODELS[sp.id] };
}

// ================================================================ recettes : motifs communs
// verrière « Koenigsegg » : pare-brise panoramique, vitres latérales, toit targa en carbone
function canopy(K, o) {
  const { ws0, ws1, r0, r1, bk0, roofM = 'carbon', side = [6.55, 8.35], rear = true, pillar = .03 } = o;
  K.uv('glass', [[ws0, side[0]], [ws0, 18 - side[0]], [ws1, 18 - side[1] - .15], [ws1, side[1] + .15]], { mir: false, nt: 10, nv: 18 }); // pare-brise
  K.uv('glass', [[o.sw0 ?? ws1 - .005, side[0] + .12], [o.sw1, side[0] + .12], [o.sw2 ?? o.sw1 - .03, side[1] - .05], [ws1 + pillar, side[1] - .05]], { nt: 12, nv: 6, off: .007 }); // vitre latérale
  K.uv(roofM, [[r0, side[1] - .2], [r1, side[1] - .2], [r1, 18 - side[1] + .2], [r0, 18 - side[1] + .2]], { mir: false, off: .009, nt: 8, nv: 14 }); // toit
  if (rear) K.uv('glass', [[bk0, side[1] - .4], [r1 - .004, side[1] - .3], [r1 - .004, 18 - side[1] + .3], [bk0, 18 - side[1] + .4]], { mir: false, off: .007, nt: 6, nv: 12 }); // lunette
}

// ================================================================ catalogue (dimensions réelles, noms d'emprunt)
// t : 0 = arrière, 1 = avant. Valeurs en mètres. hw = demi-largeur au flanc.
const K_FRONT = (L, hwF, hwM) => [[0, hwM * .9], [.06, hwM * .985], [.18, hwM], [.32, hwM * .98], [.5, hwM * .955], [.68, hwM * .985], [.8, hwM], [.9, hwM * .97], [.97, hwF * 1.02], [1, hwF]];
export const SPECS = [];
function car(o) { SPECS.push(o); return o; }

// ---------------------------------------------------------------- gabarit « moteur central » (profils en z, mètres)
// o : L, wb, ff, W, nose (haut du nez), cowl (base du pare-brise), deck (capot moteur), tail (haut de la poupe),
// roof, ws (z base pare-brise), rf0 (z avant du toit), rf1 (z arrière du toit), cb (z fin de la cabine), fF/fR (bosses d'ailes)
function mid(o) {
  const L = o.L, H = L / 2, zf = H - o.ff, zr = zf - o.wb, w = o.W / 2;
  const hwF = o.hwF ?? w * .985, hwR = o.hwR ?? w, hwW = o.hwW ?? w * .95;
  return {
    yb: [[-H, o.ybR ?? .3], [-H + .3, .16], [0, o.yb ?? .12], [H - .4, .13], [H, o.ybF ?? .22]],
    hw: [[-H, hwR * (o.tailW ?? .9)], [zr - .5, hwR * .985], [zr, hwR], [zr + .6, hwR * .975], [(zr + zf) / 2, hwW], [zf - .5, hwF * .985], [zf, hwF], [zf + .45, hwF * .965], [H - .22, hwF * (o.noseW ?? .88)], [H, hwF * (o.noseW ?? .88) * .9]],
    ysh: [[-H, o.shR ?? .62], [zr, o.shR ?? .6], [0, o.shM ?? .5], [zf, o.shF ?? .55], [H, o.shN ?? .36]],
    yt: [[-H, o.tail], [-H + .25, o.deck * .985], [zr, o.deck], [o.cb, o.deck * (o.deckC ?? .99)], [o.ws, o.cowl], [zf, o.cowl - (o.cowlDrop ?? .1)], [H - .45, o.nose + (o.cowl - o.nose) * .35], [H - .15, o.nose + .04], [H, o.nose]],
    fe: [[-H, .02], [zr, o.fR ?? .07], [zr + .7, .02], [(o.ws + o.cb) / 2, 0], [zf - .55, .03], [zf, o.fF ?? .13], [H - .4, (o.fF ?? .13) * .75], [H - .12, (o.fF ?? .13) * .35], [H, 0]],
    cab: [[-H - .1, 0], [o.cb, 0], [o.rf1 - (o.rf1 - o.cb) * .5, (o.roof - o.deck) * (o.rearCurve ?? .55)], [o.rf1, o.roof - o.deck * .995], [(o.rf0 + o.rf1) / 2, o.roof - (o.deck + o.cowl) / 2 + .005], [o.rf0, o.roof - o.cowl - .02], [o.rf0 + (o.ws - o.rf0) * .6, (o.roof - o.cowl) * .45], [o.ws, 0], [H + .1, 0]],
    cw: [[-H, o.cw ?? .62], [0, o.cw ?? .64], [H, o.cw ?? .62]],
  };
}
// recettes communes
const R = {
  canopy(K, o) { const t = K.t; canopy(K, { ws0: t(o.ws), ws1: t(o.rf0), r0: t(o.rf1), r1: t(o.rf0 + .01), bk0: t(o.cb + .05), sw0: t(o.ws - .12), sw1: t(o.sw1 ?? o.rf1 - .1), sw2: t(o.sw2 ?? o.rf1 + .08), side: o.side || [6.45, 8.25], roofM: o.roofM, rear: o.rear }); },
  mirrors(K, z, y, x, m = 'paint') { for (const s of [-1, 1]) { K.geo(m, K.sph(.1, .056, .085, s * x, y, z)); K.geo('black', K.box(.022, .022, .13, s * (x - .085), y - .045, z + .01, 0, 0, s * .5)); } },
  skirt(K, z0, z1, y0 = .13, h = .13, m = 'carbon') { K.dec(m, 'S', [[z0, y0], [z1, y0], [z1, y0 + h], [z0, y0 + h]], { rings: 2 }); },
  diffuser(K, z, w, h, fins = 5, m = 'carbon') { K.dec('black', 'B', [[-w, .14], [w, .14], [w * .85, .14 + h], [-w * .85, .14 + h]], { center: true, mir: false, rings: 3 }); for (let i = 0; i < fins; i++) K.geo(m, K.box(.012, h * .55, .36, (i - (fins - 1) / 2) * w * 2 / fins, .2, z + .1)); },
  door(K, pts) { K.line('black', 'S', pts, { w: .007 }); },
  roundTails(K, xs, y, z, r, rr = r * .8) { for (const x of xs) { K.ellAt('redLens', 'B', 0, [x, y, z], r, rr, { n: 2.1 }); K.ellAt('tail', 'B', 0, [x, y, z], r * .62, rr * .62, { off: .008 }); } },
  barTail(K, x0, x1, y, w = .03, yc) { K.line('tail', 'B', [[x0, y], [x1, yc ?? y]], { w, off: .007 }); },
  exhaust(K, xs, y, z, r, m = 'steel') { for (const x of xs) { K.geo(m, K.cyl(r, r, .12, x, y, z, Math.PI / 2, 0, 0, 20)); K.geo('black', K.cyl(r * .78, r * .78, .124, x, y, z, Math.PI / 2, 0, 0, 20)); } },
  kgHead(K, z, y, x = .6, s = 1, pitch = .85) { // phare en goutte fumée, 2 projecteurs chromés, filet de jour
    K.ellAt('lens', 'F', pitch, [x, y, z], .22 * s, .085 * s, { rot: -.2, n: 2.4 });
    K.ellAt('head', 'F', pitch, [x + .005, y - .004, z], .19 * s, .062 * s, { rot: -.2, n: 2.4, off: .007 });
    for (const d of [-.075, .075]) { K.ellAt('chrome', 'F', pitch, [x + d * s, y - d * .35, z], .042 * s, .038 * s, { off: .009 }); K.ellAt('lamp', 'F', pitch, [x + d * s, y - d * .35, z], .026 * s, .024 * s, { off: .011 }); }
    K.ellAt('drl', 'F', pitch, [x + .01, y - .058 * s, z], .17 * s, .009, { rot: -.2, off: .012 });
  },
  kgIntake(K, z0, m2 = 'grille') { // prise d'air en goutte derrière la porte
    K.dec('black', 'S', [[z0, .46], [z0 + .14, .7], [z0 - .14, .8], [z0 - .62, .74], [z0 - .72, .52]], { rings: 4 });
    K.dec(m2, 'S', [[z0 - .08, .52], [z0 + .02, .68], [z0 - .18, .74], [z0 - .58, .68], [z0 - .62, .54]], { off: .007 });
  },
  kgDoor(K, zf, zb, top = .98) { R.door(K, [[zf, .36], [zf + .08, .68], [zf - .15, .9], [zf - .65, top], [zb + .05, top - .06], [zb, .7], [zb + .05, .36]]); },
  mouth(K, w, y0, y1, m = 'black', grille = true) { K.dec(m, 'F', [[-w, y0], [w, y0], [w * 1.08, y1 - .04], [w * .5, y1], [-w * .5, y1], [-w * 1.08, y1 - .04]], { center: true, mir: false, rings: 3 }); if (grille) K.ell('grille', 'F', 0, (y0 + y1) / 2, w * .85, (y1 - y0) * .32, { center: true, mir: false, n: 4 }); },
  posts(K, xs, y0, y1, z, m = 'carbon', rake = 0) { for (const x of xs) for (const s of [-1, 1]) K.geo(m, K.box(.022, y1 - y0, .16, s * x, (y0 + y1) / 2, z, rake)); },
  swan(K, x, zDeck, yDeck, zW, yW, m = 'carbon') { for (const s of [-1, 1]) { const dz = zW - zDeck, dy = yW + .05 - yDeck, l = Math.hypot(dz, dy); K.geo(m, K.box(.022, l, .09, s * x, (yDeck + yW + .05) / 2, (zDeck + zW) / 2, Math.atan2(dz, dy))); K.geo(m, K.box(.022, .07, .16, s * x, yW + .06, zW)); } },
};

// --- Koenigsegg CCXR ---
car({ id: 'kg_ccxr', name: 'Kronegg CX-R', insp: 'Koenigsegg CCXR', years: '2007-2010', price: 1250000, col: 0xb9bdc2, accent: 0x15171a,
  L: 4.29, W: 2.0, wb: 2.66, ff: .92, wr: .34, tw: .255, wrR: .35, twR: .31, rim: 'y:5:.2', rimCol: 0xc4c8cc, calCol: 0xc81e1e,
  stats: { ch: 1018, kmh: 400, kg: 1280, s100: 3.1, mot: 'V8 4,7 l à double compresseur (éthanol E85)' }, game: { maxV: 88, acc: 37 },
  rf: .24, rr: .2, rvF: .6, Pz: 1, P: mid({ L: 4.29, W: 2.0, wb: 2.66, ff: .92, nose: .44, cowl: .86, deck: .9, tail: .82, roof: 1.12, ws: .74, rf0: .3, rf1: -.42, cb: -.8, fF: .14, fR: .07 }),
  recipe(K) {
    R.canopy(K, { ws: .74, rf0: .3, rf1: -.42, cb: -.8 }); R.kgHead(K, 1.88, .6, .6, .95);
    R.mouth(K, .6, .2, .4); K.ell('black', 'F', .8, .3, .11, .07, { n: 3 });
    K.ellAt('black', 'T', 0, [0, .8, 1.45], .13, .055, { center: true, mir: false, n: 3 });
    R.kgIntake(K, -.2); R.kgDoor(K, .78, -.18); R.skirt(K, .78, -1.0);
    K.uv('carbon', [[K.t(1.6), 4.6], [K.t(-1.9), 4.6], [K.t(-1.9), 5.0], [K.t(1.6), 5.0]], { nt: 40, nv: 3 }); // filet carbone
    R.diffuser(K, -2.0, .7, .26, 4); R.roundTails(K, [.52, .76], .74, -2.1, .09); R.exhaust(K, [0], .36, -2.06, .07);
    K.ell('grille', 'B', 0, .6, .34, .07, { center: true, mir: false, n: 4 });
    K.splitter('carbon', { y: .13, ext: .05, z1: 1.72, w: .84 });
    K.wing('carbon', { span: 1.3, chord: .22, y: .98, z: -2.0, ang: .1, plates: false }); R.posts(K, [.42], .86, .97, -1.98);
    R.mirrors(K, .58, .98, .97);
  },
});
// --- Koenigsegg Agera R ---
car({ id: 'kg_agera', name: 'Kronegg Avéra R', insp: 'Koenigsegg Agera R', years: '2011-2014', price: 1450000, col: 0xeef0f2, accent: 0x1d63c8,
  L: 4.29, W: 2.05, wb: 2.66, ff: .92, wr: .345, tw: .27, wrR: .355, twR: .33, rim: 'spoke:10:.13:.05', rimCol: 0x1a1c1e, calCol: 0xd0a020,
  stats: { ch: 1140, kmh: 439, kg: 1435, s100: 2.8, mot: 'V8 5,0 l biturbo' }, game: { maxV: 92, acc: 40 },
  rf: .24, rr: .2, rvF: .6, Pz: 1, P: mid({ L: 4.29, W: 2.05, wb: 2.66, ff: .92, nose: .44, cowl: .86, deck: .9, tail: .82, roof: 1.12, ws: .74, rf0: .3, rf1: -.42, cb: -.8, fF: .14, fR: .08 }),
  recipe(K) {
    R.canopy(K, { ws: .74, rf0: .3, rf1: -.42, cb: -.8 }); R.kgHead(K, 1.88, .6);
    R.mouth(K, .62, .2, .4); K.ell('black', 'F', .8, .3, .12, .07, { n: 3 });
    K.ellAt('black', 'T', 0, [0, .8, 1.45], .14, .06, { center: true, mir: false, n: 3 });
    K.line('accent', 'S', [[.78, .34], [.2, .36], [-.6, .36], [-1.0, .34]], { w: .035 });
    R.kgIntake(K, -.22); R.kgDoor(K, .78, -.15); R.skirt(K, .78, -1.0);
    R.diffuser(K, -2.0, .72, .28, 5); R.roundTails(K, [.5, .75], .74, -2.1, .1); R.exhaust(K, [0], .36, -2.06, .075);
    K.ell('grille', 'B', 0, .6, .34, .08, { center: true, mir: false, n: 4 });
    K.splitter('carbon', { y: .13, ext: .07, z1: 1.7, w: .84 });
    K.wing('carbon', { span: 1.56, chord: .32, y: 1.13, z: -1.92, ang: .14, bend: .015, plateH: .13 }); R.posts(K, [.36], .88, 1.12, -1.9);
    R.mirrors(K, .58, .98, .98);
  },
});
// --- Koenigsegg One:1 (carbone, touches orange) ---
car({ id: 'kg_one', name: 'Kronegg Une:Une', insp: 'Koenigsegg One:1', years: '2014-2015', price: 2600000, col: 0x1a1c20, accent: 0xe8641c,
  L: 4.5, W: 2.06, wb: 2.66, ff: 1.0, wr: .35, tw: .27, wrR: .36, twR: .33, rim: 'spoke:10:.12:.0', rimCol: 0x101112, calCol: 0xe8641c,
  stats: { ch: 1360, kmh: 440, kg: 1360, s100: 2.8, mot: 'V8 5,0 l biturbo (1 ch par kilo)' }, game: { maxV: 94, acc: 41 },
  rf: .24, rr: .2, rvF: .6, Pz: 1, P: mid({ L: 4.5, W: 2.06, wb: 2.66, ff: 1.0, nose: .42, cowl: .86, deck: .9, tail: .84, roof: 1.15, ws: .76, rf0: .32, rf1: -.42, cb: -.82, fF: .15, fR: .08 }),
  recipe(K) {
    R.canopy(K, { ws: .76, rf0: .32, rf1: -.42, cb: -.82 }); R.kgHead(K, 1.98, .6, .62);
    R.mouth(K, .66, .18, .4); K.ell('black', 'F', .82, .3, .12, .07, { n: 3 });
    K.ellAt('black', 'T', 0, [0, .78, 1.55], .16, .07, { center: true, mir: false, n: 3 });
    K.line('accent', 'S', [[.95, .3], [-1.05, .3]], { w: .03 }); K.line('accent', 'F', [[-.7, .17], [.7, .17]], { w: .025, mir: false });
    R.kgIntake(K, -.22, 'carbon'); R.kgDoor(K, .82, -.15); R.skirt(K, .82, -1.05);
    R.diffuser(K, -2.1, .8, .34, 6); R.barTail(K, .42, .92, .74, .035, .72); R.exhaust(K, [0], .5, -2.18, .085);
    K.splitter('carbon', { y: .12, ext: .12, z1: 1.75, w: .86 }); for (const s of [-1, 1]) K.geo('carbon', K.box(.2, .012, .12, s * .92, .3, 2.05, 0, 0, s * .25));
    // écope de toit
    K.geo('carbon', K.box(.22, .09, .5, 0, 1.18, -.15)); K.geo('black', K.box(.18, .06, .02, 0, 1.18, .1));
    K.wing('carbon', { span: 1.84, chord: .38, y: 1.24, z: -2.02, ang: .22, bend: .06, sweep: .05, plateH: .22 }); R.swan(K, .45, -1.55, .92, -1.98, 1.24);
    R.mirrors(K, .62, .98, 1.0, 'carbon');
  },
});
// --- Koenigsegg Regera (bleu ciel, carbone) ---
car({ id: 'kg_regera', name: 'Kronegg Régna', insp: 'Koenigsegg Regera', years: '2016-2022', price: 2100000, col: 0x4ec0dc, accent: 0x15171a,
  L: 4.56, W: 2.05, wb: 2.66, ff: 1.02, wr: .345, tw: .265, wrR: .355, twR: .335, rim: 'turbine:12', rimCol: 0x121314, calCol: 0xc8c8c8,
  stats: { ch: 1500, kmh: 410, kg: 1590, s100: 2.8, mot: 'V8 5,0 l biturbo + 3 moteurs électriques, prise directe' }, game: { maxV: 90, acc: 43 },
  rf: .24, rr: .22, rvF: .6, Pz: 1, P: mid({ L: 4.56, W: 2.05, wb: 2.66, ff: 1.02, nose: .42, cowl: .85, deck: .9, tail: .86, roof: 1.11, ws: .76, rf0: .32, rf1: -.44, cb: -.86, fF: .14, fR: .08 }),
  recipe(K) {
    R.canopy(K, { ws: .76, rf0: .32, rf1: -.44, cb: -.86 }); R.kgHead(K, 2.0, .58, .62, 1.05);
    R.mouth(K, .7, .18, .42, 'carbon'); for (const s of [-1, 1]) K.ell('black', 'F', s * .86, .3, .11, .08, { n: 3, mir: false });
    K.ellAt('carbon', 'T', 0, [0, .78, 1.6], .24, .1, { center: true, mir: false, n: 3 });
    R.kgIntake(K, -.25, 'carbon'); R.kgDoor(K, .8, -.18); R.skirt(K, .8, -1.05);
    K.uv('carbon', [[K.t(-2.2), 5.2], [K.t(-1.2), 5.2], [K.t(-1.2), 12.8], [K.t(-2.2), 12.8]], { mir: false, off: .004, nt: 8, nv: 18 }); // capot moteur carbone
    R.diffuser(K, -2.12, .82, .36, 7); R.barTail(K, .3, .95, .78, .025, .76); R.barTail(K, .55, .95, .7, .012, .69); R.exhaust(K, [0], .55, -2.2, .08);
    K.splitter('carbon', { y: .12, ext: .08, z1: 1.8, w: .86 });
    K.wing('carbon', { span: 1.5, chord: .26, y: 1.0, z: -2.08, ang: .1, plates: false }); R.posts(K, [.35], .9, 1.0, -2.05);
    R.mirrors(K, .62, .98, 1.0, 'carbon');
  },
});
// --- Koenigsegg Jesko (orange) ---
car({ id: 'kg_jesko', name: 'Kronegg Jesper', insp: 'Koenigsegg Jesko', years: '2021-', price: 2900000, col: 0xe2541c, accent: 0x14161a,
  L: 4.61, W: 2.03, wb: 2.7, ff: 1.05, wr: .35, tw: .27, wrR: .36, twR: .33, rim: 'spoke:10:.12:.0', rimCol: 0x141516, calCol: 0xd8d8d8,
  stats: { ch: 1603, kmh: 480, kg: 1420, s100: 2.5, mot: 'V8 5,0 l biturbo, boîte 9 rapports à embrayages multiples' }, game: { maxV: 96, acc: 42 },
  rf: .24, rr: .18, rvF: .6, Pz: 1, P: mid({ L: 4.61, W: 2.03, wb: 2.7, ff: 1.05, nose: .4, cowl: .86, deck: .92, tail: .86, roof: 1.21, ws: .78, rf0: .32, rf1: -.42, cb: -.85, fF: .16, fR: .08 }),
  recipe(K) {
    R.canopy(K, { ws: .78, rf0: .32, rf1: -.42, cb: -.85 }); R.kgHead(K, 2.0, .58, .62, 1.05);
    R.mouth(K, .72, .17, .4, 'carbon'); for (const s of [-1, 1]) K.ell('black', 'F', s * .86, .29, .12, .08, { n: 3, mir: false });
    K.ellAt('black', 'T', 0, [0, .78, 1.65], .2, .09, { center: true, mir: false, n: 3 });
    for (let i = 0; i < 4; i++) K.line('black', 'T', [[.6, 1.12 - i * .07], [.86, 1.18 - i * .07]], { w: .018, off: .006 }); // ouïes d'ailes
    R.kgIntake(K, -.25, 'carbon'); R.kgDoor(K, .82, -.18); R.skirt(K, .82, -1.06);
    R.diffuser(K, -2.15, .85, .4, 7); R.barTail(K, .42, .94, .8, .03, .76); R.barTail(K, .5, .92, .7, .014, .68); R.exhaust(K, [0], .62, -2.24, .09);
    K.splitter('carbon', { y: .12, ext: .1, z1: 1.8, w: .86 }); for (const s of [-1, 1]) K.geo('carbon', K.box(.2, .012, .12, s * .9, .3, 2.12, 0, 0, s * .25));
    // grand aileron boomerang tenu par le dessus
    K.wing('carbon', { span: 1.9, chord: .36, y: 1.27, z: -2.12, ang: .2, bend: .1, sweep: .12, plateH: .2 }); R.swan(K, .42, -1.55, .94, -2.06, 1.27);
    R.mirrors(K, .64, .99, .99, 'carbon');
  },
});
// --- Koenigsegg Gemera (4 places, violet) ---
car({ id: 'kg_gemera', name: 'Kronegg Gémina', insp: 'Koenigsegg Gemera', years: '2025-', price: 1900000, col: 0x4a2a6a, accent: 0x121316,
  L: 4.98, W: 2.0, wb: 3.0, ff: 1.02, wr: .36, tw: .265, wrR: .37, twR: .3, rim: 'turbine:10', rimCol: 0xb8bcc0, calCol: 0xd0a020,
  stats: { ch: 2300, kmh: 400, kg: 1880, s100: 1.9, mot: 'V8 5,0 l biturbo + moteur électrique (4 roues motrices)' }, game: { maxV: 90, acc: 45 },
  rf: .36, rr: .26, Pz: 1, P: mid({ L: 4.98, W: 2.0, wb: 3.0, ff: 1.02, nose: .46, cowl: .9, deck: .96, tail: .9, roof: 1.3, ws: .88, rf0: .38, rf1: -.82, cb: -1.32, fF: .14, fR: .08, cw: .66, rearCurve: .7 }),
  recipe(K) {
    R.canopy(K, { ws: .88, rf0: .38, rf1: -.82, cb: -1.32, sw1: -1.1, sw2: -.7, side: [6.35, 8.3] });
    R.door(K, [[.9, .36], [.98, .72], [.7, .98], [-.1, 1.1], [-.15, .36]]); R.door(K, [[-.15, .36], [-.12, 1.08], [-.92, .98], [-1.02, .7], [-.96, .36]]);
    R.kgHead(K, 2.2, .62, .6, 1.08);
    R.mouth(K, .64, .2, .42); K.ellAt('black', 'T', 0, [0, .84, 1.85], .18, .07, { center: true, mir: false, n: 3 });
    K.dec('black', 'S', [[-1.02, .5], [-1.0, .72], [-1.3, .78], [-1.45, .55]], { rings: 3 });
    R.skirt(K, .82, -1.2, .13, .12, 'black');
    R.diffuser(K, -2.35, .78, .3, 5, 'black'); R.barTail(K, .35, .92, .84, .03, .82); R.exhaust(K, [-.12, .12], .44, -2.46, .06);
    K.splitter('black', { y: .14, ext: .05, z1: 2.0, w: .84 });
    R.mirrors(K, .7, 1.02, .97);
  },
});
// --- Koenigsegg CC850 (argent, rétro) ---
car({ id: 'kg_cc850', name: 'Kronegg CK-850', insp: 'Koenigsegg CC850', years: '2024-', price: 3400000, col: 0xc5ccd3, accent: 0x15171a,
  L: 4.4, W: 2.03, wb: 2.7, ff: .95, wr: .345, tw: .26, wrR: .355, twR: .32, rim: 'loop:5:.29', rimCol: 0xcfd3d7, calCol: 0x1a1a1a,
  stats: { ch: 1385, kmh: 450, kg: 1385, s100: 2.7, mot: 'V8 5,0 l biturbo, boîte manuelle 6 rapports à grille' }, game: { maxV: 92, acc: 40 },
  rf: .4, rr: .3, Pz: 1, P: mid({ L: 4.4, W: 2.03, wb: 2.7, ff: .95, nose: .46, cowl: .84, deck: .9, tail: .84, roof: 1.12, ws: .74, rf0: .3, rf1: -.45, cb: -.82, fF: .12, fR: .07, noseW: .92 }),
  recipe(K) {
    R.canopy(K, { ws: .74, rf0: .3, rf1: -.45, cb: -.82 });
    for (const x of [.56, .72]) { K.ellAt('lens', 'F', .45, [x, .58, 1.98], .07, .055); K.ellAt('lamp', 'F', .45, [x, .58, 1.98], .045, .035, { off: .008 }); }
    K.ellAt('head', 'F', .45, [.64, .53, 1.98], .14, .01, { off: .009 });
    K.ell('black', 'F', 0, .3, .58, .1, { center: true, mir: false, n: 2.6 }); K.ell('grille', 'F', 0, .3, .5, .07, { center: true, mir: false, n: 2.6 });
    K.ellAt('black', 'T', 0, [0, .78, 1.5], .12, .05, { center: true, mir: false, n: 3 });
    K.dec('black', 'S', [[-.15, .42], [-.08, .62], [-.4, .76], [-.9, .7], [-.95, .5]], { rings: 4 }); // goutte latérale
    R.kgDoor(K, .76, -.1); R.skirt(K, .76, -1.0, .13, .1, 'black');
    R.diffuser(K, -2.05, .7, .24, 4, 'black'); R.roundTails(K, [.62], .74, -2.15, .13, .1); R.exhaust(K, [0], .4, -2.18, .075);
    K.wing('paint', { span: 1.2, chord: .18, y: .92, z: -2.08, ang: .06, plates: false });
    R.mirrors(K, .56, .97, .98);
  },
});
// --- Koenigsegg Sadair's Spear (bronze, carbone) ---
car({ id: 'kg_spear', name: 'Kronegg Lance de Sadaï', insp: 'Koenigsegg Sadair’s Spear', years: '2026-', price: 4100000, col: 0x5a3a2a, accent: 0xc8a060,
  L: 4.75, W: 2.05, wb: 2.7, ff: 1.12, wr: .35, tw: .28, wrR: .36, twR: .34, rim: 'spoke:10:.12:.0', rimCol: 0x0e0f10, calCol: 0xc8a060,
  stats: { ch: 1625, kmh: 460, kg: 1320, s100: 2.6, mot: 'V8 5,0 l biturbo (30 exemplaires)' }, game: { maxV: 97, acc: 43 },
  rf: .24, rr: .16, rvF: .6, Pz: 1, P: mid({ L: 4.75, W: 2.05, wb: 2.7, ff: 1.12, nose: .38, cowl: .86, deck: .92, tail: .88, roof: 1.21, ws: .8, rf0: .34, rf1: -.42, cb: -.85, fF: .17, fR: .08 }),
  recipe(K) {
    R.canopy(K, { ws: .8, rf0: .34, rf1: -.42, cb: -.85 }); R.kgHead(K, 2.05, .58, .63, 1.05);
    R.mouth(K, .74, .16, .4, 'carbon'); for (const s of [-1, 1]) K.ell('black', 'F', s * .88, .29, .12, .08, { n: 3, mir: false });
    K.uv('carbon', [[K.t(2.1), 5.6], [K.t(.85), 5.6], [K.t(.85), 12.4], [K.t(2.1), 12.4]], { mir: false, off: .004, nt: 14, nv: 14 });
    for (let i = 0; i < 5; i++) K.line('black', 'T', [[.6, 1.2 - i * .07], [.88, 1.26 - i * .07]], { w: .018, off: .006 });
    R.kgIntake(K, -.25, 'carbon'); R.kgDoor(K, .84, -.18); R.skirt(K, .84, -1.06);
    R.diffuser(K, -2.25, .88, .44, 7); R.barTail(K, .42, .96, .82, .03, .78); R.exhaust(K, [0], .64, -2.32, .09);
    K.splitter('carbon', { y: .11, ext: .14, z1: 1.9, w: .88 }); for (const s of [-1, 1]) for (const y of [.28, .36]) K.geo('carbon', K.box(.22, .012, .13, s * .92, y, 2.2, 0, 0, s * .25));
    K.geo('carbon', K.box(.012, .26, 1.1, 0, 1.08, -1.4)); // dérive dorsale
    K.wing('carbon', { span: 2.0, chord: .42, y: 1.34, z: -2.2, ang: .24, bend: .12, sweep: .14, plateH: .28 }); R.swan(K, .44, -1.55, .95, -2.12, 1.34);
    R.mirrors(K, .66, .99, 1.0, 'carbon');
  },
});
// --- Bugatti Veyron (deux tons noir / orange) ---
car({ id: 'bg_veyron', name: 'Bujatti Vérone 16.4', insp: 'Bugatti Veyron 16.4', years: '2005-2015', price: 1600000, col: 0xe06a14, col2: 0x0c0d10, accent: 0xc0c4c8,
  L: 4.46, W: 2.0, wb: 2.71, ff: 1.02, wr: .355, tw: .265, wrR: .37, twR: .34, rim: 'twin:5:.3', rimCol: 0xbfc3c7, calCol: 0x1a1a1a,
  stats: { ch: 1001, kmh: 407, kg: 1888, s100: 2.5, mot: 'W16 8,0 l à 4 turbos' }, game: { maxV: 90, acc: 38 },
  rf: .42, rr: .3, Pz: 1, P: mid({ L: 4.46, W: 2.0, wb: 2.71, ff: 1.02, nose: .55, cowl: .9, deck: .98, tail: .88, roof: 1.2, ws: .62, rf0: .12, rf1: -.5, cb: -.95, fF: .1, fR: .1, shN: .42, noseW: .82, deckC: 1.0 }),
  recipe(K) {
    const t = K.t;
    K.uv('paint2', [[t(2.2), 5.35], [t(-2.2), 5.35], [t(-2.2), 12.65], [t(2.2), 12.65]], { mir: false, off: .003, nt: 56, nv: 22 }); // dessus sombre
    R.canopy(K, { ws: .62, rf0: .12, rf1: -.5, cb: -.95, roofM: 'paint2' });
    // calandre en fer à cheval
    const hs = []; for (let i = 0; i <= 20; i++) { const a = Math.PI * i / 20; hs.push([Math.cos(a) * .17, .42 + Math.sin(a) * .14]); } hs.push([-.15, .22], [.15, .22]);
    K.dec('chrome', 'F', hs.map(([x, y]) => [x * 1.12, y * 1.04 - .02]), { center: true, mir: false, sharp: true, off: .004 });
    K.dec('grille', 'F', hs, { center: true, mir: false, sharp: true, off: .007 });
    for (const s of [-1, 1]) { K.ell('black', 'F', s * .62, .3, .2, .09, { n: 2.6, mir: false }); K.ell('grille', 'F', s * .62, .3, .16, .06, { n: 2.6, mir: false, off: .007 }); }
    K.ellAt('lens', 'F', .3, [.66, .66, 1.98], .2, .09, { rot: -.12, n: 2.4 }); for (let i = 0; i < 3; i++) K.ellAt('lamp', 'F', .3, [.56 + i * .09, .66 - i * .008, 1.98], .035, .035, { off: .008 });
    K.ellAt('head', 'F', .3, [.66, .6, 1.98], .15, .01, { off: .009, rot: -.12 });
    // prise d'air ronde sur le toit et grandes ouïes latérales
    for (const s of [-1, 1]) K.geo('paint2', K.sph(.12, .08, .3, s * .3, 1.12, -1.0));
    K.dec('black', 'S', [[-.5, .5], [-.4, .82], [-1.0, .84], [-1.1, .55]], { rings: 3 }); K.dec('grille', 'S', [[-.56, .56], [-.48, .76], [-.98, .78], [-1.04, .58]], { off: .007 });
    R.door(K, [[.86, .36], [.92, .76], [.2, 1.02], [-.4, .9], [-.42, .36]]); R.skirt(K, .8, -1.05, .14, .1, 'paint2');
    R.diffuser(K, -2.1, .7, .26, 4, 'black'); R.roundTails(K, [.66], .76, -2.18, .05, .035); R.barTail(K, .3, .6, .76, .012);
    R.exhaust(K, [0], .4, -2.2, .1); K.ell('grille', 'B', 0, .56, .55, .1, { center: true, mir: false, n: 4 });
    K.wing('paint2', { span: 1.5, chord: .26, y: .99, z: -1.95, ang: .02, plates: false });
    R.mirrors(K, .5, 1.02, 1.0, 'chrome');
  },
});
// --- Bugatti Chiron (bleu, ligne en C) ---
car({ id: 'bg_chiron', name: 'Bujatti Chirone', insp: 'Bugatti Chiron', years: '2016-2024', price: 2700000, col: 0x1d4fa8, col2: 0x0b1424, accent: 0xc8ccd0,
  L: 4.54, W: 2.04, wb: 2.71, ff: 1.03, wr: .36, tw: .27, wrR: .375, twR: .35, rim: 'spoke:10:.11:.0', rimCol: 0xbfc3c7, calCol: 0x1d4fa8,
  stats: { ch: 1500, kmh: 420, kg: 1996, s100: 2.4, mot: 'W16 8,0 l à 4 turbos' }, game: { maxV: 93, acc: 42 },
  rf: .4, rr: .24, Pz: 1, P: mid({ L: 4.54, W: 2.04, wb: 2.71, ff: 1.03, nose: .55, cowl: .9, deck: .98, tail: .9, roof: 1.21, ws: .62, rf0: .12, rf1: -.52, cb: -.98, fF: .1, fR: .1, shN: .42, noseW: .84 }),
  recipe(K) {
    const t = K.t;
    K.uv('paint2', [[t(2.3), 5.6], [t(.4), 5.6], [t(.4), 12.4], [t(2.3), 12.4]], { mir: false, off: .003, nt: 20, nv: 16 });
    R.canopy(K, { ws: .62, rf0: .12, rf1: -.52, cb: -.98, roofM: 'paint2' });
    const hs = []; for (let i = 0; i <= 20; i++) { const a = Math.PI * i / 20; hs.push([Math.cos(a) * .18, .44 + Math.sin(a) * .15]); } hs.push([-.16, .2], [.16, .2]);
    K.dec('chrome', 'F', hs.map(([x, y]) => [x * 1.12, y * 1.04 - .02]), { center: true, mir: false, sharp: true, off: .004 }); K.dec('grille', 'F', hs, { center: true, mir: false, sharp: true, off: .007 });
    for (const s of [-1, 1]) { K.ell('black', 'F', s * .64, .3, .24, .1, { n: 3, mir: false }); K.ell('grille', 'F', s * .64, .3, .2, .07, { n: 3, mir: false, off: .007 }); }
    for (let i = 0; i < 4; i++) K.ellAt('head', 'F', .3, [.54 + i * .085, .66 - i * .012, 2.0], .032, .028, { off: .009 }); // quatre petits projecteurs
    K.ellAt('lens', 'F', .3, [.67, .65, 2.0], .21, .06, { rot: -.12, n: 3 });
    // la ligne en C : grande courbe polie derrière la porte, prise d'air sombre en arrière
    K.dec('black', 'S', [[-.42, .88], [-.62, .66], [-.55, .44], [-.95, .44], [-1.05, .62], [-.9, .86]], { rings: 3 });
    K.dec('grille', 'S', [[-.48, .8], [-.6, .64], [-.56, .5], [-.9, .5], [-.98, .63], [-.86, .8]], { rings: 3, off: .007 });
    K.line('chrome', 'S', [[.05, 1.0], [-.3, .96], [-.55, .82], [-.66, .62], [-.56, .42], [-.2, .37], [.5, .37]], { w: .045, off: .008 });
    R.skirt(K, .8, -1.05, .14, .1, 'paint2');
    R.diffuser(K, -2.15, .8, .3, 5, 'black'); R.barTail(K, -.95, .95, .78, .03); R.exhaust(K, [-.14, .14], .42, -2.26, .055); R.exhaust(K, [-.14, .14], .3, -2.26, .055);
    K.wing('paint2', { span: 1.6, chord: .28, y: 1.0, z: -2.05, ang: .03, plates: false });
    R.mirrors(K, .5, 1.02, 1.02, 'paint2');
  },
});
// --- Pagani Zonda (noir, jantes dorées, quatre sorties) ---
car({ id: 'pg_zonda', name: 'Pagoni Zondra R', insp: 'Pagani Zonda', years: '1999-2019', price: 1800000, col: 0x121316, accent: 0xc8a040,
  L: 4.44, W: 2.06, wb: 2.73, ff: .98, wr: .345, tw: .26, wrR: .36, twR: .34, rim: 'spoke:7:.2:.0', rimCol: 0xc8a040, calCol: 0xc81e1e,
  stats: { ch: 760, kmh: 350, kg: 1230, s100: 3.1, mot: 'V12 7,3 l atmosphérique' }, game: { maxV: 86, acc: 36 },
  rf: .36, rr: .3, Pz: 1, P: mid({ L: 4.44, W: 2.06, wb: 2.73, ff: .98, nose: .48, cowl: .82, deck: .88, tail: .86, roof: 1.14, ws: .9, rf0: .3, rf1: -.5, cb: -1.2, fF: .16, fR: .1, cw: .54, rearCurve: .7, tailW: .82 }),
  recipe(K) {
    R.canopy(K, { ws: .9, rf0: .3, rf1: -.5, cb: -1.2, roofM: 'paint', side: [6.6, 8.4] });
    for (let i = 0; i < 3; i++) { K.ellAt('lens', 'F', .5, [.62 + i * .02, .6 - i * .055, 1.95 - i * .03], .06, .045, { off: .006 }); K.ellAt('head', 'F', .5, [.62 + i * .02, .6 - i * .055, 1.95 - i * .03], .036, .028, { off: .009 }); }
    R.mouth(K, .5, .2, .38); for (const s of [-1, 1]) K.ell('black', 'F', s * .78, .28, .14, .1, { n: 2.4, mir: false });
    K.dec('black', 'S', [[-.72, .5], [-.7, .74], [-1.05, .84], [-1.2, .6]], { rings: 3 }); R.door(K, [[.82, .36], [.88, .72], [.35, .98], [-.62, .98], [-.66, .36]]);
    K.dec('carbon', 'S', [[1.3, .13], [-1.1, .13], [-1.1, .25], [1.3, .25]], { rings: 2 });
    // quatre échappements en losange au centre, feux ronds
    R.exhaust(K, [-.075, .075], .52, -2.22, .055, 'chrome'); R.exhaust(K, [0], .62, -2.22, .055, 'chrome'); R.exhaust(K, [0], .42, -2.22, .055, 'chrome');
    R.roundTails(K, [.55, .76], .66, -2.08, .07); R.diffuser(K, -2.05, .7, .28, 5);
    K.splitter('carbon', { y: .13, ext: .06, z1: 1.8, w: .84 });
    K.wing('carbon', { span: 1.7, chord: .3, y: 1.15, z: -1.95, ang: .16, bend: .02, plateH: .16 }); R.posts(K, [.38], .88, 1.14, -1.92);
    R.mirrors(K, .62, .96, .98, 'carbon');
  },
});
// --- Zenvo TS1 (blanc, jantes dorées) ---
car({ id: 'zv_ts1', name: 'Zenvio TS-1', insp: 'Zenvo TS1 GT', years: '2016-2019', price: 1350000, col: 0xf0f1f2, accent: 0x15171a,
  L: 4.86, W: 2.04, wb: 2.75, ff: 1.12, wr: .35, tw: .265, wrR: .36, twR: .33, rim: 'twin:6:.32', rimCol: 0xc8a040, calCol: 0x1a1a1a,
  stats: { ch: 1180, kmh: 375, kg: 1680, s100: 2.8, mot: 'V8 5,8 l à double compresseur' }, game: { maxV: 88, acc: 38 },
  rf: .26, rr: .14, rvF: .55, Pz: 1, P: mid({ L: 4.86, W: 2.04, wb: 2.75, ff: 1.12, nose: .44, cowl: .86, deck: .92, tail: .9, roof: 1.13, ws: .8, rf0: .3, rf1: -.5, cb: -.95, fF: .12, fR: .1, cw: .6 }),
  recipe(K) {
    R.canopy(K, { ws: .8, rf0: .3, rf1: -.5, cb: -.95, roofM: 'black' });
    K.polyAt('lens', 'F', .35, [[.42, .58, 2.25], [.86, .54, 2.0], [.88, .5, 1.98], [.48, .5, 2.28]], { round: 1 }); K.polyAt('head', 'F', .35, [[.5, .56, 2.25], [.84, .53, 2.0], [.85, .515, 1.99], [.52, .535, 2.26]], { round: 1, off: .009 });
    K.dec('black', 'F', [[-.55, .18], [.55, .18], [.75, .3], [.62, .46], [-.62, .46], [-.75, .3]], { center: true, mir: false, rings: 3, round: 1 }); K.ell('grille', 'F', 0, .32, .5, .09, { center: true, mir: false, n: 5 });
    K.line('black', 'S', [[1.4, .56], [.95, .5], [-.4, .56], [-1.0, .62]], { w: .04 }); K.dec('black', 'S', [[-.55, .5], [-.5, .76], [-1.1, .8], [-1.2, .55]], { rings: 3, round: 1 });
    R.door(K, [[.95, .36], [1.0, .7], [.4, .98], [-.5, .96], [-.52, .36]]); R.skirt(K, .95, -1.1, .13, .1, 'black');
    R.diffuser(K, -2.3, .8, .3, 5, 'black'); K.polyAt('tail', 'B', 0, [[.4, .8, -2.4], [.92, .76, -2.38], [.92, .7, -2.38], [.45, .74, -2.4]], { round: 1, off: .007 });
    R.exhaust(K, [-.1, .1], .38, -2.42, .06);
    K.wing('black', { span: 1.3, chord: .22, y: 1.06, z: -2.15, ang: .1, plates: true, plateH: .1 }); R.posts(K, [.3], .92, 1.05, -2.12, 'black');
    R.mirrors(K, .6, .97, .98, 'black');
  },
});
// --- Hennessey Venom GT (gris) ---
car({ id: 'hn_venom', name: 'Henessy Vénin GT', insp: 'Hennessey Venom GT', years: '2011-2017', price: 1200000, col: 0x7c848c, accent: 0x15171a,
  L: 4.66, W: 1.95, wb: 2.65, ff: 1.05, wr: .34, tw: .25, wrR: .355, twR: .32, rim: 'spoke:5:.26:.1', rimCol: 0x2a2c2e, calCol: 0xd0a020,
  stats: { ch: 1244, kmh: 435, kg: 1244, s100: 2.7, mot: 'V8 7,0 l biturbo' }, game: { maxV: 91, acc: 39 },
  rf: .38, rr: .22, Pz: 1, P: mid({ L: 4.66, W: 1.95, wb: 2.65, ff: 1.05, nose: .44, cowl: .84, deck: .92, tail: .88, roof: 1.13, ws: .7, rf0: .2, rf1: -.42, cb: -1.0, fF: .15, fR: .1, cw: .62 }),
  recipe(K) {
    R.canopy(K, { ws: .7, rf0: .2, rf1: -.42, cb: -1.0, roofM: 'paint' });
    K.ellAt('lens', 'F', .45, [.6, .6, 2.02], .17, .11, { rot: -.3, n: 2.2 }); K.ellAt('lamp', 'F', .45, [.6, .6, 2.02], .07, .06, { off: .008 }); K.ellAt('head', 'F', .45, [.6, .55, 2.02], .12, .012, { off: .009, rot: -.3 });
    R.mouth(K, .5, .2, .4); for (const s of [-1, 1]) K.ell('black', 'F', s * .72, .3, .13, .08, { n: 3, mir: false });
    K.ellAt('black', 'T', 0, [0, .8, 1.6], .2, .1, { center: true, mir: false, n: 3 });
    K.dec('black', 'S', [[.1, .42], [.2, .7], [-.3, .74], [-.38, .45]], { rings: 3 }); K.dec('grille', 'S', [[.06, .48], [.13, .66], [-.26, .68], [-.32, .5]], { off: .007 });
    R.door(K, [[.75, .36], [.82, .72], [.4, .98], [-.2, .96], [-.25, .36]]); R.skirt(K, .75, -1.0, .13, .1, 'black');
    R.diffuser(K, -2.2, .72, .3, 5, 'black'); R.roundTails(K, [.55, .76], .76, -2.25, .075); R.exhaust(K, [-.08, .08], .4, -2.3, .055);
    K.wing('black', { span: 1.5, chord: .26, y: 1.08, z: -2.12, ang: .14, plateH: .12 }); R.posts(K, [.4], .9, 1.07, -2.1, 'black');
    R.mirrors(K, .5, .96, .94);
  },
});
// --- SSC Ultimate Aero (noir, bandes blanches) ---
car({ id: 'ssc_aero', name: 'SCC Ultime Aéro', insp: 'SSC Ultimate Aero', years: '2006-2013', price: 1100000, col: 0x0d0e10, accent: 0xf2f2f2,
  L: 4.47, W: 2.08, wb: 2.67, ff: .98, wr: .34, tw: .26, wrR: .36, twR: .335, rim: 'spoke:6:.24:.0', rimCol: 0xc0c4c8, calCol: 0xc81e1e,
  stats: { ch: 1183, kmh: 412, kg: 1250, s100: 2.8, mot: 'V8 6,3 l biturbo' }, game: { maxV: 90, acc: 38 },
  rf: .4, rr: .26, Pz: 1, P: mid({ L: 4.47, W: 2.08, wb: 2.67, ff: .98, nose: .44, cowl: .82, deck: .9, tail: .86, roof: 1.09, ws: .72, rf0: .24, rf1: -.42, cb: -.92, fF: .16, fR: .1, cw: .6 }),
  recipe(K) {
    const t = K.t;
    for (const v of [8.62, 9.18]) K.uv('accent', [[t(2.2), v], [t(-2.2), v], [t(-2.2), v + .2], [t(2.2), v + .2]], { mir: false, off: .01, nt: 60, nv: 2 }); // bandes blanches
    R.canopy(K, { ws: .72, rf0: .24, rf1: -.42, cb: -.92, roofM: 'paint' });
    K.ellAt('lens', 'F', .5, [.62, .6, 1.9], .2, .1, { rot: -.25, n: 2.1 }); K.ellAt('head', 'F', .5, [.62, .6, 1.9], .1, .05, { off: .009, rot: -.25 });
    R.mouth(K, .55, .2, .38); for (const s of [-1, 1]) K.ell('grille', 'F', s * .76, .3, .13, .07, { n: 3, mir: false });
    K.dec('black', 'S', [[-.2, .48], [-.15, .74], [-.7, .78], [-.82, .5]], { rings: 3 }); R.door(K, [[.78, .36], [.84, .72], [.4, .96], [-.12, .92], [-.15, .36]]);
    R.skirt(K, .78, -1.0, .13, .1);
    R.diffuser(K, -2.1, .72, .26, 5, 'black'); R.roundTails(K, [.6, .8], .72, -2.15, .065); R.exhaust(K, [-.1, .1], .38, -2.18, .06);
    K.wing('paint', { span: 1.4, chord: .2, y: .95, z: -2.05, ang: .06, plates: false });
    R.mirrors(K, .55, .95, 1.0);
  },
});
// --- Ford Mustang large (moteur avant, aileron GT) ---
car({ id: 'fd_mustang', name: 'Mustango GT large', insp: 'Ford Mustang GT (kit large)', years: '2015-2023', price: 95000, dealer: 'hyper', col: 0xf2f2f0, accent: 0x15171a,
  L: 4.82, W: 2.02, wb: 2.72, ff: .92, wr: .36, tw: .29, wrR: .37, twR: .33, rim: 'spoke:5:.3:.0', rimCol: 0x8a8e92, calCol: 0xc81e1e,
  stats: { ch: 460, kmh: 250, kg: 1720, s100: 4.3, mot: 'V8 5,0 l atmosphérique' }, game: { maxV: 76, acc: 32 },
  rf: .24, rr: .2, rvF: .55, Pz: 1,
  P: { // moteur avant : long capot, cabine en arrière, poupe fastback
    yb: [[-2.41, .34], [-2.1, .2], [0, .16], [2.0, .18], [2.41, .26]],
    hw: [[-2.41, .9], [-1.9, .99], [-1.44, 1.01], [-.9, .965], [0, .94], [.9, .965], [1.42, 1.0], [1.9, .97], [2.25, .9], [2.41, .82]],
    ysh: [[-2.41, .7], [-1.44, .66], [0, .6], [1.42, .66], [2.41, .5]],
    yt: [[-2.41, .92], [-2.2, .98], [-1.6, .99], [-1.15, .98], [.95, .97], [1.6, .94], [2.15, .88], [2.41, .66]],
    fe: [[-2.41, .02], [-1.44, .07], [-.8, .02], [.9, .0], [1.42, .05], [2.2, .04], [2.41, .0]],
    cab: [[-2.5, 0], [-1.2, 0], [-.9, .14], [-.45, .33], [-.1, .4], [.3, .38], [.7, .2], [.95, 0], [2.5, 0]],
    cw: [[-2.4, .68], [0, .7], [2.4, .68]],
  },
  recipe(K) {
    const t = K.t;
    canopy(K, { ws0: t(.95), ws1: t(.32), r0: t(-.35), r1: t(.33), bk0: t(-1.12), sw0: t(.82), sw1: t(-.62), sw2: t(-.25), side: [6.5, 8.35], roofM: 'paint' });
    // calandre trapézoïdale, phares effilés, bossage de capot
    K.dec('black', 'F', [[-.5, .44], [.5, .44], [.58, .7], [-.58, .7]], { center: true, mir: false, rings: 3, round: 1 }); K.ell('grille', 'F', 0, .57, .48, .1, { center: true, mir: false, n: 6 });
    K.polyAt('lens', 'F', .2, [[.6, .74, 2.3], [.9, .72, 2.15], [.92, .66, 2.12], [.64, .68, 2.32]], { round: 1 }); K.polyAt('head', 'F', .2, [[.64, .735, 2.3], [.88, .715, 2.15], [.89, .7, 2.14], [.66, .715, 2.31]], { round: 1, off: .009 });
    K.ell('black', 'F', 0, .28, .7, .08, { center: true, mir: false, n: 4 }); for (const s of [-1, 1]) K.ell('black', 'F', s * .74, .38, .1, .07, { mir: false, n: 3 });
    K.uv('black', [[t(1.75), 8.6], [t(1.35), 8.6], [t(1.35), 8.75], [t(1.75), 8.75]], { off: .008, nt: 3, nv: 2 }); // ouïes de capot
    K.geo('paint', K.sph(.24, .03, .6, 0, .975, 1.5));
    K.dec('black', 'S', [[-.95, .52], [-.9, .66], [-1.15, .66], [-1.2, .52]], { rings: 3 });
    R.door(K, [[1.0, .4], [1.0, .86], [-.2, .9], [-.2, .4]]); R.skirt(K, .95, -1.0, .15, .1);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.ellAt('tail', 'B', 0, [s * (.6 + i * .09), .84, -2.38], .03, .07, { n: 4, mir: false, off: .007 }); // trois barres verticales
    K.ell('black', 'B', 0, .82, .45, .07, { center: true, mir: false, n: 5 });
    R.diffuser(K, -2.3, .75, .22, 5, 'black'); R.exhaust(K, [-.55, -.42, .42, .55], .32, -2.38, .045);
    K.splitter('black', { y: .17, ext: .08, z1: 2.05, w: .9 });
    K.wing('black', { span: 1.75, chord: .3, y: 1.32, z: -2.05, ang: .14, plateH: .18 }); R.posts(K, [.45], 1.0, 1.31, -2.02, 'black');
    R.mirrors(K, .7, 1.12, .98);
  },
});

// ================================================================ motos et side-car (lofts de sections superellipses)
// st : { z: [z0, z1], yc, hw, ht, hb, x?, n? } ; chaque champ = nombre ou clés [[z, v], ...]
function loft(st, ns = 28, nr = 28) {
  const [z0, z1] = st.z, yc = curve(st.yc), hw = curve(st.hw), ht = curve(st.ht), hb = curve(st.hb ?? st.ht), xc = curve(st.x ?? 0), nn = curve(st.n ?? 2.4);
  const P = [], I = [];
  for (let i = 0; i <= ns; i++) {
    const u = i / ns, z = z0 + (z1 - z0) * (.5 - .5 * Math.cos(u * Math.PI)); // plus de sections aux bouts
    const n = nn(z), w = Math.max(.002, hw(z)), a_ = Math.max(.002, ht(z)), b_ = Math.max(.002, hb(z)), y0 = yc(z), x0 = xc(z);
    for (let j = 0; j < nr; j++) { const a = j / nr * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      P.push(x0 + Math.sign(c) * Math.abs(c) ** (2 / n) * w, y0 + Math.sign(s) * Math.abs(s) ** (2 / n) * (s > 0 ? a_ : b_), z); }
  }
  for (let i = 0; i < ns; i++) for (let j = 0; j < nr; j++) { const a = i * nr + j, b = i * nr + (j + 1) % nr, c = a + nr, d = b + nr; I.push(a, b, c, b, d, c); }
  // bouchons
  const cap = (i, front) => { const k = P.length / 3; let cx = 0, cy = 0, cz = 0; for (let j = 0; j < nr; j++) { cx += P[(i * nr + j) * 3]; cy += P[(i * nr + j) * 3 + 1]; cz += P[(i * nr + j) * 3 + 2]; } P.push(cx / nr, cy / nr, cz / nr);
    for (let j = 0; j < nr; j++) { const a = i * nr + j, b = i * nr + (j + 1) % nr; if (front === (z1 > z0)) I.push(k, a, b); else I.push(k, b, a); } };
  cap(0, false); cap(ns, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g;
}
// tube entre deux points
function rod(a, b, r, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
  const g = new THREE.CylinderGeometry(r, r, l, seg); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyQuaternion(q); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g;
}

const BCACHE = new Map();
function bikeKit(sp) {
  if (BCACHE.has(sp.id)) return BCACHE.get(sp.id);
  const G = {}, add = (m, g) => { (G[m] = G[m] || []).push(g); };
  sp.parts({ add, loft, rod, box, cyl, sph: ell, xf });
  const groups = {}; for (const [m, l] of Object.entries(G)) groups[m] = merge(l);
  const kit = { groups }; BCACHE.set(sp.id, kit); return kit;
}
function buildBike(sp, color) {
  const kit = bikeKit(sp), sm = shared();
  const g = new THREE.Group(), chassis = new THREE.Group(); g.add(chassis);
  const paint = carPaint(color);
  const headM = new THREE.MeshStandardMaterial({ color: 0xc8d0d8, emissive: 0xfff4e0, emissiveIntensity: 0, roughness: .1, metalness: .7, envMap: ENVTEX.tex || null });
  const tailM = new THREE.MeshStandardMaterial({ color: 0x7a0a0a, emissive: 0xff1a1a, emissiveIntensity: .3, roughness: .25 });
  const pick = m => m === 'paint' ? paint : m === 'head' ? headM : m === 'tail' ? tailM : m[0] === '#' ? colMat(parseInt(m.slice(1), 16), 'metal') : m[0] === '%' ? colMat(parseInt(m.slice(1), 16), 'matte') : sm[m] || sm.black;
  let shell = null;
  for (const [m, geo] of Object.entries(kit.groups)) {
    const o = new THREE.Mesh(m === 'paint' ? geo.clone() : geo, pick(m)); o.castShadow = m === 'paint' || m === 'black' || m === 'engine'; chassis.add(o);
    if (m === 'paint') { shell = o; geo.userData.orig = null; o.geometry.userData.orig = o.geometry.attributes.position.array.slice(); }
  }
  const wheels = [], rimM = colMat(sp.rimCol, sp.rimMatte ? 'matte' : 'metal'), calM = sp.calCol ? colMat(sp.calCol, 'metal') : null;
  for (const W of sp.wheels) {
    const w = makeWheel(W.r, W.w, W.rim || sp.rim, rimM, W.cal === false ? null : calM, 1, { kr: .48, noDisc: W.noDisc });
    w.position.set(W.x || 0, W.r, W.z); if (W.spare) { w.rotation.y = Math.PI / 2; w.position.y = W.y; chassis.add(w); } else { g.add(w); wheels.push(w); }
  }
  const smoke = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0, depthWrite: false })); smoke.position.set(0, .8, -.5); chassis.add(smoke);
  return { g, chassis, shell: shell || chassis.children[0], wheels, headM, tailM, smoke, paint, M: MODELS[sp.id], bike: true };
}

// sportive moderne : carénage intégral, phares en fente, fourche dorée, bras oscillant alu
function sportParts(o) {
  const F = o.wb / 2, rF = o.rF, rR = o.rR;
  return T => {
    const { add, loft, rod, box, cyl, sph } = T;
    // tête de fourche
    add('paint', loft({ z: [.28, F + .24], yc: [[.28, .78], [.5, .82], [F + .02, .85], [F + .24, .81]], hw: [[.28, .2], [.45, .23], [F - .05, .17], [F + .15, .08], [F + .24, .02]], ht: [[.28, .14], [.5, .16], [F + .02, .1], [F + .24, .02]], hb: [[.28, .26], [.5, .22], [F + .02, .09], [F + .24, .03]], n: 2.6 }));
    // flancs et sabot
    add('paint', loft({ z: [-.22, .5], yc: [[-.22, .58], [0, .55], [.3, .56], [.5, .66]], hw: [[-.22, .08], [-.05, .15], [.3, .18], [.5, .19]], ht: [[-.22, .1], [0, .16], [.3, .18], [.5, .14]], hb: [[-.22, .08], [0, .2], [.3, .24], [.5, .14]], n: 3.4 }));
    add(o.belly || 'black', loft({ z: [-.16, .34], yc: [[-.16, .32], [.34, .36]], hw: [[-.16, .1], [.1, .14], [.34, .13]], ht: .08, hb: [[-.16, .06], [.1, .14], [.34, .08]], n: 3 })); // sabot
    // réservoir
    add('paint', loft({ z: [-.14, .4], yc: [[-.14, .86], [.12, .92], [.4, .9]], hw: [[-.14, .13], [.12, .2], [.4, .17]], ht: [[-.14, .06], [.12, .11], [.4, .07]], hb: .14, n: 2.4 }));
    // selle et coque arrière effilée
    add('leather', loft({ z: [-.5, -.08], yc: [[-.5, .9], [-.08, .84]], hw: [[-.5, .09], [-.3, .12], [-.08, .14]], ht: .045, hb: .05, n: 3 }));
    add('paint', loft({ z: [-1.0, -.3], yc: [[-1.0, .97], [-.6, .91], [-.3, .84]], hw: [[-1.0, .03], [-.85, .07], [-.55, .1], [-.3, .14]], ht: [[-1.0, .02], [-.6, .05], [-.3, .05]], hb: [[-1.0, .03], [-.7, .1], [-.3, .13]], n: 2.3 }));
    add('tail', sph(.05, .018, .03, 0, .975, -.99)); add('redLens', sph(.065, .025, .05, 0, .965, -.97));
    add('black', box(.2, .15, .015, 0, .6, -1.02, -.3)); add('black', rod([0, .93, -.9], [0, .62, -1.0], .02)); // support de plaque
    // bulle
    add('glass', loft({ z: [F - .15, .3], yc: [[F - .15, .98], [.3, 1.13]], hw: [[F - .15, .1], [.3, .19]], ht: .012, hb: .012, n: 3 }));
    // optiques
    if (o.face === 'r7') {
      add('black', sph(.07, .06, .05, 0, .8, F + .16)); add('head', sph(.042, .04, .03, 0, .8, F + .19)); add('chrome', sph(.05, .048, .02, 0, .8, F + .18));
      for (const s of [-1, 1]) add('drl', box(.08, .01, .03, s * .08, .86, F + .12, 0, s * .35, s * .25));
    } else {
      add('black', sph(.05, .04, .04, 0, .81, F + .17));
      for (const s of [-1, 1]) { add('lens', sph(.06, .024, .05, s * .085, .845, F + .13)); add('head', sph(.045, .014, .045, s * .087, .846, F + .14)); add('drl', box(.06, .006, .02, s * .09, .83, F + .145, 0, s * .4, s * .2)); }
    }
    for (const s of [-1, 1]) { add('black', sph(.02, .08, .16, s * .185, .6, .28)); add('grille', sph(.016, .055, .12, s * .19, .6, .28)); } // ouïes latérales
    // cadre alu, bras oscillant, moteur
    for (const s of [-1, 1]) { add('alu', rod([s * .16, .86, .5], [s * .2, .62, -.1], .035)); add('alu', rod([s * .2, .62, -.1], [s * .15, .48, -.2], .03));
      add('alu', rod([s * .13, .46, -.2], [s * .13, rR, -F], .032)); add('black', rod([s * .2, .5, -.32], [s * .26, .52, -.36], .012)); }
    add('engine', box(.34, .34, .42, 0, .42, .08)); add('engine', cyl(.08, .08, .3, 0, .3, .2, 0, 0, Math.PI / 2, 12));
    add('black', rod([-.12, .4, -.18], [-.12, rR, -F], .012)); // chaîne
    // fourche dorée, tés, guidons bracelets
    const rk = .42, top = [0, rF + .7 * Math.cos(rk), F - .7 * Math.sin(rk)];
    for (const s of [-1, 1]) { add(o.fork || '#c8a040', rod([s * .1, top[1] - .2, top[2] + .2 * Math.tan(rk)], [s * .1, rF + .05, F - .02], .026)); add('black', rod([s * .1, top[1], top[2]], [s * .1, top[1] - .2, top[2] + .2 * Math.tan(rk)], .03));
      add('black', rod([s * .1, top[1] - .02, top[2]], [s * .3, top[1] - .03, top[2] - .06], .014)); add('rubber', rod([s * .26, top[1] - .03, top[2] - .05], [s * .34, top[1] - .035, top[2] - .07], .02));
      add('black', rod([s * .2, .92, .62], [s * .27, .97, .6], .008)); add('black', sph(.06, .035, .03, s * .3, .98, .6)); }
    add('black', box(.24, .03, .1, 0, top[1], top[2]));
    // garde-boue avant
    add('paint', loft({ z: [F - .3, F + .3], x: 0, yc: [[F - .3, rF + .2], [F, rF + .345], [F + .3, rF + .2]], hw: .07, ht: .015, hb: .015, n: 2.5 }));
    add('black', loft({ z: [-F - .05, -F + .42], yc: [[-F - .05, rR + .3], [-F + .42, rR + .22]], hw: .1, ht: .012, hb: .012, n: 3 }));
    // échappement court sous le moteur (+ silencieux)
    add('steel', rod([.1, .28, .2], [.14, .22, -.15], .04)); add('black', cyl(.085, .075, .28, .17, .3, -.32, Math.PI / 2 + .25, 0, 0, 16)); add('steel', cyl(.05, .05, .02, .17, .335, -.465, Math.PI / 2 + .25, 0, 0, 16));
  };
}
const BIKES = [];
function bikeSpec(o) { BIKES.push(o); SPECS.push(o); return o; }

bikeSpec({ id: 'yam_r1', name: 'Yamoha YZ-R1', insp: 'Yamaha YZF-R1', years: '2020-', price: 24500, dealer: 'moto', bike: true, col: 0x1b3fa0, accent: 0x15171a,
  L: 2.06, W: .69, wb: 1.405, rimCol: 0x1b3fa0, calCol: 0xc8c8c8, rim: 'spoke:5:.2:.0',
  stats: { ch: 200, kmh: 299, kg: 201, s100: 3.0, mot: '4 cylindres 998 cm³ « crossplane »' }, game: { maxV: 83, acc: 36 },
  wheels: [{ r: .3, w: .12, z: .7025 }, { r: .315, w: .19, z: -.7025 }],
  parts: sportParts({ wb: 1.405, rF: .3, rR: .315, face: 'r1' }),
});
bikeSpec({ id: 'yam_r7', name: 'Yamoha YZ-R7', insp: 'Yamaha YZF-R7', years: '2021-', price: 11900, dealer: 'moto', bike: true, col: 0x2a50b8, accent: 0x15171a,
  L: 2.07, W: .7, wb: 1.395, rimCol: 0x2a50b8, calCol: 0xc8c8c8, rim: 'spoke:5:.2:.0',
  stats: { ch: 73, kmh: 220, kg: 188, s100: 3.8, mot: 'bicylindre 689 cm³ CP2' }, game: { maxV: 62, acc: 30 },
  wheels: [{ r: .3, w: .12, z: .6975 }, { r: .31, w: .18, z: -.6975 }],
  parts: sportParts({ wb: 1.395, rF: .3, rR: .31, face: 'r7', belly: 'paint' }),
});
// side-car d'époque : flat-twin, fourche à parallélogramme, roues à rayons, nacelle torpille et roue de secours
bikeSpec({ id: 'sidecar', name: 'Side-car d’antan 750', insp: 'side-car des années 1940 (flat-twin)', years: '1941', price: 28000, dealer: 'moto', bike: true, noLean: true, col: 0x3b4430, accent: 0x111111,
  L: 2.4, W: 1.65, wb: 1.42, rimCol: 0x9aa0a6, rim: 'wire:36', calCol: null,
  stats: { ch: 26, kmh: 95, kg: 420, s100: 25, mot: 'flat-twin 746 cm³' }, game: { maxV: 28, acc: 14 },
  wheels: [{ r: .34, w: .1, z: .71, noDisc: true }, { r: .34, w: .1, z: -.71, noDisc: true }, { r: .34, w: .1, z: -.1, x: .95, noDisc: true }, { r: .34, w: .1, z: -1.0, x: .83, y: .6, spare: true, noDisc: true }],
  parts(T) {
    const { add, loft, rod, box, cyl, sph } = T;
    add('paint', loft({ z: [-.1, .5], yc: [[-.1, .9], [.2, .96], [.5, .92]], hw: [[-.1, .1], [.2, .15], [.5, .1]], ht: [[-.1, .05], [.2, .09], [.5, .05]], hb: .1, n: 2.2 })); // réservoir
    add('chrome', sph(.035, .035, .035, 0, 1.05, .25)); add('black', box(.02, .06, .24, .15, .96, .2)); add('black', box(.02, .06, .24, -.15, .96, .2));
    // moteur flat-twin : cylindres à ailettes qui dépassent des deux côtés
    add('alu', box(.28, .26, .4, 0, .42, .12));
    for (const s of [-1, 1]) { add('engine', cyl(.085, .085, .2, s * .24, .46, .22, 0, 0, Math.PI / 2, 14)); for (let i = 0; i < 6; i++) add('alu', cyl(.11, .11, .012, s * (.17 + i * .03), .46, .22, 0, 0, Math.PI / 2, 14));
      add('alu', box(.07, .16, .18, s * .37, .46, .22)); add('chrome', rod([s * .3, .4, .3], [s * .22, .26, .0], .022)); add('chrome', rod([s * .22, .26, .0], [s * .2, .3, -.55], .022)); add('chrome', cyl(.05, .05, .4, s * .2, .32, -.7, Math.PI / 2 - .1, 0, 0, 12)); }
    // cadre en tubes
    for (const s of [-1, 1]) { add('black', rod([s * .06, .95, .55], [s * .1, .3, .1], .02)); add('black', rod([s * .1, .3, .1], [s * .1, .3, -.4], .02)); add('black', rod([s * .1, .3, -.4], [s * .08, .34, -.71], .02)); add('black', rod([s * .06, .95, .55], [s * .08, .8, -.4], .02)); add('black', rod([s * .08, .8, -.4], [s * .08, .34, -.71], .02)); }
    // selle solo à ressorts et coussin passager
    add('leather', sph(.15, .045, .17, 0, .86, -.2)); for (const s of [-1, 1]) add('chrome', cyl(.025, .025, .14, s * .08, .78, -.32, 0, 0, 0, 8));
    add('leather', box(.24, .05, .26, 0, .82, -.62));
    // garde-boue profonds
    add('paint', loft({ z: [.4, 1.05], yc: [[.4, .62], [.72, .73], [1.05, .5]], hw: .07, ht: .03, hb: .03, n: 3 }));
    add('paint', loft({ z: [-1.06, -.38], yc: [[-1.06, .45], [-.72, .74], [-.38, .66]], hw: .08, ht: .03, hb: .03, n: 3 }));
    add('tail', sph(.035, .03, .02, 0, .66, -1.02)); add('black', box(.16, .1, .012, 0, .55, -1.04, -.4));
    // fourche à parallélogramme, phare rond, guidon large
    for (const s of [-1, 1]) { add('black', rod([s * .07, .34, .71], [s * .07, 1.0, .5], .022)); add('black', rod([s * .07, .5, .7], [s * .07, .95, .56], .015)); }
    add('black', sph(.12, .12, .1, 0, .98, .66)); add('head', cyl(.095, .095, .02, 0, .98, .755, Math.PI / 2, 0, 0, 20)); add('chrome', cyl(.105, .105, .015, 0, .98, .75, Math.PI / 2, 0, 0, 20));
    add('chrome', rod([-.38, 1.1, .45], [.38, 1.1, .45], .016)); for (const s of [-1, 1]) add('rubber', rod([s * .3, 1.1, .45], [s * .4, 1.1, .44], .022));
    // nacelle torpille (côté droit)
    const X = .95;
    add('paint', loft({ z: [-.85, .9], x: X - .12, yc: [[-.85, .62], [-.4, .64], [.3, .62], [.9, .52]], hw: [[-.85, .16], [-.5, .3], [.2, .28], [.6, .18], [.9, .03]], ht: [[-.85, .14], [-.4, .22], [.3, .2], [.9, .04]], hb: [[-.85, .14], [-.4, .22], [.3, .18], [.9, .04]], n: 2.3 }));
    add('black', sph(.22, .03, .28, X - .12, .86, -.28)); add('leather', sph(.2, .11, .05, X - .12, .92, -.52)); // ouverture et dossier
    add('glass', box(.4, .16, .01, X - .12, .92, .14, -.5)); add('chrome', rod([X - .32, .84, .17], [X + .08, .84, .17], .008));
    add('paint', loft({ z: [-.5, .3], x: X, yc: [[-.5, .5], [-.1, .74], [.3, .52]], hw: .07, ht: .025, hb: .025, n: 3 })); // garde-boue de nacelle
    add('chrome', rod([X - .12, .62, -.85], [X - .12, .66, -1.04], .02)); // support de roue de secours
    for (const [a, b] of [[[.1, .3, .4], [X - .3, .45, .45]], [[.1, .3, -.5], [X - .3, .45, -.55]], [[.08, .8, -.4], [X - .3, .7, -.3]], [[X - .1, .3, -.1], [X + .05, .34, -.1]]]) add('black', rod(a, b, .022));
  },
});
for (const b of BIKES) b.make = (sp, color) => buildBike(sp, color);

// Modèles du showroom Auto-Toledo · géométries V2 de la démo.
const featured=[
 {id:'arancio_x',L:4.92,W:2.05,wb:2.79,ff:1.02,wr:.355,tw:.264,wrR:.373,twR:.335,rim:'y:5:.15',rimCol:0x242529,calCol:0xf09221,col:0xe85218,col2:0x251712,accent:0x151517,nose:.54,cowl:.89,deck:.89,tail:.84,roof:1.16,ws:.81,rf0:.23,rf1:-.52,cb:-1.23,fF:.12,fR:.095,cw:.63,noseW:.99,shN:.36,shM:.54,shR:.69, tailW:.98,rf:.22,rr:.23},
 {id:'argent_rs',L:4.58,W:1.98,wb:2.46,ff:1.03,wr:.348,tw:.267,wrR:.364,twR:.335,rim:'spoke:10:.13:.06',rimCol:0xab2327,calCol:0xa49662,col:0xe1dfd4,accent:0xb12332,nose:.70,cowl:.95,deck:.93,tail:.78,roof:1.28,ws:.93,rf0:.32,rf1:-.32,cb:-1.82,fF:.14,fR:.115,cw:.67,noseW:.93,shN:.48,shF:.63,shR:.68,rf:.25,rr:.21},
 {id:'azur_h6',L:5.18,W:2.10,wb:2.98,ff:1.14,wr:.355,tw:.287,wrR:.369,twR:.321,rim:'blade:5:.17',rimCol:0x8ba3b7,calCol:0xdb4497,col:0x0745c6,accent:0xdc4a8d,col2:0x18386f,nose:.53,cowl:.80,deck:.79,tail:.71,roof:1.065,ws:.64,rf0:.16,rf1:-.56,cb:-1.35,fF:.22,fR:.20,cw:.56,noseW:1.01,shF:.53,shR:.59,rf:.25,rr:.27},
];
for(const o of featured)car({...o,name:o.id,Pz:1,P:mid(o),rvF:.76,rvR:.67,recipe(K){
 const opts={mir:false,center:true,sharp:true,rings:3};
 const t=K.t, isRS=o.id==='argent_rs', az=o.id==='azur_h6';
 R.canopy(K,{ws:o.ws,rf0:o.rf0,rf1:o.rf1,cb:o.cb,roofM:isRS?'carbon':'paint',side:az?[6.7,8.45]:[6.55,8.35]});
 R.mirrors(K,o.ws-.22,az?.91:1.01,.97,isRS?'carbon':'paint');
 R.door(K,[[.98,.31],[.99,.61],[o.ws-.14,.85],[-.16,.94],[-.65,.81],[-.77,.50],[-.72,.32],[.98,.31]]);
 R.skirt(K,1.0,-1.13,.145,.17);
 R.diffuser(K,-o.L/2,.81,.29,az?7:5);
 K.splitter('carbon',{y:.17,ext:.065,z1:o.L/2-.53,w:.93});
 if(isRS){
   R.mouth(K,.67,.22,.48);
   K.ell('lens','F',.70,1.77,.155,.23,{pitch:1.05,rot:.16});
   K.ell('head','F',.70,1.77,.103,.175,{pitch:1.05,rot:.16,off:.009});
   for(const x of [-.035,.035])for(const y of [-.062,.065])K.ell('drl','F',.70+x,1.77+y,.022,.022,{pitch:1.05,off:.013});
   K.ell('carbon','T',.29,1.30,.13,.26,{n:3,rot:.16});
   K.dec('grille','F',[[.74,.25],[.9,.27],[.9,.46],[.76,.4]],{sharp:true,rings:3});
   K.dec('black','S',[[-.72,.45],[-.69,.72],[-.82,.8],[-.94,.69],[-.92,.50]],{round:1});
   K.line('accent','S',[[.98,.36],[.32,.35],[-.67,.38]],{w:.064,off:.008});
   K.wing('carbon',{span:1.81,chord:.37,y:1.42,z:-1.91,ang:.095,bend:.025,plateH:.17});
   R.swan(K,.53,-1.63,.94,-1.94,1.42);R.exhaust(K,[-.09,.09],.34,-2.20,.06);
   R.barTail(K,.22,.86,.72,.032);
 }else{
   const mouth=az?[[.09,.24],[.76,.23],[.92,.48],[.58,.50],[.12,.43]]:[[.15,.23],[.87,.23],[.89,.43],[.70,.50],[.28,.41]];
   K.dec('black','F',mouth,{sharp:true,rings:5});
   K.dec('grille','F',mouth.map(([x,y])=>[x*.92+.025,y*.79+.065]),{sharp:true,rings:4,off:.009});
   if(az){
    K.line('drl','F',[[.08,.505],[.47,.548],[.78,.625],[.96,.69]],{w:.034,off:.018});
    K.ell('black','T',.43,1.11,.14,.32,{rot:.22,n:3});
    K.line('accent','T',[[0,1.52],[0,.45],[0,-.78]],{w:.029,mir:false,off:.015});
    K.dec('black','S',[[.31,.44],[-.02,.63],[-.54,.78],[-1.05,.64],[-1.07,.40]],{round:1});
    K.wing('carbon',{span:1.72,chord:.33,y:.99,z:-2.17,ang:.115,plates:true,plateH:.14});
    R.posts(K,[.62],.74,1.01,-2.13);
   }else{
    K.dec('lens','F',[[.42,.455],[.76,.472],[.93,.62],[.82,.67],[.61,.53]],{sharp:true,off:.009});
    for(const arm of [[[.47,.48],[.72,.53],[.94,.65]],[[.72,.53],[.88,.44]],[[.72,.53],[.73,.62]]])K.line('drl','F',arm,{w:.027,off:.015});
    K.dec('black','S',[[.05,.47],[-.12,.67],[-.77,.85],[-.98,.72],[-.87,.48]],{sharp:true,rings:4});
    R.exhaust(K,[-.14,.14],.68,-2.40,.069);
   }
   K.line('tail','B',[[.22,.66],[.58,.68],[.85,.71]],{w:.044,off:.014});
 }
}});
const structure=[
 ['ford_gt_3d',4.78,2.01,2.71,1.03,.53,.81,.78,.73,1.10,.74,.19,-.42,-1.16,0x1850a1,0xdce3f3],
 ['c8_z06_3d',4.69,2.03,2.72,1.03,.54,.92,.92,.82,1.22,.88,.35,-.32,-1.28,0xe3b91f,0x17191c],
 ['viper_acr_3d',4.46,1.96,2.51,.93,.57,.91,.87,.77,1.19,.49,.04,-.72,-1.38,0xb2b6bf,0xb51625],
 ['p1_3d',4.59,1.95,2.67,.99,.48,.78,.85,.72,1.14,.83,.27,-.45,-1.30,0xf28715,0x161b20],
 ['evija_3d',4.46,2.00,2.74,.89,.51,.79,.83,.83,1.10,.78,.24,-.46,-1.27,0x396551,0xa8e542],
 ['huayra_3d',4.60,2.04,2.80,.94,.51,.88,.87,.79,1.16,.68,.20,-.44,-1.34,0x797e89,0xce3737],
 ['valkyrie_3d',4.51,2.00,2.73,.88,.49,.73,.76,.72,1.05,.66,.22,-.50,-1.20,0x172831,0xd0ed45],
 ['amg_one_3d',4.76,2.01,2.72,1.01,.50,.80,.83,.76,1.16,.71,.19,-.47,-1.24,0x887f7d,0x05b5a3]
];
for(const [i,r] of structure.entries()){
 const [id,L,W,wb,ff,nose,cowl,deck,tail,roof,ws,rf0,rf1,cb,col,accent]=r;
 const o={L,W,wb,ff,nose,cowl,deck,tail,roof,ws,rf0,rf1,cb,cw:i===6?.52:i===2?.63:.61,
  fF:[.13,.12,.13,.14,.16,.12,.22,.15][i],fR:i===6?.20:.11,hwW:W*[.39,.46,.47,.435,.46,.445,.395,.432][i],noseW:[.96,.97,.96,.99,.95,.94,.96,.98][i],
  tailW:i===4?1:.93,ybF:.19,shN:i===2?.39:.33};
 const two=i===0||i===2||i===5;
 car({...o,id,col,accent,name:id,Pz:1,P:mid(o),wr:i===2?.343:.353,tw:.272,wrR:.371,twR:.332,rf:.24,rr:.20,rvF:.69,rvR:.67,
  rim:['y:5:.19','spoke:10:.14:.04','y:5:.18','spoke:8:.13:.04','spoke:10:.13:.04','spoke:10:.15:.04','y:7:.13','spoke:10:.11:.04'][i],
  rimCol:[0x323842,0x1e2227,0x242930,0x262427,0xa2a8af,0xb9bbc4,0x232527,0x263238][i],calCol:accent,recipe(K){ const t=K.t;
  R.canopy(K,{ws,rf0,rf1,cb,roofM:two?'paint':'carbon',side:i===6?[6.8,8.4]:[6.50,8.35]});
  R.mirrors(K,ws-.25,roof-.14,.965,i===5?'paint':'carbon');
  R.door(K,[[ws+.22,.31],[ws+.18,.62],[ws-.14,.86],[-.14,.94],[-.66,.82],[-.72,.49],[-.64,.30],[ws+.22,.31]]);
  R.skirt(K,1.07,-1.26,.145,.16);R.diffuser(K,-L/2,.85,.28,i===2?7:5);
  K.splitter('carbon',{y:.17,ext:i===2?.10:.056,z1:L/2-.62,w:.94});
  const sides=[[[.61,.47],[.67,.74],[-.58,.83],[-.85,.69],[-.95,.49]],
    [[-.12,.48],[-.12,.77],[-.65,.89],[-.79,.78],[-.74,.48]],
    [[.84,.37],[.81,.54],[.6,.55],[.50,.39]],
    [[.13,.48],[.35,.73],[-.46,.94],[-.90,.76],[-1.05,.46],[-.68,.39]],
    [[.05,.48],[-.03,.67],[-.48,.77],[-.80,.72],[-.86,.5]],
    [[-.33,.44],[-.33,.65],[-.63,.76],[-.89,.69],[-.93,.45]],
    [[.34,.27],[.51,.47],[-.75,.64],[-1.08,.53],[-1.05,.31]],
    [[.18,.38],[.38,.62],[-.61,.79],[-.92,.70],[-.98,.42]]][i];
  K.dec('black','S',sides,{round:i===1||i===2?1:2,rings:5,off:.01});
  const mouth=i===2?.66:i===6?.31:.55; R.mouth(K,mouth,.235,i===2?.49:.42);
  K.dec('grille','F',[[.57,.25],[.87,.245],[.90,.42],[.69,.46]],{sharp:i!==3,rings:4});
  const hx=[.69,.70,.70,.68,.73,.76,.73,.71][i], hy=[.53,.57,.57,.52,.52,.58,.57,.53][i];
  if(i===5){
    for(const [x,y] of [[.66,.65],[.75,.61]]){K.ell('lens','F',x,y,.06,.047,{pitch:.42});K.ell('drl','F',x,y,.032,.026,{pitch:.42,off:.013});}
  }else{
    const pitch=i===2?.64:.44, z=L/2-.28;
    K.ellAt('lens','F',pitch,[hx,hy,z],i===2?.15:.21,i===2?.12:.068,{rot:i===3?.33:-.21,n:2.5});
    K.ellAt('drl','F',pitch,[hx,hy-.018,z],.145,.014,{rot:i===3?.34:-.21,off:.014});
  }
  if(i===0||i===2){
   for(const [v,w] of (i===0?[[8.57,.21],[9.22,.21]]:[[8.65,.57],[8.40,.16]]))
    K.uv(i===2&&w>.5?'carbon':'accent',[[t(L/2-.06),v],[t(-L/2+.13),v],[t(-L/2+.13),v+w],[t(L/2-.06),v+w]],{mir:false,off:.012,nt:42,nv:3});
  }
  if(i===2){K.ell('black','T',0,1.64,.30,.35,{mir:false,n:3,off:.016});}
  if(i===5){R.roundTails(K,[.57,.78],.69,-2.21,.057);for(const y of [.66,.78])R.exhaust(K,[-.078,.078],y,-2.25,.046);}
  else if(i===0){R.roundTails(K,[.72],.67,-2.28,.12);R.exhaust(K,[-.24,.24],.59,-2.28,.07);}
  else if(i===4){
   for(const m of ['black','tail']){
    K.ell(m,'B',.63,.62,m==='black'?.29:.27,m==='black'?.17:.154,{n:3,off:m==='black'?.008:.014,rot:.2});
   }
   K.ell('black','B',.63,.62,.245,.132,{n:3,off:.023,rot:.2});
  }else if(i===3){
   K.line('tail','B',[[.15,.65],[.57,.68],[.86,.77]],{off:.013,w:.026});R.exhaust(K,[0],.65,-2.23,.088);
  }else{K.line('tail','B',[[.28,.67],[.63,.68],[.84,.72]],{off:.013,w:.033});if(i===1)R.exhaust(K,[-.15,-.06,.06,.15],.36,-2.27,.04);}
  if(i===6||i===7){
   K.geo('carbon',K.sph(.17,.087,.36,0,roof-.005,-.49));K.ell('accent','T',.38,1.2,.018,.45,{rot:-.33,off:.012});
   K.geo('carbon',K.box(.026,.17,1.0,0,.89,-1.26,.08));
  }
  if(i!==4){
   const y=roof+[.00,.01,.22,.13,0,.03,.14,.08][i],z=-L/2+.36;
   K.wing('carbon',{span:W*[.78,.80,.94,.88,.65,.68,.91,.83][i],chord:[.22,.31,.36,.26,0,.18,.35,.28][i],y,z,ang:.10,plateH:i===2?.18:.105,plates:i!==5});
   R.posts(K,[i===2?.67:.46],deck-.015,y+.015,z);
  }
 }});
}
// Reprise Chiron : épaules pleines, rayon de nez, pavillon bombé.
const ch=SPECS.find(o=>o.id==='bg_chiron');
const cProfile={L:4.54,W:2.065,wb:2.71,ff:1.03,nose:.626,cowl:.965,deck:1.015,tail:.915,roof:1.285,ws:.73,rf0:.15,rf1:-.53,cb:-1.23,cw:.70,fF:.125,fR:.113,shN:.49,shF:.66,shM:.53,shR:.72,noseW:.965,tailW:.95,ybF:.235,rearCurve:.62};
Object.assign(ch,{L:cProfile.L,W:cProfile.W,wb:cProfile.wb,ff:cProfile.ff,rf:.30,rr:.22,rvF:.36,rvR:.58,col2:0x1e2938,P:mid(cProfile),recipe(K){
 const t=K.t;
 R.canopy(K,{ws:.73,rf0:.15,rf1:-.53,cb:-1.23,roofM:'paint',side:[6.44,8.37]});
 const hs=[];for(let i=0;i<=24;i++){const a=i/24*Math.PI;hs.push([Math.cos(a)*.175,.462+Math.sin(a)*.177]);}hs.push([-.157,.232],[.157,.232]);
 K.dec('chrome','F',hs.map(([x,y])=>[x*1.083,y*1.036-.014]),{sharp:true,center:true,mir:false,off:.009,rings:5});
 K.dec('grille','F',hs,{sharp:true,center:true,mir:false,off:.019,rings:5});
 K.dec('black','F',[[.26,.247],[.795,.25],[.894,.399],[.80,.501],[.34,.466]],{round:1,off:.013});
 K.dec('grille','F',[[.31,.267],[.75,.271],[.83,.4],[.75,.463],[.37,.43]],{round:1,off:.021});
 K.dec('lens','F',[[.422,.603],[.605,.643],[.805,.682],[.905,.672],[.816,.585],[.47,.555]],{round:1,off:.012});
 for(let i=0;i<4;i++)K.ell('drl','F',.484+i*.093,.593+i*.015,.028,.019,{rot:.14,off:.021});
 K.dec('black','S',[[-.41,.9],[-.65,.64],[-.55,.445],[-.98,.437],[-1.18,.67],[-1.0,.94]],{round:2,rings:4});
 K.dec('grille','S',[[-.54,.84],[-.685,.64],[-.60,.48],[-.974,.49],[-1.08,.68],[-.953,.87]],{round:2,off:.012});
 K.line('chrome','S',[[.43,1.03],[.08,1.095],[-.315,1.035],[-.53,.88],[-.669,.68],[-.65,.53],[-.472,.422],[-.22,.39],[.29,.392],[.77,.410]],{w:.029,off:.019});
 K.line('black','S',[[.74,.37],[.74,.69],[.41,.911],[.12,.99]],{w:.007,off:.009});
 R.skirt(K,.82,-1.05,.151,.09,'carbon');
 K.splitter('carbon',{y:.177,ext:.036,z1:1.84,w:.88});
 R.diffuser(K,-2.18,.79,.27,5);
 R.barTail(K,-.88,.88,.763,.026);
 for(const y of [.326,.44])R.exhaust(K,[-.123,.123],y,-2.247,.047);
 K.wing('paint',{span:1.48,chord:.25,y:.991,z:-1.96,ang:.021,plates:false});
 K.line('black','T',[[0,1.37],[0,.31],[0,-1.76]],{w:.004,mir:false,off:.008});
 R.mirrors(K,.49,1.015,1.011,'paint');
}});

const toledoSpecNames={
 arancio_x:'Lamborghini Revuelto',argent_rs:'Porsche 911 GT3 RS',azur_h6:'Alpine Alpenglow Hy6',
 ford_gt_3d:'Ford GT',c8_z06_3d:'Chevrolet Corvette C8 Z06',viper_acr_3d:'Dodge Viper ACR',p1_3d:'McLaren P1',
 evija_3d:'Lotus Evija',huayra_3d:'Pagani Huayra',valkyrie_3d:'Aston Martin Valkyrie',amg_one_3d:'Mercedes-AMG ONE'
};
for (const sp of SPECS) if(toledoSpecNames[sp.id]) {
  sp.name=toledoSpecNames[sp.id];sp.price=58000;
  // These are game-native specs, not claims about the road vehicles.
  sp.game={maxV:sp.id==='azur_h6'?83:sp.id==='viper_acr_3d'?79:84,acc:sp.id==='viper_acr_3d'?28:34};
  sp.stats={kg:sp.id==='evija_3d'?1720:1450};
}

// ================================================================ enregistrement dans le jeu
export const HYPER = 'hyper';
for (const sp of SPECS) {
  const xs = sp.L, dealer = sp.dealer || HYPER;
  MODELS[sp.id] = { name: sp.name, shape: null, bike: sp.bike ? 'super' : null, price: sp.price, dealer, col: sp.col, maxV: sp.game.maxV, acc: sp.game.acc * .38 + 2,
    len: xs, wid: sp.W, noLean: !!sp.noLean, brake: sp.bike ? 16 : 18, grip: sp.bike ? 8.8 : 8.6, mass: sp.stats.kg, spec: sp, build: (kind, color) => sp.make ? sp.make(sp, color) : buildCar(sp, color) };
}
if (!DEALERS.some(d => d.id === HYPER)) DEALERS.push({ id: HYPER, name: 'Hypercars du Léman', sub: 'Hypercars d’exception, Mustang large', at: 'flon', dx: 52, dz: 22, col: 0x5bd0ff });
// quelques hypercars croisées dans la circulation (géométrie préparée pendant les temps morts)
const TRAFFIC_SC = ['kg_agera', 'bg_chiron', 'fd_mustang', 'pg_zonda'];
TRAFFIC_KINDS.push(...TRAFFIC_SC);
{ let i = 0; const warm = () => { if (i >= TRAFFIC_SC.length) return; const sp = SPECS.find(s => s.id === TRAFFIC_SC[i++]); try { buildKit(sp); } catch (e) { console.warn('supercars', e); } setTimeout(() => (window.requestIdleCallback || (f => f()))(warm), 1500); }; setTimeout(warm, 8000); }
export const KITS = CACHE;
export function buildModel(id, color) { const sp = SPECS.find(s => s.id === id); return sp && (sp.make ? sp.make(sp, color ?? sp.col) : buildCar(sp, color ?? sp.col)); }
