// v64 : MATÉRIEL DE GARAGE EN 3D (pack Grab3D « garage-mecanique », CC0, envoyé par Toledo le 13 déc.)
// 30 modèles allégés pour le téléphone (glTF-Transform : soudure, simplification, textures 256-512 px en WebP,
// compression meshopt) et servis en base64 : assets/garage/NOM.glb.b64.txt (l'hébergement refuse les .glb).
// Ce module habille, sans rien retirer du décor existant :
//  - notre garage du Petit-Chêne (scène 'garage' de maison.js) : un coin atelier au fond, pont élévateur avec une voiture levée,
//    grue d'atelier et moteur V8, démonte-pneus, pneus, établi garni, roues au mur ;
//  - les ateliers Auto-Toledo (pièces « Tuning » de toledo-hall.js) : outillage, pièces détachées, étagères garnies ;
//  - les salles d'achat Auto-Toledo : jantes exposées et pneus.
// Les modèles ne sont chargés qu'à l'entrée de ces lieux. Debug : window.__ATELIER.
import { THREE, scene } from './core.js';
import { makeCar, MODELS } from './vehicle.js';

let loaderP = null;
const cache = {};
export const GARAGE_GLB = ['air-filter', 'alloy-wheel', 'alternator', 'brake-disc', 'car-battery', 'car-engine', 'car-jack', 'car-lift', 'car-radiator', 'car-tire', 'crankshaft', 'electric-motor', 'engine-hoist', 'exhaust-muffler', 'gas-pump', 'gearbox', 'headlight', 'jerry-can', 'mechanic-creeper', 'oil-can', 'oil-filter', 'piston', 'shock-absorber', 'side-mirror', 'spark-plug', 'tail-light', 'tire-changer', 'tire-stack', 'turbocharger', 'v8-engine'];

function loader() {
  return loaderP ??= Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')])
    .then(([{ GLTFLoader }, { MeshoptDecoder }]) => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return l; });
}
// charge un modèle une fois ; chaque pose en fait une copie qui partage géométries et matériaux
export function garageModel(name) {
  return cache[name] ??= (async () => {
    const res = await fetch('assets/garage/' + name + '.glb.b64.txt');
    if (!res.ok) throw new Error(name + ' HTTP ' + res.status);
    const raw = atob((await res.text()).trim()), b = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const g = await (await loader()).parseAsync(b.buffer, 'assets/garage/');
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; if (o.material) { o.material.envMapIntensity = .7; if (/glow|lens/.test(o.name)) { o.material.emissive = new THREE.Color(0xbfe8ff); o.material.emissiveIntensity = .9; } } } });
    return g.scene;
  })().catch(e => { console.warn('garage GLB', name, e); delete cache[name]; throw e; });
}
// pose : parent, nom, x y z, options { ry, rx, rz, s (échelle), h (hauteur voulue en m), then(obj) }
export function prop(parent, name, x, y, z, o = {}) {
  const holder = new THREE.Group(); holder.position.set(x, y, z); holder.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); holder.name = 'glb:' + name; parent.add(holder);
  garageModel(name).then(src => {
    const m = src.clone(true);
    if (o.h) { const b = new THREE.Box3().setFromObject(m); m.scale.setScalar(o.h / Math.max(.01, b.max.y - b.min.y)); }
    else if (o.s) m.scale.setScalar(o.s);
    holder.add(m); o.then?.(m, holder);
  }).catch(() => {});
  return holder;
}
const node = (m, re) => { let f = null; m.traverse(c => { if (!f && re.test(c.name)) f = c; }); return f; };
function signTex(lines, w = 512, h = 128, bg = '#141a22', fg = '#ffd23a') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  const L = Array.isArray(lines) ? lines : [lines];
  L.forEach((t, i) => { x.font = (i ? '600 ' : '800 ') + Math.round(h / (L.length + .9) * (i ? .62 : .8)) + 'px "Barlow Condensed",system-ui,sans-serif'; x.fillText(t, w / 2, h * (i + .5 + .2) / (L.length + .4)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function panel(parent, lines, x, y, z, w, h, ry = 0, colors) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex(lines, 512, Math.round(512 * h / w), ...(colors || [])), toneMapped: false }));
  m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
}
const STD = new Map();
const std = (c, r = .8, me = 0) => { const k = c + '|' + r + '|' + me; if (!STD.has(k)) STD.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me })); return STD.get(k); };
function bx(parent, w, h, d, c, x, y, z, ry = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c.isMaterial ? c : std(c)); m.position.set(x, y + h / 2, z); m.rotation.y = ry; parent.add(m); return m; }

// voiture posée sur le pont : on lève le chariot du modèle et la voiture avec
function liftWithCar(parent, x, y, z, ry, kind, col, up = 1.45) {
  return prop(parent, 'car-lift', x, y, z, { ry, then: m => {
    const car = node(m, /carriage/); if (car) car.position.y += up;
    if (!kind || !MODELS[kind]) return;
    try { const c = makeCar(kind, col); c.g.traverse(o => { o.castShadow = false; }); c.g.position.set(0, up + .2, 0); m.add(c.g); } catch (e) { console.warn('pont élévateur', e); }
  } });
}

// pont de l'atelier Tuning : la voiture de démonstration de toledo-hall.js est posée à 0,88 m ; on monte le chariot dessous
export function liftUnder(R, x, z) { return prop(R.g, 'car-lift', x, 0, z, { then: m => { const c = node(m, /carriage/); if (c) c.position.y += .62; } }); }

// --------------------------------------------------------------- notre garage du Petit-Chêne (maison.js, scène 'garage')
// Le plan de maison.js : allée centrale |z| < 3.7 (piliers à ±3.9), places de voitures au-delà, portail en z = +DZ,
// escalier et tableau des clés à l'ouest (x = -WX), établi et panneau d'outils à l'est (x = WX - 1.6). Le coin atelier
// occupe le bout est de l'allée ; on garde deux passages libres de 1,8 m de part et d'autre du pont.
let homeG = null, homeKey = '';
export function homeGarageTick(sc, L, GY) {
  if (!sc || !sc.g || !L) return;
  const key = L.WX + '|' + L.DZ;
  if (!homeG || homeKey !== key) {
    if (homeG) homeG.removeFromParent();
    homeG = new THREE.Group(); homeG.name = 'atelier-petit-chene'; homeG.userData.car = true; homeKey = key; // userData.car : maison.js ne libère pas ce groupe
    buildHome(homeG, L, GY);
  }
  if (homeG.parent !== sc.g) sc.g.add(homeG);
  if (!sc.solids.some(s => s.atelier)) for (const s of homeG.userData.solids) sc.solids.push(s);
}
function buildHome(g, L, GY) {
  const E = L.WX, sol = g.userData.solids = [];
  const block = (x, z, hw, hd) => sol.push({ x, z, hw, hd, fixed: true, atelier: true });
  // sol de l'atelier : bande jaune et noire et marquage au sol du poste
  const stripe = new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 16; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#1a1a1a' : '#f2c21a'; x.beginPath(); x.moveTo(i * 16, 16); x.lineTo(i * 16 + 8, 0); x.lineTo(i * 16 + 24, 0); x.lineTo(i * 16 + 16, 16); x.fill(); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(4, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })(), polygonOffset: true, polygonOffsetFactor: -2 });
  for (const [w, d, x, z] of [[7.6, .14, E - 4.1, -3.55], [7.6, .14, E - 4.1, 3.55], [.14, 7.1, E - 7.9, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), stripe); m.position.set(x, GY + .015, z); g.add(m); }
  const oil = new THREE.Mesh(new THREE.CircleGeometry(.9, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: .25, transparent: true, opacity: .55, polygonOffset: true, polygonOffsetFactor: -3 }));
  oil.position.set(E - 5.3, GY + .02, .3); oil.scale.set(1.3, 1, .8); g.add(oil);
  // pont élévateur : une de nos voitures levée pour la révision
  liftWithCar(g, E - 5.2, GY, 0, Math.PI / 2, MODELS.fd_mustang ? 'fd_mustang' : 'valmont', 0x2a5fb8, 1.5);
  block(E - 5.2, -1.72, .35, .35); block(E - 5.2, 1.72, .35, .35);
  prop(g, 'mechanic-creeper', E - 5.3, GY, -.1, { ry: Math.PI / 2 });
  prop(g, 'car-jack', E - 3.4, GY, -2.9, { ry: -Math.PI / 2 });
  // grue d'atelier et moteur V8 suspendu
  prop(g, 'engine-hoist', E - 2.35, GY, 2.85, { ry: Math.PI }); block(E - 2.2, 2.85, 1.05, .5);
  prop(g, 'v8-engine', E - 4.05, GY + .28, 2.85, { ry: Math.PI / 2 });
  // démonte-pneus, pneus, bidons
  prop(g, 'tire-changer', E - .75, GY, -2.75, { ry: -Math.PI / 2 }); block(E - .75, -2.75, .6, .6);
  prop(g, 'tire-stack', E - .85, GY, 4.6); block(E - .85, 4.6, .4, .4);
  prop(g, 'car-tire', E - 1.7, GY, 4.8, { rx: Math.PI / 2, ry: .4 });
  prop(g, 'jerry-can', E - .35, GY, -3.55, { ry: -Math.PI / 2 }); prop(g, 'jerry-can', E - .35, GY, -3.15, { ry: -Math.PI / 2 - .2 });
  prop(g, 'gearbox', E - 3.2, GY, -1.5, { ry: .6 });
  // établi (maison.js : 2,2 × 0,6 m à x = E - 1.6, z = -0,8, plateau à 0,9 m) : pièces posées dessus
  const top = GY + .9;
  prop(g, 'car-battery', E - 2.4, top, -.85, { ry: Math.PI / 2 });
  prop(g, 'turbocharger', E - 1.85, top, -.8, { ry: 2.4 });
  prop(g, 'piston', E - 1.4, top, -.95, { ry: .3 });
  prop(g, 'oil-can', E - 1.0, top, -.75, { ry: -1 });
  prop(g, 'spark-plug', E - 1.2, top, -.65, { ry: 1.2, rz: Math.PI / 2 });
  prop(g, 'oil-filter', E - .72, top, -.95);
  // au mur est : jantes et silencieux au-dessus des pneus, phares de rechange
  prop(g, 'alloy-wheel', E - .14, GY + 1.55, .75, { ry: -Math.PI / 2 });
  prop(g, 'alloy-wheel', E - .14, GY + 1.55, 1.55, { ry: -Math.PI / 2 });
  prop(g, 'exhaust-muffler', E - .16, GY + 2.45, 1.15, { ry: Math.PI });
  prop(g, 'shock-absorber', E - .12, GY + 2.0, 2.45, { rz: Math.PI / 2, ry: Math.PI / 2 });
  prop(g, 'shock-absorber', E - .12, GY + 2.0, 2.7, { rz: Math.PI / 2, ry: Math.PI / 2 });
  panel(g, ['ATELIER', 'Notre coin mécanique'], E - .06, GY + 2.75, -.8, 1.8, .45, -Math.PI / 2);
  // un projecteur d'atelier (une seule lumière, portée courte)
  const l = new THREE.PointLight(0xfff2d8, 1.4, 10, 1.4); l.position.set(E - 4, GY + 2.9, 0); g.add(l);
}

// --------------------------------------------------------------- ateliers Auto-Toledo (pièces de toledo-hall.js)
// Pièce de 14,3 × 12,76 m (hw 7.15, hd 6.38). Déjà là : bureau et salon à gauche, pont deux colonnes en x 2.98 z -0.93
// avec une voiture de démonstration, étagère en x 6.17 z -2.8. On garnit les murs et les coins libres sans toucher aux allées.
export function dressAutoToledo(R, mode) {
  if (!R || !R.g) return;
  const g = new THREE.Group(); g.name = 'atelier-glb'; R.g.add(g);
  const solid = (x0, x1, z0, z1) => R.solids.push([x0, x1, z0, z1]);
  if (mode === 'tune') {
    prop(g, 'tire-changer', 6.35, 0, .95, { ry: -Math.PI / 2 }); solid(5.6, 7.15, .2, 1.7);
    prop(g, 'tire-stack', 6.5, 0, 2.55); solid(5.9, 7.15, 1.95, 3.15);
    prop(g, 'engine-hoist', 5.25, 0, 4.75, { ry: Math.PI }); solid(4.0, 6.7, 4.1, 5.4);
    prop(g, 'v8-engine', 3.5, .25, 4.75, { ry: Math.PI / 2 });
    prop(g, 'car-jack', 1.05, 0, 2.55, { ry: .5 });
    prop(g, 'mechanic-creeper', 3.0, 0, 2.15, { ry: Math.PI / 2 });
    prop(g, 'jerry-can', 6.75, 0, 5.8, { ry: Math.PI }); prop(g, 'jerry-can', 6.35, 0, 5.85, { ry: Math.PI + .25 });
    // étagère existante (x 5.82, 3 tablettes) : pièces détachées
    const sh = [.46, .93, 1.40];
    prop(g, 'oil-can', 5.85, sh[0], -3.5, { ry: -Math.PI / 2 }); prop(g, 'oil-filter', 5.85, sh[0], -2.9); prop(g, 'oil-filter', 5.85, sh[0], -2.7);
    prop(g, 'headlight', 5.9, sh[1], -3.3, { ry: -Math.PI / 2 }); prop(g, 'tail-light', 5.9, sh[1], -2.4, { ry: -Math.PI / 2 });
    prop(g, 'alternator', 5.9, sh[2], -3.4, { ry: -Math.PI / 2 }); prop(g, 'brake-disc', 5.95, sh[2], -2.6, { ry: -Math.PI / 2, rx: -1.2 });
    // coin du fond : moteur sur palette, boîte de vitesses, radiateur contre le mur
    bx(g, 1.2, .14, 1.0, 0x8a6a42, 5.35, 0, -5.4); prop(g, 'car-engine', 5.35, .14, -5.4, { ry: -.5 }); solid(4.5, 6.2, -6.38, -4.7);
    prop(g, 'gearbox', 3.9, 0, -5.55, { ry: .4 });
    prop(g, 'car-radiator', 1.4, 0, -6.15);
    prop(g, 'electric-motor', 2.45, 0, -5.8, { ry: -.3 });
    // établi le long du mur d'entrée, à gauche de la porte
    bx(g, 2.4, .08, .7, 0x6b5136, -4.9, .86, 5.85); for (const s of [-1.1, 1.1]) bx(g, .07, .86, .6, 0x2a2e33, -4.9 + s, 0, 5.85); bx(g, 2.3, .05, .6, 0x2a2e33, -4.9, .25, 5.85);
    bx(g, 2.4, 1.0, .04, 0x39454b, -4.9, 1.2, 6.3); solid(-6.35, -3.45, 5.25, 6.38);
    prop(g, 'turbocharger', -5.8, .94, 5.85, { ry: 2.2 }); prop(g, 'piston', -5.25, .94, 5.75); prop(g, 'crankshaft', -4.6, .94, 5.95, { ry: .1 });
    prop(g, 'car-battery', -3.95, .94, 5.85); prop(g, 'air-filter', -4.0, .29, 5.85);
    prop(g, 'spark-plug', -4.95, .94, 5.65, { rz: Math.PI / 2 }); prop(g, 'side-mirror', -4.3, 1.45, 6.27, { ry: Math.PI });
    // mur de gauche : jantes exposées et amortisseurs
    for (const [i, z] of [3.2, 4.0, 4.8].entries()) prop(g, 'alloy-wheel', -7.03, 1.55 + (i % 2) * .15, z, { ry: Math.PI / 2 });
    prop(g, 'shock-absorber', -7.05, 2.45, 3.6, { rz: Math.PI / 2, ry: Math.PI / 2 }); prop(g, 'exhaust-muffler', -7.05, 2.45, 4.6, { ry: 0 });
    panel(g, ['ATELIER MÉCANIQUE', 'Pneus · moteur · freins'], -7.1, 3.0, 4.0, 2.4, .5, Math.PI / 2);
  } else {
    // salle d'achat : présentoir de jantes et pneus neufs, sans gêner la plateforme tournante
    for (const [i, z] of [2.6, 3.5, 4.4].entries()) { bx(g, .5, .5, .5, 0x22272d, 6.55, 0, z); prop(g, 'alloy-wheel', 6.55, .5, z, { ry: -Math.PI / 2 + (i - 1) * .25 }); }
    solid(6.05, 7.15, 2.1, 4.9);
    prop(g, 'tire-stack', 6.5, 0, 5.6); prop(g, 'car-tire', 5.75, 0, 5.75, { rx: Math.PI / 2 });
    panel(g, ['JANTES & PNEUS', 'Montage à l’atelier Tuning'], 7.1, 1.75, 3.5, 2.2, .46, -Math.PI / 2);
  }
}
window.__ATELIER = { garageModel, prop, get home() { return homeG; }, GARAGE_GLB };
