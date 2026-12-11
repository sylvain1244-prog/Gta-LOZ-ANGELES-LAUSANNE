// Compact public park stage. Front faces local +Z; floorAt supplies the actual walkable deck.
export function buildVeveyStage(T,{x=0,z=0,y=0,heading=0}={}){
 if(![x,z,y,heading].every(Number.isFinite)) throw new TypeError('Invalid Vevey stage anchor');
 const group=new T.Group();group.name='Vevey · Scène du Parc';group.position.set(x,y,z);group.rotation.y=heading;
 const boxes=[], bulbs=[], collisions=[], c=Math.cos(heading),s=Math.sin(heading);
 const toWorld=(a,b)=>[x+c*a+s*b,z-s*a+c*b];
 const local=(a,b)=>[c*(a-x)-s*(b-z),s*(a-x)+c*(b-z)];
 const box=(x,y,z,w,h,d,color,rx=0,ry=0,rz=0)=>boxes.push([x,y,z,w,h,d,color,rx,ry,rz]);
 const floorTop=.32, stepTop=.16;
 const pine=0x87725f, lightPine=0x9a8269, charcoal=0x222a2d, dark=0x303638, silver=0x8c9290, roof=0x465150, honey=0xf1ba72;
 const blocker=(a,b,hw,hd,top)=>{
  const [cx,cz]=toWorld(a,b);
  collisions.push({x:cx,z:cz,hw:Math.abs(c)*hw+Math.abs(s)*hd,hd:Math.abs(s)*hw+Math.abs(c)*hd,y0:y,top:y+top,
   poly:[toWorld(a-hw,b-hd),toWorld(a+hw,b-hd),toWorld(a+hw,b+hd),toWorld(a-hw,b+hd)]});
 };
 const light=(x,y,z,r,color=honey)=>bulbs.push([x,y,z,r,r,r,color,0,0,0]);
 box(0,.06,0,8.8,.32,5.1,charcoal);
 for(let i=0;i<27;i++)box(-4.29+i*.33,.27,0,.315,.10,4.96,i%5===0?lightPine:i%3===0?0x92775e:pine);
 box(0,stepTop/2,2.73,4.7,stepTop,.36,dark);
 box(0,.025,3.045,4.85,.05,.27,0x646466);
 // Assises et bacs bas restent aux extrémités; les 4,7 m de passage central ne changent pas.
 for(const i of [-1,1]){
  box(i*3.22,.43,2.81,1.08,.094,.35,0xa78463);
  for(const j of [-1,1])box(i*3.22+j*.32,.214,2.81,.11,.43,.27,charcoal);
  box(i*3.22,.60,2.50,1.08,.23,.05,0x8c6c55);
  blocker(i*3.22,2.81,.54,.18,.49);
  box(i*4.07,.2,2.75,.66,.39,.69,0x696457);
  box(i*4.07,.412,2.75,.68,.043,.71,0x837567);
  for(let j=0;j<5;j++){
   const a=j*1.71,xx=i*4.07+.183*Math.cos(a),zz=2.75+.16*Math.sin(a);
   box(xx,.52+(j%2)*.045,zz,.19,.25,.19,[0x596d51,0x738255,0x647752][j%3],.32*Math.sin(a),a,.35*Math.cos(a));
  }
  blocker(i*4.07,2.75,.34,.356,.44);
 }
 for(const i of [-1,1]){
  const a=i*4.13;
  for(const b of [-2.26,2.18]){
   box(a,1.95,b,.13,3.7,.13,charcoal);
   box(a,.37,b,.43,.1,.42,silver);
   blocker(a,b,.105,.105,3.7);
  }
  box(a,3.64,0,.12,.14,4.65,dark,-.061);
  box(a,2.98,-2.25,.08,1.24,.08,silver,0,0,i*.42);
  const lx=i*3.49;
  box(lx,.69,-.95,.53,.73,.48,charcoal);
  for(let slot=0;slot<6;slot++)box(lx,.48+slot*.082,-.701,.43,.025,.014,0x646765);
  box(lx,.47,-.7,.07,.027,.02,0xcb945a);
  blocker(lx,-.95,.265,.24,1.04);
 }
 box(0,2.02,-2.42,8.1,3.39,.17,charcoal);blocker(0,-2.42,4.05,.085,3.66);
 for(let i=0;i<29;i++)box(-3.9+i*.278,1.71,-2.322,.074,2.65,.048,i%3===0?0x907258:0x684f42);
 box(0,2.74,-2.286,3.14,.32,.046,0x3e5851);
 box(0,2.91,-2.266,3.22,.028,.034,0xb8a688);
 box(0,2.57,-2.266,3.22,.028,.034,0xb8a688);
 for(let j=0;j<6;j++)box(-.44+j*.175,2.73+[(.02),.044,.106,.135,.115,.066][j],-2.25,.035,.16,.022,0xd7bd95,0,0,-.16);
 box(0,3.82,0,8.95,.12,5.55,roof,-.061);
 box(0,3.94,2.73,9.05,.27,.12,dark);
 box(0,3.59,2.67,8.9,.075,.08,0xa5977e);
 box(0,3.67,-2.71,9.05,.14,.13,dark);
 for(let i=0;i<13;i++){
  const lx=-3.95+i*.65833,b=2.37,t=.035*Math.sin(i*.8);
  box(lx,3.55+t,b,.053,.1,.053,charcoal); light(lx,3.47+t,b,.041,0xc8a378);
 }
 for(let i=0;i<7;i++)light(-1.78+i*.593,.171,2.916,.022,0xbfa17a);
 for(const a of [-2.4,0,2.4]){
  box(a,3.61,.75,.29,.16,.22,charcoal);
  light(a,3.51,.75,.051,0xc5ac88);
 }
 const composer=new T.Object3D(), color=new T.Color(), geometry=new T.BoxGeometry(1,1,1);
 const build=(rows,geo,material,name)=>{
  const o=new T.InstancedMesh(geo,material,rows.length);o.name=name;
  for(let i=0;i<rows.length;i++){
   const [x,y,z,w,h,d,col,rx,ry,rz]=rows[i];composer.position.set(x,y,z);composer.rotation.set(rx,ry,rz);
   composer.scale.set(w,h,d);composer.updateMatrix();o.setMatrixAt(i,composer.matrix);o.setColorAt(i,color.setHex(col));
  }
  o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true;o.computeBoundingSphere();group.add(o);
 };
 build(boxes,geometry,new T.MeshStandardMaterial({color:0xffffff,roughness:.78,metalness:.12}),'Estrade, bois et acier');
 build(bulbs,new T.SphereGeometry(1,7,5),new T.MeshBasicMaterial({color:0xffffff}),'Guirlande et nez de marche');
 const floorAt=(wx,wz)=>{
  const [a,b]=local(wx,wz);
  if(Math.abs(a)<4.4&&Math.abs(b)<2.55)return y+floorTop;
  if(Math.abs(a)<2.35&&b>=2.55&&b<2.91)return y+stepTop;
  return null;
 };
 return {group,collisions,floorAt,toWorld,local,footprint:[-4.53,4.53,-2.8,3.18], entrance:toWorld(0,3.35)};
}
