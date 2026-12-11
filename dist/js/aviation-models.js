// Original lightweight civilian airframes: local -Z is forward, +Y is up.
// Visual references: Diamond DA40, Twin Otter on floats, Cessna Citation CJ4, Cirrus Vision Jet; no imported OEM assets.
export const AIRCRAFT = [
  {id:'school',name:'Aiglon 40',description:'Monomoteur-école à aile basse, verrière panoramique et train fixe.',price:13500,source:'https://www.diamondaircraft.com/en/flight-school-solution/aircraft/da40/tech-specs/'},
  {id:'float',name:'Mouette du Léman',description:'Bimoteur à aile haute, deux flotteurs et livrée des quais.',price:24800,source:'https://dehavilland.com/wp-content/uploads/2025/03/DHC_Twin_Otter_300-G_FLOATS_Spec_Sheet_v1_DIGITAL.pdf'},
  {id:'vision',name:'Orbe V',description:'Jet privé compact, moteur dorsal et empennage en V.',price:39500,source:'https://cirrusaircraft.com/aircraft/vision-jet/'},
  {id:'jet',name:'Équinoxe CJ',description:'Biréacteur d’affaires, aile en flèche, nacelles arrière et empennage en T.',price:58000,source:'https://cessna.txtav.com/-/media/cessna/files/product-cards/citation/citation_cj4_gen3_product_card.ashx'}
];
const RINGS = {
  school:[[-3.65,.13,.15,.08],[-3.43,.34,.31,.12],[-2.91,.46,.43,.11],[-1.88,.55,.48,.09],[-.65,.64,.59,.1],[.52,.61,.54,.08],[1.42,.44,.37,.10],[2.72,.25,.24,.16],[3.58,.12,.15,.23],[3.94,.018,.027,.24]],
  float:[[-4.43,.06,.10,.23],[-4.16,.52,.47,.20],[-3.68,.68,.63,.12],[-2.9,.77,.73,.07],[-1.82,.80,.78,.03],[1.34,.78,.76,.02],[2.65,.62,.60,.05],[3.79,.31,.31,.15],[4.52,.12,.12,.26],[4.86,.014,.022,.31]],
  vision:[[-4.51,.035,.04,-.14],[-4.20,.34,.29,-.13],[-3.65,.56,.52,-.09],[-2.86,.77,.71,-.035],[-1.90,.92,.83,0.02],[-.57,.97,.84,.02],[.9,.92,.80,.02],[2.12,.76,.67,.05],[3.29,.53,.53,.11],[4.23,.29,.31,.15],[4.70,.022,.026,.20]],
  jet:[[-5.83,.04,.05,-.17],[-5.51,.28,.28,-.15],[-4.92,.52,.52,-.09],[-4.09,.69,.67,-.02],[-3.14,.86,.84,.015],[-1.47,.95,.94,.02],[1.84,.94,.91,.02],[3.27,.77,.73,.06],[4.47,.47,.43,.13],[5.51,.21,.22,.17],[6.08,.02,.024,.22]]
};
function skin(T,rings,material,segments=20){
  const p=[],i=[];
  for(const [z,w,h,y] of rings) for(let k=0;k<segments;k++){
    const t=2*Math.PI*k/segments;p.push(w*Math.cos(t),y+h*Math.sin(t),z);
  }
  for(let j=1;j<rings.length;j++) for(let k=0;k<segments;k++){
    const a=(j-1)*segments+k,b=(j-1)*segments+(k+1)%segments;
    i.push(a,b,a+segments,b,b+segments,a+segments);
  }
  for(let k=1,k1=segments*(rings.length-1);k<segments-1;k++) i.push(0,k+1,k,k1,k1+k,k1+k+1);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(i);g.computeVertexNormals();return new T.Mesh(g,material);
}
function loft(T,sections,material){
  // Cambered, tapering wing or tail. Section arrays: x, y, leading Z, trailing Z, thickness.
  const p=[],idx=[],profile=[[0,0],[.25,.78],[.62,.55],[1,0],[.67,-.25],[.25,-.34]];
  for(const [x,y,front,back,t] of sections) for(const [c,h] of profile) p.push(x,y+h*t,front+c*(back-front));
  for(let j=1;j<sections.length;j++) for(let k=0;k<6;k++){
    const a=(j-1)*6+k,b=(j-1)*6+(k+1)%6;idx.push(a,b,a+6,b,b+6,a+6);
  }
  for(let k=1,i=(sections.length-1)*6;k<5;k++)idx.push(0,k+1,k,i,i+k,i+k+1);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return new T.Mesh(g,material);
}
export function buildAircraft(T,id='school'){
  if(!Object.hasOwn(RINGS,id))id='school';
  const school=id==='school',floats=id==='float',small=id==='vision',jet=id==='jet',jets=small||jet;
  const model=new T.Group();model.name=AIRCRAFT.find(a=>a.id===id).name;model.userData.props=[];model.userData.ownsResources=true;
  const body=new T.Group();body.position.y=floats?1.59:jets?1.46:1.05;model.add(body);
  const material=(color,roughness=.33,metalness=.18,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  const paint=material(school?0xecefed:floats?0xf9f4ea:small?0x668196:0xf1f4f6,.3,.36);
  const stripe=material(school?0x205a9d:floats?0xc55228:small?0x344c63:0x102a49,.3,.29);
  const trim=material(jets?0xb99554:0xd4e1ed,.34,.50);
  const glass=material(0x24485d,.19,.42,{emissive:0x101a25,emissiveIntensity:.28,side:T.DoubleSide});
  const structural=material(0x4b5662,.43,.59,{side:T.DoubleSide});
  const wingPaint=material(paint.color,.33,.3,{side:T.DoubleSide});
  const accent=material(stripe.color,.33,.31,{side:T.DoubleSide});
  const lampR=material(0xfb392b,.25,.05,{emissive:0xc20d09,emissiveIntensity:1.4});
  const lampG=material(0x4bf4c1,.25,.05,{emissive:0x13b88a,emissiveIntensity:1.4});
  const lampW=material(0xffffff,.23,.03,{emissive:0xfff9e9,emissiveIntensity:1.05});
  const dark=material(0x181f27,.64,.16);
  const axle=material(0x90a1ae,.39,.58);
  const sphere=new T.SphereGeometry(1,12,8);
  const boxG=new T.BoxGeometry(1,1,1);
  const tubeG=new T.CylinderGeometry(1,1,1,12);
  function mesh(parent,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;}
  function oval(parent,m,x,y,z,a,b,c){const o=mesh(parent,sphere,m,x,y,z);o.scale.set(a,b,c);return o;}
  function box(parent,m,x,y,z,a,b,c){const o=mesh(parent,boxG,m,x,y,z);o.scale.set(a,b,c);return o;}
  function bar(parent,m,a,b,r){const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p),o=mesh(parent,tubeG,m,...p.add(q).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize());o.scale.set(r,v.length(),r);return o;}
  const shell=RINGS[id];body.add(skin(T,shell,paint));
  // Continuous paint section follows the fuselage rather than hovering away from it.
  function panel(rows,a,b,m,offset=.009){
    const p=[],ind=[];const steps=8;
    for(const [z,w,h,y] of rows)for(let n=0;n<=steps;n++){
      const t=a+(b-a)*n/steps;p.push((w+offset)*Math.cos(t),y+(h+offset)*Math.sin(t),z);
    }
    for(let j=1;j<rows.length;j++)for(let k=0;k<steps;k++){
      const a=(j-1)*(steps+1)+k,b=j*(steps+1)+k;ind.push(a,a+1,b,a+1,b+1,b);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ind);g.computeVertexNormals();body.add(new T.Mesh(g,m));
  }
  panel(shell.slice(1,-1),-.51,-.33,accent,.017); panel(shell.slice(1,-1),Math.PI+.33,Math.PI+.51,accent,.017);
  const glassRows=school?shell.slice(3,7):floats?shell.slice(2,5):small?shell.slice(2,5):shell.slice(3,5);
  panel(glassRows,.41,2.73,glass,.04);
  const panes=(jets||floats)?(jet?6:4):0;
  // Each rounded inset sits on the visible shoulder of the fuselage.
  function sectionAt(z){
    for(let i=1;i<shell.length;i++){const a=shell[i-1],b=shell[i];
      if(z<=b[0]) {const n=(z-a[0])/(b[0]-a[0]);return a.map((x,k)=>x+(b[k]-x)*n);}
    }
    return shell.at(-1);
  }
  for(const s of [-1,1])for(let j=0;j<panes;j++){
    const z=(floats?-1.55:jet?-2.42:-1.48)+j*(jet?.72:.70);
    const [,w,h,y]=sectionAt(z);
    const o=oval(body,glass,s*w*.976,y+h*.25,z,.025,jets?.142:.153,jets?.181:.21);
    o.rotation.y=s*.025;
  }
  if(school){
    // Narrow canopy frame and a pair of cockpit silhouettes visible as raised rear shoulders.
    panel(shell.slice(4,6),1.52,1.64,wingPaint,.045);
    oval(body,trim,0,.09,-3.64,.23,.22,.19);
  }
  const span=school?5.03:floats?5.83:jet?6.34:4.93;
  const wy=floats?.67:-.38;
  const zLead=school?-1.14:floats?-1.53:jet?-1.18:-.82;
  const zBack=school?1.10:floats?1.20:jet?1.70:1.66;
  const sweep=jets?2.09:.74;
  function pair(sections,mat){
    body.add(loft(T,sections,mat));
    const left=loft(T,sections,mat);left.scale.x=-1;body.add(left);
  }
  pair([[0,wy,zLead,zBack,.25],[span*.25,wy+.06,zLead+sweep*.23,zBack+.14,.23],[span*.72,wy+.19,zLead+sweep*.68,zBack+.29,.14],[span*.93,wy+.27,zLead+sweep,zBack+.38,.085],[span,wy+.30,zLead+sweep+.18,zLead+sweep+.32,.023]],wingPaint);
  for(const s of [-1,1]){
    const y=wy+.30,z=zLead+sweep+.25;
    oval(body,s<0?lampR:lampG,s*span,y,z,.097,.061,.115);
    if(jets){const tip=loft(T,[[span*.95,y,z-.23,z+.38,.06],[span*1.015,y+.34,z+.16,z+.64,.045],[span*1.032,y+.45,z+.33,z+.56,.018]],accent);tip.scale.x=s;body.add(tip);}
    // Subtle flap seam under the raised rear surface.
    const f=loft(T,[[span*.29,wy+.098,zBack-.17,zBack-.12,.01],[span*.83,wy+.252,zBack+.23,zBack+.27,.008]],structural);f.scale.x=s;body.add(f);
  }
  if(small){
    pair([[.06,.26,2.68,4.32,.14],[1.14,.98,3.09,4.35,.105],[2.10,1.67,3.82,4.56,.041],[2.20,1.68,4.05,4.54,.02]],accent);
  }else{
    const k=jet?1.18:1.0,z=jet?3.96:floats?3.35:2.55;
    // Build fin using the same wing loft, then rotate the span onto the vertical axis.
    const fin=loft(T,[[0,.06,z,z+1.76*k,.16],[.87*k,.06,z+.35,z+1.64*k,.12],[1.64*k,.05,z+.77,z+1.52*k,.055],[1.71*k,.04,z+.91,z+1.44*k,.025]],accent);
    fin.rotation.z=Math.PI/2;fin.position.set(.052,.14,0);body.add(fin);
    const y=jet?2.08:floats?.54:.55;
    pair([[0,y,z+.63,z+1.76*k,.135],[1.18*k,y+.035,z+.90,z+1.78*k,.106],[1.99*k,y+.10,z+1.11,z+1.81*k,.054],[2.08*k,y+.11,z+1.22,z+1.71*k,.022]],wingPaint);
    oval(body,lampW,0,y+.045,z+1.61*k,.063,.045,.077);
  }
  function nacelle(x,y,z,r,L){
    const n=new T.Group();n.position.set(x,y,z);body.add(n);
    n.add(skin(T,[[-L/2,r*.79,r*.79,0],[-L*.43,r,r,0],[L*.13,r*.96,r*.96,0],[L*.45,r*.68,r*.68,0],[L*.5,r*.58,r*.58,0]],stripe,16));
    const intakeG=new T.TorusGeometry(r*.78,r*.105,6,16);
    mesh(n,intakeG,axle,0,0,-L*.503);
    const disk=new T.CircleGeometry(r*.69,16);const a=mesh(n,disk,dark,0,0,-L*.508);a.rotation.y=Math.PI;
    const rear=mesh(n,new T.TorusGeometry(r*.48,r*.11,6,16),structural,0,0,L*.502);
    mesh(n,new T.CircleGeometry(r*.42,16),dark,0,0,L*.508);
    return n;
  }
  function prop(parent,x,y,z,r){
    const p=new T.Group();p.position.set(x,y,z);parent.add(p);model.userData.props.push(p);
    oval(p,axle,0,0,-.03,.11,.11,.17);
    for(let n=0;n<3;n++){
      const pivot=new T.Group();pivot.rotation.z=n*2*Math.PI/3;p.add(pivot);
      const blade=oval(pivot,dark,0,r*.53,0,r*.085,r*.48,.038);blade.rotation.z=-.14;
      oval(pivot,trim,.057,r*.92,0,r*.058,r*.07,.039);
    }
  }
  if(school){prop(body,0,.10,-3.84,.93);}
  if(floats){
    for(const s of [-1,1]){
      const n=nacelle(s*2.06,.31,-.96,.36,1.63);
      prop(n,0,0,-.90,.88);
      const f=skin(T,[[-3.98,.024,.025,.24],[-3.62,.23,.15,.21],[-2.64,.43,.22,.23],[-.42,.47,.25,.252],[1.00,.42,.17,.22],[2.87,.27,.13,.22],[3.35,.06,.09,.23]],wingPaint,16);
      f.position.x=s*1.78;model.add(f);
      for(const z of [-1.55,1.28])bar(model,structural,[s*.77,1.24,z],[s*1.78,.49,z+.28],.055);
      bar(model,structural,[s*1.78,.5,-1.27],[s*.46,1.20,1.30],.045);
    }
    for(const z of [-1.21,1.32])bar(model,structural,[-1.76,.49,z],[1.76,.49,z],.044);
  }
  if(jet)for(const s of [-1,1]){bar(body,structural,[s*.57,.21,2.75],[s*1.20,.44,2.83],.18);nacelle(s*1.28,.47,2.78,.46,1.91);}
  if(small){bar(body,structural,[0,.62,1.97],[0,.90,2.26],.22);nacelle(0,1.0,2.18,.43,1.72);}
  if(!floats){
    for(const [x,z,r] of [[0,jet?-3.65:small?-2.92:-2.44,.18],[-1*(jet?1.31:1.10),jet?.65:small?.62:.72,.24],[(jet?1.31:1.10),jet?.65:small?.62:.72,.24]]){
      bar(model,axle,[x*.94,body.position.y-.36,z],[x,r,z],.051);
      const w=mesh(model,tubeG,dark,x,r,z);w.scale.set(r,.114,r);w.rotation.z=Math.PI/2;
      for(const s of [-1,1]){const h=mesh(model,tubeG,axle,x+s*.057,r,z);h.scale.set(r*.52,.012,r*.52);h.rotation.z=Math.PI/2;}
      if(school&&x!==0)oval(model,paint,x,r+.12,z,.115,.158,.279);
    }
  }
  oval(body,lampR,0,floats?.79:jets?.84:.61,floats?1.15:school?-.44:.69,.052,.034,.05);
  // Merge static meshes by material, leaving only moving propellers and one mesh per paint/glass/light.
  // Bake mirror-facing triangles when flattening to world-local coordinates.
  model.updateMatrixWorld(true);
  const batches=new Map(),parts=[],tmp=new T.Vector3(),norm=new T.Vector3(),normal=new T.Matrix3();
  model.traverse(o=>{
    if(!o.isMesh)return;
    for(let a=o.parent;a&&a!==model;a=a.parent)if(model.userData.props.includes(a))return;
    const g=o.geometry,pa=g.getAttribute('position'),na=g.getAttribute('normal'),idx=g.index;
    if(!na)return;
    const a=batches.get(o.material)||{p:[],n:[],i:[]};batches.set(o.material,a);
    const base=a.p.length/3; normal.getNormalMatrix(o.matrixWorld);
    for(let j=0;j<pa.count;j++){
      tmp.fromBufferAttribute(pa,j).applyMatrix4(o.matrixWorld);a.p.push(tmp.x,tmp.y,tmp.z);
      norm.fromBufferAttribute(na,j).applyNormalMatrix(normal);a.n.push(norm.x,norm.y,norm.z);
    }
    const count=idx?idx.count:pa.count;const flip=o.matrixWorld.determinant()<0;
    for(let j=0;j<count;j+=3){const at=k=>base+(idx?idx.getX(k):k);a.i.push(at(j),at(j+(flip?2:1)),at(j+(flip?1:2)));}
    parts.push(o);
  });
  const oldGeom=new Set();
  for(const p of parts){if(p.geometry!==sphere&&p.geometry!==tubeG)oldGeom.add(p.geometry);p.removeFromParent();}
  for(const g of oldGeom)g.dispose();
  boxG.dispose();
  if(!model.userData.props.length)sphere.dispose();
  tubeG.dispose();
  for(const [m,a] of batches){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));g.setIndex(a.i);g.computeBoundingSphere();model.add(new T.Mesh(g,m));
  }
  return model;
}
