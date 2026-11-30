// TextureManager + MaterialManager : textures PBR Poly Haven (CC0), repli sans blocage si une texture manque
import { THREE, renderer, Q } from './core.js';

const loader = new THREE.TextureLoader();
export const MAT_STATE = { loaded: 0, failed: 0, total: 0 };
export const ENVTEX = { tex: null };
export const WORLD = { wet: { value: 0.0 }, night: { value: 1.0 }, time: { value: 0 }, snow: { value: 0.0 } };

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
float lzH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float lzN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lzH(i),lzH(i+vec2(1,0)),f.x),mix(lzH(i+vec2(0,1)),lzH(i+vec2(1,1)),f.x),f.y);}
float lzF(vec2 p){return lzN(p)*.5+lzN(p*2.13)*.25+lzN(p*4.7)*.125;}
`;
function grime(m, { dirt = 0.25, wetGloss = 0.0, streaks = false, snow = wetGloss > 0 } = {}) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uWet = WORLD.wet; sh.uniforms.uSnow = WORLD.snow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform float uWet;uniform float uSnow;' + NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float gN=lzF(vWP.xz*.08+vWP.y*.05);
        diffuseColor.rgb*=mix(1.,.62,${dirt.toFixed(2)}*smoothstep(.35,.9,gN));
        ${streaks ? 'float st=lzN(vec2(vWP.x*1.7+vWP.z*1.7,vWP.y*.07));diffuseColor.rgb*=1.-.22*smoothstep(.55,1.,st)*smoothstep(6.,0.,fract(vWP.y/3.2)*3.2);' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float puddle=smoothstep(.52,.62,lzF(vWP.xz*.05+3.1));
        roughnessFactor=mix(roughnessFactor,mix(roughnessFactor*.55,.06,puddle),uWet*${wetGloss.toFixed(2)});
        diffuseColor.rgb*=mix(1.,.72,uWet*${wetGloss.toFixed(2)}*.6);
        ${snow ? 'float snowC=uSnow*smoothstep(.25,.7,lzF(vWP.xz*.35)+uSnow*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.92,.96),snowC*.9);roughnessFactor=mix(roughnessFactor,.85,snowC);' : ''}`);
  };
  m.customProgramCacheKey = () => 'grime' + dirt + wetGloss + streaks + snow;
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

// bibliothèque de matériaux du jeu
export const MAT = {};
export function buildMaterials() {
  MAT.asphalt = pbr('asphalt', 6, { dirt: .2, wetGloss: 1, offset: true });
  MAT.cobble = pbr('cobble', 2.5, { dirt: .25, wetGloss: .8, offset: true, normal: 1.4 });
  MAT.sidewalk = pbr('sidewalk', 3, { dirt: .3, wetGloss: .7 });
  MAT.trottoir = pbr('sidewalk', 1.6, { color: 0xd4d0c8, dirt: .3, wetGloss: .7, offset: true });
  MAT.path = pbr('sidewalk', 2, { color: 0xd8d0c0, dirt: .3, wetGloss: .6, offset: true });
  MAT.grass = pbr('grass', 4, { dirt: .1, snow: true });
  MAT.plaster = pbr('plaster', 4, { side: THREE.DoubleSide, vertexColors: true, dirt: .18, streaks: true });
  MAT.molasse = pbr('molasse', 3, { side: THREE.DoubleSide, color: 0xe6dfc4, vertexColors: true, dirt: .3, streaks: true, normal: 1.2 });
  MAT.rooftile = pbr('rooftile', 3, { side: THREE.DoubleSide, color: 0xd88a6a, dirt: .35 });
  MAT.slate = pbr('slate', 3, { side: THREE.DoubleSide, color: 0x8a919a, dirt: .25 });
  // V11 (bible) : toits des monuments en cuivre patiné (#3E524B), pour la Cathédrale et les églises
  MAT.copper = pbr('slate', 3, { side: THREE.DoubleSide, color: 0x7fa898, dirt: .2, normal: .6 }); MAT.copper.metalness = .35;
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
