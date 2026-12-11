// Original preview geometry. Y up, Z forward, in metres.
const specs=[
 ['countach-lpi','Lamborghini Countach LPI 800-4','Supercar blanche en coin, prises d’air triangulaires et feux arrière fragmentés.','wedge',4.87,2.09,1.14,0xe2e4dd,2.70],
 ['alpine-a110','Alpine A110','Berlinette bleu Alpine, quatre optiques rondes à l’avant et poupe arrondie.','alpine',4.18,1.80,1.25,0x1763b7,2.42],
 ['morgan-super-3','Morgan Super 3','Trois-roues à fuselage, roues avant séparées et cockpit ouvert.','morgan',3.58,1.84,1.13,0x8e9477,2.52],
 ['ariel-atom-4','Ariel Atom 4','Roadster léger à châssis tubulaire apparent, roues et suspensions visibles.','atom',3.52,1.88,1.14,0xa83d2c,2.38],
 ['defender-90','Land Rover Defender 90','4×4 court à pavillon contrastant, arches carrées et roue de secours.','defender',4.32,1.99,1.97,0x64756a,2.59],
 ['mercedes-classe-g','Mercedes-Benz Classe G','Tout-terrain long à calandre verticale, phares ronds et répétiteurs sur les ailes.','gclass',4.68,1.93,1.96,0x252c34,2.89],
 ['mazda-mx5-nd','Mazda MX-5 (ND)','Roadster bordeaux à capot plongeant, habitacle ouvert et optiques arrière rondes.','mx5',3.92,1.74,1.23,0x92202b,2.31],
 ['porsche-911-992','Porsche 911 (992)','Coupé au toit plongeant, phares ovales et bande lumineuse arrière.','911',4.52,1.85,1.30,0xb4afb0,2.45],
 ['lexus-lc500','Lexus LC 500','Grand tourisme à calandre fuselée, optiques effilées et toit contrastant.','lexus',4.77,1.93,1.34,0x7d1c2e,2.87],
 ['suzuki-jimny','Suzuki Jimny','Mini 4×4 cubique à petite calandre cinq ouvertures et roue de secours.','jimny',3.52,1.65,1.73,0x92ac45,2.25],
 ['caterham-seven','Caterham Seven','Roadster ouvert à nez étroit, ailes séparées et roues avant exposées.','seven',3.37,1.65,1.12,0x38675a,2.23],
];
export const newCars=specs.map(([id,name,description,type,L,W,H,color,wb])=>({id,name,description,type,L,W,H,color,wb}));
const mix=(a,b,x)=>a+(b-a)*x;
function sample(st,t,k){
 let i=0;while(i<st.length-2&&st[i+1][0]<t)i++;
 const A=st[i],B=st[i+1],P=st[Math.max(0,i-1)],Q=st[Math.min(st.length-1,i+2)];
 const s=Math.max(0,Math.min(1,(t-A[0])/(B[0]-A[0])));
 const d=B[k]-A[k],m0=(B[k]-P[k])*(B[0]-A[0])/(B[0]-P[0]),m1=(Q[k]-A[k])*(B[0]-A[0])/(Q[0]-A[0]);
 const smooth=s*s*(3-2*s);
 return A[k]+d*smooth+m0*s*(s-1)**2+m1*s*s*(s-1);
}
export function buildNewCar(T,id){
 const raw=specs.find(v=>v[0]===id);if(!raw)return null;
 const [,name,,type,L,W,H,c,wb]=raw;
 const g=new T.Group();g.name=name;const wheels=[];
 const mat=(color,metalness=.08,roughness=.51)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const paint=new T.MeshPhysicalMaterial({color:c,roughness:.31,metalness:.44,clearcoat:.73,clearcoatRoughness:.18,side:T.DoubleSide});
 const black=mat(0x171b20,.18,.48),meshMat=mat(0x242b2e,.50,.66),gray=mat(0x343b3f,.51,.38),silver=mat(0xa4adb8,.75,.28),rubber=mat(0x17191b,.03,.91),rubberHighlight=mat(0x25262a,.04,.82),glass=new T.MeshPhysicalMaterial({color:0x17252e,metalness:.35,roughness:.22,clearcoat:.8,side:T.DoubleSide}),darkRed=mat(0x471b1d,.1,.76),tan=mat(0x9a6e50,.03,.73);
 const lamp=(color,intensity)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.23});
 const led=lamp(0xd3eaff,.73), red=lamp(0xf02328,.52),amber=lamp(0xffac53,.28);
 function add(geometry,m,x=0,y=0,z=0,label=''){const o=new T.Mesh(geometry,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;o.name=label;g.add(o);return o;}
 function box(m,x,y,z,w,h,d){return add(new T.BoxGeometry(w,h,d),m,x,y,z);}
 function sphere(m,x,y,z,rx,ry,rz,ns=20){const o=add(new T.SphereGeometry(1,ns,12),m,x,y,z);o.scale.set(rx,ry,rz);return o;}
 function tube(m,A,B,r,seg=9){const a=new T.Vector3(...A),b=new T.Vector3(...B),d=b.clone().sub(a);const o=add(new T.CylinderGeometry(r,r,d.length(),seg),m);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
 function ring(m,x,y,z,r,k=.012,axis='x'){const a=new T.TorusGeometry(r,k,6,30);if(axis==='x')a.rotateY(Math.PI/2);return add(a,m,x,y,z);}
 function ellipse(m,x,y,z,rx,ry,d=.026){const o=add(new T.CylinderGeometry(1,1,d,30).rotateX(Math.PI/2),m,x,y,z);o.scale.set(rx,ry,1);return o;}
 function cylinderX(m,x,y,z,r,d,n=32){return add(new T.CylinderGeometry(r,r,d,n).rotateZ(Math.PI/2),m,x,y,z);}
 function strip(m,z,points){const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(p=>[p[0],p[1],z]),3));const n=points.length;const ind=[];for(let i=1;i<n-1;i++)ind.push(0,i,i+1,0,i+1,i);geom.setIndex(ind);geom.computeVertexNormals();return add(geom,m);}
 // Rounded section loft, with open bottom wheel cut-outs. Points = z, half-width, baseline, shoulder, crown.
 function loft(st,m,n=58,rings=40,power=.74,axles=[],tyre=.31,cutWidth=.68){
   const pos=[],ind=[],inside=[];let u0=st[0][0],u1=st.at(-1)[0];
   for(let i=0;i<=n;i++){
     const z=mix(u0,u1,i/n),w=sample(st,z,1),base=sample(st,z,2),sh=sample(st,z,3),top=sample(st,z,4);
     for(let j=0;j<rings;j++){
       const a=j/rings*Math.PI*2,cs=Math.cos(a),ss=Math.sin(a);
       let x=w*Math.sign(cs)*Math.pow(Math.abs(cs),power);
       let y=sh+(ss>0?top-sh:sh-base)*Math.sign(ss)*Math.pow(Math.abs(ss),power);
       let buried=false;
       if(axles.length&&Math.abs(x)>w*cutWidth&&y<tyre+.24){
        const aZ=axles.find(v=>Math.hypot(z-v,y-tyre)<tyre+.038);
        if(aZ!==undefined) { x=Math.sign(x)*w*.72;buried=true; }
       }
       pos.push(x,y,z);inside.push(buried);
     }
   }
   for(let i=0;i<n;i++)for(let j=0;j<rings;j++){
    const a=i*rings+j,b=i*rings+(j+1)%rings,c=a+rings,d=b+rings;
    if(![a,b,c,d].every(u=>inside[u]))ind.push(a,b,c,b,d,c);
   }
   for(const at of [0,n])for(let j=1;j<rings-1;j++)at===0?ind.push(0,j+1,j):ind.push(n*rings,n*rings+j,n*rings+j+1);
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(ind);geo.computeVertexNormals();
   return add(geo,m);
 }
 function wheel(x,z,r,w,n=5,detail=0){
   const first=g.children.length;
   const s=Math.sign(x)||1;
   const t=[[-.50,.73],[-.50,.84],[-.46,.95],[-.30,.99],[-.19,1],[-.166,.98],[-.138,.98],[-.118,1],[.12,1],[.141,.98],[.172,.98],[.193,1],[.30,.99],[.46,.95],[.50,.84],[.50,.73]];
   add(new T.LatheGeometry(t.map(([a,b])=>new T.Vector2(r*b,w*a)),42).rotateZ(Math.PI/2),rubber,x,r,z,'pneu');
   const face=x+s*w*.407;
   ring(silver,face,r,z,r*.71,r*.031);ring(rubberHighlight,face+s*.016,r,z,r*.825,.0045);
   cylinderX(gray,x+s*w*.25,r,z,r*.60,.031,28);
   cylinderX(silver,face,r,z,r*.175,.036,detail===1?10:24);
   for(let j=0;j<n;j++){
     const a=j/n*2*Math.PI, ry=Math.cos(a), rz=Math.sin(a);
     tube(detail===2?silver:gray,[face,r+ry*r*.13,z+rz*r*.13],[face,r+ry*r*.68,z+rz*r*.68],r*(n>7?.041:.067),6);
   }
   if(detail===0||detail===2)box(darkRed,face-s*.048,r+.15,z,.028,.083,.061);
   const pieces=g.children.slice(first), pivot=new T.Group();
   pivot.position.set(x,r,z);g.add(pivot);
   for(const part of pieces){pivot.add(part);part.position.x-=x;part.position.y-=r;part.position.z-=z;}
   wheels.push(pivot);

 }
 function exhaust(x,y,z,rad=.045){ellipse(silver,x,y,z,rad,rad,.055);ellipse(black,x,y,z-.032,rad*.69,rad*.69,.019);}
 function vent(x,y,z,sx=.12,sy=.055){
   box(black,x,y,z,sx*2,sy*2,.035);
   for(let j=-2;j<=2;j++)box(meshMat,x,y+j*sy*.33,z+.022,sx*1.78,.008,.012);
 }
 function openInterior(z,y,{twin=true,race=false}={}){
   const seat=race?darkRed:tan;
   for(const x of twin?[-.245,.245]:[0]){
     sphere(seat,x,y,z,.19,.07,.22);
     const back=box(seat,x,y+.182,z-.18,.285,.40,.106);back.rotation.x=-.18;
     sphere(seat,x,y+.39,z-.2,.11,.070,.06);
   }
   box(black,0,y+.162,z+.32,.72,.096,.105);
   ring(black,twin?-.24:0,y+.244,z+.23,.105,.013,'z').rotation.x=-.38;
   if(twin)tube(silver,[.015,y+.09,z+.12],[.013,y+.192,z+.08],.012);
 }
 const off=['defender','gclass','jimny'].includes(type);
 const naked=['morgan','atom','seven'].includes(type);
 const r=off?(type==='jimny'?.35:.407):(naked?.306:.318);
 const half=L/2,ax=[wb*.5, -wb*.5];
 const tread=off?.263:.235;
 if(off){
   const hw=W*.50, top=type==='jimny'?.87:1.02, bx=hw*.89, cback=-half+.07,cf=half*.39, rb=H-.075;
   loft([[-half,hw*.91,.32,.72,top-.095],[-half+.16,hw,.275,.79,top],[-wb*.5,hw,.265,.79,top],[0,hw*.975,.28,.77,top],[wb*.5,hw,.285,.78,top],[half-.14,hw*.95,.33,.75,top-.034],[half,hw*.87,.38,.72,top-.075]],paint,63,48,.38,ax,r);
   loft([[cback,bx*.94,top-.16,top+.38,rb-.04],[cback+.13,bx,top-.09,top+.45,rb],[cf-.09,bx,top-.09,top+.37,rb],[cf+.06,bx*.96,top-.146,top+.31,rb-.105],[cf+.24,bx*.90,top-.19,top+.079,top+.13]],glass,36,40,.38);
   const roof=type==='gclass'?paint:black;
   loft([[cback+.01,bx*.92,rb-.105,rb-.068,rb-.035],[cback+.17,bx*.98,rb-.100,rb-.041,rb],[cf-.081,bx*.973,rb-.101,rb-.04,rb],[cf+.02,bx*.86,rb-.15,rb-.107,rb-.072]],roof,22,24,.44);
   for(const s of [-1,1]){
     for(const z of [cback+.13,mix(cback,cf,.55),cf-.045]){
      tube(paint,[s*bx*.996,top+.006,z],[s*bx*.91,rb-.073,z],.026);
     }
     box(black,s*hw*.87,.38,0,.19,.055,wb*.76);
     box(black,s*(hw+.08),1.20,cf+.08,.155,.105,.091);
     for(const z of ax){
      for(let j=0;j<14;j++){
       const a=.1+j*Math.PI*.93/14,b=.1+(j+1)*Math.PI*.93/14;
       tube(black,[s*hw,r+Math.sin(a)*(r+.046),z+Math.cos(a)*(r+.046)],[s*hw,r+Math.sin(b)*(r+.046),z+Math.cos(b)*(r+.046)],.029);
      }
     }
     box(black,s*hw*.885,top+.017,wb*.45,.13,.024,.061);if(type==='gclass')box(amber,s*hw*.885,top+.042,wb*.48,.103,.028,.066);
     if(type==='defender'){
       box(red,s*hw*.85,top+.031,cback-.065,.095,.116,.04);
       box(red,s*hw*.85,top-.138,cback-.096,.077,.087,.041);
     }else box(red,s*hw*.76,.54,-half-.017,.135,.084,.053);
     ellipse(black,s*hw*.76,.760,half+.008,.129,.122);
     ellipse(led,s*hw*.76,.76,half+.025,.092,.089);
     ring(silver,s*hw*.76,.760,half+.047,.104,.008,'z');
   }
   vent(0,.725,half+.015,hw*.50,.125);
   if(type==='jimny')for(let j=-2;j<=2;j++)box(paint,j*.133,.725,half+.04,.021,.185,.012);
   if(type==='gclass')for(let j=-4;j<=4;j++)box(silver,j*.089,.73,half+.045,.012,.129,.015);
   if(type==='defender')box(silver,0,.418,half+.061,.68,.097,.080);
   box(black,0,.375,half+.025,W*.92,.11,.122);
   box(black,0,.415,-half-.021,W*.95,.11,.134);
   const spare=add(new T.TorusGeometry(r*.757,.067,12,34),rubber,0,1.01,-half-.096,'roue de secours');
   ellipse(type==='gclass'?paint:gray,0,1.01,-half-.137,r*.71,r*.71,.10);
   for(const s of [-1,1])for(const z of ax)wheel(s*(hw-tread*.42),z,r,tread,type==='gclass'?8:5,2);
 }else if(naked){
   const hw=type==='morgan'?.52:type==='atom'?.50:.48, cockpit=type==='morgan'?-.28:-.27;
   const nose=type==='seven'?.33:type==='atom'?.46:.37;
   loft([[-half*.98,type==='morgan'?.07:.40,.31,.39,.47],[-half*.70,hw*.87,.21,.44,.54],[-.54,hw,.203,.43,.58],[.045,hw,.18,.42,.56],[.56,nose,.19,.414,.59],[half*.73,nose,.255,.46,.60],[half*.95,nose*.81,.266,.425,.53]],paint,52,38,type==='seven'?.49:.69);
   if(type==='atom'){
    const n1=-half*.74,n2=-.38,n3=.33,n4=half*.75;
    for(const s of [-1,1]){
     for(const [z0,z1] of [[n1,n2],[n2,n3],[n3,n4]]){
      tube(gray,[s*.54,.30,z0],[s*.52,.30,z1],.029);
      tube(silver,[s*.53,.64,z0],[s*.45,.57,z1],.028);
      tube(gray,[s*.52,.32,z0],[s*.47,.60,z1],.024);
     }
     tube(gray,[s*.36,.65,-.48],[s*.20,1.10,-.55],.028);
     tube(gray,[s*.20,1.10,-.55],[0,1.13,-.58],.028);
     tube(gray,[s*.53,.46,-.80],[s*.20,1.10,-.55],.025);
     for(const z of ax){
      const x=s*W*.43;
      for(const dy of [.37,.55])tube(silver,[s*.37,dy,z+.23],[x,r,z],.018);
      tube(silver,[s*.37,.68,z-.11],[x,r,z],.022);
     }
    }
    box(black,0,.588,-.94,.65,.297,.48);
    box(paint,0,.611,.79,.58,.145,.51);
    box(black,0,.29,half*.84,1.20,.058,.21);
   }else if(type==='morgan'){
    box(black,0,.412,half*.948,.376,.29,.06);
    for(let i=-3;i<=3;i++)box(gray,i*.045,.416,half*.97,.009,.247,.025);
    for(const s of [-1,1]){
      tube(silver,[s*.247,.51,half*.56],[s*.72,r,ax[0]],.021);
      tube(silver,[s*.32,.35,half*.85],[s*.71,r,ax[0]],.017);
      box(gray,s*.635,.423,.13,.083,.026,.58);
    }
   }else{
    box(silver,0,.526,.64,.54,.023,1.16);
    vent(0,.422,half*.953,.249,.121);
    box(glass,0,.798,.335,.79,.29,.032).rotation.x=-.27;
    tube(gray,[-.42,.98,.27],[.42,.98,.27],.015);
    for(const s of [-1,1]){
     tube(gray,[s*.42,.65,-.72],[s*.36,1.09,-.68],.028);
     tube(gray,[s*.36,1.09,-.68],[0,1.09,-.67],.027);
     tube(silver,[s*.49,.30,-1.05],[s*.49,.30,.57],.046);
    }
   }
   openInterior(cockpit,.581,{twin:true,race:type==='atom'});
   for(const s of [-1,1]){
    const x=s*(W*.5-.138);
    wheel(x,ax[0],r,.195,type==='atom'?9:6,2);
    const w=add(new T.CylinderGeometry(r+.043,r+.043,.187,24,1,true,.13,Math.PI-.26).rotateZ(Math.PI/2),black,x,r,ax[0]);

    const lx=s*(type==='morgan'?.55:type==='atom'?.53:.49),lh=type==='atom'?.56:.638,lz=half*.745;
    ellipse(black,lx,lh,lz,.103,.096,.10);ellipse(led,lx,lh,lz+.059,.085,.078,.035);
    if(type!=='morgan'){wheel(x,ax[1],r,.229,7,2);ellipse(red,s*.36,.52,-half*.93,.062,.035);}
   }
   if(type==='morgan'){wheel(0,ax[1],r,.227,6,2);ellipse(red,0,.509,-half*.98,.067,.036);}
   if(type!=='atom')exhaust(-.41,.29,-half+.12);
 }else{
   const hw=W*.5;
   // Each design has its own height/section profile, not a recoloured common body.
   const form={
    wedge:[.42,.67,.68,.71,.72,.67,.50],
    alpine:[.52,.72,.75,.77,.78,.67,.55],
    mx5:[.59,.72,.73,.70,.73,.62,.49],
    '911':[.66,.84,.83,.78,.83,.72,.64],
    lexus:[.64,.80,.82,.76,.81,.70,.60]
   }[type], zf=[-1,-.78,-.46,-.06,.49,.78,1];
   const ws={wedge:[.92,.99,.96,.89,.98,.96,.90],alpine:[.78,.93,1,.95,.96,.91,.79],mx5:[.82,.95,1,.92,.98,.94,.75],'911':[.91,.98,1,.93,1,.96,.82],lexus:[.91,.98,1,.93,.99,.95,.89]}[type];
   const body=zf.map((z,i)=>[z*half,hw*ws[i],i===0||i===6?.29:.16,form[i]*.80,form[i]]);
   loft(body,paint,72,54,type==='wedge'?.57:.69,ax,r);
   const roof=type==='wedge'?paint: type==='lexus'?black:paint;
   let cab=null;
   if(type==='wedge')cab=[[-half*.50,.57,.69,.85,.88],[-half*.25,.59,.69,.947,1.045],[-.085,.55,.718,1.04,1.125],[.29,.573,.715,.99,1.08],[.63,.625,.71,.826,.90],[.96,.60,.685,.73,.752]];
   if(type==='alpine')cab=[[-half*.75,.51,.62,.701,.728],[-.92,.60,.67,.83,.955],[-.59,.642,.72,.98,1.17],[-.25,.645,.72,1.04,1.245],[.12,.638,.743,.99,1.21],[.49,.62,.77,.87,1.025],[.76,.62,.749,.79,.826]];
   if(type==='911')cab=[[-half*.79,.57,.77,.798,.81],[-1.24,.61,.80,.89,.937],[-.92,.67,.80,.975,1.107],[-.60,.69,.80,1.07,1.257],[-.20,.67,.78,1.108,1.30],[.203,.659,.78,1.078,1.264],[.55,.667,.797,.932,1.085],[.86,.65,.805,.839,.865]];
   if(type==='lexus')cab=[[-half*.63,.62,.74,.785,.804],[-1.19,.65,.76,.90,.97],[-.87,.681,.77,1.012,1.162],[-.49,.678,.77,1.102,1.28],[-.10,.665,.755,1.18,1.34],[.22,.65,.753,1.11,1.27],[.54,.654,.766,.98,1.127],[.83,.66,.777,.826,.862]];
   if(cab){
    loft(cab,glass,61,44,type==='wedge'?.52:.67);
    const s0=cab[type==='wedge'?1:Math.max(1,cab.length-5)][0],s1=cab[cab.length-3][0];
    if(s1>s0+.04){
     const topRows=Array.from({length:11},(_,i)=>{
       const z=mix(s0,s1,i/10),h=sample(cab,z,4),w=sample(cab,z,1)*Math.sin(Math.PI*(.24+i*.052))*.68;
       return [z,w,h-.118,h-.072,h+.013];
     });loft(topRows,roof,22,26,.7);
    }
    for(const s of [-1,1]){
     const t0=cab[Math.max(1,cab.length-5)][0],w=sample(cab,t0,1);
     tube(roof,[s*w*.98,sample(cab,t0,2)+.026,t0],[s*w*.80,sample(cab,t0,4)-.09,t0-.099],.019);
    }
   }else{
    loft([[-.62,.54,.64,.76,.79],[-.03,.58,.64,.75,.82],[.39,.58,.646,.75,.795]],black,20,28,.60);
    openInterior(-.35,.735,{twin:true,race:false});
    box(glass,0,.918,.436,1.13,.285,.027).rotation.x=-.49;
    tube(black,[-.543,1.053,.367],[.543,1.053,.367],.014);
    for(const s of [-1,1]){
     tube(black,[s*.523,.757,.485],[s*.543,1.054,.365],.016);
     tube(gray,[s*.36,.75,-.61],[s*.28,.95,-.66],.019);
    }
   }
   for(const s of [-1,1]){
    for(const z of ax)wheel(s*(hw*.98-tread*.45),z,r,tread,type==='911'?10:type==='alpine'?7:5,type==='911'?1:2);
    sphere(type==='lexus'?black:paint,s*(hw*.76+.118),.811,.60,.102,.045,.075);
    tube(black,[s*hw*.74,.759,.63],[s*hw*.91,.802,.61],.018);
    box(black,s*hw*.94,.398,.02,.031,.067,1.06);
    box(silver,s*hw*.913,.623,-.29,.023,.021,.119);
   }
   const front=half+.01,rear=-half-.01;
   if(type==='wedge'){
    for(const s of [-1,1]){
     strip(black,front,[[s*.47,.47],[s*.93,.48],[s*.89,.573],[s*.49,.552]]);
     for(let f=0;f<2;f++)box(led,s*(.60+f*.126),.522,front+.013,.084,.025,.015);
     strip(black,front-.003,[[s*.28,.262],[s*.96,.258],[s*.88,.393],[s*.36,.381]]);
     for(let j=0;j<3;j++)box(red,s*(.56+j*.12),.625,rear,.088,.043,.045);
     const intake=add(new T.BufferGeometry(),black,s*hw*.94,.08,0);
     intake.geometry.setAttribute('position',new T.Float32BufferAttribute([0,.44,-.79,0,.64,-.72,0,.52,-.12],3));intake.geometry.setIndex([0,1,2,0,2,1]);intake.geometry.computeVertexNormals();
     exhaust(s*.57,.34,rear-.011);
    }
    box(black,0,.217,front-.12,W*.91,.041,.32);
   }else if(type==='alpine'||type==='911'){
    for(const s of [-1,1]){
      const x=s*hw*.655,y=type==='911'?.654:.568;
      const z=half-.109;
      const o=ellipse(black,x,y,z,.142,.082,.045);o.rotation.x=-.41;
      ellipse(led,x,y+.003,z+.029,.114,.062,.04).rotation.x=-.41;
      if(type==='alpine'){
       ellipse(black,s*.288,.562,front-.069,.057,.053);
       ellipse(led,s*.288,.566,front-.052,.043,.041);
       box(red,s*hw*.67,.61,rear,.251,.038,.05);
      }
      exhaust(s*(type==='alpine'?.13:.55),.31,rear,.043);
    }
    vent(0,.345,front-.028,W*.28,.06);
    if(type==='911'){box(red,0,.638,rear+.027,W*.814,.026,.038);for(let i=0;i<12;i++)box(black,0,.836,-1.04-i*.038,.75,.009,.017);}
   }else if(type==='lexus'){
    strip(black,front,[[0,.725],[.45,.650],[.26,.458],[.51,.268],[-.51,.268],[-.26,.458],[-.45,.65]]);
    for(let j=-4;j<=4;j++)box(meshMat,j*.081,.394,front+.014,.011,.166,.013);
    for(const s of [-1,1]){
     box(led,s*.658,.585,front-.035,.278,.026,.03).rotation.z=s*.14;
     tube(led,[s*.53,.53,front-.032],[s*.82,.568,front-.06],.012);
     box(red,s*.63,.63,rear,.365,.029,.035);
     box(silver,s*.58,.317,rear,.23,.065,.042);
    }
   }else{
    vent(0,.321,front-.029,.489,.068);
    for(const s of [-1,1]){
     tube(led,[s*.60,.483,front-.066],[s*.80,.527,front-.117],.016);
     ellipse(red,s*.595,.529,rear,.096,.075);
     box(red,s*.75,.521,rear,.158,.036,.034);
     exhaust(s*.63,.306,rear,.041);
    }
   }
   box(black,0,.34,rear-.02,.285,.10,.027);
 }
 g.userData.toledo={paint,headM:led,tailM:red,wheels};return g;
}
