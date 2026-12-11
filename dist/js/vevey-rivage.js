// Game-scale reconstructions. The screenshots were registered against the regional minimap;
// National cross-checked with Rue du Torrent 9; outdoor stage after the Jardin du Rivage.
import {addInteriorDef,addInterior,INT,IH} from './interiors.js';
import {buildVeveyStage} from './vevey-stage.js';
import {addVeveyPlayground,VEVEY_MODULES} from './vevey-playground.js';
const SEEDS={stage:{x:-285,z:385,yaw:.08},play:{x:-218,z:423,yaw:-.45},petanque:{x:-241,z:421,yaw:-.45},basket:{x:-249,z:398,yaw:-.45}};
const NAME={stage:'Théâtre de Verdure · Jardin du Rivage',play:'Place de jeux du Rivage',petanque:'Pétanque du Rivage',basket:'Terrain rouge · basket'};
const idFor=k=>'vevey_rivage_'+k;
const inPoly=(p,x,z)=>p.reduce((inside,[a,b],i)=>{const[c,d]=p[(i+1)%p.length];return ((z<b)!==(z<d)&&x<a+(c-a)*(z-b)/(d-b))?!inside:inside;},false);
const dist=(a,b,x,z)=>{const d=b[0]-a[0],e=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*d+(z-a[1])*e)/(d*d+e*e||1)));return Math.hypot(x-a[0]-d*t,z-a[1]-e*t);};
const bb=p=>[Math.min(...p.map(a=>a[0])),Math.max(...p.map(a=>a[0])),Math.min(...p.map(a=>a[1])),Math.max(...p.map(a=>a[1]))];
const nearSolids=(sc,x,z,r=.2)=>{
 for(const [u,v] of [[0,0],[r,0],[0,r],[-r,0],[0,-r]])if(sc.solids.some(s=>s.poly?x+u>=s.bb[0]&&x+u<=s.bb[1]&&z+v>=s.bb[2]&&z+v<=s.bb[3]&&inPoly(s.poly,x+u,z+v):s.r?Math.hypot(x+u-s.x,z+v-s.z)<s.r:Math.abs(x+u-s.x)<s.hw&&Math.abs(z+v-s.z)<s.hd))return true;
 return false;
};
const ground=(sc,x,z)=>{const y=sc.floor(x,z);return (sc.hAt(x,z)??0)>.33&&Number.isFinite(y)?y:null;};
function selectNational(sc){
 const address=[-184,290], view=[-203,335];
 const clear=(x,z)=>ground(sc,x,z)!==null&&!nearSolids(sc,x,z,.32);
 const candidates=[];
 for(const s of sc.solids){
  if(!s.poly||!s.poly.some(p=>Math.hypot(p[0]-address[0],p[1]-address[1])<45))continue;
  for(let i=0;i<s.poly.length;i++){
   const [a,b]=[s.poly[i],s.poly[(i+1)%s.poly.length]],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<4.3)continue;
   let nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;
   const side=at=>[a[0]+(b[0]-a[0])*at,a[1]+(b[1]-a[1])*at];
   const [m,n]=side(.5);if(inPoly(s.poly,m+nx*.7,n+nz*.7)){nx=-nx;nz=-nz;}
   for(const t of [.5,.26,.74]){
    const [wx,wz]=side(t),x=wx+1.1*nx,z=wz+1.1*nz;
    const d=Math.hypot(wx-address[0],wz-address[1]);if(d>40||INT.list.some(R=>Math.hypot(x-R.x,z-R.z)<5&&R.zone==='vevey'))continue;
    const exposed=(view[0]-x)*nx+(view[1]-z)*nz;
    const visible=[.18,.35,.55,.75,.95].every(k=>clear(x+(view[0]-x)*k,z+(view[1]-z)*k));
    if(![0,.9,1.75,2.3].every(k=>clear(x+nx*k,z+nz*k)))continue;
    candidates.push({x,z,wx,wz,nx,nz,y:sc.floor(x,z),score:d+(exposed<0?26:0)+(visible?0:20)});
   }
  }
 }
 return candidates.sort((a,b)=>a.score-b.score)[0];
}
function national(T,sc,A,label){
 const d=selectNational(sc);if(!d)return null;
 const name='Le National · Vevey';
 addInteriorDef({id:'vevey_national',name,zone:'vevey',recall:true,hw:5.5,hd:5.7,H:3.4,wall:0x5c574c,floor:0x645044,ceil:0xe5d6c0,
  build(R){
   IH.box(R,3.9,1.04,.9,0x6d4133,.1,0,-3.3,{},true);
   IH.box(R,4.1,.1,1,0xb7986e,.1,1.03,-3.3);
   IH.box(R,.83,1.65,.18,0x3e4d49,0,.69,-5.50);
   for(const [x,z] of [[-3,-.75],[2.7,.6],[-2.9,2.55]]){
    IH.table(R,x,z);IH.plant(R,x+(x<0?-1:1),z, .58);
   }
   IH.npc(R,IH.LK({outfit:2,body:1,hair:3,skin:2}),.4,-4.28,0,'idle');
   for(const x of [-2.5,0,2.5])IH.lamp(R,x,-.4,3.4,0xffd496);
   R.acts=[{at:[.2,-2],txt:'Parler au comptoir',run:()=>A.say([{who:'Le National · version du jeu',txt:'Deux pas et tu es au Jardin du Rivage. La scène et les terrains sont indiqués sur ta carte.'}])}];
  }
 });
 const R=addInterior('vevey_national',d);
 if(!R)return null;
 const yaw=Math.atan2(d.nx,d.nz),G=new T.Group();G.position.set(d.wx,d.y,d.wz);G.rotation.y=yaw;
 const make=(w,h,zdepth,c,x,y,z,em=0)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,zdepth),new T.MeshStandardMaterial({color:c,roughness:.78,emissive:em,emissiveIntensity:em?.33:0}));o.position.set(x,y,z);G.add(o);};
 for(const sign of [-1,1]){make(1.46,1.48,.105,0x8c806d,sign*1.69,1.52,.055);make(1.22,1.23,.115,0x61584d,sign*1.69,1.53,.071,0xd1a274);make(.04,1.28,.11,0xd3c5a9,sign*1.69,1.53,.122);}
 make(5.05,.22,.73,0x6b302d,0,2.65,.39);
 make(4.85,.17,.05,0xe3c2a2,0,2.52,.75);
 const sign=label('LE NATIONAL','#fff1d5','#552822',3.7),tex=sign.material.map;sign.material.dispose();
 const plate=new T.Mesh(new T.PlaneGeometry(3.7,.66),new T.MeshBasicMaterial({map:tex,transparent:true}));plate.position.set(0,3.07,.19);G.add(plate);
 R.out.add(G);sc.g.add(R.out);sc.map?.icons.push({id:R.id,x:R.x,z:R.z,t:'☕',col:'#803f30',name,big:true});
 return R;
}
export function installVeveyRivage(T,sc,A,label){
 if(sc?.id!=='vevey'||sc.rivage||!sc.g)return null;
 const roads=(sc.roadsD||[]).flatMap(r=>r.p.slice(1).map((b,i)=>[r.p[i],b,Math.max(1,(r.w||3)*.5)+.38]));
 const routeClear=(x,z)=>!roads.some(([a,b,w])=>Math.abs(x-a[0])<180&&Math.abs(z-a[1])<180&&dist(a,b,x,z)<w);
 const check=(x,z)=>ground(sc,x,z)!==null&&routeClear(x,z)&&!nearSolids(sc,x,z,.25);
 const placements={};
 for(const k of Object.keys(SEEDS)){
  const seed=SEEDS[k],dims=VEVEY_MODULES[k];
  const h=k==='stage'?4.7:(dims.w??dims.width??10)/2+.13,d=k==='stage'?3.3:(dims.d??dims.depth??8)/2+.13;
  for(const [dx,dz] of [[0,0],[-2,0],[0,-2],[0,2],[2,0],[-4,0],[-3,-3],[3,-3],[0,4],[-5,4],[5,0],[0,-6]]){
   const x=seed.x+dx,z=seed.z+dz,y=ground(sc,x,z),s=Math.sin(seed.yaw),c=Math.cos(seed.yaw);
   if(y===null)continue;
   let free=true,lo=Infinity,hi=-Infinity;
   const nx=Math.ceil(h*2),nz=Math.ceil(d*2);
   for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const u=h*(2*i/nx-1),v=d*(2*j/nz-1);
    const a=x+c*u+s*v,b=z-s*u+c*v,fy=ground(sc,a,b);
    if(!check(a,b))free=false;else{lo=Math.min(lo,fy);hi=Math.max(hi,fy);}
   }
   if(free&&hi-lo<=(k==='stage'?.46:dims.rise)){placements[k]={x,z,y,yaw:seed.yaw};break;}
  }
 }
 const f=placements.stage;
 const stage=f&&buildVeveyStage(T,{...f,heading:f.yaw});
 if(stage){
  sc.g.add(stage.group);
  for(const b of stage.collisions){b.bb=bb(b.poly);sc.solids.push(b);}
  const old=sc.extraFloor;
  sc.extraFloor=(x,z)=>stage.floorAt(x,z)??old?.(x,z)??null;
 }
 const {stage:_,...anchors}=placements;
 const sports=addVeveyPlayground(T,sc,{anchors,floor:sc.floor,clear:check,label});
 const bar=national(T,sc,A,label);
 for(const k of Object.keys(SEEDS)){
  const q=k==='stage'?(stage&&{entry:stage.entrance}):sports?.modules?.[k];
  if(!q)continue;
  const [x,z]=q.entry;
  sc.map?.icons.push({id:idFor(k),x,z,t:{stage:'♫',play:'🌳',petanque:'●',basket:'🏀'}[k],col:{stage:'#765685',play:'#3b7754',petanque:'#8b663e',basket:'#ab4036'}[k],name:NAME[k],big:true});
 }
 const reserve=Object.keys(placements).map(k=>[placements[k].x,placements[k].z,k==='stage'?9:10.5]);
 sc.rivage={stage,sports,bar,placements,reserve};
 return sc.rivage;
}
