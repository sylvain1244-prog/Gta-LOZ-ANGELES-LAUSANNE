// A three-boule, no-stakes accuracy game on the existing pétanque lane.
const CLIP=(x,a,b)=>Math.max(a,Math.min(b,x));
const MARK=6.09;
export const petanquePower=t=>1-Math.abs(2*((t*.58)%1)-1);
export const petanqueDistance=p=>2.25+6.15*CLIP(p,0,1);
export const petanquePoints=err=>err<=.26?3:err<=.63?2:err<=1.13?1:0;
export function createPetanque40(T,S,A){
 let board=null,caption=null,bar=null,pin=null,place=null,phase='none',timer=0,round=0,score=0,distance=0,balls=[],feedback='';
 const save=()=>S.waterfront?.rivagePetanqueBest||0;
 const duration=1.12;
 function mount(){
  if(board)return;
  const css=document.createElement('style');css.textContent=`
    #p40-hud[hidden]{display:none!important}
    #p40-hud{position:fixed;z-index:23;top:26%;left:50%;transform:translateX(-50%);width:min(60vw,290px);min-width:min(205px,78vw);box-sizing:border-box;background:#182521ef;color:#f8f0dc;border:1px solid #bfae7e;border-radius:10px;pointer-events:none;padding:8px 10px;font:600 13px/1.35 system-ui;text-align:center}
    #p40-hud strong{color:#ffe5b1}#p40-hud p{margin:3px 0 0}
    #p40-meter{height:8px;position:relative;margin:5px 0 1px;border-radius:8px;background:#40564a}
    #p40-meter i{position:absolute;background:#a1cb88;left:58.2%;width:8.45%;height:100%}
    #p40-meter b{position:absolute;height:13px;background:#fff7d6;width:3px;top:-2px;border-radius:2px}
    @media(max-height:460px){#p40-hud{top:19%;width:min(48vw,280px)}}`;
  document.head.appendChild(css);
  board=document.createElement('aside');board.id='p40-hud';board.hidden=true;
  board.innerHTML='<strong>Pétanque · trois boules</strong><p></p><div id="p40-meter"><i></i><b></b></div>';
  caption=board.querySelector('p');bar=board.querySelector('#p40-meter');pin=bar.querySelector('b');document.body.appendChild(board);
 }
 const direction=m=>[Math.cos(m.yaw),-Math.sin(m.yaw)];
 const local=(m,u,v)=>{const [x,z]=direction(m);return [m.x+x*u-z*v,m.z+z*u+x*v];};
 function setBall(sc,m,b,d,arc=0){
  const [x,z]=local(m,-3.80+d,.05+.075*Math.sin(d*.95));
  b.position.set(x,sc.floor(x,z)+.142+arc,z);
  b.rotation.set(d*1.3,0,d*2.0);
 }
 function reset(){
  if(board)board.hidden=true;
  for(const m of balls){
    m.removeFromParent();
    m.geometry.dispose();m.material.dispose();
  }
  balls=[];place=null;phase='none';timer=round=score=distance=0;feedback='';
 }
 function record(){
  const old=S.waterfront;if(score<=save())return false;
  S.waterfront={...old,rivagePetanqueBest:score};
  if(A.commitPosition?.()===false){S.waterfront=old;return false;}
  return true;
 }
 function show(power=0){
  mount();board.hidden=false;
  bar.hidden=phase!=='aim';pin.style.left=CLIP(power*100,0,99)+'%';
  const text=phase==='aim'? `Boule ${round+1}/3 · ${score} pts · vise le vert`:phase==='roll'?`Boule ${round+1}/3 · en jeu`:feedback;
  if(caption.textContent!==text)caption.textContent=text;
 }
 function tick(sc,dt,{available=true}={}){
  const m=sc?.rivage?.sports?.modules?.petanque,p=A.pl;
  if(!m||!p||A.inside()||p.fly||p.car||Math.hypot(p.x-m.entry[0],p.z-m.entry[1])>3.65||Math.abs(p.y-m.y)>1.35){if(place)reset();return false;}
  if(place&&place!==sc)reset();
  if(!available||A.busyUI()){if(board)board.hidden=true;return false;}
  if(phase==='none'){
    A.prompt('<b>E</b> Pétanque · trois boules',()=>{
      place=sc;phase='aim';timer=round=score=0;show();
    });return true;
  }
  timer+=Math.min(Math.max(Number(dt)||0,0),.1);
  if(phase==='aim'){
    if(timer>16){reset();A.toast('Pétanque · partie interrompue.');return false;}
    const power=petanquePower(timer);show(power);
    A.prompt('<b>E</b> Lancer la boule',()=>{
      if(phase!=='aim'||timer<.20)return;
      distance=petanqueDistance(power);timer=0;phase='roll';
      const b=new T.Mesh(new T.SphereGeometry(.083,12,8),new T.MeshStandardMaterial({color:0xb3c2c4,roughness:.38,metalness:.45}));
      balls.push(b);sc.g.add(b);setBall(sc,m,b,0);
    });
  }else if(phase==='roll'){
    const t=Math.min(timer/duration,1);
    setBall(sc,m,balls.at(-1),distance*(1-Math.pow(1-t,2)),Math.max(0,Math.sin(Math.PI*t*2.6))*.43*(1-t));
    if(t===1){
      const err=Math.abs(distance-MARK),points=petanquePoints(err);
      score+=points;round++;timer=0;
      if(round>=3){
        const best=record();phase='done';feedback=`${score}/9 pts · ${best?'nouveau record':('record : '+save())}`;
        A.toast('Pétanque · '+feedback);
      }else{phase='next';feedback=`+${points} pt${points===1?'':'s'} · ${Math.round(err*100)} cm du cochonnet`;}
    }
    show();
  }else if(phase==='next'){
    show();A.prompt('<b>E</b> Boule suivante',()=>{if(phase==='next'&&timer>=.27){phase='aim';timer=0;show();}});
  }else{
    if(timer>8){reset();return false;}
    show();A.prompt('<b>E</b> Rejouer la pétanque',()=>{if(phase==='done'&&timer>.38){reset();place=sc;phase='aim';show();}});
  }
  return true;
 }
 return {tick,reset,active:()=>phase!=='none',summary:()=>({phase,round,score,best:save()})};
}
