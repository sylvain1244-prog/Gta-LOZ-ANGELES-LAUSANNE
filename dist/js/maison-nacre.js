// Aménagement du jeu utilisant les GLB originaux de Leïla & Charlie — Têtard Studio.
import {THREE} from './core.js';
import {INT, IH, addInterior, addInteriorDef} from './interiors.js';
import {shopDoor, treatShop} from './shops-riviera.js';
import {S, addMoney} from './game.js';
import {prepareMobiverse as model} from './mobiverse.js';

export const NACRE_ID='maison_nacre_montreux';
const ACCENT=0xad8e69;
const MENU=[['Plat du marché',24,26,17],['Menu Maison Nacre',36,42,27],['Eau du Léman',4,8,0]];
export function installMaisonNacre(sc,A){
  if(sc?.id!=='montreux'||!sc.map||sc.maisonNacre)return null;
  const L=sc.landmarks??{},from=[...INT.list.filter(r=>r.zone===sc.id),...sc.map.icons.filter(r=>r?.id)];
  const door=[L.marche,L.debarcadere,L.grand_rue].filter(Boolean)
    .map(anchor=>shopDoor(sc,anchor,from)).find(Boolean);
  if(!door)return null;
  addInteriorDef({id:NACRE_ID,name:'Maison Nacre · restaurant',zone:sc.id,recall:true,poi:'🍽️',
    hw:8.75,hd:7.3,H:4.05,wall:0xc8bca5,floor:0x99806a,ceil:0xeae4d4,
    storefront:{top:'MAISON NACRE',sub:'TABLE DE SAISON · MONTREUX',accent:ACCENT},
    build:R=>buildMaisonNacre(R,A)});
  const room=addInterior(NACRE_ID,door);
  if(!room)return null;
  sc.g.add(room.out);
  sc.map.icons.push({id:NACRE_ID,x:door.x,z:door.z,t:'🍽️',col:'#7d634a',name:room.name,big:true});
  sc.maisonNacre=room;
  return room;
}
export function buildMaisonNacre(R,A){
  const {box,npc,LK,signTex,plant}=IH,{hw,hd,H}=R;
  const O={brass:0xaf9066,noyer:0x5c4434,stone:0x9f9283,green:0x667266,pale:0xeee6d3};
  const tile=new THREE.Mesh(new THREE.PlaneGeometry(2*hw-.04,4.1).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:0x797976,roughness:.83}));
  tile.position.set(0,.016,-5.22);R.g.add(tile);
  for(const y of [.08,.96])for(const s of [-1,1])box(R,.064,.035,2*hd-.10,O.brass,s*(hw-.05),y,0,{m:.45,r:.47});
  for(const s of [-1,1])for(const z of [-1.9,1.9,5.3]){
    box(R,.06,.88,1.55,O.green,s*(hw-.06),.06,z);
    box(R,.058,.042,1.55,O.brass,s*(hw-.078),.98,z);
  }
  const sign=(txt,w,h,x,y,z)=>{
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:signTex(txt),toneMapped:false}));
    m.position.set(x,y,z);R.g.add(m);return m;
  };
  const rect=(x,z,hx,hz)=>R.solids.push([x-hx,x+hx,z-hz,z+hz]);
  const fallback=(id,x,y,z,w,h,d,ry=0,color=O.noyer)=>{
    const old=box(R,w,h,d,color,x,y,z,{ry,r:.60},false);
    model(R,id,x,y,z,ry,{old:[old]});
  };
  sign('MAISON NACRE',3.1,.68,-4.7,3.58,-3.02);
  sign('LE PASSE',2.1,.54,2.86,2.65,-3.05);
  sign('CUISINE OUVERTE',2.8,.48,6,2.58,-hd+.08);
  for(const x of [-5,-.93]){
    box(R,4,.08,.09,O.brass,x,.05,-3.14,{m:.4});
    model(R,'nacre_cloison_vitree_4x3_3m',x,0,-3.14,0,{foot:[2.11,.15]});
  }
  box(R,1.78,3.3,.16,O.green,-7.84,0,-3.14,{},true);
  // Comptoir d'accueil : modèle d'origine dont le pivot est en retrait du meuble.
  model(R,'nacre_accueil_1_6m',-4.3,0,4.13);
  rect(-4.3,5.39,1.0,.53);
  npc(R,LK({outfit:1,hair:5,body:1}),-4.35,4.76,0,'talk');
  plant(R,7.77,hd-.65,1.18);
  const warm=(x,y,z,color,power,distance)=>{const l=new THREE.PointLight(color,power,distance,1.65);l.position.set(x,y,z);R.g.add(l);};
  warm(-3.1,3.4,1.3,0xffe2bb,7.2,13);warm(4.5,3.4,2,0xffeac7,7.2,12);
  warm(.4,3.65,-5.5,0xf0f3e8,8.1,12);
  const tables=[[-5.6,-.8],[-5.6,2.22],[4,1.05],[4,4.08]];
  for(const [i,[x,z]] of tables.entries()){
    fallback('nacre_table_2p_noyer',x,0,z,.77,.751,.77);
    rect(x,z,.48,.48);
    const banquette=i<2;
    model(R,banquette?'nacre_banquette_1_2m_sauge':'nacre_fauteuil_sauge',x,0,z-.76,0,{foot:banquette?[.69,.38]:[.37,.38]});
    model(R,'nacre_fauteuil_sauge',x,0,z+.76,Math.PI,{foot:[.38,.38]});
    const axis=banquette?-.035:.02;
    for(const k of [-1,1])model(R,'nacre_couvert_dresse_dejeuner',x+axis,.751,z+k*.183,k===1?Math.PI:0);
    // Une pièce de verrerie par table, pas de kit entier dupliqué.
    model(R,i%2?'nacre_verre_eau':'nacre_carafe_eau',x+.267,.751,z);
  }
  // Rangements, retrait des assiettes au passe, zone de préparation et plonge séparées.
  model(R,'nacre_console_service_1_2m',-7.53,0,-2.10,Math.PI/2,{foot:[.35,.72]});
  model(R,'pile_assiettes_4',-7.53,.915,-2.12);
  fallback('nacre_cuisine_passe_2_4m_garnie',2.68,0,-3.14,2.4,1.0,.60);
  rect(2.68,-3.14,1.35,.43);
  fallback('nacre_cuisine_piano_2_4m_garni',-1.03,0,-6.66,2.40,1.08,.87,0,O.stone);
  rect(-1.03,-6.66,1.34,.58);
  model(R,'nacre_cuisine_hotte_2m',-1.03,2.19,-6.65);
  model(R,'nacre_cuisine_armoire_froide_2p',-3.12,0,-6.69,0,{foot:[.79,.55]});
  model(R,'nacre_cuisine_plonge_2_4m',2.08,0,-6.71,0,{foot:[1.32,.51]});
  model(R,'nacre_cuisine_etagere_1_8m',4.73,0,-6.70,0,{foot:[.99,.39]});
  model(R,'nacre_cuisine_plan_1_8m_garnie',-4.19,0,-5.01,0,{foot:[1,.45]});
  npc(R,LK({outfit:5,hair:2,skin:2}),-.95,-5.52,Math.PI,'idle');
  npc(R,LK({outfit:5,hair:3,body:1,skin:3}),1.4,-4.92,0,'talk');
  const say=(txt,choices)=>A.say([{who:'Maison Nacre',col:'#c4a980',txt,choices}]);
  const order=()=>say('Service du jour. Qu’est-ce qui te ferait plaisir ?',[
    ...MENU.map(row=>({txt:row[0]+' · '+row[1]+' CHF',fn:()=>{
      const result=treatShop(S,row,()=>A.commitPosition?.(),n=>addMoney(n,'Maison Nacre'));
      A.toast({ok:row[0]+' servi à table.',funds:'Pas assez de CHF.',failed:'Sauvegarde indisponible : commande annulée.'}[result],result!=='ok');
    }})),{txt:'Pas maintenant',fn:()=>{}}]);
  R.acts=[
    {at:[-2.0,4.22],txt:'Voir la carte et commander',run:order},
    {at:[2.68,-2.16],txt:'Regarder le dressage au passe',run:()=>say('Les assiettes arrivent chaudes au passe. La salle récupère les plats ici, sans traverser la cuisine.')},
    {at:[3.4,-5.18],txt:'Découvrir le côté cuisine',run:()=>say('À gauche : le piano de cuisson et la préparation. Au fond : la plonge et les rangements. Pour revenir en salle, prends le passage sur la droite.')},
  ];
}
