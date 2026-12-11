// Original game scenery, aligned to the existing Montreux landing trace.
// Visual sources: CGN (Place de l'Eurovision), Swiss Tourism photographs and the user's flyover.
const L=29.5, W=5.4, ox=-73.2, oz=170.0, ux=-.98, uz=.20, vx=.20, vz=.98;
const at=(s,k=0)=>[ox+s*ux+k*vx,oz+s*uz+k*vz];
export const MONTREUX_DOCK_41={start:at(0),end:at(L),length:L,width:W};
export function installMontreuxDebarcadere41(T,merge,sc,{g,Y,hz,hAt,onRoad,free,piers,solids}){
 if(sc.id!=='montreux')return null;
 const floor=(x,z)=>{
   const s=Math.max(0,(x-ox)*ux+(z-oz)*uz),k=Math.max(-W*.5,Math.min(W*.5,(x-ox)*vx+(z-oz)*vz));
   const inland=hz(...at(0,k))+.055;
   return Y+Math.max(1.1,hz(x,z)+.055,inland-s*.155);
 };
 const path=(s,k)=>{const q=at(s,k);return [q[0],floor(...q),q[1]];};
 const group=new T.Group();group.name='Montreux · Débarcadère de la place de l’Eurovision';g.add(group);
 const box=(w,h,d)=>new T.BoxGeometry(w,h,d),buckets={};
 const add=(key,geo,x,y,z,yaw=0)=>{(buckets[key]??=[]).push(geo.rotateY(yaw).translate(x,y,z));};
 const yaw=Math.atan2(-uz,ux);
 const piece=(key,w,h,d,s,k,offset)=>{const [x,y,z]=path(s,k);add(key,box(w,h,d),x,y+offset,z,yaw);};
 const trim=(key,a,b,w,h)=>{const d=new T.Vector3(...b).sub(new T.Vector3(...a)); const geo=box(w,d.length(),h);
   geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())).translate((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);(buckets[key]??=[]).push(geo);};
 const poly=[at(0,-W/2),at(L,-W/2),at(L,W/2),at(0,W/2)];
 const bounds=p=>[Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[1]))];
 piers.push({p:poly,bb:bounds(poly),floor});
 const n=60,m=8,verts=[],idx=[],uv=[];
 for(let j=0;j<=n;j++)for(let c=0;c<=m;c++){verts.push(...path(j*L/n,(c/m-.5)*W));uv.push(c/m,j/n);}
 for(let j=0;j<n;j++)for(let c=0;c<m;c++){const i=j*(m+1)+c,k=i+m+1;idx.push(i,k,i+1,i+1,k,k+1);}
 const deck=new T.BufferGeometry();deck.setAttribute('position',new T.Float32BufferAttribute(verts,3));deck.setAttribute('uv',new T.Float32BufferAttribute(uv,2));deck.setIndex(idx);deck.computeVertexNormals();
 if(deck.attributes.normal.getY(0)<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];deck.setIndex(idx);deck.computeVertexNormals();}
 const texture=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;};
 const wood=texture(256,512,(c,w,h)=>{for(let j=0;j<56;j++){const y=j*h/56,shade=130+(j*31%29);c.fillStyle='rgb('+shade+','+(shade-18)+','+(shade-34)+')';c.fillRect(0,y,w,h/56+1);c.fillStyle='#574a3f';c.fillRect(0,y,w,1);c.fillStyle='rgba(255,245,218,.13)';c.fillRect((13*j)%100,y+4,w*.55,1);}});
 const decking=new T.Mesh(deck,new T.MeshStandardMaterial({map:wood,roughness:.89}));decking.name='Montreux · platelage piéton';decking.receiveShadow=true;group.add(decking);
 const profile=(s,k,y)=>{const q=path(s,k);q[1]+=y;return q;};
 // Slim canopy above the promenade axis; all supports are outside the central walking lane.
 for(const side of [-1,1]){
   const k=side*2.42;
   for(let s=1.7;s<L;s+=3.15)piece('steel',.075,1.05,.075,s,k,.52);
   for(let s=0;s<L;s+=1)for(const yy of [.20,1.01])trim('steel',profile(s,k,yy),profile(Math.min(L,s+1),k,yy),.075,.07);
   for(const s of [8.4,13.6,18.8,24]){piece('steel',.14,3.45,.14,s,k,1.72);piece('stone',.32,.28,.34,s,k,.14);}
   for(let s=2;s<L;s+=5){const [x,,z]=path(s,side*2.62);add('stone',new T.CylinderGeometry(.24,.34,1.55,8),x,Y+.48,z);}
 }
 for(const side of [-1,1]){
  const p=[at(.75,side*2.30),at(L-.05,side*2.30),at(L-.05,side*2.62),at(.75,side*2.62)];
  solids.push({poly:p,bb:bounds(p),y0:Y+.65,top:Y+3.55});
 }
 const end=[at(L-.27,-2.45),at(L-.09,-2.45),at(L-.09,2.45),at(L-.27,2.45)];
 solids.push({poly:end,bb:bounds(end),y0:Y+.85,top:Y+2.22});
 trim('steel',profile(L-.18,-2.44,.98),profile(L-.18,2.44,.98),.09,.1);
 for(const k of [-1.45,0,1.45])piece('steel',.07,1.05,.08,L-.18,k,.51);
 piece('roof',17,.09,2.75,16.2,-1.32,3.60);piece('roof',17,.09,2.75,16.2,1.32,3.60);
 for(let i=0;i<18;i++)for(const k of [-1.34,1.34])piece('edge',.055,.035,2.67,8+i*.96,k,3.67);
 for(const k of [-2.74,2.74])piece('steel',17.15,.22,.11,16.2,k,3.48);
 for(const s of [8.4,13.6,18.8,24])piece('steel',.12,.21,5.4,s,0,3.43);
 const sign=new T.Mesh(new T.PlaneGeometry(4.6,.83),new T.MeshBasicMaterial({map:texture(768,144,(c,w,h)=>{
    c.fillStyle='#f2efe8';c.fillRect(0,0,w,h);c.fillStyle='#24475b';c.fillRect(0,h-10,w,10);
    c.textAlign='center';c.fillStyle='#1d3346';c.font='700 61px Arial,sans-serif';c.fillText('MONTREUX',w/2,64);c.font='600 26px Arial,sans-serif';c.fillText('DÉBARCADÈRE  ·  PLACE DE L’EUROVISION',w/2,112);
 })}));
 {const [x,y,z]=path(8,0);sign.position.set(x+.1,y+3.05,z-.02);sign.rotation.y=Math.PI/2+.2;sign.name='Montreux · enseigne fixe du quai';group.add(sign);}
 for (const [k,flag] of [[-2.53,'flagBlue'],[0,'flagRed'],[2.53,'flagGreen']]){
   piece('steel',.055,2.2,.055,25,k,4.55);
   const f=new T.BufferGeometry(),v=[],id=[];
   for(let i=0;i<=6;i++)for(const y of [-.34,.34])v.push(i*.16,y,Math.sin(i*1.1)*.07);
   for(let i=0;i<6;i++){const u=i*2;id.push(u,u+2,u+1,u+1,u+2,u+3);}
   f.setAttribute('position',new T.Float32BufferAttribute(v,3));f.setAttribute('uv',new T.Float32BufferAttribute(Array.from({length:14},(_,i)=>[Math.floor(i/2)/6,i%2]).flat(),2));f.setIndex(id);f.computeVertexNormals();
   const [x,y,z]=profile(25,k,5.25);
   const mapper=flag==='flagRed'?texture(96,64,(c)=>{c.fillStyle='#c83132';c.fillRect(0,0,96,64);c.fillStyle='#fff';c.fillRect(35,26,26,12);c.fillRect(42,19,12,26);}):null;
   const banner=new T.Mesh(f,new T.MeshStandardMaterial({map:mapper,color:mapper?0xffffff:flag==='flagBlue'?0x285680:0x498257,roughness:.9,side:T.DoubleSide}));
   banner.position.set(x,y,z);banner.rotation.y=yaw+.29;group.add(banner);
 }
 // Focal flowerbeds on two edges: dry, outside the original street and with room to pass.
 const flowers=[],trees=[];
 const land=(x,z)=>{const h=hAt(x,z);return h!==null&&h>1.02&&h<4.1&&free(x,z)&&!onRoad(x,z);};
 const sampled=(x,z,r)=>[[0,0],[r,0],[-r,0],[0,r],[0,-r]].every(([a,b])=>land(x+a,z+b));
 for(const [x,z] of [[-73,165],[-72,170],[-72,177],[-71,184],[-71,190],[-69,194],[-69,201],[-66,211],[-64,223],[-64,235],[-64,247],[-63,260],[-71,132],[-73,126]]){
   if(Math.hypot(x-ox,z-oz)<8||flowers.some(p=>Math.hypot(p[0]-x,p[1]-z)<6)||!sampled(x,z,1.5))continue;
   const y=Y+hz(x,z)+.10;flowers.push([x,z]);solids.push({x,z,r:1.22,y0:y-.25,top:y+.35});
   add('stone',new T.CylinderGeometry(1.22,1.32,.28,12).scale(1.22,1,.85),x,y,z);
   add('soil',new T.CylinderGeometry(1.1,1.08,.06,12).scale(1.24,1,.84),x,y+.15,z);
   for(let i=0;i<34;i++){const a=i*2.39996,r=Math.sqrt(i/34),x2=x+r*Math.cos(a)*1.28,z2=z+r*Math.sin(a)*.85,b=.08+(i%3)*.022;
      add('leaves',new T.IcosahedronGeometry(b*1.2,0).scale(.72,1.24,.72),x2,y+.28,z2);
      add((i+flowers.length*2)%5<2?'petal':'bloom',new T.IcosahedronGeometry(b,0).scale(1,.56,1),x2,y+.37+(i%3)*.04,z2);}
   if(flowers.length===7)break;
 }
 for(const [x,z] of [[-72,183],[-68,216],[-65,240],[-63,268],[-73,128]]){
   if(!sampled(x,z,.8)||flowers.some(p=>Math.hypot(p[0]-x,p[1]-z)<2.4))continue;
   const y=Y+hz(x,z);trees.push([x,z]);solids.push({x,z,r:.30,y0:y-.25,top:y+3.8});
   add('bark',new T.CylinderGeometry(.17,.28,3.8,7),x,y+1.9,z);
   for(const [dx,dy,dz,r] of [[0,4,0,1.25],[-.44,3.7,.22,.84],[.5,3.64,-.25,.87],[.2,4.5,.26,.85]])add('leaves',new T.IcosahedronGeometry(r,1).scale(.84,1.11,.86),x+dx,y+dy,z+dz);
 }
 const palette={steel:0x46565b,roof:0x8f9b98,edge:0xa8b3ad,stone:0xb6aa90,soil:0x514337,leaves:0x506f3d,petal:0xdb6794,bloom:0xe8ba55,bark:0x73584a};
 for(const [k,geos] of Object.entries(buckets)){
   const m=new T.Mesh(merge(geos),new T.MeshStandardMaterial({color:palette[k],roughness:k==='steel'?.46:.81,metalness:k==='steel'?.35:0}));m.receiveShadow=true;m.castShadow=k==='leaves'||k==='roof';group.add(m);for(const geo of geos)geo.dispose();
 }
 return {group,pier:poly,flowers,trees,center:at(L*.5),floor};
}
