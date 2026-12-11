// Möbiverse • Pizza Bourg. Modèles originaux de Leïla et Charlie — Têtard Studio.
import {Box3, Group, InstancedMesh, Matrix4, Vector3} from 'three';
const ids=['table_bourg_0_7x0_7_brun_fonte','chaise_bourg_miel_2b'];
const assets=new URL('../assets/mobiverse/',import.meta.url);
let palette;
function loadPalette(){
 return palette??=import('three/addons/loaders/GLTFLoader.js').then(async({GLTFLoader})=>{
   const loader=new GLTFLoader();
   return Promise.all(ids.map(async id=>(await loader.loadAsync(new URL(id+'.glb',assets).href)).scene));
 }).catch(e=>{palette=null;throw e;});
}
const local={table:[.46,.84,.46],chair:[.29,.94,.29]};
function bounded(obj,role){
 const b=new Box3().setFromObject(obj,true), lim=local[role];
 return !b.isEmpty() && b.min.x>=-lim[0] && b.max.x<=lim[0] && b.min.z>=-lim[2] && b.max.z<=lim[2] && b.min.y>=-.015 && b.max.y<=lim[1];
}
export function buildOutdoorTable(plan,models){
 if(!bounded(models[0],'table')||!bounded(models[1],'chair')) throw Error('emprise du mobilier supérieure au plan existant');
 const group=new Group();group.name='Terrasse • Pizza Bourg · Têtard Studio';
 const trs=new Matrix4();
 for(let i=0;i<2;i++){
  const src=models[i], fixtures=i===0?plan.slice(0,1):plan.slice(1);
  src.updateMatrixWorld(true);
  src.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const instance=new InstancedMesh(mesh.geometry,mesh.material,fixtures.length);
   fixtures.forEach(({x,y,z,yaw},j)=>{
    trs.makeRotationY(yaw).setPosition(new Vector3(x,y,z)).multiply(mesh.matrixWorld);
    instance.setMatrixAt(j,trs);
   });
   instance.receiveShadow=true;instance.computeBoundingSphere();group.add(instance);
  });
 }
 return group;
}
export function outdoorTerraces(root,sets,load=loadPalette){
 // Un seul ensemble 3D (6 appels de dessin) par scène visible, à courte distance.
 let active=null, view=null, desired=null, waiting=false, models, retryAfter=0;
 const switchTo=target=>{
  if(active===target)return;
  if(active){active.hide(false);root.remove(view);view.traverse(o=>{if(o.isInstancedMesh)o.dispose();});active=null;view=null;}
  if(!target||!models)return;
  try {
   view=buildOutdoorTable(target.fixtures,models);
   root.add(view);target.hide(true);active=target;
  }catch(err){target.invalid=true;console.warn('Möbiverse terrasse · décor léger conservé',err);}
 };
 return {tick(p){
  const cutoff=active?25:20;let dist=cutoff;
  desired=null;
  for(const entry of sets){
   if(entry.invalid||Math.abs(p.y-entry.fixtures[0].y)>5)continue;
   const {x,z}=entry.fixtures[0];
   const d=Math.hypot(p.x-x,p.z-z);
   if(d<dist){desired=entry;dist=d;}
  }
  if(!desired||models){switchTo(desired);return;}
  if(waiting||Date.now()<retryAfter)return;
  waiting=true;
  Promise.resolve().then(load).then(m=>{models=m;}).catch(()=>{retryAfter=Date.now()+30000;}).finally(()=>{waiting=false;});
 }};
}
