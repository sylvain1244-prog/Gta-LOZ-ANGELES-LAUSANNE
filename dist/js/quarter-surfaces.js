import { LEMAN_MATERIAL45 } from './leman-realism45.js';
// District-level orthographic material mask. Existing surveyed polylines stay untouched.
// Painting once onto the terrain removes both intersecting planes and buried strips on slopes.
export const isWalkway = r => /foot|path|pedestrian|steps|cycle/.test(r.k || '');
export const ROAD_TONES = {court:'#b7ab97', walk:'#a49b8a', unpaved:'#9a896e', service:'#6c6d69', asphalt:'#4b5055', curb:'#aaa398', grass:'#68734a', parking:'#565c60', concrete:'#a2a09a',pavers:'#c1b8a7'};
// [surface, sidewalk, edging, walk width on each side]. Small variations are
// stock finishes, not lane changes. Sidewalk and markings share the terrain.
const VEVEY_STREET={
 trail:['#9b8b70',null,null,0],
 quay:['#c9c3b4','#c9c3b4','#958677',1.68],
 centre:['#b8ad99','#b8ad99','#8e8271',1.25],
 avenue:['#afada6','#afada6','#85847c',1.45],
 residential:['#a8a298','#a8a298','#7f7b70',.95],
 path:['#aca392',null,null,0],
 service:['#96918a','#96918a','#807c73',.62]
};
const rank=r=>r.surface==='unpaved'&&r.k!=='pedestrian'?0:isWalkway(r)?1:r.k==='service'?2:3;
export function surfacePlan(roads,replaced=new Set()){
  return roads.filter(r=>r.p?.length>1&&!replaced.has(r)).map(r=>({p:r.p,w:r.w|| (isWalkway(r)?2.5:6),kind:rank(r),type:r.k,pavers:r.veveyPavers===true,style:r.veveyStreet}))
    .sort((a,b)=>a.kind-b.kind||a.w-b.w);
}
export function regionalSurface(THREE,G,roads,{replaced,areas=[],max=2048,urban=false,pavers=false}={}){
  const w=(G.nx-1)*G.step,h=(G.nz-1)*G.step,hr=Math.min(w,h)/Math.max(w,h);
  const c=document.createElement('canvas');c.width=w>=h?max:Math.max(512,2**Math.round(Math.log2(max*hr)));c.height=h>=w?max:Math.max(512,2**Math.round(Math.log2(max*hr)));
  const ctx=c.getContext('2d');ctx.scale(c.width/w,c.height/h);ctx.translate(-G.x0,-G.z0);ctx.lineJoin='round';ctx.lineCap='round';
  const polygon=(p,color)=>{if(p?.length<3)return;ctx.beginPath();ctx.moveTo(...p[0]);for(const q of p.slice(1))ctx.lineTo(...q);ctx.closePath();ctx.fillStyle=color;ctx.fill();};
  const stroke=(p,width,color)=>{ctx.beginPath();ctx.moveTo(...p[0]);for(const q of p.slice(1))ctx.lineTo(...q);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();};
  for(const area of areas)polygon(area.p,ROAD_TONES[area.kind]||ROAD_TONES.court);
  const plan=surfacePlan(roads,replaced);
  const vevey=plan.some(r=>r.style);
  const paint=(r)=>VEVEY_STREET[r.style];
  const kerbs=(r)=>{
    const p=paint(r);
    if(p&&p[1]){
      // Paint from broad to narrow, staying outside the exact asphalt width.
      const shoulder=r.w+p[3]*2;
      stroke(r.p,shoulder,p[1]);
      stroke(r.p,r.w+.95,p[2]);
      stroke(r.p,r.w+.42,p[1]);
    }else if(!p&&r.kind===3)stroke(r.p,r.w+(r.pavers?3.3:2.6),r.pavers?ROAD_TONES.pavers:ROAD_TONES.curb);
    else if(!p&&r.kind===2&&r.pavers)stroke(r.p,r.w+2.45,ROAD_TONES.pavers);
  };
  const foot=(r)=>{
    const p=paint(r);
    stroke(r.p,r.w,p?p[0]:r.kind?(r.pavers?ROAD_TONES.pavers:ROAD_TONES.walk):ROAD_TONES.unpaved);
  };
  const drive=(r)=>{
    const compact=urban&&r.w<=3.5?'#85827a':ROAD_TONES.service;
    // Adapt asphalt tone only; leave every original centreline and lane width intact.
    const tones={quay:'#626667',centre:'#646365',avenue:'#52575a',residential:'#5b5c5c',service:'#6c6b67',trail:'#8b7d68'};
    stroke(r.p,r.w,(vevey&&tones[r.style])||(r.kind===2?compact:urban?'#45494b':pavers?'#626565':ROAD_TONES.asphalt));
  };
  for(const r of plan) if(r.kind>=2)kerbs(r);
  for(const r of plan) if(r.kind<2)foot(r);
  for(const r of plan) if(r.kind>=2)drive(r);
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return {map,bounds:new THREE.Vector4(G.x0,G.z0,1/w,1/h),drawn:plan.length,urban,pavers,vevey,paintAreas(items){
    for(const x of items)polygon(x.p,ROAD_TONES[x.kind]||ROAD_TONES.court);map.needsUpdate=true;
  }};
}
export function applyRegionalSurface(material,surface){
  const prev=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.onBeforeCompile=sh=>{
    prev.call(material,sh);sh.uniforms.uDistrictMap={value:surface.map};sh.uniforms.uDistrictBounds={value:surface.bounds};sh.uniforms.uDistrictUrban={value:surface.urban?1:0};sh.uniforms.uDistrictPavers={value:surface.pavers?1:0};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vDistrictXZ;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvDistrictXZ=position.xz;');
    if(surface.arvel){sh.uniforms.uArvelAsphalt={value:surface.arvel.asphalt};sh.uniforms.uArvelPavers={value:surface.arvel.pavers};}
    const pass=surface.pavers?'#include <color_fragment>':'#include <map_fragment>';
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vDistrictXZ;
uniform sampler2D uDistrictMap;
uniform vec4 uDistrictBounds;
uniform float uDistrictUrban;
uniform float uDistrictPavers;
${surface.arvel?'uniform sampler2D uArvelAsphalt; uniform sampler2D uArvelPavers;':''}
${LEMAN_MATERIAL45}
float districtRandom(vec2 p){return fract(sin(dot(mod(p,113.),vec2(37.7,21.3)))*791.45);}
`).replace(pass,`${pass}
  // Three.js lighting also declares a local dxy. Scope the entire terrain
  // pass so its variables cannot collide with later lighting chunks.
  {
    vec2 districtUV=(vDistrictXZ-uDistrictBounds.xy)*uDistrictBounds.zw;
    vec4 dm=texture2D(uDistrictMap,vec2(districtUV.x,1.-districtUV.y));
    float da=clamp(dm.a,0.,1.);
    vec3 dc=dm.rgb;
    float df=1.-smoothstep(.08,.33,max(length(dFdx(vDistrictXZ)),length(dFdy(vDistrictXZ))));
    float dp=districtRandom(floor(vDistrictXZ*16.))-.5;
    dc*=1.+dp*.12*df;
    float slab=step(.24,dc.r)*step(.15,dc.b)*step(.01,dc.r-dc.b);
    vec2 dcell=vDistrictXZ/vec2(.87,.57);
    dcell.x+=mod(floor(dcell.y),2.)*.5;
    float dj=(1.-smoothstep(.016,.043,min(fract(dcell.x),fract(dcell.y))))*df;
    dc*=1.-slab*dj*.13;
    ${surface.vevey?`
    // Stone scale follows the street identity encoded in this same terrain map.
    float quayStone=1.-smoothstep(.042,.113,length(dm.rgb-vec3(.584,.546,.456)));
    float centreStone=1.-smoothstep(.040,.086,length(dm.rgb-vec3(.479,.418,.319)));
    float suburbStone=1.-smoothstep(.026,.074,length(dm.rgb-vec3(.392,.361,.314)));
    vec2 qtile=vDistrictXZ/vec2(1.15,.68);
    qtile.x+=.5*mod(floor(qtile.y),2.);
    vec2 qf=min(fract(qtile),1.-fract(qtile));
    float qjoint=1.-smoothstep(.017,.047,min(qf.x,qf.y));
    vec2 btile=vDistrictXZ/vec2(.46,.31);
    btile.x+=.5*mod(floor(btile.y),2.);
    vec2 bf=min(fract(btile),1.-fract(btile));
    float bjoint=1.-smoothstep(.037,.09,min(bf.x,bf.y));
    vec2 stile=vDistrictXZ/vec2(1.47,1.06);
    vec2 sf=min(fract(stile),1.-fract(stile));
    float sjoint=1.-smoothstep(.009,.027,min(sf.x,sf.y));
    dc*=1.+df*(quayStone*(.079*(districtRandom(floor(qtile))-.5)-.23*qjoint)+centreStone*(.15*(districtRandom(floor(btile))-.5)-.31*bjoint)-suburbStone*.22*sjoint);
    `:''}
    // Béton jointé et granulats mats d'enrobé, dans le même plan que le terrain.
    float neutral=(1.-smoothstep(.008,.035,abs(dc.r-dc.b)));
    float concrete=smoothstep(.21,.29,dc.r)*neutral*uDistrictUrban;
    float asp=(1.-smoothstep(.07,.15,dc.r))*neutral*uDistrictUrban;
    vec2 panel=fract(vDistrictXZ/vec2(2.7,2.1));
    float seam=(1.-smoothstep(.004,.019,min(panel.x,panel.y)))*df;
    dc*=1.-.17*concrete*seam;
    dc*=1.+asp*(.12*df*(districtRandom(floor(vDistrictXZ*25.))-.48)+.046*(districtRandom(floor(vDistrictXZ*.71))-.5));
    // Pavés courts en quinconce, joints plus sombres à hauteur de piéton.
    float paver=(1.-smoothstep(.035,.115,length(dm.rgb-vec3(.533,.479,.386))))*uDistrictPavers;
    vec2 tess=vDistrictXZ/vec2(.37,.24);
    tess.x+=mod(floor(tess.y),2.)*.50;
    vec2 stoneF=fract(tess);
    vec2 border=min(stoneF,1.-stoneF);
    float grout=(1.-smoothstep(.040,.095,min(border.x,border.y)))*df;
    float stoneTone=(districtRandom(floor(tess))-.5)*df;
    dc*=1.+paver*(.143*stoneTone-.295*grout);
    ${surface.arvel?`
    float arvelNear=1.-smoothstep(64.,114.,min(length(vDistrictXZ-vec2(522.,303.)),length(vDistrictXZ-vec2(491.,245.))));
    if(arvelNear>.001 && da>.01){
      float road=(1.-smoothstep(.022,.105,length(dm.rgb-vec3(.071,.080,.091))))*(1.-paver);
      float arvelGrit=texture2D(uArvelAsphalt,vDistrictXZ/vec2(2.8,2.8)).r-.5;
      float arvelStone=texture2D(uArvelPavers,vDistrictXZ/vec2(2.9,2.9)).r-.5;
      dc*=1.+arvelNear*(road*arvelGrit*.24+paver*arvelStone*.27);
    }`:''}
    diffuseColor.rgb=mix(l45Ground(diffuseColor.rgb,vDistrictXZ),l45Street(dc,vDistrictXZ),da);
  }
`);
  };
  material.customProgramCacheKey=()=>key+'-district-paint-45'+(surface.pavers?'-vevey':'')+(surface.arvel?'-arvel':'')+(surface.vevey?'-rues-vevey':'');
  return material;
}
export function districtHeight(a,b,c,d,u,v){
  return u+v<=1 ? a+(b-a)*u+(c-a)*v : d+(c-d)*(1-u)+(b-d)*(1-v);
}
