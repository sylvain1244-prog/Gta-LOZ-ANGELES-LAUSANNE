import {addRaceArt,roughSurface,trackArt} from './racing-art.js';
// Original compact asphalt circuits. No external models, textures or real road layout copies.
export const TRACKS = [
 {id:'belvedere',name:'Grand Prix du Belvédère',tagline:'Deux longues accélérations · tribunes au soleil',style:'stadium',tint:0x76cde4,p:[[0,0],[0,92],[47,147],[130,139],[163,78],[160,-34],[113,-88],[32,-90],[0,-66]]},
 {id:'lavaux',name:'Terrasses de Lavaux',tagline:'De terrasse en terrasse · les épingles montent',style:'vine',tint:0xe8b74e,p:[[0,0,1],[0,73,7],[62,118,17],[137,69,27],[94,34,31],[135,-15,27],[102,-88,12],[25,-105,4],[0,-62,1]]},
 {id:'riviera',name:'Riviera Lumière',tagline:'Palmiers, arcade et chicane le long des quais',style:'coast',tint:0xd39062,p:[[0,0],[0,95],[35,133],[99,141],[149,106],[123,67],[180,27],[176,-57],[88,-98],[6,-76],[0,-42]]},
 {id:'chablais',name:'Anneau du Chablais',tagline:'L’anneau rapide · longues courbes régulières',style:'field',tint:0x9eda79,p:[[0,0],[0,111],[45,179],[128,202],[216,183],[254,108],[254,7],[213,-67],[128,-88],[43,-67],[0,-46]]},
 {id:'huit',name:'Le Huit des Alpes',tagline:'Deux boucles, un pont · croisement sur deux niveaux',style:'alps',tint:0xb994ff,p:[[-3,-3,1],[48,48,0],[97,91,0],[113,51,3],[98,0,8],[48,-48,12],[0,0,13],[-48,48,12],[-97,92,10],[-116,50,7],[-102,0,4],[-48,-48,1]]},
 {id:'acier',name:'Forges d’Acier',tagline:'Le tracé technique · serré entre les hangars',style:'works',tint:0xff9356,p:[[0,0],[0,67],[31,104],[77,92],[93,40],[151,47],[170,6],[133,-31],[87,-27],[76,-87],[23,-100],[0,-60]]},
 {id:'lac',name:'Jetée du Léman',tagline:'Entre les balises du lac · l’asphalte comme sur l’eau',style:'pier',tint:0x5de9e9,p:[[0,0,2],[0,88,2],[-48,141,3],[-143,121,4],[-167,50,2],[-133,4,2],[-86,37,3],[-56,-4,2],[-89,-56,2],[-31,-92,2],[0,-61,2]]},
 {id:'alpine',name:'Col des Aiguilles',tagline:'Montée sur la crête, descente en lacets',style:'snow',tint:0x98d8ff,p:[[0,0,0],[0,58,12],[43,107,31],[106,91,46],[140,35,55],[106,-8,45],[167,-50,31],[126,-101,18],[78,-66,8],[28,-103,2],[0,-49,0]]},
 {id:'falaises',name:'Corniche des Falaises',tagline:'Courbes aveugles et canyon ocre',style:'rock',tint:0xf6c16e,p:[[0,0,1],[0,70,5],[-47,112,11],[-89,79,21],[-143,105,22],[-190,59,18],[-198,-23,6],[-138,-90,2],[-70,-112,0],[-16,-78,0],[0,-42,0]]},
 {id:'nocturne',name:'La Balise Nocturne',tagline:'Ciel violet · rythme rapide sous les néons',style:'night',tint:0x8d79ff,p:[[0,0],[0,97],[41,134],[97,91],[153,109],[189,58],[190,-27],[161,-65],[103,-100],[48,-82],[0,-55]]},
 {id:'docknight',name:'Docks de Minuit',tagline:'Épreuve off du tuning · zone fictive fermée',style:'underground',tint:0xff55ba,street:true,p:[[0,0],[0,75],[-52,114],[-116,97],[-147,146],[-206,122],[-213,43],[-182,14],[-193,-64],[-115,-97],[-70,-58],[-21,-89],[0,-51]]},
].map(t=>({...t,street:!!t.street}));
const W=8, TAU=Math.PI*2;
const pal={
 stadium:[0x89aec5,0xbbd8e4,0x536746,0x304157],vine:[0xa7c1c1,0xe8d0a4,0x68764a,0x827159],
 coast:[0x87b5d4,0xd4dce4,0xa39376,0x86949a],field:[0x8dadc8,0xc8d9cc,0x617a56,0x657972],
 alps:[0x819bb2,0xcbdde5,0x556779,0x5a6e80],works:[0x919999,0xd7bca3,0x7d7768,0x646867],
 pier:[0x719fb9,0xbcd5e1,0x28566a,0x7392a4],snow:[0x90b6d9,0xdce8e9,0x8fa9ba,0xc1c8ce],
 rock:[0x91bbcc,0xe3c6a4,0xbd8964,0x9e6852],night:[0x10162e,0x2b2344,0x252837,0x34355c],
 underground:[0x100e1d,0x302136,0x26262e,0x49455a],
};
const wrap=(x,l)=>((x%l)+l)%l;
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const mesh=(T,g,m)=>new T.Mesh(g,m);
/** @returns {{world:Scene,length:number,sample:Function}} */
export function buildRaceWorld(T,id=TRACKS[0].id){
 const t=TRACKS.find(q=>q.id===(typeof id==='object'?id?.id:id))||TRACKS[0], [sky,fog,ground,far]=pal[t.style], dark=['night','underground'].includes(t.style);
 const V=(x,y,z)=>new T.Vector3(x,y,z);
 const curve=new T.CatmullRomCurve3(t.p.map(([x,z,y=0])=>V(x,y,z)),true,'centripetal');
 curve.arcLengthDivisions=2300;curve.updateArcLengths();
 const length=curve.getLength(),N=Math.ceil(length/1.7), ds=length/N;
 // Smooth the control polygons over a short real distance, preserving long chicanes.
 const smooth=Array.from({length:N},(_,i)=>{
  const p=V(0,0,0);
  for(const [m,w] of [[-6,.09],[-3,.24],[0,.34],[3,.24],[6,.09]])p.addScaledVector(curve.getPointAt(wrap((i*ds+m*(t.id==='lavaux'?1.99:1.14))/length,1)),w);
  return p;
 });
 const cad=smooth.map((p,i)=>{
  const before=smooth[(i-1+N)%N],after=smooth[(i+1)%N];
  return {x:p.x,y:p.y,z:p.z,h:Math.atan2(after.x-before.x,after.z-before.z)};
 });
 function sample(s,lane=0){
   const u=wrap(s,length)/ds,j=Math.floor(u),frac=u-j;
   const a=cad[j%N],b=cad[(j+1)%N],h=a.h+delta(a.h,b.h)*frac;
   const d=delta(cad[(j-2+N)%N].h,cad[(j+3)%N].h)/(ds*5);
   const ramp=(cad[(j+1)%N].y-cad[(j-1+N)%N].y)/(ds*2);
   return {x:a.x+(b.x-a.x)*frac+Math.cos(h)*lane,y:a.y+(b.y-a.y)*frac,z:a.z+(b.z-a.z)*frac-Math.sin(h)*lane,h,bend:d,slope:Math.atan(ramp)};
 }
 const palette=trackArt(t.style);
 const accent=t.style==='pier'?0x5bc7cf:t.style==='snow'?0x395c88:t.style==='works'?0xe3a34d:t.style==='underground'?0xf18a60:0xd8484f;
 const world=new T.Scene();world.name=t.name;world.background=new T.Color(palette.sky);world.fog=new T.Fog(palette.low,dark?105:143,dark?393:514);
 const light=new T.HemisphereLight(dark?0xa4baff:0xe8f3ff,dark?0x43507d:0x9c8265,dark?1.85:2.18);world.add(light);
 const sun=new T.DirectionalLight(dark?0x9badee:0xfff1da,dark?1.7:2.52);sun.position.set(-92,115,-40);world.add(sun);
 const rim=new T.DirectionalLight(dark?t.tint:0xe0f4ff,dark?.68:.35);rim.position.set(65,24,64);world.add(rim);
 const mat=(c,r=.9)=>new T.MeshStandardMaterial({color:c,roughness:r});
 const plain=(c)=>new T.MeshBasicMaterial({color:c});
 const groundTex=roughSurface(T,'ground-'+t.style);groundTex.repeat.set(92,92);
 const floor=mesh(T,new T.PlaneGeometry(1300,1300),new T.MeshStandardMaterial({color:palette.soil,map:groundTex,roughness:.97}));floor.rotation.x=-Math.PI/2;floor.position.y=t.style==='pier'?-2.6:-1.8;world.add(floor);
 const asphalt=roughSurface(T,'asphalt',dark), gravel=roughSurface(T,'tarmac-verge',false);
 function ribbon(a,b,height,color,from=0,to=length,steps=N,cuts=1,kind='stripe'){
   const positions=[],colors=[],coords=[],faces=[],base=new T.Color(color),shade=new T.Color(),row=cuts+1;
   for(let i=0;i<=steps;i++){
    const s=from+(to-from)*i/steps;
    for(let j=0;j<=cuts;j++){
     const off=a+(b-a)*j/cuts,p=sample(s,off);
     const inside=Math.exp(-((Math.abs(off)-2.9)**2)/1.6);
     positions.push(p.x,p.y+height,p.z);
     coords.push(off/5,s/13);
     const f= .91+.038*Math.sin(s*.17+off*.24)+.026*Math.sin(s*.53-off*.31)-(kind==='asphalt'?.19*inside:0);
     shade.copy(base).multiplyScalar(f);colors.push(shade.r,shade.g,shade.b);
    }
    if(i)for(let j=0;j<cuts;j++){const k=(i-1)*row+j;faces.push(k,k+row,k+1,k+1,k+row,k+row+1);}
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));g.setIndex(faces);g.computeVertexNormals();
   const aMat=new T.MeshStandardMaterial({vertexColors:true,roughness:kind==='asphalt'&&dark?.54:.89,metalness:kind==='asphalt'&&dark?.15:0,side:T.DoubleSide,map:kind==='asphalt'?asphalt:kind==='gravel'?gravel:null,bumpMap:kind==='asphalt'?asphalt:null,bumpScale:kind==='asphalt'?.024:0});
   const o=mesh(T,g,aMat);o.name=kind==='asphalt'?'Asphalte texturé · traces de gomme':kind==='gravel'?'Accotements et zones de dégagement':'Marquages latéraux';world.add(o);
 }
 function terrainVerge(){
  const positions=[],cols=[],indices=[],uv=[], count=Math.ceil(length/5), nl=5;
  const looks={snow:[0xc0cfdb,0x8794a5,0xe6edf1],alps:[0x658073,0x86939a,0x4e616c],rock:[0xa77456,0xaa8969,0xd9b78f],vine:[0x87925e,0x887057,0x9e9a73]};
  const cs=(looks[t.style]||[palette.soil,0x888879,0x8d9473]).map(c=>new T.Color(c));
  for(const d of [-1,1]){
   let prev=null;
   for(let i=0;i<=count;i++){
    const s=i/count*length, center=sample(s), outer=sample(s,d*17);
    const reject=t.style==='pier'||t.id==='huit'&&Math.hypot(center.x,center.z)<43||cad.some((p,j)=>j%3===0&&Math.min(Math.abs(j*ds-s),length-Math.abs(j*ds-s))>35&&Math.hypot(p.x-outer.x,p.z-outer.z)<16.5);
    if(reject){prev=null;continue;}
    const group=positions.length/3;
    const wide=['snow','rock','alps','vine'].includes(t.style)?13:6.5;
    for(let n=0;n<nl;n++){
     const f=n/(nl-1), at=sample(s,d*(8.7+wide*f));
     const y=at.y*(1-f)-1.74*f-.07 + Math.sin(s/12+f*6)*.22*Math.sin(f*Math.PI);
     positions.push(at.x,y,at.z);uv.push(d*f*4,s*.11);
     const p=cs[n%3];const l=.86+.10*Math.sin(s*.105+n*.83)+.06*Math.sin(s*.38-n*6);
     cols.push(p.r*l,p.g*l,p.b*l);
    }
    if(prev!==null)for(let n=0;n<nl-1;n++){const a=prev+n,b=group+n;indices.push(a,b,a+1,a+1,b,b+1);}
    prev=group;
   }
  }
  if(!indices.length)return;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  const verge=mesh(T,g,new T.MeshStandardMaterial({vertexColors:true,roughness:.97,map:gravel,side:T.DoubleSide}));verge.name='Talus raccordés au relief';world.add(verge);
 }
 terrainVerge();
 ribbon(-W-.76,W+.76,-.054,t.style==='pier'?0x77828e:0x6d645e,0,length,N,2,'gravel');
 ribbon(-W,W,0,dark?0x464951:0x515258,0,length,N,10,'asphalt');
 ribbon(-W+.33,-W+.46,.024,dark?t.tint:0xfff3d5);
 ribbon(W-.46,W-.33,.024,dark?t.tint:0xfff3d5);
 const B={};
 function add(key,p,col,sx,sy,sz,ry=0,rz=0){(B[key]??=[]).push([p,col,sx,sy,sz,ry,rz]);}
 const box=(x,y,z,col,sx,sy,sz,h=0,key='box')=>add(key,{x,y,z},col,sx,sy,sz,h);
 const laneBox=(s,l,y,col,sx,sy,sz,key='box')=>{const p=sample(s,l);box(p.x,p.y+y,p.z,col,sx,sy,sz,p.h,key);};
 for(let s=0,j=0;s<length-1;s+=3.7,j++){
   const p=sample(s);
   if(Math.abs(p.bend)>.013||j%5===0)for(const side of [-1,1]){
     laneBox(s,side*(W-.83),.05,j%2?0xe7e2d2:accent,.52,.12,3.56);
   }
   if(t.street&&j%3===1)laneBox(s,0,.012,0xaaa0b0,.085,.017,1.82);
   if(Math.abs(p.bend)>.031)laneBox(s,(p.bend>0?-1:1)*(W+.27),-.026,j%2?t.tint:0xc7beb0,.45,.039,3.27);
   if(j%2===0)for(const side of [-1,1]){
     laneBox(s,side*(W+.76),.4,dark?0x5a5969:0x969ca4,.13,.65,.17);
     laneBox(s,side*(W+.67),.57,dark?0x454959:0xa6aab0,.12,.19,7.48);
   }
   if(j%8===0)for(const side of [-1,1]){
     laneBox(s,side*(W+1.1),.65,dark?t.tint:0xffeab2,.23,.13,.36,'lit');
     if(j%16===0){
       laneBox(s,side*(W+1.65),2.3,dark?0x51566a:0x667380,.13,4.6,.13);
       laneBox(s,side*(W+1.65),4.55,dark?0xb5c6ff:0xf9e9b6,.54,.12,.28,'lit');
     }
   }
   // Visible pillars under the raised loop / jetty.
   if(j%5===0&&p.y>4.5&&(t.style==='pier'||t.style==='alps'&&Math.hypot(p.x,p.z)>43))for(const side of [-1,1]){
     laneBox(s,side*4.95,(-p.y-1.75)/2,0x879199,1.0,p.y+1.7,1.0);
   }
 }
 // Marking of the opening grid, three staggered rows.
 for(let i=0;i<10;i++)for(let j=0;j<2;j++)laneBox(j*.67-.34,i*1.56-7,.018,(i+j)%2===0?0xe5eced:0x222530,1.56,.036,.67);
 for(let s=-5;s>=-38;s-=6.7)for(const side of [-1,1])for(const n of [-1,1])laneBox(s,side*2.4+n*1.18,.017,0xf4e7c6,.13,.029,2.35);
 function gantry(at,start){
   const p=sample(at);
   for(const side of [-1,1]){
    laneBox(at,side*9.08,2.6,0x47566b,.54,5.2,.58);
    laneBox(at,side*9.04,4.5,t.tint,.2,.72,.20,'lit');
   }
   laneBox(at,0,5.30,0x27334b,18.68,.76,.58);
   laneBox(at,.0,5.15,t.tint,17.3,.10,.63,'lit');
   if(start){
     for(let i=-4;i<=4;i++)laneBox(at,.43*i,5.28,i%2?0xffffff:t.tint,.26,.13,.63,'lit');
     if(typeof document!=='undefined'){
       const c=document.createElement('canvas');c.width=1024;c.height=104;
       const ctx=c.getContext?.('2d');
       if(ctx){ctx.fillStyle='#202a42';ctx.fillRect(0,0,1024,104);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.font='bold 50px system-ui';ctx.fillText(t.name.toUpperCase(),512,54,965);
         const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
         const ob=mesh(T,new T.PlaneGeometry(13.6,1.33),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));
         ob.position.set(p.x,p.y+6.16,p.z);ob.rotation.y=p.h;world.add(ob);
       }
     }
   }
 }
 gantry(0,true);gantry(length*.49,false);
 // Decorative turn arrows aligned to requested changing direction.
 for(let i=4;i<N;i+=8){
   const p=cad[i],b=sample(i*ds).bend;
   if(Math.abs(b)<.032)continue;
   const s=i*ds, side=b>0?-1:1;
   for(let k=0;k<3;k++){const pos=sample(s+k*2,side*(W+1.25));
     box(pos.x,pos.y+1.0,pos.z,0x212838,1.4,.77,.15,pos.h);
     for(const q of [-1,1])add('lit',{x:pos.x+q*.24*Math.cos(pos.h),y:pos.y+1.0+q*.14,z:pos.z-q*.24*Math.sin(pos.h)},t.tint,.62,.14,.16,pos.h,side*q*.49);
   }
 }
 const art=addRaceArt(T,world,t,sample,length,cad);
 const g={box:new T.BoxGeometry(1,1,1),lit:new T.BoxGeometry(1,1,1),pole:new T.CylinderGeometry(.31,.5,1,7),pine:new T.ConeGeometry(.5,1,9),leaf:new T.IcosahedronGeometry(.55,1),stone:new T.IcosahedronGeometry(.62,0)};
 const scratch=new T.Object3D(),c=new T.Color();
 for(const [k,list] of Object.entries(B)){
   const M=k==='lit'?plain(0xffffff):mat(0xffffff), batch=new T.InstancedMesh(g[k],M,list.length);
   list.forEach(([p,col,sx,sy,sz,h,roll],i)=>{scratch.position.set(p.x,p.y,p.z);scratch.scale.set(sx,sy,sz);scratch.rotation.set(0,h,roll);scratch.updateMatrix();batch.setMatrixAt(i,scratch.matrix);batch.setColorAt(i,c.setHex(col));});
   batch.computeBoundingSphere();world.add(batch);
 }
 return {world,length,sample,track:t,art};
}
