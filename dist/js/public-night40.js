// Public-space navigation at night: no lamps, textures, collisions or save fields.
const LIMIT=8;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,v)=>{const q=clamp((v-a)/(b-a),0,1);return q*q*(3-2*q);};
const span=(x,z,a,b)=>Math.hypot(x-a,z-b);
export function createPublicNightGuides(T,parent,points,{floor}={}){
 const ids=new Set();
 const spots=(points||[]).filter(p=>{
  if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id)||!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
  const y=p.y??floor?.(p.x,p.z);if(!Number.isFinite(y))return false;
  ids.add(p.id);return true;
 }).slice(0,LIMIT).map(p=>({...p,y:p.y??floor(p.x,p.z)}));
 const ps=[],rgb=[],mark=[],alpha=[];
 const vertex=(p,c,mi,a)=>{ps.push(...p);rgb.push(c.r,c.g,c.b);mark.push(mi);alpha.push(a);};
 const quad=(q,c,i,aa)=>{for(const n of [0,1,2,0,2,3])vertex(q[n],c,i,aa[n]);};
 for(let i=0;i<spots.length;i++){
  const p=spots[i],c=new T.Color(p.color??0xf3c78b);
  const HEIGHT=Number.isFinite(p.height)?clamp(p.height,3,24):16;
  const radius=Number.isFinite(p.radius)?clamp(p.radius,1.3,3.5):2.1;
  const top=(r,a)=>{
   const x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;
   const sampled=floor?.(x,z);
   if(floor&&(!Number.isFinite(sampled)||Math.abs(sampled-p.y)>1.2))return null;
   return [x,(sampled??p.y)+.18,z];
  };
  // An open dotted halo, wrapped to the actual nearby floor, never through ledges.
  for(let j=0;j<36;j++){
   if(j%3===2)continue;
   const a=j*Math.PI/18,b=(j+1)*Math.PI/18;
   const p0=top(radius-.105,a),p1=top(radius-.105,b),q1=top(radius+.105,b),q0=top(radius+.105,a);
   if([p0,p1,q1,q0].every(Boolean))quad([p0,p1,q1,q0],c,i,[.52,.52,.52,.52]);
  }
  for(let j=0;j<3;j++){
   const angle=j*Math.PI/3,ux=Math.cos(angle),uz=Math.sin(angle);
   const v=(dx,dy)=>[p.x+ux*dx,p.y+dy,p.z+uz*dx];
   // Soft, thin aperture: peak near ankle height, progressively transparent above.
   for(const [a,b,oa,ob] of [[0,HEIGHT*.09,.02,.32],[HEIGHT*.09,HEIGHT*.39,.32,.19],[HEIGHT*.39,HEIGHT,.19,0]]){
    quad([v(-.24,a),v(0,a),v(0,b),v(-.24,b)],c,i,[0,oa,ob,0]);
    quad([v(0,a),v(.24,a),v(.24,b),v(0,b)],c,i,[oa,0,0,ob]);
   }
  }
 }
 const opacity=new Float32Array(LIMIT);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(ps,3));
 geo.setAttribute('lampTint',new T.Float32BufferAttribute(rgb,3));
 geo.setAttribute('lampPoint',new T.Float32BufferAttribute(mark,1));
 geo.setAttribute('lampOpacity',new T.Float32BufferAttribute(alpha,1));
 if(spots.length)geo.computeBoundingSphere();
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthTest:true,depthWrite:false,blending:T.NormalBlending,
  uniforms:{uNightGuide:{value:opacity}},toneMapped:false,
  vertexShader:`attribute vec3 lampTint; attribute float lampPoint; attribute float lampOpacity;
  varying vec3 vTint; varying float vOpacity;
  uniform float uNightGuide[${LIMIT}];
  void main(){ vTint=lampTint; vOpacity=lampOpacity*uNightGuide[int(lampPoint+.5)];
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:`varying vec3 vTint; varying float vOpacity;
  void main(){if(vOpacity<.005)discard; gl_FragColor=vec4(vTint,vOpacity);
   #include <colorspace_fragment>
  }`
 });
 const object=new T.Mesh(geo,mat);object.name='Balises nocturnes · activités publiques';object.visible=false;object.renderOrder=7;
 parent.add(object);
 function update({night=0,player,enabled=true,selected=null,time=0}={}){
  if(!enabled||!player||player.inactive||player.car||!Number.isFinite(night)||night<=.28||![player.x,player.y,player.z].every(Number.isFinite)){
   opacity.fill(0);object.visible=false;return [];
  }
  const results=[],hasTarget=spots.some(s=>s.id===selected);
  const mood=smooth(.28,.84,night), phase=Number.isFinite(time)?time:0;
  for(let i=0;i<spots.length;i++){
   const s=spots[i],focused=s.id===selected,d=span(s.x,s.z,player.x,player.z),dy=player.y-s.y;
   const under=smooth(-4,-1.8,dy),above=1-smooth(55,126,dy);
   const reach=1-smooth(focused?82:41,focused?205:112,d);
   const emphasis=focused?1:hasTarget?.49:.75;
   opacity[i]=mood*under*above*reach*emphasis*(.95+.05*Math.sin(phase*.9+i*.75));
   if(opacity[i]>.021)results.push(s.id);
  }
  object.visible=results.length>0;return results;
 }
 return {object,spots,update,dispose(){object.removeFromParent();geo.dispose();mat.dispose();}};
}
