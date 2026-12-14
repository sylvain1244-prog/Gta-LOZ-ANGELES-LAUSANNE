// v64 : STATIONS-SERVICE « LÉMAN ÉNERGIE » (enseigne inventée) avec pompes à essence GLB (pack Grab3D CC0).
// Où : à Lausanne, au plus près de vraies stations du centre (adresses officielles géocodées avec swisstopo) mais dans la
// zone jouable, au bord des tracés officiels : Tunnel (Tamoil, place du Tunnel 21), rue de Genève (Tamoil, rue de Genève 24),
// Montbenon (Shell, chemin de Mornex 36) et Mon-Repos (Shell, av. Mon-Repos). À Vevey, Montreux et Villeneuve : une station
// sur une grande route, loin du lac. Chaque station est posée sur un terrain libre (aucun bâtiment, aucune chaussée sous la dalle),
// la dalle épouse le sol (pas de bosse ni de trou), la façade donne sur la route.
// Ce qu'on y fait : arrêter sa voiture sous l'auvent ou devant l'atelier express, puis E : réparer, faire le plein (Super 98 :
// +8 % de vitesse et de reprise pendant 3 minutes), laver ; à pied : boutique (en-cas, café). Icône verte sur les cartes.
import { THREE, scene } from './core.js';
import { W, groundAt, terrainH, solidAt, addFoot } from './world.js';
import { S, addMoney, save } from './game.js';
import { MODELS } from './vehicle.js';
import { trCur } from './trains.js';
import { repairCost, careerState } from './career.js';
import { prop, panel, homeGarageTick } from './atelier-glb.js';

const BRAND = 'LÉMAN ÉNERGIE';
// cibles (x, z de jeu = LV95 − origine ; z vers le sud) et nom ; la vraie adresse est souvent hors de la zone jouable :
// on cherche la place libre la plus proche dans la zone, sur une route carrossable
const LAUSANNE = [
  { id: 'st_tunnel', name: 'Station du Tunnel', real: [106, -441] },
  { id: 'st_geneve', name: 'Station Rue de Genève', real: [-496, -112] },
  { id: 'st_montbenon', name: 'Station Montbenon', real: [-526, 270], r: 400 },
  { id: 'st_monrepos', name: 'Station Mon-Repos', real: [464, 248], r: 400 },
];
const TOWNS = { vevey: 'Station de la Veveyse', montreux: 'Station des Planches', villeneuve: 'Station du Chablais' };
const PW = 9, PD = 6.5; // demi-dalle : 18 × 13 m
let A = null, ov = null, t0 = 0;
const LISTS = {};
export function initStations(api) { A = api; }
const cityId = () => trCur()?.id || 'lausanne';

// --------------------------------------------------------------- recherche d'une place libre au bord d'une route
function segDist(x, z, a, b) { const ex = b[0] - a[0], ez = b[1] - a[1], l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / l2)); return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); }
function findSpot(target, ctx, taken) {
  const [tx, tz] = target, R = ctx.radius || 170;
  const segs = [];
  for (const r of ctx.roads) for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i]; if (segDist(tx, tz, a, b) < R + 40) segs.push([a, b, (r.w || 5) / 2, r]); }
  let best = null, bs = 1e9;
  for (const [a, b, hw, r] of segs) {
    if (!ctx.isCar(r) || hw < 2.2) continue;
    const ex = b[0] - a[0], ez = b[1] - a[1], len = Math.hypot(ex, ez); if (len < 6) continue;
    const ux = ex / len, uz = ez / len;
    for (let t = 3; t < len - 3; t += 3) {
      const qx = a[0] + ux * t, qz = a[1] + uz * t, d = Math.hypot(qx - tx, qz - tz);
      if (d > R || d + 2 >= bs) continue;
      for (const s of [1, -1]) {
        const nx = -uz * s, nz = ux * s, off = hw + 1.3 + PD, cx = qx + nx * off, cz = qz + nz * off;
        if (taken.some(o => Math.hypot(o.x - cx, o.z - cz) < 60)) continue;
        if (!ctx.inMap(cx, cz)) continue;
        const yaw = Math.atan2(-nx, -nz), co = Math.cos(yaw), si = Math.sin(yaw);
        const near = segs.filter(([p, q]) => segDist(cx, cz, p, q) < 30);
        let ok = true, lo = 1e9, hi = -1e9;
        for (let lx = -PW; lx <= PW && ok; lx += 1.5) for (let lz = -PD; lz <= PD && ok; lz += 1.3) {
          const x = cx + lx * co + lz * si, z = cz - lx * si + lz * co;
          if (!ctx.inMap(x, z) || ctx.blocked(x, z)) { ok = false; break; }
          for (const [p, q, w2, rr] of near) if (ctx.isCar(rr) ? segDist(x, z, p, q) < w2 + .35 : segDist(x, z, p, q) < w2 * .6) { ok = false; break; }
          const y = ctx.ground(x, z); if (y < lo) lo = y; if (y > hi) hi = y;
        }
        if (!ok || hi - lo > 2.4) continue;
        const sc = d + (hi - lo) * 6 - Math.min(hw, 6) * 2;
        if (sc < bs) { bs = sc; best = { x: cx, z: cz, yaw, road: r.n || '' }; }
      }
    }
  }
  return best;
}

// --------------------------------------------------------------- construction (repère local : x le long de la route, +z vers la route)
const MAT = {};
function mats() {
  if (MAT.ok) return MAT;
  const tex = (draw, w = 256, h = 256, rep = [1, 1]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const conc = tex((x, w, h) => { x.fillStyle = '#9d9e9b'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2200; i++) { const v = 130 + Math.random() * 45 | 0; x.fillStyle = `rgba(${v},${v},${v - 4},.35)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } x.strokeStyle = 'rgba(60,60,60,.45)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h); });
  Object.assign(MAT, {
    ok: true,
    pad: new THREE.MeshStandardMaterial({ map: conc, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    paint: new THREE.MeshBasicMaterial({ color: 0xf4f1e6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
    yellow: new THREE.MeshBasicMaterial({ color: 0xf2c21a, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2f3f0, roughness: .5 }),
    green: new THREE.MeshStandardMaterial({ color: 0x1f8a5b, roughness: .45, metalness: .1 }),
    teal: new THREE.MeshStandardMaterial({ color: 0x16485a, roughness: .5 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb9bec2, roughness: .35, metalness: .6 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a3036, roughness: .6 }),
    curb: new THREE.MeshStandardMaterial({ color: 0xd8d6cf, roughness: .85 }),
    glow: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f8ff, emissiveIntensity: 1.6 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: .08, metalness: .2, transparent: true, opacity: .55, emissive: 0x3a6a78, emissiveIntensity: .35 }),
    brick: new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: .9 }),
  });
  return MAT;
}
function sign(lines, w, h, bg = '#123a2c', fg = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((t, i) => { const fs = Math.min(c.height / (lines.length + .4) * (i ? .7 : .9), 92); x.font = (i ? '600 ' : '800 ') + fs + 'px "Barlow Condensed",system-ui,sans-serif'; x.fillText(t, c.width / 2, c.height * (i + .7) / (lines.length + .4)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}
function buildStation(st, ctx, parent) {
  const M = mats(), g = new THREE.Group(); g.name = st.name; g.position.set(st.x, 0, st.z); g.rotation.y = st.yaw; parent.add(g);
  const co = Math.cos(st.yaw), si = Math.sin(st.yaw), toW = (lx, lz) => [st.x + lx * co + lz * si, st.z - lx * si + lz * co];
  const gy = (lx, lz) => ctx.ground(...toW(lx, lz));
  const range = (x0, x1, z0, z1) => { let lo = 1e9, hi = -1e9; for (let lx = x0; lx <= x1 + .01; lx += Math.max(.5, (x1 - x0) / 4)) for (let lz = z0; lz <= z1 + .01; lz += Math.max(.5, (z1 - z0) / 4)) { const y = gy(lx, lz); lo = Math.min(lo, y); hi = Math.max(hi, y); } return [lo, hi]; };
  const box = (mat, w, h, d, lx, y, lz, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(lx, y + h / 2, lz); m.rotation.y = ry; g.add(m); return m; };
  const foot = [];
  const solid = (x0, x1, z0, z1, h) => { const [lo, hi] = range(x0, x1, z0, z1); foot.push({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, b]) => toW(a, b)), y: lo - .5, top: hi + h }); };
  // dalle qui épouse le sol (grille de 1 m), légèrement au-dessus, sans scintillement
  const nx = PW * 2, nz = PD * 2, pg = new THREE.PlaneGeometry(PW * 2, PD * 2, nx, nz).rotateX(-Math.PI / 2), pos = pg.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, gy(pos.getX(i), pos.getZ(i)) + .07);
  pg.computeVertexNormals(); const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * PW / 2, uv.getY(i) * PD / 2);
  const pad = new THREE.Mesh(pg, M.pad); pad.receiveShadow = true; g.add(pad);
  // marquages au sol : bandes jaunes autour de l'îlot, cases blanches, flèches
  const mark = (mat, w, d, lx, lz) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat); m.position.set(lx, gy(lx, lz) + .085, lz); g.add(m); };
  for (const lz of [-.25, 3.85]) mark(M.yellow, 8.6, .12, -2, lz);
  for (const lx of [2.6, 4.9, 7.2]) mark(M.paint, .1, 3.0, lx, 4.6);
  for (const lx of [-6.4, -2, 2.4]) mark(M.paint, .9, .12, lx, 5.9);
  // îlot des pompes et auvent
  const [ilo, ihi] = range(-6, 2, 1.1, 2.5), itop = ihi + .2;
  box(M.curb, 8.2, itop - ilo + .1, 1.4, -2, ilo - .1, 1.8); solid(-6.1, 2.1, 1.1, 2.5, 1.9);
  for (const lx of [-3.3, -.7]) { prop(g, 'gas-pump', lx - .25, itop, 2.12, { ry: 0 }); prop(g, 'gas-pump', lx + .25, itop, 1.48, { ry: Math.PI }); }
  const [clo, chi] = range(-7.5, 3.5, -2.2, 5.8), cy = chi + 4.6;
  box(M.white, 11.4, .55, 8.2, -2, cy, 1.8); box(M.green, 11.5, .32, 8.3, -2, cy + .55, 1.8);
  const band = sign([BRAND], 11.5, .55, '#1f8a5b'); for (const [lz, ry] of [[5.97, 0], [-2.37, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, .5), band); m.position.set(-2, cy + .3, lz); m.rotation.y = ry; g.add(m); }
  for (const lx of [-6.2, -3.2, -.8, 2.2]) for (const lz of [.3, 3.3]) box(M.glow, 1.6, .04, .25, lx, cy - .04, lz);
  for (const lx of [-5.6, 1.6]) { box(M.steel, .36, cy - itop, .36, lx, itop, 1.8); }
  // boutique (fond gauche)
  const [klo, khi] = range(-8.6, -1.6, -6.4, -3.4), ky = klo - .3, kh = khi - klo + 3.4;
  box(M.brick, 7, kh, 3.0, -5.1, ky, -4.9); box(M.green, 7.1, .45, 3.1, -5.1, ky + kh, -4.9);
  box(M.glass, 4.6, 2.2, .05, -5.6, khi + .05, -3.38); box(M.dark, 1.1, 2.25, .06, -2.6, khi + .02, -3.37);
  const ks = new THREE.Mesh(new THREE.PlaneGeometry(4.2, .62), sign(['BOUTIQUE · CAFÉ'], 4.2, .62, '#16485a')); ks.position.set(-5.1, ky + kh + .22, -3.33); g.add(ks);
  solid(-8.6, -1.6, -6.4, -3.4, 3.6);
  // atelier express (fond droit), ouvert vers la route
  const [alo, ahi] = range(.6, 8.6, -6.4, -2.6), ay = alo - .3, ah = ahi - alo + 3.6;
  box(M.brick, 8, ah, .25, 4.6, ay, -6.3); box(M.brick, .25, ah, 3.8, .7, ay, -4.5); box(M.brick, .25, ah, 3.8, 8.5, ay, -4.5);
  box(M.teal, 8.3, .35, 4.1, 4.6, ay + ah, -4.45);
  const as = new THREE.Mesh(new THREE.PlaneGeometry(4.6, .6), sign(['ATELIER EXPRESS · RÉPARATION'], 4.6, .6, '#16485a')); as.position.set(4.6, ay + ah - .15, -2.38); g.add(as);
  foot.push(...[[.5, 8.7, -6.45, -6.15], [.55, .85, -6.4, -2.6], [8.35, 8.65, -6.4, -2.6]].map(([x0, x1, z0, z1]) => { const [lo, hi] = range(x0, x1, z0, z1); return { p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, b]) => toW(a, b)), y: lo - .5, top: hi + 3.6 }; }));
  mark(M.yellow, 3.0, .12, 4.6, -2.7);
  const ag = (lx, lz) => gy(lx, lz) + .07;
  prop(g, 'tire-changer', 7.6, ag(7.6, -5.4), -5.5, { ry: -.6 }); prop(g, 'tire-stack', 1.5, ag(1.5, -5.6), -5.6);
  prop(g, 'car-jack', 3.8, ag(3.8, -4.8), -4.8, { ry: 1.2 }); prop(g, 'oil-can', 6.0, ag(6, -6), -6.0); prop(g, 'jerry-can', 6.5, ag(6.5, -6), -6.0);
  prop(g, 'car-tire', 2.4, ag(2.4, -5.9), -5.95, { rx: Math.PI / 2 });
  prop(g, 'jerry-can', -1.2, ag(-1.2, -3.2), -3.1, { ry: .4 }); prop(g, 'jerry-can', -.9, ag(-.9, -3.2), -3.15, { ry: -.2 });
  // totem des prix, côté route
  const [tlo, thi] = range(7.6, 8.4, 5.0, 5.6);
  box(M.dark, .9, thi - tlo + 5.2, .5, 8, tlo - .2, 5.3);
  const tt = sign([BRAND, 'Sans plomb 95   1.89', 'Super 98   2.02', 'Diesel   1.97', 'Atelier express'], .86, 3.0, '#123a2c');
  for (const [lz, ry] of [[5.56, 0], [5.04, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.84, 3.0), tt); m.position.set(8, thi + 3.3, lz); m.rotation.y = ry; g.add(m); }
  solid(7.5, 8.5, 5.0, 5.6, 5);
  // collisions : bâtiments réels de Lausanne (addFoot) ou solides de la scène (Riviera)
  ctx.addSolids(foot);
  // repère au-dessus de la station
  const pole = panel(g, ['⛽ ' + st.name, 'E : plein · réparation · boutique'], -2, cy + 1.6, 1.8, 5.2, .9, 0, ['#0f2a21', '#7dffb6']); pole.material.depthWrite = false; st.panel = pole;
  st.g = g; st.y = gy(0, 0); st.toL = (x, z) => { const dx = x - st.x, dz = z - st.z; return [dx * co - dz * si, dx * si + dz * co]; };
  return st;
}

// --------------------------------------------------------------- contextes : Lausanne et villes de la Riviera
function lausanneCtx() {
  const edge = { x0: -268, x1: 268, z0: -268, z1: 268 }; // au-delà, décor de fond sans collisions : on reste dans la ville jouable
  return {
    roads: W.roads.filter(r => r.p && r.p.length > 1), isCar: r => !!r.car,
    inMap: (x, z) => x > edge.x0 && x < edge.x1 && z > edge.z0 && z < edge.z1,
    ground: (x, z) => Math.max(terrainH(x, z), groundAt(x, z)),
    blocked: (x, z) => solidAt(x, z, groundAt(x, z) + 1) || (W.bridges || []).some(b => b.deckAt(x, z) !== null) || (W.stairs?.at?.(x, z) ?? null) !== null,
    addSolids: f => addFoot(f), radius: 340,
  };
}
function inPoly(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
function townCtx(sc) {
  const polys = (sc.solids || []).filter(s => s.poly && s.bb), props = (sc.solids || []).filter(s => !s.poly);
  return {
    roads: (sc.roadsD || []).filter(r => r.p && r.p.length > 1), isCar: r => !/foot|path|steps|pedestrian|cycle|rail|track/.test(r.k || '') && (r.w || 5) >= 4.5,
    inMap: (x, z) => (sc.hAt(x, z) ?? -1) > .5 && (!sc.mapEdge || (x > sc.mapEdge.x0 + 6 && x < sc.mapEdge.x1 - 6 && z > sc.mapEdge.z0 + 6 && z < sc.mapEdge.z1 - 6)),
    ground: (x, z) => sc.floor(x, z) ?? 0,
    blocked: (x, z) => polys.some(s => x > s.bb[0] - .6 && x < s.bb[1] + .6 && z > s.bb[2] - .6 && z < s.bb[3] + .6 && inPoly(s.poly, x, z)) || props.some(o => o.r ? Math.hypot(o.x - x, o.z - z) < o.r + .4 : o.hw !== undefined && Math.abs(o.x - x) < o.hw + .4 && Math.abs(o.z - z) < o.hd + .4)
      || (sc.piers || []).some(pr => pr.bb && x > pr.bb[0] && x < pr.bb[1] && z > pr.bb[2] && z < pr.bb[3]),
    addSolids: f => { for (const o of f) { const xs = o.p.map(q => q[0]), zs = o.p.map(q => q[1]); sc.solids.push({ poly: o.p, bb: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], y0: o.y, top: o.top }); } },
    radius: 320,
  };
}
function build(id) {
  if (LISTS[id]) return LISTS[id];
  const sc = trCur();
  if (id === 'lausanne') {
    if (!W.roads?.length) return [];
    const ctx = lausanneCtx(), out = [];
    for (const d of LAUSANNE) {
      const t0 = performance.now(), q = findSpot(d.real, d.r ? { ...ctx, radius: d.r } : ctx, out);
      if (!q) { console.warn('station introuvable', d.name); continue; }
      out.push(buildStation({ ...d, ...q }, ctx, scene)); if (window.__STLOG) console.log(d.name, Math.round(performance.now() - t0) + ' ms', q);
    }
    return LISTS[id] = out;
  }
  if (!TOWNS[id] || !sc || !sc.g || !sc.hAt || !sc.roadsD) return [];
  const ctx = townCtx(sc), sp = sc.spawn || { x: 0, z: 0 };
  // à l'écart du centre et du lac : vers l'amont, à ~220 m de la gare
  const L = sc.landmarks || {}, g0 = L.gare || [sp.x, sp.z];
  let q = null;
  for (const [dx, dz] of [[0, -220], [180, -150], [-180, -150], [220, 0], [-220, 0], [0, -120]]) { q = findSpot([g0[0] + dx, g0[1] + dz], { ...ctx, radius: 150 }, []); if (q) break; }
  if (!q) { console.warn('station introuvable', id); return LISTS[id] = []; }
  return LISTS[id] = [buildStation({ id: 'st_' + id, name: TOWNS[id], ...q }, ctx, sc.g)];
}

// --------------------------------------------------------------- menu de la station
function close() { if (ov) { ov.remove(); ov = null; } }
function menu(st, msg) {
  close(); ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(4,6,10,.6);display:flex;align-items:center;justify-content:center;font-family:"Barlow Condensed",system-ui,sans-serif';
  const box = document.createElement('div');
  box.style.cssText = 'width:min(420px,94vw);max-height:90vh;overflow:auto;background:#0f1a16;border:2px solid #3ad68a;border-radius:12px;padding:12px;color:#f4f1ea;font-size:17px;touch-action:pan-y';
  ov.appendChild(box); document.body.appendChild(ov); document.exitPointerLock?.();
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  const el = (tag, css, txt) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; box.appendChild(e); return e; };
  const btn = (txt, fn, css = '') => { const b = el('button', 'display:block;width:100%;margin:5px 0;padding:10px;border:0;border-radius:8px;background:#1d2e28;color:#fff;font:inherit;text-align:left;' + css, txt); b.type = 'button'; b.onclick = fn; b.disabled = !fn; if (!fn) b.style.opacity = '.55'; return b; };
  const pay = (price, why, fn, done) => () => { if (S.money < price) return menu(st, 'Pas assez de CHF'); addMoney(-price, st.name + ' · ' + why); fn(); try { save(A.pl, A.pl.car); } catch (e) {} menu(st, done); };
  el('div', 'font-size:23px;font-weight:700;color:#3ad68a', '⛽ ' + st.name);
  el('div', 'margin-bottom:6px;opacity:.85', BRAND + ' · CHF ' + S.money.toLocaleString('fr-CH') + (msg ? ' · ' + msg : ''));
  const c = A.pl.car;
  if (c && MODELS[c.kind]) {
    const dmg = Math.round(c.damage || 0), price = Math.max(60, repairCost(c));
    el('div', 'font-weight:700', MODELS[c.kind].name + ' · dégâts ' + dmg + ' %');
    btn(dmg < 1 ? 'Réparation · véhicule intact' : 'Réparer à l’atelier express · ' + price + ' CHF', dmg < 1 ? null : pay(price, 'Réparation', () => {
      c.damage = 0; const g = c.shell?.geometry, o = g?.userData.orig; if (o) { g.attributes.position.array.set(o); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
      try { careerState().repairs++; } catch (e) {}
    }, 'Véhicule réparé'));
    const boost = c._plein && c._plein > performance.now();
    btn(boost ? 'Plein Super 98 · déjà fait (' + Math.ceil((c._plein - performance.now()) / 60000) + ' min)' : 'Plein Super 98 · 95 CHF · +8 % de vitesse 3 min', boost ? null : pay(95, 'Plein Super 98', () => fill(c), 'Plein fait, moteur au top'));
    btn('Plein Sans plomb 95 · 70 CHF', pay(70, 'Plein Sans plomb 95', () => {}, 'Plein fait'));
    btn('Lavage express · 25 CHF', pay(25, 'Lavage', () => wash(c), 'Carrosserie brillante'));
  } else {
    el('div', 'opacity:.85', 'Arrête ta voiture sous l’auvent ou devant l’atelier express pour le plein et les réparations.');
    btn('☕ Café et croissant · 6 CHF', pay(6, 'Café', () => { S.stamina = 100; }, 'Endurance au maximum'));
    btn('🥪 Sandwich et boisson · 12 CHF', pay(12, 'Sandwich', () => { S.hp = Math.min(100, (S.hp || 0) + 40); }, 'Santé +40'));
    btn('🛢️ Bidon d’essence · 30 CHF', pay(30, 'Bidon', () => { S.sup = S.sup || {}; S.sup.bidons = (S.sup.bidons || 0) + 1; }, 'Bidon rangé dans le coffre'));
  }
  btn('Fermer', close, 'text-align:center;background:#3ad68a;color:#0f1a16;font-weight:700');
}
function fill(c) {
  c._plein = performance.now() + 180000; c._pleinBase = c._pleinBase || { maxV: c.M.maxV, acc: c.M.acc };
  c.M = { ...c.M, maxV: c._pleinBase.maxV * 1.08, acc: c._pleinBase.acc * 1.08 };
}
function wash(c) { if (c.paint) { c.paint.roughness = Math.max(.08, (c.paint.roughness ?? .4) * .6); c.paint.needsUpdate = true; } }

// --------------------------------------------------------------- boucle, cartes
export function stationsTick(dt) {
  if (!A) return;
  t0 += dt;
  const p = A.pl, id = cityId(), sc = trCur();
  // notre garage du Petit-Chêne : coin atelier
  if (sc && sc.id === 'garage') { try { homeGarageTick(sc, window.__MAISON?.layout, sc.floor?.(0, 0) ?? 7600); } catch (e) { if (!window.__atErr) { window.__atErr = 1; console.warn('atelier garage', e); } } }
  // fin du bonus du plein
  const c = p.car; if (c && c._plein && performance.now() > c._plein) { c._plein = 0; if (c._pleinBase) { c.M = { ...c.M, ...c._pleinBase }; c._pleinBase = null; } }
  if (W.inside) return;
  if (id !== 'lausanne' && !TOWNS[id]) return;
  const list = build(id);
  for (const st of list) {
    const d = Math.hypot(p.x - st.x, p.z - st.z);
    st.g.visible = d < 420;
    if (st.panel) st.panel.visible = d < 160;
    if (ov || d > 14) continue;
    const [lx, lz] = st.toL(p.x, p.z);
    if (Math.abs(lx) > PW + .5 || Math.abs(lz) > PD + .8) continue;
    if (Math.abs((p.y ?? st.y) - st.y) > 6) continue;
    if (p.car) { if (Math.abs(p.car.speed || 0) < 4) A.prompt('<b>E</b> ⛽ ' + st.name + ' · plein, réparation, lavage', () => { p.car.vx = p.car.vz = p.car.speed = 0; menu(st); }); }
    else A.prompt('<b>E</b> ⛽ ' + st.name + ' · boutique', () => menu(st));
  }
  if (ov && p.car) { p.car.vx = p.car.vz = p.car.speed = 0; }
}
export function stationsMap(c, P, r, edge) {
  for (const st of LISTS[cityId()] || []) {
    let [x, y] = P(st.x, st.z); if (edge) { const l = Math.hypot(x, y); if (l > edge) { x *= edge / l; y *= edge / l; } }
    c.save(); c.translate(x, y); c.fillStyle = '#0f1a16'; c.strokeStyle = '#3ad68a'; c.lineWidth = r * .18; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke();
    c.scale(r / 10, r / 10); c.fillStyle = '#ffffff'; c.fillRect(-4.5, -5.5, 6, 11); c.fillStyle = '#0f1a16'; c.fillRect(-3.2, -4.2, 3.4, 3);
    c.strokeStyle = '#ffffff'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(1.5, -3); c.lineTo(4.5, -1); c.lineTo(4.5, 3.5); c.stroke(); c.restore();
  }
}
export const stationIcons = () => (LISTS[cityId()] || []).map(st => ({ id: st.id, name: st.name, x: st.x, z: st.z, t: '⛽', col: '#1f8a5b', big: true }));
window.__STATIONS = { LISTS, build, menu, findSpot, lausanneCtx, close };
