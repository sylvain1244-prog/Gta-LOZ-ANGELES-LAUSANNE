// VehiclePhysics : accélération, freinage, marche arrière, frein à main (adhérence variable), pentes,
// suspensions simplifiées, phares, feux stop, dommages visuels, son moteur
import { THREE, scene, clamp, lerp, Q } from './core.js';
import { MAT, carPaint, WORLD } from './materials.js';
import { groundAt, resolve, terrainH } from './world.js';

export const MODELS = {
  valmont: { name: 'Valmont S', len: 4.7, wid: 1.86, maxV: 58, acc: 9.5, brake: 16, grip: 7.5, mass: 1600 },
  taxi: { name: 'Taxi Léman', len: 4.6, wid: 1.82, maxV: 44, acc: 7, brake: 14, grip: 7, mass: 1500 },
  citadine: { name: 'Citadine Rive', len: 3.9, wid: 1.72, maxV: 40, acc: 7.5, brake: 14, grip: 7, mass: 1100 },
};
// catalogue repris de « Lausanne city » (silhouettes et motos originales, noms inventés)
export const SHAPES = {
  berline: { W: 1.78, wz: 1.42, wr: .36, prof: [[-2.25, .32], [2.25, .32], [2.3, .72], [1.95, .92], [.95, 1.02], [.45, 1.42], [-.95, 1.44], [-1.75, .98], [-2.3, .86]], glass: [[.8, 1.04], [.38, 1.38], [-.9, 1.4], [-1.62, 1.0]] },
  break: { W: 1.8, wz: 1.5, wr: .36, prof: [[-2.35, .32], [2.3, .32], [2.35, .72], [2.0, .92], [.95, 1.02], [.45, 1.44], [-2.2, 1.46], [-2.38, .95]], glass: [[.8, 1.04], [.38, 1.4], [-2.1, 1.42], [-2.25, 1.0]] },
  coupe: { W: 1.82, wz: 1.38, wr: .36, prof: [[-2.25, .3], [2.3, .3], [2.35, .6], [1.9, .78], [.6, .9], [0, 1.22], [-1.0, 1.24], [-1.9, .92], [-2.3, .82]], glass: [[.45, .93], [0, 1.18], [-.95, 1.2], [-1.65, .92]] },
  sport: { W: 1.92, wz: 1.45, wr: .37, prof: [[-2.3, .28], [2.4, .28], [2.45, .5], [1.7, .7], [.4, .8], [-.2, 1.12], [-1.1, 1.14], [-2.1, .85], [-2.35, .8]], glass: [[.25, .83], [-.2, 1.08], [-1.05, 1.1], [-1.8, .86]] },
  suv: { W: 1.95, wz: 1.5, wr: .42, prof: [[-2.3, .45], [2.3, .45], [2.35, .95], [1.9, 1.15], [1.1, 1.2], [.7, 1.85], [-2.1, 1.88], [-2.3, 1.3]], glass: [[1.0, 1.25], [.62, 1.78], [-2.0, 1.8], [-2.18, 1.3]] },
  pickup: { W: 1.95, wz: 1.65, wr: .42, prof: [[-2.6, .42], [2.5, .42], [2.55, .95], [2.0, 1.12], [1.2, 1.16], [.8, 1.8], [-.5, 1.82], [-.6, 1.15], [-2.6, 1.15]], glass: [[1.1, 1.2], [.75, 1.72], [-.4, 1.74], [-.48, 1.2]] },
  van: { W: 1.95, wz: 1.55, wr: .38, prof: [[-2.4, .32], [2.4, .32], [2.45, .6], [2.45, 2.1], [-1.6, 2.15], [-2.2, 1.2], [-2.45, .9]].map(p => [-p[0], p[1]]), glass: [[-1.55, 1.25], [-2.1, 1.22], [-1.6, 2.05], [-1.0, 2.05], [-1.0, 1.25]].map(p => [-p[0], p[1]]) },
  hatch: { W: 1.72, wz: 1.25, wr: .33, prof: [[-1.95, .32], [1.95, .32], [2.0, .68], [1.7, .88], [.85, .98], [.35, 1.42], [-1.65, 1.44], [-1.95, 1.02]], glass: [[.72, 1.0], [.3, 1.36], [-1.55, 1.38], [-1.78, 1.04]] },
  cabrio: { W: 1.84, wz: 1.38, wr: .36, open: true, prof: [[-2.2, .3], [2.25, .3], [2.3, .62], [1.85, .8], [.55, .9], [.5, .92], [-1.9, .92], [-2.25, .84]], glass: [[.6, .92], [.2, 1.25], [.12, 1.25], [.5, .92]] },
  minibus: { W: 1.98, wz: 1.75, wr: .38, prof: [[-2.65, .34], [2.65, .34], [2.7, .65], [2.55, 1.05], [1.95, 2.12], [-2.6, 2.15], [-2.7, .9]], glass: [[2.3, 1.12], [1.86, 2.0], [-2.5, 2.02], [-2.55, 1.25]] },
  camion: { W: 2.1, wz: 1.85, wr: .45, prof: [[-3.0, .45], [3.0, .45], [3.05, 1.0], [2.95, 1.35], [2.4, 2.3], [1.4, 2.32], [1.4, 2.75], [-3.05, 2.78], [-3.05, .9]], glass: [[2.85, 1.42], [2.38, 2.2], [1.5, 2.22], [1.5, 1.42]] },
  // v19 : six silhouettes de plus (originales)
  bulle: { W: 1.5, wz: .85, wr: .27, prof: [[-1.35, .3], [1.35, .3], [1.42, .7], [1.0, 1.0], [.3, 1.52], [-.9, 1.52], [-1.38, 1.1]], glass: [[.95, 1.02], [.3, 1.46], [-.8, 1.46], [-1.22, 1.08]] },
  wedge: { W: 2.0, wz: 1.85, wr: .45, prof: [[-2.8, .5], [2.75, .5], [2.8, .95], [2.5, 1.05], [.2, 1.95], [-2.8, 1.5]], glass: [[1.9, 1.24], [.25, 1.88], [-.7, 1.74], [-.7, 1.3]] },
  retro: { W: 1.8, wz: 1.4, wr: .38, prof: [[-2.3, .38], [2.3, .38], [2.42, .7], [2.2, .92], [1.2, 1.02], [.6, 1.45], [-.7, 1.5], [-1.6, 1.12], [-2.2, 1.02], [-2.42, .72]], glass: [[1.05, 1.04], [.55, 1.4], [-.65, 1.44], [-1.45, 1.12]] },
  mpv: { W: 1.88, wz: 1.5, wr: .37, prof: [[-2.35, .34], [2.35, .34], [2.4, .7], [2.0, .95], [1.0, 1.75], [-2.2, 1.8], [-2.38, 1.0]], glass: [[1.85, 1.0], [.95, 1.68], [-2.1, 1.72], [-2.25, 1.05]] },
  hyper: { W: 2.0, wz: 1.45, wr: .36, prof: [[-2.3, .24], [2.35, .24], [2.45, .42], [1.6, .6], [.3, .72], [-.4, 1.05], [-1.2, 1.05], [-2.2, .75], [-2.35, .6]], glass: [[.2, .76], [-.4, 1.0], [-1.1, 1.0], [-1.6, .86]] },
  jeep: { W: 1.9, wz: 1.3, wr: .46, prof: [[-2.0, .55], [2.0, .55], [2.05, 1.2], [1.1, 1.25], [.85, 1.95], [-2.0, 1.95], [-2.05, 1.2]], glass: [[1.0, 1.3], [.8, 1.88], [-1.9, 1.88], [-1.95, 1.3]] },
  limo: { W: 1.86, wz: 2.3, wr: .37, prof: [[-3.2, .32], [3.2, .32], [3.25, .72], [2.85, .92], [1.85, 1.02], [1.35, 1.42], [-1.9, 1.44], [-2.7, .98], [-3.25, .86]], glass: [[1.7, 1.04], [1.28, 1.38], [-1.85, 1.4], [-2.57, 1.0]] },
};
// vitesses en m/s (84 m/s = 300 km/h) ; dealer : concession qui le vend ; perso : véhicule signature
const VT = [
  ['p_alanovic', 'Vardar blindée', 'berline', 0, 84, 28, 'perso', 0x3b4a2f], ['p_giuseppe', 'Riviera GT', 'coupe', 0, 84, 30, 'perso', 0x9b1c1c],
  ['p_nicolas', 'Lémanique R', 'sport', 0, 84, 31, 'perso', 0x2b6fb0], ['p_pedro', 'Sierra V8', 'pickup', 0, 84, 28, 'perso', 0xd9a32a],
  ['fourgon', 'Fourgonnette', 'van', 9000, 38, 12, 'flon', 0xd7d2c4], ['break', 'Break familial', 'break', 11000, 46, 15, 'flon', 0x3a4a2a],
  ['pickup', 'Pick-up', 'pickup', 12000, 46, 16, 'flon', 0x8b1e22], ['berline', 'Berline', 'berline', 14000, 50, 17, 'flon', 0x18191b],
  ['suv', 'Tout-terrain', 'suv', 26000, 54, 18, 'prestige', 0x6d7378], ['coupe', 'Coupé', 'coupe', 32000, 66, 24, 'prestige', 0xb8862b],
  ['sport', 'Sportive', 'sport', 48000, 84, 30, 'prestige', 0xc8323c], ['limo', 'Limousine', 'limo', 70000, 55, 15, 'prestige', 0x0d0d0f],
  ['scooter', 'Scooter', 'b:scooter', 1500, 30, 17, 'moto', 0xe9e2d0], ['roadster', 'Roadster', 'b:roadster', 7000, 58, 24, 'moto', 0x1f3b5c],
  ['trail', 'Trail', 'b:trail', 9000, 50, 22, 'moto', 0xd9a32a], ['sportbike', 'Moto sportive', 'b:sportbike', 18000, 84, 34, 'moto', 0x2a8a3a],
  ['chopper', 'Chopper', 'b:chopper', 22000, 52, 18, 'moto', 0x111111],
  // V7 : compactes, cabriolet, minibus, utilitaire (noms inventés, silhouettes originales)
  ['volta', 'Volta électrique', 'hatch', 6500, 42, 19, 'flon', 0x2a8a7a], ['ruelle', 'Compacte Ruelle', 'hatch', 5500, 44, 15, 'flon', 0xb03a2a],
  ['ouchy', 'Cabriolet Ouchy', 'cabrio', 36000, 68, 23, 'prestige', 0xe9e2d0], ['minibus', 'Minibus Navette', 'minibus', 16000, 40, 11, 'flon', 0xe8e8ea],
  ['camion', 'Camion caisse', 'camion', 20000, 36, 10, 'flon', 0xd9a32a],
  // V19 : nouveaux modèles (noms inventés)
  ['bulle', 'Bulle urbaine', 'bulle', 3000, 30, 14, 'flon', 0x7ac8c0], ['familia', 'Monospace Familia', 'mpv', 15000, 44, 13, 'flon', 0x5a6a8a],
  ['alpin', 'Alpin 4x4', 'jeep', 22000, 48, 15, 'flon', 0x3a5a2a], ['classique', 'Classique 58', 'retro', 24000, 50, 14, 'prestige', 0x8ac0b0],
  ['voltpick', 'Voltage Pick-up', 'wedge', 42000, 64, 24, 'prestige', 0xb8bcc2], ['eclair', 'Hyper Éclair', 'hyper', 95000, 84, 36, 'prestige', 0xd8d020],
];
for (const [id, name, shape, price, maxV, acc, dealer, col] of VT) {
  const bike = shape.startsWith('b:'), S0 = SHAPES[shape];
  const xs = bike ? [-1, 1] : S0.prof.map(p => p[0]);
  MODELS[id] = { name, shape: bike ? null : shape, bike: bike ? shape.slice(2) : null, price, dealer, col, maxV, acc: acc * .38 + (maxV > 80 ? 2 : 0),
    len: bike ? 2.1 : Math.max(...xs) - Math.min(...xs), wid: bike ? .7 : S0.W, brake: bike ? 15 : 16, grip: bike ? 8.5 : maxV > 80 ? 8.2 : 7.2, mass: bike ? 220 : 1500 };
}
MODELS.citadine.price = 4000; MODELS.citadine.dealer = 'flon'; MODELS.valmont.price = 38000; MODELS.valmont.dealer = 'prestige'; MODELS.taxi.price = 14000;
export const PAINTS = [['Noir', 0x111214], ['Blanc nacré', 0xe9e6df], ['Rouge', 0xb01c1c], ['Bleu lac', 0x2b6fb0], ['Jaune', 0xe0b020], ['Vert anglais', 0x1f4a2e], ['Violet', 0x5a2a8a], ['Orange', 0xe0661c], ['Argent', 0x9aa0a8], ['Rose', 0xd85a8a]];
export const CARS = [];

// carrosserie : profil latéral extrudé (silhouette berline originale)
function body(len, wid, shape, prof) {
  const s = new THREE.Shape(), L = len / 2;
  const P = prof ? prof : shape === 'citadine'
    ? [[-L, .35], [-L, .9], [-L + .4, 1.0], [-L + .7, 1.5], [L - 1.4, 1.52], [L - .7, 1.0], [L, .9], [L, .35]]
    : [[-L, .35], [-L - .02, .88], [-L + .35, 1.0], [-L + 1.05, 1.42], [L - 1.75, 1.44], [L - 1.0, 1.0], [L - .1, .92], [L, .62], [L, .35]];
  s.moveTo(P[0][0], P[0][1]); for (const p of P.slice(1)) s.lineTo(p[0], p[1]);
  const g = new THREE.ExtrudeGeometry(s, { depth: wid, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -wid / 2); g.rotateY(-Math.PI / 2); // avant vers +z
  return g;
}
export function makeCar(kind = 'valmont', color = 0x0d0f12) {
  const M = MODELS[kind]; if (M.build) return M.build(kind, color); if (M.bike) return makeBike(kind, color); // v55 : modèles détaillés (supercars.js)
  const g = new THREE.Group(), chassis = new THREE.Group(); g.add(chassis);
  const paint = carPaint(color), SH = M.shape && SHAPES[M.shape];
  const bodyGeo = body(M.len, M.wid - (SH ? .14 : 0), kind, SH && SH.prof);
  const shell = new THREE.Mesh(bodyGeo, paint); shell.castShadow = true; chassis.add(shell);
  bodyGeo.userData.orig = bodyGeo.attributes.position.array.slice();
  // vitres
  if (SH) { const gs = new THREE.Shape(); SH.glass.forEach((p, i) => i ? gs.lineTo(p[0], p[1]) : gs.moveTo(p[0], p[1])); const gg = new THREE.ExtrudeGeometry(gs, { depth: M.wid - .02, bevelEnabled: false }); gg.translate(0, 0, -(M.wid - .02) / 2); gg.rotateY(-Math.PI / 2); chassis.add(new THREE.Mesh(gg, MAT.glass)); }
  else { const glass = new THREE.Mesh(new THREE.BoxGeometry(M.wid - .12, .38, M.len * .44), MAT.glass); glass.position.set(0, 1.22, -0.25); chassis.add(glass); }
  // calandre, phares, feux
  const grille = new THREE.Mesh(new THREE.BoxGeometry(M.wid * .6, .18, .05), MAT.chrome); grille.position.set(0, .62, M.len / 2 + .04); chassis.add(grille);
  const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 0 });
  const tailM = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: .3 });
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(.38, .12, .05), headM); hl.position.set(s * (M.wid / 2 - .28), .75, M.len / 2 + .03); chassis.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(.42, .12, .05), tailM); tl.position.set(s * (M.wid / 2 - .28), .82, -M.len / 2 - .03); chassis.add(tl);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(.18, .1, .12), paint); mir.position.set(s * (M.wid / 2 + .08), 1.05, M.len * .14); chassis.add(mir);
  }
  if (SH && SH.open) { const rb = new THREE.Mesh(new THREE.TorusGeometry(.42, .05, 6, 12, Math.PI), MAT.chrome); rb.position.set(0, .92, -.85); chassis.add(rb); }
  if (M.shape === 'hyper') { const wing = new THREE.Mesh(new THREE.BoxGeometry(M.wid - .1, .05, .4), MAT.darkMetal || paint); wing.position.set(0, 1.12, -M.len / 2 + .35); chassis.add(wing); for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.05, .35, .2), MAT.darkMetal || paint); st.position.set(s * .5, .92, -M.len / 2 + .35); chassis.add(st); } }
  if (M.shape === 'jeep') { const sp = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .24, 14).rotateX(Math.PI / 2), MAT.rubber); sp.position.set(0, 1.25, -M.len / 2 - .15); chassis.add(sp); const rack = new THREE.Mesh(new THREE.BoxGeometry(M.wid - .3, .06, 2.2), MAT.darkMetal || paint); rack.position.set(0, 2.05, -.4); chassis.add(rack); }
  if (M.shape === 'retro') { for (const s of [-1, 1]) { const fin = new THREE.Mesh(new THREE.BoxGeometry(.06, .25, .9), paint); fin.position.set(s * (M.wid / 2 - .12), 1.12, -M.len / 2 + .55); chassis.add(fin); } const bump = new THREE.Mesh(new THREE.BoxGeometry(M.wid, .1, .1), MAT.chrome); bump.position.set(0, .45, M.len / 2 + .06); chassis.add(bump); const bump2 = bump.clone(); bump2.position.z = -M.len / 2 - .06; chassis.add(bump2); }
  if (M.shape === 'wedge') { const bar = new THREE.Mesh(new THREE.BoxGeometry(M.wid - .1, .05, .05), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f4ff, emissiveIntensity: 1.2 })); bar.position.set(0, .98, M.len / 2 + .02); chassis.add(bar); }
  if (kind === 'taxi') { const sign = new THREE.Mesh(new THREE.BoxGeometry(.6, .18, .25), new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc040, emissiveIntensity: .8 })); sign.position.set(0, 1.62, -.3); chassis.add(sign); }
  // intérieur : sièges et volant (caméra intérieure)
  for (const s of [-1, 1]) { const seat = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), MAT.leather); seat.position.set(s * .4, .75, -.1); chassis.add(seat); }
  const wheelS = new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 6, 16), MAT.rubber); wheelS.position.set(.4, 1.05, .55); wheelS.rotation.x = -.5; chassis.add(wheelS);
  // roues
  const wr = SH ? SH.wr : .36, wg = new THREE.CylinderGeometry(wr, wr, .26, 16).rotateZ(Math.PI / 2), wheels = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const w = new THREE.Group(); w.position.set(x * (M.wid / 2 - .1), wr, z * (SH ? SH.wz : M.len / 2 - .85));
    const tyre = new THREE.Mesh(wg, MAT.rubber); tyre.castShadow = true; w.add(tyre);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .27, 10).rotateZ(Math.PI / 2), MAT.chrome); w.add(rim);
    g.add(w); wheels.push(w);
  }
  const smoke = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0, depthWrite: false })); smoke.position.set(0, 1.2, M.len / 2 - .4); chassis.add(smoke);
  return { g, chassis, shell, wheels, headM, tailM, smoke, paint, M };
}

export function spawnCar(kind, x, z, h, opts = {}) {
  const m = makeCar(kind, opts.color ?? MODELS[kind].col);
  scene.add(m.g);
  const c = Object.assign(m, { kind, x, z, h, y: groundAt(x, z), vx: 0, vz: 0, speed: 0, yawRate: 0, pitch: 0, roll: 0, susp: 0, damage: 0, lights: false, brake: false, ai: opts.ai || null, owner: opts.owner || null, id: opts.id || null });
  CARS.push(c); placeCar(c, 0); return c;
}

function dent(c, lx, lz, amount) {
  const g = c.shell.geometry, p = g.attributes.position, o = g.userData.orig;
  for (let i = 0; i < p.count; i++) {
    const dx = o[i * 3] - lx, dz = o[i * 3 + 2] - lz, d = Math.hypot(dx, dz);
    if (d < 1.2) { const k = (1 - d / 1.2) * amount; p.setXYZ(i, p.getX(i) - Math.sign(lx) * k * .3 * (Math.abs(lx) > .5 ? 1 : 0), p.getY(i) - k * .08, p.getZ(i) - Math.sign(lz) * k * .35); }
  }
  p.needsUpdate = true; g.computeVertexNormals();
}

// motos et scooters (silhouettes originales) ; le pilote reste visible dessus
function makeBike(kind, color) {
  const M = MODELS[kind], t = M.bike, g = new THREE.Group(), chassis = new THREE.Group(); g.add(chassis);
  const paint = carPaint(color), dark = MAT.darkMetal;
  const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; chassis.add(o); return o; };
  const wr = t === 'scooter' ? .25 : t === 'chopper' ? .36 : .33, wb = t === 'chopper' ? 1.75 : t === 'scooter' ? 1.25 : 1.45;
  let shell;
  if (t === 'scooter') { shell = add(new THREE.BoxGeometry(.5, .42, 1.35), paint, 0, .5, 0); add(new THREE.BoxGeometry(.16, .85, .14), paint, 0, .9, .62, -.25); }
  else {
    shell = add(new THREE.BoxGeometry(.34, .32, .62), paint, 0, .88 + (t === 'trail' ? .12 : 0), .18); // réservoir
    add(new THREE.BoxGeometry(.18, .26, 1.1), dark, 0, .62, 0, t === 'chopper' ? .12 : 0); // cadre
    add(new THREE.BoxGeometry(.3, .1, .6), MAT.leather, 0, .9 + (t === 'trail' ? .12 : 0) - (t === 'chopper' ? .12 : 0), -.35); // selle
    if (t === 'sportbike') add(new THREE.BoxGeometry(.42, .48, .55), paint, 0, .78, .55, -.5); // carénage
    add(new THREE.CylinderGeometry(.03, .03, t === 'chopper' ? 1.0 : .8, 6), MAT.chrome, 0, .95, wb / 2 - .05, t === 'chopper' ? -.6 : -.35); // fourche
    add(new THREE.CylinderGeometry(.06, .06, .5, 8), MAT.chrome, .16, .42, -.45, Math.PI / 2 - .2); // échappement
  }
  const bar = add(new THREE.CylinderGeometry(.022, .022, .72, 6), MAT.chrome, 0, t === 'chopper' ? 1.35 : 1.15, wb / 2 - .18); bar.rotation.z = Math.PI / 2;
  bodyGeoOrig(shell.geometry);
  const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 0 }), tailM = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: .3 });
  add(new THREE.SphereGeometry(.09, 8, 6), headM, 0, 1.0, wb / 2 + .02); add(new THREE.BoxGeometry(.14, .06, .04), tailM, 0, .85, -wb / 2 - .05);
  const wheels = [];
  for (const z of [wb / 2, -wb / 2]) { const w = new THREE.Group(); w.position.set(0, wr, z); const ty = new THREE.Mesh(new THREE.CylinderGeometry(wr, wr, .14, 16).rotateZ(Math.PI / 2), MAT.rubber); w.add(ty); w.add(new THREE.Mesh(new THREE.CylinderGeometry(wr * .55, wr * .55, .15, 10).rotateZ(Math.PI / 2), MAT.chrome)); g.add(w); wheels.push(w); }
  const smoke = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0, depthWrite: false })); smoke.position.set(0, .8, -.5); chassis.add(smoke);
  return { g, chassis, shell, wheels, headM, tailM, smoke, paint, M, bike: true };
}
function bodyGeoOrig(geo) { geo.userData.orig = geo.attributes.position.array.slice(); }

// pilotage : input = { thr, steer, hand }
export function driveCar(c, inp, dt) {
  const M = c.M, fx = Math.sin(c.h), fz = Math.cos(c.h), carMul = c.speedMul || 1;
  // vitesse longitudinale et latérale
  let vf = c.vx * fx + c.vz * fz, vl = c.vx * fz - c.vz * fx;
  // pente : gravité le long du véhicule
  const yF = groundAt(c.x + fx * 1.6, c.z + fz * 1.6, c.y), yB = groundAt(c.x - fx * 1.6, c.z - fz * 1.6, c.y);
  const slope = Math.atan2(yF - yB, 3.2);
  vf -= 9.81 * Math.sin(slope) * dt * 0.9;
  c.brake = false;
  if (inp.thr > 0.05) { if (vf < -0.5) { vf += M.brake * inp.thr * dt; c.brake = true; } else vf += M.acc * carMul * inp.thr * (1 - Math.max(0, vf) / (M.maxV * carMul)) * dt * (1 - c.damage / 250); }
  else if (inp.thr < -0.05) { if (vf > 0.5) { vf -= M.brake * -inp.thr * dt; c.brake = true; } else vf = Math.max(-11, vf + M.acc * .6 * inp.thr * dt); }
  else vf *= 1 - 0.25 * dt;
  vf *= 1 - 0.006 * Math.abs(vf) * dt; // traînée
  // adhérence : variable selon frein à main et chaussée mouillée
  const grip = M.grip * (inp.hand ? 0.18 : 1) * (1 - WORLD.wet.value * 0.35);
  vl *= Math.max(0, 1 - grip * dt);
  if (inp.hand) { vf *= 1 - 1.2 * dt; c.brake = true; }
  // direction : rayon dépendant de la vitesse
  const sp = Math.abs(vf), steerMax = lerp(0.9, 0.28, clamp(sp / 45, 0, 1));
  const yawT = inp.steer * steerMax * Math.sign(vf || 1) * clamp(sp / 3, 0, 1) * (sp > 1 ? Math.min(1, 12 / (sp + 6)) * 2.2 : 0);
  c.yawRate = lerp(c.yawRate, yawT * (inp.hand ? 1.6 : 1), Math.min(1, dt * 6));
  c.h -= c.yawRate * dt;
  const nfx = Math.sin(c.h), nfz = Math.cos(c.h);
  c.vx = nfx * vf + nfz * vl; c.vz = nfz * vf - nfx * vl;
  c.speed = vf; c.slide = Math.abs(vl);
  // déplacement en sous-pas (pas de traversée de murs à grande vitesse)
  const n = Math.max(1, Math.ceil(Math.hypot(c.vx, c.vz) * dt / 1.0));
  for (let i = 0; i < n; i++) {
    const p = { x: c.x + c.vx * dt / n, z: c.z + c.vz * dt / n };
    if (resolve(p, c.bike ? (M.wid > 1 ? 1.0 : .6) : 1.6, c.y + 0.8)) {
      const imp = Math.hypot(c.vx, c.vz);
      if (imp > 6 && !p.edgeXZ) { c.damage = Math.min(100, c.damage + imp * 0.6); dent(c, (Math.random() - .5) * M.wid, Math.sign(vf || 1) * M.len / 2 * .9, Math.min(1, imp / 30)); c.onCrash && c.onCrash(imp); }
      if(p.edgeXZ){if(p.edgeXZ.x)c.vx=0;if(p.edgeXZ.z)c.vz=0;c.speed=c.vx*nfx+c.vz*nfz;}else{c.vx*=-.25;c.vz*=-.25;}
    }
    for (const o of CARS) { if (o === c || (o.ghost && o.ai) || (c.ghost && c.ai)) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d < 3.4 && d > .01) { p.x += dx / d * (3.4 - d) * .5; p.z += dz / d * (3.4 - d) * .5; const imp = Math.hypot(c.vx - o.vx, c.vz - o.vz); if (imp > 7) { c.damage = Math.min(100, c.damage + imp * .4); dent(c, 0, Math.sign(vf || 1) * M.len / 2 * .9, Math.min(1, imp / 30)); } c.vx *= .6; c.vz *= .6; o.vx += c.vx * .3; o.vz += c.vz * .3; } }
    c.x = p.x; c.z = p.z;
  }
  // suspensions : tangage à l'accélération / freinage, roulis en virage
  const acc = (vf - (c._pv ?? vf)) / Math.max(dt, 1e-3); c._pv = vf;
  c.pitch = lerp(c.pitch, clamp(-acc * 0.006, -.07, .07), Math.min(1, dt * 5));
  c.roll = c.bike && !M.noLean ? lerp(c.roll, clamp(-c.yawRate * sp * 0.045, -.6, .6), Math.min(1, dt * 6)) : lerp(c.roll, clamp(c.yawRate * sp * 0.006, -.08, .08), Math.min(1, dt * 5));
  placeCar(c, dt, slope);
}
export function placeCar(c, dt, slope) {
  const y = groundAt(c.x, c.z, c.y);
  c.y = dt ? lerp(c.y, y, Math.min(1, dt * 14)) : y;
  if (slope === undefined) { const fx = Math.sin(c.h), fz = Math.cos(c.h); slope = Math.atan2(groundAt(c.x + fx * 1.6, c.z + fz * 1.6, c.y) - groundAt(c.x - fx * 1.6, c.z - fz * 1.6, c.y), 3.2); }
  c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.h, 0); c.g.rotateX(-slope);
  c.chassis.rotation.set(c.pitch || 0, 0, c.roll || 0);
  const spin = (c.speed || 0) * (dt || 0) / .36;
  c.wheels.forEach((w, i) => {
    if (w.userData.atWheel) w.children[0].rotation.x += (c.speed || 0) * (dt || 0) / Math.max(.08,w.position.y);
    else { w.children[0].rotation.x += spin; if (w.children[1]) w.children[1].rotation.x += spin; }
    if (i < (c.bike ? 1 : 2)) w.rotation.y = clamp(-(c.yawRate || 0) * .6, -.5, .5);
  });
  c.tailM.emissiveIntensity = c.brake ? 2.5 : (c.lights ? .8 : .2);
  c.headM.emissiveIntensity = c.lights ? 3 : 0;
  c.smoke.material.opacity = c.damage > 65 ? .35 + Math.sin(performance.now() * .01) * .1 : 0;
  c.smoke.scale.setScalar(1 + (c.damage - 65) / 30);
}

// son moteur (WebAudio : deux oscillateurs filtrés, régime selon la vitesse)
let ac, osc1, osc2, gain, filt;
export function engineAudio(on, speed, thr) {
  try {
    if (!ac) {
      if (!on) return;
      ac = new (window.AudioContext || window.webkitAudioContext)();
      osc1 = ac.createOscillator(); osc2 = ac.createOscillator(); osc1.type = 'sawtooth'; osc2.type = 'square';
      filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 500;
      gain = ac.createGain(); gain.gain.value = 0;
      osc1.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(ac.destination); osc1.start(); osc2.start();
    }
    const gear = Math.min(5, Math.floor(Math.abs(speed) / 11)), rpm = 800 + (Math.abs(speed) - gear * 11) / 11 * 4200 + thr * 600;
    const f = rpm / 60 * 2;
    osc1.frequency.setTargetAtTime(f, ac.currentTime, .05); osc2.frequency.setTargetAtTime(f * .5, ac.currentTime, .05);
    filt.frequency.setTargetAtTime(300 + rpm * .25, ac.currentTime, .05);
    gain.gain.setTargetAtTime(on ? .05 + thr * .04 : 0, ac.currentTime, .1);
  } catch (e) {}
}
export function audioCtx() { return ac; }

// phares du véhicule du joueur : un seul projecteur partagé (coût maîtrisé)
let beam;
export function attachHeadlight(c) {
  if (!beam) { beam = new THREE.SpotLight(0xfff2dc, 0, 70, .55, .5, 1.2); beam.castShadow = false; scene.add(beam, beam.target); }
  beam.userData.car = c;
}
export function updateHeadlight(c) {
  if (!beam) return;
  if (!c || !c.lights) { beam.intensity = 0; return; }
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  beam.position.set(c.x + fx * 2.4, c.y + .8, c.z + fz * 2.4);
  beam.target.position.set(c.x + fx * 20, c.y - .5, c.z + fz * 20);
  beam.intensity = 60;
}
