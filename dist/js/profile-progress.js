// Character XP (milestones) and moral titles (current karma). Legacy faction rank is separate.
const levelXp=[0,140,320,550,840,1180,1560,1970,2410,2880,3390,3940,4530,5160,5830,6540,7290,8080,8910,9780];
export const MORAL_TIERS=[
 {level:2,karma:8,hero:'Aspirant du Bien',villain:'Aspirant du Mal'},
 {level:4,karma:28,hero:'Protecteur du Léman',villain:'Ombre du Léman'},
 {level:7,karma:50,hero:'Gardien du Léman',villain:'Seigneur de l’Ombre'},
 {level:10,karma:75,hero:'Héros du Bien',villain:'Héros du Mal'},
];
const PATHS=[
 ['campagne',180,'Histoire de Lausanne'],['récit',175,'Récit de la Riviera'],['saga',210,'Actes des super-héros'],
 ['arrivée',135,'Carnet de Leïla'],['annexe',90,'Missions annexes'],['riviera',105,'Quêtes de quartier'],
 ['casino',110,'Enquêtes de la Riviera'],['sport',50,'Défis sportifs'],['course',65,'Premières courses'],
 ['pilotage',110,'Podiums et victoires sur asphalte'],['exploration',80,'Exploration'],['aviation',90,'Défis aériens'],['cargaison',230,'Cargaison fantôme'],
];
const XP=Object.fromEntries(PATHS.map(([key,n])=>[key,n]));
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const keys=o=>obj(o)?Object.keys(o):[];
const clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
const kOf=s=>Number.isFinite(s.sup?.karma)?Math.round(clamp(s.sup.karma,-100,100)):0;
function cleanKey(v){return (typeof v==='string'||Number.isSafeInteger(v))&&/^[\w-]{1,70}$/.test(String(v))?String(v):null;}
function record(s){
 if(!s.phone)return null;
 let p=s.phone.heroProgress;
 if(!obj(p)||p.version!==1){ p=s.phone.heroProgress={version:1,earned:{},decisions:{},ignoreRiviera:[]}; }
 if(!obj(p.earned))p.earned={};
 if(!obj(p.decisions))p.decisions={};
 if(!Array.isArray(p.ignoreRiviera))p.ignoreRiviera=[];
 return p;
}
export function startProfile(s,riv,continued){
 if(!s.phone)return;
 if(!continued){
  s.phone.heroProgress={version:1,earned:{},decisions:{},ignoreRiviera:(Array.isArray(riv?.done)?riv.done:[]).map(cleanKey).filter(Boolean)};
 }
 return syncProfile(s,riv);
}
export function syncProfile(s,riv={}){
 const p=record(s);if(!p)return {added:0};
 let added=0;
 const enroll=(type,id)=>{
  const k=cleanKey(id);if(!k)return;
  const key=type+':'+k;
  if(Object.hasOwn(p.earned,key))return;
  p.earned[key]=1;added+=XP[type];
 };
 const list=(type,a,filter=()=>true)=>{if(Array.isArray(a))for(const id of a)if(filter(id))enroll(type,id);};
 const u=s.sup||{},f=s.phone||{},w=s.waterfront||{};
 list('campagne',s.mission?.done);
 list('annexe',s.side?.done?.map(x=>typeof x==='string'?'side-'+x:x));
 list('annexe',u.annexes?.done);
 list('récit',riv.done,id=>!p.ignoreRiviera.includes(cleanKey(id)));
 list('arrivée',u.arr?.done);
 for(let i=1;i<=clamp(Number.isSafeInteger(u.story?.bossBeat)?u.story.bossBeat:0,0,24);i++)enroll('saga',i);
 for(const k of keys(f.rivieraAction))if(f.rivieraAction[k]===true)enroll('riviera',k);
 for(const k of keys(s.venues?.quests))if(['hero','villain'].includes(s.venues.quests[k]))enroll('casino',k);
 for(const k of keys(w.parks))if(w.parks[k]?.paid===true)enroll('sport',k);
 for(const k of keys(u.act?.rec))if(Number.isFinite(u.act.rec[k])&&u.act.rec[k]>0)enroll('course',k);
 if(w.quest==='done')enroll('exploration','plaque');
 if(w.dock?.rewarded||w.dock?.paid||w.dock?.done)enroll('exploration','escales');
 if(f.nightCup?.podium)enroll('pilotage','premier-podium');
 if(f.nightCup?.win)enroll('pilotage','premiere-victoire');
 const air=f.toledoAir;
 if(air?.lastLanding)enroll('aviation','premier-vol');
 if(air?.routeCompleted)enroll('aviation','tour-riviera');
 if(air?.lavauxPhoto)enroll('aviation','photo-lavaux');
 if(air?.cargo?.state==='done'&&['police','keep'].includes(air.cargo.end))enroll('cargaison','cargaison-fantome');
 return {added};
}
export function profileView(s){
 const p=s.phone?.heroProgress,counts={};
 let xp=0;
 for(const k of keys(p?.earned)){const n=k.indexOf(':'),type=k.slice(0,n);if(n<=0||p.earned[k]!==1||!Object.hasOwn(XP,type))continue;xp+=XP[type];counts[type]=(counts[type]||0)+1;}
 let at=0;while(at+1<levelXp.length&&levelXp[at+1]<=xp)at++;
 const level=at+1, base=levelXp[at], next=levelXp[at+1]??null;
 const karma=kOf(s),force=Math.abs(karma),pole=force<MORAL_TIERS[0].karma?'neutral':karma>0?'hero':'villain';
 const tier=MORAL_TIERS.findLastIndex(t=>level>=t.level&&force>=t.karma);
 const rank=tier>=0?MORAL_TIERS[tier][pole]:'Novice';
 return {level,xp,base,next,karma,pole,tier,rank,counts,percent:next===null?100:Math.floor((xp-base)*100/(next-base))};
}
const RIVIERA_KARMA={
 serment:{honneur:8,business:-7},vigneron:{police:6,exil:0},nina:{police:5,taupe:-3},
 loup:{police:6,exil:2},luna:{police:5,grace:4},cedric:{recrue:-5,exil:0},
 anna:{alliance:-4,lac:-8},roi:{police:6,indic:-4},chapelier:{police:6,exil:1},final:{justice:12,lac:-12},
};
export function moralDelta(key,value){
 const list=Object.hasOwn(RIVIERA_KARMA,key)?RIVIERA_KARMA[key]:null;
 return list&&Object.hasOwn(list,value)?list[value]:null;
}
export function applyMoralChoice(s,key,value,save){
 const d=moralDelta(key,value), p=record(s);
 if(d===null||!p||!s.sup||Object.hasOwn(p.decisions,key))return null;
 const old=s.sup.karma;
 p.decisions[key]=value;s.sup.karma=clamp((Number.isFinite(old)?old:0)+d,-100,100);
 try{if(save())return s.sup.karma-(Number.isFinite(old)?old:0);}catch{}
 delete p.decisions[key];s.sup.karma=old;return null;
}
const ch=v=>v>0?'+'+v:String(v);
export function profilePanel(s){
 const v=profileView(s), more=MORAL_TIERS[v.tier+1];
 const via=v.pole==='hero'?'Voie du Bien':v.pole==='villain'?'Voie du Mal':'Voie indécise';
 const table=MORAL_TIERS.map((t,i)=>`<li class="${i===v.tier?'current':''}"><b>Niv. ${t.level} · ±${t.karma}</b><span>${t.hero}</span><span>${t.villain}</span></li>`).join('');
 const count=PATHS.filter(([k])=>v.counts[k]).map(([k,x,name])=>`<li><span>${name}</span><b>${v.counts[k]*x} XP</b></li>`).join('');
 return `<section class="hero-profile" data-pole="${v.pole}">
 <div class="hero-profile-head"><small>${via}</small><h3>${v.rank}</h3><b>NIVEAU ${v.level}</b></div>
 <div class="hero-profile-meter"><span>${v.xp.toLocaleString('fr-CH')} XP</span><span>${v.next===null?'Niveau maximum':(v.next-v.xp)+' XP avant le niveau '+(v.level+1)}</span></div>
 <div class="hero-profile-track" role="meter" aria-label="Progression vers le niveau suivant" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v.percent}"><i style="width:${v.percent}%"></i></div>
 <div class="hero-profile-k"><span>Mal</span><b>Karma ${ch(v.karma)}</b><span>Bien</span></div>
 <div class="hero-profile-axis" role="meter" aria-label="Karma" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="${v.karma}"><i style="left:${(v.karma+100)/2}%"></i></div>
 <p>${more?'Prochain palier moral : niveau '+more.level+' et karma +'+more.karma+' (Bien) ou −'+more.karma+' (Mal).':'Rang ultime atteint. Tes prochaines décisions peuvent toujours changer ta voie.'}</p>
 <ol class="hero-profile-ladder">${table}</ol>
 <h4>Expérience gagnée</h4>${count?'<ul class="hero-profile-earned">'+count+'</ul>':'<p>Termine une mission ou un défi pour gagner tes premiers XP.</p>'}
 <p>Chaque objectif compte une seule fois. L’XP ne redescend pas ; le rang moral suit les actes du personnage, pas le bouton Héros / Vilain.</p></section>`;
}
