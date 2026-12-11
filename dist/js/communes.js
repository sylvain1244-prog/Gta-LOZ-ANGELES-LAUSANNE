import {roadClearance,fountainSpot} from './clean-district.js';
// v40 « Repères officiels » : détails ajoutés d'après les sites officiels des communes
// (lausanne.ch, montreux.ch, villeneuve.ch, inventaire ISOS) et le fichier LOZ'ANGELES de l'utilisateur (fontaines des places).
// Lausanne : fontaines des places, fontaine de la Justice à la Palud, horloge à automates (9 h – 19 h),
//   marché campagnard (mercredi et samedi matin), panneaux des monuments.
// Villeneuve : fontaine néo-gothique et jeune chêne place du Temple, fontaine et châtaigniers place de la Gare,
//   Point i, jet d'eau devant le port, Jardin médiéval rue des Pressoirs, marché (2e et dernier samedis, mars-octobre).
// Montreux : Point i place de l'Eurovision, marché sur les quais (vendredi 8 h – 14 h).
import { THREE, scene } from './core.js';
import { W, groundAt, terrainH, solidAt } from './world.js';
import { ENV } from './env.js';
import { label } from './trains.js';
import { buildFountain, fontainesTick } from './fontaines.js'; // v54 : fontaines vaudoises détaillées

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .7, metalness: o.m ?? 0 });
const STONE = std(0xb9ad94), STONE2 = std(0x9a8f78), WATER = new THREE.MeshStandardMaterial({ color: 0x5aa8d0, roughness: .1, metalness: .2, transparent: true, opacity: .85 });
const TICK = [];
const now = () => new Date();
// jour réel : 0 dim … 6 sam
const isMarketLau = () => { const d = now().getDay(); return (d === 3 || d === 6) && ENV.hour >= 6 && ENV.hour < 13; };
const isMarketMtx = () => now().getDay() === 5 && ENV.hour >= 8 && ENV.hour < 14;
const isMarketVil = () => { const d = now(), m = d.getMonth(); if (d.getDay() !== 6 || m < 2 || m > 9) return false; const n = Math.ceil(d.getDate() / 7), last = d.getDate() + 7 > new Date(d.getFullYear(), m + 1, 0).getDate(); return (n === 2 || last) && ENV.hour >= 8 && ENV.hour < 16; };

// fontaine : bassin octogonal, eau, colonne ; statue de la Justice (glaive et balance) en option
function fountain(par, x, y, z, o = {}) {
  try { return buildFountain(par, x, y, z, { slope: o.slope, style: o.style || (o.justice ? 'justice' : o.gothic ? 'gothique' : 'classique'), r: o.r || (o.justice ? 1.9 : 1.8), rot: o.rot || 0, cover: !!o.cover, name: o.name, year: o.year || (o.justice ? '1585' : o.gothic ? '1855' : '') }); } catch (e) { console.warn('fontaine v54', e); }
  return oldFountain(par, x, y, z, o);
}
function oldFountain(par, x, y, z, o = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); par.add(g);
  const r = o.r || 1.8, b = new THREE.Mesh(new THREE.CylinderGeometry(r, r + .1, .75, 8), STONE); b.position.y = .375; g.add(b);
  const w = new THREE.Mesh(new THREE.CylinderGeometry(r - .2, r - .2, .04, 8), WATER); w.position.y = .66; g.add(w);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, o.gothic ? 2.6 : 1.9, o.gothic ? 6 : 8), STONE2); col.position.y = o.gothic ? 1.6 : 1.2; g.add(col);
  if (o.gothic) { for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.ConeGeometry(.12, .7, 4), STONE2); const a = i * Math.PI / 2; p.position.set(Math.cos(a) * .3, 3.1, Math.sin(a) * .3); g.add(p); } const sp = new THREE.Mesh(new THREE.ConeGeometry(.24, 1.1, 6), STONE2); sp.position.y = 3.4; g.add(sp); }
  else { const cap = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .14, 8), STONE2); cap.position.y = 2.2; g.add(cap); }
  // deux becs qui coulent
  for (const s of [-1, 1]) { const j = new THREE.Mesh(new THREE.CylinderGeometry(.03, .05, .5, 5), WATER); j.rotation.z = s * .9; j.position.set(s * .45, 1.05, 0); g.add(j); }
  if (o.justice) { // statue peinte : robe bleue, manteau rouge, glaive et balance dorés
    const s = new THREE.Group(); s.position.y = 2.3; g.add(s);
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(.16, .3, 1, 8), std(0x2a4a8a)); robe.position.y = .5; s.add(robe);
    const cape = new THREE.Mesh(new THREE.CylinderGeometry(.18, .26, .6, 8, 1, true, 0, Math.PI), std(0x9a1a1a)); cape.position.set(0, .75, -.02); s.add(cape);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), std(0xe8c8a8)); head.position.y = 1.15; s.add(head);
    const band = new THREE.Mesh(new THREE.TorusGeometry(.13, .025, 4, 12), std(0xf2f2f2)); band.position.y = 1.17; band.rotation.x = Math.PI / 2; s.add(band);
    const gold = std(0xd8b04a, { m: .6, r: .3 });
    const sword = new THREE.Mesh(new THREE.BoxGeometry(.04, .8, .02), std(0xd8d8e0, { m: .8, r: .2 })); sword.position.set(.3, 1.25, 0); s.add(sword);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(.5, .03, .03), gold); beam.position.set(-.3, 1.15, 0); s.add(beam);
    for (const k of [-1, 1]) { const pan = new THREE.Mesh(new THREE.CylinderGeometry(.08, .05, .03, 8), gold); pan.position.set(-.3 + k * .22, .98, 0); s.add(pan); }
    TICK.push(() => { s.rotation.y = 0; });
  }
  return g;
}
function tree(par, x, y, z, col = 0x3f6a2e, h = 5, r = 2.2) {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(.18, .26, h * .55, 6), std(0x5a4030)); t.position.set(x, y + h * .27, z); par.add(t);
  const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), std(col, { r: .9 })); c.position.set(x, y + h * .7, z); c.scale.y = .85; par.add(c);
}
// étals de marché (bâches colorées, cageots) ; visibles seulement les jours de marché
function market(par, pts, yAt, when) {
  const grp = new THREE.Group(); par.add(grp); const cols = [0xc0392b, 0x2e86c1, 0xf2f2f2, 0x27ae60, 0xe67e22], fr = [0xe84a2a, 0xf2c22a, 0x6ac83a, 0xff8a2a, 0x8a3ab0];
  pts.forEach(([x, z, a], i) => { const y = yAt(x, z), s = new THREE.Group(); s.position.set(x, y, z); s.rotation.y = a || 0; grp.add(s);
    const tab = new THREE.Mesh(new THREE.BoxGeometry(2.6, .08, 1), std(0x8a6a48)); tab.position.y = .85; s.add(tab);
    for (const k of [-1.2, 1.2]) for (const m of [-.45, .45]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, 2.2, .06), std(0x5a5e64)); l.position.set(k, 1.1, m); s.add(l); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.8, .06, 1.4), std(cols[i % cols.length])); roof.position.set(0, 2.2, 0); roof.rotation.x = -.12; s.add(roof);
    for (let c = 0; c < 4; c++) { const cr = new THREE.Mesh(new THREE.BoxGeometry(.5, .2, .4), std(fr[(i + c) % fr.length])); cr.position.set(-.9 + c * .6, 1, 0); s.add(cr); } });
  TICK.push(() => { grp.visible = when(); });
  return grp;
}
// panneau de lieu (fond crème, liseré doré) visible de près
function sign(par, x, y, z, txt, w = 6, col = '#2a1e0a', bg = 'rgba(244,236,214,.92)') { const s = label(txt, col, bg, w); s.position.set(x, y, z); par.add(s); TICK.push(p => { s.visible = !p || Math.hypot(p.x - x, p.z - z) < 140; }); return s; }
// horloge à automates : cadran + petites figures qui tournent à l'heure pile (9 h – 19 h)
function automates(par, x, y, z, face) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = face; par.add(g);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(.3, 3.6, .3), std(0x3a2e22)); pole.position.y = 1.8; g.add(pole);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, .5), std(0x6a4a2a)); box.position.y = 4.3; g.add(box);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), std(0xf4ecd6)); dial.position.set(0, 4.55, .26); g.add(dial);
  const hh = new THREE.Mesh(new THREE.BoxGeometry(.05, .3, .02), std(0x111111)); hh.position.set(0, 4.55, .28); g.add(hh); hh.geometry.translate(0, .14, 0);
  const mm = new THREE.Mesh(new THREE.BoxGeometry(.04, .42, .02), std(0x111111)); mm.position.set(0, 4.55, .29); g.add(mm); mm.geometry.translate(0, .2, 0);
  const stage = new THREE.Group(); stage.position.set(0, 3.7, .3); g.add(stage);
  const cl = [0x2a4a8a, 0x9a1a1a, 0x2a7a3a, 0xd8b04a, 0x6a2a8a];
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(.05, .09, .32, 6), std(cl[i])); const a = i / 5 * Math.PI * 2; f.position.set(Math.cos(a) * .55, .16, Math.sin(a) * .2); stage.add(f); }
  TICK.push(() => { const h = ENV.hour, m = (h % 1) * 60; hh.rotation.z = -(h % 12) / 12 * Math.PI * 2; mm.rotation.z = -m / 60 * Math.PI * 2; const show = h >= 9 && h < 19.05 && m < 3; stage.visible = show; if (show) stage.rotation.y += .03; });
  return g;
}

// ------------------------------------------------------------------ Lausanne (ville principale)
// places et fontaines : liste reprise de LOZ'ANGELES Édition Léman (même repère que nos routes swissTLM3D)
// v54 : style de chaque fontaine (auge = bassin rectangulaire avec pilier au bout, comme dans les villages vaudois)
const STYLE_LAU = { 'Place de la Riponne': ['classique', 2.3], 'Place de la Cathédrale': ['auge', 1.5], 'Place Saint-François': ['classique', 1.9], 'Place Pépinet': ['auge', 1.45], 'Place de la Louve': ['classique', 1.5], 'Place Madeleine': ['auge', 1.5], 'Place Centrale': ['classique', 1.8], 'Place Bel-Air': ['auge', 1.45], 'Place Grand-Saint-Jean': ['classique', 1.6], 'Place Marc-Louis-Arlaud': ['auge', 1.5] };
const PLACES_LAU = [['Fontaine de la Justice', 38, -3, 1], ['Place de la Riponne', -11, -188], ['Place de la Cathédrale', 211, -72], ['Place Saint-François', 49, 243], ['Place Pépinet', -15, 76], ['Place de la Louve', -18, 25], ['Place Madeleine', 71, -112], ['Place Centrale', -64, 107], ['Place Bel-Air', -254, -42], ['Place Grand-Saint-Jean', -113, -5], ['Place Marc-Louis-Arlaud', -42, -98]];
// monuments (lausanne.ch) : position = centre du bâtiment réel dans nos empreintes (swissBUILDINGS3D)
const MONU_LAU = [['Église Saint-François · XIIIe siècle', 62, 235, 30], ['Cathédrale · gothique', 203, -85, 48], ['Palais de Rumine · 1898-1906 · musées', -44, -218, 34], ['Tour Bel-Air', -283, -32, 52], ["Place de l'Europe · Flon", -193, 113, 9], ['Quartier du Rôtillon · piéton', 200, 140, 8], ['Grand-Pont · 1844', -120, 60, 10]];
export function communesLausanne(api) {
  API_ = api;
  const gy = (x, z) => groundAt(x, z, terrainH(x, z) + 3);
  const free = (x, z) => !solidAt(x, z, terrainH(x, z) + 1);
  const spot = (x, z, r0 = 0) => { for (let r = r0; r < 22; r += 1.5) for (let a = 0; a < 6.28; a += .45) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if ([[0, 0], [2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]].every(([u, v]) => free(X + u, Z + v))) return [X, Z]; } return null; };
  const g = new THREE.Group(); g.name = 'communes-lausanne'; scene.add(g);
  const out = { fountains: [], market: null }, offRoad=roadClearance(W.roads);
  for (const [n,x,z,j] of PLACES_LAU) { const [style,r]=STYLE_LAU[n]||['justice',1.9];
    const q=fountainSpot(x,z,(r+.76)*(style==='auge'?1.55:1),{floor:gy,free,offRoad}); if(!q)continue; { const st = STYLE_LAU[n] || [], rr = (st[1] || 1.9) + .9; let lo = 1e9, hi = -1e9; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, h = gy(q[0] + Math.cos(a) * rr * (st[0] === 'auge' ? 1.5 : 1), q[1] + Math.sin(a) * rr); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    fountain(g, q[0], lo, q[1], { slope: hi - lo, justice: !!j, style: st[0], r: st[1], rot: st[0] === 'auge' ? Math.round((x * 13 + z * 7) % 4) * Math.PI / 2 + .02 : 0, cover: true, name: n }); } out.fountains.push([n, q[0], q[1]]);
    if (j) { sign(g, q[0], gy(q[0], q[1]) + 4.6, q[1], 'Fontaine de la Justice · Palud', 5);
      const c = spot(x + 10, z - 4, 2); if (c) automates(g, c[0], gy(c[0], c[1]), c[1], Math.atan2(q[0] - c[0], q[1] - c[1]));
      const pts = []; for (let k = 0; k < 6; k++) { const s = spot(x + Math.cos(k) * 9, z + Math.sin(k) * 9, 0); if (s && pts.every(p => Math.hypot(p[0] - s[0], p[1] - s[1]) > 3.2) && Math.hypot(s[0] - q[0], s[1] - q[1]) > 3.5) pts.push([s[0], s[1], Math.atan2(q[0] - s[0], q[1] - s[1])]); }
      out.market = market(g, pts, gy, isMarketLau); sign(g, x - 6, gy(x - 6, z + 8) + 3.2, z + 8, 'Marché campagnard · mer. & sam. matin', 4.6); } }
  for (const [t, x, z, h] of MONU_LAU) sign(g, x, gy(x, z) + h, z, t, 7);
  return out;
}

// ------------------------------------------------------------------ villes de la Riviera (appelé depuis trains.js)
export function communesCity(sc, D, { g, Y, hz, hAt, free }) {
  const road = n => { const P = []; for (const r of D.roads || []) if (r.n === n && r.p) P.push(...r.p); if (!P.length) return null; return [P.reduce((a, q) => a + q[0], 0) / P.length, P.reduce((a, q) => a + q[1], 0) / P.length]; };
  const spot = (x, z, r0 = 0, clear = 2.4) => { for (let r = r0; r < 30; r += 1.5) for (let a = 0; a < 6.28; a += .45) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if ((hAt(X, Z) ?? 0) > .3 && [[0, 0], [clear, 0], [-clear, 0], [0, clear], [0, -clear]].every(([u, v]) => free(X + u, Z + v))) return [X, Z]; } return null; };
  const y = (x, z) => Y + hz(x, z);
  const L = D.landmarks || {},offRoad=roadClearance(D.roads);
  const basin=(q,r)=>fountainSpot(q[0],q[1],r+.75,{floor:(x,z)=>(hAt(x,z)??0)>.3?y(x,z):null,free,offRoad});
  if (sc.id === 'villeneuve') {
    const pt = road('Place du Temple'); if (pt) { const q=basin(pt,1.6); if(q){ fountain(g, q[0], y(...q), q[1], { gothic: true, r: 1.6 }); sign(g, q[0], y(...q) + 4.6, q[1], 'Fontaine néo-gothique · 1855', 4.6); const o = spot(q[0] + 4, q[1] + 3, 0, 1.6); if (o) tree(g, o[0], y(...o), o[1], 0x4a7a2e, 4, 1.4); } }
    const pg = road('Place de la Gare'); if (pg) { const q=basin(pg,1.5); if(q){ fountain(g, q[0], y(...q), q[1], { r: 1.5 }); for (const k of [-1, 1]) { const c = spot(q[0] + k * 6, q[1] + 3, 0, 2); if (c) tree(g, c[0], y(...c), c[1], 0x3a6a26, 7, 2.8); }
      const i = spot(q[0] - 7, q[1] - 4, 0, 1.5); if (i) { const k = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 1.6), std(0xf4f0e6)); k.position.set(i[0], y(...i) + 1.2, i[1]); g.add(k); sign(g, i[0], y(...i) + 3.2, i[1], 'ℹ Point i · Office du tourisme', 4.2, '#ffffff', 'rgba(200,16,46,.92)'); }
      const pts = []; for (let k = 0; k < 5; k++) { const s = spot(q[0] + 8 + k * 3.2, q[1] + 6, 0, 1.6); if (s) pts.push([s[0], s[1], 0]); } market(g, pts, y, isMarketVil); } }
    const jp = road('Rue des Pressoirs'); if (jp) { const q = spot(jp[0], jp[1], 3, 3); if (q) { const bed = std(0x6a4a2a), herb = [0x5a8a3a, 0x8aa040, 0x6a9a5a, 0xb07ab0]; for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, .35, 1), bed); b.position.set(q[0] + (i % 2) * 2 - 1, y(...q) + .18, q[1] + (i >> 1) * 1.6 - .8); g.add(b); const h2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, .3, .8), std(herb[i])); h2.position.set(b.position.x, b.position.y + .3, b.position.z); g.add(h2); } sign(g, q[0], y(...q) + 2.8, q[1], 'Jardin médiéval', 4); } }
    const pt0 = L.port; if (pt0) { let best = null; for (let r = 10; r < 70 && !best; r += 4) for (let a = 0; a < 6.28; a += .3) { const X = pt0[0] + Math.cos(a) * r, Z = pt0[1] + Math.sin(a) * r, h = hAt(X, Z); if (h !== null && h < -1) { best = [X, Z]; break; } }
      if (best) { const jet = new THREE.Mesh(new THREE.CylinderGeometry(.08, .35, 9, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8f4ff, transparent: true, opacity: .6, roughness: .1 })); jet.position.set(best[0], Y + 4.5, best[1]); g.add(jet); TICK.push(() => { jet.scale.y = .9 + Math.sin(performance.now() / 300) * .08; }); } }
  }
  if (sc.id === 'montreux') {
    const ev = road("Place de l'Eurovision"); if (ev) { const i = spot(ev[0], ev[1], 0, 1.5); if (i) { const k = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 1.6), std(0xf4f0e6)); k.position.set(i[0], y(...i) + 1.2, i[1]); g.add(k); sign(g, i[0], y(...i) + 3.2, i[1], 'ℹ Point i · Office du tourisme', 4.2, '#ffffff', 'rgba(200,16,46,.92)'); } }
    const qr = road('Quai de la Rouvenaz'); if (qr) { const pts = []; for (let k = 0; k < 7; k++) { const s = spot(qr[0] - 12 + k * 4, qr[1], 0, 1.6); if (s && pts.every(p => Math.hypot(p[0] - s[0], p[1] - s[1]) > 3.2)) pts.push([s[0], s[1], 0]); } market(g, pts, y, isMarketMtx); sign(g, qr[0], y(...qr) + 3.6, qr[1], 'Marché sur les quais · vendredi 8 h – 14 h', 5); }
  }
}
let API_ = null;
export function communesTick(p) { for (const f of TICK) f(p); try { fontainesTick(p, API_); } catch (e) {} }
export const COMMUNES_DBG = { isMarketLau, isMarketMtx, isMarketVil, PLACES_LAU, MONU_LAU };
