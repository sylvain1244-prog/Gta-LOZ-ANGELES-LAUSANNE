// Décor original, à échelle de jeu, inspiré du Léman et des Alpes vaudoises.
export function buildAviationWorld(T) {
  const world=new T.Scene();
  world.background=new T.Color(0xaacbdf);world.fog=new T.FogExp2(0xb1cbd9,.00076);
  const sky=new T.Mesh(new T.SphereGeometry(2750,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new T.Color(0x437fae)},bottom:{value:new T.Color(0xe2d9c1)},sun:{value:new T.Vector3(-.68,.37,-.62).normalize()}},
    vertexShader:'varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top,bottom,sun;varying vec3 d;void main(){vec3 n=normalize(d); float h=pow(clamp(n.y,0.,1.),.46);float s=max(dot(n,sun),0.);gl_FragColor=vec4(mix(bottom,top,h)+vec3(.9,.49,.19)*(pow(s,18.)*.25+pow(s,900.)*.8),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
  }));sky.renderOrder=-30;world.add(sky);
  world.add(new T.HemisphereLight(0xe1f2ff,0x6a7665,2.05));
  const sun=new T.DirectionalLight(0xffe3ad,2.1);sun.position.set(-270,450,-215);world.add(sun);
  const boxGeo=new T.BoxGeometry(1,1,1),coneGeo=new T.ConeGeometry(.5,1,5),sphereGeo=new T.SphereGeometry(.5,8,5),
  cone4=new T.ConeGeometry(.707,1,4).rotateY(Math.PI/4), cylGeo=new T.CylinderGeometry(.5,.5,1,8);
  const batches=new Map();
  function mesh(geo,flavor,x,y,z,sx,sy,sz,c,ry=0,rx=0,rz=0){
    const key=geo.uuid+flavor;
    if(!batches.has(key))batches.set(key,{geo,flavor,items:[]});
    batches.get(key).items.push({x,y,z,sx,sy,sz,c,ry,rx,rz});
  }
  const box=(x,y,z,w,h,d,c,ry=0,rx=0,rz=0)=>mesh(boxGeo,'solid',x,y,z,w,h,d,c,ry,rx,rz);
  const lit=(x,y,z,w,h,d,c)=>mesh(boxGeo,'light',x,y,z,w,h,d,c);
  const flat=(x,y,z,w,d,c)=>box(x,y-.025,z,w,.05,d,c);
  const cone=(x,y,z,w,h,d,c,ry=0)=>mesh(coneGeo,'solid',x,y,z,w,h,d,c,ry);
  const sphere=(x,y,z,w,h,d,c)=>mesh(sphereGeo,'solid',x,y,z,w,h,d,c);
  const cyl=(x,y,z,w,h,d,c)=>mesh(cylGeo,'solid',x,y,z,w,h,d,c);
  let seed=76;const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const choose=a=>a[Math.floor(rnd()*a.length)];
  function sign(txt,sub,x,y,z,w=10){
    if(typeof document==='undefined')return;
    const cv=document.createElement('canvas');cv.width=512;cv.height=124;
    const c=cv.getContext('2d');if(!c)return;
    c.fillStyle='#152b37';c.fillRect(0,0,512,124);
    c.fillStyle='#e2b56c';c.fillRect(9,9,494,3);c.fillRect(9,112,494,3);
    c.textAlign='center';c.font='800 34px system-ui';c.fillStyle='#fff4d6';c.fillText(txt,256,57,478);
    c.font='600 18px system-ui';c.fillStyle='#aad8e7';c.fillText(sub,256,88,480);
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    const sp=new T.Sprite(new T.SpriteMaterial({map,depthTest:true,transparent:true,depthWrite:false}));sp.position.set(x,y,z);sp.scale.set(w,w*124/512,1);world.add(sp);
  }
  // Terrain distinct de la piste. Côté sud, surface d'eau continue à hauteur zéro.
  flat(0,-.08,-650,3700,1800,0x667b48);
  flat(465,-.045,-70,585,320,0x6c804b);
  flat(-345,-.04,20,480,450,0x72814f);
  const lake=new T.Mesh(new T.PlaneGeometry(3600,2500),new T.ShaderMaterial({
    depthWrite:true,uniforms:{t:{value:0},base:{value:new T.Color(0x387695)},glint:{value:new T.Color(0xa0c6c5)}},
    vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:'uniform float t;uniform vec3 base,glint;varying vec3 p;void main(){float r=sin(p.z*.238+p.x*.035+t*.85)*sin(p.x*.058-p.z*.065-t*.48);float w=smoothstep(.54,1.,r)*.23; float d=min(length(cameraPosition-p)/1700.,1.);vec3 c=mix(base,glint,w+d*.55);c+=vec3(.02,.07,.055)*max(0.,1.-(p.z-250.)/120.);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
  }));lake.rotation.x=-Math.PI/2;lake.position.set(0,-.012,1500);world.add(lake);
  world.userData.tick=t=>{lake.material.uniforms.t.value=t;};
  flat(290,.03,244,820,11,0xb6a98a);
  flat(290,.055,237,820,3,0x596763);
  for(let x=-105;x<690;x+=9){box(x,.48,246,.17,.85,.17,0x586151);box(x+4.5,.8,246,9,.075,.08,0x57645f);}
  for(let z=-95;z<=130;z+=19)for(const x of [-15,15,665,695]){
    box(x,.14,z,.19,.3,.19,0x60625b);lit(x,.28,z,.28,.16,.28,0xffebc3);
  }
  function runway(x,grass){
    flat(x,.01,0,24,230,grass?0x7c8a46:0x2b3a43);
    for(const s of [-1,1]){
      flat(x+s*10.95,.038,0,.24,229,grass?0xd7cf8d:0xeae3c7);
      for(let j=0;j<6;j++)flat(x+s*(1.2+j*1.58),.039,s*108,.7,7.5,0xeee8ce);
      for(let j=-4;j<=4;j++)lit(x+j*2.4,.065,s*115,.26,.14,.29,s<0?0xd68069:0x7edbad);
    }
    for(let z=-83;z<=85;z+=17)flat(x,.04,z,.27,7,0xf1e7bd);
    flat(x-31,.018,72,40,13,grass?0x8d9372:0x3b484c);
    flat(x-42,.022,80,28,25,grass?0x86906a:0x454f54);
    flat(x-31,.05,72,39,.18,0xdab254);
    const wx=x+26;
    cyl(wx,2.6,87,.2,5.2,.2,0xd7d5bd);
    for(let i=0;i<4;i++)box(wx+i*.55,4.92-i*.11,87,.57,.49-i*.075,.55-i*.07,i%2?0xeee6d1:0xcd4d34,0,0,-.13);
  }
  runway(0,false);runway(680,true);
  function hangar(x,z,short,long) {
    flat(x,.015,z,20,16,0x51595e);
    box(x-10,3.45,z,.65,6.9,15,0x65797b);box(x+10,3.45,z,.65,6.9,15,0x708685);
    box(x,3.45,z-7.4,20,6.9,.62,0x4a5d60);
    for(const s of [-1,1])box(x+s*5.05,7.38,z,10.5,.32,16.4,s<0?0x304958:0x466470,0,0,-s*.125);
    for(let i=-7;i<=7;i++)box(x+i*1.25,3.3,z-7.06,.045,6.4,.045,0x759292);
    box(x,6.36,z+7.44,20,.72,.7,0x617b80);
    for(const s of [-1,1]){box(x+s*9.46,.65,z+7.65,.4,1.3,.55,0xc79945);
      for(let j=0;j<4;j++)box(x+s*9.45,.2+j*.29,z+7.97,.43,.125,.035,0x333a34);}
    for(let j=0;j<3;j++)lit(x,6.64,z-4+j*4,5.3,.09,.23,0xc2e5e9);
    // Bureau compact, feuilles, écran, coffre d'atelier. Axe central dégagé.
    box(x-4,.9,z-3,3.4,.16,1.28,0x98694e);
    for(const k of [-1,1])box(x-4+k*1.4,.43,z-3,.25,.86,1.13,0x514f45);
    box(x-4.55,1.24,z-3.35,.89,.56,.11,0x1f3344);
    lit(x-4.55,1.26,z-3.28,.73,.39,.015,0x507985);
    box(x-3.64,1,z-2.86,.44,.019,.56,0xdfd6ba);
    box(x-2.87,1,z-2.89,.34,.018,.48,0xbea879,0.16);
    box(x+8,.57,z-4,2.72,1.16,.84,0x844632);
    for(let j=0;j<4;j++)box(x+8,.37+j*.22,z-3.56,2,.048,.025,0xc19a67);
    for(const s of [-1,1])flat(x+s*7.1,.05,z, .12,13,0xc5a659);
    sign(short,long,x,6.05,z+7.92,12.2);
  }
  hangar(-40,70,'AUTO-TOLEDO AVIATION','LAUSANNE · LA BLÉCHERETTE');
  hangar(640,70,'AÉROCLUB DE BEX','PISTE EN HERBE · CHABLAIS');
  // Tour locale et petit terminal, en retrait de la bande de vol.
  // v64 : la tour et le petit terminal en boîtes sont remplacés par l'aérogare Grab3D (CC0) envoyée par Toledo.
  import('./grab3d-ville.js').then(G=>G.loadG3('airport-terminal')).then(root=>{
    const m=root.clone(true);m.scale.setScalar(.72);m.rotation.y=0;m.position.set(-72,0,93);m.updateMatrixWorld(true);
    const b=new T.Box3().setFromObject(m);m.position.y-=b.min.y;world.add(m);world.userData.g3Terminal=m;
  }).catch(e=>console.warn('aérogare grab3d',e));
  // Promenade du Léman et petits quartiers différenciés.
  const houses=[0xd4c8aa,0xe4dbc3,0xcbb59b,0xdbc4ac,0xb4b5a3],roofs=[0x76564d,0x625e59,0x97594c,0x8c6954];
  function building(x,z,w,d,h,palette=houses,roof=true){
    box(x,h/2,z,w,h,d,choose(palette));
    box(x,h*.51,z+d/2+.018,w*.75,h*.55,.065,0x577887);
    for(let i=-1;i<=1;i++)box(x+i*w*.24,h*.51,z+d/2+.067,.08,h*.55,.06,0xc0bd9f);
    if(roof)mesh(cone4,'solid',x,h+.95,z,w*1.02,1.98,d*1.07,choose(roofs));
    else box(x,h+.20,z,w*1.03,.4,d*1.03,0x647477);
  }
  for(let j=0;j<2;j++)for(let i=0;i<13;i++){
    const x=-65+i*13+j*4,z=200-j*19+(rnd()-.5)*6;
    building(x,z,6+rnd()*4,8+rnd()*3,4+rnd()*9);
  }
  building(54,215,16,9,9,[0xdfd2b6],false);
  box(54,10,215,6.7,3,6,0xccb797);cone(54,13.4,215,8,4,8,0x597079);
  for(let i=0;i<6;i++){
    const x=43+i*4.4;
    box(x,.02,262,.68,.34,18,0xafa98f);
    for(let j=0;j<2;j++){
      const z=257+j*7;
      box(x+1.1,.04,z,1.7,.44,4.9,choose([0xe8ddc2,0x855a47,0x426a82]));
      box(x+1.1,.52,z+1.25,.93,.65,1.37,0xd5cab7);
      cyl(x+1.1,2.6,z,.04,4.8,.04,0xc4c3a7);
    }
  }
  for(let j=0;j<5;j++)for(let i=0;i<10;i++){
    const x=180+i*17,z=223-j*10;
    box(x,.27+j*.45,z,15.4,.7+j*.9,9,0xa5926e);
    for(let k=0;k<4;k++)box(x,.63+j*.9,z-3+k*2,15,.34,.57,choose([0x586b3b,0x718746,0x87934d]),0);
  }
  for(let j=0;j<2;j++)for(let i=0;i<18;i++){
    const x=408+i*12+j*5,z=215-j*23+(rnd()-.5)*5;
    building(x,z,9,8+rnd()*6,5+rnd()*13,[0xdcccaa,0xe8d2b3,0xc5a992],i%3!==0);
  }
  building(548,229,20,11,15,[0xe4d7b9],false);
  for(let i=0;i<5;i++)box(540+i*4,7.5,234.55,.37,14.8,.24,0xe7dfc9);
  sign('OUCHY','QUAIS DU LÉMAN',54,17,226,13);
  sign('LAVAUX','TERRASSES DU LÉMAN',253,7,229,13);
  sign('RIVIERA','VEVEY · MONTREUX',545,23,225,16);
  // Hydrosurface : deux lignes de petites bouées et un ponton hors corridor.
  for(let z=300;z<=490;z+=24)for(const x of [49,71]){
    sphere(x,.30,z,.85,.85,.85,x===49?0xcf7852:0xe6c868);
    lit(x,.78,z,.17,.14,.17,x===49?0xff9859:0xffeaa3);
  }
  box(33,.12,312,3.7,.24,31,0x806d57);
  sign('HYDRAVIONS','BOUÉES DU LÉMAN',36,3.1,310,8);
  // Sapins groupés par lots : aucun arbre dans l'approche immédiate des deux pistes.
  for(let i=0;i<380;i++){
    const x=-640+rnd()*1630,z=-560+rnd()*780;
    if((Math.abs(x)<115||Math.abs(x-680)<115)&&z>-275&&z<170||z>174&&x>-100&&x<680)continue;
    const h=4+rnd()*10,w=h*.48;
    cyl(x,h*.22,z,.35,h*.45,.34,0x625542);cone(x,h*.68,z,w,h*.82,w,choose([0x3e6048,0x54744b,0x405f4a,0x49724f]),rnd()*3);
  }
  // Deux horizons alpins à relief irrégulier, aucune géométrie haute sur la route de vol.
  const peaks=[];
  for(let row=0;row<3;row++)for(let i=0;i<19;i++){
    const x=-1480+i*190+row*45+(rnd()-.5)*75,z=1500+row*190+(rnd()-.5)*75;
    const h=170+row*49+rnd()*260,w=145+rnd()*160;
    peaks.push([x,z,h,w,choose(row===0?[0x506b69,0x60776c,0x6c8175]:[0x738f9b,0x789aa6,0x92a6ae])]);
    if(i<16){const zz=-1500-row*180-rnd()*140;peaks.push([x,zz,h*.76,w,0x728f8e]);}
  }
  function mountain(x,z,h,w,col){
    const verts=[],cols=[];
    const C=new T.Color(col),ice=new T.Color(0xdee9e9);
    const n=8, ring=[], mid=[]; const ix=(rnd()-.5)*w*.35,iz=(rnd()-.5)*w*.4;
    for(let j=0;j<n;j++){const a=j*Math.PI*2/n,r=w*(.69+rnd()*.37);ring.push([x+Math.cos(a)*r,-4,z+Math.sin(a)*r]);mid.push([x+ix+Math.cos(a)*r*.34,h*(.58+rnd()*.25),z+iz+Math.sin(a)*r*.32]);}
    const tip=[x+ix+(rnd()-.5)*w*.18,h,z+iz];
    function tr(a,b,c){verts.push(...a,...c,...b);for(const p of [a,c,b]){const v=C.clone().lerp(ice,Math.max(0,Math.min(.82,(p[1]/h-.63)*2.2))).multiplyScalar(.86+rnd()*.18);cols.push(v.r,v.g,v.b);}}
    for(let j=0;j<n;j++){const k=(j+1)%n;tr(ring[j],ring[k],mid[j]);tr(ring[k],mid[k],mid[j]);tr(mid[j],mid[k],tip);}
    mountainVerts.push(...verts);mountainCols.push(...cols);
  }
  const mountainVerts=[],mountainCols=[];
  for(const p of peaks)mountain(...p);
  const mg=new T.BufferGeometry();
  mg.setAttribute('position',new T.Float32BufferAttribute(mountainVerts,3));mg.setAttribute('color',new T.Float32BufferAttribute(mountainCols,3));mg.computeVertexNormals();
  world.add(new T.Mesh(mg,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  const ob=new T.Object3D(); const color=new T.Color();
  for(const {geo,flavor,items} of batches.values()){
    const material=flavor==='light'?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({roughness:.83,metalness:.02});
    const inst=new T.InstancedMesh(geo,material,items.length);
    items.forEach((v,i)=>{
      ob.position.set(v.x,v.y,v.z);ob.rotation.set(v.rx,v.ry,v.rz);ob.scale.set(v.sx,v.sy,v.sz);ob.updateMatrix();
      inst.setMatrixAt(i,ob.matrix);inst.setColorAt(i,color.setHex(v.c));
    });
    world.add(inst);
  }
  return world;
}
