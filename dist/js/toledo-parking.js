// Parkings Auto-Toledo, hors des cheminements piétons et des chaussées.
// Les coordonnées sont celles des scènes locales, jamais des coordonnées IRL.
import { THREE, scene } from './core.js';
import { W, groundAt, solidAt } from './world.js';
import { CARS, MODELS, spawnCar, placeCar } from './vehicle.js';
import { trCur, label } from './trains.js';
import { PEDS } from './npc.js';

export const TOLEDO_PARKINGS = Object.freeze({
  ouchy: [{id:'m2', name:'Parking · Ouchy-Olympique', x:45, z:-66, heading:0,
    fleet:['citadine','at_alpine_a110','bg_chiron','at_suzuki_jimny'], ink:'#72bdf4'}],
  lausanne: [
    {id:'flon', name:'Parking · Le Flon', x:-172, z:101, heading:255, fleet:['valmont','amg_one_3d','at_countach_lpi','at_suzuki_jimny'], ink:'#82aaf1'},
    {id:'riponne', name:'Parking · Riponne', x:-76, z:-158, heading:330, fleet:['citadine','ford_gt_3d','argent_rs','at_panigale'], ink:'#82aaf1'},
  ],
  vevey: [{id:'gare', name:'Parking · P+Rail Vevey', x:40, z:-54, heading:141, surveyed:true,
    fleet:['valmont','p1_3d','at_alpine_a110','at_panigale'], ink:'#78c3ad'}],
  montreux: [{id:'gare', name:'Parking · de la gare · Belmont', x:89, z:-51, heading:120,
    fleet:['citadine','valkyrie_3d','at_countach_lpi','c8_z06_3d'], ink:'#bf9cdb'}],
  villeneuve: [{id:'gare', name:'Parking · P+Rail Villeneuve', x:-11, z:-65, heading:0,
    fleet:['at_suzuki_jimny','valmont','viper_acr_3d','at_panigale'], ink:'#e4bd84'}],
});
const IN = 105, OUT = 156;
const lotsByZone = new Map();
let zone, active = [];
const cars = new Set();
const current = () => trCur()?.id || 'lausanne';
const H = x => x * Math.PI / 180;

// Ligne espacée de 3,9 m : une vraie allée de manœuvre reste libre du côté de la sortie.
export function parkingSlots(lot) {
  const h=H(lot.heading), vx=Math.cos(h), vz=-Math.sin(h), step=3.9;
  return lot.fleet.map((kind,i)=>{
    const m=(i-(lot.fleet.length-1)*.5)*step;
    return {kind,x:lot.x+m*vx,z:lot.z+m*vz,h,i};
  });
}
function height(x,z,sc) { return sc ? sc.floor(x,z) : groundAt(x,z); }
function dry(x,z,sc) { const y=height(x,z,sc); return Number.isFinite(y) && (!sc?.hAt || (sc.hAt(x,z) ?? 0) >= .4); }
function clearSpot(slot,sc,M) {
  const fx=Math.sin(slot.h), fz=Math.cos(slot.h);
  const halfW=Math.max(.82, (M.wid||1.7)*.5+.23), halfL=Math.max(1.25,(M.len||4.5)*.5+.22);
  let lo=Infinity,hi=-Infinity;
  for(const u of [-halfW,0,halfW])for(const v of [-halfL,0,halfL]){
    const x=slot.x+fz*u+fx*v,z=slot.z-fx*u+fz*v,y=height(x,z,sc);
    if(!dry(x,z,sc)||solidAt(x,z,y+.75))return false;
    lo=Math.min(lo,y);hi=Math.max(hi,y);
  }
  return hi-lo<1.40;
}
function pavedRect(q,sc,u0,v0,u1,v1,rise,meshMat,g){
  const h=H(q.heading),s=Math.sin(h),c=Math.cos(h),pos=[];
  // Subdiviser : le marquage ne disparaît pas dans les bosses du relief swisstopo.
  const nx=Math.max(1,Math.ceil((u1-u0)/1.4)), nz=Math.max(1,Math.ceil((v1-v0)/1.4));
  const at=(u,v)=>{const x=q.x+c*u+s*v,z=q.z-s*u+c*v,y=height(x,z,sc);return [x,(y??0)+rise,z];};
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const a=u0+(u1-u0)*i/nx,b=u0+(u1-u0)*(i+1)/nx,m=v0+(v1-v0)*j/nz,n=v0+(v1-v0)*(j+1)/nz;
    const A=at(a,m),B=at(b,m),C=at(a,n),D=at(b,n); pos.push(...A,...C,...B,...B,...C,...D);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,meshMat);m.receiveShadow=true;g.add(m);
}
function buildLot(q,sc){
  const g=new THREE.Group();g.name=q.name;(sc?.g || scene).add(g);
  // Vevey's lines are painted by its surveyed station district. Keep the fleet,
  // not a second rectangle overlapping the real parking polygon.
  if(q.surveyed&&sc?.veveyGare)return {...q,g,sc,slots:parkingSlots(q),occupied:new Map(),claimed:new Set()};
  const ground=new THREE.MeshStandardMaterial({color:0x424a4b,roughness:.98,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3});
  const white=new THREE.MeshBasicMaterial({color:0xe0ddb6,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-5});
  const blue=new THREE.MeshBasicMaterial({color:0x5189ba,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-5});
  const half=q.fleet.length*3.9*.5;
  pavedRect(q,sc,-half-.3,-3.08,half+.3,5.10,.044,ground,g);
  for(let i=0;i<=q.fleet.length;i++){
    const u=(i-q.fleet.length*.5)*3.9;
    pavedRect(q,sc,u-.07,-2.72,u+.07,2.68,.067,white,g);
  }
  pavedRect(q,sc,-half,-2.75,half,-2.60,.069,white,g);
  for(let i=0;i<q.fleet.length;i++){
    const u=(i-(q.fleet.length-1)*.5)*3.9;
    pavedRect(q,sc,u-.68,-2.35,u+.68,-2.23,.068,blue,g);
  }
  const a=H(q.heading),xx=q.x-Math.cos(a)*(half+.15),zz=q.z+Math.sin(a)*(half+.15),yy=height(xx,zz,sc);
  const pin=new THREE.Mesh(new THREE.CylinderGeometry(.04,.065,2.65,7),new THREE.MeshStandardMaterial({color:0x667782,roughness:.5,metalness:.65}));
  pin.position.set(xx,yy+1.33,zz);g.add(pin);
  const sign=label('P  ·  '+q.name.replace(/^Parking · /,''),'#fbf6ed','rgba(24,68,131,.95)',3.6);
  sign.position.set(xx,yy+2.7,zz);g.add(sign);
  return {...q,g,sc,slots:parkingSlots(q),occupied:new Map(),claimed:new Set()};
}
// A few visible everyday cars in the existing painted bays; no duplicate pavement.
export function streetParkingBays(bays, exclude){
  const selected=[];
  for(const b of bays||[]){
    if(b.g3taxi||!b.edge||b.grade>.48||!/^(residential|tertiary|living_street|service)$/.test(b.edge.r?.k||''))continue;
    const [x,z]=b.center;
    if(exclude.some(l=>Math.hypot(x-l.x,z-l.z)<22)||selected.some(l=>Math.hypot(x-l.x,z-l.z)<16))continue;
    const {u,v}=b.edge;
    selected.push({x,z,heading:Math.atan2(u,v)*180/Math.PI});
    if(selected.length===3)break;
  }
  return selected;
}
function streetLot(q,sc,i){
  const kind=i===1?'valmont':'citadine',h=H(q.heading);
  return {...q,id:'rue_'+i,sc,slots:[{kind,x:q.x,z:q.z,h,i:0,col:[0x9da3ab,0x294d5f,0x944b40][i]}],occupied:new Map(),claimed:new Set()};
}
function remove(c,pl){
  if(c === pl?.car) return;
  c.g.removeFromParent();
  const i=CARS.indexOf(c); if(i>=0)CARS.splice(i,1);
  cars.delete(c);
}
function local(c,q){return Math.hypot(c.x-q.x,c.z-q.z)<3.60&&Math.abs(c.y-q.y)<3;}
function meetsPed(slot,sc,M,y){
  const f=Math.sin(slot.h),g=Math.cos(slot.h);
  const near=ped=>{
    const py=ped.hm?.g.position.y??ped.y??y;
    if(!Number.isFinite(ped.x)||!Number.isFinite(ped.z)||Math.abs(py-y)>2.7)return false;
    const x=ped.x-slot.x,z=ped.z-slot.z;
    return Math.abs(x*g-z*f)<(M.wid??1.85)/2+.55&&Math.abs(x*f+z*g)<(M.len??4.8)/2+.55;
  };
  if(!sc)return PEDS.some(near);
  return [sc.riv?.people,sc.riv?.givers,sc.riv?.chefs,sc.walkers].some(list=>list?.some(near));
}
function fillOne(lot,pl){
  for(const slot of lot.slots){
    if(lot.claimed.has(slot.i) || lot.occupied.has(slot.i))continue;
    const kind=MODELS[slot.kind]?slot.kind:(slot.i%2?'valmont':'citadine'),M=MODELS[kind];
    if(!M||!clearSpot(slot,lot.sc,M)){lot.claimed.add(slot.i);continue;}
    const y=height(slot.x,slot.z,lot.sc);
    if(meetsPed(slot,lot.sc,M,y)||CARS.some(c=>local(c,{...slot,y}))||Math.abs(pl.y-y)<3&&Math.hypot(pl.x-slot.x,pl.z-slot.z)<3.6)continue;
    const c=spawnCar(kind,slot.x,slot.z,slot.h,{color:slot.col??M.col??[0x2f5060,0x3f464e,0x801d35,0xe2dacf][slot.i],owner:'parked',id:'at_parking_'+zone+'_'+lot.id+'_'+slot.i});
    // spawnCar utilise l'altitude par défaut. On doit l'amorcer à la cote de la scène régionale.
    c.y=y;placeCar(c,0);c.toledoParked={lot,i:slot.i};c.toledoZone=zone;
    if(lot.sc)lot.sc.g.add(c.g);
    lot.occupied.set(slot.i,c);cars.add(c);return true;
  }
  return false;
}
export function tickToledoParking(pl) {
  const sc=trCur(),id=current();
  if(zone!==id){
    for(const c of [...cars])if(c.toledoZone!==id)remove(c,pl);
    if(active)for(const lot of active){lot.occupied.clear();lot.claimed.clear();}
    zone=id;
    if(!lotsByZone.has(id)){
      const L=(TOLEDO_PARKINGS[id]||[]).map(p=>buildLot(p,sc));lotsByZone.set(id,[...L,...streetParkingBays(sc?.streetBays||(!sc?W.streetBays:[]),L).map((q,i)=>streetLot(q,sc,i))]);
      for(const lot of L)if(sc?.map?.icons&&!(lot.surveyed&&sc.veveyGare)&&!sc.map.icons.some(x=>x.id==='at_parking_'+lot.id))sc.map.icons.push({id:'at_parking_'+lot.id,t:'P',x:lot.x,z:lot.z,col:'#2863a1',name:lot.name});
    }
    active=lotsByZone.get(id);
  }
  if(W.inside||!pl||!active.length)return;
  let spent=false;
  for(const lot of active){
    const d=Math.hypot(pl.x-lot.x,pl.z-lot.z), y=height(lot.x,lot.z,sc);
    if(d<IN&&Math.abs(pl.y-y)<42&&!spent)spent=fillOne(lot,pl);
    if(d>OUT)for(const [i,c] of lot.occupied){remove(c,pl);if(c!==pl.car)lot.occupied.delete(i);}
  }
  for(const c of cars) if(!c.toledoParked&&c!==pl.car&&(c.toledoZone!==zone||Math.hypot(pl.x-c.x,pl.z-c.z)>220))remove(c,pl);
}
export function claimParkingCar(car){
  const at=car?.toledoParked;if(!at)return false;
  at.lot.claimed.add(at.i);at.lot.occupied.delete(at.i);
  car.toledoParked=null;car.owner='stolen';return true;
}
export function parkingMap(c,P,r=9,edge){
  // Les cartes locales se servent de leurs propres icônes, cliquables et déjà filtrées.
  if(trCur()?.map)return;
  const L=TOLEDO_PARKINGS[current()]||[];
  for(const p of L){
    let [x,y]=P(p.x,p.z);
    if(edge){const len=Math.hypot(x,y);if(len>edge){x*=edge/len;y*=edge/len;}}
    c.save();c.translate(x,y);c.fillStyle='#123352';c.strokeStyle=p.ink;c.lineWidth=1.7;
    c.beginPath();c.arc(0,0,r*.84,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle='#eef7ff';c.font='800 '+Math.max(9,Math.round(r*1.13))+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('P',0,.6);c.restore();
  }
}
export const parkingDebug = {get zone(){return zone;},get active(){return active;},get cars(){return [...cars];}};
