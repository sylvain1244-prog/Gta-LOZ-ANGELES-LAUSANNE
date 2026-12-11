// Parc public original, à implanter sur des emprises vérifiées. Coordonnées en mètres.
export const VEVEY_MODULES={
  play:{w:10,d:7.6,name:'Jeux des Quais',rise:.95},
  petanque:{w:11,d:3.55,name:'Boulodrome des Rives',rise:.46},
  basket:{w:11.8,d:9.2,name:'Demi-terrain des Quais',rise:.52},
};
const TAU=Math.PI*2;
export const basketPower=t=>.50+.50*Math.sin(t*3.7-.5);
export const basketMade=power=>power>=.59&&power<=.80;
export function addVeveyPlayground(THREE,sc,{g=sc.g,floor=sc.floor,anchors={},clear=()=>true,label}={}){
  if(!g||typeof floor!=='function')return null;
  const group=new THREE.Group();group.name='Vevey · Jeux et sports des Quais';
  const modules={},skipped={};
  const paint=new THREE.MeshStandardMaterial({color:0xf8ead5,roughness:1});
  const materials=new Map(),m=(c,metal=0)=>{const k=c+':'+metal;if(!materials.has(k))materials.set(k,new THREE.MeshStandardMaterial({color:c,roughness:metal?.52:.88,metalness:metal}));return materials.get(k);};
  const groups=new Map(),sway=[];let practice=null;
  const queue=(geo,mat,matrix)=>{if(!groups.has(mat))groups.set(mat,[]);groups.get(mat).push(geo.applyMatrix4(matrix));};
  const ctx=kind=>{
    const {x,z,yaw=0}=anchors[kind],co=Math.cos(yaw),si=Math.sin(yaw);
    const point=(u,v)=>[x+u*co+v*si,z-u*si+v*co],height=(u,v)=>floor(...point(u,v));
    const T=(u,v,y=0)=>{const [a,b]=point(u,v);return new THREE.Vector3(a,height(u,v)+y,b);};
    return {point,height,T,yaw};
  };
  function box(c,color,u,v,h,w,d,y=0,a=0){
    const mat=m(color),matrix=new THREE.Matrix4().makeRotationY(c.yaw+a);
    matrix.setPosition(c.T(u,v,y+h/2));
    queue(new THREE.BoxGeometry(w,h,d),mat,matrix);
  }
  function sphere(c,color,u,v,r,y=r,scale=[1,1,1]){
    const mat=m(color),matrix=new THREE.Matrix4().makeScale(...scale);
    matrix.setPosition(c.T(u,v,y));
    queue(new THREE.SphereGeometry(r,9,6),mat,matrix);
  }
  function beam(c,color,a,b,r=.055,metal=0){
    const p=c.T(...a),q=c.T(...b),dir=q.clone().sub(p);
    const rot=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
    const matrix=new THREE.Matrix4().compose(p.clone().lerp(q,.5),rot,new THREE.Vector3(1,1,1));
    queue(new THREE.CylinderGeometry(r,r,dir.length(),8,1),m(color,metal),matrix);
  }
  function surface(c,color,u,v,w,d,lift=.043){
    const geo=new THREE.PlaneGeometry(w,d,Math.ceil(w/.65),Math.ceil(d/.65)).rotateX(-Math.PI/2),pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){const p=c.T(u+pos.getX(i),v+pos.getZ(i),lift);pos.setXYZ(i,p.x,p.y,p.z);}
    geo.computeVertexNormals();queue(geo,m(color),new THREE.Matrix4());
  }
  function path(c,mat,pts,width,lift=.053){
    const pos=[];
    for(let j=1;j<pts.length;j++){
      const [u,v]=pts[j-1],[a,b]=pts[j],len=Math.hypot(a-u,b-v)||1,sub=Math.ceil(len/.52);
      const dx=(b-v)*width/(2*len),dz=-(a-u)*width/(2*len);
      for(let k=0;k<sub;k++){
        const x=u+(a-u)*k/sub,z=v+(b-v)*k/sub,X=u+(a-u)*(k+1)/sub,Z=v+(b-v)*(k+1)/sub;
        for(const [i,l] of [[x+dx,z+dz],[x-dx,z-dz],[X+dx,Z+dz],[X+dx,Z+dz],[x-dx,z-dz],[X-dx,Z-dz]]){
          const p=c.T(i,l,lift);pos.push(p.x,p.y,p.z);
        }
      }
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();queue(geo,mat,new THREE.Matrix4());
  }
  const text=(c,u,v,y,name,bg)=>{if(!label)return;const s=label(name,'#fdf1da',bg,3.35);s.position.copy(c.T(u,v,y));group.add(s);};
  const loop=(u,v,r,start,end,n=34)=>Array.from({length:n+1},(_,i)=>{const a=start+(end-start)*i/n;return [u+Math.cos(a)*r,v+Math.sin(a)*r];});
  const bench=(c,u,v)=>{
    box(c,0x624635,u,v,.10,1.75,.40,.43);
    for(const sign of [-1,1])box(c,0x424e49,u+sign*.63,v,.4,.10,.33,.04);
    box(c,0x624635,u,v+.22,.28,1.75,.06,.54);
  };
  function planter(c,u,v,w=.65,d=.55){
    box(c,0x69665a,u,v,.31,w,d,.045);
    box(c,0x827967,u,v,.045,w+.04,d+.04,.335);
    for(let j=0;j<5;j++){
      const a=j*TAU/5,x=u+Math.cos(a)*w*.27,z=v+Math.sin(a)*d*.24;
      sphere(c,[0x677a58,0x748357,0x496946][j%3],x,z,.15,.43+j%2*.045,[1,.78,1]);
    }
    for(let j=0;j<2;j++)sphere(c,j?0xd7ad7f:0xbb816b,u+(j-.5)*w*.44,v+.04,.052,.57,[1,.75,1]);
  }
  function edges(c,w,d,col,open,high=.095){
    // Limite basse, interrompue à tous les accès; elle n'est pas une clôture.
    if(open==='short'){
      for(const b of [-1,1])path(c,m(col),[[-w/2+.10,b*(d/2-.11)],[w/2-.10,b*(d/2-.11)]],.14,high);
    }else{
      for(const a of [-1,1])path(c,m(col),[[a*(w/2-.12),-d/2+.10],[a*(w/2-.12),d/2-.10]],.125,high);
      path(c,m(col),[[-w/2+.1,-d/2+.12],[w/2-.1,-d/2+.12]],.125,high);
      for(const a of [-1,1])path(c,m(col),[[a*1.9,d/2-.14],[a*(w/2-.10),d/2-.14]],.125,high);
    }
  }
  function buildPlay(c){
    const wood=0x9b6542,ivory=0xf4d58c,teal=0x287b77,red=0xbe5341,steel=0x545950;
    surface(c,0xb3a994,0,0,10,7.6);
    surface(c,0xc2976e,0,-.24,9.58,6.62,.053);
    edges(c,10,7.6,0x706963,'end',.066);
    const inner=[[-4.7,-3.45],[4.7,-3.45],[4.7,3.45],[1.1,3.45]],left=[[-1.1,3.45],[-4.7,3.45],[-4.7,-3.45]];
    path(c,m(0x845e41),inner,.14);path(c,m(0x845e41),left,.14); // two free approaches
    for(const tx of [-3.85,-1.15])for(const tz of [-2.55,-.48])beam(c,wood,[tx,tz,.055],[tx*.98,-1.47,2.58],.084);
    beam(c,teal,[-4.15,-1.47,2.60],[-.85,-1.47,2.60],.085);
    for(const u of [-3.2,-2.02]){
      const hinge=new THREE.Group();hinge.position.copy(c.T(u,-1.47,2.54));hinge.rotation.y=c.yaw;group.add(hinge);
      const pend=new THREE.Group();hinge.add(pend);sway.push(pend);
      const seat=new THREE.Mesh(new THREE.BoxGeometry(.52,.072,.30),m(red));seat.position.y=-1.67;pend.add(seat);
      const lines=new THREE.BufferGeometry();
      lines.setAttribute('position',new THREE.Float32BufferAttribute([-.23,0,0,-.23,-1.67,0,.23,0,0,.23,-1.67,0],3));
      pend.add(new THREE.LineSegments(lines,new THREE.LineBasicMaterial({color:0xc7b9a1})));
    }
    for(const u of [1.13,2.68])for(const v of [-1.35,.26])beam(c,wood,[u,v,.055],[u,v,2.46],.08);
    box(c,teal,1.9,-.55,.12,1.75,1.79,1.09);
    box(c,red,1.9,-.55,.15,2.02,2.08,2.36);
    box(c,ivory,1.89,-1.40,.44,1.55,.064,1.20);
    for(const u of [1.16,2.64])beam(c,teal,[u,.30,1.16],[u,.30,1.86],.045);
    beam(c,teal,[1.16,.30,1.84],[2.64,.30,1.84],.054);
    for(const u of [1.45,2.19])beam(c,steel,[u,-2.66,.12],[u,-1.39,1.28],.045);
    for(let i=0;i<5;i++){const t=(i+1)/6;beam(c,ivory,[1.45,-2.66+1.27*t,.12+1.16*t],[2.19,-2.66+1.27*t,.12+1.16*t],.039);}
    const slidePos=[],profile=i=>{const t=i/16;return [2.27+2.05*t,-.47,1.16-1.02*t*t*(3-2*t)];};
    for(let i=0;i<16;i++){
      const [a,v,y]=profile(i),[b,,h]=profile(i+1);
      for(const [u,z,yy] of [[a,v-.31,y],[a,v+.31,y],[b,v-.31,h],[b,v-.31,h],[a,v+.31,y],[b,v+.31,h]]){
        const p=c.T(u,z,yy);slidePos.push(p.x,p.y,p.z);
      }
      if(i%2===0){const [d,,k]=profile(i+2);for(const n of [-.33,.33])beam(c,red,[a,v+n,y+.075],[d,v+n,k+.075],.038);}
    }
    const sd=new THREE.BufferGeometry();sd.setAttribute('position',new THREE.Float32BufferAttribute(slidePos,3));sd.computeVertexNormals();queue(sd,m(0xeac063,.12),new THREE.Matrix4());
    bench(c,-3.4,2.62);
    planter(c,-4.55,2.67,.52,.76);
    planter(c,4.43,-2.79,.62,.61);
    surface(c,0xc2b89c,0,3.27,2.42,.8,.053);
    for(const u of [2.3,3.15,4])sphere(c,teal,u,2.15,.30,.15,[1,.52,1]);
    text(c,-3.95,3.15,1.32,'JEUX DES QUAIS','#436558');
    return {features:['2 balançoires','tour de jeu','toboggan','banc','jardinières'],entry:c.point(0,3.64)};
  }
  function buildPetanque(c){
    surface(c,0xa99d88,0,0,11,3.55);
    surface(c,0xc7ac80,0,0,10.66,3.07,.052);
    edges(c,11,3.55,0x8d7655,'short',.066);
    for(const u of [-4.97,4.97])planter(c,u,1.33,.58,.44);
    for(const v of [-1.73,1.73])path(c,m(0x8c714c),[[-5.43,v],[5.43,v]],.12);
    for(const u of [-5.42,5.42])path(c,m(0xa58a60),[[u,-1.73],[u,1.73]],.10);
    for(let i=0;i<6;i++){
      const u=-4.4+i*1.76,v=i%2?1.37:-1.37;
      surface(c,i%2?0xbfa578:0xd0b58a,u,v,.6,.27,.059);
    }
    path(c,m(0xe9d4aa),loop(-3.8,0,.34,0,TAU,22),.047,.061);
    sphere(c,0xc76939,2.29,.05,.051,.102);
    text(c,-4.47,1.5,1.16,'PÉTANQUE','#685947');
    return {features:['piste stabilisée','cochonnet et boules jouables','cercle de lancer'],entry:c.point(-5.45,0)};
  }
  function buildBasket(c){
    const red=0xa64941,ivory=0xf5ebda,post=0x485658,rim=0xd25524;
    surface(c,0xb87360,0,0,11.8,9.2,.042);
    surface(c,red,0,0,11.35,8.75,.051);
    edges(c,11.8,9.2,0x735e56,'end',.065);
    bench(c,-4.56,3.64);
    planter(c,4.97,3.69,.72,.63);
    surface(c,0xb95b4c,0,-2.34,3.82,3.98,.060);
    const L=(pts,w=.065)=>path(c,paint,pts,w,.070);
    L([[-5.32,4.22],[-5.32,-4.25],[5.32,-4.25],[5.32,4.22],[-5.32,4.22]]);
    L([[-1.87,-4.25],[-1.87,-.32],[1.87,-.32],[1.87,-4.25]]);
    L(loop(0,-.32,1.58,0,Math.PI));
    L([[-4.05,-4.25],[-4.05,-3.35],...loop(0,-3.35,4.05,Math.PI,0,47),[4.05,-4.25]]);
    box(c,post,0,-4.35,.2,.37,.33,.055);
    beam(c,post,[0,-4.35,.14],[0,-4.35,3.42],.084,.24);
    beam(c,post,[0,-4.35,3.34],[0,-3.84,3.34],.060,.24);
    box(c,post,0,-3.88,.89,1.73,.084,2.72);
    box(c,ivory,0,-3.82,.79,1.64,.042,2.77);
    for(const x of [-.274,.274])box(c,red,x,-3.788,.39,.047,.02,2.89);
    for(const y of [2.89,3.25])box(c,red,0,-3.788,.04,.55,.02,y);
    const center=c.T(0,-3.52,3.02);
    const matrix=new THREE.Matrix4().makeRotationX(Math.PI/2);matrix.setPosition(center);
    queue(new THREE.TorusGeometry(.238,.016,9,26),m(rim,.18),matrix);
    beam(c,rim,[0,-3.8,3.02],[0,-3.70,3.02],.039,.1);
    const points=[];
    for(let i=0;i<12;i++){
      const a=TAU*i/12;
      for(const sign of [-1,1]){
        const b=a+sign*TAU/24;
        const p=center.clone().add(new THREE.Vector3(.228*Math.cos(a),-.012,.228*Math.sin(a)));
        const q=center.clone().add(new THREE.Vector3(.132*Math.cos(b),-.33,.132*Math.sin(b)));
        points.push(p.x,p.y,p.z,q.x,q.y,q.z);
      }
    }
    const net=new THREE.BufferGeometry();net.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    group.add(new THREE.LineSegments(net,new THREE.LineBasicMaterial({color:ivory,transparent:true,opacity:.91})));
    const spot=[0,.94],spotWorld=c.T(...spot,0),rest=c.T(...spot,.194);
    path(c,m(0xe9bd79),loop(...spot,.43,0,TAU,29),.048,.077);
    const ball=new THREE.Mesh(new THREE.SphereGeometry(.124,14,10),m(0xc67740));
    ball.position.copy(rest);ball.name='Ballon du lancer franc';group.add(ball);
    const seams=[];
    for(let i=0;i<20;i++){
      const a=i*TAU/20,b=(i+1)*TAU/20,r=.1255;
      seams.push(r*Math.cos(a),r*Math.sin(a),0,r*Math.cos(b),r*Math.sin(b),0,0,r*Math.sin(a),r*Math.cos(a),0,r*Math.sin(b),r*Math.cos(b));
    }
    const stitching=new THREE.BufferGeometry();stitching.setAttribute('position',new THREE.Float32BufferAttribute(seams,3));
    ball.add(new THREE.LineSegments(stitching,new THREE.LineBasicMaterial({color:0x483a30})));
    practice={ball,spot:spotWorld,rest,make:center.clone().add(new THREE.Vector3(0,.052,0)),miss:c.T(.57,-3.41,3.11),drop:c.T(0,-3.1,.187),rimFloor:c.T(.84,-2.67,.187),mode:'idle',t:0,power:0,hits:0,attempts:0};
    text(c,4.55,-4.19,1.22,'BASKET DES QUAIS','#7d493d');
    return {features:['panier et filet','panneau avec mire','raquette et arc peints'],hoop:{x:center.x,y:center.y,z:center.z},practice:c.point(...spot),entry:c.point(0,4.47)};
  }
  const make={play:buildPlay,petanque:buildPetanque,basket:buildBasket};
  for(const [kind,L] of Object.entries(VEVEY_MODULES)){
    const a=anchors[kind];if(!a)continue;
    const yaw=a.yaw??0;if(![a.x,a.z,yaw].every(Number.isFinite)){skipped[kind]='ancrage invalide';continue;}
    const c=ctx(kind),corners=[[-L.w/2,-L.d/2],[L.w/2,-L.d/2],[L.w/2,L.d/2],[-L.w/2,L.d/2]];
    const samples=[];let ok=true;
    // Ne pas peindre une emprise qui chevauche la chaussée, un bâtiment ou une surface invalide.
    for(let i=0;i<=Math.ceil(L.w);i++)for(let j=0;j<=Math.ceil(L.d);j++){
      const u=L.w*(i/Math.ceil(L.w)-.5),v=L.d*(j/Math.ceil(L.d)-.5),xz=c.point(u,v),h=c.height(u,v);
      if(!Number.isFinite(h)||!clear(...xz,kind))ok=false;
      samples.push(h);
    }
    if(!ok){skipped[kind]='sol ou emprise non libre';continue;}
    if(Math.max(...samples)-Math.min(...samples)>L.rise){skipped[kind]='pente trop forte';continue;}
    const footprint=corners.map(t=>c.point(...t));
    const intersects=(p,q)=>!([p,q].some(poly=>[0,1].some(i=>{
      const a=poly[i],b=poly[i+1],nx=a[1]-b[1],nz=b[0]-a[0];
      const aa=p.map(t=>t[0]*nx+t[1]*nz),bb=q.map(t=>t[0]*nx+t[1]*nz);
      return Math.max(...aa)<Math.min(...bb)||Math.max(...bb)<Math.min(...aa);
    })));
    if(Object.values(modules).some(old=>intersects(footprint,old.footprint))){skipped[kind]='chevauchement';continue;}
    modules[kind]={id:kind,name:L.name,x:a.x,z:a.z,y:c.height(0,0),yaw,footprint,...make[kind](c)};
  }
  // Lower render cost: use per-vertex color to group the static pieces into two draw calls.
  for(const metallic of [false,true]){
    const items=[...groups].filter(([mat])=>(mat.metalness>0)===metallic).flatMap(([mat,list])=>list.map(geo=>({col:mat.color,geo})));
    const n=items.reduce((r,{geo})=>r+(geo.index?.count??geo.attributes.position.count),0);
    if(!n)continue;
    const pos=new Float32Array(n*3),normal=new Float32Array(n*3),rgb=new Float32Array(n*3);let k=0;
    for(const {col,geo} of items){
      const ix=geo.index?.array,a=geo.attributes.position.array,b=geo.attributes.normal.array,nn=ix?.length??geo.attributes.position.count;
      for(let i=0;i<nn;i++,k+=3){const j=3*(ix?ix[i]:i);pos.set(a.subarray(j,j+3),k);normal.set(b.subarray(j,j+3),k);rgb[k]=col.r;rgb[k+1]=col.g;rgb[k+2]=col.b;}
      geo.dispose();
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.BufferAttribute(normal,3));geo.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    geo.computeBoundingSphere();
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:metallic?.52:.88,metalness:metallic?.18:0});
    const mesh=new THREE.Mesh(geo,mat);mesh.receiveShadow=true;group.add(mesh);
  }
  if(Object.keys(modules).length)g.add(group);
  let elapsed=0;
  const reset=q=>{q.mode='idle';q.t=0;q.ball.rotation.set(0,0,0);q.ball.position.copy(q.rest);};
  function tick(dt,A){
    if(!Number.isFinite(dt)||dt<=0||!group.visible)return;
    const step=Math.min(.05,dt);elapsed+=step;
    const pl=A?.pl,play=modules.play;
    if(!pl||!play||Math.hypot(pl.x-play.x,pl.z-play.z)<42){
      sway.forEach((s,i)=>{s.rotation.x=.16*Math.sin(elapsed*1.9+i*1.04);});
    }
    const q=practice;
    if(!pl||!q)return;
    const dist=Math.hypot(pl.x-q.spot.x,pl.z-q.spot.z);
    if(dist>2.9||pl.car||pl.fly||A.inside?.()||(Number.isFinite(pl.y)&&Math.abs(pl.y-q.spot.y)>2.1)){
      if(q.mode!=='idle')reset(q);
      return;
    }
    if(A.busyUI?.()||!A.prompt)return;
    q.t+=step;
    if(q.mode==='flight'){
      const d=q.made?1.15:1.02,top=.80;
      if(q.t<top){
        const t=q.t/top,aim=q.made?q.make:q.miss;
        q.ball.position.copy(q.rest).lerp(aim,t);
        q.ball.position.y+=2.45*Math.sin(Math.PI*t*.90)-2.45*Math.sin(Math.PI*.90)*t;
        q.ball.rotation.set(t*9,t*2,t*4);
      }else if(q.t<d+.30){
        const t=Math.min(1,(q.t-top)/(d-top)),a=q.made?q.make:q.miss,b=q.made?q.drop:q.rimFloor;
        q.ball.position.copy(a).lerp(b,t);
        if(t===1)q.ball.position.y+=.21*Math.sin(Math.PI*(q.t-d)/.30);
      }else{
        if(q.made)q.hits++;q.attempts++;
        A.toast?.((q.made?'Panier !':'Manqué')+' · '+q.hits+'/'+q.attempts+' au Rivage');
        reset(q);
      }
      return true;
    }
    if(dist>1.4){
      if(q.mode!=='idle')reset(q);
      return;
    }
    if(q.mode==='charge'){
      if(q.t>8){reset(q);return;}
      q.power=basketPower(q.t);
      const good=basketMade(q.power),n=Math.round(q.power*10),pct=Math.round(q.power*100);
      A.prompt('<b>E</b> Lâcher · '+(good?'Vert ! ':'Vise 59–80 % · ')+'<small>'+pct+' % '+ '▰'.repeat(n)+'▱'.repeat(10-n)+'</small>',()=>{
        if(q.mode!=='charge')return;
        q.mode='flight';q.t=0;q.made=basketMade(q.power);
        A.setYaw?.(Math.atan2(q.rest.x-q.make.x,q.rest.z-q.make.z));
      });
    }else{
      A.prompt('<b>E</b> Basketball · lancer franc',()=>{
        if(q.mode!=='idle')return;
        q.mode='charge';q.t=0;q.power=basketPower(0);
        A.toast?.('Relâche quand la jauge est dans la zone verte.');
      });
    }
    return true;
  }
  return {group,modules,skipped,tick};
}
