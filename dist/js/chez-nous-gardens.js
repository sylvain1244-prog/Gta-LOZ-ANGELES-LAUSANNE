// The two fictional gardens share the existing Sainte-Luce terrain mesh.
// Furniture and rails are placed away from the original street and door.
export const ROSE_GARDEN={x:-137.85,z:437.65,id:'pc_roseraie',name:'Jardin des Rosiers',t:'🌿',col:'#49694f'};
export const LOWER_GARDEN={x:-140.2,z:453.8,id:'pc_jardin_bas',name:'Jardin des Érables',t:'🌳',col:'#587653'};
const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
const road=(n,p,w)=>({n,p,w,k:'footway',surface:'paved'});
export const HOME_GARDEN_PATHS=[
 road('Entrée du Jardin des Rosiers',[[-141.5,445.24],[-140.7,443.5],[-139.9,441.55],[-139.4,439.6]],1.72),
 road('Entrée du Jardin des Érables',[[-136.0,445.91],[-136.6,448.05],[-140.15,450.55],[-140.2,453.8]],1.66),
];
export const HOME_GARDEN_AREAS=[
 {kind:'walk',p:rect(-168.7,427.8,-166.7,437.0)},
 {kind:'grass',p:rect(-142.8,434.95,-132.8,441.17)},
 {kind:'grass',p:rect(-144,451.0,-136.4,456.75)},
 {kind:'walk',p:rect(-140.75,438.95,-136.0,440.9)},
 {kind:'concrete',p:rect(-141.2,452.6,-137.8,455.05)},
];

export function makeHomeGardens(THREE,{g,Y,hz,free,solids,label,merge,makeHuman,offRoad=()=>true}){
 const level=(x,z)=>Y+hz(x,z),root=new THREE.Group();
 root.name='Chez nous · Jardins et promenade';g.add(root);
 const avg=(a,b)=>(a+b)*.5;
 const mat=(color,emissive=0)=>new THREE.MeshStandardMaterial({color,roughness:.8,metalness:color===0x2d4341?.29:0,emissive,emissiveIntensity:emissive?.5:0});
 const iron=mat(0x2d4341),stone=mat(0xb1a494),cap=mat(0xc7bca8),light=mat(0xffedc4,0xffdfaa);
 const wood=mat(0x8b5c40),olive=mat(0x596b42),olive2=mat(0x4a6549),auburn=mat(0xa2684d),pink=mat(0xab4d66),cream=mat(0xe0aa86);
 const materials=new Map(), props=[], fences=[];
 const safe=(x,z,d=.22)=>[[0,0],[d,d],[-d,-d],[-d,d],[d,-d]].every(([a,b])=>free(x+a,z+b));
 const place=(v,m,x,y,z,rot=0)=>{
  let q=v;if(v.index){q=v.toNonIndexed();v.dispose();}q.rotateY(rot);q.translate(x,y,z);
  if(!materials.has(m))materials.set(m,[]);materials.get(m).push(q);
 };
 const box=(m,w,h,d,x,y,z,r=0)=>place(new THREE.BoxGeometry(w,h,d),m,x,y,z,r);
 const cyl=(m,r,t,h,x,y,z)=>place(new THREE.CylinderGeometry(r,t,h,9),m,x,y,z);
 const block=(x,z,w,d,h)=>{solids.push({x,z,hw:w/2,hd:d/2,y0:level(x,z)-.27,top:level(x,z)+h});props.push([x,z]);};
 const beam=(m,t,d,a,b)=>{
  const q=new THREE.Vector3(...a),v=new THREE.Vector3(...b).sub(q);
  let geo=new THREE.BoxGeometry(t,v.length(),d).toNonIndexed();
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize()));
  const c=q.addScaledVector(v,.5);place(geo,m,c.x,c.y,c.z);
 };
 function fence(path,stoneOnly=false){
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1], [X,Z]=path[i],l=Math.hypot(X-x,Z-z),n=Math.ceil(l/1.55);
   for(let j=0;j<n;j++){
    const a=j/n,b=(j+1)/n, x0=x+(X-x)*a,z0=z+(Z-z)*a,x1=x+(X-x)*b,z1=z+(Z-z)*b;
    const xx=avg(x0,x1),zz=avg(z0,z1),y0=level(x0,z0),y1=level(x1,z1);
    if(!safe(x0,z0)||!safe(xx,zz)||!safe(x1,z1))continue;
    const r=stoneOnly?.158:.108,h=stoneOnly?.68:.82,dx=(z1-z0)/(l/n)*r,dz=-(x1-x0)/(l/n)*r;
    const poly=[[x0+dx,z0+dz],[x1+dx,z1+dz],[x1-dx,z1-dz],[x0-dx,z0-dz]];
    const bb=[Math.min(...poly.map(q=>q[0])),Math.max(...poly.map(q=>q[0])),Math.min(...poly.map(q=>q[1])),Math.max(...poly.map(q=>q[1]))];
    // Low terrain-following stone footing, then a distinct iron grille.
    beam(stone,2*r,stoneOnly?.50:.24,[x0,y0+.11,z0],[x1,y1+.11,z1]);
    beam(cap,2.1*r,.065,[x0,y0+(stoneOnly?.41:.255),z0],[x1,y1+(stoneOnly?.41:.255),z1]);
    if(!stoneOnly){
     for(const off of [.34,.77])beam(iron,.045,.046,[x0,y0+off,z0],[x1,y1+off,z1]);
     for(let k=1;k<=5;k++){
      const t=k/6,px=x0+(x1-x0)*t,pz=z0+(z1-z0)*t;
      box(iron,.036,.45,.036,px,level(px,pz)+.559,pz);
     }
     box(iron,.083,.64,.083,x0,y0+.574,z0);
     cyl(iron,.025,.052,.06,x0,y0+.916,z0);
    }
    const row={poly,bb,y0:Math.min(y0,y1)-.25,top:Math.max(y0,y1)+h};
    fences.push(row);solids.push(row);
   }
  }
 }
 // Two short pieces near the home: leave the entire doorway and its crossing open.
 fence([[-167.1,418.9],[-168.02,423.3]]);
 fence([[-169.43,430.1],[-170.45,436.25]]);
 // Separate garden gates; no continuous barrier across a pedestrian link.
 fence([[-141.03,441.12],[-142.55,441.12],[-142.55,435.04],[-132.98,435.04],[-132.98,441.12],[-137.13,441.12]]);
 fence([[-141.28,451.12],[-143.82,451.12],[-143.82,456.62],[-136.65,456.62],[-136.65,451.12],[-139.1,451.12]],true);
 function tree(x,z,red=false){
  if(!safe(x,z,.48))return;
  const y=level(x,z);cyl(wood,.092,.165,2.42,x,y+1.16,z);
  for(const [a,b,d,r] of [[0,2.65,0,1.06],[-.47,2.67,.23,.75],[.42,2.99,-.14,.74],[-.02,3.28,.22,.61]])
   place(new THREE.IcosahedronGeometry(r,2),red?(a<0?wood:auburn):(a<0?olive:olive2),x+a,y+b,z+d);
  block(x,z,.20,.20,2.3);
 }
 function roses(x,z,w){
  if(!safe(x-w*.5,z,.28)||!safe(x+w*.5,z,.28))return;
  const y=level(x,z);box(stone,w,.28,.79,x,y+.103,z);box(cap,w+.075,.066,.88,x,y+.256,z);
  for(let i=0,n=Math.round(w*4);i<n;i++){
   const X=x-w*.47+w*.94*i/(n-1),Z=z+((i%2)-.5)*.25;
   place(new THREE.IcosahedronGeometry(.189,1),i%2?olive2:olive,X,level(X,Z)+.42,Z);
   for(const p of [[.02,.57,.03],[-.058,.51,.09]])place(new THREE.IcosahedronGeometry(.052,1),i%4===0?cream:pink,X+p[0],level(X,Z)+p[1],Z+p[2]);
  }
  block(x,z,w,.81,.48);
 }
 function bench(x,z){
  if(!safe(x,z,.76))return;
  const y=level(x,z);
  for(const d of [-.69,.69])box(iron,.08,.41,.42,x+d,level(x+d,z)+.20,z);
  for(let k=0;k<5;k++)box(wood,1.86,.061,.082,x,y+.427,z-.19+.093*k);
  for(let k=0;k<3;k++)box(wood,1.86,.086,.055,x,y+.581+.097*k,z+.193);
  block(x,z,1.87,.46,.83);
 }
 function sign(txt,x,z){
  if(!safe(x,z))return;
  const y=level(x,z);cyl(iron,.051,.075,1.68,x,y+.84,z);block(x,z,.12,.12,1.73);
  const a=label(txt,'#fcf4db','#375249',3.5);a.position.set(x,y+1.72,z);root.add(a);
 }
 function lamp(x,z){
  if(!safe(x,z))return;
  const y=level(x,z);cyl(iron,.051,.104,2.61,x,y+1.30,z);box(light,.18,.28,.18,x,y+2.53,z);
  box(iron,.30,.105,.30,x,y+2.71,z);box(iron,.28,.061,.28,x,y+2.34,z);block(x,z,.12,.12,2.72);
 }
 for(const a of [[-141.25,436.05],[-134.0,436.27],[-142.45,455.20,1],[-137.2,455.62,1]])tree(...a);
 roses(-137.85,435.65,3.8);roses(-140.05,455.95,2.86);roses(-169.95,433.8,.90);
 bench(-135.48,439.85);bench(-139.85,454.44);
 sign(ROSE_GARDEN.name,-141.0,441.44);sign(LOWER_GARDEN.name,-142.0,450.92);
 lamp(-168.8,424.02);lamp(-140.5,440.63);lamp(-138.1,452.05);
 // A small fountain, away from the open gate and away from the side facing traffic.
 const fx=-138.68,fz=437.58,fy=level(fx,fz);
 if(safe(fx,fz,.76)&&offRoad(fx,fz,1.45)){
  cyl(stone,.61,.74,.33,fx,fy+.10,fz);cyl(cap,.67,.68,.068,fx,fy+.27,fz);
  const water=new THREE.MeshStandardMaterial({color:0x6f9798,metalness:.27,roughness:.17});
  cyl(water,.544,.55,.025,fx,fy+.308,fz);cyl(stone,.076,.14,.45,fx,fy+.49,fz);
  place(new THREE.IcosahedronGeometry(.065,2),light,fx,fy+.77,fz);
  block(fx,fz,1.36,1.36,.78);
 }
 for(const [m,geo] of materials){
  const q=merge(geo,false);
  if(q){const draw=new THREE.Mesh(q,m);draw.receiveShadow=true;root.add(draw);}
  geo.forEach(a=>a.dispose());
 }
 const people=[
  {n:'Maya',x:-137.45,z:439.28,look:{skin:2,body:1,hair:4,hairCol:3,outfit:7,shoes:1,face:true,watch:false,glasses:false},col:'#e8ad78'},
  {n:'Noé',x:-142.05,z:452.35,look:{skin:1,body:0,hair:5,hairCol:2,outfit:4,shoes:2,face:true,watch:false,glasses:false},col:'#a6cbb5'},
 ].filter(d=>safe(d.x,d.z,.35));
 for(const d of people){
  d.hm=makeHuman(d.look);d.hm.g.position.set(d.x,level(d.x,d.z),d.z);
  Object.assign(d.hm.g.userData,{realOnly:true,realPriority:2});root.add(d.hm.g);
 }
 return {root,fences,people,props,places:[ROSE_GARDEN,LOWER_GARDEN]};
}

export function homeGardenTick(sc,S,A,dt,animate,setPin){
 const garden=sc.homeGardens;if(!garden)return false;
 const p=A.pl;
 for(const d of garden.people){
  const range=Math.hypot(p.x-d.x,p.z-d.z);d.hm.g.visible=range<54;
  if(range<27){
   if(!p.fly&&!p.car&&range<3.5){
    d.hm.g.rotation.y=Math.atan2(p.x-d.x,p.z-d.z);
   }
   animate(d.hm,'idle',dt);
  }
 }
 if(p.fly||p.car||A.busyUI())return false;
 const d=garden.people.find(v=>Math.hypot(p.x-v.x,p.z-v.z)<2);
 const near=garden.places.find(v=>Math.hypot(p.x-v.x,p.z-v.z)<1.43);
 if(!d&&!near)return false;
 const rest=()=>{S.stamina=100;A.toast('Endurance récupérée');};
 const gare=()=>{setPin(sc.m2.x,sc.m2.z);A.toast('Trajet vers la place de la Gare');};
 const text=d?.n==='Maya'?'L’allée longe les rosiers. Garde la grille sur ta gauche pour rejoindre les Érables.':d?.n==='Noé'?'Le coin est plus calme qu’en bas. Le M2 est du côté de la place de la Gare.':'Un banc à l’écart de la circulation.';
 A.prompt('<b>E</b> '+(d?'Parler à '+d.n:'Faire une pause'),()=>A.say([{who:d?.n||near.name,col:d?.col,txt:text,choices:[{txt:'Se reposer',fn:rest},{txt:'Indiquer la gare',fn:gare}]}]));
 return true;
}
