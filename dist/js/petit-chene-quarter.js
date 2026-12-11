import {CHENE_RELAY} from './sainte-luce.js';
import {repairCost,careerState} from './career.js';

export const DISTRICT_LOTS=[
 {id:'pc_square',name:'Square du Petit-Chêne',t:'🌳',kind:'park',x:-235,z:421,w:8.0,d:7.0},
 {id:'pc_jardin',name:'Jardin des Terrasses',t:'🌳',kind:'park',x:-257,z:441,w:6.4,d:6.4},
 {id:'pc_parking',name:'Parking du Rail',t:'🅿',kind:'parking',x:-329,z:496,w:10.4,d:8.4},
 {id:'pc_station',name:'Station du Rail · service auto',t:'⛽',kind:'service',x:-152,z:452,w:10.6,d:7.0},
 CHENE_RELAY,
];
const corners=(x,z,w,d)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
export const CFF_STAIRS=[{n:'Escalier des Terrasses',k:'steps',w:1.85,p:[[-240.88,425.88],[-245.12,430.12]]},{n:'Escalier du Jardin',k:'steps',w:1.65,p:[[-248,436],[-242,436]]}];
export function districtAreas(axis){
 const {C,D,N}=axis;
 const pave=[[-89,-88],[21,-88],[21,-59],[-89,-59]].map(([i,j])=>[C[0]+D[0]*i+N[0]*j,C[1]+D[1]*i+N[1]*j]);
 return [{kind:'court',p:pave},...DISTRICT_LOTS.map(d=>({kind:d.kind==='park'?'grass':'parking',p:corners(d.x,d.z,d.w,d.d)})),
   ...DISTRICT_LOTS.filter(d=>d.kind==='park').map(d=>({kind:'walk',p:corners(d.x,d.z,2.0,d.d+.38)}))];
}
export function installPetitChene(THREE,{g,Y,hz,free,solids,label,merge}){
 const group=new THREE.Group();group.name='Petit-Chêne · Quartier vivant';g.add(group);
 const M=(color,roughness=.8,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const chalk=M(0xc5b49d), iron=M(0x2b393f,.45,.34), wood=M(0x815838), green=M(0x436144), leaves=M(0x566c3e), flowers=M(0xa45d67), cyan=M(0x2c777b,.5), pale=M(0xe8e2cc), rubber=M(0x202827);
 const glow=new THREE.MeshStandardMaterial({color:0xefdbb7,emissive:0xfbe0a9,emissiveIntensity:.46,roughness:.55});
 const at=(x,z)=>Y+hz(x,z);
 const mesh=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.receiveShadow=true;group.add(m);return m;};
 const box=(mat,w,h,d,x,z,y=at(x,z)+h/2)=>mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z);
 const cyl=(mat,r1,r2,h,x,z,y=at(x,z)+h/2)=>mesh(new THREE.CylinderGeometry(r1,r2,h,8),mat,x,y,z);
 const block=(x,z,w,d,h)=>solids.push({x,z,hw:w/2,hd:d/2,y0:at(x,z)-.28,top:at(x,z)+h});
 const sign=(txt,x,z,y,w,bg='#263e43')=>{const a=label(txt,'#faf2d9',bg,w);a.position.set(x,at(x,z)+y,z);group.add(a);return a;};
 const fixture=(name,x,z,bg)=>{
   box(iron,.10,2.4,.10,x,z);block(x,z,.21,.21,2.4);sign(name,x,z,2.22,2.9,bg);
 };
 function bench(x,z){
   const y=at(x,z);box(wood,1.76,.09,.47,x,z,y+.46);box(wood,1.76,.33,.1,x,z-.20,y+.72);
   for(const s of [-.68,.68])box(iron,.08,.45,.43,x+s,z,y+.22);block(x,z,1.76,.51,.9);
 }
 function billboard(x,z,title,tag,bg){
   const y=at(x,z);box(iron,2.68,1.60,.17,x,z,y+2.36);
   for(const u of [-.92,.92]){box(iron,.12,2.0,.12,x+u,z,y+1.02);block(x+u,z,.25,.25,2.0);}
   sign(title,x,z+.13,2.65,2.58,bg);sign(tag,x,z+.14,2.16,2.48,bg);
 }
 function groundLine(x,z,len,vertical,mat){
   for(let k=0;k<Math.ceil(len/.55);k++){
     const n=Math.ceil(len/.55),t=((k+.5)/n-.5)*len, X=x+(vertical?0:t),Z=z+(vertical?t:0);
     const m=box(mat,vertical?.085:len/n+.01,.012,vertical?len/n+.01:.085,X,Z,at(X,Z)+.105);
     const hi=at(X+(vertical?0:.24),Z+(vertical?.24:0)),lo=at(X-(vertical?0:.24),Z-(vertical?.24:0));
     if(vertical)m.rotation.x=-Math.atan2(hi-lo,.48);else m.rotation.z=Math.atan2(hi-lo,.48);
   }
 }
 function lamp(x,z){
   cyl(iron,.054,.087,3.15,x,z);
   box(iron,.57,.13,.38,x,z,at(x,z)+3.15);
   box(glow,.46,.068,.28,x,z,at(x,z)+3.05);
   block(x,z,.18,.18,3.2);
 }
 const places=[];
 for(const d of DISTRICT_LOTS){
   const {x,z,w}=d;
   if(![...corners(x,z,w,d.d),[x,z]].every(p=>free(...p)))continue;
   places.push(d);
   if(d.kind==='park'){
     for(const [u,v] of [[-w/2+.64,-d.d/2+.7],[w/2-.67,d.d/2-.7]]){
       const X=x+u,Z=z+v,y=at(X,Z);
       cyl(wood,.13,.19,2.4,X,Z,y+1.2);
       mesh(new THREE.IcosahedronGeometry(1.23,2),green,X,y+2.72,Z);
       mesh(new THREE.IcosahedronGeometry(.85,1),leaves,X+.42,y+3.24,Z-.18);
       block(X,Z,.43,.43,3.8);
       for(let i=0;i<5;i++)mesh(new THREE.IcosahedronGeometry(.14,1),flowers,X+(i-2)*.26,at(X+(i-2)*.26,Z+.53)+.18,Z+.53);
     }
     bench(x-w/2+1.06,z+.7);bench(x+w/2-1.06,z-1.05);
     for(const s of [-1,1])for(let i=0;i<3;i++){
       const Z=z-2.1+i*1.75,X=x+s*(w/2-.13);box(chalk,.32,.37,1.73,X,Z);
       box(leaves,.41,.24,1.68,X,Z,at(X,Z)+.46);
       block(X,Z,.37,1.72,.64);
     }
     fixture(d.name,x+.9,z-d.d/2+.28,'#3d5542');
     lamp(x-1.13,z+d.d/2-.38);
     if(d.id==='pc_square')billboard(x-1.9,z-d.d/2+.3,'PETIT-CHÊNE','GARE · QUARTIER','#405c4e');
   }else if(d.kind==='parking'){
     for(const u of [-4.9,-2.45,0,2.45,4.9])groundLine(x+u,z+.72,4.65,true,pale);
     groundLine(x,z+3.04,9.80,false,pale);fixture('P · Parking du Rail',x-4.70,z-3.76,'#234c74');
     billboard(x+2.9,z+3.26,'AUTO-TOLEDO','ATELIER · TUNING','#215868');
     lamp(x+4.9,z-3.7);
   }else{
     const yy=at(x,z), isRelay=d.id==='pc_relais', accent=d.accent?M(d.accent,.52):cyan;
     box(accent,9.5,.34,5.9,x,z,yy+3.85);
     box(iron,9.28,.11,5.72,x,z,yy+3.61);
     for(const v of [-2.71,0,2.71])box(glow,8.90,.062,.092,x,z+v,yy+3.53);
     box(accent,9.55,.17,.14,x,z+2.99,yy+3.90);
     for(const u of [-4.12,4.12]){
       const low=at(x+u,z)-.07;
       box(iron,.22,yy+3.7-low,.24,x+u,z,(yy+3.7+low)/2);block(x+u,z,.33,.35,yy+3.7-low);
     }
     box(chalk,5.9,.22,1.18,x,z);
     for(const u of [-1.46,1.46]){
       box(iron,.73,1.48,.47,x+u,z);box(accent,.77,.29,.50,x+u,z,at(x+u,z)+1.39);
       box(glow,.38,.21,.02,x+u,z-.246,at(x+u,z)+1.08);
       box(rubber,.09,.99,.11,x+u+.41,z,at(x+u,z)+.71);
       for(const v of [-.57,.57]){
         const xx=x+u+.51,zz=z+v;
         cyl(isRelay?rubber:pale,.062,.07,.69,xx,zz);
         block(xx,zz,.075,.075,.69);
       }
       block(x+u,z,.88,.58,1.56);
     }
     billboard(x+3.55,z+2.63,isRelay?'SAINTE-LUCE':'STATION DU RAIL','SERVICE AUTO',isRelay?'#654232':'#264747');
     lamp(x-4.68,z-2.75);
     groundLine(x,z-2,8,false,pale);
   }
 }
 if(merge){
   const batches=new Map();
   for(const m of [...group.children]){
     if(!m.isMesh)continue;
     if(!batches.has(m.material))batches.set(m.material,[]);
     m.updateMatrix();const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry;
     if(geo!==m.geometry)m.geometry.dispose();
     geo.applyMatrix4(m.matrix);batches.get(m.material).push(geo);group.remove(m);
   }
   for(const [mat,geos] of batches){
     const geo=merge(geos,false);
     if(geo){const b=new THREE.Mesh(geo,mat); b.receiveShadow=true;group.add(b);}
     geos.forEach(geo=>geo.dispose());
   }
 }
 return {places,group};
}
export function serviceRail(S,A,tx,car){
 if(!car||A.pl.car!==car||Math.abs(car.speed||0)>1.1||Math.hypot(A.pl.x-tx.x,A.pl.z-tx.z)>5.2)return 'move';
 if(car.damage<1)return 'intact';
 const bill=repairCost(car);if(S.money<bill)return 'funds';
 const before={money:S.money,damage:car.damage,ledger:S.ledger.length,count:careerState().repairs,pos:S.pos,carDamage:S.carDamage};
 S.money-=bill;S.ledger.push({v:-bill,why:tx.name+' · Réparation',t:Date.now()});
 car.damage=0;careerState().repairs++;
 if(!A.commitPosition?.()){
   S.money=before.money;S.pos=before.pos;S.carDamage=before.carDamage;S.ledger.length=before.ledger;car.damage=before.damage;careerState().repairs=before.count;return 'save';
 }
 const geo=car.shell?.geometry, p=geo?.attributes?.position;
 if(p&&geo.userData.orig?.length===p.array.length){p.array.set(geo.userData.orig);p.needsUpdate=true;geo.computeVertexNormals();}
 return 'ok';
}
export function petitCheneTick(sc,S,A,setPin){
 const p=A.pl;if(p.fly)return false;
 for(const d of sc.petitChene?.places||[]){
   const range=d.kind==='park'?2.2:d.kind==='service'?5.2:3.9;
   if(Math.hypot(p.x-d.x,p.z-d.z)>=range)continue;
   if(d.kind==='park'&&!p.car){
     A.prompt('<b>E</b> Faire une pause au '+d.name,()=>A.say([{who:d.name,txt:'Une pause au calme au-dessus des quais. Pour rejoindre la gare, garde la descente sur ta droite.'}],()=>{S.stamina=100;A.toast('Endurance récupérée');}));return true;
   }
   if(d.kind==='parking'){
     if(p.car&&Math.abs(p.car.speed||0)<.9){
       A.prompt('<b>E</b> Se garer et sortir',()=>{A.exitCar();A.toast('Stationnement libre · Parking du Rail');});return true;
     }
     if(!p.car){
       A.prompt('<b>E</b> Lire le plan du quartier',()=>A.say([{who:d.name,txt:'Au nord : Petit-Chêne et Chez nous. À l’est : station-service et atelier Auto-Toledo. Les quais sont au sud.',choices:sc.petitChene.places.filter(p=>p!==d).map(p=>({txt:p.name,fn:()=>{setPin?.(p.x,p.z);A.toast('Itinéraire vers '+p.name);}}))}]));return true;
     }
   }
   if(d.kind==='service'&&(!p.car||Math.abs(p.car.speed||0)<1.1)){
     const car=p.car,price=repairCost(car);
     A.prompt('<b>E</b> '+(car?.damage>=1?d.name+' · réparer · '+price+' CHF':d.name+' · infos'),()=>{
       const msg=!car?'Entre avec ton véhicule et arrête-toi sous l’auvent pour accéder au service de réparation.':car.damage<1?'Ton véhicule est intact. Aucune réparation nécessaire.':'Réparer le véhicule pour '+price+' CHF en jeu ?';
       A.say([{who:d.name,txt:msg,...(car?.damage>=1?{choices:[{txt:'Réparer',fn:()=>{const r=serviceRail(S,A,d,car);A.toast(({ok:'Véhicule réparé',funds:'Fonds insuffisants',move:'Arrête le véhicule sous l’auvent',save:'Réparation annulée : sauvegarde indisponible',intact:'Véhicule intact'})[r],r!=='ok');}},{txt:'Pas maintenant',fn:()=>{}}]}:{})}]);
     });return true;
   }
 }
 return false;
}
