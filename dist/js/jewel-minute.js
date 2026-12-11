// Fictional street event. The scene opens after the incident, from civilian perspectives.
export function createJewelMinute({THREE,camera,S,makeHuman,animate,solidAt,commit,notify,release,canAct,karma}) {
  const introLength=4.2, key='veveyJewelMinute';
  let area=null, cine=null, panel=null, count=null, caption=null, badge=null, mode='';
  const state=()=>S.waterfront?.[key];
  function update(next) {
    const prev=S.waterfront, bag={...prev};
    bag[key]=next;S.waterfront=bag;
    if(commit()===false){S.waterfront=prev;notify('Sauvegarde indisponible. Réessaie.',true);return false;}
    return true;
  }
  function mount(){
    if(panel)return;
    const css=document.createElement('style');
    css.textContent=`
      .bm-cine #c{visibility:visible}body.bm-cine>*:not(#c):not(#bm-cine):not(script):not(style){visibility:hidden!important}
      #bm-cine{position:fixed;inset:0;z-index:96;color:#f8efe1;pointer-events:auto;font:600 16px system-ui;user-select:none}
      #bm-cine[hidden],#bm-hud[hidden]{display:none!important}
      #bm-cine:before,#bm-cine:after{content:'';position:absolute;left:0;right:0;height:10%;background:#090c10;pointer-events:none}
      #bm-cine:before{top:0}#bm-cine:after{bottom:0}
      #bm-cine .bm-title{position:absolute;bottom:12%;left:5%;right:5%;max-width:570px;padding:14px 16px;border-left:3px solid #f0c67b;background:#091018e8}
      #bm-cine small{color:#f0c67b;letter-spacing:.12em}#bm-cine strong{display:block;font:700 clamp(23px,5.8vw,39px) Georgia}
      #bm-cine p{margin:6px 0 0}#bm-cine button{position:absolute;right:calc(4vw + env(safe-area-inset-right));top:calc(4vh + env(safe-area-inset-top));z-index:2;min-height:44px;background:#111c26;color:#fff;border:1px solid #dabb8d;border-radius:9px;padding:0 14px;font:inherit}
      #bm-hud{position:fixed;z-index:26;left:50%;top:25%;transform:translateX(-50%);width:min(77vw,360px);display:grid;grid-template-columns:1fr auto;gap:2px 10px;pointer-events:none;padding:8px 11px;background:#101923e8;color:#fff;border:1px solid #cba56f;border-radius:9px;font:600 13px/1.25 system-ui;box-shadow:0 5px 20px #0005}
      #bm-hud strong{color:#ffe0a2}#bm-hud time{font:700 14px/1.25 system-ui;font-variant-numeric:tabular-nums}#bm-hud span{grid-column:1/-1}
      @media(max-height:440px){#bm-hud{top:16%;width:min(48vw,320px)}#bm-cine .bm-title{padding:8px 12px}}
    `;
    document.head.appendChild(css);
    panel=document.createElement('section');panel.id='bm-cine';panel.hidden=true;
    panel.innerHTML='<div class="bm-title"><small>VEVEY · ÉCRIN DE LA VEVEYSE</small><strong>Braquage minute</strong><p></p></div><button type="button">Passer</button>';
    panel.querySelector('button').onclick=skip;caption=panel.querySelector('p');document.body.appendChild(panel);
    badge=document.createElement('aside');badge.id='bm-hud';badge.hidden=true;
    badge.innerHTML='<strong>Braquage minute</strong><time></time><span></span>';
    count=badge.querySelector('time');document.body.appendChild(badge);
    for(const t of ['pointerdown','touchstart','click'])panel.addEventListener(t,e=>e.stopPropagation());
    for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
      if(!cine)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(type==='keydown'&&['Escape','Enter',' '].includes(e.key))skip();
    },true);
  }
  const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const point=(R,sc,u,v)=>{
    const x=R.x+R.nz*u+R.nx*v,z=R.z-R.nx*u+R.nz*v,y=sc.floor(x,z);
    if(!Number.isFinite(y)||Math.abs(y-R.y)>2.3||solidAt(x,z,y+.9))return null;
    return {x,z,y};
  };
  const tryPoints=(R,sc,opts)=>opts.map(a=>point(R,sc,...a)).find(Boolean);
  function place(R,sc){
    const witness=tryPoints(R,sc,[[2.9,1],[-2.9,1],[3.1,2.2],[-3.1,2.2],[1.5,3],[-1.5,3]]);
    if(!witness)return null;
    const vendor=tryPoints(R,sc,[[-1.45,.7],[1.45,.7],[0,.6],[0,1.4]].filter(([u,v])=>{
      const p=point(R,sc,u,v);return p&&range(p,witness)>2.3;
    }));
    if(!vendor)return null;
    const make=(look,p)=>{const h=makeHuman(look);h.g.position.set(p.x,p.y,p.z);sc.g.add(h.g);return h;};
    const w=make({body:1,skin:2,hair:3,hairCol:2,outfit:3,build:1,shoes:2},witness),
      v=make({skin:1,hair:1,hairCol:0,outfit:1,build:1,shoes:0},vendor);
    return {R,sc,w,v,witness,vendor};
  }
  function begin(R){
    if(state()||!canAct()||!update({phase:'active',left:60}))return;
    mount();release();
    const {witness,vendor}=area, start=camera.position.clone();
    const shot=(a,opts)=>{
      for(const [u,v] of opts){
        const q=point(R,area.sc,u,v);
        if(!q||range(q,a)<1.45)continue;
        const y=q.y+1.66;
        if([.22,.45,.72].every(t=>!solidAt(q.x+(a.x-q.x)*t,q.z+(a.z-q.z)*t,y+(a.y+1.48-y)*t)))return new THREE.Vector3(q.x,y,q.z);
      }
      return start.clone();
    };
    const face=shot(witness,[[1.2,3],[-1.1,3],[0,4],[-2,4]]);
    const door=shot(vendor,[[2,4],[-2,4],[0,5]]);
    cine={R,t:0,start,rot:camera.quaternion.clone(),face,door,witness,vendor};
    panel.hidden=false;badge.hidden=true;document.body.classList.add('bm-cine');panel.querySelector('button').focus();
    watch(0);
  }
  function skip(){
    if(!cine)return;
    camera.position.copy(cine.start);camera.quaternion.copy(cine.rot);
    cine=null;panel.hidden=true;document.body.classList.remove('bm-cine');release();
  }
  function watch(dt){
    if(!cine)return false;
    if(S.state!=='play'){skip();return false;}
    cine.t+=dt;
    if(cine.t>=introLength){skip();return true;}
    const second=cine.t>=2.1, p=second?cine.vendor:cine.witness, cam=second?cine.door:cine.face;
    camera.position.copy(cam);
    camera.lookAt(p.x,p.y+(second?1.28:1.53),p.z);
    caption.textContent=second?'Le bijoutier : « Ils sont partis. Léa est encore sous le choc. »':'Léa : « Kaito ! Il s’est passé quelque chose à la bijouterie. »';
    animate(area.w,second?'idle':'talk',dt);animate(area.v,second?'talk':'idle',dt);
    const h=second?area.v:area.w;h.g.rotation.y=Math.atan2(cam.x-p.x,cam.z-p.z);
    return true;
  }
  function finish(result){
    if(state()?.phase!=='active')return;
    const prev=karma(), gain=result==='help'?4:result==='reassure'?2:0;
    karma(Math.min(100,prev+gain));
    if(!update({phase:'done',result,left:0})){karma(prev);return;}
    notify({help:'Le bijoutier est pris en charge. +4 karma',reassure:'Léa retrouve son calme. +2 karma',ignore:'Tu as laissé les secours prendre le relais.',expired:'Les secours ont pris le relais.'}[result]);
  }
  function tick(sc,R,p,dt,inside){
    if(area&&area.sc!==sc){
      area.sc.g.remove(area.w.g,area.v.g);area=null;
    }
    const save=state(), active=save?.phase==='active';
    if(active){
      if(!cine&&!inside&&!document.hidden&&canAct()){
        save.left=Math.max(0,(Number(save.left)||0)-dt);
        if(save.left<=0)finish('expired');
      }
      if(sc?.id==='vevey'&&!inside&&!cine&&state()?.phase==='active'){
        mount();badge.hidden=false;
        const t=String(Math.ceil(save.left));if(count.textContent!==t+' s')count.textContent=t+' s';
        const msg='Va voir le bijoutier ou rassure Léa. Éloigne-toi pour laisser faire les secours.';
        if(mode!==msg){badge.querySelector('span').textContent=msg;mode=msg;}
      }else if(badge)badge.hidden=true;
    }else if(badge)badge.hidden=true;
    if(sc?.id!=='vevey'||!R||inside||state()?.phase==='done'||range(R,p)>75){
      if(area){area.w.g.visible=false;area.v.g.visible=false;}return;
    }
    if(!area)area=place(R,sc);
    if(!area)return;
    const {witness,vendor,w,v}=area;
    w.g.visible=true;v.g.visible=active;
    for(const [h,q] of [[w,witness],[v,vendor]]){if(range(p,q)<6)h.g.rotation.y=Math.atan2(p.x-q.x,p.z-q.z); if(h.g.visible)animate(h,'idle',dt);}
    if(p.fly||p.car||Math.abs(p.y-R.y)>2||!canAct())return;
    if(!state()&&range(witness,p)<3.35) return ['<b>E</b> parler à Léa · Braquage minute',()=>begin(R)];
    if(state()?.phase==='active'){
      if(range(witness,p)<1.65)return ['<b>E</b> rassurer Léa',()=>finish('reassure')];
      if(range(vendor,p)<1.65)return ['<b>E</b> aider le bijoutier',()=>finish('help')];
      if(range(R,p)>24)return ['<b>E</b> laisser les secours intervenir',()=>finish('ignore')];
    }
  }
  return {tick,watch,cineActive:()=>!!cine,hide:()=>{if(badge)badge.hidden=true;}};
}
