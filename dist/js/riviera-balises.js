// Fictional public artwork and a reusable walking mini-game. Near an existing
// itinerary, off the carriageway and outside doors. No static asset dependency.
const designs={
 cff:{name:'La Promenade du Rail',color:0x649e86,roots:['petit_chene','place_gare'],titles:['Les Lanternes du Rail','Les Horloges du Parvis'],style:'rail'},
 montreux:{name:'La Ronde des Quais',color:0xa17b9f,roots:['debarcadere','grand_rue'],titles:['Le Pavillon des Notes','Les Fanions de la Grand-Rue'],style:'music'},
 villeneuve:{name:'La Balade des Pêcheurs',color:0x799cbd,roots:['hotel_de_ville','port'],titles:['Le Banc des Remparts','La Girouette du Port'],style:'boat'},
};
const hypot=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function getSpot(graph,anchor,{floor,clear,onRoad,exclude},taken){
 if(!anchor)return null;
 for(let r=4;r<48;r+=3.5){
  for(let k=0;k<20;k++){
   const t=(k*2.399),x=anchor[0]+r*Math.cos(t),z=anchor[1]+r*Math.sin(t);
   if(![[-1,-.85],[1,-.85],[-1,.85],[1,.85],[0,0],[0,1.25]].every(([a,b])=>clear(x+a,z+b)&&!onRoad(x+a,z+b)))continue;
   const h=floor(x,z);
   if(h===null||!Number.isFinite(h)||exclude.some(p=>Math.hypot(x-p[0],z-p[1])<p[2])||taken.some(p=>hypot({x,z},p)<15))continue;
   const neighbors=graph.N.filter(p=>p.adj.length&&Math.hypot(x-p.x,z-p.z)<14).sort((a,b)=>hypot({x,z},a)-hypot({x,z},b));
   if(!neighbors.some(p=>{
     for(let i=1;i<=6;i++){const v=i/6;if(!clear(x+(p.x-x)*v,z+(p.z-z)*v))return false;}
     return true;
   }))continue;
   return {x,z,y:h};
  }
 }
 return null;
}

export function addRivieraBalises(THREE,sc,{g,floor,clear,onRoad,exclude,label}){
 const d=designs[sc.id],M=sc.map,L=sc.landmarks;
 if(!d||!M||!L)return null;
 const pp=[];
 for(const [i,k] of d.roots.entries()){
  const at=getSpot(M.graph,L[k],{floor,clear,onRoad,exclude},pp);
  if(!at)return null;
  pp.push({...at,id:'balise_'+sc.id+'_'+i,name:d.titles[i]});
 }
 const path=sc.map.graph.route(pp[0].x,pp[0].z,pp[1].x,pp[1].z);
 if(!path||path.len<25||path.len>900)return null;
 const root=new THREE.Group();root.name=d.name;g.add(root);
 const standard=(color,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness:.77,metalness});
 const woody=standard(0x835c3f), iron=standard(0x36434a,.31), stone=standard(0xb1a590),
       accent=standard(d.color),cloth=standard(d.color),silver=standard(0xc1c6bd,.28);
 const runners=[];
 for(const [i,a] of pp.entries()){
  const at=new THREE.Group();at.position.set(a.x,a.y,a.z);root.add(at);
  const put=(v,m,x,y,z,parent=at)=>{const q=new THREE.Mesh(v,m);q.position.set(x,y,z);parent.add(q);return q;};
  const box=(m,w,h,d,x,y,z,par)=>put(new THREE.BoxGeometry(w,h,d),m,x,y,z,par);
  const cyl=(m,r,b,h,x,y,z,par)=>put(new THREE.CylinderGeometry(r,b,h,9),m,x,y,z,par);
  box(stone,1.12,.16,.72,0,.06,.02);
  cyl(iron,.055,.115,2.13,0,1.064,0);
  box(woody,1.9,.09,.46,-.3,.49,-.56);box(woody,1.9,.24,.09,-.3,.655,-.77);
  for(const x of [-.88,.24])box(iron,.1,.48,.36,x,.23,-.56);
  box(accent,.47,.69,.05,-.27,1.78,0);
  const rotor=new THREE.Group();rotor.position.y=2.22;at.add(rotor);
  if(d.style==='rail'){
   put(new THREE.TorusGeometry(.34,.048,7,20),silver,0,0,.03,rotor);
   const hand=new THREE.Group();rotor.add(hand);
   box(iron,.037,.26,.038,0,.07,.047,hand);runners.push({kind:'clock',motion:hand,i});
  }else if(d.style==='music'){
   for(let x=-1;x<=1;x++){const s=new THREE.Mesh(new THREE.BoxGeometry(.18,.63,.040),x===0?silver:accent);s.position.set(x*.265,0,0);s.rotation.z=x*.26;rotor.add(s);}
  }else{
   const shape=new THREE.Shape();shape.moveTo(-.33,-.09);shape.lineTo(.35,-.09);shape.lineTo(.11,.12);shape.lineTo(.10,.47);shape.lineTo(-.05,.45);shape.lineTo(-.23,.12);shape.closePath();
   put(new THREE.ExtrudeGeometry(shape,{bevelEnabled:false,depth:.065}),accent,0,0,0,rotor);
  }
  const lamp=new THREE.MeshStandardMaterial({color:0xedd6a4,emissive:0xffbf65,emissiveIntensity:.40,roughness:.65});
  put(new THREE.SphereGeometry(.115,10,7),lamp,0,2.08,0);
  runners.push({kind:d.style,motion:rotor,lamp,i});
  const lbl=label(a.name,'#fbf3e2','#334349',3.8);lbl.position.set(0,2.79,0);at.add(lbl);
  M.icons.push({...a,t:i?'◇':'◆',col:'#416958',big:true});
 }
 return {root,runners,points:pp,route:path,name:d.name,elapsed:0,session:null,limit:Math.ceil(Math.min(145,Math.max(35,path.len/3.3+14)))};
}

export function awardStreetLoop(S,city,time,write){
 const whole=S.waterfront||{},log=whole.streetLoops||{},old=log[city];
 const value=Math.round(time*10)/10;
 if(old&&old<=value)return {saved:true,record:false,value:old};
 S.waterfront={...whole,streetLoops:{...log,[city]:value}};
 if(!write()){S.waterfront=whole;return {saved:false,record:false,value};}
 return {saved:true,record:true,value};
}
export function rivieraBalisesTick(sc,S,A,dt,setPin){
 const v=sc.balises;if(!v)return false;
 const p=A.pl;v.elapsed+=Math.min(dt,.1);
 if(v.root.visible!==undefined)v.root.visible=v.points.some(q=>hypot(p,q)<110);
 if(v.root.visible)for(const r of v.runners){
  const wave=v.elapsed+r.i*1.12;
  if(r.kind==='clock')r.motion.rotation.z=-wave*.31;
  else {r.motion.rotation.y=r.kind==='boat'?.52*Math.sin(wave*.85):.36*Math.sin(wave*1.8);r.lamp.emissiveIntensity=.36+.18*Math.cos(wave*2.35);}
 }
 if(v.session){
  if(p.car||p.fly){v.session=null;setPin(null);A.toast('Balade annulée : défi à pied.');return false;}
  v.session.left-=dt;
  if(v.session.left<=0){v.session=null;setPin(null);A.toast('Temps écoulé. Relance le défi à la première balise.');}
 }
 if(p.fly||p.car||A.busyUI())return false;
 if(v.session){
  const b=v.points[1];
  if(hypot(p,b)>2.05)return false;
  A.prompt('<b>E</b> Valider l’arrivée · '+Math.ceil(v.session.left)+' s',()=>{
   if(!v.session)return;const used=v.limit-v.session.left;v.session=null;setPin(null);
   const r=awardStreetLoop(S,sc.id,used,()=>A.commitPosition?.());
   A.toast(r.saved?(r.record?'Nouveau record : ':'Meilleur temps : ')+r.value+' s':'Temps mesuré, sauvegarde indisponible.');
  });return true;
 }
 const a=v.points[0];
 if(hypot(p,a)>2.05)return false;
 A.prompt('<b>E</b> '+v.name,()=>A.say([{who:v.name,txt:'Rejoins « '+v.points[1].name+' » à pied et valide la balise. La carte te montre le chemin.',choices:[
   {txt:'Démarrer · '+v.limit+' s',fn:()=>{v.session={left:v.limit};setPin(v.points[1].x,v.points[1].z);A.toast('Balise départ · '+v.limit+' s');}},
   {txt:'Voir le chemin sans chrono',fn:()=>setPin(v.points[1].x,v.points[1].z)},
  ]}]));
 return true;
}
