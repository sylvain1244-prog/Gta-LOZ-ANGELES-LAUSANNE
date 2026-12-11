// v39 : la carte propre à chaque ville de la Riviera (Montreux, Villeneuve, Vevey), dessinée d'après ses données réelles
// (swisstopo : bâtiments, routes avec leur revêtement, voies, lac, vignes ; OFT : arrêts de bus et gares ; parkings),
// et un GPS à pied qui ne suit que les rues et chemins de la ville (jamais à travers un bâtiment, jamais hors de la carte).

const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };

export function buildCityMap(sc, D, { hz, free }) {
  const G = D.grid, ms = 1.3, x0 = G.x0, z0 = G.z0, w = (G.nx - 1) * G.step, h = (G.nz - 1) * G.step;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * ms); cv.height = Math.ceil(h * ms);
  const c = cv.getContext('2d'), X = x => (x - x0) * ms, Z = z => (z - z0) * ms;
  // relief ombré : lac, berges, prés, vignes
  { const im = c.createImageData(cv.width, cv.height), d = im.data, st = 2;
    for (let v = 0; v < cv.height; v += st) for (let u = 0; u < cv.width; u += st) {
      const x = x0 + u / ms, z = z0 + v / ms, e = hz(x, z), ex = hz(x + 3, z) - e, ez = hz(x, z + 3) - e, sh = Math.max(.55, Math.min(1.3, 1 + (-ex - ez) * .09));
      let r, g, b; if (e < .25) { r = 34; g = 84; b = 112; } else { const t = Math.min(1, e / 140); r = (62 + t * 18) * sh; g = (78 + t * 10) * sh; b = (58 + t * 4) * sh; }
      for (let a = 0; a < st; a++) for (let bb = 0; bb < st; bb++) { const k = ((v + a) * cv.width + u + bb) * 4; d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255; }
    }
    c.putImageData(im, 0, 0); }
  const poly = (p, fill, stroke, lw = 1) => { c.beginPath(); p.forEach(([x, z], i) => i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
  const AC = { vineyard: '#5f6e2e', grass: '#4f7a3c', orchard: '#5a8a42', park: '#4f7a3c', garden: '#4f7a3c', camping: '#5a8a42', cemetery: '#47693a', school: '#8a7a5c', parking: '#4a4c50', river: '#2f6a8a', pool: '#4aa8d8' };
  for (const a of D.areas || []) if (a.p && a.p.length > 2 && AC[a.kind]) poly(a.p, AC[a.kind]);
  for (const a of D.areas || []) if (a.p && a.p.length > 2 && a.kind === 'vineyard') { c.save(); poly(a.p); c.clip(); c.strokeStyle = 'rgba(30,40,10,.35)'; c.lineWidth = 1; for (let k = -cv.height; k < cv.width; k += 5) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + cv.height * .3, cv.height); c.stroke(); } c.restore(); }
  // voies ferrées
  c.lineCap = c.lineJoin = 'round';
  const line = (p, col, lw, dash) => { c.beginPath(); p.forEach(([x, z], i) => i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))); c.setLineDash(dash || []); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); c.setLineDash([]); };
  for (const r of D.rail || []) if (r.p && r.p.length > 1) { line(r.p, '#2a2a2e', 4); line(r.p, '#d8d4cc', 2, [6, 5]); }
  // routes : chemins en pointillé, chaussées selon le revêtement (enrobé, béton des zones de service, gravier)
  const ped = r => /foot|path|pedestrian|steps|cycle/.test(r.k || '');
  for (const r of D.roads || []) if (r.p && r.p.length > 1 && ped(r)) line(r.p, 'rgba(225,215,190,.75)', Math.max(1.2, (r.w || 2) * ms * .5), r.k === 'pedestrian' ? [] : [3, 3]);
  for (const r of D.roads || []) if (r.p && r.p.length > 1 && !ped(r)) line(r.p, '#101316', Math.max(2.4, (r.w || 5) * ms) + 2.2);
  for (const r of D.roads || []) if (r.p && r.p.length > 1 && !ped(r)) line(r.p, r.surface === 'unpaved' ? '#a8946a' : r.k === 'service' ? '#b9b6ae' : (r.w || 5) >= 8 ? '#f1e3c2' : '#d8ccb0', Math.max(2.4, (r.w || 5) * ms));
  if(sc.id==='ouchy') for (const r of D.roads || []) if (r.n === 'Passage piéton') line(r.p, '#d6a437', 2.45, [1.8,2.8]);
  // bâtiments : toit plat gris, tuiles brun-rouge, tours bleues
  const TB = (D.landmarks && D.landmarks.tours_bleues) || [];
  for (const b of D.buildings || []) { if (!b.p || b.p.length < 3) continue;
    const blue = b.colour && /^#6/.test(b.colour) || TB.some(t => Array.isArray(t) && inPoly(b.p, t[0], t[1]));
    const col = blue ? '#62b4e4' : b.roof === 'flat' ? (/industrial|warehouse|commercial|garage/.test(b.kind || '') ? '#6e7680' : '#8a8f96') : '#9a5a44';
    c.save(); c.translate(1.6, 1.6); poly(b.p, 'rgba(0,0,0,.35)'); c.restore(); poly(b.p, col, 'rgba(0,0,0,.4)', .8); }
  // noms des rues (une fois par nom, sur le plus long tronçon)
  const streets = [], best = {};
  for (const r of D.roads || []) { if (!r.n || !r.p || r.p.length < 2) continue; let L = 0; for (let i = 1; i < r.p.length; i++) L += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]); if (L > 40 && (!best[r.n] || L > best[r.n].L)) best[r.n] = { r, L }; }
  for (const k in best) { const { r } = best[k], m = r.p.length >> 1, a = r.p[Math.max(0, m - 1)], b = r.p[Math.min(r.p.length - 1, m + 1)]; let ang = Math.atan2(b[1] - a[1], b[0] - a[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI; streets.push({ n: k, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, ang }); }
  // pictos : parkings, arrêts de bus, gares et débarcadères
  const icons = [];
  for (const p of D.parkings || []) icons.push({ x: p.x, z: p.z, t: 'P', col: '#3a6ad8', name: p.name + (p.places ? ' · ' + p.places + ' places' : '') });
  for (const s of D.bus_stops || []) icons.push({ x: s.x, z: s.z, t: 'B', col: '#e8a21a', name: s.name.replace(/^[^,]+,\s*/, '') + (s.lines && s.lines.length ? ' · ligne ' + s.lines.join(', ') : '') });
  for (const s of D.stations || []) icons.push({ x: s.x, z: s.z, t: s.mode === 'boat' ? '⚓' : '🚆', col: s.mode === 'boat' ? '#2a8ad8' : '#c8102e', name: s.name, big: true });
  const L = D.landmarks || {}, LN = { gare: 'Gare', debarcadere: 'Débarcadère', marche: 'Marché', grand_place: 'Grand-Place', cimetiere: 'Cimetière', ecole: 'École', college: 'Collège', epicerie: 'Épicerie Da Silva', arvel18: "Route d'Arvel 18", tours_bleues: 'Tours bleues', carroz13: 'Carroz-Derrière', port: 'Port', grand_rue: 'Grand-Rue', eglise: 'Temple St-Paul', eglise_st_vincent: 'Temple St-Vincent', st_martin: 'Temple St-Martin', hotel_de_ville: 'Hôtel de Ville', vignes: 'Vignes', chateau_aile: "Château de l'Aile", fourchette: 'La Fourchette', quai: 'Quai', veveyse: 'La Veveyse', rue_du_lac: 'Rue du Lac', freddie: 'Statue du chanteur', chillon: 'Château de Chillon', chatelard: 'Château du Châtelard' };
  const labels = []; for (const k in LN) { let q = L[k]; if (Array.isArray(q) && Array.isArray(q[0])) q = q[0]; if (Array.isArray(q) && typeof q[0] === 'number') labels.push({ x: q[0], z: q[1], n: LN[k] }); }
  return { c: cv, ms, x0, z0, w, h, streets, icons, labels, graph: buildGraph(D, free, x0, z0, w, h) };
}

// ------------------------------------------------------------------ GPS à pied dans la ville
function buildGraph(D, free, x0, z0, w, h) {
  const N = [], grid = new Map(), C = 3, inside = (x, z) => x > x0 + 4 && z > z0 + 4 && x < x0 + w - 4 && z < z0 + h - 4;
  const node = (x, z) => { const gx = Math.floor(x / C), gz = Math.floor(z / C); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = grid.get((gx + a) + ',' + (gz + b)); if (l) for (const i of l) if (Math.hypot(N[i].x - x, N[i].z - z) < 2.6) return i; }
    const i = N.length; N.push({ x, z, adj: [] }); const k = gx + ',' + gz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); return i; };
  const ok = (ax, az, bx, bz, thru) => { const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 2)); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; if (!inside(x, z) || (!thru && !free(x, z))) return false; } return true; };
  const link = (a, b) => { if (a === b || N[a].adj.some(e => e[0] === b)) return; const l = Math.hypot(N[a].x - N[b].x, N[a].z - N[b].z); N[a].adj.push([b, l]); N[b].adj.push([a, l]); };
  for (const r of D.roads || []) { if (r.mapOnly || !r.p || r.p.length < 2) continue; let prev = -1;
    for (let k = 0; k < r.p.length; k++) { const [x, z] = r.p[k];
      if (k) { const [ax, az] = r.p[k - 1], l = Math.hypot(x - ax, z - az), n = Math.floor(l / 10); for (let s = 1; s <= n; s++) { const t = s / (n + 1), px = ax + (x - ax) * t, pz = az + (z - az) * t; const i = node(px, pz); if (prev >= 0 && ok(N[prev].x, N[prev].z, px, pz, r.through_building)) link(prev, i); prev = i; } }
      const i = node(x, z); if (prev >= 0 && ok(N[prev].x, N[prev].z, x, z, r.through_building)) link(prev, i); prev = i; } }
  // composantes : la cible est prise dans le même morceau de réseau que le départ
  const comp = new Int32Array(N.length).fill(-1); let id = 0;
  for (let i = 0; i < N.length; i++) { if (comp[i] >= 0 || !N[i].adj.length || !inside(N[i].x, N[i].z)) continue; const st = [i]; comp[i] = id; while (st.length) { const k = st.pop(); for (const [j] of N[k].adj) if (comp[j] < 0) { comp[j] = id; st.push(j); } } id++; }
  const near = (x, z, r, want = -1) => { let best = -1, bd = r * r; const gx = Math.floor(x / C), gz = Math.floor(z / C), R = Math.ceil(r / C);
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const l = grid.get((gx + a) + ',' + (gz + b)); if (l) for (const i of l) { if (comp[i] < 0 || (want >= 0 && comp[i] !== want)) continue; const d = (N[i].x - x) ** 2 + (N[i].z - z) ** 2; if (d < bd) { bd = d; best = i; } } } return best; };
  const astar = (s, t, allowed = null) => { const g = new Float64Array(N.length).fill(Infinity), from = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length), H = [];
    const push = (i, f) => { H.push([f, i]); let k = H.length - 1; while (k) { const p = (k - 1) >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } };
    const pop = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < H.length && H[a][0] < H[m][0]) m = a; if (b < H.length && H[b][0] < H[m][0]) m = b; if (m === k) break; [H[m], H[k]] = [H[k], H[m]]; k = m; } } return top; };
    g[s] = 0; push(s, 0); const T = N[t];
    while (H.length) { const [, i] = pop(); if (done[i]) continue; done[i] = 1; if (i === t) break; for (const [j, l] of N[i].adj) { if(allowed && !allowed(i,j))continue; const v = g[i] + l; if (v < g[j]) { g[j] = v; from[j] = i; push(j, v + Math.hypot(N[j].x - T.x, N[j].z - T.z)); } } }
    if (!isFinite(g[t])) return null; const P = []; for (let i = t; i >= 0; i = from[i]) P.push([N[i].x, N[i].z]); return { pts: P.reverse(), len: g[t] }; };
  const route = (fx, fz, tx, tz) => { const s = near(fx, fz, 45); if (s < 0) return null; const t = near(tx, tz, 120, comp[s]); if (t < 0) return null; const r = astar(s, t); if (!r) return null; r.pts.unshift([fx, fz]); r.pts.push([tx, tz]); return r; };
  function walk(a,b,safe,r=45){
    const closest=q=>N.map((n,i)=>({i,d:Math.hypot(n.x-q[0],n.z-q[1])})).filter(k=>k.d<=r&&comp[k.i]>=0).sort((x,y)=>x.d-y.d).slice(0,8).filter(({i})=>safe(N[i].x,N[i].z,N[i].x,N[i].z));
    const A=closest(a),B=closest(b),pairs=A.flatMap(x=>B.filter(y=>x.i!==y.i&&comp[x.i]===comp[y.i]).map(y=>[x,y])).sort((x,y)=>x[0].d+x[1].d-y[0].d-y[1].d);
    const cache=new Map(),allowed=(i,j)=>{const k=Math.min(i,j)*N.length+Math.max(i,j);if(!cache.has(k))cache.set(k,safe(N[i].x,N[i].z,N[j].x,N[j].z));return cache.get(k);};
    for(const [x,y] of pairs.slice(0,24)){const p=astar(x.i,y.i,allowed);if(p && p.len>=24)return p;}
    return null;
  }
  return { N, route, near, walk };
}

// ------------------------------------------------------------------ dessin : mini-carte et grande carte d'une ville
const tr = (c, R, col, w) => { if (!R || R.length < 2) return; c.save(); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(20,12,0,.75)'; c.lineWidth = w + 3; c.beginPath(); R.forEach(([u, v], i) => i ? c.lineTo(u, v) : c.moveTo(u, v)); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.restore(); };
export function drawCityMini(c, M, pl, MS, dots, route) {
  const f = MS / M.ms; c.save(); c.scale(f, f); c.drawImage(M.c, -(pl.x - M.x0) * M.ms, -(pl.z - M.z0) * M.ms); c.restore();
  if (route) tr(c, route.map(([x, z]) => [(x - pl.x) * MS, (z - pl.z) * MS]), '#ffc94a', 5);
  const dot = (x, z, col, r) => { c.fillStyle = col; c.beginPath(); c.arc((x - pl.x) * MS, (z - pl.z) * MS, r, 0, 7); c.fill(); };
  for (const ic of M.icons) if (Math.hypot(ic.x - pl.x, ic.z - pl.z) < 160) { const u = (ic.x - pl.x) * MS, v = (ic.z - pl.z) * MS; c.fillStyle = ic.col; c.fillRect(u - 6, v - 6, 12, 12); c.fillStyle = '#fff'; c.font = '800 10px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ic.t, u, v + .5); }
  dots(dot);
}
export function drawCityBig(c, s, M, V, pl, head, dots, route) {
  const ppm = s / Math.max(M.w, M.h) * 1.15 * V.z, P = (x, z) => [s / 2 + (x - V.cx) * ppm, s / 2 + (z - V.cz) * ppm];
  c.fillStyle = '#0b1014'; c.fillRect(0, 0, s, s);
  const k = ppm / M.ms, [ox, oz] = P(M.x0, M.z0); c.save(); c.translate(ox, oz); c.scale(k, k); c.drawImage(M.c, 0, 0); c.restore();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (V.z >= 1.6) { c.font = `600 ${Math.round(Math.min(15, 10 + V.z))}px Barlow Condensed, sans-serif`; for (const st of M.streets) { const [x, y] = P(st.x, st.z); if (x < -40 || y < -40 || x > s + 40 || y > s + 40) continue; c.save(); c.translate(x, y); c.rotate(st.ang); c.lineWidth = 3; c.strokeStyle = '#0b1014'; c.strokeText(st.n, 0, 0); c.fillStyle = '#e9dfca'; c.fillText(st.n, 0, 0); c.restore(); } }
  if (route) tr(c, route.map(([x, z]) => P(x, z)), '#ffc94a', Math.max(3, 2.4 * V.z));
  for (const ic of M.icons) { const [x, y] = P(ic.x, ic.z), r = ic.big ? 9 : 7; c.fillStyle = ic.col; c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.roundRect ? c.roundRect(x - r, y - r, r * 2, r * 2, 3) : c.rect(x - r, y - r, r * 2, r * 2); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.font = `800 ${ic.big ? 12 : 10}px system-ui`; c.fillText(ic.t, x, y + .5);
    if (V.z >= 2.4 || (ic.big && V.z >= 1.6)) { c.font = '600 11px Barlow Condensed, sans-serif'; c.lineWidth = 3; c.strokeStyle = '#000'; c.strokeText(ic.name, x, y + r + 8); c.fillStyle = '#dfe8f0'; c.fillText(ic.name, x, y + r + 8); } }
  c.font = `700 ${s < 400 ? 11 : 15}px Barlow Condensed, sans-serif`;
  for (const l of M.labels) { const [x, y] = P(l.x, l.z); c.lineWidth = 4; c.strokeStyle = '#000'; c.strokeText(l.n.toUpperCase(), x, y - 12); c.fillStyle = '#ffe9b8'; c.fillText(l.n.toUpperCase(), x, y - 12); c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
  dots((x, z, col, r) => { const [u, v] = P(x, z); c.fillStyle = col; c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.arc(u, v, r * 1.25, 0, 7); c.fill(); c.stroke(); });
  const [px, py] = P(pl.x, pl.z); c.save(); c.translate(px, py); c.rotate(head); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
  return { ppm, toWorld: (u, v) => [V.cx + (u - s / 2) / ppm, V.cz + (v - s / 2) / ppm] };
}
