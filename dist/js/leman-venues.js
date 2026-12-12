import { prepareMobiverse } from './mobiverse.js';
import { placeModel } from './modeles3d.js'; // v60 : tube à rayons X de Toledo
import {pactPrice,pactPrize} from './family-pacts.js';
import {THREE} from './core.js';
import {INT,IH,addInterior,addInteriorDef} from './interiors.js';
import {shopDoor} from './shops-riviera.js';
import {S,addMoney} from './game.js';
import {supState} from './powers.js';

import { buildVisitResidence, VISIT_HOME_SIZE } from './appart.js';

const LOCALES={
 lausanne:['Lausanne','Grand Casino du Flon','flon','stf',0x482754,0xc78de6,250,5000,'blackjack','Syndicat du Flon','Le jeton sans numéro','L’informateur cherche le signe gravé au revers du jeton. Quel symbole t’a donné la réception ?', ['Une comète','Une rose','Une ancre'],0,'Protège l’informateur','Négocie son silence'],
 vevey:['Vevey','Salon d’Argent','grand_place','st_martin',0x254743,0x8fe1ba,500,8500,'roulette','Cartel d’Ouchy','Le registre des Rives','Une seule couverture appartient au registre du lac. Quel symbole annonces-tu ?', ['Deux lunes','Une clé','Une ancre'],2,'Remets le registre au témoin','Garde le registre comme levier'],
 montreux:['Montreux','Palace Royal Casino','marche','grand_rue',0x63263d,0xf3cd7e,1000,15000,'tournoi','Nocturnes du Lac','Le dernier invité','Le gala tourne court. Quel emblème était brodé sur l’invitation originale ?', ['Une rose','Une comète','Une tour'],0,'Fais sortir les invités','Prends le dessus sur les rivaux'],
 villeneuve:['Villeneuve','Casino du Bout du Lac','port','grand_rue',0x39445c,0x8dcff4,1500,25000,'machine','Brigade Lémanique','Le verrou de l’Est','Le seul badge authentique rappelle l’ancien fort. Quel emblème avait-on noté ?', ['Une clé','Une tour','Deux lunes'],1,'Sécurise le salon','Revendique le contrôle du salon']
};
export const CASINOS=Object.entries(LOCALES).map(([city,[label,name,anchor,homeAnchor,wall,accent,min,jackpot,game,faction,quest,question,answers,correct,hero,villain]])=>({city,label,name,anchor,homeAnchor,wall,accent,min,jackpot,game,faction,quest,question,answers,correct,hero,villain,id:'casino_'+city}));
export const HOMES={
 lausanne:['Penthouse des Arcades',14000],vevey:['Appartement des Rives',12000],
 montreux:['Terrasse du Palace',16500],villeneuve:['Maison des Vignes',9500]
};
const OUTCOMES={
 lausanne:['L’informateur quitte le Flon sain et sauf. Son témoignage met fin au marché du salon VIP.','L’informateur garde son secret. Le Syndicat te doit une faveur, mais ne te fera plus confiance.'],
 vevey:['Le registre quitte le salon avec la personne qui saura l’ouvrir devant témoins.','Le Salon d’Argent ferme ses portes. Le registre reste une pièce de ton dossier.'],
 montreux:['Les invités sortent sur les quais. Le gala se termine sans la confrontation prévue.','Les rivaux quittent le Palace. Ta réputation fait le tour du vestiaire.'],
 villeneuve:['Le salon repasse sous contrôle. Le dernier témoin peut reprendre la route des vignes.','Le salon se range derrière toi. Un nouveau symbole apparaît sur la table du fond.']
};
const GAMES={blackjack:'Blackjack',roulette:'Roulette',tournoi:'Tournoi à trois manches',machine:'Machine à symboles'};
const fmt=n=>n.toLocaleString('fr-CH');
const initial=()=>({tokens:12000,quests:{},homes:{}});
export function venuesState(s=S){return s.venues??=initial();}
function tx(s,save,run){
 const prev=s.venues?JSON.stringify(s.venues):null, money=s.money, ledger=s.ledger.length, karma=s.sup?.karma;
 const result=run(venuesState(s));
 if(!result.changed)return result;
 if(save())return result;
 s.venues=prev?JSON.parse(prev):null;s.money=money;s.ledger.length=ledger;if(s.sup)s.sup.karma=karma;
 return {message:'Sauvegarde indisponible. Aucun débit ni changement enregistré.'};
}
export function buyHome(s,city,save,charge){
 if(!HOMES[city])return {message:'Logement indisponible.'};
 const [name,base]=HOMES[city],price=pactPrice(s,'property',base);
 return tx(s,save,v=>{
  if(v.homes[city])return {message:'Ce logement est déjà à toi.'};
  if(!Number.isFinite(s.money)||s.money<price)return {message:'Solde insuffisant : '+fmt(price)+' CHF fictifs.'};
  charge(-price,'Achat · '+name);v.homes[city]=true;return {changed:true,message:'Clés reçues · '+name};
 });
}
export function moveQuest(s,c,stage,save,charge){
 return tx(s,save,v=>{
  const q=v.quests[c.city];
  if(stage==='clue'&&!q){v.quests[c.city]='clue';return {changed:true,message:'Indice noté : '+c.answers[c.correct].toLowerCase()+'.'};}
  if(!['hero','villain'].includes(stage)||q!=='clue')return {message:'Aucune modification.'};
  v.quests[c.city]=stage;charge(stage==='hero'?360:pactPrize(s,'night',420),c.quest);
  if(s.sup)s.sup.karma=Math.max(-100,Math.min(100,(s.sup.karma||0)+(stage==='hero'?5:-5)));
  return {changed:true,message:(stage==='hero'?'Voie Héros':'Voie Vilain')+' terminée · '+c.quest};
 });
}
export function wager(s,c,bet,payout,save,prepaid=false,log=true){
 if(!Number.isSafeInteger(bet)||bet!==c.min||!Number.isSafeInteger(payout)||payout<0||payout>c.jackpot)return {message:'Tour invalide.'};
 return tx(s,save,v=>{
  if(!prepaid&&v.tokens<bet)return {message:'Pas assez de jetons fictifs.'};
  v.tokens=v.tokens-(prepaid?0:bet)+payout;if(log){const h=(v.hist??={})[c.city]??=[];h.push({g:c.playing||c.game,b:bet,p:payout,t:Date.now()});if(h.length>20)h.splice(0,h.length-20);}return {changed:true,message:payout>bet?'Gain net : '+fmt(payout-bet)+' jetons.':payout===bet?'Mise rendue.':'Mise perdue : '+fmt(bet)+' jetons.'};
 });
}
const draw=(r=Math.random)=>Math.floor(r()*13)+1;
const card=n=>({1:'A',11:'V',12:'D',13:'R'}[n]||String(n));
export function total(cards){let n=cards.reduce((sum,a)=>sum+Math.min(a,10),0);return n+(cards.includes(1)&&n<=11?10:0);}
const line=(A,c,txt,choices)=>A.say([{who:c.name,col:'#'+c.accent.toString(16),txt,choices}]);
function play(A,c,game){
 const m=c.min;c.playing=game;
 let prepaid=false,finished=false;
 const result=(title,p)=>{
  if(finished)return;
  finished=true;
  const o=wager(S,c,m,p,A.commitPosition,prepaid);
  const room=INT.cur;if(room?.id===c.id)room.pulse=1.2;
  line(A,c,title+' '+o.message+' Solde : '+fmt(venuesState().tokens)+' jetons.',[{txt:'Rejouer',fn:()=>play(A,c,game)},{txt:'Quitter la table',fn:()=>{}}]);
 };
 const ask=(t,choices)=>line(A,c,t,choices);
 if(venuesState().tokens<m){
  ask('Plus assez de jetons pour cette table. Recharge gratuite de 3 000 jetons de jeu, sans achat et sans valeur réelle.',[
   {txt:'Recharger',fn:()=>A.toast(tx(S,A.commitPosition,v=>{if(v.tokens>=m)return {message:'Le solde suffit déjà.'};v.tokens+=3000;return {changed:true,message:'+3 000 jetons fictifs.'};}).message)}, {txt:'Retour',fn:()=>{}}]);return;
 }
 if(game==='blackjack'||game==='tournoi'){
  const o=wager(S,c,m,0,A.commitPosition,false,false);
  if(!o.changed){line(A,c,o.message);return;}
  prepaid=true;if(INT.cur?.id===c.id)INT.cur.pulse=.65;
 }
 const bye={txt:prepaid?'Abandonner la mise':'Quitter',fn:()=>{finished=true;}};
 if(game==='roulette'){
  const red=[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
  ask('Choisis une couleur. Le 0 ne paie sur aucune des deux.',[['Rouge',true],['Noir',false]].map(([label,k])=>({txt:label,fn:()=>{const n=Math.floor(Math.random()*37), col=n===0?'vert':red.includes(n)?'rouge':'noir';result('La bille s’arrête sur le '+n+' '+col+'.',n!==0&&red.includes(n)===k?2*m:0);}})).concat(bye));
 }else if(game==='machine'){
  const p=['Lune','Couronne','Lac','Étoile','Rose'];
  ask('Trois symboles. Une paire rend la mise ; trois identiques donnent le jackpot.',[{txt:'Lancer les rouleaux',fn:()=>{
   const a=Array.from({length:3},()=>Math.floor(Math.random()*p.length)),n=new Set(a).size;
   result(a.map(i=>p[i]).join(' · ')+'.',n===1?c.jackpot:n===2?m:0);
  }},bye]);
 }else if(game==='tournoi'){
  const styles=['Tempo','Précision','Audace'];let score=0,round=1;
  const next=msg=>ask(msg+' Manche '+round+'/3. Choisis ta carte ; Tempo bat Audace, Audace bat Précision, Précision bat Tempo.',styles.map((n,i)=>({txt:n,fn:()=>{
   const cpu=Math.floor(Math.random()*3);if((i-cpu+3)%3===1)score++;
   const caption='Le rival joue '+styles[cpu]+'. '+score+' manche(s) gagnée(s).';
   if(round++===3)result(caption,score===3?c.jackpot:score===2?2*m:score===1?m:0);else next(caption);
  }})).concat(bye));next('');
 }else{
  const player=[draw(),draw()],dealer=[draw(),draw()];
  function resolve(){
   while(total(dealer)<17)dealer.push(draw());
   const a=total(player),b=total(dealer);
   result(a+' contre '+b+'.',a>21?0:b>21||a>b?2*m:a===b?m:0);
  }
  function turn(){
   if(total(player)>=21){resolve();return;}
   ask(player.map(card).join(' · ')+' = '+total(player)+'. Carte visible du croupier : '+card(dealer[0])+'.',[
   {txt:'Tirer',fn:()=>{player.push(draw());turn();}},{txt:'Rester',fn:resolve},bye]);
  }
  turn();
 }
}
function tableTalk(A,c,game){line(A,c,GAMES[game]+' · '+fmt(c.min)+' jetons fictifs par partie. Solde : '+fmt(venuesState().tokens)+'. '+(game==='blackjack'||game==='tournoi'?'La mise est engagée au début du tour. ':'')+'Sans argent réel, ni échange contre des CHF.',[
 {txt:'Jouer',fn:()=>play(A,c,game)},{txt:'Retour',fn:()=>{}}]);}
let currentAPI;
function story(A,c){
 const q=venuesState().quests[c.city];
 if(q==='hero'||q==='villain'){line(A,c,c.quest+' · déjà réglée par la voie '+(q==='hero'?'Héros.':'Vilain.'));return;}
 if(q!=='clue'){line(A,c,'Dossier : '+c.quest+' · '+c.faction+'. Lis la fiche du vestiaire près de l’entrée, puis reviens au salon VIP.');return;}
 const isVillain=supState().align==='villain';
 line(A,c,c.question,c.answers.map((answer,i)=>({txt:answer,fn:()=>{
  if(i!==c.correct){line(A,c,'Ce n’est pas le bon symbole. Relis la fiche du vestiaire et reviens.');return;}
  line(A,c,'Le témoin te reconnaît. À toi de décider de la suite.',[
   {txt:isVillain?c.villain:c.hero,fn:()=>{
     const r=moveQuest(S,c,isVillain?'villain':'hero',A.commitPosition,addMoney);
     if(r.changed)line(A,c,OUTCOMES[c.city][Number(isVillain)]);
     A.toast(r.message);
    }},
   {txt:'Ne rien décider maintenant',fn:()=>{}}
  ]);
 }})));
}
// v60 : le casino a deux pièces. Réception (côté porte, z > HALL_Z) puis salle principale (au fond).
// Les meubles de la salle reprennent leurs places d'avant, reculées de 2,5 m (O) pour laisser la réception.
const O=-2.5, HALL_Z=3.55;
function hist(c){const v=venuesState();return (v.hist??={})[c.city]??=[];}
function histText(c){
 const h=hist(c);if(!h.length)return 'Aucune partie jouée ici pour l’instant.';
 const w=h.filter(e=>e.p>e.b).length,net=h.reduce((s,e)=>s+e.p-e.b,0);
 return h.slice(-6).reverse().map(e=>GAMES[e.g]+' · '+(e.p>e.b?'+'+fmt(e.p-e.b):e.p===e.b?'mise rendue':'−'+fmt(e.b))).join(' / ')+'. Bilan des '+h.length+' dernières parties : '+w+' gagnée(s), '+(net>=0?'+':'−')+fmt(Math.abs(net))+' jetons.';
}
function host(A,c){
 const v=venuesState(),seen=(v.visits??={})[c.city]||0,q=v.quests[c.city];
 const hello=seen<=1?'Bienvenue au '+c.name+'. Ici on joue avec des jetons de jeu offerts : rien ne s’achète, rien ne se retire. La salle est derrière moi.'
  :q==='hero'?'Kaito ! Depuis ton passage, le salon VIP est redevenu calme. Le témoin a laissé des fleurs au comptoir.'
  :q==='villain'?'Monsieur Kaito… Votre table est prête. Personne n’ose plus s’asseoir au fond depuis votre dernière visite.'
  :'Re-bonjour Kaito. '+(seen>4?'Tu deviens un habitué : ':'')+'ta table de '+GAMES[c.game].toLowerCase()+' est ouverte.';
 line(A,c,hello,[
  {txt:'Règles des tables',fn:()=>line(A,c,'Blackjack : approche-toi de 21 sans dépasser, le croupier tire jusqu’à 17. Roulette : rouge ou noir, le 0 ne paie pas. Tu peux quitter une table entre deux manches sans rien perdre.')},
  {txt:'Historique des parties',fn:()=>line(A,c,histText(c))},
  {txt:'Merci',fn:()=>{}}
 ]);
}
function cashier(A,c){
 const v=venuesState();
 line(A,c,'Solde : '+fmt(v.tokens)+' jetons de jeu. Ils n’ont aucune valeur et ne s’échangent pas contre des CHF.',[
  {txt:'Recharger 3 000 jetons',fn:()=>A.toast(tx(S,A.commitPosition,v=>{if(v.tokens>=c.min*4)return {message:'Recharge possible quand il te reste moins de '+fmt(c.min*4)+' jetons.'};v.tokens+=3000;return {changed:true,message:'+3 000 jetons de jeu offerts.'};}).message)},
  {txt:'Retour',fn:()=>{}}
 ]);
}
function decor(R,c){
 const {box,cyl,lamp,plant,signTex,npc,LK}=IH, metal=0x22232b;
 const q=()=>venuesState().quests[c.city];
 // ---------- salle principale (z < HALL_Z)
 box(R,3.5,.035,10.3,c.wall,0,0,O);
 box(R,6.4,.04,2.2,c.wall,0,0,-4.4+O);
 const banner=new THREE.Mesh(new THREE.PlaneGeometry(5.6,1.2),new THREE.MeshBasicMaterial({map:signTex(c.name.toUpperCase()),toneMapped:false}));
 banner.position.set(0,2.6,-R.hd+.075);R.g.add(banner);
 const showpiece=new THREE.Group(), rings= c.game==='roulette'?2:1;
 showpiece.position.set(0,.14,-5.40+O);R.g.add(showpiece);
 for(let i=0;i<rings;i++){
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.31+i*.19,.026,8,28),new THREE.MeshBasicMaterial({color:c.accent,transparent:true,opacity:.76,toneMapped:false}));
  ring.rotation.x=Math.PI/2;showpiece.add(ring);
 }
 for(let i=0;i<6;i++){
  const t=i*Math.PI/3, chip=new THREE.Mesh(new THREE.BoxGeometry(.12,.05,.17),new THREE.MeshBasicMaterial({color:i%2?c.accent:0xf5ead6}));
  chip.position.set(Math.cos(t)*.30,.10,Math.sin(t)*.30);chip.rotation.y=-t;showpiece.add(chip);
 }
 // lieu qui change : après l'enquête, le salon VIP garde une trace de la voie choisie
 const after=new THREE.Group();R.g.add(after);
 const flowers=[];for(let i=0;i<5;i++){const f=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),new THREE.MeshStandardMaterial({color:[0xf3c6d6,0xfff4e0,0xf6d26a][i%3]}));f.position.set(-.6+i*.3,1.22,-4.55+O+.05);flowers.push(f);after.add(f);}
 const mark=new THREE.Mesh(new THREE.PlaneGeometry(1.4,1.4),new THREE.MeshBasicMaterial({color:0xb22a3a,transparent:true,opacity:.85,toneMapped:false}));
 mark.position.set(0,1.75,-R.hd+.09);mark.rotation.z=Math.PI/4;after.add(mark);
 const syncAfter=()=>{const s=q();for(const f of flowers)f.visible=s==='hero';mark.visible=s==='villain';};syncAfter();
 R.onEnter=()=>{syncAfter();const v=venuesState();(v.visits??={})[c.city]=(v.visits[c.city]||0)+1;};
 R.tick=dt=>{
  R.pulse=Math.max(0,(R.pulse||0)-dt);
  showpiece.rotation.y+=dt*(.62+R.pulse*9);
  showpiece.position.y=1.27+Math.sin(performance.now()*.003)*.09+Math.min(1,R.pulse)*.19;
 };
 for(const side of [-1,1]){
  for(let z=-5;z<=5;z+=2.5){
   if(z+O>HALL_Z-.6)continue;
   box(R,.10,.045,2.3,c.accent,side*1.75,.035,z+O);
   box(R,.10,.055,2.34,c.accent,side*(R.hw-.18),3.14,z+O,{e:c.accent,ei:1.25});
  }
  for(const z of [-4.7,4.8]){lamp(R,side*4.5,z+O,R.H,c.accent);plant(R,side*6.2,z+O,.8);}
  for(const z of [-2,1.2]){
   box(R,2,.76,1.6,metal,side*4.3,0,z+O,{},true);
   box(R,2.12,.13,1.72,side===1?c.wall:0x216345,side*4.3,.76,z+O);
   for(let k=-1;k<=1;k++)cyl(R,.095,.045,c.accent,side*4.3+k*.21,.90,z+O-.12);
  }
 }
 const barBase=box(R,3.1,1.05,.70,metal,0,0,-4.55+O,{},true);
 const barTop=box(R,3.25,.12,.79,c.accent,0,1.05,-4.55+O);
 if(c.city==='montreux'){
  prepareMobiverse(R,'bar_grand_pont_3m_vert',0,0,-4.55+O,0,{old:[barBase,barTop]});
  prepareMobiverse(R,'arriere_bar_grand_pont_3m',-2.57,0,-R.hd+.35,0,{foot:[1.73,.44]});
  prepareMobiverse(R,'bibliotheque_veilleuse_ivoire_garnie',3.09,0,-R.hd+.36,0,{foot:[.99,.39]});
  prepareMobiverse(R,'fauteuil_majordome_2p_champagne',4.85,0,6.6,Math.PI,{foot:[1.03,.65]});
  prepareMobiverse(R,'table_ouchy_vert',4.85,0,5.55,0,{foot:[.77,.46]});
  prepareMobiverse(R,'photophore',4.85,.42,5.55);
  const fill=new THREE.PointLight(0xffdfac,3.1,8,1.65);fill.position.set(4.5,2.7,2.6+O);R.g.add(fill);
 }else{
  // Coin d'attente : il passe dans la réception, à droite en entrant.
  const props={
    lausanne:['banquette_module_flon','table_flon',.50,'lampe_cabaret'],
    vevey:['fauteuil_majordome_1p_emeraude','table_ouchy_creme',.42,'lampe_bouillotte'],
    villeneuve:['pouf_loge_bordeaux','table_ouchy_vert',.42,'lampe_cabaret'],
  }[c.city];
  if(props){
    prepareMobiverse(R,props[0],4.9,0,7.4,Math.PI,{foot:[.75,.68]});
    prepareMobiverse(R,props[1],4.9,0,6.25,0,{foot:[.79,.58]});
    prepareMobiverse(R,props[3],4.9,props[2],6.25);
  }
 }
 try{npc(R,LK({outfit:2,hair:2}),0,-5.3+O,0,'idle');}catch{}
 if(c.game==='machine')for(let i=0;i<3;i++){
   box(R,.72,1.75,.60,metal,5.9,0,3+i*.82+O,{},true);
   box(R,.06,.46,.47,c.accent,5.53,.95,3+i*.82+O,{e:c.accent,ei:1.1});
 }
 // ---------- cloison avec une large baie (3,2 m) entre la réception et la salle
 for(const s of [-1,1]){
  const w=R.hw-1.6;box(R,w,R.H,.18,c.wall,s*(1.6+w/2),0,HALL_Z,{ei:.18},true);
  box(R,.16,R.H,.24,c.accent,s*1.6,0,HALL_Z,{e:c.accent,ei:.9});
 }
 box(R,3.2,.5,.2,c.wall,0,R.H-.5,HALL_Z,{ei:.18});
 const arch=new THREE.Mesh(new THREE.PlaneGeometry(3,.38),new THREE.MeshBasicMaterial({map:signTex('SALLE DES JEUX'),toneMapped:false}));
 arch.position.set(0,R.H-.27,HALL_Z+.11);R.g.add(arch);
 // ---------- réception (z > HALL_Z)
 box(R,3.2,.03,4.6,0x8a1b2a,0,0,6.2);   // tapis d'accueil
 box(R,2.6,1.05,.62,metal,-3.3,0,5.2,{},true);   // comptoir d'accueil
 box(R,2.75,.1,.74,c.accent,-3.3,1.05,5.2);
 box(R,.6,1.05,1.6,metal,-4.85,0,5.7,{},true);
 try{npc(R,LK({body:1,outfit:6,hair:4,hairCol:2}),-3.3,4.55,0,'idle');}catch{}
 box(R,1.6,1.05,.6,0x3a2b22,3.3,0,4.2,{},true);   // caisse aux jetons
 box(R,1.7,.08,.7,c.accent,3.3,1.05,4.2);
 for(let k=0;k<4;k++)cyl(R,.07,.05+k*.03,[0xf5ead6,c.accent,0x2a6a4a,0xb22a3a][k],2.8+k*.28,1.13,4.2);
 try{npc(R,LK({outfit:2,hair:3,skin:3}),3.3,3.9,Math.PI,'idle');}catch{}
 box(R,.05,1.3,1.1,0x2a2018,-R.hw+.05,1.1,7.2);   // fiche du vestiaire au mur
 const board=new THREE.Mesh(new THREE.PlaneGeometry(1.0,1.2),new THREE.MeshBasicMaterial({map:signTex('VESTIAIRE'),toneMapped:false}));
 board.position.set(-R.hw+.09,1.75,7.2);board.rotation.y=Math.PI/2;R.g.add(board);
 lamp(R,-3.3,6.3,R.H,0xffe2b0);lamp(R,3.3,6.3,R.H,0xffe2b0);
 R.acts=[
  {at:[-3.3,5.95],txt:'Accueil · parler à l’hôtesse',run:()=>host(currentAPI,c)},
  {at:[3.3,4.95],txt:'Caisse · jetons de jeu',run:()=>cashier(currentAPI,c)},
  {at:[-6.2,7.2],txt:'Lire la fiche du vestiaire',run:()=>{
    const o=moveQuest(S,c,'clue',currentAPI.commitPosition,addMoney);
    line(currentAPI,c,o.changed||venuesState().quests[c.city]?'Une note porte le symbole suivant : '+c.answers[c.correct].toLowerCase()+'.':'La note n’a pas été enregistrée. Réessaie.');
  }},
  {at:[-2.38,-2+O],txt:GAMES[c.game],run:()=>tableTalk(currentAPI,c,c.game)},
  {at:[2.38,-2+O],txt:GAMES[c.game==='blackjack'?'roulette':'blackjack'],run:()=>tableTalk(currentAPI,c,c.game==='blackjack'?'roulette':'blackjack')},
  {at:[0,-3.55+O],txt:'Salon VIP · '+c.quest,run:()=>story(currentAPI,c)},
  {at:[2.50,-3.85+O],txt:'Souffle glacé · sculpture du salon',run:()=>{R.pulse=1.4;return 'Les jetons de la sculpture tournent dans le givre. Les tables et la caisse ne changent pas.';}}
 ];
}
function residence(R,c){
 const [name,base]=HOMES[c.city];
 R.acts=[{at:[-2.3,2.05],txt:()=>venuesState().homes[c.city]?'Ton logement · '+name:'Visite · consulter le prix',run:()=>{
  if(venuesState().homes[c.city]){line(currentAPI,c,'Ce logement est à toi. Tu peux y revenir depuis la carte.');return;}
  const price=pactPrice(S,'property',base);
  line(currentAPI,c,name+' · '+fmt(price)+' CHF de jeu. Aucun achat réel.',[
   {txt:'Acheter · '+fmt(price)+' CHF',fn:()=>currentAPI.toast(buyHome(S,c.city,currentAPI.commitPosition,addMoney).message)},
   {txt:'Continuer la visite',fn:()=>{}}
  ]);
 }}];
}
function medicalRoom(R,c,kind){
 const {box,lamp,npc,LK}=IH, isClinic=kind==='clinic', {hw,hd}=R, RW=Math.PI/2;
 // v60 : mobilier Möbiverse (Leïla & Charlie, Têtard Studio) à la place des vieux meubles en boîtes ; tube à rayons X de Toledo au centre de soins
 const L=[['kiosque_comptoir_2_4m_lisse',0,-2,0,[1.4,.5]],['kiosque_terminal',.7,-2,0,null,1.0],
  ['plante_pot_beton_figuier_lyre_anthracite',-hw+.5,hd-.6,0,[.3,.3]],['plante_pot_beton_figuier_lyre_anthracite',hw-.5,hd-.6,0,[.3,.3]]];
 if(isClinic) L.push(['nacre_console_service_1_2m',-2.6,-hd+.3,0,[.7,.35]],['nacre_tableau_grand',-hw+.06,.2,RW,null,.85],
  ...[0,1,2].map(i=>['chaise_rivet_fume_noir',-hw+.4,.8+i*.65,RW,[.3,.3]]));
 else L.push(['kiosque_gondole_murale_3m_h2_1_5e_garnie',0,-hd+.04,0,[1.6,.4]],['kiosque_gondole_murale_3m_h2_1_5e_garnie',-hw+.04,.6,RW,[.4,1.6]],['kiosque_tourniquet_cartes_5n_garni',2.3,-.6,0,[.35,.35]]);
 for(const [id,x,z,rot,foot,y=0] of L)prepareMobiverse(R,id,x,y,z,rot,foot?{foot}:{});
 for(const x of [-2.8,2.8])lamp(R,x,-1,R.H,0xf2f7ff);
 if(isClinic){box(R,1.2,.62,1.85,0xc9eaf0,2.7,0,-2.3,{},true);box(R,1.16,.08,.37,0xf3faf7,2.7,.62,-2.9);try{placeModel('x-ray-tube',R.g,{x:-2.6,y:.93,z:-hd+.3,h:.32,rotY:0});}catch{}}
 else{box(R,.8,.25,.06,0x2aff6a,0,2.45,-hd+.5,{e:0x2aff6a,ei:3,tm:false});box(R,.25,.8,.06,0x2aff6a,0,2.17,-hd+.5,{e:0x2aff6a,ei:3,tm:false});}
 try{npc(R,LK({outfit:1,hair:4}),0,-2.85,0,'idle');}catch{}
 R.acts=[{at:[0,-1.02],txt:isClinic?'Passer à l’accueil':'Parler au pharmacien',run:()=>{
  S.hp=100;return isClinic?'Tu reprends des forces au centre.':'Trousse de jeu utilisée · santé restaurée.';
 }}];
}
const byZone={};
const color=(c)=>'#'+c.wall.toString(16).padStart(6,'0');
export function hallDirectory(zone='lausanne'){
 return CASINOS.map(c=>{
  const r=byZone[c.city]?.casino;
  return {...c,local:zone===c.city&&r?{x:r.x,z:r.z}:null,inHall:INT.cur?.id===c.id};
 });
}
export function openHallTable(zone){
 const c=CASINOS.find(c=>c.city===zone&&INT.cur?.id===c.id);
 if(!c)return false;tableTalk(currentAPI,c,c.game);return true;
}
function outside(R,c){
 const to=new THREE.Group();to.position.set(R.wx+R.nx*.19,R.y,R.wz+R.nz*.19);to.rotation.y=Math.atan2(R.nx,R.nz);R.out.add(to);
 const add=(w,h,d,y,x,z,col,glow=false)=>{
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),glow?new THREE.MeshBasicMaterial({color:col,toneMapped:false}):new THREE.MeshStandardMaterial({color:col,roughness:.55}));
  m.position.set(x,y,z);to.add(m);
 };
 add(3.35,.14,1.05,2.62,0,.31,c.wall);
 add(3.2,.055,.035,2.55,0,.84,c.accent,true);
 for(const x of [-1.52,1.52])add(.065,1.9,.05,1.35,x,0,c.accent,true);
}
export function installLemanVenues(api,city,sc,places={}){
 currentAPI=api;
 const c=CASINOS.find(x=>x.city===city)||(city==='ouchy'?{city,label:'Ouchy',wall:0x31514d,accent:0x89c9ba}:null);
 if(!c||byZone[city])return;
 byZone[city]={};const claimed=[];
 for(const kind of ['casino','home','pharmacy','clinic']){
  const hall=kind==='casino', medical=kind==='pharmacy'||kind==='clinic';
  if((city==='ouchy'&&!medical)||(city==='lausanne'&&kind==='pharmacy'))continue;
  const id=hall?c.id:medical?kind+'_'+city:'residence_'+city;
  const name=hall?c.name:medical?(kind==='clinic'?'Centre de soins · ':'Pharmacie · ')+c.label:HOMES[city][0];
  const anchorKey=hall?c.anchor:kind==='home'?c.homeAnchor:city==='lausanne'?'cath':kind==='pharmacy'?c.homeAnchor:c.anchor;
  const landmark=city==='ouchy'?(kind==='clinic'?[75,-95]:[-25,-95]):places[anchorKey]??places.gare, anchor=Array.isArray(landmark)?landmark:[landmark?.x,landmark?.z];
  if(!anchor.every(Number.isFinite))continue;
  const used=INT.list.filter(i=>Math.abs(i.y-(sc?.Y??0))<(sc?160:650));
  let d=null;
  if(sc){d=shopDoor(sc,anchor,used,claimed);if(!d)continue;claimed.push(d.b);}
  addInteriorDef({id,name,zone:city,recall:true,hw:hall?7:4.2,hd:hall?8.5:4.35,H:hall?3.75:3.1,wall:c.wall,floor:hall?0x302832:0x9b8265,ceil:0x8e8179,
   poi:medical?(kind==='clinic'?'🏥':'💊'):null,
   ...(kind==='home'?{...VISIT_HOME_SIZE,customRoom:true,entryOffset:2.5,prepare:R=>buildVisitResidence(R,city)}:{}),
   build:R=>hall?decor(R,c):medical?medicalRoom(R,c,kind):residence(R,c)});
  const R=addInterior(id,d,{x:anchor[0],z:anchor[1]},hall?110:125);
  if(!R)continue;
  if(sc)sc.g.add(R.out);
  if(hall)outside(R,c);
  byZone[city][kind]=R;
  if(sc?.map)sc.map.icons.push({id,x:R.x,z:R.z,t:hall?'♦':R.poi||'🔑',col:color(c),name,big:true});
 }
}
export function liveVenueIcons(zone){
 const v=byZone[zone];if(!v)return [];
 return Object.entries(v).map(([kind,R])=>({id:R.id,x:R.x,z:R.z,name:R.name,t:kind==='casino'?'♦':R.poi||(venuesState().homes[zone]?'🏠':'🔑'),col:kind==='casino'?'#824791':'#976435',big:true}));
}
