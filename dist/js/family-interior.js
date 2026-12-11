// Plans et décors inventés pour le jeu, jamais copiés sur des logements réels.
const PALE=0xf3e7d3, OAK=0xa77f59, DARK=0x2c2523, BLUE=0x234f66, WHITE=0xf5f2e6;
export const FAMILY_PLANS={
 papa:{rear:'Chambre',side:'Pièce musique',entry:[-4.86,-2.65],rest:[1.7,-1.2],music:[3.9,2.65],record:[.9,2.4],npc:[-1.6,-1.6]},
 maman:{rear:'Chambre',side:'Pièce piano',half:'Coin lecture et bureau',entry:[-4.86,-2.65],rest:[-2.6,-.65],music:[4,2.65],tv:[1.82,-1.4],npc:[-1.6,-1.6]},
};
let audio;
function notes(pitches,mode='piano'){
 try{
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
   audio||=new AC();audio.resume().catch(()=>{});
   for(const [i,f] of pitches.entries()){
      const t=audio.currentTime+.03+i*(mode==='vinyle'?.29:.18),o=audio.createOscillator(),g=audio.createGain(),filter=audio.createBiquadFilter();
      const duration=mode==='accordéon'?.4:.49;o.type=mode==='accordéon'?'triangle':'sine';o.frequency.value=f;
      filter.type='lowpass';filter.frequency.value=mode==='accordéon'?1100:1600;g.gain.setValueAtTime(.001,t);
      g.gain.exponentialRampToValueAtTime(mode==='vinyle'?.035:.065,t+.045);g.gain.exponentialRampToValueAtTime(.001,t+duration);
      o.connect(filter).connect(g).connect(audio.destination);o.start(t);o.stop(t+duration+.025);
   }
 }catch{}
}
export function furnishFamily(THREE,{g,Y,box},H){
 const P=FAMILY_PLANS[H.id],papa=H.id==='papa',actions=[];
 const B=(w,h,d,c,x,y,z,solid=false)=>box(w,h,d,c,x,y,z,{},solid);
 const part=(w,d,x,z)=>B(w,2.63,d,PALE,x,0,z,true);
 const screen=(w,h,x,y,z,render,turn=false)=>{
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;const c=canvas.getContext('2d');
   const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;
   const picture=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,toneMapped:false}));picture.position.set(x,Y+y,z);picture.rotation.y=turn?Math.PI:0;g.add(picture);
   const draw=(mode)=>{render(c,mode);t.needsUpdate=true;};draw(false);return draw;
 };
 const board=(w,h,x,y,z,title,sub,c0)=>screen(w,h,x,y,z,c=>{
   c.fillStyle=c0;c.fillRect(0,0,512,256);c.strokeStyle='#d7ba8c';c.lineWidth=6;c.strokeRect(16,16,480,224);
   c.fillStyle='#f3e9d2';c.textAlign='center';c.font='700 42px system-ui';c.fillText(title,256,112);c.font='500 23px system-ui';c.fillText(sub,256,181);
 });
 const rug=(w,d,x,z,c)=>B(w,.02,d,c,x,.005,z);
 // Chambre à gauche : deux retours de cloison, porte ouverte de 1,5 m sur le petit dégagement.
 part(.12,1.8,-.6,3.66);part(1.9,.12,-4.92,1.64);part(1.46,.12,-1.37,1.64);
 B(1.76,.37,2.13,DARK,-4.48,0,3.35,true);
 B(1.78,.16,2.13,WHITE,-4.48,.37,3.35);B(1.8,.10,1.46,papa?BLUE:0x9a9d84,-4.48,.52,3.02);
 B(1.78,.68,.12,OAK,-4.48,0,4.43);B(.68,.12,.32,WHITE,-4.48,.55,4.12);
 B(.52,.45,.46,OAK,-3.14,0,4.06,true);rug(1.4,1.45,-3,2.9,0x9c8066);
 // Pièce musique à droite. Entrée par le salon, cloison basse côté vue.
 part(.12,1.7,2.13,3.63);part(1.03,.12,2.63,1.64);part(1.08,.12,5.41,1.64);
 rug(2.54,1.88,4.05,3.12,papa?0x514238:0xae9e87);
 // Ventilation, plinthes, rails d’entrée et finitions de matières lisibles.
 for(const x of [-5.76,5.76])B(.05,.12,8.86,WHITE,x,0,0);
 if(papa){
  screen(3.2,1.52,3.45,1.53,-4.43,c=>{
    c.fillStyle='#142b3b';c.fillRect(0,0,512,256);
    c.strokeStyle='#c3a774';c.lineWidth=4;c.strokeRect(11,11,490,234);
    c.fillStyle='#d6baa1';c.font='700 35px system-ui';c.fillText('MUSTANG',31,61);
    c.fillStyle='#90b3c4';c.font='500 17px system-ui';c.fillText('FORD · FASTBACK',33,86);
    c.fillStyle='#557f97';c.beginPath();c.moveTo(39,178);c.lineTo(48,156);c.lineTo(93,147);c.lineTo(140,142);c.lineTo(192,109);c.quadraticCurveTo(211,102,244,105);c.lineTo(318,139);c.lineTo(448,151);c.lineTo(469,172);c.lineTo(447,188);c.lineTo(58,187);c.closePath();c.fill();
    c.fillStyle='#263a46';c.beginPath();c.moveTo(153,143);c.lineTo(197,116);c.lineTo(242,115);c.lineTo(301,141);c.closePath();c.fill();
    c.fillStyle='#d9c8a9';c.fillRect(55,169,395,5);
    for(const x of [115,381]){c.fillStyle='#111c24';c.beginPath();c.arc(x,183,28,0,7);c.fill();c.fillStyle='#576b71';c.beginPath();c.arc(x,183,15,0,7);c.fill();}
    c.fillStyle='#c9b294';c.font='500 15px system-ui';c.fillText('UNE LIGNE. UNE ÉPOQUE.',33,226);
  });
  B(2.45,.1,.72,0x663d2d,3.94,.83,3.94);B(2.43,.83,.7,0x5b442e,3.94,0,3.94,true);
  // Accordéon : caisses, soufflet, touches et boutons.
  for(const x of [3.40,4.26])B(.37,.43,.41,0x992f32,x,.93,3.94);
  B(.55,.37,.37,0x393032,3.83,.96,3.94);
  for(let i=0;i<8;i++)B(.014,.375,.38,0xc7a784,3.59+i*.07,.956,3.94);
  for(let i=0;i<8;i++)B(.065,.024,.19,WHITE,4.04+i*.055,1.365,3.85);
  for(let i=0;i<6;i++)B(.039,.025,.045,WHITE,3.29+i%3*.073,1.365,3.86+Math.floor(i/3)*.105);
  // Console vinyle, disque sur plateau et pochettes.
  B(1.18,.70,.53,0x775136,.92,0,3.38,true);B(.59,.08,.43,DARK,.92,.70,3.38);
  const d=new THREE.Mesh(new THREE.CylinderGeometry(.166,.166,.023,30),new THREE.MeshStandardMaterial({color:0x202121,roughness:.46}));d.position.set(.86,Y+.796,3.40);g.add(d);
  B(.12,.012,.07,0xc18b55,.88,.81,3.38);B(.023,.024,.29,0xb9b5a6,1.12,.795,3.37);
  for(let i=0;i<10;i++)B(.032,.36,.32,[0xa97752,0x39617b,0x803f45,0x786d56][i%4],.65+i*.053,.14,3.38);
  const mini=0x355c76;B(.83,.12,.32,mini,-.48,1.06,-4.14);B(.43,.09,.26,mini,-.50,1.18,-4.14);
  for(const x of [-.76,-.22])B(.15,.14,.37,DARK,x,1,-4.13);B(1.38,.08,.52,OAK,-.55,1,-4.10);
  actions.push({at:P.record,txt:'écouter le vinyle',run:()=>{notes([130.8,164.8,196,174.6,146.8,130.8,98], 'vinyle');return 'Un petit thème original sort de la platine.';}});
  actions.push({at:P.music,txt:'jouer de l’accordéon',run:()=>{notes([220,261.6,293.7,329.6,293.7,261.6,220],'accordéon');return 'Quelques notes d’accordéon.';}});
 }else{
  // Piano droit, clavier détaillé et banc séparé.
  B(1.56,1.17,.41,DARK,4,0,4.05,true);B(1.61,.13,.65,DARK,4,.69,3.89);
  for(let i=0;i<18;i++){
    B(.083,.027,.24,WHITE,3.25+i*.087,.827,3.70);
    if([0,1,3,4,5].includes(i%7)&&i<17)B(.044,.029,.13,DARK,3.286+i*.087,.856,3.75);
  }
  B(1.23,.11,.36,0x6d524a,4,.43,3.19,true);B(.07,.43,.30,DARK,3.46,0,3.19);B(.07,.43,.30,DARK,4.54,0,3.19);
  // Demi-pièce : un bureau ouvert derrière les rangements, distinct du piano.
  part(.12,1.55,.26,3.72);
  B(1.37,.76,.63,OAK,1.17,0,4.06,true);B(1.48,.07,.68,PALE,1.17,.75,4.06);
  B(.34,.04,.23,BLUE,1.01,.82,4.0);B(.28,.04,.20,WHITE,1.47,.83,4.0);
  screen(1.54,.59,1.15,1.58,4.41,c=>{c.fillStyle='#55655a';c.fillRect(0,0,512,256);c.font='700 54px system-ui';c.fillStyle='#faf1dc';c.textAlign='center';c.fillText('COIN LECTURE',256,151);},true); 
  // Le meuble TV est réutilisé ; emplacement égal à sa façade pour les interactions.
  let map=false;
  const tv=screen(1.70,.90,2.6,1.05,1.267,(c,enabled)=>{
    c.fillStyle='#152b39';c.fillRect(0,0,512,256);if(!enabled)return;
    c.fillStyle='#3b856b';c.beginPath();c.moveTo(19,23);c.lineTo(330,22);c.lineTo(478,108);c.lineTo(494,229);c.lineTo(307,214);c.lineTo(178,132);c.lineTo(20,125);c.closePath();c.fill();
    const pts=[[102,81,'Lausanne'],[281,128,'Vevey'],[393,173,'Montreux'],[433,219,'Villeneuve']];
    c.strokeStyle='#f3d18e';c.beginPath();for(let i=0;i<pts.length;i++){const[x,y]=pts[i];if(i)c.lineTo(x,y);else c.moveTo(x,y);}c.stroke();
    c.font='600 17px system-ui';for(const[x,y,n]of pts){c.fillStyle='#ffda8f';c.fillRect(x-3,y-3,6,6);c.fillStyle='#f5ecda';c.fillText(n,x-39,y-10);}
    c.font='700 18px system-ui';c.fillText('LE LÉMAN · CARTE DU JEU',22,239);
  },true);
  actions.push({at:P.tv,txt:()=>map?'éteindre la télé':'allumer la carte à la télé',run:()=>{map=!map;tv(map);return map?'La carte du Léman s’affiche.':'Télé éteinte.';}});
  actions.push({at:P.music,txt:'jouer du piano',run:()=>{notes([261.6,329.6,392,523.2,493.9,392,329.6]);return 'Une mélodie originale au piano.';}});
 }
 return {P,actions};
}
