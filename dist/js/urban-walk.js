// Squares imagined for the game's map around the real Riponne and Cité alignment.
export const WALK_GARDENS = [
 {name:'Square des Arcades',x:-29,z:-137,hw:5.8,hd:4.4,entrance:'north'},
 {name:'Jardin de la Cité',x:155,z:-54,hw:5.8,hd:4.6,entrance:'east'},
];
export function gardenAt(x,z){
 return WALK_GARDENS.some(p=>Math.abs(x-p.x)<p.hw-.6&&Math.abs(z-p.z)<p.hd-.6&&(p.entrance==='north'?Math.abs(x-p.x)>1.27:Math.abs(z-p.z)>1.27));
}
export function gardenReserve(x,z){
 return WALK_GARDENS.some(p=>Math.abs(x-p.x)<p.hw+2&&Math.abs(z-p.z)<p.hd+2);
}
export function buildWalkGardens(THREE,scene,h,solid,parkMat,timberMat){
 const root=new THREE.Group();root.name='Deux squares de Lausanne';
 const rock=new THREE.MeshStandardMaterial({color:0xa7987b,roughness:.88});
 const coping=new THREE.MeshStandardMaterial({color:0xcac2ad,roughness:.75});
 const iron=new THREE.MeshStandardMaterial({color:0x32464a,roughness:.55,metalness:.35});
 const shrubs=new THREE.MeshStandardMaterial({color:0x445d3b,roughness:.91});
 const floral=new THREE.MeshStandardMaterial({color:0x82658e,roughness:.79});
 const put=(mat,geo,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.receiveShadow=true;root.add(m);return m;};
 const box=(m,w,H,d,x,z,y=h(x,z)+H*.5)=>put(m,new THREE.BoxGeometry(w,H,d),x,y,z);
 const ground=(x,z,w,d,mat)=>{
  const geo=new THREE.PlaneGeometry(w,d,Math.ceil(w/.6),Math.ceil(d/.6)).rotateX(-Math.PI/2),pos=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<pos.count;i++){const px=x+pos.getX(i),pz=z+pos.getZ(i);pos.setY(i,h(px,pz)+.135);uv.setXY(i,px,pz);}
  geo.computeVertexNormals();return put(mat,geo,x,0,z);
 };
 for(const p of WALK_GARDENS){
  const {x,z,hw,hd}=p,n=p.entrance==='north';
  if([[0,0],[-hw,-hd],[hw,-hd],[-hw,hd],[hw,hd]].some(([u,v])=>solid(x+u,z+v,h(x+u,z+v)+1)))continue;
  const patches=n?[[-3.35,0,4,7],[3.35,0,4,7]]:[[0,-2.65,10.6,2.7],[0,2.65,10.6,2.7]];
  for(const [u,v,w,d] of patches)ground(x+u,z+v,w,d,parkMat);
  const edges=n?[[-hw,0,.34,hd*2],[hw,0,.34,hd*2],[-3.58,-hd,4.2,.34],[3.58,-hd,4.2,.34],[-3.58,hd,4.2,.34],[3.58,hd,4.2,.34]]:[[0,-hd,hw*2,.34],[0,hd,hw*2,.34],[-hw,-2.7,.34,3.25],[-hw,2.7,.34,3.25],[hw,-2.7,.34,3.25],[hw,2.7,.34,3.25]];
  for(const [u,v,w,d] of edges){
   const k=Math.ceil(Math.max(w,d)/2),dx=w>d?w/k:0,dz=d>w?d/k:0;
   for(let i=0;i<k;i++){
    const a=x+u+dx*(i-(k-1)/2),b=z+v+dz*(i-(k-1)/2),y=h(a,b),w1=dx||w,d1=dz||d;
    box(rock,w1,.27,d1,a,b,y+.095);box(coping,w1,.075,d1+.06,a,b,y+.27);
   }
  }
  const bench=(u,v,turn)=>{
   const a=x+u,b=z+v,y=h(a,b),c=new THREE.Group();
   c.position.set(a,y,b);c.rotation.y=turn?Math.PI/2:0;
   const part=(mat,w,H,d,u0,v0,y0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,H,d),mat);m.position.set(u0,y0,v0);m.receiveShadow=true;c.add(m);};
   part(timberMat,1.85,.085,.45,0,0,.49);part(timberMat,1.85,.34,.08,0,-.23,.72);
   for(const o of [-.72,.72])part(iron,.10,.52,.42,o,0,.26);
   root.add(c);
  };
  bench(n?-3.2:0,n?0:-2.7,!n);bench(n?3.2:0,n?0:2.7,!n);
  for(const [u,v] of (n?[[-4.3,2.75],[4.3,-2.75]]:[[-3.4,2.65],[3.6,-2.65]])){
   const a=x+u,b=z+v,y=h(a,b);
   put(timberMat,new THREE.CylinderGeometry(.095,.13,2.55,7),a,y+1.27,b);
   put(shrubs,new THREE.IcosahedronGeometry(1.28,1),a,y+2.94,b);
   for(let j=0;j<3;j++)put(floral,new THREE.IcosahedronGeometry(.19,0),a+.23*(j-1),y+.19,b+.53);
  }
 }
 scene.add(root);return root;
}
