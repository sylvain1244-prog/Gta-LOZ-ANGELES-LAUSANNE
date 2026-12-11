// Détails de toits, posés sur les vrais toits swissBUILDINGS3D :
// toits en pente (tuiles, ardoise) → cheminées en molasse avec chapeau ; toits plats → blocs techniques,
// cages d'escalier, lanterneaux vitrés, antennes. Tout est instancié (quelques appels de rendu).
import { THREE, scene, QKEY, hash } from './core.js';
import { MAT } from './materials.js';

const N = 12; // valeurs par triangle : bid, a(3), b(3), c(3), pente, hash
export function buildRoofDetails(T) {
  const n = T.length / N; if (!n) return null;
  const low = QKEY === 'low', cap = low ? .35 : QKEY === 'medium' ? .7 : 1;
  // regroupe par bâtiment : aire de toit en pente / plat et triangles
  const B = new Map();
  for (let i = 0; i < n; i++) {
    const o = i * N, id = T[o], ax = T[o + 1], ay = T[o + 2], az = T[o + 3], bx = T[o + 4], by = T[o + 5], bz = T[o + 6], cx = T[o + 7], cy = T[o + 8], cz = T[o + 9];
    const area = Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2; if (area < .5) continue;
    let e = B.get(id); if (!e) B.set(id, e = { pitch: [], flat: [], pa: 0, fa: 0, top: -1e9, h: T[o + 11] });
    (T[o + 10] ? e.pitch : e.flat).push(o, area); if (T[o + 10]) e.pa += area; else e.fa += area;
    e.top = Math.max(e.top, ay, by, cy);
  }
  const pick = (list, r) => { let s = 0; for (let k = 1; k < list.length; k += 2) s += list[k]; let t = r * s; for (let k = 0; k < list.length; k += 2) { t -= list[k + 1]; if (t <= 0) return list[k]; } return list[list.length - 2]; };
  const point = (o, r1, r2) => { let u = r1, v = r2; if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v; return [T[o + 1] * w + T[o + 4] * u + T[o + 7] * v, T[o + 2] * w + T[o + 5] * u + T[o + 8] * v, T[o + 3] * w + T[o + 6] * u + T[o + 9] * v]; };
  const chim = [], hv = [], stair = [], sky = [], ant = [];
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [id, e] of B) {
    seed = (id * 7919 + 13) % 2147483646 + 1;
    if (e.pa > 25) {
      const k = Math.min(6, Math.round(e.pa / 45 * cap + rnd() * .6));
      for (let j = 0; j < k; j++) {
        // près du faîte local : on garde le point le plus haut de quelques essais sur le même pan
        const o = pick(e.pitch, rnd()); let p = point(o, rnd(), rnd());
        for (let r = 0; r < 4; r++) { const q = point(o, rnd(), rnd()); if (q[1] > p[1]) p = q; }
        const ridge = Math.max(T[o + 2], T[o + 5], T[o + 8]);
        chim.push({ x: p[0], y: p[1], z: p[2], a: rnd() * Math.PI, s: .8 + rnd() * .4, t: Math.min(ridge, p[1] + 1.5) });
      }
    }
    if (e.fa > 40) {
      const k = Math.min(4, Math.round(e.fa / 160 * cap + rnd() * .7));
      for (let j = 0; j < k; j++) { const p = point(pick(e.flat, rnd()), rnd(), rnd()); hv.push({ x: p[0], y: p[1], z: p[2], a: rnd() * Math.PI, sx: 1.2 + rnd() * 1.6, sy: .9 + rnd() * .7, sz: 1 + rnd() * 1.4 }); }
      if (e.fa > 180 && rnd() < .7) { const p = point(pick(e.flat, rnd()), rnd(), rnd()); stair.push({ x: p[0], y: p[1], z: p[2], a: rnd() * Math.PI }); }
      if (!low && rnd() < .6) for (let j = 0; j < Math.min(3, e.fa / 120); j++) { const p = point(pick(e.flat, rnd()), rnd(), rnd()); sky.push({ x: p[0], y: p[1], z: p[2], a: rnd() * Math.PI }); }
      if (rnd() < .35) { const p = point(pick(e.flat, rnd()), rnd(), rnd()); ant.push({ x: p[0], y: p[1], z: p[2], a: rnd() * Math.PI, s: .8 + rnd() * .8 }); }
    }
  }
  const g = new THREE.Group(), o3 = new THREE.Object3D();
  const inst = (geo, mat, list, f, shadow = !low) => {
    if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => { f(o3, p); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); });
    m.castShadow = shadow; m.receiveShadow = true; g.add(m); return m;
  };
  // cheminée : souche en molasse qui part 0,9 m sous le toit (pas de jour sur la pente), chapeau en ardoise
  const stack = new THREE.BoxGeometry(.62, 1, .5).translate(0, .5, 0), capG = new THREE.BoxGeometry(.78, .1, .66).translate(0, 0, 0);
  // matériau propre (le matériau des façades attend des attributs de sommets que les boîtes n'ont pas)
  const molasse = new THREE.MeshStandardMaterial({ color: 0xa8987a, roughness: .92, map: MAT.molasse && MAT.molasse.map || null, normalMap: MAT.molasse && MAT.molasse.normalMap || null });
  inst(stack, molasse, chim, (o, p) => { const h = Math.min(2.4, Math.max(1, p.t - p.y + 1)) * p.s; o.position.set(p.x, p.y - .9, p.z); o.rotation.set(0, p.a, 0); o.scale.set(p.s, h + .9, p.s); });
  inst(capG, MAT.darkMetal || new THREE.MeshStandardMaterial({ color: 0x333 }), chim, (o, p) => { const h = Math.min(2.4, Math.max(1, p.t - p.y + 1)) * p.s; o.position.set(p.x, p.y + h + .05, p.z); o.rotation.set(0, p.a, 0); o.scale.set(p.s, 1, p.s); });
  // pots de cheminée
  inst(new THREE.CylinderGeometry(.09, .1, .35, 6).translate(0, .17, 0), new THREE.MeshStandardMaterial({ color: 0x8a4a32, roughness: .8 }), chim, (o, p) => { const h = Math.min(2.4, Math.max(1, p.t - p.y + 1)) * p.s; o.position.set(p.x, p.y + h + .1, p.z); o.rotation.set(0, p.a, 0); o.scale.set(1, 1, 1); }, false);
  // toits plats : blocs techniques (ventilation), cages d'escalier, lanterneaux, antennes
  const metal = new THREE.MeshStandardMaterial({ color: 0xa4a9ad, roughness: .45, metalness: .6 });
  inst(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), metal, hv, (o, p) => { o.position.set(p.x, p.y - .05, p.z); o.rotation.set(0, p.a, 0); o.scale.set(p.sx, p.sy, p.sz); });
  inst(new THREE.CylinderGeometry(.35, .35, .25, 12).translate(0, .12, 0), MAT.darkMetal || metal, hv, (o, p) => { o.position.set(p.x, p.y + p.sy - .05, p.z); o.rotation.set(0, p.a, 0); o.scale.set(1, 1, 1); }, false);
  inst(new THREE.BoxGeometry(2.6, 2.5, 3.2).translate(0, 1.25, 0), new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: .9 }), stair, (o, p) => { o.position.set(p.x, p.y - .1, p.z); o.rotation.set(0, p.a, 0); o.scale.set(1, 1, 1); });
  inst(new THREE.BoxGeometry(1.6, .35, 2.4).translate(0, .17, 0), new THREE.MeshStandardMaterial({ color: 0x6f8494, roughness: .15, metalness: .4 }), sky, (o, p) => { o.position.set(p.x, p.y - .05, p.z); o.rotation.set(0, p.a, 0); o.scale.set(1, 1, 1); }, false);
  inst(new THREE.CylinderGeometry(.03, .04, 3.2, 5).translate(0, 1.6, 0), MAT.darkMetal || metal, ant, (o, p) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.a, 0); o.scale.set(1, p.s, 1); }, false);
  inst(new THREE.BoxGeometry(1.1, .03, .03).translate(0, 2.6, 0), MAT.darkMetal || metal, ant, (o, p) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.a, 0); o.scale.set(1, p.s, 1); }, false);
  scene.add(g);
  return { chimneys: chim.length, hvac: hv.length, stairs: stair.length, skylights: sky.length, antennas: ant.length, group: g };
}
