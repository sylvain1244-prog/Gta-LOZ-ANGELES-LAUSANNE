import { arvelTexture } from './arvel-assets.js';
// Small public spaces placed on the existing terrain, outside mapped lanes and buildings.
const scale={lausanne:5,cff:4,ouchy:3,vevey:4,montreux:4,villeneuve:6};
const colors={lausanne:[0x839282,0xa7a291],cff:[0x728d75,0xa9a592],ouchy:[0x7e9269,0xc6bb9e],vevey:[0x7b9270,0xc4bea5],montreux:[0x869c72,0xc8b9a1],villeneuve:[0x7d965e,0xbdb49a]};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const len=(x,z,a,b)=>Math.hypot(x-a,z-b);
const segDist=(s,x,z)=>{const a=clamp((x-s.x)*s.u+(z-s.z)*s.v,0,s.l);return len(x,z,s.x+s.u*a,s.z+s.v*a);};
const makeBox=(ox,oz,ux,uz,vx,vz)=>[[ox-ux-vx,oz-uz-vz],[ox+ux-vx,oz+uz-vz],[ox+ux+vx,oz+uz+vz],[ox-ux+vx,oz-uz+vz]];
export function planPocketUrbanism(id,{roads=[],floor,clear=()=>true,anchors=[],blocked=[],bounds,focus}){
 if(!scale[id]||!floor)return [];
 const step=30,hash=new Map(),sources=[],k=(x,z)=>x+','+z;
 const inBounds=(x,z)=>!bounds||x>bounds[0]&&x<bounds[1]&&z>bounds[2]&&z<bounds[3];
 for(const r of roads){
  const nodes=r.p;if(!nodes||r.bridge)continue;
  const foot=r.car===false||(r.car!==true&&/foot|path|steps|pedestrian|cycle/i.test(r.k||'')), width=clamp((+r.w||4)/2,.55,12);
  for(let i=1;i<nodes.length;i++){
   const [x,z]=nodes[i-1],[a,b]=nodes[i],l=len(x,z,a,b);
   if(!(l>.4))continue;
   const s={x,z,l,u:(a-x)/l,v:(b-z)/l,width,foot,src:r};
   if(l>=8)sources.push(s);
   const m=width+2;
   for(let a0=Math.floor((Math.min(x,a)-m)/step);a0<=Math.floor((Math.max(x,a)+m)/step);a0++)for(let b0=Math.floor((Math.min(z,b)-m)/step);b0<=Math.floor((Math.max(z,b)+m)/step);b0++){
    const key=k(a0,b0);if(!hash.has(key))hash.set(key,[]);hash.get(key).push(s);
   }
  }
 }
 const legal=(x,z,r=.5,skip=null,margin=1.15)=>{
  if(!inBounds(x,z)||!Number.isFinite(floor(x,z))||!clear(x,z,r))return false;
  for(const a of blocked)if(len(x,z,a[0],a[1])<a[2]+r)return false;
  return !(hash.get(k(Math.floor(x/step),Math.floor(z/step)))||[]).some(s=>s!==skip&&segDist(s,x,z)<s.width+margin+r);
 };
 const candidates=[];
 for(const s of sources){
   for(let d=3.8;d<s.l-3.8;d+=9){
    const x=s.x+s.u*d,z=s.z+s.v*d,ny=anchors.length?Math.min(...anchors.map(a=>len(x,z,...a))):len(x,z,0,0);
    if(!inBounds(x,z)||ny>150)continue;
    const side=(Math.round(x*13+z*5)%2)?1:-1;
    for(const b of [side,-side]){
      const nx=-s.v*b,nz=s.u*b,off=s.width+6.2;
      candidates.push({s,x:x+nx*off,z:z+nz*off,along:[s.u,s.v],nx,nz,at:[x+nx*(s.width+2.18),z+nz*(s.width+2.18)],score:ny+(s.foot?0:17)+Math.abs(Math.sin(x*.19+z*.11))*18});
    }
   }
 }
 const isFocus=q=>focus?.some(a=>len(q.x,q.z,...a)<100)||false;
 candidates.sort((a,b)=>a.score-b.score);
 const reserve=[];
 const append=(candidateList,max)=>{
 for(const q of candidateList){
  const {x,z,s,nx,nz,along:[u,v],at}=q;if(reserve.some(a=>len(x,z,a.x,a.z)<28))continue;
  const y=floor(x,z);if(!Number.isFinite(y))continue;
  // Full coverage samples make narrow roads, stairs and building cutouts ineligible.
  let ok=true;
  for(const a of [-4.1,-2.05,0,2.05,4.1])for(const b of [-2.65,-1.325,0,1.325,2.65]){
    const xx=x+u*a+nx*b,zz=z+v*a+nz*b,h=floor(xx,zz);
    if(!legal(xx,zz,.39)||!Number.isFinite(h)||Math.abs(h-y)>(b||a?1.05:.05))ok=false;
  }
  if(!ok)continue;
  for(let j=0;j<=8;j++){
   const k=j/8, a=at[0]+(x-at[0])*k,b=at[1]+(z-at[1])*k;
   for(const d of [-.65,0,.65])if(!legal(a+u*d,b+v*d,.28,s,1.3))ok=false;
   if(Math.abs(floor(a,b)-y)>1.25)ok=false;
  }
  if(!ok)continue;
  const marks=[[x-u*1.65,z-v*1.65],[x+u*1.65,z+v*1.65]];
  reserve.push({...q,y,marks,detail:isFocus(q)});if(reserve.length>=max)break;
 }
 };
 append(candidates,scale[id]);
 if(focus&&reserve.filter(q=>q.detail).length<3){
  append(candidates.filter(isFocus).sort((a,b)=>Math.min(...focus.map(t=>len(a.x,a.z,...t)))-Math.min(...focus.map(t=>len(b.x,b.z,...t)))),reserve.length+2);
 }
 return reserve;
}

export function buildPocketUrbanism(T,g,id,opts){
 if(!g||!scale[id])return null;
 const plan=opts.plan??planPocketUrbanism(id,opts);
 if(!plan.length)return {plan,counts:{gardens:0,trees:0,benches:0,bins:0}};
 const root=new T.Group();root.name='Jardins de rue · '+id;g.add(root);
 const [grass,paver]=colors[id];
 const stem=[],leaves=[],stone=[],metal=[],timber=[],turf=[],path=[],paint=[],arvelPath=[],bark=[],foliage=[];
 let detailTrees=0;
 const vec=(bucket,x,y,z,a,b,c,col,angle=0)=>bucket.push({x,y,z,a,b,c,col,angle});
 const rand=(a,b)=>{const c=Math.sin(a*14.934+b*7.82)*4617.53;return c-Math.floor(c);};
 let treeCount=0;
 function meshPaving(bucket,points,col,raise=.076,max=.9){
   const [a,b,c,d]=points,dx=c[0]-a[0],dz=c[1]-a[1];
   const uu=Math.ceil(len(...a,...b)/max),vv=Math.ceil(len(...b,...c)/max);
   const at=(i,j)=>{const u=i/uu,v=j/vv,x=a[0]*(1-u)*(1-v)+b[0]*u*(1-v)+c[0]*u*v+d[0]*(1-u)*v,
    z=a[1]*(1-u)*(1-v)+b[1]*u*(1-v)+c[1]*u*v+d[1]*(1-u)*v;
    return [x,opts.floor(x,z)+raise,z];};
   for(let j=0;j<vv;j++)for(let i=0;i<uu;i++){
     const tint=.91+rand(i+dx,j+dz)*.16;
     const A=at(i,j),B=at(i+1,j),C=at(i+1,j+1),D=at(i,j+1);
     const grid=[A,B,C,A,C,D],normal=(B[2]-A[2])*(D[0]-A[0])-(B[0]-A[0])*(D[2]-A[2]);
     if(!grid.every(a=>a.every(Number.isFinite)))continue;
     bucket.push({grid:normal<0?[A,D,C,A,C,B]:grid,col,tint});
   }
 }
 function strip(q,a,b,w,bucket,color,raise=.10){
  const [u,v]=q.along,nx=-v,nz=u;
  const d=len(...a,...b),tx=(b[0]-a[0])/d,tz=(b[1]-a[1])/d,Rx=-tz*w,Rz=tx*w;
  meshPaving(bucket,[[a[0]-Rx,a[1]-Rz],[b[0]-Rx,b[1]-Rz],[b[0]+Rx,b[1]+Rz],[a[0]+Rx,a[1]+Rz]],color,raise);
 }
 for(const [i,q] of plan.entries()){
  const [u,v]=q.along,{nx,nz}=q;
  const at=(x,z)=>[q.x+u*x+nx*z,q.z+v*x+nz*z];
  const put=(bucket,x,z,y,a,b,c,col,turn=0)=>{const [xx,zz]=at(x,z);vec(bucket,xx,opts.floor(xx,zz)+y,zz,a,b,c,col,Math.atan2(-v,u)+turn);};
  meshPaving(turf,makeBox(q.x,q.z,u*4.05,v*4.05,nx*2.57,nz*2.57),grass,.043,.9);
  const walkway=q.detail?arvelPath:path;
  strip(q,q.at,at(0,-.66),.72,walkway,q.detail?0xded6c2:paver,.074);
  strip(q,at(-3.48,0),at(3.48,0),.66,walkway,q.detail?0xded6c2:paver,.074);
  for(const [u0,z0,w] of [[0,2.46,8.1],[-2.42,-2.46,3.18],[2.42,-2.46,3.18]]){
   for(let n=0;n<Math.ceil(w/.92);n++){
    const d=w/Math.ceil(w/.92),o=u0-w/2+(n+.5)*d;
    put(stone,o,z0,.165,d,.32,.29,n%3?0xa9a497:0xb5ae9f);
    put(stone,o,z0,.338,d+.006,.07,.34,0xc7c0ad);
   }
  }
  for(const b of [-1,1]){
   const x=b*(2.95+(rand(q.x,i)-.5)*.65),z=1.4, h=3.25+rand(q.z,i)*1.44;
   const c=[[0x527443,0x66854c,0x93a564],[0x4e775e,0x689669,0x7fa16a],[0x836b48,0xa48150,0x8c8d56]][(i+(b>0?1:0))%3];
   const real=q.detail&&b===1;
   put(real?bark:stem,x,z,h*.38,.23+rand(i,b)*.10,h*.76,.30,real?0xd6c2ae:0x655647);
   if(real){
     const [cx,cz]=at(x,z),y=opts.floor(cx,cz);
     for(let j=0;j<18;j++){
       const ang=j*2.39996+rand(i,b),top=j>=13,f=j/17,r=top?.60:.6+.35*rand(j,i+6);
       foliage.push({x:cx+Math.sin(ang)*r,z:cz+Math.cos(ang)*r,y:y+h*(.65+.34*f),
         ang,tilt:top?-1.0+.32*rand(i,j):.30*Math.sin(j),w:1.67+rand(j,i+9)*.85,h:1.10+rand(i+7,j)*.76});
     }
     detailTrees++;
   }
   for(let m=0;m<5;m++){
    const ang=m*Math.PI*2/5, spread=m<4?.73:0;
    put(leaves,x+Math.cos(ang)*spread,z+Math.sin(ang)*spread,h*(m===4?.98:.77)+(rand(i,m)-.5)*.4,(real?.58:1)*(1.57+rand(m,b)*.73),(real?.65:1)*(1.5+rand(b,m)*.95),(real?.62:1)*(1.55+rand(m,i)*.76),c[m%3],ang);
   }
   treeCount++;
  }
  for(const s of [-.7,.7])put(metal,s,1.22,.26,.105,.50,.54,0x404a4c);
  for(let n=0;n<4;n++)put(timber,0,1.09+n*.125,.48,1.88,.085,.10,0x946f4e);
  for(let n=0;n<3;n++)put(timber,0,1.50,.60+n*.12,1.87,.10,.074,0xa4815c);
  put(metal,1.9,1.40,.39,.42,.64,.42,0x415351);put(stone,1.9,1.40,.747,.49,.09,.49,0x747e75);
  put(metal,1.9,1.40,.796,.23,.018,.15,0x222c2d);
  for(let j=0;j<11;j++){
   const y=1.72+rand(i,j+.2)*.46,x=-3.3+6.6*rand(j,i);
   put(leaves,x,y,.23,.50,.36,.69,j%3===0?0xbba079:j%3===1?0x7b9561:0xab8b9b);
  }
  // Light rows built into the pavement rather than repeated rigid boxes.
  for(const d of [-2.82,2.82])strip(q,at(d,-.45),at(d,.45),.032,paint,0xd7d0b6,.091);
 }
 const Gs=[[stem,new T.CylinderGeometry(.4,.56,1,7)],[leaves,new T.IcosahedronGeometry(.62,1)],[stone,new T.BoxGeometry(1,1,1)],[metal,new T.BoxGeometry(1,1,1)],[timber,new T.BoxGeometry(1,1,1)]];
 const M=new T.MeshStandardMaterial({color:0xffffff,roughness:.84});
 const p=new T.Object3D(),co=new T.Color();
 for(const [arr,geom] of Gs){
  const batch=new T.InstancedMesh(geom,M,arr.length);batch.receiveShadow=true;
  arr.forEach(({x,y,z,a,b,c,col,angle},i)=>{p.position.set(x,y,z);p.scale.set(a,b,c);p.rotation.set(0,angle,0);p.updateMatrix();batch.setMatrixAt(i,p.matrix);batch.setColorAt(i,co.setHex(col));});
  batch.computeBoundingSphere();root.add(batch);
 }
 if(bark.length){
   const mesh=new T.InstancedMesh(new T.CylinderGeometry(.4,.56,1,9),new T.MeshStandardMaterial({map:arvelTexture(T,'bark.jpg',true),roughness:1}),bark.length);
   bark.forEach(({x,y,z,a,b,c,col,angle},i)=>{p.position.set(x,y,z);p.scale.set(a,b,c);p.rotation.set(0,angle,0);p.updateMatrix();mesh.setMatrixAt(i,p.matrix);mesh.setColorAt(i,co.setHex(col));});
   mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);
 }
 if(foliage.length){
   const m=new T.MeshStandardMaterial({map:arvelTexture(T,'foliage.webp',true),alphaTest:.42,side:T.DoubleSide,roughness:.96,color:0xd4dfc1});
   const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),m,foliage.length);
   foliage.forEach((q,i)=>{p.position.set(q.x,q.y,q.z);p.rotation.set(q.tilt,q.ang,0,'YXZ');p.scale.set(q.w,q.h,1);p.updateMatrix();mesh.setMatrixAt(i,p.matrix);});
   mesh.name='Arvel · feuillage texturé';mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);
 }
 for(const [bucket,n] of [[turf,'Massifs'],[path,'Chemins et bordures claires'],[paint,'Joints et repères'],[arvelPath,'Arvel · pavés clairs']]){
  if(!bucket.length)continue;
  const pos=[],col=[],uv=[];
  for(const {grid,col:color,tint} of bucket){
   co.setHex(color).multiplyScalar(tint);
   for(const v of grid){pos.push(...v);col.push(co.r,co.g,co.b);uv.push(v[0]/2.9,v[2]/2.9);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,map:bucket===arvelPath?arvelTexture(T,'pavers.jpg'):null,side:T.DoubleSide,roughness:.97,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.name=n;m.receiveShadow=true;root.add(m);
 }
 return {root,plan,floor:opts.floor,counts:{gardens:plan.length,trees:treeCount,benches:plan.length,bins:plan.length,detailTrees},walker:null};
}
export function tickPocketWalker(pockets,pl,dt,makeHuman,animate){
 if(!pockets?.plan?.length||!pl)return;
 const q=pockets.plan[0],inView=len(pl.x,pl.z,q.x,q.z)<58&&Math.abs(pl.y-q.y)<18;
 if(!inView){if(pockets.walker)pockets.walker.h.g.visible=false;return;}
 if(!pockets.walker){
  const h=makeHuman({skin:1,hair:2,hairCol:2,build:1,outfit:5,body:0,shoes:1});
  pockets.root.add(h.g);pockets.walker={h,t:0};
 }
 const a=pockets.walker, [u,v]=q.along;
 a.h.g.visible=true;a.t=(a.t+Math.min(.05,dt))%8;
 const t=a.t<3.4?a.t/3.4:a.t<4?1:a.t<7.4?1-(a.t-4)/3.4:0;
 if(a.t<3.4)a.h.g.rotation.y=Math.atan2(u,v);
 else if(a.t>4&&a.t<7.4)a.h.g.rotation.y=Math.atan2(-u,-v);
 const x=q.x+u*(t-.5)*5.1,z=q.z+v*(t-.5)*5.1;
 a.h.g.position.set(x,pockets.floor(x,z)+.075,z);animate(a.h,a.t<3.4||a.t>4&&a.t<7.4?'walk':'idle',dt,.54);
}
