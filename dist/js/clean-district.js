import {planPocketUrbanism} from './pocket-urbanism.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const part=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const isCar=r=>r.car===true||(r.car!==false&&!/foot|path|pedestrian|steps|cycle/.test(r.k||''));
function dist(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
}
export function roadClearance(roads,{foot=false,onlySteps=false}={}){
 const C=24,m=new Map(),k=(a,b)=>a+','+b;
 for(const r of roads||[]){
  const stair=/^Escaliers?\b|^steps$/i.test(r.n||r.k||'');
  if(onlySteps?!stair:(!foot&&!isCar(r)))continue;
  const half=(r.w||3)*.5;
  for(let i=1;i<(r.p||[]).length;i++){
   const a=r.p[i-1],b=r.p[i],p=half+8;
   for(let z=Math.floor((Math.min(a[1],b[1])-p)/C);z<=Math.floor((Math.max(a[1],b[1])+p)/C);z++)
    for(let x=Math.floor((Math.min(a[0],b[0])-p)/C);x<=Math.floor((Math.max(a[0],b[0])+p)/C);x++){
     const q=k(x,z);if(!m.has(q))m.set(q,[]);m.get(q).push([a,b,half]);
    }
  }
 }
 return (x,z,radius=0)=>!(m.get(k(Math.floor(x/C),Math.floor(z/C)))||[]).some(([a,b,h])=>dist(x,z,a,b)<h+radius);
}
export function fountainSpot(x,z,r,{floor,free,offRoad,max=29}){
 for(let d=0;d<=max;d+=1.75)for(let a=0;a<Math.PI*2;a+=(d?Math.PI/9:10)){
  const X=x+d*Math.cos(a),Z=z+d*Math.sin(a);
  if(!offRoad(X,Z,r+1.0))continue;
  const y=floor(X,Z);
  if(!Number.isFinite(y)||!free(X,Z))continue;
  if(Array.from({length:10},(_,i)=>i*Math.PI/5).every(t=>{
    const x1=X+Math.cos(t)*r,z1=Z+Math.sin(t)*r,h=floor(x1,z1);
    return Number.isFinite(h)&&Math.abs(h-y)<.80&&free(x1,z1);
  }))return [X,Z];
 }
 return null;
}
// Rather than paving over humps, regrade the same heightfield beneath the green pockets.
export function levelPocketGround(grid,roads,{floor,clear,anchors,blocked=[],bounds,id,main=false}){
 const area=planPocketUrbanism(id,{roads,floor,clear,anchors,blocked,bounds,focus:anchors}).filter(p=>
   anchors.some(a=>Math.hypot(a[0]-p.x,a[1]-p.z)<58)).slice(0,main?4:2);
 const off=roadClearance(roads,{foot:true}),out=[];
 const {nx,nz,step,h,x0,z0}=grid;
 for(const p of area){
   const {x,z,y}=p;
   const a=clamp((floor(x+3,z)-floor(x-3,z))/6,-.060,.060),b=clamp((floor(x,z+3)-floor(x,z-3))/6,-.060,.060);
   let touched=0;
   for(let j=Math.max(1,Math.floor((z-8-z0)/step));j<Math.min(nz-1,Math.ceil((z+8-z0)/step));j++)
    for(let i=Math.max(1,Math.floor((x-8-x0)/step));i<Math.min(nx-1,Math.ceil((x+8-x0)/step));i++){
     const X=x0+i*step,Z=z0+j*step,d=Math.hypot(X-x,Z-z),k=j*nx+i;
     if(d>=7.6||!off(X,Z,.48)||!clear(X,Z,.37))continue;
     const v=clamp(y+a*(X-x)+b*(Z-z)-h[k],-.92,.92)*part((7.6-d)/3.6);
     if(Math.abs(v)>.015){h[k]+=v;touched++;}
    }
   if(touched)out.push({...p,detail:true,touched});
 }
 return out;
}
export const COURT_ANCHORS={lausanne:[[-204,139],[-102,173],[200,62],[252,35]],cff:[[-153,437],[-135,453],[-116,429]]};
