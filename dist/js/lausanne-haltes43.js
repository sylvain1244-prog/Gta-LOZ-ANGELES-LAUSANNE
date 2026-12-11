// In-game interpretations of Lausanne's public spaces; no new road or terrain layer.
const STOPS=[
 ['europe','Place de l’Europe',[-185,139],/Place de l.Europe|Voie du Chariot/i,'urban',0x548584,'Une halte à l’écart du passage. Les arches du Grand-Pont marquent l’entrée du Flon.'],
 ['chariot','Voie du Chariot',[-294,83],/Voie du Chariot|Côtes-de-Montbenon/i,'garden',0xb47754,'Des fleurs et du bois pour faire une pause au milieu des anciens îlots du Flon.'],
 ['montbenon','Montbenon',[-275,213],/Allée Ernest-Ansermet|Avenue de Montbenon|Esplanade Montbenon/i,'grove',0x8f6450,'Le belvédère de Montbenon ouvre le regard vers le Léman et les Alpes.'],
 ['riponne','Riponne',[-10,-181],/Place de la Riponne/i,'urban',0x386e70,'Une pause en lisière de la place, sans encombrer le passage.'],
 ['palud','Palud', [41,-1],/Place de la Palud|Mercerie/i,'market',0x985f47,'Depuis cette halte, remonte les ruelles vers les escaliers du Marché.'],
 ['cite','Cité', [174,-80],/Place de la Cathédrale|Cité-Devant|Cité-Derrière/i,'stone',0x9c8468,'Un banc de pierre pour souffler après la montée vers la Cathédrale.'],
 ['francois','Saint-François', [39,224],/Place Saint-François|Passage Saint-François/i,'market',0x647958,'Une halte entre les vitrines, la place et les rues qui redescendent vers la gare.'],
];
const norm=Math.hypot, clamp=(n,hi)=>Math.min(Math.max(n,0),hi);
function segDist(s,x,z){
 const t=clamp((x-s.x)*s.u+(z-s.z)*s.v,s.l);
 return norm(x-s.x-t*s.u,z-s.z-t*s.v);
}
export function planHaltes43({roads,floor,clear,reserved=()=>false,limit=Infinity}){
 const segs=roads.flatMap(r=>r.p.slice(1).flatMap(([a,b],i)=>{
  const [x,z]=r.p[i],l=norm(a-x,b-z);
  return l>.5?[{r,x,z,u:(a-x)/l,v:(b-z)/l,l,w:r.w*.5}]:[];
 }));
 const placed=[];
 for(const [id,title,anchor,streets,style,accent,story] of STOPS){
  const local=segs.filter(s=>segDist(s,...anchor)<61), candidates=local.filter(s=>!s.r.bridge&&streets.test(s.r.n||''));
  let best=null;
  for(const s of candidates)for(let d=.5;d<s.l;d+=1)for(const sign of [-1,1])for(const offset of [3.4,4.1,5,6.1,7.2,8.4,9.6,11]){
   const u=s.u*sign,v=s.v*sign,nx=-v,nz=u;
   const x=s.x+s.u*d+nx*(s.w+offset),z=s.z+s.v*d+nz*(s.w+offset);
   const dist=norm(x-anchor[0],z-anchor[1]);if(dist>40||placed.some(p=>norm(p.x-x,p.z-z)<10))continue;
   const at=(a,b)=>[x+u*a+nx*b,z+v*a+nz*b],y=floor(x,z), approach=at(0,-2.4);
   const poly=[at(-2.6,-.52),at(2.6,-.52),at(2.6,1.62),at(-2.6,1.62)];
   if ([...poly,approach].some(p=>Math.max(...p.map(Math.abs))>limit))continue;
   const fit=(r,p)=>segDist(r,...p)>=r.w+.5;
   const samples=[];
   for(const a of [-2.65,-1.3,0,1.3,2.65])for(const b of [-.60,.25,1.2,1.75])samples.push(at(a,b));
   if(!Number.isFinite(y)||samples.some(p=>reserved(...p)||!clear(...p)||Math.abs(floor(...p)-y)>.36||local.some(r=>!r.r.bridge&&!fit(r,p))))continue;
   if(style==='grove'&&[-2.6,0,2.6].some(a=>[1.6,2.7,3.7].some(b=>!clear(...at(a,b)))))continue;
   const entry=[];
   for(let b=-2.65;b<=-1.25;b+=.35)for(const a of [-.72,0,.72])entry.push(at(a,b));
   if(entry.some(p=>reserved(...p)||!clear(...p)||Math.abs(floor(...p)-y)>.48||local.some(r=>r.r.car&&!r.r.bridge&&!fit(r,p))))continue;
   const link=Array.from({length:Math.ceil(offset*3)},(_,i)=>at(0,-2.4-(offset-2.35)*i/Math.ceil(offset*3)));
   if(link.some((p,i)=>!clear(...p)||(i&&Math.abs(floor(...p)-floor(...link[i-1]))>.115)))continue;
   const score=dist+offset*.55;
   if(!best||score<best.score)best={id,title,story,x,z,y,at,style,accent,approach,poly,score,link,yaw:Math.atan2(-v,u)};
  }
  if(best)placed.push(best);
 }
 return placed;
}
export function buildHaltes43(T,scene,opts){
 const placed=planHaltes43(opts),group=new T.Group(); group.name='Lausanne · Les haltes';
 const rows={box:[],leaf:[],stem:[],bin:[]};
 for(const s of placed){
  const {style,accent,at}=s;
  const base=opts.floor(...at(0,.85));
  const color=style==='stone'?0xc3b29b:style==='urban'?0x444a50:0x918778;
  const wood=style==='urban'?0x776359:style==='stone'?0xa49c8b:0x805e40;
  const add=(type,a,b,h,w,d,k,c)=>{
   const p=at(a,b);
   rows[type].push({x:p[0],z:p[1],y:base+h,w,d,k,c,yaw:s.yaw});
  };
  const box=(...v)=>add('box',...v), leaf=(...v)=>add('leaf',...v);
  for(const a of [-1.24,1.24]){
   for(const j of [-.53,.53]){
    const foot=opts.floor(...at(a+j,0))-base-.10,top=.43;
    box(a+j,0,(foot+top)*.5,style==='stone'?.28:.105,top-foot,.56,color);
   }
   for(let j=0;j<4;j++){
    box(a,-.18+j*.12,.45,1.65,.075,.106,wood);
    if(style!=='stone')box(a,.29,.65+j*.077,1.65,.056,.078,wood);
   }
   if(style!=='stone')for(const j of [-.60,.60])box(a+j,.27,.60,.06,.41,.095,color);
  }
  const brick=style==='garden'?0xb27963:style==='grove'||style==='stone'?0xa49b84:0x626969;
  box(0,.98,.10,4.65,.75,.85,brick);
  box(0,.98,.485,4.67,.055,.87,style==='garden'?0xd39a79:0xa8a59a);
  box(0,.98,.52,4.5,.025,.73,0x4f4f36);
  for(let i=0;i<19;i++){
   const a=(i-9)*.233,b=.98+.21*Math.sin(i*2.43),j=(i*47%7)*.015;
   leaf(a,b,.63+j,.31,.25+j,.35,i%3===0?0x75905a:i%3===1?0x5c7943:0x3b6447);
   if(i%2===0)leaf(a,b-.015,.78+j,.103,.079,.123,i%4===0?accent:0xf6d4a6);
  }
  const binFoot=opts.floor(...at(2.31,-.07))-base-.06;
  add('bin',2.31,-.07,(binFoot+.815)*.5,.36,.815-binFoot,.36,0x3b4946);
  add('bin',2.31,-.07,.83,.40,.07,.40,color);
  box(2.31,-.255,.695,.185,.1,.025,0x242929);
  if(style==='grove'||style==='garden'){
   const a=1.85,b=1.05,small=style==='garden'?.66:1;
   add('stem',a,b,.54+1.02*small,.14,2.06*small,.14,0x644a34);
   for(let j=0;j<9;j++){
    const ang=j*2.4,r=j===0?0:.52*small,h=2.77*small+.51+(j%3)*.17;
    leaf(a+Math.cos(ang)*r,b+Math.sin(ang)*r,h,1.08*small,.91*small,1.12*small,[0x375c42,0x527547,0x62804f][j%3]);
   }
  }
 }
 const shapes={box:new T.BoxGeometry(1,1,1),leaf:new T.IcosahedronGeometry(.65,1),stem:new T.CylinderGeometry(.4,.56,1,8),bin:new T.CylinderGeometry(.48,.46,1,12)};
 const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.87}),o=new T.Object3D(),c=new T.Color();
 for(const [k,list] of Object.entries(rows)){
  if(!list.length)continue;
  const mesh=new T.InstancedMesh(shapes[k],mat,list.length);
  for(const [i,p] of list.entries()){o.position.set(p.x,p.y,p.z);o.rotation.y=p.yaw;o.scale.set(p.w,p.d,p.k);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,c.setHex(p.c));}
  mesh.computeBoundingSphere();mesh.receiveShadow=true;group.add(mesh);
 }
 scene.add(group);
 return {group,placed,feet:placed.map(s=>({p:s.poly,y:s.y,top:s.y+1.1})),
  icons:placed.map(s=>({id:'halte43-'+s.id,x:s.approach[0],z:s.approach[1],t:'🌿',col:'#99c894',name:'Halte · '+s.title,big:true})),
  interaction(pl){
   if(!pl||pl.fly||pl.car||!Number.isFinite(pl.y))return null;
   const s=placed.find(s=>norm(pl.x-s.approach[0],pl.z-s.approach[1])<1.65&&Math.abs(pl.y-opts.floor(...s.approach))<1.25);
   return s?{title:'Halte · '+s.title,prompt:'Découvrir la halte',read:()=>s.story}:null;
  }
 };
}
