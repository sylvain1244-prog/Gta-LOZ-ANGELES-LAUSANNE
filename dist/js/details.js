// V20 : détails de façade en plus, calés sur la grille des fenêtres du shader :
// appuis de fenêtre en pierre, volets battants colorés, jardinières de géraniums, enseignes de magasins
// au-dessus des stores, croix vertes de pharmacie, numéros de rue et lanternes murales près des vitrines.
// Tout est instancié (une poignée d'appels de rendu au total).
import { THREE, scene, QKEY, hash } from './core.js';
import { W } from './world.js';
import { FAC } from './facades.js';
import { ENV } from './env.js';
import { PL } from './mission.js';
import { findSpot } from './life.js';
import { LIEUX_DBG } from './lieux.js';
import { arrets, arretsTick, posterCanvas } from './arrets.js';

const SHUT = [0x2f5a3a, 0x3a5a6a, 0x6a1f24, 0xe8e2d4, 0xb88a3a, 0x5a6a7a, 0x4a3a2a, 0x7a8a5a];
// V21 : enseignes parodiques (toutes inventées), [texte, sous-titre, couleur texte, fond, police]
const SHOPS = [
  ['CROUSTILLON', 'Boulangerie · depuis 1891', '#f6e7c1', '#6a3a1a', 'Georgia'], ['PHARMACIE AÏE-AÏE', 'Ouvert 7/7 · bobos de héros', '#ffffff', '#1f7a3a', 'Arial'],
  ['KIOSQUINOU', 'Tabac · Journaux · Loto', '#ffd36a', '#1a1a1a', 'Arial'], ['TIC-TAC SA', 'Horlogerie de précision', '#e8c873', '#14161a', 'Georgia'],
  ['GRUYÈRE-MOI', 'Fromagerie artisanale', '#3a2a10', '#f2d86a', 'Georgia'], ['SUISSE-TOI', 'Chocolatier · pralinés', '#f6e7c1', '#4a2414', 'Georgia'],
  ['HAIR-CULES', 'Coiffure · barbier', '#ffffff', '#2a2a30', 'Impact'], ['LUNETTOR', 'Opticien · vision laser', '#ffffff', '#2a5a8a', 'Arial'],
  ['CAFÉ RISTRETTE', 'Torréfaction maison', '#f1e2b8', '#3a2418', 'Georgia'], ['MC RÖSTI', 'Fast-food vaudois', '#ffd23a', '#b0141c', 'Impact'],
  ['BURGER KANTONAL', 'Le roi des 26 cantons', '#ffffff', '#1d3a8a', 'Impact'], ['PISA-LAUSANNE', 'Pizzeria · four à bois', '#ffffff', '#2a6a3a', 'Georgia'],
  ['SUSHI LAC-LAC', 'Poisson du Léman, promis', '#ffffff', '#c0202a', 'Arial'], ['KEBAB DU LÉMAN', 'Ouvert jusqu’à 4h', '#ffd36a', '#8a1a1a', 'Impact'],
  ['FONDUE EXPRESS', 'Moitié-moitié à emporter', '#3a1a0a', '#f0c050', 'Georgia'], ['MOUSSE-MOUSSE', 'Laverie automatique', '#1d5fae', '#e8f4ff', 'Arial'],
  ['LÉMAN INK', 'Tatouages · piercings', '#ff4ad8', '#0d0d12', 'Impact'], ['VÉLOS RAPIDO', 'Réparation en 1 heure', '#ffffff', '#e0661c', 'Arial'],
  ['COFFRE & FILS', 'Banque privée · discrétion', '#d8b04a', '#14161a', 'Georgia'], ['ANTI-VILAIN', 'Assurances tous risques', '#ffffff', '#5a2a8a', 'Arial'],
  ['SUPER-SHOP', 'Capes · masques · bottes', '#ffd36a', '#b0141c', 'Impact'], ['LA PAGE TOURNÉE', 'Librairie · BD', '#f1e2b8', '#1d2b4a', 'Georgia'],
  ['CAVE À CHASSELAS', 'Vins de Lavaux', '#f1e2b8', '#5a1a2a', 'Georgia'], ['SAUCISSON D’OR', 'Boucherie · charcuterie', '#ffffff', '#8a1a1a', 'Georgia'],
  ['PÉTALES & CIE', 'Fleuriste', '#ffffff', '#b03a6a', 'Georgia'], ['ÉLECTRO-CHOC', 'Téléphones · réparations', '#3ad8ff', '#0d1420', 'Impact'],
  ['MIGROLO', 'Supermarché du quartier', '#ffffff', '#e8601c', 'Arial'], ['PLI-PARFAIT', 'Pressing · retouches', '#1d2b4a', '#e8e4dc', 'Arial'],
  ['CARAT-TÉ', 'Bijouterie · or et argent', '#e8c873', '#2a1a10', 'Georgia'], ['GLACES BRRR', 'Artisan glacier', '#1d5fae', '#ffe0ee', 'Impact'],
  ['POSTE LÉMANIQUE', 'Lettres · colis', '#1a1a1a', '#f2d23a', 'Arial'], ['DENTISTE DU DIMANCHE', 'Urgences sourire', '#ffffff', '#2a8a8a', 'Arial'],
];
// affiches publicitaires parodiques [titre, accroche, fond, texte]
const ADS = [
  ['BOISSON ÉCLAIR', 'L’énergie des héros. Sans ailes.', '#1d3a8a', '#ffd36a'], ['LE HÉROS DU LÉMAN III', 'Au Cinéma du Léman · dès mercredi', '#14080a', '#ff6a2a'],
  ['CHASSELAS COSMIQUE', 'À boire avec modération, même les vilains', '#5a1a2a', '#f1e2b8'], ['ASSURANCE ANTI-VILAIN', 'Votre voiture a volé ? Nous aussi.', '#5a2a8a', '#ffffff'],
  ['FOUDRE FC – ÉCLAIR UTD', 'Samedi 20h · Stade de la Pontaise', '#0d2a1a', '#9aff6a'], ['MÉTRO m2', 'Plus rapide qu’un héros. Presque.', '#e2001a', '#ffffff'],
  ['VOTEZ OUI', 'Pour des parkings à capes', '#f2f2f2', '#c0202a'], ['FESTIVAL DE LA RIPONNE', 'Concerts gratuits · tout l’été', '#ff4ad8', '#1a0a1a'],
  ['PAPET EXPRESS', 'Le carburant des justiciers', '#2d6a3a', '#ffe9a0'], ['LA GARDE RECRUTE', 'Sans super-pouvoirs, c’est mieux', '#1d2b4a', '#ffffff'],
  ['SOLDES -50 %', 'Sur tous les masques · Super-Shop', '#ffd23a', '#b0141c'], ['LAUSANNE-PLAGE', 'Ouchy tout l’été · entrée libre', '#3ab0ff', '#ffffff'],
  ['CIRQUE DU LAC', 'Les acrobates volants (pour de vrai)', '#8a1a1a', '#ffd36a'], ['SUISSE-TOI', 'Fond dans la bouche, pas dans la cape', '#4a2414', '#f6e7c1'],
  ['MC RÖSTI', 'Le menu Bouclier · 9.90', '#b0141c', '#ffd23a'], ['ÉCOLE DE VOL', 'Brevet en 3 leçons · casque fourni', '#e8e4dc', '#1d3a8a'],
];
function fitText(g, t, font, maxW, size) { let s = size; do { g.font = `bold ${s}px ${font}, sans-serif`; s -= 2; } while (g.measureText(t).width > maxW && s > 12); }
// atlas 2048x1024 : 4 colonnes x 8 lignes de 512x128 px (lisible de près comme de loin)
function signAtlas() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d');
  SHOPS.forEach(([t, sub, fg, bg, font], i) => {
    const x = (i % 4) * 512, y = (i / 4 | 0) * 128; g.fillStyle = bg; g.fillRect(x, y, 512, 128);
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x, y, 512, 40); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(x + 7, y + 7, 498, 114);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, t, font, 470, 66); g.fillText(t, x + 256, y + 54);
    g.font = '600 22px Arial, sans-serif'; g.globalAlpha = .85; g.fillText(sub, x + 256, y + 102); g.globalAlpha = 1;
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t;
}
function signGeo(i, rot = 0) { const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv, u0 = (i % 4) / 4, v0 = 1 - ((i / 4 | 0) + 1) / 8; for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) / 4, v0 + uv.getY(k) / 8); if (rot) g.rotateY(rot); return g; }
// affiche verticale 256x384
function adCanvas(i) { const [t, sub, bg, fg] = ADS[i % ADS.length]; try { return posterCanvas(t, sub, bg, fg, i); } catch (e) { return adCanvasOld(i); } }
function adCanvasOld(i) {
  const [t, sub, bg, fg] = ADS[i % ADS.length], c = document.createElement('canvas'); c.width = 256; c.height = 384; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 384);
  g.fillStyle = fg; g.globalAlpha = .18; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(40 + k * 40, 150 + (k % 2) * 30, 50, 0, 7); g.fill(); } g.globalAlpha = 1;
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const words = t.split(' '), lines = []; let cur = ''; g.font = 'bold 44px Impact, sans-serif';
  for (const w of words) { const tt = cur ? cur + ' ' + w : w; if (g.measureText(tt).width > 230 && cur) { lines.push(cur); cur = w; } else cur = tt; } lines.push(cur);
  lines.forEach((l, k) => { fitText(g, l, 'Impact', 236, 46); g.fillText(l, 128, 70 + k * 50); });
  g.font = '600 19px Arial, sans-serif'; const sw = sub.split(' '); let sl = '', y = 300;
  for (const w of sw) { const tt = sl ? sl + ' ' + w : w; if (g.measureText(tt).width > 230 && sl) { g.fillText(sl, 128, y); y += 24; sl = w; } else sl = tt; } g.fillText(sl, 128, y);
  g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(6, 6, 244, 372);
  return c;
}
function adTex(i) { const t = new THREE.CanvasTexture(adCanvas(i)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const inFlon = c => c.x > -330 && c.x < -95 && c.z > 40 && c.z < 235;
const extra = {};
let neonMats = [], lanterns = null, lanternMat = null, signMat = null, ready = false;

export function initDetails() {
  try { colonnes(); } catch (e) { console.warn('colonnes', e); }
  try { arrets(); } catch (e) { console.warn('arrets', e); }
  if (W.facades && W.facades.cands) { const C = W.facades.cands; for (const [f, n] of [[plaques, 'plaques'], [toits, 'toits'], [fresques, 'fresques']]) try { extra[n] = f(C); } catch (e) { console.warn(n, e); } }
  const F = W.facades; if (!F || !F.cands) return;
  const low = QKEY === 'low', mul = low ? 1 : QKEY === 'medium' ? 2 : 3;
  // les fenêtres les plus proches du centre jouable d'abord (les quotas ne partent pas dans les faubourgs)
  const cands = F.cands.slice().sort((a, b) => (a.x * a.x + a.z * a.z) - (b.x * b.x + b.z * b.z)), sills = [], shut = [], flow = [], nums = [];
  for (const c of cands) {
    if (c.shop || inFlon(c)) continue;
    const hb = hash(c.bh * 13.1), hw = hash(c.bh * 7.7 + c.k * 3.1 + c.fl * 1.3);
    if (sills.length < 4000 * mul) sills.push(c);
    if (hb < .38 && shut.length < 1600 * mul && c.fl >= 1) shut.push(c);
    if (hb > .6 && hw < .35 && c.fl >= 1 && c.fl <= 4 && flow.length < 500 * mul) flow.push(c);
  }
  const g = new THREE.Group(), m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  const place = (mesh, i, c, off, up, side, scl) => { X.set(c.tx, 0, c.tz); Z.set(c.nx, 0, c.nz); m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4); p.set(c.x + c.nx * off + c.tx * side, c.y + up, c.z + c.nz * off + c.tz * side); s.set(...scl); mesh.setMatrixAt(i, m4.compose(p, q, s)); };
  const WW = FAC.CW * .46, WH = FAC.FH * .5;
  // appuis de fenêtre
  if (sills.length) {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd8d0bc, roughness: .9 }), sills.length);
    sills.forEach((c, i) => place(m, i, c, .07, -WH / 2 - .06, 0, [WW + .22, .09, .16]));
    m.receiveShadow = true; g.add(m);
  }
  // volets ouverts de part et d'autre (lames horizontales dessinées)
  if (shut.length) {
    const tx = (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 32, 64); x.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 2; i < 64; i += 5) x.fillRect(2, i, 28, 2); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, 0, 2, 64); x.fillRect(30, 0, 2, 64); return new THREE.CanvasTexture(c); })();
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: tx, roughness: .8 }), shut.length * 2);
    shut.forEach((c, i) => { const cc = SHUT[(hash(c.bh * 5.3) * SHUT.length) | 0]; for (const sd of [-1, 1]) { const j = i * 2 + (sd > 0 ? 1 : 0); place(m, j, c, .05, 0, sd * (WW / 2 + WW * .27), [WW * .52, WH + .05, .05]); m.setColorAt(j, col.setHex(cc)); } });
    m.castShadow = !low; g.add(m);
  }
  // jardinières fleuries
  if (flow.length) {
    const box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x8a4a2a, roughness: .9 }), flow.length);
    const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5, 0), new THREE.MeshStandardMaterial({ color: 0x3a6a2a, roughness: .9 }), flow.length * 3);
    const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 }), flow.length * 4);
    const FC = [0xd8202a, 0xe84a8a, 0xff6a2a, 0xffffff, 0xc02a5a];
    flow.forEach((c, i) => {
      place(box, i, c, .22, -WH / 2 + .02, 0, [WW, .22, .22]);
      for (let k = 0; k < 3; k++) place(leaf, i * 3 + k, c, .24, -WH / 2 + .2, (k - 1) * WW * .33, [.34, .26, .26]);
      const fc = FC[(hash(c.bh * 3.3 + c.fl) * FC.length) | 0];
      for (let k = 0; k < 4; k++) { place(fl, i * 4 + k, c, .3, -WH / 2 + .3 + (k % 2) * .05, (k - 1.5) * WW * .24, [.13, .13, .13]); fl.setColorAt(i * 4 + k, col.setHex(fc)); }
    });
    g.add(box, leaf, fl);
  }
  // enseignes au-dessus des vitrines (stores ou non) + enseignes en drapeau + lanternes murales
  const awn = F.awn || [], signs = SHOPS.map(() => []), blades = SHOPS.map(() => []), lamps = [];
  const shopsAll = cands.filter(c => c.shop && !inFlon(c));
  const awnSet = new Set(awn);
  const byB = new Map();
  for (const c of shopsAll) { const k = c.bh; if (!byB.has(k)) byB.set(k, []); byB.get(k).push(c); }
  let nSign = 0, nBlade = 0;
  for (const [bh, list] of byB) {
    list.sort((a, b) => a.k - b.k);
    const si = (hash(bh * 17.9) * SHOPS.length) | 0, si2 = (si + 1 + ((hash(bh * 3.7) * 5) | 0)) % SHOPS.length;
    list.forEach((c, i) => {
      const idx = i % 4 < 2 ? si : si2;
      if (i % 2 === 0 && nSign < 900 * mul) { signs[idx].push(c); nSign++; }
      if (i % 4 === 1 && nBlade < 260 * mul) { blades[idx].push(c); nBlade++; }
      if (i % 3 === 1 && awnSet.has(c) && lamps.length < 500 * mul) lamps.push(c);
    });
  }
  const atlas = signAtlas(); signMat = new THREE.MeshStandardMaterial({ map: atlas, roughness: .55, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: .15 });
  signs.forEach((L, si) => {
    if (!L.length) return; const m = new THREE.InstancedMesh(signGeo(si), signMat, L.length);
    L.forEach((c, i) => place(m, i, c, awnSet.has(c) ? .06 : .05, awnSet.has(c) ? 1.87 : 1.42, 0, [FAC.CW * .9, .56, 1]));
    g.add(m);
    if (si === 1) { // croix verte lumineuse en drapeau pour les pharmacies
      const cm = new THREE.MeshBasicMaterial({ color: 0x2aff6a, toneMapped: false }), cr = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cm, L.length * 2);
      L.forEach((c, i) => { place(cr, i * 2, c, .55, 2.6, FAC.CW * .5, [.06, .5, .16]); place(cr, i * 2 + 1, c, .55, 2.6, FAC.CW * .5, [.06, .16, .5]); });
      g.add(cr);
    }
  });
  // drapeaux : deux faces dos à dos (le texte se lit des deux côtés de la rue) + potence
  const armM = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: .6, roughness: .4 });
  const potence = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), armM, Math.max(1, nBlade));
  let pi = 0;
  blades.forEach((L, si) => {
    if (!L.length) return;
    for (const rot of [Math.PI / 2, -Math.PI / 2]) { const m = new THREE.InstancedMesh(signGeo(si, rot), signMat, L.length); L.forEach((c, i) => place(m, i, c, .78, 2.35, -FAC.CW * .5, [1, .38, 1.2])); g.add(m); }
    L.forEach(c => place(potence, pi++, c, .5, 2.6, -FAC.CW * .5, [.04, .04, 1]));
  });
  potence.count = pi; g.add(potence);
  // affiches géantes sur quelques façades (2 étages) près du centre
  const posters = [];
  for (const c of cands) { if (posters.length >= 14 * mul) break; if (c.shop || c.fl !== 1 || inFlon(c) || hash(c.bh * 29.3 + c.k) > .05) continue; if (posters.some(o => o.bh === c.bh || Math.hypot(o.x - c.x, o.z - c.z) < 40)) continue; posters.push(c); }
  posters.forEach((c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(FAC.CW * .92, FAC.FH * 1.7), new THREE.MeshStandardMaterial({ map: adTex(i), roughness: .7 })); X.set(c.tx, 0, c.tz); Z.set(c.nx, 0, c.nz); m4.makeBasis(X, Y, Z); m.quaternion.setFromRotationMatrix(m4); m.position.set(c.x + c.nx * .07, c.y + FAC.FH * .5, c.z + c.nz * .07); g.add(m); });
  if (lamps.length) {
    lanternMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0xffc070, emissiveIntensity: 0 });
    lanterns = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lanternMat, lamps.length);
    const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: .6, roughness: .4 }), lamps.length);
    lamps.forEach((c, i) => { place(lanterns, i, c, .45, 2.25, 0, [.2, .3, .2]); place(arm, i, c, .22, 2.45, 0, [.04, .04, .45]); });
    g.add(lanterns, arm);
  }
  g.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix(); });
  scene.add(g); W.details = { ...extra, sills: sills.length, shutters: shut.length, flowers: flow.length, signs: nSign, blades: nBlade, posters: posters.length, lanterns: lamps.length };
  ready = true;
}
// colonnes publicitaires (type Morris) près des places, trois affiches chacune
function colonnes() {
  const busy = LIEUX_DBG.busy, spots = [['flon', 0], ['flon', 2.2], ['stf', 1], ['stf', 4], ['riponne', 0.5], ['riponne', 3.5], ['cath', 2], ['cath', 5]];
  spots.forEach(([k, a], n) => {
    const b = PL[k]; if (!b) return; let sp = null;
    for (let d = 10; d < 50 && !sp; d += 5) { const q = findSpot(b.x + Math.cos(a) * d, b.z + Math.sin(a) * d, 1.2, 6); if (q && busy.every(o => Math.hypot(o.x - q.x, o.z - q.z) > (o.r || 4) + 1.5)) sp = q; }
    if (!sp) return; busy.push({ x: sp.x, z: sp.z, r: 2 });
    const c = document.createElement('canvas'); c.width = 768; c.height = 384; const g = c.getContext('2d'); for (let j = 0; j < 3; j++) g.drawImage(adCanvas(n * 3 + j), j * 256, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const grp = new THREE.Group(); grp.position.set(sp.x, sp.y, sp.z); grp.rotation.y = a;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, 2.3, 24, 1, true), (() => { const pm = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25, roughness: .6, side: THREE.DoubleSide }); neonMats.push(pm); return pm; })()); body.position.y = 1.55; grp.add(body);
    const green = new THREE.MeshStandardMaterial({ color: 0x1f4a3a, roughness: .5, metalness: .3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.7, .75, .4, 24), green); base.position.y = .2; grp.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(.5, .72, .45, 24), green); top.position.y = 2.92; grp.add(top);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.5, 16, 8, 0, 6.29, 0, 1.4), green); dome.position.y = 3.1; grp.add(dome);
    // fonte décorée : moulures, boule et fleuron
    const rib = new THREE.MeshStandardMaterial({ color: 0x17382c, roughness: .45, metalness: .5 });
    for (const [y, r, h] of [[.38, .8, .1], [2.66, .68, .08], [2.9, .76, .06]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), rib); m.position.y = y + h / 2; grp.add(m); }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), rib); ball.position.y = 3.62; grp.add(ball);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(.07, .45, 8), rib); fin.position.y = 3.88; grp.add(fin);
    grp.traverse(o => { o.castShadow = true; }); scene.add(grp);
  });
}

// ------------------------------------------------------------------ V22 : plaques de rue (vrais noms des rues), une seule géométrie fusionnée
function plaques(cands) {
  const names = new Map();
  for (const r of W.roads) { if (!r.n || r.bridge || r.p.length < 2) continue; if (!names.has(r.n)) names.set(r.n, []); names.get(r.n).push(r); }
  const list = [...names.keys()].slice(0, 100), CW = 512, CH = 80, cols = 4, rows = 25;
  const cv = document.createElement('canvas'); cv.width = CW * cols; cv.height = CH * rows; const g = cv.getContext('2d');
  list.forEach((n, i) => { const x = (i % cols) * CW, y = (i / cols | 0) * CH; g.fillStyle = '#1d3f8a'; g.fillRect(x, y, CW, CH); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.strokeRect(x + 6, y + 6, CW - 12, CH - 12); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, n, 'Arial', CW - 40, 40); g.fillText(n, x + CW / 2, y + CH / 2 + 2); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const pos = [], uv = [], idx = []; let q = 0;
  const shops = cands.filter(c => c.fl <= 1 && Math.abs(c.x) < W.play && Math.abs(c.z) < W.play);
  const grid = new Map(), key = (x, z) => Math.floor(x / 20) + ',' + Math.floor(z / 20);
  for (const c of shops) { const k = key(c.x, c.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
  list.forEach((n, i) => {
    const used = [];
    for (const r of names.get(n)) for (let j = 0; j < r.p.length - 1 && used.length < 2; j++) {
      const [ax, az] = r.p[j], [bx, bz] = r.p[j + 1], mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (used.some(u => Math.hypot(u.x - mx, u.z - mz) < 60)) continue;
      let best = null, bd = r.w / 2 + 9;
      for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) for (const c of grid.get((Math.floor(mx / 20) + gx) + ',' + (Math.floor(mz / 20) + gz)) || []) {
        const d = Math.hypot(c.x - mx, c.z - mz); if (d >= bd) continue;
        if ((mx - c.x) * c.nx + (mz - c.z) * c.nz < 1) continue; // la façade regarde la rue
        best = c; bd = d;
      }
      if (!best) continue; used.push({ x: mx, z: mz });
      const c = best, w = 2.1, h = .34, gy = c.y - (c.fl + (c.shop ? .45 : .55)) * FAC.FH, y0 = gy + 3.05, cx = c.x + c.tx * FAC.CW * .5 + c.nx * .05, cz = c.z + c.tz * FAC.CW * .5 + c.nz * .05;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(cx + c.tx * sx * w / 2, y0 + sy * h / 2, cz + c.tz * sx * w / 2);
      const u0 = (i % cols) / cols, v1 = 1 - (i / cols | 0) / rows, v0 = v1 - 1 / rows, u1 = u0 + 1 / cols;
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(q, q + 1, q + 2, q, q + 2, q + 3); q += 4;
    }
  });
  if (!q) return 0;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .4, metalness: .1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .12, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.matrixAutoUpdate = false; scene.add(m); return q / 4;
}
// ------------------------------------------------------------------ V22 : grands panneaux lumineux sur les toits (visibles de loin)
const BIG = [['BOISSON ÉCLAIR', 'l’énergie des héros', '#1d3a8a', '#ffd36a', 0xffd36a], ['MC RÖSTI', 'ouvert jour et nuit', '#b0141c', '#ffd23a', 0xff3a3a], ['TIC-TAC SA', 'l’heure exacte depuis 1891', '#14161a', '#e8c873', 0xe8c873],
  ['ANTI-VILAIN', 'assurances', '#5a2a8a', '#ffffff', 0xc06bff], ['CHASSELAS COSMIQUE', 'vins de Lavaux', '#5a1a2a', '#f1e2b8', 0xff6a8a], ['MIGROLO', 'votre supermarché', '#e8601c', '#ffffff', 0xff8a3a],
  ['SUISSE-TOI', 'chocolats', '#4a2414', '#f6e7c1', 0xffc070], ['LÉMAN INK', 'tatouages', '#0d0d12', '#ff4ad8', 0xff4ad8], ['ÉLECTRO-CHOC', 'téléphones', '#0d1420', '#3ad8ff', 0x3ad8ff], ['HÔTEL DES ALPES', '★★★★', '#1a3a2a', '#d8b04a', 0xd8b04a]];
function bigCanvas([t, sub, bg, fg]) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, bg); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 768, 256);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = fg; g.shadowBlur = 18; fitText(g, t, 'Impact', 720, 130); g.fillText(t, 384, 110);
  g.shadowBlur = 0; g.font = '600 34px Arial, sans-serif'; g.fillText(sub.toUpperCase(), 384, 210); return c;
}
function toits(cands) {
  const tall = [], used = [];
  for (const c of cands) { const gy = c.y - (c.fl + (c.shop ? .45 : .55)) * FAC.FH; if (c.wt - gy < 14 || Math.abs(c.x) > 220 || Math.abs(c.z) > 220) continue; if (c.wt - c.top > 2.2) continue; tall.push({ c, gy }); }
  tall.sort((a, b) => (b.c.wt - b.gy) - (a.c.wt - a.gy));
  for (const t of tall) { if (used.length >= BIG.length) break; if (used.some(u => Math.hypot(u.c.x - t.c.x, u.c.z - t.c.z) < 70)) continue; used.push(t); }
  const frameM = new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: .7, roughness: .4 });
  used.forEach(({ c }, i) => {
    const B = BIG[i], tex = new THREE.CanvasTexture(bigCanvas(B)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const grp = new THREE.Group(), X0 = new THREE.Vector3(c.tx, 0, c.tz), Z0 = new THREE.Vector3(c.nx, 0, c.nz), M = new THREE.Matrix4().makeBasis(X0, new THREE.Vector3(0, 1, 0), Z0);
    grp.quaternion.setFromRotationMatrix(M); grp.position.set(c.x - c.nx * 1.2, c.wt, c.z - c.nz * 1.2);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .25, roughness: .5 }); neonMats.push(mat);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(9, 3), mat); panel.position.y = 3.1; grp.add(panel);
    const back = new THREE.Mesh(new THREE.BoxGeometry(9.3, 3.3, .2), frameM); back.position.set(0, 3.1, -.12); grp.add(back);
    const neon = new THREE.MeshBasicMaterial({ color: B[4], toneMapped: false }); neonMats.push({ neon, col: B[4] });
    for (const [w, h, x, y] of [[9.3, .08, 0, 4.78], [9.3, .08, 0, 1.42], [.08, 3.4, -4.66, 3.1], [.08, 3.4, 4.66, 3.1]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .08), neon); b.position.set(x, y, .06); grp.add(b); }
    for (const x of [-3.5, 0, 3.5]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.18, 1.6, .18), frameM); leg.position.set(x, .8, -.3); grp.add(leg); const st = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, 2), frameM); st.position.set(x, .8, -1.1); st.rotation.x = .7; grp.add(st); }
    for (const x of [-3, 0, 3]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .5), frameM); sp.position.set(x, 1.55, .5); grp.add(sp); }
    grp.traverse(o => { o.castShadow = true; }); grp.updateMatrixWorld(true); grp.traverse(o => { o.matrixAutoUpdate = false; }); scene.add(grp);
  });
  return used.length;
}
// ------------------------------------------------------------------ V22 : fresques et graffitis au Flon
const MURALS = [['LE FLON VIT LA NUIT', '#ff4ad8', '#1a0a2a'], ['HÉROS ≠ GARDE', '#3ad8ff', '#0a1a2a'], ['ORAGE 64', '#b04aff', '#14081a'], ['RIPONNE CREW', '#ffd36a', '#2a1a0a'], ['VOLE PLUS HAUT', '#9aff6a', '#0a2a14'], ['1003 LOZ', '#ff6a2a', '#1a0a0a']];
function muralCanvas([t, fg, bg], seed) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 384; const g = c.getContext('2d'), R = n => Math.abs(Math.sin(seed * 77.7 + n * 13.37) * 4375.85) % 1;
  g.fillStyle = bg; g.fillRect(0, 0, 768, 384);
  for (let i = 0; i < 14; i++) { g.fillStyle = `hsla(${R(i) * 360},80%,55%,.55)`; g.beginPath(); g.ellipse(R(i + 1) * 768, R(i + 2) * 384, 40 + R(i + 3) * 140, 30 + R(i + 4) * 90, R(i + 5) * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 6; i++) { g.strokeStyle = `hsla(${R(i + 20) * 360},90%,65%,.8)`; g.lineWidth = 6 + R(i) * 10; g.beginPath(); g.moveTo(R(i + 7) * 768, R(i + 8) * 384); g.bezierCurveTo(R(i + 9) * 768, R(i + 10) * 384, R(i + 11) * 768, R(i + 12) * 384, R(i + 13) * 768, R(i + 14) * 384); g.stroke(); }
  g.save(); g.translate(384, 200); g.rotate(-.06); g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, t, 'Impact', 700, 120);
  g.lineWidth = 16; g.strokeStyle = '#000'; g.strokeText(t, 0, 0); g.fillStyle = fg; g.fillText(t, 0, 0); g.lineWidth = 3; g.strokeStyle = '#fff'; g.strokeText(t, 0, 0); g.restore();
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = 'italic bold 28px Arial'; g.fillText('— Kalif du 1004', 560, 350);
  for (let i = 0; i < 40; i++) { g.fillStyle = fg; g.globalAlpha = .5; g.fillRect(R(i + 40) * 768, 300 + R(i + 60) * 84, 2, 6 + R(i) * 20); } g.globalAlpha = 1;
  return c;
}
function fresques(cands) {
  const inF = c => c.x > -330 && c.x < -95 && c.z > 40 && c.z < 235, pick = [], seen = new Set();
  for (const c of cands) { if (pick.length >= MURALS.length) break; if (!inF(c) || c.fl !== 1 || seen.has(c.bh) || hash(c.bh * 41.1 + c.k) > .2) continue; if (pick.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 30)) continue; seen.add(c.bh); pick.push(c); }
  pick.forEach((c, i) => {
    const tex = new THREE.CanvasTexture(muralCanvas(MURALS[i], i + 1)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(FAC.CW * 3, FAC.FH * 1.5), new THREE.MeshStandardMaterial({ map: tex, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }));
    const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(c.tx, 0, c.tz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(c.nx, 0, c.nz)); m.quaternion.setFromRotationMatrix(M);
    m.position.set(c.x + c.nx * .06, c.y - FAC.FH * .25, c.z + c.nz * .06); m.updateMatrix(); m.matrixAutoUpdate = false; scene.add(m);
  });
  return pick.length;
}
export function detailsTick() {
  try { arretsTick(); } catch (e) {}
  if (signMat) { const h = ENV.hour, n = h > 19 || h < 6.5 ? .75 : .15; if (signMat.emissiveIntensity !== n) signMat.emissiveIntensity = n; }
  { const h = ENV.hour, nt = h > 19 || h < 6.5, t = performance.now() * .001; for (const m of neonMats) { if (m.neon) { const f = nt ? (Math.sin(t * 2 + m.col) > -.97 ? 1 : .2) : .35; m.neon.color.setHex(m.col).multiplyScalar(f); } else m.emissiveIntensity = nt ? 1 : .25; } }
  if (!ready || !lanternMat) return;
  const h = ENV.hour, on = h > 19 || h < 6.5 ? 2.2 : 0;
  if (lanternMat.emissiveIntensity !== on) lanternMat.emissiveIntensity = on;
}
