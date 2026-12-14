// v64 : signalisation urbaine à la suisse, dessinée en code (aucune image externe) pour Lausanne, Vevey, Montreux et Villeneuve.
//  - plaques de rue bleues à lettres blanches (comme à Lausanne) aux carrefours, aux noms réels des rues (swissTLM3D / OSM)
//  - indicateurs de direction blancs en flèche (Gare, Lac, Centre…) aux grands carrefours, orientés vers le vrai lieu
//  - indicateurs jaunes de chemins pédestres (Suisse Rando) au départ des escaliers et sentiers, avec le temps de marche
//  - panneaux « Impasse », « Zone piétonne », « Cédez le passage », « Zone 30 » d'après la forme du réseau
// Tout est fusionné en 2 maillages par ville (mâts, faces) et une seule texture (1024 × 2048) : léger pour le S22.
// La signalisation déjà présente (feux, STOP, 30, passages piétons de road-signals.js) n'est pas touchée ; on s'en écarte.

const ROW = 48, COLW = 512, ROWS = 40, PICTO_Y = ROWS * ROW; // 40 lignes × 2 colonnes, puis une bande de pictogrammes
const PICTO = { impasse: 0, pieton: 1, cedez: 2, zone30: 3, principale: 4, parking: 5 };
const isCar = r => r.car ?? !/foot|path|step|cycle|pedestrian|track|bridleway|corridor/.test(r.k || '');
const isFoot = r => r.car === false || /foot|path|step|pedestrian/.test(r.k || '');
const isMajor = r => typeof r.k === 'number' ? r.w >= 8 : /primary|secondary|tertiary/.test(r.k || '');

function atlas(THREE) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const d = c.getContext('2d');
  const rows = []; let next = 0;
  // une ligne de texte : 'rue' (plaque bleue), 'dir' (flèche blanche), 'rando' (flèche jaune) ; side = 1 flèche à droite, -1 à gauche
  const add = (txt, kind, side = 1) => {
    if (next >= ROWS * 2) return null;
    const i = next++, col = i % 2, row = (i / 2) | 0, x0 = col * COLW, y0 = row * ROW;
    const font = kind === 'rue' ? '600 30px "Arial Narrow",Arial,sans-serif' : '700 27px Arial,sans-serif';
    d.font = font; let tw = d.measureText(txt).width;
    const arrow = kind !== 'rue', tip = arrow ? 22 : 0, pad = kind === 'rue' ? 14 : 12, maxT = COLW - 2 * pad - tip - 4;
    const sx = tw > maxT ? maxT / tw : 1; tw = Math.min(tw, maxT);
    const w = Math.ceil(tw + 2 * pad + tip), h = ROW - 4, y = y0 + 2;
    const bg = kind === 'rue' ? '#1d4f9c' : kind === 'rando' ? '#f2c200' : '#fbfbf7', fg = kind === 'rue' ? '#ffffff' : '#141414', edge = kind === 'rue' ? '#f4f4f0' : '#1b1b1b';
    // contour (rectangle ou flèche pointant du côté « side »)
    const shape = (inset) => { d.beginPath();
      const L = x0 + inset, R = x0 + w - inset, T = y + inset, B = y + h - inset, M = y + h / 2;
      if (!arrow) { d.rect(L, T, R - L, B - T); return; }
      if (side > 0) { d.moveTo(L, T); d.lineTo(R - tip, T); d.lineTo(R, M); d.lineTo(R - tip, B); d.lineTo(L, B); }
      else { d.moveTo(L + tip, T); d.lineTo(R, T); d.lineTo(R, B); d.lineTo(L + tip, B); d.lineTo(L, M); }
      d.closePath(); };
    d.fillStyle = edge; shape(0); d.fill(); d.fillStyle = bg; shape(kind === 'rue' ? 3 : 2.5); d.fill();
    if (kind === 'rando') { d.fillStyle = '#141414'; d.fillRect(x0 + (side > 0 ? 6 : w - 12), y + 8, 5, h - 16); } // liseré du losange de balisage
    d.save(); d.font = font; d.fillStyle = fg; d.textBaseline = 'middle'; d.textAlign = 'left';
    d.translate(x0 + pad + (arrow && side < 0 ? tip : 0), y + h / 2 + 1); d.scale(sx, 1); d.fillText(txt, 0, 0); d.restore();
    return { u0: x0 / 1024, u1: (x0 + w) / 1024, v0: 1 - (y + h) / 2048, v1: 1 - y / 2048, aspect: w / h };
  };
  // pictogrammes 128 × 128 (bande du bas)
  const P = (k, fn) => { const x = PICTO[k] * 128, y = PICTO_Y; d.save(); d.translate(x, y); fn(); d.restore(); };
  const sq = (bg, edge = '#f4f4ef') => { d.fillStyle = edge; d.fillRect(6, 6, 116, 116); d.fillStyle = bg; d.fillRect(11, 11, 106, 106); };
  const ped = (cx, cy, s, col) => { d.fillStyle = col; d.strokeStyle = col; d.lineCap = 'round'; d.lineWidth = 6 * s; d.beginPath(); d.arc(cx, cy - 30 * s, 7 * s, 0, 7); d.fill();
    d.beginPath(); d.moveTo(cx, cy - 20 * s); d.lineTo(cx - 3 * s, cy + 2 * s); d.lineTo(cx - 13 * s, cy + 24 * s); d.moveTo(cx - 3 * s, cy + 2 * s); d.lineTo(cx + 10 * s, cy + 24 * s); d.moveTo(cx, cy - 16 * s); d.lineTo(cx + 13 * s, cy - 5 * s); d.moveTo(cx, cy - 16 * s); d.lineTo(cx - 13 * s, cy - 4 * s); d.stroke(); };
  P('impasse', () => { sq('#1d55b0'); d.fillStyle = '#fff'; d.fillRect(54, 44, 20, 66); d.fillStyle = '#d42a2a'; d.fillRect(32, 26, 64, 18); });
  P('pieton', () => { sq('#ffffff', '#20262b'); d.fillStyle = '#1d55b0'; d.beginPath(); d.arc(64, 52, 36, 0, 7); d.fill(); ped(56, 56, .9, '#fff'); ped(76, 60, .7, '#fff');
    d.fillStyle = '#20262b'; d.font = '900 17px Arial,sans-serif'; d.textAlign = 'center'; d.fillText('ZONE', 64, 103); d.font = '900 14px Arial,sans-serif'; d.fillText('PIÉTONNE', 64, 118); });
  P('cedez', () => { d.fillStyle = '#f6f4ea'; d.beginPath(); d.moveTo(6, 10); d.lineTo(122, 10); d.lineTo(64, 120); d.closePath(); d.fill(); d.fillStyle = '#c4202c'; d.beginPath(); d.moveTo(13, 14); d.lineTo(115, 14); d.lineTo(64, 111); d.closePath(); d.fill();
    d.fillStyle = '#fbfaf3'; d.beginPath(); d.moveTo(36, 28); d.lineTo(92, 28); d.lineTo(64, 82); d.closePath(); d.fill(); });
  P('zone30', () => { sq('#ffffff', '#20262b'); d.fillStyle = '#20262b'; d.font = '900 22px Arial,sans-serif'; d.textAlign = 'center'; d.fillText('ZONE', 64, 34);
    d.fillStyle = '#c4202c'; d.beginPath(); d.arc(64, 76, 34, 0, 7); d.fill(); d.fillStyle = '#fff'; d.beginPath(); d.arc(64, 76, 26, 0, 7); d.fill(); d.fillStyle = '#111'; d.font = '900 30px Arial,sans-serif'; d.textBaseline = 'middle'; d.fillText('30', 64, 78); });
  P('principale', () => { d.translate(64, 64); d.rotate(Math.PI / 4); d.fillStyle = '#202020'; d.fillRect(-44, -44, 88, 88); d.fillStyle = '#fbfbf5'; d.fillRect(-40, -40, 80, 80); d.fillStyle = '#f1c21b'; d.fillRect(-26, -26, 52, 52); });
  P('parking', () => { sq('#1d55b0'); d.fillStyle = '#fff'; d.font = '900 86px Arial,sans-serif'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText('P', 64, 70); });
  const picto = k => { const x = PICTO[k] * 128; return { u0: (x + 4) / 1024, u1: (x + 124) / 1024, v0: 1 - (PICTO_Y + 124) / 2048, v1: 1 - (PICTO_Y + 4) / 2048 }; };
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true;
  return { tex, add, picto, canvas: c, used: () => next };
}

// densifie une polyligne : points tous les `step` mètres, avec l'angle local
function dens(p, step) { const out = []; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / step)), dx = (bx - ax) / (L || 1), dz = (bz - az) / (L || 1);
  for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n, dx, dz]); } return out; }

export function buildSignalisationCH(THREE, parent, opts) {
  const { roads, floor, clear, merge, landmarks = {}, center = [0, 0], radius = 700, avoid = [], max = {} } = opts;
  const MAXR = max.rues ?? 26, MAXD = max.dir ?? 5, MAXH = max.rando ?? 4, MAXI = max.impasse ?? 4, MAXP = max.pieton ?? 5, MAXC = max.cedez ?? 7, MAXZ = max.zone30 ?? 3;
  const ALL = (roads || []).filter(r => r.p && r.p.length > 1);
  const R = ALL.filter(r => !r.bridge && Math.hypot(r.p[0][0] - center[0], r.p[0][1] - center[1]) < radius + 200);
  // bord des données : une rue coupée par la limite de la carte n'est pas une impasse
  let ex0 = 1e9, ex1 = -1e9, ez0 = 1e9, ez1 = -1e9; for (const r of ALL) for (const [x, z] of r.p) { ex0 = Math.min(ex0, x); ex1 = Math.max(ex1, x); ez0 = Math.min(ez0, z); ez1 = Math.max(ez1, z); }
  if (opts.bounds) [ex0, ex1, ez0, ez1] = opts.bounds;
  const nearEdge = (x, z) => x < ex0 + 60 || x > ex1 - 60 || z < ez0 + 60 || z > ez1 - 60;
  // grille des chaussées (pour ne jamais poser un mât sur la route) et des points de rue
  const CS = 3, grid = new Map(), road = new Set(), k2 = (x, z) => Math.floor(x / CS) + ',' + Math.floor(z / CS);
  const GR = [...R, ...ALL.filter(r => r.bridge)];
  GR.forEach((r, ri) => { const hw = (r.w || 5) / 2; for (const [x, z, dx, dz] of dens(r.p, 1.5)) {
    const k = k2(x, z); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push([x, z, ri, dx, dz]);
    for (let u = -hw; u <= hw; u += .75) road.add(Math.round((x - dz * u) / .75) + ',' + Math.round((z + dx * u) / .75)); } });
  const onRoad = (x, z) => road.has(Math.round(x / .75) + ',' + Math.round(z / .75)) || road.has(Math.round(x / .75 + .5) + ',' + Math.round(z / .75 + .5));
  const RR = GR, near = (x, z, rad, pred) => { const out = []; for (let i = Math.floor((x - rad) / CS); i <= Math.floor((x + rad) / CS); i++) for (let j = Math.floor((z - rad) / CS); j <= Math.floor((z + rad) / CS); j++) for (const e of grid.get(i + ',' + j) || []) if (Math.hypot(e[0] - x, e[1] - z) < rad && (!pred || pred(e))) out.push(e); return out; };
  const posts = [...avoid.map(([x, z]) => ({ x, z }))];
  const farFromPosts = (x, z, d = 3) => posts.every(p => Math.hypot(p.x - x, p.z - z) > d);
  const okSpot = (x, z) => { const y = floor(x, z); return y != null && Number.isFinite(y) && !onRoad(x, z) && clear(x, z, .35) && farFromPosts(x, z) ? y : null; };
  // poteau au bord de la chaussée, autour d'un point (x, z), à droite de la direction (dx, dz) si possible
  const spotNear = (x, z, hw, dx = 0, dz = 1, prefer = 1) => {
    for (let d = hw + .9; d < hw + 4.5; d += .5) for (const s of [prefer, -prefer]) for (const back of [0, -1.5, 1.5, -3, 3]) {
      const px = x + (-dz) * -s * d + dx * back, pz = z + dx * -s * d + dz * back, y = okSpot(px, pz); if (y != null) return { x: px, z: pz, y }; }
    return null; };

  const A = atlas(THREE), faces = [], poles = [], stats = { rues: 0, dir: 0, rando: 0, impasse: 0, pieton: 0, cedez: 0, zone30: 0 };
  const plane = (uv, w, h, x, y, z, ang) => { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv;
    for (let i = 0; i < a.count; i++) a.setXY(i, uv.u0 + a.getX(i) * (uv.u1 - uv.u0), uv.v0 + a.getY(i) * (uv.v1 - uv.v0));
    g.rotateY(ang).translate(x, y, z); faces.push(g); };
  const pole = (p, h, r = .045) => { poles.push(new THREE.CylinderGeometry(r, r * 1.15, h, 6).translate(p.x, p.y + h / 2 - .05, p.z)); posts.push(p); };
  // plaque double face (les deux faces lisibles) dont l'axe long suit la direction (dx, dz)
  const plate = (uvF, uvB, h, p, y, dx, dz, off = .06) => {
    const w = h * uvF.aspect, ang = Math.atan2(-dz, dx), nx = -dz, nz = dx; // normale de la face avant
    plane(uvF, w, h, p.x + nx * off, y, p.z + nz * off, ang + 0);
    plane(uvB, w, h, p.x - nx * off, y, p.z - nz * off, ang + Math.PI);
    // tranche de la plaque (fine, pour qu'elle ne disparaisse pas de profil)
    poles.push(new THREE.BoxGeometry(w, h * .98, off * 1.6).rotateY(ang).translate(p.x, y, p.z));
  };
  const picto = (k, p, y, faceX, faceZ, s = .62) => { const ang = Math.atan2(faceX, faceZ); plane(A.picto(k), s, s, p.x + faceX * .05, y, p.z + faceZ * .05, ang);
    poles.push(new THREE.BoxGeometry(s * .96, s * .96, .03).rotateY(ang).translate(p.x, y, p.z)); };

  // ---------------- 1. carrefours nommés : plaques de rue
  const named = R.map((r, i) => i).filter(i => R[i].n && !/^(Place|Esplanade|Parvis|Square|Jardin|Parc|Promenade)\b/.test(R[i].n) || false);
  const junc = [];
  for (const ri of named) { const r = R[ri]; for (const end of [0, r.p.length - 1]) { const [x, z] = r.p[end];
    const others = near(x, z, 3.5, e => e[2] !== ri && RR[e[2]].n && RR[e[2]].n !== r.n); if (!others.length) continue;
    const o = others[0], q = r.p[end ? end - 1 : 1], L = Math.hypot(q[0] - x, q[1] - z) || 1;
    junc.push({ x, z, a: { r, dx: (q[0] - x) / L, dz: (q[1] - z) / L }, b: { r: RR[o[2]], dx: o[3], dz: o[4] }, d: Math.hypot(x - center[0], z - center[1]) }); } }
  junc.sort((a, b) => a.d - b.d);
  const usedJ = [], usedNames = new Map(), rowOf = new Map();
  const rowFor = (txt, kind, side = 1) => { const k = kind + side + txt; if (!rowOf.has(k)) rowOf.set(k, A.add(txt, kind, side)); return rowOf.get(k); };
  for (const j of junc) {
    if (stats.rues >= MAXR) break;
    if (usedJ.some(u => Math.hypot(u.x - j.x, u.z - j.z) < 22)) continue;
    if ((usedNames.get(j.a.r.n) || 0) >= 3 && (usedNames.get(j.b.r.n) || 0) >= 3) continue;
    const hw = Math.max(j.a.r.w || 5, j.b.r.w || 5) / 2;
    // coin entre les deux rues (bissectrice), sinon n'importe quel bord libre
    let bx = j.a.dx + j.b.dx, bz = j.a.dz + j.b.dz, bl = Math.hypot(bx, bz); if (bl < .2) { bx = -j.a.dz; bz = j.a.dx; bl = 1; }
    let p = null; for (let d = hw + 1; d < hw + 5 && !p; d += .5) for (const s of [1, -1]) { const x = j.x + bx / bl * d * s, z = j.z + bz / bl * d * s, y = okSpot(x, z); if (y != null) { p = { x, z, y }; break; } }
    if (!p) p = spotNear(j.x, j.z, hw, j.a.dx, j.a.dz); if (!p) continue;
    const ra = rowFor(j.a.r.n, 'rue'), rb = rowFor(j.b.r.n, 'rue'); if (!ra || !rb) break;
    pole(p, 2.95, .04);
    plate(ra, ra, .3, p, p.y + 2.72, j.a.dx, j.a.dz);
    plate(rb, rb, .3, p, p.y + 2.36, j.b.dx, j.b.dz);
    usedJ.push(j); stats.rues++; for (const n of [j.a.r.n, j.b.r.n]) usedNames.set(n, (usedNames.get(n) || 0) + 1);
  }

  // ---------------- 2. indicateurs de direction (flèches blanches) aux grands carrefours
  const LM = Object.entries(landmarks).filter(([, q]) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]));
  const big = junc.filter(j => isMajor(j.a.r) || isMajor(j.b.r));
  const usedD = [];
  for (const j of (big.length ? big : junc)) {
    if (stats.dir >= MAXD) break;
    if (usedD.some(u => Math.hypot(u.x - j.x, u.z - j.z) < 70)) continue;
    const dests = LM.map(([n, q]) => ({ n, q, d: Math.hypot(q[0] - j.x, q[1] - j.z) })).filter(o => o.d > 70 && o.d < 1400).sort((a, b) => a.d - b.d).slice(0, 3);
    if (dests.length < 2) continue;
    const p = spotNear(j.x, j.z, Math.max(j.a.r.w || 5, j.b.r.w || 5) / 2, j.a.dx, j.a.dz, -1); if (!p) continue;
    const rows = dests.map(o => { const dx = (o.q[0] - j.x) / o.d, dz = (o.q[1] - j.z) / o.d; return { dx, dz, F: rowFor(o.n, 'dir', 1), B: rowFor(o.n, 'dir', -1) }; });
    if (rows.some(o => !o.F || !o.B)) break;
    pole(p, 3.25, .05);
    rows.forEach((o, i) => plate(o.F, o.B, .34, p, p.y + 3.02 - i * .4, o.dx, o.dz));
    usedD.push(j); stats.dir++;
  }

  // ---------------- 3. chemins pédestres (jaune) au départ des escaliers / sentiers
  const usedH = [];
  for (const r of R) {
    if (stats.rando >= MAXH) break;
    if (!isFoot(r) || r.w > 6) continue; const len = r.p.reduce((a, q, i) => i ? a + Math.hypot(q[0] - r.p[i - 1][0], q[1] - r.p[i - 1][1]) : 0, 0); if (len < 25) continue;
    const [x, z] = r.p[0], q = r.p[1], L = Math.hypot(q[0] - x, q[1] - z) || 1;
    if (usedH.some(u => Math.hypot(u.x - x, u.z - z) < 90)) continue;
    const far = LM.map(([n, lq]) => ({ n, lq, d: Math.hypot(lq[0] - x, lq[1] - z) })).filter(o => o.d > 120 && o.d < 1600).sort((a, b) => a.d - b.d)[0]; if (!far) continue;
    const p = spotNear(x, z, (r.w || 2) / 2, (q[0] - x) / L, (q[1] - z) / L); if (!p) continue;
    const min = Math.max(2, Math.round(far.d * 1.25 / 70)), txt = far.n + ' · ' + min + ' min';
    const F = rowFor(txt, 'rando', 1), B = rowFor(txt, 'rando', -1); if (!F || !B) break;
    pole(p, 2.45, .04); plate(F, B, .3, p, p.y + 2.25, (q[0] - x) / L, (q[1] - z) / L);
    usedH.push({ x, z }); stats.rando++;
  }

  // ---------------- 4. panneaux réglementaires d'après la forme du réseau
  const endInfo = (r, end) => { const ps = end ? [...r.p].reverse() : r.p, [x, z] = ps[0], q = ps[1], L = Math.hypot(q[0] - x, q[1] - z) || 1; return { x, z, dx: (q[0] - x) / L, dz: (q[1] - z) / L }; }; // (dx,dz) : vers l'intérieur de la rue
  const ri = new Map(GR.map((r, i) => [r, i]));
  const connected = (r, e, rad = 3.2) => near(e.x, e.z, rad, o => o[2] !== ri.get(r)).length > 0;
  const deadEnds = [];
  // Impasse : rue à voitures dont un bout ne touche aucune autre rue
  for (const r of R) { if (stats.impasse >= MAXI) break; if (!isCar(r) || (r.w || 5) < 4.5) continue;
    const len = r.p.reduce((a, q, i) => i ? a + Math.hypot(q[0] - r.p[i - 1][0], q[1] - r.p[i - 1][1]) : 0, 0); if (len < 30 || len > 260) continue;
    const e0 = endInfo(r, 0), e1 = endInfo(r, 1), c0 = connected(r, e0), c1 = connected(r, e1); if (c0 === c1) continue;
    const ent = c0 ? e0 : e1, dead = c0 ? e1 : e0; if (nearEdge(dead.x, dead.z)) continue;
    // vraie impasse seulement : aucune autre voie à moins de 12 m du bout, et pas de chaussée au-delà
    if (near(dead.x, dead.z, 12, o => o[2] !== ri.get(r)).length) continue;
    if (onRoad(dead.x - dead.dx * 4, dead.z - dead.dz * 4) || onRoad(dead.x - dead.dx * 8, dead.z - dead.dz * 8)) continue;
    const p = spotNear(ent.x + ent.dx * 6, ent.z + ent.dz * 6, (r.w || 5) / 2, ent.dx, ent.dz, 1); if (!p) continue;
    pole(p, 2.45); picto('impasse', p, p.y + 2.1, -ent.dx, -ent.dz);
    deadEnds.push({ x: dead.x, z: dead.z, dx: -dead.dx, dz: -dead.dz, w: r.w || 5, n: r.n }); stats.impasse++; }
  // Zone piétonne : bout d'une rue piétonne qui touche une rue à voitures
  for (const r of R) { if (stats.pieton >= MAXP) break; if (!(r.k === 'pedestrian' || (r.car === false && (r.w || 0) >= 4))) continue;
    for (const end of [0, 1]) { if (stats.pieton >= MAXP) break; const e = endInfo(r, end);
      if (!near(e.x, e.z, (r.w || 5) / 2 + 4, o => isCar(RR[o[2]])).length) continue;
      const p = spotNear(e.x + e.dx * 2, e.z + e.dz * 2, (r.w || 5) / 2, e.dx, e.dz, 1); if (!p) continue;
      pole(p, 2.5); picto('pieton', p, p.y + 2.12, -e.dx, -e.dz, .7); stats.pieton++; } }
  // Cédez le passage / Zone 30 : petite rue qui débouche sur une grande
  let zc = 0;
  for (const r of R) { if (stats.cedez >= MAXC && stats.zone30 >= MAXZ) break; if (!isCar(r) || isMajor(r)) continue;
    for (const end of [0, 1]) { const e = endInfo(r, end);
      const hit = near(e.x, e.z, 4, o => o[2] !== ri.get(r) && isMajor(RR[o[2]]) && isCar(RR[o[2]])); if (!hit.length) continue;
      const zone = (zc++ % 3 === 2) && stats.zone30 < MAXZ; if (!zone && stats.cedez >= MAXC) continue;
      const p = spotNear(e.x + e.dx * (zone ? 9 : 5), e.z + e.dz * (zone ? 9 : 5), (r.w || 5) / 2, e.dx, e.dz, 1); if (!p) continue;
      // la face regarde les véhicules qui arrivent vers le carrefour (depuis l'intérieur de la rue)
      pole(p, 2.4); picto(zone ? 'zone30' : 'cedez', p, p.y + 2.05, e.dx, e.dz, zone ? .7 : .66);
      if (zone) stats.zone30++; else stats.cedez++; break; } }

  const g = new THREE.Group(); g.name = 'Signalisation suisse (v64)';
  if (poles.length) { const m = new THREE.Mesh(merge(poles.map(q => q.index ? q.toNonIndexed() : q)), new THREE.MeshStandardMaterial({ color: 0x6c747b, roughness: .5, metalness: .55 })); m.castShadow = false; m.receiveShadow = true; g.add(m); }
  if (faces.length) { const m = new THREE.Mesh(merge(faces.map(q => q.index ? q.toNonIndexed() : q)), new THREE.MeshStandardMaterial({ map: A.tex, roughness: .45, metalness: 0, alphaTest: .5, transparent: false })); m.renderOrder = 1; g.add(m); }
  parent.add(g);
  return { group: g, stats, deadEnds, posts, placed: posts.slice(avoid.length).map(p => [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]), onRoad, rows: A.used(), canvas: A.canvas };
}
