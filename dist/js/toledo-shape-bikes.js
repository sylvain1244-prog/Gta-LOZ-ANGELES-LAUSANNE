const specs=[
 ['panigale','Ducati Panigale V4','sport',0xe22227,1.47,.305,.315,'double-led','Carénage rouge intégral, ailes noires et poupe haute.'],
 ['superveloce','MV Agusta Superveloce 800','velo',0xb51d27,1.38,.302,.31,'round','Bulle rétro, phare circulaire et triple échappement latéral.'],
 ['vitpilen','Husqvarna Vitpilen 701','cafe',0xd3d0bf,1.43,.303,.318,'round','Réservoir monobloc clair, selle courte, panneaux anguleux.'],
 ['r-nine-t','BMW R nineT','boxer',0x202329,1.49,.31,.325,'round','Moteur à deux cylindres opposés et deux silencieux superposés.'],
 ['bobber','Triumph Bonneville Bobber','bobber',0x55222a,1.50,.328,.326,'round','Selle monoplace basse, gros pneus et garde-boue arrière proche de la roue.'],
 ['method-143','ARCH Method 143','cruiser',0x373b43,1.66,.316,.347,'projector','Cruiser long, réservoir sculpté et gros pneu arrière.'],
 ['amb-001','Aston Martin AMB 001','amb',0x267c6a,1.47,.301,.325,'slot','Carénage fluide, arête de réservoir et selle de piste.'],
 ['xsr900gp','Yamaha XSR900 GP','gp',0xe9e5d8,1.49,.30,.323,'slot','Demi-carénage et livrée blanc-rouge inspirés du Grand Prix.'],
 ['z900rs','Kawasaki Z900RS','classic',0x9a4c22,1.47,.309,.321,'round','Réservoir en goutte et phare rond, moteur quatre cylindres apparent.'],
 ['cb1000r','Honda CB1000R Black Edition','naked',0x292a2e,1.46,.306,.326,'round','Optique ronde, moteur noir et arrière court.'],
 ['ftr1200','Indian FTR 1200','flat',0x3f4548,1.52,.317,.332,'round','Cadre apparent rouge et double échappement haut.'],
 ['v100','Moto Guzzi V100 Mandello','touring',0x234f4e,1.48,.31,.326,'double-led','Sport-GT avec bulle plus haute, petits déflecteurs et bicylindre transversal.'],
 ['continental-gt','Royal Enfield Continental GT 650','retro',0x7c1d24,1.40,.315,.322,'round','Réservoir long, selle à dosseret et deux silencieux chromés.'],
 ['tesi-h2','Bimota Tesi H2','tesi',0xdce0da,1.45,.307,.328,'double-led','Bras avant apparent plutôt qu’une fourche classique, carénage blanc-rouge.'],
 ['p51','Confederate P51 Combat Fighter','p51',0x79808b,1.69,.320,.352,'projector','Architecture longue en métal apparent et gros V-twin.'],
 ['kalk-ink','CAKE Kalk INK','dirt',0x292f34,1.31,.334,.334,'slot','Moto électrique haute et fine, gros débattement et pneus tout-terrain.'],
 ['vespa','Vespa Elettrica','scooter',0xbfc3c8,1.34,.222,.223,'round','Coque arrondie, tablier et liserés bleu électrique.'],
 ['verge','Verge TS Ultra','verge',0x2a3a49,1.56,.319,.353,'double-led','Roue arrière annulaire ouverte, sans moyeu central.'],
 ['damon','Damon HyperSport','damon',0xe6b321,1.46,.309,.329,'slot','Électrique carénée, batterie intégrée et optique horizontale.'],
 ['tarform','Tarform Luna','luna',0x71818a,1.42,.311,.329,'round','Café racer électrique à panneaux métalliques et selle fine.'],
 ['dab1alpha','DAB Motors 1α','dab',0x7c75a5,1.39,.311,.318,'slot','Corps électrique rectiligne, arrière dépouillé et roue étroite.'],
 ['motocompacto','Honda Motocompacto','case',0xe1e3e6,.71,.104,.108,'slot','Mini-scooter à carrosserie de valise, guidon vertical.'],
 ['super73rx','SUPER73-RX','fat',0x343d40,1.12,.258,.263,'round','Vélo électrique long à pneus larges et selle plate.'],
 ['atelier-chopper','Chopper de l’atelier · cuivre','chopper',0xa85c34,1.76,.350,.322,'round','Interprétation de l’atelier : fourche longue, réservoir cuivre et V-twin apparent.'],
 ['atelier-bobber','Custom de l’atelier · noir','custom',0x252429,1.62,.344,.33,'round','Interprétation de l’atelier : selle basse, bobber noir et garde-boue court.'],
];
export const bikes=specs.map(([id,name,type,color,wb,rf,rr,head,description])=>({id,name,type,color,wb,rf,rr,description}));
export function buildBike(T,id){
 const rec=specs.find(x=>x[0]===id);if(!rec)return null;
 const [,name,t,c,wb,rf,rr,head]=rec;
 const g=new T.Group();g.name=name;const wheels=[];
 const paint=new T.MeshPhysicalMaterial({color:c,roughness:.30,metalness:.32,clearcoat:.74,clearcoatRoughness:.16});
 const m=(color,metalness=.22,roughness=.50)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const rubber=m(0x16181b,0,.92), tread=m(0x202226,.02,.87), metal=m(0x9aa2ad,.80,.30),chrome=m(0xc5c8c9,.89,.23),blk=m(0x20242a,.35,.54), anth=m(0x40464c,.73,.47), seat=m(0x272229,.04,.85), tint=m(0x182a38,.40,.20);
 const led=new T.MeshStandardMaterial({color:0xe1f4ff,emissive:0x9ed9ff,emissiveIntensity:1.1,roughness:.28});
 const redLed=new T.MeshStandardMaterial({color:0x83151d,emissive:0xfb112b,emissiveIntensity:.75,roughness:.34});
 const retro=['velo','classic','retro','gp','bobber','custom','chopper','boxer'].includes(t);
 const e=['verge','dirt','scooter','damon','luna','dab','case','fat'].includes(t);
 const race=['sport','velo','amb','tesi','damon'].includes(t);
 const low=['bobber','cruiser','p51','chopper','custom'].includes(t);
 const accent=m(t==='gp'||t==='tesi'||t==='flat'?0xd52631:t==='panigale'?0x16171a:t==='scooter'?0x4baedb:t==='amb'?0xfb7b36:t==='dab'?0xd49ed8:0x68757a,.32,.5);
 let fz=wb*.50,rz=-fz;
 function put(geo,mat,x=0,y=0,z=0,tag=''){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.name=tag;o.castShadow=true;g.add(o);return o;}
 function box(x,y,z,w,h,l,mat,tag){return put(new T.BoxGeometry(w,h,l),mat,x,y,z,tag);}
 function ell(x,y,z,rx,ry,rz,mat,tag){const o=put(new T.SphereGeometry(1,24,12),mat,x,y,z,tag);o.scale.set(rx,ry,rz);return o;}
 function tube(a,b,r,mat,tag,r2=r,n=12){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A);const o=put(new T.CylinderGeometry(r2,r,d.length(),n),mat,...A.clone().addScaledVector(d,.5).toArray(),tag);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
 function ring(rad,th,x,y,z,mat,tag){return put(new T.TorusGeometry(rad,th,9,48).rotateY(Math.PI/2),mat,x,y,z,tag);}
 function loft(rows,mat,tag,n=28){
  const pos=[],idx=[];for(const [z,y,w,h,ex=1] of rows)for(let j=0;j<n;j++){
   const a=2*Math.PI*j/n; const p=u=>Math.sign(u)*Math.pow(Math.abs(u),ex);
   pos.push(w*p(Math.cos(a)),y+h*p(Math.sin(a)),z);
  }
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
   const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;idx.push(a,b,c,b,d,c);
  }
  for(let j=1;j<n-1;j++){idx.push(0,j+1,j);const a=(rows.length-1)*n;idx.push(a,a+j,a+j+1);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();return put(geo,mat,0,0,0,tag);
 }
 function wheel(z,r,w,hubless=false){
  const first=g.children.length;
  const pts=[[-.49,.70],[-.5,.84],[-.455,.933],[-.38,.972],[-.23,.993],[-.09,1],[.09,1],[.23,.993],[.38,.972],[.455,.933],[.5,.84],[.49,.70]];
  put(new T.LatheGeometry(pts.map(([a,b])=>new T.Vector2(r*b,w*a)),56).rotateZ(Math.PI/2),rubber,0,r,z,'Pneu');
  for(const s of [-1,1]){
   ring(r*.725,.015,s*w*.40,r,z,hubless?accent:metal,'Jante');
   ring(r*.86,.002,s*w*.43,r,z,tread,'Cercle sur flanc');
  }
  if(!hubless){
   const n=retro||t==='dirt'?20:8;
   for(let j=0;j<n;j++){
    const a=j*Math.PI*2/n,b=a+(retro?.18:.085);
    tube([w*.09,r+Math.cos(a)*r*.24,z+Math.sin(a)*r*.24],[0,r+Math.cos(b)*r*.71,z+Math.sin(b)*r*.71],retro?.004:.010,retro?chrome:anth,'Rayon');
   }
   tube([-w*.43,r,z],[w*.43,r,z],r*.18,anth,'Moyeu');
   const x=w*.49;
   ring(r*.52,.011,x,r,z,metal,'Disque frein');
   for(let j=0;j<9;j++){const a=j*Math.PI*2/9;
    tube([x,r,z],[x,r+Math.sin(a)*r*.49,z+Math.cos(a)*r*.49],.004,metal,'Support disque',.004,6);
   }
   box(x+.013,r+r*.43,z-.047,.038,.068,.070,race?accent:blk,'Étrier');
  }else{
   ring(r*.65,.025,0,r,z,blk,'Moteur annulaire, centre ouvert');
   ring(r*.615,.009,w*.38,r,z,metal,'Bague intérieure');
  }
  if(t==='dirt'||t==='fat')for(let j=0;j<28;j++){
   const a=j*2*Math.PI/28;for(const s of [-1,1]){
    const o=box(s*w*.28,r+(r-.002)*Math.cos(a),z+(r-.002)*Math.sin(a),w*.33,.016,.024,tread,'Crampon');o.rotation.x=a;
   }
  }
  const pieces=g.children.slice(first), pivot=new T.Group();
  pivot.position.set(0,r,z);g.add(pivot);
  for(const part of pieces){pivot.add(part);part.position.y-=r;part.position.z-=z;}
  wheels.push(pivot);

 }
 if(t==='case'){
  wheel(fz,.104,.045);wheel(rz,.108,.048);
  loft([[-.49,.31,.065,.16,.32],[-.45,.31,.104,.21,.31],[.35,.31,.106,.21,.31],[.46,.31,.084,.17,.34]],paint,'Corps pliant');
  tube([0,.42,.35],[0,.93,.38],.017,anth,'Potence');
  tube([-.22,.93,.39],[.22,.93,.39],.015,blk,'Guidon');
  tube([0,.45,-.22],[0,.66,-.22],.014,anth,'Tige de selle');
  ell(0,.659,-.22,.107,.035,.145,seat,'Selle');
  box(0,.43,.459,.113,.034,.015,led,'Feu avant');
  box(0,.39,-.493,.124,.028,.014,redLed,'Feu arrière');
  g.userData.toledo={paint,headM:led,tailM:redLed,wheels};return g;
 }
 const frontW=t==='scooter'?.107:t==='fat'?.127:t==='dirt'?.092:low?.119:.113;
 const rearW=t==='scooter'?.117:t==='fat'?.13:t==='dirt'?.111:low||t==='verge'?.199:race?.172:.149;
 wheel(fz,rf,frontW);wheel(rz,rr,rearW,t==='verge');
 const hs=t==='dirt'?1.02:t==='scooter'?1.02:low?.96:t==='fat'?.91:race?.92:1.0;
 const htZ=fz-(t==='chopper'?.37:low?.31:t==='scooter'?.12:.24);
 const seatY=low?.71:t==='dirt'?.94:t==='fat'?.77:t==='scooter'?.80:race?.84:.81;
 const motorZ=low?.04:.10;
 const top=[0,hs-.122,htZ], rear=[0,seatY-.06,-.36], bottom=[0,.37,motorZ], forkY=hs-.25;
 for(const s of [-1,1]){
  if(t==='tesi'){
   tube([s*.115,.39,.25],[s*.132,rf,fz],.035,anth,'Bras oscillant avant');
   tube([s*.084,.56,.33],[s*.133,rf+.028,fz-.06],.018,metal,'Biellette avant');
  }else{
   tube([s*.108,rf,fz],[s*.097,forkY,htZ+.085],.022,metal,'Fourreau de fourche',.027);
   tube([s*.097,forkY,htZ+.085],[s*.094,hs,htZ],.018,retro||t==='dirt'?chrome:anth,'Plongeur de fourche');
  }
  const backAttach=t==='verge'?[s*.082,rr-.19,rz+.25]:[s*.087,rr,rz];
  tube(backAttach,[s*.095,.44,-.06],.027,anth,'Bras arrière');
  if(!e||t==='dirt'){
   tube([s*.086,.43,htZ-.08],[s*.098,.75,-.255],.024,t==='flat'?accent:blk,'Cadre tubulaire');
   tube([s*.098,.75,-.255],[s*.09,.40,-.06],.021,blk,'Berceau');
   tube([s*.075,seatY-.106,-.43],[s*.089,.43,htZ-.2],.015,anth,'Renfort');
  }
  const bend=[s*.193,hs+.045,htZ-.06];
  tube([s*.074,hs-.01,htZ],bend,.014,metal,'Guidon');
  const gripX=low?.32:race?.21:.283;
  tube(bend,[s*gripX,hs+(low?.112:.028),htZ-.135],.02,rubber,'Poignée');
  if(t!=='dirt'&&!race&&t!=='fat'&&t!=='p51'){
   tube([s*gripX*.68,hs+.035,htZ-.055],[s*.329,hs+.19,htZ-.08],.007,blk,'Tige de rétro',.009,8);
   const mir=ell(s*.33,hs+.19,htZ-.08,.062,.031,.033,paint,'Rétroviseur');mir.rotation.y=s*.21;
  }
 }
 if(t==='scooter'){
  loft([[-.95,.58,.041,.056],[-.86,.62,.18,.15],[-.62,.61,.244,.19],[-.31,.60,.222,.16],[-.08,.455,.156,.08],[.31,.429,.142,.076],[.59,.50,.141,.15]],paint,'Coque monocoque');
  loft([[.36,.69,.125,.34,.65],[.46,.71,.221,.37,.64],[.53,.705,.181,.33,.70],[.58,.60,.088,.18]],paint,'Tablier et tunnel');
  const white=ell(0,rf+.032,fz+.025,.14,.069,.245,paint,'Garde-boue');white.rotation.x=-.07;
  loft([[-.75,.766,.13,.05],[-.63,.79,.18,.046],[-.24,.789,.15,.045],[-.07,.755,.08,.032]],seat,'Selle scooter');
  box(0,.60,-.949,.145,.067,.022,redLed,'Feu arrière');
  tube([-.1,hs+.012,htZ+.16],[.1,hs+.012,htZ+.16],.082,paint,'Boîtier guidon');
  const h=put(new T.CylinderGeometry(.074,.074,.026,28).rotateX(Math.PI/2),led,0,hs+.027,htZ+.24,'Phare');
  for(const s of [-1,1])tube([s*.19,.61,-.7],[s*.19,.54,-.17],.006,accent,'Liseré bleu');
  g.userData.toledo={paint,headM:led,tailM:redLed,wheels};return g;
 }
 if(t==='fat'){
  for(const s of [-1,1]){
   tube([s*.064,.335,.15],[s*.057,.61,-.47],.021,paint,'Cadre vélo');
   tube([s*.057,.61,-.47],[s*.06,.60,.34],.022,paint,'Tube horizontal');
   tube([s*.05,.60,.34],[s*.061,.335,.15],.020,paint,'Cadre triangulé');
  }
  box(0,.50,.003,.113,.16,.45,blk,'Batterie');
  ell(0,.75,-.33,.103,.050,.397,seat,'Selle longue');
  for(const s of [-1,1]){tube([0,.34,.138],[s*.14,.34,.138],.009,metal,'Pédalier');box(s*.141,.34,.138,.09,.024,.075,blk,'Pédale');}
 }else if(e){
  const wide=t==='verge'?.237:t==='dirt'||t==='dab'?.112:.177;
  loft([[-.56,.565,.062,.115,.79],[-.29,.565,wide*.9,.185,.71],[.09,.605,wide,.24,.64],[.36,.67,wide*.86,.227,.67],[.59,.71,.076,.116,.8]],paint,'Enveloppe batterie');
  loft([[-.43,.488,wide*.68,.109,.54],[-.12,.455,wide*.94,.157,.58],[.21,.487,wide*.94,.173,.58],[.46,.557,wide*.73,.137,.55]],blk,'Batterie et moteur');
  if(t==='luna')for(const s of [-1,1])ell(s*wide*.90,.574,-.005,.028,.157,.271,metal,'Flanc aluminium');
 }else{
  const wide=t==='p51'?.143:low?.216:race?.176:.192;
  if(t==='p51'){
   for(const s of [-1,1]){tube([s*.10,.94,.20],[s*.15,.68,-.55],.035,chrome,'Longeron usiné');tube([s*.11,.9,.2],[s*.111,.48,.31],.03,metal,'Renfort usiné');}
  }else{
   const h=low?.145:t==='cafe'?.115:.157;
   loft([[-.54,seatY-.04,.065,.048],[-.36,seatY+.015,wide*.67,.094],[-.07,seatY+.058,wide,h],[.24,seatY+.048,wide*.97,h*.90],[.46,seatY-.015,wide*.66,.070],[.54,seatY-.024,.054,.026]],paint,'Réservoir galbé');
  }
  if(t==='boxer'||t==='touring'){
   for(const s of [-1,1]){const high=t==='touring'?.55:.45;for(let i=0;i<6;i++){
    const x=s*(.108+i*.028);box(x,high+i*(t==='touring'?.010:0),.10,.018,.178,.177,metal,'Ailettes moteur transversal');
   }ell(s*.28,high+(t==='touring'?.06:0),.10,.050,.085,.087,blk,'Cache culbuteurs');}
  }else if(low||t==='flat'){
   for(const [dy,z] of [[.27,.24],[.29,.01]]){const fin=t==='p51'?chrome:metal;for(let l=0;l<6;l++)tube([-.12,.42+l*.031,motorZ+(z-motorZ)*l/6],[.12,.42+l*.031,motorZ+(z-motorZ)*l/6],.075,fin,'Cylindre à ailettes',.075,12);}
  }else{
   box(0,.52,.17,.27,.24,.27,anth,'Bloc moteur');for(let l=0;l<5;l++)box(0,.57+l*.024,.18,.295,.009,.275,metal,'Ailette moteur');
  }
  ell(0,.411,.015,.171,.114,.221,blk,'Carter bas');
  for(const s of [-1,1]){
   const rBack=(t==='flat'?.60:low?.36:.34)+(t==='amb'?.1:0),x=s*(low?.155:.136);
   tube([x,.48,.33],[x,.298,.08],.016,metal,'Collecteur');
   tube([x,.298,.08],[x,rBack,-.53],.021,retro?chrome:anth,'Échappement');
   if(t!=='velo')tube([x,rBack,-.47],[x,rBack+.033,-.88],.042,retro||low?chrome:blk,'Silencieux',.047);
  }
  if(t==='velo')for(let j=0;j<3;j++){const x=.15,y=.421+j*.073;tube([x,y,-.51],[x,y+.039,-.88],.031,chrome,'Triple silencieux',.039);}
 }
 if(race||t==='gp'||t==='touring'){
  const a=t==='amb'?.24:t==='tesi'?.241:.218;
  const y=t==='touring'?.83:.769;
  loft([[-.48,.568,.059,.066],[-.235,.571,a*.74,.157],[-.01,.603,a*.99,.231],[.29,.677,a,.232],[.53,.744,a*.92,.159],[.77,y,a*.74,.126],[.94,y-.02,.102,.078]],paint,'Carénage profilé');
  for(const s of [-1,1]){
   const d=ell(s*a*.95,.602,.20,.019,.104,.238,blk,'Entrée d’air latérale'); d.rotation.x=-.25;
   if(t==='sport'||t==='amb'||t==='tesi') {const p=box(s*.241,.757,.63,.204,.022,.114,blk,'Ailette aérodynamique');p.rotation.y=s*.155;p.rotation.z=s*.13;}
   if(t==='gp'||t==='tesi')tube([s*.155,.78,.76],[s*.208,.72,.09],.016,accent,'Filet de livrée');
  }
  loft([[.13,hs+.097,.015,.031],[.25,hs+.076,.100,.053],[.52,hs+.046,.138,.055],[.66,hs-.011,.149,.027]],tint,'Bulle fumée');
 }
 if(t!=='fat'){
  loft([[-1.02,seatY-.056,.026,.023],[-.85,seatY-.049,.099,.061],[-.59,seatY-.056,.126,.068],[-.35,seatY-.055,.119,.05],[-.18,seatY-.048,.068,.025]],low?blk:paint,'Coque arrière');
  loft([[-.83,seatY,.08,.028],[-.68,seatY+.015,.115,.029],[-.49,seatY+.006,.10,.030],[-.28,seatY-.008,.083,.026]],seat,'Selle');
 }
 const gy=t==='dirt'?rf+.238:rf+.031;
 if(!race)ell(0,gy,fz+.039,frontW*.72,.047,t==='dirt'?.262:.208,paint,'Garde-boue avant');
 const ly=t==='fat'?.74:race?.81:t==='dirt'?hs-.07:hs-.047;
 const lz=race?.895:t==='gp'?.88:htZ+.151;
 if(head==='round'||head==='projector'){
  const rad=head==='round'?.086:.067;
  put(new T.CylinderGeometry(rad,rad,.071,32).rotateX(Math.PI/2),retro?chrome:blk,0,ly,lz,'Boîtier phare');
  put(new T.CylinderGeometry(rad*.858,rad*.858,.023,32).rotateX(Math.PI/2),led,0,ly,lz+.04,'Optique avant');
  if(t==='vitpilen'||t==='naked')box(0,ly,lz+.054,.13,.013,.009,blk,'Séparation de l’optique');
 }else if(head==='double-led'){
  for(const s of [-1,1]){const lamp=box(s*.088,ly,lz,.119,.023,.044,led,'Signature LED avant');lamp.rotation.z=s*.21;}
 }else box(0,ly,lz,.147,.029,.037,led,'Barre LED avant');
 const backZ=t==='fat'?-.777:-1.015;
 box(0,seatY-.065,backZ,.118,.022,.019,redLed,'Feu arrière');
 if(!race&&!e){
  box(0,seatY-.232,backZ+.017,.126,.075,.018,blk,'Support de plaque');
  for(const s of [-1,1])ell(s*.12,seatY-.091,backZ+.032,.023,.02,.018,accent,'Clignotant');
 }
 g.userData.toledo={paint,headM:led,tailM:redLed,wheels};return g;
}
