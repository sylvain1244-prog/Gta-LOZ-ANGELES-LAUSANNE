// v64 (13 déc.) : véhicules Grab3D (« Cozy Vehicles Kit », licence CC0, voir assets/grab3d/LICENSE-CC0-Grab3D.txt)
// pour ce que nos garages n'avaient pas : fourgon de livraison, camion, taxi, voiture de police, et les vélos
// en libre-service des places (life.js). GLB allégés (glTF-Transform : ~12 000 sommets, textures 512 px),
// servis en .glb.b64.txt (l'hébergement de l'artefact refuse les .glb). Chaque fichier n'est chargé qu'au premier
// véhicule de ce type : la voiture est créée tout de suite (physique, collisions) et son modèle apparaît dès qu'il est prêt.
// Modèles : avant vers +z, origine au sol, en mètres ; une node par roue (nom « _wheel_ »).
import { THREE } from './core.js';
import { MODELS } from './vehicle.js';

let loaderP = null;
const files = {};
function loader() { return loaderP ??= import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader()); }
export function grab3d(name) {
  return files[name] ??= (async () => {
    const res = await fetch('assets/grab3d/' + name + '.glb.b64.txt');
    if (!res.ok) throw new Error(name + ' HTTP ' + res.status);
    const raw = atob((await res.text()).trim()), b = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const g = await (await loader()).parseAsync(b.buffer, 'assets/grab3d/');
    g.scene.updateMatrixWorld(true); return g.scene;
  })().catch(e => { console.warn('grab3d', name, e); delete files[name]; throw e; });
}

// fiches de jeu (vitesses en m/s comme vehicle.js) ; npc : pas rangé dans le garage de la maison
export const G3 = {
  g3_van: { file: 'delivery-van', name: 'Fourgon de livraison', len: 5.76, wid: 2.05, maxV: 38, acc: 12, price: 9000, dealer: 'flon', col: 0xffffff, head: [.62, .85], tail: [.72, .95] },
  g3_truck: { file: 'dump-truck', name: 'Camion benne', len: 8.2, wid: 2.5, maxV: 34, acc: 9, price: 20000, dealer: 'flon', col: 0xffffff, head: null, tail: null },
  g3_taxi: { file: 'taxi', name: 'Taxi Léman', len: 4.8, wid: 1.9, maxV: 46, acc: 15, price: 14000, npc: true, col: 0xffffff, head: [.6, .66], tail: [.62, .8] },
  g3_police: { file: 'police-car', name: 'Voiture de police', len: 4.98, wid: 1.9, maxV: 58, acc: 19, price: 0, npc: true, col: 0xffffff, head: [.6, .66], tail: [.62, .8], police: true },
};
for (const [id, o] of Object.entries(G3)) {
  MODELS[id] = { name: o.name, shape: null, bike: null, price: o.price, dealer: o.dealer || null, col: o.col, maxV: o.maxV, acc: o.acc * .38,
    len: o.len, wid: o.wid, brake: 15, grip: 7.2, mass: 2200, grab3d: o.file, npc: !!o.npc, noGarage: !!o.npc, build: (_k, color) => build(id, color) };
}

function build(id, color) {
  const o = G3[id], M = MODELS[id], g = new THREE.Group(), chassis = new THREE.Group(); g.add(chassis);
  const paint = new THREE.MeshStandardMaterial({ color: color ?? 0xffffff }); // gardé pour les modules qui repeignent (sans effet sur le modèle texturé)
  const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 0 });
  const tailM = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: .3 });
  // coque technique (bosses, transparence fantôme) : invisible, le modèle texturé ne se déforme pas
  const shellGeo = new THREE.BoxGeometry(o.wid * .9, .1, o.len * .9); shellGeo.userData.orig = shellGeo.attributes.position.array.slice();
  const shell = new THREE.Mesh(shellGeo, new THREE.MeshBasicMaterial({ visible: false })); chassis.add(shell);
  const smoke = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0, depthWrite: false })); smoke.position.set(0, 1.2, o.len / 2 - .6); chassis.add(smoke);
  const inst = { g, chassis, shell, wheels: [], headM, tailM, smoke, paint, M };
  grab3d(o.file).then(src => {
    const box = new THREE.Box3();
    const root = src.children.length === 1 && !src.children[0].isMesh ? src.children[0] : src;
    for (const n0 of root.children) {
      const n = n0.clone(); // partage géométries et matériaux (une seule copie en mémoire par modèle)
      n.traverse(m => { if (m.isMesh) { m.castShadow = !/wheel/.test(n0.name); m.receiveShadow = false; } });
      if (/_wheel_/.test(n0.name)) { // roue : pivot (braquage) + roulement, comme les modèles Auto-Toledo
        const pivot = new THREE.Group(), roll = new THREE.Group(); pivot.position.copy(n.position); n.position.set(0, 0, 0);
        roll.add(n); pivot.add(roll); pivot.userData.atWheel = true; g.add(pivot); inst.wheels.push(pivot);
      } else { n.updateMatrixWorld(true); box.expandByObject(n); chassis.add(n); } // boîte mesurée avant l'ajout : repère du véhicule
    }
    // feux (petites pastilles lumineuses aux coins, pour les phares, les feux stop et la nuit)
    const lamp = (mat, z, y, x) => { const l = new THREE.Mesh(new THREE.BoxGeometry(.26, .1, .03), mat); l.position.set(x, y, z); chassis.add(l); };
    if (o.head) for (const s of [-1, 1]) lamp(headM, box.max.z + .005, o.head[1], s * o.wid * o.head[0] / 2 * 1.2);
    if (o.tail) for (const s of [-1, 1]) lamp(tailM, box.min.z - .005, o.tail[1], s * o.wid * o.tail[0] / 2 * 1.2);
    inst.loaded = true; g.dispatchEvent?.({ type: 'grab3d-ready' });
  }).catch(() => {});
  return inst;
}
if (typeof window !== 'undefined') window.__G3 = { G3, grab3d, files };
