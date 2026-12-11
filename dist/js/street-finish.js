import {tidyStairRoads} from './road-audit.js';
// Local finishing pass: render and foot support share exactly the same stair treads.
import {THREE, Q, renderer} from './core.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const stairRoad=r=>!r.car&&!r.bridge&&/^Escaliers?\b/i.test(r.n||'');
const texLoader=new THREE.TextureLoader();
export const finishTexture=(file,srgb=true,repeat=1)=>{
 const tex=texLoader.load('assets/tex/'+file+'.png');
 if(srgb) tex.colorSpace=THREE.SRGBColorSpace;
 tex.anisotropy=Math.min(8,Q().aniso,renderer.capabilities.getMaxAnisotropy());
 if(repeat!==1){tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(repeat,repeat);}
 return tex;
};
export function yOnTri(a,b,c,x,z){
 const dx=b[0]-a[0], dz=b[2]-a[2], ex=c[0]-a[0], ez=c[2]-a[2], ax=x-a[0], az=z-a[2];
 const det=dx*ez-dz*ex;if(Math.abs(det)<1e-7)return null;
 const u=(ax*ez-az*ex)/det, v=(dx*az-dz*ax)/det;
 return u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6?a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]):null;
}
const buckets=()=>({pos:[],uv:[]});
function quad(b,a,c,d,e,u0,v0,u1,v1){
 b.pos.push(...a,...c,...d,...c,...e,...d);
 b.uv.push(u0,v0,u1,v0,u0,v1,u1,v0,u1,v1,u0,v1);
}
export function finishMesh(b,material,name){
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));
 g.computeVertexNormals();
 const m=new THREE.Mesh(g,material);m.name=name;m.receiveShadow=true;return m;
}
export function buildStairFinishes(roads,terrainH,scene){
 const cells=new Map(), flights=[], geom=[buckets(),buckets()], S=3, ticks=[];
 const replaced=new Set();
 const key=(x,z)=>Math.floor(x/S)+','+Math.floor(z/S);
 const push=s=>{
  const x=s.p.map(p=>p[0]),z=s.p.map(p=>p[2]);
  for(let j=Math.floor(Math.min(...z)/S);j<=Math.floor(Math.max(...z)/S);j++)
   for(let i=Math.floor(Math.min(...x)/S);i<=Math.floor(Math.max(...x)/S);i++){
    const k=i+','+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s);
   }
 };
 const eligible=roads.filter(stairRoad),unique=tidyStairRoads(eligible);
 for(const r of unique){
  const ps=r.p.filter((p,i)=>!i||Math.hypot(p[0]-r.p[i-1][0],p[1]-r.p[i-1][1])>.01);
  if(ps.length<2)continue;
  const f={name:r.n||'Escalier sans nom',kind:r.n==='Escaliers du Marché'?'bois':'pierre',steps:[],source:r.k};
  const dst=buckets(),hw=Math.min(r.w/2,.97);
  const ends=ps.map(([x,z],i)=>{
   const [ax,az]=ps[Math.max(0,i-1)],[bx,bz]=ps[Math.min(ps.length-1,i+1)];
   const L=Math.hypot(bx-ax,bz-az)||1;
   return {x,z,nx:-(bz-az)/L,nz:(bx-ax)/L};
  });
  const total=ends.slice(1).reduce((d,p,i)=>d+Math.hypot(p.x-ends[i].x,p.z-ends[i].z),0);
  let offset=0,prev=null;
  for(let j=1;j<ends.length;j++){
   const a=ends[j-1],b=ends[j],L=Math.hypot(b.x-a.x,b.z-a.z);
   const h0=terrainH(a.x,a.z),h1=terrainH(b.x,b.z);
   const steep=Math.abs(h1-h0)/L>.085;
   const n=Math.max(1,Math.ceil(L/(steep?clamp(.17*L/Math.max(.01,Math.abs(h1-h0)),.20,.47):.80)));
   const xy=t=>{
    const nx=a.nx+(b.nx-a.nx)*t,nz=a.nz+(b.nz-a.nz)*t,norm=Math.hypot(nx,nz)||1;
    const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
    return [[x-hw*nx/norm,z-hw*nz/norm],[x+hw*nx/norm,z+hw*nz/norm],[x,z]];
   };
   for(let k=0;k<n;k++){
    const t0=k/n,t1=(k+1)/n,lo=xy(t0),hi=xy(t1),mid=xy((t0+t1)/2);
    const floor=Math.max(...[...lo,...hi,...mid].map(p=>terrainH(...p)))+.16;
    const taper=(pt,d)=>{
      // Au raccord, rejoindre le niveau de l’allée au lieu de surélever la dernière marche.
      const k=clamp(Math.min(d,total-d)/(f.kind==='bois'?2.0:1.45),0,1);
      return (terrainH(...pt[2])+.025)*(1-k)+floor*k;
    };
    const y0=taper(lo,offset+t0*L),y1=taper(hi,offset+t1*L);
    const corners=[...lo.slice(0,2),...hi.slice(0,2)].map(([x,z],i)=>[x,i<2?y0:y1,z]);
    const [A,B,C,D]=corners;sameQuad(dst,A,B,C,D,hw,offset+t0*L,offset+t1*L);
    const bottom=(p)=>[p[0],Math.min(floor-.18,terrainH(p[0],p[2])-.32),p[2]];
    // boards/slabs wrap over the edge; contiguous treads get a closed riser.
    quad(dst,bottom(A),bottom(C),A,C,0,0,(t1-t0)*L,.66);
    quad(dst,bottom(D),bottom(B),D,B,0,0,(t1-t0)*L,.66);
    if(prev){const low=Math.min(prev.y,y0),high=Math.max(prev.y,y0);
      if(high-low>.002)quad(dst,[A[0],low,A[2]],[B[0],low,B[2]],[A[0],high,A[2]],[B[0],high,B[2]],0,0,2*hw,high-low);
    } else quad(dst,bottom(A),bottom(B),A,B,0,0,2*hw,.62);
    if(k===n-1&&j===ends.length-1)quad(dst,bottom(D),bottom(C),D,C,0,0,2*hw,.62);
    const s={p:corners,y:(y0+y1)*.5,ref:floor,x:mid[2][0],z:mid[2][1],steep};prev={y:y1};f.steps.push(s);
   }
   offset+=L;
  }
  if(f.steps.length && f.steps.every((p,i)=> !i || Math.abs(p.ref-f.steps[i-1].ref)<.54)){
    flights.push(f);ticks.push(f.steps.length);f.steps.forEach(push);replaced.add(r);
    const target=geom[f.kind==='bois'?0:1];for(const v of dst.pos)target.pos.push(v);for(const v of dst.uv)target.uv.push(v);
  }
 }
 geom.forEach((b,i)=>{
  if(!b.pos.length)return;
  const map=finishTexture(i?'stair_stone':'stair_wood',true,i?.82:1.13);
  const m=finishMesh(b,new THREE.MeshStandardMaterial({map,roughness:.91,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),i?'Marches en pierre · PNG':'Marches en bois · PNG');m.renderOrder=3.2;scene.add(m);
 });
 const at=(x,z)=>{
  let h=null;
  for(const s of cells.get(key(x,z))||[]){
   const [a,b,c,d]=s.p;
   const y=yOnTri(a,b,c,x,z)??yOnTri(b,d,c,x,z);if(y!==null)h=h===null?y:Math.max(h,y);
  }
  return h;
 };
 const skipped=eligible.filter(r=>!unique.includes(r));
 for(const r of skipped)if(unique.some(u=>replaced.has(u)&&tidyStairRoads([u,r]).length===1))replaced.add(r);
 return {flights,at,replaced,steps:ticks.reduce((a,b)=>a+b,0)};
}
function sameQuad(b,a,c,d,e,hw,l0,l1){quad(b,a,c,d,e,0,l0,2*hw,l1);}
export function buildCrossingPaint(bands,scene){
 const b=buckets();
 for(const {x,z,tx,tz,offset,r,surface} of bands){
  const nx=-tz,nz=tx,L=3.6,M=18;
  const p=(along,lat)=>{
   const xx=x+tx*along+nx*(offset+lat),zz=z+tz*along+nz*(offset+lat);
   const y=surface(xx,zz);
   return y==null?null:[xx,y+.017,zz];
  };
  for(let j=0;j<M;j++){
   for(let i=0;i<2;i++){const v=j/M,w=(j+1)/M,u=i/2,t=(i+1)/2;
    const A=p(L*(v-.5),.48*(u-.5)), B=p(L*(v-.5),.48*(t-.5)), C=p(L*(w-.5),.48*(u-.5)), D=p(L*(w-.5),.48*(t-.5));
    if(A&&B&&C&&D)quad(b,A,B,C,D,u,v,t,w);
   }
  }
 }
 if(!b.pos.length)return null;
 const map=finishTexture('crossing_worn',true);
 const material=new THREE.MeshStandardMaterial({map,alphaTest:.42,roughness:.86,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-5});
 const m=finishMesh(b,material,'Passages jaunes · peinture PNG');m.renderOrder=4.3;scene.add(m);return m;
}
