// The collision and blue edge use the same outlines. Nothing here loads another scene.
const cap=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export const OUCHY_EDGE=Object.freeze({id:'ouchy',x0:-158,x1:158,z0:-128,z1:28});
export function cityEdge(id,G){
 if(!G)return null;
 const off=G.step*.8;
 return {id,x0:G.x0+off,x1:G.x0+(G.nx-1)*G.step-off,z0:id==='cff'?G.z0+5:G.z0+off,z1:G.z0+(G.nz-1)*G.step-off};
}
export function activeMapEdge(sc,W){
 if(sc)return sc.mapEdge??null;
 if(W.xSolids||!Number.isFinite(W.play))return null;
 const p=W.play+40;
 return {id:'lausanne',x0:-p,x1:Math.max(p,Math.min((W.ring||400)-12,367)),z0:-p,z1:p};
}
export function limitMapEdge(p,r,b){
 if(!b||!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
 const x=cap(p.x,b.x0+r,b.x1-r),z=cap(p.z,b.z0+r,b.z1-r);
 if(x===p.x&&z===p.z)return false;
 p.edgeXZ={x:x!==p.x,z:z!==p.z};p.x=x;p.z=z;return true;
}
export function shoreContact(from,to,dry){
 if(!from||!dry(from.x,from.z)||dry(to.x,to.z))return null;
 let lo=0,hi=1;
 for(let n=0;n<13;n++){
  const t=(lo+hi)*.5;
  if(dry(from.x+(to.x-from.x)*t,from.z+(to.z-from.z)*t))lo=t;else hi=t;
 }
 const t=Math.max(0,lo-.07/Math.max(.07,Math.hypot(to.x-from.x,to.z-from.z)));
 return {x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t};
}
export function makeEdgeView(T,host){
 const root=new T.Group();root.name='Limites de carte · voile bleu';host.add(root);
 const frame=(pts,col)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));return new T.LineSegments(g,new T.LineBasicMaterial({color:col,transparent:true,opacity:0,depthWrite:false}));};
 const edges=Array.from({length:4},()=>{
  const g=new T.PlaneGeometry(1,1);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0x449bfd,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}));
  const l=frame([[-.5,-.5,.001],[.5,-.5,.001],[-.5,.5,.001],[.5,.5,.001]],0x9cd8ff);
  m.add(l);root.add(m);return {m,l};
 });
 return (b,p,hidden=false)=>{
  root.visible=!!b&&!hidden;
  if(!root.visible)return;
  const H=p.fly?45:18,cl=(v,a,c)=>cap(v,a+1,c-1);
  edges.forEach(({m,l},i)=>{
    const along=i<2,at=i===0?b.x0:i===1?b.x1:i===2?b.z0:b.z1;
    const signed=(along?p.x:p.z)-at,dist=Math.abs(signed),alpha=.5*cap((13-dist)/9,0,1);
    m.visible=alpha>.01;
    if(!m.visible)return;
    const lo=along?b.z0:b.x0,hi=along?b.z1:b.x1,here=cl(along?p.z:p.x,lo,hi);
    const start=Math.max(lo,here-32),end=Math.min(hi,here+32),c=(start+end)*.5;
    m.position.set(along?at:c,p.y+H*.30,along?c:at);m.scale.set(end-start,H,1);
    m.rotation.y=along?Math.PI/2:0;m.material.opacity=alpha;l.material.opacity=alpha;
  });
 };
}
