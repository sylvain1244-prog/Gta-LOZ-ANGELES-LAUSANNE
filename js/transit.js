// Fictional transit shuttle using existing road geometry, not an exact TL timetable.
import {THREE,scene,hash} from './core.js';
import {W,groundAt} from './world.js';
import {ENV} from './env.js';
let buses=[],stops=[],built=false;
export function buildTransit(){
 if(built)return;built=true;
 const root=new THREE.Group();root.name='Urban transit';scene.add(root);
 const blue=new THREE.MeshStandardMaterial({color:0x185a9b,roughness:.35});
 const white=new THREE.MeshStandardMaterial({color:0xe9e9e5,roughness:.45});
 const glass=new THREE.MeshStandardMaterial({color:0x243e50,metalness:.4,roughness:.22});
 const rubber=new THREE.MeshStandardMaterial({color:0x171719});
 const light=new THREE.MeshStandardMaterial({color:0xffe5ae,emissive:0xffc76a,emissiveIntensity:1});
 function box(g,m,w,h,d,x,y,z){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);return o;}
 const routes=W.roads.filter(r=>r.car&&!r.bridge&&r.w>=7&&r.p.length>=2).map(r=>{let length=0;const seg=[];for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>.1){seg.push({a,b,l,start:length});length+=l;}}return {seg,length};}).filter(r=>r.length>45).sort((a,b)=>b.length-a.length).slice(0,3);
 for(const route of routes){const g=new THREE.Group();root.add(g);box(g,white,2.35,2.65,8.2,0,1.8,0);box(g,blue,2.4,.65,8.25,0,.85,0);box(g,glass,2.1,1.1,.05,0,2.25,4.14);box(g,glass,2.1,.85,.05,0,2.3,-4.14);
 for(const side of [-1,1]){for(let i=0;i<5;i++)box(g,glass,.045,.9,1.25,side*1.19,2.25,-3+i*1.45);for(const z of [-2.5,2.5]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.3,12).rotateZ(Math.PI/2),rubber);w.position.set(side*1.1,.48,z);g.add(w);}box(g,light,.3,.18,.06,side*.8,.9,4.17);}
 buses.push({g,route,t:route.length*.2,dir:1,wait:0});
 const p=route.seg[Math.floor(route.seg.length/2)],dx=(p.b[0]-p.a[0])/p.l,dz=(p.b[1]-p.a[1])/p.l,x=(p.a[0]+p.b[0])/2+dz*4.5,z=(p.a[1]+p.b[1])/2-dx*4.5,y=groundAt(x,z);
 const stop=new THREE.Group();stop.position.set(x,y,z);stop.rotation.y=Math.atan2(dx,dz);root.add(stop);box(stop,blue,.12,2.5,.12,0,1.25,0);box(stop,white,.65,.55,.12,0,2.4,0);box(stop,blue,1.6,.12,.55,.9,.5,0);stops.push(stop);
 }
}
export function updateTransit(dt){for(const b of buses){if(b.wait>0){b.wait-=dt;continue;}b.t+=dt*6*b.dir;if(b.t>=b.route.length||b.t<=0){b.t=Math.max(0,Math.min(b.route.length,b.t));b.dir*=-1;b.wait=4;}const s=b.route.seg.find(s=>b.t<=s.start+s.l)||b.route.seg.at(-1),u=(b.t-s.start)/s.l,x=s.a[0]+(s.b[0]-s.a[0])*u,z=s.a[1]+(s.b[1]-s.a[1])*u;b.g.position.set(x,groundAt(x,z),z);b.g.rotation.y=Math.atan2(s.b[0]-s.a[0],s.b[1]-s.a[1])+(b.dir<0?Math.PI:0);}}
