// v67 : routes planes et continues dans les 5 villes (Lausanne, quartier de la gare, Vevey, Montreux, Villeneuve).
// 1. profil en long lissé sur tout le réseau (les carrefours sont liés : une seule hauteur au croisement),
//    pente générale gardée, bosses de 0,5 à 3 m retirées ;
// 2. le relief est aplani sous l'emprise exacte de la chaussée et des trottoirs, puis raccordé en douceur ;
// 3. sur la Riviera, la chaussée devient une vraie surface (asphalte, bordures, trottoirs, ligne centrale)
//    posée 5 cm au-dessus du sol, et le sol du jeu suit cette surface.
// Coordonnées en mètres. Aucun tracé n'est déplacé : seules les hauteurs changent.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fade = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// genres de voies (données swisstopo / OSM des villes de la Riviera)
export const DRIVE_RE = /primary|secondary|tertiary|residential|service|living|unclassified|trunk|motorway|link|road/;
export const WALK_RE = /footway|path|steps|cycle|track|bridleway/;
const URBAN_RE = /primary|secondary|tertiary|residential|living|unclassified/;

/**
 * Lisse les profils en long et aplanit le relief sous les rues.
 * G : {x0,z0,nx,nz,step,h} (h modifié sur place, hauteurs relatives à la scène)
 * roads : [{p:[[x,z]...], w, side, pin?:(x,z)=>y|null}] (side = largeur de trottoir de chaque côté)
 * opt.height(x,z) : hauteur actuelle du sol (interpolée) ; opt.frozen(i,j) : nœud à ne pas toucher (bâtiment) ;
 * opt.skip(x,z) : zone à laisser telle quelle (sous un pont, quai…)
 */
// distance de chanfrein (2 passes), en mètres, sur place
function chamfer(D, nx, nz, step) {
  const d1 = step, d2 = step * Math.SQRT2;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let v = D[k];
    if (i > 0) v = Math.min(v, D[k - 1] + d1); if (j > 0) { v = Math.min(v, D[k - nx] + d1); if (i > 0) v = Math.min(v, D[k - nx - 1] + d2); if (i < nx - 1) v = Math.min(v, D[k - nx + 1] + d2); } D[k] = v; }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; let v = D[k];
    if (i < nx - 1) v = Math.min(v, D[k + 1] + d1); if (j < nz - 1) { v = Math.min(v, D[k + nx] + d1); if (i < nx - 1) v = Math.min(v, D[k + nx + 1] + d2); if (i > 0) v = Math.min(v, D[k + nx - 1] + d2); } D[k] = v; }
}
export function gradeRoads(G, roads, opt = {}) {
  const { x0, z0, nx, nz, step, h } = G;
  const height = opt.height, spacing = opt.spacing || 2, lambda = opt.lambda ?? .01, maxDev = opt.maxDev ?? 4.5;
  const drop = opt.drop ?? .02, blend = opt.blend ?? 7, coreExtra = opt.coreExtra ?? step * .5;
  // --- échantillons le long des axes
  const S = []; // {x,z,y0,y,r,lam,pin}
  const R = [];
  for (const road of roads) {
    const p = road.p; if (!p || p.length < 2) continue;
    const first = S.length, pts = [];
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue;
      const n = Math.max(1, Math.ceil(L / spacing));
      for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    pts.push(p[p.length - 1]);
    if (pts.length < 2) continue;
    for (const [x, z] of pts) {
      let y0 = height(x, z); if (!Number.isFinite(y0)) y0 = 0;
      const pin = road.pin?.(x, z);
      S.push({ x, z, y0, y: y0, r: R.length, lam: pin != null ? 400 : lambda, pin: pin != null ? pin : null, nb: [] });
      if (pin != null) S[S.length - 1].y0 = pin;
    }
    R.push({ road, first, last: S.length - 1, hw: road.w / 2, side: road.side || 0 });
  }
  if (!S.length) return null;
  // --- liens le long de chaque rue
  for (const r of R) for (let i = r.first + 1; i <= r.last; i++) { S[i].nb.push([i - 1, 1]); S[i - 1].nb.push([i, 1]); }
  // --- liens aux carrefours : un échantillon posé dans la chaussée d'une autre rue prend sa hauteur
  const C = 6, cells = new Map(), ck = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C);
  S.forEach((s, i) => { const k = ck(s.x, s.z); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(i); });
  const near = (x, z, f) => { const gx = Math.floor(x / C), gz = Math.floor(z / C); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = cells.get((gx + a) + ',' + (gz + b)); if (l) for (const i of l) f(i); } };
  let links = 0;
  S.forEach((s, i) => {
    let best = -1, bd = 1e9;
    near(s.x, s.z, j => {
      const t = S[j]; if (t.r === s.r) return;
      const d = Math.hypot(t.x - s.x, t.z - s.z), lim = Math.max(1.6, R[t.r].hw + .4);
      if (d < lim && d < bd && Math.abs(t.y0 - s.y0) < 1.2 + .2 * d) { bd = d; best = j; } // pas de lien entre une rue et le pont qui passe au-dessus
    });
    if (best >= 0) { s.nb.push([best, 6]); S[best].nb.push([i, 6]); links++; }
  });
  // --- lissage (énergie de membrane écrantée) : une pente régulière est gardée telle quelle, les bosses partent
  const iters = opt.iters || 500;
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < S.length; i++) {
      const s = S[i]; if (s.pin != null) { s.y = s.pin; continue; }
      let num = s.lam * s.y0, den = s.lam;
      for (const [j, w] of s.nb) { num += w * S[j].y; den += w; }
      s.y = num / den;
      if (s.y > s.y0 + maxDev) s.y = s.y0 + maxDev; else if (s.y < s.y0 - maxDev) s.y = s.y0 - maxDev;
    }
  }
  // --- index des tronçons pour la hauteur de chaussée
  const SC = 8, seg = new Map();
  const segs = [];
  for (const r of R) if (!r.road.noRaster) for (let i = r.first + 1; i <= r.last; i++) { // tabliers de ponts : liés au réseau mais jamais « posés » sur le relief
    const a = S[i - 1], b = S[i], ext = r.hw + r.side + blend + step;
    const it = { a, b, r }; segs.push(it);
    for (let gz = Math.floor((Math.min(a.z, b.z) - ext) / SC); gz <= Math.floor((Math.max(a.z, b.z) + ext) / SC); gz++)
      for (let gx = Math.floor((Math.min(a.x, b.x) - ext) / SC); gx <= Math.floor((Math.max(a.x, b.x) + ext) / SC); gx++) {
        const k = gx + ',' + gz; let l = seg.get(k); if (!l) seg.set(k, l = []); l.push(it);
      }
  }
  // plus proche tronçon : {y, e (distance au bord de l'emprise), d, r}
  const nearest = (x, z, yHint) => {
    let best = null;
    for (const it of seg.get(Math.floor(x / SC) + ',' + Math.floor(z / SC)) || []) {
      const { a, b, r } = it, ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz || 1;
      const t = clamp(((x - a.x) * ux + (z - a.z) * uz) / l2, 0, 1), d = Math.hypot(x - a.x - ux * t, z - a.z - uz * t);
      const y = mix(a.y, b.y, t), e = d - r.hw;
      let score = e; if (yHint != null && e < r.side) score += Math.abs(y - yHint) > 2.5 ? 50 : 0;
      if (!best || score < best.score) best = { y, e, d, r, score, t, it };
    }
    return best;
  };
  // --- aplanissement du relief sous les emprises
  // v67b : devant les façades, le trottoir reste plat jusqu'au mur (plus de « caillou » de béton qui remonte contre les bâtiments) :
  // le fondu vers le relief d'origine ne se fait plus qu'à l'écart des bâtiments.
  let flat = 0, blended = 0;
  const old = h.slice(), N = nx * nz, E = new Float32Array(N).fill(1e9), T = new Float32Array(N), CR = new Float32Array(N), F = new Uint8Array(N);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * step, z = z0 + j * step;
    const q = nearest(x, z); if (!q) continue;
    const core = q.r.side + coreExtra, e = q.e - core;
    if (e > blend + 6) continue;
    const k = j * nx + i; E[k] = e; T[k] = q.y - drop; CR[k] = core;
    if (opt.skip?.(x, z)) { F[k] = 2; continue; }
    if (opt.frozen?.(i, j)) F[k] = 1;
  }
  // distance (m) au bâtiment le plus proche, limitée à facade + 4 m (chanfrein 2 passes)
  const fac = opt.facade ?? 4.5, lim = fac + 4, D = new Float32Array(N).fill(lim);
  // les murs dessinés sont souvent en retrait de l'empreinte (jusqu'à ~2 m) : la bordure de l'empreinte est traitée comme le trottoir
  const inset = opt.inset ?? 2.4, DI = new Float32Array(N).fill(inset + 1);
  for (let k = 0; k < N; k++) if (F[k] !== 1) DI[k] = 0;
  chamfer(DI, nx, nz, step);
  for (let k = 0; k < N; k++) if (F[k] === 1 && DI[k] <= inset && E[k] < blend + 6) F[k] = 3; // bord d'empreinte : aplani comme devant la façade
  for (let k = 0; k < N; k++) if (F[k] === 1) D[k] = 0;
  chamfer(D, nx, nz, step);
  for (let k = 0; k < N; k++) {
    const e = E[k]; if (e > blend + 6 || F[k] === 2) continue;
    if (F[k] === 1 && e > (opt.frozenCore ?? -CR[k])) continue; // la chaussée elle-même est toujours aplanie ; sous un bâtiment, rien ne bouge
    let f = e <= 0 ? 0 : e >= blend ? 1 : fade(e / blend);
    if (D[k] < lim) { const w = 1 - fade(clamp((e - blend) / 6, 0, 1)); f = mix(f, Math.min(f, fade(Math.max(0, D[k] - fac) / 4)), w); } // près d'une façade : plat jusqu'au mur
    if (f >= 1) continue;
    h[k] = f <= 0 ? T[k] : mix(T[k], old[k], f);
    if (f <= 0) flat++; else blended++;
  }
  return {
    samples: S.length, links, flat, blended, roads: R, segs,
    // hauteur de la chaussée (ou du trottoir si side) au point, sinon null
    roadAt(x, z, side = false) { const q = nearest(x, z); if (!q) return null; return q.e <= (side ? q.r.side : 0) + .05 ? q.y : null; },
    nearest,
    stats() { let m = 0; for (const s of S) m = Math.max(m, Math.abs(s.y - s.y0)); return { maxShift: +m.toFixed(2) }; },
  };
}

/** Mesure des bosses : second écart sur 2 m le long des axes (m). */
export function bumpAudit(roads, at, thr = .12) {
  let n = 0, bump = 0, big = 0; const worst = [];
  for (const r of roads) {
    const p = r.p; if (!p || p.length < 2) continue;
    const H = [], X = [], Z = [];
    for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(L); for (let k = 0; k < m; k++) { const x = a[0] + (b[0] - a[0]) * k / m, z = a[1] + (b[1] - a[1]) * k / m; X.push(x); Z.push(z); H.push(at(x, z)); } }
    for (let i = 2; i < H.length - 2; i++) { const d = Math.abs(H[i - 2] - 2 * H[i] + H[i + 2]); if (!Number.isFinite(d)) continue; n++; if (d > thr) bump++; if (d > .35) { big++; if (worst.length < 300) worst.push([Math.round(X[i]), Math.round(Z[i]), +d.toFixed(2), r.src?.n || r.src?.k || '']); } }
  }
  worst.sort((a, b) => b[2] - a[2]);
  return { n, bump, big, worst: worst.slice(0, 15) };
}

/**
 * Riviera et quartier de la gare : chaussée réelle (asphalte), bordures, trottoirs et ligne centrale,
 * posés sur les profils lissés. Un seul maillage par matériau (3 à 4 appels de dessin par ville).
 */
export function buildRoadDecks(THREE, parent, grade, { Y = 0, lift = .05, mats, name = 'ville', dashes = true } = {}) {
  if (!grade) return null;
  const A = { pos: [], uv: [], rd: [], idx: [] }, T = { pos: [], uv: [], rd: [], idx: [] }, P = { pos: [], uv: [], rd: [], idx: [] };
  const mk = [];
  // index simple : l'emprise d'une chaussée autre que la rue courante couvre-t-elle le point ?
  const SC = 8, cell = new Map();
  for (const it of grade.segs) {
    const { a, b, r } = it; if (!r.road.drive) continue; const ext = r.hw + 1;
    for (let gz = Math.floor((Math.min(a.z, b.z) - ext) / SC); gz <= Math.floor((Math.max(a.z, b.z) + ext) / SC); gz++)
      for (let gx = Math.floor((Math.min(a.x, b.x) - ext) / SC); gx <= Math.floor((Math.max(a.x, b.x) + ext) / SC); gx++) {
        const k = gx + ',' + gz; let l = cell.get(k); if (!l) cell.set(k, l = []); l.push(it);
      }
  }
  const covered = (x, z, self, margin = .15) => {
    for (const { a, b, r } of cell.get(Math.floor(x / SC) + ',' + Math.floor(z / SC)) || []) {
      if (r === self) continue;
      const ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz || 1, t = clamp(((x - a.x) * ux + (z - a.z) * uz) / l2, 0, 1);
      if (Math.hypot(x - a.x - ux * t, z - a.z - uz * t) < r.hw + margin) return true;
    }
    return false;
  };
  const SW = [[0, 0], [.02, .15], [.24, .15], [null, .14], [null, 0]]; // décalage depuis le bord, hauteur (null : largeur du trottoir)
  // les échantillons ne sont pas exposés tels quels : on les relit par les tronçons
  const byRoad = new Map();
  for (const it of grade.segs) { let l = byRoad.get(it.r); if (!l) byRoad.set(it.r, l = [it.a]); l.push(it.b); }
  for (const [r, S] of byRoad) {
    if (S.length < 2) continue;
    const rd = r.road, hw = r.hw, B = rd.drive ? A : P, ty = rd.drive ? 0 : 2, style = rd.style || 0;
    let along = 0; const base = B.pos.length / 3;
    const N = [];
    for (let i = 0; i < S.length; i++) {
      const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      N.push([-tz, tx]);
      if (i) along += Math.hypot(S[i].x - S[i - 1].x, S[i].z - S[i - 1].z);
      S[i].al = along;
      const [nx2, nz2] = N[i], y = Y + S[i].y + lift + (rd.drive ? 0 : -.01);
      for (const s of [-1, 0, 1]) { B.pos.push(S[i].x + nx2 * hw * s, y, S[i].z + nz2 * hw * s); B.uv.push(s * hw, along); B.rd.push(hw, ty + style); }
      if (i) { const o = base + (i - 1) * 3; for (let c = 0; c < 2; c++) B.idx.push(o + c, o + c + 3, o + c + 1, o + c + 1, o + c + 3, o + c + 4); }
    }
    // trottoirs avec bordure de granit (17 cm), coupés là où une autre chaussée passe
    if (rd.drive && r.side > .5) for (const sd of [-1, 1]) {
      let run = [];
      const flush = () => {
        if (run.length >= 2) {
          const o0 = T.pos.length / 3;
          run.forEach((i, n) => {
            const [nx2, nz2] = N[i], y = Y + S[i].y + lift;
            for (const [off, hh] of SW) {
              const o = off == null ? (hh > .05 ? r.side - .12 : r.side) : off;
              T.pos.push(S[i].x + nx2 * sd * (hw + o), y + hh, S[i].z + nz2 * sd * (hw + o)); T.uv.push(o, S[i].al); T.rd.push(r.side, 4 + style);
            }
            if (n) { const q = o0 + (n - 1) * 5; for (let c = 0; c < 4; c++) { const a0 = q + c, b0 = q + 5 + c; sd > 0 ? T.idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0) : T.idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); } }
          });
        }
        run = [];
      };
      for (let i = 0; i < S.length; i++) {
        const [nx2, nz2] = N[i], mx = S[i].x + nx2 * sd * (hw + r.side * .5), mz = S[i].z + nz2 * sd * (hw + r.side * .5);
        const ex = S[i].x + nx2 * sd * (hw + .1), ez = S[i].z + nz2 * sd * (hw + .1);
        if (covered(mx, mz, r) || covered(ex, ez, r)) flush(); else run.push(i);
      }
      flush();
    }
    // ligne centrale discontinue sur les rues larges (pas dans les carrefours)
    if (dashes && rd.drive && rd.w >= 7) for (let i = 1; i < S.length; i++) {
      const a = S[i - 1], b = S[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < .1) continue;
      for (let t = (a.al % 6 === 0 ? 0 : 6 - a.al % 6); t < L; t += 6) {
        const x = a.x + (b.x - a.x) * t / L, z = a.z + (b.z - a.z) * t / L;
        if (covered(x, z, r, .6)) continue;
        mk.push({ x, z, y: Y + mix(a.y, b.y, t / L) + lift + .012, a: Math.atan2(b.x - a.x, b.z - a.z), pitch: -Math.atan2(b.y - a.y, L) });
      }
    }
  }
  const out = { meshes: [], dashes: mk.length };
  const geo = B => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.setAttribute('rd', new THREE.Float32BufferAttribute(B.rd, 2)); g.setIndex(B.idx); g.computeVertexNormals(); return g; };
  const add = (B, m, order, label) => { if (!B.idx.length || !m) return; const mesh = new THREE.Mesh(geo(B), m); mesh.name = name + ' · ' + label; mesh.renderOrder = order; mesh.receiveShadow = true; parent.add(mesh); out.meshes.push(mesh); };
  add(P, mats.path, 1, 'allées planes');
  add(T, mats.trottoir, 1.5, 'trottoirs');
  add(A, mats.asphalt, 3, 'chaussée plane');
  if (mk.length) {
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(.15, 3).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -8 }), mk.length);
    const o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    mk.forEach((m, i) => { o.position.set(m.x, m.y, m.z); o.rotation.set(m.pitch, m.a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.renderOrder = 4; im.name = name + ' · ligne centrale'; parent.add(im); out.meshes.push(im);
  }
  return out;
}

/** Sélection des rues d'une ville de la Riviera (données swisstopo) pour le nivellement. */
export function rivieraRoads(list, { pin } = {}) {
  const out = [];
  for (const r of list || []) {
    if (!r.p || r.p.length < 2) continue;
    const k = r.k || '';
    if (/steps/.test(k) || /escalier/i.test(r.n || '')) continue;
    const drive = DRIVE_RE.test(k) && !WALK_RE.test(k), ped = /pedestrian/.test(k);
    if (!drive && !ped) continue;
    const w = Math.max(3, r.w || (drive ? 6 : 4));
    out.push({ p: r.p, w, drive, src: r, side: drive && URBAN_RE.test(k) && w >= 4.5 ? 1.9 : drive ? .35 : .2, pin });
  }
  return out;
}

/**
 * Pont d'un seul tenant (v67) : tablier continu sous la chaussée, garde-corps continus, culées pleines
 * jusqu'au sol aux deux bouts et piles ancrées 1 m sous le sol. UV en mètres (texture non étirée).
 * lines : tracés de la chaussée [[x,z]...] ; deck(x,z) : hauteur du dessus du tablier ; ground(x,z) : sol.
 */
export function bridgeGeometry(THREE, lines, { deck, ground, w, slab = 1.3, parapet = 1.05, pierEvery = 14, pierMin = 3.2, piers = true, overlap = .6, top = -.035, skirtMax = null } = {}) {
  const pos = [], uv = [], idx = [];
  const quad = (a, b, c, d, ua, va, ub, vb) => { // a-b en bas, c-d en haut (même côté)
    const o = pos.length / 3; pos.push(...a, ...b, ...c, ...d, ...a, ...b, ...c, ...d); uv.push(ua, va, ub, va, ua, vb, ub, vb, ua, va, ub, va, ua, vb, ub, vb);
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 4, o + 6, o + 5, o + 5, o + 6, o + 7); // deux faces (sommets séparés) : visible de partout
  };
  const strip = (S, off0, off1, y0f, y1f) => { // bande verticale ou horizontale le long du tracé
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1], b = S[i];
      const A0 = [a.x + a.nx * off0, y0f(a, off0), a.z + a.nz * off0], B0 = [b.x + b.nx * off0, y0f(b, off0), b.z + b.nz * off0];
      const A1 = [a.x + a.nx * off1, y1f(a, off1), a.z + a.nz * off1], B1 = [b.x + b.nx * off1, y1f(b, off1), b.z + b.nz * off1];
      const vs = off0 === off1; // vertical : v = hauteur ; horizontal : v = décalage
      quad(A0, B0, A1, B1, a.s, vs ? A0[1] : off0, b.s, vs ? A1[1] : off1);
    }
  };
  const box = (x, z, ang, sx, sz, y0, y1) => { const g = new THREE.BoxGeometry(sx, y1 - y0, sz); g.rotateY(ang); g.translate(x, (y0 + y1) / 2, z);
    const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + p.getZ(i)) * .7, p.getY(i)); return g; };
  const extra = [];
  const hw = w / 2;
  for (const line of lines) {
    if (!line || line.length < 2) continue;
    const pts = [];
    for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 2)); for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    pts.push(line[line.length - 1]);
    // recouvrement de quelques dizaines de cm aux deux bouts : aucun jour entre la rue et le tablier
    const ext = (p, q) => { const L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return [p[0] + (p[0] - q[0]) / L * overlap, p[1] + (p[1] - q[1]) / L * overlap]; };
    pts.unshift(ext(pts[0], pts[1])); pts.push(ext(pts[pts.length - 1], pts[pts.length - 2]));
    let s = 0; const S = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const [x, z] = pts[i]; let y = deck(x, z); const g = ground(x, z); if (y == null) y = g;
      S.push({ x, z, y: y + top, g, s, nx: -(b[1] - a[1]) / L, nz: (b[0] - a[0]) / L, ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L });
    }
    const Y = p => p.y, B = p => p.y - slab, G = p => Math.min(p.y - slab, p.g - .8);
    strip(S, -hw, hw, Y, Y);                 // dessus du tablier (sous la chaussée)
    strip(S, -hw, hw, B, B);                 // sous-face
    for (const sd of [-1, 1]) {
      strip(S, sd * hw, sd * hw, B, p => p.y + parapet);        // rive extérieure + garde-corps, d'un seul tenant
      strip(S, sd * (hw - .45), sd * (hw - .45), Y, p => p.y + parapet); // face intérieure du garde-corps
      strip(S, sd * (hw - .45), sd * hw, p => p.y + parapet, p => p.y + parapet); // couvertine
      // culées et murs de soutènement : là où le tablier est bas, la rive descend jusqu'au sol (plus de vide dessous)
      for (let i = 1; i < S.length; i++) {
        const a = S[i - 1], b = S[i]; if (Math.min(a.y - a.g, b.y - b.g) > (skirtMax ?? (piers ? pierMin + 1 : 1e9))) continue;
        if (Math.max(a.y - a.g, b.y - b.g) < .02) continue;
        const A0 = [a.x + a.nx * sd * hw, G(a), a.z + a.nz * sd * hw], B0 = [b.x + b.nx * sd * hw, G(b), b.z + b.nz * sd * hw];
        const A1 = [A0[0], B(a), A0[2]], B1 = [B0[0], B(b), B0[2]];
        quad(A0, B0, A1, B1, a.s, A0[1], b.s, A1[1]);
      }
    }
    // piles ancrées 1 m sous le sol, tous les ~14 m, là où le tablier est haut
    if (piers) for (let t = pierEvery * .5; t < s; t += pierEvery) {
      const i = S.findIndex(p => p.s >= t); if (i < 0) break; const p = S[i];
      if (p.y - p.g < pierMin) continue;
      extra.push(box(p.x, p.z, Math.atan2(p.ux, p.uz), w * .82, 2.2, p.g - 1, p.y - slab + .05));
    }
    // murs de culée en travers aux deux bouts (ferment la vue sous le tablier)
    for (const p of [S[0], S[S.length - 1]]) if (p.y - p.g > .05 && p.y - p.g < 12)
      extra.push(box(p.x, p.z, Math.atan2(p.ux, p.uz), w, .8, p.g - 1, p.y - .02));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return { main: g, extra };
}

/**
 * Places, parvis et parkings (v67) : un plan moyen remplace les vagues du relief à l'intérieur du polygone,
 * raccordé au terrain sur `blend` m. Les places très pentues gardent leur pente générale (plan incliné).
 * areas : [{p:[[x,z]...]}] ; renvoie le nombre de places aplanies.
 */
export function flattenAreas(G, areas, { height, frozen, blend = 6, maxResidual = 3.5, minArea = 60 } = {}) {
  const { x0, z0, nx, nz, step, h } = G;
  const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const edgeDist = (p, x, z) => { let m = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i], ux = b[0] - a[0], uz = b[1] - a[1], l2 = ux * ux + uz * uz || 1, t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / l2, 0, 1); m = Math.min(m, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); } return m; };
  let done = 0;
  for (const A of areas) {
    const p = A.p; if (!p || p.length < 3) continue;
    let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9; for (const [x, z] of p) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
    if ((bx1 - bx0) * (bz1 - bz0) < minArea) continue;
    const i0 = Math.max(0, Math.floor((bx0 - blend - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((bx1 + blend - x0) / step));
    const j0 = Math.max(0, Math.floor((bz0 - blend - z0) / step)), j1 = Math.min(nz - 1, Math.ceil((bz1 + blend - z0) / step));
    // moindres carrés : y = a + b·x + c·z sur les nœuds intérieurs
    const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2; let n = 0, sx = 0, sz = 0, sy = 0, sxx = 0, szz = 0, sxz = 0, sxy = 0, szy = 0; const inside = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + i * step - cx, z = z0 + j * step - cz; if (!inPoly(p, x + cx, z + cz)) continue;
      const y = h[j * nx + i]; if (!Number.isFinite(y)) continue; inside.push(j * nx + i);
      n++; sx += x; sz += z; sy += y; sxx += x * x; szz += z * z; sxz += x * z; sxy += x * y; szy += z * y;
    }
    if (n < 4) continue;
    // résolution du système 3×3 (Cramer)
    const M = [[n, sx, sz], [sx, sxx, sxz], [sz, sxz, szz]], V = [sy, sxy, szy];
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M); if (Math.abs(D) < 1e-6) continue;
    const col = k => M.map((r, ri) => r.map((v, ci) => ci === k ? V[ri] : v));
    const a = det(col(0)) / D, b = det(col(1)) / D, c = det(col(2)) / D;
    const plane = (x, z) => a + b * (x - cx) + c * (z - cz);
    let worst = 0; for (const k of inside) { const i = k % nx, j = (k / nx) | 0; worst = Math.max(worst, Math.abs(h[k] - plane(x0 + i * step, z0 + j * step))); }
    if (worst > maxResidual) continue; // vrai talus ou mur : on n'invente pas un plateau
    const old = h.slice(j0 * nx, (j1 + 1) * nx);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + i * step, z = z0 + j * step, k = j * nx + i, o = old[k - j0 * nx];
      if (inPoly(p, x, z)) { h[k] = plane(x, z); continue; }
      if (frozen?.(i, j)) continue;
      const d = edgeDist(p, x, z); if (d >= blend) continue;
      h[k] = mix(plane(x, z), o, fade(d / blend));
    }
    done++;
  }
  return done;
}
