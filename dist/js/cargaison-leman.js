import {pactPrize} from './family-pacts.js';
// Fictional mission on the compressed aviation map; no real flight/security procedures.
export const CARGO_TITLE='Cargaison fantôme';
export const cargoRecord=s=>s.phone?.toledoAir?.cargo;
export const CARGO_END={
 police:{karma:9,gain:850,result:'Caisse remise à la police · +850 CHF · +9 réputation'},
 keep:{karma:-10,gain:1600,result:'Caisse conservée · +1’600 CHF · −10 réputation'}
};
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function newChase(){return {phase:'roll',time:0,hold:0,plane:null,range:Infinity};}
export function chaseStep(c,f,dt){
 if(c.phase==='secured'||c.phase==='failed')return c;
 if(!f.air){if(c.phase==='chase')c.phase='failed';return c;}
 if(!c.plane){
   c.phase='chase';const h=f.heading+.25;
   c.plane={x:f.x+Math.sin(h)*82,y:Math.max(10,f.y+10),z:f.z-Math.cos(h)*82,h,v:20};
 }
 c.time+=dt;
 const q=c.plane;
 const steer = c.time<7 ? .14 : c.time<22 ? .37 : c.time<40 ? -.09 : .30;
 q.h=wrap(q.h+steer*dt);
 q.v=20+Math.min(3,c.time*.12);
 q.x+=Math.sin(q.h)*q.v*dt;q.z-=Math.cos(q.h)*q.v*dt;
 const targetY=19+7*Math.min(1,c.time/12)+4*Math.sin(c.time*.13);
 q.y+=(targetY-q.y)*dt*.44;
 c.range=Math.hypot(q.x-f.x,q.y-f.y,q.z-f.z);
 c.relative=wrap(Math.atan2(q.x-f.x,-(q.z-f.z))-f.heading);
 c.alt=Math.round(q.y-f.y);
 // Proximity is an arcade trigger, not a mechanical capture or real procedure.
 if(c.range<=57)c.hold+=dt;else c.hold=Math.max(0,c.hold-dt*1.5);
 if(c.hold>=1.6)c.phase='secured';else if(c.time>65)c.phase='failed';
 return c;
}
export function secureCargo(s,commit){
 if(!s.phone||cargoRecord(s))return false;
 const old=s.phone.toledoAir;
 s.phone.toledoAir={...old,cargo:{state:'secured'}};
 try{if(commit())return true;}catch{}
 if(old===undefined)delete s.phone.toledoAir;else s.phone.toledoAir=old;
 return false;
}
export function resolveCargo(s,end,commit,debit,superState){
 if(cargoRecord(s)?.state!=='secured'||!Object.hasOwn(CARGO_END,end)||!Array.isArray(s.ledger))return null;
 const base=CARGO_END[end],gain=end==='keep'?pactPrize(s,'night',base.gain):base.gain;
 const d=gain===base.gain?base:{...base,gain,result:'Caisse conservée · +'+gain.toLocaleString('fr-CH')+' CHF · Pacte de l’Ombre · −10 réputation'},old=s.phone.toledoAir,life=s.sup,oldMoney=s.money,length=s.ledger.length;
 const sup=superState(),oldK=sup.karma;
 try{
   debit(d.gain,CARGO_TITLE+' · '+(end==='police'?'remise à la police':'cargaison conservée'));
   sup.karma=clamp((Number.isFinite(oldK)?oldK:0)+d.karma,-100,100);
   s.phone.toledoAir={...old,cargo:{state:'done',end,crate:end==='keep',gain,result:d.result}};
   if(commit())return d;
 }catch{}
 s.phone.toledoAir=old;s.money=oldMoney;s.ledger.length=length;s.sup=life;sup.karma=oldK;
 return null;
}
