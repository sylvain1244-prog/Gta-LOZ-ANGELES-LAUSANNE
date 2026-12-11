import {pactPrize} from './family-pacts.js';
import {supState} from './powers.js';
import {CARGO_TITLE,cargoRecord,CARGO_END,newChase,chaseStep,secureCargo,resolveCargo} from './cargaison-leman.js';
import {THREE, renderer, TOUCH} from './core.js';
import {S,addMoney} from './game.js';
import {makeHuman,animate} from './human.js';
import {buildAviationWorld} from './aviation-world.js';
import {buildAircraft} from './aviation-models.js';
import {AIRFIELDS,FLEET,FLIGHT_ROUTE,makeFlight,stepFlight,approach,purchaseAircraft} from './aviation-flight.js';

let A, world, cam, ui, session;
const gates=[];
const portalCache=new WeakMap(), pos=new THREE.Vector3(), look=new THREE.Vector3();
const fmt=new Intl.NumberFormat('fr-CH'), validKeys=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyZ','KeyS','KeyA','KeyQ','KeyD','KeyE','KeyC','KeyL','KeyG','KeyP','Space','Escape']);
let home=null;
export const aviationActive=()=>!!session;
export const aviationPoi=()=>home?[home]:[];
function buildGates(){
 for(const gate of FLIGHT_ROUTE){
  const g=new THREE.Group();g.position.set(gate.x,gate.y,gate.z);g.rotation.y=Math.PI/2;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(10,.34,7,42),new THREE.MeshBasicMaterial({color:0xf5d286,transparent:true,opacity:.82}));g.add(ring);
  for(let i=0;i<4;i++){const notch=new THREE.Mesh(new THREE.SphereGeometry(.64,6,5),ring.material);notch.position.set(Math.cos(i*Math.PI*.5)*10,Math.sin(i*Math.PI*.5)*10,0);g.add(notch);}
  g.visible=false;world.add(g);gates.push(g);
 }
}
function portal(x,z,y,city,group){
 const g=new THREE.Group();
 g.position.set(x,y,z);
 const mk=(geo,col)=>new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:col}));
 const ring=mk(new THREE.RingGeometry(.88,1.03,24).rotateX(-Math.PI/2),0xe0c587);
 ring.position.y=.1;g.add(ring);
 const c=document.createElement('canvas');c.width=512;c.height=128;const cx=c.getContext('2d');
 if(cx){
   cx.fillStyle='#142535';cx.fillRect(0,0,512,128);cx.strokeStyle='#d7be83';cx.lineWidth=5;cx.strokeRect(3,3,506,122);
   cx.fillStyle='#f3ebda';cx.font='bold 34px system-ui';cx.fillText('✈  AUTO-TOLEDO AVIATION',22,53);
   cx.fillStyle='#9ad9e5';cx.font='600 25px system-ui';cx.fillText(city==='villeneuve'?'NAVETTE POUR BEX':'NAVETTE POUR LA BLÉCHERETTE',22,96);
   const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
   const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex}));sprite.scale.set(5,1.25,1);sprite.position.y=2;g.add(sprite);
 }
 group.add(g);
 return {id:'aviation_'+city,x,y,z,t:'✈',col:'#7261aa',name:city==='villeneuve'?'Cargaison fantôme · Navette Bex':'Navette aviation · La Blécherette',big:true};
}
export function initAviation(api,group,at){
 A=api;
 if(!at)return;
 const q=A.snapToWalk(at.x+11,at.z+12);
 if(Number.isFinite(q.x)&&Number.isFinite(q.z)&&Number.isFinite(q.y))home=portal(q.x,q.z,q.y,'lausanne',group);
}
function regional(sc){
 if(!sc||!['ouchy','villeneuve'].includes(sc.id))return null;
 if(portalCache.has(sc))return portalCache.get(sc);
 const q=sc.id==='ouchy'?[45,-58]:[sc.spawn.x,sc.spawn.z];
 let hit=null;
 if(!Number.isFinite(q[0])||!Number.isFinite(q[1]))return null;
 outer:for(const r of sc.id==='ouchy'?[0,3,6,9,12]:[10,13,16,21,27,32])for(let i=0;i<16;i++){
  const a=i*Math.PI/8,x=q[0]+Math.cos(a)*r,z=q[1]+Math.sin(a)*r,y=sc.floor(x,z);
  if(!Number.isFinite(y)||sc.hAt?.(x,z)<.28||sc.riv&&!sc.riv.free(x,z))continue;
  if(sc.id==='villeneuve'&&(sc.map?.icons||[]).some(p=>Math.hypot(p.x-x,p.z-z)<5))continue;
  if((sc.solids||[]).some(s=>s.poly?(({p})=>{let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;})({p:s.poly}):s.r?Math.hypot(s.x-x,s.z-z)<s.r+1:Math.abs(s.x-x)<s.hw+1&&Math.abs(s.z-z)<s.hd+1))continue;
  hit=portal(x,z,y,sc.id,sc.g);break outer;
 }
 portalCache.set(sc,hit);if(hit&&sc.map?.icons)sc.map.icons.push(hit);return hit;
}
export function tickAviationPortal(sc){
 const q=sc?regional(sc):home,p=A?.pl;
 if(q&&p&&!p.car&&!p.fly&&!A.inside()&&!A.busyUI()&&Math.abs(p.y-q.y)<3&&Math.hypot(p.x-q.x,p.z-q.z)<3.4)
   A.prompt('<b>E</b> navette · '+(sc?.id==='villeneuve'?'Bex · Cargaison fantôme':'La Blécherette'),()=>openAviation(sc?.id==='villeneuve'?'bex':'lausanne'));
}
const isOwned=id=>id==='school'||(Array.isArray(S.phone?.toledoAir?.owned)&&S.phone.toledoAir.owned.includes(id));
const styles=`
#avi-ui{position:fixed;inset:0;z-index:300;pointer-events:none;font:600 15px system-ui;color:#f3f5f9;touch-action:none}
body.avi-active #touch,body.avi-active #hud,body.avi-active #prompt,body.avi-active #tmenu{visibility:hidden}
#avi-ui button{cursor:pointer;pointer-events:auto;min-height:44px;padding:8px 12px;border-radius:9px;border:1px solid #a7baca7d;background:#142538f2;color:#fff;font:700 14px system-ui;touch-action:none}
#avi-ui button:focus-visible{outline:2px solid #ffe3a6}#avi-ui button:disabled{opacity:.48}#avi-ui [hidden]{display:none!important}
#avi-head{position:absolute;top:max(10px,env(safe-area-inset-top));left:12px;right:12px;display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
#avi-brand,#avi-read,#avi-hint{padding:9px 12px;border-radius:9px;background:#0c182be8;border:1px solid #f2ca7970;text-shadow:0 1px 2px #000}
#avi-brand small{display:block;color:#f5d99b;letter-spacing:.11em;font-size:10px}#avi-read{margin:0;text-align:center;min-width:110px;font-variant-numeric:tabular-nums}
#avi-hint{position:absolute;top:max(68px,calc(env(safe-area-inset-top) + 55px));left:50%;transform:translateX(-50%);max-width:calc(100% - 24px);width:max-content;text-align:center;font-size:13px}
#avi-act,#avi-flight-actions{position:absolute;bottom:max(13px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;justify-content:center;gap:6px;width:max-content;max-width:98vw;flex-wrap:wrap}
#avi-stick{touch-action:none;pointer-events:auto;position:absolute;bottom:max(19px,env(safe-area-inset-bottom));left:max(14px,env(safe-area-inset-left));width:106px;height:106px;border-radius:50%;border:1px solid #e5d095a0;background:#142438a8;display:grid;place-items:center}
#avi-stick i{width:41px;height:41px;background:#ecce82;border-radius:50%;pointer-events:none;box-shadow:0 0 16px #171610}
#avi-cockpit{position:absolute;bottom:0;left:0;right:0;height:21%;border-radius:49% 49% 0 0 / 25% 25% 0 0;background:radial-gradient(ellipse at center,#283542 14%,#0e161e 80%);border-top:3px solid #45515c;box-shadow:0 -3px 18px #0008;display:flex;gap:10px;align-items:center;justify-content:center;color:#a5f5ed;font:700 15px monospace}
#avi-cockpit span{border:2px solid #576879;background:#081518;padding:9px;border-radius:10px}
#avi-power{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(19px,env(safe-area-inset-bottom));display:grid;gap:8px}
#avi-ui.mobile #avi-flight-actions{bottom:max(131px,calc(env(safe-area-inset-bottom) + 117px))}
#avi-menu{pointer-events:auto;position:absolute;top:26%;right:14px;width:min(340px,calc(100vw - 28px));max-height:68%;overflow:auto;touch-action:pan-y;background:#0d1c2cf2;border:1px solid #d8bd8190;border-radius:15px;padding:16px;box-sizing:border-box}
#avi-menu p{margin:8px 0;color:#e1e9f1;font-weight:500;line-height:1.43}#avi-menu strong{font-size:21px}#avi-menu small{color:#f5d99b}
#avi-menu button{margin:6px 4px 0 0}#avi-menu .avi-primary{background:#e5c789;color:#122133}
@media(max-height:480px){#avi-menu{top:23%;max-height:73%;padding:10px;width:min(300px,46vw)}#avi-menu p{margin:4px 0;font-size:13px}#avi-menu strong{font-size:17px}#avi-ui button{font-size:12px}}
`;
function bootUI(){
 if(ui)return;
 const css=document.createElement('style');css.textContent=styles;document.head.append(css);
 ui=document.createElement('section');ui.id='avi-ui';ui.hidden=true;ui.classList.toggle('mobile',TOUCH);
 ui.innerHTML='<div id="avi-cockpit" hidden><span></span><span></span></div><div id="avi-head"><div id="avi-brand"><small>AUTO-TOLEDO AVIATION</small><span></span></div><output id="avi-read"></output><button data-air="exit">Retour en ville</button></div><div id="avi-hint" role="status"></div><div id="avi-act"><button data-air="club">Parler à l’instructrice</button></div><div id="avi-flight-actions"><button data-air="view">Cockpit</button><button data-air="pause">Pause</button><button data-air="land">Atterrissage assisté</button><button data-air="photo">Photo</button><button data-air="park" hidden>Descendre</button><button data-air="cargo-retry" hidden>Relancer la poursuite</button></div><div id="avi-stick" aria-label="Joystick de pilotage"><i></i></div><div id="avi-power"><button data-hold="gas">Gaz +</button><button data-hold="brake">Frein −</button></div><div id="avi-menu" hidden></div>';
 document.body.append(ui);
 ui.addEventListener('click',e=>{const b=e.target.closest('[data-air]');if(b)act(b.dataset.air);});
 const stick=el('avi-stick');let pointer=null;
 const move=e=>{if(!session||pointer!==e.pointerId)return;const r=stick.getBoundingClientRect(),a=Math.max(-1,Math.min(1,(e.clientX-r.left-r.width/2)/(r.width*.42))),b=Math.max(-1,Math.min(1,(e.clientY-r.top-r.height/2)/(r.height*.42)));session.sx=a;session.sy=-b;stick.firstElementChild.style.transform='translate('+a*25+'px,'+b*25+'px)';};
 stick.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;stick.setPointerCapture?.(pointer);move(e);};stick.onpointermove=move;
 const release=e=>{if(pointer!==e.pointerId)return;pointer=null;if(session)session.sx=session.sy=0;stick.firstElementChild.style.transform='';};
 stick.onpointercancel=stick.onpointerup=stick.onlostpointercapture=release;
 for(const b of ui.querySelectorAll('[data-hold]')){
   b.onpointerdown=e=>{if(session){e.preventDefault();b.setPointerCapture?.(e.pointerId);session[b.dataset.hold]=1;}};
   b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>{if(session)session[b.dataset.hold]=0;};
 }
 addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();if(session?.flight)session.paused=true;}});
}
const el=id=>ui.querySelector('#'+id);
function clear(){if(session){session.keys.clear();session.sx=session.sy=session.gas=session.brake=0;el('avi-stick').firstElementChild.style.transform='';}}
const angle=(x,z)=>Math.atan2(x,-z);
export function aviationKey(e,down){
 if(!session)return false; if(!validKeys.has(e.code))return true;
 e.preventDefault();if(down)session.keys.add(e.code);else session.keys.delete(e.code);
 if(down&&!e.repeat){const m={Escape:'escape',KeyE:'use',KeyC:'view',KeyL:'land',KeyG:'photo',KeyP:'pause'};if(m[e.code])act(m[e.code]);}
 return true;
}
function info(s){session.note=s;session.noteTime=4;}
export function openAviation(field){
 if(session||S.state!=='play'||!AIRFIELDS[field])return;
 try{
  if(!world){world=buildAviationWorld(THREE);buildGates();cam=new THREE.PerspectiveCamera(63,innerWidth/innerHeight,.16,2700);}
  bootUI();A.commitPosition();A.releaseAll();document.exitPointerLock?.();
  const human=makeHuman({...S.look});world.add(human.g);
  session={field,world,human,keys:new Set(),sx:0,sy:0,gas:0,brake:0,view:false,offer:0,menu:false};
  setWalk(field);S.state='aviation';ui.hidden=false;document.body.classList.add('avi-active');
 }catch(e){if(session)world?.remove(session.human.g);session=null;if(ui)ui.hidden=true;document.body.classList.remove('avi-active');S.state='play';A.toast('Le hangar est indisponible.',true);console.warn('aviation',e);}
}
function disposeModel(model){
 if(!model)return;
 world.remove(model);
 const ge=new Set(),ma=new Set();model.traverse(o=>{if(o.geometry)ge.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>ma.add(m));});
 // Model builder may pool materials/geometry across calls; its disposal contract is optional.
 if(model.userData.ownsResources){ge.forEach(g=>g.dispose());ma.forEach(m=>m.dispose());}
}
function dropModel(){disposeModel(session.model);session.model=null;}
function dropTarget(){disposeModel(session.target);session.target=null;}
function setWalk(field){
 dropModel();dropTarget();const s=session,q=AIRFIELDS[field];s.chase=null;
 s.field=field;s.flight=null;s.view=false;s.menu=false;s.look=0;s.paused=false;s.landedSaved=false;
 s.x=q.x-39;s.z=q.z+85;s.human.g.visible=true;s.human.g.position.set(s.x,0,s.z);
 const npc=makeHuman({skin:2,hair:2,hairCol:1,outfit:1,shoes:1}); if(s.npc)world.remove(s.npc.g);
 if(s.police)world.remove(s.police.g);s.police=null;
 npc.g.position.set(q.x-44,0,q.z+67);npc.g.rotation.y=0;world.add(npc.g);s.npc=npc;
 if(field==='bex'&&cargoRecord(S)?.state==='secured'){s.police=makeHuman({skin:4,hair:1,hairCol:0,outfit:4,shoes:1});s.police.g.position.set(q.x-36,0,q.z+68.8);world.add(s.police.g);}
 cam.position.set(s.x,5.2,s.z+7);clear();
 if(field==='lake'){s.human.g.visible=false; npc.g.visible=false;}
}
function close(){
 if(!session)return;
 dropModel();dropTarget();world.remove(session.human.g);world.remove(session.npc?.g);if(session.police)world.remove(session.police.g);
 clear();session=null;ui.hidden=true;document.body.classList.remove('avi-active');S.state='play';
 // The save remains at the original city portal, never a mid-air or story checkpoint.
 A.commitPosition();
}
function launch(id){
 if(!Object.hasOwn(FLEET,id)||!isOwned(id))return;
 const s=session, field=FLEET[id].water?'lake':s.field==='bex'?'bex':'lausanne';
 dropModel();s.model=buildAircraft(THREE,id);world.add(s.model);
 s.flight=makeFlight(id,field);s.testDock=field;s.menu=false;s.paused=false;s.view=false;s.landedSaved=false;
 s.human.g.visible=false;s.npc.g.visible=false;clear();
 cam.position.set(s.flight.x,5.4,s.flight.z+18);
 info('Mets les gaz, puis pousse le joystick vers le haut pour décoller.');
}
const available=()=>Object.keys(FLEET);
function renderMenu(){
 const s=session;const menu=el('avi-menu');menu.hidden=!s.menu;if(!s.menu)return;
 if(s.field==='bex'&&s.missionMenu){
  const c=cargoRecord(S);
  const close='<button data-air="club">Fermer</button>',catalog='<button data-air="catalog">Voir le catalogue</button>';
  menu.innerHTML=c?.state==='secured'
   ? '<small>VILLENEUVE · DÉCISION</small><p><strong>Cargaison fantôme</strong></p><p>Maëlle a mis la caisse sous clé. La policière Lina Marat attend ton choix.</p><button class="avi-primary" data-air="cargo-police">Remettre à la police · +850 CHF</button><button data-air="cargo-keep">Garder la caisse · +'+pactPrize(S,'night',1600).toLocaleString('fr-CH')+' CHF</button>'+close
   : c?.state==='done' ? '<small>CARGAISON FANTÔME · TERMINÉE</small><p>'+(c.result||CARGO_END[c.end]?.result||'Décision sauvegardée.')+'</p>'+catalog+close
   : '<small>MAËLLE · BRIEFING DE VILLENEUVE</small><p><strong>Cargaison fantôme</strong></p><p>Un avion suspect transporte une cargaison illégale. Décolle dans le jet prêté, rattrape son signal et maintiens le contact dans le cercle. Pas besoin de tirer ni de toucher l’avion.</p><button class="avi-primary" data-air="cargo-start">Décoller pour la poursuite</button>'+catalog+close;
  return;
 }
 const list=available(),id=list[s.offer],m=FLEET[id],owned=isOwned(id);
 menu.innerHTML=`<small>MAËLLE · INSTRUCTRICE / CONSEILLÈRE</small><p>« Le premier vol est offert. Prends l’Écolier ou viens voir les appareils du hangar. »</p><strong>${m.name}</strong><p>${m.description}</p><small>${owned?'Disponible dans ta flotte':fmt.format(m.price)+' CHF en jeu'} · ${s.offer+1}/${list.length}</small><div><button data-air="prev" aria-label="Appareil précédent">‹</button><button data-air="next" aria-label="Appareil suivant">›</button><button class="avi-primary" data-air="fly">${owned?'Prendre les commandes':'Essai gratuit'}</button>${!owned?`<button data-air="buy">${s.confirm?'Confirmer l’achat':'Acheter'}</button>`:''}<button data-air="club">Fermer</button></div>`;
}
function previewModel(){
 const s=session;if(s.flight)return;
 dropModel();const id=available()[s.offer],q=AIRFIELDS[s.field];
 s.model=buildAircraft(THREE,id);world.add(s.model);s.model.position.set(q.x-22,0,q.z+65);s.model.rotation.y=.7;
}
function launchTrial(id){
 // Trial flights reuse the same geometry and physics, without a permanent purchase.
 const s=session, field=FLEET[id].water?'lake':s.field==='bex'?'bex':'lausanne';
 dropModel();s.model=buildAircraft(THREE,id);world.add(s.model);
 s.flight=makeFlight(id,field);s.flight.trial=true;s.testDock=field;s.menu=false;s.paused=false;s.view=false;s.landedSaved=false;s.human.g.visible=s.npc.g.visible=false;
 clear();cam.position.set(s.flight.x,5.4,s.flight.z+18);info('Vol d’essai · aucune somme débitée.');
}
function showPhoto(){
 if(!session.flight)return;
 const f=session.flight,gate=FLIGHT_ROUTE[1],atLavaux=f.air&&Math.hypot(f.x-gate.x,f.y-gate.y,f.z-gate.z)<130;
 renderer.render(world,cam);
 try{
   renderer.domElement.toBlob(blob=>{if(!blob)return;const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='Les-Ailes-du-Leman.jpg';a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);},'image/jpeg',.90);
 }catch{}
 if(atLavaux&&S.phone){const old=S.phone.toledoAir;S.phone.toledoAir={...old,lavauxPhoto:true};if(!A.commitPosition()){S.phone.toledoAir=old;info('Photo capturée · défi non sauvegardé.');}else info('Défi photo de Lavaux validé.');}
 else info('Photo de vol capturée.');
}
function act(op){
 const s=session;if(!s)return;const f=s.flight;
 if(op==='exit'){close();return;}
 if(op==='cargo-start'&&s.menu&&s.field==='bex'&&!cargoRecord(S)){
   launchTrial('jet');s.chase=newChase();s.flight.trial=false;info(CARGO_TITLE+' · Décolle pour rejoindre le signal.');renderMenu();return;
 }
 if(op==='cargo-retry'&&s.chase?.phase==='failed'&&!cargoRecord(S)){
   dropTarget();launchTrial('jet');s.chase=newChase();s.flight.trial=false;info('Nouvelle tentative · rejoins le signal orange.');return;
 }
 if(op==='catalog'&&s.menu){s.missionMenu=false;previewModel();renderMenu();return;}
 if((op==='cargo-police'||op==='cargo-keep')&&s.menu&&s.field==='bex'&&s.missionMenu){
   const d=resolveCargo(S,op.slice(6),()=>A.commitPosition(),addMoney,supState);
   info(d?d.result:'Décision non sauvegardée. Aucun changement appliqué.');renderMenu();return;
 }
 if(op==='escape'){if(s.menu){s.menu=false;dropModel();renderMenu();}else if(f){s.paused=!s.paused;clear();}else close();return;}
 if(op==='pause'&&f){s.paused=!s.paused;clear();return;}
 if(op==='view'&&f){s.view=!s.view;return;}
 if(op==='photo')return showPhoto();
 if(op==='land'&&f){
   if(f.assist){f.assist=false;info('Assistance coupée.');return;}
   const id=s.chase?.phase==='secured'?'bex':FLEET[f.id].water?'lake':f.x>340?'bex':'lausanne';
   if(approach(f,id))info('Approche : '+AIRFIELDS[id].name+' · retouche pour reprendre la main');else info('L’aide s’active une fois en vol.');
   return;
 }
 if(op==='park'&&f?.phase==='parked'){
   const cargo=s.chase?.phase==='secured'&&f.lastField==='bex';
   setWalk(f.lastField==='lake'?'lausanne':f.lastField);
   if(cargo){s.menu=true;s.missionMenu=true;renderMenu();info('Choisis le sort de la caisse.');}
   else info(f.lastField==='lake'?'Retour à terre · La Blécherette.':'Bien posé. Retour au hangar.');
   return;
 }
 if(op==='use'&&f?.phase==='parked')return act('park');
 if(op==='club'||op==='use'){
   if(f)return;
   if(!s.menu&&!s.near){info('Avance jusqu’à Maëlle, au bureau du hangar.');return;}
   s.menu=!s.menu;s.confirm=false;s.missionMenu=s.menu&&s.field==='bex';if(s.menu&&!s.missionMenu)previewModel();else dropModel();renderMenu();return;
 }
 if(!s.menu)return;
 const list=available(), id=list[s.offer];
 if(op==='next'||op==='prev'){s.offer=(s.offer+list.length+(op==='next'?1:-1))%list.length;s.confirm=false;previewModel();}
 if(op==='fly'){if(isOwned(id))launch(id);else launchTrial(id);renderMenu();return;}
 if(op==='buy'){
   if(!s.confirm){s.confirm=true;info('Prix : '+fmt.format(FLEET[id].price)+' CHF fictifs.');}
   else{s.confirm=false;info(purchaseAircraft(S,id,()=>A.commitPosition(),addMoney)?'Appareil ajouté à ta flotte.':S.money<FLEET[id].price?'Ton solde est insuffisant.':'Aucun débit : achat indisponible.');}
 }
 renderMenu();
}
function flightGroundRecord(f){
 const s=session;if(!s.landedSaved&&f.phase==='parked'&&f.hasFlown&&S.phone){
   s.landedSaved=true;const prev=S.phone.toledoAir;
   S.phone.toledoAir={...prev,lastLanding:f.lastField,routeCompleted:!!prev?.routeCompleted||f.route===FLIGHT_ROUTE.length};
   if(!A.commitPosition()){S.phone.toledoAir=prev;info('Posé. La progression de vol n’a pas été sauvegardée.');}
   else info(f.route===FLIGHT_ROUTE.length?'Circuit de la Riviera validé !':'Atterrissage réussi · '+AIRFIELDS[f.lastField].name);
 }
}
export function frameAviation(dt){
 const s=session;if(!s)return;
 const f=s.flight, q=AIRFIELDS[s.field],key=(...a)=>Number(a.some(k=>s.keys.has(k)));
 if(f){
   if(!s.paused)stepFlight(f,{turn:s.sx||key('ArrowRight','KeyD')-key('ArrowLeft','KeyA','KeyQ'),pitch:s.sy||key('ArrowUp')-key('ArrowDown'),throttle:s.gas||key('KeyW','KeyZ'),brake:s.brake||key('KeyS','Space'),manual:false},dt);
   if(f.phase==='reset'){
     const n=makeFlight(f.id,s.testDock);n.trial=f.trial;s.flight=n;clear();info('Retour au point de départ · garde le cap dans l’axe de la piste.');cam.position.set(n.x,5,n.z+19);
   }
   const v=s.flight;
   if(s.chase&&!s.paused){
     const c=s.chase;
     if(f!==v&&c.phase!=='secured'){dropTarget();s.chase=newChase();info('Poursuite relancée · redécolle de Bex.');}
     else {
       const prior=c.phase;chaseStep(c,v,dt);
       if(c.phase==='chase'&&c.plane){
         if(!s.target){
           s.target=buildAircraft(THREE,'school');world.add(s.target);
           const beacon=new THREE.Mesh(new THREE.TorusGeometry(8,.36,7,32),new THREE.MeshBasicMaterial({color:0xffa83c,depthTest:false}));
           beacon.position.y=2.4;s.target.add(beacon);
         }
         const q=c.plane;s.target.position.set(q.x,q.y,q.z);s.target.rotation.y=-q.h;
         for(const p of s.target.userData.props||[])p.rotation.z+=dt*34;
       }
       if(c.phase==='secured'&&prior!=='secured'){
         if(secureCargo(S,()=>A.commitPosition())){dropTarget();info('Cargaison récupérée. Reviens à Bex avec le bouton Atterrissage assisté.');}
         else{c.phase='chase';c.hold=0;info('Sauvegarde indisponible. Maintiens le contact pour réessayer.');}
       }else if(c.phase==='failed'&&prior!=='failed'){dropTarget();info('Contact perdu. Reviens au hangar pour réessayer.');}
     }
   }
   s.model.position.set(v.x,v.y,v.z);s.model.rotation.order='YXZ';s.model.rotation.set(v.pitch,-v.heading,-v.bank);
   for(const p of s.model.userData.props||[])p.rotation.z+=dt*(1+v.power*42+v.v*.14);
   const sn=Math.sin(v.heading),cs=Math.cos(v.heading);
   pos.set(v.x-sn*(s.view?-.92:16),v.y+(s.view?2.08:5.4),v.z+cs*(s.view?-.92:16));
   look.set(v.x+sn*38,v.y+(s.view?v.pitch*35:2),v.z-cs*38);
   s.model.visible=!s.view;
   cam.position.lerp(pos,Math.min(1,dt*(s.view?17:4.8)));cam.lookAt(look);
   flightGroundRecord(v);
 }else{
   const dx=s.sx||key('ArrowRight','KeyD')-key('ArrowLeft','KeyA','KeyQ'),dz=s.sy||key('ArrowUp','KeyW','KeyZ')-key('ArrowDown','KeyS');
   const walking=!!(dx||dz)&&!s.menu, v=walking?5.5*dt/Math.max(1,Math.hypot(dx,dz)):0;
   const trialX=Math.min(q.x-16,Math.max(q.x-57,s.x+dx*v)),trialZ=Math.min(q.z+105,Math.max(q.z+63.4,s.z-dz*v));
   const free=(x,z)=>{const cx=x-q.x,cz=z-q.z;return !(cz<77.6&&cz>62.5&&(Math.abs(cx+50)<.65||Math.abs(cx+30)<.65||Math.abs(cx+44)<1.95&&Math.abs(cz-67)<.78));};
   if(free(trialX,s.z))s.x=trialX;
   if(free(s.x,trialZ))s.z=trialZ;
   s.human.g.position.set(s.x,0,s.z);if(walking)s.human.g.rotation.y=angle(-dx,-dz);
   animate(s.human,walking?'walk':'idle',dt);animate(s.npc,'idle',dt);if(s.police)animate(s.police,'idle',dt);
   s.near=(s.police&&Math.hypot(s.x-(q.x-36),s.z-(q.z+68.8))<5)||Math.hypot(s.x-(q.x-44),s.z-(q.z+67))<5;
   if(s.menu&&s.model){const x=q.x-22,z=q.z+65;s.model.rotation.y+=dt*.28;pos.set(x-8,5,z+13);look.set(x,1.6,z);}
   else{pos.set(s.x,4.3,s.z+7.8);look.set(s.x,1.45,s.z-1.8);}
   cam.position.lerp(pos,Math.min(1,dt*5));cam.lookAt(look);
 }
 s.noteTime=(s.noteTime||0)-dt;
 const current=s.flight;
 for(let i=0;i<gates.length;i++)gates[i].visible=!!(current?.air&&!s.chase&&i===current.route);
 el('avi-cockpit').hidden=!current||!s.view;
 const name=current?FLEET[current.id].name:q.name;
 setText(el('avi-brand').lastElementChild,name);
 const read=el('avi-read');read.hidden=!current;
 if(current){setText(read,Math.round(current.v*3.6)+' km/h · '+Math.round(current.y)+' m · '+Math.round(current.power*100)+' %');if(s.view){const a=el('avi-cockpit').children;setText(a[0],Math.round(current.v*3.6)+' KM/H');setText(a[1],Math.round(current.y)+' M');}}
 el('avi-act').hidden=!!current||s.menu||!s.near;el('avi-flight-actions').hidden=!current;
 el('avi-power').hidden=!TOUCH||!current;el('avi-stick').hidden=!TOUCH||s.menu;
 const p=ui.querySelector('[data-air=park]');p.hidden=current?.phase!=='parked';
 ui.querySelector('[data-air=cargo-retry]').hidden=s.chase?.phase!=='failed';
 setText(ui.querySelector('[data-air=pause]'),s.paused?'Reprendre':'Pause');
 setText(ui.querySelector('[data-air=view]'),s.view?'Vue arrière':'Cockpit');
 setText(ui.querySelector('[data-air=land]'),current?.assist?'Couper l’aide':'Atterrissage assisté');
 const h=current?.phase==='parked'?'Posé · touche Descendre ou E.':current?.assist?'Approche assistée : '+AIRFIELDS[current.assist].name:current?.air?(FLIGHT_ROUTE[current.route]?'Balise suivante : '+FLIGHT_ROUTE[current.route].name:'Riviera franchie · pose l’appareil'):(TOUCH?'Maintiens Gaz +, joystick vers le haut.':'W/Z : gaz · S : frein · flèches : pilotage · L : approche');
 const c=s.chase;
 const way=c?.phase==='chase'?[c.relative<-.17?'◀':c.relative>.17?'▶':'▲',Math.round(c.range)+' m',Math.abs(c.alt)>5?(c.alt>0?'monte '+c.alt+' m':'descends '+(-c.alt)+' m'):null,'contact '+Math.min(100,Math.floor(c.hold/1.6*100))+' %',Math.max(0,Math.ceil(65-c.time))+' s'].filter(Boolean).join(' · '):c?.phase==='failed'?'Contact perdu · relance la poursuite ou pose-toi.':c?.phase==='secured'&&!current.assist&&current.phase!=='parked'?'Caisse sécurisée · pose-toi à Bex.':null;
 setText(el('avi-hint'),s.paused?'Vol en pause · P ou Échap pour reprendre':s.noteTime>0?s.note:current?(way||h):s.near?'E ou bouton : parler à Maëlle':TOUCH?'Avance vers le comptoir avec le joystick.':'Avance vers le comptoir avec les flèches ou ZQSD.');
 if(cam.aspect!==innerWidth/innerHeight){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();}
 world.userData.tick?.(performance.now()/1000);
 renderer.render(world,cam);
}
function setText(el,t){if(el.textContent!==t)el.textContent=t;}
