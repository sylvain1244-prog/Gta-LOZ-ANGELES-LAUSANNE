import {THREE} from './core.js';
import {addInteriorDef,addInterior,INT,IH} from './interiors.js';
import {shopDoor} from './shops-riviera.js';
import {makeCar,MODELS} from './vehicle.js';
import {dressAutoToledo} from './atelier-glb.js';

const ROOMS=new Map(),ENTRIES=new Map();
const DB={
 lausanne:{name:'Lausanne · Flon',tone:0x4b889e,seller:'Marco',at:['flon','riponne'],off:[[-39,24],[54,-12]]},
 ouchy:{name:'Ouchy',tone:0x60a590,seller:'Milo',at:[[48,-94],[-152,-121]]},
 cff:{name:'Lausanne · Gare',tone:0x387677,seller:'Maya',at:[[-119,504],[-135,454]]},
 vevey:{name:'Vevey',tone:0x578d76,seller:'Lina',at:['gare','grand_place']},
 montreux:{name:'Montreux',tone:0x9b6c77,seller:'Hugo',at:['marche','gare']},
 villeneuve:{name:'Villeneuve',tone:0xbd925e,seller:'Nino',at:['gare','grand_rue']},
};
const metal=0x272c32,oak=0x754b2e,cognac=0x925230,seam=0xb07853;
const b=(R,x,y,z,w,h,l,c,solid=false)=>IH.box(R,w,h,l,c,x,y,z,{r:.52,ei:.10},solid);
const nameFor=(d,mode)=>'Auto-Toledo · '+d.name+' · '+(mode==='buy'?'Achat':'Tuning');
const ido=(zone,mode)=>'toledo_'+zone+'_'+mode;
const co=(e,type)=>({id:e.id,x:e.x,z:e.z,t:type==='buy'?'🚘':'🔧',col:type==='buy'?'#186182':'#825018',name:e.name,big:true});
export const getToledoDoor=id=>ENTRIES.get(id);
export const toledoDoors=(zone)=>ROOMS.get(zone)||[];
function art(R,text,x,y,z,w,h){
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:IH.signTex(text),toneMapped:false}));
 m.position.set(x,y,z);R.g.add(m);return m;
}
function desk(R,d){
 // Le bureau et le salon du premier Auto-Toledo : mêmes matériaux, mobilier et disposition.
 const bx=-2.42,bz=-2.05;
 b(R,bx,.77,bz,2.28,.12,.91,oak,true);
 b(R,bx,.02,bz-.27,2.12,.75,.13,metal);
 for(const s of [-1,1])b(R,bx+s*1.04,.015,bz,.10,.77,.73,metal);
 b(R,bx,.69,bz+.47,2.00,.035,.025,d.tone);
 b(R,bx+.59,.90,bz-.20,.54,.31,.050,metal);
 b(R,bx+.59,.93,bz-.166,.47,.228,.009,0x6ca6b2);
 b(R,bx+.57,.883,bz+.045,.31,.024,.125,0x15212b);
 for(let i=0;i<4;i++){const q=b(R,bx-.50+i*.115,.894+i*.005,bz+.125-i*.051,.25,.004,.33,0xebe1c8);q.rotation.y=-.42+i*.22;}
 b(R,bx-.09,.901,bz+.20,.15,.011,.015,metal);
 IH.cyl(R,.052,.104,0xd1b897,bx+.96,.89,bz+.17,{ei:.12});
 b(R,-5.44,.005,.68,2.76,.03,3.10,0x3e4d55);
 b(R,-5.48,.15,-.48,2.52,.43,.95,cognac,true);
 b(R,-5.48,.56,-.89,2.54,.59,.20,cognac);
 for(const a of [-1,1])b(R,-5.48+a*1.18,.48,-.43,.22,.25,.90,cognac);
 for(const a of [-.75,0,.75])b(R,-5.48+a,.55,-.30,.66,.13,.54,seam);
 for(const a of [-.63,.66])b(R,-5.48+a,.71,-.68,.28,.27,.11,0xd0b596).rotation.z=a*.26;
 b(R,-5.43,.42,.88,1.41,.085,.65,oak,true);
 for(const a of [-.62,.62])for(const g of [-.25,.25])b(R,-5.43+a,.02,.88+g,.039,.42,.039,metal);
 b(R,-5.10,.512,.95,.28,.018,.22,0xddd2b7).rotation.y=.16;
 IH.plant(R,-6.55,2.04,.72);
 for(let i=0;i<14;i++)b(R,-6.90+i*.125,.03,-3.34,.075,2.6,.055,oak);
 b(R,-3.17,1.20,-3.42,7.33,.11,.045,d.tone);
 art(R,'AUTO-TOLEDO',-2.55,2.47,-3.38,3.5,.74);
}
function dress(R,d,mode,A){
 desk(R,d);
 const x1=2.98,z1=-.93;
 for(const x of [-3.2,2.9])for(const z of [-4.8,2.9]){
  b(R,x,R.H-.19,z,3.8,.11,.16,0xe3e5dd);
  const key=new THREE.PointLight(x>0?0xffe2ac:d.tone,17,11);key.position.set(x,R.H-.32,z);R.g.add(key);
 }
 art(R,mode==='buy'?'ESPACE LIVRAISON':'RÉVISION · PEINTURE',3.4,2.6,-R.hd+.07,4.3,.62);
 IH.npc(R,IH.LK({skin:d.seller==='Lina'?3:2,body:d.seller==='Lina'?1:0,beard:d.seller==='Lina'?0:1,hair:2,outfit:3}),-2.42,-2.95,0,'idle');
 if(mode==='tune'){
  for(const s of [-1,1]){
   b(R,x1+s*1.69,0,z1,.30,2.9,.42,d.tone,true);b(R,x1+s*1.69,0,z1,.46,.07,2.57,metal);
   b(R,x1+s*.81,.76,z1,.48,.12,4.65,0x565f65);
   for(const dz of [-2.1,2.1])b(R,x1+s*.88,.50,z1+dz,.37,.41,.30,0x2e323c);
  }
  art(R,'POSTE 01',5.94,1.9,-2.70,1.72,.39).rotation.y=-Math.PI/2;
  const rack=b(R,6.17,0,-2.8,.61,1.7,2.3,0x39454b,true);
  for(let j=0;j<3;j++)b(R,5.82,.39+j*.47,-2.8,.075,.14,2.30,j%2?d.tone:0x814d38);
 }else{
  const disc=IH.cyl(R,2.7,.15,0x333c42,x1,0,z1,{ei:.14},true);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(2.57,.024,7,56).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:d.tone}));ring.position.set(x1,.16,z1);R.g.add(ring);
  // La plateforme est ronde : huit bandes de collision, pas une boîte qui bouche le passage.
  R.solids.pop();
  for(let i=-3;i<=3;i++){const z=i*.7,r=Math.sqrt(2.67**2-z**2);R.solids.push([x1-r-.16,x1+r+.16,z1+z-.40,z1+z+.40]);}
 }
 const top=new THREE.Group();top.position.set(x1,mode==='buy'?.18:.88,z1);R.g.add(top);
 let preview=null;
 R.setToledoPreview=(kind,col)=>{
   if(preview?.kind===kind&&preview.col===col)return;
   if(preview){top.remove(preview.m.g);preview.m.paint?.dispose?.();}
   const m=makeCar(MODELS[kind]?kind:'valmont',col);m.g.traverse(o=>o.castShadow=false);top.add(m.g);preview={kind,col,m};
 };
 R.onEnter=()=>{if(!preview)R.setToledoPreview(mode==='buy'?'bg_chiron':'fd_mustang',d.tone);};
 if(mode==='buy')R.tick=dt=>top.rotation.y+=dt*.27;
 R.acts=[{at:[-2.42,-.64],txt:mode==='buy'?'parler à '+d.seller+' · Collection 3D':'parler à '+d.seller+' · Carrosserie et modifications',
  run:()=>{if(mode==='buy')A.openDealer(R.id);else A.openToledoTuning(R);}}];
 try{dressAutoToledo(R,mode);}catch(e){console.warn('atelier GLB',e);}
 if(mode==='tune'){art(R,'DOCKS DE MINUIT',-2.55,2.04,-3.375,2.9,.40);R.acts.push({at:[-.55,.8],txt:'inscriptions · course clandestine',run:()=>A.openRacing?.('street')});}
}
export function installToledoHall(A,zone,sc,places={}){
 const d=DB[zone];if(!d)return [];
 if(ROOMS.has(zone))return ROOMS.get(zone);
 const used=[],claimed=[];
 for(const [i,mode] of ['buy','tune'].entries()){
  const id=ido(zone,mode),name=nameFor(d,mode),r=d.at[i],p=Array.isArray(r)?r:places[r]??sc?.spawn;
  if(!p)continue;
  const point=Array.isArray(p)?p:[p.x,p.z];if(!point.every(Number.isFinite))continue;
  if(!sc&&d.off){point[0]+=d.off[i][0];point[1]+=d.off[i][1];}
  const existing=INT.list.filter(R=>R.zone===zone);
  let door=sc?(shopDoor(sc,point,existing,claimed)||shopDoor(sc,point,existing,[])):null;
  if(sc&&!door&&sc.spawn)door=shopDoor(sc,[sc.spawn.x,sc.spawn.z],existing,claimed);
  if(sc&&!door)continue;
  if(door?.b)claimed.push(door.b);
  const POI=co({id,x:0,z:0,name},mode);
  addInteriorDef({id,name,zone,recall:true,hw:7.15,hd:6.38,H:3.75,floor:0x333a3b,wall:0x293237,ceil:0x3b4448,
    poi:POI.t,build:R=>dress(R,d,mode,A)});
  const R=addInterior(id,door,{x:point[0],z:point[1]},118);
  if(!R)continue;
  if(sc)sc.g.add(R.out);
  R.toledoMode=mode;
  const span=sc?(sc.carRoad?.(R.x,R.z)??null):A.snapToCarRoad(R.x,R.z);
  const base=span&&Number.isFinite(span.x)?{x:span.x,z:span.z,h:span.h??0}:null;
  ENTRIES.set(R.id,{id:R.id,name:R.name,sub:'Collection Auto-Toledo · 52 véhicules',get spawn(){return base&&!A.carNear?.(base.x,base.z,3)?base:findDelivery(A,R,sc);},zone});
  if(sc?.map&&!sc.map.icons.some(q=>q.id===R.id))sc.map.icons.push(co(R,mode));
  used.push(R);
 }
 if(used.length)ROOMS.set(zone,used);
 return used;
}
function findDelivery(A,R,sc){
 const road=sc?.roadsD;
 if(road){
  let best=null,bd=100;
  for(const r of road){
   if((r.w||0)<4.8||/foot|path|steps|pedestrian|cycle|rail/.test(r.k||''))continue;
   for(let i=1;i<(r.p?.length||0);i++){
    const [ax,az]=r.p[i-1],[bx,bz]=r.p[i],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);if(len<4)continue;
    const t=Math.max(.1,Math.min(.9,((R.x-ax)*dx+(R.z-az)*dz)/(len*len)));
    for(const s of [-1,1]){
     const x=ax+dx*t+s*dz/len*(r.w||5)*.24,z=az+dz*t-s*dx/len*(r.w||5)*.24,dd=Math.hypot(x-R.x,z-R.z);
     if(dd<7||dd>=bd||sc.hAt(x,z)<.28||A.carNear?.(x,z,3))continue;
     best={x,z,h:Math.atan2(dx,dz)};bd=dd;
    }
   }
  }
  if(best)return best;
 }
 return {x:R.x+R.nx*5,z:R.z+R.nz*5,h:Math.atan2(R.nx,R.nz)};
}
