// v57 : relief des cours, places et jardins lissé avant la pose des routes.
// Le modèle de terrain garde des bosses de 0,5 à 2 m entre les immeubles (vagues claires sur les captures de Toledo).
// On adoucit seulement ces bosses : les pentes générales, les murs de soutènement (écart > 0,9 m) et le sol sous les
// bâtiments restent en place. Les routes sont ensuite calées et découpées par streetGrade / cutTerrain comme avant.
export function smoothUrbanTerrain(W, solidAt, {limit = W.play + 40, sigma = 1.6, cap = .9, passes = 2} = {}) {
  const n = W.n, g = W.grid, H = W.H, r = Math.ceil(sigma * 3), k = [];
  for (let i = -r; i <= r; i++) k.push(Math.exp(-i * i / (2 * sigma * sigma)));
  const ks = k.reduce((a, b) => a + b, 0); for (let i = 0; i < k.length; i++) k[i] /= ks;
  const lo = Math.max(r, Math.floor((W.ring - limit) / g)), hi = Math.min(n - 1 - r, Math.ceil((W.ring + limit) / g));
  // cellules gelées : sous un bâtiment (le pied des façades ne bouge pas)
  const frozen = new Uint8Array(n * n);
  for (let j = lo; j <= hi; j++) for (let i = lo; i <= hi; i++) {
    const x = -W.ring + i * g, z = -W.ring + j * g, h = H[j * n + i];
    if (solidAt(x, z, h + 1.2)) frozen[j * n + i] = 1;
  }
  let changed = 0, maxD = 0;
  const tmp = new Float32Array(n * n), sm = new Float32Array(n * n);
  for (let pass = 0; pass < passes; pass++) {
    tmp.set(H); sm.set(H);
    for (let j = lo; j <= hi; j++) for (let i = lo; i <= hi; i++) { let s = 0; for (let t = -r; t <= r; t++) s += H[j * n + i + t] * k[t + r]; tmp[j * n + i] = s; }
    for (let j = lo; j <= hi; j++) for (let i = lo; i <= hi; i++) { let s = 0; for (let t = -r; t <= r; t++) s += tmp[(j + t) * n + i] * k[t + r]; sm[j * n + i] = s; }
    for (let j = lo; j <= hi; j++) for (let i = lo; i <= hi; i++) {
      const id = j * n + i; if (frozen[id]) continue;
      const d = sm[id] - H[id]; if (Math.abs(d) > cap * 1.6) continue; // mur de soutènement : on garde la marche
      const step = Math.max(-cap, Math.min(cap, d)); if (Math.abs(step) < .02) continue;
      H[id] += step; changed++; maxD = Math.max(maxD, Math.abs(step));
    }
  }
  return { changed, maxD: +maxD.toFixed(2) };
}

// Même lissage pour les villes de la Riviera (grilles {x0,z0,nx,nz,step,h}) ; frozen(i,j) = case sous un bâtiment.
export function smoothGrid(G, frozenFn, {sigma = 1.6, cap = .9, passes = 2} = {}) {
  const nx = G.nx, nz = G.nz, H = G.h, r = Math.ceil(sigma * 3), k = [];
  for (let i = -r; i <= r; i++) k.push(Math.exp(-i * i / (2 * sigma * sigma)));
  const ks = k.reduce((a, b) => a + b, 0); for (let i = 0; i < k.length; i++) k[i] /= ks;
  const frozen = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (frozenFn(i, j)) frozen[j * nx + i] = 1;
  const tmp = new Float32Array(nx * nz), sm = new Float32Array(nx * nz); let changed = 0;
  for (let pass = 0; pass < passes; pass++) {
    tmp.set(H); sm.set(H);
    for (let j = 0; j < nz; j++) for (let i = r; i < nx - r; i++) { let s = 0; for (let t = -r; t <= r; t++) s += H[j * nx + i + t] * k[t + r]; tmp[j * nx + i] = s; }
    for (let j = r; j < nz - r; j++) for (let i = r; i < nx - r; i++) { let s = 0; for (let t = -r; t <= r; t++) s += tmp[(j + t) * nx + i] * k[t + r]; sm[j * nx + i] = s; }
    for (let j = r; j < nz - r; j++) for (let i = r; i < nx - r; i++) { const id = j * nx + i; if (frozen[id]) continue; const d = sm[id] - H[id]; if (Math.abs(d) > cap * 1.6) continue; const st = Math.max(-cap, Math.min(cap, d)); if (Math.abs(st) < .02) continue; H[id] += st; changed++; }
  }
  return changed;
}
export function footprintFrozen(G, buildings) {
  const set = new Uint8Array(G.nx * G.nz);
  const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  for (const b of buildings || []) { const p = b.p; if (!p || p.length < 3) continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let j = Math.max(0, Math.floor((z0 - G.z0) / G.step) - 1); j <= Math.min(G.nz - 1, Math.ceil((z1 - G.z0) / G.step) + 1); j++) for (let i = Math.max(0, Math.floor((x0 - G.x0) / G.step) - 1); i <= Math.min(G.nx - 1, Math.ceil((x1 - G.x0) / G.step) + 1); i++) {
      const x = G.x0 + i * G.step, z = G.z0 + j * G.step; if (inPoly(p, x, z) || inPoly(p, x + 1.5, z) || inPoly(p, x - 1.5, z) || inPoly(p, x, z + 1.5) || inPoly(p, x, z - 1.5)) set[j * G.nx + i] = 1; } }
  return (i, j) => set[j * G.nx + i] === 1;
}
