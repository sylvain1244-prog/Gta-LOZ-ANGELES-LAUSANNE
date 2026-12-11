// Race-local paint reflections and lights; never change the purchased colour or shared model materials.
const pools=new WeakMap(),skins=new WeakMap();
const sat=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const bell=(x,w)=>Math.exp(-Math.pow(x/w,2));
function newPool(T){
 const w=192,h=96,a=new Uint8Array(w*h*4),n=48,glow=new Uint8Array(n*n*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const v=(y+.5)/h,u=(x+.5)/w,ang=u*6.2831853;
   const sky=sat((v-.41)*3.8);
   const a1=bell(Math.cos(ang-.63)-.67,.136)*bell(v-.70,.069);
   const a2=bell(Math.cos(ang+1.49)-.75,.16)*bell(v-.59,.081);
   const a3=bell(v-.50,.035)*(0.12+0.16*Math.max(0,Math.sin(ang*3+.4)));
   const col0=28+sky*64;
   const p=(y*w+x)*4;
   a[p]=Math.round(sat(col0+a1*148+a2*82+a3*94,0,255));
   a[p+1]=Math.round(sat(col0+sky*10+a1*140+a2*104+a3*95,0,255));
   a[p+2]=Math.round(sat(col0+sky*29+a1*120+a2*129+a3*98,0,255));
   a[p+3]=255;
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const r=Math.hypot((x+.5)*2/n-1,(y+.5)*2/n-1),i=(x+n*y)*4;
   glow[i]=glow[i+1]=glow[i+2]=255;glow[i+3]=Math.round(255*sat(1-r)**2.25);
 }
 const env=new T.DataTexture(a,w,h),light=new T.DataTexture(glow,n,n);
 env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;env.magFilter=T.LinearFilter;env.minFilter=T.LinearFilter;env.needsUpdate=true;
 light.magFilter=T.LinearFilter;light.needsUpdate=true;
 return {env,light,refs:0};
}
function attachMesh(T,parent,g,mat,x,y,z){
 const m=new T.Mesh(g,mat);m.position.set(x,y,z);parent.add(m);return m;
}
const cupCodes=['01','17','24','38','52','73'];
function badgeTex(T,id,player){
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=184;c.height=70;
 const x=c.getContext('2d');if(!x)return null;
 x.fillStyle='#121a22';x.fillRect(6,6,172,58);
 x.strokeStyle=player?'#f4db9c':'#bbc6d0';x.lineWidth=3;x.strokeRect(7,7,170,56);
 x.fillStyle=player?'#f4db9c':'#e2e9ed';x.textBaseline='middle';x.textAlign='center';
 x.font='800 28px sans-serif';x.fillText(id,35,35);
 x.fillRect(64,17,2,36);x.font='700 16px sans-serif';x.fillText('LÉMAN',119,29);
 x.font='600 9px sans-serif';x.fillText('MOTORSPORT',119,47);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 return tex;
}
export function prepareRaceCarVisual(T,k,gear={},isPlayer=false){
 if(!k?.g||!k.chassis||!k.M)return {update(){},dispose(){}};
 const previous=skins.get(k);if(previous)previous.dispose();
 const L=Number(k.M.len)||4.5,W=Number(k.M.wid)||1.85;
 let shared=pools.get(T);if(!shared){shared=newPool(T);pools.set(T,shared);}shared.refs++;
 const cloned=new Map(), swap=[], add=new T.Group(), geos=new Set(), mats=new Set(), uniqueTex=new Set(), sides=[-1,1], oldPaint=k.paint, oldTail=k.tailM, oldHead=k.headM;
 add.name='Finition course · reflets, feux, échappement';
 k.chassis.add(add);
 const makeMat=(C,p)=>{const m=new C(p);mats.add(m);return m;};
 const geo=g=>{geos.add(g);return g;};
 const translate=(mesh,x,y,z)=>{mesh.position.set(x,y,z);return mesh;};
 const clone=(mat,config)=>{
  if(!mat?.clone)return mat;
  if(!cloned.has(mat)){const m=mat.clone();config(m);mats.add(m);cloned.set(mat,m);}
  return cloned.get(mat);
 };
 function litPaint(m){
   if(!m.isMeshStandardMaterial)return;
   m.envMap=shared.env;m.envMapIntensity=.92;m.roughness=sat(m.roughness*.83,.23,.43);
   m.metalness=sat(m.metalness,.28,.58);
   if(m.isMeshPhysicalMaterial){m.clearcoat=Math.max(.64,m.clearcoat);m.clearcoatRoughness=.23;}
   m.needsUpdate=true;
 }
 const wants=m=>m&&(m===oldHead||m===oldTail||m===oldPaint||m===k.shell?.material);
 const tail=clone(oldTail,m=>{m.roughness=.27;m.emissive?.setHex(0xff2922);});
 const head=clone(oldHead,m=>{m.roughness=.20;m.emissive?.setHex(0xd9ecff);});
 k.g.traverse(o=>{
  if(!o.isMesh||!o.material||o.parent===add)return;
  const src=o.material,next=Array.isArray(src)?src.map(m=>wants(m)?clone(m,litPaint):m):wants(src)?clone(src,litPaint):src;
  if((Array.isArray(src)&&next.some((m,i)=>m!==src[i]))||(!Array.isArray(src)&&next!==src)){swap.push([o,src]);o.material=next;}
 });
 if(oldPaint)k.paint=clone(oldPaint,litPaint);
 if(oldTail)k.tailM=tail;
 if(oldHead)k.headM=head;
 // Find the rearmost painted panel and lamp anchors on each rig instead of assuming one body silhouette.
 const b=new T.Box3();
 k.g.updateMatrixWorld(true);
 if(k.shell){
   const inv=k.chassis.matrixWorld.clone().invert();
   k.shell.geometry.computeBoundingBox();
   b.copy(k.shell.geometry.boundingBox).applyMatrix4(inv.multiply(k.shell.matrixWorld));
 }
 const rear=Number.isFinite(b.min.z)?b.min.z:-L*.5;
 const flank=Number.isFinite(b.max.x)?Math.max(.42,Math.abs(b.max.x)):W*.46;
 const shoulder=Number.isFinite(b.max.y)?sat(b.max.y*.54,.40,.78):.61;
 const backlight=makeMat(T.MeshBasicMaterial,{color:0xff301b,map:shared.light,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.19,toneMapped:false});
 const lightPlane=geo(new T.PlaneGeometry(W*.38,.30).rotateY(Math.PI));
 const bloom=sides.map(s=>attachMesh(T,add,lightPlane,backlight,flank*.69*s,shoulder,rear-.09));
 // One short low-strength glow on acceleration boost; not a point light.
 const after=makeMat(T.MeshBasicMaterial,{color:0x85baff,map:shared.light,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:0,toneMapped:false});
 const exhaustGeo=geo(new T.PlaneGeometry(W*.87,.24).rotateY(Math.PI));
 const exhaust=attachMesh(T,add,exhaustGeo,after,0,.34,rear-.17);exhaust.visible=false;
 const originalWing=k.chassis.children.some(o=>o!==add&&/spoiler|wing|aileron/i.test(o.name));
 if(gear.ail&&!originalWing){
   const carbon=makeMat(T.MeshStandardMaterial,{color:0x202933,roughness:.34,metalness:.45,envMap:shared.env,envMapIntensity:.63});
   const y=shoulder+.33, z=rear+.28;
   attachMesh(T,add,geo(new T.BoxGeometry(W*.86,.05,.18)),carbon,0,y,z).rotation.x=-.11;
   const post=geo(new T.BoxGeometry(.06,.27,.095)),end=geo(new T.BoxGeometry(.035,.11,.22));
   for(const s of sides){
    attachMesh(T,add,post,carbon,s*W*.245,y-.13,z+.02).rotation.x=-.19;
    attachMesh(T,add,end,carbon,s*W*.43,y+.015,z);
   }
 }
 const badge=badgeTex(T,isPlayer?'01':cupCodes[1+((Number(k.M.price)||0)%5+5)%5]||'17',isPlayer);
 if(badge){
   uniqueTex.add(badge);
   const bm=makeMat(T.MeshBasicMaterial,{map:badge,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
   const bp=attachMesh(T,add,geo(new T.PlaneGeometry(.32,.122).rotateY(Math.PI)),bm,0,Math.max(.35,shoulder-.09),rear-.046);
   bp.renderOrder=2;
 }
 let dead=false, brake=0, flicker=0, boost=0;
 const rig={
   update({speed=0,steer=0,braking=false,boosting=false}={},dt=0){
    if(dead)return;
    const f=Math.min(.08,Math.max(0,Number(dt)||0));
    brake+=(Number(!!braking)-brake)*Math.min(1,f*17);
    boost+=(Number(!!boosting&&Math.abs(speed)>6)-boost)*Math.min(1,f*13);
    flicker+=f;
    if(tail)tail.emissiveIntensity=.77+brake*2.24;
    if(head)head.emissiveIntensity=Math.max(Number(head.emissiveIntensity)||0,1.6);
    backlight.opacity=.19+brake*.27;
    for(const m of bloom){m.scale.setScalar(1+brake*.16);m.visible=brake>.035||Math.abs(speed)>1;}
    exhaust.visible=boost>.02;
    if(exhaust.visible){after.opacity=boost*(.45+.13*Math.sin(flicker*48));exhaust.position.z=rear-.15-boost*.10;exhaust.scale.x=.88+.19*boost;}
   },
   dispose(){
    if(dead)return;dead=true;add.removeFromParent();
    for(const [o,src] of swap)o.material=src;
    k.paint=oldPaint;k.tailM=oldTail;k.headM=oldHead;
    for(const m of mats)m.dispose();for(const g of geos)g.dispose();for(const t of uniqueTex)t.dispose();
    if(--shared.refs===0){shared.env.dispose();shared.light.dispose();pools.delete(T);}
    skins.delete(k);
   }
 };
 skins.set(k,rig);return rig;
}
