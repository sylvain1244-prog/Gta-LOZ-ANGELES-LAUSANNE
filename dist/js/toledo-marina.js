// Auto-Toledo Nautique · concessions du Léman. Ne change ni les traversées ni l’histoire.
import {THREE} from './core.js';
import {S,addMoney} from './game.js';
import {boats} from './toledo-marina-fleet.js';

const ports=['ouchy','vevey','montreux','villeneuve'];
const shades=[0x34657a,0x527669,0x72515e,0x8a6645];
const TOKEN='toledo-marina';
const byId=new Map(boats.map(b=>[b.id,b]));
let A, session=null, closeTime=0;
const callouts=new WeakMap();
const cash=n=>new Intl.NumberFormat('fr-CH').format(n);
const inside=(p,x,z)=>{
 let ok=false;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,b]=p[i],[u,v]=p[j];
  if((b>z)!==(v>z) && x<(u-a)*(z-b)/(v-b)+a)ok=!ok;
 }
 return ok;
};
const seg=(x,z,a,b)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
};
function safe(sc,x,z){
 const y=sc.floor?.(x,z), h=sc.hAt?.(x,z);
 if(!Number.isFinite(y)||!Number.isFinite(h)||h<.28||sc.riv&&!sc.riv.free(x,z))return false;
 if((sc.solids||[]).some(s=>{
   if(Number.isFinite(s.y0)&&Number.isFinite(s.top)&&(y+.8<s.y0||y+.8>s.top))return false;
   if(s.poly)return [[x,z],[x-.9,z],[x+.9,z],[x,z-.9],[x,z+.9]].some(([a,b])=>inside(s.poly,a,b));
   if(!Number.isFinite(s.x)||!Number.isFinite(s.z))return false;
   return s.r?Math.hypot(x-s.x,z-s.z)<s.r+.95:Math.abs(x-s.x)<s.hw+.95&&Math.abs(z-s.z)<s.hd+.95;
 }))return false;
 return true;
}
export function marinaSite(sc){
 if(!sc||!ports.includes(sc.id))return null;
 const C=sc.riv, anchor=sc.id==='ouchy'?[-54,-2.1]:(C?.boatAt||sc.landmarks?.debarcadere||C?.P?.debarcadere||C?.P?.port||sc.landmarks?.port);
 if(!anchor)return null;
 const [ax,az]=anchor;
 const segments=[];
 for(const r of sc.roadsD||[]){
   const foot=/^(foot|path|pedestrian|steps|track|cycleway)/.test(r.k||'');
   for(let j=1;j<(r.p||[]).length;j++){
    const a=r.p[j-1],b=r.p[j];
    if(Math.min(a[0],b[0])>ax+74||Math.max(a[0],b[0])<ax-74||Math.min(a[1],b[1])>az+74||Math.max(a[1],b[1])<az-74)continue;
    segments.push([a,b,foot]);
   }
 }
 let best=null;
 for(let radius=sc.id==='ouchy'?0:10;radius<=45;radius+=2.5)for(let i=0;i<20;i++){
  const t=i*Math.PI/10, x=ax+radius*Math.cos(t),z=az+radius*Math.sin(t);
  if(!safe(sc,x,z))continue;
  const y=sc.floor(x,z), blocked=(C?.givers||[]).some(p=>Math.hypot(x-p.x,z-p.z)<6);
  if(blocked)continue;
  let drive=120, walk=120;
  for(const [a,b,foot] of segments){
    const d=seg(x,z,a,b);if(foot)walk=Math.min(walk,d);else drive=Math.min(drive,d);
  }
  if(drive<5 || sc.id!=='ouchy'&&walk<1.9)continue;
  const dist=sc.id==='ouchy'?radius:radius+Math.min(walk,24)*.43+(walk===120?7:0);
  if(!best||dist<best.score)best={x,z,y,score:dist};
  if(sc.id==='ouchy'&&radius===0&&best)return best;
 }
 return best;
}
const boatsOwned=(s=S)=>Array.isArray(s.phone?.toledoBoats)?s.phone.toledoBoats.filter(id=>byId.has(id)):[];
export function buyMarinaBoat(s,id,commit,debit){
 const b=byId.get(id), owned=boatsOwned(s);
 if(!b)return {ok:false,message:'Ce bateau n’est pas au catalogue.'};
 if(owned.includes(id))return {ok:false,message:'Ce bateau figure déjà dans ta collection.'};
 if(!Number.isFinite(s.money)||s.money<b.price)return {ok:false,message:'Solde insuffisant : '+cash(b.price)+' CHF.'};
 if(!s.phone)return {ok:false,message:'Portefeuille indisponible.'};
 const prior=s.phone.toledoBoats, money=s.money, ledger=s.ledger.length;
 try{
  debit(-b.price,'Auto-Toledo Nautique · '+b.name);
  s.phone.toledoBoats=[...owned,id];
  if(commit())return {ok:true,message:b.name+' ajouté à ta collection nautique.'};
 }catch{}
 s.money=money;s.ledger.length=ledger;
 if(prior===undefined)delete s.phone.toledoBoats;else s.phone.toledoBoats=prior;
 return {ok:false,message:'Sauvegarde indisponible. Aucun CHF débité.'};
}
function markerFor(sc){
 if(callouts.has(sc))return callouts.get(sc);
 const q=marinaSite(sc);
 callouts.set(sc,q);
 if(!q)return null;
 const id='toledo_marina_'+sc.id, name='Auto-Toledo Nautique · '+(sc.id==='ouchy'?'Ouchy':sc.name);
 const sign=document.createElement('canvas');sign.width=512;sign.height=154;
 const c=sign.getContext('2d');
 if(c){
  const accent='#'+shades[ports.indexOf(sc.id)].toString(16);
  c.fillStyle='#112732';c.fillRect(3,3,506,148);c.strokeStyle='#dfc384';c.lineWidth=5;c.strokeRect(4,4,504,146);
  c.fillStyle=accent;c.fillRect(16,16,92,122);c.textAlign='center';c.fillStyle='#f4e5c9';c.font='43px Georgia';c.fillText('AT',62,89);
  c.textAlign='left';c.font='700 40px Georgia';c.fillText('AUTO-TOLEDO',123,67);
  c.fillStyle='#b4d7dc';c.font='700 24px system-ui';c.fillText('NAUTIQUE  ·  VISITER',125,109);
  const t=new THREE.CanvasTexture(sign);t.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:true,transparent:true,depthWrite:false}));
  sp.scale.set(4.7,1.42,1);sp.position.set(q.x,q.y+2.15,q.z);sc.g.add(sp);
 }
 if(sc.map?.icons&&!sc.map.icons.some(i=>i.id===id))sc.map.icons.push({id,x:q.x,z:q.z,t:'🚤',col:'#286478',name,big:true});
 return q;
}
export const toledoMarinaOpen=()=>!!session;
function ledger(op,msg,extra={}){
 if(!session)return;
 session.frame.contentWindow?.postMessage({type:TOKEN,channel:session.channel,op,cash:S.money,owned:boatsOwned(),...extra,message:msg},location.origin);
}
export function closeToledoMarina(){
 if(!session)return;
 const {dialog}=session;session=null;
 dialog.close?.();dialog.remove();
 closeTime=performance.now()+650;
 if(S.state==='toledo-marina')S.state='play';
 document.getElementById('c')?.focus?.({preventScroll:true});
}
function visit(sc){
 if(session||S.state!=='play')return;
 document.exitPointerLock?.();A.releaseAll?.();
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','Concession nautique Auto-Toledo');
 dialog.style.cssText='border:0;padding:0;margin:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:#0d1c24;color:#f5ecd9;overflow:hidden;position:fixed;inset:0;z-index:2500';
 const head=document.createElement('div');
 head.style.cssText='height:56px;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;background:#142630;box-sizing:border-box;font:700 15px system-ui;border-bottom:1px solid #58727a';
 const title=document.createElement('span');title.textContent='Auto-Toledo Nautique · '+(sc.id==='ouchy'?'Ouchy':sc.name);
 const close=document.createElement('button');close.type='button';close.textContent='Retour au quai';close.style.cssText='color:#15222a;background:#ead09a;border:0;border-radius:8px;padding:0 12px;min-height:40px;cursor:pointer;white-space:nowrap;font-weight:700';
 close.addEventListener('click',closeToledoMarina);head.append(title,close);dialog.append(head);
 const frame=document.createElement('iframe');frame.title='Catalogue nautique, visite à bord';
 frame.style.cssText='height:calc(100% - 56px);width:100%;border:0;display:block;background:#0d1c24';
 frame.setAttribute('referrerpolicy','same-origin');
 const channel=(globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now());
 const url=new URL('../games/toledo-nautique.html',import.meta.url);url.searchParams.set('v',channel);url.searchParams.set('port',String(ports.indexOf(sc.id)));
 session={dialog,frame,channel,last:0};S.state='toledo-marina';
 frame.addEventListener('load',()=>{if(session?.frame===frame){ledger('ledger');frame.contentWindow?.focus();}});
 frame.src=url.href;dialog.append(frame);document.body.append(dialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();closeToledoMarina();});
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
}
export function initToledoMarina(api){
 if(A)return;
 A=api;
 window.addEventListener('message',e=>{
  const m=e.data;
  if(!session||e.origin!==location.origin||e.source!==session.frame.contentWindow||m?.type!==TOKEN||m.channel!==session.channel)return;
  if(m.op==='hello'){ledger('ledger');return;}
  if(m.op==='close'){closeToledoMarina();return;}
  if(m.op!=='buy'||S.state!=='toledo-marina'||!Number.isSafeInteger(m.request)||m.request<=session.last||typeof m.id!=='string')return;
  session.last=m.request;
  const r=buyMarinaBoat(S,m.id,A.commitPosition,addMoney);ledger('result',r.message,{request:m.request,ok:r.ok});
 });
}
export function tickToledoMarina(sc){
 if(!A||!sc||!ports.includes(sc.id))return false;
 const q=markerFor(sc),p=A.pl;
 if(!q||session||performance.now()<closeTime||S.state!=='play'||p.car||p.fly||A.inside?.()||A.busyUI?.()||Math.hypot(q.x-p.x,q.z-p.z)>2.15||Math.abs(p.y-q.y)>2.0)return false;
 A.prompt('<b>E</b> Auto-Toledo Nautique · visiter les bateaux',()=>visit(sc));return true;
}
