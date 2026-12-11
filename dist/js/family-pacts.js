// Diplomacy and abstract rewards in the fictional LOZ'ANGELES economy.
export const PACTS=[
 {id:'atelier',title:'Pacte des Ateliers',kind:'garage',rate:.12,cities:['lausanne','montreux'],houses:['Black Leman','Maison Moretti'],contacts:['Aurelio Varenne','Luciano Bianchi'],benefit:'−12 % sur le tuning, la peinture et les réparations éligibles'},
 {id:'rives',title:'Pacte des Rives',kind:'property',rate:.10,cities:['lausanne','vevey'],houses:['Black Leman','Confrérie du Raisin d’Or'],contacts:['Aurelio Varenne','Margaux la vigneronne'],benefit:'−10 % sur les logements et propriétés du jeu'},
 {id:'ombre',title:'Pacte de l’Ombre',kind:'night',rate:.15,cities:['villeneuve','montreux'],houses:['Clan du Bout-du-Lac','Maison Moretti'],contacts:['Bujar Krasniqi','Luciano Bianchi'],benefit:'+15 % sur les primes clandestines éligibles, plafond 350 CHF par prime',karma:-8},
];
const cityLabel={lausanne:'Lausanne',ouchy:'Ouchy',vevey:'Vevey',montreux:'Montreux',villeneuve:'Villeneuve'};
const region=c=>c==='ouchy'?'lausanne':c;
const byId=(id)=>PACTS.find(p=>p.id===id);
const inCity=(p,c)=>p.cities.includes(region(c));
const kOf=s=>Number.isFinite(s.sup?.karma)?s.sup.karma:0;
const eligible=(p,s)=>p.karma===undefined||kOf(s)<=p.karma;
const source=s=>s.phone?.familyPacts;
const isSigned=(s,id,c)=>source(s)?.signed?.[id]?.[c]===true;
const signedAll=(s,p)=>p.cities.every(c=>isSigned(s,p.id,c));
export function activePact(s){
 const p=byId(source(s)?.active);return p&&signedAll(s,p)&&eligible(p,s)?p:null;
}
export function pactPrice(s,kind,price){
 if(!Number.isFinite(price)||price<=0)return price;
 const p=activePact(s);
 return p?.kind===kind?Math.max(1,Math.round(price*(1-p.rate))):price;
}
export function pactPrize(s,kind,base){
 if(!Number.isFinite(base)||base<=0)return base;
 const p=activePact(s);
 return p?.kind===kind?base+Math.min(350,Math.round(base*p.rate)):base;
}
export function movePact(s,id,op,city,save){
 const p=byId(id),c=region(city);
 if(!p||!s.phone||!inCity(p,c))return {ok:false,message:'Il faut rencontrer l’une des deux familles dans sa ville.'};
 const old=source(s);
 let draft=old||{signed:{},active:null},text='';
 if(op==='sign'){
   if(isSigned(s,id,c))return {ok:false,message:'Cette famille a déjà signé.'};
   draft={...draft,signed:{...draft.signed,[id]:{...draft.signed?.[id],[c]:true}}};
   text=p.houses[p.cities.indexOf(c)]+' a signé · '+p.title;
 }else if(op==='activate'){
   if(!signedAll(s,p))return {ok:false,message:'Il manque une signature.'};
   if(!eligible(p,s))return {ok:false,message:'Le Pacte de l’Ombre exige un karma de −8 ou moins.'};
   if(old?.active===id)return {ok:false,message:'Ce pacte est déjà actif.'};
   draft={...draft,active:id};text=p.title+' activé · '+p.benefit;
 }else return {ok:false,message:'Action indisponible.'};
 s.phone.familyPacts=draft;
 try{if(save())return {ok:true,message:text};}catch{}
 if(old===undefined)delete s.phone.familyPacts;else s.phone.familyPacts=old;
 return {ok:false,message:'Sauvegarde indisponible. Le registre reste inchangé.'};
}
export function pactsPanel(s,city){
 const a=activePact(s), old=source(s), r=region(city);
 return '<div class="ph-card big"><small>REGISTRE DES FAMILLES</small><b>'+(a?a.title:old?.active?'Pacte suspendu':'Aucune alliance active')+'</b><span>'+(a?a.benefit:old?.active?'Le Pacte de l’Ombre est suspendu si ton karma remonte au-delà de −8.':'Deux familles, deux signatures. Un seul bonus actif à la fois.')+'</span></div>'+
 PACTS.map(p=>{
   const local=inCity(p,r),full=signedAll(s,p), ready=eligible(p,s), current=a?.id===p.id;
   const lines=p.cities.map((c,i)=>'<span>'+(isSigned(s,p.id,c)?'✓ ':'○ ')+p.houses[i]+' · '+cityLabel[c]+' · '+p.contacts[i]+'</span>').join('');
   let actions='';
   if(local&&!isSigned(s,p.id,r))actions='<button class="ph-btn" data-pact-sign="'+p.id+'" type="button">Signer à '+cityLabel[r]+'</button>';
   else if(full&&!current&&local&&ready&&old?.active!==p.id)actions='<button class="ph-btn" data-pact-activate="'+p.id+'" type="button">Activer ce pacte</button>';
   else if(!local&&!full)actions='<span>Rejoins une ville signataire.</span>';
   else if(!local&&full&&!current)actions='<span>Activation dans une ville signataire.</span>';
   else if(current)actions='<em class="ok">Actif</em>';
   return '<div class="ph-card big"><small>'+p.title+'</small>'+lines+'<span>'+p.benefit+'</span>'+(p.karma!==undefined?'<span>Actif avec un karma de −8 ou moins.</span>':'')+actions+'</div>';
 }).join('')+'<p class="ph-empty">Conventions fictives, sans mise ni argent réel.</p>';
}
