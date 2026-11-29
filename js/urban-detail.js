// Urban detail layer: batched geometry, local lighting and animated atmosphere.
import {THREE,scene,Q,hash} from './core.js';
import {W,LAMPS,terrainH,solidAt,nearRoad} from './world.js';
import {ENV} from './env.js';
let root, lights=[], glow, clouds, clock=0, elapsed=0;
const dummy=new THREE.Object3D();
function batch(geometry,material,items){if(!items.length)return;const m=new THREE.InstancedMesh(geometry,material,items.length);items.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.a||0,0);dummy.scale.set(p.sx||1,p.sy||1,p.sz||1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)});m.instanceMatrix.needsUpdate=true;root.add(m);return m;}
const mat=(color,roughness=.8,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
export function buildUrban(){
 if(root)return;root=new THREE.Group();root.name='Urban detail V4';scene.add(root);
 const posts=[],bins=[],caps=[],planters=[],leaves=[],covers=[],stripes=[];
 const occupied=new Set();
 for(const r of W.roads){if(!r.car||r.bridge||r.w<5)continue;for(let i=1;i<r.p.length;i++){
 const [ax,az]=r.p[i-1], [bx,bz]=r.p[i],dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);if(L<8)continue;
 for(let t=4;t<L-3;t+=12){const x=ax+dx*t/L,z=az+dz*t/L,y=terrainH(x,z),a=Math.atan2(dx,dz);
 if(hash(x+z)<.35)covers.push({x,y:y+.13,z,a});
 const px=x+dz/L*(r.w/2+1.1),pz=z-dx/L*(r.w/2+1.1),py=terrainH(px,pz),key=Math.round(px/4)+':'+Math.round(pz/4);
 if(occupied.has(key)||solidAt(px,pz,py+1)||nearRoad(px,pz)<.2)continue;occupied.add(key);
 if(hash(px*3+pz)<.42){posts.push({x:px,y:py+.48,z:pz});caps.push({x:px,y:py+.96,z:pz});}
 else if(hash(px-pz)<.35){bins.push({x:px,y:py+.45,z:pz});}
 else if(hash(px+pz*2)<.22){planters.push({x:px,y:py+.23,z:pz});leaves.push({x:px,y:py+.7,z:pz});}
 }
 }}
 batch(new THREE.CylinderGeometry(.065,.09,.96,8),mat(0x38414a,.4,.7),posts);
 batch(new THREE.SphereGeometry(.09,8,5),mat(0xbfc6cb,.3,.7),caps);
 batch(new THREE.CylinderGeometry(.24,.2,.9,10),mat(0x33453e,.65,.3),bins);
 batch(new THREE.BoxGeometry(.85,.46,.85),mat(0x8b8175),planters);
 batch(new THREE.IcosahedronGeometry(.46,1),mat(0x416b35),leaves);
 batch(new THREE.CylinderGeometry(.32,.32,.018,12),mat(0x41454b,.6,.6),covers);
 const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,220,155,0.9)');g.addColorStop(.2,'rgba(255,183,85,0.4)');g.addColorStop(1,'rgba(255,170,60,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const tex=new THREE.CanvasTexture(c);glow=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(LAMPS.flatMap(p=>[p.x,p.y+5,p.z]),3)),new THREE.PointsMaterial({map:tex,color:0xffd6a0,size:2.8,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));root.add(glow);
 for(let i=0;i<4;i++){const l=new THREE.PointLight(0xffc38a,0,23,2);root.add(l);lights.push(l);}
 const cloudGeo=new THREE.BufferGeometry();const cp=[];for(let i=0;i<90;i++){const a=hash(i+20)*Math.PI*2,r=600+hash(i+200)*1700;cp.push(Math.cos(a)*r,300+hash(i+400)*180,Math.sin(a)*r);}
 cloudGeo.setAttribute('position',new THREE.Float32BufferAttribute(cp,3));const cc=document.createElement('canvas');cc.width=cc.height=128;const cx=cc.getContext('2d');const cg=cx.createRadialGradient(64,64,5,64,64,64);cg.addColorStop(0,'rgba(255,255,255,.55)');cg.addColorStop(1,'rgba(255,255,255,0)');cx.fillStyle=cg;cx.fillRect(0,0,128,128);clouds=new THREE.Points(cloudGeo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(cc),size:180,transparent:true,depthWrite:false,opacity:.35,fog:false}));root.add(clouds);
}
export function updateUrban(dt,focus){if(!root)return;elapsed+=dt;clock+=dt;const night=Math.max(0,Math.min(1,(Math.abs(ENV.hour-12)-5)/3));glow.material.opacity=night*.8;clouds.material.opacity=(ENV.weather==='clair'?.32:.55)*(1-night*.8);clouds.rotation.y=elapsed*.0008;
 if(clock<.35)return;clock=0;const active=Q().bloom&&night>.15;const near=active?LAMPS.map(p=>({p,d:(p.x-focus.x)**2+(p.z-focus.z)**2})).filter(v=>v.d<2500).sort((a,b)=>a.d-b.d).slice(0,lights.length):[];
 lights.forEach((l,i)=>{const p=near[i]?.p;l.visible=!!p;if(p){l.position.set(p.x,p.y+4.7,p.z);l.intensity=night*45;}});
}
