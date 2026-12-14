// v66 (14 déc.) : GOURMANDISES, COURSES ET HABITACLES — modèles Grab3D (licence CC0, voir assets/grab3d/LICENSE-CC0-Grab3D.txt)
// Kits « Cozy Confectionery », « Cozy Supermarket & Grocery », « Cozy Car Interior » et le camion de glaces du « Cozy Vehicles Kit »,
// allégés avec glTF-Transform (tools/pack_grab3d.mjs : un nœud nommé par objet, textures 256-512 px), servis en .glb.b64.txt.
//  1. Glaciers du lac : un camion de glaces sur les quais d'Ouchy, Vevey, Montreux et Villeneuve. On y achète une glace,
//     ou on passe derrière le comptoir pour « l'atelier de glace » (mini-jeu de mémoire : retenir la commande du client).
//  2. Boulangeries et pâtisseries (Chez Mireille à la Riponne + les fournils et pâtisseries de la Riviera) : vitrine réfrigérée,
//     gâteaux, tartes, brioches, bocaux de biscuits… posés sur les comptoirs existants (rien n'est retiré).
//  3. Supermarché « Le Grand Panier » à Lausanne et épiceries de quartier (Da Silva à Villeneuve, Vevey, Montreux) : rayons,
//     caisses, chariots, frigos, fruits et légumes ; on y fait des courses (santé, endurance, billet de loterie).
//  4. Habitacles : en vue intérieure (V ou bouton caméra en voiture), tableau de bord, volant qui tourne et sièges
//     selon le type de véhicule (citadine/berline, sportive, utilitaire, ancienne). La carrosserie est masquée pendant cette vue.
// Chaque paquet n'est chargé qu'au premier besoin. Debug : window.__GOURM.
import { THREE, scene } from './core.js';
import { S, addMoney, save } from './game.js';
import { INT, IH, addInteriorDef, addInterior } from './interiors.js';
import { PL } from './mission.js';
import { trCur } from './trains.js';
import { shopDoor } from './shops-riviera.js';
import { makeHuman, animate } from './human.js';
import { MODELS } from './vehicle.js';
import { ENV } from './env.js';
import { supState } from './powers.js';

let A = null, loaderP = null;
const packs = {};
const st = () => { S.sup = S.sup || {}; return S.sup.gourm = S.sup.gourm || { served: 0, best: 0 }; };
function loader() { return loaderP ??= import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader()); }
export function pack(name) {
  return packs[name] ??= (async () => {
    const res = await fetch('assets/grab3d/' + name + '.glb.b64.txt');
    if (!res.ok) throw new Error(name + ' HTTP ' + res.status);
    const raw = atob((await res.text()).trim()), b = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const g = await (await loader()).parseAsync(b.buffer, 'assets/grab3d/');
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; if (o.material && /glow/.test(o.name + (o.parent?.name || ''))) { o.material.emissive?.setHex(0xffffff); o.material.emissiveIntensity = 1.2; } } });
    g.scene.updateMatrixWorld(true);
    return g.scene;
  })().catch(e => { console.warn('gourmandises', name, e); delete packs[name]; throw e; });
}
// copie d'un objet du paquet, posé au sol (y = 0) et centré ; partage géométries et matériaux
function part(src, name) {
  const n = src.getObjectByName(name); if (!n) return null;
  const c = n.clone(true); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.set(1, 1, 1); c.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(c), w = new THREE.Group();
  c.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); w.add(c); return w;
}
// pose une liste d'objets dans un groupe : [nom, x, y, z, rotY, échelle]
function lay(pk, g, list) {
  return pack(pk).then(src => { for (const [n, x, y, z, r = 0, s = 1] of list) { const o = part(src, n); if (!o) continue; o.position.set(x, y, z); o.rotation.y = r; if (s !== 1) o.scale.setScalar(s); g.add(o); } return g; });
}
const look = o => IH.LK(o);

// ================================================================== 2. boulangeries et pâtisseries
// pièces de dressShop (shop-fitout.js) : comptoir vitré à z = -1,92 (dessus 1,41), étagères murales à x = ±2,2 contre le fond,
// table latérale des pâtisseries (x = hw - 0,47, z = 0,9, dessus 0,55). « boulange » (Chez Mireille, interiors.js) : comptoir à -hd + 1,8.
function bakeryKind(R) {
  if (R.id === 'boulange') return 'mireille';
  const m = /^store_[a-z]+_(bread|cake)$/.exec(R.id || ''); return m ? m[1] : null;
}
function dressBakery(R, kind) {
  const g = new THREE.Group(); R.g.add(g);
  const { hw, hd } = R, L = [];
  if (kind === 'mireille') {
    // vitrine réfrigérée le long du mur gauche, gâteaux sur le comptoir vitré et les deux tables
    L.push(['bakery-display-case', -hw + .5, 0, -.3, Math.PI / 2]);
    const top = 1.42, z = -hd + 1.8;
    L.push(['birthday-cake', -1.45, top, z, .3], ['cherry-pie', -.85, top, z], ['cake-slice', -.35, top, z + .05, .6], ['cake-slice', -.1, top, z - .05, 2.2],
      ['cinnamon-roll', .35, top, z], ['cinnamon-roll', .52, top, z + .06, 1], ['muffin', .95, top, z - .05], ['muffin', 1.08, top, z + .06], ['cookie-jar', 1.55, top, z, .4]);
    for (const x of [-2.8, 2.8]) L.push(['cake-slice', x - .12, .79, 1.45, x], ['brownie', x + .16, .79, 1.6, 1]);
    L.push(['gumball-machine', hw - .5, 0, hd - 1.7, -.6, 1.25]);
    R.solids.push([-hw, -hw + .95, -1.15, .55]);
  } else {
    const top = 1.42, z = -1.92;
    L.push(['bakery-display-case', hw - .5, 0, -.55, -Math.PI / 2]);
    R.solids.push([hw - .95, hw, -1.4, .3]);
    if (kind === 'bread') {
      L.push(['pretzel', -1.55, top, z, .3], ['pretzel', -1.35, top, z + .07, 1.2], ['cinnamon-roll', -.9, top, z], ['cinnamon-roll', -.72, top, z + .07, 2],
        ['waffle', -.2, top, z, .2], ['cookie-jar', .4, top, z, .5], ['muffin', .9, top, z - .05], ['muffin', 1.04, top, z + .06], ['cherry-pie', 1.5, top, z]);
      for (let j = 0; j < 3; j++) L.push(['cookie-jar', -2.2 + (j - 1) * .4, .48 + j * .54, -hd + .5, .3 * j], ['candy-jar', 2.2 + (j - 1) * .4, .48 + j * .54, -hd + .5]);
    } else {
      L.push(['birthday-cake', -1.5, top, z, .4], ['chocolate-truffle-box', -1.0, top, z, -.2], ['cake-slice', -.55, top, z, 1], ['cake-slice', -.3, top, z + .04, 2.4],
        ['cherry-pie', .2, top, z], ['brownie', .65, top, z, .5], ['cake-pop', 1.0, top, z - .03], ['cake-pop', 1.12, top, z + .05, 1.5], ['candy-jar', 1.55, top, z]);
      const tx = hw - .47; L.push(['candy-jar', tx, .55, .55], ['cookie-jar', tx, .55, .9, .6], ['lollipop', tx - .05, .55, 1.25, .4], ['wrapped-candy', tx + .05, .55, 1.35, 1.3]);
      L.push(['gumball-machine', -hw + .55, 0, 1.0, .8, 1.25]);
    }
  }
  // les douceurs sont un peu agrandies (×1,6) pour rester lisibles à hauteur de caméra ; vitrine et distributeur à taille réelle
  for (const e of L) if (!/display|gumball/.test(e[0]) && e[5] == null) { e[4] = e[4] || 0; e[5] = 1.6; }
  lay('gourmandises-confiserie', g, L).catch(e => console.warn('vitrine', e));
  return g;
}

// ================================================================== 3. supermarché et épiceries
const MARKETS = [
  { id: 'g3_superm', city: 'lausanne', name: 'Le Grand Panier · supermarché', at: () => PL.riponne && { x: PL.riponne.x - 60, z: PL.riponne.z + 40 }, big: true },
  { id: 'g3_epi_villeneuve', city: 'villeneuve', name: 'Épicerie Da Silva', anchor: 'epicerie', who: 'Rosa Da Silva' },
  { id: 'g3_epi_vevey', city: 'vevey', name: 'Épicerie du Marché', anchor: 'marche', who: 'Claudine' },
  { id: 'g3_epi_montreux', city: 'montreux', name: 'Épicerie des Arcades', anchor: 'grand_rue', who: 'Mehmet' },
];
function shopping(name, who) {
  const cash = (c, fn) => { if ((S.money || 0) < c) { A.toast('Pas assez de CHF.'); return; } addMoney(-c, name); fn(); A.commitPosition?.(); };
  A.say([{ who, txt: 'Bonjour ! Qu’est-ce qu’il vous faut ?', choices: [
    { txt: 'Panier repas · 12 CHF (santé +30)', fn: () => cash(12, () => { S.hp = Math.min(100, (S.hp || 0) + 30); st().courses = (st().courses || 0) + 1; A.toast('Pain, fromage, fruits : santé +30.'); }) },
    { txt: 'Boissons et barres · 6 CHF (endurance au max)', fn: () => cash(6, () => { S.stamina = 100; try { const s = supState(); s.energy = Math.min(100, (s.energy || 0) + 25); } catch (e) {} A.toast('Endurance au maximum.'); }) },
    { txt: 'Billet de loterie · 2 CHF', fn: () => cash(2, () => { const win = Math.random() < .12; if (win) addMoney(60, 'Loterie'); A.toast(win ? 'Gagné ! +60 CHF' : 'Perdu… ce sera pour la prochaine fois.'); }) },
    { txt: 'Rien, merci', fn: () => {} },
  ] }]);
}
function buildMarket(R, big, who) {
  const { hw, hd, H } = R, g = new THREE.Group(); R.g.add(g);
  const L = [], sol = (x0, x1, z0, z1) => R.solids.push([x0, x1, z0, z1]);
  // lumière de magasin : réglettes et une lumière d'ensemble
  for (const x of big ? [-4, 0, 4] : [-1.8, 1.8]) for (const z of big ? [-4, 0, 4] : [-2.5, 1.5]) IH.box(R, 1.8, .04, .12, 0xf6f8f2, x, H - .08, z, { e: 0xffffff, ei: 1.8, tm: false });
  const key = new THREE.PointLight(0xfff6e8, big ? 3 : 2.2, big ? 16 : 10, 1.6); key.position.set(0, H - .4, 0); R.g.add(key);
  const S1 = 1.25; // largeur d'un rayon
  if (big) {
    // deux gondoles doubles au centre, rayons tournés vers les allées
    for (const gx of [-4, 1]) {
      for (let i = 0; i < 3; i++) { const z = -3.375 + i * S1; L.push(['grocery-shelf', gx - .52, 0, z, -Math.PI / 2], ['grocery-shelf', gx + .52, 0, z, Math.PI / 2]); }
      sol(gx - 1.04, gx + 1.04, -4, -.25);
    }
    // fond : boucherie-traiteur et congélateurs
    L.push(['deli-counter', -4.2, 0, -hd + .55]); sol(-5.75, -2.65, -hd, -hd + 1.05);
    for (let i = 0; i < 4; i++) L.push(['upright-freezer', .6 + i * .84, 0, -hd + .5]); sol(.15, 4.05, -hd, -hd + .98);
    // mur droit : fruits et légumes, balance
    L.push(['produce-display', hw - .55, 0, -2.6, -Math.PI / 2], ['produce-display', hw - .55, 0, .2, -Math.PI / 2], ['produce-scale', hw - .5, 1.32, 1.7, -Math.PI / 2]);
    sol(hw - 1.08, hw, -3.9, 1.5);
    // caisses (une tenue, une libre-service) et sacs
    L.push(['checkout-counter', -3, 0, 2.9, Math.PI / 2], ['checkout-counter', .5, 0, 2.9, Math.PI / 2], ['self-checkout', 4.1, 0, 3.4], ['self-checkout', 5.5, 0, 3.4]);
    sol(-3.4, -2.6, 1.35, 4.45); sol(.1, .9, 1.35, 4.45); sol(3.45, 6.15, 3.1, 3.7);
    L.push(['grocery-bag', -2.9, 1.29, 3.9], ['shopping-basket', .55, 1.29, 2.1, .3]);
    // entrée : chariots, paniers, consigne, promo
    for (let i = 0; i < 3; i++) L.push(['shopping-cart', -hw + .6, 0, hd - 1.2 - i * .45, Math.PI]);
    sol(-hw, -hw + 1, hd - 2.4, hd - .6);
    L.push(['shopping-basket', -hw + 1.6, 0, hd - .7], ['shopping-basket', -hw + 1.6, .2, hd - .7, .4], ['bottle-return-machine', -hw + .55, 0, .9, Math.PI / 2]);
    sol(-hw, -hw + 1.05, .4, 1.4);
    IH.box(R, 1.6, .8, .9, 0xc6402e, -6, 0, -1.9, {}, true);
    L.push(['cereal-box', -6.5, .8, -2.1], ['cereal-box', -6.1, .8, -2.1, .2], ['chips-bag', -5.6, .8, -2.0], ['water-bottle-pack', -6.5, .8, -1.65], ['toilet-paper-pack', -6.0, .8, -1.65], ['detergent-bottle', -5.5, .8, -1.65]);
    L.push(['wet-floor-sign', -1.5, 0, -1.2, .6]);
    IH.npc(R, look({ outfit: 1, hair: 3, body: 1 }), -3.75, 3.2, Math.PI / 2, 'idle');
    IH.npc(R, look({ outfit: 6, hair: 2, glasses: 1 }), -.25, 3.2, Math.PI / 2, 'idle');
    IH.npc(R, look({ outfit: 5, hair: 4 }), -4.2, -hd + 1.25, 0, 'idle');
    R.acts = [{ at: [-2.2, 3.1], txt: 'faire les courses', run: () => { shopping('Le Grand Panier', 'Caissière'); return null; } }];
  } else {
    // épicerie de quartier : 2 rayons muraux de chaque côté, frigos au fond, comptoir-caisse, fruits devant
    for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) L.push(['grocery-shelf', s * (hw - .55), 0, -1.6 + i * S1, -s * Math.PI / 2]); sol(s > 0 ? hw - 1.1 : -hw, s > 0 ? hw : -hw + 1.1, -2.25, .3); }
    for (let i = 0; i < 3; i++) L.push(['upright-freezer', -1.3 + i * .84, 0, -hd + .5]); sol(-1.75, 1.35, -hd, -hd + .98);
    L.push(['checkout-counter', 0, 0, -2.6]); sol(-1.55, 1.55, -2.95, -2.25);
    L.push(['produce-display', 0, 0, .9]); sol(-1.25, 1.25, .4, 1.4);
    L.push(['egg-carton', -.9, 1.29, -2.6], ['milk-carton', -.55, 1.29, -2.6], ['juice-bottle', .9, 1.29, -2.55], ['shopping-basket', -hw + 1.3, 0, hd - .8]);
    L.push(['water-bottle-pack', hw - 1.4, 0, hd - .7], ['toilet-paper-pack', hw - 1.1, 0, hd - 1.1]);
    IH.npc(R, look({ outfit: 5, hair: 6, body: 1, hairCol: 2 }), 0, -3.4, 0, 'idle');
    R.acts = [{ at: [0, -1.5], txt: 'faire les courses', run: () => { shopping(R.name, who || 'Épicière'); return null; } }];
  }
  lay('gourmandises-supermarche', g, L).catch(e => console.warn('marché', e));
}
function marketDef(m) {
  addInteriorDef({ id: m.id, name: m.name, zone: m.city, recall: true, hw: m.big ? 8 : 4.8, hd: m.big ? 7 : 5, H: m.big ? 3.8 : 3.3, wall: 0xe9e6dc, floor: 0xbdb8aa, ceil: 0xf4f2ea,
    build: R => buildMarket(R, !!m.big, m.who) });
}
function placeMarkets() {
  const city = A.currentCity(), sc = trCur();
  for (const m of MARKETS) {
    if (m.done || m.city !== city) continue;
    if (city === 'lausanne') { if (sc) continue; const ref = m.at(); if (!ref) continue; m.done = true; const R = addInterior(m.id, null, ref, 60); if (R) m.R = R; continue; }
    if (!sc || !sc.map || !sc.landmarks) continue;
    const a = sc.landmarks[m.anchor]; m.done = true; if (!Array.isArray(a)) continue;
    const occupied = [...(sc.localStores || []), ...INT.list.filter(i => Math.abs(i.y - sc.Y) < 160)];
    const d = shopDoor(sc, a, occupied, []); if (!d) continue;
    const R = addInterior(m.id, d); if (!R) continue;
    sc.g.add(R.out); m.R = R; sc.map.icons.push({ id: m.id, x: d.x, z: d.z, t: '🛒', col: '#3f7a4c', name: m.name, big: true });
  }
}

// ================================================================== 1. glaciers du lac (camion de glaces + atelier)
const PARFUMS = ['vanille', 'fraise', 'pistache', 'chocolat', 'citron', 'caramel au beurre salé'];
const CONTENANTS = ['cornet', 'coupe', 'milkshake'];
const GARNITURES = ['chantilly', 'coulis de framboise', 'sans garniture'];
const STANDS = { ouchy: { pts: [[22, -9], [38, -10], [8, -10], [60, -11]], water: (sc, x, z) => z > -1.5 }, vevey: { anchor: 'quai', off: 18 }, montreux: { anchor: 'freddie', off: 16 }, villeneuve: { anchor: 'port', off: 14 } };
const glaciers = {};
function waterAt(sc, x, z) { if (STANDS[sc.id]?.water) return STANDS[sc.id].water(sc, x, z); const h = sc.hAt?.(x, z); return h != null && h < .25; }
function roadNear(sc, x, z) {
  for (const r of sc.roadsD || []) { const p = r.p || [], m = (r.w || 4) / 2 + (/foot|path|pedestrian|steps/.test(r.k || '') ? 1 : 3);
    for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)); if (Math.hypot(ax + ex * t - x, az + ez * t - z) < m) return true; } }
  return false;
}
function inPoly(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [e, f] = p[j]; if ((b > z) !== (f > z) && x < (e - a) * (z - b) / (f - b) + a) c = !c; } return c; }
function solidNear(sc, x, z, y) { return (sc.solids || []).some(s => y < (s.top ?? 1e9) && y > (s.y0 ?? -1e9) - 3 && (s.poly ? x >= s.bb[0] - .5 && x <= s.bb[1] + .5 && z >= s.bb[2] - .5 && z <= s.bb[3] + .5 && (inPoly(s.poly, x, z) || inPoly(s.poly, x + .5, z) || inPoly(s.poly, x - .5, z) || inPoly(s.poly, x, z + .5) || inPoly(s.poly, x, z - .5)) : s.r ? Math.hypot(x - s.x, z - s.z) < s.r + .5 : Math.abs(x - s.x) < s.hw + .5 && Math.abs(z - s.z) < s.hd + .5)); }
// emplacement : sur la terre ferme, plat, libre, hors chaussée, avec le lac à moins de 22 m ; camion parallèle à la rive
function standSpot(sc, dbg) {
  const D = STANDS[sc.id]; if (!D) return null;
  let cands = [];
  if (D.pts) cands = D.pts.map(([x, z]) => [x, z]);
  else { const a = sc.landmarks?.[D.anchor]; if (!Array.isArray(a)) return null; for (let r = D.off; r < 120; r += 3) for (let k = 0; k < 24; k++) { const t = k / 24 * Math.PI * 2; cands.push([a[0] + Math.cos(t) * r, a[1] + Math.sin(t) * r]); } }
  const why = dbg ? {} : null, no = k => { if (why) why[k] = (why[k] || 0) + 1; };
  for (const [x, z] of cands) {
    const y = sc.floor(x, z); if (y == null || waterAt(sc, x, z)) { no('eau'); continue; }
    // direction du lac
    let wx = 0, wz = 0; for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2; for (const r of [5, 9, 14, 20]) if (waterAt(sc, x + Math.cos(t) * r, z + Math.sin(t) * r)) { wx += Math.cos(t) / r; wz += Math.sin(t) / r; break; } }
    if (!wx && !wz) { no('loin'); continue; }
    const L = Math.hypot(wx, wz); wx /= L; wz /= L;
    // camion aligné sur un axe (boîte de collision simple), long côté parallèle à la rive
    const along = Math.abs(wz) > Math.abs(wx) ? 'x' : 'z';
    const hw = along === 'x' ? 3.1 : 1.6, hd = along === 'x' ? 1.6 : 3.1;
    let bad = null;
    for (let u = -hw - 1; u <= hw + 1 && !bad; u += 1) for (let v = -hd - 1; v <= hd + 1 && !bad; v += 1) {
      const px = x + u, pz = z + v, py = sc.floor(px, pz);
      if (py == null || waterAt(sc, px, pz)) bad = 'bord'; else if (Math.abs(py - y) > .6) bad = 'pente'; else if (solidNear(sc, px, pz, y + 1)) bad = 'bati'; else if (!D.pts && roadNear(sc, px, pz)) bad = 'route'; // Ouchy : points choisis sur l'esplanade (la « route » y est le quai piéton)
    }
    // devant le guichet (côté promenade) : 3 m praticables
    for (let r = 1; r <= 3 && !bad; r++) { const px = x - wx * ((along === 'x' ? hd : hw) + r), pz = z - wz * ((along === 'x' ? hd : hw) + r), py = sc.floor(px, pz); if (py == null || Math.abs(py - y) > .6 || solidNear(sc, px, pz, y + 1)) bad = 'acces'; }
    if (bad) { no(bad); continue; }
    return { x, z, y, wx, wz, along, hw, hd };
  }
  if (why) console.log('glacier', sc.id, JSON.stringify(why));
  return null;
}
function menuBoard() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; const x = c.getContext('2d');
  x.fillStyle = '#22302c'; x.fillRect(0, 0, 256, 384); x.strokeStyle = '#d9c38a'; x.lineWidth = 6; x.strokeRect(8, 8, 240, 368);
  x.fillStyle = '#ffe9b5'; x.textAlign = 'center'; x.font = '700 30px Georgia'; x.fillText('GLACES', 128, 52); x.font = '600 20px Georgia'; x.fillText('du Léman', 128, 80);
  x.font = '18px Georgia'; x.fillStyle = '#f4efe2'; ['Vanille', 'Fraise', 'Pistache', 'Chocolat', 'Citron', 'Caramel salé'].forEach((t, i) => x.fillText(t, 128, 122 + i * 30));
  x.fillStyle = '#ffb3c7'; x.font = '700 22px Georgia'; x.fillText('Cornet 5 CHF', 128, 316); x.fillText('Milkshake 6 CHF', 128, 346);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildStand(sc) {
  // « Embellir la ville » (grab3d-ville.js) pose déjà un camion de glaces décoratif au bord du lac dans certaines villes :
  // on ouvre alors le guichet sur ce camion-là au lieu d'en poser un deuxième.
  const ex = window.__G3V?.cities?.[sc.id]?.vivant?.glacier;
  if (ex) {
    const y = sc.floor(ex[0], ex[1]) ?? sc.Y; glaciers[sc.id] = { sc, x: ex[0], z: ex[1], y, borrowed: true, serve: { x: ex[0], z: ex[1] }, ready: true };
    if (sc.map) sc.map.icons.push({ id: 'g3_glace_' + sc.id, x: ex[0], z: ex[1], t: '🍦', col: '#e0789a', name: 'Glaces du Léman', big: false });
    return;
  }
  const p = standSpot(sc, true); glaciers[sc.id] = p ? { sc, ...p } : { sc, none: true }; if (!p) return;
  const G = glaciers[sc.id], g = new THREE.Group(); g.position.set(p.x, p.y, p.z);
  // le guichet du camion regarde la promenade (opposé au lac) : repère local +x = promenade
  const away = Math.atan2(-p.wx, -p.wz); // direction promenade
  g.rotation.y = away - Math.PI / 2; sc.g.add(g); G.g = g;
  const fwd = [Math.sin(away), Math.cos(away)];
  G.serve = { x: p.x + fwd[0] * 2.6, z: p.z + fwd[1] * 2.6 };
  sc.solids.push({ x: p.x, z: p.z, hw: p.hw - .2, hd: p.hd - .2, top: p.y + 4, y0: p.y });
  pack('gourmandises-glacier').then(src => {
    const t = part(src, 'ice-cream-truck'); if (t) { t.rotation.y = Math.PI; g.add(t); } // guichet du modèle côté -x : retourné vers la promenade
    const mb = part(src, 'tavern-menu-board'); if (mb) { mb.position.set(1.9, 0, 3.4); mb.rotation.y = Math.PI / 2 - .5; g.add(mb);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(.46, .7), new THREE.MeshBasicMaterial({ map: menuBoard(), toneMapped: false })); face.position.set(0, .58, .2); face.rotation.x = -.22; mb.add(face); }
    const fz = part(src, 'ice-cream-freezer'); if (fz) { fz.position.set(2.3, 0, -1.6); fz.rotation.y = Math.PI / 2; g.add(fz); }
    // vitrine du jour sur le rebord du guichet + une glace qui apparaît quand on sert
    G.treats = ['ice-cream-sundae', 'milkshake', 'cotton-candy', 'candy-apple', 'popsicle'].map(n => part(src, n)).filter(Boolean);
    G.treats.forEach((o, i) => { o.position.set(1.55, 1.18, -.9 + i * .35); g.add(o); });
    G.ready = true;
  }).catch(() => {});
  // vendeuse dans le camion
  try { const hm = makeHuman(look({ outfit: 5, body: 1, hair: 6, hairCol: 1 })); hm.g.position.set(.55, .35, 0); hm.g.rotation.y = Math.PI / 2; g.add(hm.g); G.hm = hm; } catch (e) {}
  if (sc.map) sc.map.icons.push({ id: 'g3_glace_' + sc.id, x: p.x, z: p.z, t: '🍦', col: '#e0789a', name: 'Glaces du Léman', big: false });
}
function popTreat(G, i) { const o = G.treats?.[i % (G.treats.length || 1)]; if (!o) return; o.scale.setScalar(1.6); G.popT = 1.2; G.popO = o; }
function buyIce(G) {
  A.say([{ who: 'Glaces du Léman', txt: 'Qu’est-ce qui te ferait plaisir ?', choices: [
    ...['Cornet double · 5 CHF', 'Milkshake · 6 CHF', 'Barbe à papa · 4 CHF'].map((t, i) => ({ txt: t, fn: () => { const c = [5, 6, 4][i]; if ((S.money || 0) < c) { A.toast('Pas assez de CHF.'); return; } addMoney(-c, 'Glaces du Léman'); S.hp = Math.min(100, (S.hp || 0) + 10); S.stamina = Math.min(100, (S.stamina || 0) + 30); popTreat(G, [0, 1, 2][i]); A.toast(['Pistache et fraise, face au lac. Santé +10.', 'Milkshake vanille bien frais. Santé +10.', 'Barbe à papa rose. Santé +10.'][i]); A.commitPosition?.(); } })),
    { txt: 'Tenir le camion (atelier de glace)', fn: () => atelier(G) },
    { txt: 'Rien, merci', fn: () => {} },
  ] }]);
}
// atelier de glace : 5 clients ; chaque commande est annoncée une fois, puis on la prépare de mémoire en 4 choix
function atelier(G) {
  const R = (a, n) => { const c = [...a].sort(() => Math.random() - .5); return c.slice(0, n); };
  const noms = R(['Mme Favre', 'Lucas', 'Une touriste japonaise', 'M. Rochat', 'Sofia et sa fille', 'Un cycliste', 'Mamie Jacqueline', 'Deux collégiens'], 5);
  let k = 0, ok = 0, gain = 0;
  const step = () => {
    if (k >= 5) { const s = st(); s.served = (s.served || 0) + ok; s.best = Math.max(s.best || 0, ok); if (gain) addMoney(gain, 'Atelier de glace'); A.commitPosition?.();
      A.say([{ who: 'Glaces du Léman', txt: ok === 5 ? 'Cinq commandes parfaites ! Tu as l’étoffe d’un vrai glacier. +' + gain + ' CHF.' : ok + ' commande' + (ok > 1 ? 's' : '') + ' réussie' + (ok > 1 ? 's' : '') + ' sur 5. Pourboires : +' + gain + ' CHF.' }]); return; }
    const want = { c: R(CONTENANTS, 1)[0], p: R(PARFUMS, 2), t: R(GARNITURES, 1)[0] };
    const txt = want.c === 'milkshake' ? 'Un milkshake ' + want.p[0] + '-' + want.p[1] : 'Un' + (want.c === 'coupe' ? 'e coupe' : ' cornet') + ' ' + want.p[0] + ' et ' + want.p[1];
    const got = {}; let n = 0;
    const ask = (q, opts, key) => ({ who: 'Atelier · client ' + (k + 1) + '/5', txt: q, choices: R(opts, opts.length).map(o => ({ txt: o, fn: () => { if (key === 'p') (got.p = got.p || []).push(o); else got[key] = o; } })) });
    A.say([{ who: noms[k], txt: txt + ', ' + want.t + ', s’il vous plaît !' },
      { who: 'Atelier · client ' + (k + 1) + '/5', txt: 'De mémoire : prépare la commande.', onShow: () => { n++; } },
      ask('Contenant ?', CONTENANTS, 'c'), ask('Premier parfum ?', PARFUMS, 'p'), ask('Deuxième parfum ?', PARFUMS, 'p'), ask('Garniture ?', GARNITURES, 't')], () => {
      const good = got.c === want.c && got.t === want.t && got.p && got.p.length === 2 && want.p.every(x => got.p.includes(x));
      if (good) { ok++; gain += 8; popTreat(G, want.c === 'milkshake' ? 1 : 0); A.toast(noms[k] + ' : « Parfait, merci ! » +8 CHF'); }
      else A.toast(noms[k] + ' : « Ce n’est pas ce que j’ai demandé… »');
      k++; setTimeout(step, 450);
    });
  };
  step();
}
function standTick(dt) {
  const sc = trCur(); if (!sc || !STANDS[sc.id] || !sc.g || !sc.floor) return;
  if (!glaciers[sc.id]) { const now = performance.now(); sc.__g3t ??= now; if (now - sc.__g3t < 1500) return; try { buildStand(sc); } catch (e) { glaciers[sc.id] = { none: true }; console.warn('glacier', sc.id, e); } }
  const G = glaciers[sc.id]; if (!G || G.none) return;
  const pl = A.pl, d = Math.hypot(pl.x - G.x, pl.z - G.z);
  if (G.hm && d < 60) animate(G.hm, 'idle', dt);
  if (G.popT > 0) { G.popT -= dt; if (G.popT <= 0 && G.popO) G.popO.scale.setScalar(1); }
  if (!pl.car && !A.busyUI() && Math.hypot(pl.x - G.serve.x, pl.z - G.serve.z) < (G.borrowed ? 4.6 : 2.4)) {
    const open = ENV.hour >= 9 && ENV.hour < 22;
    A.prompt(open ? '<b>E</b> Glaces du Léman' : 'Glaces du Léman · ouvert de 9 h à 22 h', open ? () => buyIce(G) : null);
  }
}

// ================================================================== 4. habitacles en vue intérieure
const HAB = { moderne: 'habitacle-moderne', sport: 'habitacle-sport', cabine: 'habitacle-cabine', vintage: 'habitacle-vintage' };
function habKind(c) {
  const M = c.M || MODELS[c.kind] || {}, id = String(c.kind || ''), nm = (M.name || '') + ' ' + id;
  if (M.bike || c.bike) return null;
  if (/bus|tl_|m2|train|bateau|boat|avion|plane|heli/i.test(id)) return null;
  if ((M.len || 0) > 5.4 || /truck|van|fourgon|camion|benne|utilitaire/i.test(nm)) return 'cabine';
  if (/mustang|vintage|classic|ancienne|coccinelle|2cv|old/i.test(nm)) return 'vintage';
  if (/hyper|super|sport|gt|lambo|ferrari|porsche|bugatti|mclaren|koenig|pagani|rimac|roadster/i.test(nm) || (M.maxV || 0) > 70) return 'sport';
  return 'moderne';
}
const HABS = {}; let habCar = null, habHidden = [];
function habGroup(kind) {
  return HABS[kind] ??= pack(HAB[kind]).then(src => {
    const root = src.children.length === 1 ? src.children[0] : src, g = root.clone(true);
    g.position.set(0, 0, 0); g.updateMatrixWorld(true);
    let w = null; g.traverse(o => { if (!w && /steering_wheel/.test(o.name)) w = o; });
    const b = new THREE.Box3().setFromObject(w || g), cw = b.getCenter(new THREE.Vector3());
    // œil du conducteur : 0,30 m au-dessus et 0,62 m derrière le centre du volant ; caméra de main.js : (0,37 ; 1,25 ; 0,10) dans le repère du véhicule
    const holder = new THREE.Group(), inner = new THREE.Group(); inner.add(g); holder.add(inner);
    inner.position.set(.37 - cw.x, 1.25 - (cw.y + .3), .1 - (cw.z - .62));
    if (w) { // pivot du volant autour de son centre (axe = colonne de direction, inclinée vers le conducteur)
      const piv = new THREE.Group(); w.parent.add(piv); piv.position.copy(w.parent.worldToLocal(cw.clone())); w.position.sub(piv.position); piv.add(w); holder.userData.wheel = piv;
    }
    return holder;
  });
}
function habShow(c, on) {
  if (!on) { if (habCar) { if (habCar.__hab) habCar.__hab.visible = false; for (const o of habHidden) o.visible = true; habHidden = []; habCar = null; } return; }
  if (habCar === c) return; habShow(null, false);
  const kind = habKind(c); if (!kind) return;
  habCar = c; c.__habWant = kind;
  habGroup(kind).then(h0 => {
    if (habCar !== c) return;
    if (!c.__hab || c.__habKind !== kind) { if (c.__hab) c.g.remove(c.__hab); c.__hab = h0.clone(true); c.__hab.userData.wheel = null; c.__hab.traverse(o => { if (o.userData && o !== c.__hab && /steering_wheel/.test(o.children[0]?.name || '')) c.__hab.userData.wheel = o; }); c.__habKind = kind; c.g.add(c.__hab); }
    c.__hab.visible = true;
    for (const o of c.g.children) if (o !== c.__hab && o.visible && !o.isLight) { o.visible = false; habHidden.push(o); }
  }).catch(() => {});
}
function habTick() {
  const pl = A.pl, c = pl.car, inside = !!(c && A.camInside && A.camInside());
  if (!inside) { if (habCar) habShow(null, false); return; }
  if (habCar !== c) habShow(c, true);
  const w = c.__hab?.userData.wheel; if (w) w.rotation.z = THREE.MathUtils.lerp(w.rotation.z, -(c.yawRate || 0) * 2.4, .25);
}

// ================================================================== installation
export function initGourmandises(api) {
  A = api;
  for (const m of MARKETS) marketDef(m);
  window.__GOURM = { dressBakery, pack, packs, glaciers, MARKETS, st, habKind, HABS, atelier: () => { const G = glaciers[trCur()?.id]; if (G && !G.none) atelier(G); }, buy: () => { const G = glaciers[trCur()?.id]; if (G && !G.none) buyIce(G); } };
}
let tAcc = 0;
export function gourmandisesTick(dt) {
  if (!A) return;
  try { habTick(); } catch (e) { if (!window.__habErr) { window.__habErr = String(e); console.warn('habitacle', e); } }
  if (A.inside()) return;
  try { standTick(dt); } catch (e) { if (!window.__glErr) { window.__glErr = String(e); console.warn('glacier', e); } }
  tAcc += dt; if (tAcc < .5) return; tAcc = 0;
  try { placeMarkets(); } catch (e) { console.warn('marchés', e); }
  // vitrines : habillées quand on approche de la porte (avant d'entrer, pour que les collisions comptent)
  const pl = A.pl;
  for (const R of INT.list) {
    if (R.__g3 || Math.hypot(R.x - pl.x, R.z - pl.z) > 45 || Math.abs((R.y ?? pl.y) - pl.y) > 40) continue;
    const k = bakeryKind(R); if (!k) { R.__g3 = 1; continue; }
    R.__g3 = 1; try { dressBakery(R, k); } catch (e) { console.warn('vitrine', R.id, e); }
  }
}
