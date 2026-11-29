// Procedural fictional storefronts, aligned with geographic building outlines.
import {THREE,scene,hash} from './core.js';
import {W,terrainH,nearRoad,solidAt} from './world.js';
import {WORLD} from './materials.js';
let signs=[],built=false;
export function buildStorefronts(){
 if(built)return;built=true;
 const names=['CAFÉ DU LÉMAN','ATELIER 24','BOULANGERIE','LIBRAIRIE','BISTRO DU FLON','ÉPICERIE','GALERIE','STUDIO 21'];
 const colors=[0x243d42,0x713a39,0x343c55,0x53633e];
 const root=new THREE.Group();root.name='Fictional commercial facades';scene.add(root);
 const glass=new THREE.MeshStandardMaterial({color:0x405968,roughness:.24,metalness:.35,emissive:0xe8ad63,emissiveIntensity:.08});
 const frame=new THREE.MeshStandardMaterial({color:0x292c30,roughness:.65});
 const geo=new THREE.BoxGeometry(1,1,1);
 const palettes=colors.map(color=>new THREE.MeshStandardMaterial({color,roughness:.8}));
 const textures=names.map((name,i)=>{const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle='#17242b';x.fillRect(0,0,512,128);x.strokeStyle='#d5b77e';x.lineWidth=4;x.strokeRect(8,8,496,112);x.fillStyle='#fff0d2';x.font='bold 38px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(name,256,64,475);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.1});signs.push(m);return m;});
 const batches=new Map();const o=new THREE.Object3D();
 function part(g,m,x,y,z,a,w,h,d){let key=m.uuid+g.uuid;if(!batches.has(key))batches.set(key,{g,m,matrices:[]});o.position.set(x,y,z);o.rotation.set(0,a,0);o.scale.set(w,h,d);o.updateMatrix();batches.get(key).matrices.push(o.matrix.clone());}
 let count=0;
 for(const f of W.foot){if(count>=100)break;if(!f.p||f.p.length<3)continue;let best=null;
 for(let i=0;i<f.p.length;i++){const [ax,az]=f.p[i], [bx,bz]=f.p[(i+1)%f.p.length],dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);if(L<5)continue;const x=(ax+bx)/2,z=(az+bz)/2,y=terrainH(x,z);if(f.top-y<4.5)continue;
 for(const side of [-1,1]){const nx=-dz/L*side,nz=dx/L*side,px=x+nx*.55,pz=z+nz*.55;if(solidAt(px,pz,y+1.8))continue;const dist=nearRoad(px,pz);if(dist<.4||dist>9)continue;if(!best||dist<best.dist)best={x,z,y,nx,nz,L,dist};}}
 if(!best||hash(best.x*7+best.z)>.58)continue;
 const {x,z,y,nx,nz,L}=best,a=Math.atan2(nx,nz),w=Math.min(5.4,L-1),idx=count%names.length;
 const put=(m,u,v,depth,ww,hh,dd)=>part(geo,m,x+nz*u+nx*depth,y+v,z-nx*u+nz*depth,a,ww,hh,dd);
 put(frame,0,1.55,.09,w,2.8,.18);put(glass,-w*.24,1.5,.21,w*.42,2.45,.08);put(glass,w*.24,1.5,.21,w*.42,2.45,.08);put(frame,0,1.5,.28,.12,2.5,.08);put(textures[idx],0,3.18,.18,w,.65,.14);
 put(palettes[count%colors.length],0,2.82,.65,w+.2,.15,1.1);count++;
 }
 for(const {g,m,matrices} of batches.values()){const mesh=new THREE.InstancedMesh(g,m,matrices.length);matrices.forEach((v,i)=>mesh.setMatrixAt(i,v));mesh.instanceMatrix.needsUpdate=true;root.add(mesh);}
 signs.push(glass);
}
export function updateStorefronts(){for(const m of signs)m.emissiveIntensity=.08+WORLD.night.value*.85;}
