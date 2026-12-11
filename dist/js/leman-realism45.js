// Shared art treatment; no modification to surveyed terrain, roads or building footprints.
export const LEMAN_MATERIAL45 = /* glsl */`
float l45Hash(vec2 p) {
  return fract(sin(dot(mod(p,vec2(73.,91.)),vec2(19.177,41.713)))*419.17);
}
float l45Noise(vec2 p) {
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(l45Hash(i),l45Hash(i+vec2(1.,0.)),f.x),
    mix(l45Hash(i+vec2(0.,1.)),l45Hash(i+vec2(1.)),f.x),f.y);
}
float l45Px(vec2 p) {return max(length(dFdx(p)),length(dFdy(p)));}
vec3 l45Ground(vec3 col,vec2 p) {
  float macro=l45Noise(p*.23+.7)-.5;
  float fine=(l45Hash(floor(p*13.))-.5)*(1.-smoothstep(.025,.13,l45Px(p)));
  float green=smoothstep(.011,.072,col.g-col.r)*smoothstep(.012,.045,col.g-col.b);
  float dry=smoothstep(.046,.088,l45Noise(p*.87)*.13);
  vec3 earth=col*vec3(1.13,.91,.85);
  vec3 outc=mix(col,earth,green*dry*.27);
  return outc*(1.+(.13+.19*green)*macro+fine*.12);
}
vec3 l45Street(vec3 col,vec2 p) {
  float pix=l45Px(p),close=1.-smoothstep(.025,.18,pix);
  float big=l45Noise(p*.19)-.5, grit=l45Hash(floor(p*24.))-.5;
  float asphalt=(1.-smoothstep(.11,.21,col.r))*(1.-smoothstep(.020,.075,abs(col.b-col.r)));
  float earth=smoothstep(.035,.108,col.r-col.b)*(1.-smoothstep(.23,.37,col.r));
  float chips=smoothstep(.83,.99,l45Hash(floor(p*31.)+vec2(4.5)));
  vec2 a=p*vec2(.32,.35); float band=l45Noise(a+vec2(20.));
  float seam=(1.-smoothstep(.020,.048,abs(band-.53)))*smoothstep(.61,.84,l45Noise(p*.076+7.));
  vec3 c=col*(1.+(.13+.17*asphalt+.14*earth)*big+close*(.16*grit+.09*chips-.15*seam*asphalt));
  return mix(c,c*vec3(1.10,.985,.87),earth*smoothstep(.54,.76,l45Noise(p*.8))*.28);
}`;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const seed=n=>{const k=Math.sin(n*78.233+1.71)*43758.5453;return k-Math.floor(k);};
function treeAssets(T,merge,kind){
 const c=new T.Color(),tip=new T.Vector3(),up=new T.Vector3(0,1,0);
 const parts=[], leaves=[], spire=kind===1, tint=kind===2;
 const woody=(a,b,r,r2)=>{
  const A=new T.Vector3(...a),B=new T.Vector3(...b),d=tip.subVectors(B,A),l=d.length();
  const geo=new T.CylinderGeometry(r2,r,l,7).toNonIndexed();geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize())).translate((A.x+B.x)*.5,(A.y+B.y)*.5,(A.z+B.z)*.5);parts.push(geo);
 };
 const crown=(x,y,z,rx,ry,rz,n)=>{
  const geo=new T.IcosahedronGeometry(1,1).scale(rx,ry,rz).translate(x,y,z),p=geo.attributes.position;
  const a=[];
  for(let i=0;i<p.count;i+=3){
    const hm=(Math.sin(p.getX(i)*4.5+p.getY(i)*2.2+p.getZ(i)*3.4)+1)*.5;
    const k=seed(n*2.3+i*17.0);
    c.set(tint?(k>.64?0x9c6655:0x746249):(k>.66?0x708747:k>.28?0x536e39:0x405731));
    c.multiplyScalar(.79+hm*.275+clamp((p.getY(i)-2.1)*.05,0,.22));for(let j=0;j<3;j++)a.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(a,3));leaves.push(geo);
 };
 woody([0,0,0],[.08,3.60,.05],.18,.067);
 for(let i=0;i<6;i++){
  const t=i*2.39996, spread=(.76+seed(i+kind*7)*.60)*(spire?.46:1);
  const x=Math.cos(t)*spread,z=Math.sin(t)*spread,y=2.80+(i%3)*.53+(spire?i*.10:0);
  woody([0,1.9+(i%4)*.25,0],[x,y-.35,z],.063,.020);
  crown(x,y,z,spire?.66:.95+seed(i)*.28,spire?1.16:.78+seed(i+8)*.30,spire?.68:1.07,i);
 }
 crown(.12,4.36+(spire?.47:0),.04,spire?.63:1.05,1.18,spire?.64:1.05,12);
 const b=merge(parts),f=merge(leaves);
 for(const g of [...parts,...leaves])g.dispose();
 return {b,f};
}
export function standTrees45(T,merge,group,trees,{shadow=true}={}){
 if(!trees.length)return 0;
 const o=new T.Object3D(), tint=new T.Color(), bark=new T.MeshStandardMaterial({color:0x665446,roughness:.99}), leaf=new T.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:.91});
 for(let k=0;k<3;k++){
  const rows=trees.filter((p,i)=>(p.kind??Math.abs(Math.floor(p.x*17+p.z*29)))%3===k);
  if(!rows.length)continue;
  const {b,f}=treeAssets(T,merge,k);
  const trunk=new T.InstancedMesh(b,bark,rows.length), canopy=new T.InstancedMesh(f,leaf,rows.length);
  trunk.name='Léman · troncs et branches';canopy.name='Léman · feuillage nuancé';
  rows.forEach((p,i)=>{
    const q=seed(p.x*2.34+p.z*7.3),s=p.s??(.78+q*.41);
    o.position.set(p.x,p.y,p.z);o.rotation.y=q*6.28;o.scale.set(s*(.84+q*.23),s,s*(1.04-q*.20));o.updateMatrix();
    trunk.setMatrixAt(i,o.matrix);canopy.setMatrixAt(i,o.matrix);canopy.setColorAt(i,tint.setScalar(.82+q*.18));
  });
  trunk.computeBoundingSphere();canopy.computeBoundingSphere();canopy.castShadow=shadow;trunk.receiveShadow=canopy.receiveShadow=true;group.add(trunk,canopy);
 }
 return trees.length;
}
export function shoreline45(T,g,{Y,hAt,piers,seedZ=170}){
 const runs=[];
 const excluded=(x,z)=>(piers||[]).some(p=>x>=p.bb[0]-1.8&&x<=p.bb[1]+1.8&&z>=p.bb[2]-1.8&&z<=p.bb[3]+1.8);
 for(let z=seedZ-61;z<=seedZ+130;z+=1.72){
  if(Math.abs(z-seedZ)<11)continue;
  for(let x=-111;x<-41;x+=.67){
   const wet=hAt(x,z), bank=hAt(x+2.2,z);
   if(wet===null||bank===null||wet>.47||wet< -2.1||bank<.7||bank>4.3||excluded(x,z)) continue;
   runs.push({x,z,y:Y+.15+Math.min(.42,bank*.18)});break;
  }
 }
 if(!runs.length)return {count:0,runs};
 const rock=new T.IcosahedronGeometry(1,0);
 const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.99,flatShading:true}), mes=new T.InstancedMesh(rock,m,runs.length*2);
 mes.name='Montreux · enrochement du quai';
 const o=new T.Object3D(),c=new T.Color();
 runs.forEach((p,i)=>{for(let j=0;j<2;j++){
  const a=seed(i*3+j*17),b=seed(i+j*39);
  o.position.set(p.x-j*.49,p.y-j*.32,p.z+(j-.5)*.51);
  o.rotation.set((b-.5)*.56,a*6.28,(a-.5)*.41);o.scale.set(.47+.42*a,.33+.25*b,.52+.45*b);o.updateMatrix();
  mes.setMatrixAt(i*2+j,o.matrix);mes.setColorAt(i*2+j,c.set([0x8e897e,0x726e62,0x9b9587,0x766a5d][Math.floor(a*4)]));
 }});
 mes.computeBoundingSphere();mes.receiveShadow=true;g.add(mes);return {count:mes.count,runs};
}
// Position the planting bands by landmarks, never across a surveyed route or a reserved POI.
export function plantWalks45({anchors,roads,floor,clear,reserve=[],limit=22,track=()=>false,spread=44,minRadius=9}){
 const seen=[], bins=new Map(),cell=20;
 for(const r of roads) for(let i=1;i<r.p.length;i++){
  const [x,z]=r.p[i-1],[a,b]=r.p[i],dx=a-x,dz=b-z,l=dx*dx+dz*dz;if(l<.1)continue;
  const w=(r.w||3)*.5+(r.car||/primary|secondary/.test(r.k)?3.15:2.15);
  for(let k=Math.floor((Math.min(x,a)-w)/cell);k<=Math.floor((Math.max(x,a)+w)/cell);k++)
   for(let j=Math.floor((Math.min(z,b)-w)/cell);j<=Math.floor((Math.max(z,b)+w)/cell);j++){
    const key=k+':'+j;if(!bins.has(key))bins.set(key,[]);bins.get(key).push({x,z,dx,dz,l,w});
   }
 }
 const forbidden=(x,z)=>(bins.get(Math.floor(x/cell)+':'+Math.floor(z/cell))||[]).some(e=>{
   const t=clamp(((x-e.x)*e.dx+(z-e.z)*e.dz)/e.l,0,1);return Math.hypot(x-e.x-t*e.dx,z-e.z-t*e.dz)<e.w;
 });
 const land=(x,z)=>{const a=floor(x,z);return a!=null&&Number.isFinite(a);};
 const needs=Math.max(1,Math.ceil(limit/Math.max(1,anchors.length)));
 for(const [m,[x0,z0]] of anchors.entries()){
  let found=0;
  for(let i=0;i<96&&seen.length<limit&&found<needs;i++){
   const az=i*2.399963+m*.21, r=minRadius+Math.sqrt(i/96)*(spread-minRadius),x=x0+r*Math.cos(az),z=z0+r*Math.sin(az);
   if(!land(x,z)||track(x,z)||forbidden(x,z)||!clear(x,z,1.76))continue;
   const y=floor(x,z);
   if([[1,1],[-1,1],[1,-1],[-1,-1]].some(([a,b])=>!land(x+a,z+b)||Math.abs(y-floor(x+a,z+b))>1.30))continue;
   if(reserve.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+1.4)||seen.some(p=>Math.hypot(x-p.x,z-p.z)<5.7))continue;
   const t=seed(x*7+z*3);
   seen.push({x,y,z,s:.73+t*.43,kind:i%11===0?2:i%4===0?1:0});found++;
  }
 }
 return seen;
}
