// Additions fictives pour le jeu autour de Chez nous. On garde le parcellaire et
// les axes de la carte. Les murets, logements et le relais occupent des dégagements.
const STYLES=new Map([
 ['Rue du Petit-Chêne 17',[0xb6a48e,0xc3ae98,0xb3a49b]],
 ['Avenue Sainte-Luce 2',[0xd1a18e,0xbd8b7c,0xd8af97]],
 ['Avenue Sainte-Luce 4',[0x9daba8,0xc5c6b9,0xa5b5ad]],
 ['Avenue Sainte-Luce 1',[0xe0d5bd,0xbeb8a6,0xd6c9b0]],
 ['Rue du Petit-Chêne 11',[0xd0b27e,0xc5b08a,0xd9c59d]],
 ['Place de la Gare 2',[0xcfc4af,0xd9cdb2,0xbdaf97]],
 ['Chemin de Mornex 1',[0xaeb3a2,0xb2aa9a,0xc2b8a0]],
 ['Les Tilleuls A',[0xc3b58d,0xdac8a4]],
 ['Les Tilleuls B',[0xa6b3ad,0xb6c4b5]],
]);
export const cheneFacadePal = address=>STYLES.get(address)||null;

const rect=(x,z,w,d)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
export const CHENE_HOME=[-169.12,426.22], TERRACE={x:-148.2,z:440.2,id:'pc_terrasse',name:'Terrasse Sainte-Luce',t:'🌳',col:'#46624e'};
export const CHENE_RELAY={id:'pc_relais',name:'Relais Sainte-Luce',t:'⛽',kind:'service',x:-82,z:408,w:12.3,d:9.5,accent:0x9a543c};
export const CHENE_HOMES=[
 {addr:'Les Tilleuls A',x:-118.7,z:453.7,w:8.4,d:6.8,h:8.8,levels:3,kind:'house',roof:'gabled'},
 {addr:'Les Tilleuls B',x:-107.4,z:453.2,w:8.1,d:6.7,h:7.2,levels:2,kind:'house',roof:'flat'},
];
const path=(n,p,w,kind='footway')=>({k:kind,n,p,w,surface:'paved'});
export const CHENE_PATHS=[
 {...path('Allée des Tilleuls',[[-159.65,424.7],[-154,426],[-151.8,434.4],[-150.5,441],[-143.5,445],[-127,447],[-108,447.6]],2.25),veveyPavers:true},
 path('Accès du Relais Sainte-Luce',[[-86.3,423.65],[-85.85,418],[-84.4,411.9],[-82,408]],3.35,'service'),
];
const pointDist=(x,z,A,B)=>{
 const dx=B[0]-A[0],dz=B[1]-A[1], u=Math.max(0,Math.min(1,((x-A[0])*dx+(z-A[1])*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(x-A[0]-dx*u,z-A[1]-dz*u);
};
export function chenePlan(D,{hAt,inPoly}){
 const bb=p=>[Math.min(...p.map(q=>q[0])),Math.max(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[1]))];
 const homes=CHENE_HOMES.flatMap(b=>{
  const p=rect(b.x,b.z,b.w,b.d),h=p.map(q=>hAt(...q)),checks=[...p,[b.x,b.z],...p.map((q,i)=>[(q[0]+p[(i+1)%4][0])/2,(q[1]+p[(i+1)%4][1])/2])];
  if(h.some(v=>!Number.isFinite(v))||Math.max(...h)-Math.min(...h)>3.6)return [];
  const [a,d,c,f]=bb(p);
  if((D.buildings||[]).some(o=>{
   if(!o.p?.length)return false;const [x,X,z,Z]=bb(o.p);
   return x<=d&&X>=a&&z<=f&&Z>=c&&(checks.some(t=>inPoly(o.p,...t))||o.p.some(t=>inPoly(p,...t)));
  }))return [];
  if((D.roads||[]).some(r=>r.p?.some((u,i)=>i&&checks.some(([x,z])=>pointDist(x,z,r.p[i-1],u)<(r.w||4)/2+1))))return [];
  return [{...b,p,base:Math.min(...h),design:'chene27'}];
 });
 return {homes,ways:CHENE_PATHS,areas:[
  {kind:'pavers',p:rect(TERRACE.x,TERRACE.z,8.5,7.8)},
  ...homes.map(b=>({kind:'grass',p:rect(b.x,b.z,b.w+2.2,b.d+1.8)})),
  {kind:'concrete',p:rect(CHENE_RELAY.x,CHENE_RELAY.z,CHENE_RELAY.w,CHENE_RELAY.d)},
  {kind:'concrete',p:rect(-152,452,10.6,7.0)},
 ]};
}
export function installSainteLuce(THREE,plan,{g,Y,hz,free,solids,label,merge}){
 const group=new THREE.Group(); group.name='Sainte-Luce · en face de Chez nous'; g.add(group);
 const mat=(color,emissive=0)=>new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:emissive?.54:0,roughness:.81});
 const stone=mat(0xb7b0a4), rim=mat(0xd0c5b1), slate=mat(0x364246), wood=mat(0x8e6344);
 const leaf=mat(0x596944), leaf2=mat(0x52633f), bark=mat(0x685044), terra=mat(0x934e3f);
 const pales=mat(0xeee0be,0xffe5b8), lime=mat(0xe9e7d7), blue=mat(0x2b486b);
 const M=new Map();
 const floor=(x,z)=>Y+hz(x,z);
 const isClear=(x,z,r=.26)=>[[0,0],[-r,-r],[r,r],[-r,r],[r,-r]].every(([a,b])=>free(x+a,z+b));
 const add=(v,m,x,y,z,rot=0)=>{
  let q=v;if(v.index){q=v.toNonIndexed();v.dispose();}q.rotateY(rot);q.translate(x,y,z);
  if(!M.has(m))M.set(m,[]);M.get(m).push(q);
 };
 const box=(m,w,h,d,x,y,z,a=0)=>add(new THREE.BoxGeometry(w,h,d),m,x,y,z,a);
 const cyl=(m,v,w,h,x,y,z)=>add(new THREE.CylinderGeometry(v,w,h,9),m,x,y,z);
 const push=(x,z,hw,hd,height)=>solids.push({x,z,hw,hd,y0:floor(x,z)-.24,top:floor(x,z)+height});
 function post(txt,x,z,w=3.8,col='#334b51'){
  if(!isClear(x,z))return;
  const y=floor(x,z);cyl(slate,.049,.08,2.35,x,y+1.17,z);
  const sp=label(txt,'#fff5df',col,w);sp.position.set(x,y+2.44,z);group.add(sp);push(x,z,.084,.084,2.45);
 }
 function lamp(x,z){
  if(!isClear(x,z))return;
  const y=floor(x,z);cyl(slate,.047,.075,3.12,x,y+1.56,z);
  box(slate,.55,.12,.34,x,y+3.19,z);box(pales,.45,.055,.25,x,y+3.095,z);
  push(x,z,.085,.085,3.25);
 }
 function planter(x,z,type){
  if(!isClear(x,z,.64))return;
  const y=floor(x,z);
  box(stone,1.25,.48,1.25,x,y+.16,z);box(rim,1.34,.10,1.34,x,y+.435,z);
  if(type==='tree'){
   cyl(bark,.105,.155,2.4,x,y+1.50,z);
   for(const [a,b,d,r] of [[0,2.51,0,1.03],[.38,2.91,-.19,.74],[-.40,2.71,.31,.7]])
    add(new THREE.IcosahedronGeometry(r,2),a<0?leaf:leaf2,x+a,y+b,z+d);
  } else for(let i=0;i<5;i++){
    const a=i*2.399,xx=x+.29*Math.cos(a),zz=z+.29*Math.sin(a);
    add(new THREE.IcosahedronGeometry(.22,1),leaf,xx,y+.54,zz);
    add(new THREE.IcosahedronGeometry(.075,1),i%2?terra:lime,xx,y+.75,zz);
  }
  push(x,z,.66,.66,1.05);
 }
 function bench(x,z){
  if(!isClear(x,z,1.0))return;
  const y=floor(x,z);
  for(const dx of [-.69,.69])box(slate,.085,.54,.51,x+dx,floor(x+dx,z)+.21,z);
  for(let i=0;i<4;i++)box(wood,1.87,.05,.109,x,y+.46,z-.205+i*.128);
  for(let i=0;i<3;i++)box(wood,1.87,.08,.072,x,y+.63+i*.104,z+.24);
  push(x,z,.93,.28,.91);
 }
 // Travail au premier plan de la sortie de Chez nous : trottoir libre au milieu,
 // alternance de petits bacs et de points hauts sur la bordure extérieure.
 for(const [x,z] of [[-153,422.2],[-149.8,434.7],[-143.7,440.4],[-123.7,444.85],[-100.9,448.6]])planter(x,z,z<440?'tree':'flower');
 for(const [x,z] of [[-157.25,431.6],[-145.2,442.6],[-127.6,449.95],[-95,414.1]])lamp(x,z);
 bench(-145.1,439.0);bench(-138.9,446.8);bench(-128.7,445.1);
 post('SAINTE-LUCE · Les Tilleuls',-146.1,437.15,4.1);
 post('GARE · STATION DU RAIL',-154.85,445.75,3.6,'#43555c');
 for(const h of plan.homes){
  const z=h.z-h.d/2-.14,y=floor(h.x,z);
  // Une entrée adaptée à la pente, avec seuil court et palier suivant le sol.
  box(h.levels===3?wood:blue,1.34,2.3,.16,h.x,y+1.14,z);
  box(slate,1.85,.10,.80,h.x,y+2.38,z-.20);box(pales,1.4,.049,.065,h.x,y+2.31,z-.59);
  box(stone,1.46,.075,.35,h.x,y+.032,z-.38);
  planter(h.x+2.65,z-.62,'flower');
 }
 // Panneau de rue et petite placette en béton, à l'écart de la chaussée.
 const {x,z}=TERRACE;
 post('TERRASSE · SAINTE-LUCE',x+2.85,z+2.4,3.65,'#4d6656');
 for(const q of [[-152.35,438.8,.75],[-150,437.4,.72],[-148.2,443.1,.62]]){
  const [a,b,d]=q;if(!isClear(a,b,.26))continue;
  cyl(slate,.063,.086,d,a,floor(a,b)+d/2,b);box(pales,.118,.045,.118,a,floor(a,b)+d-.09,b);
  push(a,b,.09,.09,d);
 }
 for(const [m,geo] of M){
  const out=merge(geo,false);if(out){const mesh=new THREE.Mesh(out,m);mesh.receiveShadow=true;group.add(mesh);}
  geo.forEach(o=>o.dispose());
 }
 return {group,places:[TERRACE],homes:plan.homes};
}

export function sainteLuceTick(sc,S,A,setPin){
 const p=A.pl,d=TERRACE;
 if(!sc.sainteLuce||p.fly||p.car||Math.hypot(p.x-d.x,p.z-d.z)>1.6)return false;
 A.prompt('<b>E</b> Faire une pause à Sainte-Luce',()=>A.say([{who:d.name,txt:'Juste en face de Chez nous. Les Tilleuls sont au bout de l’allée, la gare en contrebas.',choices:[
  {txt:'Se reposer',fn:()=>{S.stamina=100;A.toast('Endurance récupérée');}},
  {txt:'Indiquer le relais',fn:()=>{setPin(CHENE_RELAY.x,CHENE_RELAY.z);A.toast('Itinéraire vers le Relais Sainte-Luce');}},
 ]}]));
 return true;
}
