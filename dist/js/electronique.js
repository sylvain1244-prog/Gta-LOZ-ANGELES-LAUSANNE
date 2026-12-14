// v65 : magasin d'électronique « Volt du Léman » (nom inventé), rue du Petit-Chêne / Saint-François.
// On y achète en CHF un nouvel ordinateur pour « Chez nous » (il remplace le vieux portable d'appart.js et rapporte plus
// chaque jour) et des objets déco qui apparaissent dans l'appartement. Modèles : Grab3D (CC0, packs « Electronics » et
// « Supermarket » envoyés par Toledo le 13 déc.), allégés avec gltf-transform et regroupés en 3 paquets meshopt :
//   assets/modeles3d/electro-maison (PC, écrans, déco achetable), electro-shop (gadgets des rayons), magasin-pack (caisse, portiques…).
// Rien n'est modifié dans appart.js ni maison.js : on reprend la pièce par window.__APPART (comme maison.js).
import { THREE } from './core.js';
import { S, addMoney, save } from './game.js';
import { addInteriorDef, addInterior, INT, IH } from './interiors.js';
import { supState } from './powers.js';
import { PL } from './mission.js';
import { POI_LEGEND } from './poi-ui.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let A = null;
const AY = 6400; // plancher de l'appartement (appart.js)

// ------------------------------------------------------------------ catalogue
export const PCS = [
  { n: 'Vieux portable', prix: 0, gain: 40 },
  { n: 'PC Bureau Léman', prix: 1200, gain: 90, sub: 'tour, écran 24 pouces, clavier, souris',
    job: ['Tu livres un logo pour une boulangerie de la Riponne', 'Tu retouches les photos d’un mariage à Ouchy', 'Tu montes le site d’un vigneron de Lavaux'] },
  { n: 'Station Streaming', prix: 3500, gain: 180, sub: '2 écrans sur bras, webcam, casque, enceinte',
    job: ['Ton live « Kaito survole le Léman » attire 2 000 spectateurs', 'Les dons pleuvent pendant ton live de nuit sur le Flon', 'Ta vidéo du lac gelé passe en tendance'] },
  { n: 'Setup Pro Éclair', prix: 8500, gain: 350, sub: 'écrans, routeur, casque VR, manettes, néons',
    job: ['Tu gagnes un tournoi e-sport en ligne', 'Un sponsor genevois paie ta bannière', 'Ta chaîne passe les 100 000 abonnés : prime de la plateforme'] },
];
// objets déco (paquet electro-maison) : prix, et où ils se posent à la maison (repère de la pièce d'appart.js, y = hauteur du support)
export const DECO = [
  { id: 'guitar-amplifier', n: 'Ampli guitare', prix: 380, at: [-1.05, -4.6, .15], s: .9 },
  { id: 'boombox', n: 'Radiocassette rétro', prix: 180, at: [-1.05, -4.62, .15], s: .8, on: 'guitar-amplifier' }, // posée sur l'ampli
  { id: 'disco-ball', n: 'Boule disco', prix: 240, at: [3.3, -2.9, 0] },
  { id: 'typewriter', n: 'Machine à écrire', prix: 260, at: [3.32, -1.6, -Math.PI / 2], s: .9 },
  { id: 'retro-tv', n: 'Télé vintage', prix: 420, at: [2.62, -4.12, -.5], s: .75 },
  { id: 'projector', n: 'Vidéoprojecteur', prix: 600, at: [.25, -2.78, Math.PI], s: .85 },
  { id: 'electric-fan', n: 'Ventilateur vintage', prix: 90, at: [1.35, 4.5, Math.PI] },
  { id: 'rotary-phone', n: 'Téléphone à cadran', prix: 150, at: [-4.95, 1.38, .25], s: .85 },
  { id: 'retro-radio', n: 'Radio Léman rétro', prix: 130, at: [-7.5, -4.62, .2], s: .8 },
  { id: 'smart-speaker', n: 'Enceinte connectée', prix: 110, at: [-5.45, -1.22, .4], s: .9 },
];

const est = () => { const s = supState(); if (!s.electro) s.electro = { pc: 0, deco: {} }; if (!s.electro.deco) s.electro.deco = {}; return s.electro; };

// ------------------------------------------------------------------ paquets GLB (base64, compression meshopt)
const PK = {};
function pack(name) {
  return PK[name] ??= (async () => {
    const res = await fetch('assets/modeles3d/' + name + '.glb.b64.txt'); if (!res.ok) throw new Error(name + ' HTTP ' + res.status);
    const raw = atob((await res.text()).trim()), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
    const g = await L.parseAsync(b.buffer, 'assets/modeles3d/'); g.scene.updateMatrixWorld(true); return g.scene;
  })().catch(e => { console.warn('électronique', name, e); delete PK[name]; throw e; });
}
// pose l'objet « part » : bas à y, centré en x/z, tourné de ry ; s = échelle
function part(pk, name, parent, x, y, z, ry = 0, s = 1) {
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry; grp.scale.setScalar(s); grp.name = name; parent.add(grp);
  pack(pk).then(sc => {
    const src = sc.getObjectByName(name); if (!src) return; const o = src.clone(true); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()); o.position.set(-c.x, -b.min.y, -c.z); grp.add(o);
    o.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = true; } });
  }).catch(() => {});
  return grp;
}
const ELM = 'electro-maison', ESH = 'electro-shop', MAG = 'magasin-pack';

// clavier (pas de modèle CC0 dans le pack) : touches dessinées
let kbTex = null;
function keyboard(parent, x, y, z, ry = 0) {
  if (!kbTex) { const c = document.createElement('canvas'); c.width = 256; c.height = 80; const q = c.getContext('2d'); q.fillStyle = '#2c2f36'; q.fillRect(0, 0, 256, 80);
    q.fillStyle = '#e8e4dc'; for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) q.fillRect(6 + k * 17.5 + (r % 2) * 4, 6 + r * 17, 14, 13); q.fillRect(60, 74 - 6, 120, 6);
    kbTex = new THREE.CanvasTexture(c); kbTex.colorSpace = THREE.SRGBColorSpace; }
  const m = new THREE.Mesh(new THREE.BoxGeometry(.44, .022, .14), [0, 0, 0, 0, 0, 0].map((_, i) => i === 2 ? new THREE.MeshStandardMaterial({ map: kbTex, roughness: .7 }) : new THREE.MeshStandardMaterial({ color: 0x2c2f36, roughness: .7 })));
  m.position.set(x, y + .011, z); m.rotation.y = ry; parent.add(m); return m;
}
// bras d'écran (2e écran au-dessus du premier)
function arm(parent, x, y, z) {
  const m = new THREE.MeshStandardMaterial({ color: 0x3a3d44, metalness: .6, roughness: .35 });
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .95, 8), m); p.position.set(x, y + .475, z); parent.add(p);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .02, 14), m); b.position.set(x, y + .01, z); parent.add(b);
}
// néons RGB (bande émissive dont la teinte tourne)
const RGB = [];
function neon(parent, w, x, y, z, ry = 0) {
  const m = new THREE.MeshBasicMaterial({ color: 0xff2a8a, toneMapped: false });
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, .015, .015), m); o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); RGB.push(m); return o;
}
// installation d'ordinateur d'après le niveau, sur un bureau dont le plateau est à hauteur dy, centrée en (0,0), écran face à +z.
// Le cœur tient en 55 cm de large (bureau de Chez nous : carnet et souvenirs de part et d'autre) ; shop = accessoires posés à côté.
function setup(parent, tier, dy, shop = false) {
  const g = new THREE.Group(); parent.add(g);
  if (tier <= 0) return g;
  part(ELM, 'computer-monitor', g, .02, dy, -.08, 0, .95);
  keyboard(g, .04, dy, .16);
  part(ELM, 'computer-mouse', g, .29, dy, .17, -.1, .9);
  if (tier >= 2) {
    arm(g, .02, dy, -.21);
    part(ELM, 'computer-monitor', g, .02, dy + .5, -.17, 0, .9);
    part(ELM, 'webcam', g, .02, dy + .92, -.17, 0, .75);
  }
  if (tier >= 3) { neon(g, .9, .02, dy - .03, .25); neon(g, .48, .02, dy + .955, -.24); }
  if (shop) {
    if (tier >= 2) { part(ELM, 'headphones', g, -.52, dy, -.05, .5, .8); part(ELM, 'smart-speaker', g, .5, dy, -.12, -.3, .75); }
    if (tier >= 3) { part(ELM, 'vr-headset', g, -.52, dy, .2, .6, .75); part(ELM, 'controller-stand', g, .48, dy, .18, -.2, .7); }
  }
  return g;
}
// à la maison, les accessoires vont sur l'unité centrale (par terre, dans l'alcôve) et sur un petit meuble à côté
function homeExtras(g, tier) {
  part(ELM, 'desktop-pc', g, -1.7, AY, 4.15, -Math.PI / 2, 1);
  if (tier >= 2) part(ELM, 'headphones', g, -1.7, AY + .45, 4.12, -Math.PI / 2, .8);
  if (tier >= 3) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.42, .5, .4), new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: .5 })); m.position.set(-1.12, AY + .25, 4.2); g.add(m);
    const l = new THREE.Mesh(new THREE.BoxGeometry(.43, .012, .41), new THREE.MeshBasicMaterial({ color: 0xff2a8a, toneMapped: false })); l.position.set(-1.12, AY + .02, 4.2); g.add(l); RGB.push(l.material);
    part(ELM, 'controller-stand', g, -1.12, AY + .5, 4.24, Math.PI, .7);
    part(ELM, 'vr-headset', g, -1.12, AY + .5, 4.06, Math.PI + .3, .6);
  }
}

// ------------------------------------------------------------------ le magasin
const ID = 'electro_lausanne';
const SHOP = { R: null, pcs: [], decos: [] };
function canvasPlane(w, h, draw, pw = 512) {
  const c = document.createElement('canvas'); c.width = pw; c.height = Math.round(pw * h / w); const q = c.getContext('2d'); draw(q, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: true }));
}
const chf = v => v.toLocaleString('fr-CH').replace(/ | |’/g, ' ') + ' CHF';
function priceCard(R, x, y, z, ry, title, sub, prix, col = '#2f8bff') {
  const m = canvasPlane(.86, .42, (q, w, h) => {
    q.fillStyle = '#f7f8fa'; q.fillRect(0, 0, w, h); q.fillStyle = col; q.fillRect(0, 0, w, 14);
    q.fillStyle = '#14161c'; q.textAlign = 'left'; q.font = '700 38px Barlow Condensed, Arial'; q.fillText(title, 18, 62);
    q.fillStyle = '#4a5160'; q.font = '500 22px Barlow Condensed, Arial'; q.fillText(sub, 18, 100);
    q.fillStyle = '#e8203a'; q.font = '800 52px Barlow Condensed, Arial'; q.textAlign = 'right'; q.fillText(prix, w - 18, h - 26);
  });
  m.position.set(x, y, z); m.rotation.y = ry; R.g.add(m); return m;
}
function shelfUnit(R, x, z, w, d, ry = 0) {
  // gondole blanche à 2 plateaux, chants bleus
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; R.g.add(g);
  const wM = IH.mat(0xf2f4f6, { r: .45, ei: .18 }), bM = IH.mat(0x2a6fd8, { r: .4, ei: .35 });
  const b = (W, H, D, m, X, Y, Z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), m); o.position.set(X, Y + H / 2, Z); g.add(o); return o; };
  b(w, .62, d, wM, 0, 0, 0); b(w + .02, .05, d + .02, bM, 0, .62, 0); b(w - .1, .04, d * .45, wM, 0, 1.02, 0); b(.05, .38, .05, wM, -w / 2 + .1, .66, 0); b(.05, .38, .05, wM, w / 2 - .1, .66, 0);
  return g;
}
function gondolaItems(R, g, list, w, y1 = .67, y2 = 1.06) {
  // répartit des gadgets sur la gondole : la moitié en bas (bord avant), la moitié en haut
  const half = Math.ceil(list.length / 2);
  list.forEach((n, i) => { const top = i >= half, k = top ? i - half : i, cnt = top ? list.length - half : half, x = -w / 2 + .25 + (w - .5) * (cnt > 1 ? k / (cnt - 1) : .5);
    part(ESH, n, g, x, top ? y2 : y1, top ? 0 : .2, (k % 2 ? .25 : -.25), n === 'printer' || n === 'turntable' || n === 'robot-vacuum' ? .7 : 1.25); });
}
function tvWall(R, hw, hd) {
  // mur d'écrans (côté gauche) : un seul canevas pour toutes les dalles, animé lentement
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const q = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = t => { const g = q.createLinearGradient(0, 0, 512, 256); const h = (t * 20) % 360; g.addColorStop(0, `hsl(${h},70%,45%)`); g.addColorStop(1, `hsl(${(h + 120) % 360},70%,30%)`); q.fillStyle = g; q.fillRect(0, 0, 512, 256);
    q.fillStyle = 'rgba(255,255,255,.9)'; q.font = '800 46px Barlow Condensed, Arial'; q.textAlign = 'center'; q.fillText('LÉMAN TV · 8K', 256, 120); q.font = '500 24px Barlow Condensed, Arial'; q.fillText('Le lac comme si vous y étiez', 256, 162); tex.needsUpdate = true; };
  draw(0); SHOP.tv = { draw, t: 0 };
  const scrM = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), frM = IH.mat(0x15171c, { r: .4, ei: .05 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const z = -3.2 + i * 1.95, y = 1.15 + j * 1.05;
    const f = new THREE.Mesh(new THREE.BoxGeometry(.05, .92, 1.62), frM); f.position.set(-hw + .06, y, z); R.g.add(f);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.56, .86), scrM); s.position.set(-hw + .09, y, z); s.rotation.y = Math.PI / 2; R.g.add(s);
  }
  const lab = canvasPlane(3.6, .34, (q, w, h) => { q.fillStyle = '#14161c'; q.fillRect(0, 0, w, h); q.fillStyle = '#ffd23a'; q.font = '800 40px Barlow Condensed, Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('TÉLÉVISEURS · SON · IMAGE', w / 2, h / 2 + 2); });
  lab.position.set(-hw + .09, 2.95, -1.25); lab.rotation.y = Math.PI / 2; R.g.add(lab);
}
function buildShop(R) {
  const { hw, hd, H } = R; SHOP.R = R; SHOP.pcs = []; SHOP.decos = [];
  // sol clair et plafond lumineux (pas de lumière dynamique : matériaux émissifs, comme les autres boutiques)
  for (const x of [-4.8, 0, 4.8]) for (const z of [-3.5, 0, 3.5]) IH.box(R, 2.2, .05, .32, 0xffffff, x, H - .08, z, { e: 0xf4f8ff, ei: 1.6, tm: false });
  IH.box(R, hw * 2 - .1, .02, 2.2, 0x2a6fd8, 0, .002, hd - 1.2, { ei: .25 }); // tapis d'entrée bleu
  // enseigne du fond
  const sign = canvasPlane(6.4, 1, (q, w, h) => { q.fillStyle = '#10151f'; q.fillRect(0, 0, w, h); q.fillStyle = '#ffd23a'; q.fillRect(0, h - 10, w, 10);
    q.font = '800 70px Barlow Condensed, Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#ffffff'; q.fillText('⚡ VOLT DU LÉMAN', w / 2, h * .4);
    q.font = '600 26px Barlow Condensed, Arial'; q.fillStyle = '#9fd0ff'; q.fillText('ORDINATEURS POUR CHEZ VOUS · LIVRAISON À DOMICILE LE JOUR MÊME', w / 2, h * .8); }, 1024);
  sign.position.set(0, H - .75, -hd + .06); R.g.add(sign);
  // 1) les trois ordinateurs, sur des bureaux d'exposition au fond (achat = livré chez nous)
  PCS.slice(1).forEach((p, i) => {
    const t = i + 1, x = -4.6 + i * 4.6, z = -hd + 1.05;
    IH.box(R, 1.5, .05, .72, 0xf2f2f0, x, .72, z, { r: .4, ei: .2 }, true);
    for (const s of [-1, 1]) IH.box(R, .05, .72, .66, 0x2a2d33, x + s * .7, 0, z, { m: .5, r: .4 });
    const g = new THREE.Group(); g.position.set(x, 0, z); R.g.add(g); setup(g, t, .77, true);
    part(ELM, 'desktop-pc', g, .98, 0, -.05, -.2, 1);
    if (t >= 3) part(ELM, 'wifi-router', g, .98, .45, -.05, -.2, .5);
    priceCard(R, x, .42, z + .37, 0, p.n, p.sub, chf(p.prix), ['#2f8bff', '#a05aff', '#ff4a8a'][i]);
    SHOP.pcs.push(g);
  });
  // 2) déco maison : étagère murale à droite, chaque objet avec son prix
  const dx = hw - .45;
  IH.box(R, .7, .05, hd * 2 - 2.6, 0xf2f4f6, dx, .55, -.6, { ei: .2 }, true); IH.box(R, .7, .05, hd * 2 - 2.6, 0xf2f4f6, dx, 1.35, -.6, { ei: .2 });
  IH.box(R, .05, 1.4, hd * 2 - 2.6, 0xe6e8ec, hw - .08, 0, -.6, { ei: .2 });
  for (const z of [-hd + 1, -.6 + (hd * 2 - 2.6) / 2 - .02]) IH.box(R, .66, 1.4, .05, 0xe6e8ec, dx, 0, z, { ei: .2 });
  const lab = canvasPlane(3.6, .34, (q, w, h) => { q.fillStyle = '#14161c'; q.fillRect(0, 0, w, h); q.fillStyle = '#ff9ac8'; q.font = '800 40px Barlow Condensed, Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('DÉCO · POUR CHEZ NOUS', w / 2, h / 2 + 2); });
  lab.position.set(hw - .09, 2.3, -.6); lab.rotation.y = -Math.PI / 2; R.g.add(lab);
  const n = DECO.length, z0 = -hd + 1.5, z1 = hd - 2.4;
  DECO.forEach((d, i) => {
    const top = i % 2 === 1, z = z0 + (z1 - z0 - 1.1) * (Math.floor(i / 2) / (Math.ceil(n / 2) - 1)) + (top ? 1.1 : 0);
    const s = d.id === 'retro-tv' ? .62 : d.id === 'guitar-amplifier' ? .9 : 1.3;
    part(ELM, d.id, R.g, dx - .05, top ? 1.4 : .6, z, -Math.PI / 2, s);
    const c = canvasPlane(.34, .16, (q, w, h) => { q.fillStyle = '#ffffff'; q.fillRect(0, 0, w, h); q.fillStyle = '#e8203a'; q.font = '800 40px Barlow Condensed, Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(chf(d.prix), w / 2, h / 2 + 2); }, 256);
    c.position.set(dx - .37, top ? 1.33 : .53, z); c.rotation.y = -Math.PI / 2; R.g.add(c);
    SHOP.decos.push({ d, z });
  });
  // 3) gondoles de gadgets au centre (décor)
  const g1 = shelfUnit(R, -1.6, -.6, 2.6, .9), g2 = shelfUnit(R, 2.0, -.6, 2.6, .9);
  R.solids.push([-3.15, -.05, -1.3, .1], [.45, 3.55, -1.3, .1]);
  gondolaItems(R, g1, ['smartphone', 'tablet', 'smartwatch', 'flip-phone', 'earbuds', 'e-reader', 'power-bank', 'walkie-talkie', 'calculator', 'remote-control']);
  gondolaItems(R, g2, ['camera-drone', 'action-camera', 'film-camera', 'video-camera', 'handheld-game-console', 'cd-player', 'cassette-player', 'digital-alarm-clock', 'printer', 'turntable']);
  for (const [x, t] of [[-1.6, 'MOBILE · TABLETTES'], [2.0, 'PHOTO · JEU · SON']]) { const p = canvasPlane(1.5, .3, (q, w, h) => { q.fillStyle = '#2a6fd8'; q.fillRect(0, 0, w, h); q.fillStyle = '#fff'; q.font = '800 44px Barlow Condensed, Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(t, w / 2, h / 2 + 2); }); p.position.set(x, 1.75, -.6); R.g.add(p); const b = p.clone(); b.rotation.y = Math.PI; R.g.add(b); IH.box(R, .04, .45, .04, 0xd0d4da, x, 1.15, -.6); }
  part(ESH, 'robot-vacuum', R.g, -2.6, 0, 1.4, .6, 1);
  // 4) mur d'écrans à gauche
  tvWall(R, hw, hd);
  // 5) caisse à l'avant gauche, portiques antivol à l'entrée, paniers, panneau sol glissant
  part(MAG, 'checkout-counter', R.g, -5.1, 0, 3.0, Math.PI / 2, 1);
  R.solids.push([-5.75, -4.45, 1.4, 4.6]);
  part(MAG, 'barcode-scanner', R.g, -4.85, .74, 2.3, Math.PI / 2, .8);
  IH.npc(R, IH.LK({ outfit: 1, hair: 4, hairCol: 2, body: 1, skin: 2 }), -6.3, 2.6, Math.PI / 2, 'idle');
  for (const s of [-1, 1]) part(MAG, 'entrance-turnstile', R.g, s * 1.25, 0, hd - 2.2, s < 0 ? 0 : Math.PI, .9);
  part(MAG, 'shopping-basket', R.g, 2.3, 0, hd - 1.2, .3); part(MAG, 'shopping-basket', R.g, 2.3, .3, hd - 1.2, -.2);
  part(MAG, 'wet-floor-sign', R.g, -2.4, 0, hd - 1.6, .8, .9);
  part(MAG, 'self-checkout', R.g, 4.6, 0, hd - .9, Math.PI, .9); R.solids.push([3.9, 5.3, hd - 1.4, hd - .3]);
  // un vendeur près des ordinateurs, un client qui flâne
  IH.npc(R, IH.LK({ outfit: 4, hair: 2, skin: 3, glasses: 1 }), 2.3, -hd + 1.2, Math.PI * .15, 'idle');
  IH.npc(R, IH.LK({ outfit: 10, hair: 5, hairCol: 1, body: 1 }), 3.4, 1.6, -Math.PI * .7, 'idle');
  // actions : acheter un ordinateur (un seul à la fois, toujours le niveau au-dessus), acheter un objet déco, parler au vendeur
  R.acts = [
    ...PCS.slice(1).map((p, i) => ({ at: [-4.6 + i * 4.6, -hd + 2.0], cost: p.prix,
      when: () => est().pc < i + 1, txt: () => 'acheter « ' + p.n + ' » · ' + chf(p.prix) + ' · +' + p.gain + ' CHF/jour', run: () => buyPC(i + 1) })),
    ...PCS.slice(1).map((p, i) => ({ at: [-4.6 + i * 4.6, -hd + 2.0], when: () => est().pc >= i + 1, txt: () => est().pc === i + 1 ? p.n + ' · déjà chez nous' : p.n + ' · tu as mieux chez nous', run: () => est().pc === i + 1 ? 'Il tourne déjà sur ton bureau, au Petit-Chêne.' : 'Ton ordinateur actuel est plus puissant.' })),
    ...SHOP.decos.map(({ d, z }) => ({ at: [dx - 1.1, z], cost: d.prix, when: () => !est().deco[d.id], txt: () => 'acheter ' + d.n + ' · ' + chf(d.prix), run: () => buyDeco(d) })),
    ...SHOP.decos.map(({ d, z }) => ({ at: [dx - 1.1, z], when: () => !!est().deco[d.id], txt: () => d.n + ' · déjà chez nous', run: () => 'Livré au Petit-Chêne. Il t’attend à la maison.' })),
    { at: [-4.2, 2.6], txt: 'parler à la caissière', run: () => tip() },
  ];
}
function tip() {
  const e = est(), nx = PCS[e.pc + 1];
  return nx ? 'Caissière : « Le ' + nx.n + ' rapporterait ' + nx.gain + ' CHF par jour au lieu de ' + PCS[e.pc].gain + '. On livre au Petit-Chêne dans l’heure. »'
    : 'Caissière : « Le Setup Pro Éclair, c’est notre meilleur. Vous avez déjà tout ! Il reste la déco, sur l’étagère de droite. »';
}
function buyPC(t) {
  const e = est(); e.pc = t; try { save(A.pl); } catch (er) {}
  homeRefresh();
  return '💻 Livré chez nous : « ' + PCS[t].n + ' », +' + PCS[t].gain + ' CHF/jour';
}
function buyDeco(d) {
  const e = est(); e.deco[d.id] = 1; try { save(A.pl); } catch (er) {}
  homeRefresh();
  return '📦 Livré chez nous : « ' + d.n + ' »';
}

// ------------------------------------------------------------------ à la maison : remplacer le portable, poser la déco
const HOME = { R: null, g: null, old: [], item: null, sig: '' };
const sigOf = () => { const e = est(); return e.pc + '|' + Object.keys(e.deco).sort().join(','); };
function homeInstall() {
  const P = window.__APPART; const R = P && P.R; if (!R || HOME.R === R) return;
  HOME.R = R; HOME.old = [];
  // l'ancien portable d'appart.js : deux boîtes à x -2.6, z 3.85 (clavier) et 3.97 (écran)
  R.g.traverse(o => { if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && Math.abs(o.position.x + 2.6) < .01 && (Math.abs(o.position.z - 3.85) < .01 || Math.abs(o.position.z - 3.97) < .01) && o.position.y > AY + .7 && o.position.y < AY + 1) HOME.old.push(o); });
  HOME.item = R.items.find(i => i.f && i.f.name === 'laptop') || R.items.find(i => Math.abs(i.x + 2.6) < .01 && Math.abs(i.z - 3.2) < .01);
  if (HOME.item) { HOME.f0 = HOME.item.f; HOME.t0 = HOME.item.t; HOME.item.f = useComputer; HOME.item.t = () => est().pc ? 'utiliser l’ordinateur · ' + PCS[est().pc].n + ' (+' + PCS[est().pc].gain + ' CHF/jour)' : HOME.t0(); }
  HOME.sig = ''; homeRefresh();
}
function homeRefresh() {
  const R = HOME.R; if (!R) return; const sig = sigOf(); if (sig === HOME.sig) return; HOME.sig = sig;
  if (HOME.g) { R.g.remove(HOME.g); HOME.g = null; } RGB.length = 0;
  const e = est(), g = new THREE.Group(); g.name = 'electro-maison'; R.g.add(g); HOME.g = g;
  for (const o of HOME.old) o.visible = !e.pc;
  if (e.pc) {
    // bureau de Chez nous (plateau à .77, centré x -2.6 z 3.9) : on s'assoit côté pièce (z 3.3), l'écran regarde vers nous
    const d = new THREE.Group(); d.position.set(-2.57, AY, 3.95); d.rotation.y = Math.PI; g.add(d);
    setup(d, e.pc, .77); homeExtras(g, e.pc);
  }
  HOME.drop = []; HOME.dropT = 0; HOME.dropN = 0;
  for (const d of DECO) if (e.deco[d.id]) {
    const [x, z, ry] = d.at; const o = part(ELM, d.id, g, x, AY, z, ry, d.s || 1); if (d.on) o.userData.on = d.on;
    HOME.drop.push(o); // posé sur le premier support trouvé en dessous (meuble, ampli…), recalculé quand les modèles arrivent
    if (d.id === 'disco-ball') { HOME.disco = o; }
  }
}
// hauteur du support sous (x, z) : rayon vertical dans la pièce, en ignorant l'objet lui-même, les personnages et le plafond
const RAY = new THREE.Raycaster(), DOWN = new THREE.Vector3(0, -1, 0);
function supportY(o) {
  const R = HOME.R, on = o.userData.on && HOME.g && HOME.g.getObjectByName(o.userData.on);
  if (on && on.children.length) { const b = new THREE.Box3().setFromObject(on); return b.max.y; } RAY.camera = (window.__LZ && window.__LZ.camera) || RAY.camera; RAY.set(new THREE.Vector3(o.position.x, AY + 2.6, o.position.z), DOWN); RAY.far = 2.7;
  const skip = new Set(); if (HOME.g) HOME.g.traverse(m => skip.add(m));
  const hits = RAY.intersectObject(R.g, true);
  for (const h of hits) {
    const m = h.object; if (skip.has(m) || !m.visible || m.isSkinnedMesh || m.isSprite || m.isPoints || m.isLine) continue;
    let p = m, ok = true; while (p && p !== R.g) { if (!p.visible || p.userData.realOnly || p.userData.hm || /chat|cat|ines|human/i.test(p.name)) { ok = false; break; } p = p.parent; }
    if (!ok) continue;
    if (h.point.y < AY + 2.2) return h.point.y;
  }
  return AY;
}
function dropTick() {
  const now = performance.now(), dt = Math.min(.5, (now - (HOME.last || now)) / 1000); HOME.last = now;
  if (!HOME.drop || !HOME.drop.length || !HOME.R || !HOME.R.g.visible) return;
  HOME.dropT += dt; if (HOME.dropT < .5) return; HOME.dropT = 0; HOME.dropN = (HOME.dropN || 0) + 1;
  for (const o of HOME.drop) { if (o.children.length) o.position.y = supportY(o); }
  if (HOME.dropN > 24) HOME.drop = []; // 12 s après l'entrée, tout est en place
}
function useComputer() {
  const e = est(); if (!e.pc) return HOME.f0 && HOME.f0();
  const s = S.sup && S.sup.appart; const day = Math.floor(Date.now() / 864e5); const p = PCS[e.pc];
  if (s && s.mail !== day) { s.mail = day; addMoney(p.gain, p.n); const j = p.job[(Math.random() * p.job.length) | 0]; A.toast('💻 ' + j + ' : +' + p.gain + ' CHF'); try { save(A.pl); } catch (er) {} return; }
  A.toast('💻 ' + p.n + ' · c’est fait pour aujourd’hui. Reviens demain pour un nouveau gain.');
}

// ------------------------------------------------------------------ installation
let placed = false, tries = 0;
function placeShop() {
  if (placed || !window.__INT || !PL.stf) return; tries++;
  // rue du Petit-Chêne, sous la place Saint-François (puis Rue de Bourg en secours)
  const refs = [{ x: PL.stf.x - 30, z: PL.stf.z + 40 }, { x: PL.stf.x + 45, z: PL.stf.z - 20 }, { x: PL.flon.x + 30, z: PL.flon.z + 25 }];
  for (const r of refs) { const R = addInterior(ID, null, r, 45); if (R) { placed = true; SHOP.door = R; return; } }
  if (tries > 5) placed = true;
}
function loop() {
  requestAnimationFrame(loop);
  try {
    placeShop();
    homeInstall();
    const t = performance.now() / 1000;
    if (RGB.length) { const c = new THREE.Color().setHSL((t * .08) % 1, 1, .55); for (const m of RGB) m.color.copy(c); }
    if (HOME.disco) HOME.disco.rotation.y += .01;
    dropTick();
    if (INT.cur === SHOP.R && SHOP.tv) { SHOP.tv.t += 1 / 60; if (((SHOP.tv.t * 4) | 0) !== SHOP.tv.f) { SHOP.tv.f = (SHOP.tv.t * 4) | 0; SHOP.tv.draw(SHOP.tv.t); } }
  } catch (e) { if (!window.__elecErr) { window.__elecErr = String(e && e.stack || e); console.warn('électronique', e); } }
}
export function initElectro(api) {
  A = api;
  addInteriorDef({ id: ID, name: 'Volt du Léman · électronique', poi: '💻', recall: true, zone: 'lausanne',
    storefront: { top: 'VOLT DU LÉMAN', sub: 'ORDINATEURS · TV · SON · DÉCO', accent: 0x2a6fd8 },
    hw: 8, hd: 6.5, H: 3.6, wall: 0xd9dee5, floor: 0x7d848f, ceil: 0xf2f3f5, build: buildShop,
    onEnter: () => { pack(ELM).catch(() => {}); } });
  try { if (!POI_LEGEND.some(([t]) => t === '💻')) POI_LEGEND.push(['💻', 'Électronique']); } catch (e) {}
  requestAnimationFrame(loop);
}
export const ELECTRO_DBG = { PCS, DECO, est, SHOP, HOME, buyPC, buyDeco, homeRefresh, get door() { return SHOP.door; } };
window.__ELECTRO = ELECTRO_DBG;
