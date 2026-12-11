// Sports et événements pacifiques, entièrement fictifs, sans reprendre les installations réelles à l'identique.
export const PARKS={
 cff:{name:'Cour Sainte-Luce',court:'Terrain de Sainte-Luce',event:'Fête de Sainte-Luce',accent:0x426778,style:'urban',size:.75,slope:1.35,points:[[-151,449,false],[-147,453,false],[9,413,false]]},
 ouchy:{name:'Terrain des Voiles',court:'Foot au bord du lac',event:'Fête des Voiles',accent:0x337d83,points:[[132,-67,false]]},
 montreux:{name:'Square Belle-Rive',court:'Terrain des Arcades',event:'Goûter des Arcades',accent:0x956345,style:'arcades',stands:true,points:[[-45,224,true]]},
 vevey:{name:'Parc de la Grande Place',court:'Stade des Jardins',event:'Dimanche des Jardins',accent:0x526e56,stands:true,points:[[-84,396,false],[-72,400,false],[-60,416,false],[-76,396,false]]},
 villeneuve:{name:'Parc du Bout-du-Lac',court:'Stade du Bourg',event:'Pique-nique du Bourg',accent:0x527a79,style:'alpine',stands:true,points:[[-189,92,false],[-185,96,false],[-193,92,true],[-197,100,true]]},
};
export const PENALTIES=[-.67,.64,0,-.49,.42];
// Portage léger du relais de Foudre FC : trois réceptions à pied dans le monde, sans moteur de match.
export const PASS_SEQUENCE=[
 {from:[-5.4,-2.2],to:[0,2.2],aim:-.46},
 {from:[0,2.2],to:[3.7,-2.8],aim:.43},
 {from:[3.7,-2.8],to:[8.6,1.7],aim:0}
];
export const passCursor=t=>Math.sin(t*2.84);
export const scorePass=(t,i)=>Math.abs(passCursor(t)-PASS_SEQUENCE[i].aim)<=.29;
export const cursorAt=t=>Math.sin(t*2.47);
export const scoreShot=(t,i)=>Math.abs(cursorAt(t)-PENALTIES[i])<=.17;
const keyOf=(city,which)=>city+'_'+which;
export function parkAward(S,key,metric,goal,write,addMoney){
 const old=S.waterfront,oldMoney=S.money,oldLog=S.ledger.length;
 const prev=old?.parks?.[key]||{best:0,paid:false};
 if(metric<=prev.best && (prev.paid||metric<goal))return {saved:true,paid:false};
 const paid=!prev.paid&&metric>=goal;
 S.waterfront={...old,parks:{...old?.parks,[key]:{best:Math.max(metric,prev.best),paid:paid||prev.paid}}};
 if(paid)addMoney(120,'Défi du parc');
 if(write())return {saved:true,paid};
 S.waterfront=old;S.money=oldMoney;S.ledger.length=oldLog;
 return {saved:false,paid:false};
}
const inside=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[e,f]=p[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c;}return c;};
export function parkTransform([x,z,turn],u,v){return turn?[x-v,z+u]:[x+u,z+v];}
export function pickPark(sc,cfg=PARKS[sc.id]){
 if(!cfg)return null;
 const k=cfg.size??1;
 const floor=(x,z)=>sc.floor(x,z), land=(x,z)=>(sc.hAt?.(x,z)??0)>.3;
 const free=(x,z)=>land(x,z)&&!sc.solids.some(b=>b.poly&&b.bb?
  x>b.bb[0]-.25&&x<b.bb[1]+.25&&z>b.bb[2]-.25&&z<b.bb[3]+.25&&inside(b.poly,x,z):
  b.r?Math.hypot(x-b.x,z-b.z)<b.r+.40:Math.abs(x-b.x)<b.hw+.40&&Math.abs(z-b.z)<b.hd+.40);
 for(const p of cfg.points){
  const heights=[];let clear=true;
  for(let u=-12;u<=12;u+=2)for(let v=-7;v<=7;v+=1.75){
    const [x,z]=parkTransform(p,u*k,v*k),y=floor(x,z);
    if(!Number.isFinite(y)||!free(x,z))clear=false;
    heights.push(y);
  }
  if(!clear||Math.max(...heights)-Math.min(...heights)>(cfg.slope??.82))continue;
  return p;
 }
 return null;
}
const parkDistance=(p,a)=>Math.hypot(p.x-a[0],p.z-a[1]);
function acquireHUD(){
 let h=document.getElementById('park-score');if(h)return h;
 h=document.createElement('div');h.id='park-score';h.hidden=true;
 h.innerHTML='<b></b><span></span><div class="park-gauge"><i></i><em></em></div>';
 document.body.appendChild(h);
 return h;
}
export function hideParkHUD(){const h=document.getElementById('park-score');if(h)h.hidden=true;}
function showHUD(title,line,walk=null){
 const h=acquireHUD();h.hidden=false;const cap=h.querySelector('b'),sub=h.querySelector('span'),g=h.querySelector('.park-gauge');
 if(cap.textContent!==title)cap.textContent=title;if(sub.textContent!==line)sub.textContent=line;
 g.hidden=!walk;if(walk){const zone=g.querySelector('i');zone.style.left=(50+walk.goal*47)+'%';zone.style.width=(walk.width??16)+'%';g.querySelector('em').style.left=(50+walk.dot*47)+'%';}
}
export function installPark(sc,{THREE,label,makeHuman}){
 if(!sc.g||!sc.map||sc.park!==undefined||!PARKS[sc.id])return null;
 const cfg=PARKS[sc.id],p=pickPark(sc,cfg);if(!p){sc.park=null;return null;}
 const group=new THREE.Group();group.name=cfg.name;sc.g.add(group);
 const k=cfg.size??1;
 const local=(x,z)=>parkTransform(p,x*k,z*k),H=(u,v)=>sc.floor(...local(u,v))??sc.Y;
 const at=(mesh,u,v,y)=>{const [x,z]=local(u,v);mesh.position.set(x,H(u,v)+y,z);if(p[2])mesh.rotation.y=-Math.PI/2;group.add(mesh);return mesh;};
 const mats=new Map(),m=c=>{if(!mats.has(c))mats.set(c,new THREE.MeshStandardMaterial({color:c,roughness:.83}));return mats.get(c);};
 const b=(c,w,h,d,u,v,dy=0)=>at(new THREE.Mesh(new THREE.BoxGeometry(w*k,h,d*k),m(c)),u,v,dy+h*.5);
 const turf=({urban:[0x386c52,0x477b5b],arcades:[0x4d7746,0x598351],alpine:[0x3f7148,0x4e7e52]})[cfg.style]||[0x537e49,0x648552];
 const lime=0xf0efd8,gray=0x324d47,wood=0x8c7353;
 const polygonLine=(vertices,c,y)=>{const pos=[];for(const [u,v,h] of vertices){const [x,z]=local(u,v);pos.push(x,H(u,v)+(h??y),z);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 const o=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:c,transparent:true,opacity:.82}));group.add(o);return o;};
 const surface=(c,w,d,x,z,lift)=>{
  const ge=new THREE.PlaneGeometry(w,d,Math.ceil(w/.8),Math.ceil(d/.8)).rotateX(-Math.PI/2),pos=ge.attributes.position;
  for(let i=0;i<pos.count;i++){const u=x+pos.getX(i),v=z+pos.getZ(i),[X,Z]=local(u,v);pos.setXYZ(i,X,H(u,v)+lift,Z);}
  ge.computeVertexNormals();const o=new THREE.Mesh(ge,m(c));o.receiveShadow=true;group.add(o);
 };
 for(let i=0;i<8;i++)surface(turf[i%2],2.75,12,-9.625+i*2.75,0,.058);
 for(const z of [-5.58,5.58])surface(lime,21.4,.086,0,z,.068);
 for(const x of [-10.7,0,10.7])surface(lime,.086,11.17,x,0,.068);
 const circle=[];
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24,d=(i+1)*Math.PI/24;
  circle.push([1.51*Math.cos(a),1.51*Math.sin(a)],[1.51*Math.cos(d),1.51*Math.sin(d)]);
 }
 polygonLine(circle,lime,.080);
 surface(lime,.16,.16,0,0,.082);
 if(cfg.style){for(const a of [-1,1]){
  surface(lime,.069,5.8,a*7.6,0,.073);
  for(const z of [-2.9,2.9])surface(lime,3.12,.069,a*9.14,z,.073);
  surface(lime,.14,.14,a*6.7,0,.073);
  for(const z of [-5.44,5.44])surface(0x596963,.31,.35,a*10.86,z,.083);
 }}
 function mast(u,v,txt){
  b(gray,.06,1.8,.06,u,v);
  const n=label(txt,'#fcf4d9','#2b4645',3.2);at(n,u,v,1.94);return n;
 }
 for(const sx of [-1,1]){
  const u=sx*9.85;
  for(const z of [-1.43,1.43])b(lime,.09,1.65,.09,u,z);
  b(lime,.09,.09,2.95,u,0,1.61);
  const posts=[];
  for(let i=0;i<=16;i++){
   const z=-1.43+i*2.86/16;
   posts.push([u,z,1.64],[u+sx*.68,z,.10]);
  }
  for(let i=0;i<=10;i++){
   const t=i/10,q=u+sx*t*.68,h=1.64*(1-t)+.10*t;
   posts.push([q,-1.43,h],[q,1.43,h]);
  }
  polygonLine(posts,0xd0dbd2,.06);

 }
 for(const x of [-7,4]){
  if(cfg.stands){for(let k=0;k<(cfg.style==='alpine'?3:2);k++){b(0xc4ba9e,4.32,.22+k*.19,.45,x,-6.27-k*.52);b(cfg.accent,3.95,.075,.44,x,-6.27-k*.52,.22+k*.19);}}
  else{b(wood,2.3,.092,.47,x,-6.44,.46);for(const u of [-.78,.78])b(gray,.08,.43,.34,x+u,-6.44);}
 }
 // Trois repères non bloquants, visibles seulement quand le challenge est actif.
 const loops=[[-8.5,-4.6],[7.5,-4.6],[7.4,4.5]];
 const flags=loops.map(([u,v],i)=>{const a=mast(u,v,'Fanion '+(i+1));a.visible=false;return a;});
 // Une seule tribune côté opposé à l'arrivée, comme Circuit Léman ; structure différente selon la ville.
 if(cfg.style==='arcades'||cfg.style==='urban'){
  const panel=cfg.style==='arcades'?0x806c5a:0x324753;
  b(panel,10.9,.13,1.8,0,-6.38,2.27);
  for(const x of [-5.2,5.2])b(panel,.10,2.27,.11,x,-6.83);
  b(cfg.accent,10.9,.20,.11,0,-5.56,2.19);
 }else if(cfg.style==='alpine'){
  const banner=mast(0,-6.25,'CLUB DU BOURG');
  banner.position.y+=.45;
 }
 if(cfg.style){
  for(const u of [-10.65,10.65]){
   b(gray,.105,3.48,.104,u,-6.65);
   const l=at(new THREE.Mesh(new THREE.BoxGeometry(.75,.19,.24),new THREE.MeshStandardMaterial({color:0xf1ead6,emissive:0xf5ce82,emissiveIntensity:.18})),u,-6.65,3.45);
   l.rotation.x=-.24; // panneaux réfléchissants, pas de lumières dynamiques supplémentaires
  }
  const side=cfg.style==='arcades'?0x704c41:cfg.style==='alpine'?0x536b57:0x485c66;
  for(const u of [-7,0,7])b(side,.12,.93,.12,u,-7.0);
  b(side,14,.10,.095,0,-7,1);
 }
 const entry=local(-8.5,5.45);
 mast(-8.5,6.16,cfg.court);
 const marker=at(new THREE.Mesh(new THREE.SphereGeometry(.13,14,9),m(0xf2ead4)),0,0,.16);
 const stripes=[];for(let i=0;i<4;i++){const a=Math.PI*i/2;const s=new THREE.Mesh(new THREE.CircleGeometry(.051,6),m(0x233231));s.position.set(.126*Math.cos(a),.015,.126*Math.sin(a));s.rotation.y=Math.PI/2-a;marker.add(s);stripes.push(s);}
 const target=at(new THREE.Mesh(new THREE.RingGeometry(.28,.37,24),new THREE.MeshBasicMaterial({color:0xffcd63,side:THREE.DoubleSide,toneMapped:false})),9.72,0,1.11);
 target.rotation.y=p[2]?0:Math.PI/2;target.visible=false;
 const gate=cfg.style?at(new THREE.Group(),0,0,0):null;
 if(gate){
  const material=new THREE.MeshStandardMaterial({color:0xe6bd68,emissive:0xf18a36,emissiveIntensity:.29});
  for(const z of [-.57,.57]){const stem=new THREE.Mesh(new THREE.BoxGeometry(.09,.85,.09),material);stem.position.set(0,.43,z);gate.add(stem);}
  const top=new THREE.Mesh(new THREE.BoxGeometry(.09,.075,1.16),material);top.position.y=.86;gate.add(top);
  gate.userData.mat=material;gate.visible=false;
 }
 const people=[
  {u:-2.9,v:6.52,hm:makeHuman({skin:1,hair:1,outfit:4,build:1}),type:'adult'},
  {u:-1.35,v:6.24,hm:makeHuman({skin:2,hair:3,outfit:5,build:0}),type:'child'},
  {u:.34,v:6.13,hm:makeHuman({skin:1,hair:5,outfit:9,build:0}),type:'child'}
 ];
 for(const a of people){at(a.hm.g,a.u,a.v,0);a.hm.g.userData.realOnly=true;if(a.type==='child')a.hm.g.scale.multiplyScalar(.67);}
 const small=at(new THREE.Mesh(new THREE.SphereGeometry(.103,10,8),m(0xd9a35c)),-.56,6.15,.14);
 const picnic=b(0xf2ddac,1.28,.035,.76,-2.4,6.46,.07);
 const festive=[];
 for(let i=0;i<7;i++){
  const u=-4.8+i*.72,v=6.79,a=b([0xd99e60,cfg.accent,0xe8dcab][i%3],.48,.22,.025,u,v,2.1-.20*Math.sin(i*Math.PI/6));a.rotation.z=.13*(i%2?1:-1);a.visible=false;festive.push(a);
 }
 const mark={id:'park-'+sc.id,x:entry[0],z:entry[1],t:'⚽',col:'#4a785d',name:cfg.court,big:true};
 sc.map.icons.push(mark);
 return sc.park={id:sc.id,cfg,p,group,entry,H,local,loops,marker,flags,target,people,small,picnic,festive,gate,mode:null,time:0};
}
function move(P,o,u,v,y){const [x,z]=P.local(u,v);o.position.set(x,P.H(u,v)+y,z);}
function finish(P,A,S,addMoney,result,target,title){
 const rr=parkAward(S,keyOf(P.id,P.mode.kind),result,target,A.commitPosition,addMoney);
 P.mode=null;P.flags.forEach(o=>o.visible=false);P.target.visible=false;if(P.gate)P.gate.visible=false;move(P,P.marker,0,0,.16);
 hideParkHUD();A.toast(title+(rr.paid?' · +120 CHF':rr.saved?'':' · record non sauvegardé'));
}
export function tickPark(sc,A,S,dt,animate,addMoney,busy=false){
 const P=sc?.park;if(!P){hideParkHUD();return false;}
 const p=A.pl;const lifted=(S.waterfront?.parks?.[keyOf(P.id,'party')]?.best||0)>=3;
 for(const o of P.festive)o.visible=lifted;
 P.time+=Math.min(.05,dt);const t=P.time,d=parkDistance(p,P.entry);
 P.group.visible=d<160;
 if(d<85){
  for(const [i,a]of P.people.entries()){
   const u=a.u+(a.type==='child'?Math.sin(t*1.85+i)*.55:0);
   move(P,a.hm.g,u,a.v,0);a.hm.g.rotation.y=(P.p[2]?0:Math.PI/2)+Math.sin(t*.64+i)*.28;
   animate(a.hm,a.type==='child'&&(Math.cos(t*1.85+i)>.15)?'walk':'idle',dt);
  }
  move(P,P.small,-.67+Math.sin(t*1.65)*.65,6.22,.12+Math.abs(Math.cos(t*1.65))*.25);
  const h=Number(S.hp);P.picnic.visible=h>0;
 }
 if(busy||p.fly||p.car||A.inside()||d>42||Math.abs(p.y-P.H(0,0))>3.9){
  if(P.mode){P.mode=null;P.flags.forEach(o=>o.visible=false);P.target.visible=false;if(P.gate)P.gate.visible=false;move(P,P.marker,0,0,.16);}
  hideParkHUD();return false;
 }
 if(A.busyUI()){hideParkHUD();return false;}
 const M=P.mode;
 if(M?.kind==='shots'){
  if(M.ball){
    const a=Math.min(1,(M.t-M.ball.at)/.82),f=a*a*(3-2*a);
    move(P,P.marker,-4.8+14.64*f,M.ball.side*f,.15+Math.sin(Math.PI*a)*1.42+.47*f);
    P.marker.rotation.z=-a*7;
    if(a>=1){M.ball=null;M.times+=1;if(M.times>=PENALTIES.length){finish(P,A,S,addMoney,M.hits,3,'Tirs · '+M.hits+'/5');return true;} move(P,P.marker,-4.8,0,.15);}
  }
  M.t+=dt;
  const u=cursorAt(M.t),goal=PENALTIES[M.times];
  move(P,P.target,9.73,goal*1.43,1.17);
  const ballSpot=P.local(-4.8,0),nearBall=parkDistance(p,ballSpot)<2.25;
  showHUD('Tirs de précision · '+M.hits+'/5',M.ball?'Ballon en jeu…':nearBall?'Tir '+(M.times+1)+'/5 · Action dans la zone verte':'Rejoins le ballon · '+Math.round(parkDistance(p,ballSpot))+' m',nearBall||M.ball?{goal,dot:u}:null);
  if(!M.ball && nearBall)A.prompt('<b>E</b> Tirer',()=>{
    A.setYaw?.(P.p[2]?Math.PI:-Math.PI/2);
    const hit=scoreShot(M.t,M.times);if(hit)M.hits++;
    M.ball={at:M.t,side:(hit?goal:u)*1.52};A.toast(hit?'Filet !':'À côté de la cible');
  });
  return true;
 }
 if(M?.kind==='passes'){
  const stage=PASS_SEQUENCE[M.i],from=stage.from,to=stage.to;
  M.t+=dt;if(M.started)M.left=Math.max(0,M.left-dt);
  if(M.flight&&M.t-M.flight.at>=.64){
    const good=M.flight.good;
    if(good)M.hits++;
    M.i++;M.flight=null;
    if(M.i>=PASS_SEQUENCE.length){finish(P,A,S,addMoney,M.hits,2,'Relais · '+M.hits+'/3 passes');return true;}
    move(P,P.marker,...to,.15);
    return true;
  }
  if(M.left<=0&&!M.flight){finish(P,A,S,addMoney,M.hits,2,'Temps écoulé · '+M.hits+'/3 passes');return true;}
  P.gate.visible=true;move(P,P.gate,...to,.05);
  const [ax,az]=P.local(...from),[bx,bz]=P.local(...to),angle=Math.atan2(bz-az,bx-ax);
  P.gate.rotation.y=-angle;
  const ready=scorePass(M.t,M.i),near=parkDistance(p,[ax,az])<1.55;
  P.gate.userData.mat.color.setHex(ready?0x9be187:0xe5b671);
  P.gate.userData.mat.emissive.setHex(ready?0x49ab58:0xb57a26);
  if(M.flight){
    const q=(M.t-M.flight.at)/.64,f=q*q*(3-2*q);const miss=M.flight.good?0:.38*Math.sign(M.flight.dot-stage.aim);
    // Un raté touche le cône et dévie avant que le ballon soit posé au relais suivant.
    move(P,P.marker,from[0]+(to[0]-from[0])*f,from[1]+((to[1]-from[1])+miss)*f,.15+Math.sin(Math.PI*q)*.13);
    P.marker.rotation.x=q*10;P.marker.rotation.z=q*7;
  }else if(near)A.prompt('<b>E</b> '+(ready?'Passe · maintenant !':'Passe'),()=>{
    if(M.flight)return;A.setYaw?.(Math.atan2(ax-bx,az-bz));
    M.started=true;M.flight={at:M.t,dot:passCursor(M.t),good:scorePass(M.t,M.i)};
    A.toast(M.flight.good?'Dans la porte !':'Trop tôt ou trop tard · touche le cône');
  });
  const desc=M.flight?'Ballon en jeu…':near?'Action quand la porte passe au vert':'Rejoins le ballon · '+Math.round(parkDistance(p,[ax,az]))+' m';
  showHUD('Relais de passes · '+(M.i+1)+'/3',desc+' · '+Math.ceil(M.left)+' s',near&&!M.flight?{goal:stage.aim,dot:passCursor(M.t),width:27}:null);
  return true;
 }
 if(M?.kind==='flags'){
  M.t+=dt;
  if(M.t>34){finish(P,A,S,addMoney,M.i,3,'Temps écoulé · '+M.i+'/3 fanions');return true;}
  const pos=P.local(...P.loops[M.i]);P.flags.forEach((o,i)=>{o.visible=i===M.i;});
  showHUD('Tour des fanions · '+M.i+'/3',Math.ceil(34-M.t)+' s · repère '+(M.i+1)+' à '+Math.round(parkDistance(p,pos))+' m');
  if(parkDistance(p,pos)<1.4){M.i++;if(M.i===3){finish(P,A,S,addMoney,3,3,'Les trois fanions sont validés !');return true;}}
  return true;
 }
 if(M?.kind==='party'){
  const p2=P.local(...P.loops[M.i]);P.flags.forEach((o,i)=>{o.visible=i===M.i;});
  showHUD(P.cfg.event,'Installation '+(M.i+1)+'/3 · '+Math.round(parkDistance(p,p2))+' m');
  if(parkDistance(p,p2)<1.8)A.prompt('<b>E</b> '+['Poser le panier','Préparer le matériel','Accrocher les fanions'][M.i],()=>{
    M.i++;if(M.i===3){finish(P,A,S,addMoney,3,3,P.cfg.event+' · tout est prêt !');}
  });
  return true;
 }
 hideParkHUD();
 if(d<2.2){
  const party={txt:'Préparer · '+P.cfg.event,fn:()=>{P.mode={kind:'party',i:0};A.toast('Prépare les trois postes. Pas de chrono.');}};
  const close={txt:'Continuer la promenade',fn:()=>{}};
  const relay={txt:'Relais de passes · 24 s',fn:()=>{const first=PASS_SEQUENCE[0];P.mode={kind:'passes',i:0,t:0,hits:0,left:24,started:false,flight:null};move(P,P.marker,...first.from,.15);A.toast('Rejoins le ballon. Le chrono démarre à la première passe.');}};
  A.prompt('<b>E</b> Activités · '+P.cfg.court,()=>A.say([{who:P.cfg.name,txt:'Cinq tirs de précision, trois fanions à pied, ou un coup de main pour la fête du parc.'+(P.gate?' Ici, on s’entraîne aussi aux passes.':''),choices:[
   {txt:'Tirs de précision',fn:()=>{P.mode={kind:'shots',hits:0,times:0,t:0,ball:null};P.target.visible=true;move(P,P.marker,-4.8,0,.16);A.setYaw?.(P.p[2]?Math.PI:-Math.PI/2);}},
   {txt:'Tour des fanions · 34 s',fn:()=>{P.mode={kind:'flags',i:0,t:0};}},
   P.gate?{txt:'Relais de passes et fête du parc',fn:()=>A.say([{who:P.cfg.name,txt:'Trois passes en relais. Suis le ballon, puis passe au vert. Ou viens préparer la fête sans chrono.',choices:[relay,party,close]}])}:party,
   close
  ]}]));
  return true;
 }
 return false;
}

// Des jardins autonomes attenants aux terrains : aucune modification du football ou de ses sauvegardes.
export const FORMAL_PARK_V40={
  ouchy:{name:'Carré des Voiles',color:'#79624d',seeds:[[109,-76],[111,-83],[140,-83],[128,-87],[145,-88],[101,-79],[110,-69]]},
  cff:{name:'Carré des Tilleuls',color:'#6f7056',seeds:[[22,417],[23,411],[17,426],[16,400],[-4,416],[-5,407],[-151,449],[-147,455],[-137,453]]},
  montreux:{name:'Carré des Arcades',color:'#7b6656',seeds:[[-46,246],[-46,204],[-42,203],[-44,251],[-46,259],[-51,206],[-54,239],[-37,212]]}
};
const formalBB=p=>[Math.min(...p.map(q=>q[0])),Math.max(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[1]))];
const rectHit=(x,z,b)=>x>=b[0]&&x<=b[1]&&z>=b[2]&&z<=b[3];
const segDist=(x,z,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1)));return Math.hypot(x-a[0]-u*t,z-a[1]-v*t);};
export function planFormalParkV40(sc){
  const cfg=FORMAL_PARK_V40[sc?.id];if(!cfg||!sc.floor||!sc.hAt)return null;
  const resources=[
    ...(sc.streetBays||[]).map(o=>[...o.center,3.3]),
    ...(sc.terraces?.reserve||[]),...(sc.extraFurnitureReserve||[]).filter(a=>!(sc.park?.p&&a[0]===sc.park.p[0]&&a[1]===sc.park.p[1])),
    ...(sc.pocketReserve||[]).map(o=>[o.x,o.z,o.r]),...(sc.montreuxQuais39?.reserve||[]),
    ...(sc.signals?.plan||[]).map(o=>[o.x,o.z,3.5]),...(sc.map?.icons||[]).filter(o=>o.id!==('park-'+sc.id)).map(o=>[o.x,o.z,2.55])
  ];
  const roads=(sc.roadsD||sc.pocketRoads||[]).flatMap(r=>(r.p||[]).slice(1).map((b,i)=>[r.p[i],b,Math.max(.75,(+r.w||3)*.5)+.32]));
  const solids=(sc.solids||[]).map(t=>t.poly?{...t,bb:t.bb||formalBB(t.poly)}:t);
  const park=sc.park,p0=park?.p,k=park?.cfg?.size??1;
  const noPitch=(x,z)=>{
    if(!p0)return true;
    const a=x-p0[0],b=z-p0[1];
    return p0[2]?Math.abs(a)>=7*k+1.25||Math.abs(b)>=12*k+1.25:Math.abs(a)>=12*k+1.25||Math.abs(b)>=7*k+1.25;
  };
  const free=(x,z,near)=>{
    if(!noPitch(x,z)||!((sc.hAt(x,z)??0)>.33)||!Number.isFinite(sc.floor(x,z)))return false;
    if(sc.id==='ouchy'&&(Math.abs(x)>157||z>=-60&&z<=-40||z>-14))return false;
    if(resources.some(([a,b,r])=>Math.hypot(a-x,b-z)<(r||0)+.27))return false;
    if(near.some(([a,b,w])=>segDist(x,z,a,b)<w))return false;
    return !solids.some(b=>b.poly?rectHit(x,z,b.bb)&&inside(b.poly,x,z):b.r?Math.hypot(x-b.x,z-b.z)<b.r+.26:Math.abs(x-b.x)<b.hw+.26&&Math.abs(z-b.z)<b.hd+.26);
  };
  for(const [a,b] of cfg.seeds)for(const [dx,dz] of [[0,0],[-2,0],[2,0],[0,-2],[0,2],[-3,-3],[3,3],[-4,0],[4,0]]){
    const x=a+dx,z=b+dz;
    for(const half of [5.25,4.65]){
      const near=roads.filter(([p,q])=>p&&q&&rectHit(x,z,[Math.min(p[0],q[0])-half-7,Math.max(p[0],q[0])+half+7,Math.min(p[1],q[1])-half-7,Math.max(p[1],q[1])+half+7]));
      const n=14,heights=[];let ok=true;
      for(let i=0;i<=n&&ok;i++)for(let j=0;j<=n;j++){
        const X=x+(2*i/n-1)*half,Z=z+(2*j/n-1)*half;
        if(!free(X,Z,near)){ok=false;break;}
        heights.push(sc.floor(X,Z));
      }
      if(!ok||Math.max(...heights)-Math.min(...heights)>.59)continue;
      const entries=[[x-half,z],[x+half,z],[x,z-half],[x,z+half]];
      const accesses=entries.filter(([X,Z])=>{
        const u=(X-x)/half,v=(Z-z)/half;
        return [0,.6,1.2,1.9].every(t=>free(X+t*u,Z+t*v,near));
      });
      if(!accesses.length)continue;
      const origin=sc.landmarks?.marche||sc.landmarks?.place_gare||[sc.spawn?.x,sc.spawn?.z];
      const entry=accesses.find(p=>!sc.map?.graph?.route||!origin.every(Number.isFinite)||sc.map.graph.route(...origin,...p));
      if(!entry)continue;
      return {x,z,half,entries,entry,accesses,name:cfg.name,color:cfg.color,grade:Math.max(...heights)-Math.min(...heights)};
    }
  }
  return null;
}
export function installFormalParkV40(T,sc,{label}={}){
  if(!sc?.g||!FORMAL_PARK_V40[sc.id])return null;
  if(sc.formalParkV40!==undefined)return sc.formalParkV40;
  const p=planFormalParkV40(sc);if(!p)return sc.formalParkV40=null;
  const g=new T.Group();g.name='Jardin en croix · '+p.name;sc.g.add(g);
  const ground=(u,v)=>sc.floor(p.x+u,p.z+v);
  const y=ground(0,0),C=new T.Color();
  const top=[],cols=[];
  const half=p.half,N=Math.ceil(half*2/.33),step=half*2/N,lanes=.88;
  const floorColor=(u,v)=>{
    const r=Math.hypot(u,v),edge=Math.min(Math.abs(u),Math.abs(v));
    if(edge<lanes||r<1.98)return edge>lanes-.105&&r>1.96?0xc19471:0xa9624b;
    if(edge<lanes+.13||r<2.09)return 0xbda580;
    const corner=Math.min(half-Math.abs(u),half-Math.abs(v));
    if(corner<.14)return 0xbbad89;
    return corner<.64||edge<lanes+.59||r<2.50?0x786c50:0x6b8754;
  };
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    const u=-half+i*step,v=-half+j*step,X=u+step,Z=v+step;
    const c=floorColor(u+step*.5,v+step*.5);
    const variation=(((i*379+j*197)%17)-8)*(c===0xa9624b?.005:.003);
    C.setHex(c).offsetHSL(0,0,variation);
    const push=(a,b)=>{top.push(p.x+a,ground(a,b)+.060,p.z+b);cols.push(C.r,C.g,C.b);};
    push(u,v);push(u,Z);push(X,v);push(X,v);push(u,Z);push(X,Z);
  }
  const grass=new T.BufferGeometry();grass.setAttribute('position',new T.Float32BufferAttribute(top,3));grass.setAttribute('color',new T.Float32BufferAttribute(cols,3));grass.computeVertexNormals();
  const terrain=new T.Mesh(grass,new T.MeshStandardMaterial({vertexColors:true,roughness:.96}));terrain.name='Allées terre cuite · quatre parterres';terrain.receiveShadow=true;g.add(terrain);

  const rows=[],I=new T.Object3D();
  const draw=(x,z,w,h,d,c,dy=0,angle=0)=>rows.push([x,ground(x,z)+dy+h/2-y,z,w,h,d,c,angle]);
  const shrubs=[],blooms=[];
  const shade=[0x486f42,0x607d49,0x718754,0x456244,0x51824d];
  const petals=[0xe1be74,0xcd9561,0xab707b,0xefe0b6,0x986f91];
  let ii=0;
  for(const ax of [-1,1])for(const az of [-1,1]){
    for(let n=0;n<8;n++){
      const s=1.50+n*(half-1.98)/7;
      for(const [u,v] of [[ax*s,az*(half-.40)],[ax*(half-.40),az*s],[ax*s,az*1.23],[ax*1.23,az*s]]){
        if(Math.hypot(u,v)<2.5||Math.max(Math.abs(u),Math.abs(v))>half-.19)continue;
        const w=.29+(ii%4)*.026,base=ground(u,v)-y;
        shrubs.push([u,base+.12,v,w,.26,w,shade[ii%5],ii*.91]);
        blooms.push([u+.064*Math.sin(ii),base+.32,v+.067*Math.cos(ii),.118+(ii%3)*.018,.095,.125,petals[ii++%5],ii*.71]);
      }
    }
    for(const u of [1.7,3.0].filter(v=>v<half-1.2))draw(ax*u,az*(half-.84),.72,.037,.15,0xbba989,.072);
  }
  const stone=0xa8a18c,wall=0xb9ad97,blue=0x659eaa;
  const bowl=[];
  const cyl=(r1,r2,h,n,c,k)=>{const o=new T.CylinderGeometry(r1,r2,h,n).translate(0,k,0);bowl.push([o,c]);};
  cyl(.87,.93,.25,22,stone,.165);cyl(.91,.90,.12,22,wall,.295);
  const ring=new T.TorusGeometry(.82,.065,8,32).rotateX(Math.PI/2).translate(0,.386,0);bowl.push([ring,0xd0c4ae]);
  cyl(.765,.769,.011,24,blue,.345);cyl(.10,.17,.22,12,stone,.455);
  const tread=(g0)=>{
    const n=bowl.reduce((s,[t])=>s+(t.index?.count??t.attributes.position.count),0),pos=new Float32Array(n*3),norm=new Float32Array(n*3),col=new Float32Array(n*3);let p0=0;
    for(const [geo,c] of bowl){
      const ix=geo.index?.array,v=geo.attributes.position.array,w=geo.attributes.normal.array;
      C.setHex(c);
      for(let i=0,nn=ix?.length??geo.attributes.position.count;i<nn;i++,p0+=3){const t=3*(ix?ix[i]:i);pos.set(v.subarray(t,t+3),p0);norm.set(w.subarray(t,t+3),p0);col[p0]=C.r;col[p0+1]=C.g;col[p0+2]=C.b;}
      geo.dispose();
    }
    const f=new T.BufferGeometry();f.setAttribute('position',new T.BufferAttribute(pos,3));f.setAttribute('normal',new T.BufferAttribute(norm,3));f.setAttribute('color',new T.BufferAttribute(col,3));
    const mesh=new T.Mesh(f,new T.MeshStandardMaterial({vertexColors:true,roughness:.74}));mesh.receiveShadow=true;mesh.name='Bassin de pierre';g0.add(mesh);
  };
  const deco=new T.Group();deco.position.set(p.x,y,p.z);g.add(deco);
  const batch=(data,geo,name)=>{
    if(!data.length)return;
    const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:0xffffff,roughness:.86}),data.length);
    for(let i=0;i<data.length;i++){
      const [x,y,z,w,h,d,c,a]=data[i];I.position.set(x,y,z);I.rotation.set(0,a,0);I.scale.set(w,h,d);I.updateMatrix();mesh.setMatrixAt(i,I.matrix);mesh.setColorAt(i,C.setHex(c));
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();
    mesh.name=name;deco.add(mesh);
  };
  batch(rows,new T.BoxGeometry(1,1,1),'Bordures minérales');
  batch(shrubs,new T.IcosahedronGeometry(.6,0),'Feuillages bas');batch(blooms,new T.IcosahedronGeometry(.59,0),'Fleurs mêlées');
  tread(deco);
  const flows=[],wave=(r,h,n=26)=>{
    for(let i=0;i<n;i++)for(const a of [i/n*2*Math.PI,(i+1)/n*2*Math.PI])flows.push(r*Math.cos(a),h,r*Math.sin(a));
  };
  for(const [r,h] of [[.26,.351],[.38,.353],[.58,.351],[.69,.349]])wave(r,h);
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5;
    const kp=t=>[Math.cos(a)*(.043+.55*t),.562+.52*Math.sin(Math.PI*t)-.208*t,Math.sin(a)*(.043+.55*t)];
    for(let j=0;j<18;j++)flows.push(...kp(j/18),...kp((j+1)/18));
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(flows,3));
  const jets=new T.LineSegments(geom,new T.LineBasicMaterial({color:0xc2e0dd,transparent:true,opacity:.84,depthWrite:false}));jets.name='Fontaine · filets et rides';deco.add(jets);
  // Seulement la cuve : les quatre accès et la promenade restent traversables.
  sc.solids?.push({x:p.x,z:p.z,r:.91,y0:y-.08,top:y+.53});
  if(label){const [x,z]=p.entry,s=label(p.name,'#f8e9cf',p.color,3.8);s.position.set(x,sc.floor(x,z)+1.34,z);g.add(s);}
  const [x,z]=p.entry;sc.map?.icons?.push({id:'formal-park-'+sc.id,x,z,t:'🌷',name:p.name,col:p.color,big:true});
  return sc.formalParkV40={...p,group:g};
}
