// Signalisation du jeu. Les emplacements suivent la carte, pas un relevé des feux réels.
import { OUCHY_CROSSINGS } from './ouchy-streets.js';

const major = r => typeof r.k === 'number' ? r.k === 20 || r.w >= 7 : /primary|secondary|tertiary/.test(r.k);
const localRoad = r => (r.car ?? !/foot|path|step|cycle|pedestrian|service|motorway|link/.test(r.k || ''))
  && !r.bridge && r.surface !== 'unpaved' && r.w >= 5 && r.p?.length>1;
const nodeDistance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export function signalPhase(t, axis, pedestrian=false) {
  const period=pedestrian?24:25;
  t=((t%period)+period)%period;
  if(pedestrian) return t<12?2:t<14?1:0;
  const start=axis===0?0:12.5;
  return t<start||t>=start+11?0:t<start+9?2:1;
}
export function signalBrake(state,x,z,heading) {
  if(!state) return false;
  const fx=Math.sin(heading),fz=Math.cos(heading);
  return state.lines.some(a=>{
    const dx=a.x-x,dz=a.z-z,d=dx*fx+dz*fz;
    return d>1.2&&d<12&&Math.abs(dx*fz-dz*fx)<3.25
      && fx*a.dx+fz*a.dz<-.87 && signalPhase(state.time+a.offset,a.axis,a.ped)!==2;
  });
}

export function planRoadSignals(roads,{anchors=[],floor,clear,lights=3,plain=4}){
  // Joins dérivés des extrémités routières. On rejette les prolongements droits et les bretelles.
  const map=new Map(), ix=v=>Math.round(v/2.2), key=(x,z)=>x+':'+z, list=[];
  function collect(x,z){
    const u=ix(x),v=ix(z);
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(const a of map.get(key(u+i,v+j))||[]) if(Math.hypot(a.x-x,a.z-z)<2.05)return a;
    const a={x,z,legs:[]}; const k=key(u,v);
    if(!map.has(k))map.set(k,[]);
    map.get(k).push(a);list.push(a);return a;
  }
  for(const r of roads.filter(localRoad)) for(const end of [false,true]){
    const ps=end?[...r.p].reverse():r.p, [x,z]=ps[0]; let len=0, p=null;
    for(let i=1;i<ps.length;i++){
      const [a,b]=ps[i-1],[c,d]=ps[i],l=Math.hypot(a-c,b-d);
      if(len+l>=12){const h=(12-len)/l;p=[a+(c-a)*h,b+(d-b)*h];break;}
      len+=l;
    }
    if(!p)continue;
    const [tx,tz]=p;const dl=Math.hypot(tx-x,tz-z);if(dl<6)continue;
    const dx=(tx-x)/dl,dz=(tz-z)/dl,w=r.w, strong=major(r), node=collect(x,z);
    const old=node.legs.find(b=>b.dx*dx+b.dz*dz>.86);if(old){if(strong)old.strong=true;continue;}
    const reach=Math.min(8.2,Math.max(5.8,w*.72)), px=x+dx*reach,pz=z+dz*reach;
    const offs=w/2+.9;
    // Dans le sens d'approche, le premier choix est sur le trottoir de droite.
    let post=null;
    for(const [side,extra] of [[1,0],[-1,0],[1,.65],[-1,.65],[1,1.2],[-1,1.2]]){
      const gx=px-dz*(offs+extra)*side,gz=pz+dx*(offs+extra)*side;
      const y=floor(gx,gz);
      if(Number.isFinite(y)&&clear(gx,gz,.38) && Math.abs(y-floor(px,pz))<.9){post={x:gx,z:gz,y,side};break;}
    }
    if(!post)continue;
    node.legs.push({x:px,z:pz,dx,dz,w,strong,post,name:r.n});
  }
  const filtered=list.filter(n=>n.legs.length>=2 && n.legs.some(a=>n.legs.some(b=>Math.abs(a.dx*b.dx+a.dz*b.dz)<.82)));
  const chosen=[], sep=(n,rad)=>!chosen.some(q=>nodeDistance(n,q)<rad);
  const weight=n=>n.legs.filter(l=>l.strong).length*24+n.legs.length*13;
  function select(n,type){
    const top=[...n.legs].sort((a,b)=>Number(b.strong)-Number(a.strong)||b.w-a.w)[0];
    const legs=n.legs.map(a=>({...a,axis:Math.abs(a.dx*top.dx+a.dz*top.dz)>.78?0:1}));
    chosen.push({...n,type,legs,offset:Math.abs(Math.round(n.x*3+n.z*7))%25});
  }
  function midblock(point) {
    if(!point)return null;
    let best=null,bd=150;
    for(const r of roads.filter(r=>localRoad(r)&&major(r)))for(let i=1;i<r.p.length;i++){
      const [x,z]=r.p[i-1],[a,b]=r.p[i],n=Math.hypot(a-x,b-z);
      if(n<16)continue;
      const dx=(a-x)/n,dz=(b-z)/n;
      const t=Math.max(7,Math.min(n-7,(point[0]-x)*dx+(point[1]-z)*dz));
      const xx=x+t*dx,zz=z+t*dz,d=Math.hypot(xx-point[0],zz-point[1]),w=r.w,y=floor(xx,zz);
      if(d>=bd||!Number.isFinite(y)||!sep({x:xx,z:zz},64)||filtered.some(l=>distPoint(l,xx,zz)<18))continue;
      const k=w/2+.9,legs=[1,-1].map(side=>{
        const X=xx+side*(-dz*k+dx*2.7), Z=zz+side*(dx*k+dz*2.7);
        return {x:xx,z:zz,dx:dx*side,dz:dz*side,w,axis:0,name:r.n,post:{x:X,z:Z,y:floor(X,Z)}};
      });
      if(legs.some(l=>!Number.isFinite(l.post.y)||Math.abs(l.post.y-y)>.85||!clear(l.post.x,l.post.z,.38)))continue;
      bd=d;best={x:xx,z:zz,legs,type:'cross',offset:Math.abs(Math.round(xx*3+zz*7))%24,addBars:true};
    }
    return best;
  }
  const distPoint=(p,x,z)=>Math.hypot(p.x-x,p.z-z);
  for(let i=0;i<lights;i++){
    const point=anchors[i%Math.max(1,anchors.length)];
    const pool=filtered.filter(n=>n.legs.length>=3&&n.legs.some(a=>a.strong)&&sep(n,72));
    const candidates=pool.length?pool:filtered.filter(n=>n.legs.some(a=>a.strong)&&sep(n,62));
    const d=n=>point?Math.hypot(n.x-point[0],n.z-point[1]):0;
    candidates.sort((a,b)=>(d(a)-weight(a))-(d(b)-weight(b)));
    const hit=candidates[0];
    const alternate=point&&(!hit||d(hit)>130)?midblock(point):null;
    if(alternate)chosen.push(alternate);
    else if(hit&&(!point||d(hit)<220))select(hit,'light');
  }
  for(let i=0;i<plain;i++){
    const point=anchors[i%Math.max(1,anchors.length)];
    const d=n=>point?Math.hypot(n.x-point[0],n.z-point[1]):0;
    const p=filtered.filter(n=>sep(n,42)).sort((a,b)=>(d(a)-weight(a)*.24)-(d(b)-weight(b)*.24))[0];
    if(p)select(p,'sign');
  }
  return chosen;
}

function signAtlas(THREE) {
  const c=document.createElement('canvas');c.width=1024;c.height=256;const d=c.getContext('2d');d.scale(2,2);
  const poly=(x,p,col)=>{d.fillStyle=col;d.beginPath();p.forEach(([a,b],i)=>i?d.lineTo(x+a,b):d.moveTo(x+a,b));d.closePath();d.fill();};
  const square=(x,col)=>{d.fillStyle='#f8f6e8';d.fillRect(x+6,6,116,116);d.fillStyle=col;d.fillRect(x+11,11,106,106);};
  square(0,'#174ca5');poly(0,[[16,105],[64,19],[112,105]],'#ffffff');
  d.fillStyle='#1a2225'; d.beginPath();d.arc(65,53,6,0,Math.PI*2);d.fill();
  d.lineCap='round';d.lineWidth=5;d.strokeStyle='#1a2225';d.beginPath();for(const a of [[[64,62],[61,78],[52,94]],[[61,78],[74,94]],[[64,64],[77,71]],[[64,63],[52,74]]]){d.moveTo(...a[0]);for(const q of a.slice(1))d.lineTo(...q);}d.stroke();
  const oct=[[38,6],[90,6],[122,38],[122,90],[90,122],[38,122],[6,90],[6,38]];
  poly(128,oct,'#fdf8ef');poly(128,oct.map(([a,b])=>[(a-64)*.91+64,(b-64)*.91+64]),'#bf2431');
  d.textAlign='center';d.textBaseline='middle';d.font='900 37px sans-serif';d.fillStyle='#fff';d.fillText('STOP',192,65);
  d.fillStyle='#eff0e6';d.beginPath();d.arc(320,64,58,0,Math.PI*2);d.fill();d.fillStyle='#c12835';d.beginPath();d.arc(320,64,53,0,Math.PI*2);d.fill();
  d.fillStyle='#fdfcf3';d.beginPath();d.arc(320,64,42,0,Math.PI*2);d.fill();d.fillStyle='#171b20';d.font='900 52px sans-serif';d.fillText('30',320,65);
  poly(384,[[64,5],[123,114],[5,114]],'#f9f6e8');poly(384,[[64,12],[115,110],[13,110]],'#b52e37');poly(384,[[64,32],[98,97],[30,97]],'#fffaf1');
  d.fillStyle='#20262a';d.font='900 55px sans-serif';d.fillText('!',448,77);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}

export function renderRoadSignals(THREE,parent,plan,{floor,clear,mark=false,merge}){
  const g=new THREE.Group();g.name='Signalisation routière';parent.add(g);
  const body=new THREE.MeshStandardMaterial({color:0x222e35,roughness:.78});
  const metal=new THREE.MeshStandardMaterial({color:0x77818a,roughness:.64,metalness:.35});
  const marks=new THREE.MeshStandardMaterial({color:0xecc84c,roughness:.82,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  const signs=new THREE.MeshBasicMaterial({map:signAtlas(THREE),transparent:true,alphaTest:.65,side:THREE.DoubleSide});
  const a=[],b=[],c=[],bars=[],heads=[],lines=[],poles=[];
  const signBox=(w,h,d,x,y,z,ang=0)=>new THREE.BoxGeometry(w,h,d).rotateY(ang).translate(x,y,z);
  const makeFace=(x,y,z,angle,idx,size)=>{
    const geo=new THREE.PlaneGeometry(size,size),uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)*.99+.005+idx)/4);
    return geo.rotateY(angle).translate(x,y,z);
  };
  const lampGeo=new THREE.CircleGeometry(.128,24);
  const off=[0x451317,0x463418,0x103223], on=[0xff3c42,0xffbe36,0x39f49b];
  const lamps=[...off,...on].map(color=>new THREE.MeshBasicMaterial({color}));
  const pole=(p,h)=>{poles.push(p);a.push(new THREE.CylinderGeometry(.058,.076,h,10).translate(p.x,p.y+h/2,p.z));a.push(new THREE.CylinderGeometry(.105,.13,.15,10).translate(p.x,p.y+.075,p.z));};
  const face=(p,ang,idx,h=2.25,size=.67)=>c.push(makeFace(p.x,p.y+h,p.z,ang,idx,size));
  for(const j of plan){
    for(const [i,l] of j.legs.entries()){
      const p=l.post, angle=Math.atan2(l.dx,l.dz);
      if(j.type==='light'||j.type==='cross'){
        pole(p,3.12);
        b.push(signBox(.39,.92,.23,p.x,p.y+2.82,p.z,angle));
        const lenses=off.map((_,k)=>{
          const y=p.y+3.10-k*.27;
          b.push(signBox(.31,.105,.19,p.x+l.dx*.19,y+.109,p.z+l.dz*.19,angle));
          const h=new THREE.Mesh(lampGeo,lamps[k]);h.position.set(p.x+.128*l.dx,y,p.z+.128*l.dz);h.rotation.y=angle;h.userData.signalPair=[lamps[k],lamps[k+3]];g.add(h);return h;
        });
        face(p,angle,0,1.92,.49);
        heads.push({lenses,axis:l.axis,offset:j.offset,ped:j.type==='cross',state:-1});
        if(j.type==='light'||j.addBars)lines.push({...l,offset:j.offset,ped:j.type==='cross'});
      }else{
        pole(p,2.58);face(p,angle,j.type==='ped'?0:l.strong?(i===0?2:0):(j.legs.some(q=>q.strong)?1:3));
      }
      if(j.type==='cross' ? (!j.addBars||i!==0) : (!mark||i>=2))continue;
      const nx=-l.dz,nz=l.dx,hw=l.w/2-.62;
      for(let s=-hw;s<=hw+.01;s+=.82){
        const ps=[];
        for(const [v,t] of [[s-.20,-1.38],[s+.2,-1.38],[s-.2,1.38],[s+.2,1.38]]){
          const x=l.x+nx*v+l.dx*t,z=l.z+nz*v+l.dz*t,y=floor(x,z);
          if(!Number.isFinite(y)||!clear(x,z,.12)) break;
          ps.push([x,y+.14,z]);
        }
        if(ps.length===4){
          const v=new THREE.BufferGeometry();
          v.setAttribute('position',new THREE.Float32BufferAttribute([ps[0],ps[1],ps[2],ps[1],ps[3],ps[2]].flat(),3));
          v.computeVertexNormals(); bars.push(v);
        }
      }
    }
  }
  const batch=(list,m)=>{
    if(!list.length)return;
    const normalized=list.map(v=>v.index?v.toNonIndexed():v);
    const geo=merge(normalized);for(const q of normalized)q.dispose();for(const q of list)if(q.index)q.dispose();
    if(geo){const mesh=new THREE.Mesh(geo,m);mesh.receiveShadow=m===marks;g.add(mesh);}
  };
  batch(a,metal);batch(b,body);batch(c,signs);batch(bars,marks);
  const state={group:g,plan,heads,lines,poles,time:0};
  tickRoadSignals(state,0);return state;
}
export function tickRoadSignals(state,time){
  if(!state)return;state.time=time;
  for(const h of state.heads){
    const k=signalPhase(time+h.offset,h.axis,h.ped);
    if(k===h.state)continue;h.state=k;
    h.lenses.forEach((mesh,i)=>{ // chaque lentille retrouve sa teinte sombre ou allumée, sans nouveau matériau par image
      if(!mesh.userData.signalPair) return;
      mesh.material=mesh.userData.signalPair[+(i===k)];
    });
  }
}
export function ouchySignalPlan(y,clear){
  const at=(x,z,dx,dz)=>({x,z,dx,dz,w:12,axis:0,strong:true,post:{x,z,y,side:1},name:'Route du quai'});
  return OUCHY_CROSSINGS.map((x,i)=>{
    const active=[1,3,4].includes(i), z1=-56.6,z2=-43.4;
    const legs=[at(x-2.7,z1,-1,0),at(x+2.7,z2,1,0)].filter(l=>clear(l.post.x,l.post.z,.35));
    return {x,z:-50,type:active?'cross':'ped',offset:i*7,legs};
  });
}
