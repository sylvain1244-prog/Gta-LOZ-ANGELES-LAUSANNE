// TextureManager + MaterialManager : textures PBR Poly Haven (CC0), repli sans blocage si une texture manque
import { THREE, renderer, Q } from './core.js';

const loader = new THREE.TextureLoader();
export const MAT_STATE = { loaded: 0, failed: 0, total: 0 };
export const ENVTEX = { tex: null };
export const WORLD = { wet: { value: 0.0 }, night: { value: 1.0 }, time: { value: 0 } };

function tex(role, map, scale, srgb) {
  MAT_STATE.total++;
  const t = loader.load('assets/tex/' + role + '_' + map + '.jpg',
    () => { MAT_STATE.loaded++; },
    undefined,
    () => { MAT_STATE.failed++; });  // texture manquante : le matériau garde sa couleur de base
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / scale, 1 / scale);
  t.anisotropy = Math.min(Q().aniso, renderer.capabilities.getMaxAnisotropy());
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// salissures, variations et humidité procédurales, en coordonnées monde
const NOISE = /* glsl */`
// v57 : hachage sans sinus (stable en précision moyenne sur téléphone : plus de grain blanc sur l'asphalte)
float lzH(vec2 p){p=mod(p,4096.);vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float lzN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lzH(i),lzH(i+vec2(1,0)),f.x),mix(lzH(i+vec2(0,1)),lzH(i+vec2(1,1)),f.x),f.y);}
float lzF(vec2 p){return lzN(p)*.5+lzN(p*2.13)*.25+lzN(p*4.7)*.125;}
`;
// v40 : dessin des rues selon le ruban (u = écart à l'axe en m, v = distance le long, hw = demi-largeur, ty = genre) :
// asphalte (rigoles pavées, traces de roues, rapiéçages, fissures), pavés (bordures de granit, rigole centrale),
// dallage des ruelles, marches des escaliers, bordure de trottoir en granit. Tout en shader : aucune texture de plus.
const STREET = /* glsl */`
{ float hw=vRd.z, u=vRd.x, v=vRd.y, rw=floor(vRd.w+.5), ty=mod(rw,10.), e=hw-abs(u), ls=floor(rw*.1+.01); // v57 : arrondi, sinon l'interpolation (20 → 19,9999) bascule des pixels en « trottoir » (grain blanc)
  if(hw>.1){
  if(ty<.5){ // asphalte
    if(e<.42 && hw>2.4){ vec2 s=vec2(e/.14,v/.11+.5*floor(e/.14)); vec2 c=floor(s); float j=max(step(.84,fract(s.x)),step(.86,fract(s.y)));
      diffuseColor.rgb=mix(vec3(.40,.40,.41),vec3(.55,.54,.52),lzH(c+3.))*(1.-.45*j)*(.72+.28*smoothstep(0.,.42,e)); }
    else { float lane=abs(abs(u)-hw*.5); diffuseColor.rgb*=1.-.13*(1.-smoothstep(.25,1.,lane))*step(3.,hw);
      vec2 q=vec2((u+hw)/2.4,v/6.); vec2 pc=floor(q), pf=fract(q); float ph=lzH(pc+11.);
      if(ph>.84){ float inR=step(.1,pf.x)*step(pf.x,.9)*step(.12,pf.y)*step(pf.y,.88); diffuseColor.rgb*=mix(1.,ph>.93?.74:1.14,inR); }
      float cr=abs(lzN(vec2(u*1.6,v*.4)+7.)-.5); diffuseColor.rgb*=1.-.4*(1.-smoothstep(0.,.03,cr))*step(.6,lzN(vec2(u,v)*.15+2.));
      diffuseColor.rgb*=mix(.82,1.,smoothstep(0.,.9,e));
      float zoomGrain=1.-smoothstep(.04,.18,max(fwidth(u),fwidth(v)));
      float grain=lzH(floor(vec2(u,v)*19.))-.5;
      diffuseColor.rgb*=1.+.14*grain*zoomGrain+.13*(lzN(vec2(u,v)*.32)-.5); }
  } else if(ty<1.5){ // pavés
    if(e<.55){ vec2 s=vec2(e/.27,v/.42+.5*floor(e/.27)); vec2 c=floor(s); float j=max(step(.88,fract(s.x)),step(.9,fract(s.y)));
      diffuseColor.rgb=mix(vec3(.44,.43,.41),vec3(.57,.55,.52),lzH(c+5.))*(1.-.5*j)*(.8+.2*smoothstep(0.,.55,e)); }
    else if(abs(u)<.32 && hw>1.7){ vec2 s=vec2(u/.16,v/.12); vec2 c=floor(s); float j=max(step(.85,fract(s.x)),step(.85,fract(s.y)));
      diffuseColor.rgb=mix(vec3(.36,.36,.37),vec3(.47,.46,.45),lzH(c+9.))*(1.-.45*j)*(.8+.2*smoothstep(0.,.32,abs(u))); }
    diffuseColor.rgb*=mix(.78,1.,smoothstep(0.,.9,e));
  } else if(ty<3.5){ // dallage (ruelles, passages) et escaliers
    float row=floor(v/.45); vec2 s=vec2((u+hw)/.62+.5*mod(row,2.),v/.45); vec2 c=floor(s); float j=max(step(.93,fract(s.x)),step(.92,fract(s.y)));
    float aa=1.-smoothstep(.22,.6,max(fwidth(s.x),fwidth(s.y)));
    vec3 pav=mix(vec3(.48,.45,.40),vec3(.61,.58,.52),lzH(c+1.));
    diffuseColor.rgb=mix(vec3(.54,.51,.46),pav*(1.-.25*j),aa);
    if(ty>2.5){ float f=fract(v/.31); diffuseColor.rgb*=f<.1?1.22:mix(.62,1.,smoothstep(.1,.55,f)); }
    diffuseColor.rgb=mix(vec3(.38,.39,.38),diffuseColor.rgb,smoothstep(.0,.23,e));
  } else { // trottoir : bordure en granit
    if(u<.24){ diffuseColor.rgb=mix(vec3(.58,.57,.55),vec3(.68,.67,.64),lzH(vec2(floor(v/.9),3.)))*(1.-.4*step(.93,fract(v/.9))); }
    else if(ty>4.5){
      float row=floor(v/.258); vec2 st=vec2((u-.24)/.38+.5*mod(row,2.),v/.258);
      vec2 s=fract(st);vec2 b=min(s,1.-s);
      float fade=1.-smoothstep(.17,.71,max(fwidth(st.x),fwidth(st.y)));
      float grit=(1.-smoothstep(.033,.095,min(b.x,b.y)))*fade;
      diffuseColor.rgb=mix(vec3(.485,.460,.423),vec3(.599,.572,.527),lzH(floor(st)+4.))*(1.-.31*grit);
    }else { vec2 s=vec2((u-.24)/.6,v/.6); float j=max(step(.95,fract(s.x)),step(.95,fract(s.y))); diffuseColor.rgb*=mix(.93,1.05,lzH(floor(s)+4.))*(1.-.22*j); }
  }
  // Grade stone by neighborhood. Fading small joints with their screen size avoids shimmer.
  if(ls>.5){
    float distPx=max(fwidth(u),fwidth(v));
    float close=1.-smoothstep(.17,.61,distPx);
    if(ty>.5&&ty<3.5){
      if(ty<2.5){
        // Granite blocks on the Cité and sandstone in the lanes of the old town.
        vec2 tile=ls<1.5?vec2(.28,.19):ls<2.5?vec2(.84,.53):vec2(.42,.31);
        vec2 xz=vec2(u,v)/tile;
        xz.x+=.5*mod(floor(xz.y),2.);
        vec2 fr=fract(xz), edge=min(fr,1.-fr);
        float seams=1.-smoothstep(.028,.092,min(edge.x,edge.y));
        vec3 low=ls<1.5?vec3(.38,.365,.349):ls<2.5?vec3(.40,.421,.439):vec3(.42,.376,.328);
        vec3 high=ls<1.5?vec3(.57,.534,.48):ls<2.5?vec3(.57,.59,.594):vec3(.64,.573,.485);
        vec3 tone=mix(low,high,.50+(lzH(floor(xz)+ls)-.5)*close);
        diffuseColor.rgb=mix(diffuseColor.rgb,tone*(1.-seams*.29*close),.82*smoothstep(.12,.29,e));
      }
    }else if(ty>3.5){
      if(u<.24){
        float joint=(1.-smoothstep(.02,.08,fract(v/.76)))*close;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.455,.426),.35+.16*joint);
      }else{
        vec2 tile=ls<1.5?vec2(.31,.24):ls<2.5?vec2(.80,1.1):ls<3.5?vec2(.92,.68):ls<4.5?vec2(.46,.32):vec2(.70,.58);
        vec2 xz=vec2(u-.24,v)/tile;
        xz.x+=.5*mod(floor(xz.y),2.)*step(ls,1.5);
        vec2 fr=fract(xz), edge=min(fr,1.-fr);
        float seams=1.-smoothstep(.025,.057,min(edge.x,edge.y));
        vec3 tone=ls<1.5?vec3(.515,.477,.422):ls<2.5?vec3(.472,.496,.515):ls<3.5?vec3(.548,.553,.530):ls<4.5?vec3(.605,.541,.446):vec3(.47,.47,.444);
        diffuseColor.rgb=mix(diffuseColor.rgb,tone*(1.+close*(.13*(lzH(floor(xz))-.5)-.24*seams)),.83);
        if(ls>1.5&&ls<2.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.355,.367),.67*close*(1.-smoothstep(.02,.065,abs(u-.39))));
      }
    }else if(ty<.5){
      // Existing driving ribbons: pavement mix only, no added fake road markings.
      diffuseColor.rgb*=ls>1.5&&ls<2.5?vec3(.91,.96,1.04):ls<3.5?vec3(.92,.94,.96):vec3(1.03,1.,.96);
      if(hw>2.6){
        vec2 cover=vec2(abs(u)-hw*.36,mod(v+4.2,22.)-11.);
        float a=length(cover);
        float plate=(1.-smoothstep(.29,.35,a))*close*step(.52,lzH(vec2(floor((v+4.2)/22.),floor(hw*3.))));
        float ribs=.10*(1.-smoothstep(.015,.048,abs(fract((cover.x+cover.y)*11.)-.5)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.235,.23)*(1.-ribs),plate*.62);
      }
    }
  } } }`;
function grime(m, { dirt = 0.25, wetGloss = 0.0, streaks = false, street = false } = {}) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uWet = WORLD.wet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + (street ? 'attribute vec2 rd;varying vec4 vRd;' : ''))
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;' + (street ? 'vRd=vec4(uv,rd);' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform float uWet;' + (street ? 'varying vec4 vRd;' : '') + NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float gN=lzF(vWP.xz*.08+vWP.y*.05);
        diffuseColor.rgb*=mix(1.,.62,${dirt.toFixed(2)}*smoothstep(.35,.9,gN));
        ${street ? STREET : ''}
        ${streaks ? 'float st=lzN(vec2(vWP.x*1.7+vWP.z*1.7,vWP.y*.07));diffuseColor.rgb*=1.-.22*smoothstep(.55,1.,st)*smoothstep(6.,0.,fract(vWP.y/3.2)*3.2);' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float puddle=smoothstep(.52,.62,lzF(vWP.xz*.05+3.1));
        roughnessFactor=mix(roughnessFactor,mix(roughnessFactor*.55,.06,puddle),uWet*${wetGloss.toFixed(2)});
        diffuseColor.rgb*=mix(1.,.72,uWet*${wetGloss.toFixed(2)}*.6);`);
  };
  m.customProgramCacheKey = () => 'grime-v45' + dirt + wetGloss + streaks + street;
  return m;
}

export function pbr(role, scale, opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: opts.color ?? 0xffffff, map: tex(role, 'diff', scale, true), normalMap: tex(role, 'nor', scale),
    roughnessMap: tex(role, 'rough', scale), roughness: opts.roughness ?? 1, metalness: 0,
    vertexColors: !!opts.vertexColors, side: opts.side ?? THREE.FrontSide,
    polygonOffset: !!opts.offset, polygonOffsetFactor: opts.offset ? -2 : 0, polygonOffsetUnits: opts.offset ? -4 : 0,
  });
  m.normalScale.set(opts.normal ?? 1, opts.normal ?? 1);
  return grime(m, opts);
}

// v28 : jardins en terrasses sur les talus de la ville (façon vignes de Lavaux) : murets de molasse
// à joints, couvertine claire, bandes de jardin avec haies taillées, rangs et fleurs. Tout est calculé
// dans le shader en coordonnées monde : pas de texture à charger.
function talusMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .92, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float H=2.6, f=fract(vWP.y/H), along=vWP.x*.71+vWP.z*.71, n=lzF(vWP.xz*.35);
        vec3 col;
        if(f<.34){ // muret de molasse : blocs décalés, joints
          float row=floor(vWP.y/.55), bj=fract(along/1.3+row*.5), hj=fract(vWP.y/.55);
          float j=step(bj,.04)+step(hj,.08); float tone=lzH(vec2(floor(along/1.3+row*.5),row));
          col=mix(vec3(.74,.68,.52),vec3(.62,.58,.47),tone)*(1.-.35*min(j,1.))*(.85+.3*n);
          col*=mix(.8,1.,smoothstep(0.,.1,f)); // pied du mur plus sombre
        } else if(f<.39){ col=vec3(.86,.83,.76)*(.9+.15*n); } // couvertine
        else {
          float g=lzF(vWP.xz*1.7);
          col=mix(vec3(.17,.33,.11),vec3(.30,.47,.16),g);
          float hedge=smoothstep(.39,.5,f)*(1.-smoothstep(.5,.56,f)); col=mix(col,vec3(.10,.24,.08),hedge*.9); // haie taillée au bord
          float rowv=smoothstep(.72,.95,sin(along*3.2)); col=mix(col,vec3(.13,.27,.09),rowv*step(.6,f)*.7); // rangs
          vec2 c=floor(vWP.xz*2.5); float fl=lzH(c+floor(vWP.y)); 
          if(fl>.94 && f>.58){ float k=lzH(c*1.7); col=k<.25?vec3(.95,.35,.55):k<.5?vec3(.98,.85,.25):k<.75?vec3(.95,.95,.9):vec3(.6,.4,.9); }
          col*=mix(.72,1.,smoothstep(.39,.6,f)); // ombre du muret du dessus
        }
        diffuseColor.rgb=col;`);
  };
  m.customProgramCacheKey = () => 'talus1';
  return m;
}

// bibliothèque de matériaux du jeu
export const MAT = {};
export function buildMaterials() {
  MAT.asphalt = pbr('asphalt', 6, { dirt: .2, wetGloss: 1, offset: true, street: true });
  MAT.cobble = pbr('cobble', 2.5, { dirt: .25, wetGloss: .8, offset: true, normal: 1.4, street: true });
  MAT.sidewalk = pbr('sidewalk', 3, { dirt: .3, wetGloss: .7 });
  MAT.trottoir = pbr('sidewalk', 1.6, { color: 0xd4d0c8, dirt: .3, wetGloss: .7, offset: true, street: true });
  MAT.path = pbr('sidewalk', 2, { color: 0xd8d0c0, dirt: .3, wetGloss: .6, offset: true, street: true });
  MAT.grass = pbr('grass', 4, { dirt: .1 });
  MAT.talus = talusMat();
  MAT.rock = pbr('molasse', 6, { color: 0xb6b4aa, dirt: .17, normal: .65, wetGloss: .08 });
  MAT.plaster = pbr('plaster', 4, { side: THREE.DoubleSide, vertexColors: true, dirt: .18, streaks: true });
  MAT.molasse = pbr('molasse', 3, { side: THREE.DoubleSide, color: 0xe6dfc4, vertexColors: true, dirt: .3, streaks: true, normal: 1.2 });
  MAT.rooftile = pbr('rooftile', 3, { side: THREE.DoubleSide, color: 0xd88a6a, dirt: .35, vertexColors: true, normal: .55 }); // v54 : relief adouci (le toit grésillait au loin)
  MAT.slate = pbr('slate', 3, { side: THREE.DoubleSide, color: 0x8a919a, dirt: .25, vertexColors: true, normal: .55 });
  MAT.flatroof = pbr('flatroof', 5, { side: THREE.DoubleSide, dirt: .4 });
  // matériaux procéduraux (sans texture)
  MAT.glass = refl(new THREE.MeshStandardMaterial({ color: 0x223040, roughness: .05, metalness: .9 }), 1);
  MAT.metal = new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: .35, metalness: .9 });
  MAT.darkMetal = new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: .5, metalness: .7 });
  MAT.wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: .8 });
  MAT.marble = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: .2 });
  MAT.leather = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: .6 });
  MAT.rubber = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .9 });
  MAT.chrome = refl(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .08, metalness: 1 }), 1);
  MAT.bridgeStone = pbr('molasse', 2.5, { color: 0xbab3a0, dirt: .5, streaks: true });
  return MAT;
}
export function refl(m, k) { m.userData.reflect = k; if (ENVTEX.tex) { m.envMap = ENVTEX.tex; m.envMapIntensity = k; } return m; }
export function carPaint(color) {
  return refl(new THREE.MeshPhysicalMaterial({ color, roughness: .3, metalness: .55, clearcoat: 1, clearcoatRoughness: .08 }), .8);
}
