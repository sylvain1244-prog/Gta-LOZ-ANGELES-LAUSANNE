// Les balades suivent le réseau de la carte, jamais un raccourci à vol d’oiseau.
const routes = {
 ouchy:{title:'Des jardins au débarcadère',end:'Débarcadère', pairs:[[['m2',[22,-47.5]],['Embarcadère',[0,11]]],[['Jardin des Platanes',[-100,-30]],['Embarcadère',[0,11]]]]},
 montreux:{title:'Montreux, le long du lac',end:'Place du Marché',pairs:[[['Débarcadère','debarcadere'],['Place du Marché','marche']],[['Grand-Rue','grand_rue'],['Marché','marche']],[['Gare','gare'],['Grand-Rue','grand_rue']]]},
 vevey:{title:'De la Grande Place au lac',end:'Quai de Vevey',pairs:[[['Grande Place','grand_place'],['La Fourchette','fourchette']],[['Rue du Lac','rue_du_lac'],['Quai','quai']],[['Grande Place','grand_place'],['Rue du Lac','rue_du_lac']]]},
 villeneuve:{title:'Entre le bourg et le port',end:'Le port',pairs:[[['Grand-Rue','grand_rue'],['Le port','port']],[['Hôtel de Ville','hotel_de_ville'],['Grand-Rue','grand_rue']],[['Gare','gare'],['Hôtel de Ville','hotel_de_ville']]]},
};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function makeCityWalk(id,land,map,height,free){
 const def=routes[id], graph=map?.graph;
 if(!def||!graph?.walk)return null;
 const okay=(ax,az,bx,bz)=>{const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.18));let prev=null;
  for(let i=0;i<=n;i++){
   const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n,y=height(x,z);
   if(!Number.isFinite(y)||!free(x,z)||prev!==null&&Math.abs(y-prev)>.32)return false;
   prev=y;
  }
  return true;
 };
 for(const [begin,end] of def.pairs){
   const coord=([,a])=>Array.isArray(a)?a:land[a];
   const s=coord(begin),t=coord(end);
   if(!s||!t)continue;
   const p=graph.walk(s,t,okay,id==='ouchy'?15:75);
   if(!p||p.len>Math.max(180,dist(s,t)*2.8)||p.len<24)continue;
   // Jalons à des positions effectivement marchables, pas au centre d'un monument.
   const pts=p.pts, stops=[]; let distance=0,j=1;
   const stop=(xy,title)=>({x:xy[0],z:xy[1],y:height(...xy),title});
   stops.push(stop(pts[0],begin[0]));
   for(let i=1;i<pts.length-1&&j<3;i++){
     distance+=dist(pts[i-1],pts[i]);
     if(distance>=j*p.len/3&&dist(pts[i],pts.at(-1))>9){stops.push(stop(pts[i],j===1?'Suivre la promenade':'Dernière portion'));j++;}
   }
   stops.push(stop(pts.at(-1),end[0]));
   return {id,title:begin[0]+' → '+end[0],points:pts,stops,len:p.len,end:end[0],radius:6,mapSpan:Math.max(map.w||0,map.h||0)};
 }
 return null;
}
export function drawWalkOverlay(c,project,walk,step){
 c.save();c.beginPath();c.setLineDash([5,4]);c.lineJoin='round';c.strokeStyle='#a9e5bb';c.lineWidth=3.5;
 walk.points.forEach(([u,v],i)=>{const[x,y]=project(u,v);if(i)c.lineTo(x,y);else c.moveTo(x,y);});c.stroke();c.setLineDash([]);
 c.textAlign='center';c.textBaseline='middle';c.font='700 10px system-ui';
 walk.stops.forEach((st,i)=>{const[x,y]=project(st.x,st.z);c.beginPath();c.arc(x,y,7,0,7);c.fillStyle=i===step?'#f3d17a':'#a9e5bb';c.fill();c.fillStyle='#14272a';c.fillText(String(i+1),x,y+.5);});
 c.restore();
}

export function markCityWalk(THREE,group,walk,floor,free,label){
 if(!walk)return 0;
 const accent=new THREE.MeshStandardMaterial({color:0x36574f,roughness:.64,metalness:.12});
 let added=0;
 for(let i=0;i<walk.stops.length;i++){
  const p=walk.stops[i];
  let pos=null;
  for(const r of [1.85,2.55,3.1]){
   for(let k=0;k<8;k++){
    const a=Math.PI*k/4,x=p.x+r*Math.cos(a),z=p.z+r*Math.sin(a),y=floor(x,z);
    if(!Number.isFinite(y)||Math.abs(y-p.y)>.54||!free(x,z)||walk.points.some(([fx,fz])=>Math.hypot(fx-x,fz-z)<1.25))continue;
    pos=[x,y,z];break;
   }
   if(pos)break;
  }
  if(!pos)continue;
  const [x,y,z]=pos,q=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,1.85,6),accent);
  q.position.set(x,y+.925,z);group.add(q);
  const sign=label('Balade '+String(i+1).padStart(2,'0')+' · '+p.title,'#f2ebd4','#28433e',3.1);
  sign.position.set(x,y+1.91,z);group.add(sign);added++;
 }
 return added;
}
