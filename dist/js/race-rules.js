import {pactPrize} from './family-pacts.js';
// Arcade racing on fictional closed circuits. No public-road routes or real cash.
export const PRIZES={street:[2800,1500,750],club:[1600,900,450]};
export const racePrizes=(s,mode)=>PRIZES[mode].map(n=>mode==='street'?pactPrize(s,'night',n):n);
export const RIVALS=[
 {name:'Inès S.',model:'at_alpine_a110',color:0x77deee,pace:31.4},
 {name:'Nino R.',model:'fd_mustang',color:0x954cec,pace:31.0},
 {name:'Léa M.',model:'arancio_x',color:0xdf7543,pace:32.5},
 {name:'Dario N.',model:'ford_gt_3d',color:0xeee5bf,pace:30.7},
 {name:'Mina V.',model:'c8_z06_3d',color:0xcf3f72,pace:29.2},
];
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v)), dig=v=>Number.isFinite(v)?clamp(v,0,3):0;
export function raceSetup(model,t={}){
 const max=clamp(Number(model?.maxV)||42,24,85);
 return {engine:dig(t.mot),brakes:dig(t.fr),tires:dig(t.pn),speed:39+(max-24)*.095+dig(t.mot)*1.45,acc:10.7+dig(t.mot)*1.35,braking:14+dig(t.fr)*2.4,grip:1+dig(t.pn)*.085};
}
export function createRace(track,mode,setup,number=1){
 const cars=[{id:'player',name:'Toi',s:-12,lane:3.4,speed:0,finish:null,boost:24}];
 for(const [i,r] of RIVALS.entries()){
   cars.push({...r,id:'r'+i,s:-2.5-Math.floor(i/2)*4.7,laneTarget:i%2?3.4:-3.4,lane:i%2?3.4:-3.4,speed:0,finish:null});
 }
 return {track,mode,setup,number,cars,elapsed:0,start:3,phase:'countdown',laps:2,order:[],result:null};
}
const bendAt=(r,s)=>Math.abs(r.track.sample(s,0).bend)||0;
const cornerSpeed=(b,g=1)=>clamp(Math.sqrt(20*g/Math.max(.005,b)),18.5,53);
const limitAhead=(r,s,g)=>Math.min(cornerSpeed(bendAt(r,s),g),cornerSpeed(bendAt(r,s+14),g)+1.7,cornerSpeed(bendAt(r,s+27),g)+4.0);
function position(r){
 return [...r.cars].sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||b.s-a.s||a.id.localeCompare(b.id));
}
function participantStep(r,c,input,dt){
 if(c.finish!==null){c.speed=Math.max(0,c.speed-5*dt);c.s+=c.speed*dt;return;}
 const player=c.id==='player', bend=r.track.sample(c.s,0).bend||0;
 let b=0,g=0,steer=0, boost=false;
 if(player){
   steer=clamp(input.steer||0,-1,1);g=input.gas?1:0;b=input.brake?1:0;
   const limit=limitAhead(r,c.s,r.setup.grip);
   const safe=cornerSpeed(Math.abs(bend),r.setup.grip);
   boost=!!(input.boost&&c.boost>1&&c.speed>15&&Math.abs(bend)<.026);
   if(boost)c.boost=Math.max(0,c.boost-dt*20);
   else if(g&&c.speed>14&&Math.abs(bend)>.013&&c.speed<limit+1)c.boost=Math.min(100,c.boost+dt*13);
   const slide=Math.sign(bend)*clamp((c.speed-safe-1)*.36,0,4.9);
   const lat=steer*(2.8+c.speed*.102)*r.setup.grip-slide;
   c.lane+=lat*dt;
   if(Math.abs(c.lane)>7.22){c.speed=Math.max(0,c.speed-dt*15);c.lane=clamp(c.lane,-7.22,7.22);}
   // Braking for corners conserves more speed than letting tyres scrub.
   const over=Math.max(0,c.speed-limit);
   const scrub=Math.min(11,Math.max(0,over-2)*1.20);
   const top=r.setup.speed+(boost?9:0);
   c.speed=clamp(c.speed+((r.setup.acc+(boost?11:0))*g*(1-(c.speed/(top+2))**3)-.45-b*r.setup.braking-scrub)*dt,0,top);
   c.turn=steer;
 }else{
   const i=Number(c.id.slice(1)),wave=Math.sin(r.elapsed*.38+i*1.25);
   const nearby=r.cars.some(o=>o!==c&&o.finish===null&&o.s>c.s+.5&&o.s<c.s+9&&Math.abs(o.lane-c.lane)<2);
   const off=nearby?(c.lane>0?-2.4:2.4):0;
   const target=clamp(c.laneTarget+Math.sin(c.s*.045+i)*1.5+off,-5.8,5.8);
   c.lane+=(target-c.lane)*Math.min(1,dt*1.75);
   const pace=c.pace+(r.mode==='club'?-.6:0)+wave*.9;
   const preferred=Math.min(pace,limitAhead(r,c.s,1.03+i*.02)+.4);
   c.speed=clamp(c.speed+clamp((preferred-c.speed)*3.4,-13,8.0+i*.25)*dt,0,45);
   c.turn=clamp((target-c.lane)*.2,-1,1);
   b=c.speed>preferred+1?1:0;
 }
 c.braking=!!b;
 // Car-to-car contacts slow the following entry; no pushing across scenery.
 const threat=r.cars.find(o=>o!==c&&o.finish===null&&o.s>c.s+.15&&o.s<c.s+3.9&&Math.abs(o.lane-c.lane)<1.65);
 if(threat&&c.speed>threat.speed){c.speed=Math.max(0,c.speed-Math.min(20,(c.speed-threat.speed)*3)*dt);c.close=true;}else c.close=false;
 const old=c.s,finish=r.track.length*r.laps;
 c.s+=c.speed*dt*clamp(1+c.lane*bend,.78,1.20);
 if(c.s>=finish)c.finish=r.elapsed-dt+dt*clamp((finish-old)/(c.s-old||1),0,1);
}
export function stepRace(r,input,dt){
 dt=clamp(dt,0,.05);
 if(r.phase==='done')return r;
 if(r.phase==='countdown'){r.start=Math.max(0,r.start-dt);if(r.start===0)r.phase='race';return r;}
 r.elapsed+=dt;
 for(const c of r.cars)participantStep(r,c,input,dt);
 r.order=position(r);
 const p=r.cars[0], cutoff=Math.max(105,r.track.length*r.laps/13+24);
 const all=r.cars.every(c=>c.finish!==null);
 if(all||r.elapsed>=cutoff||(p.finish!==null&&r.elapsed>p.finish+16)){
   r.phase='done';r.result={rank:p.finish===null?0:r.order.indexOf(p)+1,time:p.finish,order:r.order.map(c=>({name:c.name,time:c.finish,id:c.id}))};
 }
 return r;
}
export const runningOrder=position;
export function saveRaceResult(s,r,trackId,commit,credit){
 const rank=r?.result?.rank, time=r?.result?.time, mode=r?.mode, n=r?.number, purse=Object.hasOwn(PRIZES,mode)?racePrizes(s,mode):null;
 if(r?.phase!=='done'||!Number.isInteger(rank)||rank<1||rank>6||!Number.isFinite(time)||!Number.isSafeInteger(n)||!purse||!s.phone||!Array.isArray(s.ledger)||!/^[a-z0-9-]{1,42}$/.test(trackId))return null;
 const old=s.phone.nightCup??{}, seq=old.seq||0;if(n!==seq+1)return null;
 const gain=purse[rank-1]??0,money=s.money,len=s.ledger.length,prev=s.phone.nightCup;
 const best=old.records?.[trackId];
 s.phone.nightCup={...old,seq:n,podium:!!old.podium||rank<=3,win:!!old.win||rank===1,records:{...old.records,[trackId]:{time:best?.time?Math.min(best.time,time):time,rank:Math.min(best?.rank??7,rank)}},last:{rank,time,trackId,gain}};
 try{if(gain)credit(gain,'Course '+(mode==='street'?'clandestine':'officielle')+' · '+rank+'/6');if(commit())return {gain,rank};}catch{}
 s.money=money;s.ledger.length=len;if(prev===undefined)delete s.phone.nightCup;else s.phone.nightCup=prev;return null;
}
