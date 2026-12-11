// Optional street-level route. A game-only bypass keeps the historical buildings.
export const CITE_CONNECTOR = {
 n:'Passage piéton de la Cité', k:15, w:1.36, car:false, scenicCite:true,
 p:[[134.6,-74.2],[134.5,-74],[134,-78],[131.5,-81.5],[131.5,-84],[134.5,-90.5],[140.5,-94],[144,-95.5],[144.5,-95],[145,-94.5],[145.5,-94],[153,-91.5],[159.5,-89],[159.6,-88.8]]
};
export function installCiteWalk(roads){
 const flights=roads.filter(r=>r.n==='Escaliers du Marché');
 const low=[[80.2,-6.3],[90.7,-24.5],[117.4,-54.1],[126.3,-65.7],[134.6,-74.2]];
 const route=[];
 for(let i=0;i<low.length-1;i++){
   const [x,z]=low[i], next=low[i+1];
   const a=flights.find(r=>r.p[0][0]===x&&r.p[0][1]===z&&r.p.at(-1)[0]===next[0]);
   if(!a) return null;
   route.push(...a.p.slice(0,-1));
 }
 if(!roads.some(r=>r.scenicCite)) roads.push(CITE_CONNECTOR);
 return {points:route.concat(CITE_CONNECTOR.p), stops:[
  {x:80.2,z:-6.3,title:'Palud · pied des escaliers'},
  {x:117.4,z:-54.1,title:'Pierre-Viret · prudence en traversant'},
  {x:134.6,z:-74.2,title:'Passage de la Cité · détour piéton'},
  {x:159.6,z:-88.8,title:'Cathédrale · parvis'}
 ]};
}
export function walkCue(w,player,step=0){
 if(!w || player.fly||player.car||player.inactive) return {step,text:'Balade en pause · continue à pied'};
 const p=w.stops[Math.min(step,w.stops.length-1)],d=Math.hypot(p.x-player.x,p.z-player.z);
 if(d<(w.radius||3.6) && Math.abs((player.y??p.y)-p.y)<3.2){if(step===w.stops.length-1)return {step,done:true,text:'Arrivée · '+(w.end||'parvis de la Cathédrale')};return walkCue(w,player,step+1);}
 return {step,text:p.title+' · '+Math.max(1,Math.round(d))+' m'};
}
export function detailCiteWalk(THREE,scene,w,ground,blocked){
 if(!w)return;
 for(const p of w.stops)p.y=ground(p.x,p.z);
 const group=new THREE.Group();group.name='Signalétique · Palud - Cathédrale';scene.add(group);
 const iron=new THREE.MeshStandardMaterial({color:0x435459,roughness:.66});
 const cap=new THREE.MeshStandardMaterial({color:0xc7b287,roughness:.79});
 const board=(title,sub)=>{
  const c=document.createElement('canvas');c.width=512;c.height=160;const q=c.getContext('2d');
  q.fillStyle='#172d30';q.fillRect(0,0,512,160);
  q.strokeStyle='#bba172';q.lineWidth=5;q.strokeRect(12,12,488,136);
  q.font='700 36px system-ui';q.fillStyle='#f3e7ca';q.textAlign='center';q.fillText(title,256,69);
  q.font='600 23px system-ui';q.fillStyle='#d6bd91';q.fillText(sub,256,112);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:false,depthWrite:false,toneMapped:false}));
 };
 const names=[['ESCALIERS DU MARCHÉ','01 · DEPUIS LA PALUD'],['PIERRE-VIRET','02 · TRAVERSÉE'],['PASSAGE DE LA CITÉ','03 · PAR LA RUELLE'],['CATHÉDRALE','04 · PARVIS']];
 for(let i=0;i<w.stops.length;i++){
  const p=w.stops[i];
  for(const [dx,dz] of [[1.8,0],[-1.8,0],[0,-1.9],[0,1.9],[2.3,1.2]]){
   const x=p.x+dx,z=p.z+dz,y=ground(x,z);
   if(Math.abs(y-p.y)>1.4||blocked(x,z,y+.8)||w.points.some(([a,b])=>Math.hypot(x-a,z-b)<.96))continue;
   const foot=new THREE.Mesh(new THREE.BoxGeometry(.29,.16,.29),cap);foot.position.set(x,y+.08,z);group.add(foot);
   const pole=new THREE.Mesh(new THREE.CylinderGeometry(.032,.044,2.05,7),iron);pole.position.set(x,y+1.05,z);group.add(pole);
   const sign=board(...names[i]);sign.position.set(x,y+2.06,z);sign.scale.set(2.95,.92,1);group.add(sign);break;
  }
 }
}
