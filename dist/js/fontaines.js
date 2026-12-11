// v54 : fontaines vaudoises détaillées (Palud, Riponne, Cathédrale, Saint-François, places, Villeneuve, Profesia).
// Tout est construit ici en géométrie procédurale (aucun modèle externe) : bassins octogonaux ou rectangulaires
// en calcaire jaune à moulures, cerclages en fer, colonne à chapiteau, goulots en laiton, barre à seaux,
// couronne de géraniums, plaque « Eau potable », statue de la Justice peinte, pinacles néo-gothiques,
// eau animée (rides, reflets, filets d'eau qui coulent, gouttes et éclaboussures calculées par la carte graphique).
// Les pièces d'une fontaine sont fusionnées par matériau (peu d'appels de dessin sur téléphone) et la fontaine
// n'est dessinée qu'à moins de 260 m. On ne peut pas la traverser, on peut s'y abriter (couvert) et y boire.
import { THREE, scene, camera, QKEY } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S } from './game.js';

const LOW = QKEY === 'low';
export const FONT = { list: [], n: 0 };
const T = { value: 0 }; // temps partagé par toutes les eaux
let lastT = performance.now();
const tickTime = () => { const n = performance.now(); if (n !== lastT) { T.value += Math.min(.1, (n - lastT) / 1000); lastT = n; } };

// ------------------------------------------------------------------ textures (pierre calcaire, normales)
function noiseCanvas(N, fn) { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N); fn(d.data, N); x.putImageData(d, 0, 0); return c; }
function vnoise(N, seed, oct) { // bruit de valeur périodique (raccord sans couture)
  const H = new Float32Array(N * N), rnd = (i, j, s) => { const v = Math.sin((i * 127.1 + j * 311.7 + s * 74.7)) * 43758.5453; return v - Math.floor(v); };
  for (let o = 0; o < oct; o++) { const f = 4 << o, a = 1 / (1 << o);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = x / N * f, fy = y / N * f, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const g = (i, j) => rnd(((i % f) + f) % f, ((j % f) + f) % f, seed + o * 13);
      H[y * N + x] += a * ((g(ix, iy) * (1 - sx) + g(ix + 1, iy) * sx) * (1 - sy) + (g(ix, iy + 1) * (1 - sx) + g(ix + 1, iy + 1) * sx) * sy); } }
  let mn = 1e9, mx = -1e9; for (const v of H) { mn = Math.min(mn, v); mx = Math.max(mx, v); } for (let i = 0; i < H.length; i++) H[i] = (H[i] - mn) / (mx - mn); return H;
}
let STONE_TEX = null;
function stoneTex() {
  if (STONE_TEX) return STONE_TEX;
  const N = LOW ? 128 : 256, h = vnoise(N, 3, 5), p = vnoise(N, 9, 3);
  const col = noiseCanvas(N, (d, N) => { for (let i = 0; i < N * N; i++) { const v = h[i], pit = p[i] > .82 ? .78 : 1, k = (.84 + v * .22) * pit; // calcaire jaune d'Hauterive
    d[i * 4] = 214 * k; d[i * 4 + 1] = 196 * k; d[i * 4 + 2] = 150 * k * (.95 + p[i] * .08); d[i * 4 + 3] = 255; } });
  const nor = noiseCanvas(N, (d, N) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const H = (a, b) => h[((b + N) % N) * N + ((a + N) % N)] + (p[((b + N) % N) * N + ((a + N) % N)] > .82 ? -.25 : 0);
    let nx = (H(x - 1, y) - H(x + 1, y)) * 2.2, ny = (H(x, y - 1) - H(x, y + 1)) * 2.2; const l = Math.hypot(nx, ny, 1); const i = (y * N + x) * 4;
    d[i] = (nx / l * .5 + .5) * 255; d[i + 1] = (ny / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255; } });
  const mk = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return STONE_TEX = { map: mk(col, true), normalMap: mk(nor, false) };
}
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const st = stoneTex();
  MATS = {
    stone: new THREE.MeshStandardMaterial({ map: st.map, normalMap: st.normalMap, normalScale: new THREE.Vector2(.9, .9), vertexColors: true, roughness: .86, metalness: 0 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: .5, metalness: .35, vertexColors: true }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc89a48, roughness: .38, metalness: .45, vertexColors: true }),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .15 }),
    leaf: new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0 }),
    plaque: null,
  };
  // plaque émaillée « Eau potable » (bleu et blanc, comme les plaques des fontaines vaudoises)
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, 256, 96); x.strokeStyle = '#1f3f8a'; x.lineWidth = 8; x.strokeRect(6, 6, 244, 84);
  x.fillStyle = '#1f3f8a'; x.font = 'bold 34px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('EAU POTABLE', 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; MATS.plaque = new THREE.MeshStandardMaterial({ map: t, roughness: .35, metalness: .1 });
  return MATS;
}

// ------------------------------------------------------------------ géométrie : prisme mouluré (bassin octogonal, pilier carré…)
// profile : [[rayon, y], …] de bas en haut (ou de l'extérieur vers l'intérieur) ; n côtés ; sx/sz : étirement (bassin rectangulaire)
// arêtes vives entre les faces, moulures lisses le long du profil ; couleurs de sommet : salissures (col(y))
function prism(profile, n, o = {}) {
  const sx = o.sx || 1, sz = o.sz || 1, ph = o.ph ?? Math.PI / n, col = o.col || (() => 1), smooth = !!o.smooth;
  const pos = [], nor = [], uv = [], cl = [], idx = [];
  // longueurs le long du profil (pour les uv) et normales du profil
  const L = [0]; for (let i = 1; i < profile.length; i++) L.push(L[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const pn = profile.map((p, i) => { const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; return [ty / l, -tx / l]; });
  const corner = k => { const a = ph + k / n * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; };
  const R = 1 / Math.cos(Math.PI / n); // rayon des coins pour que « rayon » soit la distance au milieu des faces
  const faces = smooth ? 1 : n, segs = smooth ? n : 1;
  for (let f = 0; f < faces; f++) {
    const base = pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const k = smooth ? s : f + s, [cx, cz] = corner(k), mid = smooth ? [cx, cz] : (() => { const a = ph + (f + .5) / n * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; })();
      for (let i = 0; i < profile.length; i++) {
        const [r, y] = profile[i], rr = smooth ? r : r * R;
        pos.push(cx * rr * sx, y, cz * rr * sz);
        const [nx, ny] = pn[i]; let mx = mid[0] * nx / sx, mz = mid[1] * nx / sz; const l = Math.hypot(mx, ny, mz) || 1; nor.push(mx / l, ny / l, mz / l);
        uv.push((smooth ? s / n * Math.PI * 2 * r : (s ? 1 : 0) * 2 * r * Math.tan(Math.PI / n) * Math.max(sx, sz)) * 1.3, L[i] * 1.3);
        const c = col(y, r); cl.push(c, c, c);
      }
    }
    const P = profile.length;
    for (let s = 0; s < segs; s++) for (let i = 0; i < P - 1; i++) { const a = base + s * P + i, b = base + (s + 1) * P + i; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx);
  return g;
}
// prépare une géométrie quelconque pour la fusion (couleur, uv, index), puis la place
function prep(g, m, c = 0xffffff) {
  if (!g.index) { const a = []; for (let i = 0; i < g.getAttribute('position').count; i++) a.push(i); g.setIndex(a); }
  const n = g.getAttribute('position').count;
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.getAttribute('color')) { const cc = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); }
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  if (m) g.applyMatrix4(m);
  return g;
}
const M4 = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
const smooth = (profile, n = 16) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, .0001), y)), n);

// ------------------------------------------------------------------ eau : surface (rides, Fresnel, soleil), filets, gouttes
let SUN = null, FOGC = new THREE.Color(0xa8b8c8);
function sunDir() { if (!SUN) scene.traverse(o => { if (!SUN && o.isDirectionalLight) SUN = o; }); return SUN; }
const waterUni = () => ({ uT: T, uSun: { value: new THREE.Vector3(.3, .8, .2) }, uSky: { value: new THREE.Color(0x9ab8d8) }, uImp: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uNI: { value: 0 }, uDeep: { value: new THREE.Color(0x2f6e6a) }, uFrz: { value: 0 } });
function waterMat() {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), fog: true, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; varying vec2 vL;
      #include <fog_pars_vertex>
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vL=position.xz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uT; uniform vec3 uSun; uniform vec3 uSky; uniform vec3 uDeep; uniform vec3 uImp[4]; uniform int uNI; uniform float uFrz; varying vec3 vW; varying vec2 vL;
      #include <fog_pars_fragment>
      void main(){
        vec2 g=vec2(0.);
        for(int i=0;i<4;i++){ if(i>=uNI) break; vec2 d=vL-uImp[i].xz; float r=length(d)+1e-3; float w=cos(r*34.-uT*9.)*exp(-r*2.2)*.9; g+=d/r*w; }
        g+=vec2(sin(vL.x*7.+uT*1.3)+sin((vL.x+vL.y)*11.-uT*1.7), cos(vL.y*8.-uT*1.1)+sin((vL.y-vL.x)*13.+uT*2.1))*.05;
        g*=1.-uFrz*.9;
        vec3 n=normalize(vec3(-g.x*.35,1.,-g.y*.35)); vec3 v=normalize(cameraPosition-vW);
        float fr=.06+.94*pow(1.-max(dot(n,v),0.),4.);
        vec3 r=reflect(-v,n); float sp=pow(max(dot(r,normalize(uSun)),0.),180.)*2.5;
        vec3 col=mix(uDeep*(1.+.25*(g.x+g.y)),uSky,fr)+vec3(1.,.95,.85)*sp;
        col=mix(col,vec3(.82,.9,.96),uFrz*.85);
        gl_FragColor=vec4(col,mix(.72,.96,fr));
        #include <fog_fragment>
      }`,
  });
}
function streamMat() {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uFrz: { value: 0 }, uA: { value: 1 } }]), fog: true, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vU; varying vec3 vN; varying vec3 vV;
      #include <fog_pars_vertex>
      void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uT; uniform float uFrz; uniform float uA; varying vec2 vU; varying vec3 vN; varying vec3 vV;
      #include <fog_pars_fragment>
      void main(){ float e=1.-abs(dot(vN,vV)); float s=.55+.25*sin(vU.x*55.-uT*26.)+.2*sin(vU.x*23.-uT*17.+vU.y*6.28);
        float a=clamp(.35+e*.5,0.,1.)*mix(s,1.,uFrz)*smoothstep(0.,.04,vU.x);
        gl_FragColor=vec4(mix(vec3(.86,.94,1.),vec3(.92,.97,1.),e),a*.85*uA);
        #include <fog_fragment>
      }`,
  });
}
function dropsMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: T, uPx: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aS; uniform float uT; uniform float uPx; varying float vA;
      void main(){ float ph=fract(uT*(1.1+aS.w*.8)+aS.z); float a=aS.x*6.2832, sp=.35+aS.y*.9;
        vec3 p=position+vec3(cos(a)*sp*ph*.45, (1.6+aS.y*1.2)*ph-4.9*ph*ph*.9, sin(a)*sp*ph*.45);
        vA=(1.-ph)*.8; vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*clamp(26./-mv.z,1.,7.); }`,
    fragmentShader: `varying float vA; void main(){ vec2 d=gl_PointCoord-.5; float r=dot(d,d); if(r>.25) discard; gl_FragColor=vec4(.9,.96,1.,vA*(1.-r*4.)); }`,
  });
}
// filet d'eau : parabole du bec jusqu'à la surface ; renvoie le point d'impact
function streamGeo(p0, dir, v0, yEnd, r = .024) {
  const pts = [], g = 9.81; let t = 0, p = p0.clone();
  for (let i = 0; i < 40 && p.y > yEnd; i++) { t += .018; p = new THREE.Vector3(p0.x + dir.x * v0 * t, p0.y - g * t * t / 2, p0.z + dir.z * v0 * t); pts.push(p); }
  pts.unshift(p0.clone()); pts[pts.length - 1].y = yEnd;
  const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, Math.max(8, pts.length), r, LOW ? 5 : 7, false);
  // le filet s'élargit un peu en tombant
  const pa = geo.getAttribute('position'), uvA = geo.getAttribute('uv');
  for (let i = 0; i < pa.count; i++) { const u = uvA.getX(i), c = curve.getPointAt(Math.min(1, u)); const k = 1 + u * .5; pa.setXYZ(i, c.x + (pa.getX(i) - c.x) * k, pa.getY(i), c.z + (pa.getZ(i) - c.z) * k); }
  return { geo, hit: pts[pts.length - 1] };
}
function dropsGeo(imps) {
  const N = LOW ? 10 : 22, pos = [], s = [];
  for (const p of imps) for (let i = 0; i < N; i++) { pos.push(p.x, p.y, p.z); s.push(Math.random(), Math.random(), Math.random(), Math.random()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4)); return g;
}

// ------------------------------------------------------------------ pièces décoratives
// salissures de la pierre : plus sombre et verdâtre près du sol et sous la ligne d'eau
const dirt = (y0, wl) => (y, r) => { let c = 1; if (y < y0 + .25) c *= Math.max(.55, .72 + (y - y0) / .25 * .28); if (wl !== undefined && y < wl && y > wl - .5) c *= .82; return c; };
function geraniums(par, ring, n, y, seed = 1) { // couronne de géraniums (fleurs rouges/roses, feuilles vertes)
  if (LOW) n = Math.ceil(n * .5);
  const m = mats(), leafG = new THREE.IcosahedronGeometry(.13, 0), flG = new THREE.IcosahedronGeometry(.075, 0);
  const lv = new THREE.InstancedMesh(leafG, m.leaf, n * 2), fl = new THREE.InstancedMesh(flG, m.leaf, n * 3), o = new THREE.Object3D(), c = new THREE.Color();
  const reds = [0xd8202a, 0xe83a4a, 0xc81a5a, 0xf06a8a, 0xd02a2a];
  let r = seed; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 + rnd() * .3, rr = ring + (rnd() - .3) * .12; o.position.set(Math.cos(a) * rr, y + rnd() * .12, Math.sin(a) * rr); o.rotation.set(rnd() * 3, rnd() * 3, 0); o.scale.setScalar(.8 + rnd() * .6); o.updateMatrix(); lv.setMatrixAt(i, o.matrix); lv.setColorAt(i, c.setHex(rnd() < .5 ? 0x2f6a24 : 0x3e7f2c)); }
  for (let i = 0; i < n * 3; i++) { const a = rnd() * Math.PI * 2, rr = ring + (rnd() - .2) * .2; o.position.set(Math.cos(a) * rr, y + .12 + rnd() * .16, Math.sin(a) * rr); o.rotation.set(rnd() * 3, rnd() * 3, 0); o.scale.setScalar(.8 + rnd() * .7); o.updateMatrix(); fl.setMatrixAt(i, o.matrix); fl.setColorAt(i, c.setHex(reds[(rnd() * reds.length) | 0])); }
  lv.castShadow = fl.castShadow = !LOW; lv.computeBoundingSphere(); fl.computeBoundingSphere(); par.add(lv, fl);
}
// statue de la Justice (Palud) : robe bleue à plis, manteau rouge, bandeau, glaive levé, balance dorée
function justice(B, y) {
  const blue = 0x2a4c96, red = 0xa01c1c, gold = 0xd8b04a, skin = 0xe8c6a4, white = 0xf2f0ea, steel = 0xd8dce4;
  const robe = new THREE.LatheGeometry([[.2, 0], [.27, .05], [.24, .35], [.19, .7], [.15, .95], [.13, 1.02], [0, 1.03]].map(([r, h]) => new THREE.Vector2(r, h)), 28);
  const pa = robe.getAttribute('position'); for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i), h = pa.getY(i), a = Math.atan2(z, x), k = 1 + Math.sin(a * 9) * .07 * (1 - h); pa.setX(i, x * k); pa.setZ(i, z * k); } robe.computeVertexNormals();
  B.paint.push(prep(robe, M4(0, y), blue));
  B.paint.push(prep(new THREE.CylinderGeometry(.205, .205, .05, 24), M4(0, y + .62), gold)); // ceinture
  const cape = new THREE.CylinderGeometry(.2, .3, .78, 20, 1, true, Math.PI * .15, Math.PI * .95); B.paint.push(prep(cape, M4(0, y + .58, -.02, Math.PI), red));
  B.paint.push(prep(new THREE.CylinderGeometry(.11, .14, .25, 14), M4(0, y + 1.1), blue)); // buste
  B.paint.push(prep(new THREE.SphereGeometry(.105, 16, 12), M4(0, y + 1.33), skin));
  B.paint.push(prep(new THREE.SphereGeometry(.112, 16, 8, 0, Math.PI * 2, 0, Math.PI * .5), M4(0, y + 1.35, -.01), 0x5a3a1a)); // cheveux
  B.paint.push(prep(new THREE.TorusGeometry(.104, .022, 6, 20), M4(0, y + 1.35, 0, 0, Math.PI / 2), white)); // bandeau
  B.paint.push(prep(new THREE.ConeGeometry(.12, .1, 16, 1, true), M4(0, y + 1.47), gold)); // couronne
  // bras droit levé + glaive
  B.paint.push(prep(new THREE.CylinderGeometry(.035, .045, .42, 8), M4(.2, y + 1.28, 0, 0, 0, -.5), blue));
  B.paint.push(prep(new THREE.SphereGeometry(.04, 8, 6), M4(.3, y + 1.47), skin));
  B.paint.push(prep(new THREE.BoxGeometry(.035, .78, .012), M4(.3, y + 1.92), steel));
  B.paint.push(prep(new THREE.BoxGeometry(.2, .03, .04), M4(.3, y + 1.52), gold));
  B.paint.push(prep(new THREE.SphereGeometry(.025, 8, 6), M4(.3, y + 1.45), gold));
  // bras gauche tendu + balance
  B.paint.push(prep(new THREE.CylinderGeometry(.035, .045, .4, 8), M4(-.25, y + 1.12, 0, 0, 0, 1.2), blue));
  B.paint.push(prep(new THREE.SphereGeometry(.04, 8, 6), M4(-.43, y + 1.2), skin));
  B.paint.push(prep(new THREE.BoxGeometry(.44, .022, .022), M4(-.43, y + 1.24), gold));
  for (const k of [-1, 1]) { const x = -.43 + k * .21; for (const d of [[-.04, 0], [.04, 0], [0, .04], [0, -.04]]) B.paint.push(prep(new THREE.CylinderGeometry(.003, .003, .24, 3), M4(x + d[0] / 2, y + 1.12, d[1] / 2, 0, d[1] * 3, -d[0] * 3), gold));
    B.paint.push(prep(new THREE.SphereGeometry(.07, 14, 6, 0, Math.PI * 2, Math.PI * .6, Math.PI * .4), M4(x, y + 1.07), gold)); }
}
// pinacle néo-gothique (Villeneuve) : flèche hexagonale, clochetons et crochets
function gothic(B, y, wl) {
  const c = dirt(0, wl);
  B.stone.push(prep(prism([[.3, y], [.3, y + .15], [.24, y + .25], [.22, y + 1.9], [.3, y + 2], [.3, y + 2.12], [.18, y + 2.2]], 6, { col: c }), null));
  B.stone.push(prep(prism([[.2, y + 2.2], [.02, y + 3.6]], 6, { col: c }), null));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6, x = Math.cos(a) * .3, z = Math.sin(a) * .3;
    B.stone.push(prep(prism([[.05, 0], [.05, .3], [.004, .75]], 4, { col: c }), M4(x, y + 2.12, z)));
    for (let k = 0; k < 4; k++) { const h = y + 2.4 + k * .28, rr = .19 * (1 - (h - y - 2.2) / 1.4) + .03; B.stone.push(prep(new THREE.BoxGeometry(.06, .05, .06), M4(Math.cos(a) * rr, h, Math.sin(a) * rr, -a, .4))); } }
  B.stone.push(prep(smooth([[.0, 0], [.07, .05], [.04, .14], [.0, .2]], 8), M4(0, y + 3.58)));
  // arcatures du fût
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * Math.PI * 2 + Math.PI / 6; B.stone.push(prep(new THREE.TorusGeometry(.08, .012, 4, 10, Math.PI), M4(Math.cos(a) * .215, y + 1.5, Math.sin(a) * .215, -a + Math.PI / 2))); }
}

// ------------------------------------------------------------------ la fontaine
// style : 'justice' | 'classique' | 'gothique' | 'auge' (bassin rectangulaire, pilier au bout) | 'vasque' (Profesia, bassin rond et vasque)
export function buildFountain(par, x, y, z, o = {}) {
  const m = mats(), style = o.style || 'classique', B = { stone: [], iron: [], brass: [], paint: [] };
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = o.rot || 0; g.name = 'fontaine ' + style; par.add(g);
  const r = o.r || 1.8, round = style === 'vasque', sides = round ? 32 : style === 'gothique' ? 6 : style === 'auge' ? 4 : 8;
  const sx = style === 'auge' ? 1.55 : 1, sz = style === 'auge' ? .72 : 1;
  const H = round ? .62 : .78, WL = H - .1, wall = .16; // hauteur du bord, ligne d'eau
  // marches (dalle de calcaire autour, deux degrés pour les grandes fontaines)
  const sl = Math.max(0, Math.min(1.2, o.slope || 0)); // rue en pente : le socle rattrape la dénivellation
  const steps = r > 1.7 && !round ? [[r + .75, -.3], [r + .75, .12 + sl * .5], [r + .45, .12 + sl * .5], [r + .45, .22 + sl]] : [[r + .4, -.3], [r + .4, .1 + sl]];
  B.stone.push(prep(prism([...steps, [0, steps[steps.length - 1][1]]], sides, { sx, sz, col: dirt(0), smooth: round }), null));
  const y0 = steps[steps.length - 1][1];
  // bassin : socle évasé, paroi légèrement fruitée, boudin et lèvre du bord, paroi intérieure, fond
  const prof = [[r + .12, y0], [r + .12, y0 + .1], [r + .02, y0 + .16], [r, y0 + H - .16], [r + .05, y0 + H - .12], [r + .07, y0 + H - .06], [r + .04, y0 + H], [r - wall + .02, y0 + H + .01], [r - wall, y0 + H - .04], [r - wall - .02, y0 + .12], [0, y0 + .12]];
  B.stone.push(prep(prism(prof, sides, { sx, sz, col: dirt(y0, y0 + WL), smooth: round }), null));
  const rIn = r - wall - .02;
  if (!round) { // cerclage de fer et ferrures d'angle, typiques des fontaines vaudoises
    B.iron.push(prep(prism([[r + .015, y0 + H - .34], [r + .015, y0 + H - .28]], sides, { sx, sz }), null));
    for (let k = 0; k < sides; k++) { const a = Math.PI / sides + k / sides * Math.PI * 2, R = (r + .02) / Math.cos(Math.PI / sides); B.iron.push(prep(new THREE.BoxGeometry(.05, H - .2, .05), M4(Math.cos(a) * R * sx, y0 + H / 2, Math.sin(a) * R * sz, -a)));
      B.iron.push(prep(new THREE.SphereGeometry(.025, 6, 4), M4(Math.cos(a) * (R + .02) * sx, y0 + H - .31, Math.sin(a) * (R + .02) * sz))); }
    // panneaux moulurés (cadre en relief) sur chaque face
    const R = r / Math.cos(Math.PI / sides), cAt = k => { const a = Math.PI / sides + k / sides * Math.PI * 2; return [Math.cos(a) * R * sx, Math.sin(a) * R * sz]; };
    for (let k = 0; k < sides; k++) { const [ax, az] = cAt(k), [bx, bz] = cAt(k + 1), mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
      const nx = mz === 0 && mx === 0 ? 0 : mx / Math.hypot(mx, mz), nz = mz / Math.hypot(mx, mz), pw = len * .72, ph2 = (H - .5) * .8, yc = y0 + .16 + (H - .5) / 2 + .06;
      const fr = (u, v, w, h) => B.stone.push(prep(new THREE.BoxGeometry(w, h, .05), M4(mx + nx * .015 + Math.cos(ang) * u, yc + v, mz + nz * .015 + Math.sin(ang) * u, -ang)));
      fr(0, ph2 / 2, pw, .045); fr(0, -ph2 / 2, pw, .045); fr(-pw / 2, 0, .045, ph2 + .045); fr(pw / 2, 0, .045, ph2 + .045);
      if (k === 0 && o.year) { const c = document.createElement('canvas'); c.width = 128; c.height = 48; const x2 = c.getContext('2d'); x2.fillStyle = 'rgba(70,55,30,.85)'; x2.font = 'bold 34px Georgia,serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText(o.year, 64, 26);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const yr = new THREE.Mesh(new THREE.PlaneGeometry(.5, .19), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); yr.position.set(mx + nx * .03, yc, mz + nz * .03); yr.rotation.y = Math.atan2(nx, nz); g.add(yr); } }
  } else { B.stone.push(prep(new THREE.TorusGeometry(r + .05, .06, 6, 40), M4(0, y0 + H - .02, 0, 0, Math.PI / 2))); }
  // eau
  const wGeo = round ? new THREE.CircleGeometry(rIn, 40) : (() => { const s = new THREE.Shape(), R = rIn / Math.cos(Math.PI / sides); for (let k = 0; k <= sides; k++) { const a = Math.PI / sides + k / sides * Math.PI * 2; const px = Math.cos(a) * R * sx, pz = -Math.sin(a) * R * sz; k ? s.lineTo(px, pz) : s.moveTo(px, pz); } return new THREE.ShapeGeometry(s); })();
  wGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(wGeo, waterMat()); water.position.y = y0 + WL; water.renderOrder = 2; g.add(water);
  // colonne (au centre, ou au bout du bassin pour l'auge)
  const cx = style === 'auge' ? -(r * sx - .05) : 0, colTop = y0 + (style === 'justice' ? 2.7 : style === 'gothique' ? 1.75 : round ? 1.0 : 2.3);
  const spouts = [], extra = [];
  if (style === 'vasque') {
    B.stone.push(prep(smooth([[.55, y0 + .1], [.45, y0 + .3], [.32, y0 + .5], [.26, y0 + 1.2], [.34, y0 + 1.3], [.22, y0 + 1.4]], 20), null));
    B.stone.push(prep(smooth([[.2, y0 + 1.38], [.9, y0 + 1.5], [1.25, y0 + 1.75], [1.3, y0 + 1.85], [1.18, y0 + 1.86], [.9, y0 + 1.68], [0, y0 + 1.68]], 32), null));
    B.stone.push(prep(smooth([[.12, y0 + 1.68], [.1, y0 + 2.1], [.2, y0 + 2.2], [.24, y0 + 2.32], [.12, y0 + 2.45], [0, y0 + 2.46]], 16), null));
    const top = new THREE.Mesh(new THREE.CircleGeometry(1.17, 32).rotateX(-Math.PI / 2), waterMat()); top.position.y = y0 + 1.8; top.renderOrder = 2; g.add(top); FONT._top = top;
    // nappe qui déborde de la vasque (rideau d'eau) et jet central
    const cur = new THREE.CylinderGeometry(1.3, 1.42, 1.2, 40, 6, true); const pc = cur.getAttribute('position'); for (let i = 0; i < pc.count; i++) { const t = (pc.getY(i) + .6) / 1.2; const k = 1 + (1 - t) * (1 - t) * .12; pc.setX(i, pc.getX(i) * k); pc.setZ(i, pc.getZ(i) * k); }
    const curtain = new THREE.Mesh(cur, streamMat()); curtain.position.y = y0 + 1.25; curtain.renderOrder = 3; curtain.material.uniforms.uA.value = .5; g.add(curtain); extra.push(curtain);
    spouts.push({ p: new THREE.Vector3(0, y0 + 2.46, 0), d: new THREE.Vector3(0, 0, 0), v: 0, jet: true });
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + .4; spouts.push({ imp: new THREE.Vector3(Math.cos(a) * 1.45, y0 + WL, Math.sin(a) * 1.45) }); }
  } else {
    const cy = y0 + .12, sideN = style === 'gothique' ? 6 : style === 'justice' ? 8 : 4, w = style === 'auge' ? .3 : .34;
    if (style !== 'gothique') {
      const cp = [[w + .1, cy], [w + .1, cy + .18], [w + .04, cy + .26], [w, cy + .34], [w - .03, colTop - .45], [w + .02, colTop - .38], [w + .02, colTop - .3], [w + .1, colTop - .24], [w + .14, colTop - .14], [w + .14, colTop], [w - .08, colTop + .02]];
      B.stone.push(prep(prism(cp, sideN, { col: dirt(y0, y0 + WL), ph: sideN === 4 ? Math.PI / 4 : Math.PI / sideN }), M4(cx, 0, 0)));
      // couronnement : boule et pomme de pin, ou socle de statue
      if (style === 'justice') { B.stone.push(prep(prism([[.36, colTop], [.36, colTop + .1], [.3, colTop + .14], [.3, colTop + .3], [.38, colTop + .36], [.38, colTop + .42]], 8, { col: dirt(-9) }), null)); justice(B, colTop + .42); }
      else { B.stone.push(prep(smooth([[0, colTop], [.2, colTop + .02], [.24, colTop + .12], [.12, colTop + .2], [.17, colTop + .38], [.2, colTop + .5], [.15, colTop + .62], [.05, colTop + .7], [0, colTop + .72]], 18), M4(cx, 0, 0)));
        B.brass.push(prep(new THREE.SphereGeometry(.08, 10, 8), M4(cx, colTop + .78, 0))); }
      // plaque « Eau potable » sur la face avant du pilier
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(.42, .16), m.plaque); pl.position.set(cx + (style === 'auge' ? w + .005 : 0), cy + 1.55, style === 'auge' ? 0 : w + .006); if (style === 'auge') pl.rotation.y = Math.PI / 2; g.add(pl);
    } else gothic(B, cy, y0 + WL);
    // goulots en laiton : rosace contre le pilier, tuyau courbé, embouchure évasée
    const nS = style === 'auge' ? 1 : style === 'justice' || r >= 2.2 ? 4 : 2, sy = cy + 1.05, wd = style === 'gothique' ? .24 : w;
    for (let k = 0; k < nS; k++) {
      const a = style === 'auge' ? 0 : (k / nS) * Math.PI * 2 + (nS === 2 ? 0 : Math.PI / 4), dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const base = new THREE.Vector3(cx + dir.x * wd, sy, dir.z * wd), L = style === 'auge' ? .55 : .42;
      const c3 = new THREE.QuadraticBezierCurve3(base, base.clone().addScaledVector(dir, L * .8).setY(sy + .02), base.clone().addScaledVector(dir, L).setY(sy - .1));
      B.brass.push(prep(new THREE.TubeGeometry(c3, 10, .032, 8), null));
      B.brass.push(prep(new THREE.CylinderGeometry(.09, .09, .03, 14), new THREE.Matrix4().lookAt(new THREE.Vector3(), dir, new THREE.Vector3(0, 1, 0)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition(base)));
      const tip = c3.getPoint(1); B.brass.push(prep(new THREE.CylinderGeometry(.05, .034, .07, 10), M4(tip.x, tip.y - .02, tip.z)));
      // barre à seaux en fer sous le goulot
      if (nS <= 2) { const bx = base.clone().addScaledVector(dir, .05), ex = new THREE.Vector3(cx, 0, 0).addScaledVector(dir, (style === 'auge' ? r * sx * 2 - .5 : rIn + .02)); const mid = bx.clone().add(ex).multiplyScalar(.5), len = Math.hypot(ex.x - bx.x, ex.z - bx.z);
        if (len > .6) B.iron.push(prep(new THREE.BoxGeometry(len, .028, .028), M4(mid.x, y0 + H + .22, mid.z, -a))); }
      spouts.push({ p: tip.clone().setY(tip.y - .05), d: dir, v: style === 'auge' ? 1.1 : .85 });
    }
    // géraniums : bac en fer autour du pilier (sauf Justice et gothique), comme sur bien des fontaines du canton
    if (style === 'classique' || style === 'auge') { const yb = cy + 1.75; B.stone.push(prep(smooth([[w + .02, yb], [w + .3, yb + .02], [w + .32, yb + .2], [w + .28, yb + .22], [w + .02, yb + .2]], 20), M4(cx, 0, 0)));
      const fg = new THREE.Group(); fg.position.x = cx; g.add(fg); geraniums(fg, w + .18, sideN * 4, yb + .2, Math.abs((x * 7 + z * 3) | 0) % 100000 + 7); }
  }
  // fusion par matériau
  const meshes = [];
  for (const [k, list] of Object.entries(B)) if (list.length) { const mesh = new THREE.Mesh(mergeGeometries(list), m[k]); mesh.castShadow = !LOW; mesh.receiveShadow = true; g.add(mesh); meshes.push(mesh); }
  // filets d'eau et gouttes
  const imps = [], streams = [...extra];
  for (const s of spouts) {
    if (s.imp) { imps.push(s.imp); continue; }
    if (s.jet) { const jg = new THREE.CylinderGeometry(.015, .05, .7, 8, 4, true); const jm = new THREE.Mesh(jg, streamMat()); jm.position.copy(s.p).setY(s.p.y + .3); g.add(jm); streams.push(jm); imps.push(new THREE.Vector3(s.p.x, y0 + 1.8, s.p.z)); continue; }
    const { geo, hit } = streamGeo(s.p, s.d, s.v, y0 + WL); const sm = new THREE.Mesh(geo, streamMat()); sm.renderOrder = 3; g.add(sm); streams.push(sm); imps.push(hit);
  }
  const wu = waterUni(); water.material.uniforms = { ...water.material.uniforms, ...wu };
  imps.slice(0, 4).forEach((p, i) => wu.uImp.value[i].set(p.x, 0, p.z)); wu.uNI.value = Math.min(4, imps.length);
  if (FONT._top) { FONT._top.material.uniforms = { ...FONT._top.material.uniforms, ...waterUni(), uT: T }; FONT._top.material.uniforms.uNI.value = 1; FONT._top = null; }
  for (const s of streams) s.material.uniforms.uT = T;
  const drops = new THREE.Points(dropsGeo(imps.map(p => new THREE.Vector3(p.x, y0 + WL, p.z))), dropsMat()); drops.frustumCulled = false; g.add(drops);
  water.onBeforeRender = () => { tickTime(); const sun = sunDir(); if (sun) wu.uSun.value.copy(sun.position).sub(sun.target.position).normalize(); if (scene.fog) wu.uSky.value.copy(scene.fog.color).multiplyScalar(1.05); };
  const F = { g, x, z, y: y0 + y, r: (round ? r + .15 : r * Math.max(sx, sz) + .15), rx: r * sx + .2, rz: r * sz + .2, rot: o.rot || 0, round: round || style === 'gothique' || sides >= 6, water, streams, drops, wu, style, name: o.name || '' };
  FONT.list.push(F); FONT.n++;
  // abri pour le système de couvert (boîte alignée sur les axes)
  if (o.cover && window.__COVER) try { window.__COVER.add(F.round ? { x, z, y, h: y0 + H, hw: F.r * .78, hd: F.r * .78 } : { x, z, y, h: y0 + H, hw: F.rx - .2, hd: F.rz - .2, rot: F.rot }); } catch (e) {}
  return g;
}

// ------------------------------------------------------------------ chaque image : visibilité, collision, boire, souffle glacé
let msgT = 0, drinkAt = null;
export function fontainesTick(p, api) {
  if (!FONT.list.length) return;
  const cp = camera.position;
  for (const f of FONT.list) {
    const wp = f.g.getWorldPosition(f._w || (f._w = new THREE.Vector3())), d = Math.hypot(wp.x - cp.x, wp.z - cp.z);
    f.g.visible = d < (LOW ? 180 : 260) && cp.y < wp.y + 400;
    f.drops.visible = d < 70;
    if (!p || p.car || !f.g.visible) continue;
    // on ne traverse pas le bassin (sauf en vol au-dessus)
    const lx = p.x - wp.x, lz = p.z - wp.z, py = p.y ?? wp.y;
    if (py > wp.y + 1.2 || Math.abs(lx) > 6 || Math.abs(lz) > 6) continue;
    const pr = .35;
    if (f.round) { const dd = Math.hypot(lx, lz), R = f.r + pr; if (dd < R) { const k = R / (dd || 1e-3); p.x = wp.x + lx * k; p.z = wp.z + lz * k; } }
    else { const c = Math.cos(f.rot), s = Math.sin(f.rot), u = lx * c - lz * s, v = lx * s + lz * c, ou = f.rx + pr - Math.abs(u), ov = f.rz + pr - Math.abs(v);
      if (ou > 0 && ov > 0) { let U = u, V = v; if (ou < ov) U = Math.sign(u || 1) * (f.rx + pr); else V = Math.sign(v || 1) * (f.rz + pr); p.x = wp.x + U * c + V * s; p.z = wp.z - U * s + V * c; } }
    // boire à la fontaine : on reprend des forces
    if (Math.hypot(lx, lz) < f.r + 1.1 && S.state === 'play' && S.hp < 100) { S.hp = Math.min(100, S.hp + 6 * (1 / 60)); if (drinkAt !== f && performance.now() > msgT) { drinkAt = f; msgT = performance.now() + 20000; try { (api && api.toast) && api.toast('💧 Eau potable · tu bois à la fontaine et reprends des forces'); } catch (e) {} } }
  }
}
// souffle glacé : gèle l'eau des fontaines proches pendant un moment (appelable par les pouvoirs)
export function freezeNear(x, z, rad = 8, secs = 20) {
  for (const f of FONT.list) { const wp = f.g.getWorldPosition(new THREE.Vector3()); if (Math.hypot(wp.x - x, wp.z - z) > rad + f.r) continue;
    f.water.material.uniforms.uFrz.value = 1; for (const s of f.streams) s.material.uniforms.uFrz.value = 1; f.drops.visible = false;
    clearTimeout(f._ft); f._ft = setTimeout(() => { f.water.material.uniforms.uFrz.value = 0; for (const s of f.streams) s.material.uniforms.uFrz.value = 0; }, secs * 1000); return true; }
  return false;
}
window.__FONT = FONT; window.__FONT.freezeNear = freezeNear;
