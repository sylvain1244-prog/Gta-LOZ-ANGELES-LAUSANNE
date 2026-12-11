/* Foudre FC v2 — moteur de rendu (Three.js) : stade, personnages articulés, particules, post-traitement */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

export const SC = 1.25;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
/* couleur -> triplet linéaire ; k > 1 produit un halo avec le bloom */
const C = (h, k = 1) => {
  let r;
  if (Array.isArray(h)) r = h.lin ? [h[0] * k, h[1] * k, h[2] * k] : [Math.pow(h[0], 2.2) * k, Math.pow(h[1], 2.2) * k, Math.pow(h[2], 2.2) * k];
  else { _c.set(h); r = [_c.r * k, _c.g * k, _c.b * k]; }
  r.lin = true; return r;
};

/* ---------- géométrie : pièces peintes par sommet puis fusionnées ---------- */
const GEO = {
  sph: new THREE.SphereGeometry(.5, 14, 9), lo: new THREE.SphereGeometry(.5, 8, 6),
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(.5, .5, 1, 14),
  cone: new THREE.ConeGeometry(.5, 1, 10), pyr: new THREE.ConeGeometry(.5, 1, 4), taper: new THREE.CylinderGeometry(.42, .5, 1, 14)
};
function paint(geo, col) {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3), c = C(col);
  for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
}
/* P(liste, forme, position, échelle, couleur, ry, rz, rx) — rotation dans l'ordre Y·Z·X */
function P(list, g, tx, ty, tz, sx, sy, sz, col, ry = 0, rz = 0, rx = 0) {
  const geo = GEO[g].clone(); _e.set(rx, ry, rz, 'YZX'); _q.setFromEuler(_e);
  _m.compose(_v.set(tx, ty, tz), _q, _s.set(sx, sy, sz)); geo.applyMatrix4(_m); list.push(paint(geo, col));
}
function capsule(list, r, h, tx, ty, tz, col) {
  const geo = new THREE.CapsuleGeometry(r, Math.max(.01, h - 2 * r), 4, 10); geo.translate(tx, ty, tz); list.push(paint(geo, col));
}
function tris(list, pts, col) { // éventail de triangles (membranes d'ailes)
  const pos = [], idx = [], uv = [];
  pts.forEach(p => { pos.push(p[0], p[1], p[2]); uv.push(0, 0); });
  for (let i = 1; i < pts.length - 1; i++) idx.push(0, i, i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); list.push(paint(g, col));
}
const bake = list => { const g = mergeGeometries(list); list.forEach(x => x.dispose()); return g; };

/* ---------- textures procédurales ---------- */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rep) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
const FONT = '"Bungee","Impact","Arial Black",sans-serif';
const glowTex = (() => { const [c, x] = canvas(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return tex(c); })();
const runeTex = (() => {
  const [c, x] = canvas(512, 512); x.translate(256, 256); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round';
  const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); };
  ring(246, 6); ring(226, 2); ring(150, 3); ring(96, 2);
  for (let k = 0; k < 2; k++) { x.lineWidth = 4; x.beginPath(); for (let i = 0; i < 4; i++) { const a = k * Math.PI / 3 + i * Math.PI * 2 / 3; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 224, Math.sin(a) * 224); } x.stroke(); }
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; x.lineWidth = i % 3 ? 2 : 5; x.beginPath(); x.moveTo(Math.cos(a) * 228, Math.sin(a) * 228); x.lineTo(Math.cos(a) * (i % 3 ? 238 : 244), Math.sin(a) * (i % 3 ? 238 : 244)); x.stroke(); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .52; x.beginPath(); x.arc(Math.cos(a) * 123, Math.sin(a) * 123, 13, 0, 7); x.lineWidth = 3; x.stroke(); x.beginPath(); x.arc(Math.cos(a) * 123, Math.sin(a) * 123, 4, 0, 7); x.fill(); }
  return tex(c);
})();
const pillarTex = (() => { const [c, x] = canvas(8, 128), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.75, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(0, 0, 8, 128); return tex(c); })();
const netTex = (() => { const [c, x] = canvas(64, 64); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3; x.strokeRect(0, 0, 64, 64); const t = tex(c, 1); return t; })();
const ballTex = (() => {
  const [c, x] = canvas(512, 256); x.fillStyle = '#f6f6f8'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#16161c';
  const spot = (u, v, r, sx) => { x.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; x[i ? 'lineTo' : 'moveTo'](u + Math.cos(a) * r * sx, v + Math.sin(a) * r); } x.closePath(); x.fill(); };
  x.fillRect(0, 0, 512, 16); x.fillRect(0, 240, 512, 16);
  for (let i = 0; i < 5; i++) { spot(i * 102.4 + 51, 88, 26, 1.2); spot(i * 102.4 + 102, 168, 26, 1.2); }
  x.strokeStyle = 'rgba(20,20,30,.35)'; x.lineWidth = 2; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(i * 102.4 + 51, 88); x.lineTo(i * 102.4 + 102, 168); x.lineTo(i * 102.4 + 153, 88); x.stroke(); }
  return tex(c);
})();

function pitchTexture(th) {
  const W = 2048, H = 1252, k = W / (2 * FL), [c, x] = canvas(W, H), X = v => (v + FL) * k, Z = v => (v + FW) * k;
  for (let i = 0; i < 16; i++) { x.fillStyle = th.p[i % 2]; x.fillRect(i * W / 16, 0, W / 16 + 1, H); }
  for (let j = 0; j < 8; j += 2) { x.fillStyle = 'rgba(255,255,255,.035)'; x.fillRect(0, j * H / 8, W, H / 8); }
  // grain : brins, taches d'usure, rayures selon le sol
  const blades = th.deco === 'ice' ? 2600 : 9000;
  for (let i = 0; i < blades; i++) { const px = Math.random() * W, pz = Math.random() * H, l = 3 + Math.random() * 7; x.strokeStyle = Math.random() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, pz); x.lineTo(px + (th.deco === 'ice' ? l * 5 : 1), pz + (th.deco === 'ice' ? 2 : l)); x.stroke(); }
  for (let i = 0; i < 46; i++) { const px = Math.random() * W, pz = Math.random() * H, r = 30 + Math.random() * 90, g = x.createRadialGradient(px, pz, 0, px, pz, r); g.addColorStop(0, th.deco === 'west' ? 'rgba(90,50,20,.16)' : 'rgba(0,0,0,.07)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, pz - r, r * 2, r * 2); }
  if (th.stars && th.id !== 'champ') { x.strokeStyle = th.ln; x.globalAlpha = .12; x.lineWidth = 2; for (let i = 0; i <= 36; i++) { x.beginPath(); x.moveTo(i * W / 36, 0); x.lineTo(i * W / 36, H); x.stroke(); } for (let j = 0; j <= 22; j++) { x.beginPath(); x.moveTo(0, j * H / 22); x.lineTo(W, j * H / 22); x.stroke(); } x.globalAlpha = 1; }
  // tracé réglementaire
  x.strokeStyle = th.ln; x.fillStyle = th.ln; x.lineWidth = .17 * k; x.lineJoin = 'miter'; const o = x.lineWidth / 2;
  x.strokeRect(o, o, W - 2 * o, H - 2 * o); x.beginPath(); x.moveTo(W / 2, 0); x.lineTo(W / 2, H); x.stroke();
  x.beginPath(); x.arc(W / 2, H / 2, 5.6 * k, 0, 7); x.stroke(); x.beginPath(); x.arc(W / 2, H / 2, .32 * k, 0, 7); x.fill();
  for (const s of [-1, 1]) {
    const gx = X(s * FL);
    x.strokeRect(Math.min(gx, gx - s * 10 * k), Z(-11), 10 * k, 22 * k); x.strokeRect(Math.min(gx, gx - s * 3.6 * k), Z(-6.4), 3.6 * k, 12.8 * k);
    x.beginPath(); x.arc(gx - s * 7.5 * k, H / 2, .24 * k, 0, 7); x.fill();
    x.beginPath(); x.arc(gx - s * 7.5 * k, H / 2, 5.6 * k, s > 0 ? Math.PI - 1.11 : -1.11, s > 0 ? Math.PI + 1.11 : 1.11); x.stroke();
    for (const t of [-1, 1]) { x.beginPath(); const cz = Z(t * FW), a0 = s > 0 ? (t > 0 ? Math.PI : Math.PI / 2) : (t > 0 ? -Math.PI / 2 : 0); x.arc(gx, cz, 1 * k, a0, a0 + Math.PI / 2); x.stroke(); }
  }
  return tex(c);
}
function ledTexture(th) {
  const [c, x] = canvas(2048, 64), words = ['FOUDRE FC', '⚡', 'CLAN DES ÉLUS', '★', 'BATTLE 3D', '⚡', th.n.toUpperCase(), '★'];
  x.fillStyle = th.bd[0]; x.fillRect(0, 0, 2048, 64); x.font = '38px ' + FONT; x.textBaseline = 'middle'; let px = 24, i = 0;
  while (px < 2000) { const w = words[i % words.length]; x.fillStyle = i % 2 ? th.bd[2] : th.bd[1]; x.fillText(w, px, 34); px += x.measureText(w).width + 46; i++; }
  x.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < 64; y += 4) x.fillRect(0, y, 2048, 1);
  return tex(c, 1);
}

/* ---------- état du moteur ---------- */
export const E = { renderer: null, scene: null, camera: null, composer: null, bloom: null, quality: 1, w: 0, h: 0, th: null };
const MAT = {};
let stad = null, sun, hemi, sky, starPts, crowdU = { uTime: { value: 0 }, uExc: { value: .3 } }, ledTex = null, sbTex = null, sbCtx = null, sbCan = null;
const dyn = {};
export const LAMPS = [];

export function init(cv) {
  const r = E.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = THREE.LinearToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const sc = E.scene = new THREE.Scene(); E.camera = new THREE.PerspectiveCamera(50, 1, .5, 900);
  hemi = new THREE.HemisphereLight(0xffffff, 0x334433, 1.4); sc.add(hemi);
  sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.castShadow = true; const sh = sun.shadow; sh.mapSize.set(2048, 2048); sh.bias = -.0005; sh.normalBias = .04;
  Object.assign(sh.camera, { left: -52, right: 52, top: 42, bottom: -42, near: 20, far: 260 }); sc.add(sun, sun.target);
  const grad = new THREE.DataTexture(new Uint8Array([150, 138, 176, 255, 150, 138, 176, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1); // ombre franche, teintée de violet grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  MAT.toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
  MAT.toon2 = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad, side: THREE.DoubleSide });
  MAT.line = new THREE.MeshBasicMaterial({ color: 0x1a1226, side: THREE.BackSide }); MAT.line.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.017;'); }; // contour encré : coque inversée poussée le long des normales
  const rim = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0) * 0.42;\n#include <opaque_fragment>'); }; MAT.toon.onBeforeCompile = rim; MAT.toon2.onBeforeCompile = rim;
  MAT.matte = new THREE.MeshLambertMaterial({ vertexColors: true });
  MAT.blob = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .6, depthWrite: false, map: glowTex });
  sky = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() } },
    vertexShader: 'varying float vY;void main(){vY=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float vY;uniform vec3 c0,c1,c2;void main(){float y=clamp(vY*1.25+.02,0.,1.);vec3 c=y<.3?mix(c0,c1,y/.3):mix(c1,c2,(y-.3)/.7);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
  })); sky.frustumCulled = false; sc.add(sky);
  { const n = 700, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const t = Math.random() * 6.283, p = Math.random() * 1.35 + .12; a[i * 3] = Math.cos(t) * Math.cos(p) * 400; a[i * 3 + 1] = Math.sin(p) * 400; a[i * 3 + 2] = Math.sin(t) * Math.cos(p) * 400; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); starPts = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(2.2, 2.3, 2.8), size: 1.7, sizeAttenuation: false, fog: false, depthWrite: false })); starPts.frustumCulled = false; sc.add(starPts); }
  try {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    E.composer = new EffectComposer(r, rt); E.composer.addPass(new RenderPass(sc, E.camera));
    E.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .5, .55, .92); E.composer.addPass(E.bloom); E.composer.addPass(new OutputPass());
  } catch (e) { E.composer = null; }
  initFx(); initMarks(); initBall();
}
export function setQuality(q) { E.quality = q; sun.castShadow = q > 0; E.w = 0; }
export function resize() {
  const cv = E.renderer.domElement, w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, [1, 1.5, 2][E.quality]);
  if (w === E.w && h === E.h && dpr === E.dpr) return; E.w = w; E.h = h; E.dpr = dpr;
  E.renderer.setPixelRatio(dpr); E.renderer.setSize(w, h, false); if (E.composer) { E.composer.setPixelRatio(dpr); E.composer.setSize(w, h); }
  E.camera.aspect = w / Math.max(1, h); FXU.uScale.value = h * dpr;
}
export function setCamera(e, c, fov) { const k = E.camera; k.position.set(e[0], e[1], e[2]); k.fov = fov * 180 / Math.PI; k.updateProjectionMatrix(); k.lookAt(c[0], c[1], c[2]); FXU.uFov.value = 1 / Math.tan(fov / 2); }
export function project(x, y, z) { _v.set(x, y, z).project(E.camera); if (_v.z > 1 || _v.z < -1) return null; return [_v.x * .5 + .5, .5 - _v.y * .5]; }
export function render(time, exc) {
  resize(); updateFx(time); crowdU.uTime.value = time; crowdU.uExc.value = exc; if (ledTex) ledTex.offset.x = time * .012;
  sky.position.copy(E.camera.position); starPts.position.copy(E.camera.position);
  if (E.composer && E.quality > 0) E.composer.render(); else E.renderer.render(E.scene, E.camera);
}

/* ---------- stade ---------- */
function disposeTree(o) { o.traverse(m => { if (m.geometry) m.geometry.dispose(); const ms = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []; for (const a of ms) { if (Object.values(MAT).includes(a)) continue; if (a.map && a.map !== glowTex && a.map !== netTex) a.map.dispose(); a.dispose(); } }); }
export function buildStadium(th) {
  E.th = th; const sc = E.scene; if (stad) { sc.remove(stad); disposeTree(stad); } stad = new THREE.Group(); sc.add(stad); LAMPS.length = 0;
  let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  // lumière et ciel
  const night = !!th.stars, S = sky.material.uniforms; S.c0.value.set(...C(th.sky[0])); S.c1.value.set(...C(th.sky[1])); S.c2.value.set(...C(th.sky[2])); starPts.visible = night;
  sc.fog = new THREE.FogExp2(new THREE.Color(...C(th.sky[0])).multiplyScalar(night ? .5 : .9), Math.sqrt(th.fogK) * .75);
  hemi.color.setRGB(...C(th.amb, 1)); hemi.groundColor.set(th.p[1]).lerp(new THREE.Color('#9a7a66'), .7).multiplyScalar(.6); hemi.intensity = night ? 8.5 : 7.5; // sol neutre : pas de reflet vert sur les visages
  sun.color.setRGB(...C(th.sunC, 1)); sun.intensity = night ? 5.5 : 6.2; sun.position.set(th.sun[0] * 130, th.sun[1] * 130, th.sun[2] * 130); sun.target.position.set(0, 0, 0);
  E.renderer.toneMappingExposure = 1; if (E.bloom) { E.bloom.strength = night ? .5 : .3; E.bloom.threshold = night ? 1.05 : 1.2; }
  // sol et pelouse
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); stad.add(m); return m; };
  const flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  if (!th.void) add(flat(900, 900), new THREE.MeshLambertMaterial({ color: th.gr }), 0, -.08, 0);
  add(flat(2 * FL + 9, 2 * FW + 6.4), new THREE.MeshStandardMaterial({ color: th.p[1], roughness: .95 }), 0, -.02, 0).receiveShadow = true;
  const ice = th.deco === 'ice' && th.fr < .6;
  add(flat(2 * FL, 2 * FW), new THREE.MeshStandardMaterial({ map: pitchTexture(th), roughness: ice ? .28 : .92, metalness: ice ? .15 : 0 })).receiveShadow = true;
  // buts
  const post = new THREE.MeshStandardMaterial({ color: 0xf6f6ff, roughness: .35, metalness: .2 }), net = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false });
  const netPlane = (w, h, rw, rh) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rw, uv.getY(i) * rh); return g; };
  for (const s of [-1, 1]) {
    const X = s * FL, r = .13;
    for (const z of [-GW, GW]) { add(new THREE.CylinderGeometry(r, r, GH, 12), post, X, GH / 2, z).castShadow = true; add(new THREE.CylinderGeometry(.05, .05, 2.5, 6).rotateZ(Math.PI / 2), post, X + s * 1.25, GH * .5, z); }
    const bar = add(new THREE.CylinderGeometry(r, r, GW * 2 + r * 2, 12).rotateX(Math.PI / 2), post, X, GH, 0); bar.castShadow = true;
    const back = add(netPlane(GW * 2, GH, 22, 8), net, X + s * 2.5, GH / 2, 0); back.rotation.y = Math.PI / 2;
    const top = add(netPlane(2.5, GW * 2, 6, 22), net, X + s * 1.25, GH, 0); top.rotation.x = Math.PI / 2;
    for (const z of [-GW, GW]) add(netPlane(2.5, GH, 6, 8), net, X + s * 1.25, GH / 2, z);
  }
  // panneaux LED défilants
  ledTex = ledTexture(th); const led = new THREE.MeshBasicMaterial({ map: ledTex, color: new THREE.Color(night ? 2.1 : 1.25, night ? 2.1 : 1.25, night ? 2.1 : 1.25) });
  const ledGeo = (len, rep) => { const g = new THREE.PlaneGeometry(len, 1.05), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep); return g; };
  for (const s of [-1, 1]) { const m = add(ledGeo(2 * FL + 6, 3), led, 0, .55, s * (FW + 1.7)); m.rotation.y = s > 0 ? Math.PI : 0; }
  { const m = add(ledGeo(2 * FW + 3.4, 2), led, FL + 3.2, .55, 0); m.rotation.y = -Math.PI / 2; }
  // structure : gradins, toits, pylônes, décor — une seule géométrie peinte
  const L = [], H = h => C(h), stc = th.id === 'west' ? '#7a5234' : th.id === 'givre' ? '#8fa8c8' : th.deco === 'space' ? '#2a2c58' : th.id === 'celeste' ? '#dfe8f4' : '#565c74', st = H(stc), st2 = C(st, .72), dk = C(st, .45), bd = th.bd.map(h => H(h));
  for (const s of [-1, 1]) { P(L, 'box', 0, .5, s * (FW + 1.95), 2 * FL + 6.4, 1, .3, dk); }
  P(L, 'box', FL + 3.45, .5, 0, .3, 1, 2 * FW + 3.6, dk); P(L, 'box', -FL - 3.2, .32, 0, .3, .64, 2 * FW + 3.6, bd[0]);
  const seats = [];
  const tier = (k, side, n) => { // side : 'z+','z-','x+','x-'
    const y = .55 + k * .85, zs = side[0] === 'z', s = side[1] === '+' ? 1 : -1, d = (zs ? FW + 3.9 : FL + 5.6) + k * 1.42, len = zs ? 2 * FL + 12 : 2 * FW + 4;
    if (zs) P(L, 'box', 0, y / 2, s * d, len, y, 1.44, k % 2 ? st : st2); else P(L, 'box', s * d, y / 2, 0, 1.44, y, len, k % 2 ? st : st2);
    for (let a = -len / 2 + .7; a < len / 2 - .5; a += .98) { if (rnd() < .1) continue; seats.push(zs ? [a, y, s * d] : [s * d, y, a]); }
  };
  const NZ = 11, NXF = 7, NXN = 3;
  for (let k = 0; k < NZ; k++) { tier(k, 'z+'); tier(k, 'z-'); } for (let k = 0; k < NXF; k++) tier(k, 'x+'); for (let k = 0; k < NXN; k++) tier(k, 'x-');
  const topY = .55 + NZ * .85, topD = FW + 3.9 + NZ * 1.42;
  for (const s of [-1, 1]) {
    P(L, 'box', 0, topY / 2 + 1, s * (topD + .3), 2 * FL + 13, topY + 2, .7, dk);
    if (th.deco !== 'west') { // toit en porte-à-faux et sa rampe de lumière
      P(L, 'box', 0, topY + 5.2, s * (topD - 5.5), 2 * FL + 14, .45, 13.5, C(st, .9), 0, 0, s * -.13);
      P(L, 'box', 0, topY + 5.5, s * (topD - 12.2), 2 * FL + 14, .5, .5, C(bd[1], night ? 3 : 1.2));
      for (let i = -4; i <= 4; i++) { P(L, 'box', i * 9.4, topY + 2.4, s * (topD - .2), .5, 7, .5, dk); P(L, 'box', i * 9.4, topY + 4.2, s * (topD - 5.6), .3, .3, 12.5, dk, 0, 0, s * -.13); }
    } else for (let i = -5; i <= 5; i++) P(L, 'box', i * 7.6, topY + 2.2, s * (topD + .3), .5, 3.2, .8, st2);
  }
  // pylônes d'éclairage
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (FL + 11), z = sz * (FW + 20), h = 30; P(L, 'taper', x, h / 2, z, 1, h, 1, [.5, .52, .6]); P(L, 'box', x - sx * .5, h + 1.4, z - sz * .5, 6.2, 3.6, .9, [.22, .23, .3], sz * sx * .6);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) P(L, 'box', x - sx * .9 + (i - 1.5) * 1.3 * Math.cos(sz * sx * .6), h + .6 + j * 1.5, z - sz * 1.0 - (i - 1.5) * 1.3 * Math.sin(sz * sx * .6) * -1, 1, 1, .3, [1, 1, .92].map(v => v * (night ? 2.4 : 1.5)), sz * sx * .6);
    LAMPS.push([x - sx * .9, h + 1.4, z - sz]);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(...C(th.beam || [1, 1, .9], night ? 2.4 : .9)), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.position.set(x - sx * .9, h + 1.4, z - sz); sp.scale.setScalar(night ? 20 : 11); stad.add(sp);
    if (th.beam) { const a = new THREE.Vector3(x, h + 1, z), b = new THREE.Vector3(sx * FL * .45, 0, sz * FW * .4), len = a.distanceTo(b), g = new THREE.CylinderGeometry(.8, 13, len, 20, 1, true);
      const m = add(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(...C(th.beam)), transparent: true, opacity: .018, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize()); m.renderOrder = 5; }
  }
  // écran géant
  P(L, 'box', FL + 17.2, 15.5, 0, 1.2, 10, 19, [.06, .06, .1]); for (const z of [-7, 7]) P(L, 'box', FL + 17.4, 5.4, z, .9, 10.8, .9, [.25, .26, .34]);
  [sbCan, sbCtx] = canvas(512, 256); sbTex = tex(sbCan); const sb = add(new THREE.PlaneGeometry(17.4, 8.7), new THREE.MeshBasicMaterial({ map: sbTex, color: new THREE.Color(1.5, 1.5, 1.5), fog: false }), FL + 16.55, 15.5, 0); sb.rotation.y = -Math.PI / 2; scoreboard(0, 0, th.n);
  // décor extérieur
  const free = (x, z) => Math.abs(x) > FL + 24 || Math.abs(z) > topD + 9;
  const tree = (x, z, s, lc) => { P(L, 'cyl', x, .9 * s, z, .6 * s, 1.8 * s, .6 * s, [.42, .28, .18]); P(L, 'lo', x, 2.6 * s, z, 3 * s, 2.8 * s, 3 * s, lc); P(L, 'lo', x + .7 * s, 3.4 * s, z + .3 * s, 2 * s, 2 * s, 2 * s, lc.map(v => Math.min(1, v * 1.12))); };
  const pine = (x, z, s, lc) => { P(L, 'cyl', x, .6 * s, z, .5 * s, 1.2 * s, .5 * s, [.38, .26, .18]); for (let i = 0; i < 3; i++)P(L, 'cone', x, (1.8 + i * 1.3) * s, z, (3.4 - i * .9) * s, 2 * s, (3.4 - i * .9) * s, lc.map(v => Math.min(1, v * (1 + i * .08)))); };
  for (let i = 0; i < 170; i++) {
    const x = (rnd() * 2 - 1) * 135, z = (rnd() * 2 - 1) * 135, s = .8 + rnd() * .9, r = rnd(); if (!free(x, z)) continue;
    if (th.deco === 'village') { if (r < .24) { const wc = [[.93, .86, .7], [.86, .78, .62], [.8, .84, .9]][i % 3], rc = [[.75, .3, .22], [.3, .42, .7], [.55, .38, .24]][i % 3], q = s * 1.2; P(L, 'box', x, 1.6 * q, z, 4 * q, 3.2 * q, 3.4 * q, wc); P(L, 'pyr', x, 4.4 * q, z, 6.2 * q, 2.4 * q, 5.6 * q, rc, Math.PI / 4); P(L, 'box', x - 2.02 * q, 2.1 * q, z + q, .1, .8 * q, .7 * q, night ? [1, .85, .4].map(v => v * 1.8) : [.75, .9, 1]); } else if (r < .62) tree(x, z, s * 1.25, [.25, .55 + rnd() * .15, .28]); else pine(x, z, s, [.16, .42, .3]); }
    else if (th.deco === 'west') { if (r < .2) { P(L, 'box', x, 2.2 * s, z, 5 * s, 4.4 * s, 4 * s, [.52, .34, .2]); P(L, 'box', x - 2.6 * s, 4.8 * s, z, .3, 1.6 * s, 4.2 * s, [.62, .42, .25]); P(L, 'box', x - 3.2 * s, 2.9 * s, z, 1.4 * s, .14, 4.2 * s, [.4, .26, .16]); } else if (r < .6) { const cc = [.28, .55, .3]; capsule(L, .4 * s, 3.2 * s, x, 1.6 * s, z, cc); capsule(L, .2 * s, 1.3 * s, x + .8 * s, 1.9 * s, z, cc); P(L, 'box', x + .45 * s, 1.35 * s, z, .7 * s, .3 * s, .3 * s, cc); capsule(L, .2 * s, 1.1 * s, x - .75 * s, 2.4 * s, z, cc); P(L, 'box', x - .42 * s, 1.95 * s, z, .6 * s, .3 * s, .3 * s, cc); } else if (r < .8) P(L, 'lo', x, .5 * s, z, 3.4 * s, 1.6 * s, 2.8 * s, [.62, .44, .3]); else { P(L, 'taper', x, 5 * s, z, 9 * s, 10 * s, 7 * s, [.7, .42, .28]); P(L, 'taper', x, 11 * s, z, 6 * s, 3 * s, 5 * s, [.78, .5, .32]); } }
    else if (th.deco === 'ice') { if (r < .5) pine(x, z, s * 1.2, th.id === 'celeste' ? [.95, .8, .9] : [.82, .9, .96]); else if (r < .75) P(L, 'cone', x, 2.2 * s, z, 1.6 * s, 4.5 * s, 1.6 * s, [.6, .86, 1].map(v => v * 1.5)); else P(L, 'lo', x, .5 * s, z, 3.8 * s, 1.6 * s, 3.2 * s, [.9, .95, 1]); }
    else if (th.deco === 'sea') { if (r < .4) { const h = 6 + rnd() * 10; P(L, 'cone', x, h / 2, z, 1.1 * s, h, .5 * s, [.15, .55 + rnd() * .2, .45], rnd() * 3); P(L, 'cone', x + 1, h * .4, z + .6, .8 * s, h * .8, .4 * s, [.2, .65, .5], rnd() * 3); } else if (r < .65) { P(L, 'cyl', x, 4 * s, z, 1.6 * s, 8 * s, 1.6 * s, [.72, .8, .86]); if (rnd() < .5) P(L, 'box', x, 8.3 * s, z, 2.4 * s, .6 * s, 2.4 * s, [.72, .8, .86]); } else if (r < .85) P(L, 'lo', x, .4, z, 2.4 * s, 1.6 * s, 2 * s, [[1, .4, .7], [.5, .4, 1], [1, .7, .3]][i % 3].map(v => v * 1.6)); else P(L, 'lo', x, .5 * s, z, 3.4 * s, 1.4 * s, 3 * s, [.3, .4, .5]); }
    else if (th.deco === 'city') { if (r < .45) { const q = s * 1.4, nf = 2 + (i % 3); for (let f = 0; f < nf; f++) { const y = f * 3.4 * q, w = (5.6 - f * .9) * q; P(L, 'box', x, y + 1.5 * q, z, w * .78, 3 * q, w * .78, [.55, .14, .12]); P(L, 'pyr', x, y + 3.25 * q, z, w * 1.5, .9 * q, w * 1.5, [.2, .1, .12], Math.PI / 4); P(L, 'box', x, y + 2.85 * q, z, w * 1.02, .14, w * 1.02, [1, .7, .3].map(v => v * 2.4)); } } else if (r < .7) { const h = 10 + rnd() * 16; P(L, 'box', x, h / 2, z, 4 * s, h, 4 * s, [.12, .1, .18]); P(L, 'box', x + 2.05 * s, h * .6, z, .1, h * .3, 3 * s, [[1, .3, .8], [.3, 1, .95], [1, .8, .3]][i % 3].map(v => v * 2.2)); } else if (r < .85) P(L, 'lo', x, 2.4 * s, z, 3 * s, 2.6 * s, 3 * s, [.7, .12, .18]); else { P(L, 'cyl', x, 1.4, z, .25, 2.8, .25, [.2, .1, .1]); P(L, 'sph', x, 3, z, .8, 1, .8, [1, .45, .2].map(v => v * 2.4)); } }
    else if (th.deco === 'fort') { if (r < .3) { P(L, 'cyl', x, 4 * s, z, 3 * s, 8 * s, 3 * s, [.9, .96, 1]); P(L, 'cone', x, 9.6 * s, z, 3.8 * s, 3.4 * s, 3.8 * s, [.95, .98, 1]); } else if (r < .6) P(L, 'cone', x, 2.5 * s, z, 1.8 * s, 5 * s + rnd() * 4, 1.4 * s, [.45, .85, 1].map(v => v * 1.3), rnd() * 3); else if (r < .75) P(L, 'sph', x, 0, z, 4.4 * s, 3.4 * s, 4.4 * s, [.95, .97, 1]); else P(L, 'lo', x, .5 * s, z, 4 * s, 1.6 * s, 3.4 * s, [.88, .95, 1]); }
    else if (th.deco === 'islands') { /* les îlots flottants sont ajoutés après la boucle */ }
    else { if (r < .45) { const q = 1 + rnd() * 2.2; P(L, 'lo', x, 4 + rnd() * 24, z, q * 2.4, q * 1.6, q * 2, [.36, .34, .56], rnd() * 3); } else if (r < .7) P(L, 'cone', x, 3 * s, z, 1.4 * s, 6 * s, 1.4 * s, C(th.ln).map(v => Math.pow(v, 1 / 2.2) * 1.7)); else { P(L, 'taper', x, 1, z, 3.8, 2, 3.8, [.24, .25, .48]); P(L, 'lo', x, 2.6, z, 2.6, 2.2, 2.6, C(th.ln).map(v => Math.pow(v, 1 / 2.2) * 1.6)); } }
  }
  if (th.deco === 'sea') { // temple englouti derrière un but, forêt d'algues au loin
    const tx = -FL - 30; P(L, 'box', tx, 1, 0, 14, 2, 34, [.6, .7, .78]); for (let k = -3; k <= 3; k++) if (k !== 1) P(L, 'cyl', tx + 4, 9, k * 4.6, 2, 16, 2, [.75, .84, .9]); P(L, 'pyr', tx + 2, 19.5, 0, 14, 5, 38, [.62, .72, .8], 0, .12);
    for (let k = 0; k < 40; k++) { const a = rnd() * 6.283, d = 70 + rnd() * 60; P(L, 'cone', Math.cos(a) * d, 12, Math.sin(a) * d, 2, 24 + rnd() * 20, 1, [.12, .5, .45]); } }
  if (th.deco === 'city') { P(L, 'box', FL + 64, 30, 0, 14, 60, 22, [1, .8, .45].map(v => v * 1.6)); P(L, 'box', FL + 56, 44, 0, 4, 1.2, 46, [.4, .1, .1]); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283, d = 95; P(L, 'box', Math.cos(a) * d * 1.3, 8 + (k % 4) * 4, Math.sin(a) * d, 8, 16 + (k % 4) * 8, 8, [.1, .08, .16]); } }
  if (th.deco === 'fort') { const fx = -FL - 34; P(L, 'box', fx, 6, 0, 10, 12, 40, [.86, .94, 1]); for (const z of [-20, 0, 20]) { P(L, 'cyl', fx, 10, z, 7, 20, 7, [.9, .96, 1]); P(L, 'cone', fx, 23.5, z, 8.6, 7, 8.6, [.6, .9, 1].map(v => v * 1.2)); } for (let k = 0; k < 16; k++) P(L, 'box', fx + 5.2, 12.6, -18 + k * 2.4, 1, 1.2, 1.2, [.8, .92, 1]); }
  if (th.deco === 'islands') { // l'arène repose sur une île suspendue, entourée d'îlots avec arbres et cascades
    P(L, 'cone', 0, -24.2, 0, 2 * FL + 48, 48, 2 * FW + 66, [.55, .42, .3], 0, Math.PI); P(L, 'cyl', 0, -.35, 0, 2 * FL + 48, .5, 2 * FW + 66, [.45, .7, .4]);
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283 + rnd(), d = 85 + rnd() * 75, ix = Math.cos(a) * d, iz = Math.sin(a) * d, iy = -12 + rnd() * 44, w = 8 + rnd() * 14;
      P(L, 'cone', ix, iy - w * .65, iz, w, w * 1.3, w * .9, [.55, .42, .3], 0, Math.PI); P(L, 'cyl', ix, iy, iz, w, .6, w * .9, [.45, .72, .4]);
      if (rnd() < .75) { P(L, 'cyl', ix, iy + 1.5, iz, .8, 3, .8, [.42, .28, .18]); P(L, 'lo', ix, iy + 4.4, iz, 4.6, 4, 4.6, [.3, .62, .35]); }
      if (rnd() < .4) P(L, 'box', ix + w * .42, iy - 12, iz, .6, 24, 3, [.75, .9, 1].map(v => v * 1.3)); }
    for (let k = 0; k < 18; k++) { const a = rnd() * 6.283, d = 60 + rnd() * 120; P(L, 'lo', Math.cos(a) * d, -34 - rnd() * 10, Math.sin(a) * d, 40 + rnd() * 30, 8, 30, [1, 1, 1]); } }
  if (th.deco === 'space') { P(L, 'sph', 90, 70, 150, 54, 54, 54, [.8, .44, .36]); P(L, 'sph', -150, 84, -80, 30, 30, 30, [.42, .6, .9]); for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; P(L, 'box', 90 + Math.cos(a) * 44, 70 + Math.sin(a) * 9, 150 + Math.sin(a) * 38, 4, .5, 4, [.9, .8, .6], a); } }
  if (th.deco === 'village' || th.deco === 'ice') for (let i = 0; i < 12; i++)P(L, 'lo', (rnd() * 2 - 1) * 190, -10, (i % 2 ? 1 : -1) * (170 + rnd() * 30), 70 + rnd() * 50, 50 + rnd() * 30, 30, C(th.deco === 'ice' ? (th.id === 'celeste' ? '#f4f8ff' : '#c8dcf0') : (night ? '#1c2148' : '#3a2f6a')).map(v => Math.pow(v, 1 / 2.2)));
  if (th.id === 'celeste') for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, d = 80 + rnd() * 90; P(L, 'lo', Math.cos(a) * d, -6 + rnd() * 5, Math.sin(a) * d, 30 + rnd() * 26, 9, 22 + rnd() * 16, [1, 1, 1]); }
  add(bake(L), MAT.matte);
  // public : corps et têtes instanciés, animés dans le shader
  const cp = th.crowd.map(h => new THREE.Color(h)), body = new THREE.BoxGeometry(.6, .78, .46).translate(0, .42, 0), head = new THREE.SphereGeometry(.21, 5, 4).translate(0, 1.0, 0);
  const cm = () => { const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = s => { s.uniforms.uTime = crowdU.uTime; s.uniforms.uExc = crowdU.uExc; s.vertexShader = 'uniform float uTime,uExc;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed.y+=abs(sin(uTime*7.+instanceMatrix[3][0]*2.3+instanceMatrix[3][2]*1.7))*.3*uExc;\n#endif'); }; return m; };
  const ib = new THREE.InstancedMesh(body, cm(), seats.length), ih = new THREE.InstancedMesh(head, cm(), seats.length), skins = ['#f1c9a5', '#d8a880', '#b07c58', '#8a5a3c', '#f6d2b4'];
  seats.forEach((p, i) => { _m.makeTranslation(p[0] + (rnd() - .5) * .2, p[1], p[2]); ib.setMatrixAt(i, _m); ih.setMatrixAt(i, _m); ib.setColorAt(i, _c.copy(cp[(rnd() * cp.length) | 0]).multiplyScalar(.7 + rnd() * .4)); ih.setColorAt(i, _c.set(skins[(rnd() * 5) | 0])); });
  ib.frustumCulled = ih.frustumCulled = false; stad.add(ib, ih);
}
export function scoreboard(a, b, sub, nameB) {
  if (!sbCtx) return; const x = sbCtx; x.fillStyle = '#070a20'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#2456d8'; x.fillRect(0, 0, 256, 12); x.fillStyle = '#6a3cc8'; x.fillRect(256, 0, 256, 12);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '26px ' + FONT; x.fillText('FOUDRE FC', 128, 52); x.font = (nameB && nameB.length > 10 ? '18px ' : '26px ') + FONT; x.fillText(String(nameB || 'Les Élus').toUpperCase(), 384, 52);
  x.font = '120px ' + FONT; x.fillStyle = '#ffd23a'; x.fillText(String(a), 128, 142); x.fillStyle = '#c8a8ff'; x.fillText(String(b), 384, 142); x.fillStyle = '#fff'; x.font = '60px ' + FONT; x.fillText('–', 256, 136);
  x.font = '24px ' + FONT; x.fillStyle = '#aeb4dc'; x.fillText(String(sub || '').toUpperCase(), 256, 224); sbTex.needsUpdate = true;
}

/* ---------- personnages ---------- */
function hairParts(L, d, oy) {
  const h = d.hair, add = (m, t, ry, rz, s, c, e) => P(L, m, t[0], t[1] + oy, t[2], s[0], s[1], s[2], C(c, e ? 2.6 : 1), ry, rz);
  const cap = (c, sx = .94, sy = .62, sz = .96, ty = .14, tx = -.05, tz = 0) => add('sph', [tx, ty, tz], 0, 0, [sx, sy, sz], c);
  const fringe = (c, n, w) => { for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * w, l = .3 - Math.abs(i - (n - 1) / 2) * .04; add('cone', [.3, .24 - l * .2, z], (i - (n - 1) / 2) * .15, Math.PI + .6, [.13, l, .1], c); } };
  if (h.s === 'spiky' || h.s === 'dual') {
    if (h.s === 'dual') { cap(h.c, .99, .7, .8, .15, -.05, -.15); cap(h.c2, .99, .7, .8, .15, -.05, .15); add('sph', [.17, .21, -.13], 0, 0, [.5, .3, .44], h.c); add('sph', [.17, .21, .13], 0, 0, [.5, .3, .44], h.c2); add('sph', [-.2, .02, -.16], 0, 0, [.62, .62, .5], h.c); add('sph', [-.2, .02, .16], 0, 0, [.62, .62, .5], h.c2); } else cap(h.c);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .39, cz = Math.sin(a); add('cone', [Math.cos(a) * .27 - .05, .3, cz * .3], -a, -(i % 2 ? 1.05 : .8), [.27, .56, .27], h.s === 'dual' ? (cz > 0 ? h.c2 : h.c) : h.c); }
    add('cone', [-.05, .46, h.s === 'dual' ? -.1 : 0], 0, .25, [.3, .5, .3], h.c);
    if (h.s === 'dual') { add('cone', [-.05, .46, .1], 0, .25, [.3, .5, .3], h.c2); for (const s of [-1, 1]) {
      if (s < 0 ? h.hornL : h.hornR) { add('cone', [.14, .44, s * .3], -s * .3, -.55, [.2, .5, .2], '#7a3ab8', 1); add('cone', [.2, .66, s * .3], -s * .3, -1.3, [.13, .3, .13], '#e04ad0', 1); }
      if (s < 0 ? h.hwL : h.hwR) { add('box', [-.02, .2, s * .45], 0, .3, [.16, .22, .08], '#e8c050', 1); for (let i = 0; i < 3; i++)add('box', [-.1 - i * .07, .36 + i * .04, s * .47], 0, .45 + i * .32, [.11, .52 - i * .09, .06], '#ffffff', 1); } } }
  } else if (h.s === 'short') { cap(h.c, .92, .5, .94, .19); fringe(h.c, 5, .17); if (h.beard) add('sph', [.1, -.2, 0], 0, 0, [.7, .46, .78], h.beard); }
  else if (h.s === 'hood') { add('sph', [-.11, .05, 0], 0, 0, [1.14, 1.18, 1.14], h.c); add('cone', [-.42, .42, 0], 0, 1, [.5, .6, .5], h.c); add('box', [.36, .36, 0], 0, -.5, [.1, .1, .5], h.c2); }
  else if (h.s === 'long') { cap(h.c, 1, .72, 1); fringe(h.c, 6, .13); add('sph', [-.3, -.4, 0], 0, 0, [.3, 1.05, .78], h.c); add('sph', [-.32, -.44, .26], 0, 0, [.26, .95, .2], h.c2); add('sph', [-.32, -.44, -.26], 0, 0, [.26, .95, .2], h.c2); }
  else if (h.s === 'bob') { cap(h.c, 1.03, .76, 1.05, .1); fringe(h.c, 7, .12); add('sph', [-.06, -.12, .33], 0, 0, [.5, .6, .26], h.c); add('sph', [-.06, -.12, -.33], 0, 0, [.5, .6, .26], h.c); add('sph', [.14, .24, .24], 0, 0, [.4, .44, .3], h.c2); }
  else if (h.s === 'wild') { cap(h.c, 1, .72, 1); fringe(h.c, 5, .16); for (let i = 0; i < 11; i++) { const a = i * 2.4, b = (i % 4) * .35 - .2; add('sph', [-.12 + Math.cos(a) * .34 * (i % 3 ? 1 : .5) - .1, .2 + b, Math.sin(a) * .42], 0, 0, [.36, .36, .36], h.c); } }
  else if (h.s === 'helmet') { add('sph', [0, .03, 0], 0, 0, [1.14, 1.14, 1.12], h.c); add('box', [.37, .25, 0], 0, 0, [.12, .05, .62], h.nov ? '#b08aff' : '#ff2a2a', 1); add('box', [-.02, .56, 0], 0, 0, [.6, .14, .1], h.c2); }
  else if (h.s === 'twin') { cap(h.c); fringe(h.c, 5, .15); add('sph', [.2, .26, 0], 0, 0, [.4, .3, .7], h.c); for (const s of [-1, 1]) { add('sph', [-.08, .12, s * .5], 0, 0, [.3, .3, .3], '#3a7ad8'); add('cone', [-.1, -.2, s * .56], 0, Math.PI, [.34, .7, .34], h.c); } }
}
function wingParts(kind, s) {
  const L = [];
  if (kind === 'angel') {
    for (let i = 0; i < 7; i++) { const a = 1.15 - i * .27, l = 1.75 - i * .13 - (i === 0 ? .3 : 0); P(L, 'box', -.1 - i * .012, Math.sin(a) * l / 2, s * Math.cos(a) * l / 2, .06, .3, l, i % 2 ? [1.25, 1.22, 1.3] : [1.15, 1.13, 1.28], 0, 0, -a * s); }
    for (let i = 0; i < 4; i++) { const a = .9 - i * .4, l = .8; P(L, 'box', -.06, Math.sin(a) * l / 2, s * Math.cos(a) * l / 2, .08, .34, l, [1.3, 1.28, 1.2], 0, 0, -a * s); }
    P(L, 'box', -.03, .55, s * .36, .1, .14, 1.1, [1.5, 1.15, .4], 0, 0, -1.02 * s);
  } else {
    const dk = kind === 'demon', mc = dk ? [.42, .18, .5] : [.2, .19, .27], bc = dk ? [.2, .12, .28] : [.3, .29, .4], T = [[1.2, 1.75], [.72, 1.85], [.2, 1.7], [-.35, 1.25]], tips = T.map(t => [-.1, Math.sin(t[0]) * t[1], s * Math.cos(t[0]) * t[1]]), o = [-.1, 0, 0];
    for (let i = 0; i < 3; i++) { const a = tips[i], b = tips[i + 1], m = [-.1, (a[1] + b[1]) * .36, (a[2] + b[2]) * .36]; tris(L, [o, a, m, b], mc); }
    T.forEach(t => P(L, 'box', -.1, Math.sin(t[0]) * t[1] / 2, s * Math.cos(t[0]) * t[1] / 2, .09, .09, t[1], bc, 0, 0, -t[0] * s));
  }
  return bake(L);
}
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
/* construit un personnage articulé : hanches, genoux, coudes, tête, ailes */
export function buildRig(d, kit, o) {
  const k = {}; for (const q in kit) k[q] = kit[q] ? C(kit[q]) : null; const sk = C(d.skin), AR = d.armor, gold = C('#e8b63a', 1.5), wh = C('#f4f4ff', 1.15), gy = C('#7a7688'), pu = C('#5a2f8a'), mg = C('#e04ad0', 2.4), boot = C('#16161e');
  const LT = .44, LS = .44, hipY = LT + LS + .045, HS = .78; // cuisse, tibia, hauteur de hanche, échelle de la tête
  const root = new THREE.Group(), tilt = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group(), lines = []; root.add(tilt); tilt.add(torso); torso.position.y = hipY; torso.add(head); head.position.y = .72;
  const mesh = (L, parent, mat, sc) => { const g = bake(L); if (sc) g.scale(sc, sc, sc); const m = new THREE.Mesh(g, mat || MAT.toon); m.castShadow = true; parent.add(m); if (!mat) { const ol = new THREE.Mesh(g, MAT.line); parent.add(ol); lines.push(ol); } return m; };
  // tête, visage, cheveux (modelés à l'échelle d'origine puis réduits)
  let L = []; P(L, 'sph', 0, .29, 0, .8, .86, .8, sk); P(L, 'cyl', 0, -.1, 0, .2, .3, .2, sk);
  for (const s of [-1, 1]) P(L, 'sph', -.02, .27, s * .39, .1, .16, .08, sk);
  { // visage : blanc de l'œil, iris lumineux, pupille, deux reflets, cils, sourcils, joues, nez, bouche
    const def = d.hair.s === 'helmet' ? C('#ff4a4a', 2.6) : C('#3b5db0', 1.2);
    for (const s of [-1, 1]) {
      const ic = s < 0 ? (d.eyeL ? C(d.eyeL, 2.4) : def) : (d.eyeR ? C(d.eyeR, 2.4) : def);
      P(L, 'sph', .392, .31, s * .15, .05, .23, .17, C('#ffffff', 1.05)); P(L, 'sph', .405, .295, s * .148, .04, .18, .12, ic); P(L, 'sph', .416, .29, s * .146, .03, .1, .066, C('#0e0c18'));
      P(L, 'sph', .424, .345, s * .125, .016, .055, .045, C('#ffffff', 1.8)); P(L, 'sph', .424, .25, s * .168, .012, .025, .022, C('#ffffff', 1.4));
      P(L, 'box', .39, .432, s * .15, .03, .03, .21, C('#12101c'), 0, 0, s * -.1); P(L, 'box', .37, .485, s * .15, .03, .03, .17, C(C(d.hair.c || '#222'), .45), 0, 0, s * .16);
      P(L, 'sph', .338, .19, s * .21, .02, .045, .08, C('#ff8a8a'));
    }
    P(L, 'sph', .395, .2, 0, .02, .03, .03, C(C(d.skin), .82)); P(L, 'box', .372, .12, 0, .02, .02, .11, C('#7a2430'));
  }
  if (d.band) { P(L, 'cyl', -.03, .56, 0, .92, .09, .92, C(d.band)); P(L, 'box', -.46, .52, .06, .05, .06, .2, C(d.band), 0, .5); P(L, 'box', -.47, .5, -.06, .05, .06, .18, C(d.band), 0, .7); } // bandeau
  if (d.glasses) { const g = C(d.glasses); for (const s of [-1, 1]) { P(L, 'box', .445, .43, s * .15, .02, .025, .21, g); P(L, 'box', .445, .19, s * .15, .02, .025, .21, g); P(L, 'box', .445, .31, s * .15 + .1, .02, .24, .025, g); P(L, 'box', .445, .31, s * .15 - .1, .02, .24, .025, g); P(L, 'box', .3, .37, s * .37, .25, .025, .02, g); } P(L, 'box', .445, .34, 0, .02, .025, .1, g); } // lunettes
  // frange coupée au niveau des yeux : aucune coiffure (ni capuche, ni casque) ne masque plus le visage
  const HL = []; hairParts(HL, d, .29);
  for (const g of HL) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), z = a.getZ(i); if (y > .17 && y < .5 && Math.abs(z) < .34 && a.getX(i) > .335) a.setX(i, .335); } g.computeVertexNormals(); }
  L.push(...HL); mesh(L, head, null, HS);
  const lids = [-1, 1].map(s => { const Lp = []; P(Lp, 'sph', 0, -.12, 0, .07, .26, .19, sk); const g = bake(Lp); g.scale(HS, HS, HS); const m = new THREE.Mesh(g, MAT.toon); m.position.set(.4 * HS, .44 * HS, s * .15 * HS); m.scale.y = .02; head.add(m); return m; }); // paupières
  const Lm = []; P(Lm, 'sph', 0, 0, 0, .035, .08, .11, C('#4a0c18')); P(Lm, 'sph', .004, -.02, 0, .02, .03, .07, C('#ff7a8a')); const gm = bake(Lm); gm.scale(HS, HS, HS);
  const mouth = new THREE.Mesh(gm, MAT.toon); mouth.position.set(.372 * HS, .12 * HS, 0); mouth.visible = false; head.add(mouth);
  // tronc en V : short, maillot, col, numéro, écusson
  L = [];
  if (k.so2) { P(L, 'sph', 0, .02, -.1, .31, .28, .25, k.so); P(L, 'sph', 0, .02, .1, .31, .28, .25, k.so2); } else P(L, 'sph', 0, .02, 0, .31, .28, .45, k.so);
  if (k.sh2) { const stc = k.st || C('#cc1a24'); P(L, 'taper', 0, .36, -.105, .29, .58, .23, k.sh, 0, 0, Math.PI); P(L, 'taper', 0, .36, .105, .29, .58, .23, k.sh2, 0, 0, Math.PI); P(L, 'sph', 0, .6, -.14, .3, .2, .28, k.sh); P(L, 'sph', 0, .6, .14, .3, .2, .28, k.sh2); for (let i = 0; i < 3; i++)P(L, 'box', .142, .26 + i * .11, -.12, .02, .035, .17, stc); P(L, 'box', .145, .44, .11, .02, .14, .11, k.tr); }
  else { P(L, 'taper', 0, .36, 0, .29, .58, .46, k.sh, 0, 0, Math.PI); P(L, 'sph', 0, .6, 0, .3, .2, .57, k.sh); P(L, 'sph', .14, .47, .1, .03, .12, .11, k.tr); P(L, 'box', 0, .1, 0, .3, .045, .45, k.tr); }
  P(L, 'cyl', 0, .68, 0, .21, .06, .23, k.tr);
  { const ds = String(o.num || 9).split(''), nc = k.tr || [1, 1, 1]; ds.forEach((ch, ix) => { const zc = (ix - (ds.length - 1) / 2) * .15, w = .1, hh = .1, y0 = .42, t = .026, sg = { a: [y0 + hh, zc, w, t, 0], g: [y0, zc, w, t, 0], d: [y0 - hh, zc, w, t, 0], f: [y0 + hh / 2, zc - w / 2, t, hh, 1], b: [y0 + hh / 2, zc + w / 2, t, hh, 1], e: [y0 - hh / 2, zc - w / 2, t, hh, 1], c: [y0 - hh / 2, zc + w / 2, t, hh, 1] }; for (const q of SEG[ch] || '') { const v = sg[q]; P(L, 'box', -.148, v[0], v[1], .014, v[4] ? v[3] + .02 : v[3], v[4] ? v[2] : v[2] + .02, nc); } }); }
  if (d.scarf) { const c = C(d.scarf); P(L, 'cyl', 0, .69, 0, .4, .12, .42, c); P(L, 'box', -.24, .44, .1, .06, .46, .14, c); }
  if (d.pads) for (const s of [-1, 1]) P(L, 'sph', 0, .64, s * .31, .3, .22, .3, C('#4a4e5c'));
  if (AR) for (const s of [-1, 1]) { if (AR[s < 0 ? 0 : 1] === 'A') { P(L, 'sph', 0, .64, s * .32, .34, .2, .3, wh); P(L, 'box', 0, .59, s * .35, .36, .045, .26, gold); P(L, 'box', .02, .72, s * .31, .18, .045, .14, gold); } else { P(L, 'sph', 0, .64, s * .32, .34, .2, .3, gy); P(L, 'cone', 0, .78, s * .39, .15, .3, .15, gy, 0, 0, s * .6); P(L, 'cone', .08, .73, s * .31, .1, .22, .1, pu, 0, 0, s * .3); P(L, 'box', .148, .44, s * .11, .02, .05, .09, mg); } }
  mesh(L, torso);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const a = AR && AR[s < 0 ? 0 : 1], so = s > 0 && k.sk2 ? k.sk2 : k.sk, sh = s > 0 && k.sh2 ? k.sh2 : k.sh, sho = s > 0 && k.so2 ? k.so2 : k.so;
    // jambe : cuisse + tibia (chaussette haute, crampon)
    const up = new THREE.Group(), lo = new THREE.Group(); up.position.set(0, hipY, s * .11); lo.position.y = -LT; tilt.add(up); up.add(lo);
    L = []; capsule(L, .088, LT + .08, 0, -LT / 2, 0, sk); P(L, 'taper', 0, -.1, 0, .235, .26, .235, sho); mesh(L, up);
    L = []; capsule(L, .074, LS, 0, -LS / 2 + .03, 0, so); P(L, 'cyl', 0, -.02, 0, .165, .045, .165, k.tr || so);
    P(L, 'sph', .07, -LS + .035, 0, .33, .13, .17, o.gk ? k.sh : boot); P(L, 'box', .075, -LS - .025, 0, .3, .028, .15, C('#e8e8f0'));
    if (a === 'A') { P(L, 'box', .08, -.2, 0, .06, .3, .17, wh); P(L, 'box', .115, -.08, 0, .03, .045, .19, gold); P(L, 'sph', .08, -LS + .035, 0, .34, .14, .18, wh); } else if (a === 'D') { P(L, 'box', .08, -.2, 0, .06, .3, .17, gy); P(L, 'cone', .08, .0, 0, .1, .13, .17, gy); P(L, 'box', .115, -.22, 0, .02, .07, .13, mg); P(L, 'sph', .08, -LS + .035, 0, .34, .14, .18, pu); }
    mesh(L, lo); legs.push({ up, lo });
    // bras : manche + avant-bras + main
    const au = new THREE.Group(), al = new THREE.Group(); au.position.set(0, .6, s * .285); al.position.y = -.27; torso.add(au); au.add(al);
    L = []; capsule(L, .07, .33, 0, -.12, 0, sh); P(L, 'cyl', 0, -.24, 0, .15, .04, .15, k.tr || sh); mesh(L, au);
    L = []; const gs = o.gk ? .2 : .13;
    if (a === 'A') { capsule(L, .072, .28, 0, -.11, 0, wh); P(L, 'cyl', 0, -.02, 0, .17, .045, .17, gold); P(L, 'cyl', 0, -.21, 0, .17, .04, .17, gold); P(L, 'sph', 0, -.28, 0, .15, .15, .15, wh); }
    else if (a === 'D') { capsule(L, .072, .28, 0, -.11, 0, pu); P(L, 'cone', -.02, -.05, s * .08, .1, .18, .1, gy, 0, 0, s * .9); P(L, 'sph', 0, -.28, 0, .15, .15, .15, C('#4a2a6a')); }
    else { capsule(L, .056, .28, 0, -.11, 0, o.gk ? sh : sk); P(L, 'sph', 0, -.28, 0, gs, gs, gs, o.gk ? C('#f2f2ff') : sk); }
    mesh(L, al); arms.push({ up: au, lo: al });
  }
  let wings = null;
  if (d.wingL) { wings = [-1, 1].map(s => { const m = new THREE.Mesh(wingParts(s < 0 ? d.wingL : d.wingR, s), MAT.toon2); m.position.set(-.16, .5, s * .1); m.scale.setScalar(.8); m.castShadow = true; torso.add(m); return m; }); }
  const blob = new THREE.Mesh(BLOBG, MAT.blob); blob.renderOrder = 1; root.add(blob);
  root.scale.setScalar(SC); E.scene.add(root);
  return { root, tilt, torso, head, legs, arms, wings, blob, lines, hipY, lids, mouth };
}
const BLOBG = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2).translate(0, .03, 0);
export function freeRig(r) { E.scene.remove(r.root); r.root.traverse(m => { if (m.geometry && m.geometry !== BLOBG) m.geometry.dispose(); }); }

/* animation procédurale : course avec genoux et coudes, frappe, tacle, plongeon, célébrations */
export function pose(p, X) {
  const g = p.rig, T = X.T, run = Math.min(1.4, p.run), r1 = Math.min(1, run), hasB = X.hasB, spr = p.dashT > 0, cel = p.cele > 0 && p.stun <= 0, gkR = p.gk && !hasB, sn = Math.sin(p.ph), cs = Math.cos(p.ph), A = (spr ? 1.2 : hasB ? .72 : .95) * r1, sw = sn * A;
  let la = sw, lb = -sw, ka = r1 * (.25 + 1.15 * Math.max(0, cs)), kb = r1 * (.25 + 1.15 * Math.max(0, -cs)), aa = -sw * .95, ab = sw * .95, ea = .2 + r1 * 1.15, eb = ea, lean = -.12 * r1 - .1 * Math.max(0, run - .6), y = p.y * SC + Math.abs(sn) * (spr ? .12 : .08) * r1, roll = 0, spread = .1 + .08 * r1, twist = sw * .2, hy = 0, hp = 0, spin = 0;
  const ang = Math.atan2(-p.fz, p.fx); let dA = ang - (p._pa == null ? ang : p._pa); if (dA > Math.PI) dA -= TAU; if (dA < -Math.PI) dA += TAU; p._pa = ang; p._bk = (p._bk || 0) + (clamp(-dA * 7, -.32, .32) * r1 - (p._bk || 0)) * .18; let bank = p._bk;
  { const bx = X.bx - p.x, bz = X.bz - p.z, l = Math.hypot(bx, bz); if (l > 1.2 && !hasB) hy = clamp(Math.atan2(p.fx * bz - p.fz * bx, p.fx * bx + p.fz * bz), -.85, .85) * -.8; }
  if (r1 < .12 && !cel) { const b = Math.sin(T * 2.1 + p.i * 1.7); y += b * .014; aa = .06 + b * .05; ab = .06 - b * .05; ea = eb = .25; hp = b * .03; ka = kb = .08; torsoBreath = b * .012; } else torsoBreath = 0;
  if (hasB && r1 > .2 && !spr) { y -= .03; spread = .3; lean -= .05; }
  if (spr) { lean = -.48; aa = 1.05 + sw * .25; ab = 1.05 - sw * .25; ea = eb = .3; spread = .3; hp = .2; }
  if (p.kick > 0) { const q = clamp(1 - p.kick / .3, 0, 1); if (q < .35) { const k = q / .35; la = -1.0 * k; ka = 1.4 * k; lb = .2 * k; kb = .25; aa = .8 * k; ab = -1 * k; lean = .16 * k; twist = -.3 * k; } else { const k = Math.sin((q - .35) / .65 * Math.PI); la = -1.0 + 2.8 * Math.min(1, (q - .35) / .3); ka = .15; lb = -.35 * k; kb = .3; aa = -1.1 * k; ab = .9 * k; lean = -.16 * k; twist = .35 * k; y += .1 * k; } ea = eb = .5; }
  if (X.wind > 0 && hasB && !(p.kick > 0)) { const w = Math.min(1, X.wind); la = -.95 * w; ka = 1.35 * w; lb = .15 * w; kb = .35 * w; lean = .14 * w - .05; aa = .7 * w; ab = -.8 * w; ea = eb = .5; twist = -.32 * w; y -= .06 * w; spread = .3; if (w >= .72 && w < .97) y += Math.sin(T * 45) * .025; }
  if (p.chg && !cel && !(p.kick > 0) && !(p.airT > 0) && p.stun <= 0) { const b = Math.sin(T * 18 + p.i); aa = ab = 1.15 + b * .05; spread = 1.05; ea = eb = .45; hp = -.32; lean = .12; la = .35; lb = -.25; ka = .85; kb = .55; hy = 0; }
  if (p.airT > 0 && p.stun <= 0) { const q = 1 - p.airT / .55, s = Math.sin(Math.min(1, q) * Math.PI); // tête, reprise de volée, retourné
    if (p.airK === 'head') { y += .5 * s; hp = -.7 * s + .25 * (1 - s); aa = ab = -.4; la = .3; lb = -.2; ka = kb = .5; lean = .2 * s; }
    else if (p.airK === 'bike') { y += 1.3 * s; lean = -2.6 * s; la = 1.6; lb = -.6 + 2.4 * Math.min(1, q * 1.6); ka = .2; kb = .1; aa = ab = 1.2; spread = .6; hp = .3; }
    else { y += .35 * s; la = -.9 + 2.6 * Math.min(1, q * 1.5); lb = .4; ka = .1; kb = .6; aa = -.9; ab = .9; lean = -.25 * s; twist = .4 * s; } }
  if (p.tack > .52 && p.stun <= 0 && !hasB && !p.gk) { const u = clamp((.8 - p.tack) / .28, 0, 1), k = Math.min(1, u * 7) * Math.min(1, (1 - u) * 2.5); lean = .6 * k; y -= .3 * k; twist = .25 * k; hp = -.25 * k; la = 1.55 * k; ka = .05; lb = .3 * k; kb = 1.3 * k; aa = -.8 * k; ab = -.5 * k; spread = .45; }
  if (p.chg) { const j = Math.sin(T * 40 + p.i) * .012; la = -.5; lb = .35; ka = .9; kb = .7; aa = -1.1; ab = -1.1; ea = eb = 1.5; lean = .28; y += j - .05; spread = .4; hp = -.14; }
  if (cel) { const v = p.d.id === 'kaito' ? 3 : [0, 1, 2, 4, 5][p.i % 5], h = Math.abs(Math.sin(T * 7 + p.i)); la = lb = 0; ka = kb = .1; lean = 0; hp = -.2; hy = 0; ea = eb = .2;
    if (v === 0) { y += h * .7; aa = ab = 2.7; spread = .3; ka = kb = (1 - h) * .9; } else if (v === 1) { y += h * .25; spin = T * 7; aa = 2.9; ab = .4; spread = .2; } else if (v === 2) { y -= .26; lean = .45; la = 1.25; lb = 1.25; ka = kb = 1.5; aa = ab = 2.2; spread = .75; } else if (v === 4) { spread = 1.45; aa = ab = .2; ea = eb = 0; bank = Math.sin(T * 3 + p.i) * .5; lean = -.25; la = Math.sin(T * 10) * .55; lb = -la; ka = kb = .5; hp = -.1; } // l'avion
    else if (v === 5) { const q = (T * .7 + p.i * .37) % 1; if (q < .42) { const u = q / .42, s = Math.sin(u * Math.PI); lean = u * Math.PI * 2; y += s * 1.5 + 1.05 * (1 - Math.cos(lean)); la = lb = .9 * s; ka = kb = 1.7 * s; aa = ab = 2.4; ea = eb = .6 * s; } else { aa = ab = 2.7; y += Math.abs(Math.sin(T * 7)) * .2; } } // salto arrière
    else { y += .55 + Math.sin(T * 3) * .18; aa = ab = 1.9; spread = .9; lean = .12; ka = .5; kb = .2; } }
  else if (X.sad && p.stun <= 0) { lean = -.2; hp = .55; aa = ab = .12; ea = eb = .1; la = lb = 0; ka = kb = .05; spread = .02; hy = 0; }
  if (gkR && !p.dive) { const b = Math.abs(Math.sin(T * 5 + p.i)); spread = .6; aa = ab = .5; ea = eb = .7; y += b * .05 - .08; la = .3; lb = .3; ka = kb = .6; lean = -.14; }
  if (p.gk && hasB && !p.dive) { aa = ab = 1.35; ea = eb = 1.25; spread = .32; lean = -.05; la = lb = 0; ka = kb = .15; hy = 0; }
  if (p.dive) { roll = p.dive * 1.2 * Math.min(1, (.7 - p.diveT) * 6); aa = ab = 2.9; ea = eb = .05; spread = .15; y += .5; hy = 0; la = .2; lb = -.3; ka = .3; kb = .6; }
  if (p.stun > 0) { if (p.outT > T) { const w = Math.sin(T * 9 + p.i); lean = .1 + w * .12; bank = w * .22; la = .15 * w; lb = -.15 * w; aa = .5 + w * .3; ab = .5 - w * .3; hp = .25; hy = w * .5; } else { roll = 1.4; y += .22; la = .3; lb = -.2; ka = .5; kb = .2; aa = 1.5; ab = -1; hy = 0; hp = 0; } }
  if (p.spinT > 0) spin += (1 - p.spinT / .45) * Math.PI * 2 * (p.team ? -1 : 1);
  g.root.position.set(p.x, y, p.z); g.root.rotation.y = ang + spin; const sc = SC * (p.avT > T ? 1.14 : 1); if (g.root.scale.x !== sc) g.root.scale.setScalar(sc);
  g.tilt.rotation.x = roll * (p.team ? -1 : 1) + bank; g.tilt.rotation.z = lean; g.torso.rotation.y = twist; g.torso.position.y = g.hipY + torsoBreath; const ln = E.quality > 0; if (g.lines[0].visible !== ln) for (const m of g.lines) m.visible = ln;
  g.legs[0].up.rotation.z = la; g.legs[1].up.rotation.z = lb; g.legs[0].lo.rotation.z = -ka; g.legs[1].lo.rotation.z = -kb;
  g.arms[0].up.rotation.set(-spread, 0, aa); g.arms[1].up.rotation.set(spread, 0, ab); g.arms[0].lo.rotation.z = ea; g.arms[1].lo.rotation.z = eb;
  g.head.rotation.y = hy; g.head.rotation.z = hp;
  { // clignement toutes les 2 à 6 s, yeux fermés au sol, bouche ouverte quand il crie, frappe ou célèbre
    if (!p._bn) p._bn = T + 1 + Math.random() * 4; if (T > p._bn + .13) p._bn = T + 2 + Math.random() * 4;
    const shut = (T > p._bn && T < p._bn + .13) || (p.stun > 0 && !(p.outT > T)), ly = shut ? 1 : .02; if (g.lids[0].scale.y !== ly) { g.lids[0].scale.y = ly; g.lids[1].scale.y = ly; }
    g.mouth.visible = !!(cel || p.chg || p.kick > .1 || p.airT > 0 || p.tack > .52 || p.dashT > 0); }
  if (g.wings) { const open = p.chg ? .05 : cel ? .75 : .3 + Math.min(1, run) * .35, fl = Math.sin(T * (p.chg ? 16 : spr ? 14 : 8) + p.i) * (p.chg ? .3 : cel ? .3 : .14); g.wings[0].rotation.y = open + fl; g.wings[1].rotation.y = -(open + fl); }
  g.blob.visible = E.quality === 0; if (g.blob.visible) { g.blob.position.y = .03 - y / sc; }
}
let torsoBreath = 0;

/* ---------- ballon ---------- */
export const ballMesh = {};
/* apparence du ballon : couleur de fond, couleur des pentagones, lueur éventuelle */
export function setBallSkin(base, spot, glow) {
  const c = ballTex.image, x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 512, 256); x.fillStyle = spot;
  const pent = (u, v, r) => { x.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; x[i ? 'lineTo' : 'moveTo'](u + Math.cos(a) * r * 1.2, v + Math.sin(a) * r); } x.closePath(); x.fill(); };
  x.fillRect(0, 0, 512, 16); x.fillRect(0, 240, 512, 16); for (let i = 0; i < 5; i++) { pent(i * 102.4 + 51, 88, 26); pent(i * 102.4 + 102, 168, 26); }
  ballTex.needsUpdate = true; ballMesh.skinGlow = glow || null;
}
function initBall() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(.39, 24, 16), new THREE.MeshStandardMaterial({ map: ballTex, roughness: .45, emissive: 0xffffff, emissiveIntensity: 0 })); m.castShadow = true; E.scene.add(m);
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); gl.scale.setScalar(4.5); gl.visible = false; m.add(gl);
  const bl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), MAT.blob); bl.renderOrder = 1; E.scene.add(bl);
  Object.assign(ballMesh, { m, gl, bl });
}
export function setBall(b, supC) {
  const o = ballMesh; o.m.position.set(b.x, b.y, b.z); o.m.rotation.z = -b.rx; o.m.rotation.x = b.rx * .4; o.m.scale.setScalar(supC ? 1.3 : 1);
  o.gl.visible = !!supC; if (supC) { o.gl.material.color.setRGB(supC[0], supC[1], supC[2], THREE.SRGBColorSpace).multiplyScalar(2.2); o.m.material.emissive.setRGB(supC[0], supC[1], supC[2], THREE.SRGBColorSpace); o.m.material.emissiveIntensity = 1.6; } else { o.m.material.emissive.set(o.skinGlow || '#000000'); o.m.material.emissiveIntensity = o.skinGlow ? .6 : 0; }
  o.bl.visible = E.quality === 0 || b.y > 1.2; const r = .9 / (1 + b.y * .12); o.bl.position.set(b.x, .04, b.z); o.bl.scale.set(r, 1, r);
}

/* ---------- repères au sol (joueur contrôlé, passe, charge), anneaux, cercle runique, obstacles ---------- */
const marks = {}, ringPool = [], propPool = [];
const addMat = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }, o));
function initMarks() {
  const rg = new THREE.RingGeometry(.8, 1, 48).rotateX(-Math.PI / 2), mk = () => { const m = new THREE.Mesh(rg, addMat(0xffffff)); m.position.y = .07; m.visible = false; m.renderOrder = 3; E.scene.add(m); return m; };
  marks.ctrl = mk(); marks.pass = mk(); marks.chg = mk(); for (let i = 0; i < 28; i++)ringPool.push(mk());
  marks.arrow = new THREE.Mesh(new THREE.ConeGeometry(.3, .6, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, .3), fog: false })); marks.arrow.visible = false; E.scene.add(marks.arrow);
  const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  marks.rune = new THREE.Mesh(pg, addMat(0xffffff, { map: runeTex })); marks.rune2 = new THREE.Mesh(pg, addMat(0xffffff, { map: runeTex })); marks.pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, .5, 0), addMat(0xffffff, { map: pillarTex }));
  for (const m of [marks.rune, marks.rune2, marks.pillar]) { m.visible = false; m.renderOrder = 4; E.scene.add(m); }
  const geos = { cone: new THREE.ConeGeometry(.5, 1, 6).translate(0, .5, 0), box: new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0) };
  for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(geos.cone, new THREE.MeshStandardMaterial({ roughness: .7, flatShading: true })); m.visible = false; m.castShadow = true; m.userData.g = geos; E.scene.add(m); propPool.push(m); }
}
const setC = (m, c, k) => m.material.color.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace).multiplyScalar(k);
function ringAt(m, x, z, r, c, a) { m.visible = true; m.position.x = x; m.position.z = z; m.scale.set(r, 1, r); setC(m, c, 2.2); m.material.opacity = a; }
/* met à jour tous les repères pour l'image courante */
export function drawMarks(o) {
  marks.ctrl.visible = marks.pass.visible = marks.chg.visible = marks.arrow.visible = false;
  if (o.ctrl) { ringAt(marks.ctrl, o.ctrl.x, o.ctrl.z, 1.25 + Math.sin(o.T * 6) * .08, [1, .82, .23], .95); marks.arrow.visible = true; marks.arrow.position.set(o.ctrl.x, o.ctrl.y * SC + 4.1 + Math.sin(o.T * 5) * .15, o.ctrl.z); marks.arrow.rotation.y = o.T * 3;
    if (o.pass) ringAt(marks.pass, o.pass.x, o.pass.z, 1.05, [.3, .9, 1], .7); if (o.charge > 0) ringAt(marks.chg, o.ctrl.x, o.ctrl.z, 1.4 + o.charge * 1.6, [1, .4, .15], .9); }
  for (let i = 0; i < ringPool.length; i++) { const r = o.rings[i], m = ringPool[i]; if (!r) { m.visible = false; continue; } ringAt(m, r.x, r.z, r.r, r.c, r.l / r.m * .9); }
  for (let i = 0; i < propPool.length; i++) { const q = o.props[i], m = propPool[i]; if (!q) { m.visible = false; continue; } const k = Math.min(1, q.t / .12) * Math.min(1, (q.l - q.t) / .3); m.visible = true; m.geometry = m.userData.g[q.m] || m.userData.g.cone; m.position.set(q.x, 0, q.z); m.scale.set(q.w, q.h * k, q.d || q.w); m.rotation.y = q.d ? 0 : q.x * 3; m.material.color.setRGB(q.c[0], q.c[1], q.c[2], THREE.SRGBColorSpace); m.material.emissive.copy(m.material.color).multiplyScalar(q.e || .25); }
  const a = o.aura; marks.rune.visible = marks.rune2.visible = marks.pillar.visible = !!a;
  if (a) { const s = 3 + a.k * 4.5; marks.rune.position.set(a.x, .09, a.z); marks.rune.scale.set(s, 1, s); marks.rune.rotation.y = o.T * 1.6; setC(marks.rune, a.c, 2.6); marks.rune.material.opacity = Math.min(1, a.k * 4);
    marks.rune2.position.set(a.x, .11, a.z); marks.rune2.scale.set(s * .62, 1, s * .62); marks.rune2.rotation.y = -o.T * 2.6; setC(marks.rune2, a.c2 || a.c, 2.6); marks.rune2.material.opacity = Math.min(1, a.k * 4);
    marks.pillar.position.set(a.x, 0, a.z); marks.pillar.scale.set(.9 + a.k * .5, 5 + a.k * 9, .9 + a.k * .5); setC(marks.pillar, a.c, 1.2); marks.pillar.material.opacity = .05 + a.k * .13; }
}

/* ---------- particules ---------- */
const MAXP = 2600, parts = []; export const FXU = { uScale: { value: 600 }, uFov: { value: 2 } };
let ptsA, ptsN;
function initFx() {
  const mk = add => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(MAXP * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(MAXP), 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uScale: FXU.uScale, uFov: FXU.uFov, uBoost: { value: add ? 1.2 : 1 } },
      vertexShader: 'attribute vec4 col;attribute float size;uniform float uScale,uFov;varying vec4 vC;void main(){vC=col;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min(size*uScale*uFov/max(.1,-mv.z),320.);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying vec4 vC;uniform float uBoost;void main(){float d=length(gl_PointCoord*2.-1.);float a=smoothstep(1.,.15,d);gl_FragColor=vec4(pow(vC.rgb,vec3(2.2))*uBoost,vC.a*a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = add ? 7 : 6; E.scene.add(p); return p;
  }; ptsN = mk(false); ptsA = mk(true);
}
export function spark(x, y, z, vx, vy, vz, life, size, c, o) { if (parts.length >= MAXP) return; parts.push({ x, y, z, vx, vy, vz, l: life, m: life, s: size, c, g: o && o.g || 0, add: !(o && o.solid), one: o && o.one, dr: o && o.dr || 0, gs: o && o.gs || 0 }); }
export function burst(x, y, z, n, sp, c, o) { o = o || {}; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, b = (Math.random() * 2 - 1) * 1.2, s = sp * (.3 + Math.random() * .7); spark(x, y, z, Math.cos(a) * Math.cos(b) * s, (o.up || 0) + Math.sin(b) * s, Math.sin(a) * Math.cos(b) * s, (.3 + Math.random() * .7) * (o.life || .8), (o.size || .3) * (.6 + Math.random() * .7), Array.isArray(c[0]) ? c[i % c.length] : c, o); } }
/* éclair : ligne brisée de points lumineux entre deux positions */
export function bolt(x0, y0, z0, x1, y1, z1, c, w) {
  const n = 22; let px = x0, py = y0, pz = z0;
  for (let i = 1; i <= n; i++) { const t = i / n, j = (i < n ? 1 : 0) * 1.3, tx = x0 + (x1 - x0) * t + (Math.random() - .5) * j, ty = y0 + (y1 - y0) * t + (Math.random() - .5) * j, tz = z0 + (z1 - z0) * t + (Math.random() - .5) * j;
    for (let k = 0; k < 3; k++) { const u = k / 3; spark(px + (tx - px) * u, py + (ty - py) * u, pz + (tz - pz) * u, 0, 0, 0, .16 + Math.random() * .12, (w || .32) * (k ? 1 : 1.5), k ? c : [1, 1, 1]); } px = tx; py = ty; pz = tz; }
}
export function clearParts() { parts.length = 0; }
export function updParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.l -= dt; if (p.l <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.vy -= p.g * dt; if (p.dr) { const k = Math.exp(-p.dr * dt); p.vx *= k; p.vy *= k; p.vz *= k; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05 && p.g > 0) { p.y = .05; p.vy *= -.3; } p.s = Math.max(.02, p.s + p.gs * dt); }
  let na = 0, nn = 0; const A = ptsA.geometry.attributes, N = ptsN.geometry.attributes;
  for (const p of parts) { const T = p.add ? A : N, i = p.add ? na++ : nn++, a = Math.min(1, p.l / p.m * 2) * (p.add ? .7 : .8); T.position.array[i * 3] = p.x; T.position.array[i * 3 + 1] = p.y; T.position.array[i * 3 + 2] = p.z; T.col.array[i * 4] = p.c[0]; T.col.array[i * 4 + 1] = p.c[1]; T.col.array[i * 4 + 2] = p.c[2]; T.col.array[i * 4 + 3] = a; T.size.array[i] = p.s; }
  for (const [P_, n] of [[ptsA, na], [ptsN, nn]]) { const g = P_.geometry; g.setDrawRange(0, n); g.attributes.position.needsUpdate = g.attributes.col.needsUpdate = g.attributes.size.needsUpdate = true; }
}

/* ---------- esprits guerriers (créations originales, modelées par élément) ---------- */
const SPIRITS = {
  feu: { c1: '#ff5a1a', c2: '#ffd23a', wings: 'flame', horns: 1, crest: 1, weapon: 'sword' },
  terre: { c1: '#b07a3a', c2: '#e8c070', bulk: 1.3, rocks: 1, weapon: 'hammer' },
  vent: { c1: '#2fc8b8', c2: '#e8fffb', wings: 'angel', crest: 1, weapon: 'spear' },
  foudre: { c1: '#f0b81a', c2: '#fff6c8', crown: 1, weapon: 'blades', both: 1 },
  ombre: { c1: '#5a2aa8', c2: '#c86aff', wings: 'demon', hood: 1, weapon: 'scythe' },
  lumiere: { c1: '#f4e6a8', c2: '#ffffff', wings: 'angel', halo: 1, weapon: 'shield' },
  glace: { c1: '#7ac8f0', c2: '#f4f8ff', crown: 1, cape: 1, weapon: 'spear' },
  dual: { c1: '#e8c050', c2: '#8a3ad0', wings: 'dual', halo: 1, horns: 1, weapon: 'sword' }
};
const spiritPool = new Map();
function buildSpirit(key) {
  const D = SPIRITS[key] || SPIRITS.foudre, c1 = C(D.c1, .85), c2 = C(D.c2, .95), eye = C('#ffffff', 2.2), b = D.bulk || 1, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, fog: false });
  const aura = new THREE.MeshBasicMaterial({ color: new THREE.Color(D.c1).multiplyScalar(.8), transparent: true, opacity: .3, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false, fog: false });
  aura.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.08;'); };
  const add = (L, parent) => { const geo = bake(L), m = new THREE.Mesh(geo, mat); m.renderOrder = 2; parent.add(m); const a = new THREE.Mesh(geo, aura); a.renderOrder = 2; parent.add(a); return m; };
  // buste, tête, traîne spectrale
  let L = []; P(L, 'cone', 0, -.2, 0, .7 * b, 1.6, .9 * b, c1, 0, Math.PI); P(L, 'taper', 0, .85, 0, .55 * b, .9, .95 * b, c1, 0, 0, Math.PI); P(L, 'sph', .2, .98, 0, .3, .5, .56 * b, c2); P(L, 'box', 0, .42, 0, .6 * b, .12, .9 * b, c2);
  P(L, 'sph', 0, 1.78, 0, .5, .56, .5, c1); P(L, 'box', .2, 1.6, 0, .14, .14, .3, c2);
  for (const s of [-1, 1]) { P(L, 'sph', 0, 1.3, s * .62 * b, .55 * b, .42, .5 * b, c2); P(L, 'box', .22, 1.8, s * .11, .09, .05, .14, eye, 0, 0, s * .25);
    if (D.rocks) { P(L, 'cone', 0, 1.62, s * .68 * b, .36, .5, .36, c1); P(L, 'cone', -.1, 1.5, s * .9 * b, .26, .4, .26, c1, 0, 0, s * .5); }
    if (D.horns) P(L, 'cone', .06, 2.16, s * .27, .17, .56, .17, c2, 0, 0, s * .45); }
  if (D.crown) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; P(L, 'cone', Math.cos(a) * .3, 2.12 + (i % 2) * .1, Math.sin(a) * .3, .13, .5, .13, c2); }
  if (D.crest) for (let i = 0; i < 4; i++) P(L, 'cone', .15 - i * .16, 2.15 - i * .05, 0, .16, .62 - i * .08, .12, c2, 0, .2 + i * .25);
  if (D.hood) { P(L, 'sph', -.06, 1.84, 0, .66, .7, .66, C(D.c1, .5)); P(L, 'cone', -.4, 2.0, 0, .34, .6, .34, C(D.c1, .5), 0, 1.1); }
  if (D.cape) P(L, 'box', -.34, .7, 0, .08, 1.6, 1.1 * b, c2, 0, -.12);
  if (D.halo) { const t = new THREE.TorusGeometry(.44, .045, 6, 28); t.rotateX(Math.PI / 2); t.translate(0, 2.36, 0); L.push(paint(t, C(D.c2 === '#8a3ad0' ? '#ffe9a0' : D.c2, 1.5))); }
  add(L, body);
  // bras articulés, arme dans la main droite
  const weapon = (L, s) => {
    const w = D.weapon, hi = C(D.c2, 1.25);
    if (w === 'sword') { P(L, 'box', .55, .35, 0, .08, 1.7, .24, hi); P(L, 'cone', .55, 1.32, 0, .08, .3, .24, hi); P(L, 'box', .55, -.44, 0, .14, .08, .56, c1); }
    else if (w === 'hammer') { P(L, 'cyl', .55, .1, 0, .1, 1.5, .1, c1); P(L, 'box', .55, .95, 0, .55, .55, .9, hi); }
    else if (w === 'spear') { P(L, 'cyl', .55, .3, 0, .07, 2.7, .07, c1); P(L, 'cone', .55, 1.9, 0, .24, .56, .24, hi); }
    else if (w === 'scythe') { P(L, 'cyl', .55, .3, 0, .07, 2.5, .07, c1); P(L, 'cone', 1.05, 1.5, 0, .2, 1.3, .07, hi, 0, -Math.PI / 2); }
    else if (w === 'shield') { if (s > 0) { P(L, 'sph', .78, -.4, 0, .14, 1.15, .95, hi); P(L, 'sph', .86, -.4, 0, .12, .3, .3, c1); } }
    else if (w === 'blades') P(L, 'cone', .55, .25, 0, .12, 1.4, .3, hi);
  };
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(0, 1.3, s * .7 * b); body.add(a); const L = []; capsule(L, .14 * b, .62, 0, -.26, 0, c1); P(L, 'cyl', .27, -.56, 0, .23 * b, .56, .23 * b, c1, 0, Math.PI / 2); P(L, 'sph', .58, -.56, 0, .32 * b, .32 * b, .32 * b, c2); if (s > 0 || D.both) weapon(L, s); add(L, a); return a; });
  // ailes
  let wings = null;
  if (D.wings) wings = [-1, 1].map(s => {
    const kind = D.wings === 'dual' ? (s < 0 ? 'angel' : 'demon') : D.wings; let geo;
    if (kind === 'flame') { const L = []; for (let i = 0; i < 5; i++) { const a = 1.15 - i * .36, l = 1.9 - i * .16; P(L, 'cone', -.1, Math.sin(a) * l / 2, s * Math.cos(a) * l / 2, .34, l, .12, i % 2 ? c2 : c1, 0, 0, s * (Math.PI / 2 - a)); } geo = bake(L); } else geo = wingParts(kind, s);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .6, fog: false, side: THREE.DoubleSide, color: kind === 'demon' ? new THREE.Color(1.5, 1, 1.8) : new THREE.Color(.5, .5, .56) })); m.position.set(-.3, 1.15, s * .22); m.scale.setScalar(1.5); m.renderOrder = 2; body.add(m); return m; });
  g.visible = false; E.scene.add(g); return { g, body, arms, wings, mat, aura };
}
/* list : [{ id, key, x, y, z, ang, k (apparition 0..1), strike (0..1), chg }] */
export function updateSpirits(list, T) {
  for (const r of spiritPool.values()) r.g.visible = false;
  for (const o of list) {
    let r = spiritPool.get(o.id); if (!r) { r = buildSpirit(o.key); spiritPool.set(o.id, r); }
    const k = o.k * o.k * (3 - 2 * o.k), s = 2.5 * (.35 + .65 * k); r.g.visible = true; r.g.position.set(o.x, o.y + Math.sin(T * 2.2) * .25 - (1 - k) * 1.5, o.z); r.g.rotation.y = o.ang; r.g.scale.setScalar(s);
    r.mat.opacity = .62 * k; r.aura.opacity = (.16 + Math.sin(T * 5) * .04) * k; r.body.rotation.z = (o.chg ? .16 : -.06) - o.strike * .35; r.body.rotation.y = Math.sin(T * 1.3) * .08;
    r.arms[0].rotation.set(-.25, 0, .25 + Math.sin(T * 2) * .1 - (o.chg ? .9 : 0)); r.arms[1].rotation.set(.25, 0, (o.chg ? 2.3 : .35 + Math.sin(T * 2 + 1) * .1) - o.strike * 2.6);
    if (r.wings) { const f = .5 + Math.sin(T * (o.chg ? 9 : 3.4)) * .22; r.wings[0].rotation.y = f; r.wings[1].rotation.y = -f; }
  }
}

/* ---------- objets des super arrêts et du tir dragon : main géante, bouclier, dragon, éclipse ---------- */
const fxList = []; let fxLast = 0;
export function spawnFx(kind, o) {
  const c1 = C(o.c1 || '#ffd23a', 1.25), c2 = C(o.c2 || '#ffffff', 1.5), L = [], g = new THREE.Group(), extra = [];
  if (kind === 'hand') { // paume tournée vers le tireur, quatre doigts, pouce
    P(L, 'sph', 0, 0, 0, .7, 2.6, 2.3, c1); P(L, 'box', .1, -1.4, 0, .5, 1, 1.4, c1);
    for (let i = 0; i < 4; i++) capsule(L, .3, 1.7 - Math.abs(i - 1.5) * .22, 0, 1.75, -.78 + i * .52, c1);
    P(L, 'cyl', 0, .1, 1.35, .55, 1.3, .55, c1, 0, 0, 1); for (let i = 0; i < 4; i++) P(L, 'box', .3, .95, -.78 + i * .52, .1, .1, .36, c2);
  } else if (kind === 'shield') {
    L.push(paint(new THREE.CylinderGeometry(2.9, 2.9, .14, 6).rotateZ(Math.PI / 2), C(o.c1, .55))); L.push(paint(new THREE.TorusGeometry(2.9, .1, 6, 6).rotateY(Math.PI / 2), c2));
    const r = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map: runeTex, color: new THREE.Color(...c2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); r.position.x = .12; g.add(r); extra.push(r);
  } else if (kind === 'dragon') { // tête tournée vers +x, mâchoires, cornes, cou et ailes
    P(L, 'sph', 0, 0, 0, 1.7, 1.25, 1.35, c1); P(L, 'cone', 1.25, -.05, 0, .95, 1.7, 1.05, c1, 0, -Math.PI / 2); P(L, 'cone', 1.0, -.62, 0, .62, 1.45, .82, c1, 0, -Math.PI / 2 - .35);
    for (const s of [-1, 1]) { P(L, 'cone', -.55, .75, s * .45, .26, 1.7, .26, c2, 0, 1.07); P(L, 'sph', .55, .32, s * .5, .28, .16, .16, C('#ffffff', 2.6)); P(L, 'cone', 1.5, -.42, s * .3, .1, .3, .1, c2, 0, Math.PI);
      tris(L, [[-2.2, .3, 0], [-4.2, 3, s * 4.4], [-3, 1.4, s * 5.4], [-1.6, .2, s * 3.4]], C(o.c1, .7)); }
    for (let i = 0; i < 5; i++) { const r = 1.1 - i * .16; P(L, 'sph', -1.6 - i * 1.05, -.25 - i * .3, Math.sin(i * 1.3) * .5, r * 1.6, r * 1.5, r * 1.5, c1); P(L, 'cone', -1.6 - i * 1.05, .55 - i * .3, Math.sin(i * 1.3) * .5, .22, .7 * r + .2, .22, c2); }
  } else { // éclipse : deux anneaux croisés autour d'un cœur sombre
    L.push(paint(new THREE.TorusGeometry(2.5, .14, 8, 40).rotateY(Math.PI / 2), c1)); L.push(paint(new THREE.TorusGeometry(2.2, .12, 8, 40).rotateY(Math.PI / 2).rotateX(.7), c2));
    P(L, 'sph', 0, 0, 0, 2.2, 2.2, 2.2, C('#0a0614'));
  }
  const geo = bake(L), mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const aura = new THREE.MeshBasicMaterial({ color: new THREE.Color(...C(o.c1 || '#ffd23a', .8)), transparent: true, opacity: .35, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false, fog: false });
  aura.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.18;'); };
  const m = new THREE.Mesh(geo, mat), a = new THREE.Mesh(geo, aura); m.renderOrder = a.renderOrder = 5; g.add(m, a);
  g.position.set(o.x, o.y, o.z); g.rotation.y = o.ang || 0; E.scene.add(g);
  const h = { g, kind, t: 0, life: o.life || 1.6, s: o.scale || 1, mats: [mat, aura, ...extra.map(e => e.material)], base: [.85, .35, 1], extra,
    at(x, y, z, ang) { g.position.set(x, y, z); if (ang !== undefined) g.rotation.y = ang; }, end() { if (this.t < this.life - .35) this.t = this.life - .35; } };
  fxList.push(h); return h;
}
function updateFx(T) {
  const dt = Math.max(0, Math.min(.1, T - fxLast)); fxLast = T;
  for (let i = fxList.length - 1; i >= 0; i--) { const h = fxList[i]; h.t += dt;
    if (h.t >= h.life) { E.scene.remove(h.g); h.g.children[0].geometry.dispose(); for (const m of h.mats) m.dispose(); for (const e of h.extra) e.geometry.dispose(); fxList.splice(i, 1); continue; }
    const k = Math.min(1, h.t / .22), e = 1 - Math.pow(1 - k, 3), f = Math.min(1, (h.life - h.t) / .35), pulse = 1 + Math.sin(T * 9) * .035;
    h.g.scale.setScalar(h.s * (.3 + .7 * e) * pulse); h.mats.forEach((m, j) => m.opacity = h.base[Math.min(j, 2)] * f);
    if (h.kind === 'eclipse') h.g.children[0].rotation.x = T * 2.2; if (h.kind === 'shield' && h.extra[0]) h.extra[0].rotation.x = T * 1.5; if (h.kind === 'dragon') h.g.children[0].rotation.z = Math.sin(T * 6) * .05; }
}

/* lumière de studio pour les portraits : douce, placée côté caméra, allumée le temps d'un rendu */
let pLight = null;
export function setPortraitLight(on, cx, cy, cz, tx, ty, tz) {
  if (!pLight) { pLight = new THREE.DirectionalLight(0xfff4e8, 0); E.scene.add(pLight, pLight.target); }
  pLight.intensity = on ? 3.6 : 0; if (on) { pLight.position.set(cx, cy + 1.2, cz); pLight.target.position.set(tx, ty, tz); }
}
