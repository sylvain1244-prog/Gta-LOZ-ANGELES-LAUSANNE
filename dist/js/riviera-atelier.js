// Riviera atelier: grounded landmark vignettes, not replacements for roads, shops or destinations.
import {THREE as T} from './core.js';
const seen=new WeakMap();
const SPEC={
 vevey:[['marche','market'],['quai','terrace'],['debarcadere','market'],['fourchette','terrace']],
 montreux:[['marche','music'],['freddie','music'],['debarcadere','flower'],['port','flower']],
 villeneuve:[['port','harbor'],['grand_rue','fountain'],['hotel_de_ville','fountain'],['gare','harbor']]
};
const rad={market:3.5,terrace:3.3,music:3.4,flower:2.6,harbor:3.4,fountain:2.8};
const poly=(p,x,z)=>{let v=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])v=!v;}return v;};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const segment=(x,z,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],t=clamp(((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1),0,1);return Math.hypot(x-a[0]-t*u,z-a[1]-t*v);};
const sampler=(D,x,z,r)=>{let a=[];for(const o of D.roadsD||[])for(let i=1;i<(o.p||[]).length;i++){const p=o.p[i-1],q=o.p[i],d=(o.w||3)/2+1;
 if(Math.max(p[0],q[0])<x-r||Math.min(p[0],q[0])>x+r||Math.max(p[1],q[1])<z-r||Math.min(p[1],q[1])>z+r)continue;a.push([p,q,d,o]);}
 return a;};
export function planRivieraAtelier(sc){
 const defs=SPEC[sc?.id];if(!defs||!sc.floor||!sc.hAt)return [];
 const placed=[];
 for(const [key,kind] of defs){
  const p=sc.landmarks?.[key];if(!p||!Number.isFinite(p[0]))continue;
  const [cx,cz]=p,r=rad[kind],roads=sampler(sc,cx,cz,65);
  const cached=(sc.solids||[]).filter(s=>s.poly?s.bb&&cx>s.bb[0]-65&&cx<s.bb[1]+65&&cz>s.bb[2]-65&&cz<s.bb[3]+65:Math.hypot(s.x-cx,s.z-cz)<68);
  let chosen=null;
  for(let d=3;d<=51&&!chosen;d+=2.5)for(let i=0;i<26;i++){
   const a=i*2.399963+d*.1,x=cx+Math.sin(a)*d,z=cz+Math.cos(a)*d,y=sc.floor(x,z);
   if(!Number.isFinite(y)||!(sc.hAt(x,z)>.28)||placed.some(q=>Math.hypot(x-q.x,z-q.z)<rad[q.kind]+r+3))continue;
   if((sc.actionReserve||[]).some(q=>Math.hypot(x-q.x,z-q.z)<r+3.5))continue;
   if((sc.pocketReserve||[]).some(q=>Math.hypot(x-q.x,z-q.z)<r+q.r))continue;
   if((sc.map?.icons||[]).some(q=>Math.hypot(x-q.x,z-q.z)<r+3))continue;
   if((sc.riv?.givers||[]).some(q=>Math.hypot(x-q.x,z-q.z)<r+3))continue;
   if([sc.spawn,...Object.values(sc.landmarks||{}).filter(q=>Array.isArray(q)&&Number.isFinite(q[0])).map(([x,z])=>({x,z}))].some(q=>q&&Math.hypot(x-q.x,z-q.z)<r+1))continue;
   if(roads.some(([a,b,w])=>segment(x,z,a,b)<w+r))continue;
   let safe=true;
   for(let j=0;j<9&&safe;j++){
    const t=j*Math.PI/4,rr=j===8?0:r;
    const X=x+rr*Math.sin(t),Z=z+rr*Math.cos(t),Y=sc.floor(X,Z);
    if(!(sc.hAt(X,Z)>.28)||!Number.isFinite(Y)||Math.abs(Y-y)>.65){safe=false;break;}
    for(const s of cached)if(s.poly?poly(s.poly,X,Z):s.r?Math.hypot(s.x-X,s.z-Z)<s.r+.45:Math.abs(s.x-X)<s.hw+.45&&Math.abs(s.z-Z)<s.hd+.45){safe=false;break;}
   }
   if(!safe)continue;
   chosen={x,z,y,a,kind,key,r};break;
  }
  if(chosen)placed.push(chosen);
 }
 return placed;
}
export function installRivieraAtelier(sc){
 if(!sc?.g||!SPEC[sc.id]||seen.has(sc))return seen.get(sc);
 const spots=planRivieraAtelier(sc), stage=new T.Group();stage.name='Riviera · Ateliers du quai';
 const G={box:new T.BoxGeometry(1,1,1),cone:new T.ConeGeometry(.5,1,9),disc:new T.CylinderGeometry(.5,.5,1,12),pot:new T.CylinderGeometry(.5,.35,1,10),ball:new T.IcosahedronGeometry(.5,1),hoop:new T.TorusGeometry(.34,.09,7,24)};
 const M=new T.MeshStandardMaterial({color:0xffffff,roughness:.74,metalness:.04});
 const B={}, piv=new T.Object3D(), tint=new T.Color();
 let here;const put=(g,x,y,z,w,h,d,c,ry=0,rz=0,rx=0)=>{const a=here.a,co=Math.cos(a),si=Math.sin(a);
  (B[g]||=[]).push([here.x+x*co+z*si,here.y+y,here.z-x*si+z*co,w,h,d,c,a+ry,rz,rx]);
 };
 const rail=(x,z,w=1.85)=>{
  for(const n of [-1,1])put('box',x+n*w*.37,.225,z,.09,.45,.41,0x263e40);
  for(let i=0;i<4;i++)put('box',x,.47,z-.18+i*.12,w,.08,.105,0xa9764c);
  for(let i=0;i<3;i++)put('box',x,.65+i*.117,z-.25,w,.077,.058,0xb58659);
 };
 function planter(x,z,col,mode=0){
  put('pot',x,.26,z,1.20,.52,1.02,mode?0x57646a:0xa16b57);put('disc',x,.49,z,1.04,.03,.94,0x3b332e);
  for(let i=0;i<9;i++){
   const a=i*2.4,r=.09+(i%4)*.097,u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;
   put('ball',u,.59+i%3*.05,v,.27,.2,.32,i%3===0?0x49664f:0x587f54);
   put('ball',u,.73+i%3*.064,v,.14,.105,.16,i%3===0?0xffdb77:col);
  }
 }
 const lamppost=(x,z)=>{
  put('disc',x,.13,z,.28,.26,.28,0x4e524d);put('disc',x,1.19,z,.075,2.24,.075,0x354245);
  put('box',x,2.29,z,.3,.08,.27,0x354245);put('box',x,2.49,z,.20,.34,.20,0xe8cf93);
  put('cone',x,2.73,z,.36,.19,.36,0x354245);
 };
 for(const q of spots){
  here=q;
  if(q.kind==='market'){
   // Timber stand, striped canvas, stacked produce and handwritten-price style clusters.
   for(const u of [-1.23,1.23])for(const v of [-.73,.72])put('box',u,1.20,v,.09,2.4,.10,0x7a5643);
   put('box',0,1.0,0,2.48,.11,1.23,0xaa865f);put('box',0,.82,.52,2.46,.44,.08,0x486956);
   for(let i=0;i<10;i++)put('box',-1.18+i*.26,2.36,0,.265,.052,1.62,i%2?0xf0dcad:0xa84d42,0,0,.10);
   for(let j=0;j<3;j++){
    const u=-.83+j*.82;put('box',u,1.11,.03,.69,.12,.59,0x854e31);
    for(let i=0;i<9;i++)put('ball',u+(i%3-1)*.17,1.20+(i%2)*.04,(i/3|0)*.15-.18,.15,.15,.15,[0xcd644a,0xebba49,0x7c9145][j]);
    put('box',u,1.07,.37,.22,.105,.025,0x252d2b);
   }
   planter(-2.12,1.27,0xef8867);
  } else if(q.kind==='terrace'){
   rail(-.1,-.9);planter(-1.96,-.88,0xe27370,1);planter(1.76,-.88,0xf9989d,1);
   put('disc',0,.76,.62,.77,.08,.77,0x825f48);put('disc',0,.39,.62,.063,.76,.063,0x334448);put('disc',0,.769,.57,.19,.027,.18,0xd3d2bd);
   put('disc',0,1.17,.62,.037,2.28,.037,0x57493e);put('cone',0,2.25,.62,2.25,.35,2.25,0xd5a066);
   lamppost(2.15,.55);
  } else if(q.kind==='music'){
   rail(0,-1.45);planter(-1.85,1.04,0xe54479);planter(1.85,1.04,0xef815c);
   put('disc',0,.18,.22,2.23,.36,2.23,0x314752);
   put('hoop',0,1.37,.22,2.76,2.76,.9,0xb28b57,0,0,.15);
   put('box',.11,1.23,.23,.14,1.37,.12,0xd1a355,0,-.185);
   put('ball',-.08,.62,.27,.63,.41,.2,0xc29146,0,-.24);
   lamppost(2.33,-.89);
  } else if(q.kind==='flower'){
   rail(0,-.7);planter(-1.61,-.5,0xf16a80,1);planter(1.60,-.5,0xc05f92,1);
   put('disc',0,1.06,.86,.135,2.12,.135,0x805f48);
   for(let i=0;i<7;i++)put('ball',Math.sin(i*.9)*.66,2.17+(i%2)*.12,.86+Math.cos(i*.9)*.66,1.1,.22,.39,0x5b8a62,i*.9,0,.16);
   planter(.02,1.01,0xec906d,1);
  } else if(q.kind==='harbor'){
   rail(-.14,-1.30);lamppost(-2.03,-.63);
   for(let i=0;i<3;i++){const x=(i-1)*.56;put('disc',x,.25,.4+i*.06,.37,.5,.37,0x5e6964);put('disc',x,.51,.4+i*.06,.46,.085,.46,0xa8a587);}
   for(let j=0;j<4;j++)put('hoop',1.41,.08+j*.035,.80,1.6-j*.135,1.6-j*.135,.6,0xab855c,0,0,Math.PI*.5);
   put('box',.8,.62,-.05,1.60,.09,.78,0x667365);put('box',.1,.31,-.05,.1,.63,.6,0x3b4840);put('box',1.5,.31,-.05,.1,.63,.6,0x3b4840);
   put('hoop',.8,.88,-.13,1,.87,.65,0xb34837,0,.24);
   planter(-1.76,1.25,0xe7c170,1);
  } else {
   // Low stone fountain and old-town planting. The water surface is decorative.
   put('disc',0,.18,.25,1.84,.36,1.84,0x96938b);put('disc',0,.37,.25,1.76,.06,1.76,0xb5aa98);
   put('disc',0,.408,.25,1.60,.029,1.60,0x5e8d9a);
   put('disc',0,.65,.25,.35,.43,.35,0xa49a88);put('pot',0,.84,.25,.81,.15,.81,0x9f9c92);
   put('disc',0,.925,.25,.69,.027,.69,0x6eaaa9);put('disc',0,1.03,.25,.07,.27,.07,0x769a98);
   rail(0,-1.46,1.58);planter(-1.45,1.37,0xead58e);planter(1.45,1.37,0xe08b72);
  }
 }
 for(const [id,L] of Object.entries(B)){
  const batch=new T.InstancedMesh(G[id],M,L.length);batch.name='Mobilier Riviera · '+id;batch.receiveShadow=true;
  L.forEach(([x,y,z,w,h,d,c,ry,rz,rx],i)=>{piv.position.set(x,y,z);piv.scale.set(w,h,d);piv.rotation.set(rx,ry,rz,'YXZ');piv.updateMatrix();batch.setMatrixAt(i,piv.matrix);batch.setColorAt(i,tint.setHex(c));});
  batch.computeBoundingSphere();stage.add(batch);
 }
 sc.g.add(stage);
 // Broad collision footprints are avoided: reserve only the sculpture/stand core.
 for(const q of spots){
  const radius=({market:1.13,terrace:.34,music:.79,flower:.53,harbor:.33,fountain:.79})[q.kind];
  sc.solids?.push({x:q.x,z:q.z,r:radius,y0:q.y-.12,top:q.y+(q.kind==='market'?2.4:1.75)});
 }
 const record={stage,spots};seen.set(sc,record);return record;
}
