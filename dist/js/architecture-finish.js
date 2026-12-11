// Shared metre-based masonry. Distance filtering keeps the joints from shimmering on phones.
export const MASONRY_GLSL = /* glsl */`
float archNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  vec4 h=fract(sin(mod(vec4(0.,31.57,67.73,99.30)+dot(i,vec2(31.57,67.73)),251.3))*974.31);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
float archJoint(float p,float w) {
  float d=abs(fract(p+.5)-.5), a=min(.25,.5*fwidth(p)+.001);
  return (1.-smoothstep(max(0.,w-a),w+a,d))*(1.-smoothstep(.13,.48,fwidth(p)));
}
vec3 archStone(vec3 c,vec2 p,vec2 dims,float stagger,float strength) {
  vec2 q=p/dims; q.x+=mod(floor(q.y),2.)*stagger;
  float seam=max(archJoint(q.y,.032),archJoint(q.x,.018));
  float fade=1.-smoothstep(.16,.5,max(fwidth(q.x),fwidth(q.y)));
  float block=archNoise(floor(q)*.77+vec2(1.,7.));
  return c*(1.+strength*(fade*(block-.5)*.16-seam*.30));
}
vec3 archRender(vec3 c,vec2 p,float seed,float amount) {
  float grain=archNoise(p*.93+seed), mottling=archNoise(p*.21-seed);
  return c*(1.+amount*((grain-.5)*.085+(mottling-.5)*.105));
}`;

export function bayWidth(style, seed, length) {
  const f=x=>x-Math.floor(x);
  switch(style) {
    case 0: case 4: return 2.55+.5*f(seed*.01*3.1);
    case 1: return 3.1;
    case 2: case 3: return 3+.4*f(seed*.01*5.3);
    case 6: return 4.2;
    case 7: return 5.5;
    default: return Math.max(length,1);
  }
}
export function roofFrame(nx,ny,nz) {
  const xy=Math.hypot(nx,nz);
  if(xy<.05 || Math.abs(ny)>.96) return null;
  // ‘u’ on the horizontal course, ‘v’ uphill on the actual plane, not projected XY.
  const sg=ny<0?-1:1; nx*=sg; ny*=sg; nz*=sg;
  return [-nz/xy,nx/xy,-nx/xy*ny,xy,-nz/xy*ny];
}

// Geometry is baked into each Ouchy group. Use model-space metres, not per-box 0..1 UV.
export function masonryFinish(material, {base=0, style='render'}={}) {
  const prev=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.onBeforeCompile=sh=>{
    prev.call(material,sh);
    sh.uniforms.uOuchyBase={value:base};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vOuchyM;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvOuchyM=vec2(abs(normal.x)>.8?position.z:position.x,position.y);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vOuchyM;
uniform float uOuchyBase;
${MASONRY_GLSL}`).replace('#include <map_fragment>',`#include <map_fragment>
vec2 quay=vec2(vOuchyM.x,vOuchyM.y-uOuchyBase);
${style==='stone'
 ? 'diffuseColor.rgb=archStone(diffuseColor.rgb,quay,vec2(1.04,.36),.5,.92);'
 : 'diffuseColor.rgb=archRender(diffuseColor.rgb,quay,4.8,1.);'}
${style==='hotel'?`
  float floorY=fract((quay.y-.38)/3.28);
  float cell=floor((quay.x+.14)/3.83);
  vec2 f=vec2(abs(fract((quay.x+.14)/3.83)-.5),floorY);
  float keep=step(.45,quay.y)*step(quay.y,22.8);
  float wo=keep*step(f.x,.18)*step(.25,f.y)*step(f.y,.81);
  float glass=wo*step(f.x,.157)*step(.29,f.y)*step(f.y,.78);
  float sill=keep*step(f.x,.21)*step(.21,f.y)*step(f.y,.255);
  float band=keep*step(floorY,.07);
  vec3 pale=vec3(.83,.78,.69);
  diffuseColor.rgb=mix(diffuseColor.rgb,pale,max(wo,max(band*.65,sill)));
  vec3 reflected=mix(vec3(.105,.145,.185),vec3(.34,.43,.49),f.y*(.72+.28*archNoise(vec2(cell,floor(quay.y/3.28)))));
  reflected=mix(reflected,pale,(1.-smoothstep(.006,.017,f.x))*.73);
  diffuseColor.rgb=mix(diffuseColor.rgb,reflected,glass);
  diffuseColor.rgb=mix(diffuseColor.rgb,archStone(pale*.72,quay,vec2(1.12,.34),.5,1.),1.-smoothstep(.39,.49,quay.y));`:''}`);
  };
  material.customProgramCacheKey=()=>key+'-quay24-'+style;
  return material;
}
