// v60 : bâtiments de Lausanne plus réalistes, en trois options cumulables.
//  A · vraies couleurs de Lausanne, par quartier (le quartier vient du nom de la rue la plus proche) :
//      Cité en molasse grise et crépis blanc cassé, vieille ville (Palud, Bourg, Saint-François…) en crépis
//      colorés, avenues 1900 en sable et pierre, faubourgs en blanc et gris clair. Teintes d'après la palette
//      patrimoniale vaudoise (fonds blanc cassé chauds, encadrements ocre, molasse gris clair et moyen).
//  B · balcons et oriels : balcons en fer forgé à l'étage noble des immeubles 1900, oriels (bow-windows)
//      empilés, balconnets aux portes-fenêtres de la vieille ville, stores de toile orange ou verts sur les
//      balcons filants des immeubles modernes.
//  C · lucarnes sur les toits en pente des quartiers anciens.
// Les options se règlent avec localStorage 'lzs-bat60' (lettres, ex. « AB ») ; par défaut toutes.
import { THREE, scene, QKEY, hash } from './core.js';
import { lausanneStreetProfile, CITY_STREET } from './lausanne-streets.js';

const FCW = 2.7, FFH = 3.1; // travée et étage (identiques à facades.js et au shader)
let raw = 'ABC';
try { const s = localStorage.getItem('lzs-bat60'); if (s != null) raw = s.toUpperCase(); } catch (e) {}
export const BAT60 = { A: raw.includes('A'), B: raw.includes('B'), C: raw.includes('C'), stats: {} };
if (typeof window !== 'undefined') window.__BAT60 = BAT60;

// ------------------------------------------------------------------ quartier d'après la rue la plus proche
export function zoneMaker(roads) {
  const C = 6, R = 30, G = new Map();
  for (const r of roads) {
    if (!r.p || r.p.length < 2) continue;
    const prof = lausanneStreetProfile(r);
    // les noms de la vieille ville et de la Cité l'emportent un peu sur les rues sans nom voisines
    const bonus = prof === CITY_STREET.cite || prof === CITY_STREET.oldTown ? 6 : prof === CITY_STREET.plain ? -4 : 0;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 4));
      for (let k = 0; k <= n; k++) {
        const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
        const i0 = Math.floor((x - R) / C), i1 = Math.floor((x + R) / C), j0 = Math.floor((z - R) / C), j1 = Math.floor((z + R) / C);
        for (let ii = i0; ii <= i1; ii++) for (let jj = j0; jj <= j1; jj++) {
          const d = Math.hypot((ii + .5) * C - x, (jj + .5) * C - z) - bonus; if (d > R) continue;
          const key = ii * 100003 + jj, cur = G.get(key);
          if (!cur || d < cur[0]) G.set(key, [d, prof]);
        }
      }
    }
  }
  return (x, z) => { const e = G.get(Math.floor(x / C) * 100003 + Math.floor(z / C)); return e ? e[1] : CITY_STREET.residential; };
}

// ------------------------------------------------------------------ A · teintes
const PAL = {
  // Cité : crépis blanc cassé chauds, ocre pâle, gris perle (la molasse est traitée à part)
  [CITY_STREET.cite]: [0xeee6d2, 0xe9dfc6, 0xe6d6b2, 0xdfd6c2, 0xe8dcc0, 0xd8d3c4, 0xece0c4],
  // vieille ville : crépis colorés (jaune de Naples, ocres, saumon, vieux rose, vert d'eau, gris bleu)
  [CITY_STREET.oldTown]: [0xedd395, 0xe5bf80, 0xe9bea4, 0xe0b2a2, 0xd3dcc2, 0xcdd3d4, 0xf1e8d4, 0xf0e1bd, 0xdca783, 0xd4a28e, 0xe4cfa0, 0xc9d1bd],
  // avenues 1900-1930 : sable, crème, beige, pierre
  [CITY_STREET.avenue]: [0xeadcbf, 0xdecca5, 0xf1e7d1, 0xd9cfb8, 0xe7d4b0, 0xd2c8b2, 0xe8dcc8, 0xe2d2b4],
  // faubourgs 1950-1980 : blanc, gris clair, beige, quelques pastels
  [CITY_STREET.residential]: [0xf3f1eb, 0xe8e6de, 0xdfdcd3, 0xeae0cb, 0xdadecf, 0xebddc2, 0xe5e2da, 0xd9d6cc, 0xefe3c9],
};
PAL[CITY_STREET.plain] = PAL[CITY_STREET.residential];
// molasse (gris-vert clair et moyen) : surtout à la Cité
const MOL = [0xc9c6ad, 0xbab7a0, 0xd3cfb6, 0xb1ae98, 0xc4bea2];
const MOL_SHARE = { [CITY_STREET.cite]: .45, [CITY_STREET.oldTown]: .16, [CITY_STREET.avenue]: .14, [CITY_STREET.residential]: .03, [CITY_STREET.plain]: .03 };
export function molasseShare(zone) { return MOL_SHARE[zone] ?? 0; }
// shader des façades (world.js windows) : teinte par parcelle de 3 à 5 travées, d'après la palette du quartier.
// Les rangées de maisons d'une même rue changent ainsi de couleur comme dans la vraie vieille ville.
function glslArr(name, L) { const c = new THREE.Color(); return `const vec3 ${name}[${L.length}]=vec3[](${L.map(h => { c.setHex(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; }).join(',')});\n`; }
export function shader60(sh) {
  const C = CITY_STREET;
  const pals = glslArr('P60C', PAL[C.cite]) + glslArr('P60O', PAL[C.oldTown]) + glslArr('P60A', PAL[C.avenue]) + glslArr('P60R', PAL[C.residential]) + glslArr('P60M', MOL);
  const n = k => PAL[k].length.toFixed(1);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float zn;varying float vZN;varying float vPQ;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvZN=zn;vPQ=atan(normal.x,normal.z)*1.2732;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vZN;varying float vPQ;
${pals}vec3 pal60(float z,float r){
  if(z>9.5) return P60M[int(min(r*${MOL.length.toFixed(1)},${(MOL.length - 1).toFixed(1)}))];
  if(z>.5&&z<1.5) return P60C[int(min(r*${n(C.cite)},${n(C.cite)}-1.))];
  if(z>2.5&&z<3.5) return P60A[int(min(r*${n(C.avenue)},${n(C.avenue)}-1.))];
  if(z>3.5&&z<4.5) return P60O[int(min(r*${n(C.oldTown)},${n(C.oldTown)}-1.))];
  return P60R[int(min(r*${n(C.residential)},${n(C.residential)}-1.))];
}`);
  const mark = 'vec2 archMetres=vec2(vUv2.x,vY);', i = sh.fragmentShader.indexOf(mark);
  if (i < 0) return;
  const head = sh.fragmentShader.slice(0, i + mark.length), tail = sh.fragmentShader.slice(i + mark.length);
  sh.fragmentShader = head + `
        float pq60=floor(vPQ+.5);
        float nb60=3.+floor(wH(vec2(pq60*1.7+.3,floor(vWB.y*97.)))*2.99);
        float pw60=2.7*nb60, pc60=floor(vUv2.x/pw60);
        float ph60=wH(vec2(pc60*1.31+pq60*17.3,floor(vWB.y*97.)+3.));
        float vBH=vWB.y;
        if(vZN>-.5){
          diffuseColor.rgb*=min(pal60(vZN,ph60)*1.7,vec3(1.4));
          // joint entre deux maisons mitoyennes (descente d'eau), estompé au loin
          float e60=1.-smoothstep(.03,.07,abs(fract(vUv2.x/pw60+.5)-.5)*pw60);
          diffuseColor.rgb*=1.-.3*e60*(1.-smoothstep(.05,.3,fwidth(vUv2.x)));
          vBH=fract(vWB.y+ph60*.618);
        }` + tail.split('vWB.y').join('vBH');
}

// tuiles : brun-orangé vieilli, plus clair et plus varié qu'avant (multiplie la texture orange et MAT.rooftile, puis désaturation v43)
export const TILE60 = [[2.3, 3, 2], [2, 2.4, 1.8], [2.5, 3.6, 2.4], [1.9, 2.2, 2], [2.2, 3.2, 2.8], [2.4, 2.8, 1.8], [1.8, 2.6, 2.4]];

// ------------------------------------------------------------------ textures dessinées
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = THREE.RepeatWrapping; return t;
}
// garde-corps en fer forgé 1900 (volutes), répété par mètre
function ironTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.lineCap = 'round';
  x.lineWidth = 8; x.beginPath(); x.moveTo(0, 6); x.lineTo(128, 6); x.moveTo(0, 120); x.lineTo(128, 120); x.stroke();
  x.lineWidth = 4; for (const i of [4, 64, 124]) { x.beginPath(); x.moveTo(i, 6); x.lineTo(i, 122); x.stroke(); }
  x.lineWidth = 3;
  for (const ox of [34, 94]) { x.beginPath(); x.moveTo(ox, 120); x.bezierCurveTo(ox - 26, 90, ox - 26, 40, ox, 20); x.bezierCurveTo(ox + 26, 40, ox + 26, 90, ox, 120); x.stroke();
    x.beginPath(); x.arc(ox, 66, 9, 0, Math.PI * 2); x.stroke(); }
  x.lineWidth = 2; for (let i = 14; i < 128; i += 12) { x.beginPath(); x.moveTo(i, 100); x.lineTo(i, 120); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function orielFront() {
  return canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = '#ddd6c2'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#b9b19a'; x.fillRect(0, h - 14, w, 14); x.fillRect(0, 0, w, 8);
    for (const ox of [18, 138]) {
      x.fillStyle = '#efe9da'; x.fillRect(ox - 6, 18, 112, 92);
      x.fillStyle = '#33404a'; x.fillRect(ox, 24, 100, 80);
      const g = x.createLinearGradient(0, 24, 0, 104); g.addColorStop(0, 'rgba(170,195,215,.55)'); g.addColorStop(1, 'rgba(40,55,70,0)'); x.fillStyle = g; x.fillRect(ox, 24, 100, 80);
      x.fillStyle = '#efe9da'; x.fillRect(ox + 47, 24, 6, 80); x.fillRect(ox, 50, 100, 5);
    }
  });
}
function orielSide() {
  return canvasTex(64, 128, (x, w, h) => {
    x.fillStyle = '#ddd6c2'; x.fillRect(0, 0, w, h); x.fillStyle = '#b9b19a'; x.fillRect(0, h - 14, w, 14); x.fillRect(0, 0, w, 8);
    x.fillStyle = '#efe9da'; x.fillRect(10, 18, 44, 92); x.fillStyle = '#33404a'; x.fillRect(15, 24, 34, 80);
    x.fillStyle = 'rgba(170,195,215,.4)'; x.fillRect(15, 24, 34, 30); x.fillStyle = '#efe9da'; x.fillRect(15, 50, 34, 4);
  });
}
function awningTex(col) {
  return canvasTex(128, 32, (x, w, h) => {
    x.fillStyle = col; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < w; i += 32) x.fillRect(i, 0, 14, h);
    x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, h - 5, w, 5);
  }, true);
}
function dormerWin() {
  return canvasTex(64, 64, (x, w, h) => {
    x.fillStyle = '#e9e3d4'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#2f3a44'; x.fillRect(10, 10, 44, 50);
    x.fillStyle = 'rgba(165,190,210,.5)'; x.fillRect(10, 10, 44, 18);
    x.fillStyle = '#e9e3d4'; x.fillRect(30, 10, 4, 50); x.fillRect(10, 32, 44, 3);
  });
}

// ------------------------------------------------------------------ B · balcons, oriels, stores
// cands : fenêtres du shader { x, y, z, nx, nz, tx, tz, fl, k, shop, bh, wt, top, zn }
export function buildBalconies60(cands, strips) {
  if (!BAT60.B || !cands || !cands.length) return null;
  const low = QKEY === 'low', med = QKEY === 'medium';
  const g = new THREE.Group(), m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), qt = new THREE.Quaternion(), ax = new THREE.Vector3(1, 0, 0);
  const place = (mesh, i, c, off, up, scl, tilt = 0) => {
    X.set(c.tx, 0, c.tz); Z.set(c.nx, 0, c.nz); m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4);
    if (tilt) q.multiply(qt.setFromAxisAngle(ax, tilt));
    p.set(c.x + c.nx * off, c.y + up, c.z + c.nz * off); s.set(...scl); mesh.setMatrixAt(i, m4.compose(p, q, s));
  };
  // les mêmes familles d'immeubles que facades.js, pour ne jamais doubler un balcon existant
  const isoBal = c => (c.bh * 3.7 % 1) < .5, stripB = c => !isoBal(c) && hash(c.bh * 5.9 + .3) < .45;
  const ord = cands.filter(c => !c.shop && c.zn !== CITY_STREET.flon && !stripB(c) && c.wt - c.top > .9)
    .sort((a, b) => (a.x * a.x + a.z * a.z) - (b.x * b.x + b.z * b.z));
  const plane = c => c.bh + '|' + Math.round(c.nx * 50) + '|' + Math.round(c.nz * 50) + '|' + Math.round((c.x * c.nx + c.z * c.nz) * 2);
  const seen = new Set(), noble = new Map(), french = [], byPlane = new Map();
  for (const c of ord) {
    const key = Math.round(c.x * 2) + ',' + Math.round(c.y * 2) + ',' + Math.round(c.z * 2); if (seen.has(key)) continue; seen.add(key);
    const pk = plane(c);
    const nineteen = c.zn === CITY_STREET.avenue || (c.zn === CITY_STREET.residential || c.zn === CITY_STREET.plain) && hash(c.bh * 1.9 + .4) < .55;
    if (nineteen && !isoBal(c)) {
      // immeuble 1900 : balcon filant en fer forgé à l'étage noble (1er), parfois aussi au 3e
      if (c.fl === 1 || (c.fl === 3 && hash(c.bh * 6.1) < .5)) { const k = pk + '|' + c.fl; let r = noble.get(k); if (!r) noble.set(k, r = []); r.push(c); }
      if (hash(c.bh * 8.3) < .4) { let r = byPlane.get(pk); if (!r) byPlane.set(pk, r = []); r.push(c); }
    } else if ((c.zn === CITY_STREET.oldTown || c.zn === CITY_STREET.cite) && !isoBal(c) && c.fl >= 1 && c.fl <= 4 && hash(c.bh * 3.3 + c.k * .7) < .45) {
      french.push(c); // balconnet : simple garde-corps devant une porte-fenêtre
    }
  }
  // balcons de l'étage noble : travées voisines regroupées
  const runs = [];
  for (const r of noble.values()) {
    r.sort((a, b) => a.k - b.k); let s0 = 0;
    for (let i = 1; i <= r.length; i++) { if (i < r.length && r[i].k === r[i - 1].k + 1) continue; if (i - s0 >= 2) runs.push(r.slice(s0, i)); s0 = i; }
  }
  const maxRun = low ? 150 : med ? 600 : 1400; if (runs.length > maxRun) runs.length = maxRun;
  const iron = ironTex();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e1f22, metalness: .6, roughness: .5, alphaMap: iron, alphaTest: .5, side: THREE.DoubleSide });
  ironMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_INSTANCING\nvAlphaMapUv.x*=max(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz))/1.1;\n#endif'); };
  ironMat.customProgramCacheKey = () => 'iron60';
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd2cab4, roughness: .9 });
  if (runs.length) {
    const slab = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stoneMat, runs.length);
    const front = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), ironMat, runs.length);
    const ends = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2), ironMat, runs.length * 2);
    // consoles en pierre sous la dalle
    const cons = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stoneMat, runs.length * 2);
    runs.forEach((st, i) => {
      const a = st[0], b = st[st.length - 1], w = st.length * FCW + .2, c = { ...a, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
      const base = -FFH * .25 - .06, dep = .78;
      place(slab, i, c, dep / 2, base, [w, .17, dep]);
      place(front, i, c, dep - .03, base + .52, [w - .04, .92, 1]);
      for (const sd of [-1, 1]) {
        const e = { ...c, x: c.x + c.tx * sd * (w / 2 - .03), z: c.z + c.tz * sd * (w / 2 - .03) };
        place(ends, i * 2 + (sd > 0 ? 1 : 0), e, dep / 2 + .02, base + .52, [1, .92, dep - .06]);
        const f = { ...c, x: c.x + c.tx * sd * (w / 2 - .45), z: c.z + c.tz * sd * (w / 2 - .45) };
        place(cons, i * 2 + (sd > 0 ? 1 : 0), f, .3, base - .32, [.22, .5, .6]);
      }
    });
    slab.castShadow = front.castShadow = !low; slab.receiveShadow = true; g.add(slab, front, ends, cons);
  }
  // balconnets de la vieille ville
  const maxFr = low ? 250 : med ? 1200 : 2600; if (french.length > maxFr) french.length = maxFr;
  if (french.length) {
    const rail = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), ironMat, french.length);
    const sill = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stoneMat, french.length);
    french.forEach((c, i) => { const base = -FFH * .25 - .06; place(rail, i, c, .2, base + .48, [FCW * .5, .82, 1]); place(sill, i, c, .1, base, [FCW * .58, .1, .24]); });
    rail.castShadow = !low; g.add(rail, sill);
  }
  // oriels : deux travées au milieu de la façade, empilés du 1er à l'avant-dernier étage
  const orl = [];
  for (const r of byPlane.values()) {
    const ks = [...new Set(r.filter(c => c.fl === 1).map(c => c.k))].sort((a, b) => a - b); if (ks.length < 4) continue;
    const k0 = ks[(ks.length >> 1) - 1]; if (!ks.includes(k0 + 1)) continue;
    const top = Math.max(...r.map(c => c.fl));
    for (let fl = 1; fl < Math.max(2, top); fl++) {
      const a = r.find(c => c.fl === fl && c.k === k0), b = r.find(c => c.fl === fl && c.k === k0 + 1); if (!a || !b) break;
      orl.push({ ...a, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, last: fl === top - 1 || fl === 1 && top <= 2 });
    }
  }
  const maxOr = low ? 120 : med ? 500 : 1100; if (orl.length > maxOr) orl.length = maxOr;
  if (orl.length) {
    const sideM = new THREE.MeshStandardMaterial({ map: orielSide(), roughness: .8 }), frontM = new THREE.MeshStandardMaterial({ map: orielFront(), roughness: .7 });
    const plainM = new THREE.MeshStandardMaterial({ color: 0xc9c1aa, roughness: .9 });
    const box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [sideM, sideM, plainM, plainM, frontM, plainM], orl.length);
    const capN = orl.filter(o => o.last).length, cap = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x4d4f52, roughness: .6, metalness: .3 }), Math.max(1, capN));
    let ci = 0;
    orl.forEach((c, i) => {
      // centre de l'étage : la fenêtre est à 0,55 FH, l'étage commence 0,55 FH plus bas
      place(box, i, c, .45, -FFH * .05, [2 * FCW - .35, FFH, .9]);
      if (c.last) place(cap, ci++, c, .5, FFH * .45 + .06, [2 * FCW - .15, .12, 1.05]);
    });
    cap.count = ci; box.castShadow = !low; box.receiveShadow = true; g.add(box); if (ci) g.add(cap);
  }
  // stores de toile sur les balcons filants modernes (orange suisse, vert, rayés)
  const aw = [];
  if (strips) for (const st of strips) { const a = st[0]; if (a.zn === CITY_STREET.flon) continue; if (hash(a.bh * 9.7 + a.fl * 1.3) < .62) aw.push(st); }
  if (aw.length) {
    const cols = ['#d9772a', '#c9622a', '#4f7a4a', '#2f6a8a', '#b7472f'];
    const meshes = cols.map(col => { const t = awningTex(col); const m = new THREE.MeshStandardMaterial({ map: t, roughness: .85, side: THREE.DoubleSide });
      m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_INSTANCING\nvMapUv.x*=length(instanceMatrix[0].xyz)/1.6;\n#endif'); };
      m.customProgramCacheKey = () => 'awn60'; return { m, list: [] }; });
    for (const st of aw) meshes[(hash(st[0].bh * 4.7) * cols.length) | 0].list.push(st);
    for (const e of meshes) {
      if (!e.list.length) continue;
      const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5); // toile qui part du mur (z=0) vers l'avant
      const mesh = new THREE.InstancedMesh(geo, e.m, e.list.length);
      const val = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), e.m, e.list.length); // lambrequin
      e.list.forEach((st, i) => {
        const a = st[0], b = st[st.length - 1], w = st.length * FCW + .2, c = { ...a, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
        const top = -FFH * .25 - .06 + FFH - .25, dep = 1.25, tilt = .42;
        place(mesh, i, c, 0, top, [w, 1, dep / Math.cos(tilt)], tilt);
        place(val, i, c, dep, top - Math.tan(tilt) * dep - .12, [w, .24, 1]);
      });
      mesh.castShadow = !low; mesh.receiveShadow = true; g.add(mesh, val);
    }
  }
  scene.add(g);
  BAT60.where = { noble: runs.slice(0, 6).map(r => [r[0].x | 0, r[0].z | 0, Math.atan2(-r[0].nx, -r[0].nz).toFixed(2)]), oriel: orl.slice(0, 6).map(o => [o.x | 0, o.z | 0, Math.atan2(-o.nx, -o.nz).toFixed(2)]) };
  BAT60.stats.balcons = { noble: runs.length, balconnets: french.length, oriels: orl.length, stores: aw.length };
  return { group: g, ...BAT60.stats.balcons };
}

// ------------------------------------------------------------------ C · lucarnes
// T : triangles de toit de world.js (12 valeurs : bid, a, b, c, pente, hash)
export function buildDormers60(T, zoneAt) {
  if (!BAT60.C || !T || !T.length) return null;
  const low = QKEY === 'low', max = low ? 260 : QKEY === 'medium' ? 1100 : 2400;
  const N = 12, planes = new Map();
  for (let o = 0; o < T.length; o += N) {
    if (!T[o + 10]) continue;
    const ax = T[o + 1], ay = T[o + 2], az = T[o + 3], bx = T[o + 4], by = T[o + 5], bz = T[o + 6], cx = T[o + 7], cy = T[o + 8], cz = T[o + 9];
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const l = Math.hypot(nx, ny, nz); if (l < 1e-6) continue; nx /= l; ny /= l; nz /= l; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    if (ny < .45 || ny > .9) continue; // pente entre ~25° et ~63°
    const key = T[o] + '|' + Math.round(nx * 12) + '|' + Math.round(nz * 12) + '|' + Math.round((nx * ax + ny * ay + nz * az) * 2);
    let e = planes.get(key); if (!e) planes.set(key, e = { n: [nx, ny, nz], d: nx * ax + ny * ay + nz * az, tris: [], y0: 1e9, y1: -1e9, bid: T[o] });
    e.tris.push([ax, az, bx, bz, cx, cz]); e.y0 = Math.min(e.y0, ay, by, cy); e.y1 = Math.max(e.y1, ay, by, cy);
  }
  const inTri = (t, x, z) => { const [ax, az, bx, bz, cx, cz] = t, d1 = (x - bx) * (az - bz) - (ax - bx) * (z - bz), d2 = (x - cx) * (bz - cz) - (bx - cx) * (z - cz), d3 = (x - ax) * (cz - az) - (cx - ax) * (z - az); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
  const list = [];
  for (const e of planes.values()) {
    const rise = e.y1 - e.y0; if (rise < 2.8) continue;
    const [nx, ny, nz] = e.n, hn = Math.hypot(nx, nz), dx = nx / hn, dz = nz / hn, tx = -dz, tz = dx;
    const mx = e.tris[0][0], mz = e.tris[0][1];
    const zn = zoneAt ? zoneAt(mx, mz) : CITY_STREET.oldTown;
    if (zn === CITY_STREET.flon || zn === CITY_STREET.residential && hash(e.bid * 2.9) > .25 || zn === CITY_STREET.plain) continue;
    let u0 = 1e9, u1 = -1e9; for (const t of e.tris) for (let k = 0; k < 6; k += 2) { const u = t[k] * tx + t[k + 1] * tz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); }
    if (u1 - u0 < 5) continue;
    const y = e.y0 + Math.min(1.6, rise * .32), w = (e.d - ny * y) / hn, step = hash(e.bid * 1.7) < .5 ? FCW * 2 : FCW * 1.5;
    const n = Math.floor((u1 - u0 - 2.4) / step); if (n < 1) continue;
    const off = (u1 - u0 - (n - 1) * step) / 2;
    for (let i = 0; i < n; i++) {
      const u = u0 + off + i * step, x = u * tx + w * dx, z = u * tz + w * dz;
      // la lucarne entière (et l'arrière de son toit) doit rester sur ce pan
      let ok = false; for (const t of e.tris) if (inTri(t, x, z)) { ok = true; break; } if (!ok) continue;
      let ok2 = false; const bx = x - dx * 1.6, bz = z - dz * 1.6; for (const t of e.tris) if (inTri(t, bx, bz)) { ok2 = true; break; } if (!ok2) continue;
      let ok3 = 0; for (const sd of [-1, 1]) for (const t of e.tris) if (inTri(t, x + tx * sd * .9, z + tz * sd * .9)) { ok3++; break; } if (ok3 < 2) continue;
      list.push({ x, y, z, dx, dz, tx, tz, slope: Math.acos(ny), h: hash(e.bid * 3.1) });
    }
  }
  list.sort((a, b) => (a.x * a.x + a.z * a.z) - (b.x * b.x + b.z * b.z)); if (list.length > max) list.length = max;
  if (!list.length) return null;
  const g = new THREE.Group(), m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  // corps : le front est à z=0, il s'enfonce vers l'arrière dans le toit
  const body = new THREE.BoxGeometry(1.6, 2, 2.6).translate(0, .75, -1.3);
  const roofG = (() => { // toit à deux pans de la lucarne (prisme)
    const sh = new THREE.Shape(); sh.moveTo(-1.02, 0); sh.lineTo(1.02, 0); sh.lineTo(0, .75); sh.lineTo(-1.02, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false }); geo.translate(0, 1.72, -2.85); return geo; })();
  const win = new THREE.PlaneGeometry(1.1, 1.25).translate(0, .9, .015);
  const plaster = new THREE.MeshStandardMaterial({ color: 0xe6dfcf, roughness: .9 });
  const roofM = new THREE.MeshStandardMaterial({ color: 0x7a4a36, roughness: .85 }), slateM = new THREE.MeshStandardMaterial({ color: 0x4a4c52, roughness: .7 });
  const winM = new THREE.MeshStandardMaterial({ map: dormerWin(), roughness: .3 });
  const tiles = list.filter(d => d.h < .78), slates = list.filter(d => d.h >= .78);
  const set = (mesh, L, f) => { L.forEach((d, i) => { X.set(d.tx, 0, d.tz); Z.set(d.dx, 0, d.dz); m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4); p.set(d.x, d.y - .12, d.z); mesh.setMatrixAt(i, m4.compose(p, q, s)); }); mesh.castShadow = QKEY !== 'low'; mesh.receiveShadow = true; g.add(mesh); };
  set(new THREE.InstancedMesh(body, plaster, list.length), list);
  set(new THREE.InstancedMesh(win, winM, list.length), list);
  if (tiles.length) set(new THREE.InstancedMesh(roofG, roofM, tiles.length), tiles);
  if (slates.length) set(new THREE.InstancedMesh(roofG, slateM, slates.length), slates);
  scene.add(g);
  BAT60.stats.lucarnes = list.length;
  return { group: g, count: list.length };
}
