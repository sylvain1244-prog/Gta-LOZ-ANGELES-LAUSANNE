// Arrêts de bus réalistes (abribus vitré avec vitrine rétro-éclairée, mât à panneau « H », poubelle, banc en bois)
// et panneaux d'affichage routiers (format F12 sur deux poteaux). Tout est fusionné/instancié : une dizaine
// d'appels de rendu au total. Les affiches (ici et dans details.js) viennent de posterCanvas(), qui dessine des
// affiches dignes d'une vraie campagne : dégradé, montagnes, bloc diagonal, logo, mentions légales, grain.
import { THREE, scene, hash } from './core.js';
import { W, groundAt, terrainH } from './world.js';
import { free } from './life.js';
import { ENV } from './env.js';
import { refl } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ------------------------------------------------------------------ affiches
const ADS = [
  ['BOISSON ÉCLAIR', 'L’énergie des héros. Sans ailes.', '#1d3a8a', '#ffd36a'], ['CHASSELAS COSMIQUE', 'Vins de Lavaux · à déguster avec modération', '#5a1a2a', '#f1e2b8'],
  ['MÉTRO m2', 'Plus rapide qu’un héros. Presque.', '#e2001a', '#ffffff'], ['LAUSANNE-PLAGE', 'Ouchy tout l’été · entrée libre', '#1a8ad8', '#ffffff'],
  ['SUISSE-TOI', 'Fond dans la bouche, pas dans la cape', '#4a2414', '#f6e7c1'], ['MC RÖSTI', 'Le menu Bouclier · 9.90', '#b0141c', '#ffd23a'],
  ['FESTIVAL DE LA RIPONNE', 'Concerts gratuits · tout l’été', '#ff4ad8', '#1a0a1a'], ['ASSURANCE ANTI-VILAIN', 'Votre voiture a volé ? Nous aussi.', '#5a2a8a', '#ffffff'],
];
const lumS = hex => new THREE.Color(hex).getHSL({}, THREE.SRGBColorSpace).l;
function rng(seed) { let s = (seed * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }
function fit(g, t, font, maxW, size) { let s = size; do { g.font = `bold ${s}px ${font}, sans-serif`; s -= 2; } while (g.measureText(t).width > maxW && s > 12); return s + 2; }
function wrap(g, text, maxW) { const out = []; let cur = ''; for (const w of text.split(' ')) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; }
function ridge(g, w, y0, amp, col, R, step = 6) { g.fillStyle = col; g.beginPath(); g.moveTo(0, y0 + 200); const f1 = 2 + R() * 3, f2 = 6 + R() * 5, p1 = R() * 9, p2 = R() * 9;
  for (let x = 0; x <= w; x += step) g.lineTo(x, y0 - amp * (.55 * Math.sin(x / w * f1 + p1) + .3 * Math.sin(x / w * f2 + p2) + .15 * Math.sin(x * .09 + p1))); g.lineTo(w, y0 + 200); g.fill(); }

// affiche « campagne » : trois mises en page (soleil + bandes, bloc diagonal, paysage alpin), logo, mentions, grain, vernis
export function posterCanvas(title, sub, bg, fg, seed = 0, W_ = 256, H_ = 384) {
  const c = document.createElement('canvas'); c.width = W_; c.height = H_; const g = c.getContext('2d'), R = rng(seed + 3), land = W_ > H_, k = W_ / 256;
  const m = Math.round(4 * k); // marge de papier blanc, comme sur une vraie affiche collée
  g.fillStyle = '#efece4'; g.fillRect(0, 0, W_, H_); g.save(); g.beginPath(); g.rect(m, m, W_ - 2 * m, H_ - 2 * m); g.clip();
  const gr = g.createLinearGradient(0, 0, W_ * .4, H_); gr.addColorStop(0, shade(bg, 1.35)); gr.addColorStop(.55, bg); gr.addColorStop(1, shade(bg, .45)); g.fillStyle = gr; g.fillRect(0, 0, W_, H_);
  const lay = seed % 3, light = lumS(bg) > .7, ink = light ? '#15151c' : '#ffffff', onFg = lumS(fg) > .55 ? '#14161a' : '#ffffff';
  if (lay === 0) { // grand soleil de marque + bandes
    const rg = g.createRadialGradient(W_ * .7, H_ * (land ? .5 : .36), 8, W_ * .7, H_ * (land ? .5 : .36), H_ * .5); rg.addColorStop(0, fg + 'ff'); rg.addColorStop(.18, fg + 'cc'); rg.addColorStop(.19, fg + '33'); rg.addColorStop(1, fg + '00'); g.fillStyle = rg; g.fillRect(0, 0, W_, H_);
    g.globalAlpha = .16; g.fillStyle = fg; for (let i = 0; i < 5; i++) g.fillRect(0, H_ * (.5 + i * .09), W_, H_ * .035); g.globalAlpha = 1;
  } else if (lay === 1) { // bloc diagonal
    g.fillStyle = fg; g.globalAlpha = .92; g.beginPath(); g.moveTo(0, H_ * .62); g.lineTo(W_, H_ * .42); g.lineTo(W_, H_); g.lineTo(0, H_); g.fill(); g.globalAlpha = .25; g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, H_ * .62 + 6 * k); g.lineTo(W_, H_ * .42 + 6 * k); g.lineTo(W_, H_ * .42 + 16 * k); g.lineTo(0, H_ * .62 + 16 * k); g.fill(); g.globalAlpha = 1;
  } else { // paysage alpin et lac
    const sky = g.createLinearGradient(0, 0, 0, H_ * .7); sky.addColorStop(0, shade(bg, .8)); sky.addColorStop(1, shade(fg, .95)); g.globalAlpha = .55; g.fillStyle = sky; g.fillRect(0, 0, W_, H_); g.globalAlpha = 1;
    ridge(g, W_, H_ * .62, H_ * .22, shade(bg, .75), R); ridge(g, W_, H_ * .72, H_ * .16, shade(bg, .55), R); ridge(g, W_, H_ * .82, H_ * .1, shade(bg, .38), R);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, H_ * .86, W_, 2 * k);
  }
  // titre : lettres épaisses avec ombre portée et liseré
  g.textBaseline = 'alphabetic'; g.textAlign = land ? 'left' : 'center'; const tx = land ? 14 * k : W_ / 2, maxW = land ? W_ * .62 : W_ - 26 * k;
  g.font = `bold ${46 * k}px Impact, sans-serif`; const lines = wrap(g, title, maxW); let ty = (land ? H_ * .32 : H_ * .17), sz = 0;
  lines.forEach(l => { sz = fit(g, l, 'Impact', maxW, land ? 46 * k : 50 * k); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 8 * k; g.shadowOffsetY = 3 * k; g.fillStyle = ink; g.fillText(l, tx, ty); g.shadowColor = 'transparent'; ty += sz * 1.02; });
  g.font = `600 ${land ? 17 * k : 19 * k}px Arial, sans-serif`; g.fillStyle = lay === 1 ? onFg : ink; g.globalAlpha = .95;
  let sy = lay === 1 ? H_ * (land ? .86 : .8) : ty + 8 * k; for (const l of wrap(g, sub, land ? W_ * .55 : W_ - 40 * k)) { g.fillText(l, tx, sy); sy += 22 * k; } g.globalAlpha = 1;
  // logo de marque (monogramme) et mentions légales
  const mono = title.split(' ').map(w => w[0]).join('').slice(0, 2), lw = 34 * k, lx = W_ - lw - 12 * k, ly = H_ - lw - 20 * k;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect ? g.roundRect(lx, ly, lw, lw, 6 * k) : g.rect(lx, ly, lw, lw); g.fill(); g.fillStyle = bg; g.textAlign = 'center'; g.font = `bold ${17 * k}px Impact, sans-serif`; g.fillText(mono, lx + lw / 2, ly + lw * .66);
  g.textAlign = 'left'; g.font = `${7.5 * k}px Arial, sans-serif`; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText('www.' + title.toLowerCase().replace(/[^a-z]/g, '').slice(0, 12) + '.ch', 10 * k, H_ - 9 * k);
  g.textAlign = 'right'; g.fillText('Lausanne · ' + (2020 + seed % 6) + ' · Toute ressemblance est fortuite', W_ - 10 * k, H_ - 9 * k);
  // grain d'impression, vignettage, vernis
  g.globalAlpha = .07; for (let i = 0; i < 700 * k; i++) { g.fillStyle = R() < .5 ? '#000' : '#fff'; g.fillRect(R() * W_, R() * H_, 1.2, 1.2); } g.globalAlpha = 1;
  const vg = g.createRadialGradient(W_ / 2, H_ / 2, H_ * .35, W_ / 2, H_ / 2, H_ * .78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.38)'); g.fillStyle = vg; g.fillRect(0, 0, W_, H_);
  const gl = g.createLinearGradient(0, 0, W_, H_); gl.addColorStop(0, 'rgba(255,255,255,.14)'); gl.addColorStop(.45, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(0, 0, W_, H_);
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.strokeRect(.5, .5, W_ - 1, H_ - 1); // bord de la feuille
  return c;
}

// ------------------------------------------------------------------ outils
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const YAX = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
function atlasUV(geo, col, row, cols, rows) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / cols, 1 - (row + 1) / rows + uv.getY(i) / rows); return geo; }
function tex(canvas) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function stopsAlong(minW, spacing, off0, seed) {
  const out = [], roads = W.roads.filter(r => r.car && !r.bridge && r.w >= minW && r.p && r.p.length >= 2); let k = 0;
  for (const r of roads) {
    let acc = 0, next = 30 + hash(k * 7.3 + seed) * 90;
    for (let i = 0; i < r.p.length - 1; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
      if (l < 12) { acc += l; continue; }
      const tx = dx / l, tz = dz / l;
      while (acc + l >= next) {
        const t = next - acc, x = ax + tx * t, z = az + tz * t, side = (out.length + k) % 2 ? 1 : -1, nx = -tz * side, nz = tx * side, off = r.w / 2 + off0;
        out.push({ x: x + nx * off, z: z + nz * off, tx, tz, dx: -nx, dz: -nz, r });
        next += spacing * (.8 + hash(k * 3.1 + out.length + seed) * .5);
      }
      acc += l;
    }
    k++;
  }
  return out;
}
// la zone doit être libre (pas de bâtiment, pas de chaussée)
function footprintFree(c, halfL, front, back) {
  for (const [a, b] of [[0, 0], [halfL, 0], [-halfL, 0], [0, front], [0, -back], [halfL, front], [-halfL, front], [halfL, -back], [-halfL, -back]]) if (!free(c.x + c.tx * a + c.dx * b, c.z + c.tz * a + c.dz * b)) return false;
  return true;
}
function choose(cands, maxN, minDist, taken, test) {
  const out = [], lim = W.play - 14;
  for (const c of cands) {
    if (out.length >= maxN) break; if (Math.abs(c.x) > lim || Math.abs(c.z) > lim) continue;
    if (out.some(o => Math.hypot(o.x - c.x, o.z - c.z) < minDist) || taken.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 14)) continue;
    if (!test(c)) continue; out.push(c);
  }
  return out;
}
function frameOf(c) { const y = groundAt(c.x, c.z, terrainH(c.x, c.z) + 1), th = Math.atan2(c.dx, c.dz); return new THREE.Matrix4().compose(new THREE.Vector3(c.x, y, c.z), new THREE.Quaternion().setFromAxisAngle(YAX, th), ONE); }
function instanced(geo, mat, mats, shadow = true) { const m = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((M, i) => m.setMatrixAt(i, M)); m.castShadow = shadow; m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; scene.add(m); return m; }

// ------------------------------------------------------------------ arrêts de bus
const LINES = ['1', '2', '3', '6', '7', '8', '9', '12', '16', '21', '22', '24', '25', '60', '64'];
let adMats = [], built = false;
export function arrets() {
  if (built || !W.roads || !W.roads.length) return 0; built = true;
  const cands = stopsAlong(6, 170, 2.6, 1);
  // v40 : abribus génériques retirés (numéros de ligne au hasard) ; seuls les vrais arrêts TL de bus.js restent
  const stops = [];
  const bills = choose(stopsAlong(8, 230, 5.5, 9), 10, 120, stops, c => footprintFree(c, 1.8, 1.0, 1.0));
  // --- matériaux
  const steelM = new THREE.MeshStandardMaterial({ color: 0x2c3036, metalness: .65, roughness: .42 });
  const woodM = new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: .72 });
  const glassM = refl(new THREE.MeshStandardMaterial({ color: 0xbfe0ea, roughness: .04, metalness: .2, transparent: true, opacity: .2, depthWrite: false }), .9);
  const binM = new THREE.MeshStandardMaterial({ color: 0x1f4a3a, roughness: .6, metalness: .3 });
  // --- acier : poteaux, toit, rails, cadre de la vitrine, banc, mât
  const steel = mergeGeometries([
    box(.07, 2.4, .07, -1.55, 1.2, -.55), box(.07, 2.4, .07, 1.55, 1.2, -.55), box(.07, 2.4, .07, -1.55, 1.2, .55), box(.07, 2.4, .07, 1.55, 1.2, .55),
    box(3.5, .1, 1.5, 0, 2.45, .05), box(3.5, .17, .05, 0, 2.38, .82), box(3.1, .05, .05, 0, .12, -.55), box(3.1, .05, .05, 0, 2.3, -.55),
    box(.07, .46, .3, -.8, .23, -.3), box(.07, .46, .3, .8, .23, -.3), box(1.9, .04, .04, 0, .4, -.5),
    box(.14, 1.95, 1.25, 1.72, 1.2, 0), new THREE.CylinderGeometry(.035, .035, 2.9, 10).translate(2.5, 1.45, .6), new THREE.CylinderGeometry(.07, .07, .06, 12).translate(2.5, .03, .6),
  ]);
  const glass = mergeGeometries([box(3.0, 1.95, .012, 0, 1.2, -.55), box(.012, 1.95, 1.1, -1.55, 1.2, 0)]);
  const wood = mergeGeometries([box(1.9, .04, .14, 0, .5, -.42), box(1.9, .04, .14, 0, .5, -.24), box(1.9, .14, .03, 0, .85, -.5)]);
  const bin = mergeGeometries([new THREE.CylinderGeometry(.2, .18, .7, 14).translate(-2.0, .35, .35), new THREE.CylinderGeometry(.22, .22, .05, 14).translate(-2.0, .72, .35)]);
  // --- panneau « H » (disque jaune, double face) en instances
  const dc = document.createElement('canvas'); dc.width = dc.height = 128; { const g = dc.getContext('2d'); g.fillStyle = '#f6c623'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke();
    g.fillStyle = '#1a1a1a'; g.fillRect(34, 32, 12, 64); g.fillRect(82, 32, 12, 64); g.fillRect(34, 58, 60, 12); }
  const discM = new THREE.MeshStandardMaterial({ map: tex(dc), roughness: .45, side: THREE.DoubleSide });
  const disc = new THREE.CircleGeometry(.22, 24).rotateY(Math.PI / 2).translate(2.53, 2.75, .6);
  // --- atlas des noms (512x96) et des affiches de vitrine (256x384)
  const nc = document.createElement('canvas'), NCOLS = 2, NROWS = Math.max(1, Math.ceil(stops.length / 2)); nc.width = 512 * NCOLS; nc.height = 96 * NROWS; { const g = nc.getContext('2d');
    stops.forEach((s, i) => { const x = (i % NCOLS) * 512, y = (i / NCOLS | 0) * 96, name = (s.r.n || 'Centre').toUpperCase();
      g.fillStyle = '#f4f1ea'; g.fillRect(x, y, 512, 96); g.fillStyle = '#c4161c'; g.fillRect(x, y, 512, 22); g.fillStyle = '#fff'; g.font = 'bold 17px Arial'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('BUS · ARRÊT', x + 14, y + 12);
      g.fillStyle = '#14161a'; g.textAlign = 'center'; fit(g, name, 'Arial', 470, 44); g.fillText(name, x + 256, y + 52);
      const ls = [0, 1, 2].map(j => LINES[Math.floor(hash(i * 5.7 + j * 2.3) * LINES.length)]).filter((v, j, a) => a.indexOf(v) === j);
      ls.forEach((l, j) => { const bx = x + 14 + j * 52; g.fillStyle = '#c4161c'; g.beginPath(); g.arc(bx + 20, y + 80, 12, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 15px Arial'; g.fillText(l, bx + 20, y + 81); }); }); }
  const names = [], ads = [], AC = 4, AR = 2, aw = 256, ah = 384, ac = document.createElement('canvas'); ac.width = aw * AC; ac.height = ah * AR; { const g = ac.getContext('2d'); ADS.forEach((a, i) => g.drawImage(posterCanvas(a[0], a[1], a[2], a[3], i, aw, ah), (i % AC) * aw, (i / AC | 0) * ah)); }
  const mats = [];
  stops.forEach((s, i) => {
    const M = frameOf(s); mats.push(M);
    for (const rot of [Math.PI / 2, -Math.PI / 2]) names.push(atlasUV(new THREE.PlaneGeometry(.5, .19).rotateY(rot).translate(rot > 0 ? 2.545 : 2.455, 2.38, .6), i % NCOLS, i / NCOLS | 0, NCOLS, NROWS).applyMatrix4(M));
    const d = Math.floor(hash(i * 3.3 + 1) * ADS.length);
    ads.push(atlasUV(new THREE.PlaneGeometry(1.18, 1.75).rotateY(Math.PI / 2).translate(1.8, 1.2, 0), d % AC, d / AC | 0, AC, AR).applyMatrix4(M));
    const d2 = (d + 3) % ADS.length; ads.push(atlasUV(new THREE.PlaneGeometry(1.18, 1.75).rotateY(-Math.PI / 2).translate(1.64, 1.2, 0), d2 % AC, d2 / AC | 0, AC, AR).applyMatrix4(M));
  });
  if (stops.length) {
    instanced(steel, steelM, mats); instanced(glass, glassM, mats, false); instanced(wood, woodM, mats, false); instanced(bin, binM, mats, false); instanced(disc, discM, mats, false);
    const nm = new THREE.Mesh(mergeGeometries(names), new THREE.MeshStandardMaterial({ map: tex(nc), roughness: .5 })); nm.frustumCulled = false; scene.add(nm);
    const am = new THREE.MeshStandardMaterial({ map: tex(ac), emissive: 0xffffff, roughness: .35, metalness: .05 }); am.emissiveMap = am.map; am.emissiveIntensity = .2; am.userData.day = .2; adMats.push(am);
    const adm = new THREE.Mesh(mergeGeometries(ads), am); adm.frustumCulled = false; scene.add(adm);
  }
  // --- panneaux d'affichage F12 (2,68 x 1,28 m) sur deux poteaux, éclairés par deux spots
  const bc = document.createElement('canvas'), BC = 2, BR = 3; bc.width = 512 * BC; bc.height = 256 * BR; { const g = bc.getContext('2d'); for (let i = 0; i < 6; i++) { const a = ADS[(i * 3 + 1) % ADS.length]; g.drawImage(posterCanvas(a[0], a[1], a[2], a[3], i + 5, 512, 256), (i % BC) * 512, (i / BC | 0) * 256); } }
  const bsteel = mergeGeometries([box(.14, 3.1, .14, -1.4, 1.55, -.05), box(.14, 3.1, .14, 1.4, 1.55, -.05), box(3.0, .16, .16, 0, 2.95, -.05), box(3.0, .16, .16, 0, 1.13, -.05), box(3.0, 1.9, .06, 0, 2.04, -.12),
    box(.5, .08, .08, -.7, 3.18, .22), box(.5, .08, .08, .7, 3.18, .22), box(.14, .14, .5, -.7, 3.1, .1), box(.14, .14, .5, .7, 3.1, .1)]);
  const bpost = [], bmats = [];
  bills.forEach((b, i) => { const M = frameOf(b); bmats.push(M); const d = i % 6; bpost.push(atlasUV(new THREE.PlaneGeometry(2.68, 1.28).translate(0, 2.04, -.085), d % BC, d / BC | 0, BC, BR).applyMatrix4(M)); });
  if (bills.length) {
    instanced(bsteel, steelM, bmats);
    const bm = new THREE.MeshStandardMaterial({ map: tex(bc), emissive: 0xffffff, roughness: .55 }); bm.emissiveMap = bm.map; bm.emissiveIntensity = .12; bm.userData.day = .12; adMats.push(bm);
    const bmesh = new THREE.Mesh(mergeGeometries(bpost), bm); bmesh.frustumCulled = false; scene.add(bmesh);
  }
  W.arrets = { stops: stops.length, panneaux: bills.length };
  return stops.length + bills.length;
}
export function arretsTick() {
  if (!adMats.length) return; const h = ENV.hour, night = h > 19 || h < 6.5;
  for (const m of adMats) { const v = night ? .95 : (m.userData.day ?? .2); if (m.emissiveIntensity !== v) m.emissiveIntensity = v; }
}
