// Original Léman Motorsport track dressing. No borrowed meshes, lettering or textures.
const TAU=Math.PI*2;
const THEMES={
 stadium:{sun:0xffe5bb,sky:0x8fb6d7,low:0xd5e4e4,soil:0x82916b,far:0x79929c,hero:'BELVÉDÈRE · GRAND PRIX',detail:'Pit lane, tribune couverte et passerelle de chronométrage'},
 vine:{sun:0xffd396,sky:0x8babcc,low:0xf3d4ac,soil:0x76824d,far:0x677b83,hero:'LAVAUX · ROUTE DES TERRASSES',detail:'Murets de vigne, rangs de ceps et toit viticole'},
 coast:{sun:0xffda9d,sky:0x78aed7,low:0xffdec1,soil:0xb9a78b,far:0x7c9aaa,hero:'RIVIERA · PROMENADE',detail:'Hôtel Belle Époque, pergolas et balustrades de quai'},
 field:{sun:0xfff1c3,sky:0x8fb9d1,low:0xd9e6ce,soil:0x839357,far:0x7b929a,hero:'CHABLAIS · ANNEAU RAPIDE',detail:'Champs en bandes, haies et granges du Chablais'},
 alps:{sun:0xffddbc,sky:0x7ea4d5,low:0xcbd9e1,soil:0x677467,far:0x7086a0,hero:'LE HUIT · VIADUC DES ALPES',detail:'Treillis d’acier, pont à deux niveaux et crêtes alpines'},
 works:{sun:0xffcf98,sky:0x9daaba,low:0xe5c5a6,soil:0x817b71,far:0x9297a0,hero:'FORGES · SECTEUR INDUSTRIEL',detail:'Halle à sheds, tuyauteries et cheminées'},
 pier:{sun:0xffe3b7,sky:0x8ab4cf,low:0xe0e1d1,soil:0x3e7a89,far:0x819da7,hero:'JETÉE · GRAND LARGE',detail:'Marina, balises maritimes et ombrières'},
 snow:{sun:0xffdfda,sky:0x799fce,low:0xd7e6f2,soil:0xb6c8d9,far:0x899db7,hero:'COL · LES AIGUILLES',detail:'Congères, galerie pare-avalanche et refuges'},
 rock:{sun:0xffc293,sky:0x9eafc7,low:0xf1cc9e,soil:0xad8162,far:0xbd8e70,hero:'CORNICHE · LES FALAISES',detail:'Murs de soutènement et strates minérales'},
 night:{sun:0x9eafff,sky:0x1a203b,low:0x665777,soil:0x323449,far:0x474861,hero:'BALISE · GRAND PRIX NOCTURNE',detail:'Paddock vitré, façades rétroéclairées et néons violets'},
 underground:{sun:0x8c9bdb,sky:0x111728,low:0x59465b,soil:0x37343d,far:0x464353,hero:'DOCKS · APRÈS MINUIT',detail:'Portiques, conteneurs, projecteurs et asphalte irisé'},
};
export const trackArt=style=>THEMES[style]||THEMES.stadium;
const seeds=id=>{let n=17;for(const c of id)n=Math.imul(n,31)+c.charCodeAt(0)|0;return ()=>{n=Math.imul(n,1664525)+1013904223|0;return (n>>>0)/4294967296;};};
export function roughSurface(T,name,wet=false){
 const rng=seeds(name), size=128, rgba=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const j=(x+y*size)*4,c=wet?169:183;
   const stone=(rng()-.5)*37,scatter=(rng()>.956?27:0);
   const cloud=9*Math.sin(x/size*TAU)*Math.cos(y/size*TAU*2)+7*Math.sin((x+y)/size*TAU*3);
   const streak=name==='asphalt'?Math.sin(x/size*TAU*8)*3:0;
   const v=Math.max(91,Math.min(247,c+stone+cloud+scatter+streak));
   rgba[j]=v;rgba[j+1]=Math.min(255,v+(wet?5:2));rgba[j+2]=Math.min(255,v+(wet?11:4));rgba[j+3]=255;
 }
 const tex=new T.DataTexture(rgba,size,size);
 tex.name='Grain procédural · '+name;tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
 return tex;
}
export function groundShadow(T){
 const n=48,data=new Uint8Array(n*n*4);
 for(let i=0;i<n*n;i++){
  const x=(i%n+.5)/n*2-1,z=(Math.floor(i/n)+.5)/n*2-1,r=Math.hypot(x,z);
  const a=Math.max(0,Math.min(.60,(1-r)*1.35));
  data[i*4+3]=Math.round(a*a*255);
 }
 const tex=new T.DataTexture(data,n,n);tex.name='Contact des pneus';tex.needsUpdate=true;tex.magFilter=T.LinearFilter;
 return new T.Mesh(new T.PlaneGeometry(3.7,6.0).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
}
export function addRaceArt(T,world,t,sample,length,cad){
 const palette=trackArt(t.style), rng=seeds(t.id), night=t.style==='night'||t.style==='underground';
 const holder=new T.Group();holder.name='Direction artistique · '+t.name;world.add(holder);
 const extent=cad.reduce((v,p)=>[Math.min(v[0],p.x),Math.max(v[1],p.x),Math.min(v[2],p.z),Math.max(v[3],p.z)],[0,0,0,0]);
 const ox=(extent[0]+extent[1])/2,oz=(extent[2]+extent[3])/2;
 const lit=new T.MeshBasicMaterial({color:0xffffff});
 const solid=new T.MeshStandardMaterial({color:0xffffff,roughness:.77,metalness:.03});
 const sky=new T.Mesh(new T.SphereGeometry(690,28,14),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{high:{value:new T.Color(palette.sky)},low:{value:new T.Color(palette.low)},sun:{value:new T.Color(palette.sun)},night:{value:night?1:0}},vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform vec3 high,low,sun; uniform float night; varying vec3 v; void main(){vec3 n=normalize(v);float d=max(0.,n.y);vec3 c=mix(low,high,pow(smoothstep(0.,.72,d),.57));float a=max(0.,dot(n,normalize(vec3(-.64,.35,.48))));c=mix(c,sun,(1.-night)*(.26*pow(a,18.)+.79*pow(a,640.)));float band=sin(n.x*39.+sin(n.z*14.)*1.8)+sin(n.z*31.-n.y*28.);c=mix(c,low,(1.-night)*smoothstep(1.05,1.74,band)*.28*smoothstep(.13,.25,n.y)*(1.-smoothstep(.50,.67,n.y)));if(night>.5&&d>.16){vec3 cells=floor(n*367.);float f=fract(sin(dot(cells,vec3(12.9898,78.233,39.425)))*43758.5453);c+=vec3(.43,.44,.53)*step(.998,f);}gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));
 sky.position.set(ox,0,oz);sky.renderOrder=-20;holder.add(sky);
 const geometries={b:new T.BoxGeometry(1,1,1),hot:new T.BoxGeometry(1,1,1),c:new T.CylinderGeometry(.5,.5,1,10),cone:new T.ConeGeometry(.5,1,10),leaf:new T.IcosahedronGeometry(.58,1),rock:new T.DodecahedronGeometry(.61,1),peak:new T.ConeGeometry(.5,1,7)};
 const batches={}, shape=(k,x,y,z,w,h,d,color,a=0,roll=0,pitch=0)=>{(batches[k]??=[]).push([x,y,z,w,h,d,color,a,roll,pitch]);};
 const near=(x,z,r)=>cad.some((p,i)=>i%2===0&&(p.x-x)**2+(p.z-z)**2<r*r);
 const lamp=(spot,x,z,h=6,col=t.tint)=>{
   spot('c',x,h*.5,z,.14,h,.14,0x555b66);
   spot('b',x+.65,h-.12,z,1.4,.11,.37,0x60636a);spot('hot',x+1.19,h-.18,z,.92,.07,.30,col);
 };
 const tree=(spot,x,z,h,col,palm=false)=>{
  spot('c',x,h*.43,z,palm?.24:.45,h*.86,palm?.24:.45,palm?0x716551:0x594b3b);
  if(palm){for(let i=0;i<7;i++){const a=i*TAU/7;spot('leaf',x+Math.sin(a)*1.0,h+Math.sin(i*2)*.14,z+Math.cos(a)*1.0,.74,.32,2.28,i%2?col:0x577e56,a,.10);}}
  else for(let i=0;i<3;i++)spot('cone',x,h*(.47+i*.23),z,h*(.63-i*.14),h*(.56-i*.11),h*(.63-i*.14),i%2?0x64865a:col,i*.61);
 };
 const barrier=(spot,x,z,len)=>{spot('b',x,.24,z,.38,.48,len,0xb19a80);spot('b',x,.59,z,.12,.13,len,0x8e8d7e);for(let j=-len/2+.4;j<len/2;j+=2.4)spot('b',x,.65,z,.16,.7,.18,0xbcae95);};
 const pane=(spot,x,y,z,w,h,d,n=false)=>{spot(n?'hot':'b',x,y,z,w,h,d,n?0x88a9b4:0x63858d);};
 const at=(s,l,span,w,fn,flat=false)=>{
  const a=sample(s,l), co=Math.cos(a.h),si=Math.sin(a.h), y=flat?-1.42:a.y+.03;
  // Four footprint corners + centre, measured against every portion of the real track.
  for(const dx of [0,-w/2,w/2])for(const dz of [0,-span/2,span/2]){
    if(near(a.x+co*dx+si*dz,a.z-si*dx+co*dz,10.35))return false;
  }
  const spot=(k,x,yy,z,w,h,d,col,add=0,roll=0,pitch=0)=>shape(k,a.x+x*co+z*si,y+yy,a.z-x*si+z*co,w,h,d,col,a.h+add,roll,pitch);
  if(y>2.5&&t.style!=='pier'&&t.style!=='coast'){
   const earth=t.style==='snow'?0xa4b1be:t.style==='rock'?0x966d54:t.style==='vine'?0x82715c:0x6a7479;
   spot('b',0,-(y+1.48)*.5,0,w*.97,y+1.48,span*.93,earth);
   spot('b',0,-.23,0,w*.99,.46,span*.96,t.style==='snow'?0xc8d6dd:earth);
  }
  fn(spot,y);return true;
 };
 const lined=(fn,fracs,side=1,span=19,width=12,lateral=17)=>{
  for(const f of fracs){let ok=false;
   for(const sl of [lateral,lateral+5,lateral+9,lateral+15]){if(at(f*length,side*sl,span,width,fn)){ok=true;break;}}
   if(!ok)at(f*length,-side*(lateral+11),span,width,fn);
  }
 };
 const gantryHint=(p,name,n)=>{
  if(typeof document==='undefined')return;
  const texCanvas=document.createElement('canvas');texCanvas.width=512;texCanvas.height=132;const ctx=texCanvas.getContext?.('2d');if(!ctx)return;
  ctx.fillStyle='#142035';ctx.fillRect(0,0,512,132);ctx.fillStyle='#f0c879';ctx.fillRect(8,10,8,110);
  ctx.fillStyle='#f8f1db';ctx.font='800 35px system-ui';ctx.fillText(name,37,63,452);
  ctx.fillStyle='#a4c5d9';ctx.font='700 24px system-ui';ctx.fillText('SECTEUR '+n+'   ·   LÉMAN MOTORSPORT',37,104,452);
  const tx=new T.CanvasTexture(texCanvas);tx.colorSpace=T.SRGBColorSpace;
  const sign=new T.Mesh(new T.PlaneGeometry(4.6,1.19),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide}));sign.position.set(p.x,p.y+2.65,p.z);sign.rotation.y=p.h;holder.add(sign);
 };
 if(night){for(const l of world.children)if(l.isDirectionalLight&&l.intensity>1)l.color.setHex(palette.sun);}
 else for(const l of world.children)if(l.isDirectionalLight&&l.intensity>1)l.color.setHex(palette.sun);
 for(const [frac,k] of [[.087,1],[.405,2],[.728,3]]){
  const s=frac*length,p=sample(s,-11.5);
  if(!near(p.x,p.z,10.1)){
   for(const dx of [-1.7,1.7])shape('c',p.x+Math.cos(p.h)*dx,p.y+1.38,p.z-Math.sin(p.h)*dx,.11,2.76,.11,0x93928d,p.h);
   const line=k===1?palette.hero:'LÉMAN MOTORSPORT';
   gantryHint(p,line,k);
  }
 }
 // Layered mountain massifs rather than isolated cones. Continuous, irregular peaks
 // with gullies and a snow line on the high country. These never enter the course.
 if(!['works','night','underground'].includes(t.style)){
  const alpine=['snow','alps'].includes(t.style), rock=t.style==='rock';
  for(let layer=0;layer<2;layer++){
   const n=160, rows=7,positions=[],colors=[],ids=[], base=layer?340:237;
   const dest=new T.Color(palette.far).lerp(new T.Color(palette.low),layer?.42:.15);
   const snow=new T.Color(layer?0xc3d5e4:0xe1ecf4);
   const tones=[];
   for(let i=0;i<=n;i++){
    const a=(i%n)/n*TAU;
    const rid=.5+.14*Math.sin(a*3+.8+layer)+.12*Math.cos(a*7+.3)+.11*Math.sin(a*11-layer)+.07*Math.cos(a*19)+.035*Math.sin(a*33);
    const cut=Math.pow(Math.abs(Math.sin(a*11+.72*layer)),.62);
    const h=(alpine?95:rock?65:50)*(rid*.93+cut*.33)+(layer?21:0);
    const r=base+15*Math.sin(a*3.0+.4)+10*Math.cos(a*8+layer)+4*Math.sin(a*21);
    tones.push({a,h,r});
   }
   for(let row=0;row<rows;row++)for(let i=0;i<=n;i++){
    const {a,h,r}=tones[i], profile=[0,.28,.60,1,.80,.42,0][row], radius=r+(row-3)*(layer?23:19)+4*Math.sin(a*13+row*.7);
    const variation=3.2*Math.sin(a*27+row*.68)+1.8*Math.cos(a*43-row*.6);
    const y=-4+h*profile+(row===0||row===rows-1?0:variation);
    positions.push(ox+Math.cos(a)*radius,y,oz+Math.sin(a)*radius);
    const color=dest.clone().multiplyScalar(.88+.10*Math.cos(a*7+row*.4)+.09*Math.sin(a*29)+profile*.09);
    if(alpine)color.lerp(snow,Math.max(0,Math.min(1,(y-(layer?62:47)+variation*1.4)/20))*.88);
    colors.push(color.r,color.g,color.b);
    if(row&&i){const b=row*(n+1)+i,k=b-(n+1);ids.push(k-1,k,b-1,b-1,k,b);}
   }
   const ridge=new T.BufferGeometry();ridge.setAttribute('position',new T.Float32BufferAttribute(positions,3));ridge.setAttribute('color',new T.Float32BufferAttribute(colors,3));ridge.setIndex(ids);ridge.computeVertexNormals();
   const mesh=new T.Mesh(ridge,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide,flatShading:true}));mesh.name='Massif stratifié · horizon '+(layer+1);holder.add(mesh);
  }
 }else{
  for(let i=0;i<27;i++){
   const a=i/27*TAU,r=175+rng()*70,x=ox+Math.cos(a)*r,z=oz+Math.sin(a)*r;
   if(near(x,z,28))continue;
   const h=7+rng()*(t.style==='night'?30:12), w=8+rng()*11, d=10+rng()*10;
   shape('b',x,h*.48-1,z,w,h,d,i%2?palette.far:0x515467,a);
   if(night&&i%2===0)for(let j=1;j<Math.min(5,h/2);j++)shape('hot',x+Math.sin(a)*d*.501,j*2.5-1,z+Math.cos(a)*d*.501,w*.69,.12,.08,i%3?t.tint:0x9bafdc,a);
  }
 }
 if(t.style==='stadium'||t.style==='night'){
  const stand=(p,y)=>{
    p('b',0,-.49,0,11.8,1.06,30,0x696e74);
    for(let row=0;row<8;row++){
      const xx=-4.75+row*1.16, yy=.30+row*.43;
      p('b',xx,yy*.5,0,1.20,yy,27.5,0x9ca3a3);
      for(let j=-12;j<=12;j++)if(Math.abs(j)!==4){
       const col=[0x304d70,0x346785,0xc5a579,0x546b79][(row+(j+14)%4)%4];
       p('b',xx,yy+.20,j,.47,.38,.60,col);
       if((row+j)%3===0)p('leaf',xx+.09,yy+.44,j,.29,.32,.28,0xd0ad89);
      }
    }
    for(const z of [-14,0,14]){p('b',4.8,3.25,z,.28,6.5,.3,0xa1aab3);p('b',0,6.1,z,10.6,.17,.3,0x738290);}
    p('b',0,6.35,0,11.4,.36,30,0x384b60,0,0,.035);
    for(const z of [-8,0,8])p('hot',1,6.11,z,3.15,.10,.17,night?0xbfe2ff:0xf3e7c5);
  };
  lined(stand,[.052,.53],-1,31,13,19);
  lined((p)=>{
    p('b',0,1.24,0,10.6,2.5,34,0x777d82);p('b',0,3.22,0,10.7,1.47,34,0x364d60);
    p('b',0,4.08,0,11.5,.35,35,0x71828b);
    for(let j=-15;j<=15;j+=3.7){pane(p,-5.33,3.18,j,.06,.88,3.15,night);p('b',-5.33,1.18,j,.05,1.89,2.95,0x48565f);}
    p('hot',-5.45,3.96,0,.09,.11,34,night?t.tint:0xcbe3e6);lamp(p,-6.4,10,6,0xf4f0d1);
  },[.025,.19],1,36,13,22);
 }else if(t.style==='vine'||t.style==='field'){
  lined((p)=>{
    for(let j=-2;j<=2;j++){
      const xx=j*2.7, yy=(j+2)*.31;
      p('b',xx,yy*.5,0,2.7,Math.max(.12,yy),24,0x867b62);
      p('b',xx-.97,yy+.17,0,.47,.32,24,t.style==='vine'?0x8a7868:0x899068);
      for(let e=-10;e<=10;e+=2){
       if(t.style==='vine')p('b',xx,yy+.58,e,.075,1.18,.075,0xbba37b);
       p('leaf',xx,yy+.45,e,1.34,.75,1.77,e%4?0x617745:0x858e48);
      }
    }
  },[.025,.15,.285,.415,.61,.77,.90],1,26,15,21);
  lined((p)=>{
   p('b',0,1.62,0,8.1,3.3,10,0xa69778);p('b',0,3.4,0,8.8,.24,11,0x70554b,0,.25);p('b',0,3.4,0,8.8,.24,11,0x785748,0,-.25);
   for(const z of [-3,0,3]){pane(p,4.09,1.73,z,.06,.96,.85);p('b',4.16,1.18,z,.22,.16,1,0x7c6a5d);}
   tree(p,-4.75,5,6.7,0x546944);
  },[.10,.49,.83],-1,13,12,17);
 }else if(t.style==='coast'||t.style==='pier'){
  const shore=(p)=>{
    p('b',0,.0,0,10.2,.28,26,0xab9e86);barrier(p,-4.9,0,25);
    for(const z of [-10,0,10])tree(p,-3.85,z,6.7,0x607e4e,true);
    p('b',2.18,2.84,0,5.4,.24,24,0xddc39a);
    for(const z of [-10,-5,0,5,10])for(const x of [.1,4.5])p('b',x,1.46,z,.2,2.9,.2,0x777c77);
    for(let x=0;x<5;x+=.55)p('b',x,3.04,0,.15,.17,24,0x9a896c);
    lamp(p,-1.2,5);
  };
  lined(shore,[.071,.18,.34,.56,.75,.91],1,26,12,16);
  lined((p)=>{
   if(t.style==='coast'){
    p('b',0,4.15,0,10.15,8.29,22.0,0xdecaac);
    p('b',0,8.36,0,10.8,.4,22.6,0x989288);p('b',1.4,9.05,0,7.8,1.35,20.4,0x777780,0,.11);
    for(let j=-9;j<10;j+=3)for(let row=0;row<3;row++){
     pane(p,-5.13,1.6+row*2.05,j,.06,1.28,1.15);
     p('b',-5.48,1.05+row*2.05,j,.7,.15,1.50,0xafa18d);
    }
    p('b',-5.7,2.87,0,1.35,.19,19.3,0x804e4d);
   }else{
    p('b',0,.07,0,11.2,.19,13.0,0xa9a69b);
    for(const z of [-5,0,5]){p('c',3,1.82,z,.12,3.6,.12,0x6c7e85);p('c',-3,1.82,z,.12,3.6,.12,0x6c7e85);p('b',0,3.65,z,6.15,.15,.14,0x90a1a3);}
    p('b',0,3.81,0,6.6,.18,13.3,0x58777e);lamp(p,4.8,3,5,0xe4f5ec);
   }
  },[.03,.49,.82],-1,24,13,23);
 }else if(t.style==='works'||t.style==='underground'){
  const containers=(p)=>{
   for(let j=0;j<3;j++)for(let k=0;k<(j===1?2:1);k++){
    const x=(j-1)*3.38,y=1.32+k*2.63, col=[0x8b4f4f,0x527f89,0x9a7656][j];
    p('b',x,y,0,3.2,2.63,12,col);
    for(let z=-5.6;z<5.9;z+=.57){p('b',x-1.60,y,z,.045,2.48,.15,0x746966);}
    p('b',x,y,6.0,3.12,2.49,.085,0x5e6062);p('b',x,y,6.055,.075,2.36,.045,0xb0a18e);
    for(const d of [-1,1])p('b',x+d*.71,y,6.06,.066,2.23,.07,0x978c7b);
   }
   lamp(p,4.9,5.9,6.6,night?0xffb66c:0xffe5c7);
  };
  const factory=(p)=>{
   p('b',0,2.3,0,11,4.65,25.5,0x666972);
   for(let z=-9;z<11;z+=6){
    p('b',0,5.03,z,11.7,.19,6.5,0x535e63,0,0,.22);pane(p,0,5.21,z+2.62,10.8,.52,.17,night);
    p('b',-5.53,1.63,z,.11,3,4.22,0x474348);
   }
   for(const z of [-10,-6]){p('c',4.78,5.19,z,.91,10.45,.91,0x7d6763);p('c',4.78,10.50,z,1.04,.31,1.04,0xad8173);}
   p('c',-5.85,3.62,0,.35,26,.35,0x8a8377,0,0,Math.PI/2);
   p('hot',-5.66,4.12,0,.13,.11,25,night?t.tint:0xddb37b);
  };
  lined(containers,[.055,.255,.42,.655,.83],1,14,12,19);
  lined(factory,[.058,.32,.58,.88],-1,28,15,22);
  if(night)lined(p=>{
   for(const z of [-7,7])p('b',0,4.8,z,.32,9.8,.35,0xcd9560);
   p('b',0,9.54,0,1,.65,16,0xe4a66c);
   for(let z=-7;z<8;z+=2)p('hot',0,9.17,z,.46,.12,.26,0xfac79b);
   p('b',0,7.9,0,.12,3.5,.12,0xab8c7c);
  },[.125,.52,.77],1,18,4,14);
 }else{
  const cliff= t.style==='rock',snow=t.style==='snow';
  lined((p)=>{
   for(let j=0;j<5;j++){
    const w=3.2+(j%3)*.9;const h=4+rng()*5;const z=(j-2)*4.4;
    p('rock',0,h*.36,z,w,h,5.7,cliff?0xa87353:snow?0xb8cbd7:0x677b87,j*.38);
    p('b',-1.49,h*.49,z,.12,.19,4.00,cliff?0xddae80:snow?0xdce9f4:0x92a0a2);
    if(!cliff)tree(p,2,z,4.3+rng()*2.2,0x54736b);
   }
  },[.04,.23,.425,.66,.84,.94],-1,22,9,16);
  lined((p)=>{
   if(snow){
    p('b',0,1.22,0,7.8,2.50,10.9,0x857568);p('b',-1.85,2.92,0,4.65,.29,11.7,0xe2edf4,0,.26);p('b',1.85,2.92,0,4.65,.29,11.7,0xe2edf4,0,-.26);
    for(const z of [-3,0,3])pane(p,4,1.48,z,.07,.96,1.17,true);
   }else if(cliff){
    for(let j=0;j<9;j++)p('b',0,.23+j*.41,0,.58,.39,13, j%3?0xb48b6d:0xc4a389);
   }else{
    for(const z of [-6,0,6]){p('b',0,2.2,z,.56,4.4,.45,0x668397);p('b',0,3.5,z-1,.24,3.05,.38,0x879dac,0,0,.57);}
    p('b',0,4.49,0,1.42,.31,13.8,0x7f95a2);
   }
   lamp(p,-1.13,6);
  },[.094,.48,.79],1,15,9,17);
 }
 if(t.style==='pier'||t.style==='coast'){
  const sea=t.style==='pier';
  const water=new T.Mesh(new T.PlaneGeometry(sea?925:490,sea?920:135),new T.ShaderMaterial({side:T.DoubleSide,uniforms:{tick:{value:0},base:{value:new T.Color(sea?0x397c93:0x4b8494)},rim:{value:new T.Color(0xbad5d3)}},vertexShader:'varying vec3 p; void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',fragmentShader:`uniform float tick; uniform vec3 base,rim;varying vec3 p;void main(){float r=sin(p.z*.65+p.x*.071+tick*.9)+sin(p.z*.93-p.x*.098-tick*.47);float f=smoothstep(.66,1.95,r)*.16;float s=smoothstep(0.,450.,length(cameraPosition-p));gl_FragColor=vec4(mix(base,rim,f+s*.36),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));
  water.rotation.x=-Math.PI/2;water.position.set(ox,sea?-2.18:-1.74,sea?oz:extent[3]+79);holder.add(water);
  holder.userData.tick=time=>water.material.uniforms.tick.value=time;
 }
 if(night){
   const size=48, pixels=new Uint8Array(size*size*4);
   for(let i=0;i<size*size;i++){
    const dx=(i%size+.5)*2/size-1,dz=(Math.floor(i/size)+.5)*2/size-1,r=Math.hypot(dx,dz);
    const k=i*4;pixels[k]=pixels[k+1]=pixels[k+2]=255;pixels[k+3]=Math.round(255*Math.max(0,1-r)**2);
   }
   const tx=new T.DataTexture(pixels,size,size);tx.needsUpdate=true;tx.magFilter=T.LinearFilter;
   const spots=Array.from({length:Math.floor(length/31)},(_,i)=>sample(i*31+3,i%2?4.8:-4.8));
   const m=new T.InstancedMesh(new T.PlaneGeometry(7.6,10.8).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffffff,map:tx,transparent:true,depthWrite:false,opacity:.41,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false}),spots.length);
   m.name='Reflets colorés au pied des lampadaires';
   const temp=new T.Object3D(), color=new T.Color();
   spots.forEach((p,i)=>{temp.position.set(p.x,p.y+.044,p.z);temp.rotation.set(-(p.slope||0),p.h,0,'YXZ');temp.updateMatrix();m.setMatrixAt(i,temp.matrix);m.setColorAt(i,color.setHex(i%3===0?0xe1ae73:i%3===1?t.tint:0x5d92d0));});
   m.computeBoundingSphere();holder.add(m);
 }
 // Tire pickups, barrier posts and distance boards give speed cues close to the curb.
 for(let s=21;s<length-15;s+=11.5){
  const side=Math.sin(s*.08)>0?1:-1,p=sample(s,side*10.8);
  if(near(p.x,p.z,10.1))continue;
  const col=Math.abs(p.bend)>.036?0xd88e56:0xb4b3a5;
  shape('b',p.x,p.y+.71,p.z,.13,1.45,.11,0x4a5057,p.h);
  shape(night?'hot':'b',p.x,p.y+1.18,p.z,.27,.21,.14,col,p.h);
 }
 const tint=new T.Color(),tmp=new T.Object3D();
 for(const [key,arr] of Object.entries(batches)){
  const g=new T.InstancedMesh(geometries[key],key==='hot'?lit:solid,arr.length);
  g.name=key==='hot'?'Éclairage et verrières':'Mobilier et bâti · '+key;
  arr.forEach(([x,y,z,w,h,d,color,a,r,p],i)=>{
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(p,a,r,'YXZ');tmp.updateMatrix();
    g.setMatrixAt(i,tmp.matrix);g.setColorAt(i,tint.setHex(color));
  });
  g.computeBoundingSphere();holder.add(g);
 }
 return {tick:holder.userData.tick,theme:palette,instances:Object.values(batches).reduce((s,a)=>s+a.length,0)};
}
