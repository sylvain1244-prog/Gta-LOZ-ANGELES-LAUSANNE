import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const loader=new GLTFLoader(), cache=new Map();
// Originals stay untouched; failed loads leave the V56 furniture visible.
export async function homeGLB(parent,path,x,y,z,w,h,d,old=[],rotation=0){
 try{
  if(!cache.has(path))cache.set(path,loader.loadAsync(new URL('../assets/grab3d/'+path,import.meta.url).href));
  const asset=await cache.get(path),model=asset.scene.clone(true),inner=new THREE.Group(),pivot=new THREE.Group();
  inner.add(model);model.rotation.y=rotation;inner.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(inner),s=b.getSize(new THREE.Vector3());
  if(![s.x,s.y,s.z].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid bounds');
  const k=Math.min(w/s.x,h/s.y,d/s.z),c=b.getCenter(new THREE.Vector3());
  inner.position.set(-c.x,-b.min.y,-c.z);pivot.add(inner);pivot.scale.setScalar(k);pivot.position.set(x,y,z);
  parent.add(pivot);old.forEach(o=>o.visible=false);return pivot;
 }catch(e){cache.delete(path);console.warn('Chez nous GLB',path,e);return null;}
}
