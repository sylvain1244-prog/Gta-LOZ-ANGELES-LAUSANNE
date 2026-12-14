import {LEMAN_MATERIAL45} from './leman-realism45.js';
// Flon: one projected street finish, with a separate real mesh for the elevated bridge.
import {regionalSurface} from './quarter-surfaces.js';
export const FLON42=[-344,-48,-47,217];
export const inFlon42=(x,z)=>x>=FLON42[0]&&x<=FLON42[1]&&z>=FLON42[2]&&z<=FLON42[3];
const mix=(a,b,t)=>a+(b-a)*t, clamp=x=>Math.max(0,Math.min(1,x)), ss=x=>{x=clamp(x);return x*x*(3-2*x);};
const c=x=>Number.isFinite(x);
function pathNear(x,z,path){
 let closest=null, dist=Infinity, length=0;
 for(let i=1;i<path.length;i++){
  const [a,b,y]=path[i-1],[d,e,y2]=path[i],dx=d-a,dz=e-b,len=Math.hypot(dx,dz);if(len<.01)continue;
  const t=clamp(((x-a)*dx+(z-b)*dz)/(len*len)),q=[a+dx*t,b+dz*t];
  const r=Math.hypot(x-q[0],z-q[1]);
  if(r<dist){dist=r;closest={x:q[0],z:q[1],dist,t,len,along:length+t*len,height:c(y)&&c(y2)?mix(y,y2,t):null};}
  length+=len;
 }
 return closest?{...closest,length}:null;
}
// Keep the municipal centreline. A single longitudinal profile takes out short height spikes.
export function flonRamp42(roads,height){
 const parts=roads.filter(r=>r.n==='Route Hélène-Monastier'&&r.p.length>1).map(r=>r.p);
 if(parts.length!==4)return [];
 const p=[...parts.flat()].filter((a,i,all)=>all.findIndex(b=>a[0]===b[0]&&a[1]===b[1])===i).sort((a,b)=>a[1]-b[1]);
 // The short northern bend is already walkable; keep it untouched.
 const sel=p.filter(a=>a[1]>-13&&a[1]<125);
 return sel.map((q,i)=>{
  let y=height(...q);
  if(i>0&&i<sel.length-1){
   const a=sel[i-1],b=sel[i+1],t=Math.hypot(q[0]-a[0],q[1]-a[1])/(Math.hypot(q[0]-a[0],q[1]-a[1])+Math.hypot(q[0]-b[0],q[1]-b[1]));
   y=mix(y,mix(height(...a),height(...b),t),.50);
  }
  return [...q,y];
 });
}
export function reshapeFlon42(W,terrainH){
 const raw=W.H.slice(),grid=W.grid,ring=W.ring,n=W.n;
 const ramp=flonRamp42(W.roads,terrainH);
 const ridge=W.roads.filter(r=>r.n==='Rue du Grand-Pont').flatMap(r=>r.p.slice(1).map((b,i)=>[r.p[i],b]));
 let lowered=0,graded=0;
 for(let j=Math.max(0,Math.ceil((54+ring)/grid)); j<n && j*grid-ring<=129;j++){
   const z=j*grid-ring;
   for(let i=Math.max(0,Math.ceil((-185+ring)/grid)); i<n && i*grid-ring<=-100;i++){
    const x=i*grid-ring,y=raw[j*n+i];
    let nearest=null;
    for(const p of ridge){const q=pathNear(x,z,p);if(q&&(!nearest||q.dist<nearest.dist))nearest=q;}
    if(!nearest||nearest.dist>9||nearest.z<65||nearest.z>124)continue;
    const target=34.5-3.55*ss((nearest.z-74)/49);
    const amount=ss((9-nearest.dist)/3)*ss((nearest.z-65)/11)*ss((124-nearest.z)/7);
    if(y>target+.8&&amount>.005){W.H[j*n+i]=mix(y,target,amount);lowered++;}
   }
 }
 if(ramp.length>1)for(let j=Math.max(0,Math.ceil((-19+ring)/grid));j<n&&j*grid-ring<=131;j++){
   const z=j*grid-ring;
   for(let i=Math.max(0,Math.ceil((-242+ring)/grid));i<n&&i*grid-ring<=-115;i++){
    const x=i*grid-ring,q=pathNear(x,z,ramp);
    if(!q||q.dist>6||q.along<.1||q.along>q.length-.1)continue;
    const y=W.H[j*n+i],amt=ss((6-q.dist)/3.6)*ss(q.along/7)*ss((q.length-q.along)/6);
    // This cut and fill is only the path and its shoulder, never a new object over the path.
    W.H[j*n+i]=mix(y,q.height,amt);graded++;
   }
 }
 return {ramp,lowered,graded};
}
function clone(mat,tag){
 const m=mat.clone();m.onBeforeCompile=mat.onBeforeCompile;m.customProgramCacheKey=()=>mat.customProgramCacheKey()+tag;return m;
}
export function flonTerrainSurface42(T,W,stairs){
 const [a,b,c,d]=FLON42, p=[[a,c],[b,c],[b,d],[a,d]];
 const zone=r=>r.p.some(([x,z])=>x>=a-25&&x<=b+25&&z>=c-25&&z<=d+25);
 const roads=W.roads.filter(r=>!r.bridge&&r.n!=='Rue du Grand-Pont'&&r.n!=='Pont Charles-Bessières'&&!stairs?.replaced.has(r)&&zone(r))
   .map(r=>({...r,w:r.n==='Voie du Chariot'?Math.max(7,r.w):r.w,k:/^Route Hélène-Monastier$/.test(r.n)?'footway':!r.car?'footway':r.w<5.5?'service':'primary',veveyPavers:!r.car}));
 const tex=regionalSurface(T,{x0:a,z0:c,nx:b-a+1,nz:d-c+1,step:1},roads,{areas:[{kind:'court',p}],max:1024,urban:false,pavers:true});
 // Mask street paint under the surveyed footprints. No building positions or heights are changed.
 tex.paintAreas(W.foot.filter(f=>f.p?.some(([x,z])=>inFlon42(x,z))).map(f=>({kind:'walk',p:f.p})));
 return tex;
}
export function flonTerrainMaterial42(mat,tex){
 const m=clone(mat,'flonbase42'),prev=m.onBeforeCompile;
 m.onBeforeCompile=sh=>{
  prev.call(m,sh);
  sh.uniforms.lzFlonSheet={value:tex.map};
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 lzFlonXZ;varying float lzFlonY;').replace('#include <begin_vertex>','#include <begin_vertex>\nlzFlonXZ=position.xz;lzFlonY=position.y;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 lzFlonXZ;varying float lzFlonY;uniform sampler2D lzFlonSheet;\n'+LEMAN_MATERIAL45)
    .replace('#include <color_fragment>',`#include <color_fragment>
    {
      vec2 f42=(lzFlonXZ-vec2(-344.,-47.))/vec2(296.,264.);
      vec3 p42=vec3(lzFlonXZ.x,lzFlonY,lzFlonXZ.y); float up42=abs(normalize(cross(dFdx(p42),dFdy(p42))).y); // v67 : talus raides = molasse, plus de « dunes » dallées
      if (up42>.8&&f42.x>=0.&&f42.x<=1.&&f42.y>=0.&&f42.y<=1.) {
        vec3 fc=texture2D(lzFlonSheet,vec2(f42.x,1.-f42.y)).rgb;
        float fd=1.-smoothstep(.06,.42,max(length(dFdx(lzFlonXZ)),length(dFdy(lzFlonXZ))));
        vec2 fs=lzFlonXZ/vec2(.87,.57);
        fs.x+=.5*mod(floor(fs.y),2.);
        vec2 ff=min(fract(fs),1.-fract(fs));
        float seam=(1.-smoothstep(.018,.048,min(ff.x,ff.y)))*fd;
        float stone=smoothstep(.13,.25,fc.r);
        diffuseColor.rgb=l45Street(fc,lzFlonXZ)*(1.-seam*.14*stone);
      } else { diffuseColor.rgb=l45Ground(diffuseColor.rgb,lzFlonXZ); }
    }`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    if (lzFlonXZ.x>=-344.&&lzFlonXZ.x<=-48.&&lzFlonXZ.y>=-47.&&lzFlonXZ.y<=217.) normal=nonPerturbedNormal;`);
 };
 return m;
}
export function clipFlonRoad42(mat){
 const m=clone(mat,'flonclip42'),prev=m.onBeforeCompile;
 m.onBeforeCompile=sh=>{
  prev.call(m,sh);
  sh.fragmentShader=sh.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    if (vWP.x>=-344.&&vWP.x<=-48.&&vWP.z>=-47.&&vWP.z<=217.) discard;`);
 };
 return m;
}
