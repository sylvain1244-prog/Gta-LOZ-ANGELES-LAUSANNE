// Décors originaux, inspirés des jardins lausannois : aucun asset externe.
export const OUCHY_SPOTS = [
  { id:'ouchy_garden', x:-100, z:-30, name:'Jardin des Platanes', t:'🌳', col:'#467748', big:true },
  { id:'ouchy_play', x:77, z:-29, name:'Place de jeux du Léman', t:'🌳', col:'#467748', big:true },
];
export const OUCHY_WANDER = [
  {x:-105,z:-6,lo:-123,hi:-91,dir:1},
  {x:30,z:-6,lo:18,hi:45,dir:-1},
  {x:105,z:-6,lo:91,hi:123,dir:1},
];
export const OUCHY_AREAS = [
  {kind:'park',p:[[-130,-42],[-104,-42],[-104,-23],[-130,-23]]},
  {kind:'park',p:[[43,-42],[75,-42],[75,-21],[43,-21]]},
  {kind:'garden',p:[[-155,-122],[4,-122],[4,-105],[-155,-105]]},
];
export function makeOuchyDecor(THREE,{g,Y,b,solids,std,box,cyl,sph,label,ctex}) {
  const mats={}, m=(c)=>mats[c]??=std(c,{r:.83});
  const pale=0xc4b79d, base=0x948972, hedge=0x3a5336, pine=0x506a3c, iron=0x25383e, timber=0x926448, white=0xe1ded1, glass=0x4b6267;
  const B=(c,w,h,d,x,y,z,ry=0)=>b.add(m(c),box(w,h,d,x,Y+y,z,ry));
  const C=(c,r1,r2,h,x,y,z,n=8)=>b.add(m(c),cyl(r1,r2,h,x,Y+y,z,n));
  const L=(c,r,x,y,z)=>b.add(m(c),sph(r,x,Y+y,z,7));
  const block=(x,z,hw,hd,h)=>solids.push({x,z,hw,hd,y0:Y,top:Y+h});
  const board=(c,a,bb,w,d=w)=>{
    const u=new THREE.Vector3(a[0],Y+a[1],a[2]),v=new THREE.Vector3(bb[0],Y+bb[1],bb[2]),k=v.clone().sub(u);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),k.clone().normalize());
    b.add(m(c),new THREE.BoxGeometry(w,k.length(),d).applyQuaternion(q).translate(...u.add(v).multiplyScalar(.5).toArray()));
  };
  let seed=585327;
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  function grained(background,a,bb,w,h,step){
    return ctex(128,128,(c,W,H)=>{
      c.fillStyle=background;c.fillRect(0,0,W,H);
      if(step){for(let j=0;j<128;j+=step){c.fillStyle=a;c.fillRect(0,j,W,1);for(let i=0;i<W;i+=32)c.fillRect((i+(j/step%2?16:0))%128,j,1,step);}}
      for(let i=0;i<2500;i++){c.globalAlpha=.08+rnd()*.22;c.fillStyle=i%2?a:bb;c.fillRect(rnd()*128,rnd()*128,1+rnd()*1.6,1+rnd()*1.5);} c.globalAlpha=1;
    },w,h);
  }
  const clay=new THREE.MeshStandardMaterial({map:grained('#a97050','#553524','#f3b77f',6,4,0),roughness:.98});
  const gravel=new THREE.MeshStandardMaterial({map:grained('#baab91','#605342','#f3dabb',9,5,0),roughness:.97});
  const plaster=[['#d9c4a3','#8c7759','#eee1cf'],['#b9c4c4','#68787c','#e8ece7'],['#ceb299','#8e715b','#ead3c2']].map(cols=>new THREE.MeshStandardMaterial({map:grained(...cols,3,4,0),roughness:.91}));
  function surface(mat,w,d,x,z,y=.03){const p=new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),mat);p.position.set(x,Y+y,z);p.receiveShadow=true;g.add(p);}
  function bench(x,z){B(timber,2.2,.10,.52,x,.49,z);B(timber,2.2,.39,.10,x,.77,z-.26);for(const u of [-.83,.83])B(iron,.14,.49,.43,x+u,.244,z);block(x,z,1.11,.31,.98);}
  function raised(x,z,w,d){B(base,w,.44,d,x,.22,z);B(pale,w+.06,.12,d+.06,x,.46,z);B(hedge,w-.24,.50,d-.24,x,.75,z);block(x,z,w/2,d/2,1);for(let i=0;i<4;i++)L(i%2?0x784661:0xae8050,.135,x-w*.31+i*w*.20,.99,z);}
  function fence(x,z,w,d,dir){
    const count=Math.max(1,Math.ceil(Math.max(w,d)/1.46));
    B(iron,w||.09,.08,d||.09,x,1.12,z);
    B(iron,w||.09,.08,d||.09,x,.52,z);
    for(let i=0;i<=count;i++){const t=i/count-.5;B(i%3?iron:pale,.105,1.14,.105,x+w*t,.57,z+d*t);}
    block(x,z,w?w/2:.08,d?d/2:.08,1.18);
  }
  // Plantations basses, parcours ouvert ; le mobilier ne touche ni le m2, ni les portes, ni le débarcadère.
  surface(gravel,25,17,-117,-32);
  for(const x of [-127,-108]){raised(x,-39,3.3,1.5);raised(x,-25,4,1.3);}
  bench(-118,-36);bench(-118,-27);
  C(pale,1.24,1.32,.30,-123,.15,-32,12);C(glass,1.02,1.02,.045,-123,.302,-32,12);C(pale,.14,.22,.55,-123,.48,-32,10);L(0x98bdc2,.095,-123,.82,-32);block(-123,-32,1.31,1.31,.82);
  const plaque=label('Jardin des Platanes','#f8f0d8','rgba(46,65,51,.90)',3.8);plaque.position.set(-106,Y+1.9,-33);g.add(plaque);
  surface(clay,27,17,59,-31);
  fence(59,-39.55,27,0);fence(59,-22.45,27,0);fence(45.5,-31,0,17);fence(72.5,-36,0,7);fence(72.5,-25.3,0,5.6);
  surface(gravel,7.8,3.4,75.5,-29,.05);
  const play=label('Place de jeux du Léman','#f8f0d8','rgba(46,65,51,.90)',4.5);play.position.set(75,Y+2.25,-29);g.add(play);
  // Portique à deux balançoires. Animation légère de chaque assise, pas de PNJ ajouté.
  const teal=0x356b71, red=0xa74f3f, ochre=0xe0ac54;
  for(const x of [50,56]) { board(timber,[x,.04,-37.4],[x,3,-35.8],.20);board(timber,[x,.04,-34.2],[x,3,-35.8],.20);block(x,-37.4,.13,.13,.22);block(x,-34.2,.13,.13,.22); }
  B(teal,6.48,.19,.20,53,3,-35.8);
  const swings=[];
  for(const dx of [-1.35,1.35]) {
    const pivot=new THREE.Group();pivot.position.set(53+dx,Y+2.92,-35.8);g.add(pivot);
    for(const sx of [-.27,.27]){const chain=new THREE.Mesh(new THREE.CylinderGeometry(.019,.019,2.13,6),m(iron));chain.position.set(sx,-1.065,0);pivot.add(chain);}
    const seat=new THREE.Mesh(new THREE.BoxGeometry(.66,.08,.31),m(red));seat.position.y=-2.15;pivot.add(seat);swings.push(pivot);
  }
  // Cabane avec petit toboggan, table de jeu et trois rondins d'équilibre.
  const sx=64,sz=-33;
  for(const dx of [-.9,.9])for(const dz of [-.85,.85]){ B(timber,.15,2.8,.15,sx+dx,1.4,sz+dz);block(sx+dx,sz+dz,.075,.075,2.8); }
  B(timber,2,.18,1.95,sx,1.35,sz);
  B(teal,1.98,.63,.10,sx,1.92,sz-.87);
  board(red,[sx-1.16,2.49,sz],[sx-1.16,2.94,sz-.95],.11);board(red,[sx+1.16,2.49,sz],[sx+1.16,2.94,sz-.95],.11);
  const roof=new THREE.ConeGeometry(1.75,.76,4).rotateY(Math.PI/4).translate(sx,Y+2.87,sz);b.add(m(red),roof);
  board(ochre,[sx,1.42,sz+.9],[sx,.16,sz+4.2],.78,.10);
  for (const d of [-.44,.44]) board(teal,[sx+d,1.54,sz+.9],[sx+d,.28,sz+4.2],.12);
  for(let i=0;i<5;i++) B(timber,.84,.12,.13,sx,.28+i*.24,sz-1.34-i*.08);
  for(let i=0;i<3;i++) {C(i%2?teal:timber,.34,.39,.24+i*.09,48+i*1.3,.12+i*.045,-27.1);block(48+i*1.3,-27.1,.35,.35,.30);}
  raised(68,-37.3,3.2,1.44); bench(69,-24.8);bench(56,-24.8);
  // Revenants sur les côtés et à l'arrière des immeubles : volets, appuis, soubassements, petites cours.
  for(const [i,x] of [-134,-112,-30,-8].entries()){
    const w=18,z=-90,ys=8,side=plaster[i%3],frame=i%2?0xb7ae90:white,shutter=[0x50675c,0x315f65,0x825c52,0x4b6577][i];
    const house=new THREE.Mesh(new THREE.BoxGeometry(w,16,16),side);house.position.set(x,Y+ys,z);house.receiveShadow=true;g.add(house);
    B(base,18.09,.67,16.12,x,.37,z);B(pale,18.16,.25,16.15,x,12.05,z);
    for(const y of [1.78,5.22,8.7,12.8])for(const sideSign of [-1,1]){
      const xx=x+sideSign*9.04;
      for(const zz of [-95.8,-91.9,-87.9,-84.2]){B(frame,.16,1.63,1.31,xx,y,zz);B(glass,.21,1.38,1.08,xx,y,zz);for(const k of [-.76,.76])B(shutter,.22,1.56,.28,xx,y,zz+k);B(pale,.31,.13,1.56,xx,y-.84,zz);}
      const zz=z+sideSign*8.04;
      for(const dx of [-6.5,-3.35,0,3.35,6.5]){if(y<2&&Math.abs(dx)<1)continue;B(frame,1.38,1.58,.17,x+dx,y,zz);B(glass,1.15,1.35,.22,x+dx,y,zz);B(frame,.08,1.36,.24,x+dx,y,zz);for(const k of [-.87,.87])B(shutter,.36,1.58,.22,x+dx+k,y,zz); B(pale,1.65,.12,.42,x+dx,y-.83,zz);}
    }
    if(i===0){const sign=label('Maison du Quai','#fff0cf','rgba(39,52,58,.93)',2.85);sign.position.set(x,Y+2.9,-81.75);g.add(sign);}
    surface(gravel,13,11,x,-108);
    B(pale,13,.78,.26,x,.4,-114);block(x,-114,6.5,.14,.78);
    raised(x-4.3,-110,2.3,1.26);raised(x+4.3,-110,2.3,1.26);bench(x,-107.5);
    for(const d of [-7.4,7.4]){B(iron,.09,1.24,.1,x+d,.62,-100.5);L(0xf9d997,.11,x+d,1.27,-100.5);}
  }
  // Deux vitrines latérales, aplombs de façade et auvents sans empiéter sur le chemin.
  for(const x of [-30,-8])for(const d of [-5.1,5.1]){
    B(iron,3.2,1.93,.17,x+d,1.37,-81.92);B(glass,2.95,1.69,.20,x+d,1.37,-81.87);
    B(pale,3.35,.13,.38,x+d,.40,-81.83);B(iron,.10,1.82,.22,x+d,1.37,-81.84);
    board(x===-8?red:teal,[x+d,2.55,-81.96],[x+d,2.29,-81.23],3.3,.08);
  }
  return {swings, kick:0, clock:0};
}
export function updateOuchyDecor(sc,p,dt) {
  const d=sc.decor;if(!d)return;
  d.clock+=Math.min(dt,.05)*(2.1+2.3*d.kick);d.kick=Math.max(0,d.kick-dt*.63);
  if(Math.hypot(p.x-53,p.z+35.8)>75)return;
  d.swings.forEach((o,i)=>o.rotation.x=Math.sin(d.clock+i*.86)*(.055+d.kick*.30));
}
