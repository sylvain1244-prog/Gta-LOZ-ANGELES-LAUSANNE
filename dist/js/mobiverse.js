// Mobilier original, Leïla & Charlie — Têtard Studio, 2026.
import { Box3, Group } from 'three';

const assets = new URL('../assets/mobiverse/', import.meta.url);
const source=new Map(), queue=[];
let loaderTask, active=0;
const loader=()=>loaderTask??=import('three/addons/loaders/GLTFLoader.js')
  .then(({GLTFLoader})=>new GLTFLoader()).catch(e=>{loaderTask=null;throw e;});
function dispatch(){
  // Limite les téléchargements et décodages simultanés sur les téléphones.
  while(active<3&&queue.length){
    const {id,resolve,reject}=queue.shift();active++;
    loader().then(l=>l.loadAsync(new URL(id+'.glb',assets).href))
      .then(r=>resolve(r.scene),reject).finally(()=>{active--;dispatch();});
  }
}
function load(id){
  if(!source.has(id)){
    source.set(id,new Promise((resolve,reject)=>queue.push({id,resolve,reject}))
      .catch(err=>{source.delete(id);throw err;}));
    dispatch();
  }
  return source.get(id);
}
export function prepareMobiverse(room, id, x, y, z, rotation=0, options={}) {
  // Les volumes de collision sont connus en mètres avant le chargement (y compris après reprise).
  const {foot, old=[], spin=false, group=null}=options;
  if (foot) room.solids.push([x-foot[0],x+foot[0],z-foot[1],z+foot[1]]);
  (room.mobiverse ??= []).push({id,x,y,z,rotation,old,spin,group});
}
export function enterMobiverse(room) {
  return Promise.all((room.mobiverse??[]).map(async p=>{
    if(p.placed||p.pending||p.mount)return;
    p.pending=true;
    try {
      const model=(await load(p.id)).clone(true);
      const mount=new Group();
      mount.name='Möbiverse · '+p.id;mount.position.set(p.x,p.y,p.z);mount.rotation.y=p.rotation;
      mount.add(model);
      // Pas de redimensionnement ou de remplacement de matériau. Les plafonds et murs sont inchangés.
      const bounds=new Box3().setFromObject(mount,true);
      if(bounds.isEmpty()||bounds.min.x < -room.hw+.03||bounds.max.x>room.hw-.03||
        bounds.min.z < -room.hd+.03||bounds.max.z>room.hd-.03||
        bounds.min.y < -.018||bounds.max.y>room.H-.02) throw Error('hors des limites de la pièce');
      p.mount=mount;
      if(p.group){
        const members=room.mobiverse.filter(q=>q.group===p.group);
        if(members.every(q=>q.mount)){
          for(const q of members){room.g.add(q.mount);for(const o of q.old)o.visible=false;q.placed=true;}
        }
      }else{
        room.g.add(mount);
        for (const o of p.old) o.visible=false;
        if(p.spin)room.spin=mount;
        p.placed=true;
      }
    }catch(e){console.warn('Möbiverse · décor de secours conservé',p.id,e);}
    finally{p.pending=false;}
  }));
}
