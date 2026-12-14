import { masonryFinish } from './architecture-finish.js';
// Jeu original : place du m2, petites maisons et marina inspirées du bord du Léman.
export const FRONT_SPOTS=[
 {id:'arrival',x:31,z:-37.5,t:'✦',name:'Pavillon d’accueil · Carnet du quai',col:'#3c7773',big:true},
 {id:'rose',x:101,z:-29,t:'🌹',name:'Jardin des roses',col:'#8b4a62',big:true},
 {id:'view',x:46,z:-5,t:'◈',name:'Belvédère du Léman',col:'#3c7773',big:true},
 {id:'naval',x:0,z:7,t:'✦',name:'Table du port · Les bateaux',col:'#3c7773',big:true},
];
export const FRONT_BEDS=[]; // massifs à fleurir (lus par ouchy.js)
export const FRONT_AREAS=[{kind:'park',p:[[103,-40],[131,-40],[131,-22],[103,-22]]}];
const stampText={
 rose:'Rose des quais · le jardin ralentit la promenade avant le lac.',
 view:'Horizon · par temps clair, les Alpes savoyardes ferment la vue.',
 naval:'Vapeur · les tambours abritent les roues à aubes de l’Étoile du Léman.',
};
export function frontAction(state,key,write,debit){
 const old=state.waterfront, set=new Set(old?.dock?.stamps||[]),count=state.money,n=state.ledger?.length??0;
 if(key==='arrival'){
   if(old?.dock?.started)return 'active';
   state.waterfront={...old,dock:{started:true,stamps:[],paid:false}};
 }else{
   if(!stampText[key]||!old?.dock?.started)return 'not_started';
   if(set.has(key))return 'already';
   set.add(key);
   const done=set.size===3;
   state.waterfront={...old,dock:{started:true,stamps:[...set],paid:done}};
   if(done&&!old.dock.paid)debit(150,'Carnet du quai · Ouchy');
 }
 if(!write()){state.waterfront=old;state.money=count;if(state.ledger)state.ledger.length=n;return 'failed';}
 return state.waterfront.dock.paid?'complete':key==='arrival'?'start':'stamped';
}
export function ouchyFrontTick(sc,A,S,addMoney){
 const p=A.pl,f=sc.front;if(!f)return false;
 const activated=!!S.waterfront?.dock?.started;
 for(const s of FRONT_SPOTS){
   const r=s.id==='arrival'?2.6:s.id==='naval'?1.25:2.05;
   if(Math.hypot(p.x-s.x,p.z-s.z)>=r)continue;
   if(s.id==='arrival'){
      A.prompt('<b>E</b> Carnet du quai · trois escales',()=>A.say([
        {who:'Carnet du quai',txt:'À pied, suis trois repères : le Jardin des roses, le Belvédère et la Table du port. À la jetée, tu peux aussi embarquer pour la Riviera.'},
        {who:'Carnet du quai',txt:'Pas de chrono. Termine les trois escales pour gagner 150 CHF en jeu.',choices:[
          {txt:activated?'Reprendre le tour':'Ouvrir le carnet',fn:()=>{const r=frontAction(S,'arrival',A.commitPosition,addMoney);A.toast(r==='failed'?'Sauvegarde indisponible':'Carnet · '+(S.waterfront?.dock?.stamps?.length||0)+'/3 escales. Repères sur la carte.',r==='failed');}},
          {txt:'Continuer la visite libre',fn:()=>{}}
        ]}
      ]));return true;
   }
   const labels={rose:'Lire la plaque du jardin',view:'Observer le panorama',naval:'Lire la table des bateaux'};
   A.prompt('<b>E</b> '+labels[s.id],()=>{
      const res=frontAction(S,s.id,A.commitPosition,addMoney);
      if(s.id==='view') A.setYaw?.(Math.PI);
      A.say([{who:s.name,txt:stampText[s.id]}],()=>{
       if(res==='complete')A.toast('Carnet complet · 3/3 · +150 CHF');
       else if(res==='stamped') A.toast('Carnet · '+S.waterfront.dock.stamps.length+'/3 escales');
       else if(res==='failed') A.toast('Impossible de sauvegarder cette escale.',true);
      });
   });return true;
 }
 return false;
}

export function makeOuchyFront(THREE,{g,Y,b,solidList,paint,box,cyl,sph,label,steamer}){
 FRONT_BEDS.length=0;
 const chalk=0xd7cab3,blue=0x335d68,cream=0xf2e5cf,wood=0x8e6444,dark=0x2f3b40,
  green=0x476546,dust=0xa4947e,gold=0xc2a15f,rose=0xc36982;
 const B=(c,w,h,d,x,y,z)=>b.add(paint(c),box(w,h,d,x,Y+y,z));
 const C=(c,r1,r2,h,x,y,z,n=8)=>b.add(paint(c),cyl(r1,r2,h,x,Y+y,z,n));
 const L=(c,r,x,y,z)=>b.add(paint(c),sph(r,x,Y+y,z,8));
 const solid=(x,z,hw,hd,h)=>solidList.push({x,z,hw,hd,y0:Y,top:Y+h});
 const sign=(txt,x,y,z,w=4.8,color='#efdfb3')=>{const s=label(txt,color,'rgba(29,50,51,.92)',w);s.position.set(x,Y+y,z);g.add(s);return s;};
 function rail(c,a,v,r=.045){
  const p=new THREE.Vector3(a[0],Y+a[1],a[2]),q=new THREE.Vector3(v[0],Y+v[1],v[2]),dir=q.clone().sub(p);
  const geo=new THREE.CylinderGeometry(r,r,dir.length(),6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize())).translate(...p.add(q).multiplyScalar(.5).toArray());
  b.add(paint(c),geo);
 }
 function planter(x,z,w,d,h=.42,flowers=true){
  B(chalk,w,h,d,x,h/2,z);B(green,w-.12,.15,d-.12,x,h+.04,z);
  // v64 : plus de boules colorées ; ouchy.js y plante de vraies fleurs scannées (Poly Haven CC0)
  if(flowers)FRONT_BEDS.push({kind:'bande',x,z,y:Y+h+.12,L:w-.16,D:d-.16,pal:FRONT_BEDS.length%2?['peri','gazR']:['gazR','peri'],rim:'periV'});
  solid(x,z,w/2,d/2,h+.22);
 }
 function bench(x,z){B(wood,1.86,.09,.50,x,.48,z);B(wood,1.86,.37,.11,x,.73,z-.25);for(const k of [-.7,.7])B(dark,.12,.49,.44,x+k,.245,z);solid(x,z,.93,.29,.93);}
 // Place d’arrivée : seuil ouvert et direction du lac visible en sortant du m2.
 B(chalk,18,.04,10,27,.025,-36);
 B(blue,5.8,.17,2.7,32,2.98,-39.5);
 for(const [x,z] of [[29.5,-40.5],[34.5,-40.5],[29.5,-38.4],[34.5,-38.4]]){C(dark,.052,.075,2.96,x,1.48,z,7);solid(x,z,.08,.08,2.96);}
 B(chalk,3.95,.62,.6,32,.31,-40.36);solid(32,-40.36,1.98,.31,.62);
 sign('OUCHY · JARDINS, LAC & BATEAUX',30,3.49,-37.8,7);
 sign('Carnet du quai · départ',31.9,1.68,-40,3.4);
 planter(18.4,-35.3,4.4,1.4);bench(34,-34);
 // Rue des petites maisons ; trois gabarits, trois silhouettes de toits, vraies avancées de façades.
 function cottage(x,z,w,d,h,wall,roof){
  const facade=masonryFinish(new THREE.MeshStandardMaterial({color:wall,roughness:.93}),{base:Y});
  b.add(facade,box(w,h,d,x,Y+h*.5,z));solid(x,z,w/2+.1,d/2+.1,h+1.45);
  B(dust,w+.10,.45,d+.12,x,.25,z);
  // Toit simple, au profil triangulaire dans le sens de la rue.
  const shape=new THREE.Shape();shape.moveTo(-d/2-.35,0);shape.lineTo(d/2+.35,0);shape.lineTo(0,1.6);shape.closePath();
  const r=new THREE.ExtrudeGeometry(shape,{depth:w+.46,bevelEnabled:false}).rotateY(Math.PI/2).translate(x-w/2-.23,Y+h,z);
  b.add(paint(roof),r);
  B(cream,w+.36,.09,d+.32,x,h+.05,z);
  B(dark,1.0,1.93,.12,x,.98,z+d/2+.05);
  for(const dx of [-w*.34,w*.34])for(let i=0;i<Math.max(1,Math.round(h/2.7));i++){
    const y=1.45+i*2.35,F=z+d/2;
    B(cream,1.33,1.29,.12,x+dx,y,F+.073);B(blue,1.08,1.06,.15,x+dx,y,F+.095);
    B(wall,.28,1.25,.17,x+dx-.79,y,F+.09);B(wall,.28,1.25,.17,x+dx+.79,y,F+.09);
    B(cream,1.48,.1,.34,x+dx,y-.68,F+.12);
  }
  for(const side of [-1,1]) for(const zz of [-d*.25,d*.25])
    for(let i=0;i<Math.max(1,Math.floor((h+.2)/2.4));i++){
      const xWall=x+side*w/2, y=1.5+i*2.4, wz=z+zz;
      B(cream,.115,1.37,1.22,xWall+side*.04,y,wz);
      B(blue,.09,1.10,.95,xWall+side*.077,y,wz);
      B(cream,.075,1.10,.058,xWall+side*.102,y,wz);
      B(cream,.31,.09,1.34,xWall+side*.12,y-.69,wz);
    }
  B(roof,.39,1.25,.46,x+w*.21,h+1.63,z-.4);
 }
 cottage(-92,-101,11,8,5.3,0xd0b8a0,0x7d4b3f);
 cottage(-73,-101,13,9,7.5,0xc4d0cb,0x43525b);
 cottage(-51,-98,11,8.6,4.9,0xe6d2a5,0x815643);
 cottage(115,-91,13.4,9.4,5.7,0xc6ba9c,0x48575b);
 cottage(139,-101,15.1,10.8,8.3,0xc6d2d5,0x65504d);
 B(chalk,13,.032,8,115,.022,-81.8);
 sign('LES PETITES MAISONS',-72,2.25,-94,4.2);
 // Jardin des roses, ouvert depuis le nord et l’ouest.
 B(0xbcb092,27,.032,3.2,117,.035,-29);
 for(const x of [108,118,127]){
   planter(x,-36,4.2,2.4);planter(x,-24.6,4.2,2);
 }
 for(const x of [109,124])bench(x,-32.5);
 for(const x of [109,124]){
  C(wood,.16,.23,3.2,x,1.6,-39,7);L(0x506a3d,1.55,x,4.2,-39);L(0x5d7443,1.20,x+.8,3.6,-38.8);solid(x,-39,.32,.32,5.2);
 }
 sign('Jardin des roses',106,1.86,-27.55,4.3);
 // Bord du lac, table d’orientation et amarrage conservant la largeur du ponton.
 B(chalk,2.7,.075,1.1,46,.67,-3);B(dark,2.65,.14,1.04,46,.57,-3);
 for(const x of [45,47])B(dark,.09,.55,.25,x,.275,-3);solid(46,-3,1.36,.56,.77);
 sign('Belvédère du Léman',46,1.86,-2.72,3.9);
 B(dark,.85,.78,.38,2.46,.39,7.15);B(gold,.86,.08,.48,2.46,.80,7.15);solid(2.46,7.15,.44,.25,.86);
 sign('Les bateaux du Léman',2.1,1.36,7.2,2.55);
 // Pas d’extension jouable au-dessus de l’eau : les voiliers sont amarrés.
 const floats=[];
 for(const [i,x,z] of [[0,-18,10],[1,-30,13],[2,24,33]]){
  const q=new THREE.Group();q.position.set(x,Y-1.05,z);g.add(q);
  const color=[cream,0xd3ddd4,0x8cbdbe][i];
  const hull=new THREE.Shape();hull.moveTo(-2.4,-.54);hull.quadraticCurveTo(.85,-1.28,2.45,0);hull.quadraticCurveTo(.85,1.28,-2.4,.54);hull.closePath();
  const hullMesh=new THREE.Mesh(new THREE.ExtrudeGeometry(hull,{depth:.42,bevelEnabled:false}).rotateX(-Math.PI/2),paint(color));q.add(hullMesh);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.027,.045,3.2,7),paint(dark));mast.position.set(-.4,1.95,0);q.add(mast);
  const sail=new THREE.BufferGeometry();sail.setAttribute('position',new THREE.Float32BufferAttribute([-.4,.7,0, -.39,3.4,0, 1.29,.76,.034, -.39,3.4,0,-.4,.7,0,1.29,.76,.034],3));sail.computeVertexNormals();
  q.add(new THREE.Mesh(sail,paint(i===0?0xece1bb:i===1?0xf5f3e9:0xc78e7a,{x:{side:THREE.DoubleSide}})));
  floats.push({g:q,phase:i*1.8});
  C(dark,.1,.16,.75,x,.38,-.3,8);rail(wood,[x,.63,-.3],[x+1.2,-.69,z-.66],.032);
 }
 for(const x of [-10,19]){
  C(dark,.15,.18,.65,x,.33,-1.8,8);B(gold,.26,.06,.36,x,.67,-1.8);
  rail(wood,[x,.65,-1.8],[x+2,.25,7],.033);rail(wood,[x+2,.25,7],[x+5,.42,14],.031);
 }
 // L’Étoile reste le même bateau du trajet, simplement animé à quai.
 return {floats,steamer,base:Y-1.05};
}
export function animateOuchyFront(f,age,dt){
 if(!f)return;
 for(const {g,phase}of f.floats){g.position.y=f.base+Math.sin(age*1.65+phase)*.10;g.rotation.x=Math.sin(age*1.24+phase)*.047;g.rotation.z=Math.cos(age*.91+phase)*.033;g.rotation.y=.22+Math.sin(age*.56+phase)*.073;}
 if(f.steamer){f.steamer.position.y=f.base+Math.sin(age*.62)*.066;f.steamer.rotation.x=Math.sin(age*.7)*.012;
  for(const [i,o]of (f.steamer.userData.flags||[]).entries())o.rotation.y=Math.PI/2+Math.sin(age*2.15+i)*.26;}

}
