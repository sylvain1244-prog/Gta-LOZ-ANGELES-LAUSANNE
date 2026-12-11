// Coupe de la rue et traversées : référentiel commun au décor et au GPS.
export const OUCHY_STREET = Object.freeze({ min:-158, max:158, roadNorth:-56, roadSouth:-44, walkNorth:-58, walkSouth:-42, crossHalf:2.05 });
export const OUCHY_CROSSINGS = Object.freeze([-96, -30, -8, 0, 29.5, 96]);
export function ouchyWalkSpans(x,z,u,v) {
  // Ne pas peindre les allées par-dessus la chaussée, les trottoirs ou la dalle du quai.
  if(Math.max(z,v)>-3.5) return [];
  const bands=[[-128,-60],[-40,-14]];
  return bands.flatMap(([lo,hi])=>{
    if(z===v) return z>lo&&z<hi?[[x,z,u,v]]:[];
    const a=(lo-z)/(v-z), b=(hi-z)/(v-z), t0=Math.max(0,Math.min(a,b)),t1=Math.min(1,Math.max(a,b));
    return t1-t0>1e-5?[[x+(u-x)*t0,z+(v-z)*t0,x+(u-x)*t1,z+(v-z)*t1]]:[];
  });
}
export function buildOuchyStreets(THREE,{g,Y,b,ctex,std,box}) {
  const cfg=OUCHY_STREET, W=cfg.max-cfg.min;
  let seed=2231;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const tile=(c,w,h,kind)=>{
    const colors={
      asphalt:['#545758','#303437','#8c908d',0,0,0],
      granite:['#a29e91','#6f6e64','#c9c7bc',64,32,2],
      quai:['#b6ae9a','#797564','#d4c9b0',64,64,2],
      quaiOuest:['#a6abac','#737a7d','#cbc7b8',64,32,2],
      quaiEst:['#b2ab9b','#746f63','#d3c7af',32,64,2],
      gravier:['#b0a48c','#7f715d','#cdbfa4',0,0,0],
      herbe:['#597d43','#395c32','#8a9b5a',0,0,0]
    }[kind];
    const [base,shade,shine,sw,sh,joint]=colors;
    c.fillStyle=base;c.fillRect(0,0,w,h);
    for(let i=0;i<9500;i++){
      c.fillStyle=i%2?shade:shine;
      c.globalAlpha=.05+rnd()*(kind==='asphalt'?.32:.22);
      c.fillRect(rnd()*w,rnd()*h,1+rnd()*2.1,1+rnd()*(kind==='herbe'?4:2));
    }
    c.globalAlpha=1;
    // Near-field aggregate and weathered areas. These remain inside the painted slabs.
    for(let i=0;i<137;i++){
      const a=rnd(),x=rnd()*w,y=rnd()*h,d=2+rnd()*8;
      c.fillStyle=i%2?shade:shine;
      c.globalAlpha=(kind==='asphalt'?.035:.045)+a*.053;
      c.fillRect(x,y,d,d*(.3+.37*a));
    }
    c.globalAlpha=1;
    if(sw) for(let j=0;j<h;j+=sh){
      const shift=j/sh%2?sw/2:0;
      c.fillStyle=shade;c.fillRect(0,j,w,joint);
      for(let i=-sw+shift;i<w;i+=sw){
        c.fillStyle=shade;c.fillRect(i,j,2,sh);
        c.fillStyle=shine;c.fillRect(i+2,j+2,sw-4,1);
      }
    }
  };
  const materials={};
  for(const kind of ['asphalt','granite','quai','quaiOuest','quaiEst','gravier','herbe']) {
    const tex=ctex(256,256,(...params)=>tile(...params,kind),2,2);
    tex.repeat.set(1,1);
    materials[kind]=new THREE.MeshStandardMaterial({map:tex,roughness:kind==='asphalt'?.98:.91});
  }
  function surface(kind,w,d,x,z,y,scale){
    const p=new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,Y+y,z), uv=p.attributes.uv, ps=p.attributes.position;
    for(let i=0;i<uv.count;i++) uv.setXY(i,ps.getX(i)/scale,ps.getZ(i)/scale);
    const m=new THREE.Mesh(p,materials[kind]);m.name='Ouchy : '+kind;m.receiveShadow=true;g.add(m);
  }
  // Contiguous sectors of the original slab, not overlaid meshes.
  surface('quaiOuest',110,14,-103,-7,0,3.6);
  surface('quai',96,14,0,-7,0,3.2);
  surface('quaiEst',110,14,103,-7,0,2.8);
  surface('herbe',W,26,0,-27,-.012,5);
  // Parvis et chaussée : emprises distinctes, aucun recouvrement de deux matériaux.
  const pLeft=18.3,pRight=25.7,pNorth=-49.35;
  surface('asphalt',pLeft-cfg.min,12,(pLeft+cfg.min)/2,-50,-.006,4);
  surface('asphalt',cfg.max-pRight,12,(cfg.max+pRight)/2,-50,-.006,4);
  surface('asphalt',pRight-pLeft,pNorth-cfg.roadNorth,(pLeft+pRight)/2,(pNorth+cfg.roadNorth)/2,-.006,4);
  surface('gravier',W,68,0,-94,-.012,3.25);
  for(const z of [cfg.walkSouth,cfg.walkNorth])surface('granite',W,4,0,z,.029,1.9);
  surface('granite',pRight-pLeft,cfg.roadSouth-pNorth,22,(pNorth+cfg.roadSouth)/2,.029,1.9); // raccord de plain-pied au trottoir du m2
  // De petits seuils visuels, affleurants aux traversées ; aucun nouveau collider bloquant.
  const curb=std(0xbab5a6,{r:.88}), paint=std(0xf2d460,{r:.92}), line=std(0xe4e0d5,{r:.89}), tactile=std(0xc79043,{r:.92});
  function paintRect(mat,w,d,x,z,h){b.add(mat,new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,Y+h,z));}
  for(const z of [cfg.roadNorth,cfg.roadSouth]) {
    let left=cfg.min;
    const gaps=z===cfg.roadSouth?[...OUCHY_CROSSINGS,22].sort((a,b)=>a-b):OUCHY_CROSSINGS;
    for(const cross of [...gaps,cfg.max+cfg.crossHalf]){
      const half=cross===22?3.7:cfg.crossHalf;
      const right=cross-half;
      if(right>left)b.add(curb,box(right-left,.076,.16,(left+right)/2,Y+.018,z));
      left=cross+half;
    }
    if(z===cfg.roadSouth){
      paintRect(line,pLeft-cfg.min,.09,(pLeft+cfg.min)/2,z-.28,.004);
      paintRect(line,cfg.max-pRight,.09,(pRight+cfg.max)/2,z-.28,.004);
    }else paintRect(line,W,.09,0,z+.28,.004);
  }
  for(let x=cfg.min+3;x<cfg.max-2;x+=8) {
    if(OUCHY_CROSSINGS.some(v=>Math.abs(v-x)<cfg.crossHalf+2.1))continue;
    paintRect(line,3.25,.125,x,-50,.005);
  }
  for(const x of OUCHY_CROSSINGS){
    for(let i=0;i<12;i++)paintRect(paint,3.55,.55,x,-55.52+i*1.004,.012);
    for(const z of [cfg.roadNorth-.42,cfg.roadSouth+.42]){
      paintRect(tactile,3.45,.64,x,z,.035);
      for(let col=0;col<17;col++) for(let row=0;row<3;row++)
        paintRect(curb,.088,.088,x+(col-8)*.188,z+(row-1)*.165,.040);
    }
  }
  return { crossings:OUCHY_CROSSINGS, surfaces:materials };
}
