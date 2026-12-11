// Riviera, missions secondaires fictives et compactes sur le réseau piéton existant.
import {THREE} from './core.js';
import {addMoney} from './game.js';
import {makeHuman,animate} from './human.js';
import {label} from './trains.js';

export const RIVIERA_ACTION={
 vevey:[
  {id:'fruits',npc:'Nora',job:'Livreuse du marché',title:'Le dernier panier',mode:'course',range:[.03,.42],time:48,award:140,
   briefing:'Récupère les tickets des trois étals avant la fermeture. Reste à pied et franchis les balises ambre dans l’ordre.',
   stops:['Borne des étals','Ticket du fleuriste','Dernier panier']},
  {id:'balises',npc:'Élias',job:'Gardien du quai',title:'Balises dans la brume',mode:'service',range:[.45,.96],time:74,award:185,
   briefing:'Deux balises de promenade se sont éteintes. Rallume-les, puis contrôle la dernière lampe témoin.',
   stops:['Relancer la première balise','Relancer la seconde balise','Valider la lampe témoin']},
 ],
 montreux:[
  {id:'rappel',npc:'Mina',job:'Régisseuse du festival',title:'Le rappel de minuit',mode:'cadence',range:[.15,.7],time:72,award:210,
   briefing:'Le spectacle commence bientôt. Aux trois régies, reste une seconde sur le repère avant de valider le signal.',
   stops:['Tester le retour scène','Relancer le projecteur','Valider le dernier signal']},
 ],
 villeneuve:[
  {id:'port',npc:'Loris',job:'Capitainerie',title:'Le signal du vieux port',mode:'service',range:[.04,.47],time:70,award:180,
   briefing:'Le port attend un bateau de secours dans le jeu. Remets les trois signaux du quai en service.',
   stops:['Réarmer le repère du bourg','Activer le fanal du quai','Confirmer le signal du port']},
  {id:'retour',npc:'Selma',job:'Mécanicienne du bourg',title:'Retour au bourg',mode:'relais',range:[.63,.88],time:65,award:230,
   briefing:'Récupère mon boîtier près du quai, puis ramène-le sans manquer les deux témoins de passage. Tu finis devant moi.',
   stops:['Récupérer le boîtier','Passer le témoin bleu','Rapporter le boîtier à Selma']},
 ],
};
const CACHE=new WeakMap();
let active=null,hud=null;
const meshM=new THREE.MeshBasicMaterial({color:0xf5ca73,transparent:true,opacity:.87,depthWrite:false});
const glowM=new THREE.MeshBasicMaterial({color:0xf5ca73,transparent:true,opacity:.21,depthWrite:false,side:THREE.DoubleSide});
const gearG=new THREE.OctahedronGeometry(.34),ringG=new THREE.RingGeometry(.68,1.15,24).rotateX(-Math.PI/2);
const beamG=new THREE.CylinderGeometry(.14,.6,2.3,10,1,true);
const colors={course:'#a7682c',service:'#377479',cadence:'#745386',relais:'#366393'};
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const into=(poly,x,z)=>{let v=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const [ax,az]=poly[i],[bx,bz]=poly[j];
 if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)v=!v;}return v;};
function valid(sc,x,z,r=.36){
 const y=sc.floor(x,z),h=sc.hAt?.(x,z);
 if(!Number.isFinite(y)||(sc.hAt&&(!Number.isFinite(h)||h<=.25))||(sc.riv?.free&&!sc.riv.free(x,z)))return false;
 return !(sc.solids||[]).some(o=>{
  if(Number.isFinite(o.y0)&&Number.isFinite(o.top)&&(y+.8<o.y0||y+.8>o.top))return false;
  if(o.poly){if(o.bb&&(x<o.bb[0]-r||x>o.bb[1]+r||z<o.bb[2]-r||z>o.bb[3]+r))return false;return [[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(([a,b])=>into(o.poly,a,b));}
  return o.r?Math.hypot(x-o.x,z-o.z)<o.r+r:Math.abs(x-o.x)<o.hw+r&&Math.abs(z-o.z)<o.hd+r;
 });
}
function onCarRoad(sc,x,z){
 for(const q of sc.roadsD||[]){
  if(!/^(primary|secondary|tertiary|residential|unclassified|service|living_street|trunk)/.test(q.k||''))continue;
  for(let i=1;i<q.p.length;i++){
   const [ax,az]=q.p[i-1],[bx,bz]=q.p[i],dx=bx-ax,dz=bz-az;
   const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
   if(Math.hypot(x-ax-t*dx,z-az-t*dz)<(q.w||4)*.53+.33)return true;
  }
 }
 return false;
}
function nearPoint(sc,p,accept,radii=[0,.8,1.6,2.6,4,6,8]){
 for(const r of radii)for(let i=0;i<(r?16:1);i++){
  const t=i*Math.PI/8,x=p.x+r*Math.cos(t),z=p.z+r*Math.sin(t),y=sc.floor(x,z);
  if(!valid(sc,x,z)||Math.abs(y-p.y)>1.05||!accept(x,z))continue;
  const n=Math.max(1,Math.ceil(r*2));let ok=true;
  for(let j=1;j<n;j++){let u=x+(p.x-x)*j/n,v=z+(p.z-z)*j/n,w=sc.floor(u,v);if(!valid(sc,u,v)||Math.abs(w-y)>1.05){ok=false;break;}}
  if(ok)return {x,z,y};
 }
 return null;
}
function pick(sc,ps,k,fn=()=>true,radii){
 const total=ps.at(-1).n, want=k*total;
 const i=ps.findIndex(p=>p.n>=want),b=ps[Math.max(0,i)],a=ps[Math.max(0,i-1)],t=b.n===a.n?0:(want-a.n)/(b.n-a.n);
 const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=sc.floor(x,z);
 const direct=nearPoint(sc,{x,z,y},fn,radii);
 if(direct)return direct;
 for(let v=0;v<ps.length;v++)for(const j of [i+v,i-v])if(ps[j]&&Math.abs(ps[j].n-want)<24){
  const p=nearPoint(sc,ps[j],fn,radii);if(p)return p;
 }
 return null;
}
export function planRivieraAction(sc){
 const defs=RIVIERA_ACTION[sc?.id],p=sc?.walk?.points;
 if(!defs||!p||p.length<2)return [];
 let n=0;const ps=p.map(([x,z],i)=>{if(i)n+=Math.hypot(x-p[i-1][0],z-p[i-1][1]);return {x,z,y:sc.floor(x,z),n};});
 if(n<23)return [];
 const taken=[];
 for(const q of defs){
  const [start,end]=q.range,len=(end-start)*n;
  const giver=pick(sc,ps,start,(x,z)=>!onCarRoad(sc,x,z)&&taken.every(k=>d(k.giver,{x,z})>8),[2,3.5,5,7,9,12]);
  if(!giver)continue;
  const ns=q.mode==='relais'?[end,end-(end-start)*.45,start]:[start+(end-start)*.27,start+(end-start)*.63,end];
  const steps=ns.map((t,i)=>q.mode==='relais'&&i===2?giver:pick(sc,ps,t,(x,z)=>!onCarRoad(sc,x,z)||q.mode==='course'));
  if(steps.some(x=>!x)||steps.some((p,i)=>i&&d(p,steps[i-1])<4.25))continue;
  taken.push({...q,giver,steps,limit:Math.max(q.time,Math.ceil((q.mode==='relais'?len*2:len)/2.9)+26)});
 }
 return taken;
}
function marker(g,p,txt,width=3.4,objective=false){
 const g0=new THREE.Group();g0.position.set(p.x,p.y,p.z);
 const ring=new THREE.Mesh(ringG,meshM);ring.position.y=.06;g0.add(ring);
 const shape=new THREE.Mesh(gearG,meshM);shape.position.y=1.65;g0.add(shape);
 const sign=label(txt,'#f8dec0','rgba(25,36,48,.88)',width);sign.position.y=2.11;g0.add(sign);
 let beam=null;if(objective){beam=new THREE.Mesh(beamG,glowM);beam.position.y=1.15;g0.add(beam);}g.add(g0);
 return {g:g0,shape,beam};
}
export function installRivieraAction(sc){
 if(CACHE.has(sc))return CACHE.get(sc);
 if(!sc.g||!sc.walk)return [];
 const plans=planRivieraAction(sc).map((q,i)=>{
  const model=makeHuman({skin:1+i,hair:i+1,hairCol:i+2,beard:0,build:1,outfit:[3,1,2][i%3],shoes:1});
  model.g.position.set(q.giver.x,q.giver.y,q.giver.z);sc.g.add(model.g);
  const sig=marker(sc.g,q.giver,q.npc+' · '+q.job,3.7);
  const markers=q.steps.map((p,j)=>{const k=marker(sc.g,p,String(j+1).padStart(2,'0')+' · '+q.stops[j],4.5,true);k.g.visible=false;return k;});
  const poi={id:'riviera-action-'+q.id,x:q.giver.x,z:q.giver.z,t:'❗',name:q.title+' · '+q.npc,col:colors[q.mode],big:true};
  if(sc.map?.icons)sc.map.icons.push(poi);
  return {...q,sc,model,sig,markers,poi};
 });
 sc.actionReserve=plans.flatMap(q=>[q.giver,...q.steps]);
 CACHE.set(sc,plans);
 return plans;
}
function ui(){
 if(hud)return hud;
 if(typeof document==='undefined')return null;
 hud=document.createElement('div');hud.id='riviera-action-progress';
 hud.style.cssText='position:fixed;z-index:13;top:max(7%,env(safe-area-inset-top));left:50%;transform:translateX(-50%);padding:7px 12px;max-width:42vw;border-radius:9px;border:1px solid #b78b596e;background:#142030e8;color:#f4dfad;text-align:center;font:600 clamp(11px,2vw,15px) system-ui;pointer-events:none';
 hud.setAttribute('aria-live','off');hud.hidden=true;document.body.append(hud);
 const css=document.createElement('style');css.textContent='body.avi-active #riviera-action-progress, body:has(#pause:not(.hidden),#bigmap:not(.hidden),#title:not(.hidden)) #riviera-action-progress{display:none}';
 document.head.append(css);return hud;
}
const done=(S,q)=>!!S.phone?.rivieraAction?.[q.id];
export function settleAction(S,q,save,debit=addMoney){
 if(done(S,q))return false;if(!S.phone||!Array.isArray(S.ledger))return false;
 const prev=S.phone.rivieraAction,m=S.money,n=S.ledger.length;
 try{debit(q.award,'Riviera · '+q.title);S.phone.rivieraAction={...prev,[q.id]:true};if(save())return true;}catch{}
 S.money=m;S.ledger.length=n;if(prev===undefined)delete S.phone.rivieraAction;else S.phone.rivieraAction=prev;
 return false;
}
function clear(){if(active){const q=active.q;for(const m of q.markers)m.g.visible=false;
 Object.assign(q.poi,{x:q.giver.x,z:q.giver.z,t:'❗',name:q.title+' · '+q.npc});active=null;
 }if(hud)hud.hidden=true;}
function near(p,q,rad){return !p.car&&!p.fly&&Math.abs(p.y-q.y)<2.1&&d(p,q)<rad;}
const begin=(q,A,S)=>{
 if(done(S,q))return;
 const start=()=>{if(!done(S,q)){clear();active={q,step:0,left:q.limit,hold:0,wait:0};A.toast(q.title+' · '+q.stops[0]);}};
 if(A.say)A.say([{who:q.npc,txt:q.briefing,col:'#f4ce7e'}],start);else start();
};
function advance(x,A,S){
 if(active!==x||x.wait>0)return;
 x.hold=0;x.wait=.35;
 if(x.step<x.q.steps.length-1){x.q.markers[x.step++].g.visible=false;A.toast(x.q.stops[x.step]);return;}
 if(settleAction(S,x.q,()=>A.commitPosition?.())){
  A.toast(x.q.title+' terminée · +'+x.q.award+' CHF');clear();
 }else A.toast('Sauvegarde indisponible : la récompense n’a pas été versée. Réessaie.',true);
}
export function tickRivieraAction(sc,A,S,dt){
 if(active&&sc!==active.q.sc){A.toast('Quête interrompue · reparle au personnage pour recommencer');clear();}
 if(!sc||!RIVIERA_ACTION[sc.id])return;
 const qs=installRivieraAction(sc),p=A.pl,busy=A.inside?.()||A.busyUI?.();
 for(const q of qs){
  const elapsed=performance.now()*.001;
  const completed=done(S,q);q.sig.g.visible=!completed;
  if(completed&&sc.map?.icons?.includes(q.poi))sc.map.icons.splice(sc.map.icons.indexOf(q.poi),1);
  if(!completed&&!sc.map?.icons?.includes(q.poi))sc.map?.icons?.push(q.poi);
  if(d(p,q.giver)<38){animate(q.model,busy&&near(p,q.giver,4)?'talk':'idle',dt);if(d(p,q.giver)<11)q.model.g.rotation.y=Math.atan2(p.x-q.giver.x,p.z-q.giver.z);}
  q.sig.shape.rotation.y=elapsed*1.35;q.sig.shape.position.y=1.68+Math.sin(elapsed*2.1)*.16;
 }
 if(busy){if(hud)hud.hidden=true;return;}
 if(!active){
  const q=qs.filter(q=>near(p,q.giver,3.5)).sort((a,b)=>d(p,a.giver)-d(p,b.giver))[0];
  if(q)A.prompt('<b>E</b> '+(done(S,q)?q.npc+' · mission terminée':q.npc+' · '+q.title),()=>done(S,q)?A.toast('« Merci pour ton aide ! »'):begin(q,A,S));
  return;
 }
 const x=active,q=x.q,g=q.steps[x.step],m=q.markers[x.step],close=near(p,g,q.mode==='course'?3.8:3.4);
 x.wait=Math.max(0,x.wait-dt);
 x.left-=dt;if(x.left<=0){A.toast('Temps écoulé · retourne voir '+q.npc,true);clear();return;}
 if(q.mode==='cadence')x.hold=close?Math.min(1,x.hold+dt):0;
 m.g.visible=true;m.shape.rotation.y+=2*dt;m.shape.position.y=1.65+Math.sin(performance.now()*.004)*.2;
 m.beam.scale.y=.9+Math.sin(performance.now()*.003)*.12+x.hold*.38;
 const h0=ui(), line=q.title+' · '+(x.step+1)+'/'+q.steps.length+' · '+Math.ceil(x.left)+' s · '+Math.ceil(d(p,g))+' m';
 if(h0){h0.hidden=false;if(h0.textContent!==line)h0.textContent=line;}
 q.poi.x=g.x;q.poi.z=g.z;q.poi.t='❗';q.poi.name=q.stops[x.step];
 if(!close)return;
 if(q.mode==='course'&&x.step<q.steps.length-1){advance(x,A,S);return;}
 if(q.mode==='cadence'&&x.hold<1){A.hint?.('Reste sur le repère jusqu’au signal');return;}
 A.prompt('<b>E</b> '+q.stops[x.step],()=>advance(x,A,S));
}
