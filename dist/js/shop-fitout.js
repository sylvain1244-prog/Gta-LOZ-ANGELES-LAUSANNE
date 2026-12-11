import { prepareMobiverse } from './mobiverse.js';
// Décors sur mesure pour les commerces fictifs du jeu.
export const SHOP_STYLES={
  bread:{wall:0xcab291,base:0x80563a,accent:0x4d766d,light:0xffd69e,label:'PAIN AU LEVAIN',sub:'Fournée du matin'},
  cake:{wall:0xd8b7aa,base:0x735052,accent:0x9f657b,light:0xffe2c4,label:'PÂTISSERIES',sub:'Les douceurs de la rive'},
  news:{wall:0xb7c7bb,base:0x3f5353,accent:0x427d75,light:0xe8f2c7,label:'KIOSQUE',sub:'Journaux · cartes du lac'},
  jewel:{wall:0x758a81,base:0x2f4743,accent:0xa7834d,light:0xffe7b9,label:'JOAILLERIE',sub:'Écrins · créations du Léman'},
  market:{wall:0xd2c5a5,base:0x615344,accent:0x9c583d,light:0xffd8a7,label:'COMPTOIR',sub:'Les nouvelles du quai'},
};
export function cabinetGlass(THREE,R,x,z,w=3.4){
 const s=new THREE.MeshStandardMaterial({color:0xd2f0ee,transparent:true,opacity:.22,roughness:.12,depthWrite:false,side:THREE.DoubleSide});
 const add=(a,h,d,y,u,v)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(a,h,d),s);m.position.set(u,y,v);R.g.add(m);};
 add(w,.39,.028,1.19,x,z+.37);add(w,.032,.74,1.39,x,z);
 for(const k of [-1,1])add(.028,.39,.74,1.19,x+k*w*.5,z);
}
export function dressShop(THREE,IH,R,kind,opts={}){
 const t=SHOP_STYLES[kind]||SHOP_STYLES.market, {box,cyl,mat,lamp,plant,npc,LK}=IH;
 const b=(w,h,d,c,x,y,z,solid=false,o={})=>box(R,w,h,d,c,x,y,z,o,solid);
 const dz=R.hd,dx=R.hw;
 const badge=document.createElement('canvas');badge.width=512;badge.height=192;
 const c=badge.getContext('2d');c.fillStyle='#223734';c.fillRect(0,0,512,192);c.strokeStyle='#e7ca8a';c.lineWidth=4;c.strokeRect(14,14,484,164);c.textAlign='center';c.fillStyle='#f7ead0';c.font='700 43px system-ui';c.fillText(t.label,256,85);c.font='600 23px system-ui';c.fillText(t.sub,256,130);
 const map=new THREE.CanvasTexture(badge);map.colorSpace=THREE.SRGBColorSpace;
 const plaque=new THREE.Mesh(new THREE.PlaneGeometry(2.8,1.05),new THREE.MeshBasicMaterial({map,toneMapped:false}));plaque.position.set(0,2.21,-dz+.14);R.g.add(plaque);
 const floor=document.createElement('canvas');floor.width=floor.height=128;const q=floor.getContext('2d');
 q.fillStyle='#837a69';q.fillRect(0,0,128,128);
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
   const p=kind==='jewel'?[ '#2f3b38','#46514a' ]:kind==='cake'?['#e8d9c7','#b98b8b']:kind==='news'?['#b1b3a3','#828878']:['#c6a68b','#ae9078'];
   q.fillStyle=p[(i+j)%2];q.fillRect(i*16+1,j*16+1,15,15);
 }
 const ft=new THREE.CanvasTexture(floor);ft.colorSpace=THREE.SRGBColorSpace;ft.wrapS=ft.wrapT=THREE.RepeatWrapping;ft.repeat.set(dx/1.65,dz/1.65);
 const tile=new THREE.Mesh(new THREE.PlaneGeometry(dx*2-.04,dz*2-.04).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:ft,roughness:.88}));tile.position.y=.014;tile.receiveShadow=true;R.g.add(tile);
 for(const x of [-dx+.10,dx-.10]){b(.14,1.05,dz*1.96,t.accent,x,.07,0);b(.16,.065,dz*1.96,0xd9bd8b,x,1.13,0);}
 for(const [x,z]of [[-1.45,-.75],[1.45,-.75],[0,2.3]])lamp(R,x,z,R.H,t.light);
 const key=new THREE.PointLight(t.light,2.15,8,1.8);key.position.set(0,R.H-.45,.2);R.g.add(key);
 if(kind==='bread'||kind==='cake')bakeryMobiverse(THREE,R,IH);
 if(opts.trim){if(kind==='jewel')prepareMobiverse(R,'bijouterie_vitrine_comptoir_0_9m_bordeaux_garnie',-3.35,0,2.75,0,{foot:[.6,.46]});return;}
 const barZ=-1.92, barFirst=R.g.children.length;
 b(3.65,1,.84,t.base,0,0,barZ,true); b(3.73,.08,.91,0xdfc69b,0,.94,barZ);
 if(kind!=='news')cabinetGlass(THREE,R,0,barZ,3.58);
 function dom(geo,mat0,x,y,z,rot=0){const m=new THREE.Mesh(geo,mat(mat0,{r:.73}));m.position.set(x,y,z);m.rotation.z=rot;R.g.add(m);return m;}
 for(let i=0;i<8;i++){
   const x=-1.48+i*.423;
   if(kind==='bread'){
    const p=dom(new THREE.CapsuleGeometry(.113,.136+(i%3)*.03,3,7),[0xaa6234,0xcc863b,0xe0aa58][i%3],x,1.13,barZ,Math.PI/2);
    for(let j=-1;j<=1;j++) b(.018,.014,.112,0xf2cc87,x+j*.078,1.229,barZ,false,{ry:.41});
    void p;
   }else if(kind==='cake'){
    cyl(R,.145,.09,0xbc9a70,x,1.02,barZ);cyl(R,.12,.075,[0xb86375,0x6c4335,0xe4b983,0xa7ad6d][i%4],x,1.11,barZ);
    dom(new THREE.SphereGeometry(.031,7,5),0xa53d51,x,1.205,barZ);
   }else if(kind==='jewel'){
    b(.28,.072,.23,0x435952,x,1.026,barZ);dom(new THREE.OctahedronGeometry(.076),[0x91d0bc,0xe6ca8a,0x96aeca][i%3],x,1.18,barZ);
   }else{
    if(kind==='news' && (x>1.08||Math.abs(x-.90)<.31||x< -1.08))continue;
    for(let k=0;k<3;k++)b(.267,.015,.198,[0xeadaba,0xad5c4e,0x69969a][(i+k)%3],x,1.027+k*.019,barZ);
   }
 }
 if(kind==='news')prepareMobiverse(R,'kiosque_comptoir_2_4m_lisse',0,0,barZ,0,{old:R.g.children.slice(barFirst,barFirst+2)});
 if(kind==='news')prepareMobiverse(R,'kiosque_terminal',.90,1.00,barZ,Math.PI);
 if(kind==='jewel')prepareMobiverse(R,'bijouterie_vitrine_comptoir_0_9m_bordeaux_garnie',2.77,0,barZ,0,{foot:[.62,.45]});
 for(const x of [-2.2,2.2]){
  b(1.32,1.95,.36,t.base,x,0,-dz+.30,true);
  for(let j=0;j<3;j++){
   b(1.31,.045,.44,0xd9bb91,x,.43+j*.54,-dz+.49);
   if(kind==='bread')for(let i=0;i<4;i++)dom(new THREE.CapsuleGeometry(.07,.22,3,6),0xb77b45,x-.42+i*.28,.62+j*.54,-dz+.48,-.25);
   else for(let i=0;i<4;i++)b(.19,.21,.16,[0xcba16e,0xa3b6a7,0xe3c9a9,0x9c675e][(i+j)%4],x-.42+i*.28,.49+j*.54,-dz+.48);
  }
 }
 plant(R,dx-.66,dz-1.12,.77);
 if(kind==='news'){
  const x=-dx+.24, z=1.40;
  const old=b(.53,1.1,1.02,0x456964,x,0,z,false);
  prepareMobiverse(R,'kiosque_presentoir_presse_1_2m_garni',x,0,z,Math.PI/2,{foot:[.39,.74],old:[old]});
 }
 if(kind==='jewel'){
  prepareMobiverse(R,'bijouterie_vitrine_murale_1_8m_miroir_bordeaux',0,0,-dz+.11,0,{foot:[1.07,.69]});
  plaque.position.y=2.79;plaque.scale.y=.60;
  prepareMobiverse(R,'bijouterie_fauteuil_champagne',-dx+1.02,0,2.27,Math.PI/2,{foot:[.47,.49]});
 }
 if(kind==='cake')b(1.70,.55,.45,0xaf7884,dx-.47,0,.9,true);
 const person=LK({skin:kind==='cake'?1:3,body:kind==='bread'||kind==='cake'?1:0,build:0,outfit:kind==='jewel'?1:5,hair:kind==='news'?2:4,hairCol:2});
 npc(R,person,0,-3.06,0,'idle');
}

export function bakeryMobiverse(THREE,R,IH,zone=R.zone){
  const {box,signTex}=IH,{hw,hd,H}=R;
  const words={lausanne:['FOUR À PAIN','CROISSANTS · TRESSES'],ouchy:['AU BORD DU LAC','PAIN AU LEVAIN'],vevey:['FOURNÉE DU MARCHÉ','PAIN · BRIOCHES'],montreux:['SOUS LES ARCADES','BAGUETTES · BRIOCHES'],villeneuve:['GRAND-RUE','SPÉCIALITÉS DU BOURG']};
  const [title,subtitle]=words[zone]||words.lausanne;
  box(R,Math.min(4.35,hw*.82),.025,3.3,0x87604b,0,.004,hd-2.47,{r:.82});
  prepareMobiverse(R,'sol_tomettes_4x4m',0,.020,hd-2.52);
  for(const x of [-2.7,2.7])prepareMobiverse(R,'suspension_bourg_petite_creme_0_6m',x,H-.65,.07);
  const x=-hw+.76,z=hd-1.73;
  prepareMobiverse(R,'desserte_bourg_miel',x,0,z,Math.PI/2,{foot:[.44,.58]});
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(2.1,.45),new THREE.MeshBasicMaterial({map:signTex(title),toneMapped:false}));
  panel.position.set(hw-.022,2.15,1.6);panel.rotation.y=-Math.PI/2;R.g.add(panel);
  const strip=new THREE.Mesh(new THREE.PlaneGeometry(2.1,.37),new THREE.MeshBasicMaterial({map:signTex(subtitle),toneMapped:false}));
  strip.position.set(hw-.020,1.72,1.6);strip.rotation.y=-Math.PI/2;R.g.add(strip);
}
