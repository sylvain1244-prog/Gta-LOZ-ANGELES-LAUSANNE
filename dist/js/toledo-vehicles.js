// Collection Auto-Toledo: actual gallery body meshes re-used for the editable, drivable GTA vehicles.
import {THREE} from './core.js';
import {MODELS} from './vehicle.js';
import './supercars.js'; // register legacy vehicle templates and the 13 refined low-slung V2 bodies
import {bikes,buildBike} from './toledo-shape-bikes.js';
import {newCars,buildNewCar} from './toledo-shape-new-cars.js';

const carPrices=[56500,27900,23500,32600,36000,45400,18600,43800,39600,12900,21600];
const bikePrices=[21900,23200,9800,14600,15200,34700,43900,13500,12500,15800,17200,18400,6200,38500,42300,7400,5100,29900,27800,20500,11200,1950,2750,21700,17250];
const speedCars=[84,70,51,65,48,51,55,76,70,40,61];
const speedBikes=[83,77,55,60,50,65,82,67,62,68,59,63,47,80,62,28,23,63,70,56,41,12,13,53,49];
const priceV2={
 bg_chiron:60000,kg_jesko:59500,huayra_3d:58500,valkyrie_3d:58000,amg_one_3d:57500,ford_gt_3d:48800,c8_z06_3d:44100,
 viper_acr_3d:45700,p1_3d:56400,evija_3d:55200,azur_h6:54200,arancio_x:56900,argent_rs:49700,
 fd_mustang:29300,ssc_aero:51100,hn_venom:52500
};
const capOther={kg_agera:56700,pg_zonda:53600,bg_veyron:51200,bugatti:51900,limo:45500,eclair:52400};
export const TOLEDO_SPORTS=Object.freeze(Object.keys(priceV2).filter(k=>priceV2[k]>=44100));
const additionalId=id=>'at_'+id.replaceAll('-','_');
const cache=new Map();

function packed(segs){
 const pos=[],norm=[],indices=[], transformed=new THREE.Vector3(), nr=new THREE.Vector3();
 for(const o of segs){
  o.updateMatrix();const normal=new THREE.Matrix3().getNormalMatrix(o.matrix),g=o.geometry,a=g.attributes.position,b=g.attributes.normal,off=pos.length/3;
  for(let i=0;i<a.count;i++){
   transformed.fromBufferAttribute(a,i).applyMatrix4(o.matrix);pos.push(transformed.x,transformed.y,transformed.z);
   if(b)nr.fromBufferAttribute(b,i).applyNormalMatrix(normal);else nr.set(0,1,0);
   norm.push(nr.x,nr.y,nr.z);
  }
  if(g.index)for(const i of g.index.array)indices.push(off+i);else for(let i=0;i<a.count;i++)indices.push(off+i);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));g.setIndex(indices);
 g.computeBoundingBox();g.computeBoundingSphere();
 return g;
}
function batch(children){
 const sets=new Map();
 for(const o of children){if(o.isMesh){if(!sets.has(o.material))sets.set(o.material,[]);sets.get(o.material).push(o);}}
 return [...sets].map(([material,items])=>({material,geometry:packed(items)}));
}
function blueprint(shape,isBike){
 const id=shape.id;
 if(cache.has(id))return cache.get(id);
 const original=(isBike?buildBike:buildNewCar)(THREE,id);
 const data=original.userData.toledo;
 const spec={...data,body:batch(original.children),axles:data.wheels.map(w=>({position:w.position.clone(),pieces:batch(w.children)}))};
 spec.axles.sort((a,b)=>b.position.z-a.position.z);
 original.traverse(o=>{if(o.isMesh)o.geometry.dispose();});cache.set(id,spec);return spec;
}
function instance(kind,shape,isBike,color){
 const spec=blueprint(shape,isBike),M=MODELS[kind],g=new THREE.Group(),chassis=new THREE.Group(),wheels=[];
 const paint=spec.paint.clone(),headM=spec.headM.clone(),tailM=spec.tailM.clone(),local=new Map([[spec.paint,paint],[spec.headM,headM],[spec.tailM,tailM]]);
 paint.color.setHex(color??shape.color);g.add(chassis);
 let shell;
 for(const item of spec.body){
  const dentable=item.material===spec.paint;
  const m=new THREE.Mesh(dentable?item.geometry.clone():item.geometry,local.get(item.material)||item.material);m.castShadow=dentable;m.receiveShadow=true;
  if(dentable){shell=m;m.geometry.userData.orig=m.geometry.attributes.position.array.slice();}
  chassis.add(m);
 }
 if(!shell)throw new Error('Auto-Toledo: carrosserie absente: '+kind);
 for(const ax of spec.axles){
  const pivot=new THREE.Group(),roll=new THREE.Group();pivot.position.copy(ax.position);g.add(pivot);pivot.add(roll);
  for(const item of ax.pieces){const m=new THREE.Mesh(item.geometry,local.get(item.material)||item.material);m.castShadow=false;roll.add(m);}
  pivot.userData.atWheel=true;
  wheels.push(pivot);
 }
 const smoke=new THREE.Mesh(new THREE.SphereGeometry(.36,8,6),new THREE.MeshBasicMaterial({color:0x333333,transparent:true,opacity:0,depthWrite:false}));
 smoke.position.set(0,1,M.len*.42);chassis.add(smoke);g.name=M.name;
 return {g,chassis,shell,headM,tailM,smoke,paint,wheels,M,bike:isBike};
}
function register(list,prices,speeds,isBike){
 return list.map((shape,i)=>{
  const id=additionalId(shape.id),maxV=speeds[i];
  MODELS[id]={
   name:shape.name,toledo:true,desc:shape.description,shape:null,bike:isBike?'toledo':null,color:shape.color,col:shape.color,price:prices[i],dealer:'autotoledo',
   maxV,acc:(isBike?7.2:7.7)+maxV*.12,brake:isBike?16:18,grip:isBike?8.8:8.6,
   len:isBike?shape.wb+shape.rf+shape.rr+.12:shape.L,wid:isBike?.85:shape.W,mass:isBike?maxV<25?85:225:1480,
   build:(_kind,color)=>instance(id,shape,isBike,color)
  };
  return id;
 });
}
const automobile=register(newCars,carPrices,speedCars,false),moto=register(bikes,bikePrices,speedBikes,true);
for(const [id,price] of Object.entries(priceV2))if(MODELS[id]){
 MODELS[id].price=price;MODELS[id].toledo=true;
 if(MODELS[id].spec)MODELS[id].spec.price=price;
}
for(const [id,M] of Object.entries(MODELS))if(M.price>60000){
 M.price=capOther[id]??(46300+[...id].reduce((acc,l)=>acc+l.charCodeAt(0)*59,0)%27*475);
 if(M.spec)M.spec.price=M.price;
}
for(const [id,n] of Object.entries({bg_chiron:'Bugatti Chiron',kg_jesko:'Koenigsegg Jesko',fd_mustang:'Mustango GT',hn_venom:'Vénin GT',ssc_aero:'Ultime Aéro'}))
 if(MODELS[id])MODELS[id].name=n;

export const TOLEDO_IDS=Object.freeze([...automobile,...moto,...Object.keys(priceV2)]);
export const toledoPrice=id=>MODELS[id]?.price??null;
