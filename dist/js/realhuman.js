import {portraitMode,portraitCandidates} from './portrait-policy.js';
// v44 : personnages réalistes (demande de Toledo). Corps, visages et cheveux « Universal Base Characters »
// et animations « Universal Animation Library » de Quaternius (CC0, domaine public). Les modèles sont dans
// assets/perso/ (allégés : textures webp, géométrie compressée meshopt).
// Principe : chaque personnage garde son squelette procédural (human.js) pour la compatibilité avec tout le
// jeu (accessoires, pouvoirs, poses). Près de la caméra, un corps GLB skinné le remplace à l'écran :
//  - si l'état a une vraie animation (marche, course, repos, conduite…), le GLB joue le clip et le squelette
//    procédural est recopié dessus (les accessoires suivent les mains, la tête…) ;
//  - sinon (pose spéciale, vol, téléphone…), le GLB recopie la pose du squelette procédural.
// Les vêtements sont peints sur le corps par le shader, aux couleurs de la tenue du personnage.
import { THREE, renderer, QKEY, TOUCH } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

export const REAL = { ready: false, failed: false, on: true, max: QKEY === 'low' ? 8 : QKEY === 'medium' ? 11 : TOUCH?14:18, dist: QKEY === 'low' ? 26 : 43, live: 0 };
try { const v = localStorage.getItem('lzs-real'); REAL.on=portraitMode(v)==='detail'; } catch (e) {}
export function setReal(on) { REAL.on = !!on; try { localStorage.setItem('lzs-real', on ? 'detail-v2' : 'simple-v2'); } catch (e) {} }

export const REG = new Set();
const T = { h: null, f: null }, CLIPS = {};
const CLIPMAP = { idle: 'Idle_Loop', walk: 'Walk_Loop', run: 'Jog_Fwd_Loop', sprint: 'Sprint_Loop', crouch: 'Crouch_Idle_Loop', crouchwalk: 'Crouch_Fwd_Loop',
  jump: 'Jump_Loop', drive: 'Driving_Loop', sit: 'Sitting_Idle_Loop', talk: 'Idle_Talking_Loop', talk_cautious: 'Idle_Talking_Loop', aim: 'Pistol_Aim_Neutral',
  fallen: 'Death01', dance: 'Dance_Loop', interact: 'Interact', stand: 'Idle_Loop' };
const ONCE = new Set(['Death01']);
const SEATED = new Set(['drive', 'sit']);
const LOCO = new Set(['walk', 'run', 'sprint', 'crouchwalk']);
// paires squelette procédural ↔ os du GLB (ordre parent → enfant)
const PAIRS = [['hips', 'pelvis'], ['torso', 'spine_01'], ['head', 'Head'], ['L.sh', 'upperarm_l'], ['L.el', 'lowerarm_l'], ['R.sh', 'upperarm_r'], ['R.el', 'lowerarm_r'],
  ['L.hip', 'thigh_l'], ['L.kn', 'calf_l'], ['R.hip', 'thigh_r'], ['R.kn', 'calf_r']];
const getP = (hm, k) => k.includes('.') ? hm[k[0]][k.slice(2)] : hm[k];

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), m1 = new THREE.Matrix4(), s1 = new THREE.Vector3();
function wq(o, out) { o.updateWorldMatrix(true, false); o.matrixWorld.decompose(v1, out, s1); return out; }
function wp(o, out) { o.updateWorldMatrix(true, false); return out.setFromMatrixPosition(o.matrixWorld); }
function setWorldQ(o, wquat) { wq(o.parent, q2); o.quaternion.copy(q2.invert().multiply(wquat)); }
function setWorldP(o, wpos) { o.parent.updateWorldMatrix(true, false); o.position.copy(o.parent.worldToLocal(v2.copy(wpos))); }

// ------------------------------------------------------------------ chargement
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
// modèles servis en base64 (.glb.b64.txt) : l'hébergement de l'artefact n'accepte pas les .glb
const load = async u => {
  let error;
  for(let i=0;i<2;i++)try{
    const res=await fetch('assets/perso/'+u+'.b64.txt',i?{cache:'reload'}:undefined);
    if(!res.ok)throw new Error(u+' HTTP '+res.status);
    const raw=atob((await res.text()).trim()),b=new Uint8Array(raw.length);
    for(let j=0;j<raw.length;j++)b[j]=raw.charCodeAt(j);
    return await loader.parseAsync(b.buffer,'assets/perso/');
  }catch(e){error=e;}
  throw error;
};
function skinAvg(tex) {
  try { const im = tex.image, c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; if (l > 70) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } }
    if (n) return new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace); } catch (e) {}
  return new THREE.Color(0xb07a58);
}
function template(gl, hairGl, fem) {
  const sc = gl.scene; sc.updateMatrixWorld(true);
  const bones = {}; sc.traverse(o => { if (o.isBone) bones[o.name] = o; });
  const meshes = []; sc.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  const body = meshes.find(m => /Superhero/.test(m.material.name)) || meshes[0];
  // orientation de repos (bras le long du corps) de chaque os apparié
  const C = {}, Q = n => wq(bones[n], new THREE.Quaternion());
  for (const [, b] of PAIRS) C[b] = Q(b);
  for (const sd of ['l', 'r']) {
    const a = wp(bones['upperarm_' + sd], new THREE.Vector3()), b = wp(bones['lowerarm_' + sd], new THREE.Vector3());
    const qd = new THREE.Quaternion().setFromUnitVectors(b.sub(a).normalize(), new THREE.Vector3(0, -1, 0));
    C['upperarm_' + sd].premultiply(qd); C['lowerarm_' + sd].premultiply(qd);
  }
  const Ci = {}; for (const k in C) Ci[k] = C[k].clone().invert();
  const P = n => wp(bones[n], new THREE.Vector3());
  const L = { sh: P('upperarm_l').x, el: P('lowerarm_l').x, wr: P('hand_l').x, neck: P('neck_01').y, hip: P('pelvis').y, thighY: P('thigh_l').y, ankle: P('foot_l').y, knee: P('calf_l').y, tz: P('spine_02').z, lx: P('thigh_l').x, lz: P('thigh_l').z };
  const hairs = {}; hairGl?.scene.traverse(o => { if (o.isSkinnedMesh) hairs[o.name] = o; });
  const pelvisRest = bones.pelvis.position.clone();
  // positions compressées (meshopt) : matrice qui ramène un sommet dans l'espace de la pose de repos
  const sk = body.skeleton, D = new THREE.Matrix4().multiplyMatrices(sk.bones[0].matrixWorld, sk.boneInverses[0]);
  // v48 : centre de l'œil gauche (cicatrice du héros), pris sur le maillage des yeux
  const eyeL = new THREE.Vector3(.032, P('Head').y + .093, .08);
  { const em = meshes.find(m => /Eye/.test(m.material.name)); if (em) { const g = em.geometry.attributes.position, sk2 = em.skeleton, D2 = new THREE.Matrix4().multiplyMatrices(sk2.bones[0].matrixWorld, sk2.boneInverses[0]), b = new THREE.Box3(), v = new THREE.Vector3();
    for (let i = 0; i < g.count; i++) { v.fromBufferAttribute(g, i).applyMatrix4(D2); if (v.x > 0) b.expandByPoint(v); } if (!b.isEmpty()) b.getCenter(eyeL); } }
  return { gl, sc, body, C, Ci, L, hairs, fem, pelvisRest, D, eyeL, avg: skinAvg(body.material.map), hipsDelta: P('pelvis').y - .98 };
}
const nullable=u=>load(u).catch(e=>{console.info('Accessoire réaliste indisponible :',u,e);return null;});
const fashion=Promise.all(['homme.glb','femme.glb'].map(load));
const hairsReady=Promise.all(['cheveux_h.glb','cheveux_f.glb'].map(nullable));
export const realReady=Promise.all([fashion,hairsReady]).then(([[h,f],[ch,cf]])=>{
 T.h=template(h,ch,false);T.f=template(f,cf,true);
 for(const t of [T.h,T.f])t.pelvisFix=new THREE.Vector3();
 REAL.ready=true;notifyPortrait();
}).catch(e=>{REAL.failed=true;notifyPortrait();console.warn('Personnages réalistes indisponibles :',e);});
nullable('anims.glb').then(an=>realReady.then(()=>{
 if(!an||!REAL.ready)return;
 let ref=null;an.scene.traverse(o=>{if(o.name==='pelvis')ref=o.position.clone();});
 for(const t of [T.h,T.f])if(ref)t.pelvisFix.copy(t.pelvisRest).sub(ref);
 for(const c of an.animations)CLIPS[c.name]=c;
}));

// ------------------------------------------------------------------ v48 : crâne du corps GLB (triangles de la tête, au-dessus de la lisière des cheveux)
// renvoyé dans le repère de l'os Head : des cheveux construits dessus et attachés à cet os collent parfaitement à la tête
export function scalpOf(t) {
  if (t.scalp) return t.scalp;
  const b = t.body, g = b.geometry, sk = b.skeleton, head = t.sc.getObjectByName('Head'), hi = head.matrixWorld.clone().invert();
  const D3 = new THREE.Matrix3().setFromMatrix4(t.D), H3 = new THREE.Matrix3().setFromMatrix4(hi), hIdx = sk.bones.findIndex(x => x.name === 'Head');
  const P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, I = g.index;
  const ok = new Uint8Array(P.count), lp = new Float32Array(P.count * 3), ln = new Float32Array(P.count * 3), v = new THREE.Vector3(), n = new THREE.Vector3();
  const bb = new THREE.Box3();
  for (let i = 0; i < P.count; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (SI.getComponent(i, k) === hIdx) w += SW.getComponent(i, k);
    if (w < .9) continue;
    v.fromBufferAttribute(P, i).applyMatrix4(t.D).applyMatrix4(hi); n.fromBufferAttribute(N, i).applyMatrix3(D3).applyMatrix3(H3).normalize();
    lp.set([v.x, v.y, v.z], i * 3); ln.set([n.x, n.y, n.z], i * 3); bb.expandByPoint(v);
    // lisière : front haut, tempes au-dessus des oreilles, nuque
    const z = v.z, hl = z > .05 ? .136 : z > -.02 ? .136 - (.05 - z) / .07 * .04 : .098 - Math.min(1, (-.02 - z) / .06) * .085;
    if (v.y > hl) ok[i] = 1;
  }
  const p = [], nn = [];
  const cnt = I ? I.count : P.count, idx = j => I ? I.getX(j) : j;
  for (let j = 0; j < cnt; j += 3) { const a = idx(j), b2 = idx(j + 1), c = idx(j + 2); if (!(ok[a] && ok[b2] && ok[c])) continue;
    for (const q of [a, b2, c]) { p.push(lp[q * 3], lp[q * 3 + 1], lp[q * 3 + 2]); nn.push(ln[q * 3], ln[q * 3 + 1], ln[q * 3 + 2]); } }
  t.scalp = { p: new Float32Array(p), n: new Float32Array(nn), yTop: bb.max.y, zFront: bb.max.z };
  return t.scalp;
}

// ------------------------------------------------------------------ matériau : peau teintée + vêtements peints
function bodyMaterial(t, hm) {
  const m = t.body.material.clone(); m.side = THREE.FrontSide;
  const U = { uTop: { value: new THREE.Color() }, uUp: { value: new THREE.Color() }, uLo: { value: new THREE.Color() }, uPants: { value: new THREE.Color() }, uShoe: { value: new THREE.Color() }, uPantsR: { value: new THREE.Color() },
    uShirt: { value: new THREE.Color() }, uTie: { value: new THREE.Color() }, uCfg: { value: new THREE.Vector4() }, uL: { value: new THREE.Vector4(t.L.sh, t.L.el, t.L.wr, t.L.neck) }, uL2: { value: new THREE.Vector4(t.L.hip + .07, t.L.ankle + .03, t.L.knee, 0) }, uD: { value: t.D }, uL3: { value: new THREE.Vector4(t.L.tz, t.L.lx, t.L.lz, 0) }, uHero: { value: new THREE.Vector4() }, uFaceLift: { value: .22 }, uEye: { value: new THREE.Vector4(t.eyeL.x, t.eyeL.y, t.eyeL.z, 0) } };
  m.userData.U = U;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    // vêtements : sous le tissu, la normale suit un cylindre lisse (plus de muscles ni de poitrine nue) et le tissu est un peu gonflé
    s.vertexShader = 'varying vec3 vB;\nuniform mat4 uD; uniform vec4 uL, uL2, uL3, uCfg, uHero;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  vB = (uD * vec4(position, 1.)).xyz; vec3 cN = objectNormal; float cM = 0.;
  { mat3 D3 = mat3(uD); vec3 nb = normalize(D3 * objectNormal); float ax = abs(vB.x), y = vB.y;
    float arm = smoothstep(uL.x * .8, uL.x * .86, ax) * step(uL.w - .32, y);
    float trunk = (1. - arm) * step(uL2.x - .02, y) * step(y, uL.w - .03);
    float legs = (1. - arm) * step(y, uL2.x) * step(uL2.y - .02, y);
    vec2 r = trunk > .5 ? vec2(vB.x * .8, vB.z - uL3.x) : vec2(ax - uL3.y, vB.z - uL3.z);
    vec3 rad = normalize(vec3(normalize(r + 1e-5) * sqrt(max(1. - nb.y * nb.y * .16, 0.)), nb.y * .4)); rad.x *= sign(vB.x) * (trunk > .5 ? sign(vB.x) : 1.);
    float k = trunk * .75 + legs * .6 + arm * (uCfg.x > .5 ? .35 : 0.);
    float feet = (1. - arm) * step(y, uL2.y - .02);
    cM = trunk * .012 + legs * (.008 + max(uL2.z - y, 0.) * .05) + feet * .012 + arm * step(.5, uCfg.x) * .006;
    if (uHero.x > .5 && uHero.x < 1.5) cM += arm * step(uL.y - .012, ax) * step(ax, uL.y + .045) * .011; // manches retroussées (gilet)
    nb = normalize(mix(nb, rad, k)); cN = normalize(transpose(D3) * nb); objectNormal = normalize(mix(objectNormal, cN, k)); cN = objectNormal; }`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += cN * cM / length(mat3(uD)[0]);');
    s.fragmentShader = 'varying vec3 vB;\nuniform vec3 uTop, uUp, uLo, uPants, uPantsR, uShoe, uShirt, uTie; uniform vec4 uCfg, uL, uL2, uL3, uHero, uEye;\nuniform float uFaceLift; float clothM, hRough = -1., scarG = 0.; vec3 geoN;\nfloat sgD(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
  { float ax = abs(vB.x), y = vB.y, e = .006;
    float arm = smoothstep(uL.x * .82 - e, uL.x * .82 + e, ax) * step(uL.w - .32, y);
    float hand = smoothstep(uL.z - .015 - e, uL.z - .015 + e, ax) * arm;
    float upArm = arm * (1. - smoothstep(mix(uL.x, uL.y, .55) - e, mix(uL.x, uL.y, .55) + e, ax));
    float loArm = arm * (1. - upArm) * (1. - hand);
    float trunk = (1. - arm) * step(uL2.x, y) * (1. - smoothstep(uL.w - .02 - e, uL.w - .02 + e, y + max(vB.z, 0.) * .45 - ax * .35));
    float legs = (1. - arm) * (1. - step(uL2.x, y)) * step(uL2.y, y);
    float feet = (1. - arm) * (1. - step(uL2.y, y));
    float vneck = uCfg.y * step(0., vB.z) * (1. - smoothstep(-.004, .004, ax - (y - (uL.w - .3)) * .42)) * step(uL.w - .3, y);
    vec3 top = mix(uTop, uShirt, vneck);
    float tie = uCfg.z * vneck * (1. - smoothstep(.016 - (uL.w - y) * .03, .02 - (uL.w - y) * .03, ax)) * step(uL.w - .52, y);
    top = mix(top, uTie, tie);
    float belt = trunk * (1. - smoothstep(.0, .02, y - uL2.x)) * uCfg.w;
    vec3 col = diffuseColor.rgb; float cm = 0.;
    if (trunk > .5) { col = mix(top, vec3(.05), belt); cm = 1.; }
    if (legs > .5) { col = vB.x > 0. ? uPants : uPantsR; cm = 1.; }
    if (feet > .5) { col = uShoe; cm = 1.; }
    if (upArm > .5 && uCfg.x > .5) { col = uUp; cm = 1.; }
    if (loArm > .5 && uCfg.x > 1.5) { col = uLo; cm = 1.; }

    if (uHero.x > .5) { // v48 : tenue du héros (Kaito)
      float st = uHero.x, nk = uL.w, front = step(0., vB.z);
      float angT = atan(vB.z - uL3.x, vB.x), angL = atan(vB.z - uL3.z, ax - uL3.y);
      float pin = st < 1.5 ? (trunk * step(.86, abs(fract(angT * 12.) - .5) * 2.) + legs * step(.86, abs(fract(angL * 6.) - .5) * 2.)) : 0.;
      col += pin * vec3(.09, .1, .13);
      if (trunk > .5) {
        float vo = st < 2.5 ? .42 : .24, vd = st < 1.5 ? .27 : st < 2.5 ? .36 : .5;
        float v = front * step(nk - vd, y) * (1. - smoothstep(-.003, .003, ax - (y - (nk - vd)) * vo));
        vec3 inner = st < 2.5 ? uShirt : vec3(.035, .035, .04);
        float collar = step(nk - .045, y) * (st < 2.5 ? 1. : 0.);
        col = mix(col, inner, max(v, collar));
        if (st < 1.5) { // cravate, pince dorée, boutons du gilet, épingle éclair
          float tw = .014 + (nk - y) * .05, tie = v * (1. - step(tw, ax)) * step(nk - .3, y);
          col = mix(col, mix(uTie, uTie * 1.8, step(.5, fract((vB.x + y) * 90.))), tie);
          col = mix(col, vec3(.85, .62, .16), tie * (1. - step(.005, abs(y - (nk - .16)))));
          float bt = (1. - v) * front * step(length(vec2(ax, fract((y - nk) / .045) * .045 - .022)), .0055) * step(nk - .5, y) * step(y, nk - .27);
          col = mix(col, vec3(.08, .09, .12), bt);
          float bolt = front * step(abs(vB.x - .075) + abs(y - (nk - .19)) * .45, .009);
          col = mix(col, vec3(.95, .7, .2), bolt);
        } else if (st < 2.5) { // revers du costume
          col *= 1. - .25 * front * (1. - smoothstep(.002, .005, abs(ax - (y - (nk - vd)) * vo - .004))) * step(nk - vd, y);
          col = mix(col, vec3(.95, .7, .2), front * step(abs(vB.x - .075) + abs(y - (nk - .19)) * .45, .009));
        } else { // fermeture éclair du blouson
          col = mix(col, vec3(.7), front * (1. - smoothstep(.0015, .003, abs(ax - (y - (nk - vd)) * vo - .006))) * step(nk - vd, y));
        }
        float belt = 1. - smoothstep(.03, .034, y - uL2.x);
        col = mix(col, mix(vec3(.3, .17, .09), vec3(.85, .62, .16), front * step(ax, .018)), belt * (st < 2.5 ? 1. : .0));
      }
      if (st < 1.5 && loArm > .5 && ax < uL.y + .045) { col = uUp; cm = 1.; }
      float glove = arm * step(uL.z - .035, ax) * step(ax, uL.z + .1);
      if (glove > .5) { col = vec3(.035, .035, .04); cm = 1.; hRough = .45; }
      float wrist = arm * step(uL.z - .07, ax) * step(ax, uL.z - .036);
      if (wrist > .5 && vB.x > 0.) { col = vec3(.85, .62, .16); cm = 1.; hRough = .25; }
      if (wrist > .5 && vB.x < 0. && ax > uL.z - .062) { col = mix(vec3(.28, .05, .04), vec3(.12, .08, .06), step(0., sin(ax * 700.))); cm = 1.; hRough = .3; }
      if (st > 2.5 && (trunk > .5 || upArm > .5 || loArm > .5)) hRough = .36;
      if (feet > .5) hRough = .3;
      // cicatrice : fissures rouges autour de l'œil gauche (le visage ne change pas)
      if (y > uL.w + .03 && vB.z > uEye.z - .04 && arm < .5) {
        vec2 e = vec2(vB.x - uEye.x, y - uEye.y); float d = 1.;
        d = min(d, sgD(e, vec2(.006, .012), vec2(.0, .03))); d = min(d, sgD(e, vec2(.0, .03), vec2(.01, .046))); d = min(d, sgD(e, vec2(.01, .046), vec2(.004, .062)));
        d = min(d, sgD(e, vec2(.0, .03), vec2(-.013, .04)));
        d = min(d, sgD(e, vec2(-.002, -.012), vec2(.007, -.028))); d = min(d, sgD(e, vec2(.007, -.028), vec2(-.001, -.046))); d = min(d, sgD(e, vec2(.007, -.028), vec2(.021, -.037)));
        d = min(d, sgD(e, vec2(.019, .003), vec2(.031, .012)));
        float core = 1. - smoothstep(.0005, .0011, d); scarG = (1. - smoothstep(.0008, .003, d)) * .25 + core * .35;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .01, .015), max(core, (1. - smoothstep(.0008, .002, d)) * .45));
      }
    }
    float sole = feet * (1. - smoothstep(.022, .03, y));
    col = mix(col, mix(vec3(.025), vec3(.22), step(.45, dot(uShoe, vec3(.333)))), sole);
    vec3 q = vB * 260.; float grain = .5 + .25 * sin(q.x + sin(q.y * .7)) * sin(q.y * 1.3 + q.z) ;
    float fold = .5 + .5 * sin(y * 70. + sin(vB.x * 40.) * 1.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, col * (.9 + .08 * grain - .1 * fold * (legs + trunk) * .5), cm); clothM = cm; }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n geoN = normal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, geoN, clothM));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .86, clothM); roughnessFactor = mix(roughnessFactor, .45, step(.5, clothM) * step(vB.y, uL2.y) * (1. - step(uL2.x, vB.y))); if (hRough > 0.) roughnessFactor = hRough;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
       float faceArea=smoothstep(uL.w+.012,uL.w+.074,vB.y)*(1.-smoothstep(.115,.167,abs(vB.x)))*(1.-clothM);
       float bounce=uFaceLift*(.69+.31*max(0.,geoN.z));
       totalEmissiveRadiance+=diffuseColor.rgb*(faceArea*bounce+.033);
       totalEmissiveRadiance+=scarG*vec3(1.,.06,.08)*.72;`);
  };
  m.customProgramCacheKey = () => 'lzs-body-portrait-v2';
  return m;
}
const colOf = o => { let c = null; if (o) o.traverse(q => { if (!c && q.isMesh && q.material && q.material.color) c = q.material; }); return c; };
function updateColors(hm) {
  const R = hm.real, U = R.mat.userData.U, skin = hm.skinM;
  const top = hm.chest.material, up = colOf(hm.L.up), lo = colOf(hm.L.lo), th = colOf(hm.L.th), ft = hm.L.ft.material;
  U.uTop.value.copy(top.color); if (up) U.uUp.value.copy(up.color); if (lo) U.uLo.value.copy(lo.color);
  if (th) U.uPants.value.copy(th.color); U.uShoe.value.copy(ft.color);
  const sleeves = up && up !== skin && up.color.getHex() !== skin.color.getHex() ? (lo && lo !== skin && lo.color.getHex() !== skin.color.getHex() ? 2 : 1) : 0;
  const vis = o => !!o && (o.visible || !!o.userData.rh);
  U.uCfg.value.set(sleeves, hm.shirtM && vis(hm.dressO) ? 1 : 0, vis(hm.tieO) ? 1 : 0, hm.look && hm.look.outfit !== 7 && !hm.angel ? 1 : 0);
  if (hm.shirtM) U.uShirt.value.copy(hm.shirtM.color); if (hm.tieO) U.uTie.value.copy(hm.tieO.material.color);
  const thR = colOf(hm.R.th); U.uPantsR.value.copy(thR ? thR.color : U.uPants.value);
  R.mat.color.setRGB(skin.color.r / R.t.avg.r, skin.color.g / R.t.avg.g, skin.color.b / R.t.avg.b).multiplyScalar(.92);
  if (R.hairMat) R.hairMat.color.copy(hm.hairM.color).multiplyScalar(1.6);
  U.uFaceLift.value = hm.heroPortrait || hm.angel ? .39 : (hm.namedPortrait||hm.g.userData.realPriority) ? .34 : .29;
  U.uHero.value.x = hm.angel ? (hm.angel.style | 0) + 1 : 0;
  if (hm.angel) { U.uShirt.value.setHex(hm.angel.style === 1 ? 0xf4f1ea : 0xf2f1ee); U.uTie.value.setHex(0x2a1218); }
}

// ------------------------------------------------------------------ construction d'un corps réaliste pour un personnage
let heroHair = null; export function setHeroHair(f) { heroHair = f; }
const HAIR_H = ['Hair_Buzzed', 'Hair_SimpleParted', 'Hair_SimpleParted', 'Hair_Buzzed', 'Hair_SimpleParted', 'Hair_SimpleParted', 'Hair_Buzzed', 'Hair_SimpleParted'];
const HAIR_F = ['Hair_BuzzedFemale', 'Hair_Long', 'Hair_Long', 'Hair_BuzzedFemale', 'Hair_Long', 'Hair_Buns', 'Hair_Buns', 'Hair_Buns'];
function build(hm) {
  const t = hm.look && hm.look.body === 1 ? T.f : T.h, root = skClone(t.sc), bones = {};
  root.traverse(o => { if (o.isBone) bones[o.name] = o; });
  const mat = bodyMaterial(t, hm); let body = null;
  root.traverse(o => { if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = true; if (o.name === t.body.name || o.material.name === t.body.material.name) { o.material = mat; body = o; } else if(/Eye/.test(o.material.name)){const e=o.material.clone(); e.emissive.setHex(0xffffff);e.emissiveMap=e.map;e.emissiveIntensity=.055;o.material=e;} } });
  const R = { t, root, bones, mat, body, mixer: new THREE.AnimationMixer(root), act: null, clip: null, snap: [], frame: -1, on: false, hidden: [], pos0: PAIRS.map(([pk]) => getP(hm, pk).position.clone()) };
  // cheveux et barbe : maillages du même squelette, reliés aux os de ce clone
  const want = []; const lk = hm.look || {};
  if (hm.hairObj && hm.hairObj.visible !== false) want.push((t.fem ? HAIR_F : HAIR_H)[lk.hair | 0] || (t.fem ? 'Hair_Long' : 'Hair_SimpleParted'));
  if (!t.fem && lk.beard && hm.beardObj && hm.beardObj.visible !== false) want.push('Hair_Beard');
  if (lk.hat === 1 || lk.hat === 2 || lk.hat === 3) { const i = want.findIndex(n => /Long|Buns|Parted/.test(n)); if (i >= 0) want[i] = t.fem ? 'Hair_BuzzedFemale' : 'Hair_Buzzed'; }
  for (const n of want) { const src = t.hairs[n]; if (!src) continue;
    if (!R.hairMat) { R.hairMat = src.material.clone(); }
    const sm = new THREE.SkinnedMesh(src.geometry, R.hairMat); sm.frustumCulled = false; sm.castShadow = true;
    sm.bind(new THREE.Skeleton(src.skeleton.bones.map(b => bones[b.name]), src.skeleton.boneInverses), src.bindMatrix.clone());
    body.parent.add(sm); }
  root.traverse(o => { if (o.isSkinnedMesh && o !== body && /Hair/.test(o.material.name)) { if (!R.hairMat) R.hairMat = o.material.clone(); o.material = R.hairMat; } });
  // v48 : cheveux du héros taillés dans le crâne GLB et attachés à l'os de la tête
  if (hm.angel && hm.angel.hairFor && heroHair) { const sc = scalpOf(t); const hh = heroHair(sc); bones.Head.add(hh); R.heroHair = hh; }
  root.visible = false; hm.g.add(root); hm.real = R; updateColors(hm);
  return R;
}

// ------------------------------------------------------------------ bascule procédural ↔ réaliste
function setOn(hm, on) {
  const R = hm.real; if (R.on === on) return; R.on = on; R.root.visible = on;
  if (hm.angel) { const a = hm.angel; if (a.A) a.A.visible = !on; for (const o of a.procHead || []) o.visible = !on; if (a.extra) for (const o of a.extra) o.visible = !on; } // v48 : le corps réaliste peint la tenue et porte ses propres cheveux
  if (on) { R.hidden.length = 0; hm.g.traverse(o => { if (o.isMesh && o.userData.rb && o.visible) { o.visible = false; o.userData.rh = 1; R.hidden.push(o); } }); R.frame = -1; }
  else { for (const o of R.hidden) { o.visible = true; o.userData.rh = 0; } R.hidden.length = 0; PAIRS.forEach(([pk], i) => getP(hm, pk).position.copy(R.pos0[i])); }
}

// animation : appelée par animate() de human.js
let FRAME = 0;
export function realAnimate(h, state, dt, speedMul, P) {
  const R = h.real; if (!R || !R.on) return;
  const name = CLIPMAP[state], clip = name && CLIPS[name];
  if (!clip) { if (R.act) { R.act.fadeOut(.2); R.act = null; R.clip = null; } R.mode = 'B'; R.frame = FRAME; R.mixer.update(dt); return; }
  if (R.clip !== name) {
    const a = R.mixer.clipAction(clip); a.reset(); a.enabled = true; a.setEffectiveWeight(1);
    if (ONCE.has(name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(THREE.LoopRepeat, Infinity);
    if (R.act) a.crossFadeFrom(R.act, R.mode === 'A' ? .22 : .12, false); a.play(); R.act = a; R.clip = name;
  }
  R.mode = 'A'; R.act.timeScale = LOCO.has(state) ? Math.max(.6, Math.min(1.8, speedMul || 1)) : 1;
  R.mixer.update(dt);
  const pel = R.bones.pelvis; pel.position.add(R.t.pelvisFix);
  // assis / au volant : bassin à la hauteur attendue par le jeu (siège, voiture)
  R.root.position.y = 0;
  if (SEATED.has(state)) { R.root.updateWorldMatrix(true, true); h.g.updateWorldMatrix(true, false); const py = h.g.worldToLocal(wp(pel, v1)).y; R.root.position.y = (.98 + (P.rootY || 0)) + R.t.hipsDelta - py; }
  glbToProxy(h); R.frame = FRAME;
}
function glbToProxy(h) {
  const R = h.real, t = R.t;
  for (let i = 0; i < PAIRS.length; i++) {
    const [pk, bn] = PAIRS[i], p = getP(h, pk), b = R.bones[bn];
    wq(b, q1).multiply(t.Ci[bn]); setWorldQ(p, q1);
    wp(b, v1); if (pk === 'hips') { v1.y -= t.hipsDelta * h.g.scale.y; }
    setWorldP(p, v1); p.updateWorldMatrix(false, false);
    (R.snap[i] || (R.snap[i] = new THREE.Quaternion())).copy(p.quaternion);
  }
}
function proxyToGlb(h, only) {
  const R = h.real, t = R.t;
  for (let i = 0; i < PAIRS.length; i++) {
    if (only && !only[i]) continue;
    const [pk, bn] = PAIRS[i], p = getP(h, pk), b = R.bones[bn];
    wq(p, q1).multiply(t.C[bn]); setWorldQ(b, q1); b.updateWorldMatrix(false, true);
    if (pk === 'hips' && !only) { wp(p, v1); v1.y += t.hipsDelta * h.g.scale.y; setWorldP(b, v1); b.updateWorldMatrix(false, true); }
  }
}

// ------------------------------------------------------------------ sélection par distance + synchro avant chaque rendu
export function registerHuman(hm) { REG.add(hm); }
const camP = new THREE.Vector3(), hp = new THREE.Vector3();
function inScene(o, sc) { let v = o, n = 0; while (v) { if (!v.visible) return false; if (v === sc) return true; v = v.parent; if (++n > 40) return false; } return false; }
function sync(sc, cam) {
  FRAME++;
  if (!REAL.ready || !cam || !REAL.on) {
   if(!REAL.on)for(const hm of REG)if(hm.real?.on)setOn(hm,false);
   return cam?[...REG].filter(hm=>hm.g.userData.realOnly&&inScene(hm.g,sc)).map(hm=>hm.g):[];
  }
  cam.getWorldPosition(camP);
  const visible=[];
  for (const hm of REG) {
    if (!hm.g.parent) { if (hm.real && hm.real.on) setOn(hm, false); if (++hm.orphan > 900) REG.delete(hm); continue; }
    hm.orphan=0;
    if(hm.g.userData.staticSculpture){if(hm.real?.on)setOn(hm,false);continue;}
    if(!inScene(hm.g,sc)){if(hm.real?.on)setOn(hm,false);continue;}
    hm.g.getWorldPosition(hp);
    const d=hp.distanceTo(camP)/Math.max(.5,hm.g.scale.y);hm.camD=d;
    visible.push({hm,distance:d,hero:!!hm.heroPortrait,named:hm.g.userData.realPriority||(hm.namedPortrait?3:0)});
  }
  const cand=portraitCandidates(visible,REAL.max,REAL.dist), active=new Set(cand.map(x=>x.hm)), culled=[];
  for(const {hm} of visible)if(!active.has(hm)){
    if(hm.real?.on)setOn(hm,false);
    culled.push(hm.g);
  }
  let built=0;REAL.live=0;
  for(const item of cand){
    const hm=item.hm;
    if(!hm.real){
      if(built>=3&&!item.hero){culled.push(hm.g);continue;}
      if(hm.portraitFailure){if(hm.g.userData.realOnly||!item.hero&&!item.named)culled.push(hm.g);continue;}
      try{build(hm);built++;}catch(e){console.warn(e);hm.portraitFailure=true;if(hm.g.userData.realOnly||!item.hero&&!item.named)culled.push(hm.g);continue;}
    }
    setOn(hm,true);REAL.live++;
    const R = hm.real; updateColors(hm);
    if (R.frame !== FRAME - 1 && R.frame !== FRAME) { R.root.position.y = 0; proxyToGlb(hm); continue; } // pas animé ce tour-ci : suit la pose procédurale
    if (R.mode === 'B') { proxyToGlb(hm); continue; }
    // mode clip : on ne reprend que ce que le jeu a modifié après l'animation (poses de vol, canne à pêche…)
    let diff = null;
    for (let k = 0; k < PAIRS.length; k++) { const p = getP(hm, PAIRS[k][0]), s = R.snap[k]; if (s && Math.abs(p.quaternion.dot(s)) < .9999) (diff || (diff = []))[k] = 1; }
    if (diff) proxyToGlb(hm, diff);
  }
  return culled;
}
const _render = renderer.render.bind(renderer);
renderer.render=function(sc,cam){
 const hidden=[];
 try{
   if(sc?.isScene&&cam){
     const culled=sync(sc,cam);
     for(const g of culled)if(g.visible){g.visible=false;hidden.push(g);}
   }
 }catch(e){console.warn(e);}
 try{return _render(sc,cam);}finally{for(const g of hidden)g.visible=true;}
};

function notifyPortrait(){if(typeof document!=='undefined')for(const b of document.querySelectorAll('[id$="-real"]'))b.dispatchEvent(new Event('lab'));}
// bouton « Personnages : réalistes / simples » (écran titre et menu pause), pour les téléphones plus faibles
function addToggle() {
  for (const li of document.querySelectorAll('li')) if (/Poly Haven/.test(li.textContent) && !li.parentNode.querySelector('.cr-real')) { const n = document.createElement('li'); n.className = 'cr-real'; n.textContent = 'Personnages réalistes et animations : Quaternius (Universal Base Characters, Universal Animation Library), licence CC0.'; li.after(n); }
  for (const ref of ['btn-q', 'btn-time']) {
    const r = document.getElementById(ref); if (!r || document.getElementById(ref + '-real')) continue;
    const b = document.createElement('button'); b.className = 'btn small'; b.type = 'button'; b.id = ref + '-real';
    const lab = () => { b.textContent = 'Personnages : ' + (REAL.failed ? 'réalistes indisponibles' : REAL.on ? (REAL.ready?'réalistes':'chargement 3D…') : 'simples'); };
    b.onclick = e => { e.stopPropagation(); setReal(!REAL.on); for (const B of document.querySelectorAll('[id$="-real"]')) B.dispatchEvent(new Event('lab')); };
    b.addEventListener('lab', lab); lab(); r.after(b);
  }
}
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addToggle); else addToggle(); }
