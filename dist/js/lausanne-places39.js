// Three compact streetside pauses: no route changes, no persistent state.
const SITES=[
 {id:'flon',title:'Flon · Plaque des passages',point:[-194,106],preferred:[-197,100],names:/Place de l.Europe|Rue du Flon|Passerelle du Flon/i, text:'Flon · Sous les passerelles et les grandes terrasses, la ville change de niveau. Remonte vers la Palud pour quitter les lignes modernes et retrouver les ruelles.'},
 {id:'palud',title:'Palud · Pupitre des ruelles',point:[51,7],preferred:[54,-1],names:/Place de la Palud|Mercerie/i,text:'Palud · Les rues se resserrent avant les escaliers du Marché. En remontant depuis la place, lève les yeux : le clocher indique la direction de la Cité.'},
 {id:'cite',title:'Cité · Pupitre du parvis',point:[169,-97],preferred:[163,-99],names:/Place de la Cathédrale|Cité-Devant|Cité-Derrière/i,text:'Cité · Prends un instant au parvis. Derrière toi, les degrés redescendent vers la Palud ; plus bas, le Flon et les quais marquent les autres niveaux de Lausanne.'}
];
const length=(x,z,a,b)=>Math.hypot(x-a,z-b);
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
function project(seg,x,z){
 const d=cap((x-seg.x)*seg.u+(z-seg.z)*seg.v,0,seg.l);
 return {d,dist:length(x,z,seg.x+d*seg.u,seg.z+d*seg.v)};
}
export function planLausannePlaces({roads,floor,clear,reserved=()=>false}){
 const segs=roads.flatMap(r=>r.p.slice(1).map(([a,b],i)=>{
  const [x,z]=r.p[i],l=length(x,z,a,b);
  return {r,x,z,l,u:(a-x)/(l||1),v:(b-z)/(l||1),w:r.w/2};
 })).filter(e=>e.l>.9);
 return SITES.flatMap(site=>{
  const close=segs.filter(e=>project(e,...site.point).dist<65), local=close.filter(e=>site.names.test(e.r.n||'')&&!e.r.bridge);
  let best=null;
  for(const e of local){
   for(let d=.5;d<e.l;d+=.9)for(const side of [-1,1])for(const shift of [2.04,2.50,3.0,3.5,4.1,4.8,5.65]){
    const u=e.u,v=e.v,nx=-v*side,nz=u*side;
    const x=e.x+u*d+nx*(e.w+shift),z=e.z+v*d+nz*(e.w+shift),y=floor(x,z);
    const at=(a,b)=>[x+u*a+nx*b,z+v*a+nz*b];
    if(length(x,z,...site.point)>41||!Number.isFinite(y)||reserved(x,z)||!clear(x,z))continue;
    const interaction=at(0,-1.22), pts=[at(-1.19,-.44),at(1.19,-.44),at(1.19,.44),at(-1.19,.44)];
    if([...pts,at(0,.44),at(0,-.44),interaction].some(p=>!clear(...p)||reserved(...p)||!Number.isFinite(floor(...p))))continue;
    if(pts.some(p=>Math.abs(floor(...p)-y)>.26)||Math.abs(floor(...interaction)-y)>.47)continue;
    if(pts.some(p=>close.some(f=>project(f,...p).dist<f.w+.60)))continue;
    if(close.some(f=>f.r.car&&project(f,...interaction).dist<f.w+.25))continue;
    const score=length(x,z,...site.preferred)+shift*.75;
    if(!best||score<best.score)best={...site,x,y,z,at,poly:pts,score,heading:Math.atan2(-v,u),interaction};
   }
  }
  return best?[best]:[];
 });
}
export function buildLausannePlaces(T,scene,opts){
 const placed=planLausannePlaces(opts), normal=[], glow=[], decal=[];
 const obj=new T.Object3D(), color=new T.Color();
 for(const site of placed){
  const put=(p,a,b,y,w,h,d,col,tilt=0)=>p.push({pt:site.at(a,b),y:site.y+y,w,h,d,col,yaw:site.heading,tilt});
  const prop=(...r)=>put(normal,...r);
  const g=(...r)=>put(glow,...r);
  if(site.id==='flon'){
   // Dark folded steel and a soft cyan strip; suggest the language of the terraces.
   prop(0,0,.115,2.38,.24,.77,0x292e34);
   prop(-.62,0,.42,1.14,.09,.39,0x69727a);
   for(const a of [-1.02,-.20])prop(a,0,.28,.08,.30,.34,0x343b42);
   prop(.66,0,.56,.11,.78,.16,0x424f55);
   prop(.66,-.03,1.02,.75,.08,.48,0x455662,.19);
   g(-.62,-.2,.365,1.11,.039,.032,0x479ba6);
   g(.66,-.264,1.005,.61,.023,.026,0x64a5ad);
  }else if(site.id==='palud'){
   // Market edge: sandstone plinths, slatted timber, enamel caption holder.
   for(const a of [-1.02,-.2])prop(a,0,.21,.19,.43,.46,0xa28763);
   for(let b=-.16;b<.18;b+=.1)prop(-.6,b,.445,1.08,.07,.087,0x805236);
   prop(.72,0,.36,.12,.72,.17,0x654c3e);
   prop(.72,-.04,.87,.73,.084,.48,0x375458,.31);
   g(.72,-.268,.855,.58,.024,.023,0xf3ba79);
  }else{
   // Mineral rest by the parvis: carved sandstone side trims and cast bronze plate.
   for(const a of [-1.01,-.19])prop(a,0,.21,.22,.43,.54,0xa1967c);
   prop(-.6,0,.456,1.23,.115,.55,0xb6a584);
   prop(.68,0,.31,.46,.62,.48,0x867d6d);
   prop(.68,-.05,.71,.67,.18,.60,0xa3967c,.21);
   prop(.68,-.055,.814,.52,.026,.41,0xa17b52,.21);
   g(.68,-.246,.803,.37,.021,.018,0xf7cf92);
  }
  for(let i=0;i<3;i++)put(decal,site.id==='flon'?.66:site.id==='palud'?.72:.68,-.08-i*.095,site.id==='flon'?1.067-i*.018:site.id==='palud'?.918-i*.03:.827-i*.022,.32-i*.035,.009,.011,0xe9d8aa);
 }
 const group=new T.Group();group.name='Lausanne · Trois pauses';scene.add(group);
 const geo=new T.BoxGeometry(1,1,1);
 const batch=(rows,mat)=>{
  if(!rows.length)return;
  const m=new T.InstancedMesh(geo,mat,rows.length);
  rows.forEach((r,i)=>{obj.position.set(r.pt[0],r.y,r.pt[1]);obj.rotation.set(r.tilt,r.yaw,0,'YXZ');obj.scale.set(r.w,r.h,r.d);obj.updateMatrix();m.setMatrixAt(i,obj.matrix);m.setColorAt(i,color.setHex(r.col));});
  m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();group.add(m);
 };
 batch(normal.concat(decal),new T.MeshStandardMaterial({roughness:.78,color:0xffffff}));
 batch(glow,new T.MeshBasicMaterial({color:0xffffff}));
 const feet=placed.map(s=>({p:s.poly,y:s.y,top:s.y+1.15}));
 const interaction=pl=>{
  if(!pl||pl.car||pl.fly||pl.inactive)return null;
  for(const s of placed){
   if(!Number.isFinite(pl.y)||Math.abs(pl.y-s.y)>1.05||length(pl.x,pl.z,...s.interaction)>2.3)continue;
   return {id:s.id,x:s.x,y:s.y,z:s.z,title:s.title,prompt:'Lire · '+s.title,read:()=>s.text};
  }
  return null;
 };
 const icons=placed.map(s=>({id:'city-pause-'+s.id,x:s.interaction[0],z:s.interaction[1],t:'ⓘ',col:'#aaccbf',name:s.title,big:true}));
 return {placed,group,feet,interaction,icons};
}
