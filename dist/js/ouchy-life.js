import {pactPrice} from './family-pacts.js';
import { OUCHY_STREET, OUCHY_CROSSINGS } from './ouchy-streets.js';
import {THREE} from './core.js';
import {dressShop} from './shop-fitout.js';
import {FRONT_AREAS,FRONT_SPOTS} from './ouchy-front.js';
import {makeCityWalk} from './walk-network.js';
import { OUCHY_SPOTS, OUCHY_AREAS } from './ouchy-decor.js';
import { buildCityMap } from './citymap.js';
import { addInterior, addInteriorDef, IH } from './interiors.js';
import { S, addMoney } from './game.js';
const price = 1200;
const stops = [
  {id:'ouchy_bijou', x:-30, name:'Atelier de l’Écume', t:'💎', col:'#27748d'},
  {id:'ouchy_shop', x:-8, name:'Comptoir du Quai', t:'🛍️', col:'#79539a'},
  {id:'ouchy_home', x:-112, name:'Les Volets du Lac', t:'🔑', col:'#a06532'},
];
const quest = {x:-134,z:-80,t:'❗',name:'Quête · La plaque du quai',col:'#a66b1b',big:true};
const record = () => S.waterfront ||= {};
export function ownHome(state, write, debit, cost = price) {
  if (state.waterfront?.owned) return 'owned';
  if (state.money < cost) return 'funds';
  const old = state.waterfront, money = state.money, ledger = state.ledger.length;
  state.waterfront = {...old, owned:true};
  debit(-cost);
  if (write()) return 'ok';
  state.waterfront = old; state.money = money; state.ledger.length = ledger;
  return 'failed';
}
export function registerOuchyLife(sc, A, options = {}) {
  const xs = [-152,-134,-112,-96,-30,-8,0,22,25,29.5,46,96,152];
  const road = (p,w,n,k='pedestrian') => ({p,w,n,k});
  const roads = [
    road(xs.map(x=>[x,-76]),4,'Promenade des ateliers'),
    road(xs.map(x=>[x,OUCHY_STREET.walkNorth]),3,'Trottoir côté ville'),
    road(xs.map(x=>[x,OUCHY_STREET.walkSouth]),3,'Trottoir côté lac'),
    road([[22,-47.5],[22,-42]],2.25,'Accès au m2'),
    road(xs.map(x=>[x,-5]),4,'Quai d’Ouchy'),
    {...road([[-152,-50],[152,-50]],12,'Route du quai','residential'), mapOnly:true},
    ...OUCHY_CROSSINGS.map(x=>road([[x,-58],[x,-42]],3.55,'Passage piéton','footway')),
    road([[29.5,-58],[29.5,-76]],2.35,'Allée du m2 côté ville'),
    road([[25,-42],[29.5,-42],[29.5,-37.5],[31,-37.5]],2.25,'Allée du pavillon'),
    ...[-30,-8,0].flatMap(x=>[road([[x,-76],[x,-58]],2),road([[x,-42],[x,-5]],2)]),
    ...[-96,96].flatMap(x=>[road([[x,-76],[x,-58]],2.35),road([[x,-42],[x,x<0?-30:-29],[x,-5]],2.35)]),
    road([[-96,-30],[-100,-30]],2),road([[96,-29],[77,-29]],2),
    road([[25,-42],[25,-37.5],[25,-5]],2.4,'Allée du m2'),
    road([[25,-37.5],[31,-37.5]],2.3),
    road([[96,-29],[101,-29],[120,-29],[132,-29]],2.5,'Jardin des roses'),
    road([[0,-5],[0,2],[0,7],[0,12]],4,'Débarcadère'),
    ...stops.map(o=>road([[o.x,-80],[o.x,-76]],2)),
    road([[-134,-80],[-134,-76]],2)
  ];
  const buildings = sc.solids.filter(b=>b.hw && b.hd && b.top > sc.Y+3).map(b=>({p:[[b.x-b.hw,b.z-b.hd],[b.x+b.hw,b.z-b.hd],[b.x+b.hw,b.z+b.hd],[b.x-b.hw,b.z+b.hd]]}));
  const hz=(x,z)=>sc.hAt(x,z)??0;
  const free=(x,z)=>hz(x,z)>=.25 && !sc.solids.some(b=> b.r ? Math.hypot(x-b.x,z-b.z)<b.r+.3 : Math.abs(x-b.x)<b.hw+.3 && Math.abs(z-b.z)<b.hd+.3);
  sc.pocketRoads=roads;
  sc.map=buildCityMap(sc,{grid:{x0:-164,z0:-136,nx:83,nz:47,step:4},roads,buildings,areas:[...OUCHY_AREAS,...(sc.front?FRONT_AREAS:[])],stations:[{x:22,z:-47.5,name:'m2 · Ouchy-Olympique'},{x:0,z:12,name:'Débarcadère · Étoile du Léman',mode:'boat'}]}, {hz,free});
  sc.map.labels.push({x:-63,z:-35,n:"Château d’Ouchy"});
  sc.map.icons.push(...stops.map(o=>({...o,z:-80,big:true})), quest,...OUCHY_SPOTS,...(sc.front?FRONT_SPOTS:[]));
  sc.map.ouchy = true;
  sc.walk = makeCityWalk(sc.id,{},sc.map,sc.floor,free);
  options.pave?.(roads.filter(r=>r.k==='pedestrian'));
  const show = (who, txt, choices) => A.say([{who,txt,choices}]);
  const quoted=()=>pactPrice(S,'property',price);
  const buy=()=>{
    const cost=quoted(),txt=cost.toLocaleString('fr-CH');
    show('Les Volets du Lac','Acheter cet appartement pour '+txt+' CHF ?',[
      {txt:'Confirmer · '+txt+' CHF',fn:()=>{const r=ownHome(S,()=>A.commitPosition(),v=>addMoney(v,'Achat · Les Volets du Lac'),cost);A.toast({ok:'Les Volets du Lac t’appartiennent.',owned:'Ce logement t’appartient déjà.',funds:'Il te faut '+txt+' CHF.',failed:'Sauvegarde indisponible : achat annulé.'}[r],r==='funds'||r==='failed');}},
      {txt:'Pas maintenant',fn:()=>{}}
    ]);
  };
  for (const o of stops) {
    const kind=o.id.split('_')[1];
    addInteriorDef({...o,zone:'ouchy',hw:4.6,hd:5.3,wall:kind==='bijou'?0x325467:0xbba584,ceil:0xe6ddd0,floor:0x736053,
      build(R) {
        const {box,lamp,table,plant,shelfWall}=IH;
        lamp(R,0,-1,R.H,kind==='bijou'?0xb4eaff:0xffdfae);
        plant(R,-3.5,3,.85);
        if(kind==='home'){
          fakeSofa();
          table(R,2.8,-2,0x947557,2);
          R.acts=[{at:[0,0],txt:()=>record().owned?'Se reposer':'Voir le prix · '+quoted().toLocaleString('fr-CH')+' CHF',run:()=>{if(record().owned){S.hp=100;return 'Tu te reposes au bord du Léman.';} buy();}}];
        }else{
          dressShop(THREE,IH,R,kind==='bijou'?'jewel':'market');
          R.acts=[{at:[0,-.15],txt:kind==='bijou'?'Parler à l’artisane':'Parler à la gérante',run:()=>show(kind==='bijou'?'Lina · Atelier de l’Écume':'Nora · Comptoir du Quai',kind==='bijou'?'Je polis des pierres inspirées des couleurs du lac. Ce matin, le bleu change toutes les cinq minutes.':'Derrière le m2, une vieille plaque a disparu. Demande à Milo, au bout de la rangée.')}];
        }
        function fakeSofa(){box(R,2.6,.48,.95,0x28485a,-2.4,0,-2.4,{},true);box(R,2.6,.6,.2,0x28485a,-2.4,.48,-2.78);}
      }
    });
  }
  sc.openServices=()=>{
    for(const o of stops) {const R=addInterior(o.id,{x:o.x,z:-80,y:sc.Y,nx:0,nz:1,wx:o.x,wz:-82});if(R)sc.g.add(R.out);}
  };
}
export function ouchyQuest(sc,A) {
  const p=A.pl;
  if(Math.hypot(p.x-quest.x,p.z-quest.z)<2.5){
    A.prompt('<b>E</b> parler à Milo · La plaque du quai',()=>{
      const st=record();
      if(st.quest==='done') return A.toast('Milo : la plaque a retrouvé sa place.');
      if(st.quest==='found'){
        A.say([{who:'Milo',txt:'C’est bien elle ! Merci. Les vieux noms du quai méritent de rester lisibles.'}],()=>{
          if(record().quest!=='found')return;
          const money=S.money, ledger=S.ledger.length; record().quest='done';
          addMoney(180,'La plaque du quai');
          if(!A.commitPosition()){record().quest='found';S.money=money;S.ledger.length=ledger;return A.toast('Sauvegarde indisponible.',true);}
          A.toast('Quête terminée · +180 CHF');
        });
      }else A.say([{who:'Milo',txt:'La plaque de l’ancien embarcadère s’est desserrée. Regarde au bout de la jetée, près de la rambarde.'}],()=>{record().quest='search';A.commitPosition();A.toast('La plaque du quai · fouille le bout de la jetée');});
    });
    return true;
  }
  if(S.waterfront?.quest==='search' && Math.hypot(p.x+1.8,p.z-13)<1.5){
    A.prompt('<b>E</b> ramasser la plaque',()=>{record().quest='found';A.commitPosition();A.toast('Plaque retrouvée · retourne voir Milo');});return true;
  }
  return false;
}
