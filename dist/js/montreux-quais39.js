// Deux petites escales originales de Montreux. Les emprises n'empiètent ni sur la chaussée ni sur les accès existants.
export const MONTREUX_QUAI_PLACES={
 music:{name:'Scène des Rives',w:8,d:6,mark:'♪',color:'#695550',seeds:[[-78,379,-1.477],[-74,375,-1.477],[-99,454,-1.477],[-91,442,-1.477],[-113,538,1.477]]},
 terrace:{name:'Jardin des Notes',w:6.6,d:4.8,mark:'🌿',color:'#4b6b56',seeds:[[-91,438,-1.477],[-99,458,-1.477],[-117,538,1.477],[-105,498,-1.477],[-78,94,-1.477]]},
};
export const MONTREUX_BEATS=[1.55,2.32,3.08,3.88,4.72,5.51];
export const RHYTHM_WINDOW=.225;
export const goodMontreuxBeat=(t,i)=>Number.isFinite(t)&&Math.abs(t-MONTREUX_BEATS[i])<=RHYTHM_WINDOW;
const NOTES=[392,493.88,523.25,659.25,587.33,392];
const bb=p=>[Math.min(...p.map(q=>q[0])),Math.max(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[1]))];
function inside(poly,x,z){
 let hit=false;
 for(let n=0,j=poly.length-1;n<poly.length;j=n++){
  const[a,b]=poly[n],[c,d]=poly[j];
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
 }
 return hit;
}
function segment(x,z,[a,b,[bx,bz],w]){
 const u=bx-a,v=bz-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));
 const px=a+t*u,pz=b+t*v;
 return [Math.hypot(x-px,z-pz),px,pz,w];
}
function frame(x,z,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return (u,v)=>[x+u*c+v*s,z-u*s+v*c];
}
const finite=v=>typeof v==='number'&&Number.isFinite(v);
export function planMontreuxQuais39(sc){
 if(sc?.id!=='montreux'||!sc.floor||!sc.hAt)return [];
 const roads=(sc.roadsD||[]).flatMap(r=>(r.p||[]).slice(1).map((b,i)=>[...r.p[i],b,Math.max(1,(+r.w||3)/2)+.54]));
 if(!roads.length)return [];
 const buildings=(sc.solids||[]).map(o=>o.poly?.length>=3?{...o,bb:o.bb||bb(o.poly)}:o);
 const lots=(sc.pocketParking||[]).filter(p=>Array.isArray(p)&&p.length>=3).map(p=>({p,bb:bb(p)}));
 const reserves=[
   ...(sc.terraces?.reserve||[]),...(sc.extraFurnitureReserve||[]),...(sc.pocketReserve||[]).map(o=>[o.x,o.z,o.r]),
   ...(sc.signals?.plan||[]).map(o=>[o.x,o.z,5]),...(sc.streetBays||[]).map(o=>[...o.center,3]),
   ...(sc.map?.icons||[]).map(o=>[o.x,o.z,o.big?4.5:2.8]),...(sc.riv?.givers||[]).map(o=>[o.x,o.z,5]),
   sc.park?.p?[sc.park.p[0],sc.park.p[1],21]:[-45,224,19],
 ];
 const land=(x,z)=>(sc.hAt(x,z)??0)>.35&&finite(sc.floor(x,z));
 const free=(x,z)=>{
  if(!land(x,z))return false;
  if(buildings.some(o=>o.poly?o.bb&&x>=o.bb[0]-.25&&x<=o.bb[1]+.25&&z>=o.bb[2]-.25&&z<=o.bb[3]+.25&&[[0,0],[.32,0],[-.32,0],[0,.32],[0,-.32]].some(([dx,dz])=>inside(o.poly,x+dx,z+dz)):
  o.r?Math.hypot(x-o.x,z-o.z)<o.r+.31:Math.abs(x-o.x)<o.hw+.31&&Math.abs(z-o.z)<o.hd+.31))return false;
  return true;
 };
 const drive=(x,z)=>lots.some(o=>x>=o.bb[0]&&x<=o.bb[1]&&z>=o.bb[2]&&z<=o.bb[3]&&inside(o.p,x,z));
 const take=[];
 for(const [key,cfg] of Object.entries(MONTREUX_QUAI_PLACES)){
  const combos=[[0,0],[-2,0],[2,0],[0,2],[0,-2],[-4,0],[4,0],[0,4],[0,-4],[-3,3],[3,-3]];
  seed: for(const [ox,oz,yaw] of cfg.seeds)for(const[dx,dz] of combos){
   const x=ox+dx,z=oz+dz,loc=frame(x,z,yaw);
   if(reserves.some(([a,b,r])=>Math.hypot(a-x,b-z)<(r||0)+Math.hypot(cfg.w,cfg.d)*.5+1.0))continue;
   const nearby=roads.filter(([a,b,[c,d]])=>x>=Math.min(a,c)-21&&x<=Math.max(a,c)+21&&z>=Math.min(b,d)-21&&z<=Math.max(b,d)+21);
   let lo=Infinity,hi=-Infinity,fail=!nearby.length;
   const hw=cfg.w/2,hd=cfg.d/2,nx=Math.ceil(cfg.w/.75),nz=Math.ceil(cfg.d/.75);
   for(let i=0;i<=nx&&!fail;i++)for(let j=0;j<=nz;j++){
    const[A,B]=loc(-hw+cfg.w*i/nx,-hd+cfg.d*j/nz);
    if(!free(A,B)||drive(A,B)||nearby.some(r=>{const q=segment(A,B,r);return q[0]<q[3];})){fail=true;break;}
    const y=sc.floor(A,B);lo=Math.min(lo,y);hi=Math.max(hi,y);
   }
   if(fail||hi-lo>.54)continue;
   const entry=loc(0,hd-.30),stand=loc(0,key==='music'?.25:.30);
   const [ex,ez]=entry;
   const access=nearby.map(r=>segment(ex,ez,r)).sort((a,b)=>a[0]-b[0]).find(([d,px,pz])=>{
    if(d>16)return false;
    for(let t=0;t<1;t+=.10){
     const ax=ex+(px-ex)*t,az=ez+(pz-ez)*t;
     if(!free(ax,az))return false;
    }
    return true;
   });
   if(!access)continue;
   const path=access.slice(1,3);
   const from=sc.landmarks?.marche||sc.landmarks?.debarcadere||[sc.door?.x,sc.door?.z];
   if(sc.map?.graph?.route&&from.every(finite)&&!sc.map.graph.route(...from,...entry))continue;
   const footprint=[loc(-hw,-hd),loc(hw,-hd),loc(hw,hd),loc(-hw,hd)];
   take.push({key,x,z,yaw,loc,entry,stand,footprint,access:path,grade:hi-lo,...cfg});
   reserves.push([x,z,Math.hypot(cfg.w,cfg.d)*.5+1.1]);
   break seed;
  }
 }
 return take;
}
function musicSound(tune,start=false){
 try {
  if(!start&&!musicSound.ac)return;
  const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return;
  const ac=musicSound.ac||(musicSound.ac=globalThis.__lzac||new C());
  if(ac.state==='suspended')ac.resume()?.catch(()=>{});
  const osc=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime;
  osc.type='sine';osc.frequency.value=tune;
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.06,t+.024);gain.gain.exponentialRampToValueAtTime(.001,t+.25);
  osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+.255);
 }catch{}
}
export function installMontreuxQuais39(T,sc,{label}={}){
 if(!sc?.g)return null;
 if(sc.montreuxQuais39!==undefined)return sc.montreuxQuais39;
 const places=planMontreuxQuais39(sc);if(!places.length)return sc.montreuxQuais39=null;
 const group=new T.Group();group.name='Montreux · Les Notes du Quai';sc.g.add(group);
 const mats=new Map(),m=c=>{if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.86}));return mats.get(c);};
 const rows=[],shape=new T.Object3D(),color=new T.Color();
 const lawn=0x779068,wood=0x90694f,bronze=0xa1815c,shade=0x445d54,stone=0xa49b82,green=0x54734c;
 const state={group,places,reserve:places.map(p=>[p.x,p.z,Math.hypot(p.w,p.d)*.5+1]),music:null};
 function fx(P,u,v,h){
  const [x,z]=P.loc(u,v);return new T.Vector3(x,sc.floor(x,z)+h,z);
 }
 function box(P,u,v,w,d,h,col,y=0,a=0,tilt=0){
  rows.push({position:fx(P,u,v,y+h/2),scale:[w,h,d],turn:P.yaw+a,col,tilt});
 }
 function plot(P,col,w,d,u,v,lift,shade){
  const geo=new T.PlaneGeometry(w,d,Math.ceil(w/.48),Math.ceil(d/.48)).rotateX(-Math.PI/2);
  const pos=geo.attributes.position,clr=new Float32Array(pos.count*3),C=new T.Color();
  for(let i=0;i<pos.count;i++){
    const cx=pos.getX(i),cz=pos.getZ(i),p=fx(P,cx+u,cz+v,lift);
    const delta=shade?.(cx,cz)??0;C.set(col).offsetHSL(0,0,delta);clr.set([C.r,C.g,C.b],i*3);pos.setXYZ(i,p.x,p.y,p.z);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(clr,3));geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.93}));mesh.receiveShadow=true;group.add(mesh);
 }
 const obstruction=(P,u,v,w,d,h)=>{
  const [x,z]=P.loc(u,v),y0=sc.floor(x,z),poly=[P.loc(u-w/2,v-d/2),P.loc(u+w/2,v-d/2),P.loc(u+w/2,v+d/2),P.loc(u-w/2,v+d/2)];
  sc.solids?.push({x,z,y0,top:y0+h,poly,bb:bb(poly),hw:w,hd:d});
 };
 function bench(P,u,v,a=0){
  box(P,u,v,1.35,.31,.092,wood,.41,a);
  for(const j of [-1,1])box(P,u+j*.42*Math.cos(a),v-j*.42*Math.sin(a),.11,.28,.40,shade,.025,a);
  box(P,u+.16*Math.sin(a),v+.16*Math.cos(a),1.35,.059,.29,wood,.52,a);
  // Seats at the perimeter; the open central entry is never included.
  if(Math.abs(a)<.01)obstruction(P,u,v,1.35,.39,.81);
 }
 function pot(P,u,v,w=.67,d=.57){
  box(P,u,v,w,d,.28,stone,.025);
  box(P,u,v,w+.02,d+.02,.033,bronze,.289);
  for(let i=0;i<5;i++){
   const a=i*Math.PI*2/5;
   box(P,u+w*.23*Math.cos(a),v+d*.22*Math.sin(a),.22,.19,.19,[green,0x6e8050,0x708958][i%3],.32+i%2*.045,a,.15);
  }
  for(let i=0;i<3;i++)box(P,u+(i-1)*w*.20,v,.066,.062,.060,i===1?0xcfa07a:0xd4bf7d,.56,i/3);
  obstruction(P,u,v,w,d,.33);
 }
 for(const P of places){
  const {name,key,w,d}=P;
  if(key==='music'){
   plot(P,0xa09a87,w,d,0,0,.044,(x,z)=>.012*Math.sin(2.1*x+Math.sin(z*2))*Math.cos(2.6*z));
   plot(P,0x9b785c,5.05,2.17,0,-1.25,.057,(x,z)=>Math.sin(x*37)*.022);
   for(const u of [-3.45,3.45]){
    pot(P,u,-2.18);
    bench(P,u- Math.sign(u)*.15,1.68);
    box(P,u*.87,-1.94,.092,.09,2.56,shade,.042);
    obstruction(P,u*.87,-1.94,.14,.14,2.6);
   }
   box(P,0,-1.94,6.15,.095,.12,shade,2.52);
   for(let i=0;i<10;i++){
    const u=-2.82+i*.626;
    box(P,u,-1.97,.17,.31,.075,0x71766a,2.64);
    box(P,u,-1.79,.048,.045,.05,0xbd9d75,2.48);
   }
   const backing=-2.52;
   box(P,0,backing,5.08,.086,1.38,shade,.09);
   obstruction(P,0,backing,5.1,.18,1.48);
   for(let i=0;i<24;i++)box(P,-2.39+i*.207,backing+.061,.062,.040,1.37,i%5===0?0xa78969:0x876b55,.09);
   box(P,0,-1.01,1.91,.49,.47,0x444f4a,.056); // cabinet compact sans câble traversant
   obstruction(P,0,-1.01,1.91,.49,.54);
   const pads=[];
   for(let i=0;i<6;i++){
    const u=-.74+i*.295;
    const o=new T.Mesh(new T.BoxGeometry(.204,.39,.062),m(0xc19564).clone());
    o.position.copy(fx(P,u,-.99,.56));o.rotation.set(-Math.PI/2,P.yaw,0,'YXZ');
    o.material.emissive.setHex(0x7e6e50);o.material.emissiveIntensity=.035;group.add(o);pads.push(o);
   }
   state.music={pads,place:P,time:0,next:0,hits:0,best:0,cd:0,mode:'idle',alert:-1};
  }else{
   plot(P,0xafa086,w,d,0,0,.043,(x,z)=>Math.sin(x*14)*Math.sin(z*10)*.011);
   plot(P,lawn,2.28,1.26,-1.58,-1.16,.057);
   plot(P,lawn,2.28,1.26,1.58,-1.16,.057);
   for(const u of [-2.61,2.61]){pot(P,u,-1.53,.79,.67);bench(P,u*.76,-.70);}
   box(P,0,-1.07,.56,.54,.064,wood,.62);
   box(P,0,-1.07,.073,.081,.63,shade,.02);
   obstruction(P,0,-1.07,.53,.49,.68);
   for(const u of [-2.94,2.94])box(P,u,0,.14,3.92,.093,bronze,.045);
   for(const u of [-1.81,1.81])box(P,u,2.10,2.21,.107,.082,stone,.035);
  }
  if(label){const s=label(name,'#f8e9d0',P.color,key==='music'?3.8:3.3);s.position.copy(fx(P,key==='music'?0:-2.06,key==='music'?-2.45:-1.86,key==='music'?1.67:1.12));group.add(s);}
  const [x,z]=P.entry;sc.map?.icons?.push({id:'montreux-quai39-'+key,x,z,t:P.mark,col:P.color,name,big:true});
 }
 const decor=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0xffffff,roughness:.85}),rows.length);
 decor.name='Bois, pierre et plantations · Montreux';decor.receiveShadow=true;
 for(const [i,r] of rows.entries()){
  shape.position.copy(r.position);shape.rotation.set(0,r.turn,r.tilt,'YXZ');shape.scale.set(...r.scale);shape.updateMatrix();
  decor.setMatrixAt(i,shape.matrix);decor.setColorAt(i,color.setHex(r.col));
 }
 decor.instanceMatrix.needsUpdate=true;decor.instanceColor.needsUpdate=true;decor.computeBoundingSphere();group.add(decor);
 return sc.montreuxQuais39=state;
}
function setPad(q,i,mode){
 if(q.alert===i&&q.alertMode===mode)return;
 q.alert=i;q.alertMode=mode;
 q.pads.forEach((o,n)=>{
  const good=n===i&&mode==='beat',wait=n===i&&mode==='wait';
  o.material.color.setHex(good?0x98b583:wait?0xdcb583:0xb69164);
  o.material.emissiveIntensity=good?.29:wait?.08:.035;
 });
}
function parkOff(q){
 q.mode='idle';q.time=0;q.next=0;q.hits=0;q.cd=0;setPad(q,-1,'idle');
}
export function clearMontreuxQuais39(sc){const q=sc?.montreuxQuais39?.music;if(q&&q.mode!=="idle")parkOff(q);}
export function tickMontreuxQuais39(sc,A,dt,audio=musicSound){
 const q=sc?.montreuxQuais39?.music,p=A?.pl;
 if(!q||!p||!finite(dt)||dt<=0)return false;
 const [x,z]=q.place.stand,d=Math.hypot(p.x-x,p.z-z);
 if(p.fly||p.car||A.inside?.()||d>2.30||Math.abs((p.y??sc.floor(x,z))-sc.floor(x,z))>2.1){
  if(q.mode!=='idle')parkOff(q);
  return false;
 }
 if(A.busyUI?.()||!A.prompt)return false;
 if(q.mode==='idle'){
  A.prompt('<b>E</b> Scène des Rives · suivre le rythme',()=>{
   if(q.mode!=='idle')return;
   q.mode='taps';q.time=0;q.next=0;q.hits=0;q.cd=0;setPad(q,0,'wait');
   A.toast?.('Six notes. Appuie sur Action au moment indiqué.');audio(329.63,true);
  });
  return true;
 }
 q.time+=Math.min(dt,.1);q.cd=Math.max(0,q.cd-Math.min(dt,.1));
 while(q.next<MONTREUX_BEATS.length&&q.time>MONTREUX_BEATS[q.next]+RHYTHM_WINDOW)q.next++;
 if(q.next>=MONTREUX_BEATS.length){
  if(q.time<MONTREUX_BEATS.at(-1)+.25)return true;
  q.best=Math.max(q.best,q.hits);
  A.toast?.('Scène des Rives · '+q.hits+'/6 · meilleur passage '+q.best+'/6');
  parkOff(q);return true;
 }
 const thisNote=q.next,ready=goodMontreuxBeat(q.time,thisNote);
 setPad(q,thisNote,ready?'beat':'wait');
 const until=MONTREUX_BEATS[thisNote]-q.time;
 const blocks='●'.repeat(q.hits)+'○'.repeat(6-q.hits);
 const text=ready?'MAINTENANT !':until>.37?'Attends la note':'Prépare-toi…';
 A.prompt('<b>E</b> '+text+' · '+blocks,()=>{
  if(q.mode!=='taps'||q.next!==thisNote||q.cd>0)return;
  if(!goodMontreuxBeat(q.time,thisNote)){q.cd=.075;return;}
  q.cd=.20;q.hits++;q.next++;
  audio(NOTES[thisNote],false);
 });
 return true;
}
