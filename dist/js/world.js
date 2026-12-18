import {ROAD_LIFT,bridgeProfile,makeRoadSystem} from './world/roadsAndBridges.js';
import {levelPocketGround,COURT_ANCHORS} from './clean-district.js';
import {limitMapEdge} from './map-edge.js';
import {streetGrade} from './street-grade.js';
import {standTrees45,plantWalks45} from './leman-realism45.js';
import {buildHaltes43} from './lausanne-haltes43.js';
import {inFlon42,reshapeFlon42,flonTerrainSurface42,flonTerrainMaterial42,clipFlonRoad42} from './flon-finish42.js';
import {buildLausannePlaces} from './lausanne-places39.js';
import {lausanneStreetProfile} from './lausanne-streets.js';
import {BAT60,zoneMaker,shader60,molasseShare,TILE60,buildBalconies60,buildDormers60} from './batiments60.js';
import {buildPocketUrbanism} from './pocket-urbanism.js';
import {cityPavedStreet,planVeveyBays,drawVeveyBays} from './vevey-paves.js';
import { planRoadSignals, renderRoadSignals } from './road-signals.js';
import {segmentKeys,curbY} from './road-audit.js';
import {installCiteWalk,detailCiteWalk} from './cite-walk.js';
import {buildStairFinishes} from './street-finish.js';
import {gardenAt,gardenReserve,buildWalkGardens} from './urban-walk.js';
import {smoothUrbanTerrain} from './terrain-lisse.js';
import {gradeRoads,bumpAudit,bridgeGeometry} from './routes-planes.js';
import {planRoadKit,buildRoadKit} from './routes-kit.js';
import {planParks,parkAt,buildParks} from './parcs.js';
// WorldEngine : TerrainEngine, BuildingGenerator, RoadEngine, ponts, collisions (partition spatiale), lac et Alpes
import { THREE, scene, Q, hash, srand, clamp, lerp } from './core.js';
import { MAT, WORLD, refl } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildFacadeDetails, FAC } from './facades.js';
import { MASONRY_GLSL, roofFrame } from './architecture-finish.js';
import { buildRoofDetails } from './roofs.js';

// binaires servis en base64 (.b64.txt), décodés ici
export function b64buf(t) { const s = atob(t.trim()); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
export const W = { meta: null, H: null, n: 0, grid: 2, ring: 400, play: 250, roads: [], foot: [], bridges: [], carGraph: null, walkGraph: null };

// ---------------------------------------------------------------- chargement des données géographiques
export async function loadGeo(progress) {
  const get = async (p, kind) => { const r = await fetch(kind === 'bin' ? p + '.b64.txt' : p); if (!r.ok) throw new Error(p + ' ' + r.status); return kind === 'bin' ? b64buf(await r.text()) : r.json(); };
  // Ces cinq fichiers sont indépendants : aucun aller-retour réseau en série.
  let loaded=0;
  const fetchPart=(path,kind,weight)=>get(path,kind).then(data=>{
    loaded+=weight; progress(Math.min(.8,loaded)); return data;
  });
  const [meta,tb,bld,foot,roads]=await Promise.all([
    fetchPart('data/meta.json',null,.1),fetchPart('data/terrain.bin','bin',.2),
    fetchPart('data/buildings.bin','bin',.3),fetchPart('data/footprints.json',null,.1),
    fetchPart('data/roads.json',null,.1)
  ]);
  W.meta=meta;
  const hd = new DataView(tb);
  W.grid = hd.getFloat32(12, true); W.n = hd.getInt32(16, true);
  W.H = new Float32Array(W.n * W.n);
  const raw = new Int16Array(tb, 24, W.n * W.n);
  for (let i = 0; i < raw.length; i++) W.H[i] = raw[i] / 100;
  W.ring = (W.n - 1) * W.grid / 2; W.play = W.meta.play;
  W.bld=bld; W.foot=foot; W.roads=roads; progress(.8);
}

// ---------------------------------------------------------------- relief
export function terrainH(x, z) {
  const g = W.grid, n = W.n;
  const fx = clamp((x + W.ring) / g, 0, n - 1.001), fz = clamp((z + W.ring) / g, 0, n - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, H = W.H;
  const a = H[j * n + i], b = H[j * n + i + 1], c = H[(j + 1) * n + i], d = H[(j + 1) * n + i + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
// sol réel sous un point, en tenant compte des tabliers de ponts (py = hauteur précédente)
export function groundAt(x, z, py) {
  const I = W.inside; // V10 : intérieur visité (salle sous la porte)
  if (I && py !== undefined && py < I.y + 8 && Math.abs(x - I.x) < I.hw + 1 && Math.abs(z - I.z) < I.hd + 1) return I.y;
  let h = terrainH(x,z);
  if((py===undefined||py<270)&&W.roadSurface){
    const r=W.roadSurface.getRoadHeightAt(x,z,py);
    if(r!=null&&(py===undefined||py>=r-1.65))h=Math.max(h,r);
  }
  if (py === undefined || Math.abs(py - h)<4) h=Math.max(h,W.stairs?.at(x,z)??h);
  for (const b of W.bridges) {
    const d = b.deckAt(x, z);
    if (d !== null && (py === undefined || py > d - 2.5)) h = Math.max(h, d+(b.clean?ROAD_LIFT:0));
  }
  // sols flottants (Monde Parallèle) : chaque fonction renvoie la hauteur du sol sous (x, z) ou null
  if (W.floats && py !== undefined && py > 100) for (const f of W.floats) { const d = f(x, z); if (d !== null && py > d - 2.5) h = Math.max(h, d); }
  return h;
}

// anneau posé sur le sol (suit la pente) : géométrie locale centrée sur (x, y, z)
export function groundRing(r0, r1, x, y, z, seg = 40, lift = .15) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    for (const r of [r0, r1]) { const px = x + c * r, pz = z + s * r; pos.push(c * r, groundAt(px, pz, y + 2.5) - y + lift, s * r); }
    if (i) { const o = (i - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function buildTerrain() {
  const finish=flonTerrainSurface42(THREE,W,W.stairs);
  const n = W.n, step = Q().pr < 1 ? 2 : 1, m = Math.floor((n - 1) / step);
  const g = new THREE.PlaneGeometry(W.ring * 2, W.ring * 2, m, m); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainH(x, z)); uv.setXY(i, x, z);
  }
  g.computeVertexNormals();
  // pentes fortes et talus en herbe, le reste pavé
  // v28 : en ville, les talus deviennent des jardins en terrasses (murs de molasse, haies, fleurs) au lieu de pentes d'herbe
  const idx = g.index.array, nrm = g.attributes.normal, paved = [], green = [], terr = [];
  W.talus = [];
  // v40 : distance aux rues (cases de 2 m) : places et abords des rues restent pavés, plus de taches d'herbe au milieu des places
  const near = new Map(), NC = 2, nk = (x, z) => Math.floor(x / NC) * 100003 + Math.floor(z / NC);
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / NC)), R = r.w / 2 + 9;
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; if (Math.abs(x) > W.play + 60 || Math.abs(z) > W.play + 60) continue;
      for (let dx = -R; dx <= R; dx += NC) for (let dz = -R; dz <= R; dz += NC) { const d = Math.hypot(dx, dz) - r.w / 2; if (d > 9) continue; const key = nk(x + dx, z + dz), o = near.get(key); if (o === undefined || d < o) near.set(key, d); } }
  }
  for (let t = 0; t < idx.length; t += 3) {
    const ny = (nrm.getY(idx[t]) + nrm.getY(idx[t + 1]) + nrm.getY(idx[t + 2])) / 3;
    const x = pos.getX(idx[t]), z = pos.getZ(idx[t]);
    const out = Math.abs(x) > W.play + 60 || Math.abs(z) > W.play + 60;
    const dR = out ? 99 : near.get(nk((x + pos.getX(idx[t + 1]) + pos.getX(idx[t + 2])) / 3, (z + pos.getZ(idx[t + 1]) + pos.getZ(idx[t + 2])) / 3)) ?? 99;
    const cx=(x+pos.getX(idx[t+1])+pos.getX(idx[t+2]))/3, cz=(z+pos.getZ(idx[t+1])+pos.getZ(idx[t+2]))/3;
    // Fini l'herbe aléatoire entre les immeubles : pelouses uniquement dans les squares.
    const urban=!out;
    if(urban && (gardenAt(cx,cz)||parkAt(cx,cz))){green.push(idx[t],idx[t+1],idx[t+2]);continue;}
    if(dR < 3.3 || (urban && ny >= .80)){paved.push(idx[t],idx[t+1],idx[t+2]);continue;}
    if(ny < .83){terr.push(idx[t],idx[t+1],idx[t+2]);continue;}
    (urban ? paved : green).push(idx[t],idx[t+1],idx[t+2]);

  }
  g.setIndex([...paved, ...green, ...terr]); g.clearGroups(); g.addGroup(0, paved.length, 0); g.addGroup(paved.length, green.length, 1); g.addGroup(paved.length + green.length, terr.length, 2);
  const mesh = new THREE.Mesh(g, [MAT.sidewalk, MAT.grass, MAT.rock || MAT.sidewalk].map(m=>flonTerrainMaterial42(m,finish))); mesh.name='Lausanne · terrain unifié du Flon'; mesh.receiveShadow = true; scene.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------- ponts (tabliers interpolés entre les culées)
const BRIDGE_NAMES = { 'Rue du Grand-Pont': 'Grand-Pont', 'Pont Charles-Bessières': 'Pont Bessières' };
function buildBridges() {
  const groups = {};
  for (const r of W.roads) if (BRIDGE_NAMES[r.n]) (groups[r.n] = groups[r.n] || []).push(r);
  for (const name in groups) {
    const pts = groups[name].flatMap(r => r.p);
    let A = pts[0], B = pts[1], best = 0;
    for (const p of pts) for (const q of pts) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d > best) { best = d; A = p; B = q; } }
    const L = Math.sqrt(best), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L;
    const hA = terrainH(A[0] - dx * 3, A[1] - dz * 3), hB = terrainH(B[0] + dx * 3, B[1] + dz * 3);
    const w = Math.max(...groups[name].map(r => r.w)) + 4;
    const clean=name==='Pont Charles-Bessières',baseSnapshot=W.H.slice();
    const deckH = (x, z) => lerp(hA, hB, clamp(((x - A[0]) * dx + (z - A[1]) * dz) / L, 0, 1));
    const original=(x,z)=>{
      const fx=clamp((x+W.ring)/W.grid,0,W.n-1.001),fz=clamp((z+W.ring)/W.grid,0,W.n-1.001),i=fx|0,j=fz|0,u=fx-i,v=fz-j,n=W.n,k=j*n+i;
      return lerp(lerp(baseSnapshot[k],baseSnapshot[k+1],u),lerp(baseSnapshot[k+n],baseSnapshot[k+n+1],u),v);
    };
    const profile=bridgeProfile(A,B,hA,hB,original,12);
    // segments réels de la chaussée (le pont suit le tracé swissTLM3D)
    const segs = [];
    for (const r of groups[name]) for (let i = 1; i < r.p.length; i++) segs.push([r.p[i - 1], r.p[i]]);
    if(clean){
      const raw=W.H.slice(),step=W.grid;
      for(let j=Math.max(0,Math.floor((Math.min(A[1],B[1])-25+W.ring)/step));j<=Math.min(W.n-1,Math.ceil((Math.max(A[1],B[1])+25+W.ring)/step));j++)
       for(let i=Math.max(0,Math.floor((Math.min(A[0],B[0])-25+W.ring)/step));i<=Math.min(W.n-1,Math.ceil((Math.max(A[0],B[0])+25+W.ring)/step));i++){
        const x=i*step-W.ring,z=j*step-W.ring,t=(x-A[0])*dx+(z-A[1])*dz,
          side=Math.abs((x-A[0])*dz-(z-A[1])*dx),k=j*W.n+i;
        if(t < -15||t > L+15||side>w*.5+5.2)continue;
        const end=t<0?-t:t>L?t-L:0,
          factor=clamp((w*.5+5.2-side)/5.2,0,1)*clamp((15-end)/15,0,1),target=deckH(x,z);
        const v=raw[k];
        if(t>=0&&t<=L&&v>target-.04)W.H[k]=lerp(v,target-.43,factor);
        else if(end>0&&Math.abs(v-target)<2.4) W.H[k]=lerp(v,target,factor*.86);
       }
    }
    const br = {
      clean, profile, approachAt(x,z){
       const s=profile.t(x,z),off=Math.abs((x-A[0])*dz-(z-A[1])*dx);
       if(s>=0&&s<=L||off>w*.5||(!clean&&off>w*.42))return null;
       return profile.y(x,z);
      }, name: BRIDGE_NAMES[name], A, B, L, dx, dz, w, hA, hB, segs,
      deckAt(x, z) {
        let best = 1e9;
        for (const [p, q] of segs) { const ex = q[0] - p[0], ez = q[1] - p[1], l2 = ex * ex + ez * ez || 1, t = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / l2, 0, 1); best = Math.min(best, Math.hypot(x - p[0] - ex * t, z - p[1] - ez * t)); }
        if (best > w / 2) return null;
        const y = deckH(x, z);
        return clean ? y : y > terrainH(x, z) - .02 ? y : null; // v67 : bascule sans marche entre le sol et le tablier
      },
    };
    W.bridges.push(br);
    for (const r of groups[name]) r.bridge = br;
    // v67 : structure d'un seul tenant (routes-planes.js) : tablier continu exactement sous la chaussée,
    // garde-corps continus, culées pleines jusqu'au sol et piles ancrées sous le sol (plus de marches ni de jours)
    const deckTop=(x,z)=>{const d=br.deckAt(x,z);return d==null?null:d+(clean?ROAD_LIFT:0);};
    const BG=bridgeGeometry(THREE,groups[name].map(r=>r.p),{deck:deckTop,ground:(x,z)=>original(x,z),w,piers:br.name!=='Grand-Pont',pierMin:4,skirtMax:br.name==='Grand-Pont'?7:null});
    const geos=[BG.main,...BG.extra.map(g=>g.index?g.toNonIndexed():g)].map(g=>{if(g.index)g=g.toNonIndexed();return g;});
    for (const [p, q] of segs) {
      const sl = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(sl / 6)), ux = (q[0] - p[0]) / sl, uz = (q[1] - p[1]) / sl;
      for (let k = 1; k < n; k += 3) { const tm = (k + .5) * sl / n, x = p[0] + ux * tm, z = p[1] + uz * tm, y = deckH(x, z); for (const s of [-1, 1]) LAMPS.push({ x: x + uz * s * (w / 2 - .4), z: z - ux * s * (w / 2 - .4), y }); }
    }
    if (geos.length) { const mg = new THREE.Mesh(mergeGeometries(geos), MAT.bridgeStone); mg.name='Lausanne · '+br.name+' (tablier, culées, piles)'; mg.castShadow = mg.receiveShadow = true; scene.add(mg); }
  }
}

// ---------------------------------------------------------------- routes, places et chemins
export const LAMPS = [];
function roadY(r, x, z) { return r.bridge ? r.bridge.deckAt(x, z) ?? terrainH(x, z) : terrainH(x, z); }
// V10 : rues pavées de la Cité (pavés réels, chaussée partagée sans trottoir)
const COBBLE_STREETS = new Set(['Place de la Cathédrale', 'Rue Cité-Devant', 'Rue Cité-Derrière', "Rue de l'Académie"]);
function buildRoads() {
  const buckets = { asphalt: [], cobble: [], path: [], trottoir: [], bridge: [] };
  let ri = 0;
  const audit=segmentKeys(W.roads.filter(r=>!W.stairs?.replaced.has(r))); W.surfaceAudit=audit.duplicate;
  for (const r of audit.roads) {
    ri++;
    const pavers=cityPavedStreet('lausanne',r), style=10*lausanneStreetProfile(r);
    const kind = !r.car ? 'path' : (r.k === 8 || COBBLE_STREETS.has(r.n)) ? 'cobble' : 'asphalt';
    const P = [];
    for (let i = 0; i < r.p.length - 1; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / (kind === 'path' ? .9 : 2)));
      for (let k = 0; k < n; k++) P.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
    }
    P.push(r.p[r.p.length - 1]);
    const flat=W.roadSurface?.byRoad.get(r);
    if(flat)P.splice(0,P.length,...flat.sections.map(s=>[s.x,s.z]));
    if (P.length < 2) continue;
    const pos = [], uv = [], idx = [], rd = [], hw = r.w / 2, ty = kind === 'asphalt' ? 0 : kind === 'cobble' ? 1 : /^Escaliers/.test(r.n || '') ? 3 : pavers?2.18:2;
    let along = 0;
    // v54 : aux carrefours, deux rubans de rue se superposaient exactement à la même hauteur (scintillement) :
    // chaque rue a maintenant son étage de quelques millimètres (chaussée > pavés > chemins, les plus larges dessus)
    const lift = flat ? 0 : r.bridge?.clean ? ROAD_LIFT : 0.1 + (kind === 'asphalt' ? .024 : kind === 'cobble' ? .012 : 0) + Math.min(r.w, 24) * .0008 + (ri % 4) * .0015;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const nx = -tz, nz = tx, [x, z] = P[i];
      if (i) along += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]);
      const sections = [-1,-.5,0,.5,1];
      for (const s of sections) {
        const ex = x + nx * hw * s, ez = z + nz * hw * s;
        const y = flat ? flat.sections[i].y : r.bridge ? (r.bridge.deckAt(x, z) ?? terrainH(ex, ez)) : Math.max(terrainH(ex, ez), terrainH(x, z) - 0.4);
        pos.push(ex, y + lift, ez); uv.push(s * hw, along); rd.push(hw, ty+style);
      }
      if(i){ const n=sections.length, o=(i-1)*n;for(let j=0;j<n-1;j++)idx.push(o+j,o+j+1,o+j+n,o+j+1,o+j+n+1,o+j+n); }
    }
    buckets[r.bridge?'bridge':kind].push({ pos, uv, idx, rd });
    // V10 : trottoirs avec bordure (17 cm) le long des routes carrossables ; dessinés sous l'asphalte et les pavés,
    // si bien qu'aux carrefours la chaussée transversale les recouvre proprement
    if (kind === 'asphalt' && r.w >= (pavers?4:5) && !r.bridge) for (const s of [-1, 1]) {
      const tp = [], tu = [], ti = [], tr = []; let al = 0;
      const prof = [[0, 0], [.02, .17], [.2, .17], [1.95, .15], [2.1, 0]]; // décalage depuis le bord, hauteur
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const nx = -tz * s, nz = tx * s, [x, z] = P[i]; if (i) al += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]);
        const y0 = flat ? flat.sections[i].y : Math.max(terrainH(x + nx * hw, z + nz * hw), terrainH(x, z) - 0.4) + lift;
        const mid=terrainH(x + nx*(hw+.66),z + nz*(hw+.66)) + lift;
        for (const [o, h] of prof) { const ex = x + nx * (hw + o), ez = z + nz * (hw + o); tp.push(ex, curbY(y0,mid,o,h,terrainH(ex,ez)+.10), ez); tu.push(o, al); tr.push(2.1,(pavers?5:4)+style); }
        if (i) { const q = (i - 1) * 5; for (let k = 0; k < 4; k++) { const a0 = q + k, b0 = q + 5 + k; s > 0 ? ti.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0) : ti.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); } }
      }
      buckets.trottoir.push({ pos: tp, uv: tu, idx: ti, rd: tr });
    }
    // lampadaires le long des rues
    if (r.w >= 4 && kind !== 'path') for (let t = 0; t < P.length; t += 14) {
      const i = Math.min(P.length - 1, t + (hash(t + r.p[0][0]) * 4 | 0)), a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; const s = hash(i + r.p[0][1]) < .5 ? 1 : -1;
      const x = P[i][0] - tz / tl * (hw + 0.8) * s, z = P[i][1] + tx / tl * (hw + 0.8) * s;
      if (Math.abs(x) < W.ring - 20 && Math.abs(z) < W.ring - 20 && !solidAt(x, z, terrainH(x, z) + 1)) LAMPS.push({ x, z, y: roadY(r, P[i][0], P[i][1]) });
    }
  }
  for (const k in buckets) {
    const L = buckets[k]; if (!L.length) continue;
    let off = 0; const pos = [], uv = [], idx = [], rd = [];
    for (const b of L) { pos.push(...b.pos); uv.push(...b.uv); rd.push(...b.rd); for (const i of b.idx) idx.push(i + off); off += b.pos.length / 3; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('rd', new THREE.Float32BufferAttribute(rd, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const roadMat=k==='asphalt'||k==='bridge'?MAT.asphalt:k==='cobble'?MAT.cobble:k==='trottoir'?MAT.trottoir:MAT.path;
    const m=new THREE.Mesh(g,k==='bridge'?roadMat:clipFlonRoad42(roadMat)); m.name='Lausanne · revêtement '+k;
    // anti-scintillement : les rubans de routes se chevauchent aux carrefours (mêmes hauteurs) ; sans écriture de profondeur,
    // l'ordre de rendu fixe tranche (chemins < pavés < asphalte) au lieu d'un combat de profondeur qui clignote
    const mt = m.material; mt.depthWrite = false; mt.polygonOffset = true; mt.polygonOffsetFactor = -2; mt.polygonOffsetUnits = -2;
    m.receiveShadow = true; m.renderOrder = k === 'asphalt'||k==='bridge' ? 3 : k === 'cobble' ? 2 : k === 'trottoir' ? 1.5 : 1; scene.add(m);
  }
  // marquages au sol (ligne centrale) sur les routes larges
  const mk = [];
  for (const r of W.roads) if (r.car && r.w >= 7 && r.k !== 8) for (let i = 0; i < r.p.length - 1; i++) {
    const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az);
    for (let t = 1.5; t < l - 1.5; t += 6) { const x = ax + (bx - ax) * t / l, z = az + (bz - az) * t / l; if (!r.bridge&&inFlon42(x,z)&&solidAt(x,z,terrainH(x,z)+1))continue; const ux=(bx-ax)/l,uz=(bz-az)/l;
      const surface=(a,b)=>r.bridge?.clean?(r.bridge.deckAt(a,b)??terrainH(a,b))+ROAD_LIFT:W.roadSurface?.getRoadHeightAt(a,b)??(roadY(r,a,b)+.134);
      const rise=surface(x+ux*1.4,z+uz*1.4)-surface(x-ux*1.4,z-uz*1.4);
      mk.push({x,z,y:surface(x,z)+.014,a:Math.atan2(bx-ax,bz-az),pitch:-Math.atan(clamp(rise/2.8,-.37,.37))}); }
  }
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 3).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -8 }), mk.length);
  im.renderOrder = 4;
  const o = new THREE.Object3D();
  mk.forEach((m, i) => { o.position.set(m.x, m.y, m.z); o.rotation.set(m.pitch, m.a, 0, 'YXZ'); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  scene.add(im);
  buildCrossings();
}
// V10 : passages piétons jaunes (norme suisse : bandes jaunes parallèles à la chaussée, 0,5 m, 4 m de long)
// à l'entrée des carrefours entre routes carrossables
export const CROSSINGS = [];
function buildCrossings() {
  const car = W.roads.filter(r => r.car && !r.bridge && r.w >= 5 && !COBBLE_STREETS.has(r.n));
  const G = new Map(), C = 6, cell = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C);
  car.forEach((r, ri) => { for (let i = 0; i < r.p.length - 1; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 3)); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, key = cell(x, z); if (!G.has(key)) G.set(key, []); G.get(key).push([x, z, ri]); } } });
  const otherNear = (x, z, ri) => { let w = 0; const gx = Math.floor(x / C), gz = Math.floor(z / C); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const [px, pz, rj] of G.get((gx + dx) + ',' + (gz + dz)) || []) if (rj !== ri && (px - x) ** 2 + (pz - z) ** 2 < 9) w = Math.max(w, car[rj].w); return w; };
  const bars = [], seen = [];
  car.forEach((r, ri) => {
    for (const end of [0, 1]) {
      const P = end ? [...r.p].reverse() : r.p, [x0, z0] = P[0], w2 = otherNear(x0, z0, ri); if (!w2) continue;
      // avance le long de la route jusqu'à sortir du carrefour
      const d = w2 / 2 + 3.2; let acc = 0, x = x0, z = z0, tx = 0, tz = 1, ok = false;
      for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], l = Math.hypot(bx - ax, bz - az); if (acc + l >= d) { const t = (d - acc) / l; x = ax + (bx - ax) * t; z = az + (bz - az) * t; tx = (bx - ax) / l; tz = (bz - az) / l; ok = true; break; } acc += l; }
      if (!ok || Math.abs(x) > W.play + 60 || Math.abs(z) > W.play + 60 || hash(x * .37 + z * 1.3) > .8) continue;
      if (seen.some(([sx, sz]) => (sx - x) ** 2 + (sz - z) ** 2 < 100)) continue; seen.push([x, z]);
      const nx = -tz, nz = tx, hw = r.w / 2 - .25, a = Math.atan2(tx, tz);
      const yF = terrainH(x + tx * 2, z + tz * 2), yB = terrainH(x - tx * 2, z - tz * 2), pitch = -Math.atan2(yF - yB, 4);
      for (let o = -hw + .25; o <= hw - .25 + 1e-3; o += 1) { const bx = x + nx * o, bz = z + nz * o; bars.push({ x: bx, z: bz, y: Math.max(terrainH(bx, bz), terrainH(x, z) - .4) + .12, a, pitch }); }
      CROSSINGS.push({ x, z, a, w: r.w });
      W.crossings = CROSSINGS;
    }
  });
  if (!bars.length) return;
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 4).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xf2c418, roughness: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -8 }), bars.length);
  im.renderOrder = 4; im.receiveShadow = true;
  const o = new THREE.Object3D(); o.rotation.order = 'YXZ';
  bars.forEach((b, i) => { o.position.set(b.x, b.y, b.z); o.rotation.set(b.pitch, b.a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  scene.add(im);
}

// graphes routiers (voitures et piétons) : extrémités fusionnées à 2,5 m près
function buildGraph(filter) {
  const nodes = [], edges = [];
  const node = (x, z) => { for (const n of nodes) if (Math.abs(n.x - x) < 2.5 && Math.abs(n.z - z) < 2.5) return n; const n = { i: nodes.length, x, z, e: [] }; nodes.push(n); return n; };
  for (const r of W.roads) {
    if (!filter(r)) continue;
    const a = node(...r.p[0]), b = node(...r.p[r.p.length - 1]);
    let len = 0; for (let i = 1; i < r.p.length; i++) len += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]);
    if (len < 1) continue;
    const e = { i: edges.length, a: a.i, b: b.i, r, len }; edges.push(e); a.e.push(e.i); b.e.push(e.i);
  }
  return { nodes, edges };
}
export function edgePoint(e, t) { // t : distance depuis le nœud a
  const p = e.r.p; let acc = 0;
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (acc + l >= t || i === p.length - 1) { const u = l ? clamp((t - acc) / l, 0, 1) : 0; const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u; return { x, z, y: roadY(e.r, x, z), h: Math.atan2(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) }; }
    acc += l;
  }
}

// ---------------------------------------------------------------- bâtiments réels (swissBUILDINGS3D)
// v19 : palette élargie, comme les crépis de la vieille ville (ocres, saumons, vert sauge, bleu pâle, terre cuite…)
// v43 : teintes ramenées à celles des vrais crépis lausannois (crème, beige, sable, gris clair, ocre pâle ; pastels rares)
const FACADE = [0xefe6d2, 0xe9dcc0, 0xf2ead8, 0xdcc9a3, 0xe8d2b0, 0xd9d4c8, 0xe6c9b0, 0xf4efe4, 0xcfc6b4, 0xe3d5a8,
  0xece3cf, 0xe4dccb, 0xd8d2c4, 0xeadbb8, 0xf0e4c4, 0xe2d8c0, 0xdcd8ce, 0xe9d9b9, 0xd4cbb6, 0xf1e8d6,
  0xe8cf98, 0xe6c48e, 0xeec9b0, 0xdfe0d4, 0xd6ddd0, 0xf2dfa8, 0xe9d0bf, 0xd2d2cc, 0xe0d6c6, 0xd8c3a0];
const MOLASSE = [0xe6dfc4, 0xd8d2b0, 0xc8c8a8, 0xbfc4a8, 0xd0c09a, 0xb8b498];
function buildBuildings() {
  const dv = new DataView(W.bld), n = dv.getInt32(0, true);
  const P = new Int16Array(W.bld, 4, n * 3), B = new Uint16Array(W.bld.slice(4 + n * 6, 4 + n * 8)), F = new Uint8Array(W.bld, 4 + n * 8, n);
  const out = { plaster: [], molasse: [], tile: [], slate: [], flat: [] }, cands = [], roofs = [];
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
  // v54 : une seule base par immeuble (le point le plus bas de ses murs), pour que les rangées de fenêtres,
  // les vitrines et les étages restent parfaitement horizontaux même quand la rue est en pente
  const BASE = new Map();
  const localFeet=W.foot.filter(f=>f.bb&&f.bb[0]<-39&&f.bb[1]>-351&&f.bb[2]<224&&f.bb[3]>-54)
    .map(f=>({...f,base:Math.min(...f.p.map(([x,z])=>terrainH(x,z)))}));
  // The source packs unrelated wall parts under shared mesh indices. Match the
  // surveyed building footprint instead, so every façade has its own level line and finish.
  const ownerAt=(x,y,z)=>{
    let best=null,d=5;
    for(const f of localFeet){
      if(x<f.bb[0]-4||x>f.bb[1]+4||z<f.bb[2]-4||z>f.bb[3]+4||y>f.top+1.5)continue;
      const inside=inPoly(f.p,x,z);
      let q=inside?0:Infinity;
      for(let i=0,j=f.p.length-1;!inside&&i<f.p.length;j=i++){
        const [a,b]=f.p[j],[c,e]=f.p[i],dx=c-a,dz=e-b,den=dx*dx+dz*dz||1,t=clamp(((x-a)*dx+(z-b)*dz)/den,0,1);
        q=Math.min(q,Math.hypot(x-a-dx*t,z-b-dz*t));
      }
      q+=Math.abs(f.top-y)*.035;
      if(q<d){d=q;best=f;}
    }
    return best;
  };
  // v60 : quartier de chaque immeuble (d'après la rue la plus proche), pour les teintes, balcons et lucarnes
  const zoneAt=(BAT60.A||BAT60.B||BAT60.C)?zoneMaker(W.roads):null;
  const localPalette=[0xd3cabd,0xb1b8b9,0xa77761,0xded5c3,0xa7aa9d,0xc1b6a5,0xb9afab];
  const flonRoofAudit={flat:0,tile:0,slate:0,facades:0};

  for (let t = 0; t < n; t += 3) {
    if (!((F[t] >> 2) & 1)) continue;
    const bid = B[t]; let m = BASE.get(bid); if (m === undefined) m = 1e9;
    for (let j = 0; j < 3; j++) { const q = (t + j) * 3, x = P[q] / 20, y = P[q + 1] / 20, z = P[q + 2] / 20, g = terrainH(x, z); if (y < g + 2.5) m = Math.min(m, Math.max(g, y)); }
    BASE.set(bid, m);
  }
  for (let t = 0; t < n; t += 3) {
    a.set(P[t * 3] / 20, P[t * 3 + 1] / 20, P[t * 3 + 2] / 20);
    b.set(P[t * 3 + 3] / 20, P[t * 3 + 4] / 20, P[t * 3 + 5] / 20);
    c.set(P[t * 3 + 6] / 20, P[t * 3 + 7] / 20, P[t * 3 + 8] / 20);
    nn.subVectors(c, b).cross(v.subVectors(a, b)).normalize();
    if (!isFinite(nn.x)) continue;
    const bid=B[t],flags=F[t],kind=flags&3,wall=(flags>>2)&1;
    const cx=(a.x+b.x+c.x)/3,cz=(a.z+b.z+c.z)/3,flLocal=inFlon42(cx,cz);
    const owner=flLocal?ownerAt(cx,Math.max(a.y,b.y,c.y),cz):null;
    const h=hash((owner?.b??bid)+.37);
    let bucket;
    // v60 : le quartier se lit au centre de chaque pan (les blocs de données mélangent plusieurs immeubles)
    const zn=zoneAt?zoneAt(cx,cz):-1, use60=BAT60.A&&wall&&zn!==2&&!flLocal;
    const mh60=use60?hash(bid*.731+Math.round(nn.x*8)*3.1+Math.round(nn.z*8)*7.7+Math.floor((cx*-nn.z+cz*nn.x)/14)*.37):1;
    if (wall) bucket = kind === 1 || (use60 ? mh60 < molasseShare(zn) : (h < 0.22 && a.z < 60)) ? 'molasse' : 'plaster';
    else bucket = Math.abs(nn.y) > 0.96 ? 'flat' : (h < 0.68 ? 'tile' : 'slate');
    const L = out[bucket];
    // UV en mètres : murs (horizontal le long de la façade, vertical = altitude), toits (plan)
    const tx = -nn.z, tz = nn.x, tl = Math.hypot(tx, tz) || 1;
    const PAL = bucket === 'molasse' ? MOLASSE : FACADE, col = new THREE.Color(PAL[(hash(bid * 1.913 + 5.1) * PAL.length) | 0]);
    // V21 : toits de teintes variées (tuiles vieillies, ardoises, cuivre vert-de-gris)
    // v60 : la teinte vient d'une palette par quartier, choisie parcelle par parcelle dans le shader (couleur de sommet neutre)
    if (use60) col.setRGB(1, 1, 1);
    if (bucket === 'tile' && BAT60.A) { const T = TILE60[(hash(bid * 2.71 + 1.3) * TILE60.length) | 0]; col.setRGB(T[0], T[1], T[2]); }
    else if (bucket === 'tile') { const r = hash(bid * 2.71 + 1.3), T = [[1, .94, .9], [.9, .82, .78], [.78, .7, .66], [1, .92, .82], [.84, .7, .64], [.7, .64, .62]][(r * 6) | 0]; col.setRGB(T[0], T[1], T[2]); } // v43 : tuiles brun-rouge vieillies (moins saturées)
    else if (bucket === 'slate') { const r = hash(bid * 3.17 + .7), T = [[1, 1, 1], [.78, .82, .9], [.7, .7, .74], [.55, 1, .86]][(r * 4) | 0]; col.setRGB(T[0], T[1], T[2]); }
    if(flLocal){
      flonRoofAudit[wall?'facades':bucket]++;
      if(wall) col.set(localPalette[(hash((owner?.b??bid)*4.3+2.3)*localPalette.length)|0]);
      else if(bucket==='flat')col.set([0xc8c3b8,0xb9b9b2,0xaeb4b4][Math.floor(h*3)]);
    }
    const wt = Math.max(a.y, b.y, c.y), rf = wall ? null : roofFrame(nn.x,nn.y,nn.z);
    let base = owner?.base ?? BASE.get(bid); if (base === undefined || base > 1e8) base = null;
    // v54 : pas de fenêtres sur les pans de mur inclinés (sinon les vitres partent en diagonale)
    const slant = wall && Math.abs(nn.y) > .3 ? 1 : 0;
    for (const p of [c, b, a]) {
      const gy = terrainH(p.x, p.z);
      L.push(p.x, p.y, p.z, wall ? (p.x * tx + p.z * tz) / tl : rf ? p.x*rf[0]+p.z*rf[1] : p.x, wall ? p.y : rf ? p.x*rf[2]+p.y*rf[3]+p.z*rf[4] : p.z, col.r, col.g, col.b, base === null ? gy : base, h, kind === 1 || slant ? 1 : 0, wt, gy, use60 ? zn + (bucket === 'molasse' ? 10 : 0) : -1);
    }
    if (!wall && Math.abs(nn.y) > .25 && Math.abs(a.x) < W.play + 60 && Math.abs(a.z) < W.play + 60) roofs.push(bid, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, bucket === 'flat' ? 0 : 1, h);
    if (wall && kind !== 1 && Math.abs(nn.y) < .2 && Math.abs(a.x) < W.play + 50 && Math.abs(a.z) < W.play + 50) { const n0 = cands.length; windowCands(a, b, c, tx / tl, tz / tl, nn, h, wt, cands, base); for (let i = n0; i < cands.length; i++) cands[i].zn = zn; }
  }
  const meshes = [];
  for (const k in out) {
    const L = out[k], cnt = L.length / 14; if (!cnt) continue;
    const pos = new Float32Array(cnt * 3), uv = new Float32Array(cnt * 2), col = new Float32Array(cnt * 3), wb = new Float32Array(cnt * 3), wtA = new Float32Array(cnt), wgA = new Float32Array(cnt), znA = new Float32Array(cnt);
    for (let i = 0; i < cnt; i++) { const o = i * 14; pos.set(L.slice(o, o + 3), i * 3); uv.set(L.slice(o + 3, o + 5), i * 2); col.set(L.slice(o + 5, o + 8), i * 3); wb.set(L.slice(o + 8, o + 11), i * 3); wtA[i] = L[o + 11]; wgA[i] = L[o + 12]; znA[i] = L[o + 13]; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('wb', new THREE.BufferAttribute(wb, 3)); g.setAttribute('wt', new THREE.BufferAttribute(wtA, 1));
    if (k === 'plaster' || k === 'molasse') { g.setAttribute('wg', new THREE.BufferAttribute(wgA, 1)); g.setAttribute('zn', new THREE.BufferAttribute(znA, 1)); }
    g.computeVertexNormals();
    const mat = { plaster: MAT.plaster, molasse: MAT.molasse, tile: MAT.rooftile, slate: MAT.slate, flat: MAT.flatroof }[k];
    if (k === 'tile' && !mat.userData.desat43) { mat.userData.desat43 = 1; const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey(); // v43 : terre cuite moins saturée
      mat.onBeforeCompile = sh => { prev(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'float lum43=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(lum43),diffuseColor.rgb,.5);\n#include <color_fragment>'); };
      mat.customProgramCacheKey = () => key + 'd43'; }
    if (k === 'plaster' || k === 'molasse') windows(mat);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; scene.add(m); meshes.push(m);
  }
  W.flonRoofAudit42=flonRoofAudit;
  W.facades = buildFacadeDetails(cands, W.roads);
  W.roofs = buildRoofDetails(roofs);
  // v60 : balcons, oriels, stores de toile et lucarnes (try : un souci ici ne doit jamais empêcher la ville de se construire)
  try { W.bal60 = buildBalconies60(cands, W.facades && W.facades.stripList); } catch (e) { console.warn('bat60 balcons', e); }
  try { W.dorm60 = buildDormers60(roofs, zoneAt); } catch (e) { console.warn('bat60 lucarnes', e); }
  return meshes;
}
// centres des fenêtres d'un triangle de façade, dans l'espace (u, hauteur au-dessus du sol) du shader
function windowCands(A, B, C, tx, tz, nn, bh, wt, out, base) {
  const V = [A, B, C].map(p => ({ p, u: p.x * tx + p.z * tz, h: p.y - (base == null ? terrainH(p.x, p.z) : base) }));
  const u0 = Math.min(...V.map(v => v.u)), u1 = Math.max(...V.map(v => v.u)), h1 = Math.max(...V.map(v => v.h));
  const [a, b, c] = V, den = (b.h - c.h) * (a.u - c.u) + (c.u - b.u) * (a.h - c.h); if (Math.abs(den) < 1e-6) return;
  const nl = Math.hypot(nn.x, nn.z) || 1;
  for (let k = Math.floor(u0 / FAC.CW); k <= Math.ceil(u1 / FAC.CW); k++) {
    const uc = (k + .5) * FAC.CW;
    // v54 : le rez (vitrines) est l'étage au niveau du trottoir devant chaque travée ; il descend par marches le long d'une rue en pente
    const sf = base == null ? 0 : Math.max(0, Math.floor((terrainH(A.x + (uc - a.u) * tx, A.z + (uc - a.u) * tz) - base + 1.5) / FAC.FH));
    for (let fl = 0; fl < 40; fl++) {
      if (fl < sf) continue;
      const shop = fl === sf, hc = (fl + (shop ? .45 : .55)) * FAC.FH; if (hc > h1) break;
      const w1 = ((b.h - c.h) * (uc - c.u) + (c.u - b.u) * (hc - c.h)) / den, w2 = ((c.h - a.h) * (uc - c.u) + (a.u - c.u) * (hc - c.h)) / den, w3 = 1 - w1 - w2;
      if (w1 < 0 || w2 < 0 || w3 < 0) continue;
      const x = w1 * A.x + w2 * B.x + w3 * C.x, y = w1 * A.y + w2 * B.y + w3 * C.y, z = w1 * A.z + w2 * B.z + w3 * C.z;
      // v54 : hauteur au-dessus du sol réel à cet endroit (côté amont d'un immeuble en pente, les premiers étages sont enterrés)
      const above = y - terrainH(x + nn.x / nl * -1.5, z + nn.z / nl * -1.5);
      if (above < (shop ? .3 : 2.2)) continue;
      out.push({ x, y, z, nx: -nn.x / nl, nz: -nn.z / nl, tx, tz, fl: fl - sf, k, shop, bh, wt, top: y + (shop ? .72 : .5) * FAC.FH / 2 });
    }
  }
}
// fenêtres procédurales sur les façades (vitres le jour, lumières au hasard la nuit)
function windows(m) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    prev(sh);
    sh.uniforms.uNight = WORLD.night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 wb;attribute float wt;attribute float wg;varying vec3 vWB;varying vec2 vUv2;varying float vY;varying float vWT;varying vec2 vXZ;varying float vGL;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvWB=wb;vUv2=uv;vY=position.y;vWT=wt;vXZ=position.xz;vGL=wg;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;varying vec3 vWB;varying vec2 vUv2;varying float vY;varying float vWT;varying vec2 vXZ;varying float vGL;'+MASONRY_GLSL+'float wH(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 archMetres=vec2(vUv2.x,vY);
        const float FH=3.1; float hgt=vY-vWB.x; float hloc=vY-vGL; float fl=floor(hgt/3.1); float cu=floor(vUv2.x/2.7);
        vec2 cell=vec2(fract(vUv2.x/2.7),fract(hgt/3.1));
        // v54 : sol au milieu de la travée (vGL varie linéairement le long de la façade) : tout le rez d'une travée est d'un seul tenant
        vec2 dU=vec2(dFdx(vUv2.x),dFdy(vUv2.x)), dG=vec2(dFdx(vGL),dFdy(vGL));
        float gcol=vGL+clamp(dot(dG,dU)/max(dot(dU,dU),1e-8),-1.,1.)*((cu+.5)*2.7-vUv2.x);
        float sfl=max(0.,floor((gcol-vWB.x+1.5)/FH));
        float shop=step(abs(fl-sfl),.5);
        // Flon : anciens entrepôts et immeubles en béton armé à toit plat (plan orthogonal), grandes baies en bandeau
        float flon=step(-344.,vXZ.x)*step(vXZ.x,-48.)*step(-47.,vXZ.y)*step(vXZ.y,217.);
        float estate=fract(vWB.y*7.17);
        vec2 fwin=estate<.30?vec2(.77,.45):estate<.63?vec2(.57,.56):vec2(.68,.50);
        vec2 wsz=mix(mix(vec2(.46,.5),vec2(.8,.72),shop),mix(fwin,vec2(.78,.58),shop),flon);
        vec2 wc=mix(vec2(.5,.55),vec2(.5,.45),shop);
        // portes d'entrée en bois au rez-de-chaussée (vieille ville), avec imposte vitrée
        float door=shop*(1.-flon)*step(wH(vec2(cu*1.7+vWB.y*31.,5.)),.22);
        wsz=mix(wsz,vec2(.36,.78),door); wc=mix(wc,vec2(.5,.405),door);
        float win=step(abs(cell.x-wc.x),wsz.x*.5)*step(abs(cell.y-wc.y),wsz.y*.5)*mix(step(.6,hgt),step(.05,hgt),door)*step(.45,hloc)*(1.-vWB.z);
        float fr=win*(1.-step(abs(cell.x-wc.x),wsz.x*.5-.04)*step(abs(cell.y-wc.y),wsz.y*.5-.04));
        float lit=step(mix(.58,.35,shop),wH(vec2(cu+vWB.y*91.,fl+vWB.y*13.)));
        vec3 glass=mix(mix(vec3(.2,.25,.3),vec3(.32,.38,.44),wH(vec2(cu,fl))),vec3(.04,.05,.07),uNight);
        // reflet du ciel dans les vitres le jour : dégradé vertical et reflet en biais
        float wy=clamp((cell.y-(wc.y-wsz.y*.5))/max(wsz.y,.01),0.,1.), wx=(cell.x-(wc.x-wsz.x*.5))/max(wsz.x,.01);
        glass=mix(glass,vec3(.56,.66,.78),(.12+.38*wy+.16*step(fract(wx*1.3+wy*.8+fract(vWB.y*3.3)),.16))*(1.-uNight));
        float recess=smoothstep(.0,.16,min(wx,1.-wx)) * smoothstep(.0,.23,wy);
        float narrow=1.-smoothstep(.013,.033,abs(fract(wx*3.+.5)-.5));
        float curtain=step(.69,wH(vec2(cu+2.,fl+vWB.y)))*smoothstep(.46,.91,abs(2.*wx-1.))*(1.-shop)*(1.-flon);
        glass*=mix(.73,1.,recess);
        glass=mix(glass,vec3(.49,.40,.33),curtain*.23);
        glass=mix(glass,vec3(.135,.15,.16),narrow*max(flon,shop)*.67);
        // modénature : soubassement, bandeau d'étage, corniche, encadrements, appuis, volets, enseignes
        float bh=vWB.y, wall=step(.6,hgt)*(1.-vWB.z), upper=(1.-shop)*wall;
        vec3 stone=vec3(.80,.78,.70);
        vec2 dd=abs(cell-wc)-wsz*.5; float od=max(dd.x,dd.y);
        // Bandeau horizontal par travée au lieu d'une ligne qui ondule avec le relief.
        float socleTop=max(vWB.x+.54,ceil((gcol+.30)*2.)*.50);
        float socle=step(vY,socleTop)*(1.-vWB.z)*(1.-door*win);
        float hb=hgt-sfl*FH; float band=step(abs(hb-FH+.07),.07)*(1.-vWB.z), bandSh=step(abs(hb-FH+.2),.06)*(1.-vWB.z);
        // Triangle-local roof height was drawing abrupt cornice steps on partially split walls.
        float corn=0., cornSh=0.;
        float mold=upper*step(od,.035)*step(0.,od);
        float sill=upper*step(abs(cell.x-wc.x),wsz.x*.5+.05)*step(abs(cell.y-(wc.y-wsz.y*.5-.02)),.022);
        float sillSh=upper*step(abs(cell.x-wc.x),wsz.x*.5+.04)*step(abs(cell.y-(wc.y-wsz.y*.5-.065)),.022);
        float hasSh=step(.42,fract(bh*7.13))*step(fl-sfl,5.5)*(1.-flon);
        float sx=abs(cell.x-wc.x)-wsz.x*.5-.04;
        float shut=upper*hasSh*step(0.,sx)*step(sx,wsz.x*.5-.01)*step(abs(cell.y-wc.y),wsz.y*.5);
        vec3 shCol=fract(bh*13.7)<.3?vec3(.24,.33,.25):fract(bh*13.7)<.55?vec3(.42,.44,.42):fract(bh*13.7)<.75?vec3(.42,.17,.15):vec3(.55,.47,.32);
        shCol*=1.-.15*archJoint(hgt/.095,.14);
        float signB=shop*wall*step(abs(cell.x-.5),.47)*step(abs(cell.y-(wc.y+wsz.y*.5+.085)),.05); signB*=1.-door;
        float sh2=wH(vec2(cu*3.1+bh,7.));
        vec3 signCol=sh2<.25?vec3(.12,.1,.09):sh2<.5?vec3(.55,.08,.1):sh2<.75?vec3(.08,.2,.16):vec3(.75,.62,.32);
        float letters=0.*signB*step(.5,wH(vec2(floor(cell.x*16.)+cu*31.,bh)))*step(abs(cell.y-(wc.y+wsz.y*.5+.085)),.022)*step(abs(cell.x-.5),.3)*step(.35,sh2);
        vec3 conc=fract(bh*5.3)<.22?vec3(.55,.33,.27):fract(bh*5.3)<.4?vec3(.62,.52,.38):vec3(.64,.63,.6);
        vec3 finest=archRender(diffuseColor.rgb,archMetres,bh,1.);
        finest*=1.-.12*(1.-smoothstep(.45,1.48,hloc))*(.34+.66*archNoise(archMetres*.53));
        vec3 calm=diffuseColor.rgb*.86+vec3(.13,.125,.12);
        float plinth=1.-smoothstep(.38,.79,hloc);
        calm*=1.-(.10+.15*archNoise(archMetres*.51))*plinth;
        diffuseColor.rgb=mix(finest,calm,flon*.92);
        float concrete=flon*step(.32,fract(bh*5.7));
        diffuseColor.rgb*=1.-concrete*.055*archJoint(vUv2.x/2.7,.014);
        // V21 : matériaux de façade variés selon l'immeuble : brique, pierre de taille, crépi à refends, ou crépi lisse
        float sty=fract(bh*23.71); float notF=(1.-flon)*(1.-vWB.z);
        float isBrick=notF*step(sty,.035), isAsh=notF*step(.035,sty)*step(sty,.24), isRef=notF*step(.24,sty)*step(sty,.36); // v43 : la brique est rare à Lausanne, la molasse appareillée fréquente
        diffuseColor.rgb=mix(diffuseColor.rgb,archStone(vec3(.39,.24,.17),vec2(vUv2.x,hgt),vec2(.28,.088),.5,.85),isBrick*.7);
        diffuseColor.rgb=mix(diffuseColor.rgb,archStone(diffuseColor.rgb*vec3(.99,.98,.935),vec2(vUv2.x,hgt),vec2(.94,.43),.5,.9),isAsh);
        diffuseColor.rgb*=1.-.11*archJoint(hgt/.52,.033)*step(hgt,FH)*isRef;
        // anti-crénelage : au loin, quand une travée fait moins de quelques pixels, on passe à une teinte moyenne
        float lod=smoothstep(.1,.38,max(fwidth(vUv2.x/2.7),fwidth(hgt/3.1)));
        float area=wsz.x*wsz.y*step(.6,hgt)*(1.-vWB.z);
        vec3 avgCol=mix(diffuseColor.rgb*(1.-.12*(1.-flon)),glass,area*.8);
        mold*=1.-flon*.48; sill*=1.-flon*.64; signB*=1.-flon*.96; band*=1.-flon*.46; bandSh*=1.-flon*.66;
        diffuseColor.rgb*=1.-.35*socle;
        diffuseColor.rgb=mix(diffuseColor.rgb,stone,max(band,corn)*.8);
        diffuseColor.rgb*=1.-.38*max(bandSh,cornSh);
        diffuseColor.rgb=mix(diffuseColor.rgb,stone*1.05,max(mold,sill)*.85);
        diffuseColor.rgb*=1.-.4*sillSh;
        diffuseColor.rgb=mix(diffuseColor.rgb,shCol,shut);
        diffuseColor.rgb=mix(diffuseColor.rgb,signCol,signB);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.8,.66),letters*.75);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(glass,vec3(.08,.09,.1),flon*fr),win*(1.-fr*.7*(1.-flon)));
        float leaf=door*win*(1.-fr)*step(cell.y,wc.y+wsz.y*.5-.13);
        vec3 wood=fract(vWB.y*17.3)<.4?vec3(.28,.17,.1):fract(vWB.y*17.3)<.7?vec3(.16,.22,.2):vec3(.36,.25,.16);
        float panel=step(abs(fract((cell.x-wc.x)/wsz.x+.5)-.5),.4)*step(abs(fract((cell.y-(wc.y-wsz.y*.5))/(wsz.y-.13)*2.)-.5),.4);
        diffuseColor.rgb=mix(diffuseColor.rgb,wood*(.75+.35*panel),leaf);
        // profondeur : ombre interne en haut et à gauche de la baie
        float inner=win*(1.-fr)*max(step(wc.y+wsz.y*.5-.06,cell.y),step(cell.x,wc.x-wsz.x*.5+.04));
        diffuseColor.rgb*=1.-.45*inner;
        diffuseColor.rgb=mix(diffuseColor.rgb,avgCol,lod);
        float winE=mix(win*(1.-fr)*lit,area*mix(.42,.65,shop),lod)*mix(.72,1.,recess)*(1.-curtain*.38);
        signB*=(1.-lod)*(1.-door); letters*=(1.-lod)*(1.-door); winE*=1.-leaf;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 warm=mix(vec3(1.,.72,.42),vec3(.85,.9,1.),step(.8,wH(vec2(fl,cu+3.))));
        totalEmissiveRadiance+=warm*winE*uNight*mix(.75,1.3,shop);
        totalEmissiveRadiance+=(signCol*1.6+vec3(.25))*signB*uNight*step(.4,fract(sh2*5.))*.9+vec3(1.,.9,.7)*letters*uNight*.8;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.12,win*(1.-fr)*(1.-lod)*(1.-leaf));`);
    if (BAT60.A) shader60(sh);
  };
  const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + 'win39' + (BAT60.A ? 'p60' : '');
}

// ---------------------------------------------------------------- collisions : empreintes en partition spatiale (cases de 16 m)
const CELL = 16, GRIDC = new Map();
function buildCollision() {
  W.foot.forEach((f, i) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of f.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    f.bb = [x0, x1, z0, z1];
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
      const k = cx + ',' + cz; if (!GRIDC.has(k)) GRIDC.set(k, []); GRIDC.get(k).push(i);
    }
  });
}
// v41 : empreintes ajoutées après le chargement (bâtiments du Flon reconstitués)
export function addFoot(list) {
  for (const f of list) { const i = W.foot.length; W.foot.push(f); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of f.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    f.bb = [x0, x1, z0, z1];
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) { const k = cx + ',' + cz; if (!GRIDC.has(k)) GRIDC.set(k, []); GRIDC.get(k).push(i); } }
}
function near(x, z) { return GRIDC.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || []; }
function inPoly(p, x, z) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
export function solidAt(x, z, y) {
  const I = W.inside;
  if (I && y < I.y + 8 && y > I.y - 5) { if (Math.abs(x - I.x) > I.hw - .05 || Math.abs(z - I.z) > I.hd - .05 || y > I.y + (I.H || 3.2) - .05) return true; for (const [a, b, c, d] of I.solids) if (x > a + .25 && x < b - .25 && z > c + .25 && z < d - .25 && y < I.y + 1.2) return true; return false; }
  if (W.xSolids && y > 300) for (const s of W.xSolids) if (y < s.top && y > s.y0 - 3 && (s.poly ? x >= s.bb[0] && x <= s.bb[1] && z >= s.bb[2] && z <= s.bb[3] && inPoly(s.poly, x, z) : s.r ? Math.hypot(x - s.x, z - s.z) < s.r : Math.abs(x - s.x) < s.hw && Math.abs(z - s.z) < s.hd)) return true;
  for (const i of near(x, z)) { const f = W.foot[i]; if (y < f.top && y > f.y - 3 && x >= f.bb[0] && x <= f.bb[1] && z >= f.bb[2] && z <= f.bb[3] && inPoly(f.p, x, z)) return true; }
  return false;
}
// repousse un cercle (p.x, p.z, rayon r) hors des bâtiments ; renvoie true en cas de contact
export function resolve(p, r, y) {
  // v51/v56 Claude : dans un intérieur (salle sous la porte), les bâtiments de la ville ne comptent plus. Sans ça, au bord du Flon,
  // l'empreinte d'un immeuble plus bas dans la pente repoussait le héros contre un mur invisible de la boulangerie.
  { const I = W.inside; if (I && y < I.y + 8 && y > I.y - 5) return false; }
  let hit = false;
  const seen = new Set();
  for (const ox of [-r, 0, r]) for (const oz of [-r, 0, r]) for (const i of near(p.x + ox, p.z + oz)) {
    if (seen.has(i)) continue; seen.add(i);
    const f = W.foot[i];
    if (y >= f.top - 0.3 || y < f.y - 3) continue;
    if (p.x < f.bb[0] - r || p.x > f.bb[1] + r || p.z < f.bb[2] - r || p.z > f.bb[3] + r) continue;
    const inside = inPoly(f.p, p.x, p.z);
    let best = 1e9, bx = 0, bz = 0;
    for (let k = 0, j = f.p.length - 1; k < f.p.length; j = k++) {
      const [ax, az] = f.p[j], [cx, cz] = f.p[k], ex = cx - ax, ez = cz - az, l2 = ex * ex + ez * ez || 1;
      const t = clamp(((p.x - ax) * ex + (p.z - az) * ez) / l2, 0, 1), qx = ax + ex * t, qz = az + ez * t, d = Math.hypot(p.x - qx, p.z - qz);
      if (d < best) { best = d; bx = qx; bz = qz; }
    }
    if (inside || best < r) {
      let nx = p.x - bx, nz = p.z - bz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      if (inside) { nx = -nx; nz = -nz; }
      p.x = bx + nx * r; p.z = bz + nz * r; hit = true;
    }
  }
  // v24 : tours de Néo-Lausanne 2150 (ville flottante) : cercles {x,z,r} ou boîtes {x,z,hw,hd}
  if (W.xSolids && y > 300) for (const s of W.xSolids) {
    if (y < s.y0 - 3 || y >= s.top - .3) continue;
    if (s.poly) { // v29 : bâtiments réels des mini-villes (polygones)
      if (p.x < s.bb[0] - r || p.x > s.bb[1] + r || p.z < s.bb[2] - r || p.z > s.bb[3] + r) continue;
      const P = s.poly, inside = inPoly(P, p.x, p.z); let best = 1e9, bx = 0, bz = 0;
      for (let k = 0, j = P.length - 1; k < P.length; j = k++) { const [ax, az] = P[j], [cx, cz] = P[k], ex = cx - ax, ez = cz - az, l2 = ex * ex + ez * ez || 1, t = clamp(((p.x - ax) * ex + (p.z - az) * ez) / l2, 0, 1), qx = ax + ex * t, qz = az + ez * t, d = Math.hypot(p.x - qx, p.z - qz); if (d < best) { best = d; bx = qx; bz = qz; } }
      if (inside || best < r) { let nx = p.x - bx, nz = p.z - bz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (inside) { nx = -nx; nz = -nz; } p.x = bx + nx * r; p.z = bz + nz * r; hit = true; }
      continue;
    }
    const dx = p.x - s.x, dz = p.z - s.z;
    if (s.r) { const d = Math.hypot(dx, dz); if (d < s.r + r) { const k = (s.r + r) / (d || 1e-3); p.x = s.x + dx * k; p.z = s.z + dz * k; hit = true; } }
    else { const ox = s.hw + r - Math.abs(dx), oz = s.hd + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz; hit = true; } }
  }
  // bord de la zone jouable
  if(!W.inside){
    if(W.edgeBounds){if(limitMapEdge(p,r,W.edgeBounds))hit=true;}
    else if(y<300&&W.edgeBounds===undefined){const lim=W.play+40;if(limitMapEdge(p,r,{x0:-lim,x1:lim,z0:-lim,z1:lim}))hit=true;}
  }
  return hit;
}

// ---------------------------------------------------------------- décor : lampadaires, arbres, bancs, lac, Alpes, ville lointaine
function buildLamps() {
  // retire les lampadaires plantés sur la chaussée (carrefours, routes croisées) et les doublons trop proches
  {
    const segs = [];
    for (const r of W.roads) { if (r.bridge || r.w < 1.5) continue; for (let i = 0; i < r.p.length - 1; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1]; segs.push([ax, az, bx, bz, r.w / 2 + .25, Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz)]); } }
    const onRoad = (x, z) => { for (const g of segs) { const m = g[4]; if (x < g[5] - m || x > g[6] + m || z < g[7] - m || z > g[8] + m) continue; const ex = g[2] - g[0], ez = g[3] - g[1], l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * ex + (z - g[1]) * ez) / l2)); if (Math.hypot(x - g[0] - ex * t, z - g[1] - ez * t) < m) return true; } return false; };
    const keep = [];
    for (const l of LAMPS) { const bridge = l.y - terrainH(l.x, l.z) > 2; if (!bridge && onRoad(l.x, l.z)) continue; if (keep.some(k => Math.hypot(k.x - l.x, k.z - l.z) < 5)) continue; keep.push(l); }
    W.lampsRemoved = LAMPS.length - keep.length; LAMPS.length = 0; LAMPS.push(...keep);
  }
  const n = LAMPS.length, pole = new THREE.CylinderGeometry(0.07, 0.1, 5.2, 6).translate(0, 2.6, 0);
  const head = new THREE.BoxGeometry(0.5, 0.18, 0.5).translate(0, 5.25, 0);
  const pm = new THREE.InstancedMesh(pole, MAT.darkMetal, n), hm = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ color: 0x222, emissive: 0xffd8a0, emissiveIntensity: 2.2 }), n);
  const glow = [], o = new THREE.Object3D();
  LAMPS.forEach((l, i) => { o.position.set(l.x, l.y, l.z); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); hm.setMatrixAt(i, o.matrix); glow.push(l); });
  scene.add(pm, hm);
  // halos au sol (pas de lumières dynamiques par lampadaire, trop coûteux sur mobile)
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,200,140,.4)'); gr.addColorStop(1, 'rgba(255,210,150,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }), n);
  LAMPS.forEach((l, i) => { o.position.set(l.x, l.y + 0.12, l.z); o.updateMatrix(); pool.setMatrixAt(i, o.matrix); });
  pool.renderOrder = 3; scene.add(pool);
  W.lampMeshes = [hm, pool];
}
function buildTrees() {
  const T = [];
  const maxT = Q().pr < 1 ? 380 : 720;
  for (let k = 0; k < 3200 && T.length < maxT; k++) {
    const x = (srand() - .5) * 2 * (W.ring - 20), z = (srand() - .5) * 2 * (W.ring - 20), y = terrainH(x, z);
    const s = Math.max(Math.abs(terrainH(x + 2, z) - y), Math.abs(terrainH(x, z + 2) - y));
    if (s < 0.5 && Math.abs(x) < W.play && Math.abs(z) < W.play && srand() < .4) continue;
    if ((Math.abs(x)<W.play+52 && Math.abs(z)<W.play+52) || gardenReserve(x,z) || solidAt(x, z, y + 1) || nearRoad(x, z) < 3) continue;
    T.push({ x, y, z, s: 0.8 + srand() * 0.6 });
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.18, .3, 4, 6).translate(0, 2, 0), MAT.wood, T.length);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.6, 1).translate(0, 5.6, 0), new THREE.MeshStandardMaterial({ color: 0x3e5a2c, roughness: .9, flatShading: true }), T.length);
  const o = new THREE.Object3D();
  T.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.scale.setScalar(t.s); o.rotation.y = t.s * 9; o.updateMatrix(); trunk.setMatrixAt(i, o.matrix); crown.setMatrixAt(i, o.matrix); crown.setColorAt(i, new THREE.Color().setHSL(.25 + t.s * .05, .5, .26 + t.s * .07)); });
  trunk.castShadow = crown.castShadow = true; scene.add(trunk, crown); W.trees = T;
}
export function nearRoad(x, z) {
  let best = 1e9;
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
    const t = clamp(((x - ax) * ex + (z - az) * ez) / l2, 0, 1), d = Math.hypot(x - ax - ex * t, z - az - ez * t) - r.w / 2;
    if (d < best) best = d;
  }
  return best;
}

export let water;
function buildLakeAndHorizon() {
  // Léman (altitude 372 m) : vagues animées, reflets de Fresnel, couleur variable
  const lakeY = 372 - W.meta.H0;
  const wg = new THREE.PlaneGeometry(14000, 6000, 1, 1).rotateX(-Math.PI / 2);
  const wm = refl(new THREE.MeshStandardMaterial({ color: 0x1d3d52, roughness: .12, metalness: .1, fog: false }), .5);
  wm.onBeforeCompile = sh => {
    sh.uniforms.uT = WORLD.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP2=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;varying vec3 vWP2;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 q=vWP2.xz*.006; float w1=sin(q.x*3.+uT*.9)+sin(q.y*4.1-uT*1.1)+sin((q.x+q.y)*7.3+uT*1.7)*.5;
        float w2=cos(q.x*5.2-uT*1.3)+cos(q.y*2.7+uT*.7);
        normal=normalize(normal+vec3(w1,0.,w2)*.035);
        float fres=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.12,.18),.5+.5*sin(vWP2.x*.0007+vWP2.z*.0011));`);
  };
  water = new THREE.Mesh(wg, wm); water.position.set(0, lakeY, 3700); scene.add(water);
  // terrain lointain (pente de Lausanne vers le lac, collines au nord)
  const fg = new THREE.PlaneGeometry(9000, 9000, 90, 90).rotateX(-Math.PI / 2), fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), z = fp.getZ(i);
    let y;
    if (Math.abs(x) <= W.ring && Math.abs(z) <= W.ring) y = terrainH(x, z) - 0.5;
    else {
      const ez = clamp(z, -W.ring, W.ring), ex = clamp(x, -W.ring, W.ring), edge = terrainH(ex, ez);
      const south = Math.max(0, z - W.ring), north = Math.max(0, -z - W.ring);
      y = edge + (lakeY - 3 - edge) * clamp(south / 900, 0, 1) + north * 0.08 + Math.sin(x * .002) * 6 * clamp(north / 400, 0, 1);
      if (z > 900) y = Math.min(y, lakeY - 2);
    }
    fp.setY(i, y);
  }
  // trou au centre : le relief détaillé prend le relais (pas de recouvrement dans la vallée du Flon)
  { const ix = fg.index.array, keep = [], R = W.ring - 1;
    for (let t = 0; t < ix.length; t += 3) { let inside = true; for (let k = 0; k < 3; k++) { if (Math.abs(fp.getX(ix[t + k])) > R || Math.abs(fp.getZ(ix[t + k])) > R) inside = false; } if (!inside) keep.push(ix[t], ix[t + 1], ix[t + 2]); }
    fg.setIndex(keep); }
  fg.computeVertexNormals();
  scene.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0x3a4a34, roughness: 1 })));
  // ville lointaine : blocs instanciés avec fenêtres éclairées
  const far = [], o = new THREE.Object3D();
  for (let k = 0; k < 3000 && far.length < 1400; k++) {
    const x = (srand() - .5) * 5000, z = -2400 + srand() * 3400;
    if (Math.abs(x) < W.ring + 30 && Math.abs(z) < W.ring + 30) continue;
    if (z > 1100) continue; far.push({ x, z, h: 8 + srand() * 18, w: 9 + srand() * 14 });
  }
  const fb = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0xd2c8b4, roughness: .9 }), far.length);
  const fr = new THREE.InstancedMesh(new THREE.ConeGeometry(.75, .35, 4).rotateY(Math.PI / 4).translate(0, 1.17, 0), new THREE.MeshStandardMaterial({ color: 0x8a3a26, roughness: .9 }), far.length);
  const fw = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffcf8a, transparent: true, opacity: .75 }), far.length);
  const gy = (x, z) => { const ez = clamp(z, -W.ring, W.ring), ex = clamp(x, -W.ring, W.ring), edge = terrainH(ex, ez); const s = Math.max(0, z - W.ring), nn = Math.max(0, -z - W.ring); return edge + (lakeY - 3 - edge) * clamp(s / 900, 0, 1) + nn * .08; };
  far.forEach((b, i) => {
    const y = gy(b.x, b.z); o.position.set(b.x, y - 2, b.z); o.scale.set(b.w, b.h, b.w * .8); o.rotation.set(0, srand() * 3, 0); o.updateMatrix(); fb.setMatrixAt(i, o.matrix); o.scale.set(b.w, b.h * .85, b.w * .8); o.position.y = y - 2 + b.h * .15; o.updateMatrix(); fr.setMatrixAt(i, o.matrix);
    o.position.set(b.x, y + b.h * .5, b.z); o.scale.set(b.w * .8, b.h * .6, 1); o.updateMatrix(); fw.setMatrixAt(i, o.matrix);
  });
  scene.add(fb, fr, fw); W.farWin = fw;
  // Alpes sur la rive d'en face (Chablais savoyard) : silhouette lissée, neige au-dessus de la limite
  const pts = [], cols = [], N = 260;
  const ridge = i => { let h = 0; for (const [f, a, p] of [[.021, 900, 0], [.053, 420, 1.3], [.11, 180, 2.1], [.23, 70, .4]]) h += a * (0.5 + 0.5 * Math.sin(i * f * 6.283 / 2.6 + p)); return 700 + h; };
  for (let i = 0; i <= N; i++) {
    const a = -1.2 + i / N * 2.6, R = 13000, x = Math.sin(a) * R, z = Math.cos(a) * R * .5 + 3000, h = ridge(i), snow = Math.max(0, h - 1250);
    pts.push(x, lakeY, z, x, lakeY + Math.min(h, 1250), z, x, lakeY + h, z);
    cols.push(.10, .13, .18, .16, .19, .24, ...(snow > 0 ? [.82, .86, .92] : [.2, .23, .28]));
  }
  const idx = [];
  for (let i = 0; i < N; i++) { const o = i * 3; idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5); }
  const alps = new THREE.BufferGeometry();
  alps.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); alps.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); alps.setIndex(idx);
  const am = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  W.alps = new THREE.Mesh(alps, am); scene.add(W.alps);
}

export function installHaltes43(reserves=[]) {
  if(W.haltes43)return W.haltes43;
  const blocked=[...reserves,[-188,112,13],[-186,157,14],
    ...(W.signals?.plan||[]).map(t=>[t.x,t.z,4]),
    ...(W.streetBays||[]).map(t=>[...t.center,3]),
    ...(W.streetPockets?.plan||[]).map(t=>[t.x,t.z,4.7]),
    ...(W.cityPlaces39?.placed||[]).map(t=>[t.x,t.z,3.7]),
    ...(W.citeWalk?.stops||[]).map(t=>[t.x,t.z,3.4])];
  const floor=terrainH;
  const clear=(x,z)=>!solidAt(x,z,floor(x,z)+.32)&&!solidAt(x,z,floor(x,z)+1.4)
    &&Math.abs(groundAt(x,z,floor(x,z)+.35)-floor(x,z))<.22;
  const reserved=(x,z)=>gardenReserve(x,z)||blocked.some(([a,b,r])=>Math.hypot(x-a,z-b)<r)
    ||LAMPS.some(n=>Math.abs(n.y-floor(x,z))<1.4&&Math.hypot(x-n.x,z-n.z)<1)
    ||(W.trees||[]).some(n=>Math.hypot(x-n.x,z-n.z)<1.5);
  W.haltes43=buildHaltes43(THREE,scene,{roads:W.roads,floor,clear,reserved,limit:W.play+36});
  addFoot(W.haltes43.feet);
  return W.haltes43;
}

export function installLausanneTrees45(reserve=[]) {
  if(W.trees45)return W.trees45;
  const blocked=[...reserve,[-188,112,16],[-186,157,14],[-140,90,15],
    ...(W.haltes43?.placed||[]).map(p=>[p.x,p.z,7]),
    ...(W.streetPockets?.plan||[]).map(p=>[p.x,p.z,7]),...(W.cleanCourts||[]).map(p=>[p.x,p.z,8]),
    ...(W.cityPlaces39?.placed||[]).map(p=>[p.x,p.z,5]),
    ...(W.streetBays||[]).map(p=>[...p.center,4.3]),
    ...(W.citeWalk?.stops||[]).map(p=>[p.x,p.z,4.6])];
  const clear=(x,z,r)=>[[0,0],[r,0],[-r,0],[0,r],[0,-r]].every(([a,b])=>{
    const X=x+a,Z=z+b,y=terrainH(X,Z);
    return !gardenReserve(X,Z)&&!solidAt(X,Z,y+.55)&&!solidAt(X,Z,y+3.4)
      &&!W.bridges.some(p=>p.deckAt(X,Z)!==null);
  });
  const floor=(x,z)=>Math.max(Math.abs(x),Math.abs(z))>=W.play+31?null:terrainH(x,z);
  W.trees45=plantWalks45({anchors:[[-260,66],[-135,-76],[-36,-160],[147,-106],[-270,209],[35,213]],roads:W.roads,floor,clear,reserve:blocked,limit:20,spread:31});
  const root=new THREE.Group();root.name='Lausanne · Bosquets de rue';scene.add(root);
  standTrees45(THREE,mergeGeometries,root,W.trees45);
  addFoot(W.trees45.map(({x,y,z})=>({p:[[x-.23,z-.19],[x+.23,z-.19],[x+.23,z+.19],[x-.23,z+.19]],y,top:y+2.3})));
  return W.trees45;
}

export function buildWorld(progress) {
  buildCollision();
  try { W.smooth57=smoothUrbanTerrain(W,solidAt); } catch(e){ console.warn('lissage du terrain',e); }
  W.citeWalk=installCiteWalk(W.roads); progress(0.82);
  W.roadGrade=streetGrade({x0:-W.ring,z0:-W.ring,nx:W.n,nz:W.n,step:W.grid,h:W.H},W.roads,terrainH,{city:'lausanne',limit:W.play+32});
  W.flonFinish42=reshapeFlon42(W,terrainH);
  buildBridges();
  // v67 : profils en long lissés sur tout le réseau, relief aplani sous chaussées et trottoirs (routes-planes.js)
  try{
    const deck=(x,z)=>{let y=null;for(const b of W.bridges){const d=b.deckAt(x,z);if(d!=null&&(y==null||d>y))y=d;}return y;};
    const list=W.roads.filter(r=>r.p?.length>1&&!/^Escaliers/.test(r.n||'')&&(r.car||r.w>=3)&&r.p.some(([x,z])=>Math.abs(x)<W.ring-6&&Math.abs(z)<W.ring-6))
      .map(r=>({p:r.p,w:Math.max(2.5,r.w),side:r.car&&!r.bridge&&r.w>=5?2.1:.35,pin:r.bridge?(x,z)=>deck(x,z):null,noRaster:!!r.bridge,src:r}));
    const plain=list.filter(r=>!r.src.bridge),open=(x,z)=>deck(x,z)!=null?NaN:terrainH(x,z),before=bumpAudit(plain,open); // mesure hors des tabliers (le dessous d'une culée n'est pas une chaussée)
    W.flatRoads=gradeRoads({x0:-W.ring,z0:-W.ring,nx:W.n,nz:W.n,step:W.grid,h:W.H},list,{height:terrainH,
      frozen:(i,j)=>{const x=-W.ring+i*W.grid,z=-W.ring+j*W.grid;return solidAt(x,z,W.H[j*W.n+i]+1.2);},
      skip:(x,z)=>{const d=deck(x,z);return d!=null&&terrainH(x,z)>d-4||Math.abs(x)>W.ring-4||Math.abs(z)>W.ring-4;},coreExtra:1.2}); // sous un pont haut, les rues du fond sont aplanies aussi
    if(W.flatRoads)W.flatRoads.audit={before,after:bumpAudit(plain,open)};
    // v67b Flon : entre deux rues, le sol devient une pente droite (interpolation linéaire entre les deux rues les plus proches) ;
    // deux rues au même niveau donnent un plateau. Plus de buttes ni de vagues. Jamais sous un pont, un escalier ou un bâtiment.
    if(W.flatRoads){const n=W.n,g=W.grid,H=W.H,src=H.slice();let terr=0;const B=[-270,-25,15,225],M=20;
      const segs=W.flatRoads.segs.filter(({a,b})=>Math.max(a.x,b.x)>B[0]-60&&Math.min(a.x,b.x)<B[1]+60&&Math.max(a.z,b.z)>B[2]-60&&Math.min(a.z,b.z)<B[3]+60);
      const sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
      const inP=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[xi,zi]=p[i],[xj,zj]=p[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;}return c;};
      const feet=W.foot.filter(f=>f.p&&f.bb&&f.bb[1]>B[0]&&f.bb[0]<B[1]&&f.bb[3]>B[2]&&f.bb[2]<B[3]);
      const footAt=(x,z)=>feet.find(f=>x>=f.bb[0]&&x<=f.bb[1]&&z>=f.bb[2]&&z<=f.bb[3]&&inP(f.p,x,z));
      let BP=null;const plinths=new Map();
      const plinth=f=>{if(plinths.has(f))return plinths.get(f);let y=null;
        if(f.b>=9000)y=f.y+.3; else { if(!BP){const dv=new DataView(W.bld),nn=dv.getInt32(0,true);BP=new Int16Array(W.bld,4,nn*3);}
          const ys=[];for(let i=0;i<BP.length;i+=3){const vx=BP[i]/20,vz=BP[i+2]/20;if(vx>f.bb[0]&&vx<f.bb[1]&&vz>f.bb[2]&&vz<f.bb[3]&&inP(f.p,vx,vz))ys.push(BP[i+1]/20);}
          if(ys.length>8){ys.sort((p,q)=>p-q);y=ys[ys.length*.1|0]+.2;} }
        plinths.set(f,y);return y;};
      for(let z=B[2];z<=B[3];z+=g)for(let x=B[0];x<=B[1];x+=g){const i=Math.round((x+W.ring)/g),j=Math.round((z+W.ring)/g),k=j*n+i;
        if(deck(x,z)!=null)continue;
        const fp=footAt(x,z);
        if(fp){ // sous un bâtiment : un socle plat au pied de ses murs (plus de butte qui avale l'immeuble ni de pics qui percent le toit)
          const y=plinth(fp);if(y!=null&&Math.abs(y-src[k])<12){H[k]=y;terr++;}continue;}
        // les escaliers (posés ensuite sur le relief) suivent la pente droite
        const best=new Map();
        for(const {a,b,r} of segs){const ux=b.x-a.x,uz=b.z-a.z,l2=ux*ux+uz*uz||1,t=Math.max(0,Math.min(1,((x-a.x)*ux+(z-a.z)*uz)/l2));
          const d=Math.max(0,Math.hypot(x-a.x-ux*t,z-a.z-uz*t)-r.hw-r.side),o=best.get(r);if(!o||d<o[0])best.set(r,[d,a.y+(b.y-a.y)*t]);}
        const L=[...best.values()].sort((p,q)=>p[0]-q[0]);if(!L.length||L[0][0]>45)continue;
        let y=L[0][1];if(L[1]&&L[1][0]<70){const[d1,y1]=L[0],[d2,y2]=L[1];y=d1+d2>0?(y1*d2+y2*d1)/(d1+d2):y1;}
        y-=.02;if(Math.abs(y-src[k])>9)continue;
        const w=sm(Math.min(x-B[0],B[1]-x,z-B[2],B[3]-z)/M);if(w<=0)continue;
        H[k]=src[k]+(y-src[k])*w;terr++;}
      W.flatRoads.flonTerraces=terr;}
  }catch(e){console.warn('routes planes Lausanne',e);}
  W.roadSurface=makeRoadSystem({terrain:terrainH,roads:W.roads,
    exclude:(x,z)=>inFlon42(x,z)||Math.abs(x)>W.ring-12||Math.abs(z)>W.ring-12,
    joinAt:(x,z)=>W.bridges.map(b=>b.approachAt(x,z)).filter(h=>h!=null).sort((a,b)=>b-a)[0]??null});
  W.roadCut=W.roadSurface.cutTerrain({x0:-W.ring,z0:-W.ring,nx:W.n,nz:W.n,step:W.grid,h:W.H},
      (x,z)=>inFlon42(x,z)||W.bridges.some(b=>b.deckAt(x,z)!=null)||solidAt(x,z,terrainH(x,z)+1));
  const courtBounds=[-265,279,-260,260],f=(x,z)=>terrainH(x,z);
  W.cleanCourts=levelPocketGround({x0:-W.ring,z0:-W.ring,nx:W.n,nz:W.n,step:W.grid,h:W.H},W.roads,{floor:f,clear:(x,z,r)=>[[0,0],[-r,0],[r,0],[0,-r],[0,r]].every(([a,b])=>!solidAt(x+a,z+b,f(x+a,z+b)+.9))&&!W.bridges.some(q=>q.deckAt(x,z)!=null),
     anchors:COURT_ANCHORS.lausanne,bounds:courtBounds,id:'lausanne',main:true,blocked:[[-190,110,18],[-124,119,15],[205,-76,13]]});
  if(W.cleanCourts.length)W.courtDecor=buildPocketUrbanism(THREE,scene,'lausanne',{plan:W.cleanCourts,floor:f});
  W.stairs = buildStairFinishes(W.roads,terrainH,scene);
  try { planParks(W,terrainH,solidAt); } catch(e){ console.warn('parcs',e); }
  buildTerrain();
  buildRoads();
  try { W.parks57=buildParks(THREE,scene,W,{terrainH,solidAt,addFoot}); } catch(e){ console.warn('parcs',e); }
  detailCiteWalk(THREE,scene,W.citeWalk,groundAt,solidAt);
  buildWalkGardens(THREE,scene,terrainH,solidAt,MAT.grass,MAT.wood); progress(0.88);
  W.meshes = buildBuildings(); progress(0.94);
  buildLamps(); buildTrees(); buildLakeAndHorizon();
  // v67 : kit route Grab3D (plaques, grilles, flèches, bateaux de trottoir, glissières des rampes, blocs béton)
  try{
    const surf=(x,z)=>{const y=groundAt(x,z,terrainH(x,z)+.5);return Number.isFinite(y)?y:null;};
    W.roadKit=planRoadKit({roads:W.roads.filter(r=>r.car&&!r.bridge&&r.p?.length>1&&r.p.every(([x,z])=>Math.abs(x)<W.play+60&&Math.abs(z)<W.play+60)).map(r=>({p:r.p,w:r.w,drive:true})),
      surf,ground:terrainH,crossings:CROSSINGS,bridges:W.bridges,low:Q().pr<1});
    buildRoadKit(scene,W.roadKit,'Lausanne');
  }catch(e){console.warn('kit route Lausanne',e);}
  W.carGraph = buildGraph(r => r.car);
  W.walkGraph = buildGraph(r => !r.car || r.w <= 7);
  try {
    const floor=(x,z)=>groundAt(x,z,terrainH(x,z)+.5);
    const clear=(x,z,d)=>[[0,0],[-d,0],[d,0],[0,-d],[0,d]].every(([a,b])=>!solidAt(x+a,z+b,floor(x+a,z+b)+.8));
    const limits={floor,clear,lights:8,plain:11,anchors:[[-120,90],[0,30],[106,-70],[-90,-114],[90,190],[-220,140]]};
    W.signals=renderRoadSignals(THREE,scene,planRoadSignals(W.roads,limits),{floor,clear,merge:mergeGeometries});
    const local=W.roads.filter(r=>!r.bridge).map(r=>({...r,k:!r.car||r.k===8||COBBLE_STREETS.has(r.n)||/^(Place de l.Europe|Place de la Palud|Rue de Bourg)$/.test(r.n||'')?'footway':r.w>=8?'secondary':'residential'}));
    const keep=[...W.signals.plan.map(t=>({p:[t.x,t.z],r:6})),...(W.cleanCourts||[]).map(t=>({p:[t.x,t.z],r:6}))];
    W.streetBays=planVeveyBays({roads:local},{id:'lausanne',inLane:true,floor:terrainH,clear:(x,z)=>clear(x,z,.28),blocked:keep});
    drawVeveyBays(THREE,scene,W.streetBays,(x,z)=>terrainH(x,z)+.149,'Lausanne',6);
  } catch(e){console.warn('signalisation Lausanne',e);}
  try {
    const floor=terrainH, radius=Math.min(W.play+22,280);
    const blocked=[...(W.cleanCourts||[]).map(t=>[t.x,t.z,10]),[-29,-137,10],[155,-54,10],[-172,101,13],[-76,-158,13],
      ...(W.signals?.plan||[]).map(t=>[t.x,t.z,8]),...(W.streetBays||[]).map(t=>[...t.center,3.5])];
    const clear=(x,z,r)=>!gardenReserve(x,z)&&[[0,0],[-r,0],[r,0],[0,-r],[0,r]].every(([u,v])=>!solidAt(x+u,z+v,floor(x+u,z+v)+.8));
    const reserved=(x,z)=>gardenReserve(x,z)||blocked.some(([a,b,r])=>Math.hypot(x-a,z-b)<r)
      || (W.citeWalk?.stops||[]).some(n=>Math.hypot(x-n.x,z-n.z)<3.3)
      ||LAMPS.some(n=>Math.abs(n.y-floor(x,z))<1.4&&Math.hypot(x-n.x,z-n.z)<1.25);
    W.cityPlaces39=buildLausannePlaces(THREE,scene,{
      roads:W.roads,floor,clear:(x,z)=>!solidAt(x,z,floor(x,z)+.92),reserved
    });
    addFoot(W.cityPlaces39.feet);
    for(const n of W.cityPlaces39.placed)blocked.push([n.x,n.z,4.2]);
    W.streetPockets=buildPocketUrbanism(THREE,scene,'lausanne',{roads:W.roads,floor,clear,blocked,bounds:[-radius,radius,-radius,radius],anchors:[[-125,88],[-110,-81],[81,12],[167,-143],[103,190]]});
  }catch(e){console.warn('jardins de rue Lausanne',e);}
  progress(1);
}
