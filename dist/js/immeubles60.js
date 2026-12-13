// v60 : immeubles 3D envoyés par Toledo (12 déc.), posés sur les terrains vides de Lausanne.
//  res    : « Residential Buildings Set » de 3DHaupt (barres de 18 à 47 m, années 1960-1970)
//  b2     : immeuble de brique à rez en pierre (« building2 »)
//  bauhaus: immeuble blanc à balcons (« Bauhaus »)
//  cyber  : petit immeuble néon, une seule fois, au Flon (quartier de la nuit)
// Fichiers : assets/immeubles60/NOM.glb.b64.txt (l'artefact refuse les .glb), textures 512 px, quantifiés.
// Les terrains sont choisis au démarrage : libres de bâtiments, de routes, de parcs, d'entrées d'intérieurs et
// de personnages, peu pentus, avec une rue à moins de 22 m vers laquelle la façade est tournée.
// Les collisions (addFoot) sont posées tout de suite ; le modèle se charge à l'approche.
import { THREE, scene, QKEY, hash } from './core.js';
import { WORLD } from './materials.js';
import { W, terrainH, solidAt, addFoot } from './world.js';
import { parkAt } from './parcs.js';
import { zoneMaker } from './batiments60.js';
import { CITY_STREET } from './lausanne-streets.js';

// dimensions en mètres (X = largeur de façade, Z = profondeur), d'après les GLB convertis
const TYPES = {
  res1: { file: 'res', node: 'Residential_Buildings_001', w: 12.6, d: 23.1, h: 18.4 },
  res2: { file: 'res', node: 'Residential_Buildings_002', w: 12.6, d: 23.1, h: 22 },
  res3: { file: 'res', node: 'Residential_Buildings_003', w: 12.6, d: 23.1, h: 29.2 },
  res4: { file: 'res', node: 'Residential_Buildings_004', w: 12.6, d: 23.1, h: 36.4 },
  res5: { file: 'res', node: 'Residential_Buildings_005', w: 12.6, d: 23.1, h: 40 },
  res6: { file: 'res', node: 'Residential_Buildings_006', w: 12.6, d: 23.1, h: 47.2 },
  b2: { file: 'b2', node: 'b2', w: 16.9, d: 7.9, h: 11.9 },
  bauhaus: { file: 'bauhaus', node: 'bauhaus', w: 20.3, d: 10.5, h: 14 },
  cyber: { file: 'cyber', node: 'cyber', w: 19.7, d: 15.4, h: 10.6 },
};
const PICK = {
  [CITY_STREET.residential]: ['res1', 'res2', 'res3', 'bauhaus', 'res2', 'b2', 'res4', 'bauhaus', 'res1', 'res5', 'b2', 'res6'],
  [CITY_STREET.avenue]: ['b2', 'bauhaus', 'res1', 'b2', 'res2', 'bauhaus'],
  [CITY_STREET.plain]: ['res2', 'bauhaus', 'res3', 'b2', 'res1'],
  // vieille ville : seulement les petits gabarits (jamais à la Cité)
  [CITY_STREET.oldTown]: ['b2', 'bauhaus', 'b2', 'res1'],
};
export const IMM60 = { list: [], loaded: {}, stats: {} };
if (typeof window !== 'undefined') window.__IMM60 = IMM60;

function roadIndex() {
  const C = 4, S = new Map();
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 2));
    for (let k = 0; k <= n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, key = Math.floor(x / C) * 7919 + Math.floor(z / C);
      let a = S.get(key); if (!a) S.set(key, a = []); a.push([x, z, r.w / 2, Math.atan2(bx - ax, bz - az), r]);
    }
  }
  // distance au bord de chaussée la plus proche dans un rayon R (et direction de la rue)
  return (x, z, R) => {
    let best = null, bd = 1e9; const c0 = Math.floor((x - R) / C), c1 = Math.floor((x + R) / C), d0 = Math.floor((z - R) / C), d1 = Math.floor((z + R) / C);
    for (let i = c0; i <= c1; i++) for (let j = d0; j <= d1; j++) { const a = S.get(i * 7919 + j); if (a) for (const e of a) { const d = Math.hypot(e[0] - x, e[1] - z) - e[2]; if (d < bd) { bd = d; best = e; } } }
    return best ? { d: bd, x: best[0], z: best[1], ang: best[3], r: best[4] } : null;
  };
}

export function planImmeubles60(API) {
  if (!W.roads || !W.play) return [];
  const t0 = performance.now();
  const max = QKEY === 'low' ? 10 : QKEY === 'medium' ? 18 : 26;
  const road = roadIndex(), zoneAt = zoneMaker(W.roads);
  const lakeY = 372 - (W.meta?.H0 ?? 0);
  // points à garder libres : entrées d'intérieurs, lieux, donneurs de quêtes, PNJ fixes
  const keep = [];
  try { for (const o of (window.__LZI?.list || [])) keep.push([o.x, o.z, 24]); } catch (e) {}
  try { for (const k in (API?.places || {})) { const p = API.places[k]; if (p && isFinite(p.x)) keep.push([p.x, p.z, 22]); } } catch (e) {}
  try { for (const n of (window.ANNEXES_DBG?.NPCS || [])) keep.push([n.x, n.z, 14]); } catch (e) {}
  // places, esplanades, parvis et jardins nommés restent ouverts (Riponne, Saint-François, Europe…)
  for (const r of W.roads) if (/^(Place|Esplanade|Parvis|Promenade|Square|Jardin|Parc)\b/i.test(r.n || '')) for (const [px, pz] of r.p) keep.push([px, pz, 32]);
  const kept = (x, z, r) => keep.some(([a, b, R]) => Math.hypot(a - x, b - z) < R + r);
  const out = [], P = Math.min((W.ring || W.play) - 25, W.play + 130), step = 9;
  let cyber = 0; const count = {}, CAP = { b2: 5, bauhaus: 5, cyber: 1, res6: 1, res5: 2 };
  const cands = [], rej = { zone: 0, road: 0, keep: 0, lake: 0, slope: 0, park: 0, solid: 0, onroad: 0 };
  for (let x = -P; x <= P; x += step) for (let z = -P; z <= P; z += step) cands.push([x + (hash(x * .37 + z) - .5) * 4, z + (hash(z * .53 - x) - .5) * 4]);
  // d'abord le centre, comme les autres quotas de détails
  cands.sort((a, b) => (a[0] * a[0] + a[1] * a[1]) - (b[0] * b[0] + b[1] * b[1]));
  for (const [x, z] of cands) {
    if (out.length >= max) break;
    const zn = zoneAt(x, z);
    let types;
    if (zn === CITY_STREET.flon) { if (cyber) continue; types = ['cyber']; }
    else { const L = PICK[zn]; if (!L) { rej.zone++; continue; } const i0 = (hash(x * 1.7 + z * 3.1) * L.length) | 0; types = [...new Set(L.slice(i0).concat(L.slice(0, i0)))].filter(t => (count[t] || 0) < (CAP[t] ?? 99)); }
    const rd = road(x, z, 34); if (!rd || rd.d < 3 || rd.d > 30) { rej.road++; continue; }
    if (rd.r && rd.r.bridge) continue;
    // façade (axe +Z local du modèle après rotation) tournée vers la rue
    const ry = Math.atan2(rd.x - x, rd.z - z), cs = Math.cos(ry), sn = Math.sin(ry);
    let type = null, T = null, lo = 1e9;
    for (const t of types) {
      const TT = TYPES[t], hw = TT.w / 2 + 2, hd = TT.d / 2 + 2;
      if (kept(x, z, Math.max(hw, hd))) { rej.keep++; continue; }
      let ok = true, l = 1e9, hi = -1e9;
      for (let u = -hw; u <= hw && ok; u += 3) for (let v = -hd; v <= hd && ok; v += 3) {
        const px = x + u * cs + v * sn, pz = z - u * sn + v * cs, g = terrainH(px, pz);
        l = Math.min(l, g); hi = Math.max(hi, g);
        if (g < lakeY + 2) { ok = false; rej.lake++; } else if (hi - l > 2.6) { ok = false; rej.slope++; } else if (parkAt(px, pz)) { ok = false; rej.park++; }
        else if (solidAt(px, pz, g + 1.2) || solidAt(px, pz, g + 6)) { ok = false; rej.solid++; }
        else { const q = road(px, pz, 6); if (q && q.d < 1.2) { ok = false; rej.onroad++; } }
      }
      if (ok) { type = t; T = TT; lo = l; break; }
    }
    if (!type) continue;
    const y = lo - .25; // le pied s'enfonce un peu côté amont
    const corners = [[-T.w / 2, -T.d / 2], [T.w / 2, -T.d / 2], [T.w / 2, T.d / 2], [-T.w / 2, T.d / 2]].map(([u, v]) => [x + u * cs + v * sn, z - u * sn + v * cs]);
    addFoot([{ p: corners, y, top: y + T.h, imm60: type }]);
    out.push({ type, x, z, y, ry, zn });
    if (type === 'cyber') cyber++;
    count[type] = (count[type] || 0) + 1;
  }
  IMM60.list = out;
  IMM60.stats = { rej, cands: cands.length, placed: out.length, ms: Math.round(performance.now() - t0), types: out.reduce((a, o) => (a[o.type] = (a[o.type] || 0) + 1, a), {}) };
  return out;
}

// fenêtres dessinées sur les murs nus (les modèles n'ont souvent qu'un enduit) : grille de 2,7 m × 3,1 m,
// vitres claires le jour et allumées au hasard la nuit, rez-de-chaussée épargné.
// Hauteur locale : les GLB quantifiés ont leur origine au centre de la boîte, demi-hauteur = échelle Y du nœud.
function windows60(m) {
  if (m.userData.win60) return; m.userData.win60 = 1;
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = WORLD.night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW60;varying vec3 vN60;varying float vLY60;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW60=(modelMatrix*vec4(transformed,1.)).xyz;vN60=normalize(mat3(modelMatrix)*objectNormal);vLY60=vW60.y-(modelMatrix[3].y-length(modelMatrix[1].xyz));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;varying vec3 vW60;varying vec3 vN60;varying float vLY60;float h60(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float w60=0., lit60=0.;
        if(abs(vN60.y)<.3){
          vec2 t=normalize(vec2(-vN60.z,vN60.x)); float u=dot(vW60.xz,t);
          vec2 cl=vec2(u/2.7,vLY60/3.1), c=fract(cl), id=floor(cl);
          w60=step(abs(c.x-.5),.24)*step(abs(c.y-.55),.27)*step(3.,vLY60);
          float fr=w60*(1.-step(abs(c.x-.5),.21)*step(abs(c.y-.55),.24));
          vec3 gl=mix(vec3(.16,.2,.25),vec3(.5,.6,.72),.25+.5*c.y)*(1.-uNight*.8);
          lit60=w60*(1.-fr)*step(.55,h60(id+floor(vW60.xz*.05)));
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(gl,vec3(.92,.9,.86),fr),w60*(1.-step(.3,1.-max(abs(c.x-.5),0.))*0.));
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(1.,.75,.45)*lit60*uNight*.9;');
  };
  m.customProgramCacheKey = () => 'win60';
}
let loaderP = null;
const files = {};
function loadFile(name) {
  return files[name] ??= (async () => {
    const { GLTFLoader } = await (loaderP ??= import('three/addons/loaders/GLTFLoader.js'));
    const res = await fetch('assets/immeubles60/' + name + '.glb.b64.txt'); if (!res.ok) throw new Error(name + ' HTTP ' + res.status);
    const raw = atob((await res.text()).trim()), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const g = await new GLTFLoader().parseAsync(b.buffer, 'assets/immeubles60/');
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const m = o.material; if (m && m.transparent && m.opacity > .95) m.transparent = false; if (m && /^(res_wall|bh_white)/.test(m.name)) windows60(m); } });
    return g.scene;
  })().catch(e => { console.warn('immeubles60', name, e); delete files[name]; throw e; });
}
const LOAD_R = 420;
export function initImmeubles60(API) {
  planImmeubles60(API);
  const pending = new Set(IMM60.list);
  IMM60.tick = (px, pz) => {
    for (const o of pending) {
      if (Math.hypot(o.x - px, o.z - pz) > LOAD_R) continue;
      pending.delete(o);
      const T = TYPES[o.type];
      loadFile(T.file).then(root => {
        const src = root.getObjectByName(T.node) || root; const m = src.clone(true);
        m.position.set(o.x, o.y, o.z); m.rotation.set(0, o.ry, 0); m.updateMatrixWorld(true);
        // le bas exact du modèle à y (les exports gardent parfois un socle sous zéro)
        const b = new THREE.Box3().setFromObject(m); m.position.y += o.y - b.min.y; m.matrixAutoUpdate = false; m.updateMatrix();
        scene.add(m); o.mesh = m; IMM60.loaded[o.type] = (IMM60.loaded[o.type] || 0) + 1;
      }).catch(() => {});
    }
  };
  return IMM60;
}
