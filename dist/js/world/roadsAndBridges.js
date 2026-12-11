// X/Z are surveyed game coordinates; distances and elevations are in metres.
export const ROAD_LIFT=.08;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const blend=(x)=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const CELL=12;
const key=(x,z)=>Math.floor(x/CELL)+','+Math.floor(z/CELL);
const vector=(a,b)=>[b[0]-a[0],b[1]-a[1]];
const mix=(a,b,t)=>a+(b-a)*t;
const hypot=Math.hypot;
export function bridgeProfile(A,B,hA,hB,ground,lead=10){
 const [dx,dz]=vector(A,B),length=hypot(dx,dz),ux=dx/length,uz=dz/length;
 const t=(x,z)=>(x-A[0])*ux+(z-A[1])*uz;
 const y=(x,z)=>{
  const s=t(x,z);
  if(s>=0&&s<=length)return mix(hA,hB,s/length);
  if(s< -lead||s>length+lead)return null;
  const groundY=ground(x,z),straight=mix(hA,hB,s/length);
  return mix(straight,groundY,blend((s<0?-s:s-length)/lead));
 };
 return {y,t,length,ux,uz,lead};
}
function subdivide(points,step){
 let d=0;
 const out=[];
 for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],len=hypot(...vector(a,b)),n=Math.max(1,Math.ceil(len/step));
   if(len<.10)continue;
   for(let j=0;j<n;j++)out.push([mix(a[0],b[0],j/n),mix(a[1],b[1],j/n),d+len*j/n]);
   d+=len;
 }
 out.push([...points.at(-1),d]);return out;
}
export function makeRoadSystem({terrain,roads,joinAt,exclude=()=>false,fixed=new Set(),step=2}){
 const cells=new Map(),byRoad=new Map(),all=[];
 for(const road of roads){
  if(!road.car||road.bridge||road.k===8||fixed.has(road.n)||road.p?.length<2||road.w<3||
      road.p.some(([x,z])=>exclude(x,z)))continue;
  const P=subdivide(road.p,step);
  if(P.length<2)continue;
  const raw=P.map(([x,z])=>terrain(x,z));
  const H=P.map(([x,z,s],i)=>{
    const join=joinAt?.(x,z);
    if(join!=null)return join+ROAD_LIFT;
    // Local weighted linear fit removes bumps but does not force the hill flat.
    let a=0,b=0,c=0,y=0,xy=0;
    for(let j=Math.max(0,i-5);j<=Math.min(P.length-1,i+5);j++){
     const t=P[j][2]-s,w=1/(1+t*t*.11);
     a+=w;b+=w*t;c+=w*t*t;y+=w*raw[j];xy+=w*t*raw[j];
    }
    const fit=a*c-b*b>.001?(y*c-xy*b)/(a*c-b*b):raw[i];
    return clamp(fit,raw[i]-.86,raw[i]+.86)+ROAD_LIFT;
  });
  const hw=road.w*.5,sections=[];
  for(let i=0;i<P.length;i++){
   const [x,z,d]=P[i],A=P[Math.max(i-1,0)],B=P[Math.min(i+1,P.length-1)];
   const dx=B[0]-A[0],dz=B[1]-A[1],l=hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
   sections.push({x,z,d,y:H[i],nx,nz,L:[x-nx*hw,H[i],z-nz*hw],R:[x+nx*hw,H[i],z+nz*hw]});
  }
  const base={road,sections,hw};byRoad.set(road,base);all.push(base);
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i],r=hw+6.1;
    const item={a,b,hw,base};
    for(let z=Math.floor((Math.min(a.z,b.z)-r)/CELL);z<=Math.floor((Math.max(a.z,b.z)+r)/CELL);z++)
    for(let x=Math.floor((Math.min(a.x,b.x)-r)/CELL);x<=Math.floor((Math.max(a.x,b.x)+r)/CELL);x++){
      const k=x+','+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(item);
    }
  }
 }
 const tri=(A,B,C,x,z)=>{
  const u=B[0]-A[0],v=B[2]-A[2],a=C[0]-A[0],b=C[2]-A[2],d=u*b-v*a;
  if(Math.abs(d)<1e-6)return null;
  const p=((x-A[0])*b-(z-A[2])*a)/d,q=(u*(z-A[2])-v*(x-A[0]))/d;
  return p>=-1e-5&&q>=-1e-5&&p+q<=1+1e-5?A[1]+p*(B[1]-A[1])+q*(C[1]-A[1]):null;
 };
 function getRoadHeightAt(x,z,yHint){
   let best=null,delta=Infinity;
   for(const {a,b} of cells.get(key(x,z))||[]){
    const y=tri(a.L,a.R,b.L,x,z)??tri(a.R,b.R,b.L,x,z);
    if(y==null)continue;
    const d=Number.isFinite(yHint)?Math.abs(y-yHint):0;
    if(d<delta-.012||(Math.abs(d-delta)<.012&&y>(best??-Infinity))){delta=d;best=y;}
   }
   return best;
 }
 function getTerrainHeightAt(x,z){return terrain(x,z);}
 function cutTerrain(G,untouched=()=>false){
  let cut=0;
  const {nx,nz,step,x0,z0,h}=G;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const x=x0+i*step,z=z0+j*step,c=cells.get(key(x,z));if(!c||untouched(x,z))continue;
   const k=j*nx+i,old=h[k];let best=null,bd=Infinity;
   for(const {a,b,hw} of c){
     const u=b.x-a.x,v=b.z-a.z,t=clamp(((x-a.x)*u+(z-a.z)*v)/(u*u+v*v||1),0,1);
     const d=hypot(x-a.x-u*t,z-a.z-v*t),edge=d-hw;
     if(edge>6||edge>=bd)continue;
     bd=edge;best=mix(a.y,b.y,t)-.12;
   }
   if(best!=null&&old>best){
    const alt=Math.max(best,old-2.1);
    h[k]=mix(old,alt,bd<=1.5?1:blend((6-bd)/4.5));cut++;
   }
  }
  return cut;
 }
 return {all,byRoad,getRoadHeightAt,getTerrainHeightAt,cutTerrain};
}
