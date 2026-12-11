// Public-space finishes in the playable Vevey: align each strip and bay with
// the existing road vectors; the painted bays are game scenery, not real parking info.
const LOCAL={
 montreux:{name:/^(Grand-Rue|Rue de la Gare|Avenue des Alpes|Rue du Marché|Place du Marché|Place de la Paix|Rue de la Paix|Quai (?:Ernest-Ansermet|Edouard-Jaccoud|de la Rouvenaz)|Avenue du Casino|Rue du Théâtre)$/i, side:/^Passage |^Ruelle /, bounds:[-365,440,-158,580]},
 villeneuve:{name:/^(Place de la Gare|Grand-Rue|Rue du Lac|Le Quai|Quai Grand.Rives|Rue des Remparts|Rue du Collège|Rue du Levant|Rue Dr. Gondoux|Place de la Laiterie|Place du Temple|Rue de la Poterlaz|Avenue Comtes de Savoie)$/i, side:/^Passage |^Ruelle |^Promenade /, bounds:[-395,288,-180,410]},
 cff:{name:/^(Rue du Petit-Chêne|Place de la Gare|Avenue Sainte-Luce|Avenue (?:de la Gare|de la Rasude|Louis-Ruchonnet|William-Fraisse|d.Ouchy)|Boulevard de Grancy|Rue du Simplon|Chemin de Mornex)$/i,side:/^Passage |^Promenade /, bounds:[-530,320,350,695]},
 lausanne:{name:/^(Rue (?:Centrale|de Genève|Marterey|de Bourg|de la Louve|Cheneau-de-Bourg|Saint-Pierre|Saint-François|Saint-Laurent|du Grand-Pont|de l.Ale|des Terreaux|du Tunnel|Cité-Devant|Cité-Derrière|Mercerie)|Avenue (?:Jean-Jacques-Mercier-Marcel|de Montbenon|du Théâtre|Jules-Gonin)|Place (?:Centrale|Bel-Air|de la Palud|de la Riponne|Saint-François|de la Cathédrale|de l.Europe|du Tunnel))$/i,side:/^Passage |^Galerie |^Esplanade |^Promenade /,bounds:[-390,325,-385,370]}
};
const corridor=/^(Rue de Lausanne|Avenue Paul-Ceresole|Avenue de la Gare|Place de la Gare|Rue des Communaux|Grande Place|Quai (?:Perdonnet|Jules-Monnerat)|Rue du Lac|Rue des Deux-Marchés|Rue du Théâtre|Rue du Simplon|Quai de la Veveyse)$/i;
const secondary=/^(Rue de la Madeleine|Rue du Conseil|Rue Louis-Meyer|Rue du Centre|Ruelle .+|Place Scanavin|Place de l.Ancien-Port)$/i;
const eligible=(r)=>r.p?.length>1 && r.p.some(([x,z])=>x>-280&&x<280&&z> -30&&z<525);
const n=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const walk=r=>/foot|path|step|pedestrian|cycle/.test(r.k||'');
const line=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const rect=(x,z,a,b)=>[[x,z],[a,z],[a,b],[x,b]];
export const VEVEY_PLACETTES=[
 {kind:'pavers',p:[[-139,326],[-52,323],[-38,356],[-43,401],[-87,437],[-163,412],[-155,362]]},
 {kind:'pavers',p:[[-171,428],[-118,436],[-99,454],[-91,472],[-111,465],[-141,449],[-171,442]]},
];
function segs(roads){
 return roads.flatMap(r=>r.p?.slice(1).map((b,i)=>{
  const a=r.p[i],l=n(a,b);return {r,a,b,l,u:(b[0]-a[0])/(l||1),v:(b[1]-a[1])/(l||1),w:r.w||4};
 })||[]).filter(q=>q.l>.1);
}
const distance=(p,e)=>{
 const t=Math.max(0,Math.min(e.l,(p[0]-e.a[0])*e.u+(p[1]-e.a[1])*e.v));
 return Math.hypot(p[0]-e.a[0]-t*e.u,p[1]-e.a[1]-t*e.v);
};
const from=(e,v,o)=>[e.a[0]+e.u*v-e.v*o,e.a[1]+e.v*v+e.u*o];
const defaultBounds=[-355,365,-60,560];
const bounded=([x,z],[a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d;
export function cityPavedStreet(id,r){
 const c=LOCAL[id];
 if(!c)return eligible(r)&&(corridor.test(r.n||'')||(secondary.test(r.n||'')&&walk(r)));
 return r.p?.some(p=>bounded(p,c.bounds))&&(c.name.test(r.n||'')||c.side.test(r.n||'')&&walk(r));
}
// Street profiles use local toponyms and existing road classes, without changing
// surveyed widths, route graph, parking coordinates or crossings.
const quay=/^(?:Quai|Passerelle)\b/i;
const centre=/^(?:Grande Place|Place (?:de l.Ancien-Port|Scanavin)|Rue (?:du Lac|du Conseil|du Musée|de la Madeleine|Louis-Meyer|du Théâtre|des Deux-Marchés|Hôtel-de-Ville|du Simplon|du Centre|du Collège)|Ruelle\b)/i;
export function veveyStreetProfile(r){
 const n=(r.n||'').trim();
 if(r.bridge||r.k==='steps')return null;
 if(r.surface==='unpaved')return 'trail';
 if(quay.test(n))return 'quay';
 if(centre.test(n)||r.k==='pedestrian')return 'centre';
 if(/^(?:Avenue |Boulevard |Place de la Gare|Rue (?:de Lausanne|des Communaux))/i.test(n)||['primary','secondary','tertiary','link'].includes(r.k))return 'avenue';
 if(walk(r))return 'path';
 if(r.k==='service')return 'service';
 return 'residential';
}
export function regionalStreetProfile(id,r){
 if(id==='vevey')return veveyStreetProfile(r);
 if(!['cff','montreux','villeneuve'].includes(id))return null;
 if(r.bridge||r.k==='steps')return null;
 const n=(r.n||'').trim();
 if(r.surface==='unpaved')return 'trail';
 if(/^(?:Quai |Le Quai|Promenade du Lac|Promenade des)/i.test(n))return 'quay';
 if(id==='villeneuve'&&/^(Grand-Rue|Rue des Remparts|Place du Temple|Rue du Lac|Rue du Collège|Place de la Laiterie)/i.test(n))return 'centre';
 if(id==='montreux'&&/^(Grand-Rue|Rue du Marché|Place du Marché|Rue du Théâtre|Place de la Paix)/i.test(n))return 'centre';
 if(id==='cff'&&/^(Rue du Petit-Chêne|Place de la Gare|Passage |Rue du Simplon)/i.test(n))return 'centre';
 if(r.k==='pedestrian')return 'centre';
 if(/^(?:Avenue |Boulevard )/i.test(n)||['primary','secondary','tertiary','link'].includes(r.k))return 'avenue';
 if(walk(r))return 'path';
 return r.k==='service'?'service':'residential';
}
export function veveyPaving(roads,id='vevey'){
 const out=roads.map(r=>{
  const paving=cityPavedStreet(id,r), veveyStreet=regionalStreetProfile(id,r);
  return paving||veveyStreet?{...r,veveyPavers:paving,veveyStreet}:r;
 });
 return {roads:out,areas:id==='vevey'?VEVEY_PLACETTES:[],pavingLength:segs(out).filter(e=>e.r.veveyPavers).reduce((s,x)=>s+x.l,0)};
}
export function planVeveyBays(D,{floor,clear,blocked=[],id='vevey',inLane=false}){
 const bounds=LOCAL[id]?.bounds||defaultBounds;
 const all=segs(D.roads||[]).filter(e=>bounded(e.a,bounds)||bounded(e.b,bounds));
 const zones=(D.bus_stops||[]).flatMap(s=>[[s.x,s.z],...(s.platforms||[])]).map(p=>({p,r:11}));
 const obstacles=[...zones,...blocked];
 const bays=[],rows=new Map();
 const permit=(point,e)=>{
  if(!clear(...point)||!Number.isFinite(floor(...point)))return false;
  return !all.some(f=>f!==e &&
    distance(point,f)<(walk(f.r)? .7 : f.w*.5+.18));
 };
 const findSlot=(e,t,side)=>{
  const inner=e.w*.5+(inLane?-2.22:.36), outer=inner+2.12, half=2.56;
  const C=from(e,t,side*(inner+outer)*.5), box=[from(e,t-half,side*inner),from(e,t+half,side*inner),from(e,t+half,side*outer),from(e,t-half,side*outer)];
  if(obstacles.some(o=>n(o.p,C)<o.r+2.6)||bays.some(a=>n(C,a.center)<5.0))return null;
  // Keep the painted parking outside the driving lane, with a way around it on foot.
  const pts=[];
  for(const u of [-half,-half*.5,0,half*.5,half])
    for(const v of [inner,outer,(inner+outer)*.5,outer+.85,outer+1.25])pts.push(from(e,t+u,side*v));
  if(!pts.every(p=>permit(p,e)))return null;
  const yy=box.map(p=>floor(...p));
  if(Math.max(...yy)-Math.min(...yy)>.76)return null;
  return {name:e.r.n,center:C,box,grade:Math.max(...yy)-Math.min(...yy),edge:e};
 };
 const list=all.filter(e=>e.l>=14&&e.r.w>=4&&(LOCAL[id]?.name||corridor).test(e.r.n||'')&&!walk(e.r)&&(inLane?e.w>=8&&e.w<=13:e.r.k!=='primary'&&e.r.k!=='secondary')&&e.r.n!=='Place de la Gare').sort((a,b)=>b.l-a.l);
 for(const e of list){
  const nm=e.r.n;
  if((rows.get(nm)||0)>=5||bays.length>=55)continue;
  const before=bays.length;
  for(const side of [1,-1]){
   for(let t=7.0;t<=e.l-7.0;t+=2.8){
    if((rows.get(nm)||0)>=5)break;
    const a=findSlot(e,t,side);
    if(!a)continue;bays.push(a);rows.set(nm,(rows.get(nm)||0)+1);t+=2.65;
   }
   if(inLane&&bays.length>before)break;
  }
 }
 // Separate, clearly marked bays along the northern edge of the wide market square,
 // never on the promenade, in the middle of the market, or on the stairs.
 const apron={a:[-129.5,319.0],b:[-55.0,319.0],u:1,v:0,l:74.5,w:0.8,r:{n:'Grande Place'}};
 for(let i=0;i<(id==='vevey'?8:0);i++){
  const a=findSlot(apron,7.3+i*6.12,1);
  if(a)bays.push(a);
 }
 return bays;
}

export function drawVeveyBays(THREE,group,bays,floor,title='Vevey',renderOrder=0){
 if(!bays.length)return null;
 const paint=[];
 function append(dst,a,b,c,d){
  // Tessellate the thin outline on the same relief as the roads. No rigid slab.
  const steps=Math.max(1,Math.ceil(Math.max(n(a,b),n(d,c))/.36));
  for(let i=0;i<steps;i++){
   const p0=line(a,b,i/steps),p1=line(a,b,(i+1)/steps),q0=line(d,c,i/steps),q1=line(d,c,(i+1)/steps);
   const old=[p0,q0,p1,p1,q0,q1];
   // Front-facing regardless of which side of the street received the bay.
   const y=(q0[1]-p0[1])*(p1[0]-p0[0])-(q0[0]-p0[0])*(p1[1]-p0[1]);
   const ordered=y>0?old:[p0,p1,q0,p1,q1,q0];
   const lift=.061;
   for(const [x,z] of ordered)dst.push(x,floor(x,z)+lift,z);
  }
 }
 const dash=(a,b,width,dst)=>{
  const l=n(a,b);if(l<.1)return;const x=-(b[1]-a[1])*width/(2*l),z=(b[0]-a[0])*width/(2*l);
  append(dst,[a[0]+x,a[1]+z],[b[0]+x,b[1]+z],[b[0]-x,b[1]-z],[a[0]-x,a[1]-z]);
 };
 for(const o of bays){
  const [a,b,c,d]=o.box;
  dash(a,b,.145,paint);dash(d,c,.145,paint);dash(a,d,.145,paint);dash(b,c,.145,paint);
 }
 const created=[];
 for(const [pos,ink] of [[paint,true]]){
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
  // Slightly brighter than the road under lamps; still not a self-lit white UI overlay.
  const mat=ink?new THREE.MeshStandardMaterial({color:0xece8da,roughness:.90,emissive:0x36352f,emissiveIntensity:.22,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}):new THREE.MeshStandardMaterial({color:0x5e6263,roughness:.96,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
  const m=new THREE.Mesh(geo,mat);m.name=title+' · places blanches';m.receiveShadow=true;m.renderOrder=renderOrder;
  group.add(m);created.push(m);
 }
 return created;
}
