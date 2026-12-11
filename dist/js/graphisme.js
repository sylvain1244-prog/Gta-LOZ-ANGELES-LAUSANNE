// v53 · Graphismes du monde ouvert (module ajouté par-dessus l'existant, sans changer le jeu) :
// ciel avec atmosphère et vrais nuages (shader), Léman (reflets du ciel et des montagnes, scintillement du soleil),
// Alpes du Chablais en relief (forêts, rochers, neige, brume), arbres plus touffus qui bougent au vent,
// campagne lointaine (champs, forêts, vignes de Lavaux), ville lointaine colorée, vignette douce à l'écran.
// Tout est en try/catch : si une partie échoue, l'ancien rendu reste.
import { THREE, scene, camera, Q, QKEY, clamp, lerp } from './core.js';
import { W, water } from './world.js';
import { WORLD } from './materials.js';
import { ENV } from './env.js';

const LOW = () => QKEY === 'low';
const U = { // uniformes partagés (ciel, lac, montagnes)
  uT: { value: 0 }, uCov: { value: .35 }, uNight: { value: 1 }, uWet: { value: 0 },
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, top: { value: new THREE.Color() }, bot: { value: new THREE.Color() },
  lightCol: { value: new THREE.Color() }, ambTop: { value: new THREE.Color() }, ambBot: { value: new THREE.Color() },
};
let stars = null, skyMesh = null, sun = null, hemi = null, mtn = [], waterMat = null, oldWaterMat = null, crownMats = [], ready = false, scanT = 0, vig = null;
const done = new WeakSet();

// ------------------------------------------------------------------ bruit (GLSL) commun
const NOISE = `
float gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}
float gfbm(vec2 p,int o){float a=.5,s=0.;for(int i=0;i<6;i++){if(i>=o)break;s+=a*gn(p);p=p*2.03+vec2(17.1,9.7);a*=.5;}return s;}`;

// ------------------------------------------------------------------ 1. ciel : atmosphère, soleil/lune, nuages
function upgradeSky() {
  scene.traverse(o => { if (!skyMesh && o.isMesh && o.renderOrder === -10 && o.material && o.material.isShaderMaterial && o.material.uniforms && o.material.uniforms.sunDir) skyMesh = o; });
  if (!skyMesh) return;
  const su = skyMesh.material.uniforms; // mêmes objets que env.js (heure, météo, mondes)
  U.top = su.top; U.bot = su.bot; U.sunDir = su.sunDir; U.sunCol = su.sunCol;
  const oct = LOW() ? 3 : QKEY === 'medium' ? 4 : 5;
  skyMesh.material = new THREE.ShaderMaterial({
    uniforms: { top: su.top, bot: su.bot, sunDir: su.sunDir, sunCol: su.sunCol, uT: U.uT, uCov: U.uCov, uNight: U.uNight, uWet: U.uWet },
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top,bot,sunDir,sunCol;uniform float uT,uCov,uNight,uWet;varying vec3 vD;${NOISE}
      void main(){vec3 d=normalize(vD);float h=clamp(d.y*1.6+.1,0.,1.);
        vec3 c=mix(bot,top,pow(h,.7));
        c+=bot*.18*exp(-abs(d.y)*14.);                                  // voile lumineux à l'horizon
        float s=max(dot(d,sunDir),0.);
        float disc=smoothstep(.99965,.9999,s);                           // disque du soleil (ou de la lune)
        float clr=1.-smoothstep(.6,.9,uCov);c+=sunCol*(disc*mix(14.,3.,uNight)*clr+pow(s,9.)*.32*mix(.4,1.,clr)+pow(s,3.)*.06*(1.-uNight));
        float lum=dot(c,vec3(.3,.5,.2));c=mix(c,vec3(.75,.78,.84)*lum*1.25,smoothstep(.7,.95,uCov)*.75); // ciel gris et couvert sous la pluie
        if(d.y<0.)c=mix(c,bot*.75,clamp(-d.y*6.,0.,1.));
        // nuages : couche projetée sur un plan haut, dérive lente
        float a=0.;
        if(d.y>.005){vec2 p=d.xz/(d.y+.09)*3.2+vec2(uT*.012,uT*.005);
          float n=gfbm(p,${oct});float n2=gfbm(p*2.7-vec2(uT*.01,0.),${Math.max(2, oct - 2)});
          float cov=uCov;n=n*.75+n2*.35;
          a=smoothstep(.62-cov*.35,.8-cov*.25,n)*smoothstep(.005,.2,d.y);
          float lit=clamp(gfbm(p+sunDir.xz*.35,${Math.max(2, oct - 2)})-n+.6,0.,1.); // côté éclairé vers le soleil
          vec3 day=mix(vec3(.66,.7,.78),vec3(1.12,1.1,1.06),lit);
          day=mix(day,day*sunCol*1.6,clamp(1.-sunDir.y*2.2,0.,1.)*.55*(1.-uNight)); // nuages dorés au coucher
          vec3 night=mix(vec3(.035,.045,.07),vec3(.09,.1,.14),lit);
          vec3 cc=mix(day,night,uNight)*mix(1.,.55,uWet);
          cc+=sunCol*pow(s,6.)*.5*(1.-a)*(1.-uNight);                   // liseré lumineux près du soleil
          c=mix(c,cc,a*.92);}
        gl_FragColor=vec4(c,1.);
      }`,
  });
  // nuages anciens (boules et taches) remplacés par la couche du ciel
  scene.traverse(o => {
    if (o.isPoints && o.material && o.material.size === 180) o.visible = false;
    if (o.isGroup && o.children.length === 5 && o.children.every(c => c.isMesh && c.geometry.type === 'SphereGeometry' && c.material.isMeshLambertMaterial && c.material.opacity > .8 && !c.material.fog)) o.userData.gfxHide = true, o.visible = false;
  });
}

// ------------------------------------------------------------------ 2. Léman : reflets du ciel, des montagnes et du soleil
function upgradeLake() {
  if (!water) return;
  oldWaterMat = water.material;
  const lakeY = water.position.y;
  // plan plus grand : le lac va jusqu'au pied des montagnes d'en face (plus de vide entre les deux)
  water.geometry.dispose(); water.geometry = new THREE.PlaneGeometry(42000, 20000, 1, 1).rotateX(-Math.PI / 2);
  water.position.set(0, lakeY, 700 + 10000);
  waterMat = new THREE.ShaderMaterial({
    uniforms: {},
    fog: false,
    vertexShader: `varying vec3 vW;
      void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 top,bot,sunDir,sunCol,ambTop;uniform float uT,uNight,uWet;varying vec3 vW;${NOISE}
      vec2 wv(vec2 p,vec2 dir,float k,float sp,float amp){float ph=dot(p,dir)*k+uT*sp;return dir*cos(ph)*amp*k;}
      void main(){
        vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
        vec2 p=vW.xz;float fade=1./(1.+dist*.0045);
        vec2 g=wv(p,vec2(.8,.6),.21,1.3,.10)+wv(p,vec2(-.5,.86),.33,1.7,.06)+wv(p,vec2(.97,-.24),.55,2.3,.035)+wv(p,vec2(-.2,-.98),.8,2.9,.02);
        vec2 q=p*.09+uT*vec2(.05,.03);float e=.15;float n0=gn(q);
        g+=vec2(gn(q+vec2(e,0.))-n0,gn(q+vec2(0.,e))-n0)*1.1*fade;               // risées irrégulières (pas de motif répété)
        float big=gn(p*.0016+uT*.004);g*=mix(.55,1.25,big);                 // zones calmes et zones agitées
        g*=fade*mix(1.,1.6,uWet);
        vec3 N=normalize(vec3(-g.x,1.,-g.y));
        float fres=.02+.98*pow(1.-max(dot(N,V),0.),5.);
        vec3 R=reflect(-V,N);R.y=abs(R.y);
        float hh=clamp(R.y*1.6+.1,0.,1.);vec3 sky=mix(bot,top,pow(hh,.7))+bot*.18*exp(-R.y*14.);
        // reflet sombre des montagnes d'en face, au ras de l'horizon
        vec3 R0=reflect(-V,vec3(0.,1.,0.));R0.xz+=g*.5;
        float az=atan(R0.x,R0.z);float D=max(2500.,9800.-vW.z);
        float H=1150.+700.*gn(vec2(az*7.,1.))+350.*gn(vec2(az*21.,3.));
        float m=smoothstep(H/D+.006,H/D-.006,R0.y)*step(-1.3,az)*step(az,1.5)*step(0.,R0.z);
        vec3 mtnC=mix(vec3(.04,.06,.05)*(ambTop*2.+.2),mix(bot,top,.3)*.7,.3);
        sky=mix(sky,mtnC,m*.8);
        vec3 deep=mix(vec3(.012,.05,.075),vec3(.02,.075,.1),big)*(ambTop*1.2+.08)*mix(1.,.35,uNight);
        vec3 col=mix(deep,sky,clamp(fres*.85,0.,1.));
        float s=max(dot(R,sunDir),0.);
        col+=sunCol*(pow(s,420.)*7.+pow(s,60.)*.35)*(1.-uWet*.7)*mix(1.,.6,uNight);   // chemin de soleil scintillant
        col=mix(col,bot*.85,(1.-exp(-dist*.00008))*.55);                       // brume légère au loin
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  Object.assign(waterMat.uniforms, { top: U.top, bot: U.bot, sunDir: U.sunDir, sunCol: U.sunCol, ambTop: U.ambTop, uT: U.uT, uNight: U.uNight, uWet: U.uWet });
  water.material = waterMat;
}

// ------------------------------------------------------------------ 3. Alpes du Chablais en relief
function vnoise(x, y) { const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }; const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy); return lerp(lerp(h(ix, iy), h(ix + 1, iy), ux), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), ux), uy); }
function fbm(x, y, o = 5) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; }
function buildMountains() {
  const lakeY = water ? water.position.y : 0;
  const layers = [ // rayon (échelle), hauteur min/max au-dessus du lac, profondeur, brume
    { k: 1.0, h0: 500, h1: 2000, w: 2600, haze: .16, seed: 3 },   // Chablais (Évian, Dent d'Oche, Cornettes de Bise)
    { k: 1.22, h0: 1100, h1: 3000, w: 3200, haze: .34, seed: 11 }, // derrière : Dents du Midi, sommets enneigés
  ];
  const NA = LOW() ? 160 : 300, NR = LOW() ? 14 : 26;
  for (const L of layers) {
    const pos = [], hgt = [], idx = [];
    for (let i = 0; i <= NA; i++) {
      const a = -1.28 + i / NA * 2.78;
      const t = i / NA, big = clamp(fbm(t * 4 + L.seed, L.seed, 3) * 1.6 - .35, 0, 1), mid = 1 - Math.abs(fbm(t * 16 + L.seed * 2, 5, 3) - .5) * 2; // massifs + pics
      const ridge = L.h0 + (L.h1 - L.h0) * clamp(big * .7 + Math.pow(mid, 2.2) * .45, 0, 1) * (L.k > 1 ? (.7 + .3 * clamp((a - .3) / .9, 0, 1)) : 1);
      const cx = Math.sin(a) * 13000 * L.k, cz = Math.cos(a) * 6500 * L.k + 3000;
      let nx = Math.sin(a) / 13000, nz = Math.cos(a) / 6500; const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl; // vers l'extérieur de l'ellipse
      for (let j = 0; j <= NR; j++) {
        const u = -1 + j / NR * 2.2; // -1 = rive, 0 = crête, 1.2 = arrière
        const prof = u < 0 ? Math.pow(1 + u, 1.35) : Math.max(0, 1 - u * u * .55);
        const det = fbm(a * 60 + L.seed, u * 6, 5), gully = Math.abs(fbm(a * 140, u * 3 + L.seed, 3) - .5) * 2;
        let h = ridge * prof * (.78 + det * .38) * (.86 + gully * .14);
        if (j === 0) h = -6;
        const r = u * L.w;
        pos.push(cx + nx * r, lakeY + h, cz + nz * r); hgt.push(h, det);
      }
    }
    for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(hgt, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.ShaderMaterial({
      uniforms: { sunDir: U.sunDir, lightCol: U.lightCol, ambTop: U.ambTop, ambBot: U.ambBot, bot: U.bot, top: U.top, uNight: U.uNight, uHaze: { value: L.haze } },
      vertexShader: `attribute vec2 aH;varying vec2 vH;varying vec3 vN;varying vec3 vW;void main(){vH=aH;vN=normalize(normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform vec3 sunDir,lightCol,ambTop,ambBot,bot,top;uniform float uNight,uHaze;varying vec2 vH;varying vec3 vN;varying vec3 vW;${NOISE}
        void main(){vec3 N=normalize(vN);float hm=vH.x,n=vH.y,steep=1.-N.y;
          float fn=gn(vW.xz*.004)*.6+gn(vW.xz*.017)*.4;
          vec3 forest=mix(vec3(.05,.085,.045),vec3(.08,.11,.06),fn),meadow=vec3(.17,.21,.11),rock=mix(vec3(.24,.23,.22),vec3(.33,.31,.29),fn),snow=vec3(.9,.93,.98);
          vec3 c=mix(forest,meadow,smoothstep(820.,1150.,hm+n*260.-130.));
          c=mix(c,rock,smoothstep(1150.,1550.,hm+fn*300.));
          c=mix(c,rock,smoothstep(.5,.8,steep)*step(700.,hm));
          float sn=smoothstep(1580.,1820.,hm+fn*320.+n*120.)*(1.-smoothstep(.55,.8,steep));
          c=mix(c,snow,sn);
          float dif=max(dot(N,sunDir),0.);
          vec3 amb=mix(ambBot,ambTop,N.y*.5+.5);
          vec3 col=c*(lightCol*dif*.9+amb*.55);
          float haze=uHaze*mix(1.15,.8,clamp(hm/2500.,0.,1.));
          col=mix(col,mix(bot,top,.3)*mix(.85,.7,uNight),clamp(haze,0.,1.));
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = -5; me.name = 'gfx-alpes'; scene.add(me); mtn.push(me);
  }
  if (W.alps) W.alps.visible = false; // ancienne silhouette plate (env.js continue de régler sa couleur, sans effet)
}

// ------------------------------------------------------------------ 4. arbres : couronnes touffues, ombrées, au vent
const crownGeoCache = new Map();
function crownGeo(r, ctr, lobes) {
  const cy = ctr.y, key = r.toFixed(2) + '|' + ctr.x.toFixed(2) + '|' + cy.toFixed(2) + '|' + ctr.z.toFixed(2) + '|' + lobes; if (crownGeoCache.has(key)) return crownGeoCache.get(key);
  const parts = [[0, -.05, 0, .84], [.58, -.12, .22, .6], [-.5, -.02, -.36, .62], [-.08, .5, .1, .56], [.12, -.2, -.6, .55]].slice(0, lobes);
  const pos = [], nor = [], col = [], idx = [];
  for (const [ox, oy, oz, s] of parts) {
    const ico = new THREE.IcosahedronGeometry(r * s, 1), p = ico.attributes.position, base = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const l = Math.hypot(x, y, z) || 1;
      const bump = 1 + (vnoise(x * 1.7 + ox * 9, z * 1.7 + y * 1.3) - .5) * .32;
      x *= bump; y *= bump * .92; z *= bump;
      const X = x + ox * r + ctr.x, Y = y + oy * r + cy, Z = z + oz * r + ctr.z;
      pos.push(X, Y, Z);
      // normale « douce » : depuis le centre de la couronne (éclairage de feuillage, pas de facettes)
      const dx = X - ctr.x, dy = (Y - cy) * 1.1, dz = Z - ctr.z, dl = Math.hypot(dx, dy, dz) || 1; nor.push(dx / dl * .7 + x / l * .3, dy / dl * .7 + y / l * .3, dz / dl * .7 + z / l * .3);
      const ao = clamp(.72 + (Y - cy + r * .6) / (r * 1.9) * .6, .66, 1.3) * (.92 + vnoise(X * 3, Z * 3) * .16);
      col.push(ao, ao * (1 + (vnoise(X, Z + 5) - .5) * .12), ao * .96);
    }
    const ix = ico.index ? ico.index.array : [...Array(p.count).keys()];
    for (const v of ix) idx.push(base + v);
    ico.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeBoundingSphere(); crownGeoCache.set(key, g); return g;
}
function foliageMat(old) {
  const m = new THREE.MeshStandardMaterial({ color: (old.color ? old.color.clone() : new THREE.Color(0x3e5a2c)).multiplyScalar(1.3), roughness: .88, vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = WORLD.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;varying vec3 vLP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLP=position;
        #ifdef USE_INSTANCING
        float ph=instanceMatrix[3].x*.07+instanceMatrix[3].z*.05;
        #else
        float ph=0.;
        #endif
        float sway=max(transformed.y-2.,0.)*.025;
        transformed.x+=sin(uT*1.4+ph)*sway+sin(uT*3.1+ph*2.+transformed.y)*.02;
        transformed.z+=cos(uT*1.1+ph*1.3)*sway*.7;`);
    // un peu de lumière qui traverse les feuilles (bords plus clairs à contre-jour)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
        float lf=gn(vLP.xy*2.6+vLP.z*1.7)*.6+gn(vLP.zy*5.3-vLP.x)*.4;diffuseColor.rgb*=.72+lf*.6;                 // grappes de feuilles`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);totalEmissiveRadiance+=diffuseColor.rgb*rim*.18;`);
  };
  m.userData.gfx = 1; crownMats.push(m); return m;
}
function upgradeCrowns() {
  const lobes = LOW() ? 2 : 4;
  scene.traverse(o => {
    if (!o.isInstancedMesh || done.has(o)) return; done.add(o);
    const g = o.geometry, m = o.material;
    if (!g || g.type !== 'IcosahedronGeometry' || !g.parameters || g.parameters.detail !== 1 || g.parameters.radius < 2 || Array.isArray(m) || !m.color) return;
    const col = m.color.clone(); if (o.instanceColor) { const ic = new THREE.Color(); o.getColorAt(0, ic); col.multiply(ic); }
    const hsl = {}; col.getHSL(hsl); if (hsl.h < .15 || hsl.h > .45 || hsl.s < .15) return; // seulement le feuillage vert
    g.computeBoundingSphere(); const ctr = g.boundingSphere.center, r = g.parameters.radius;
    o.geometry = crownGeo(r * .92, ctr, o.count < 120 ? 2 : lobes); o.material = foliageMat(m); o.userData.gfxCrown = 1;
  });
}

// ------------------------------------------------------------------ 5. campagne et ville lointaines
function upgradeFar() {
  scene.traverse(o => {
    if (!o.isMesh || done.has(o) || Array.isArray(o.material)) return;
    const m = o.material, g = o.geometry;
    // terrain lointain (plaine verte unie) : champs, forêts, vignes en terrasses
    if (!o.isInstancedMesh && m.isMeshStandardMaterial && m.color && m.color.getHex() === 0x3a4a34 && g.type === 'PlaneGeometry') {
      done.add(o);
      m.color.set(0xffffff);
      m.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW=(modelMatrix*vec4(transformed,1.)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
          vec2 p=vGW.xz;float f=gn(p*.004),f2=gn(p*.011+7.),cell=gh(floor(p/vec2(90.,60.)+f*1.5));
          vec3 meadow=mix(vec3(.17,.25,.1),vec3(.24,.3,.12),f2),field=mix(vec3(.36,.33,.17),vec3(.27,.31,.13),cell),forest=vec3(.07,.12,.06);
          vec3 c=mix(meadow,field,step(.62,cell)*.85);
          c=mix(c,forest,smoothstep(.56,.66,f));
          float vine=smoothstep(900.,1600.,p.x)*smoothstep(1600.,500.,p.y)*step(-300.,p.y); // Lavaux : vignes en terrasses vers l'est
          float rows=.5+.5*sin(p.y*1.4+gn(p*.02)*3.);
          c=mix(c,mix(vec3(.2,.24,.1),vec3(.33,.3,.16),rows),vine*.85);
          float lin=gh(floor(p/vec2(90.,60.)+f*1.5)+3.);c*=.92+lin*.14;
          diffuseColor.rgb*=c*.8;`);
      };
      m.needsUpdate = true;
    }
    // ville lointaine : crépis et toits variés au lieu d'un seul beige
    if (o.isInstancedMesh && o.count > 300 && m.isMeshStandardMaterial && m.color && (m.color.getHex() === 0xd2c8b4 || m.color.getHex() === 0x8a3a26)) {
      done.add(o);
      const roof = m.color.getHex() === 0x8a3a26;
      const P = roof ? [0x8a3a26, 0x7a3424, 0x94452c, 0x5a5552, 0x6e3a2a, 0x9a5236] : [0xd8ccb4, 0xe4dcc8, 0xcdb898, 0xd9c2a0, 0xe8e0d0, 0xbfb6a6, 0xd6b89a, 0xc8ccc4];
      const c = new THREE.Color();
      m.color.set(0xffffff);
      for (let i = 0; i < o.count; i++) { c.setHex(P[(i * 7 + (i >> 3)) % P.length]); c.multiplyScalar(.9 + ((i * 37) % 11) / 55); o.setColorAt(i, c); }
      o.instanceColor.needsUpdate = true; m.needsUpdate = true;
    }
  });
}

// ------------------------------------------------------------------ 6. vignette d'écran (CSS, ne coûte rien au GPU)
function addVignette() {
  if (document.getElementById('gfx-vig')) return;
  vig = document.createElement('div'); vig.id = 'gfx-vig';
  vig.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 58%,rgba(8,10,18,.28) 100%)';
  const c = document.getElementById('c'); if (c && c.parentNode) c.parentNode.insertBefore(vig, c.nextSibling); else document.body.appendChild(vig);
}

// ------------------------------------------------------------------ init et boucle
export function initGfx() {
  if (ready) return;
  for (const [n, f] of [['ciel', upgradeSky], ['lac', upgradeLake], ['alpes', buildMountains], ['arbres', upgradeCrowns], ['lointain', upgradeFar], ['vignette', addVignette]]) { try { f(); } catch (e) { console.warn('graphismes ' + n, e); } }
  scene.traverse(o => { if (!stars && o.isPoints && o.material && o.material.size === 2 && o.material.sizeAttenuation === false && o.geometry.attributes.position.count === 1400) stars = o; if (!sun && o.isDirectionalLight && o.parent === scene) sun = o; if (!hemi && o.isHemisphereLight) hemi = o; });
  { const w = ENV.weather; U.uCov.value = w === 'orage' ? .95 : w === 'pluie' ? .88 : w === 'brouillard' ? .75 : .52; }
  ready = true;
  // la mise à jour suit le rendu (aussi pendant les cinématiques et les menus), pas la boucle de jeu
  let last = performance.now();
  const host = skyMesh || mtn[0];
  if (host) host.onBeforeRender = () => { const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; try { gfxTick(dt); } catch (e) { if (!host._gw) { host._gw = 1; console.warn('graphismes tick', e); } } };
}
export function gfxTick(dt) {
  if (!ready) return;
  U.uT.value = WORLD.time.value;
  U.uNight.value = WORLD.night.value;
  U.uWet.value = WORLD.wet.value;
  const w = ENV.weather; U.uCov.value = lerp(U.uCov.value, w === 'orage' ? .95 : w === 'pluie' ? .88 : w === 'brouillard' ? .75 : .52, Math.min(1, dt * .6));
  if (sun) U.lightCol.value.copy(sun.color).multiplyScalar(sun.intensity * .55);
  if (hemi) { U.ambTop.value.copy(hemi.color).multiplyScalar(hemi.intensity * .5); U.ambBot.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity * .5); }
  // nuages en boules : restent cachés (profesia.js les reteint à chaque image)
  scanT -= dt; if (scanT <= 0) { scanT = 4; try { upgradeCrowns(); } catch (e) {} }
  if (stars) stars.material.opacity = Math.min(stars.material.opacity, clamp((U.uNight.value - .55) / .4, 0, 1) * .9); // pas d'étoiles dans un ciel encore clair
  if (vig) vig.style.display = W.inside ? 'none' : '';
}
export const GFX_DBG = { U, get mtn() { return mtn; }, get sky() { return skyMesh; }, get waterMat() { return waterMat; }, restoreWater() { if (water && oldWaterMat) water.material = oldWaterMat; } };
