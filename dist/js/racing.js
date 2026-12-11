import {advanceDrive} from './race-input.js';
import {prepareRaceCarVisual} from './race-car-finish.js';
import {groundShadow,trackArt} from './racing-art.js';
import {THREE,renderer,TOUCH} from './core.js';
import {MODELS,makeCar,engineAudio} from './vehicle.js';
import {S,addMoney} from './game.js';
import {TRACKS,buildRaceWorld} from './racing-tracks.js';
import {racePrizes,RIVALS,raceSetup,createRace,stepRace,runningOrder,saveRaceResult} from './race-rules.js';

let A, ui, session;
const c=new THREE.PerspectiveCamera(65,1,.16,1150), want=new THREE.Vector3(), look=new THREE.Vector3(),gaze=new THREE.Vector3();
const watch=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyZ','KeyA','KeyQ','KeyD','KeyS','Space','KeyC','Escape','KeyP']);
const f=new Intl.NumberFormat('fr-CH'), money=n=>f.format(n)+' CHF';
const tm=s=>Number.isFinite(s)?Math.floor(s/60)+':'+(s%60).toFixed(2).padStart(5,'0'):'–';
const carIds=()=>[...new Set(['fd_mustang',...(Array.isArray(S.phone?.garage)?S.phone.garage:[]),...(Array.isArray(S.phone?.garageOwned)?S.phone.garageOwned:[])])].filter(k=>Object.hasOwn(MODELS,k)&&!MODELS[k].bike);
const best=id=>S.phone?.nightCup?.records?.[id];
const tracks=mode=>TRACKS.filter(t=>!!t.street===(mode==='street'));
export const racingActive=()=>!!session;
export function initRacing(api){A=api;}
const css=`
body.race-active #touch,body.race-active #hud,body.race-active #prompt,body.race-active #tmenu,body.race-active #riviera-action-progress{visibility:hidden}
#race-ui{position:fixed;inset:0;z-index:330;pointer-events:none;touch-action:none;color:#f7f9fb;font:600 14px system-ui}
#race-ui[hidden],#race-ui [hidden]{display:none!important}
#race-ui button,#race-ui select{pointer-events:auto;min-height:44px;padding:8px 12px;border-radius:9px;border:1px solid #7588a0;background:#12243a;color:#fcfcff;font:700 14px system-ui;touch-action:none}
#race-ui button{cursor:pointer}#race-ui button:focus-visible,#race-ui select:focus-visible{outline:2px solid #fbd278;outline-offset:2px}
#race-ui button.main{color:#0c1b29;background:#ffd681;border-color:#ffdd9a}
#race-menu,#race-result{pointer-events:auto;touch-action:pan-y;overflow:auto;box-sizing:border-box;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:min(95vw,820px);max-height:92dvh;padding:18px;border-radius:16px;background:#101c2bf4;border:1px solid #4f677c;box-shadow:0 10px 55px #000a}
#race-menu h2,#race-result h2{margin:3px 0 10px;font:800 clamp(22px,4vw,34px)/1.05 system-ui;letter-spacing:-.03em}
.race-topline{display:flex;justify-content:space-between;align-items:center;gap:8px}.race-topline small{color:#ffe0a0;letter-spacing:.15em;text-transform:uppercase;font-size:11px}
.race-panel{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.9fr);gap:12px;margin-top:12px}
.race-panel div{min-width:0;padding:12px;background:#ffffff08;border:1px solid #ffffff20;border-radius:10px}
.race-panel label{display:block;color:#d0e4f4;margin-bottom:6px}.race-panel select{width:100%;min-width:0;touch-action:auto}
.race-panel p{color:#d6e3eb;margin:8px 0 0;line-height:1.36}
.race-menu-buttons{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.race-menu-buttons [aria-pressed=true]{border-color:#f0c773;color:#ffe2a5}
#race-hud{position:absolute;top:max(8px,env(safe-area-inset-top));left:12px;right:12px;display:flex;justify-content:space-between;align-items:flex-start;gap:9px}
.r-pod{padding:7px 10px;border:1px solid #68839e;border-radius:10px;background:#0c192ae9;min-width:100px}
.r-pod b{display:block;font-size:19px;line-height:1.09;color:#ffe1a0}.r-pod small{color:#d4e7f5}
#race-broadcast{position:absolute;left:50%;top:55%;transform:translateX(-50%);min-width:min(330px,85vw);max-width:91vw;padding:9px 15px 11px;background:linear-gradient(115deg,#0a1726f5,#1b3755ee);border:1px solid #6d9fb8a3;border-left:4px solid #f3c77a;border-radius:7px;color:#f8f6e9;text-align:left;text-shadow:0 1px 4px #000}
#race-broadcast b{display:block;font-size:clamp(17px,3.5vw,25px);line-height:1.1}#race-broadcast small{color:#f5d392;letter-spacing:.12em}
#race-state{position:absolute;top:32%;left:50%;transform:translateX(-50%);text-align:center;min-width:max-content;font-size:51px;color:#ffe29a;text-shadow:0 2px 18px #000}
#race-warning{position:absolute;top:77px;left:50%;transform:translateX(-50%);width:max-content;max-width:70vw;background:#331c14e8;border:1px solid #ffaa68;border-radius:8px;padding:6px 10px;color:#ffe3cb;text-align:center}
#race-controls{position:absolute;bottom:max(13px,env(safe-area-inset-bottom));left:14px;right:14px;display:flex;justify-content:space-between;gap:8px}
#race-controls div{display:flex;gap:7px}
#race-controls button{min-width:50px;min-height:51px;background:#12253adf}
#race-controls button[data-hold=gas]{border-color:#7ee4d6;color:#c6fff1}#race-controls button[data-hold=boost]{color:#ffdd94;border-color:#f8c474}
#race-controls button.held{background:#f2cd83;color:#08121d}
#race-result ol{padding:0;margin:9px 0;list-style:none}
#race-result li{display:grid;grid-template-columns:24px 1fr auto;gap:8px;padding:7px 9px;border-bottom:1px solid #a7bbd32d}
#race-result li.me{background:#f4cf8830;border-radius:6px}
#race-purse{color:#ffdf9b}
@media(max-height:390px){#race-menu,#race-result{padding:10px}#race-menu h2,#race-result h2{font-size:23px;margin-bottom:5px}.race-panel{margin-top:6px}.race-menu-buttons{margin-top:5px}.race-panel div{padding:7px}#race-result li{padding:4px 6px}}
@media(max-width:430px){.race-panel{grid-template-columns:1fr}#race-ui button,#race-ui select{font-size:12px}.r-pod{min-width:0;padding:6px}.r-pod b{font-size:16px}#race-controls{left:6px;right:6px}#race-controls button{padding:5px;min-width:40px}#race-warning{top:63px}}
#race-pause{pointer-events:auto;position:absolute;inset:0;display:grid;place-items:center;background:#07111a95}
#race-pause>div{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;padding:17px;background:#122035;border:1px solid #91adc3;border-radius:12px;max-width:90vw}
.race-guidance{margin:8px 0 0;color:#d3e4f0}.race-guidance strong{color:#ffe2a0}
#race-ui[data-assist=true] [data-hold=gas]{display:none}
#race-ui[data-phase=done] #race-hud{visibility:hidden}
#race-ui #race-controls{left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom))}
#race-ui #race-controls button{min-width:clamp(49px,8vw,76px);min-height:clamp(52px,15vh,72px);font-size:clamp(14px,2.4vw,19px);font-weight:800;border-radius:15px}
#race-ui #race-controls button.steer{font-size:25px}
#race-ui #race-controls div{gap:8px}
#race-ui #race-hud{left:max(10px,env(safe-area-inset-left));right:max(10px,env(safe-area-inset-right))}
#race-ui #race-hud button{font-size:12px;min-height:44px;padding:6px 8px}
#race-ui[data-assist=false] #race-controls div:last-child button{min-width:clamp(43px,7vw,60px)}
#race-ui .race-map{position:absolute;right:max(13px,env(safe-area-inset-right));top:max(62px,calc(env(safe-area-inset-top) + 58px));width:clamp(75px,14vw,110px);height:76px;padding:3px;border-radius:10px;background:#0d1a2bc9;border:1px solid #56748e88}
#race-ui .race-map path{fill:none;stroke:#94a8b9;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
#race-boost-meter{display:block;height:3px;border-radius:3px;margin-top:3px;background:#fff2;overflow:hidden}
#race-boost-meter i{background:#ffdb8e;width:0%;height:100%;display:block}
@media(max-height:335px){#race-ui #race-controls button{min-height:51px;font-size:13px}}
@media(max-width:435px){#race-ui #race-controls div{gap:5px}#race-ui #race-hud{gap:4px}#race-ui #race-hud button{padding:4px 6px}}

`;
function setupUI(){
 if(ui)return;
 const style=document.createElement('style');style.textContent=css;document.head.append(style);
 ui=document.createElement('section');ui.id='race-ui';ui.hidden=true;
 ui.innerHTML='<div id="race-menu"></div><div id="race-hud" hidden><div class="r-pod"><b id="race-rank"></b><small id="race-lap"></small></div><div class="r-pod"><b id="race-speed"></b><small id="race-boost"></small><span id="race-boost-meter"><i></i></span></div><div><button data-race="camera">Vue</button> <button data-race="map" aria-pressed="false">Carte</button> <button data-race="pause">Pause</button></div></div><svg id="race-map" class="race-map" viewBox="0 0 100 72" aria-label="Plan du circuit" hidden><path></path><g></g></svg><div id="race-state" role="status" hidden></div><div id="race-broadcast" hidden><small></small><b></b></div><div id="race-warning" hidden></div><div id="race-controls" hidden><div><button class="steer" data-hold="left" aria-label="Virer à gauche">◀</button><button class="steer" data-hold="right" aria-label="Virer à droite">▶</button></div><div><button data-hold="brake">Frein</button><button data-hold="boost">Boost</button><button data-hold="gas">Gaz</button></div></div><div id="race-pause" hidden><div><button class="main" data-race="pause">Reprendre</button><button data-race="menu">Abandonner et revenir aux circuits</button></div></div><div id="race-result" hidden></div>';
 document.body.append(ui);
 ui.addEventListener('click',e=>{const btn=e.target.closest('[data-race]');if(btn)act(btn.dataset.race);});
 ui.addEventListener('change',e=>{const what=e.target.dataset.pick;if(!session||!what)return;
   if(what==='track'&&tracks(session.mode).some(t=>t.id===e.target.value))session.trackId=e.target.value;
   if(what==='car'&&carIds().includes(e.target.value))session.car=e.target.value;
   renderMenu();
 });
 for(const b of ui.querySelectorAll('[data-hold]')){
   b.onpointerdown=e=>{if(!session)return;e.preventDefault();b.setPointerCapture?.(e.pointerId);session.touch[b.dataset.hold]=true;b.classList.add('held');};
   b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>{if(session)session.touch[b.dataset.hold]=false;b.classList.remove('held');};
 }
 addEventListener('blur',()=>{clear();if(session?.race?.phase==='race')session.paused=true;});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&session?.race){clear();session.paused=true;}});
}
const el=id=>ui.querySelector('#'+id);
const txt=(e,t)=>{if(e.textContent!==String(t))e.textContent=t;};
const toggle=(id,h)=>{el(id).hidden=h;};
const clear=()=>{
 if(session){session.keys.clear();session.touch={};}
 ui?.querySelectorAll('.held').forEach(b=>b.classList.remove('held'));
 engineAudio(false,0,0);
};
export function openRacing(mode='club'){
 if(session||!A||S.state!=='play'||A.dialogOpen())return false;
 const t=tracks(mode)[0];if(!t)return false;
 setupUI();A.prepare();document.exitPointerLock?.();
 const ids=carIds();if(!ids.length)return false;
 let saved='';try{saved=localStorage.getItem('loza-race-assist');}catch{}
 session={assist:saved?saved==='assist':TOUCH,showMap:false,mode,trackId:t.id,car:ids.find(id=>id!=='fd_mustang')||ids[0],keys:new Set(),touch:{},race:null,paused:false,cam:false,receipt:null};
 S.state='tuning-race';ui.hidden=false;document.body.classList.add('race-active');renderMenu();return true;
}
function renderMenu(){
 const {mode,trackId,car,assist}=session, m=MODELS[car], t=tracks(mode).find(x=>x.id===trackId);
 const tune=S.phone?.toledoTune?.[car]||{}, kit=raceSetup(m,tune), r=best(trackId), prize=racePrizes(S,mode);
 const select=(id,values,current)=>'<select data-pick="'+id+'">'+values.map(([k,n])=>'<option value="'+k+'"'+(current===k?' selected':'')+'>'+n+'</option>').join('')+'</select>';
 el('race-menu').innerHTML='<header class="race-topline"><small>LEMAN MOTORSPORT</small><button data-race="exit">Retour</button></header><h2>'+(mode==='club'?'Club officiel · Asphalte':'Coupe clandestine · Après minuit')+'</h2>'+
 '<div class="race-menu-buttons"><button data-race="club" aria-pressed="'+(mode==='club')+'">Club officiel · 10 tracés</button><button data-race="street" aria-pressed="'+(mode==='street')+'">Clandestine · 6 pilotes</button></div>'+
 '<div class="race-panel"><div><label>Tracé</label>'+select('track',tracks(mode).map(x=>[x.id,x.name]),trackId)+'<p>'+t.tagline+'</p><p>'+trackArt(t.style).detail+'</p>'+
 (r?'<p>Meilleure place : '+r.rank+'/6 · Meilleur chrono : '+tm(r.time)+'</p>':'')+
 '</div><div><label>Voiture</label>'+select('car',carIds().map(id=>[id,id==='fd_mustang'&&!S.phone?.garage?.includes(id)?MODELS[id].name+' · prêt gratuit':MODELS[id].name]),car)+
 '<p>Moteur '+kit.engine+'/3 · Freins '+kit.brakes+'/3 · Pneus '+kit.tires+'/3</p><p>Les réglages Auto-Toledo sont repris automatiquement.</p></div></div>'+
 '<p>Deux tours · six voitures · aucune mise. Primes fictives : 1er '+money(prize[0])+' · 2e '+money(prize[1])+' · 3e '+money(prize[2])+'.</p><p>'+(TOUCH?'Flèches sous le pouce gauche, frein et boost sous le pouce droit.':'Flèches : gaz, frein et direction · Espace : boost · C : caméra.')+'</p>'+
 '<div class="race-menu-buttons"><button data-race="assist" aria-pressed="'+assist+'">Assistée</button><button data-race="manual" aria-pressed="'+(!assist)+'">Manuelle</button><button class="main" data-race="start">Prendre le départ</button></div><p class="race-guidance">'+(assist?'<strong>Assistée :</strong> l’aide dose les gaz et le freinage. Tu choisis ta ligne et ton boost.':'<strong>Manuelle :</strong> tu doses les gaz, le frein et le boost.')+'</p>';
 toggle('race-menu',false);for(const id of ['race-hud','race-state','race-broadcast','race-warning','race-controls','race-result','race-map','race-pause'])toggle(id,true);
}
function releaseTrack(){
 const s=session;if(!s)return;
 if(s.karts)for(const k of s.karts){k.finishVisual?.dispose();s.env.world.remove(k.g);k.paint?.dispose?.();if(k.raceNeon){k.raceNeon.geometry.dispose();k.raceNeon.material.dispose();}}
 if(s.env){
  const geo=new Set(),mat=new Set(),textures=new Set();s.env.world.traverse(o=>{if(o.geometry)geo.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(v=>mat.add(v));});
  geo.forEach(g=>g.dispose());mat.forEach(m=>{for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose();});textures.forEach(t=>t.dispose());
 }
 s.env=s.karts=s.race=s.receipt=null;
}
function start(){
 const s=session;clear();
 try{
   releaseTrack();s.env=buildRaceWorld(THREE,s.trackId);
   if(!s.env?.world||!Number.isFinite(s.env.length)||s.env.length<100)throw Error('Tracé indisponible');
   const gear=S.phone?.toledoTune?.[s.car]||{};
   s.race=createRace(s.env,s.mode,raceSetup(MODELS[s.car],gear),(S.phone?.nightCup?.seq||0)+1);
   s.karts=[];
   for(const [i,o] of s.race.cars.entries()){
     const model=i===0?s.car:Object.hasOwn(MODELS,o.model)?o.model:'valmont';
     const paint=i===0?(S.phone?.paint?.[model]??MODELS[model].col):o.color;
     const k=makeCar(model,paint);k.g.traverse(q=>{q.castShadow=false;});s.env.world.add(k.g);k.groundContact=groundShadow(THREE);k.groundContact.scale.set(k.M.wid/1.86,1,k.M.len/4.7);s.env.world.add(k.groundContact);s.karts.push(k);
     if(i===0&&Number.isFinite(gear.neon)){
       k.raceNeon=new THREE.Mesh(new THREE.PlaneGeometry(k.M.wid*.86,k.M.len*.85).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:gear.neon,transparent:true,opacity:.30,depthWrite:false}));
       k.raceNeon.position.y=.055;k.g.add(k.raceNeon);
     }
     k.finishVisual=prepareRaceCarVisual(THREE,k,i===0?gear:{},i===0);
   }
   const q=s.env.sample(s.race.cars[0].s,s.race.cars[0].lane);c.position.set(q.x-Math.sin(q.h)*8,q.y+4,q.z-Math.cos(q.h)*8);
   s.cam=false;s.paused=false;s.receipt=null;s.ctrl={steer:0,bank:0};s.viewReady=false;ui.dataset.assist=String(s.assist);buildRaceMap(s);
   const board=el('race-broadcast');txt(board.querySelector('small'),s.mode==='street'?'DOCKS DE MINUIT · 6 PILOTES':'LÉMAN MOTORSPORT · 2 TOURS');txt(board.querySelector('b'),s.env.track.name);toggle('race-broadcast',false);
   toggle('race-menu',true);toggle('race-result',true);toggle('race-hud',false);toggle('race-controls',!TOUCH);
 }catch(e){releaseTrack();renderMenu();A.toast?.('Ce tracé est indisponible.',true);console.warn('course',e);}
}
function close(){
 if(!session)return;clear();releaseTrack();session=null;ui.hidden=true;document.body.classList.remove('race-active');S.state='play';
}
function act(op){
 const s=session;if(!s)return;
 if(op==='exit'){close();return;}
 if(op==='menu'){clear();releaseTrack();renderMenu();return;}
 if(op==='start'){if(!s.race)start();return;}
 if(['street','club'].includes(op)&&!s.race){s.mode=op;s.trackId=tracks(op)[0].id;renderMenu();return;}
 if((op==='assist'||op==='manual')&&!s.race){s.assist=op==='assist';try{localStorage.setItem('loza-race-assist',s.assist?'assist':'manual');}catch{}renderMenu();return;}
 if(op==='map'&&s.race){s.showMap=!s.showMap;ui.querySelector('[data-race=map]').setAttribute('aria-pressed',String(s.showMap));}
 if(op==='camera')s.cam=!s.cam;
 if(op==='pause'&&s.race?.phase!=='done'){if(!s.race){close();return;}s.paused=!s.paused;clear();}
 if(op==='retry-payout'&&s.race?.phase==='done'&&!s.receipt){s.receipt=saveRaceResult(S,s.race,s.trackId,A.commitPosition,addMoney);renderResults();}
}
function renderResults(){
 const s=session, r=s.race?.result;if(!r)return;
 toggle('race-controls',true);toggle('race-state',true);toggle('race-broadcast',true);toggle('race-warning',true);toggle('race-result',false);
 const info=s.receipt?s.receipt.gain?'Prime reçue : '+money(s.receipt.gain):'Course classée hors du podium.':r.rank?'Sauvegarde indisponible : aucune prime versée.':'Course non terminée. Aucun paiement.';
 const prize=racePrizes(S,s.mode);
 el('race-result').innerHTML='<header class="race-topline"><small>CLASSEMENT FINAL · 6 PILOTES</small><button data-race="exit">Retour en ville</button></header><h2>'+(r.rank&&r.rank<=3?'Podium · '+r.rank+(r.rank===1?'er':'e'):r.rank?'Arrivée · '+r.rank+'e':'Temps écoulé')+'</h2><p id="race-purse">'+info+'</p><ol>'+
 r.order.map((o,i)=>'<li'+(o.id==='player'?' class="me"':'')+'><b>'+(i+1)+'</b><span>'+o.name+' · '+tm(o.time)+'</span><small>'+(o.time!==null&&prize[i]?money(prize[i]):'')+'</small></li>').join('')+
 '</ol><div class="race-menu-buttons"><button class="main" data-race="menu">Choisir un tracé</button>'+(!s.receipt&&r.rank?'<button data-race="retry-payout">Réessayer la sauvegarde</button>':'')+'</div>';
}
export function raceKey(e,down){
 if(!session)return false;
 if(!watch.has(e.code))return true;
 e.preventDefault();if(down)session.keys.add(e.code);else session.keys.delete(e.code);
 if(down&&!e.repeat){
   if(e.code==='KeyC')act('camera');
   if(e.code==='KeyP'||e.code==='Escape'){if(session.race?.phase==='done')act('menu');else act('pause');}
 }
 return true;
}
export function frameRacing(dt){
 const s=session;if(!s)return;
 const r=s.race;if(!r){renderer.clear();return;}
 const k=(...keys)=>keys.some(x=>s.keys.has(x)), move=s.touch;
 const input={gas:move.gas||k('ArrowUp','KeyW','KeyZ'),brake:move.brake||k('ArrowDown','KeyS'),boost:move.boost||k('Space'),steer:Number(!!move.right||k('ArrowRight','KeyD'))-Number(!!move.left||k('ArrowLeft','KeyA','KeyQ'))};
 const was=r.phase,previousBoost=r.cars[0].boost;
 const effective=s.paused?input:advanceDrive(r,input,s.ctrl,s.assist,dt,stepRace);
 ui.dataset.phase=r.phase;
 if(was!=='done'&&r.phase==='done'){
   clear();if(r.result.rank)s.receipt=saveRaceResult(S,r,s.trackId,A.commitPosition,addMoney);renderResults();
 }
 const p=r.cars[0];
 for(const [i,a] of r.cars.entries()){
   const k0=s.karts[i],q=s.env.sample(a.s,a.lane);
   k0.g.position.set(q.x,q.y+.05,q.z);k0.g.rotation.set(0,q.h+(a.turn||0)*.075,0);k0.g.rotateX(-(q.slope||0));
   k0.groundContact.position.set(q.x,q.y+.032,q.z);k0.groundContact.rotation.copy(k0.g.rotation);
   const roll=-(a.turn||0)*Math.min(.075,a.speed*.0036);
   if(!s.paused)k0.chassis.rotation.z+=(roll-k0.chassis.rotation.z)*Math.min(1,dt*9);
   k0.finishVisual?.update({speed:a.speed,steer:a.turn||0,braking:a.braking,boosting:!s.paused&&i===0&&p.boost<previousBoost},s.paused?0:dt);
   for(const [j,w] of k0.wheels.entries()){
     const spin=a.speed*(s.paused?0:dt)/Math.max(.2,w.position.y);
     if(j<2)w.rotation.y=(a.turn||0)*.22;
     for(const kid of w.userData.atWheel?w.children.slice(0,1):w.children)kid.rotation.x+=spin;
   }
   if(!k0.finishVisual){k0.tailM.emissiveIntensity=a.braking?2.3:.7;k0.headM.emissiveIntensity=1.8;}
 }
 const q=s.env.sample(p.s,p.lane), ahead=s.env.sample(p.s+20,p.lane*.4);
 const d=s.cam?4.2:9.4, reveal=r.phase==='countdown'?Math.max(0,(r.start-.55)/2.45):0;
 const side=reveal*(s.mode==='street'?3.6:4.9), h=(s.cam?2.35:4.04)+reveal*1.5;
 want.set(q.x-Math.sin(q.h)*d+Math.cos(q.h)*side,q.y+h,q.z-Math.cos(q.h)*d-Math.sin(q.h)*side);
 const targetFov=63+Math.min(7,p.speed*.145), newFov=c.fov+(targetFov-c.fov)*Math.min(1,dt*4);
 if(Math.abs(newFov-c.fov)>.018){c.fov=newFov;c.updateProjectionMatrix();}
 look.set(ahead.x,ahead.y+1.22,ahead.z);
 if(!s.viewReady){gaze.copy(look);s.viewReady=true;}else gaze.lerp(look,1-Math.exp(-dt*(s.cam?12:9)));
 c.position.lerp(want,1-Math.exp(-dt*9.2));c.lookAt(gaze);
 const aspect=innerWidth/innerHeight;if(c.aspect!==aspect){c.aspect=aspect;c.updateProjectionMatrix();}
 s.env.art?.tick?.(r.elapsed);
 renderer.render(s.env.world,c);
 const rank=(r.order.length?r.order:runningOrder(r)).indexOf(p)+1;
 txt(el('race-rank'),rank+' / 6');txt(el('race-lap'),'Tour '+Math.max(1,Math.min(2,1+Math.floor(p.s/s.env.length)))+'/2 · '+tm(r.elapsed));
 txt(el('race-speed'),Math.round(p.speed*3.6)+' km/h');txt(el('race-boost'),(s.assist?'Aide · ':'')+'Boost '+Math.round(p.boost)+' %');el('race-boost-meter').querySelector('i').style.width=p.boost+'%';
 toggle('race-pause',!s.paused||r.phase==='done');toggle('race-controls',!TOUCH||s.paused||r.phase==='done');
 toggle('race-map',!s.showMap||s.paused||r.phase==='done');if(s.showMap&&!s.paused&&r.phase!=='done')drawRaceMap(s);
 if(r.phase!=='done'){
   toggle('race-broadcast',s.paused||r.phase!=='countdown'||r.start<1.1);
   toggle('race-state',s.paused||r.phase!=='countdown'&&r.elapsed>.7);txt(el('race-state'),r.phase==='countdown'?Math.max(1,Math.ceil(r.start)):'GO');
   txt(ui.querySelector('[data-race=pause]'),s.paused?'Reprendre':'Pause');
   const warn=p.close?'Voiture devant · change de ligne':effective.corner&&p.speed>effective.hint+1.5?(s.assist?'Virage · freinage assisté':'Virage serré · freine'):'';
   toggle('race-warning',!warn||s.paused||r.phase!=='race');txt(el('race-warning'),warn);
   if(!s.paused)engineAudio(r.phase==='race',p.speed,effective.gas?1:0);
 }
}

const clubs=new WeakMap();
function clubAt(sc){
 if(clubs.has(sc))return clubs.get(sc);
 const [ax,az]=sc.landmarks?.hotel_de_ville??[sc.spawn?.x,sc.spawn?.z];
 if(!Number.isFinite(ax)||!Number.isFinite(az))return null;
 const wall=(x,z,s)=>{
   if(s.poly){let yes=false;for(let i=0,j=s.poly.length-1;i<s.poly.length;j=i++){
    const [a,b]=s.poly[i],[u,v]=s.poly[j];
    if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)yes=!yes;
   }return yes;}
   return s.r?Math.hypot(x-s.x,z-s.z)<s.r+1:Math.abs(x-s.x)<s.hw+1&&Math.abs(z-s.z)<s.hd+1;
 };
 let hit=null;
 find:for(const r of [6,10,14,18,23,29])for(let i=0;i<16;i++){
  const x=ax+Math.cos(i*Math.PI/8)*r,z=az+Math.sin(i*Math.PI/8)*r,y=sc.floor(x,z);
  if(!Number.isFinite(y)||sc.hAt?.(x,z)<.28||sc.riv?.free&&!sc.riv.free(x,z))continue;
  if((sc.map?.icons||[]).some(p=>Math.hypot(x-p.x,z-p.z)<6)||(sc.actionReserve||[]).some(p=>Math.hypot(x-p.x,z-p.z)<6))continue;
  if((sc.solids||[]).some(s=>wall(x,z,s)))continue;
  if((sc.roadsD||[]).some(o=>/^(primary|secondary|tertiary|residential|unclassified|service|trunk)/.test(o.k||'')&&o.p.some(([a,b],j)=>{
   if(j===0)return false;const [u,v]=o.p[j-1],dx=a-u,dz=b-v,q=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)));
   return Math.hypot(x-(u+dx*q),z-(v+dz*q))<((o.w||4)/2+1.0);
  })))continue;
  hit={x,y,z,t:'🏁',name:'Léman Motorsport · inscription au club',col:'#486b97',id:'leman-motorsport',big:true};break find;
 }
 clubs.set(sc,hit);
 if(!hit)return null;
 sc.map?.icons?.push(hit);
 const mark=new THREE.Group();mark.position.set(hit.x,hit.y,hit.z);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.65,.76,24).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffda8a}));ring.position.y=.12;mark.add(ring);
 const cv=document.createElement('canvas');cv.width=512;cv.height=116;const cx=cv.getContext('2d');
 if(cx){cx.fillStyle='#14253b';cx.fillRect(0,0,512,116);cx.strokeStyle='#ffe2a4';cx.lineWidth=5;cx.strokeRect(3,3,506,110);cx.fillStyle='#fff5d8';cx.font='800 34px system-ui';cx.fillText('LÉMAN MOTORSPORT',44,50);cx.fillStyle='#b9e5f3';cx.font='700 22px system-ui';cx.fillText('CLUB OFFICIEL · 10 TRACÉS',43,88);const a=new THREE.CanvasTexture(cv);a.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:a}));sp.scale.set(4.3,1,1);sp.position.y=2.1;mark.add(sp);}
 sc.g.add(mark);return hit;
}
export function raceClubTick(sc){
 if(sc?.id!=='villeneuve'||!A)return;
 const q=clubAt(sc),p=A.pl;
 if(q&&!p.car&&!p.fly&&!A.busyUI()&&!A.inside()&&Math.abs(p.y-q.y)<3&&Math.hypot(p.x-q.x,p.z-q.z)<2.6)A.prompt('<b>E</b> Léman Motorsport · Club officiel',()=>openRacing('club'));
}

function buildRaceMap(s){
 const pts=Array.from({length:110},(_,i)=>s.env.sample(s.env.length*i/110));
 const minX=Math.min(...pts.map(p=>p.x)),maxX=Math.max(...pts.map(p=>p.x)),minZ=Math.min(...pts.map(p=>p.z)),maxZ=Math.max(...pts.map(p=>p.z));
 const zoom=Math.min(90/(maxX-minX||1),63/(maxZ-minZ||1));
 s.onMap=p=>[50+(p.x-(maxX+minX)*.5)*zoom,36+(p.z-(maxZ+minZ)*.5)*zoom];
 const svg=el('race-map');svg.querySelector('path').setAttribute('d','M'+pts.map(p=>s.onMap(p).map(v=>v.toFixed(1)).join(',')).join('L')+'Z');
 const field=svg.querySelector('g');field.replaceChildren();
 s.markers=s.race.cars.map((c,i)=>{
   const marker=document.createElementNS('http://www.w3.org/2000/svg','circle');
   marker.setAttribute('r',i===0?'4':'2.8');marker.setAttribute('fill',i===0?'#ffdf8a':'#e3f1fb');field.append(marker);return marker;
 });
}
function drawRaceMap(s){
 for(let i=s.race.cars.length-1;i>=0;i--){const p=s.race.cars[i],q=s.env.sample(p.s,0),a=s.onMap(q),m=s.markers[i];m.setAttribute('cx',a[0].toFixed(1));m.setAttribute('cy',a[1].toFixed(1));}
}
