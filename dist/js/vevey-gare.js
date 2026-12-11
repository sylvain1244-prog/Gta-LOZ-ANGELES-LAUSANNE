import { prepareMobiverse } from './mobiverse.js';
// Vevey, local LV95 coordinates from the existing map. The street and rail datasets
// are not edited. Building access points follow Ville de Vevey, Interface de Vevey,
// diagnostic plan p.21; CFF, Astra Hotel, Coop Pronto and PMS for names and uses.
// Interiors are original, scaled interpretations for the game.
import {addInteriorDef,addInterior,INT,IH,exitInteriorTo} from './interiors.js';
import {S,addMoney} from './game.js';
import {treatShop} from './shops-riviera.js';

const CUTS={
 station:{edge:[[-36.3,-21.6],[-4.2,5.1]],u:.72,id:'vevey_station',name:'Gare CFF de Vevey',t:'🚆',col:'#b42440'},
 coop:{edge:[[-70.8,-31.2],[-47.9,-12.5]],u:.55,id:'vevey_coop',name:'Coop Pronto · Gare',t:'🛍️',col:'#b5511f'},
 astra:{edge:[[-17.9,31],[50.3,67.3]],u:.16,id:'vevey_astra',name:'Astra Hotel',t:'🏨',col:'#72603c'},
};
const NORTH={x:56.6,z:-42.5,nx:.78,nz:.625,id:'vevey_north',name:'Passage sous-voies · Bosquets',t:'↕',col:'#315365'};
const PUBLIC_ACCESS={x:74.4,z:-33.5,id:'vevey_gare_centre',name:'Parking Gare Centre · accès Bosquets',t:'P',col:'#285398'};
const P_R={x:40,z:-52,id:'vevey_parkrail',name:'P+Rail Vevey · rue des Bosquets',t:'P',col:'#285398'};
const TRAIN={x:-15.4,z:15.8,id:'vevey_depart',name:'Billets · Lausanne et Riviera',t:'🎫',col:'#8a3c47'};
const SOURCE=[
 'https://www.sbb.ch/fr/informations-voyages/gares/trouver-gare/gare.1200.vevey.html',
 'https://demain.vevey.ch/wp-content/uploads/2025-01-21-rapport-diagnostic-etudes-preliminaires.pdf#page=21',
 'https://astra-hotel.ch/contact-acces/',
 'https://www.coop-pronto.ch/fr/sites/vevey-gare',
 'https://www.pms-parkings.ch/parking-gare-centre-vevey/',
];
export const VEVEY_SOURCES=SOURCE;
const parkName=p=>/^P\+Rail Vevey$/i.test(p.name||'');
export const detailedVeveyParking=p=>parkName(p)||p.name==='Parking Gare Centre';
function insidePoly(p,x,z){
 let b=false;for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,k]=p[i],[c,l]=p[j];if((z<k)!==(z<l)&&x<a+(c-a)*(z-k)/(l-k))b=!b;
 }return b;
}
export function veveyGareAreas(D){
 const p=(D.parkings||[]).find(parkName)?.p;
 return [
  {kind:'court',p:[[-79,-14],[-65,-17],[-42,0],[-23,19],[-14,27],[-28,34],[-55,35],[-75,12]]},
  {kind:'court',p:[[-24,24],[-17,15],[18,29],[46,48],[61,54],[60,64],[34,55],[6,42]]},
  ...(p?[{kind:'parking',p}]:[]),
 ];
}
function project(c,hz,free){
 const [[a,b],[d,e]]=c.edge,l=Math.hypot(d-a,e-b),nx=(e-b)/l,nz=(a-d)/l;
 const sign=c===CUTS.astra?1:-1;
 for(const u of [c.u,c.u-.06,c.u+.06,c.u+.12,c.u-.12]){
  const wx=a+(d-a)*u,wz=b+(e-b)*u,n=nx*sign,m=nz*sign;
  const x=wx+n*1.3,z=wz+m*1.3,y=hz(x,z);
  if([.0,.45,1.2,2.25,2.9].every(k=>free(x+n*k,z+m*k)))return {...c,x,z,wx,wz,nx:n,nz:m,y};
 }
 throw Error('Accès piéton introuvable : '+c.name);
}

export function installVeveyGare(THREE,D,{g,Y,hz,free,solids,label,merge}){
 const ground=(x,z)=>Y+hz(x,z);
 const doors=Object.fromEntries(Object.entries(CUTS).map(([k,c])=>[k,project(c,ground,free)]));
 const north={...NORTH,y:ground(NORTH.x,NORTH.z)};
 const park=(D.parkings||[]).find(parkName)?.p||[];
 const south={...TRAIN,y:ground(TRAIN.x,TRAIN.z)};
 const district=new THREE.Group();district.name='Vevey · Place de la Gare';g.add(district);
 const batch=new Map();
 const mat=(color,emissive=0)=>new THREE.MeshStandardMaterial({color,roughness:.63,emissive,emissiveIntensity:emissive?.36:0});
 const I=mat(0x333d45), S=mat(0xdacbb0), lighter=mat(0xe2dac4), G=mat(0x385562,0x517588),
 orange=mat(0xe87524), gold=mat(0xe0af4b), slate=mat(0x586269), warm=mat(0xe8dcb7,0xf7de9c), white=mat(0xe8e6d6);
 const dash=new THREE.MeshBasicMaterial({color:0xf0e7cd,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
 const yellow=new THREE.MeshBasicMaterial({color:0xe3b631,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
 const add=(geo,m,x,y,z,ry=0)=>{
  geo.rotateY(ry);geo.translate(x,y,z);
  if(geo.index){const tmp=geo.toNonIndexed();geo.dispose();geo=tmp;}
  if(!batch.has(m))batch.set(m,[]);batch.get(m).push(geo);
 };
 const box=(m,w,h,d,x,y,z,r=0)=>add(new THREE.BoxGeometry(w,h,d),m,x,y,z,r);
 const plate=(s,x,y,z,nx,nz,w=3,fg='#fff8e9',bg='#293740')=>{
  // Use a fixed sign on architecture; keep billboard sprites for wayfinding only.
  const sp=label(s,fg,bg,w), tex=sp.material.map;sp.material.dispose();
  const p=new THREE.Mesh(new THREE.PlaneGeometry(w,w*96/512),new THREE.MeshBasicMaterial({map:tex,depthWrite:true}));
  p.position.set(x,y,z);p.rotation.y=Math.atan2(nx,nz);district.add(p);return p;
 };
 function face(d){
  const ry=Math.atan2(d.nx,d.nz),ux=d.nz,uz=-d.nx;
  const xyz=(u,v)=>[d.wx+u*ux+v*d.nx,d.wz+u*uz+v*d.nz];
  return {
   b:(m,w,h,dd,u,y,v)=>{const[x,z]=xyz(u,v);box(m,w,h,dd,x,d.y+y,z,ry);},
   sign:(txt,u,y,v,w,fg,bg)=>{const[x,z]=xyz(u,v);plate(txt,x,d.y+y,z,d.nx,d.nz,w,fg,bg);},
   free:(u,v)=>free(...xyz(u,v)),
   post:(u,v,h,m)=>{const[x,z]=xyz(u,v);if(!free(x,z))return;box(m,.14,h,.14,x,ground(x,z)+h/2,z,ry);solids.push({x,z,r:.115,y0:ground(x,z)-.12,top:ground(x,z)+h});}
  };
 }
 const f=face(doors.station);
 f.b(S,15.7,6.8,.26,0,3.4,.15);
 for(const u of [-5.5,0,5.5]){
  const shape=new THREE.Shape();shape.moveTo(-1.24,0);shape.lineTo(1.24,0);shape.lineTo(1.24,1.7);shape.absarc(0,1.7,1.24,0,Math.PI,false);shape.lineTo(-1.24,0);
  const d=doors.station, v=.298, x=d.wx+u*d.nz+v*d.nx,z=d.wz-u*d.nx+v*d.nz;
  add(new THREE.ShapeGeometry(shape,12),G,x,d.y+2.93,z,Math.atan2(d.nx,d.nz));
  for(const a of [-1.54,1.54])f.b(lighter,.18,3.1,.14,u+a,4.26,.34);
  f.b(lighter,3.13,.17,.27,u,2.84,.39); f.b(I,.055,2.55,.075,u,4.23,.35);
 }
 f.b(lighter,16.1,.21,.38,0,6.43,.23); f.b(I,15.5,.14,.23,0,6.56,.29);
 const clk=doors.station, ry=Math.atan2(clk.nx,clk.nz);
 add(new THREE.CircleGeometry(.61,24),white,clk.wx+clk.nx*.388,clk.y+6.12,clk.wz+clk.nz*.388,ry);
 f.b(I,.056,.38,.02,0,6.22,.41);f.b(I,.30,.043,.02,.15,6.12,.411);
 f.b(I,11.6,.13,3.25,0,2.87,1.78);f.b(warm,11.54,.07,.07,0,2.80,3.43);
 f.sign('VEVEY  ·  CFF',0,2.43,3.49,4.55,'#ffffff','#a92537');
 for(const a of [-5.6,5.6]){f.post(a,3.24,2.80,I);f.b(I,.14,.12,3.15,a,2.79,1.7);}
 const c=face(doors.coop);
 c.b(lighter,12.2,3.35,.21,0,1.675,.16);c.b(orange,12.2,.51,.12,0,3.22,.32);
 c.b(I,11.7,2.43,.13,0,1.33,.33);for(const i of [-4.6,-2.7,2.7,4.6]){
   c.b(G,1.67,2.13,.075,i,1.28,.427);c.b(warm,1.58,.07,.06,i,2.23,.47);}
 c.sign('coop pronto',0,3.23,.405,4.1,'#fff8e8','#b64615');c.b(orange,10.8,.1,1.62,0,2.79,1.04);
 const a=face(doors.astra);
 a.b(S,19.3,3.65,.22,0,1.8,.135);a.b(I,17.95,2.5,.15,0,1.42,.29);
 for(const i of [-7.8,-5.55,-3.3,3.3,5.55,7.8]){
   a.b(G,1.94,2.21,.07,i,1.41,.407);a.b(warm,1.85,.085,.052,i,2.31,.45);
 }
 a.b(gold,8.25,.14,2.08,0,2.83,1.27);a.b(warm,7.98,.065,.10,0,2.73,2.3);
 a.sign('ASTRA HOTEL',0,3.26,.34,6.1,'#fff2c4','#364249');
 for(const y of [5.25,8.17,11.09]) for(const u of [-6.6,-3.3,0,3.3,6.6]){
   a.b(slate,2.9,.12,.82,u,y-.84,.49);a.b(G,2.32,1.74,.10,u,y+.085,.27);
   a.b(I,2.82,.12,.055,u,y-.16,.89);for(const v of [-1.29,0,1.29])a.b(I,.05,.63,.054,u+v,y-.5,.89);
   a.b(gold,2.53,.075,.89,u,y+1.05,.53);
 }
 function pole(txt,x,z,w,bg){
  if(!free(x,z))return;
  const y=ground(x,z);box(I,.11,2.47,.11,x,y+1.24,z);solids.push({x,z,r:.095,y0:y-.2,top:y+2.47});
  const sp=label(txt,'#fbf7e9',bg,w);sp.position.set(x,y+2.56,z);district.add(sp);
 }
 pole('VEVEY · Place de la Gare',-54,7.7,5.1,'#33494e');
 pole('CFF · Billets',south.x+1.9,south.z+.45,3.3,'#9f253f');
 pole('P+Rail · Bosquets',north.x+.8,north.z+1.25,4,'#284b82');
 pole('P · Gare Centre',PUBLIC_ACCESS.x+.2,PUBLIC_ACCESS.z+.7,3.9,'#264d83');
 function pathRect(m,x,z,u,v,ang,accept=()=>true){
  const co=Math.cos(ang),si=Math.sin(ang),verts=[],nx=Math.ceil(u/.8),nz=Math.ceil(v/.8);
  const pt=(a,b)=>{const X=x+a*co+b*si,Z=z-a*si+b*co;return [X,ground(X,Z)+.039,Z];};
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const x0=-u*.5+u*i/nx,x1=x0+u/nx,z0=-v*.5+v*j/nz,z1=z0+v/nz;
   const quad=[pt(x0,z0),pt(x1,z0),pt(x0,z1),pt(x1,z1)];
   if(quad.every(q=>accept(q[0],q[2])))verts.push(...quad[0],...quad[2],...quad[1],...quad[1],...quad[2],...quad[3]);
  }
  if(!verts.length)return false;
  const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));b.computeVertexNormals();
  b.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(verts.length/3*2),2));add(b,m,0,0,0);return true;
 }
 const onLot=(x,z)=>insidePoly(park,x,z), angle=141*Math.PI/180;
 let marks=0;
 // A second row is intentionally avoided: the traced P+Rail is a narrow wedge.
 for(let i=0;i<14;i++){
  const q=(i-7)*3.25, x=40+Math.cos(angle)*q,z=-54-Math.sin(angle)*q;
  if(pathRect(dash,x,z,.12,5.35,angle,onLot))marks++;
 }
 const cross= (x,z,theta)=>{for(let i=-3;i<=3;i++){const s=i*.90;pathRect(yellow,x+Math.cos(theta)*s,z-Math.sin(theta)*s,.41,3.0,theta,free);}};
 cross(-69,39.7,-Math.PI*.23);cross(1.2,37.6,-Math.PI*.16);
 // Steel-framed reference entrance on the Bosquets side of the tracks.
 const base=north.y;
 box(I,2.82,.18,1.68,north.x,base+2.72,north.z,1.03);
 box(warm,2.45,.055,.102,north.x+.35,base+2.61,north.z+.61,1.03);
 for(const s of [-1,1]){
  const x=north.x+s*.62,z=north.z-s*1.05;
  if(free(x,z)){box(I,.16,2.69,.16,x,ground(x,z)+1.345,z);solids.push({x,z,r:.14,y0:ground(x,z)-.1,top:ground(x,z)+2.69});}
 }
 const posts=[[-56,13.7],[-39,22.8],[14,42.6]];
 for(const [x,z] of posts){
  if(!free(x,z))continue;const y=ground(x,z);
  box(I,.095,2.93,.095,x,y+1.46,z);box(warm,.38,.096,.26,x,y+2.97,z);
  solids.push({x,z,r:.08,y0:y-.07,top:y+3.05});
 }
 for(const [m,l] of batch){
  const geo=merge(l,false);if(geo){const b=new THREE.Mesh(geo,m);b.receiveShadow=true;district.add(b);}l.forEach(o=>o.dispose());
 }
 const parking={...P_R,y:ground(P_R.x,P_R.z)};
 const places=[...Object.values(doors),north,parking,PUBLIC_ACCESS,south];
 return {group:district,doors,north,parking,publicAccess:PUBLIC_ACCESS,train:south,places,park,marks};
}

const ivory=0xe4ddcb, navy=0x254251,tan=0x997553,coal=0x293238,orange=0xce632b;
function roomTitle(R,txt,x,y,z,w){
 const m=new R.g.constructor();
 const c=document.createElement('canvas');c.width=512;c.height=96;
 const a=c.getContext('2d');a.fillStyle='#233947';a.fillRect(0,0,512,96);a.fillStyle='#fef4de';
 a.textAlign='center';a.textBaseline='middle';a.font='700 42px system-ui';a.fillText(txt,256,50,478);
 const p=new THREEref.Mesh(new THREEref.PlaneGeometry(w,w*.1875),new THREEref.MeshBasicMaterial({map:canvas(c),side:THREEref.DoubleSide}));
 m.add(p);m.position.set(x,y,z);R.g.add(m);
}
let THREEref;
function canvas(c){const t=new THREEref.CanvasTexture(c);t.colorSpace=THREEref.SRGBColorSpace;return t;}
function lights(R,interval=3){
 const {box}=IH, lit={e:0xffe8bb,ei:1.0};
 for(let z=-R.hd+1.5;z<R.hd-1;z+=interval){
  box(R,Math.min(R.hw*1.4,7),.05,.13,0xffead1,0,R.H-.10,z,lit);
 }
 const light=new THREEref.HemisphereLight(0xffeed5,0x8a92a9,.84);R.g.add(light);
}
function registerRooms(THREE,sc,A,openTrain,setPin){
 const Q=sc.veveyGare;if(!Q||Q.rooms?.every(Boolean))return;
 THREEref=THREE;
 const {box,cyl,npc,LK}=IH;
 const R0={zone:'vevey',recall:true};
 const pt=q=>()=>{setPin(q.x,q.z);A.toast('Itinéraire vers '+q.name);};
 const hall=Q.doors.station;
 addInteriorDef({...R0,id:hall.id,name:hall.name,hw:5.7,hd:8.8,H:3.7,wall:0xc4bfb2,floor:0x767574,ceil:ivory,build(R){
  lights(R);roomTitle(R,'VOIES  ·  P+RAIL  ·  BOSQUETS',0,2.78,-8.72,6.7);
  roomTitle(R,'GARE DE VEVEY  ·  DÉPARTS',-2.55,2.76,-1.92,4.75);
  box(R,3.85,1.10,.86,navy,-2.53,0,-1.65,{},true);
  box(R,3.94,.10,.94,ivory,-2.53,1.1,-1.65);
  npc(R,LK({outfit:2,hair:4,skin:3}),-2.45,-2.65,0,'idle');
  for(const x of [3.77,4.76]){
   box(R,.64,1.52,.55,coal,x,0,-2.32,{},true);
   box(R,.45,.38,.045,0x7db1bd,x,.91,-2.02,{e:0x6ebbd5,ei:.8});
  }
  for(const z of [-5.7,3.2]){
   box(R,.47,.10,2.14,tan,-4.85,.44,z,{},true);
   box(R,.11,.68,2.14,coal,-5.08,.0,z);
   for(const d of [-.75,.75])box(R,.34,.42,.08,coal,-4.84,0,z+d);
  }
  for(const s of [-1,1])box(R,.075,.01,15.3,0xbea65b,s*1.25,.014,0);
  box(R,1.76,2.36,.10,coal,0,0,-8.69);
  box(R,1.64,2.16,.13,0x51656c,0,0,-8.61);
  box(R,1.51,.09,.018,0xc0e9e2,0,1.75,-8.54);
  R.altEntry={...Q.north,offset:-R.hd+2.0};
  R.acts=[
   {at:[-2.50,-.45],txt:'Guichet · acheter un billet',run:()=>{exitInteriorTo(R,null,openTrain);}},
   {at:[3.80,-1.28],txt:'Consulter les départs',run:()=>A.say([{who:'Gare CFF de Vevey',txt:'Dans le jeu : trains vers Lausanne, Montreux et Villeneuve. Billetterie au guichet et sur le parvis. Le passage au fond mène au P+Rail et aux Bosquets.'}])},
   {at:[0,-7.7],txt:'Passage sous-voies · sortir côté Bosquets',run:()=>{exitInteriorTo(R,Q.north);}},
  ];
 }});
 const shop=Q.doors.coop;
 addInteriorDef({...R0,id:shop.id,name:shop.name,hw:5,hd:5.4,H:3.5,wall:ivory,floor:0x9d9688,ceil:0xe6e2d5,build(R){
  lights(R,2.3);roomTitle(R,'COOP PRONTO  ·  VEVEY GARE',0,2.68,-5.32,7.15);
  // Low, staggered aisles leave a clear loop to the till and back to the door.
  for(const [index,x] of [-2.45,0,2.42].entries()){
   const before=R.g.children.length;
   box(R,.89,1.51,2,0x5c6b6e,x,0,-.45,{},true);
   const old=R.g.children.slice(before);
   prepareMobiverse(R,'kiosque_gondole_centrale_2m_h1_6_4e',x,0,-.45,Math.PI/2,{old});
   for(const [r,y] of [.419,.724,1.028,1.334].entries())for(const side of [-1,1]){
    // Les reglettes sont aux hauteurs mesurées dans le GLB ; les produits restent du décor du jeu.
    for(let i=0;i<6;i++){
     const h=.125+.025*((i+index+r)%3);
     box(R,.16,h,.185,[orange,0xd5ac59,0x6c9475,0x91695b][(i+index+r)%4],x+side*.31,y,-1.23+i*.31);
    }
   }
   const labels=['À EMPORTER','ÉPICERIE','PETITES FAIMS'];
   roomTitle(R,labels[index],x,2.07,.55,1.53);
  }
  const till=R.g.children.length;
  box(R,2.35,1,.79,orange,2.75,0,-3.63,{},true);box(R,2.45,.05,.88,coal,2.75,.96,-3.63);
  prepareMobiverse(R,'kiosque_comptoir_2_4m_lisse',2.75,0,-3.63,0,{old:R.g.children.slice(till)});
  prepareMobiverse(R,'kiosque_terminal',3.33,1,-3.63,Math.PI);
  npc(R,LK({outfit:6,body:1,hair:3,skin:2}),2.7,-4.54,0,'idle');
  for(const x of [-3.7,-1.45]){
   const f=R.g.children.length;
   box(R,2.16,2.1,.55,navy,x,0,-5.05,{},true);
   box(R,1.94,1.52,.06,0x6b96a4,x,.23,-4.746,{e:0x3d8ba2,ei:.34});
   prepareMobiverse(R,'kiosque_frigo_3p',x,0,-5.28,0,{old:R.g.children.slice(f),foot:[1.16,.73]});
  }
  prepareMobiverse(R,'kiosque_presentoir_presse_1_2m_garni',-4.74,0,2.1,Math.PI/2,{foot:[.57,.75]});
  roomTitle(R,'CAISSE',2.79,2.33,-3.71,1.7);
  const menu=[['Café à emporter',4,14,0],['Sandwich du voyageur',9,23,15],['Eau du Léman',3,10,3]];
  R.acts=[{at:[2.72,-2.64],txt:'Caisse · prendre un en-cas',run:()=>A.say([{who:'Coop Pronto · version du jeu',txt:'Un en-cas avant le train ?',choices:[...menu.map(row=>({txt:row[0]+' · '+row[1]+' CHF',fn:()=>{
   const v=treatShop(S,row,()=>A.commitPosition?.(),n=>addMoney(n,shop.name));
   A.toast({ok:row[0]+' servi',funds:'Pas assez de CHF.',failed:'Sauvegarde indisponible : achat annulé.'}[v],v!=='ok');
  }})),{txt:'Rien pour moi',fn:()=>{}}]}])}];
 }});
 const astra=Q.doors.astra;
 addInteriorDef({...R0,id:astra.id,name:astra.name,hw:6.4,hd:6.7,H:3.85,wall:0x928170,floor:0x67605b,ceil:ivory,build(R){
  lights(R);roomTitle(R,'ASTRA HOTEL  ·  VEVEY',0,2.83,-6.60,7.50);
  box(R,5.7,.015,6.7,0x5d4145,0,.025,.1);
  box(R,3.80,1.10,1.0,tan,1.96,0,-3.64,{},true);
  box(R,3.91,.10,1.12,0xb5a68b,1.96,1.10,-3.64);
  box(R,.44,.27,.15,coal,2.56,1.16,-3.82);
  npc(R,LK({outfit:3,hair:5,skin:1}),2.6,-4.72,0,'idle');
  for(const [x,z] of [[-4.35,-2.18],[-4.35,2.1]]){
    box(R,2.75,.39,.94,0x365052,x,.15,z,{},true);
    box(R,2.75,.56,.20,0x365052,x,.48,z-.40);
    for(const i of [-1.27,1.27])box(R,.23,.45,.91,0x365052,x+i,.43,z);
    for(const i of [-.65,.65])box(R,.40,.35,.16,0xd0ae73,x+i,.59,z-.22);
  }
  cyl(R,.62,.07,0x876451,-4.15,.64,-.11,{},true);cyl(R,.19,.64,coal,-4.15,0,-.11);
  for(const [x,z] of [[-5.47,-5.56],[5.28,4.72]]){
   cyl(R,.26,.51,tan,x,0,z,{},true);
   for(const [dy,sz] of [[.69,.31],[.97,.26],[1.24,.18]]){
      const leaf=new THREEref.Mesh(new THREEref.IcosahedronGeometry(sz,1),IH.mat(0x4e6948));
      leaf.position.set(x,dy,z);R.g.add(leaf);
   }
  }
  roomTitle(R,'LOBBY  ·  SALON',-3.5,2.4,-6.60,4.9);
  R.acts=[
   {at:[1.86,-2.53],txt:'Demander son chemin à la réception',run:()=>A.say([{who:'Réception de l’Astra',txt:'La gare est de l’autre côté de la rue. Pour le P+Rail, traverse le hall de la gare et prends la sortie Bosquets.',choices:[{txt:'Indiquer la gare',fn:pt(hall)},{txt:'Indiquer le Coop Pronto',fn:pt(shop)},{txt:'Indiquer le P+Rail',fn:pt(Q.parking)}]}])},
   {at:[-3.12,2.18],txt:'Faire une pause au salon',run:()=>{S.stamina=100;return 'Endurance récupérée';}},
  ];
 }});
 Q.rooms=[hall,shop,astra].map(d=>INT.list.find(r=>r.id===d.id)||addInterior(d.id,d));
 for(const r of Q.rooms)if(r)sc.g.add(r.out);
}
export function attachVeveyGare(THREE,sc,A,openTrain,setPin){registerRooms(THREE,sc,A,openTrain,setPin);}

export function veveyGareTick(sc,A,openTrain,setPin){
 const q=sc.veveyGare,p=A.pl;
 if(!q||p.fly)return false;
 if(p.car){
  if(insidePoly(q.park,p.x,p.z)&&Math.abs(p.car.speed||0)<.7){A.prompt('<b>E</b> Stationner · P+Rail Vevey',()=>{A.exitCar();A.commitPosition?.();A.toast('Véhicule garé · P+Rail Vevey');});return true;}
  return false;
 }
 const near=(o,r)=>Math.hypot(p.x-o.x,p.z-o.z)<r;
 if(near(q.train,2.9)){A.prompt('<b>E</b> Billets · Lausanne et Riviera',openTrain);return true;}
 if(near(q.publicAccess,3)){
  A.prompt('<b>E</b> Lire le panneau du parking',()=>A.say([{who:'Rue des Bosquets',txt:'Le parking Gare Centre est souterrain. Pour stationner dans le jeu, suis l’accès P+Rail le long des voies.',choices:[{txt:'Indiquer le P+Rail',fn:()=>setPin(q.parking.x,q.parking.z)}]}]));return true;
 }
 if(near(q.parking,4.0)){A.prompt('<b>E</b> Indiquer le passage vers la gare',()=>{setPin(q.north.x,q.north.z);A.toast('Passage sous-voies · Place de la Gare');});return true;}
 return false;
}
