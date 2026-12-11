import { arvelTexture, arvelDistance } from './arvel-assets.js';
import {cheneFacadePal} from './sainte-luce.js';
// v43 « Bâtiments ressemblants » : les vrais bâtiments de la Riviera (Vevey, Montreux, Villeneuve, quartier de la gare CFF)
// refaits d'après les données officielles (swissBUILDINGS3D 3.0 : emprise et point haut du toit ; GWR : étages, genre, adresse).
// - Les îlots fusionnés par swissBUILDINGS3D (un seul contour pour tout un pâté de maisons) sont redécoupés en immeubles
//   mitoyens de 10 à 17 m de façade, avec cour intérieure, chacun avec sa teinte, son nombre d'étages et son toit.
// - Hauteur de corniche = hauteur mesurée − hauteur du toit (avant : murs montés jusqu'au faîte + toit en plus).
// - Toits à quatre pans (croupes) ou à deux pans sur rue, avant-toits, lucarnes, cheminées ; toits plats avec acrotère.
// - Façades vaudoises en shader : étages réels, rez commerciaux (vitrines, enseignes, stores), volets à lames,
//   encadrements en molasse, chaînes d'angle, corniches, soubassements ; immeubles modernes à balcons filants ;
//   hôtels Belle Époque (toits à la Mansart en ardoise) ; églises avec clocher et flèche ; tours bleues de la Route d'Arvel.
import { THREE } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, WORLD } from './materials.js';
import { MASONRY_GLSL, bayWidth } from './architecture-finish.js';

// ---------------------------------------------------------------- outils de polygones (plan x, z ; sens trigonométrique = aire > 0)
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length]; a += x0 * z1 - x1 * z0; } return a / 2; };
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function segDist(p, a, b) { const ex = b[0] - a[0], ez = b[1] - a[1], l2 = ex * ex + ez * ez || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / l2)); return Math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ez * t); }
function dp(pts, tol) { // Douglas-Peucker sur une polyligne ouverte
  if (pts.length < 3) return pts.slice(); let md = 0, mi = 0; for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i], pts[0], pts[pts.length - 1]); if (d > md) { md = d; mi = i; } }
  if (md <= tol) return [pts[0], pts[pts.length - 1]]; const a = dp(pts.slice(0, mi + 1), tol), b = dp(pts.slice(mi), tol); return a.slice(0, -1).concat(b);
}
function simplify(p, tol) {
  let q = []; for (const v of p) if (!q.length || dist(q[q.length - 1], v) > .25) q.push(v);
  if (q.length > 3 && dist(q[0], q[q.length - 1]) < .25) q.pop(); if (q.length < 3) return null;
  if (q.length > 4 && tol > 0) { let fi = 0, fd = 0; for (let i = 1; i < q.length; i++) { const d = dist(q[0], q[i]); if (d > fd) { fd = d; fi = i; } }
    const a = dp(q.slice(0, fi + 1), tol), b = dp(q.slice(fi).concat([q[0]]), tol); const r = a.slice(0, -1).concat(b.slice(0, -1)); if (r.length >= 3 && Math.abs(area(r)) > Math.abs(area(q)) * .8) q = r; }
  // sommets presque alignés
  for (let k = 0; k < 3 && q.length > 3; k++) { const o = []; for (let i = 0; i < q.length; i++) { const a = q[(i - 1 + q.length) % q.length], b = q[i], c = q[(i + 1) % q.length]; const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1]; const cr = Math.abs(ux * vz - uz * vx) / ((Math.hypot(ux, uz) * Math.hypot(vx, vz)) || 1); if (cr > .1 || ux * vx + uz * vz < 0) o.push(b); } if (o.length >= 3) q = o; }
  if (area(q) < 0) q.reverse(); return q;
}
function offsetPoly(p, d) { // d > 0 : vers l'intérieur (onglets)
  const n = p.length, o = [];
  for (let i = 0; i < n; i++) { const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n];
    let l1 = dist(a, b) || 1, l2 = dist(b, c) || 1; const n1 = [(b[1] - a[1]) / l1, -(b[0] - a[0]) / l1], n2 = [(c[1] - b[1]) / l2, -(c[0] - b[0]) / l2]; // normales extérieures
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; const s = k < .15 ? 1 / .15 : 1 / k;
    o.push([b[0] - (n1[0] + n2[0]) * d * s, b[1] - (n1[1] + n2[1]) * d * s]); }
  return o;
}
function segX(a, b, c, d) { const d1 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), d2 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]), d3 = (d[0] - c[0]) * (a[1] - c[1]) - (d[1] - c[1]) * (a[0] - c[0]), d4 = (d[0] - c[0]) * (b[1] - c[1]) - (d[1] - c[1]) * (b[0] - c[0]); return d1 * d2 < 0 && d3 * d4 < 0; }
function validInset(p, q) {
  const n = p.length; if (area(q) <= .5) return false;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, ex = p[j][0] - p[i][0], ez = p[j][1] - p[i][1], fx = q[j][0] - q[i][0], fz = q[j][1] - q[i][1]; if (ex * fx + ez * fz <= 0.05 * (ex * ex + ez * ez)) return false; }
  if (n > 3) for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; if (segX(q[i], q[(i + 1) % n], q[j], q[(j + 1) % n])) return false; }
  return true;
}
function bestInset(p, d) { // plus grand retrait valide ≤ d
  let q = offsetPoly(p, d); if (validInset(p, q)) return { q, d };
  let lo = 0, hi = d, best = null; for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2, qq = offsetPoly(p, m); if (validInset(p, qq)) { lo = m; best = qq; } else hi = m; }
  return best ? { q: best, d: lo } : { q: p.map(v => v.slice()), d: 0 };
}
function hull(pts) { const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1)); }
function obb(p) { // rectangle d'aire minimale : axe u (le long), v (travers)
  const h = hull(p); let best = null;
  for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length], l = dist(a, b); if (l < .01) continue; const ca = (b[0] - a[0]) / l, sa = (b[1] - a[1]) / l;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, z] of h) { const u = x * ca + z * sa, v = -x * sa + z * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, ca, sa, u0, u1, v0, v1 }; }
  if (!best) return null; if (best.u1 - best.u0 < best.v1 - best.v0) { const { ca, sa, u0, u1, v0, v1 } = best; best = { A: best.A, ca: -sa, sa: ca, u0: v0, u1: v1, v0: -u1, v1: -u0 }; }
  best.L = best.u1 - best.u0; best.W = best.v1 - best.v0; return best;
}
function clipHalf(p, nx, nz, c) { // garde n·x ≤ c
  const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], da = a[0] * nx + a[1] * nz - c, db = b[0] * nx + b[1] * nz - c;
    if (da <= 0) o.push(a); if ((da < 0) !== (db < 0)) { const t = da / (da - db); o.push(lerp2(a, b, t)); } } return o; }

// ---------------------------------------------------------------- palettes réalistes (crépis vaudois, molasse, tuiles)
const PAL = {
  old: [0xf1e7cf, 0xeadcbc, 0xf3ecdc, 0xe9d6a8, 0xefe0b4, 0xe6d2b2, 0xdcd6c8, 0xf2e2c2, 0xe8cfae, 0xead9c6, 0xe2dccb, 0xeee4d0, 0xf0d9a6, 0xdfd0b0, 0xe7c9a7, 0xd9dccf],
  hotel: [0xf3ecdd, 0xefe4c9, 0xf4ead2, 0xeee0bc, 0xf2e6cf, 0xe9dcc4],
  modern: [0xeceae4, 0xe0ddd5, 0xd9d3c6, 0xe7e1d2, 0xd2cfc8, 0xe6dccb, 0xdedad0, 0xc9c3b8],
  villa: [0xf4f0e6, 0xf0e6cc, 0xefe2bf, 0xe9dcc2, 0xf2ead8, 0xe6d8b8, 0xeadfc9],
  shed: [0xb9b5ad, 0xa9a59d, 0xc4bfb4, 0x8a7458],
  ind: [0xc9c7c2, 0xb7b9ba, 0xd4d0c6, 0xaeb3b6],
  church: [0xd9d0b8, 0xcfc6ac, 0xd4ccb6],
};
const TILE = [[.86, .64, .55], [.8, .58, .5], [.74, .55, .5], [.9, .7, .6], [.66, .5, .45], [.78, .66, .6]]; // multiplicateurs de la texture de tuiles
const SLATE = [[.82, .85, .9], [.72, .74, .78], [.9, .9, .92]];
const AWN = [0x7a1f2b, 0x1f4a3a, 0x1d2b4a, 0xb08a3a, 0xe8e0cc, 0x3a3a3a, 0x8a3a1a, 0x2a5a6a, 0xc8b89a];
const BALP = [0xf2f0ea, 0xe2dccd, 0x8a6a4a, 0x5a6066, 0xd8d0c0, 0xb8b2a6];
const ST = { old: 0, hotel: 1, modern: 2, blue: 3, villa: 4, shed: 5, ind: 6, church: 7 };

// ---------------------------------------------------------------- shader de façade
export function facadeMat(city) {
  const P = MAT.plaster || {};
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .92, metalness: 0, normalMap: P.normalMap || null });
  m.normalScale.set(.24, .24);
  const arvel=city==='villeneuve'?arvelTexture(THREE,'plaster.jpg'):null;
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = WORLD.night;
    if(arvel)sh.uniforms.uArvelPlaster={value:arvel};
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fa;attribute vec4 fb;varying vec4 vFA;varying vec4 vFB;varying vec2 vF;varying vec2 vArchXZ;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvFA=fa;vFB=fb;vF=uv;vArchXZ=position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uNight;varying vec4 vFA;varying vec4 vFB;varying vec2 vF;varying vec2 vArchXZ;
${arvel?'uniform sampler2D uArvelPlaster;':''}
${MASONRY_GLSL}
float bH(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float isS(float s,float a){return 1.-step(.5,abs(s-a));}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  float L=vFA.x, fh=vFA.y, sd=floor(vFA.z+.5)*.01, sty=floor(vFA.w+.5), shop=vFB.x, eave=vFB.y, blind=vFB.z, gfh=vFB.w;
  float s=vF.x, v=vF.y;
  float fOld=isS(sty,0.)+isS(sty,4.), fHot=isS(sty,1.), fMod=isS(sty,2.), fBlue=isS(sty,3.), fShed=isS(sty,5.), fInd=isS(sty,6.), fChu=isS(sty,7.);
  float above=step(eave,v);
  float bw=fOld*(2.55+.5*fract(sd*3.1))+fHot*3.1+fMod*(3.+.4*fract(sd*5.3))+fBlue*2.85+fInd*4.2+fChu*5.5+fShed*max(L,1.);
  float n=floor(L/bw+.02), m0=max(0.,(L-n*bw)*.5), su=s-m0, inB=step(.10,s)*step(s,L-.10)*step(0.,su)*step(su,n*bw)*step(.5,n);
  float bay=floor(su/bw), px=(fract(su/bw)-.5)*bw;
  float g0=step(v,gfh); float fl=g0>.5?0.:1.+floor((v-gfh)/fh); float py=g0>.5?v:mod(v-gfh,fh); float FH=g0>.5?gfh:fh;
  float mid=step(abs(bay-floor(n*.5)),.1);
  // baie : demi-largeur, allège, linteau (mètres)
  float ww=mix(.5,.56,fract(sd*9.7))*fOld+.6*fHot+(bw*.5-.42)*fMod+(bw*.5-.28)*fBlue+(bw*.5-.25)*fInd+.62*fChu+min(L*.3,1.35)*fShed;
  float y0=.88*fOld+.55*fHot+1.*(fMod+fBlue)+FH*.5*fInd+2.2*fChu+0.*fShed;
  float y1=min(y0+1.62,FH-.38)*fOld+(FH-.48)*fHot+(FH-.42)*(fMod+fBlue)+(FH-.45)*fInd+min(eave-1.8,8.)*fChu+2.3*fShed;
  float isShop=g0*step(.75,shop), isDoor=0.;
  if(g0>.5){
    if(shop>.5){ float db=step(.66,bH(vec2(bay,sd*7.)))+mid; isDoor=step(.5,db); ww=mix(bw*.5-.2,.62,isDoor); y0=mix(.32,0.,isDoor); y1=FH-.95; }
    else if(fOld+fHot+fMod+fBlue>.5){ isDoor=mid*step(.25,shop); ww=mix(ww,.68,isDoor); y0=mix(y0+.25,0.,isDoor); y1=mix(min(y1,FH-.5),2.45,isDoor); }
  }
  float whole=step(v+(FH-py),eave+.07);
  float fShut=(fOld)*step(.22,fract(sd*7.13))*(1.-isShop)*(1.-isDoor);
  float win=inB*step(abs(px),ww)*step(y0,py)*step(py,y1)*(1.-blind)*(1.-above)*max(whole,g0);
  if(fChu>.5){ float ar=py-(y1-ww); win*=step(ar,0.)+step(0.,ar)*step(px*px+ar*ar,ww*ww); win*=step(fl,.5); }
  float fr=win*(1.-step(abs(px),ww-.07)*step(y0+.07,py)*step(py,y1-.07));
  float wy=clamp((py-y0)/max(y1-y0,.01),0.,1.), wx=(px+ww)/max(2.*ww,.01);
  vec3 glass=mix(mix(vec3(.1,.13,.17),vec3(.2,.24,.29),bH(vec2(bay,fl+sd))),vec3(.03,.035,.05),uNight);
  glass=mix(glass,vec3(.5,.6,.72),(.05+.26*wy+.12*step(fract(wx*1.2+wy*.8+fract(sd*3.3)),.13))*(1.-uNight));
  ${city === 'montreux' || city === 'cff' ? `
    float skyBand=smoothstep(.20,.82,wy)*(.56+.44*smoothstep(.23,.84,fract(wx+wy*.27+sd*.67)));
    vec3 skyTint=${city==='montreux'?'vec3(.37,.49,.55)':'vec3(.39,.47,.53)'};
    glass=mix(glass,skyTint,skyBand*(1.-uNight)*mix(.37,.64,max(isShop,fMod)));
    float drape=step(.66,bH(vec2(bay+7.,fl+sd)))*smoothstep(.48,.86,abs(2.*wx-1.));
    glass=mix(glass,vec3(.50,.40,.31),drape*(1.-isShop)*.26);
    float shopSep=1.-smoothstep(.026,.06,abs(fract(wx*3.+.5)-.5));
    glass=mix(glass,vec3(.24,.25,.24),shopSep*isShop*.44);
  ` : ''}
  // croisées : meneau central et traverse (fenêtres à deux battants)
  float mull=win*(1.-isShop*(1.-isDoor))*(1.-fShed)*max(step(abs(px),.035)*step(.9,2.*ww),step(abs(py-(y1-(y1-y0)*.28)),.03)*(fOld+fHot));
  vec2 metres=vec2(s,v);
  vec3 wall=archRender(diffuseColor.rgb,metres,sd,1.);
  vec3 stone=vec3(.75,.71,.62);
  float street=1.-smoothstep(150.,350.,length(vArchXZ-vec2(52.,431.)));
  float heritage=fOld+fHot;
  ${city === 'vevey' ? `
    // Place du Marché, Rue du Lac, Hôtel de Ville: warm lime render, stone base and painted joinery.
    vec3 promenade=mix(vec3(.73,.63,.49),vec3(.77,.73,.63),fract(sd*5.13));
    promenade=mix(promenade,vec3(.61,.69,.61),step(.88,fract(sd*2.71))*.64);
    wall=mix(wall,promenade,heritage*street*.29);
    stone=mix(stone,vec3(.78,.73,.65),street*.55);` : city === 'montreux' ? `
    wall=mix(wall,vec3(.78,.71,.60),fHot*.32);
    stone=mix(stone,vec3(.86,.82,.75),fHot*.6);` : city === 'villeneuve' ? `
    wall=mix(wall,vec3(.67,.62,.53),fOld*.20);
    float arvelLocal=1.-smoothstep(58.,103.,min(length(vArchXZ-vec2(522.,303.)),length(vArchXZ-vec2(491.,245.))));
    float arvelGrain=arvelLocal>.001?(texture2D(uArvelPlaster,metres/2.6).r-.5)*arvelLocal:0.;
    wall*=1.+arvelGrain*.21;` : ''}
  float drip=archNoise(vec2(metres.x*1.7,metres.y*.20)+sd*.03);
  float damp=(1.-smoothstep(.14,1.36,v))*(1.-fShed);
  wall*=1.-damp*(.09+.18*drip);
  wall*=1.-heritage*.055*archJoint(v/.52,.012)*step(v,3.1)*max(0.,drip-.22);
  float ashlar=max(fChu,heritage*(1.-smoothstep(.72,.86,v)));
  float panelConcrete=fMod*step(.49,fract(sd*6.7))*.34;
  wall=mix(wall,archStone(stone*.78,metres,vec2(1.02,.32),.5,.9),ashlar*.64);
  wall*=1.-panelConcrete*archJoint(s/2.1,.012);
  float od=max(abs(px)-ww,max(y0-py,py-y1));
  float mold=(fOld+fHot)*inB*step(0.,od)*step(od,.13)*(1.-blind)*(1.-above)*step(py,y1+.13)*(1.-isShop)*max(whole,g0);
  float sill=(fOld+fHot+fMod)*inB*step(abs(px),ww+.1)*step(abs(py-(y0-.05)),.06)*(1.-blind)*(1.-above)*(1.-isDoor)*(1.-isShop)*max(whole,g0);
  float sx=abs(px)-ww-.05, shut=fShut*inB*step(0.,sx)*step(sx,ww*.95)*step(y0,py)*step(py,y1)*(1.-blind)*(1.-above)*max(whole,g0)*step(.5,fl+step(.5,1.-shop));
  float sc=fract(sd*13.7); vec3 shC=sc<.32?vec3(.25,.35,.26):sc<.55?vec3(.5,.52,.5):sc<.72?vec3(.42,.3,.19):sc<.84?vec3(.45,.2,.17):vec3(.42,.5,.55);
  shC*=1.-.17*archJoint(py/.10,.12);
  float corn=step(eave-.42,v)*step(v,eave)*(1.-fShed)*(1.-fInd), cornSh=step(eave-.62,v)*step(v,eave-.42)*(1.-fShed)*(1.-fInd);
  float band=(fHot+fOld*step(.5,fract(sd*4.3)))*step(.5,fl)*step(py,.16)*(1.-above);
  float socle=step(v,.55)*(1.-fShed);
  float qn=(fOld*step(.4,fract(sd*2.9))+fHot+fChu)*(1.-blind*.0)*step(min(s,L-s),.55+.2*step(.5,fract(v/.36)))*(1.-above);
  float cope=step(eave+.75,v);
  // rez commercial : enseigne au-dessus des vitrines
  float sign=isShop*inB*(1.-isDoor)*step(abs(px),bw*.5-.08)*step(FH-.85,py)*step(py,FH-.35);
  float sh2=bH(vec2(bay*3.1+sd,7.)); vec3 signC=sh2<.25?vec3(.12,.1,.09):sh2<.5?vec3(.55,.08,.1):sh2<.75?vec3(.08,.22,.17):vec3(.78,.64,.32);
  // immeubles modernes : allèges en panneaux ; tours bleues : bleu ciel, bandeaux blancs, stores rayés
  float span=(fMod+fBlue)*inB*(1.-win)*step(py,y0)*step(.5,fl)*(1.-blind);
  vec3 spanC=mix(wall*.93,vec3(.62,.6,.56),step(.75,fract(sd*6.1)));
  wall=mix(wall,vec3(.38,.7,.89),fBlue*(1.-above));
  float wband=fBlue*step(.5,fl)*step(py,.42)*(1.-above);
  ${city === 'villeneuve' ? `
    // Two Arvel towers: light precast concrete, muted blue panels and recessed blue-grey glazing.
    vec3 towerConcrete=archRender(vec3(.65,.69,.71),metres,sd,1.)*(1.+arvelGrain*.24);
    float expansion=archJoint(s/2.85,.008)*(1.-above);
    wall=mix(wall,towerConcrete*(1.-.20*expansion),fBlue);
    wall=mix(wall,vec3(.42,.47,.50),fBlue*g0*.45);
    spanC=mix(spanC,mix(vec3(.14,.29,.43),vec3(.23,.40,.54),bH(vec2(bay+sd,fl))),fBlue);
    float glare=smoothstep(.40,.95,wy)*(.4+.6*abs(wx-.5)*2.);
    glass=mix(glass,mix(vec3(.066,.095,.126),vec3(.29,.39,.49),glare*(1.-uNight)),fBlue*.84);
  ` : ''}
  float awnB=fBlue*inB*step(abs(px),ww)*step(y1-.12,py)*step(py,y1+.38)*step(.5,fl)*step(.72,bH(vec2(bay+5.,fl+sd)));
  // ateliers et garages : bardage nervuré, porte sectionnelle
  float rib=fShed*step(.5,fract(s/.22))*.08+fInd*step(.5,fract(v/.6))*.04;
  vec3 col=wall*(1.-rib);
  col*=1.-.3*socle;
  col=mix(col,stone*.98,qn*.55);
  col=mix(col,stone,max(corn,band)*.75); col*=1.-.32*cornSh;
  col=mix(col,stone*1.02,cope*.6);
  col=mix(col,stone*1.04,max(mold,sill)*.85);
  col=mix(col,spanC,span*.8);
  col=mix(col,vec3(.95,.97,.98),wband*.9);
  col=mix(col,mix(vec3(.17,.39,.72),vec3(.95,.97,.98),step(.5,fract(px*2.2))),awnB);
  col=mix(col,shC,shut);
  col=mix(col,signC,sign);
  vec3 wood=fract(sd*17.3)<.45?vec3(.3,.19,.11):fract(sd*17.3)<.75?vec3(.17,.23,.21):vec3(.38,.27,.17);
  float leaf=isDoor*win*(1.-step(y1-.45,py))*(1.-fMod-fBlue);
  vec3 gate=vec3(.62,.62,.6)*(.85+.15*step(.5,fract(py/.5)));
  vec3 inW=mix(glass,wood,leaf); inW=mix(inW,gate,fShed);
  col=mix(col,mix(inW,vec3(.92,.91,.88)*mix(1.,.25,fMod*.6),max(fr,mull)*.85),win);
  float inner=win*(1.-fr)*max(step(y1-.07,py),step(px,-ww+.06));
  col*=1.-.42*inner;
  // anti-crénelage au loin
  float lod=smoothstep(.12,.4,max(fwidth(su/bw),fwidth(v/max(fh,1.))));
  float ar2=clamp(2.*ww/bw,0.,1.)*clamp((y1-y0)/FH,0.,1.)*(1.-blind)*(1.-fShed)*(1.-above)*inB*max(whole,g0);
  vec3 avg=mix(wall*(1.-.1*(fOld+fHot)),glass,ar2*.75); avg=mix(avg,shC,fShut*.2*(1.-blind)); avg=mix(avg,spanC,.20*fBlue*(1.-above)*step(.5,fl));
  col=mix(col,avg,lod);
  diffuseColor.rgb=col;
  float lit=step(mix(.56,.3,isShop),bH(vec2(bay+sd*91.,fl+sd*13.)));
  float winE=mix(win*(1.-fr)*lit*(1.-leaf)*(1.-fShed),ar2*mix(.4,.6,isShop),lod);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 warm=mix(vec3(1.,.72,.42),vec3(.85,.9,1.),step(.8,bH(vec2(fl,bay+3.))));
  totalEmissiveRadiance+=warm*winE*uNight*mix(.8,1.35,isShop)+(signC*1.5+vec3(.2))*sign*uNight*(1.-lod)*.8;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor=mix(roughnessFactor,.14,win*(1.-fr)*(1.-lod)*(1.-leaf));`);
  };
  m.customProgramCacheKey = () => 'rivfac39-'+city;
  return m;
}

// ---------------------------------------------------------------- accumulateurs de géométrie
function Buf(extra) { return { p: [], n: [], uv: [], c: [], fa: extra ? [] : null, fb: extra ? [] : null }; }
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpN = new THREE.Vector3();
function tri(B, a, b, c, ua, ub, uc, col, up, ex) { // up : normale souhaitée (sens), ex : [fa, fb]
  tmpA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); tmpB.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); tmpN.crossVectors(tmpA, tmpB); const l = tmpN.length(); if (l < 1e-5) return;
  tmpN.multiplyScalar(1 / l); if (up && tmpN.x * up[0] + tmpN.y * up[1] + tmpN.z * up[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; tmpN.negate(); }
  for (const [v, u] of [[a, ua], [b, ub], [c, uc]]) { B.p.push(v[0], v[1], v[2]); B.n.push(tmpN.x, tmpN.y, tmpN.z); B.uv.push(u[0], u[1]); B.c.push(col.r, col.g, col.b); if (B.fa) { B.fa.push(...ex[0]); B.fb.push(...ex[1]); } }
}
function quad(B, a, b, c, d, ua, ub, uc, ud, col, up, ex) { tri(B, a, b, c, ua, ub, uc, col, up, ex); tri(B, a, c, d, ua, uc, ud, col, up, ex); }
function toGeo(B) {
  if (!B.p.length) return null; const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
  if (B.fa) { g.setAttribute('fa', new THREE.Float32BufferAttribute(B.fa, 4)); g.setAttribute('fb', new THREE.Float32BufferAttribute(B.fb, 4)); }
  return g;
}

// ---------------------------------------------------------------- construction d'une ville
export function buildRivBuildings(sc, D, ctx) {
  const { g, Y, hz, inPoly, bbOf } = ctx;
  const TB = (D.landmarks && D.landmarks.tours_bleues) || [];
  let seed = 1; for (const ch of sc.id) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const WALL = Buf(true), TILEB = Buf(), SLATEB = Buf(), FLAT = Buf(), TRIM = Buf(), BAL = Buf();
  const SOLAR = Buf(), ARVEL_ROOF = Buf(), WINDOW_TRIM = Buf(), towerDetails = [];
  const solids = [], named = [], chim = [], dorm = [], awn = [], spires = [];
  // rues commerçantes : façades à moins de 9 m d'une rue principale ou piétonne
  const RS = new Map(), RC = 4; const key = (x, z) => Math.floor(x / RC) + ',' + Math.floor(z / RC);
  for (const r of D.roads || []) { if (!r.p || r.p.length < 2) continue; const k = r.k || ''; const w = /primary|secondary|pedestrian/.test(k) ? 2 : /tertiary/.test(k) ? 1 : /residential|service|living/.test(k) ? .5 : 0; if (!w) continue;
    for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], nn = Math.ceil(dist(a, b) / 2); for (let t = 0; t <= nn; t++) { const q = lerp2(a, b, t / nn), kk = key(q[0], q[1]); RS.set(kk, Math.max(RS.get(kk) || 0, w)); } } }
  const streetAt = (x, z, r) => { let best = 0; for (let dx = -r; dx <= r; dx += RC) for (let dz = -r; dz <= r; dz += RC) best = Math.max(best, RS.get(key(x + dx, z + dz)) || 0); return best; };
  const shopsNear = new Set(); for (const b of D.buildings || []) if (b.shops && b.shops.length) shopsNear.add(b);

  // ---- murs d'un polygone (arêtes extérieures) : façade, ou mur aveugle (mitoyen, pignon)
  function walls(P, y0, eave, top, ex0, opts) {
    const { col, blindEdges, shopEdges, gable } = opts;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = dist(a, b); if (L < .05) continue;
      const blind = blindEdges ? blindEdges[i] : 0, shop = shopEdges ? shopEdges[i] : 0;
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
      const fa = [L, ex0.fh, ex0.sd + i * 7, ex0.sty], fb = [shop, eave, blind, ex0.gfh];
      const yb = y0 - .4, yt = top;
      // Sous la façade d'origine, prolonger le socle à la verticale si le terrain descend.
      // Les fenêtres, le contour, les hauteurs et le toit restent inchangés.
      const n=Math.max(1,Math.ceil(L/3));
      for(let j=0;j<n;j++){
       const u=j/n,v=(j+1)/n,pa=lerp2(a,b,u),pb=lerp2(a,b,v);
       const h0=Y+hz(pa[0],pa[1])-.10,h1=Y+hz(pb[0],pb[1])-.10;
       if(Math.min(h0,h1)>=yb-.038)continue;
       const da=Math.max(yb-2.7,Math.min(yb,h0)),db=Math.max(yb-2.7,Math.min(yb,h1));
       const srcCol=col.clone().multiplyScalar(.68);
       quad(TRIM,[pa[0],da,pa[1]],[pb[0],db,pb[1]],[pb[0],yb,pb[1]],[pa[0],yb,pa[1]],
        [L*u,da-yb],[L*v,db-yb],[L*v,0],[L*u,0],srcCol,[nx,0,nz]);
      }
      quad(WALL, [a[0], yb, a[1]], [b[0], yb, b[1]], [b[0], yt, b[1]], [a[0], yt, a[1]], [0, yb - y0], [L, yb - y0], [L, yt - y0], [0, yt - y0], col, [nx, 0, nz], [fa, fb]);
      if(sc.id==='montreux'&&ex0.sty===ST.hotel&&!blind&&L>=8.5){
        const bw=3.1,N=Math.floor(L/bw+.02),u=(b[0]-a[0])/L,w=(b[1]-a[1])/L;
        const soffit=new THREE.Color(0xb6aa95),iron=new THREE.Color(0x3f4849),mort=new THREE.Color(0x82786b);
        const pt=(s,h,d)=>[a[0]+u*s+nx*d,y0+h,a[1]+w*s+nz*d];
        for(let z=0;z<Math.min(5,Math.floor((eave-ex0.gfh+.04)/ex0.fh));z++)for(let j=0;j<N;j++){
          if((j+i+Math.floor(ex0.sd*.21))%3!==1||z>2&&j%2)continue;
          const l=(L-N*bw)*.5+(j+.5)*bw-.94,r=l+1.88,y=ex0.gfh+z*ex0.fh+.35,d=.73;
          quad(BAL,pt(l,y,.01),pt(r,y,.01),pt(r,y,d),pt(l,y,d),[0,0],[1,0],[1,1],[0,1],soffit,[0,1,0]);
          quad(BAL,pt(l,y-.15,d),pt(r,y-.15,d),pt(r,y,d),pt(l,y,d),[0,0],[1,0],[1,1],[0,1],mort,[nx,0,nz]);
          const bar=(l,r,h,h2,depth)=>quad(BAL,pt(l,h,depth),pt(r,h,depth),pt(r,h2,depth),pt(l,h2,depth),[0,0],[1,0],[1,1],[0,1],iron,[nx,0,nz]);
          bar(l,r,y+.79,y+.852,d);
          for(let k=0;k<8;k++){const x=l+.07+k*.248;bar(x,x+.038,y+.04,y+.80,d);}
          for(const side of [l,r])quad(BAL,pt(side,y+.79,.01),pt(side,y+.79,d),pt(side,y+.85,d),pt(side,y+.85,.01),[0,0],[1,0],[1,1],[0,1],iron,[u,0,w]);
        }
      }
      if(ex0.sty===ST.blue&&sc.id==='villeneuve'&&!blind&&L>=5.7){
        const n=Math.floor(L/2.85+.02),u=(b[0]-a[0])/L,w=(b[1]-a[1])/L,half=1.145;
        const point=(s,y,off)=>[a[0]+u*s+nx*off,y0+y,a[1]+w*s+nz*off];
        const shell=new THREE.Color(0xc7cbc9),edge=new THREE.Color(0x808b90);
        const strip=(s0,s1,h0,h1,depth,c)=>quad(WINDOW_TRIM,point(s0,h0,depth),point(s1,h0,depth),point(s1,h1,depth),point(s0,h1,depth),[0,0],[1,0],[1,1],[0,1],c,[nx,0,nz]);
        for(let y=ex0.gfh;y+ex0.fh<=eave+.071;y+=ex0.fh){
          const low=y+1,high=y+ex0.fh-.42;
          for(let k=0;k<n;k++){
            const x=(L-n*2.85)*.5+(k+.5)*2.85,lo=x-half,hi=x+half;
            strip(lo-.095,hi+.095,low-.115,low+.015,.135,shell);
            strip(lo-.065,hi+.065,high-.025,high+.07,.062,shell);
            strip(lo-.055,lo+.025,low,high,.065,edge);strip(hi-.025,hi+.055,low,high,.065,edge);
            // Return faces make the glazing read as inset, rather than lines painted on plaster.
            for(const e of [lo,hi])quad(WINDOW_TRIM,point(e,low,.005),point(e,low,.06),point(e,high,.06),point(e,high,.005),[0,0],[1,0],[1,1],[0,1],edge,[e===lo?u:-u,0,e===lo?w:-w]);
          }
        }
      }
    }
    if (gable) for (const [a, b, apex] of gable) { const L = dist(a, b); if (L < .05) continue; const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; const fa = [L, ex0.fh, ex0.sd, ex0.sty], fb = [0, eave + 50, 1, ex0.gfh];
      // pignon : triangle aveugle au-dessus de la corniche
      const t = ((apex[0] - a[0]) * (b[0] - a[0]) + (apex[1] - a[1]) * (b[1] - a[1])) / (L || 1);
      tri(WALL, [a[0], y0 + eave, a[1]], [b[0], y0 + eave, b[1]], [apex[0], apex[2], apex[1]], [0, eave], [L, eave], [t, apex[2] - y0], col, [nx, 0, nz], [fa, fb]); }
  }
  // ---- toit en croupe / à la Mansart par retrait du contour ; renvoie la hauteur du faîte
  function hipRoof(P, yE, pitch, rhMax, ov, B, tint, tops) {
    const tn = Math.tan(pitch), dT = rhMax / tn; const { q: Q, d } = bestInset(P, dT); const rh = d * tn;
    let O = ov > 0 ? offsetPoly(P, -ov) : P; if (O !== P && !validInset(P, O)) O = P; const yO = yE - (O === P ? 0 : ov * tn);
    const col = new THREE.Color(tint[0], tint[1], tint[2]);
    for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, a = O[i], b = O[j], c = Q[j], e = Q[i], L = dist(P[i], P[j]) || 1, ux = (P[j][0] - P[i][0]) / L, uz = (P[j][1] - P[i][1]) / L;
      const su = p => p[0] * ux + p[1] * uz, sv = (p, y) => (y - yO) / Math.sin(pitch);
      quad(B, [a[0], yO, a[1]], [b[0], yO, b[1]], [c[0], yE + rh, c[1]], [e[0], yE + rh, e[1]], [su(a), 0], [su(b), 0], [su(c), sv(c, yE + rh)], [su(e), sv(e, yE + rh)], col, [0, 1, 0]);
      // planche de rive (bord de l'avant-toit)
      if (O !== P) quad(TRIM, [a[0], yO - .22, a[1]], [b[0], yO - .22, b[1]], [b[0], yO, b[1]], [a[0], yO, a[1]], [0, 0], [1, 0], [1, 1], [0, 1], DARK, [uz, 0, -ux]);
    }
    if (area(Q) > .3) { // plateau (terrasson) : triangulé
      const cs = THREE.ShapeUtils.triangulateShape(Q.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [i0, i1, i2] of cs) tri(B, [Q[i0][0], yE + rh, Q[i0][1]], [Q[i1][0], yE + rh, Q[i1][1]], [Q[i2][0], yE + rh, Q[i2][1]], [Q[i0][0], Q[i0][1]], [Q[i1][0], Q[i1][1]], [Q[i2][0], Q[i2][1]], col, [0, 1, 0]);
    }
    if (tops) tops.push({ Q, y: yE + rh, rh, O, yO, P, pitch, yE });
    return rh;
  }
  function flatRoof(P, y) { const cs = THREE.ShapeUtils.triangulateShape(P.map(([x, z]) => new THREE.Vector2(x, z)), []); const c = WHITE;
    for (const [i0, i1, i2] of cs) tri(FLAT, [P[i0][0], y, P[i0][1]], [P[i1][0], y, P[i1][1]], [P[i2][0], y, P[i2][1]], [P[i0][0], P[i0][1]], [P[i1][0], P[i1][1]], [P[i2][0], P[i2][1]], c, [0, 1, 0]); }
  const DARK = new THREE.Color(0x3a2e26), WHITE = new THREE.Color(1, 1, 1);
  const shopFor = (a, b, base, prob) => { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, L = dist(a, b), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; const st = streetAt(mx + nx * 6, mz + nz * 6, 4); return st >= 1 ? (rnd() < prob * (st >= 2 ? 1 : .55) ? 1 : .5) : st > 0 ? .5 : 0; };

  // ---- immeuble isolé (ou tranche d'îlot) : murs + toit
  function single(P, b, base, h, S, o = {}) {
    const y0 = Y + base, flat = S.flat;
    let rh = 0, eave = h;
    const ob = obb(P); const Wd = ob ? ob.W : 10;
    if (!flat) { rh = Math.min(Wd / 2 * Math.tan(S.pitch), S.rhMax, h * .5); eave = Math.max(2.4, h - rh); rh = Math.max(.8, h - eave); }
    const lev = Math.max(1, Math.round(o.levels ?? b.levels ?? Math.round(eave / 3)));
    let fh = Math.min(4.2, Math.max(2.65, eave / lev)); const gfh = Math.min(eave, (o.shop ? Math.max(3.6, fh * 1.2) : fh * 1.06));
    if (lev > 1) fh = Math.max(2.6, (eave - gfh) / Math.max(1, lev - 1));
    const sd = Math.floor(rnd() * 997), ex0 = { fh, sd, sty: S.sty, gfh };
    const blindEdges = o.blindEdges || P.map(() => 0);
    const shopEdges = P.map((a, i) => S.sty === ST.shed || S.sty === ST.church || S.sty === ST.ind || blindEdges[i] ? 0 : shopFor(a, P[(i + 1) % P.length], base, o.shopProb ?? S.shopProb));
    const top = flat ? eave + (S.sty === ST.shed ? .25 : .9) : eave;
    walls(P, y0, eave, y0 + top, ex0, { col: S.col, blindEdges, shopEdges });
    if (flat) { flatRoof(P, y0 + eave + .05); if (S.sty !== ST.shed && area(P) > 120) { // cage d'escalier / machinerie
        const c = P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]); if (inPoly(P, c[0], c[1])) chim.push({ x: c[0], y: y0 + eave, z: c[1], w: 3.2, d: 2.6, h: 2.6, a: ob ? Math.atan2(ob.sa, ob.ca) : 0, box: 1 }); } }
    else { const tops = []; const localRoof=sc.id==='villeneuve'&&(S.sty===ST.villa||S.sty===ST.old)&&!S.slate&&h<19&&arvelDistance(...P[0])<150; rh = hipRoof(P, y0 + eave, S.pitch, rh, S.ov, localRoof?ARVEL_ROOF:S.slate ? SLATEB : TILEB, localRoof?[1,1,1]:S.tint, tops); decorRoof(tops[0], S, ob); }
    if (S.sty === ST.blue && sc.id === 'villeneuve' && ob) {
      const y = y0 + eave;
      const roofPoint = (u, v, hh) => [u * ob.ca - v * ob.sa, y + hh, u * ob.sa + v * ob.ca];
      const uc = (ob.u0 + ob.u1) * .5, vc = (ob.v0 + ob.v1) * .5;
      const panel = new THREE.Color(0x1b354b), frame = new THREE.Color(0x8a99a3);
      let rows = 0;
      for (const side of [-1, 1]) for (let j = -1; j <= 1; j++) {
        const u = uc + side * Math.min(ob.L * .27, 5.7) + j * 1.45, v = vc + Math.min(ob.W * .20, 2.8);
        const p = [roofPoint(u-.68,v-.96,.25),roofPoint(u+.68,v-.96,.25),roofPoint(u+.68,v+.96,.52),roofPoint(u-.68,v+.96,.52)];
        if (!p.every(q => inPoly(P,q[0],q[2]))) continue;
        quad(SOLAR,...p,[0,0],[1,0],[1,1],[0,1],panel,[0,1,0]);
        for (const t of [.25,.5,.75]) {
          const line=(k,offset)=>roofPoint(u+k*.68,v-.96+1.92*t+offset,.25+.27*t+.009);
          quad(SOLAR,line(-1,-.012),line(1,-.012),line(1,.012),line(-1,.012),[0,0],[1,0],[1,1],[0,1],frame,[0,1,0]);
        }
        for(const side of [-1,1]){
          const leg=(dv,hh)=>roofPoint(u+side*.59,v+dv,hh);
          quad(TRIM,leg(-.73,.05),leg(.73,.05),leg(.73,.455),leg(-.73,.25),[0,0],[1,0],[1,1],[0,1],frame,[side*ob.ca,0,side*ob.sa]);
        }
        rows++;
      }
      towerDetails.push({ panels: rows, levels: lev });
    }
    if (S.balc) balconies(P, y0, eave, fh, gfh, S, shopEdges.map(v => v > 0 || rnd() < .6));
    awnings(P, y0, gfh, shopEdges, S, sd);
    return { eave, rh, top: y0 + Math.max(top, eave + rh) };
  }
  // ---- lucarnes et cheminées sur les toits en pente
  function decorRoof(T, S, ob) {
    if (!T) return; const { P, O, Q, yE, rh, pitch } = T, tn = Math.tan(pitch);
    // Small roof arrays, on sufficiently deep south-facing slopes only; no footprints or roof collisions change.
    if (S.sty === ST.villa && rh > 1.45 && ob && ob.W >= 6 && Math.abs(Math.round(P[0][0]*3+P[0][1]*7))%5 < 2) {
      let side=-1, score=0;
      for(let i=0;i<P.length;i++){
        const j=(i+1)%P.length,L=dist(O[i],O[j]), south=(O[i][0]-O[j][0])/Math.max(L,.01);
        const width=dist(lerp2(O[i],Q[i],.67),lerp2(O[j],Q[j],.67));
        const rank=south*width;
        if(south>.42&&width>3.7&&rank>score){side=i;score=rank;}
      }
      if(side>=0){
        const i=side,j=(i+1)%P.length,L=dist(O[i],O[j]);
        // Identical eave offset and slope interpolation as hipRoof above.
        const y0=O===P?yE:yE-S.ov*tn;
        const N=Math.min(4,Math.floor(dist(lerp2(O[i],Q[i],.67),lerp2(O[j],Q[j],.67))*.62));
        const roofAt=(t,f,lift)=>{const p=lerp2(lerp2(O[i],O[j],t),lerp2(Q[i],Q[j],t),f);return [p[0],y0+(yE+rh-y0)*f+lift,p[1]];};
        const pv=new THREE.Color(0x223e52), line=new THREE.Color(0x89949e);
        for(let k=0;k<N;k++){
          const w=Math.min(.85/L,.58/N),u=.5+(k-(N-1)/2)*(w+.045);
          const low=.35,high=.67;
          quad(SOLAR,roofAt(u-w*.5,low,.05),roofAt(u+w*.5,low,.05),roofAt(u+w*.5,high,.05),roofAt(u-w*.5,high,.05),[0,0],[1,0],[1,1],[0,1],pv,[0,1,0]);
          quad(SOLAR,roofAt(u-w*.5,.50,.055),roofAt(u+w*.5,.50,.055),roofAt(u+w*.5,.51,.055),roofAt(u-w*.5,.51,.055),[0,0],[1,0],[1,1],[0,1],line,[0,1,0]);
        }
      }
    }
    if (rh > 1.2 && rnd() < .9) { const c = Q.reduce((a, q) => [a[0] + q[0] / Q.length, a[1] + q[1] / Q.length], [0, 0]); const k = 1 + (area(P) > 220 ? 1 : 0) + (area(P) > 500 ? 1 : 0);
      for (let i = 0; i < k; i++) { const q = Q[(rnd() * Q.length) | 0], t = .3 + rnd() * .5, x = c[0] + (q[0] - c[0]) * t, z = c[1] + (q[1] - c[1]) * t; chim.push({ x, y: yE + rh - .9, z, w: .62, d: .52, h: 2.2, a: ob ? Math.atan2(ob.sa, ob.ca) : 0 }); } }
    if (S.dormer && rh > 2.6) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = dist(a, b); if (L < 7) continue; if (rnd() > S.dormer) continue;
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, k = Math.floor((L - 3) / 4.6); const back = Math.min(1.4, rh / tn * .45);
      for (let j = 0; j < k; j++) { const t = (j + .5) / k, x = a[0] + (b[0] - a[0]) * t - nx * back, z = a[1] + (b[1] - a[1]) * t - nz * back; dorm.push({ x, z, y: yE + back * tn, a: Math.atan2(nx, nz), sl: S.slate }); } }
  }
  // ---- balcons filants des immeubles modernes : dalle + garde-corps plein
  function balconies(P, y0, eave, fh, gfh, S, mask) {
    const tower = S.sty === ST.blue && sc.id === "villeneuve";
    const pc = new THREE.Color(S.balc), slab = new THREE.Color(0xd6d3cc);
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = dist(a, b); if (L < 7 || (!tower && !mask[i])) continue;
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, m0 = L * (.08 + (L >= 7 && mask[i] ? rnd() : .5) * .1), m = tower ? L * (L > 18 ? .23 : .16) : m0, dep = tower ? 1.15 : 1.5;
      const A = [a[0] + ux * m, a[1] + uz * m], Bq = [b[0] - ux * m, b[1] - uz * m], A2 = [A[0] + nx * dep, A[1] + nz * dep], B2 = [Bq[0] + nx * dep, Bq[1] + nz * dep];
      for (let y = y0 + gfh; y < y0 + eave - 1.5; y += fh) {
        quad(BAL, [A[0], y, A[1]], [Bq[0], y, Bq[1]], [B2[0], y, B2[1]], [A2[0], y, A2[1]], [0, 0], [1, 0], [1, 1], [0, 1], slab, [0, 1, 0]);
        quad(BAL, [A2[0], y - .2, A2[1]], [B2[0], y - .2, B2[1]], [B2[0], y + .02, B2[1]], [A2[0], y + .02, A2[1]], [0, 0], [1, 0], [1, 1], [0, 1], slab, [nx, 0, nz]);
        quad(BAL, [A[0], y - .2, A[1]], [A2[0], y - .2, A2[1]], [A2[0], y, A2[1]], [A[0], y, A[1]], [0, 0], [1, 0], [1, 1], [0, 1], slab, [-ux, 0, -uz]);
        if (tower) {
          const c = new THREE.Color(0x557d98), rail = pc;
          for (const [a,b] of [[A2,B2],[A,A2],[B2,Bq]]) {
            const plate=(l,r,y0,y1,col)=>{const q=lerp2(a,b,l),p=lerp2(a,b,r);quad(BAL,[q[0],y+y0,q[1]],[p[0],y+y0,p[1]],[p[0],y+y1,p[1]],[q[0],y+y1,q[1]],[0,0],[1,0],[1,1],[0,1],col);};
            plate(0,1,.91,1.005,rail);
            plate(0,1,.095,.15,c);
            const N=Math.max(2,Math.round(dist(a,b)/.31)),dw=.046/dist(a,b);
            for(let k=0;k<N;k++)plate(k/N,Math.min(1,k/N+dw),.13,.93,c);
          }
          continue;
        }
        quad(BAL, [A2[0], y, A2[1]], [B2[0], y, B2[1]], [B2[0], y + 1.02, B2[1]], [A2[0], y + 1.02, A2[1]], [0, 0], [1, 0], [1, 1], [0, 1], pc, [nx, 0, nz]);
        quad(BAL, [A2[0], y, A2[1]], [B2[0], y, B2[1]], [B2[0], y + 1.02, B2[1]], [A2[0], y + 1.02, A2[1]], [0, 0], [1, 0], [1, 1], [0, 1], pc.clone().multiplyScalar(.8), [-nx, 0, -nz]);
      } }
  }
  // ---- stores de toile au-dessus des vitrines
  function awnings(P, y0, gfh, shopEdges, S, sd) {
    if (S.sty === ST.blue) return;
    for (let i = 0; i < P.length; i++) { if (shopEdges[i] !== 1) continue; const a = P[i], b = P[(i + 1) % P.length], L = dist(a, b); if (L < 3) continue;
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, bw = bayWidth(S.sty, sd + i * 7, L), n = Math.floor(L / bw + .02), originalN = Math.max(1, Math.floor(L / 3.1)), cl = AWN[(rnd() * AWN.length) | 0], all = rnd() < .5;
      for (let j = 0; j < Math.max(n,originalN); j++) { if (!all && (j < originalN ? rnd() : (j * .618 + sd * .031) % 1) < .5) continue; if(j >= n || j === Math.floor(n*.5) || gfh < 2.9) continue; const t = (.5*(L-n*bw)+(j+.5)*bw) / L; awn.push({ x: a[0] + (b[0] - a[0]) * t + nx * .02, z: a[1] + (b[1] - a[1]) * t + nz * .02, y: y0 + gfh - .75, a: Math.atan2(nx, nz), w: Math.min(bw * .86, 2.8), c: cl }); } }
  }

  // ---- styles d'après le genre GWR, les étages et le nom
  function styleOf(b, P, h, isBlue) {
    const k = (b.kind || '').toLowerCase(), nm = (b.name || '') + ' ' + (b.addr || ''), lev = b.levels || 1, A = Math.abs(area(P)), flat = b.roof === 'flat';
    const pick = arr => arr[(rnd() * arr.length) | 0], C = hex => new THREE.Color(hex);
    if (isBlue) return { sty: ST.blue, flat: true, col: C(0xffffff), balc: 0xf2f6f8, shopProb: 0 };
    if (b.colour && /^#?[0-9a-f]{6}$/i.test(b.colour)) { const s = styleOf({ ...b, colour: '' }, P, h, false); s.col = C(parseInt(b.colour.replace('#', ''), 16)); return s; }
    if (k === 'church') return { sty: ST.church, flat: false, col: C(pick(PAL.church)), pitch: .95, rhMax: 9, ov: .3, slate: true, tint: pick(SLATE), shopProb: 0 };
    if (/shed|garage|carport|roof/.test(k) || (h < 4.6 && A < 90)) return { sty: ST.shed, flat: flat || h < 3.5, col: C(pick(PAL.shed)), pitch: .35, rhMax: 1.5, ov: .3, tint: pick(TILE), shopProb: 0 };
    if (/industrial|warehouse/.test(k)) return { sty: ST.ind, flat, col: C(pick(PAL.ind)), pitch: .3, rhMax: 2.5, ov: .4, slate: true, tint: pick(SLATE), shopProb: 0 };
    if (/hotel/.test(k) || /h[ôo]tel|palace|majestic/i.test(b.name || '')) { if (lev >= 12) return { sty: ST.modern, flat: true, col: C(pick(PAL.modern)), balc: pick(BALP), shopProb: .6 };
      return { sty: ST.hotel, flat: false, col: C(pick(PAL.hotel)), pitch: 1.1, rhMax: 4.5, ov: .55, slate: true, tint: pick(SLATE), dormer: .9, shopProb: .7 }; }
    if (flat || lev >= 10) return { sty: ST.modern, flat: true, col: C(pick(PAL.modern)), balc: /school|office|hospital|culture|retail|public/.test(k) ? 0 : pick(BALP), shopProb: .55 };
    if (/residential|farm|house|detached/.test(k) && A < 260 && lev <= 3) return { sty: ST.villa, flat: false, col: C(pick(PAL.villa)), pitch: .66, rhMax: 6, ov: .75, tint: pick(TILE), dormer: .15, shopProb: .1 };
    return { sty: ST.old, flat: false, col: C(pick(PAL.old)), pitch: .68 + rnd() * .12, rhMax: 6.5, ov: .55, tint: pick(TILE), dormer: .45, shopProb: /retail/.test(k) ? 1 : .75, slate: rnd() < .12 };
  }

  // ---- îlot fusionné → couronne d'immeubles mitoyens autour d'une cour
  function ring(P, b, base, h, S, depth) {
    const { q: Q, d } = bestInset(P, depth); if (d < depth * .7) return false;
    const y0 = Y + base, parts = [];
    for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, L = dist(P[i], P[j]); const k = Math.max(1, Math.round(L / (11 + rnd() * 6)));
      for (let t = 0; t < k; t++) parts.push({ o0: lerp2(P[i], P[j], t / k), o1: lerp2(P[i], P[j], (t + 1) / k), i0: lerp2(Q[i], Q[j], t / k), i1: lerp2(Q[i], Q[j], (t + 1) / k), edge: i }); }
    const lev0 = Math.max(1, b.levels || Math.round(h / 3.1));
    for (const u of parts) {
      const S2 = { ...S, col: new THREE.Color((n=>S.streetPalette?S.streetPalette[n%S.streetPalette.length]:PAL[S.sty === ST.modern ? 'modern' : S.sty === ST.hotel ? 'hotel' : 'old'][n%(S.sty === ST.modern ? 8 : S.sty === ST.hotel ? 6 : 16)])(rnd()*16|0)), tint: S.flat ? S.tint : TILE[(rnd() * TILE.length) | 0] };
      const lev = Math.max(1, lev0 - (rnd() < .4 ? 1 : 0) - (rnd() < .12 ? 1 : 0));
      const poly = [u.o0, u.o1, u.i1, u.i0]; if (area(poly) < 4) continue;
      const dd = dist(lerp2(u.o0, u.o1, .5), lerp2(u.i0, u.i1, .5));
      let rh = S.flat ? 0 : Math.min(dd / 2 * Math.tan(S.pitch), S.rhMax); let eave = S.flat ? h : h - rh;
      const fh0 = Math.min(3.8, Math.max(2.75, eave / lev0)); eave = Math.min(eave, Math.max(2.8, lev * fh0 + (lev0 > 1 ? .5 : 0)) + (rnd() < .3 ? .4 : 0)); if (S.flat) eave = Math.min(h, eave);
      const shopE = shopFor(u.o0, u.o1, base, S.shopProb); const gfh = shopE === 1 ? Math.max(3.6, fh0 * 1.2) : fh0 * 1.06; const fh = lev > 1 ? Math.max(2.6, (eave - gfh) / (lev - 1)) : fh0;
      const ex0 = { fh, sd: Math.floor(rnd() * 997), sty: S.sty, gfh };
      const top = S.flat ? eave + .9 : eave;
      const apex0 = lerp2(u.o0, u.i0, .5), apex1 = lerp2(u.o1, u.i1, .5);
      walls(poly, y0, eave, y0 + top, ex0, { col: S2.col, blindEdges: [0, 1, 0, 1], shopEdges: [shopE, 0, 0, 0], gable: S.flat ? null : [[u.o1, u.i1, [apex1[0], apex1[1], y0 + eave + rh]], [u.i0, u.o0, [apex0[0], apex0[1], y0 + eave + rh]]] });
      if (S.flat) flatRoof(poly, y0 + eave + .05);
      else { // deux pans, faîte parallèle à la rue, avant-toits côté rue et côté cour
        const tn = Math.tan(S.pitch), yE = y0 + eave, ov = S.ov, B = S2.slate ? SLATEB : TILEB, col = new THREE.Color(...S2.tint);
        const nO = [(u.o1[1] - u.o0[1]), -(u.o1[0] - u.o0[0])], lo = Math.hypot(nO[0], nO[1]) || 1; nO[0] /= lo; nO[1] /= lo;
        const nI = [(u.i0[1] - u.i1[1]), -(u.i0[0] - u.i1[0])], li = Math.hypot(nI[0], nI[1]) || 1; nI[0] /= li; nI[1] /= li;
        const A0 = [u.o0[0] + nO[0] * ov, u.o0[1] + nO[1] * ov], A1 = [u.o1[0] + nO[0] * ov, u.o1[1] + nO[1] * ov], C0 = [u.i0[0] + nI[0] * ov, u.i0[1] + nI[1] * ov], C1 = [u.i1[0] + nI[0] * ov, u.i1[1] + nI[1] * ov];
        const yO = yE - ov * tn, yR = yE + rh, Lo = dist(u.o0, u.o1), sl = dd / 2 / Math.cos(S.pitch) + ov;
        quad(B, [A0[0], yO, A0[1]], [A1[0], yO, A1[1]], [apex1[0], yR, apex1[1]], [apex0[0], yR, apex0[1]], [0, 0], [Lo, 0], [Lo, sl], [0, sl], col, [0, 1, 0]);
        quad(B, [C1[0], yO, C1[1]], [C0[0], yO, C0[1]], [apex0[0], yR, apex0[1]], [apex1[0], yR, apex1[1]], [0, 0], [Lo, 0], [Lo, sl], [0, sl], col, [0, 1, 0]);
        quad(TRIM, [A0[0], yO - .22, A0[1]], [A1[0], yO - .22, A1[1]], [A1[0], yO, A1[1]], [A0[0], yO, A0[1]], [0, 0], [1, 0], [1, 1], [0, 1], DARK, [nO[0], 0, nO[1]]);
        if (rnd() < .8) chim.push({ ...(() => { const t = .2 + rnd() * .6, q = lerp2(apex0, apex1, t); return { x: q[0], z: q[1] }; })(), y: yR - .9, w: .62, d: .52, h: 2.1, a: Math.atan2(u.o1[1] - u.o0[1], u.o1[0] - u.o0[0]) });
        if (S.dormer && rh > 2.6 && Lo > 6 && rnd() < S.dormer) { const k = Math.max(1, Math.floor((Lo - 2.5) / 4.6)), back = Math.min(1.4, rh / tn * .45); for (let j = 0; j < k; j++) { const t = (j + .5) / k, q = lerp2(u.o0, u.o1, t); dorm.push({ x: q[0] - nO[0] * back, z: q[1] - nO[1] * back, y: yE + back * tn, a: Math.atan2(nO[0], nO[1]), sl: S2.slate }); } }
      }
      if (S.balc && rnd() < .7) balconies(poly, y0, eave, fh, gfh, S, [1, 0, rnd() < .5, 0]);
      awnings(poly, y0, gfh, [shopE, 0, 0, 0], S, ex0.sd);
      solids.push({ poly, bb: bbOf(poly), y0: y0 - .3, top: y0 + eave + (S.flat ? .9 : rh) });
    }
    // cour : annexes basses à toit plat (rez commercial, garages)
    if (area(Q) > 25) { const cy = 3.4 + rnd() * 1.2, ex0 = { fh: 3, sd: Math.floor(rnd() * 997), sty: ST.modern, gfh: cy }; flatRoof(Q, y0 + cy);
      solids.push({ poly: Q, bb: bbOf(Q), y0: y0 - .3, top: y0 + cy }); }
    return true;
  }

  // ---- grand îlot irrégulier (couronne impossible) : grille de parcelles d'environ 14 m ; les cases du bord deviennent
  // des immeubles (façades sur rue, murs mitoyens aveugles), celles du centre une cour couverte d'annexes basses
  function grid(P, b, base, h, S, ob) {
    const nu = Math.max(1, Math.round(ob.L / 14)), nv = Math.max(1, Math.round(ob.W / 14)), du = ob.L / nu, dv = ob.W / nv, lev0 = Math.max(1, b.levels || 3), y0 = Y + base;
    const U = p => p[0] * ob.ca + p[1] * ob.sa, V = p => -p[0] * ob.sa + p[1] * ob.ca;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const ua = ob.u0 + du * i, ub = ua + du, va = ob.v0 + dv * j, vb = va + dv;
      let q = clipHalf(P, ob.ca, ob.sa, ub); q = clipHalf(q, -ob.ca, -ob.sa, -ua); q = clipHalf(q, -ob.sa, ob.ca, vb); q = clipHalf(q, ob.sa, -ob.ca, -va);
      if (q.length < 3) continue; if (area(q) < 0) q.reverse(); const A = area(q); if (A < 8) continue; q = simplify(q, 0) || q;
      const on = (a, c, k, t) => Math.abs(k(a) - t) < .05 && Math.abs(k(c) - t) < .05;
      const blindE = q.map((a, e) => { const c = q[(e + 1) % q.length]; return (i > 0 && on(a, c, U, ua)) || (i < nu - 1 && on(a, c, U, ub)) || (j > 0 && on(a, c, V, va)) || (j < nv - 1 && on(a, c, V, vb)) ? 1 : 0; });
      if (blindE.every(x => x)) { const cy = 3.4 + rnd() * 1.2; flatRoof(q, y0 + cy); walls(q, y0, cy, y0 + cy + .3, { fh: 3, sd: Math.floor(rnd() * 997), sty: ST.modern, gfh: cy }, { col: new THREE.Color(0xd8d2c4), blindEdges: q.map(() => 1), shopEdges: q.map(() => 0) }); solids.push({ poly: q, bb: bbOf(q), y0: y0 - .3, top: y0 + cy }); continue; }
      const tintIdx=rnd()*8|0; const S2 = { ...S, col: new THREE.Color(S.streetPalette?S.streetPalette[(i+j+tintIdx)%S.streetPalette.length]:PAL[S.sty === ST.modern ? 'modern' : 'old'][tintIdx]), tint: TILE[(rnd() * TILE.length) | 0] };
      const lev = Math.max(1, lev0 - (rnd() < .4 ? 1 : 0) - (rnd() < .1 ? 1 : 0)); const hh = h - (lev0 - lev) * Math.min(3.1, h / lev0);
      const r = single(q, b, base, hh, S2, { levels: lev, blindEdges: blindE }); solids.push({ poly: q, bb: bbOf(q), y0: y0 - .3, top: r.top });
    }
    return true;
  }
  // ---- église : nef à toit raide + clocher carré avec flèche à l'une des extrémités
  function church(P, b, base, h, S) {
    const ob = obb(P), y0 = Y + base; if (!ob || h < 16 || ob.L < 12) { const r = single(P, b, base, Math.min(h, 16), S, { levels: 1, shopProb: 0 }); solids.push({ poly: P, bb: bbOf(P), y0: y0 - .3, top: r.top }); return; }
    const naveH = Math.min(h * .45, 11 + ob.W * .35); const r = single(P, b, base, naveH, S, { levels: 1, shopProb: 0 });
    const ts = Math.max(5, Math.min(9, ob.W * .42)), side = rnd() < .5 ? 0 : 1, uc = side ? ob.u1 - ts / 2 - .3 : ob.u0 + ts / 2 + .3, vc = (ob.v0 + ob.v1) / 2;
    const cx = uc * ob.ca - vc * ob.sa, cz = uc * ob.sa + vc * ob.ca, hs = ts / 2, ca = ob.ca, sa = ob.sa;
    const T = [[-hs, -hs], [hs, -hs], [hs, hs], [-hs, hs]].map(([u, v]) => [cx + u * ca - v * sa, cz + u * sa + v * ca]); if (area(T) < 0) T.reverse();
    const spire = h > 30 ? Math.min(h * .38, ts * 2.4) : ts * .9, tH = h - spire;
    walls(T, y0, tH, y0 + tH, { fh: 4, sd: Math.floor(rnd() * 997), sty: ST.church, gfh: 4 }, { col: S.col, blindEdges: [0, 0, 0, 0], shopEdges: [0, 0, 0, 0] });
    spires.push({ x: cx, z: cz, y: y0 + tH, w: ts * 1.02, h: spire, a: Math.atan2(sa, ca), copper: rnd() < .4 });
    solids.push({ poly: P, bb: bbOf(P), y0: y0 - .3, top: r.top }, { poly: T, bb: bbOf(T), y0: y0 - .3, top: y0 + h });
  }

  // ---------------------------------------------------------------- boucle principale
  for (const b of D.buildings || []) {
    let p0 = b.p; if (!p0 || p0.length < 3) continue; if (p0[0][0] === p0[p0.length - 1][0] && p0[0][1] === p0[p0.length - 1][1]) p0 = p0.slice(0, -1); if (p0.length < 3) continue;
    const base = typeof b.base === 'number' ? Math.min(b.base, ...p0.map(([x, z]) => hz(x, z))) : Math.min(...p0.map(([x, z]) => hz(x, z)));
    const h = Math.max(3, (b.h || 9) + (typeof b.base === 'number' ? b.base - base : 0));
    const A0 = Math.abs(area(p0)); const P = simplify(p0, A0 > 600 ? .9 : A0 > 150 ? .45 : .2) || (area(p0) < 0 ? p0.slice().reverse() : p0.slice());
    const isBlue = TB.some(t => t && inPoly(p0, t[0], t[1]));
    const S = styleOf(b, P, h, isBlue);
    const palette=sc.quartier?cheneFacadePal(b.addr):null;
    if(palette){S.col.setHex(palette[0]);S.streetPalette=palette;}
    const ob = obb(P);
    let done = false;
    try {
      if (S.sty === ST.church) { church(P, b, base, h, S); done = true; }
      else if ((S.sty === ST.old || S.sty === ST.modern && !S.balc || S.sty === ST.modern && A0 > 1400) && ob && A0 > 520 && ob.W > 24 && b.levels >= 3 && !/school|hospital|culture|public|industrial/.test(b.kind || '')) { done = ring(P, b, base, h, S, Math.min(15, Math.max(10, ob.W * .3))); if (!done && A0 > 900) done = grid(P, b, base, h, S, ob); }
      if (!done && (S.sty === ST.old || S.sty === ST.modern) && ob && ob.L > 26 && A0 > 300 && ob.L / ob.W > 1.6 && b.levels >= 2) { // longue barre : tranches mitoyennes
        const n = Math.max(2, Math.round(ob.L / (12 + rnd() * 5))); const lev0 = b.levels || 3;
        for (let k = 0; k < n; k++) { const ua = ob.u0 + ob.L * k / n, ub = ob.u0 + ob.L * (k + 1) / n;
          let q = clipHalf(P, ob.ca, ob.sa, ub); q = clipHalf(q, -ob.ca, -ob.sa, -ua); if (q.length < 3 || Math.abs(area(q)) < 6) continue; if (area(q) < 0) q.reverse();
          const blindE = q.map((a, i) => { const c = q[(i + 1) % q.length], u1 = a[0] * ob.ca + a[1] * ob.sa, u2 = c[0] * ob.ca + c[1] * ob.sa; return (k > 0 && Math.abs(u1 - ua) < .05 && Math.abs(u2 - ua) < .05) || (k < n - 1 && Math.abs(u1 - ub) < .05 && Math.abs(u2 - ub) < .05) ? 1 : 0; });
          const tintIdx=rnd()*8|0; const S2 = { ...S, col: new THREE.Color(S.streetPalette?S.streetPalette[(k+tintIdx)%S.streetPalette.length]:PAL[S.sty === ST.modern ? 'modern' : 'old'][tintIdx]), tint: TILE[(rnd() * TILE.length) | 0] };
          const lev = Math.max(1, lev0 - (rnd() < .35 ? 1 : 0)); const hh = S.flat ? h - (lev < lev0 ? Math.min(3, h * .15) : 0) : h - (lev < lev0 ? Math.min(3, h * .15) : 0);
          const r = single(q, b, base, hh, S2, { levels: lev, blindEdges: blindE }); solids.push({ poly: q, bb: bbOf(q), y0: Y + base - .3, top: r.top }); }
        done = true;
      }
      if (!done) { const r = single(P, b, base, h, S); solids.push({ poly: p0, bb: bbOf(p0), y0: Y + base - .3, top: r.top }); }
    } catch (e) { console.warn('bâtiment', b.addr, e); solids.push({ poly: p0, bb: bbOf(p0), y0: Y + base - .3, top: Y + base + h }); }
    if (b.name && named.length < 80) { let cx = 0, cz = 0; for (const q of p0) { cx += q[0]; cz += q[1]; } named.push([cx / p0.length, Y + base + h + 3, cz / p0.length, b.name, b.kind]); }
  }

  // ---------------------------------------------------------------- maillages (quelques appels de rendu par ville)
  const R = MAT.rooftile || {}, SL = MAT.slate || {};
  const tileM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, map: R.map || null, normalMap: R.normalMap || null, roughnessMap: R.roughnessMap || null });
  const slateM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, map: SL.map || null, normalMap: SL.normalMap || null, roughnessMap: SL.roughnessMap || null, color: 0xd4d8de });
  const desat = (m, k, key) => { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(lum),diffuseColor.rgb,${k});
#include <color_fragment>`); }; m.customProgramCacheKey = () => key; return m; };
  desat(tileM, '.62', 'rivtile43'); desat(slateM, '.5', 'rivslate43');
  const flatM = MAT.flatroof || new THREE.MeshStandardMaterial({ color: 0x8a8a86, roughness: .95 });
  const lists = [[WALL, facadeMat(sc.id)], [TILEB, tileM], [SLATEB, slateM], [FLAT, flatM], [TRIM, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })], [BAL, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide })]];
  let tris = 0;
  for (const [B, m] of lists) { const gg = toGeo(B); if (!gg) continue; tris += B.p.length / 9; const mesh = new THREE.Mesh(gg, m); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); }
  const trimGeo=toGeo(WINDOW_TRIM);
  if(trimGeo){
    const m=new THREE.Mesh(trimGeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.68}));
    m.name='Arvel · encadrements en relief';m.receiveShadow=true;g.add(m);
  }
  const roofGeo=toGeo(ARVEL_ROOF);
  if(roofGeo){
    const uv=roofGeo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.54,uv.getY(i)*.54);
    const m=new THREE.Mesh(roofGeo,new THREE.MeshStandardMaterial({vertexColors:true,map:arvelTexture(THREE,'roof.jpg',true),roughness:.94,side:THREE.DoubleSide}));m.name='Arvel · tuiles de terre cuite';m.castShadow=m.receiveShadow=true;g.add(m);
  }
  const solarGeo = toGeo(SOLAR);
  if (solarGeo) {
    const mesh = new THREE.Mesh(solarGeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.16}));
    mesh.name = 'Riviera · panneaux solaires'; mesh.receiveShadow = true; g.add(mesh);
  }
  const o3 = new THREE.Object3D();
  const inst = (geo, mat, list, f, shadow = true) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((q, i) => { f(o3, q, im, i); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); }); im.castShadow = shadow; im.receiveShadow = true; g.add(im); return im; };
  // cheminées (souche crépie, chapeau) et cages d'escalier des toits plats
  const molM = new THREE.MeshStandardMaterial({ color: 0xcfc6b2, roughness: .9, map: MAT.molasse && MAT.molasse.map || null });
  inst(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), molM, chim, (o, q) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, -q.a, 0); o.scale.set(q.w, q.h, q.d); });
  inst(new THREE.BoxGeometry(1, .12, 1), new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: .6, metalness: .4 }), chim, (o, q) => { o.position.set(q.x, q.y + q.h + .06, q.z); o.rotation.set(0, -q.a, 0); o.scale.set(q.w + .14, 1, q.d + .14); });
  // lucarnes : caisson crépi, fenêtre, petit toit à deux pans
  if (dorm.length) {
    inst(new THREE.BoxGeometry(1.5, 1.7, 2.2).translate(0, .85, -.9), new THREE.MeshStandardMaterial({ color: 0xeee6d6, roughness: .9 }), dorm, (o, q) => { o.position.set(q.x, q.y - .25, q.z); o.rotation.set(0, q.a, 0); o.scale.set(1, 1, 1); });
    inst(new THREE.PlaneGeometry(.9, 1.1).translate(0, .95, .21), new THREE.MeshStandardMaterial({ color: 0x2a323c, roughness: .15, metalness: .3 }), dorm, (o, q) => { o.position.set(q.x, q.y - .25, q.z); o.rotation.set(0, q.a, 0); }, false);
    const rg = new THREE.BufferGeometry(); { const w = .95, hh = .75, d0 = .35, d1 = -2.2, Y0 = 1.65; const v = [[-w, Y0, d0], [0, Y0 + hh, d0], [w, Y0, d0], [-w, Y0, d1], [0, Y0 + hh, d1], [w, Y0, d1]], f = [[0, 1, 4], [0, 4, 3], [1, 2, 5], [1, 5, 4], [0, 2, 1]], arr = []; for (const t of f) for (const k of t) arr.push(...v[k]); rg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); rg.computeVertexNormals(); }
    inst(rg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, side: THREE.DoubleSide }), dorm, (o, q, im, i) => { o.position.set(q.x, q.y - .25, q.z); o.rotation.set(0, q.a, 0); im.setColorAt(i, new THREE.Color(q.sl ? 0x5e646c : 0x9a5a40)); });
  }
  // stores de toile
  if (awn.length) { const ag = new THREE.BoxGeometry(1, .05, 1.3).translate(0, 0, .65); inst(ag, new THREE.MeshStandardMaterial({ roughness: .85 }), awn, (o, q, im, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(.36, q.a, 0, 'YXZ'); o.scale.set(q.w, 1, 1); im.setColorAt(i, new THREE.Color(q.c)); }); }
  // flèches des clochers (ardoise ou cuivre vert-de-gris), horloge
  if (spires.length) { const sg = new THREE.ConeGeometry(.72, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0);
    inst(sg, new THREE.MeshStandardMaterial({ roughness: .6, metalness: .2 }), spires, (o, q, im, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, -q.a, 0); o.scale.set(q.w, q.h, q.w); im.setColorAt(i, new THREE.Color(q.copper ? 0x5f9a86 : 0x4c5258)); });
    const clocks = []; for (const q of spires) for (let k = 0; k < 4; k++) clocks.push({ ...q, k });
    inst(new THREE.CircleGeometry(.9, 20), new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: .5, emissive: 0x332a18 }), clocks, (o, q) => { const a = -q.a + q.k * Math.PI / 2, r = q.w / 2 + .03; o.position.set(q.x + Math.sin(a) * r, q.y - 2.2, q.z + Math.cos(a) * r); o.rotation.set(0, a, 0); }, false);
  }
  return { solids, named, tris, stats: { towerDetails, chim: chim.length, dorm: dorm.length, awn: awn.length, spires: spires.length } };
}
