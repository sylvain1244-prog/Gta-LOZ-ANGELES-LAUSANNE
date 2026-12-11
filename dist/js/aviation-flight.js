// Fictional arcade flight; one unit ≈ one metre in this compressed map.
export const AIRFIELDS={
 lausanne:{name:'La Blécherette',x:0,z:0,width:12,y:0,type:'land'},
 bex:{name:'Bex',x:680,z:0,width:12,y:0,type:'land'},
 lake:{name:'Hydrobase d’Ouchy',x:60,z:390,width:19,y:0,type:'water'}
};
export const FLEET={
 school:{name:'Écolier 40',price:0,stall:17,max:36,acc:13,bank:1.06,description:'Monomoteur école · Verrière panoramique · Prêt gratuit'},
 float:{name:'Léman Twin',price:26000,stall:17,max:33,acc:11,bank:.85,water:true,description:'Bimoteur à flotteurs · Décollage et amerrissage sur le lac'},
 vision:{name:'Halo V',price:42000,stall:21,max:49,acc:13,bank:.84,description:'Jet privé compact · Empennage en V · Un moteur dorsal'},
 jet:{name:'Toledo Citation',price:58000,stall:25,max:61,acc:14,bank:.73,description:'Jet d’affaires · Deux moteurs arrière · Empennage en T'}
};
export const FLIGHT_ROUTE=[
 {name:'Quais d’Ouchy',x:62,z:204,y:59,r:54},
 {name:'Terrasses de Lavaux',x:260,z:214,y:63,r:61},
 {name:'Riviera de Montreux',x:525,z:212,y:60,r:68}
];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), mix=(a,b,k)=>a+(b-a)*k;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function makeFlight(id,at){
 const q=AIRFIELDS[at];
 return {x:q.x,z:q.z+83,y:q.y,heading:0,bank:0,pitch:0,v:0,power:0,air:false,phase:'roll',id,lastField:at,assist:false,stage:0,hasFlown:false,route:0};
}
function onStrip(f,q){return Math.abs(f.x-q.x)<q.width&&Math.abs(f.z-q.z)<115;}
export function fieldBelow(f,m){
 return Object.entries(AIRFIELDS).find(([,q])=>q.type===(m.water?'water':'land')&&onStrip(f,q))?.[0];
}
export function approach(f,id){
 if(!f.air||!AIRFIELDS[id]||AIRFIELDS[id].type!==(FLEET[f.id].water?'water':'land'))return false;
 f.assist=id;f.stage=0;f.side=f.x<AIRFIELDS[id].x?-1:1;return true;
}
const angle=(f,x,z)=>Math.atan2(x-f.x,-(z-f.z));
function guide(f,m,dt){
 const q=AIRFIELDS[f.assist];
 const points=[[q.x+f.side*100,q.z+260],[q.x,q.z+200],[q.x,q.z+130]];
 let [x,z]=points[Math.min(f.stage,2)];
 if(f.stage<3&&Math.hypot(f.x-x,f.z-z)<27){f.stage++;[x,z]=points[Math.min(f.stage,2)];}
 let h=angle(f,x,z), y=33;
 if(f.stage===3){
   h=clamp((q.x-f.x)*.068,-.77,.77);
   y=clamp((f.z-q.z-4)*.25,-12,33);
 }
 const turn=clamp(wrap(h-f.heading)*2.5,-1,1);
 const pitch=clamp((y-f.y)*.11,-.98,.86);
 const speed=m.stall+(f.stage===3?2:7);
 f.v=mix(f.v,speed,Math.min(dt*1.7,1));f.power=.63;
 return {turn,pitch};
}
export function stepFlight(f,in0,dt){
 const m=FLEET[f.id];dt=clamp(dt,0,.05);
 if(f.phase==='parked'||f.phase==='reset')return f;
 const a=!!f.assist&&f.air, u=a?guide(f,m,dt):in0;
 if(!a){f.power=clamp(f.power+((in0.throttle||0)-(in0.brake||0)*1.55)*dt*.78,0,1);f.v=clamp(f.v+(m.acc*f.power-(1.1+8*(in0.brake||0))-(f.v/m.max)**2*(m.acc-1.1))*dt,0,m.max);}
 const pitchWanted=(u.pitch||0)*(f.air?.31:.20);
 f.pitch=mix(f.pitch,pitchWanted,Math.min(1,dt*4.1));
 f.bank=mix(f.bank,(u.turn||0)*(f.air?.64:.17),Math.min(1,dt*5));
 const ang=a?1.48:f.air?m.bank:1.65;
 f.heading=wrap(f.heading+(u.turn||0)*ang*dt*(f.air?1:clamp(f.v/10,0,1)));
 f.x+=Math.sin(f.heading)*f.v*dt;f.z-=Math.cos(f.heading)*f.v*dt;
 if(!f.air&&f.phase==='roll'&&f.v>=m.stall&&(u.pitch>.15||(!in0.manual&&f.power>.95&&Math.abs(f.z-AIRFIELDS[f.lastField].z)<35&&onStrip(f,AIRFIELDS[f.lastField])))){
   f.air=true;f.hasFlown=true;f.y=.35;f.phase='air'; f.pitch=Math.max(.09,f.pitch);
 }
 if(f.air){
   const stall=f.v<m.stall?(m.stall-f.v)*.32:0;
   const rise=a?f.pitch*f.v*1.12:f.pitch*f.v*.88+.24-stall;
   f.y=clamp(f.y+rise*dt,-2,230);
   const gate=FLIGHT_ROUTE[f.route];
   if(gate&&Math.hypot(f.x-gate.x,f.y-gate.y,f.z-gate.z)<gate.r)f.route++;
   if(f.y<=.15 && rise<=0){
     const id=fieldBelow(f,m), aligned=Math.abs(Math.sin(f.heading))<.52; 
     if(id&&aligned&&f.v<=m.stall+17){f.y=0;f.air=false;f.assist=false;f.lastField=id;f.power=0;f.pitch=0;f.bank=0;f.phase='landed';}
     else f.phase='reset';
   }
 }else if(f.phase==='landed'){
   f.power=0;f.v=Math.max(0,f.v-dt*9);
   f.heading=mix(f.heading,Math.cos(f.heading)>=0?0:Math.sign(f.heading)*Math.PI,dt*2);
   if(f.v<.8){f.v=0;f.phase='parked';}
 }else if(!onStrip(f,AIRFIELDS[f.lastField])) f.phase='reset';
 if(Math.abs(f.x)>1080||f.z < -820||f.z>1050)f.phase='reset';
 return f;
}
export function purchaseAircraft(s,id,commit,debit){
 const m=FLEET[id];if(!Object.hasOwn(FLEET,id)||!m.price||!s.phone||!Array.isArray(s.ledger))return false;
 const prev=s.phone.toledoAir, owned=Array.isArray(prev?.owned)?prev.owned:[];
 if(owned.includes(id)||!Number.isFinite(s.money)||s.money<m.price)return false;
 const money=s.money,n=s.ledger.length;
 try{debit(-m.price,'Auto-Toledo Aviation · '+m.name);s.phone.toledoAir={...prev,owned:[...owned,id]};if(commit())return true;}catch{}
 s.money=money;s.ledger.length=n;if(prev===undefined)delete s.phone.toledoAir;else s.phone.toledoAir=prev;
 return false;
}
