import {outdoorTerraces} from './mobiverse-outdoors.js';
// Furnish existing public spaces; do not move roads, doors or save landmarks.
const themes=[
 {id:'national',name:'Terrasse du National',near:[-195,311],cloth:0xa96053,metal:0x43423d,wood:0x99775d,planter:0xb26e51,style:'cafe'},
 {id:'marche',name:'Terrasse du Marché',near:[-105,344],cloth:0xc6aa6f,metal:0x415349,wood:0xb18b65,planter:0x887358,style:'cafe'},
 {id:'lac',name:'Petite terrasse du Lac',near:[128,436],cloth:0x648b83,metal:0x34494e,wood:0xa98f72,planter:0x82918b,style:'cafe'},
 {id:'rivage',name:'Salon du Jardin du Rivage',near:[-294,380],cloth:0x7e8f60,metal:0x3a4740,wood:0xa48863,planter:0x9d8e76,style:'garden'},
 {id:'perdonnet',name:'Chaises du quai Perdonnet',near:[324,545],cloth:0x618aa2,metal:0x354b5d,wood:0xafa087,planter:0xb1aba0,style:'quai'},
];
// Distinct local furnishing palettes. Anchors indicate sectors, never force a blocked terrace.
const profiles={
 lausanne:[
  ['flon','Pause du Flon',[-173,92],0x42687a,0x323941,0x826b58,0x686f73,'cafe'],
  ['riponne','Bancs de la Riponne',[-43,-216],0xae8164,0x4f4840,0xaf9478,0x988c7c,'garden'],
  ['cite','Halte de la Cité',[172,-61],0x987454,0x48463e,0xa58862,0xa89d82,'garden'],
  ['belair','Terrasse de Bel-Air',[-105,149],0x8a534d,0x3f4746,0xad8c70,0x9b8579,'cafe'],
  ['stf','Terrasse Saint-François',[62,235],0x728776,0x404945,0x9b846c,0xa28976,'cafe'],
 ],
 cff:[
  ['quais','Salon du parvis CFF',[-215,495],0x737c79,0x475057,0xa49484,0x92968f,'garden'],
  ['chene','Halte du Petit-Chêne',[-126,368],0xaf6655,0x51493f,0xae8877,0x9c7464,'cafe'],
  ['sainte-luce','Bancs de Sainte-Luce',[-160,417],0x6b866e,0x43534a,0x8f896a,0x777f68,'garden'],
 ],
 ouchy:[
  ['olympique','Halte du parc olympique',[75,-73],0x537b8b,0x344d55,0x9c8972,0x8c9a94,'cafe'],
  ['quai','Chaises des voiliers',[-88,-29],0x6e9dab,0x3c555f,0xaa9d87,0xabaea6,'quai'],
  ['jardin','Bancs du jardin d’Ouchy',[106,-27],0x6d8b75,0x475b50,0xaf9270,0xa89979,'garden'],
 ],
 montreux:[
  ['ard','Terrasse du Marché',[-85,475],0x72567f,0x483954,0x956f66,0x8c6e91,'cafe'],
  ['avenue','Pause des Alpes',[15,5],0x5f7483,0x424c57,0x9b8c7f,0x777f89,'garden'],
  ['rouvenaz','Chaises de la Rouvenaz',[-85,152],0x786d92,0x3e435b,0xa59a85,0x9592a0,'quai'],
 ],
 villeneuve:[
  ['bourg','Terrasse du Bourg',[-185,177],0x997a52,0x4d4b3a,0xab8c62,0xa6916a,'cafe'],
  ['port','Bancs des Pêcheurs',[-218,-53],0x76938a,0x45544e,0x9c8563,0x958a6d,'quai'],
  ['gare','Halte des Marronniers',[-68,11],0x85956d,0x45493c,0xa88b70,0xab9879,'garden'],
 ],
};
const themesFor=id=>id==='vevey'?themes:(profiles[id]||[]).map(([key,name,near,cloth,metal,wood,planter,style])=>({id:key,name,near,cloth,metal,wood,planter,style}));
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const ped=r=>/foot|pedestrian|path|steps|cycle/i.test(r.k);
const polygon=(p,x,z)=>p.reduce((inside,[a,b],i)=>{const[c,d]=p[(i+1)%p.length];return ((z<b)!==(z<d)&&x<a+(c-a)*(z-b)/(d-b))?!inside:inside;},false);
const dist=(e,x,z)=>{
 const t=clamp((x-e.a[0])*e.u+(z-e.a[1])*e.v,0,e.l);
 return Math.hypot(x-e.a[0]-e.u*t,z-e.a[1]-e.v*t);
};
const curve=(q,t)=>[q[0][0]+(q[1][0]-q[0][0])*t,q[0][1]+(q[1][1]-q[0][1])*t];

export function planVeveyTerraces(sc,{blocked=[]}={}){
 const all=(sc.roadsD||[]).flatMap(r=>r.p.slice(1).flatMap((b,i)=>{const a=r.p[i],l=len(a,b);return l<.2?[]:[{a,b,l,u:(b[0]-a[0])/l,v:(b[1]-a[1])/l,w:Math.max(1,(r.w||3)*.5),ped:ped(r),r}];}));
 const data=(sc.solids||[]).filter(s=>s.poly||s.r||s.hw);
 const dry=(x,z)=>Number.isFinite(sc.floor(x,z))&&(sc.hAt(x,z)??0)>.3;
 const clear=(x,z,r)=>{
  if(!dry(x,z)||(sc.furnitureBlocked?.(x,z,r))||blocked.some(a=>Math.hypot(x-a[0],z-a[1])<a[2]+r))return false;
  return ![[0,0],[r,0],[0,r],[-r,0],[0,-r]].some(([a,b])=>data.some(s=>s.poly?
   x+a>=s.bb[0]&&x+a<=s.bb[1]&&z+b>=s.bb[2]&&z+b<=s.bb[3]&&polygon(s.poly,x+a,z+b):
   s.r?Math.hypot(x+a-s.x,z+b-s.z)<s.r:Math.abs(x+a-s.x)<s.hw&&Math.abs(z+b-s.z)<s.hd));
 };
 const nearRoad=(x,z,w=0,skip=null)=>all.some(e=>e!==skip&&Math.abs(x-e.a[0])<e.l+14&&Math.abs(z-e.a[1])<e.l+14&&dist(e,x,z)<e.w+w);
 const out=[];
 for(const t of themesFor(sc.id)){
  let p=t.near;if(t.id==='national'&&sc.rivage?.bar){const b=sc.rivage.bar;p=[b.x+b.nx*9,b.z+b.nz*9];}
  const candidates=[];
  for(const e of all){
   if(e.l<10||e.r.bridge||/steps/.test(e.r.k))continue;
   if(dist(e,...p)>90)continue;
   for(let s=4;s<e.l-4;s+=4)for(const side of [-1,1]){
    const u=e.u,v=e.v,nx=-v*side,nz=u*side;
    const qx=e.a[0]+u*s,qz=e.a[1]+v*s;
    for(const mo of [0,1.8,3.5]){
     const off=e.w+4.15+mo,x=qx+nx*off,z=qz+nz*off;
     const routeName=e.r.n||'sentier du quai';
     const fit=Math.hypot(x-p[0],z-p[1]);
     if(fit<=73)candidates.push({x,z,u,v,nx,nz,e,qx,qz,routeName,fit:fit+(e.ped?0:7)+mo});
    }
   }
  }
  candidates.sort((a,b)=>a.fit-b.fit);
  let q=null;
  for(const s of candidates){
   const {x,z,u,v,nx,nz,e,qx,qz}=s,y=sc.floor(x,z);
   if(out.some(q=>Math.hypot(x-q.x,z-q.z)<22))continue;
   const ground=(a,b)=>[x+u*a+nx*b,z+v*a+nz*b];
   let ok=true,lo=y,hi=y;
   // Screen the full furniture footprint rather than just its centre.
   for(const a of [-2.85,-1.45,0,1.45,2.85])for(const b of [-1.65,-.8,0,.8,1.65]){
    const g=ground(a,b),py=sc.floor(...g);
    if(!clear(...g,.35)||nearRoad(...g,1.9))ok=false;
    lo=Math.min(lo,py);hi=Math.max(hi,py);
   }
   if(!ok||hi-lo>.57)continue;
   const off=e.w+(e.ped?.46:.87);
   const walk=[[-3.5,off],[3.5,off]].map(([a,b])=>[qx+u*a+nx*b,qz+v*a+nz*b]);
   const heights=[];
   for(let i=0;i<=12;i++){
    const mid=curve(walk,i/12);
    if(!clear(...mid,.34)||nearRoad(...mid,.45,e))ok=false;
    heights.push(sc.floor(...mid));
   }
   if(!ok||Math.max(...heights)-Math.min(...heights)>.69)continue;
   q={...t,...s,walk,y};break;
  }
  if(q)out.push(q);
 }
 return out;
}

export function installVeveyTerraces(T,sc,{label,makeHuman,animate}){
 if(!sc?.g||!themesFor(sc.id).length||sc.terraces)return sc?.terraces;
 const blocked=[...(sc.extraFurnitureReserve||[]),...(sc.rivage?.reserve||[]),...(sc.streetBays||[]).map(a=>[...a.center,3.0]),
  ...(sc.map?.icons||[]).filter(q=>q.id||q.t==='❗').map(q=>[q.x,q.z,3.15]),...(sc.signals?.plan||[]).map(q=>[q.x,q.z,5]),
  ...(sc.petitChene?.places||[]).map(p=>[p.x,p.z,8]),...(sc.balises?.points||[]).map(p=>[p.x,p.z,4]),...(sc.riv?.givers||[]).map(p=>[p.x,p.z,4.8])];
 const plan=planVeveyTerraces(sc,{blocked});
 const root=new T.Group();root.name=sc.id+' · Terrasses et promeneurs';sc.g.add(root);
 if(!plan.length)return sc.terraces={plan,reserve:[],tick(){}};
 const buffers=[[],[],[]], lamp=[], metrics=[], swaps=[];
 const pos=(q,a,b)=>[q.x+q.u*a+q.nx*b,q.z+q.v*a+q.nz*b];
 const add=(rows,q,a,b,h,w,d,l,color,turn=0)=>{const [x,z]=pos(q,a,b);rows.push({x,z,y:sc.floor(x,z)+h,w,d,l,color,yaw:Math.atan2(-q.v,q.u)+turn});};
 const solid=(q,a,b,r,height)=>{const [x,z]=pos(q,a,b),y=sc.floor(x,z);sc.solids.push({x,z,r,y0:y-.08,top:y+height});};
 for(const q of plan){
  const {cloth,wood,metal,planter}=q;
  const spots=q.style==='garden'?[[-1.65,0],[1.65,0]]:[[-1.5,.1],[1.5,.1]];
  for(const [a,b] of spots){
   if(q.style==='garden'){
    for(const s of [-.65,.65])add(buffers[0],q,a+s,b,.23,.12,.46,.47,metal);
    for(let i=0;i<4;i++)add(buffers[0],q,a,b-.2+i*.12,.46,1.63,.075,.105,wood);
    for(let i=0;i<3;i++)add(buffers[0],q,a,b+.28,.60+i*.114,1.60,.081,.105,wood);
    solid(q,a,b,.48,.75);
   }else{
    const replace=q.style==='cafe'&&a<0;
    const captures=replace?[buffers[0].length,buffers[1].length]:null;
    add(buffers[1],q,a,b,.36,.085,.72,.085,metal);
    add(buffers[1],q,a,b,.76,.94,.09,.94,wood);
    add(buffers[1],q,a,b,.046,.49,.073,.49,metal);

    for(const side of [-1,1]){
     add(buffers[0],q,a,b+.73*side,.43,.43,.075,.41,cloth);
     add(buffers[0],q,a,b+.95*side,.63,.43,.37,.052,metal);
     for(const x of [-.16,.16])for(const z of [-.145,.145])add(buffers[0],q,a+x,b+.73*side+z,.21,.041,.43,.043,metal);
    }
    if(replace){
     const yaw=Math.atan2(q.nx,q.nz), fixture=(delta,turn=0)=>{
      const [x,z]=pos(q,a,b+delta);return {x,y:sc.floor(x,z),z,yaw:yaw+turn};
     };
     const refs=captures.map((start,i)=>Array.from({length:buffers[i].length-start},(_,index)=>start+index));
     swaps.push({refs,fixtures:[fixture(0),fixture(-.73,0),fixture(.73,Math.PI)]});
    }
    add(buffers[1],q,a-.14,b-.08,.83,.10,.10,.10,0xf8ead8);
    solid(q,a,b,.48,.77);
    if(q.style==='cafe'||a<0){
     add(buffers[1],q,a,b,1.62,.035,2.05,.035,metal);
     add(buffers[2],q,a,b,2.65,2.21,.48,2.21,cloth);
    }
   }
  }
  for(const a of [-2.50,2.50]){
   add(buffers[0],q,a,.90,.27,.54,.54,.58,planter);
   add(buffers[0],q,a,.90,.56,.58,.07,.62,0x7f7062);
   add(buffers[2],q,a,.90,.77,.47,.32,.45,a>0?0x778b55:0x809b68);
   solid(q,a,.90,.3,.7);
  }
  if(q.style!=='quai'){
   add(buffers[1],q,2.60,-.85,1.03,.070,2.05,.070,metal);
   add(lamp,q,2.60,-.85,2.17,.20,.13,.20,0xffd69a);
  }
  const l=label(q.name,'#f8ecd8','rgba(35,41,33,.9)',3.5);l.position.set(q.x,q.y+2.85,q.z);root.add(l);
  const yaw=Math.atan2(q.walk[1][0]-q.walk[0][0],q.walk[1][1]-q.walk[0][1]);
  metrics.push({q,yaw});
 }
 const geos=[new T.BoxGeometry(1,1,1),new T.CylinderGeometry(.50,.50,1,12),new T.ConeGeometry(.50,1,10)];
 const material=new T.MeshStandardMaterial({roughness:.82,color:0xffffff}), glow=new T.MeshBasicMaterial({color:0xffdfb0});
 const d=new T.Object3D(),C=new T.Color();
 const batches=(rows,g,m)=>{
  if(!rows.length)return;
  const h=new T.InstancedMesh(g,m,rows.length);
  rows.forEach((r,i)=>{d.position.set(r.x,r.y,r.z);d.rotation.set(0,r.yaw,0);d.scale.set(r.w,r.d,r.l);d.updateMatrix();h.setMatrixAt(i,d.matrix);h.setColorAt(i,C.setHex(r.color));});
  h.receiveShadow=true;h.computeBoundingSphere();root.add(h);return h;
 };
 const batchMeshes=buffers.map((b,i)=>batches(b,geos[i],material));batches(lamp,geos[0],glow);
 const old=new T.Matrix4(), hidden=new T.Matrix4().makeScale(0,0,0);
 for(const swap of swaps){
  const saved=swap.refs.map((indices,i)=>indices.map(j=>{batchMeshes[i].getMatrixAt(j,old);return old.clone();}));
  swap.hide=hide=>swap.refs.forEach((indices,i)=>{
   indices.forEach((j,k)=>batchMeshes[i].setMatrixAt(j,hide?hidden:saved[i][k]));
   batchMeshes[i].instanceMatrix.needsUpdate=true;
  });
 }
 const outdoors=outdoorTerraces(root,swaps);
 let h=null,time=0,id=null;
 const result={plan,root,reserve:plan.map(q=>[q.x,q.z,4.3]),tick(p,dt){
   outdoors.tick(p);
   let n=null,dist=38;
   for(const q of metrics){const r=Math.hypot(p.x-q.q.x,p.z-q.q.z);if(r<dist&&Math.abs(p.y-q.q.y)<12){dist=r;n=q;}}
   if(!n){if(h)h.g.visible=false;return;}
   if(!h){h=makeHuman({skin:2,body:0,build:1,outfit:4,hair:3,hairCol:2,shoes:1});Object.assign(h.g.userData,{realOnly:true,realPriority:1});root.add(h.g);}
   if(id!==n.q.id){id=n.q.id;time=0;}
   h.g.visible=true;time=(time+Math.min(.05,dt))%12;
   const t=time<5.4?time/5.4:time<6?1:time<11.4?1-(time-6)/5.4:0;
   const [x,z]=curve(n.q.walk,t);h.g.position.set(x,sc.floor(x,z),z);
   h.g.rotation.y=n.yaw+(time>=6?Math.PI:0);animate(h,time<5.4||time>=6&&time<11.4?'walk':'idle',dt,.7);
 }};
 sc.terraces=result;return result;
}
